"""Crea, una sola volta, la chiave con cui firmare tutti gli APK di Ultimo Turno.

Android aggiorna un'app già installata solo se il nuovo APK ha la stessa firma:
con questa chiave ogni versione scaricata dal sito si installa sopra la precedente
e conserva i salvataggi. Se la chiave si perde, gli aggiornamenti non sono più
possibili. Lo script non stampa mai la password e non sovrascrive nulla.
"""
import argparse
import os
from pathlib import Path
import re
import secrets
import subprocess

ROOT = Path(__file__).resolve().parents[1]
HOME = Path.home() / '.turno-firma'
KEYSTORE = HOME / 'produzione.p12'
ALIAS = 'turno'


def locations(environ=os.environ):
    """Percorsi della firma: variabili d'ambiente oppure cartella privata dell'utente."""
    store = Path(environ.get('TURNO_KEYSTORE') or KEYSTORE).expanduser()
    password = Path(environ.get('TURNO_KEYSTORE_PASSWORD_FILE') or store.with_suffix('.pass')).expanduser()
    return store.resolve(), password.resolve()


def fingerprint_file(store):
    return Path(store).with_suffix('.sha256')


def certificate(store, password):
    """Impronta SHA-256 del certificato, senza separatori. È un dato pubblico."""
    text = subprocess.run(['keytool', '-J-Duser.language=en', '-list', '-v', '-keystore', os.fspath(store),
                           '-storepass:file', os.fspath(password)], check=True, text=True,
                          stdout=subprocess.PIPE).stdout
    return re.search(r'SHA256:\s*([0-9A-F:]{95})', text)[1].replace(':', '').lower()


def private_file(path, text):
    """Scrive un file nuovo, leggibile solo dal proprietario."""
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w') as out:
        out.write(text)


def create(store, password):
    store, password = Path(store).resolve(), Path(password).resolve()
    for path in (store, password):
        if path.is_relative_to(ROOT):
            raise ValueError('Conserva chiave e password fuori dal progetto')
    for path in (store, password, fingerprint_file(store)):
        if path.exists():
            raise FileExistsError(f'Esiste già, non lo sovrascrivo: {path}')
    for folder in {store.parent, password.parent}:
        folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    private_file(password, secrets.token_hex(32) + '\n')
    try:
        subprocess.run(['keytool', '-genkeypair', '-storetype', 'PKCS12', '-alias', ALIAS, '-keyalg', 'RSA',
                        '-keysize', '4096', '-sigalg', 'SHA256withRSA', '-validity', '18250', '-noprompt',
                        '-dname', 'CN=Ultimo Turno', '-keystore', os.fspath(store),
                        '-storepass:file', os.fspath(password)], check=True, stdout=subprocess.DEVNULL)
    except (OSError, subprocess.CalledProcessError):
        # Both files were created by this call: leave nothing half made behind.
        store.unlink(missing_ok=True)
        password.unlink()
        raise
    store.chmod(0o600)
    digest = certificate(store, password)
    private_file(fingerprint_file(store), digest + '\n')
    return digest


def main():
    default_store, default_password = locations()
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--keystore', type=Path, default=default_store)
    parser.add_argument('--password-file', type=Path)
    args = parser.parse_args()
    password = args.password_file or (default_password if args.keystore == default_store
                                      else args.keystore.with_suffix('.pass'))
    try:
        digest = create(args.keystore, password)
    except (FileExistsError, ValueError) as problem:
        parser.error(str(problem))
    print(f'Chiave:   {args.keystore}\nPassword: {password}\nImpronta: {digest}\n')
    print('Copia subito i file in due posti sicuri (per esempio una chiavetta e un gestore di password).')
    print('Senza di loro non potrai più aggiornare il gioco già installato. Non caricarli su GitHub.')


if __name__ == '__main__':
    main()
