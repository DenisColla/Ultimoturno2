"""Scarica gli strumenti ufficiali con digest fissi, poi decompila senza sovrascrivere gli asset."""
from pathlib import Path
import hashlib
import os
import shutil
import subprocess
import tempfile
import urllib.request
from zipfile import ZipFile
from asset_common import ROOT, BUILD, ASSETS, TOOLS, apk_path

RELEASES = {
    "apktool.jar": (
        "https://github.com/iBotPeaches/Apktool/releases/download/v3.0.3/apktool_3.0.3.jar",
        "dbf930b076c6b9be08d57c449cacefc3bdd6b71ebd59b3066fc0e1f5b14f9423"),
    "uber-apk-signer.jar": (
        "https://github.com/patrickfav/uber-apk-signer/releases/download/v1.3.0/uber-apk-signer-1.3.0.jar",
        "e1299fd6fcf4da527dd53735b56127e8ea922a321128123b9c32d619bba1d835")
}

def check_jar(path, sha):
    with path.open('rb') as f:
        actual = hashlib.file_digest(f, 'sha256').hexdigest()
    if actual != sha:
        raise ValueError(f'SHA-256 non valido per {path.name}: {actual}')
    with ZipFile(path) as jar:
        if b'Main-Class:' not in jar.read('META-INF/MANIFEST.MF') or jar.testzip() is not None:
            raise ValueError(f'JAR non integro: {path.name}')

def prepare():
    for name, (url,sha) in RELEASES.items():
        dest = TOOLS / name
        if not dest.exists():
            with tempfile.TemporaryDirectory(dir=TOOLS) as temp:
                tmp = Path(temp)/name
                request=urllib.request.Request(url,headers={'User-Agent':'Ultimo-Turno-assets/1'})
                with urllib.request.urlopen(request,timeout=60) as response, tmp.open('wb') as f:
                    if not response.url.startswith('https://'):
                        raise ValueError('Richiesto HTTPS')
                    shutil.copyfileobj(response, f)
                check_jar(tmp,sha)
                tmp.rename(dest)
        else:
            check_jar(dest,sha)
        print(f'{name} OK  {sha}', flush=True)

def java_cmd():
    home=os.environ.get('JAVA_HOME')
    local=Path(os.environ.get('ProgramFiles',r'C:\Program Files'))/'Java'/'jdk-21'/'bin'/'java.exe'
    candidates = ([Path(home)/'bin'/('java.exe' if os.name=='nt' else 'java')] if home else [])+[local]
    return next((str(c) for c in candidates if c.is_file()),shutil.which("java") or 'java')

def decode():
    apk=apk_path()
    with ZipFile(apk) as z:
        originals = [m for m in z.infolist() if m.filename.startswith('assets/') and not m.is_dir()]
    if not ((ASSETS/'main.js').is_file() and (BUILD/'apktool.yml').is_file() and (BUILD/'AndroidManifest.xml').is_file()):
        # L'estrazione in staging consente un riavvio anche dopo un inventario ZIP parziale.
        with tempfile.TemporaryDirectory(prefix='apktool-') as td:
            out=Path(td)/'build_apk'
            subprocess.run([java_cmd(),'-jar',str(TOOLS/'apktool.jar'),'d',str(apk),'-o',str(out),
                            '-p',str(Path(td)/'framework')],cwd=ROOT,check=True)
            if not (out/'apktool.yml').is_file() or not (out/'assets/main.js').is_file():
                raise RuntimeError('Estrazione incompleta')
            if any(not (out/m.filename).is_file() or (out/m.filename).stat().st_size != m.file_size for m in originals):
                raise RuntimeError('Asset non estratti correttamente')
            BUILD.mkdir(exist_ok=True)
            for item in out.rglob('*'):
                if item.is_file():
                    target=BUILD/item.relative_to(out)
                    if target.exists(): continue
                    target.parent.mkdir(exist_ok=True,parents=True)
                    shutil.copy2(item,target)
    missing = [m.filename for m in originals if not (BUILD/m.filename).is_file()]
    if missing: raise RuntimeError(f'Asset mancanti: {missing[:5]}')
    print(f'{apk.name} -> build_apk, {len(originals)} asset originali presenti.',flush=True)

def main():
    from inventory_assets import inventory
    if (ASSETS/'main.js').is_file():
        inventory()
        return
    prepare()
    decode()
    inventory(legacy=True)

if __name__ == '__main__':
    main()
