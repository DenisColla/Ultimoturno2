"""Every shipped recording decodes in the browser engine, whole and at its own rate."""
from pathlib import Path
import json
import sys

from game_harness import visit

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'tools'))
from compress_audio import inspect  # noqa: E402

assets = root / 'build_apk' / 'assets'
files = {p.relative_to(assets).as_posix(): inspect(p) for p in sorted(assets.rglob('*.ogg'))}
assert len(files) >= 92 and not list(assets.rglob('*.wav'))
with visit(assets, 'phone', None, render=False) as (_, page, errors, remote):
    page.add_script_tag(url='audio-decode.js')
    found = page.evaluate("""async names=>{
     const live=new AudioContext({sampleRate:48000}),out={};
     for(const name of names){const music=/valle|minor_pad|assault|climax/.test(name);
      const raw=await (await fetch(name)).arrayBuffer(),b=await UTAudio.decode(live,raw);
      if(!b){out[name]=null;continue}
      if(music)UTAudio.loop(b);
      const x=b.getChannelData(0);let peak=0;for(let i=0;i<x.length;i++)peak=Math.max(peak,Math.abs(x[i]));
      out[name]={hz:b.sampleRate,channels:b.numberOfChannels,seconds:b.duration,peak,size:raw.byteLength,
       seam:Math.max(...Array.from({length:b.numberOfChannels},(_,c)=>{const d=b.getChannelData(c);return Math.abs(d[0]-d[d.length-1])}))};
     }
     const broken=await UTAudio.decode(live,new ArrayBuffer(90));
     return {out,broken}}""", list(files))
    assert found['broken'] is None
    for name, want in files.items():
        got = found['out'][name]
        assert got, name
        assert (got['hz'], got['channels']) == (want['hz'], want['channels']), (name, got, want)
        assert abs(got['seconds'] - want['seconds']) < .001 and .05 < got['peak'] <= 1.2, (name, got, want)
    # Sample-exact lengths keep both music loops free of a gap.
    for name, seconds in (('valle', round(24000 * 60 / 126 * 2 * 64) / 24000), ('dark_minor_pad', 64), ('assault', 64), ('climax', 64)):
        got = found['out'][f'audio-music/{name}.ogg']
        assert abs(got['seconds'] - seconds) < .0001 and got['seam'] < 1e-6, (name, got)
    assert not errors and not remote, (errors, remote)
print(json.dumps({'files': len(files), 'MB': round(sum(v['size'] for v in found['out'].values()) / 1e6, 2)}))
