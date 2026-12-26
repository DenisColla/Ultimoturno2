"""Comprime in Ogg/Opus le registrazioni WAV presenti negli asset.

I generatori (render_arnaout, build_horror_audio, build_speech, prepare_story_audio)
scrivono WAV PCM. Questo passaggio li converte, sostituisce ogni WAV con il file
.ogg accanto e aggiorna ASSET_MANIFEST.json. Durata in campioni e canali restano
quelli dell'originale. Richiede ffmpeg con libopus.
"""
from hashlib import sha256
import json
from pathlib import Path
import struct
import subprocess
import wave

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "build_apk" / "assets"
MANIFEST = ROOT / "ASSET_MANIFEST.json"
# Loops need the cleanest seam. Speech at 24 kHz has nothing above 12 kHz.
BITRATES = {"audio-music": "96k", "audio-sfx": "80k", "audio-story": "48k"}


def inspect(path):
    """Canali, frequenza di riproduzione e durata esatta di un file Ogg/Opus."""
    data = Path(path).read_bytes()
    position, granule, head = 0, 0, None
    while position < len(data):
        if data[position:position + 4] != b"OggS" or len(data) < position + 27:
            raise ValueError(f"Pagina Ogg danneggiata: {Path(path).name}")
        segments = data[position + 26]
        body = position + 27 + segments
        size = sum(data[position + 27:body])
        if len(data) < body + size:
            raise ValueError(f"Registrazione incompleta: {Path(path).name}")
        if head is None:
            head = data[body:body + size]
            if head[:8] != b"OpusHead":
                raise ValueError(f"Formato audio errato: {Path(path).name}")
        granule = max(granule, struct.unpack_from("<q", data, position + 6)[0])
        position = body + size
    if head is None:
        raise ValueError(f"Registrazione vuota: {Path(path).name}")
    skip, rate = struct.unpack_from("<HI", head, 10)
    if granule <= skip:
        raise ValueError(f"Registrazione vuota: {Path(path).name}")
    return {"channels": head[9], "hz": rate, "seconds": round((granule - skip) / 48000, 6)}


def compress(source):
    target = source.with_suffix(".ogg")
    with wave.open(str(source), "rb") as wav:
        channels, seconds = wav.getnchannels(), wav.getnframes() / wav.getframerate()
    partial = source.with_suffix(".tmp.ogg")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", source, "-map_metadata", "-1", "-fflags", "+bitexact",
                    "-c:a", "libopus", "-b:a", BITRATES.get(source.parent.name, "64k"), "-vbr", "on",
                    "-compression_level", "10", "-application", "audio", partial], check=True)
    found = inspect(partial)
    if found["channels"] != channels or abs(found["seconds"] - seconds) > .001:
        partial.unlink()
        raise ValueError(f"Durata o canali diversi dopo la conversione: {source.name}")
    partial.replace(target)
    return target


def main():
    original = MANIFEST.read_bytes()
    manifest, ending = json.loads(original), "\r\n" if b"\r\n" in original else "\n"
    rows = {row["file"]: row for row in manifest["files"]}
    before = after = 0
    sources = sorted(ASSETS.rglob("*.wav"))
    for source in sources:
        name = source.relative_to(ASSETS).as_posix()
        target = compress(source)
        before, after = before + source.stat().st_size, after + target.stat().st_size
        row = rows.get(name) or rows.get(name[:-4] + ".ogg")
        if row:
            row.update(file=name[:-4] + ".ogg", bytes=target.stat().st_size,
                       sha256=sha256(target.read_bytes()).hexdigest(), **inspect(target))
        source.unlink()
    counts = manifest["counts"]
    counts.pop(".wav", None)
    counts[".ogg"] = sum(row["file"].endswith(".ogg") for row in manifest["files"])
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline=ending)
    print(f"{len(sources)} registrazioni: {before / 1e6:.1f} MB in WAV, {after / 1e6:.1f} MB in Opus")


if __name__ == "__main__":
    main()
