"""Check loss, retry, victory and saved unlocks through the rendered game's menus."""
import argparse
from pathlib import Path
from game_harness import visit

args=argparse.ArgumentParser(description=__doc__);args.add_argument('source',type=Path);args.add_argument('--browser');args.add_argument('--image',type=Path)
args=args.parse_args()
init=Path(__file__).with_name('replay_clock.js').read_text()
with visit(args.source,'phone',args.browser,init_script=init) as (_,p,errors,remote):
    for selector in ('#homeArcade','#startBtn'):p.locator(selector).tap()
    p.locator('#storySkip').tap()
    p.wait_for_function("ArcGame.getSnapshot().view==='playing'")
    if args.image:
        distance=p.evaluate("""() => replayGame(advance=>{
          const s=ArcGame.getSnapshot, input=ArcUI.input, ang=a=>Math.atan2(Math.sin(a),Math.cos(a));
          let dist=Infinity;
          for(let f=0;f<2500;f++){
            const st=s(),hero=st.player,cam=st.camera;
            const enemy=st.enemies.filter(e=>Math.abs(e.y-hero.y)<.45)
              .sort((a,b)=>Math.hypot(a.x-hero.x,a.z-hero.z)-Math.hypot(b.x-hero.x,b.z-hero.z))[0];
            if(enemy){
              dist=Math.hypot(enemy.x-hero.x,enemy.z-hero.z);
              const wantYaw=Math.atan2(enemy.x-cam.x,enemy.z-cam.z), pitch=Math.atan2(enemy.y+1.25-cam.y,Math.hypot(enemy.x-cam.x,enemy.z-cam.z));
              input.lookX=Math.max(-140,Math.min(140,-ang(wantYaw-st.yaw)/.0042));
              input.lookY=Math.max(-65,Math.min(65,-(pitch-st.pitch)/.0037));
            }
            advance(1/30);
            if(dist<3.6 && dist>2)break;
          }
          // A short step turns the actor towards the contacts, as it would
          // when the user pushes the joypad towards the approaching group.
          input.y=.35;
          for(let turn=0;turn<20;turn++)advance(1/30);
          return dist;
        })""")
        assert distance<3.6,distance
        frame=p.evaluate('ArcGame.getSnapshot().frames')
        p.wait_for_function('n=>ArcGame.getSnapshot().frames>n+2',arg=frame)
        args.image.parent.mkdir(parents=True,exist_ok=True)
        p.screenshot(path=str(args.image))
    lose=p.evaluate("""() => replayGame(advance=>{
      const s=ArcGame.getSnapshot;
      for(let f=0;f<2500&&s().view==='playing';f++)advance(.10);
      return s();
    })""")
    assert lose['combat']['hp']==0 and p.locator('#retryBtn').is_visible(),lose
    p.locator('#retryBtn').tap()
    p.wait_for_function("ArcGame.getSnapshot().view==='playing'||document.body.dataset.story")
    assert not p.evaluate('document.body.dataset.story')
    won=p.evaluate("""() => replayGame(advance=>{
      const s=ArcGame.getSnapshot, input=ArcUI.input, d=ArcGame.debug,checkWorld=d.world;
      const clamp=(n,a,b)=>Math.max(a,Math.min(n,b)), ang=a=>Math.atan2(Math.sin(a),Math.cos(a));
      for(let f=0;f<4000&&s().view==='playing';f++){
        const snap=s(),c=snap.camera,pl=snap.player;
        const chest={x:pl.x,y:pl.y+1.24,z:pl.z};
        // The player can only aim at a visible character. Both the line from
        // the lens and the line from the shoulder must be unobstructed.
        // Missions, open gates and the way out all publish the same destination.
        const goal=d.combat?.state().destination;
        if(goal&&(!d.combat.liveBoss)){Object.assign(d.player,{x:goal.x,y:goal.y,z:goal.z,vx:0,vz:0,vy:0});}
        d.player.hp=100;
        const target=snap.enemies.map(q=>({x:q.x,y:q.y+1.14,z:q.z}))
          .filter(q=>checkWorld.clearLine(c,q)&&checkWorld.clearLine(chest,q))
          .sort((a,b)=>Math.hypot(a.x-c.x,a.z-c.z)-Math.hypot(b.x-c.x,b.z-c.z))[0];
        input.fire=!!target;
        if(target){
          const x=target.x-c.x,z=target.z-c.z, wantYaw=Math.atan2(x,z);
          const wantPitch=Math.atan2(target.y-c.y,Math.hypot(x,z));
          input.lookX=clamp(-ang(wantYaw-snap.yaw)/.0042,-105,105);
          input.lookY=clamp(-(wantPitch-snap.pitch)/.0037,-80,80);
        } else input.lookX=8;
        advance(.10);
      }
      return s();
    })""")
    print({'lost':lose['combat']['hp'],'won':won['combat'],'view':won['view'],'unlocked':won['unlocked']},flush=True)
    assert won['combat']['kills']==12 and won['unlocked']==2 and p.locator('#nextBtn').is_visible(),won
    assert 'Prossima tappa · La villa' in p.locator('#panelBody').text_content() and '★' in p.locator('.stageSummary').text_content()
    if args.image:p.screenshot(path=str(args.image.with_name('result.png')))
    p.locator('#nextBtn').tap()
    p.wait_for_function("ArcGame.getSnapshot().view==='playing'&&ArcGame.getSnapshot().level===2")
    assert p.evaluate('ArcGame.getSnapshot().level')==2
    p.reload(wait_until='domcontentloaded');p.locator('#homeArcade').tap()
    assert p.locator('[data-level="2"]').is_enabled() and not p.locator('[data-level="3"]').is_enabled()
    assert not errors and not remote,(errors,remote)
