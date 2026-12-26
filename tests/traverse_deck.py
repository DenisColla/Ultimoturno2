"""Reach the ship's outdoor deck in the integrated game using only movement controls."""
import argparse
from pathlib import Path
from game_harness import visit

parent=Path(__file__).parent
options=argparse.ArgumentParser(description=__doc__)
options.add_argument('source',type=Path);options.add_argument('--browser')
options.add_argument('--image',type=Path)
args=options.parse_args()
script=(parent/'replay_clock.js').read_text()
with visit(args.source,'tablet',args.browser,init_script=script) as (_,p,errors,remote):
    p.evaluate("""() => {const create=ArcCombat.create;ArcCombat.create=opts=>{window.walker=opts.player;return create(opts)}}""")
    for control in ('#homeTraining','[data-world="ship"]','#startBtn'):p.locator(control).tap()
    p.wait_for_function("document.body.dataset.screen==='play'")
    data=p.evaluate("""() => replayGame(advance=>{
      const w=ArcWorld.create('ship',new THREE.Scene()),s=ArcGame.getSnapshot;
      w.openSectorGate(true); // As Training does.
      const target = w.landmarks.filter(p=>p.label==='Ponte').sort((a,b)=>b.y-a.y||b.z-a.z)[0];
      let path=w.route(s().player,target),walked=0,last,arrived=false;
      for(let f=0;f<4500;f++) {
        const {player,yaw}=s();const q=path[0];
        if(!q){arrived=true;break;}
        const dx=q.x-player.x,dz=q.z-player.z,dd=Math.hypot(dx,dz);
        if(dd<.16 && Math.abs(player.y-q.y)<.4){path.shift();continue}
        const speed=Math.min(.59, .15+.42*dd);
        ArcUI.input.x=(-Math.cos(yaw)*dx+Math.sin(yaw)*dz)*speed/Math.max(dd,.001);
        ArcUI.input.y=(Math.sin(yaw)*dx+Math.cos(yaw)*dz)*speed/Math.max(dd,.001);
        walker.hp=walker.maxHp; // Lurkers may wake up on the way: this is a walk, not a fight.
        advance();if(last)walked+=Math.hypot(last.x-player.x,last.z-player.z);
        last=player;
      }
      ArcUI.resetInput();
      ArcUI.input.lookX=(s().yaw+Math.PI*.78)/.0042;advance();
      // Hold the final view long enough for the interpolating chase camera.
      for(let i=0;i<60;i++)advance();
      w.dispose();
      return {walked,arrived,target,player:s().player,next:path[0],room:s().room};
    })""")
    print(data,flush=True)
    assert data['arrived'] and data['walked']>25 and data['room']=='Prua' and data['player']['y']>3,data
    # WebGL draw calls are live at this point. Let real browser frames paint.
    before=p.evaluate('ArcGame.getSnapshot().frames')
    p.wait_for_function('previous => ArcGame.getSnapshot().frames > previous + 2',arg=before)
    if args.image:
        args.image.parent.mkdir(parents=True,exist_ok=True)
        p.screenshot(path=str(args.image))
    assert not errors and not remote,(errors,remote)
