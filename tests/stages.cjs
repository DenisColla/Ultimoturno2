/* I 13 luoghi della campagna: percorso intero a piedi, settori, missioni e uscita. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
require('../build_apk/assets/stages.js');require('../build_apk/assets/satire-props.js');require('../build_apk/assets/parliament.js');require('../build_apk/assets/worlds.js');
const kinds=['house','house','house','ship','ship','ship','office','office','office','parliament','parliament','parliament','parliament'];
const only=process.argv.slice(2).map(Number);
const titles=new Set();
function walk(world,p,goal,label){
 const path=world.route(p,goal);
 assert(path.length,label+': nessun percorso da '+JSON.stringify([p.x,p.z])+' a '+JSON.stringify([goal.x,goal.z]));
 let q={...p},frames=0;
 for(const wp of path)while(Math.hypot(wp.x-q.x,wp.z-q.z)>.1){
  assert(frames++<6000,label+': bloccato in '+JSON.stringify(q)+' verso '+JSON.stringify(goal));
  const dx=wp.x-q.x,dz=wp.z-q.z,d=Math.hypot(dx,dz),s=Math.min(.09,d);
  world.update(1/40,[q]);q=world.move(q,dx*s/d,dz*s/d,.28);
 }
 return q;
}
for(let level=1;level<=13;level++){
 if(only.length&&!only.includes(level))continue;
 const world=ArcWorld.create(kinds[level-1],new T.Scene(),{level}),J=world.journey;
 assert(J&&J.level===level);assert(!titles.has(J.title));titles.add(J.title);
 assert.equal(world.lift,null);
 const errors=[];const check=(f)=>{try{return f()}catch(e){errors.push(e.message)}};
 let p={...world.spawn};
 check(()=>assert(world.canSpawnAt(p),'partenza occupata'));
 for(let s=0;s<J.share.length;s++){
  if(level<13)check(()=>assert.equal(world.sectorAt(p),'ABCDE'[s],'settore '+s));
  // Il settore successivo è irraggiungibile finché il varco è chiuso.
  if(level<13&&(s<J.share.length-1||J.exitGate)){
   check(()=>assert.equal(world.route(p,world.exit).length,0,'uscita raggiungibile dal settore '+s));
  }
  if(level<13)for(const site of world.spawns)check(()=>{
   assert.equal(world.sectorAt(site),'ABCDE'[s],'ingresso fuori settore '+JSON.stringify([site.x,site.z]));
   assert(world.canSpawnAt(site),'ingresso occupato '+s+' '+JSON.stringify([site.x,site.z]));
   assert(world.route(site,p).length,'ingresso isolato '+s+' '+JSON.stringify([site.x,site.z]));
  });
  for(const q of world.tasks[s])check(()=>{
   const near=[[0,0],[1.1,0],[-1.1,0],[0,1.1],[0,-1.1],[.9,.9],[-.9,-.9],[.9,-.9],[-.9,.9]].map(([x,z])=>({x:q.x+x,y:q.y,z:q.z+z})).find(c=>world.canSpawnAt(c)&&world.route(p,c).length);
   assert(near,'missione irraggiungibile '+q.label+' '+JSON.stringify([q.x,q.z]));
   p=walk(world,p,near,q.label);assert(Math.hypot(p.x-q.x,p.z-q.z)<=q.radius);
  });
  if(s===J.share.length-1)check(()=>{const plan=world.planBossDrop({...p,yaw:0,currentFloorIndex:world.floorIndexAt(p.y)},.54,3.32);assert(plan,'nessun posto per il boss, settore '+s)});
  if(s<J.share.length-1){
   world.openSectorGate();assert.equal(world.gatesOpen,s+1);
   const g=world.crossing;
   check(()=>assert(g,'varco assente '+s));
   if(g)check(()=>{const beyond=world.spawns.find(c=>world.route(p,c).length);assert(beyond,'settore '+(s+1)+' irraggiungibile');p=walk(world,p,beyond,'varco '+J.gates[s])});
  }
 }
 if(J.exitGate)world.openSectorGate();
 check(()=>{p=walk(world,p,world.exit,'uscita');assert(Math.hypot(p.x-world.exit.x,p.z-world.exit.z)<.3&&Math.abs(p.y-world.exit.y)<.3)});
 console.log(level,J.title,errors.length?'\n  '+errors.join('\n  '):'ok');
 if(errors.length)process.exitCode=1;
 world.dispose();
}
