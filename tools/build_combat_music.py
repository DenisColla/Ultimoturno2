"""Rende i due strati musicali del combattimento, sincronizzati con dark_minor_pad.

    python tools/build_combat_music.py          # poi: python tools/compress_audio.py

Chi ha già le copie .ogg non rifà nulla: per un nuovo master cancellarle prima.

Stessa griglia del tappeto: 64 secondi, 120 pulsazioni al minuto, un accordo ogni 16 secondi
(Dom9, Lab7+, Fam9, Sol7b9). Tutto è sintesi procedurale e deterministica: nessun campione.
assault.wav  · lodra a due pelli, basso ostinato e çifteli pizzicata con la corda di bordone.
climax.wav   · lodra raddoppiata, ottoni gravi e bordone vocale dell'iso-polifonia albanese.
Ogni nota viene sommata in un anello, quindi il punto di giunzione non si sente.
Dipendenze: numpy, scipy.
"""
from pathlib import Path
import wave

import compress_audio
import numpy as np
from scipy import signal

OUT = Path(__file__).resolve().parents[1] / "build_apk/assets/audio-music"
FS = 22050
SECONDS = 64
N = FS * SECONDS
BEAT = .5
TAU = 2 * np.pi
ROOTS = [36, 32, 29, 31]                      # C2, Ab1, F1, G1
CHORDS = [(48, 55, 60, 63), (44, 51, 56, 60), (41, 48, 53, 56), (43, 50, 53, 59)]
# Do minore armonico visto da ciascun accordo: la terza non urta mai quella del tappeto.
SCALES = [(0, 2, 3, 5, 7, 8, 11), (0, 2, 4, 6, 7, 9, 11), (0, 2, 3, 5, 7, 9, 10), (0, 1, 4, 5, 7, 8, 10)]


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def ring(bus, note, when, gain):
    at = (int(round(when * FS)) + np.arange(len(note))) % N
    np.add.at(bus, at, note * gain)


def time(seconds):
    return np.arange(int(seconds * FS)) / FS


def lodra(rng, low=True):
    """Pelle grave battuta con la mazza, o pelle acuta frustata con la bacchetta."""
    t = time(.55 if low else .16)
    noise = rng.standard_normal(len(t)) * np.minimum(1, t / .0015)
    if low:
        phase = TAU * (62 * t + 1.5 * (1 - np.exp(-34 * t)))
        skin = np.sin(phase) * np.exp(-8.5 * t) + .32 * np.sin(1.59 * phase) * np.exp(-15 * t)
        return np.tanh(1.7 * (skin + .22 * noise * np.exp(-120 * t)))
    band = signal.sosfilt(signal.butter(2, (900, 5200), "bandpass", fs=FS, output="sos"), noise)
    return band * np.exp(-42 * t) + .3 * np.sin(TAU * 310 * t) * np.exp(-55 * t)


def pluck(rng, freq, seconds=.5, bright=.5):
    """Corda di Karplus-Strong, accordata con un ritardo frazionario."""
    n, period = int(seconds * FS), FS / freq
    size = int(period - .5)
    frac = period - .5 - size
    burst = rng.uniform(-1, 1, size + 1)
    x = np.zeros(n)
    x[:len(burst)] = burst - burst.mean()
    # y[i] = x[i] + g * media dei due campioni di un periodo prima, con interpolazione lineare
    g = .994 if freq < 300 else .989
    a = np.zeros(size + 3)
    a[0] = 1
    for shift, w in ((0, bright), (1, 1 - bright)):
        a[size + shift] -= g * w * (1 - frac)
        a[size + 1 + shift] -= g * w * frac
    y = signal.lfilter([1], a, x)
    return y * np.minimum(1, (n - np.arange(n)) / (.05 * FS))


def bass(freq, seconds):
    t = time(seconds)
    body = sum(np.sin(TAU * freq * h * t) / h ** 1.25 for h in (1, 2, 3, 4, 5))
    return np.tanh(1.2 * body) * np.exp(-3.2 * t) * np.minimum(1, t * 220) * np.minimum(1, (seconds - t) * 60)


def brass(freq, seconds, swell):
    t = time(seconds)
    env = np.minimum(1, t / swell) * np.minimum(1, (seconds - t) / .18)
    vibrato = 1 + .004 * np.sin(TAU * 5.1 * t) * np.minimum(1, t / .6)
    phase = TAU * np.cumsum(freq * vibrato) / FS
    x = np.zeros_like(t)
    for h in range(1, 15):
        if freq * h > 4200:
            break
        # Gli armonici alti si aprono con la pressione del fiato.
        x += np.sin(h * phase) / h * np.clip(env * 1.55 - h * .085, 0, 1)
    return x * env


def voices(rng, freq, seconds):
    """Coro sull'«e» tenuta: tre cantori per lato, formanti fisse."""
    t = time(seconds)
    x = np.zeros_like(t)
    for _ in range(5):
        cents = rng.uniform(-9, 9) + 9 * np.sin(TAU * rng.uniform(4.3, 5.6) * t + rng.uniform(0, 6))
        phase = TAU * np.cumsum(freq * 2 ** (cents / 1200)) / FS + rng.uniform(0, 6)
        x += sum(np.sin(h * phase) / h for h in range(1, 16) if freq * h < 3600)
    out = np.zeros_like(t)
    for f, bw, amp in ((480, 90, 1), (1720, 160, .42), (2480, 220, .2)):
        b, a = signal.iirpeak(f, f / bw, fs=FS)
        out += amp * signal.lfilter(b, a, x)
    return out * np.minimum(1, t / 1.1) * np.minimum(1, (seconds - t) / 1.4)


def room(bus, rng, amount, seconds=1.1):
    t = time(seconds)
    ir = signal.sosfilt(signal.butter(2, (180, 3800), "bandpass", fs=FS, output="sos"), rng.standard_normal(len(t)))
    ir *= np.exp(-5.5 * t)
    ir /= np.linalg.norm(ir)
    return bus + amount * np.fft.irfft(np.fft.rfft(bus) * np.fft.rfft(ir, n=N), n=N)


def finish(bus, peak=.8):
    bus = signal.sosfiltfilt(signal.butter(2, 34, "highpass", fs=FS, output="sos"), np.concatenate([bus, bus, bus]))[N:2 * N]
    bus = np.tanh(bus / np.max(np.abs(bus)) * 1.9)
    return bus * peak / np.max(np.abs(bus))


def assault():
    rng = np.random.default_rng(1912)
    bus = np.zeros(N)
    lows, highs = [lodra(rng) for _ in range(4)], [lodra(rng, False) for _ in range(4)]
    # Ritmo di valle in due battute: 3+3+2 sulla pelle grave, bacchetta sui contrattempi.
    for bar in range(32):
        at = bar * 4 * BEAT
        for i, step in enumerate((0, 3, 6, 8, 11, 14)):
            ring(bus, lows[(bar + i) % 4], at + step * BEAT / 4, 1.0 if step in (0, 8) else .62)
        for step in range(16):
            if step % 2 or step in (4, 12):
                ring(bus, highs[(bar * 3 + step) % 4], at + step * BEAT / 4, .30 if step in (4, 12) else .13 + .05 * (step % 3 == 0))
        if bar % 8 == 7:
            for step in range(8):
                ring(bus, lows[step % 4], at + (12 + step / 2) * BEAT / 4, .28 + .06 * step)
        root = ROOTS[bar // 8]
        for step, up in enumerate((0, 0, 12, 0, 0, SCALES[bar // 8][1], 12, 7)):
            ring(bus, bass(hz(root + up), .27), at + step * BEAT / 2, .42)
        # Çifteli: la corda bassa resta ferma, quella acuta gira su quattro gradi.
        line = ((0, 1, 2, 1, 0, 2, 1, 0), (2, 3, 4, 3, 2, 1, 2, 0))[bar % 2]
        for step, degree in enumerate(line):
            when = at + step * BEAT / 2
            ring(bus, pluck(rng, hz(root + 24), .4), when, .16)
            ring(bus, pluck(rng, hz(root + 36 + SCALES[bar // 8][degree]), .42, .6), when + .012, .26 if step % 2 == 0 else .18)
    return finish(room(bus, rng, .20))


def climax():
    rng = np.random.default_rng(1443)
    bus = np.zeros(N)
    lows, highs = [lodra(rng) for _ in range(4)], [lodra(rng, False) for _ in range(4)]
    for bar in range(32):
        at = bar * 4 * BEAT
        for step in range(16):
            hit = step in (0, 3, 6, 10, 12)
            ring(bus, lows[(bar + step) % 4], at + step * BEAT / 4, (.95 if step == 0 else .6) if hit else .20)
            ring(bus, highs[(bar + step * 3) % 4], at + step * BEAT / 4, .27 if step % 4 == 0 else .12)
        chord, root = CHORDS[bar // 8], ROOTS[bar // 8]
        # Ottoni: chiamata breve in levare, poi l'accordo che cresce a fine frase.
        for step in ((0, 6, 12) if bar % 2 == 0 else (0, 3, 6)):
            for i, note in enumerate(chord[:3]):
                ring(bus, brass(hz(note), .34, .03), at + step * BEAT / 4, .30 - .05 * i)
        if bar % 4 == 3:
            for i, note in enumerate(chord):
                ring(bus, brass(hz(note), 1.9, 1.2), at + .1, .24 - .02 * i)
        # Lamento sulla scala dell'accordo, una nota ogni due tempi.
        for i, degree in enumerate(((4, 5), (4, 3), (2, 3), (1, 0))[bar % 4]):
            ring(bus, brass(hz(root + 36 + SCALES[bar // 8][degree]), .98, .09), at + i * 2 * BEAT, .20)
    for i, root in enumerate(ROOTS):
        for half in (0, 8):
            for up, gain in ((12, .20), (19, .13), (24, .11)):
                ring(bus, voices(rng, hz(root + up), 9.2), i * 16 + half - .6, gain)
    return finish(room(bus, rng, .26, 1.6))


def generate(assets=OUT.parent, check_only=False):
    paths = []
    for name, render in (("assault", assault), ("climax", climax)):
        target = Path(assets) / "audio-music" / f"{name}.wav"
        packed = target.with_suffix(".ogg")
        if packed.is_file():
            compress_audio.inspect(packed)
            paths.append(packed)
            continue
        if check_only:
            raise FileNotFoundError(packed)
        x = render()
        jump, usual = abs(x[0] - x[-1]), np.sqrt(np.mean(np.diff(x) ** 2))
        assert len(x) == N and np.isfinite(x).all() and jump < 6 * usual, (name, jump, usual)
        with wave.open(str(target), "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(FS)
            wav.writeframes(np.rint(x * 32767).astype("<i2").tobytes())
        print(f"{name}: {SECONDS} s, RMS {np.sqrt(np.mean(x ** 2)):.3f}, giunzione {jump:.4f}")
        paths.append(target)
    return paths


if __name__ == "__main__":
    generate()
