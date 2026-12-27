"""Rifà forti e chiare le voci di eroi, boss, racconto e zombi, poi aggiorna durate e manifesto.

UT_PIPER_MODEL=<sq_AL-edon-medium.onnx> python tools/build_strong_voices.py

Le battute albanesi nascono da Piper, più scandite; le altre partono dal file com'era nella
revisione SOURCE, così rilanciare lo strumento non lavora due volte la stessa voce. Le registrazioni
di Edo (audio-player) non si toccano. Il trattamento è in strong_voice.py.
"""
from __future__ import annotations

from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
import io
import json
import os
import re
import subprocess
import wave

import numpy as np
from scipy.io import wavfile

from asset_common import ASSETS
import build_speech
import compress_audio
import strong_voice

SOURCE = "18931e0"
# Tono (volte), formanti (sopra 1 più giovane), tono da raggiungere in Hz.
ACTORS = {
    "salo": (1.45, 1.0, 165), "aaron": (1.55, 1.1, 195),
    "corrupt_cash_boss": (1.35, 1.0, 160), "knife_assassin_boss": (1.6, 1.12, 200),
    "incinerator_boss": (1.45, 1.05, 180), "bunker_commander_boss": (1.35, .97, 150),
    "final_boss_z8": (1.35, .95, 150), "parliament_clerk": (1.6, 1.12, 195),
    "parliament_warden": (1.3, .92, 140), "parliament_marshal": (1.4, .97, 155),
    "parliament_idramo": (1.35, .95, 150), "parliament_saliveriscia": (1.6, 1.1, 195),
}
TREATED = [
    (r"audio-boss/(trump|candelabrum|desert|blade|world)", dict(pitch=1.25, formant=1.0, target=165)),
    (r"audio-boss/baal", dict(resynth=False)),
    (r"audio-story/epilogue", dict(pitch=1.25, formant=1.0, target=140, level=-13)),
    (r"audio-story/", dict(resynth=False, level=-13)),
    (r"audio-zombie/(zombie|rasp)_", dict(resynth=False, level=-12.5)),
]


def finish(name, x):
    path = ASSETS / name
    master = path.with_suffix(".wav")
    rate = strong_voice.RATE
    if name.startswith("audio-story/"):
        from scipy import signal
        x, rate = signal.resample_poly(x, 1, 2), rate // 2
    wavfile.write(master, rate, np.rint(np.clip(x, -.97, .97) * 32767).astype("<i2"))
    compress_audio.compress(master)
    master.unlink()
    return name


def synthesize(job):
    from piper_tts import PiperVoice, SynthesisConfig
    global voice
    if "voice" not in globals():
        voice = PiperVoice.load(os.environ["UT_PIPER_MODEL"])
    out = io.BytesIO()
    with wave.open(out, "wb") as wav:
        voice.synthesize_wav(job["text"], wav, syn_config=SynthesisConfig(length_scale=1.12, noise_scale=.4, noise_w_scale=.333))
    out.seek(0)
    fs, data = wavfile.read(out)
    pitch, formant, target = ACTORS[job["actor"]]
    pitch *= (1, 1.05, .97)[(job["line"] - 1) % 3]
    return finish(job["file"], strong_voice.strengthen(data / 32768, fs, pitch, formant, target,
                                                         -12 if job["file"].startswith("audio-hero/") else -10.5))


def treat(item):
    name, options = item
    old = subprocess.run(["git", "show", f"{SOURCE}:build_apk/assets/{name}"], capture_output=True, check=True, cwd=ASSETS).stdout
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "-", "-ac", "1", "-ar", "24000", "-f", "f32le", "-"],
                         input=old, capture_output=True, check=True).stdout
    return finish(name, strong_voice.strengthen(np.frombuffer(raw, "<f4"), 24000, **options))


def main():
    spoken = [job for job in build_speech.jobs() if job["actor"] in ACTORS]
    done = {job["file"] for job in spoken}
    names = sorted(p.relative_to(ASSETS).as_posix() for d in ("boss", "story", "zombie") for p in (ASSETS / f"audio-{d}").glob("*.ogg"))
    treated = [(n, next(o for r, o in TREATED if re.match(r, n))) for n in names
               if n not in done and any(re.match(r, n) for r, _ in TREATED)]
    with ProcessPoolExecutor(4) as pool:
        changed = [*pool.map(synthesize, spoken), *pool.map(treat, treated)]
    roster = ASSETS / "roster.js"
    text = roster.read_bytes().decode()
    manifest_bytes = compress_audio.MANIFEST.read_bytes()
    manifest = json.loads(manifest_bytes)
    rows = {row["file"]: row for row in manifest["files"]}
    for name in changed:
        path = ASSETS / name
        found = compress_audio.inspect(path)
        text = re.sub(rf'("{re.escape(name)}": )[\d.]+(?=[,\s])', lambda m: m[1] + str(found["seconds"]), text)
        if name in rows:
            rows[name].update(bytes=path.stat().st_size, sha256=sha256(path.read_bytes()).hexdigest(), **found)
    roster.write_bytes(text.encode())
    ending = "\r\n" if b"\r\n" in manifest_bytes else "\n"
    compress_audio.MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline=ending)
    print(len(spoken), "battute sintetizzate,", len(treated), "rinforzate")


if __name__ == "__main__":
    main()
