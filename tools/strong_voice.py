"""Voce piena e decisa per le battute sintetiche: chi parla deve gridare, non sussurrare.

Le voci di sintesi hanno quasi tutta l'energia sotto i 500 Hz, che l'altoparlante di un telefono
non riproduce: restano solo soffio e consonanti. Qui la voce sale di tono come in un grido, perde
il soffio e porta l'energia tra 700 e 4000 Hz, dove stanno le parole. Serve pyworld.
"""
from __future__ import annotations

import numpy as np
import pyworld
from scipy import ndimage, signal

RATE = 48_000


def loudness(x, fs=RATE):
    """Livello percepito (pesatura K, senza pause), in LUFS."""
    y = signal.lfilter([1.53512486, -2.69169619, 1.19839281], [1, -1.69065929, .73248077], x)
    y = signal.lfilter([1, -2, 1], [1, -1.99004745, .99007225], y)
    size = round(.1 * fs)
    power = np.add.reduceat(y * y, np.arange(0, len(y), size)) / size
    loud = power[power > power.max() * .01]
    return -.691 + 10 * np.log10(loud.mean())


def shelf_curve(freq, points):
    return np.interp(np.log(np.maximum(freq, 30)), np.log([p[0] for p in points]), [p[1] for p in points])


def shout(x, fs, pitch=1.35, formant=1.05, target=170.):
    """Ricostruisce la voce con lo sforzo di chi grida: tono su, meno soffio, formanti in vista."""
    x = np.asarray(x, float)
    f0, t = pyworld.harvest(x, fs, f0_floor=60, f0_ceil=450)
    envelope = pyworld.cheaptrick(x, f0, t, fs)
    breath = pyworld.d4c(x, f0, t, fs)
    voiced = f0 > 0
    if voiced.sum() > 8:
        middle = np.median(f0[voiced])
        # Chi è già acuto sale meno; l'intonazione si allarga, come in una frase detta con forza.
        gain = min(pitch, target / middle) if middle < target else 1
        f0 = np.where(voiced, middle * gain * (np.maximum(f0, 1) / middle) ** 1.25, 0)
        breath[voiced] = breath[voiced] ** 1.9
    freq = np.linspace(0, fs / 2, envelope.shape[1])
    envelope = np.stack([np.interp(freq / formant, freq, row) for row in envelope])
    y = pyworld.synthesize(np.ascontiguousarray(f0), np.ascontiguousarray(envelope), np.ascontiguousarray(breath), fs)
    return y[:len(x)] if len(y) >= len(x) else np.pad(y, (0, len(x) - len(y)))


def balance(x, fs, amount=1.):
    """Avvicina lo spettro medio a quello di una voce registrata mentre grida."""
    want = [(100, -9), (200, -2), (400, 0), (700, 0), (1200, -1), (2000, -5), (3200, -8), (5000, -14), (8000, -20), (11000, -26)]
    n = 4096
    freq, power = signal.welch(x, fs, nperseg=n)
    smooth = np.empty_like(power)
    for i, f in enumerate(freq):
        band = (freq >= f / 1.35) & (freq <= max(f * 1.35, 40))
        smooth[i] = power[band].mean()
    have = 10 * np.log10(smooth + 1e-14)
    core = (freq > 200) & (freq < 4000)
    ideal = shelf_curve(freq, want)
    diff = ideal - have
    diff -= np.median(diff[core])
    diff = np.clip(diff * amount, -14, 16)
    diff[freq < 90] = -18
    diff[freq > 11000] = np.minimum(diff[freq > 11000], 0)
    fir = signal.firwin2(1025, freq / (fs / 2), 10 ** (diff / 20), window="hann")
    return signal.fftconvolve(x, fir)[512:512 + len(x)]


def strengthen(x, fs, pitch=1.35, formant=1.05, target=170., level=-10.5, resynth=True):
    """Dalla battuta grezza alla voce finita a 48 kHz, mono, da -1 a 1."""
    x = np.asarray(x, float)
    if resynth:
        x = shout(x, fs, pitch, formant, target)
    x = balance(x, fs)
    x = signal.resample_poly(x, RATE, fs) if fs != RATE else x
    # Le sillabe deboli salgono, i picchi si arrotondano: ogni parola arriva allo stesso livello.
    envelope = np.sqrt(np.maximum(ndimage.uniform_filter1d(x * x, round(RATE * .06)), 0)) + 1e-9
    top = np.percentile(envelope, 95)
    x = x * np.clip((top / envelope) ** .5, 1, 2.6) * np.clip((envelope / top) / .03, 0, 1)
    for _ in range(4):
        x = np.tanh(x * 10 ** ((level - loudness(x)) / 20) / .89) * .89
    active = np.flatnonzero(np.abs(x) > .02)
    x = x[max(0, active[0] - round(.012 * RATE)):active[-1] + round(.09 * RATE)]
    x = np.pad(x, (round(.006 * RATE), 0))
    fade = round(.05 * RATE)
    x[-fade:] *= np.linspace(1, 0, fade) ** 2
    return x
