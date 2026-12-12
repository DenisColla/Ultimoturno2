"""Measure reticle, hands and emitted shots through the real gamepad on all viewing axes."""
import argparse
from pathlib import Path
from game_harness import DEVICES, visit

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--browser')
parser.add_argument('--device', choices=DEVICES, default='tablet')
args = parser.parse_args()
clock = Path(__file__).with_name('replay_clock.js').read_text()
with visit(args.source, args.device, args.browser, init_script=clock) as (_, page, errors, remote):
    for selector in ('#homeTraining','[data-world="empty"]','#startBtn'):
        page.locator(selector).tap()
    page.wait_for_function('ArcGame.getSnapshot().aim?.muzzle')
    rows = page.evaluate("""() => replayGame(advance=>{
      const s=ArcGame.getSnapshot, input=ArcUI.input, V=p=>new THREE.Vector3(p.x,p.y,p.z);
      const angle=(a,b)=>a.angleTo(b)*180/Math.PI;
      const normalize=a=>Math.atan2(Math.sin(a),Math.cos(a));
      const settle=n=>{for(let i=0;i<n;i++)advance(1/60)};
      let results=[];
      const samples=[['idle',0,0,.9,.28],['turn around',0,0,-2.62,-.48],
          ['strafe right',1,0,1.71,.14],['backpedal',0,-1,-1.92,-.18],
          ['diagonal',-.67,.67,.40,.42],['strafe left',-1,0,-.8,-.25]];
      for(const [name,x,y,yaw,pitch] of samples) {
        const before=s();
        input.x=x;input.y=y;input.fire=false;
        input.lookX=-normalize(yaw-before.yaw)/.0042;input.lookY=-(pitch-before.pitch)/.0037;
        settle(50); const a=s(), muzzle=V(a.aim.muzzle), path=V(a.aim.target).sub(muzzle).normalize();
        const resting=angle(V(a.aim.direction),path);
        const headingFromReticle=Math.abs(normalize(a.player.yaw-a.yaw));
        const forwardMotion=a.player.vx*Math.sin(a.yaw)+a.player.vz*Math.cos(a.yaw);
        const rightMotion=-a.player.vx*Math.cos(a.yaw)+a.player.vz*Math.sin(a.yaw);
        input.fire=true;advance(1/60);input.fire=false;const b=s(),shot=b.aim.lastShot;
        const origin=V(shot.origin), emitted=V(shot.end).sub(origin).normalize(), expected=V(shot.aim).sub(origin).normalize();
        const ballistic=angle(emitted,expected);
        const lifted=angle(V(b.aim.direction),V(b.aim.target).sub(V(b.aim.muzzle)).normalize());
        settle(40);
        const c=s(),returned=angle(V(c.aim.direction),V(c.aim.target).sub(V(c.aim.muzzle)).normalize());
        results.push({name,resting,ballistic,lifted,returned,headingFromReticle,
          forwardMotion,rightMotion,originGap:origin.distanceTo(muzzle)});
      }return results;
    })""")
    for row in rows:
        print(row, flush=True)
        assert row['resting'] < .35 and row['returned'] < .35, row
        assert row['ballistic'] < .45 and row['originGap'] < .17, row
        assert row['lifted'] > 1 and row['headingFromReticle'] < .68, row
        if row['name'] == 'strafe right': assert row['rightMotion']>2 and abs(row['forwardMotion'])<.1, row
        if row['name'] == 'backpedal': assert row['forwardMotion'] < -1.6, row
    assert not errors and not remote, (errors, remote)
