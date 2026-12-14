"""Edit nine dialogue takes from the creator's private 142.016 s recording.

Run manually with the original MP3 as the only argument. Requires NumPy,
SciPy and Playwright Chromium with local MP3 decoding. The browser stays
offline. Only the finished 24 kHz mono PCM clips belong to the game.
"""
import argparse
import hashlib
import wave
from pathlib import Path
import base64

import numpy as np
from playwright.sync_api import sync_playwright
from scipy import ndimage, signal

RATE = 24000
SOURCE = '617883090793b47530c3051bcdfcdcfce8c4f9df69098048eec6002b1439ecef'
TARGET = Path(__file__).resolve().parents[1] / 'build_apk' / 'assets' / 'audio-story'
CUTS = {
    'house-1': [(12.060, 13.680)],
    'house-2': [(18.170, 27.240)],
    'house-3': [(28.220, 31.110), (31.580, 35.360)],
    'ship-1': [(47.900, 50.804), (51.820, 52.607), (53.026, 57.235)],
    'ship-2': [(64.250, 70.710)],
    'office-1': [(88.610, 94.050)],
    'office-2': [(100.360, 105.220)],
    'parliament-1': [(116.945, 124.215)],
    'parliament-2': [(128.100, 140.570)],
}


def decode(mp3):
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(offline=True)
        page.evaluate("""async b64=>{
            let ctx=new OfflineAudioContext(1,1,24000);
            let audio=await ctx.decodeAudioData(Uint8Array.from(atob(b64),x=>x.charCodeAt(0)).buffer);
            let samples=audio.getChannelData(0);
            for(let c=1;c<audio.numberOfChannels;c++){
                let v=audio.getChannelData(c);
                for (let i=0;i<samples.length;i++)samples[i]+=v[i];
            }
            window.data=new Uint8Array(samples.buffer);
            window.n=audio.numberOfChannels;
        }""",base64.b64encode(mp3).decode())
        length, channels=page.evaluate('[data.byteLength,n]')
        parts=[]
        for start in range(0,length,1024*1024):
            chunk=page.evaluate("""offset=>{
                let text='',end=Math.min(offset+1024*1024,data.byteLength);
                for (let i=offset;i<end;i+=16384)text+=String.fromCharCode(...data.subarray(i,Math.min(i+16384,end)));
                return btoa(text)
            }""",start)
            parts.append(base64.b64decode(chunk))
        browser.close()
    return np.frombuffer(b''.join(parts),dtype='<f4').astype(np.float64)/channels


def segment(audio, a, b):
    return audio[round(RATE*a):round(RATE*b)]


def band_clean(audio, start, end, stops):
    """Suppress narrow mechanical tones only where they overlap the take."""
    pad = .075
    window = segment(audio, start-pad, end+pad)
    filtered = window
    for low, high in stops:
        sos = signal.butter(3, [low, high], btype='bandstop', fs=RATE, output='sos')
        filtered = signal.sosfiltfilt(sos, filtered)
    weight = np.interp(np.arange(len(window))/RATE,
                       [pad-.025, pad, pad+(end-start), pad+(end-start)+.035], [0,1,1,0])
    window += (filtered-window)*weight


def reduce_background(source, noise):
    """Mild spectral subtraction with a gain floor to preserve consonants."""
    opts = dict(fs=RATE, nperseg=960, noverlap=720)
    _, _, ref = signal.stft(noise, **opts)
    noise_floor = np.median(np.abs(ref)**2, axis=1, keepdims=True)
    _, _, fft = signal.stft(source, **opts)
    gain = np.clip(1-2.5*noise_floor/(np.abs(fft)**2+1e-14), .26, 1)
    gain = ndimage.gaussian_filter(gain, sigma=(1.5, 1.3))
    return signal.istft(fft*gain, **opts)[1][:len(source)]


def edge(x):
    y = x.copy()
    for side, seconds in [(y, .015), (y[::-1], .045)]:
        n = round(RATE*seconds)
        side[:n] *= .5-.5*np.cos(np.linspace(0, np.pi, n))
    return y


def rms(x, seconds):
    return np.sqrt(np.maximum(0,ndimage.uniform_filter1d(x*x, round(seconds*RATE))))


def weighted(x):
    # Approximate the response used for matching the loudness of spoken lines.
    low = signal.sosfilt(signal.butter(2, 45, fs=RATE, btype='high', output='sos'), x)
    high = signal.sosfiltfilt(signal.butter(2, 1600, fs=RATE, btype='high', output='sos'), low)
    return low + .58*high


def active_level(x):
    energy = rms(weighted(x), .28)[::2400]**2
    return np.sqrt(np.mean(energy[energy > .1*energy.mean()]))


def match_level(x):
    # Soft downward compression and a true-peak check at 4x sample rate.
    level = rms(x, .12)
    gain = (np.maximum(level, .022)/.022)**(-.44)
    y = x*ndimage.uniform_filter1d(gain, 960)
    y *= .135/active_level(y)
    y = .88*np.tanh(y/.88)
    peak = np.max(np.abs(signal.resample_poly(y, 4, 1)))
    return y*min(1, .84/peak)


def takes(x):
    if abs(len(x)/RATE-142.016) > .05:
        raise ValueError('Unexpected decoding duration')
    sos = signal.butter(4, 66, fs=RATE, btype='high', output='sos')
    x = signal.sosfiltfilt(sos, x)
    # First vibration crosses "piano piano". The next is entirely in the gap.
    band_clean(x, 52.120, 52.470, [(148,175),(308,340),(473,494),(634,659)])
    # Alert over the last vowel before "e adesso".
    band_clean(x, 118.128, 118.53, [(766,810),(1545,1590)])
    for a, times, gains in [
        (52, [.115,.145,.213,.246], [1,.17,.17,1]),
        (54, [.834,.91,1.18,1.235], [1,.08,.08,1]),
        (130, [.585,.665,.898,.96], [1,0,0,1]),
        (134, [.650,.790,1.148,1.213], [1,.04,.04,1]),
    ]:
        section = segment(x,a,a+times[-1])
        section *= np.interp(np.arange(section.size)/RATE, times, gains)
    noise = np.concatenate([segment(x,a,b) for a,b in
                            [(12,12.12),(17.12,17.89),(63,63.95),(88.16,88.51),(127.69,128.08)]])
    for key, ranges in CUTS.items():
        raw = np.concatenate([edge(segment(x,a,b)) for a,b in ranges])
        y = reduce_background(raw,noise)
        clarity = signal.butter(2,[1450,6600],fs=RATE,btype='bandpass',output='sos')
        yield key, edge(match_level(y+.18*signal.sosfiltfilt(clarity,y)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    args = parser.parse_args()
    original = args.source.read_bytes()
    if hashlib.sha256(original).hexdigest()!=SOURCE:
        parser.error('This edit list applies only to the original recording.')
    x = decode(original)
    TARGET.mkdir(parents=True,exist_ok=True)
    for key, y in takes(x):
        data = np.rint(y*32767).astype('<i2').tobytes()
        with wave.open(str(TARGET/(key+'.wav')),'wb') as out:
            out.setparams((1,2,RATE,0,'NONE',''))
            out.writeframes(data)
        print(f'{key}: {len(y)/RATE:.3f}s, active {20*np.log10(active_level(y)):.1f} dB, peak {np.max(abs(y)):.3f}')


if __name__ == '__main__':
    main()
