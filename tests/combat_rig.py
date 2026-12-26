"""Fire along the sightline against every body zone in each of the six production skeletons."""
import argparse
from pathlib import Path
from game_harness import add_modules, visit

ap = argparse.ArgumentParser(description=__doc__);ap.add_argument('source',type=Path);ap.add_argument('--browser')
args = ap.parse_args()
spec="""() => {
 const T=THREE, rows=[];
 // The game keeps spare rigs ready: shoot at the one that is walking.
 const made=[];
 const original=ArcActors.create;
 ArcActors.create=(...args)=>{const rig=original(...args);made.push(rig);return rig};
 for(const sex of ['Donna','Uomo'])for(let build=0;build<3;build++){
  const scene=new T.Scene(),player={x:0,y:0,z:0,yaw:0};
  let wall=false;
  const world={spawns:[{x:0,y:0,z:5}],support:()=>0,move:p=>({...p}),route:(a,b)=>[b],
    clearLine:(a,b)=>!wall||(a.z-2.5)*(b.z-2.5)>=0};
  const shots=[],impacts=[],game=ArcCombat.create({scene,player,world,mode:'training',profiles:[{sex,build}],
    effect:(k,v)=>{if(k==='shot')shots.push(v);if(k==='bodyImpact')impacts.push(v)}});
  game.addEnemies();for(let i=0;i<20;i++)game.update(1/60);
  const active=()=>{const walker=game.actors()[0];return made.find(m=>m.root.parent&&m.root.visible&&Math.hypot(m.root.position.x-walker.x,m.root.position.z-walker.z)<.05)};
  let model=active();const shapes=model.contactBody(),origin=new T.Vector3(-.14,1.3,.28);
  const distances=[];
  for(const s of shapes){
   const center=s.a.clone().lerp(s.b,.5),dir=center.clone().sub(origin).normalize();
   const found=game.aimDistance(origin,dir,12);
   if(found===null||found>origin.distanceTo(center)+.001)throw Error('Missing '+sex+' '+build+' '+s.zone);
   distances.push(found);
   wall=true;if(game.aimDistance(origin,dir,12)!==null)throw Error('Through cover');wall=false;
  }
  const face=shapes.find(s=>s.zone==='head');
  const dir=face.a.clone().lerp(face.b,.5).sub(origin).normalize();
  const dist=game.aimDistance(origin,dir,12);game.fire(origin,dir);
  if(!shots.length||Math.abs(shots[0].end.distanceTo(shots[0].at)-dist)>.001)throw Error('Sightline did not match contact');
  if(impacts.length!==1||impacts[0].zone!=='head'||impacts[0].actor!==model||!impacts[0].lethal)throw Error('Missing head finisher');
  const headHit=impacts[0],distance=new T.Line3(face.a,face.b).closestPointToPoint(headHit.at,true,new T.Vector3()).distanceTo(headHit.at);
  if(Math.abs(distance-face.r)>.001||headHit.normal.dot(headHit.direction)>=0)throw Error('Wrong head surface');
  game.endTrainingEnemies();game.addEnemies();for(let i=0;i<24;i++)game.update(1/60);
  model=active();
  if(model.damageLook.markCount!==0||model.damageLook.missing?.('head'))throw Error('Head did not reset on reuse');
  const foot=model.contactBody().find(s=>s.zone==='footL');
  const boot=foot.a.clone().lerp(foot.b,.66);
  game.fire(origin,boot.sub(origin).normalize());
  if(impacts.length!==2||!['footL','shinL'].includes(impacts[1].zone))throw Error('Missing foot impact: '+JSON.stringify(impacts.map(e=>e.zone)));
  if(model.damageLook?.markCount!==1||!impacts.every(e=>['skin','cloth'].includes(e.surface)))throw Error('Missing attached material marks');
  game.endTrainingEnemies();game.addEnemies();for(let i=0;i<20;i++)game.update(1/60);
  model=active();
  if(model.damageLook.markCount!==0)throw Error('Reused rig kept marks');
  rows.push({sex,build,bodyZones:distances.length,localized:impacts.map(e=>e.zone),matched:true});game.dispose();
 }
 ArcActors.create=original;return rows;
}"""
with visit(args.source,'phone',args.browser,False) as (_,p,errors,remote):
    add_modules(p)
    result = p.evaluate(spec)
    print(result,flush=True)
    assert len(result)==6 and all(row['bodyZones']>=17 for row in result)
    assert not errors and not remote,(errors,remote)
