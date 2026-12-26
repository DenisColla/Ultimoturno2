"""Chiave di produzione, indirizzo del sito e copia interna del salvataggio. Nessuna rete."""
from argparse import ArgumentTypeError
from pathlib import Path
import stat
import subprocess
import sys
import tempfile
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "build"))
import android  # noqa: E402
import firma  # noqa: E402


def refused(kind, call, *args):
    try:
        call(*args)
    except kind:
        return
    raise AssertionError((call.__name__, args))


with tempfile.TemporaryDirectory() as work:
    temp = Path(work).resolve()
    store, password = firma.locations({"TURNO_KEYSTORE": str(temp / "k" / "chiave.p12")})
    assert (store, password) == (temp / "k" / "chiave.p12", temp / "k" / "chiave.pass")
    assert firma.locations({"TURNO_KEYSTORE_PASSWORD_FILE": str(temp / "p")})[1] == temp / "p"
    assert firma.locations({})[0] == firma.KEYSTORE.resolve()
    digest = firma.create(store, password)
    assert len(digest) == 64 and firma.fingerprint_file(store).read_text().strip() == digest
    assert all(stat.S_IMODE(p.stat().st_mode) == 0o600 for p in store.parent.iterdir())
    kept = store.read_bytes(), password.read_bytes()
    refused(FileExistsError, firma.create, store, password)
    store.rename(temp / "altrove.p12")
    refused(FileExistsError, firma.create, store, password)
    assert password.read_bytes() == kept[1] and not store.exists()
    refused(ValueError, firma.create, root / "chiave.p12", temp / "x.pass")
    refused(ValueError, firma.create, temp / "x.p12", root / "x.pass")
    print("OK · chiave creata una volta, privata, mai sovrascritta e mai nel progetto", flush=True)

    descriptor = temp / "AndroidManifest.xml"
    key = android.ANDROID
    assert android.site_address("https://gioco.example.org") == "https://gioco.example.org/"
    assert android.site_address("https://example.org/ultimo-turno/") == "https://example.org/ultimo-turno/"
    for invalid in ("http://example.org", "https://user@example.org", "https://example.org:8443", "https://example.org/a?b",
                    "https://example.org/../a", "https://example.org/#a", "https://localhost", "javascript:alert(1)"):
        refused(ArgumentTypeError, android.site_address, invalid)
    for variant in android.VARIANTS:
        android.variant_manifest(variant, descriptor, site_url="https://example.org/gioco")
        app = ElementTree.parse(descriptor).getroot()
        tags = {e.get(key + "name"): e.get(key + "value") for e in app.iter("meta-data")}
        assert tags[android.BASE_PACKAGE + ".SITE"] == "https://example.org/gioco/"
        assert {e.get(android.ANDROID + "name") for e in app.findall("uses-permission")} == {android.VIBRATE} | (
                {"android.permission.INTERNET"} if variant in android.NETWORK_VARIANTS else set())
    print("OK · indirizzo del sito fissato in compilazione, nessun permesso in più", flush=True)

    java = root / "native/src/it/atelier/ultimoturno"
    subprocess.run(["java", "-m", "jdk.compiler/com.sun.tools.javac.Main", "-encoding", "UTF-8", "-source", "8",
                    "-target", "8", "-Xlint:-options", "-d", temp, java / "SaveFiles.java", java / "AssetOrigin.java",
                    root / "build/TestSaveFiles.java", root / "build/TestAssetOrigin.java"], check=True)
    for test in ("TestSaveFiles", "TestAssetOrigin"):
        subprocess.run(["java", "-cp", temp, "it.atelier.ultimoturno." + test], timeout=25, check=True)
