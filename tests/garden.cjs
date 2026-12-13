/* The rendering batches can be built with no DOM, texture loader or GPU. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
require('../build_apk/assets/worlds.js');
const scene=new T.Scene(),world=ArcWorld.create('house',scene);
const garden=scene.getObjectByName('Frutteto');
assert(garden&&garden.children.length<=5);
const canopy=garden.getObjectByName('Chiome e siepi'),grass=garden.getObjectByName('Erba bassa');
const bark=garden.getObjectByName('Cortecce'),objects=new Set();
for(const mesh of garden.children){
 const geo=mesh.geometry;
 assert(mesh.isMesh&&geo.isBufferGeometry);
 for(const a of Object.values(geo.attributes)){
  assert(a.array.every(Number.isFinite));
  assert.equal(a.count,geo.attributes.position.count);
 }
 assert(geo.index.array.every(i=>i<geo.attributes.position.count));
 objects.add(mesh.material);objects.add(mesh.geometry);
}
for(const o of objects)o.addEventListener('dispose',()=>objects.delete(o));
const p=grass.geometry.attributes.position;
assert(p.count>5000);
for(let i=0;i<p.count;i++){
 assert.equal(world.tile(0,p.getX(i),p.getZ(i)),2,'grass must stay clear of paths and interior');
 assert(p.getY(i)>=-.01&&p.getY(i)<.225,'grass too tall');
}
const v=bark.geometry.attributes.position;
assert(v.count>3000);
assert(canopy.material.side===T.DoubleSide&&canopy.material.alphaTest>0);
for(const [x,z] of [[-11,17],[-6,11],[6,10],[10,17.5],[19.8,-10],[20,3],[19,17],[14,-5]]){
 const d=world.rayDistance(new T.Vector3(x-.65,1,z),new T.Vector3(1,0,0),2);
 assert(Math.abs(d-.365)<.01,'trunk moved at '+x+','+z+' d='+d);
}
world.openSectorGate(true);
const original=world.route(world.spawn,world.exit);
assert(original.length);
const counts=[];
for(const mode of ['low','medium','high','low']){
 world.setLowQuality(mode==='low',mode);
 world.update(1/60,[world.spawn]);
 assert.deepEqual(world.route(world.spawn,world.exit),original);
 const n=garden.children.reduce((sum,o)=>sum+Math.min(o.geometry.index.count,o.geometry.drawRange.count)/3,0);
 assert(n<24500,'garden triangle budget');
 counts.push(n);
}
assert(counts[0]<counts[1]&&counts[1]<counts[2]&&counts[0]===counts[3]);
assert(counts[0]<.55*counts[2]);
world.dispose();
assert(!objects.size,'garden GPU resources leaked');
console.log('Garden OK · lawn mask, foliage, trunk collisions, routes, disposal, triangles',counts.slice(0,3));
