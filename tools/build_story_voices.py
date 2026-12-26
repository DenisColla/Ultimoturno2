"""Voci dell'epilogo e delle radio: battute lette dalla voce albanese libera di Piper.

UT_PIPER_MODEL=<sq_AL-edon-medium.onnx> python tools/build_story_voices.py

Il modello (voce CC0, vedi CREDITS.txt) ha il suo .json accanto. Nell'epilogo la pronuncia usa le regole
italiane di eSpeak: ne esce un italiano con accento albanese, come i due personaggi.
Scrive audio-story/epilogue-<n>.wav e audio-radio/radio-<livello>.wav a 24 kHz mono; poi `python tools/compress_audio.py`.
"""
from __future__ import annotations

import io
import os
from pathlib import Path
import wave

import numpy as np
from piper_tts import PiperVoice, SynthesisConfig
from scipy import signal

from asset_common import ASSETS

RATE = 24_000
# Altezza (sotto 1 più grave), durata, corpo della voce, eco dell'aula.
ACTORS = {"edo": (.97, 1.05, .30, .05), "idramo": (.9, 1.16, .4, .1)}
LINES = [
    ("idramo", [("Aspetta, Edo!", .55), ("Ti offro il Paese intero.", .7), ("Basta una firma.", 0)]),
    ("edo", [("Mio padre non sapeva scrivere.", .9), ("E non ha mai venduto niente.", 0)]),
    ("idramo", [("Ripensaci! Tutti hanno un prezzo!", 0)]),
    ("edo", [("Il turno è finito.", .65), ("Adesso parla il Paese.", 0)]),
]

# Le radio parlano albanese: stessi testi di dossier.js, letti da uno speaker dietro un altoparlante piccolo.
RADIO = {
    1: ["Saliverisha përuron kanalizimet. Përsëri.", "Era, thotë ai, është opozitë."],
    4: ["Nisen arka ku shkruhet pllaka.", "Kush i ngre, thotë se pllakat pëshpërisin."],
    8: ["Vulat e vjedhura nuk ekzistojnë.", "Kush i gjen, t'ia kthejë deputetit Saliverisha."],
    11: ["Dy luftëtarë në qytet.", "Njëri mban dhinë mbi përkrenare, tjetri brirë.", "Kërkojnë të njëjtën gjë."],
}


def broadcast(x, level):
    """Banda stretta, fruscio leggero e sintonia che si aggancia."""
    noise = np.random.default_rng(level)
    x = np.concatenate((np.zeros(RATE * 2 // 5), x, np.zeros(RATE // 4)))
    x = signal.sosfilt(signal.butter(3, [220, 4600], "bandpass", fs=RATE, output="sos"), x)
    x = np.tanh(1.3 * x / np.abs(x).max())
    hiss = signal.sosfilt(signal.butter(1, [500, 5000], "bandpass", fs=RATE, output="sos"), noise.normal(size=len(x)))
    t = np.arange(len(x)) / RATE
    x = x + hiss * (.006 + .16 * np.exp(-t * 9))
    x += .1 * np.sin(2 * np.pi * (900 * t + 500 * np.exp(-t * 6))) * np.exp(-t * 11)
    fade = RATE // 20
    x[:fade // 4] *= np.linspace(0, 1, fade // 4)
    x[-fade:] *= np.linspace(1, 0, fade)
    return np.rint(x * .7 / np.abs(x).max() * 32767).astype("<i2")


def save(path, data):
    path.parent.mkdir(exist_ok=True)
    with wave.open(str(path), "wb") as out:
        out.setparams((1, 2, RATE, 0, "NONE", ""))
        out.writeframes(data.tobytes())


def speak(voice, text, ratio, pace):
    raw = io.BytesIO()
    with wave.open(raw, "wb") as out:
        # La trasposizione cambia anche la durata: qui si compensa prima.
        voice.synthesize_wav(text, out, syn_config=SynthesisConfig(
            length_scale=pace * ratio, noise_scale=.45, noise_w_scale=.3))
    raw.seek(0)
    with wave.open(raw) as wav:
        rate = wav.getframerate()
        x = np.frombuffer(wav.readframes(wav.getnframes()), "<i2") / 32768
    loud = np.flatnonzero(np.abs(x) > np.abs(x).max() * .012)
    x = x[max(0, loud[0] - rate // 80):loud[-1] + rate // 25]
    return signal.resample_poly(x, RATE, round(rate * ratio))


def finish(x, body, room):
    band = lambda lo, hi: signal.sosfilt(signal.butter(2, [lo, hi], "bandpass", fs=RATE, output="sos"), x)
    x = signal.sosfilt(signal.butter(2, 70, "highpass", fs=RATE, output="sos"), x)
    x = x + body * band(110, 320) + .2 * band(2200, 5200)
    x = np.tanh(x * .2 / x.std())
    wet = np.pad(x, (0, RATE // 6))
    for seconds, gain in ((.023, .6), (.051, -.45), (.097, .4), (.149, .25)):
        n = round(seconds * RATE)
        wet[n:n + len(x)] += (x * gain * room)[:len(wet) - n]
    fade = np.sin(np.linspace(0, np.pi / 2, RATE // 100)) ** 2
    wet[:len(fade)] *= fade
    wet[-len(fade):] *= fade[::-1]
    return np.rint(wet * .86 / np.abs(wet).max() * 32767).astype("<i2")


def main():
    voice = PiperVoice.load(os.environ["UT_PIPER_MODEL"])
    voice.config.espeak_voice = "it"
    for number, (actor, parts) in enumerate(LINES, 1):
        ratio, pace, body, room = ACTORS[actor]
        track, starts, at = [], [], 0
        for text, pause in parts:
            x = speak(voice, text, ratio, pace)
            starts.append(round(at / RATE, 2))
            track += [x, np.zeros(round(pause * RATE))]
            at += len(x) + round(pause * RATE)
        data = finish(np.concatenate(track), body, room)
        save(ASSETS / "audio-story" / f"epilogue-{number}.wav", data)
        print(number, actor, f"{len(data) / RATE:.2f} s", "inizio frasi", starts)
    voice.config.espeak_voice = "sq"
    for level, parts in RADIO.items():
        track = []
        for text in parts:
            track += [speak(voice, text, 1.0, 1.12), np.zeros(RATE * 2 // 5)]
        data = broadcast(np.concatenate(track[:-1]), level)
        save(ASSETS / "audio-radio" / f"radio-{level}.wav", data)
        print("radio", level, f"{len(data) / RATE:.2f} s")


if __name__ == "__main__":
    main()
