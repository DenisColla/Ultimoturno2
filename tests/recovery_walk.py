"""Check that two real bites of food heal the hero's material and meter in step."""
from pathlib import Path
import argparse
from game_harness import visit
from pickup_walk import WALK


def verify(source, browser):
    replay = Path(__file__).with_name('replay_clock.js').read_text()
    with visit(source,'tablet',browser,init_script=replay) as (_,page,failures,remote):
        tap=lambda key:page.locator(key).tap()
        for key in ['#homeTraining','[data-world="empty"]','#startBtn','#pauseBtn','#addEnemies']:
            tap(key)
        # Lurkers are placed at random. One waking up on the way would change the expected health.
        page.evaluate('()=>{for(const e of ArcGame.debug.combat._propsList)e.ambush=false}')
        contact=page.evaluate("""() => replayGame(advance=>{
          for(let i=0;i<3500;i++){
            advance(1/30);
            const s=ArcGame.getSnapshot();
            if(s.combat.hp===40){
               document.getElementById('pauseBtn').click();
               return s.feedback;
            }
          }
        })""")
        assert contact['heroHP']==40 and contact['heroStage']==3, contact
        tap('#clearEnemies')
        coverage,hp=[contact['heroCoverage']],40
        for _ in range(2):
            collected=page.evaluate(WALK,'health')
            food,gain=collected['combat']['pickupFood'],collected['combat']['pickupGain']
            assert food['tierPct'] in (.01,.02,.025,.035) and abs(gain-100*food['tierPct'])<.51,collected
            hp+=gain
            assert collected['combat']['hp']==hp and collected['combat']['lastPickup']=='health',collected
            feedback=page.evaluate('ArcGame.getSnapshot().feedback')
            assert feedback['heroHP']==hp and feedback['heroStage']==2,feedback
            assert int(page.locator('#healthMeter').get_attribute('aria-valuenow'))==round(hp)
            assert abs(feedback['shakeAngle'])<1e-6 and feedback['heroCoverage']<coverage[-1],feedback
            coverage.append(feedback['heroCoverage'])
        assert not failures and not remote,(coverage,failures,remote)
        print('Two bites collected on foot; health 40 to',hp,'coverage',coverage,flush=True)


if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('source',type=Path);args.add_argument('--browser')
    opts=args.parse_args()
    verify(opts.source,opts.browser)
