"""Orbit and pass occupied doorways with the shipping gameplay camera on each map."""
from argparse import ArgumentParser
from pathlib import Path
from game_harness import visit

args=ArgumentParser(description=__doc__)
args.add_argument('source',type=Path)
args.add_argument('--browser')
args.add_argument('--baseline', action='store_true')
options=args.parse_args()
clock=Path(__file__).with_name('replay_clock.js').read_text()
with visit(options.source,'phone',options.browser,init_script=clock) as (_,p,errors,remote):
    p.evaluate("""() => {
      const create=ArcCombat.create;ArcCombat.create=opts=>{
        window.cameraFixture=opts;return create(opts);
      };
    }""")
    for kind in ['house','ship','office']:
        for button in ['#homeTraining',f'[data-world="{kind}"]','#startBtn']:
            p.locator(button).tap()
        report=p.evaluate("""() => replayGame(advance=>{
          const {world,player}=cameraFixture, read=ArcGame.getSnapshot, dt=1/60;
          const range=(v)=>Math.hypot(v.x,v.y,v.z);
          const delta=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
          const ds=[],radials=[],occluded=[];
          let maxClip=0,frames=0,cuts=0;
          function freeze(){ArcUI.input.y=ArcUI.input.x=ArcUI.input.lookX=ArcUI.input.lookY=0;}
          function capture(old){
            const s=read(), eye=s.camera, pivot={x:s.player.x,y:s.player.y+1.31,z:s.player.z};
            const before=old.camera, db=range(delta(eye,before));
            // A jamb passing in front of the old viewpoint forces a cut; nothing else may.
            if(db>.24&&world.cameraCast(pivot,before,.105)<1){cuts++;frames++;return}
            ds.push(db); radials.push(Math.abs(range(delta(eye,pivot))-range(delta(before,pivot))));
            occluded.push(!world.clearLine(pivot,eye));
            {const q={x:0,y:0,z:0,depth:0};world.cameraCast(eye,eye,.070,q);maxClip=Math.max(maxClip,q.depth)}
            frames++;
          }
          function step(rate=0,inputX=0,inputY=0){
            ArcUI.input.lookX=-rate*dt/.0042;ArcUI.input.x=inputX;ArcUI.input.y=inputY;
            const prev=read();player.hp=player.maxHp;advance(dt);capture(prev); // Lurkers may wake up.
          }
          function place(x,z,az=0){
            freeze();Object.assign(player,{x,y:0,z,vx:0,vz:0,speed:0});
            ArcUI.input.lookX=-Math.atan2(Math.sin(az-read().yaw),Math.cos(az-read().yaw))/.0042;
            for(let i=0;i<100;i++)advance(dt);
          }
          const side=world.doors.find(d=>!d.along&&d.x<0&&d.y===0);
          for(const [x,z] of [[.15,world.spawn.z],...side?[[side.x+.41,side.z+1.55],[side.x-.68,side.z+1.60]]:world.spawns.filter(p=>p.y===0).slice(2,4).map(p=>[p.x,p.z])]){
            place(x,z);
            for(let i=0;i<300;i++)step(1.38);
            for(let i=0;i<180;i++)step(-2.10);
          }
          if(side){ // The office is one open floor, without inner doors.
          // Walk through a live pair of moving leaves, then orbit out into the hall.
          place(side.x+1.44,side.z,Math.PI*1.5);
          for(let i=0;i<180;i++)step(i<70?0:1.75,0,i<110?.84:.2);
          // Enter a room, walk around the door jamb and come back on a continuous path.
          place(side.x+1.25,side.z,Math.PI*.5);
          const waypoints=[[side.x-1.6,side.z],[side.x-1.7,side.z+1.3],
            [side.x-1.5,side.z],[side.x+.85,side.z],[side.x+.60,side.z+1.5]];
          for(const [x,z] of waypoints){
            for(let i=0;i<190;i++){
              const s=read(),dx=x-player.x,dz=z-player.z,dist=Math.hypot(dx,dz);
              if(dist<.13)break;
              const gain=Math.min(1,dist*1.6)/dist;
              step(.90,(-Math.cos(s.yaw)*dx+Math.sin(s.yaw)*dz)*gain,(Math.sin(s.yaw)*dx+Math.cos(s.yaw)*dz)*gain);
            }
          }
          }
          const ordered=a=>a.slice().sort((x,y)=>x-y),sorted=ordered(ds),rs=ordered(radials);
          return {frames,cuts,max:sorted.at(-1),p99:sorted[Math.floor(.99*frames)],maxRadial:rs.at(-1),
            jumps:ds.filter(v=>v>.24).length,occluded:occluded.filter(Boolean).length,maxClip};
        })""")
        print(kind,report,flush=True)
        if not options.baseline:
            assert report['max'] < .20 and report['jumps']==0 and report['cuts']<=2,report
            assert report['maxClip'] < .012 and report['occluded']==0,report
        for button in ['#pauseBtn','#leaveBtn']:p.locator(button).tap()
    assert not errors and not remote,(errors,remote)
