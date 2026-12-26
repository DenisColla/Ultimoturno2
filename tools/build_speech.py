"""Verifica le registrazioni del protagonista e sintetizza le voci dei boss.

python tools/build_speech.py [--engine auto|sapi|edge|piper] [--force] [--check-only]

Anche con --force, i file in audio-player sono sorgenti di sola lettura.
Auto preferisce edge-tts se sono disponibili il pacchetto e FFmpeg.
Piper sintetizza le battute in albanese senza rete: UT_PIPER_MODEL indica il file
sq_AL-edon-medium.onnx (voce CC0, vedi CREDITS.txt), con il suo .json accanto.
In locale bastano Python, NumPy, SciPy e le voci di Windows (SAPI/OneCore).
Non cambia le voci predefinite, il registro o il dispositivo di riproduzione.
"""
from __future__ import annotations

import argparse
import asyncio
import base64
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import wave
from xml.sax.saxutils import escape

import numpy as np
from scipy import ndimage, signal
from scipy.io import wavfile

from asset_common import ASSETS, ROSTER
import compress_audio

FS = 44_100
INDEX = ASSETS / "audio-boss" / "voices.json"
EDGE = {"it-IT": "it-IT-DiegoNeural", "sq-AL": "sq-AL-IlirNeural",
        "de-DE": "de-DE-ConradNeural", "en-US": "en-US-GuyNeural"}

# Trascrizione per parola, applicata solo quando manca la lingua di destinazione.
# Il motore italiano approssima i fonemi assenti nel proprio inventario.
# Per /ɟ c/ si preferiscono le affricate vicine e per /h/ un attacco vocalico,
# evitando che il parlato italiano inserisca una laterale o un'occlusiva velare.
IPA = {
    "Gjithçka ka një çmim!": "dʒiθˈtʃka ka ɲə tʃmim",
    "Merrni lekët!": "ˈmɛrni ˈlɛkət",
    "Nuk më shpëton dot!": "nuk mə ʃpəˈtɔn dɔt",
    "Një prerje e pastër!": "ɲə ˈpɾɛɾjɛ ɛ ˈpastəɾ",
    "Radha jote tani!": "ˈɾaða ˈjɔtɛ taˈni",
    "Miliarda në erë!": "miliˈaɾda nə ˈɛɾə",
    "Asnjë provë nuk mbetet!": "asˈɲə ˈpɾɔvə nuk ˈmbɛtɛt",
    "Me qetësi dhe dashuri!": "mɛ tʃɛtəˈsi ðɛ daʃuˈɾi",
    "Shtatë përqind!": "ˈʃtatə pəɾˈtʃind",
    "Unë jam ligji këtu!": "ˈunə jam ˈlidʒi kəˈtu",
    "Nein! Nein! Nein!": "naɪn naɪn naɪn",
    "Das war ein Befehl!": "das vaːɐ aɪn bəˈfeːl",
}

# Velocità SAPI, intonazione %, trasposizione, calore, riflessi di stanza.
# I parametri sono di recitazione, indipendenti dall'identità dei soggetti.
STYLE = {
    "corrupt_cash_boss": (0, -6, .922, .35, .080),
    "knife_assassin_boss": (2, +7, .987, .10, .065),
    "trump": (1, -3, .955, .23, .090),
    "incinerator_boss": (1, +2, .954, .17, .086),
    "desert_insurgent_boss": (0, -7, .898, .42, .120),
    "candelabrum_boss": (0, -9, .877, .31, .128),
    "baal": (-1, -9, .795, .49, .190),
    "bunker_commander_boss": (1, +2, .90, .34, .070),
    "parliament_clerk": (-1, +6, 1.10, .06, .150),
    "parliament_warden": (0, -8, .84, .48, .110),
    "parliament_marshal": (1, -4, .925, .42, .125),
    "parliament_idramo": (0, -2, .885, .30, .170),
    "parliament_saliveriscia": (1, +5, 1.035, .12, .165),
    "salo": (0, -5, .955, .34, .045),
    "aaron": (2, +5, 1.055, .08, .045),
    "blade_syndicate_boss": (1, +4, .925, .19, .063),
    "final_boss_z8": (-1, -4, .867, .39, .142),
}


def jobs():
    """Boss e battute di Salo e Aaron: le esclamazioni di Edo restano registrazioni."""
    for actor, lines in ROSTER.get("heroLines", {}).items():
        for line in lines:
            yield dict(actor=actor, line=line["id"], text=line["text"], lang="sq-AL", file=line["file"])
    for boss in [*ROSTER["levelBosses"], ROSTER["finalRival"]]:
        if boss.get("voiceId", boss["id"]) != boss["id"]:
            continue
        for actor, source, lang in [(boss["id"], boss, boss["voiceLang"]),
                                    ("baal", boss.get("phase2", {}), "it-IT")]:
            for i, text in enumerate(source.get("catchphrases", []), 1):
                yield dict(actor=actor, line=i, text=text, lang=lang,
                           file=f"audio-boss/{actor}_{i}.ogg")


def sapi_voices():
    """Interroga le categorie SAPI senza copiare chiavi tra categorie."""
    import winreg
    result = []
    for category in ("Speech_OneCore", "Speech"):
        root = rf"SOFTWARE\Microsoft\{category}\Voices\Tokens"
        try:
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, root) as k:
                children = [winreg.EnumKey(k, i) for i in range(winreg.QueryInfoKey(k)[0])]
        except OSError:
            continue
        for token in children:
            key = root + "\\" + token
            try:
                with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, key + r"\Attributes") as attrs:
                    gender, lang_id, name = (winreg.QueryValueEx(attrs, field)[0]
                                             for field in ("Gender", "Language", "Name"))
                code = int(str(lang_id).split(";")[0], 16)
                locale = {0x410: "it-IT", 0x409: "en-US", 0x41c: "sq-AL",
                          0x407: "de-DE"}.get(code)
                if locale:
                    result.append((locale, gender.lower(), name, "HKEY_LOCAL_MACHINE\\" + key))
            except (OSError, ValueError):
                continue
    return result


def ssml_words(text):
    phrases = []
    for token, ipa in zip(text.split(), IPA[text].split(), strict=True):
        phrase = f'<phoneme alphabet="ipa" ph="{ipa}">{escape(token.rstrip("!"))}</phoneme>'
        phrases.append(phrase + ("!" if token.endswith("!") else ""))
    return " ".join(phrases)


SAPI_COMMAND = r"""
$ErrorActionPreference = 'Stop'
$batch = Get-Content -Raw -Encoding UTF8 -LiteralPath $env:UT_SPEECH_BATCH | ConvertFrom-Json
foreach ($job in $batch) {
    $speaker = New-Object -ComObject SAPI.SpVoice
    $token = New-Object -ComObject SAPI.SpObjectToken
    $token.SetId($job.token)
    $speaker.Voice = $token
    $speaker.Rate = $job.rate
    $stream = New-Object -ComObject SAPI.SpFileStream
    $stream.Format.Type = 22
    $stream.Open($job.out, 3, $false)
    try {
        $speaker.AudioOutputStream = $stream
        $null = $speaker.Speak($job.ssml, 264)
    } finally { $stream.Close() }
}
"""


def synth_sapi(pending, tmp):
    available = sapi_voices()
    batch = []
    for job in pending:
        target = job["lang"]
        allowed = [target, "it-IT"] if target in {"sq-AL", "de-DE"} else [target]
        choices = [v for v in available if v[0] in allowed]
        if not choices:
            raise RuntimeError(f"Manca una voce SAPI per {target}")
        locale, gender, name, key = min(choices, key=lambda x: (x[0] != target, x[1] != "male"))
        utterance = ssml_words(job["text"]) if target != locale else escape(job["text"])
        rate, pitch, ratio, *_ = STYLE[job["actor"]]
        pitch += (0, 3, -2)[(job["line"] - 1) % 3]
        if gender == "female":
            pitch -= 15
            ratio *= .837
            rate += 2
        ssml = (f'<speak version="1.0" xml:lang="{locale}" xmlns="http://www.w3.org/2001/10/synthesis">'
                f'<prosody pitch="{pitch:+d}%">{utterance}</prosody></speak>')
        batch.append(dict(out=str(tmp / Path(job["file"]).name), token=key, ssml=ssml, rate=rate))
        job.update(engine="Windows SAPI", voice=name, voiceLang=locale, ratio=ratio,
                   pronunciation="IPA" if target != locale else "native")
    batch_path = tmp / "batch.json"
    batch_path.write_text(json.dumps(batch, ensure_ascii=False), encoding="utf-8-sig")
    shell = shutil.which("pwsh") or shutil.which("powershell")
    cmd = base64.b64encode(SAPI_COMMAND.encode("utf-16-le")).decode()
    subprocess.run([shell, "-NoProfile", "-NonInteractive", "-EncodedCommand", cmd],
                   env={**os.environ, "UT_SPEECH_BATCH": str(batch_path)}, timeout=180, check=True)


def ffmpeg_exe():
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg and importlib.util.find_spec("imageio_ffmpeg"):
        import imageio_ffmpeg
        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    return ffmpeg


async def synth_edge(pending, tmp, ffmpeg):
    import edge_tts
    for job in pending:
        actor = job["actor"]
        voice = EDGE[job["lang"]]
        speed, pitch, ratio, *_ = STYLE[actor]
        request = edge_tts.Communicate(job["text"], voice, rate=f"{speed*10:+d}%",
                                       pitch=f"{pitch:+d}Hz")
        dest = tmp / Path(job["file"]).name
        mp3 = dest.with_suffix(".mp3")
        await asyncio.wait_for(request.save(str(mp3)), timeout=20)
        subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(mp3), "-ac", "1",
                        "-ar", "24000", "-c:a", "pcm_s16le", str(dest)], timeout=25, check=True)
        job.update(engine="edge-tts", voice=voice, voiceLang=job["lang"], ratio=ratio,
                   pronunciation="native")


def synth_piper(pending, tmp):
    from piper import PiperVoice, SynthesisConfig
    model = Path(os.environ["UT_PIPER_MODEL"])
    voice = PiperVoice.load(str(model))
    for job in pending:
        if job["lang"] != "sq-AL":
            raise RuntimeError(f"Piper ha solo la voce albanese: {job['file']}")
        speed, _, ratio, *_ = STYLE[job["actor"]]
        # La trasposizione cambia anche la durata: qui si compensa prima.
        config = SynthesisConfig(length_scale=ratio*(1-.06*speed), noise_scale=.5, noise_w_scale=.333)
        with wave.open(str(tmp / Path(job["file"]).name), "wb") as out:
            voice.synthesize_wav(job["text"], out, syn_config=config)
        job.update(engine="Piper", voice=model.stem, voiceLang="sq-AL", ratio=ratio, pronunciation="native")


def shorten(x, count):
    """WSOLA: allinea le finestre alla forma d'onda, conserva attacco e fine."""
    if len(x) <= count:
        return x
    hop, radius = int(.023 * FS), int(.009 * FS)
    target = np.empty(count)
    target[:hop * 2] = x[:hop * 2]
    cross = .5 - .5 * np.cos(np.linspace(0, np.pi, hop))
    for pos in range(hop, count - hop, hop):
        size = min(2 * hop, count - pos)
        if pos + size == count:
            start = len(x) - size
        else:
            pred = round(pos * len(x) / count)
            lo, hi = max(0, pred - radius), min(len(x) - size, pred + radius)
            a, b = target[pos:pos + hop], x[lo:hi + hop]
            dot = signal.correlate(b, a, mode="valid", method="fft")
            power = np.cumsum(np.r_[0., b*b])
            score = dot / np.sqrt((a @ a) * (power[hop:] - power[:-hop]) + 1e-10)
            score -= .08 * ((np.arange(lo, hi + 1) - pred) / radius) ** 2
            start = lo + int(np.argmax(score))
        target[pos:pos + hop] += cross * (x[start:start + hop] - target[pos:pos + hop])
        target[pos + hop:pos + size] = x[start + hop:start + size]
        if pos + size == count:
            break
    return target


def process(raw_path, job):
    fs, data = wavfile.read(raw_path)
    if data.dtype != np.int16 or data.ndim != 1:
        raise ValueError(f"Sorgente vocale imprevista: {raw_path}")
    x = data.astype(float) / 32768
    x = signal.sosfilt(signal.butter(2, 65, "highpass", fs=fs, output="sos"), x)
    active = np.flatnonzero(np.abs(x) > np.max(np.abs(x)) * .0035)
    if not len(active):
        raise ValueError("Sintesi vuota")
    x = x[max(0, active[0] - round(fs*.014)):active[-1] + round(fs*.022)]
    # Stringe solo le pause di fine frase, lasciando intatte le sillabe.
    if job["actor"] in ("baal", "parliament_saliveriscia"):
        breaks = np.flatnonzero(np.diff(active) > round(.42 * fs))
        keep = .29 if job["actor"] == "baal" else .19
        start = max(0, active[0] - round(fs*.014))
        for i in reversed(breaks):
            a = active[i] - start + round(.5 * keep * fs)
            b = active[i+1] - start - round(.5 * keep * fs)
            x = np.concatenate((x[:a], x[b:]))
    x = signal.resample_poly(x, FS, round(fs * job["ratio"]))
    actor = job["actor"]
    _, _, _, warmth, space = STYLE[actor]
    # Rinforzo del corpo e delle consonanti, poi compressione locale e picchi morbidi.
    def band(lo, hi):
        return signal.sosfilt(signal.butter(2, [lo, hi], "bandpass", fs=FS, output="sos"), x)
    x += warmth * band(105, 300) + .25 * band(1800, 4700)
    envelope = np.sqrt(np.maximum(1e-8, ndimage.uniform_filter1d(x*x, round(FS * .042))))
    x *= np.minimum(4.0, (.11 / envelope) ** .68)
    if actor == "baal":
        # Voce soprannaturale con doppio registro sincronizzato, senza campioni esterni.
        layer = shorten(signal.resample_poly(x, 6, 5), len(x))
        x = x + .32 * layer
    x = np.tanh((.24 / max(np.std(x), .001)) * x)
    mixed = np.pad(x, (0, int(.19 * FS)))
    for seconds, gain in ((.011, .47), (.029, -.58), (.052, .40), (.088, .24), (.153, .15)):
        offset = round(seconds * FS)
        n = min(len(x), len(mixed)-offset)
        mixed[offset:offset+n] += x[:n] * space * gain
    ramp = np.sin(np.linspace(0, np.pi/2, int(.006 * FS)))**2
    mixed[:len(ramp)] *= ramp
    mixed[-len(ramp):] *= ramp[::-1]
    mixed *= .89 / np.max(np.abs(mixed))
    return np.rint(mixed * 32767).astype("<i2")


def inspect(filename):
    if filename.suffix == ".ogg":
        return dict(duration=compress_audio.inspect(filename)["seconds"],
                    sha256=hashlib.sha256(filename.read_bytes()).hexdigest())
    with wave.open(str(filename), "rb") as wav:
        if (wav.getframerate(), wav.getnchannels(), wav.getsampwidth(), wav.getcomptype()) != (FS, 1, 2, "NONE"):
            raise ValueError("Richiesto PCM mono 44100 Hz 16 bit")
        count = wav.getnframes()
        if count < .27 * FS:
            raise ValueError(f"Durata non valida: {count / FS:.3f} s")
        data = wav.readframes(count)
        x = np.frombuffer(data, "<i2").astype(float) / 32768
        if len(x) != count or np.std(x) < .01 or np.max(abs(x)) > .9999:
            raise ValueError("WAV incompleto, saturo o silenzioso")
    return dict(duration=round(count / FS, 6), sha256=hashlib.sha256(filename.read_bytes()).hexdigest())


def player_recordings():
    paths = []
    seen = set()
    for i, clip in enumerate(ROSTER["protagonistTaunts"], 1):
        name = f"audio-player/taunt_{i}.ogg"
        if clip.get("source") != "recording" or clip["id"] != i or clip["file"] != name:
            raise ValueError(f"Registrazione fuori sequenza nel roster: {name}")
        path = ASSETS / name
        try:
            metrics = inspect(path)
        except (OSError, EOFError, wave.Error, ValueError) as err:
            raise ValueError(f"Ripristinare la registrazione originale {name}: {err}") from err
        if metrics["sha256"] in seen:
            raise ValueError(f"Esclamazione duplicata: {name}")
        seen.add(metrics["sha256"])
        paths.append(path)
        print(f'{name:<43} {metrics["duration"]:.3f}s  registrazione')
    if not paths:
        raise ValueError("Mancano le esclamazioni del protagonista")
    return paths


def generate(engine="auto", force=False, check_only=False):
    recordings = player_recordings()
    targets = list(jobs())
    old = {j["file"]: j for j in json.loads(INDEX.read_text(encoding="utf-8"))["clips"]} if INDEX.exists() else {}
    pending = []
    for job in targets:
        path = ASSETS / job["file"]
        before = old.get(job["file"], {})
        try:
            metrics = inspect(path)
            if before and (metrics["sha256"] != before["sha256"] or any(before[k] != v for k, v in job.items())):
                raise ValueError("Indice differente dal file o dal roster")
            if INDEX.exists() and not before and check_only:
                raise ValueError("Manca la voce nell'indice")
            if force and not check_only:
                pending.append(job)
            else:
                job.update(before or dict(engine="APK", voice="original", voiceLang=job["lang"]))
                job.update(metrics)
        except (OSError, EOFError, wave.Error, ValueError) as err:
            if check_only:
                raise ValueError(f"{path}: {err}") from err
            pending.append(job)
    if pending:
        with tempfile.TemporaryDirectory(prefix="ut_voice_") as folder:
            tmp = Path(folder)
            ffmpeg = ffmpeg_exe()
            use_edge = engine not in ("sapi", "piper") and ffmpeg and importlib.util.find_spec("edge_tts")
            if engine == "edge" and not use_edge:
                raise RuntimeError("Servono edge-tts e FFmpeg")
            if use_edge:
                try:
                    asyncio.run(synth_edge(pending, tmp, ffmpeg))
                except Exception as err:
                    if engine == "edge":
                        raise
                    print(f"Edge non disponibile ({type(err).__name__}), uso le voci SAPI locali.")
                    use_edge = False
            if engine == "piper":
                synth_piper(pending, tmp)
            elif not use_edge:
                synth_sapi(pending, tmp)
            staged = []
            for job in pending:
                dest = ASSETS / job["file"]
                wav = tmp / ("master_" + dest.stem + ".wav")
                data = process(tmp / dest.name, job)
                wavfile.write(wav, FS, data)
                job.update(inspect(wav))
                staged.append((wav, dest))
            if len({job["sha256"] for job in targets}) != len(targets):
                raise ValueError("Frasi duplicate")
            for wav, dest in staged:
                dest.parent.mkdir(exist_ok=True, parents=True)
                master = dest.with_suffix(".wav")
                shutil.copyfile(wav, master)
                compress_audio.compress(master)
                master.unlink()
    if len({j["sha256"] for j in targets}) != len(targets):
        raise ValueError("Frasi duplicate")
    if not check_only and (pending or not INDEX.exists()):
        doc = dict(format="PCM_S16LE", sampleRate=FS, channels=1, base="assets/",
                   note="IPA indica una pronuncia fonetica tramite una voce di altra lingua.",
                   clips=targets)
        part = INDEX.with_suffix(".json.tmp")
        part.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        part.replace(INDEX)
    for job in targets:
        print(f'{job["file"]:<43} {job["duration"]:.3f}s  {job["lang"]}  {job["voice"]} {job.get("pronunciation", "")}')
    print(f"{len(recordings) + len(targets)} registrazioni verificate, {len(pending)} generati")
    return recordings + [ASSETS / j["file"] for j in targets] + ([INDEX] if INDEX.exists() else [])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=["auto", "sapi", "edge", "piper"], default="auto")
    parser.add_argument("--force", action="store_true", help="Rigenera solo le voci dei boss")
    parser.add_argument("--check-only", action="store_true")
    generate(**vars(parser.parse_args()))
