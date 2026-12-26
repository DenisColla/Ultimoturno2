"""Menu cue from Edward Jones, Lyric Airs (London, 1804), p.14, bars 1–24.
Public-domain score: Arnaout, The Albanian Dance. See docs/AUDIO.md.
Reduction for a soft double-course plucked instrument and bass string.
No audio samples or external services. Render only when packaging assets.
"""
from pathlib import Path
import math
import wave
import numpy as np
import compress_audio
from scipy import signal

RATE = 24000
BEAT = 60 / 84
ASSETS = Path(__file__).resolve().parents[1] / "build_apk/assets"
NAME = "audio-music/arnaout.wav"

# 2/4, resolution 24 per quarter. Upper voice one octave below print.
# 8 = one triplet eighth, 12 (default) = an eighth. A preceding small
# grace note borrows two ticks from its following eighth. F+ is F sharp.
A = "F8 E8 D8 D24"
B = "F A F A"
C = "F18 G3 A3 F8 E8 D8"
TREBLE = [
    "D24 D24", A, "F24 G24", A, B, A, C, "F2 E10 D D A", B,
    A, "A24 F24", "G18 A6 F24", "G24 A24", A, "b8 C+8 D8 D D",
    "F8 E8 D8 D A", C, "F2 E10 D D24", "F+ F+6 D6 G F+",
    "F+2 E10 D D24", "F+ D G F+", "F+ D G F+", "F+8 E8 D8 G F+",
    "F+2 E10 D D A",
]
# Lower staff. First six bars reduce the octave doublings to a single
# course. Bass note names in lowercase are in octave 2.
DRONE = "D24 D24"
OCTAVES = "d D d D"
BASS = [
    DRONE, DRONE, "D24 C+24", DRONE, DRONE, DRONE, "D24 d24",
    "C+ D D24", OCTAVES, OCTAVES, OCTAVES, "c+ C+ d D", "E D C+ a",
    "d a D a", "G D F D", DRONE, "D48", "C+ D D24",
    "A D B A", "D F+ F+24", "A D B A", "A D B A", "D24 G D", "A D F+ D",
]


def part(bars, octave):
    for bar, text in enumerate(bars):
        tick = 0
        for word in text.split():
            note = word[0]
            key = 12 * (octave + int(note.isupper()))
            key += "C D EF G A B".index(note.upper()) + int("+" in word)
            length = int(word[1:].lstrip("+") or "12")
            yield 48 * bar + tick, key, length
            tick += length
        assert tick == 48, (bar, tick)


def string(freq, hold, rng, low):
    """Two vibrating polarizations. Pick comb, bridge response, fret damping."""
    size = int(RATE * (min(hold, 1.65) + .38))
    t = np.arange(size) / RATE
    # Contact point and initial pitch overshoot vary slightly with each pluck.
    pluck = rng.uniform(.15, .235)
    drift = .000125 * (1 - np.exp(-t * 35))
    samples = np.zeros(size)
    for k in range(1, min(40, int(8600 / freq))):
        f = freq * k * math.sqrt(1 + .000027 * k * k)
        amp = math.sin(math.pi * k * pluck) / k**1.25
        env = np.exp(-(2.15 + .89 * k + .00000026 * f**2) * t)
        phase = 2 * math.pi * f * (t + drift)
        samples += amp * env * (.74 * np.sin(phase) +
                               .26 * np.sin(phase * 1.00096 + .28))
    # Very short band-limited finger release, followed by damping from the hand.
    attack = rng.normal(0, .13, size) * np.exp(-t * 115)
    samples += signal.lfilter([.3], [1, -.7], attack)
    samples *= 1 - np.exp(-t * 620)
    samples *= np.exp(-np.maximum(t - hold, 0) * (18 if low else 30))
    samples[-96:] *= np.linspace(1, 0, 96)
    return samples


def render():
    assert len(TREBLE) == len(BASS) == 24
    rng = np.random.default_rng(1804)
    out = np.zeros(round(RATE * BEAT * 48))
    for low, bars, octv in [(True, BASS, 3), (False, TREBLE, 4)]:
        for tick, key, length in part(bars, octv):
            freq = 440 * 2**((key - 69) / 12)
            onset = BEAT * tick / 24 + rng.uniform(-.005, .005)
            loud = (.51 if low else .89) * rng.uniform(.92, 1.04)
            loud *= 1 if tick % 48 == 0 else .87 if tick % 24 == 0 else .77
            if length < 7:
                loud *= .63
            hold = length * BEAT / 24 * (.97 if low else .91)
            courses = [(0, 1., 1.)] if low else [(0, 1., .74), (.009, 1.0037, .39)]
            for delay, ratio, level in courses:
                y = string(freq * ratio, hold, rng, low)
                start = round((onset + delay) * RATE)
                out[(np.arange(len(y)) + start) % len(out)] += y * loud * level
    # Circular convolution preserves release tails across the loop boundary.
    t = np.arange(int(.76 * RATE)) / RATE
    body = rng.normal(0, .008, t.size) * np.exp(-t * 9.5)
    body[0] += 1
    for f, amount, decay in [(108,.005,28),(196,.006,46),(371,.009,72),(615,.008,104)]:
        body += amount * np.sin(2 * math.pi * f * t) * np.exp(-decay * t)
    for delay, gain in [(.021,.088),(.039,.063),(.057,.047),(.083,.039)]:
        body[round(RATE * delay)] += gain
    out = np.fft.irfft(np.fft.rfft(out)*np.fft.rfft(body, len(out)),len(out))
    filt = signal.butter(2, [62, 5900], btype="bandpass", fs=RATE, output="sos")
    out = signal.sosfilt(filt, np.r_[out[-RATE:], out])[RATE:]
    out = .82*np.tanh(out*.38)
    out *= min(.86 / np.max(abs(out)), .148 / np.std(out))
    return np.rint(out * 32767).astype("<i2")


def generate(assets=ASSETS, check_only=False, force=False):
    path = assets / NAME
    packed = path.with_suffix(".ogg")
    if packed.is_file() and not force:
        compress_audio.inspect(packed)
        return packed
    if not check_only:
        pcm = render()
        path.parent.mkdir(parents=True, exist_ok=True)
        with wave.open(str(path), "wb") as w:
            w.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
            w.writeframes(pcm.tobytes())
    with wave.open(str(path), "rb") as w:
        assert w.getparams()[:4] == (1, 2, RATE, round(RATE * BEAT * 48))
        pcm = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(float) / 32768
        assert .05 < pcm.std() < .18 and .55 < abs(pcm).max() < .90
        assert abs(pcm[0] - pcm[-1]) < .02
        print(f"Arnaout: {len(pcm)/RATE:.2f} s, peak {abs(pcm).max():.3f}, RMS {pcm.std():.3f}")
    return path


if __name__ == "__main__":
    generate(force=True)
