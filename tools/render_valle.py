"""Musica del menu: una valle popolare del Nord, scritta per il gioco.

Melodia, forma e arrangiamento originali: nessuna registrazione e nessun brano altrui.
Dal repertorio di Kosovo e Alta Albania vengono i modi di suonare:
- çifteli accordata si-mi: la mano destra non si ferma mai (sedicesimi giù-su, accento 3+3+2),
  la corda bassa resta sempre a vuoto e quella acuta canta, con mordenti;
- modo frigio con la terza che sale (mi fa sol# la si do re), cadenza fa-mi;
- sharki nel registro grave, lodra a mazza e bacchetta, def con i sonagli, battimani;
- fyell che risponde alla çifteli e coro tenuto sull'iso.
Tutto è sintesi deterministica. Il giro si chiude ad anello.

    python tools/render_valle.py && python tools/compress_audio.py
"""
from functools import lru_cache
from pathlib import Path
import wave

import compress_audio
import numpy as np
from scipy import signal

RATE = 24000
STEP = 60 / 126 / 4                       # un sedicesimo a 126
BARS = 64                                 # battute di 2/4: otto sedicesimi
ASSETS = Path(__file__).resolve().parents[1] / "build_apk/assets"
NAME = "audio-music/valle.wav"
N = round(RATE * STEP * 8 * BARS)
TAU = 2 * np.pi
RNG = np.random.default_rng(1912)
NOTE = {"B,": 59, "E": 64, "F": 65, "G": 67, "G+": 68, "A": 69, "B": 71, "C": 72, "D": 74, "e": 76, "f": 77, "g+": 80, "a": 81}

# nota+durata in sedicesimi, separati da spazi; ogni riga di quattro battute fa 32 sedicesimi.
A = "E:2 G+:1 A:1 B:2 B:2  C:1 B:1 A:1 G+:1 A:2 B:2  A:1 G+:1 F:1 G+:1 A:2 G+:2  F:1 G+:1 F:1 E:1 E:4"
A2 = "E:2 G+:1 A:1 B:2 e:2  D:1 C:1 B:1 A:1 B:4  C:1 B:1 A:1 G+:1 F:2 G+:2  A:1 G+:1 F:1 G+:1 E:4"
B = "e:2 D:1 C:1 B:2 e:2  D:1 C:1 B:1 C:1 D:2 B:2  C:2 B:1 A:1 G+:1 A:1 B:2  A:1 G+:1 F:1 G+:1 E:4"
B2 = "e:1 f:1 e:1 D:1 C:2 D:2  e:2 D:1 C:1 B:4  C:1 D:1 C:1 B:1 A:1 B:1 A:1 G+:1  F:2 G+:1 F:1 E:4"
C = ("B:6 A:1 B:1  C:4 B:4  A:2 B:1 A:1 G+:2 F:2  G+:8  "
     "A:6 G+:1 A:1  B:3 A:1 G+:2 F:2  F:2 G+:2 A:1 G+:1 F:2  E:8")
D = "E:1 E:1 F:1 E:1 G+:1 E:1 F:1 E:1  E:1 E:1 A:1 E:1 G+:1 E:1 F:1 E:1  B:1 E:1 A:1 E:1 G+:1 E:1 F:1 E:1  F:1 F:1 G+:1 F:1 E:4"
ROOTS = {"A": "EAFE", "A2": "EDFE", "B": "ADAE", "B2": "AEDE", "C": "EAFEAEFE", "D": "EEEF"}
LINES = {"A": A, "A2": A2, "B": B, "B2": B2, "C": C, "D": D}
ROOT = {"E": 40, "F": 41, "A": 45, "D": 38}
# sezione, chi canta: c çifteli, f fyell, t terza sotto; quanta percussione; battimani, iso
FORM = [("D", "c", 0, 0, 0), ("A", "c", 1, 0, 0), ("A2", "c", 2, 0, 0), ("B", "cf", 2, 0, 0), ("B2", "cf", 2, 0, 0),
        ("A", "ct", 2, 1, 0), ("D", "c", 1, 1, 0), ("C", "f", 1, 0, 1), ("C", "cft", 2, 0, 1), ("B", "cft", 3, 1, 0), ("B2", "cft", 3, 1, 0),
        ("A", "cft", 3, 1, 1), ("A2", "cft", 3, 1, 1), ("D", "c", 2, 1, 0)]


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def score(name):
    at, out = 0, []
    for word in LINES[name].split():
        note, length = word.split(":")
        out.append((at, NOTE[note], int(length)))
        at += int(length)
    assert at == 8 * len(ROOTS[name]), (name, at)
    return out, at


@lru_cache(None)
def string(midi, take, bright, seconds=1.1):
    """Corda pizzicata dal plettro: ritardo frazionario, pettine del punto d'attacco, due corde quasi unisone."""
    rng, n, total = np.random.default_rng((midi, take)), int(seconds * RATE), 0
    for cents, level in ((0, 1), (4.5, .55)):
        period = RATE / (hz(midi) * 2 ** (cents / 1200))
        size = int(period - .5)
        frac = period - .5 - size
        burst = signal.lfilter([bright], [1, bright - 1], rng.uniform(-1, 1, size + 1))
        x = np.zeros(n)
        x[:size + 1] = burst - burst.mean()
        near = max(1, round(period * .14))
        x[near:] -= .85 * x[:-near].copy()
        loss = .9965 if midi < 55 else .9945
        a = np.zeros(size + 3)
        a[0] = 1
        for shift, w in ((0, .62), (1, .38)):
            a[size + shift] -= loss * w * (1 - frac)
            a[size + 1 + shift] -= loss * w * frac
        total = total + level * signal.lfilter([1], a, x)
    t = np.arange(n) / RATE
    click = rng.normal(0, 1, n) * np.exp(-t * 420)
    total = total / np.sqrt(np.mean(total[:2400] ** 2)) + .32 * click
    return total * np.minimum(1, t * 2500)


class Bus:
    def __init__(self):
        self.x = np.zeros(N)

    def add(self, sound, when, gain, hold=None, fade=.010):
        if hold:
            n = min(len(sound), int((hold + fade) * RATE))
            sound = sound[:n].copy()
            k = min(n, int(fade * RATE))
            sound[-k:] *= np.linspace(1, 0, k)
        at = (int(round(when * RATE)) + np.arange(len(sound))) % N
        np.add.at(self.x, at, sound * gain)


def cifteli(bus, notes, start, third=False):
    """Un colpo per sedicesimo: la corda di canto e quella a vuoto, a pochi millesimi l'una dall'altra."""
    accent = (1, .56, .70, .95, .56, .70, .92, .62)
    for at, midi, length in notes:
        for k in range(length):
            step = at + k
            down = step % 2 == 0
            when = start + step * STEP + (.010 * STEP / .119 if not down else 0) + RNG.uniform(-.003, .003)
            loud = accent[step % 8] * RNG.uniform(.92, 1.05) * (1 if k == 0 else .74)
            take = int(RNG.integers(4))
            pitch = midi
            if third:
                pitch = {64: 59, 65: 62, 67: 64, 68: 65, 69: 65, 71: 68, 72: 69, 74: 71, 76: 72, 77: 74}.get(midi, midi - 5)
            # Mordente sulle note che portano la frase.
            if k == 0 and length >= 2 and not third and step % 4 == 0:
                up = {64: 65, 65: 68, 68: 69, 69: 71, 71: 72, 72: 74, 74: 76, 76: 77}.get(midi, midi + 1)
                bus.add(string(midi, take, .75), when, .8 * loud, .036, .004)
                bus.add(string(up, take, .75), when + .038, .55 * loud, .030, .004)
                bus.add(string(midi, take, .7), when + .070, .8 * loud, STEP - .072)
            else:
                bus.add(string(pitch, take, .75 if down else .62), when, loud * (.62 if third else 1), STEP)
            if not third:
                bus.add(string(59, take, .55), when + (.0035 if down else -.002), .50 * loud, STEP * .98)


def sharki(bus, name, start):
    for bar, root in enumerate(ROOTS[name]):
        base = ROOT[root]
        for step, up, gain in ((0, 0, 1), (2, 12, .5), (3, 7, .62), (4, 0, .85), (6, 7, .62), (7, 12, .45)):
            when = start + (bar * 8 + step) * STEP + RNG.uniform(-.003, .003)
            bus.add(string(base + up, step % 4, .42), when, gain, STEP * (2.1 if step in (0, 4) else 1.2), .03)
            if step in (0, 4):
                bus.add(string(base + 7, step % 4, .38), when + .006, gain * .5, STEP * 2, .03)


def drum(low, take):
    rng = np.random.default_rng((77, low, take))
    t = np.arange(int((.5 if low else .12) * RATE)) / RATE
    hiss = rng.normal(0, 1, len(t))
    if low:
        phase = TAU * (72 * t + 1.7 * (1 - np.exp(-38 * t)))
        skin = np.sin(phase) * np.exp(-9 * t) + .4 * np.sin(1.59 * phase) * np.exp(-17 * t) + .2 * np.sin(2.3 * phase) * np.exp(-26 * t)
        return np.tanh(1.8 * (skin + .16 * hiss * np.exp(-150 * t)))
    band = signal.sosfilt(signal.butter(2, (1100, 6500), "bandpass", fs=RATE, output="sos"), hiss)
    return band * np.exp(-55 * t) + .35 * np.sin(TAU * 340 * t) * np.exp(-60 * t)


def jingle(take):
    rng = np.random.default_rng((5, take))
    t = np.arange(int(.11 * RATE)) / RATE
    x = sum(np.sin(TAU * f * t + rng.uniform(0, 6)) for f in rng.uniform(5200, 9800, 9)) / 9
    return (x + .25 * rng.normal(0, 1, len(t))) * np.exp(-38 * t) * np.minimum(1, t * 900)


def clap(take):
    rng = np.random.default_rng((6, take))
    t = np.arange(int(.16 * RATE)) / RATE
    x = signal.sosfilt(signal.butter(2, (850, 3600), "bandpass", fs=RATE, output="sos"), rng.normal(0, 1, len(t)))
    env = sum(np.where(t >= d, np.exp(-95 * np.maximum(0, t - d)), 0) for d in (0, .009, .021)) + .3 * np.exp(-26 * t)
    return x * env


LOW, HIGH, JINGLE, CLAP = ([make(i) for i in range(4)] for make in (lambda i: drum(1, i), lambda i: drum(0, i), jingle, clap))


def percussion(bus, bars, start, level, claps, last):
    for bar in range(bars):
        at, r = start + bar * 8 * STEP, bar % 4
        turn = last and bar == bars - 1
        if level:
            for step, gain in (((0, 1), (3, .55), (4, .8), (6, .45)) if r % 2 == 0 else ((0, 1), (3, .6), (6, .8))):
                bus.add(LOW[(bar + step) % 4], at + step * STEP, gain * (.62 if level == 1 else .9))
        if level > 1:
            for step in range(8):
                gain = .42 if step in (2, 6) else .16 if step % 2 else .24
                if turn and step >= 4:
                    gain = .3 + .06 * step
                bus.add(HIGH[(bar * 3 + step) % 4], at + step * STEP + RNG.uniform(-.002, .002), gain * (.8 if level == 2 else 1))
        for step in range(8):
            if level or bar >= 2:
                bus.add(JINGLE[(bar + step) % 4], at + step * STEP, (.42 if step in (2, 6) else .17) * (1 if level else .6))
        if claps:
            for step in (2, 6):
                bus.add(CLAP[(bar + step) % 4], at + step * STEP, .55)


def fyell(notes, total, octave=12):
    """Flauto di canna: linea continua, legature che scivolano, fiato e vibrato che cresce sulle lunghe."""
    n = int(total * STEP * RATE)
    f, amp, age = np.zeros(n), np.zeros(n), np.zeros(n)
    for at, midi, length in notes:
        a, b = int(at * STEP * RATE), int((at + length) * STEP * RATE)
        t = np.arange(b - a) / RATE
        grace = 1.6 * np.exp(-((t - .035) / .016) ** 2) if length >= 3 else 0
        f[a:b] = midi + octave + grace
        amp[a:b] = np.minimum(1, .35 + t / .035) * np.minimum(1, .45 + (t[-1] - t) / .03)
        age[a:b] = t
    smooth = signal.butter(1, 38, fs=RATE, output="sos")
    f = signal.sosfiltfilt(smooth, f)
    amp = signal.sosfiltfilt(smooth, amp)
    amp *= np.minimum(1, np.arange(n) / (.04 * RATE)) * np.minimum(1, (n - np.arange(n)) / (.05 * RATE))
    t = np.arange(n) / RATE
    vib = np.sin(TAU * 5.4 * t) * np.clip((age - .12) / .3, 0, 1)
    phase = TAU * np.cumsum(hz(f + .22 * vib)) / RATE
    tone = np.sin(phase) + .42 * np.sin(2 * phase + .4) + .24 * np.sin(3 * phase) + .09 * np.sin(4 * phase) + .05 * np.sin(5 * phase)
    breath = signal.sosfilt(signal.butter(2, (1200, 5200), "bandpass", fs=RATE, output="sos"), np.random.default_rng(9).normal(0, 1, n))
    return (tone * (1 + .12 * vib) + .16 * breath) * amp


def iso(total):
    """Voci maschili tenute su mi e si, vocale scura."""
    n = int(total * STEP * RATE)
    t, rng, x = np.arange(n) / RATE, np.random.default_rng(31), np.zeros(n)
    for midi, count in ((52, 4), (59, 3)):
        for _ in range(count):
            cents = rng.uniform(-8, 8) + 8 * np.sin(TAU * rng.uniform(4.2, 5.5) * t + rng.uniform(0, 6))
            phase = TAU * np.cumsum(hz(midi + cents / 100)) / RATE + rng.uniform(0, 6)
            x += sum(np.sin(h * phase) / h for h in range(1, 18))
    out = np.zeros(n)
    for f, bw, amp in ((430, 100, 1), (980, 130, .55), (2500, 240, .16)):
        b, a = signal.iirpeak(f, f / bw, fs=RATE)
        out += amp * signal.lfilter(b, a, x)
    return out * np.minimum(1, t / .5) * np.minimum(1, (t[-1] - t) / .5)


def room(x):
    t = np.arange(int(.9 * RATE)) / RATE
    ir = signal.sosfilt(signal.butter(1, (250, 5200), "bandpass", fs=RATE, output="sos"), np.random.default_rng(3).normal(0, 1, len(t))) * np.exp(-7 * t)
    for d, g in ((.013, 5), (.021, 4), (.034, 3)):
        ir[int(d * RATE)] += g
    ir /= np.linalg.norm(ir)
    return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(ir, N), N)


def body(x):
    """Cassa piccola e a pera della çifteli: risonanze strette sopra un taglio dei bassi."""
    wide = np.concatenate([x[-RATE:], x])
    y = signal.sosfilt(signal.butter(2, 180, "highpass", fs=RATE, output="sos"), wide)
    out = .72 * y
    for f, q, g in ((410, 5, .55), (760, 6, .45), (1650, 5, .5), (3100, 3, .55)):
        b, a = signal.iirpeak(f, q, fs=RATE)
        out += g * signal.lfilter(b, a, y)
    return out[RATE:]


def level(x, rms):
    return x * rms / np.sqrt(np.mean(x[np.abs(x) > 1e-4] ** 2))


def render():
    lead, low, beat, wind, choir = (Bus() for _ in range(5))
    bar = 0
    for i, (name, who, drums, claps, drone) in enumerate(FORM):
        notes, total = score(name)
        start = bar * 8 * STEP
        if "c" in who:
            cifteli(lead, notes, start)
        else:
            # Mentre canta il flauto la çifteli tiene il ritmo sul bordone.
            cifteli(lead, [(k, 64 if k % 8 not in (3, 6) else 65 if k // 8 % 4 == 2 else 68, 1) for k in range(total)], start)
        if "t" in who:
            cifteli(lead, notes, start, True)
        if "f" in who:
            wind.add(fyell(notes, total), start, 1)
        if i:
            sharki(low, name, start)
        if drone:
            choir.add(iso(total), start, 1)
        percussion(beat, total // 8, start, drums, claps, True)
        bar += total // 8
    assert bar == BARS, bar
    dry = level(body(lead.x), .20) + level(low.x, .125) + level(beat.x, .115) + level(wind.x, .072) + level(choir.x, .045)
    mix = dry + .17 * room(level(lead.x, .2) + level(wind.x, .10) + level(choir.x, .06) + level(beat.x, .06))
    band = signal.butter(2, (55, 10500), "bandpass", fs=RATE, output="sos")
    mix = signal.sosfilt(band, np.r_[mix[-RATE:], mix])[RATE:]
    mix = np.tanh(mix * .8)
    mix *= min(.88 / np.max(np.abs(mix)), .150 / np.std(mix))
    return np.rint(mix * 32767).astype("<i2")


def generate(assets=ASSETS, check_only=False, force=False):
    path = assets / NAME
    packed = path.with_suffix(".ogg")
    if packed.is_file() and not force:
        compress_audio.inspect(packed)
        return packed
    if check_only:
        raise FileNotFoundError(packed)
    pcm = render()
    assert len(pcm) == N and abs(int(pcm[0]) - int(pcm[-1])) < 2600
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        w.writeframes(pcm.tobytes())
    x = pcm / 32768
    print(f"Valle: {len(x) / RATE:.2f} s, picco {abs(x).max():.3f}, RMS {x.std():.3f}")
    return path


if __name__ == "__main__":
    generate(force=True)
