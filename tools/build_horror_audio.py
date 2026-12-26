"""Crea i WAV mancanti di Ultimo Turno e li rilegge per il collaudo.

    python tools/build_horror_audio.py
    python tools/build_horror_audio.py --check-only

Dipendenze: numpy, scipy. Tutte le sorgenti sono procedurali e deterministiche.
I suoni originali della build (inclusi horror_ost.wav e voices.json) restano
intatti. Il mixer del gioco gestisce gain, intervalli, voci simultanee e ducking.
"""
from __future__ import annotations

import argparse
import os
from pathlib import Path
import wave

import numpy as np
import compress_audio
from scipy import fft, signal
from scipy.interpolate import PchipInterpolator


ASSETS = Path(__file__).resolve().parents[1] / "build_apk" / "assets"
VOICE_FS = 22050
FX_FS = 44100
MUSIC_FS = 22050
TAU = np.pi * 2


def seconds(duration, fs):
    return np.arange(round(duration * fs)) / fs


def rms(a):
    return float(np.mean(np.square(a)) ** 0.5)


def unit(a):
    return a / max(1e-8, rms(a))


def norm(a, peak=0.82):
    return a * (peak / max(1e-8, abs(a).max()))


def filter_band(a, low, high, fs, order=3):
    sos = signal.butter(order, (low, high), btype="bandpass", fs=fs, output="sos")
    return signal.sosfilt(sos, a, axis=0)


def curve(t, nodes):
    x, y = zip(*nodes)
    return PchipInterpolator(x, y)(np.clip(t, x[0], x[-1]))


def drift(rng, t, rate):
    x = np.arange(-1, int(t[-1] * rate) + 3) / rate
    return PchipInterpolator(x, rng.standard_normal(len(x)))(t)


def taper(x, fs, start=.003, end=.035):
    for data, duration in ((x, start), (x[::-1], end)):
        n = min(len(x), max(1, round(duration * fs)))
        ramp = np.sin(np.linspace(0, TAU / 4, n)) ** 2
        data[:n] *= ramp.reshape((n,) + (1,) * (x.ndim - 1))
    return x


def overlay(dest, src, when, fs):
    start = int(round(when * fs))
    n = min(len(src), len(dest) - start)
    if start >= 0 and n > 0:
        dest[start:start + n] += src[:n]


def cavity(a, f, bw, fs):
    # Resonance of an air cavity driven by turbulent flow.
    b, d = signal.iirpeak(f, f / bw, fs=fs)
    return unit(signal.lfilter(b, d, a))


def throat(rng, t, f0, openness, grit, fs):
    """Air pulses with asymmetric closure, creak and shifting vowel shapes."""
    flutter = 0.023 * drift(rng, t, 28) + 0.012 * drift(rng, t, 106)
    pitch = f0 * np.clip(1 + flutter + 0.03 * drift(rng, t, 5), .7, 1.35)
    cycles = np.cumsum(pitch) / fs
    phase = cycles % 1
    opening = np.clip(.62 + .07 * drift(rng, t, 18), .42, .84)
    u = np.minimum(phase / opening, 1)
    # Smooth airflow pulse with a faster closing edge. Differentiate to obtain
    # radiated pressure and vary each cycle independently, including dropouts.
    flow = np.where(u < .7, np.sin(u * np.pi / 1.4) ** 2,
                    np.cos((u - .7) * np.pi / .6) ** 2)
    shimmer = rng.uniform(.48, 1.15, int(cycles[-1]) + 1)
    shimmer[::2] *= 1 - .6 * grit
    emission = np.gradient(flow) * shimmer[cycles.astype(int)]
    air = rng.standard_normal(len(t)) * (.3 + flow)
    breath = unit(filter_band(air, 116, 5100, fs))
    excitation = unit(emission) + (.17 + grit * .45) * breath
    scale = rng.uniform(.91, 1.08)
    # Interpolate between three vocal tract resonances as the mouth opens.
    vowel = np.zeros_like(t)
    for i, formants in enumerate(((310, 930, 2100), (525, 1110, 2390),
                                  (763, 1350, 2760))):
        weight = np.maximum(0, 1 - abs(openness * 2 - i))
        for f, bw, amp in zip(formants, (130, 170, 290), (1, .63, .22)):
            vowel += weight * amp * cavity(excitation, f * scale, bw, fs)
    vowel += grit * .55 * unit(filter_band(excitation, 50, 365, fs))
    return np.tanh(.67 * vowel) + .09 * breath


def corridor_room(rng, dry, fs):
    """Binaural early reflections and a diffuse, frequency-dependent late tail."""
    t = seconds(4.5, fs)
    shared = rng.normal(size=len(t))
    channels = []
    for side in (-1, 1):
        field = .52 * shared + .86 * rng.normal(size=len(t))
        late = (unit(filter_band(field, 90, 825, fs)) * np.exp(-2.01*t)
                + .74 * unit(filter_band(field, 825, 4050, fs)) * np.exp(-3.33*t))
        late *= np.minimum(1, np.maximum(0, t - .034) / .084) ** 2
        ir = 1.38 * late / np.linalg.norm(late)
        ir[int((.041 + side * .00029) * fs)] = .53 - side * .033
        for i, delay in enumerate((.054, .069, .089, .111, .14, .178, .235, .323, .458)):
            position = round((delay + rng.uniform(-.002, .002)) * fs)
            ir[position] += (-1)**i * rng.uniform(.25, .48) * np.exp(-3.7*delay)
        channels.append(signal.fftconvolve(dry, ir))
    return np.stack(channels, axis=1)


def corridor(index):
    fs = VOICE_FS
    rng = np.random.default_rng(42_710 + index)
    duration, pitches, strength = [
        (2.92, [139, 221, 370, 419, 371, 289, 106], [0, .35, 1, .78, .65, .35, 0]),
        (3.17, [160, 288, 224, 376, 445, 295, 148], [0, .81, .1, 1, .8, .48, 0]),
        (2.53, [121, 177, 251, 231, 329, 216, 84], [0, .43, .95, .38, 1, .29, 0]),
        (3.46, [261, 401, 451, 387, 245, 204, 121], [0, .74, 1, .88, .41, .18, 0]),
        (3.05, [115, 173, 274, 243, 339, 225, 113], [0, .49, .95, .08, .73, .67, 0]),
    ][index - 1]
    t = seconds(duration, fs)
    u = t / duration
    knots = [0, .066, .235, .395, .59, .87, 1]
    env = curve(u, list(zip(knots, strength)))
    f0 = curve(u, list(zip(knots, pitches)))
    f0 *= 1 + .047 * np.sin(TAU * (5.1*t + .15*drift(rng, t, 3)))
    openness = np.clip(.1 + env * .85 + .084 * drift(rng, t, 5), 0, 1)
    voice = throat(rng, t, f0, openness, .68, fs)
    cry = voice * env * np.clip(.86 + .165*drift(rng, t, 32), .25, 1.13)
    cry += .13 * unit(filter_band(rng.normal(size=len(t)), 150, 1780, fs)) * env**.52
    room = corridor_room(rng, taper(cry, fs), fs)
    # The low pass is baked into the new files, independent of the runtime bus.
    sos = signal.butter(14, 1510, fs=fs, output="sos")
    wet = signal.sosfiltfilt(sos, room, axis=0)
    return norm(taper(wet, fs, .015, .35), .82)


def breath(index):
    fs = VOICE_FS
    rng = np.random.default_rng(96_000 + index)
    t = seconds((1.63, 2.01, 2.38, 1.86)[index-1], fs)
    u = t / t[-1]
    inhale = index % 2 == 0
    env = curve(u, [(0, 0), (.09, .47), (.24, .89), (.41, .5), (.51, .21),
                    (.63, .72), (.79, .64), (1, 0)])
    if inhale:
        env = env[::-1]
    f0 = 53 + index * 6 + (24*u if inhale else 33*(1-u)) + 7 * drift(rng, t, 9)
    wet = throat(rng, t, f0, .19 + .51 * env, .96, fs)
    air = unit(filter_band(rng.normal(size=len(t)), 260, 3900, fs))
    air = .49 * cavity(air, rng.uniform(460, 1100), 180, fs) + .42 * air
    friction = np.clip(.76 + .25 * drift(rng, t, 23), .22, 1.22)
    x = (wet * (1.24 if not inhale else .63) + air * (.32 if not inhale else .54))
    x *= friction * env
    # Short irregular throat clicks are embedded in the exhale.
    for _ in range(17):
        when = rng.uniform(.07, t[-1] - .15)
        q = seconds(.033, fs)
        pop = np.sin(TAU * rng.uniform(350, 920) * q * (1 + 16 * q))
        overlay(x, pop * np.exp(-255*q) * rng.uniform(.07, .32), when, fs)
    return norm(taper(filter_band(np.tanh(x), 55, 3850, fs), fs), .77)


def gore(index):
    """Layered low impact, irregular tear, droplets and a short wet tail."""
    rng = np.random.default_rng(71_924 + index)
    fs = FX_FS
    t = seconds((.69, .81, .77, .92)[index-1], fs)
    x = np.zeros_like(t)
    q = seconds(.29, fs)
    thud = np.sin(TAU * (q * rng.uniform(43, 69) + 1.72 * (1 - np.exp(-81*q))))
    thud += .41 * unit(filter_band(rng.normal(size=len(q)), 66, 355, fs))
    overlay(x, 1.52 * taper(thud * np.exp(-22*q), fs, .002), .012, fs)
    tear_end = .24 + index * .035
    for when in np.sort(rng.uniform(.016, tear_end, 42)):
        q = seconds(rng.uniform(.015, .067), fs)
        fiber = rng.normal(size=len(q))
        y = unit(filter_band(fiber, 236, rng.uniform(1200, 4700), fs))
        y += .52 * cavity(fiber, rng.uniform(210, 560), 165, fs)
        y *= rng.uniform(.09, .46) * np.exp(-rng.uniform(82, 189)*q)
        overlay(x, taper(y, fs, .00046, .004), when, fs)
    for when in rng.triangular(.014, tear_end, t[-1] - .12, 73):
        q = seconds(rng.uniform(.021, .087), fs)
        f = rng.uniform(219, 1520)
        drop = np.sin(TAU * (q*f + 3.2*(1 - np.exp(-111*q))))
        drop += .27 * unit(filter_band(rng.normal(size=len(q)), 785, 7150, fs))
        y = drop * rng.uniform(.05, .61) * np.exp(-rng.uniform(62, 177)*q)
        overlay(x, taper(y, fs, .0011, .005), when, fs)
    return norm(taper(np.tanh(1.05 * x), fs), .8)


def metal(rng, fs, weight):
    """Foley impulse with damped, inharmonic metallic modes."""
    t = seconds(.245, fs)
    y = np.zeros_like(t)
    for f, amp, decay in ((310, 1, 58), (678, .62, 34), (1325, .47, 37),
                          (2231, .34, 24), (4174, .26, 19), (6406, .11, 42)):
        freq = f * weight * rng.uniform(.97, 1.031)
        y += amp * np.sin(TAU * freq * t) * np.exp(-decay * t)
    n = rng.normal(size=len(t))
    y += unit(filter_band(n, 240, 7850, fs)) * 1.7 * np.exp(-190*t)
    y += unit(filter_band(n, 130, 789, fs)) * .93 * np.exp(-97*t)
    return taper(y, fs, .0004)


def reload_fx(index):
    rng = np.random.default_rng(83_521 + index)
    fs = FX_FS
    speed = (1, .79, 1.19)[index-1]
    t = seconds(.87 * speed + .25, fs)
    x = np.zeros_like(t)
    for delay, weight, amp in ((.013, 1.13, .5), (.066, .93, .69), (.183, 1.26, .24),
                               (.49, .66, 1.05), (.531, 1.07, .41), (.664, 1.14, .33),
                               (.789, .88, .88), (.817, 1.2, .26)):
        click = metal(rng, fs, weight * (1.02, 1.11, .87)[index-1])
        overlay(x, click * amp, delay * speed + rng.uniform(-.004, .004), fs)
    for delay, length, band, gain in ((.08, .2, (127, 1491), .063),
                                      (.34, .148, (700, 4380), .123),
                                      (.648, .14, (980, 6915), .22)):
        q = seconds(length*speed, fs)
        rub = unit(filter_band(rng.normal(size=len(q)), *band, fs))
        rub *= np.sin(np.pi * q/q[-1]) * np.clip(.82 + .33*drift(rng, q, 96), 0, 1.45)
        overlay(x, gain * rub, delay*speed, fs)
    return norm(taper(np.tanh(.65 * x), fs, .001, .046), .84)


# Four 16-second measures. Keep the ninth audible even on small speakers.
CHORDS = (
    (24, 36, 43, 48, 51, 58, 62),  # Cm9
    (32, 39, 44, 48, 51, 55, 60),  # Abmaj7
    (29, 36, 41, 48, 51, 56, 55),  # Fm9
    (31, 38, 43, 47, 53, 56, 62),  # G7(b9)
)


def pad():
    """Blend overlapping bowed harmonics on a ring, then resample by FFT."""
    rng = np.random.default_rng(12_009)
    fs = 4410
    whole = seconds(64, fs)
    bus = np.zeros((len(whole), 2))
    for bar, chord in enumerate(CHORDS):
        for voice, midi in enumerate(chord):
            root = 440 * 2 ** ((midi - 69) / 12)
            weight = (1.05, .66, .52, .45, .34, .31, .25)[voice]
            t = seconds(22, fs)
            env = curve(t, [(0, 0), (2, .26), (5.7, .94), (8.5, 1),
                            (12, .82), (15.8, .92), (19, .45), (22, 0)])
            env *= np.clip(1 + .063*drift(rng, t, .39), .72, 1.19)
            pan = (0, -.09, .15, -.31, .26, .42, -.38)[voice]
            start = bar * 16 - 3 + rng.uniform(-.43, .43)
            circular = (int(start * fs) + np.arange(len(t))) % len(bus)
            # The sub layer stays centered. Upper strings use two independent bows.
            for side in ((0,) if voice == 0 else (-1, 1)):
                pitch = root * 2 ** ((side*3.1 + 1.7*drift(rng, t, .57)) / 1200)
                phase = rng.uniform(0, TAU) + TAU * np.cumsum(pitch) / fs
                p = pan + .27*side
                wavelet = np.zeros_like(t)
                for harm, amp in ((1, 1), (2, .32), (3, .11), (4, .067), (5, .03)):
                    if root * harm >= 830:
                        continue
                    bow = .97 + .17 * drift(rng, t, .28 + harm*.15)
                    wavelet += amp * bow * np.sin(harm*phase + rng.uniform(0, TAU))
                wavelet *= env * weight * (1 if voice == 0 else .65)
                bus[circular] += wavelet[:, None] * np.sqrt([1 - p, 1 + p])

    # C pedal at exact bin frequencies so the seam is phase-continuous.
    pedal = np.sin(TAU * round(32.7032 * 64) * whole / 64)
    bus += (.16 * pedal * (1 + .21*np.cos(TAU * whole / 32)))[:, None]
    # Crossfeed and diffuse circular convolution. No truncated reverb at t=64.
    ir_t = seconds(5, fs)
    for ch in range(2):
        ir = filter_band(rng.normal(size=len(ir_t)), 100, 824, fs)
        ir *= np.exp(-ir_t * 1.48) * np.minimum(1, ir_t/.15)
        ir /= np.linalg.norm(ir)
        tail = fft.irfft(fft.rfft(bus[:, ch]) * fft.rfft(ir, n=len(bus)))
        bus[:, ch] += .22 * tail
    bus = .95 * bus + .05 * np.roll(bus[:, ::-1], int(.172 * fs), axis=0)
    coated = np.tanh(.41*bus)
    f = fft.rfftfreq(len(bus), 1 / fs)
    response = np.cos(np.clip((f - 680) / 148, 0, 1) * np.pi/2)**2
    response[f >= 828] = 0
    response[f < 22] = 0
    spectra = fft.rfft(coated, axis=0) * response[:, None]
    rendered = fft.irfft(spectra, n=64 * MUSIC_FS, axis=0) * (MUSIC_FS/fs)
    return norm(rendered, .72)


def jobs():
    for name, count, fs, fn in (
        ("audio-zombie/corridor_dark", 5, VOICE_FS, corridor),
        ("audio-zombie/breath", 4, VOICE_FS, breath),
        ("audio-sfx/gore_tear", 4, FX_FS, gore),
        ("audio-sfx/reload", 3, FX_FS, reload_fx),
    ):
        for i in range(1, count+1):
            yield f"{name}_{i}.wav", fs, fn, (i,)
    yield "audio-music/dark_minor_pad.wav", MUSIC_FS, pad, ()


def above_db(x, fs, cutoff):
    power = np.abs(fft.rfft(x, axis=0)) ** 2
    high = power[fft.rfftfreq(len(x), 1/fs) >= cutoff]
    return 10 * np.log10(max(1e-20, high.sum()/power.sum()))


def inspect(path, fs, fn):
    with wave.open(str(path), "rb") as wav:
        channels = 2 if fn in (pad, corridor) else 1
        if (wav.getframerate(), wav.getnchannels(), wav.getsampwidth(), wav.getcomptype()) != (
                fs, channels, 2, "NONE"):
            raise ValueError("Formato PCM inatteso")
        n = wav.getnframes()
        data = wav.readframes(n)
        if len(data) != n * channels * 2 or n < fs/2:
            raise ValueError("File vuoto o troncato")
    x = np.frombuffer(data, dtype="<i2").reshape(n, channels) / 32768
    peak = np.max(abs(x))
    if not .25 < peak < .99 or np.min(np.std(x, axis=0)) < .012:
        raise ValueError("Silenzio o clipping")
    msg = f"{n/fs:5.2f}s  peak {peak:.3f}  RMS {rms(x):.3f}"
    if fn in (pad, corridor):
        cutoff = 850 if fn is pad else 1700
        residual = above_db(x, fs, cutoff)
        if residual > (-74 if fn is pad else -36):
            raise ValueError(f"Residuo {residual:.1f} dB sopra {cutoff} Hz")
        msg += f"  >= {cutoff} Hz {residual:.1f} dB"
    if fn is pad:
        if n != 64 * fs:
            raise ValueError("Durata diversa da 64 s")
        jump = np.max(abs(x[0] - x[-1]))
        if jump > 4 * rms(np.diff(x, axis=0)):
            raise ValueError("Discontinuita' al punto di loop")
        for bar, chord in enumerate(CHORDS):
            segment = x[(bar*16+4)*fs:(bar*16+12)*fs]
            energy = abs(fft.rfft(segment * np.hanning(len(segment))[:, None], axis=0))**2
            bins = fft.rfftfreq(len(segment), 1/fs)
            for note in chord:
                root = 440 * 2 ** ((note - 69) / 12)
                if energy[abs(bins - root) < max(.5, root*.013)].sum() < .0008*energy.sum():
                    raise ValueError(f"Nota {note} assente nella battuta {bar+1}")
        msg += f"  seam {jump:.6f}  Cm9 Abmaj7 Fm9 G7b9"
    return msg


def generate(assets=ASSETS, check_only=False):
    paths = []
    for rel, fs, fn, args in jobs():
        path = Path(assets) / rel
        packed = path.with_suffix(".ogg")
        if packed.is_file():  # Already compressed. Delete it to render a new master.
            compress_audio.inspect(packed)
            paths.append(packed)
            continue
        action = "OK"
        try:
            report = inspect(path, fs, fn)
        except (FileNotFoundError, wave.Error, EOFError, ValueError):
            if check_only:
                raise
            path.parent.mkdir(exist_ok=True, parents=True)
            tmp = path.with_suffix(f".{os.getpid()}.wav.tmp")
            try:
                samples = fn(*args)
                with wave.open(str(tmp), "wb") as wav:
                    wav.setnchannels(1 if samples.ndim == 1 else samples.shape[1])
                    wav.setframerate(fs)
                    wav.setsampwidth(2)
                    wav.writeframes(np.rint(samples*32767).astype("<i2").tobytes())
                inspect(tmp, fs, fn)
                os.replace(tmp, path)
                report = inspect(path, fs, fn)
                action = "NEW"
            finally:
                tmp.unlink(missing_ok=True)
        print(f"{action:>3}  {rel:34s}  {report}", flush=True)
        paths.append(path)
    return paths


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--assets", default=ASSETS, type=Path)
    cli.add_argument("--check-only", action="store_true")
    options = cli.parse_args()
    generate(options.assets, options.check_only)
