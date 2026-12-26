"""Compila e verifica Ultimo Turno partendo da Java, risorse Android e asset web."""
import argparse
import hashlib
from pathlib import Path
import os
import re
import struct
import subprocess
import tempfile
import zipfile
from xml.etree import ElementTree

import firma


ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / 'native' / 'AndroidManifest.xml'
BASE_PACKAGE = 'it.atelier.ultimoturno'
ANDROID = '{http://schemas.android.com/apk/res/android}'
VIBRATE = 'android.permission.VIBRATE'
VARIANTS = {
    'standard': (BASE_PACKAGE, 'Ultimo Turno'),
    'test': (BASE_PACKAGE + '.assettest', 'Ultimo Turno Test'),
    'cloud': (BASE_PACKAGE + '.cloud', 'Ultimo Turno Cloud'),
    'coop': (BASE_PACKAGE + '.samurai', 'Ultimo Turno Samurai'),
    'online': (BASE_PACKAGE + '.online', 'Ultimo Turno Online'),
}
NETWORK_VARIANTS = ('coop', 'online')
ONLINE_RELAY = 'wss://ultimo-turno-relay.whatsapp-bridge.workers.dev/room'


def relay_endpoint(value):
    """Fixed WSS endpoint, never a user URL or a place to store credentials."""
    if value == '':
        return value
    label = r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?'
    # Accept a copied Cloudflare Worker (relay-cf, name.subdomain.workers.dev)
    # or Render service address as a convenience. The APK itself always uses
    # the same fixed WSS path, never an arbitrary URL.
    copied = (re.fullmatch(rf'https://({label}\.{label}\.workers\.dev)/?', value)
              or re.fullmatch(rf'https://({label}\.onrender\.com)/?', value))
    if copied:
        value = f'wss://{copied[1]}/room'
    match = re.fullmatch(rf'wss://((?:{label}\.)+[a-z]{{2,63}})(?::([1-9][0-9]{{0,4}}))?/room', value)
    if not match or len(match[1]) > 253 or int(match[2] or 443) > 65535:
        raise argparse.ArgumentTypeError('Usa https://….workers.dev, https://….onrender.com oppure wss://nome.dominio/room '
                                         'senza credenziali, query o frammenti')
    return value


def site_address(value):
    """Official download site, fixed at build time. Only a plain HTTPS folder."""
    if value == '':
        return value
    label = r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?'
    match = re.fullmatch(rf'https://((?:{label}\.)+[a-z]{{2,63}})((?:/[A-Za-z0-9_-]+)*)/?', value)
    if not match or len(match[1]) > 253:
        raise argparse.ArgumentTypeError('Usa https://nome.dominio oppure https://nome.dominio/cartella')
    return f'https://{match[1]}{match[2]}/'


def variant_manifest(variant, destination, relay_url='', site_url=''):
    tree = ElementTree.parse(MANIFEST)
    app = tree.getroot()
    if app.get('package') != BASE_PACKAGE:
        raise ValueError('Package sorgente inatteso')
    package, label = VARIANTS[variant]
    if [e.get(ANDROID + 'name') for e in app.findall('uses-permission')] != [VIBRATE]:
        raise ValueError('Il manifest di base deve restare offline')
    if relay_url and variant not in NETWORK_VARIANTS:
        raise ValueError('Il relay richiede la variante coop oppure online')
    if variant == 'online' and not relay_url:
        relay_url = ONLINE_RELAY
    if variant in NETWORK_VARIANTS:
        permission = ElementTree.Element('uses-permission', {ANDROID + 'name': 'android.permission.INTERNET'})
        app.insert(1, permission)
        if relay_url:
            ElementTree.SubElement(app.find('application'), 'meta-data', {
                ANDROID + 'name': BASE_PACKAGE + '.RELAY', ANDROID + 'value': relay_endpoint(relay_url)})
    if site_url:
        # Offline variants may still open the site in the browser; only the
        # network variants can read the version file by themselves.
        ElementTree.SubElement(app.find('application'), 'meta-data', {
            ANDROID + 'name': BASE_PACKAGE + '.SITE', ANDROID + 'value': site_address(site_url)})
    app.set('package', package)
    app.find('application').set(ANDROID + 'label', label)
    if variant == 'online':
        app.find('application').set(ANDROID + 'icon', '@drawable/online_icon')
    app.find('application/activity').set(ANDROID + 'name', BASE_PACKAGE + '.GameActivity')
    ElementTree.register_namespace('android', ANDROID[1:-1])
    tree.write(destination, encoding='utf-8', xml_declaration=True)


def run(*args, capture=False, cwd=None):
    cmd = [os.fspath(a) for a in args]
    return subprocess.run(cmd, check=True, cwd=cwd, text=True,
                          stdout=subprocess.PIPE if capture else None).stdout


def android_executable(path, main=None):
    if path.suffix == '.jar' and main:
        return ['java', '-cp', path, main]
    if path.suffix == '.jar':
        return ['java', '-jar', path]
    return [path]


def require_file(file):
    path = Path(file).expanduser().resolve()
    if not path.is_file():
        raise argparse.ArgumentTypeError(f'File mancante: {path}')
    return path


def verify(apk, args):
    report = run(*android_executable(args.apksigner), 'verify', '--verbose', '--print-certs', apk, capture=True)
    print(report)
    signer = re.search(r'certificate SHA-256 digest: ([0-9a-f]{64})', report)[1]
    pinned = firma.fingerprint_file(args.keystore)
    if pinned.is_file():
        assert signer == pinned.read_text().strip(), 'Firma diversa da quella delle versioni precedenti'
    badging = run(args.aapt2, 'dump', 'badging', apk, capture=True)
    identity = badging.splitlines()[0]
    app = ElementTree.parse(MANIFEST).getroot()
    package, _ = VARIANTS[args.variant]
    assert f"name='{package}'" in identity, identity
    for attribute in ('versionCode', 'versionName'):
        assert f"{attribute}='{app.attrib[ANDROID + attribute]}'" in identity, identity
    assert f"launchable-activity: name='{BASE_PACKAGE}.GameActivity'" in badging, badging
    # aapt2 prints sdkVersion or minSdkVersion depending on the release.
    assert {"sdkVersion:'29'", "minSdkVersion:'29'"}.intersection(badging.splitlines()), badging
    assert "targetSdkVersion:'35'" in badging, badging
    permissions = re.findall(r"^uses-permission[^:]*: name='([^']+)'", badging, re.MULTILINE)
    assert sorted(permissions) == sorted([VIBRATE] + (['android.permission.INTERNET'] if args.variant in NETWORK_VARIANTS else [])), badging
    print(identity)
    with zipfile.ZipFile(apk) as archive, apk.open('rb') as binary:
        assert archive.testzip() is None
        assert archive.read('classes.dex').startswith(b'dex\n')
        items = archive.namelist()
        assert len(items) == len(set(items))
        paths = {p.relative_to(args.assets).as_posix(): p for p in args.assets.rglob('*') if p.is_file()}
        assert {n.removeprefix('assets/') for n in items if n.startswith('assets/')} == set(paths)
        assert all(archive.read('assets/' + name) == p.read_bytes() for name, p in paths.items())
        resource = archive.getinfo('resources.arsc')
        binary.seek(resource.header_offset + 26)
        namesize, extra = struct.unpack('<HH', binary.read(4))
        data_start = resource.header_offset + 30 + namesize + extra
        assert resource.compress_type == zipfile.ZIP_STORED and data_start % 4 == 0, 'resource table alignment'
        print(f'{len(paths)} asset verificati. SHA-256 {hashlib.sha256(apk.read_bytes()).hexdigest()}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--android-jar', type=require_file, required=True)
    parser.add_argument('--aapt2', type=require_file, required=True)
    parser.add_argument('--d8', type=require_file, required=True, help='d8 or r8.jar')
    parser.add_argument('--apksigner', type=require_file, required=True, help='apksigner or apksigner.jar')
    parser.add_argument('--keystore', type=require_file,
                        help='Se assente: TURNO_KEYSTORE oppure ~/.turno-firma/produzione.p12')
    parser.add_argument('--password-file', type=require_file,
                        help='Se assente: TURNO_KEYSTORE_PASSWORD_FILE oppure il file .pass accanto alla chiave')
    parser.add_argument('--variant', default='standard', choices=VARIANTS)
    parser.add_argument('--relay-url', default='', type=relay_endpoint, help='Per coop e online. https://….workers.dev, https://….onrender.com oppure wss://nome.dominio/room')
    parser.add_argument('--site-url', default=os.environ.get('TURNO_SITE_URL', ''), type=site_address,
                        help='Sito ufficiale da cui si scarica il gioco, per il controllo della nuova versione')
    parser.add_argument('--assets', type=Path, default=ROOT / 'build_apk' / 'assets')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    store, password = firma.locations()
    try:
        password = args.keystore.with_suffix('.pass') if args.keystore else password
        args.keystore = args.keystore or require_file(store)
        args.password_file = args.password_file or require_file(password)
    except argparse.ArgumentTypeError as problem:
        parser.error(f'{problem}. Crea la chiave una sola volta con: python3 build/firma.py')
    if args.relay_url and args.variant not in NETWORK_VARIANTS:
        parser.error('Il relay richiede --variant coop oppure online')
    if not __debug__:
        parser.error('Avvia Python senza ottimizzazioni per mantenere attive le verifiche')
    args.assets = args.assets.resolve()
    if not (args.assets / 'index.html').is_file():
        parser.error(f'index.html mancante in {args.assets}')
    args.output = args.output.resolve()
    for path in (args.keystore, args.password_file):
        if path.is_relative_to(ROOT) or path.is_relative_to(args.assets) or path == args.output:
            parser.error('Conserva chiave e password fuori dal progetto, dagli asset e dal percorso APK')
    if args.output.is_relative_to(args.assets):
        parser.error('Salva il file APK fuori dagli asset')
    args.output.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=args.output.parent) as tmp:
        work = Path(tmp)
        classes, dex = work / 'classes', work / 'dex'
        classes.mkdir()
        dex.mkdir()
        java = sorted((ROOT / 'native' / 'src').rglob('*.java'))
        run('java', '-m', 'jdk.compiler/com.sun.tools.javac.Main', '-source', '8', '-target', '8', '-encoding', 'UTF-8',
            '-proc:none', '-Xlint:-options', '-classpath', args.android_jar, '-d', classes, *java)
        native = work / 'native.jar'
        with zipfile.ZipFile(native, 'w', compression=zipfile.ZIP_DEFLATED) as jar:
            for f in sorted(classes.rglob('*.class')):
                jar.write(f, f.relative_to(classes).as_posix())
        run(*android_executable(args.d8, 'com.android.tools.r8.D8'), '--min-api', '29',
            '--lib', args.android_jar, '--output', dex, native)
        unsigned = work / 'unsigned.apk'
        manifest = work / 'AndroidManifest.xml'
        variant_manifest(args.variant, manifest, args.relay_url, args.site_url)
        run(args.aapt2, 'compile', '--dir', ROOT / 'native' / 'res', '-o', work / 'res.zip')
        run(args.aapt2, 'link', '--manifest', manifest, '-I',
            args.android_jar, '-A', args.assets, '-o', unsigned, work / 'res.zip')
        with zipfile.ZipFile(unsigned, 'a', compression=zipfile.ZIP_DEFLATED) as apk:
            apk.write(dex / 'classes.dex', 'classes.dex')
        signed = work / 'signed.apk'
        run(*android_executable(args.apksigner), 'sign', '--ks', args.keystore,
            '--ks-pass', 'file:' + str(args.password_file), '--v4-signing-enabled', 'false',
            '--out', signed, unsigned)
        verify(signed, args)
        os.replace(signed, args.output)
        print(args.output)


if __name__ == '__main__':
    main()
