"""Verifica locale della variante Android e del trasporto. Nessun APK o servizio esterno."""
from argparse import ArgumentTypeError
from pathlib import Path
import subprocess
import sys
import tempfile
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "build"))
import android  # noqa: E402

with tempfile.TemporaryDirectory() as work:
    temp = Path(work)
    descriptor = temp / "AndroidManifest.xml"
    key = android.ANDROID
    for variant, (package, label) in android.VARIANTS.items():
        android.variant_manifest(variant, descriptor)
        manifest = ElementTree.parse(descriptor).getroot()
        assert manifest.get("package") == package
        assert manifest.find("application").get(key + "label") == label
        relay = manifest.find("application/meta-data")
        if variant == "online":
            assert relay.get(key + "value") == "wss://ultimo-turno-relay.whatsapp-bridge.workers.dev/room"
        else:
            assert relay is None
        permissions = [e.get(key + "name") for e in manifest.findall("uses-permission")]
        assert sorted(permissions) == (["android.permission.INTERNET"] if variant in ("coop", "online") else []) + ["android.permission.VIBRATE"]
        assert manifest.find("application").get(key + "usesCleartextTraffic") == "false"
    for suffix in ("", "/"):
        android.variant_manifest("coop", descriptor, "https://turno-123.onrender.com" + suffix)
        tag = ElementTree.parse(descriptor).find("application/meta-data")
        assert tag.get(key + "value") == "wss://turno-123.onrender.com/room"
    for suffix in ("", "/"):
        android.variant_manifest("online", descriptor, "https://ultimo-turno-relay.mario-rossi.workers.dev" + suffix)
        tag = ElementTree.parse(descriptor).find("application/meta-data")
        assert tag.get(key + "value") == "wss://ultimo-turno-relay.mario-rossi.workers.dev/room"
    assert (android.relay_endpoint("wss://ultimo-turno-relay.mario-rossi.workers.dev/room")
            == "wss://ultimo-turno-relay.mario-rossi.workers.dev/room")
    endpoint = "wss://server.example.net/room"
    android.variant_manifest("coop", descriptor, endpoint)
    tag = ElementTree.parse(descriptor).find("application/meta-data")
    assert tag.get(key + "name") == android.BASE_PACKAGE + ".RELAY"
    assert tag.get(key + "value") == endpoint
    try:
        android.variant_manifest("cloud", descriptor, endpoint)
        raise AssertionError("Standard build may not acquire relay capability")
    except ValueError:
        pass
    for invalid in ("https://turno.onrender.com/x", "https://turno.onrender.com?foo",
                    "https://turno.onrender.com.example.org", "https://user@turno.onrender.com",
                    "https://turno.onrender.com:9999", "https://a.workers.dev/x", "https://a.b.workers.dev?x",
                    "https://user@a.b.workers.dev", "https://a.b.workers.dev:8443", "https://a.workers.dev",
                    "https://a.b.workers.dev/room/", "https://A.b.workers.dev", "http://a.b.workers.dev",
                    "https://a.b.workers.dev.example.org", "ws://example.net/room", "wss://example.net/room?a", "wss://example.net/room#",
                    "wss://example.net:65536/room", "wss://user@example.net/room",
                    "wss://example.net/other", "wss://example.net/room;connect-src *"):
        try:
            android.relay_endpoint(invalid)
            raise AssertionError(invalid)
        except ArgumentTypeError:
            pass
    print("OK · 5 manifest, relay WSS online (Render e Cloudflare workers.dev) e LAN", flush=True)
    subprocess.run(["java", "-m", "jdk.compiler/com.sun.tools.javac.Main", "-encoding", "UTF-8",
                    "-source", "8", "-target", "8", "-Xlint:-options", "-d", temp,
                    root / "native/src/it/atelier/ultimoturno/LanTransport.java",
                    root / "tests/java/TestLanTransport.java"], check=True)
    subprocess.run(["java", "-cp", temp, "it.atelier.ultimoturno.TestLanTransport"], timeout=25, check=True)
    subprocess.run(["java", "-m", "jdk.compiler/com.sun.tools.javac.Main", "-encoding", "UTF-8",
                    "-source", "8", "-target", "8", "-Xlint:-options", "-d", temp,
                    root / "native/src/it/atelier/ultimoturno/HapticPatterns.java",
                    root / "tests/java/TestHaptics.java"], check=True)
    subprocess.run(["java", "-cp", temp, "it.atelier.ultimoturno.TestHaptics"], timeout=25, check=True)
