"""Replay close contact on the ship, checking the camera, player appearance and restart."""
import argparse
from pathlib import Path

from game_harness import DEVICES, visit

args = argparse.ArgumentParser(description=__doc__)
args.add_argument('source', type=Path)
args.add_argument('--browser')
args.add_argument('--device', choices=DEVICES, default='phone')
args.add_argument('--reduced-motion', action='store_true')
options = args.parse_args()
script = Path(__file__).with_name('replay_clock.js').read_text()

with visit(options.source, options.device, options.browser, init_script=script) as (_, page, errors, remote):
    page.emulate_media(reduced_motion='reduce' if options.reduced_motion else 'no-preference')
    for selector in ('#homeTraining', '[data-world="ship"]', '#startBtn', '#pauseBtn', '#addEnemies'):
        page.locator(selector).tap()
    run = page.evaluate("""() => replayGame(advance => {
      const read=ArcGame.getSnapshot, initial=read(), samples=[];
      let quietFrames=0,lastHealth=100,maxYawChange=0,defeatFrames=0;
      for(let i=0;i<6000;i++){
        advance(1/45);
        const s=read(),f=s.feedback;
        if(s.view==='result')break;
        if(f.hurtAge>=.46 && f.shakeAngle===0)quietFrames++;
        if(f.heroHP===0)defeatFrames++;
        maxYawChange=Math.max(maxYawChange,Math.abs(s.yaw-initial.yaw),Math.abs(s.pitch-initial.pitch));
        if(f.heroHP===lastHealth)continue;
        samples.push({hp:f.heroHP,stage:f.heroStage,coverage:f.heroCoverage,angle:f.shakeAngle,
          zone:f.lastImpact?.zone,source:f.lastImpact?.source,victim:f.lastImpact?.victim,
          sightShift:document.querySelector('#reticle').style.translate});
        lastHealth=f.heroHP;
      }
      return {samples,maxYawChange,quietFrames,defeatFrames,screen:read().view};
    })""")
    hits = run['samples']
    assert [h['hp'] for h in hits] == list(range(90, -1, -10)), run
    assert {h['stage'] for h in hits} == {1, 2, 3, 4}, hits
    assert .07 <= hits[0]['coverage'] <= .14 and hits[-1]['coverage'] >= .95, hits
    assert all(a['coverage'] <= b['coverage'] for a, b in zip(hits, hits[1:])), hits
    assert all(h['zone'] and h['victim'] == 'player' and h['source'] == 'touch' for h in hits), hits
    if options.reduced_motion:
        assert all(h['angle'] == 0 and not h['sightShift'] for h in hits), hits
    else:
        assert all(h['angle'] > .021 and h['sightShift'] for h in hits), hits
    assert run['maxYawChange'] < 1e-8 and run['quietFrames'] >= 20, run
    assert run['defeatFrames'] >= 15 and run['screen'] == 'result', run
    page.locator('#retryBtn').tap()
    reset = page.evaluate('ArcGame.getSnapshot().feedback')
    assert reset['heroHP'] == 100 and reset['heroStage'] == 0 and reset['heroCoverage'] == 0, reset
    assert reset['lastImpact'] is None and reset['shakeAngle'] == 0, reset
    assert not errors and not remote, (errors, remote)
    print(options.device, 'reduced motion' if options.reduced_motion else 'standard', run, flush=True)
