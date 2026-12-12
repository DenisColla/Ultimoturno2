"""Verifica offline per clone Git, archivio e compilazione Android."""
from hashlib import file_digest
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "build_apk" / "assets"
SKIP = {"three.js", "actor-data.js", "gltf-loader.js", "meshopt-decoder.js", "peerjs.min.js"}


class Links(HTMLParser):
    def handle_starttag(self, tag, attrs):
        for key, raw in attrs:
            if key in {"href", "src"} and raw:
                u = urlsplit(raw)
                if not u.scheme and not u.netloc and u.path:
                    asset(u.path)


def asset(name):
    p = ASSETS / name
    if not p.resolve().is_relative_to(ASSETS.resolve()) or not p.is_file() or not p.stat().st_size:
        raise ValueError(f"File mancante o percorso non ammesso {name}")
    return p


def check():
    files = [p for p in ASSETS.rglob("*") if p.is_file()]
    for p in files:
        asset(p.relative_to(ASSETS))
    for p in [ROOT / "politician_roster.json", *ASSETS.rglob("*.json")]:
        json.loads(p.read_bytes())
    for xml in (ROOT / "native").rglob("*.xml"):
        ElementTree.parse(xml)
    Links().feed(asset("index.html").read_text(encoding="utf-8-sig"))
    manifest = json.loads((ROOT / "ASSET_MANIFEST.json").read_bytes())
    found = set()
    for row in manifest["files"]:
        name = row["file"]
        p = asset(name)
        if name in found or p.stat().st_size != row["bytes"]:
            raise ValueError(f"Dimensione errata o duplicato {name}")
        with p.open("rb") as f:
            if file_digest(f, "sha256").hexdigest() != row["sha256"]:
                raise ValueError(f"Impronta errata {name}")
        found.add(name)
    if len(found) != sum(manifest["counts"].values()):
        raise ValueError("Manifest incompleto")
    index = ASSETS / "audio-boss/voices.json"
    clips = json.loads(index.read_bytes())["clips"] if index.is_file() else []
    for clip in clips:
        with asset(clip["file"]).open("rb") as f:
            if file_digest(f, "sha256").hexdigest() != clip["sha256"]:
                raise ValueError(clip["file"])
    print(f"{len(files)} risorse, {len(found)} impronte verificate. HTML, XML e JSON validati.")
    modules = [p for p in ASSETS.rglob("*.js")
               if p.name not in SKIP and not re.fullmatch(r"m[0-9]{3}[.]js", p.name)]
    for p in sorted(modules):
        subprocess.run(["node", "--check", p], check=True)
    print(f"{len(modules)} moduli applicativi controllati con Node.")
    with TemporaryDirectory() as classes:
        subprocess.run(["java", "-m", "jdk.compiler/com.sun.tools.javac.Main", "-encoding", "UTF-8",
                        "-d", classes, ROOT / "native/src/it/atelier/ultimoturno/AssetOrigin.java",
                        ROOT / "build/TestAssetOrigin.java"], check=True)
        subprocess.run(["java", "-cp", classes, "it.atelier.ultimoturno.TestAssetOrigin"], check=True)


if __name__ == "__main__":
    check()
