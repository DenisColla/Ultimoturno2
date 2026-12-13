/* Traverse all unlocked areas using the real movement and collision code. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
require('../build_apk/assets/parliament.js');
require('../build_apk/assets/worlds.js');
function walk(world,from,to){
 let p={...from};
 const path=world.route(p,to);
 assert(path.length,'missing route '+JSON.stringify(to));
 for(const q of path){
  let frames=0;
  while(Math.hypot(q.x-p.x,q.z-p.z)>.055){
   const dx=q.x-p.x,dz=q.z-p.z,step=Math.min(1,.073/Math.hypot(dx,dz));
   p=world.move(p,dx*step,dz*step,.28,true);
   if(++frames>1024)assert.fail('stuck on '+JSON.stringify([p,q,to]));
  }
 }
 assert(Math.hypot(to.x-p.x,to.y-p.y,to.z-p.z)<.26);
 return p;
}
const xy=(x,z,y=0)=>({x,y,z});
let signature;
for(const stage of [1,2,3,4]){
 const scene=new T.Scene(),game=ArcWorld.create('parliament',scene,{stage});
 assert.equal(game.parliamentStage,stage);
 assert.equal(game.kind,'parliament');
 assert.equal(game.sectorAt(game.spawn),'A');
 assert.equal(game.storeys,1);
 assert.equal(game.lift,null);
 assert.equal(game.spawn.y,1.44);
 assert.equal(game.room(game.spawn),'Galleria alta');
 assert(game.hasCeiling(game.spawn));
 assert.equal(game.room(xy(0,7)),'Tribuna presidenziale');
 assert.equal(game._props.filter(p=>p.kind==='table').length,stage===1?71:75);
 game.prepareRoutes();
 const initial=game.spawn;
 assert(game.canSpawnAt(initial));
 assert(game.canSpawnAt(game.exit));
 for(const m of [...game.landmarks,game.exit]){
  assert(game.canSpawnAt(m),JSON.stringify(m));
  walk(game,initial,m);
 }
 for(const s of game.stairs){
  walk(game,s.start,s.end);
  walk(game,s.end,s.start);
  const height=[];
  for(let n=0;n<=200;n++){
   const x=s.start.x+(s.end.x-s.start.x)*n/200,z=s.start.z+(s.end.z-s.start.z)*n/200;
   const y=game.support(x,z,height.at(-1)||0);
   if(height.length)assert(y>=height.at(-1)-1e-5&&y<=height.at(-1)+.25);
   height.push(y);
  }
  assert.equal(new Set(height).size,7,'six independent steps');
  assert.equal(height.at(-1),1.44);
 }
 for(const side of [-1,1]){
  for(const z of [-10.6,10.45]){
   const y=z<0?1.44:0,p=xy(side*14.75,z,y),q=xy(side*19.5,z,y);
   assert.equal(game.canSpawnAt(q),stage>=2);
   assert.equal(game.route(p,q).length>0,stage>=2);
   assert.equal(game.clearLine({...p,y:y+1.5},{...q,y:y+1.5}),stage>=2);
  }
 }
 for(const q of [xy(0,-29),xy(0,27),xy(31.5,-4)]){
  assert.equal(game.canSpawnAt(q),stage>=3);
  assert.equal(!!game.route(initial,q).length,stage>=3);
  assert(!game.hasCeiling(q));
 }
 if(stage>=3){
  walk(game,xy(0,-29),xy(0,-16,1.44));
  walk(game,xy(0,26),xy(0,16));
  const layout=JSON.stringify([game.rooms,game.landmarks,game.walkableTileMask]);
  if(signature)assert.equal(signature,layout);else signature=layout;
 }
 for(const p of [game.spawn,...game.landmarks,game.exit]){
  const a=game.planBossDrop(p,.54,3.32);
  assert(a,'no drop '+JSON.stringify(p));
  assert.equal(a.targetY,game.support(a.x,a.z,a.y));
  assert(game.route(a,p,.54).length);
  if(stage===4){
   const b=game.planBossDrop(p,.54,3.32,a);
   assert(b&&Math.hypot(b.x-a.x,b.z-a.z)>=4);
   assert.equal(b.targetY,game.support(b.x,b.z,b.y));
   assert(game.route(b,p,.54).length);
  }
 }
 for(const low of [true,false]){
  game.setLowQuality(low);game.update(.016,[game.spawn]);
  assert(game.canSpawnAt(initial)&&game.route(initial,game.exit).length);
 }
 const n=game.landmarks.length;
 game.dispose();assert.equal(scene.children.length,0);
 console.log('Parlamento',stage,'·',n,'spawn points, exits, stairs, landing clearance, graphics OK');
}
