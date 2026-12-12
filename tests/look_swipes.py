"""Verify exact ordinary drags, buffered input and direction limits in a real match."""
import argparse
from pathlib import Path

from game_harness import visit

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--browser')
args = parser.parse_args()
script = Path(__file__).with_name('replay_clock.js').read_text()

with visit(args.source, 'phone', args.browser, init_script=script) as (_, page, errors, remote):
    for selector in ('#homeTraining', '[data-world="house"]', '#startBtn'):
        page.locator(selector).tap()
    rows = page.evaluate("""() => replayGame(advance=>{
      const read=ArcGame.getSnapshot, input=ArcUI.input, rows=[];
      const delta=(to,from)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
      for(const hz of [30,60,120]){
        advance(1/hz);
        const start=read().yaw;
        input.lookX=5;advance(1/hz);
        const tiny=delta(read().yaw,start);
        const stepStart=read().yaw;
        input.lookX=-650;
        let last=stepStart,total=0,maxStep=0;
        for(let i=0;i<hz;i++){
          advance(1/hz);const yaw=read().yaw,step=delta(yaw,last);
          maxStep=Math.max(maxStep,Math.abs(step));total+=step;last=yaw;
        }
        input.lookY=-900;for(let i=0;i<hz;i++)advance(1/hz);
        const limit=read().pitch;
        input.lookY=5;advance(1/hz);
        rows.push({hz,tiny,total,maxStep,limit,reverse:limit-read().pitch});
      }
      return rows;
    })""")
    for row in rows:
        assert abs(row['tiny'] + .021) < 1e-5, row
        assert abs(row['total'] - 2.73) < 1e-5 and row['maxStep'] <= 11 / row['hz'] + 1e-5, row
        assert abs(row['limit'] - .66) < 1e-5 and abs(row['reverse'] - .0185) < 1e-5, row
    assert not errors and not remote, (errors, remote)
    print(rows)
