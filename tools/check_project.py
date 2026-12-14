"""Verifica offline per clone Git, archivio e compilazione Android."""
from hashlib import file_digest
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import wave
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


def story_recordings():
    folder = ASSETS / "audio-story"
    expected = [f"{world}-{i}.wav" for world in ("house", "ship", "office", "parliament")
                for i in range(1, 4 if world == "house" else 3)]
    if {p.name for p in folder.iterdir()} != set(expected):
        raise ValueError("In audio-story sono ammesse solo le nove battute montate")
    for name in expected:
        p = asset("audio-story/" + name)
        with wave.open(str(p), "rb") as wav:
            if (wav.getframerate(), wav.getnchannels(), wav.getsampwidth(), wav.getcomptype()) != (24000, 1, 2, "NONE"):
                raise ValueError(f"Formato audio errato {name}")
    return [folder / name for name in expected]


def enemy_recordings(roster):
    """Convalida gli abbinamenti e restituisce le registrazioni in ordine di manifesto."""
    banks = json.loads(asset("audio-zombie/voices.json").read_bytes())
    paths = []
    for i in range(1, 9):
        names = [f"zombie_{i}.wav"] if i <= 5 else []
        if banks.get(str(i)) != names:
            raise ValueError(f"Abbinamento vocale errato per z{i}")
        paths.extend(asset("audio-zombie/" + name) for name in names)
    if not banks.get("distant"):
        raise ValueError("Mancano i richiami ambientali")
    for name in banks["distant"]:
        asset("audio-zombie/" + name)

    snapshot = asset("roster.js").read_text(encoding="utf-8-sig")
    runtime = json.loads(snapshot.partition("window.UTRoster =")[2].strip().removesuffix(";"))
    worlds = {i * 3: f"audio-boss/world_{i}.wav" for i in range(1, 4)}
    for source in (roster, runtime):
        bosses = source["levelBosses"]
        if [b["levelGlobalIndex"] for b in bosses] != list(range(1, 14)):
            raise ValueError("Ordine dei tredici livelli non valido")
        rival = source["finalRival"]
        if rival["levelGlobalIndex"] != 13 or len({b["id"] for b in [*bosses, rival]}) != 14:
            raise ValueError("Doppio finale non valido")
        for boss in [*bosses[9:], rival]:
            for path in [f"actor-media/face_{boss['faceId']}.webp",
                         *(f"actor-media/outfit_{boss['outfitId']}{suffix}.webp"
                           for suffix in ("", "-normal", "-roughness", "-ao")),
                         *(f"audio-boss/{boss['voiceId']}_{i+1}.wav"
                           for i in range(len(boss["catchphrases"])))]:
                asset(path)
        if bosses[9:] != runtime["levelBosses"][9:] or rival != runtime["finalRival"]:
            raise ValueError("Il Parlamento non corrisponde al roster")
        for boss in bosses:
            level = boss["levelGlobalIndex"]
            voice = worlds.get(level)
            if boss.get("worldVoice") != voice or boss.get("phase2", {}).get("worldVoice", voice) != voice:
                raise ValueError(f"Abbinamento vocale errato per il boss del livello {level}")
    paths.extend(asset(name) for name in worlds.values())
    for path in paths:
        with wave.open(str(path), "rb") as wav:
            fmt = wav.getframerate(), wav.getnchannels(), wav.getsampwidth(), wav.getcomptype()
            frames = wav.getnframes()
            if fmt != (44100, 1, 2, "NONE") or not frames or len(wav.readframes(frames)) != 2 * frames:
                raise ValueError(f"Registrazione incompleta o formato non valido: {path.name}")
    return paths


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
    roster = json.loads((ROOT / "politician_roster.json").read_bytes())
    for path in [*enemy_recordings(roster), *story_recordings()]:
        if path.relative_to(ASSETS).as_posix() not in found:
            raise ValueError(f"Registrazione assente dal manifesto: {path.name}")
    taunts = roster["protagonistTaunts"]
    expected = [f"audio-player/taunt_{i}.wav" for i in range(1, len(taunts) + 1)]
    recorded = {p.relative_to(ASSETS).as_posix() for p in (ASSETS / "audio-player").glob("taunt_*.wav")}
    if not expected or recorded != set(expected) or not recorded.issubset(found):
        raise ValueError("Le esclamazioni del protagonista devono corrispondere al roster e al manifesto")
    for i, (clip, name) in enumerate(zip(taunts, expected), 1):
        if clip.get("source") != "recording" or clip["id"] != i or clip["file"] != name:
            raise ValueError(f"Registrazione fuori sequenza nel roster: {name}")
        with wave.open(str(asset(name)), "rb") as wav:
            if (wav.getframerate(), wav.getnchannels(), wav.getsampwidth(), wav.getcomptype()) != (44100, 1, 2, "NONE"):
                raise ValueError(f"Formato audio errato: {name}")
    index = ASSETS / "audio-boss/voices.json"
    clips = json.loads(index.read_bytes())["clips"] if index.is_file() else []
    for clip in clips:
        if clip.get("actor") == "player":  # Voci sintetiche delle build precedenti.
            continue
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
