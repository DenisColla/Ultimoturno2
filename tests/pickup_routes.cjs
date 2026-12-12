/* Exercise collectible positions using the shipping doors, stairs, floors, nav and player movement. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
global.THREE=require('../build_apk/assets/three.js');
require('../build_apk/assets/worlds.js');require('../build_apk/assets/combat.js');
for(const kind of ['house','ship','office','empty']){
 const scene=new THREE.Scene(),world=ArcWorld.create(kind,scene);
 for(const level of [1,6]){
  const player={...world.spawn};const session=ArcCombat.create({scene,world,player,mode:'training',level});
  const all=session.pickups();assert.equal(all.filter(p=>p.kind==='shotgun').length,level===1?2:3);
  assert.equal(session.state().hpPacks,level===1?4:6);assert.equal(session.state().shotgunPacks,level===1?2:3);
  for(const item of all){
   const route=world.route(player,item);assert.ok(route.length);
   for(const node of route){
    let frames=0;
    while(Math.hypot(player.x-node.x,player.z-node.z)>.1&&frames++<1300){
      const dx=node.x-player.x,dz=node.z-player.z,len=Math.hypot(dx,dz),step=Math.min(.09,len);
      world.update(.025,[player]);
      Object.assign(player,world.move(player,dx/len*step,dz/len*step,.28));
      session.update(.025);
    }
    assert.ok(frames<1300,kind+' route '+JSON.stringify(node));
   }
   assert.ok(Math.hypot(player.x-item.x,player.y-item.y,player.z-item.z)<.25);
   if(item.kind==='shotgun'){
     session.update(.025);assert.equal(session.state().weapon,'shotgun');
     // Use finite charges so even a third rare pickup can be collected during this tour.
     const from=new THREE.Vector3(player.x,player.y+1.24,player.z),dir=new THREE.Vector3(0,0,1);
     session.fire(from,dir);for(let n=0;n<45;n++)session.update(.025);
   }
  }
  console.log(kind,level,all.length,'physically reachable pickups');session.dispose();
 }
 world.dispose();
}
