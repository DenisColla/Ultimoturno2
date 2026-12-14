/* Each participant can have one moving front. Use the same two meshes for
 * all launches during a level, with independent distances and fire states. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
require('../build_apk/assets/sword-pose.js');
require('../build_apk/assets/sword-wave.js');
const {waveRange,waveRadius}=UTSword;
let previous=Infinity;
for(const low of [false,true]){
 global.UTQuality={low};
 const scene=new T.Scene(),flashes=[];
 const fx=UTWaveFX.create(scene,{},{
  light(pos,power,tint){flashes.push([pos.x,pos.z,tint])}
 });
 const [one,two]=scene.children;
 assert.equal(scene.children.length,2);
 assert(!one.visible&&!two.visible);
 assert.equal(one.geometry,two.geometry);
 assert.notEqual(one.material,two.material);
 assert(one.material.depthTest&&!one.material.depthWrite&&one.material.forceSinglePass);
 const count=one.geometry.index.count/3;
 assert(count>0&&count<previous&&count<800);
 previous=count;
 const vertices=one.geometry.attributes.position;
 const index=one.geometry.index;
 for(const i of index.array)assert(i<vertices.count);
 const u=one.material.uniforms,v=two.material.uniforms;
 assert.equal(u.radius.value,waveRadius);
 for(let i=0;i<20;i++){
  const d=i*waveRange/20;
  fx.show(0,d,1,7,Math.PI/2,d,false);
  fx.show(1,2,1,-d,Math.PI,d,true);
  assert(one.visible&&two.visible);
  assert.deepEqual(one.position.toArray(),[d,1,7]);
  assert.deepEqual(two.position.toArray(),[2,1,-d]);
  assert.equal(one.rotation.y,Math.PI/2);
  assert.equal(two.rotation.y,Math.PI);
  assert.equal(u.travel.value,d);assert.equal(v.travel.value,d);
  assert.equal(u.heat.value,0);assert.equal(v.heat.value,1);
 }
 assert.equal(flashes.length,2);
 assert.notEqual(flashes[0][2],flashes[1][2]);
 assert(u.fade.value>0&&u.fade.value<1);
 fx.hide(0);assert(!one.visible&&two.visible);
 fx.show(1,2,1,-waveRange,0,waveRange,true);assert(!two.visible);
 fx.show(0,0,1,2,1,0,true);assert(one.visible);
 assert.equal(u.heat.value,1);assert.equal(flashes.length,3);
 fx.show(1,0,1,2,NaN,1,false);assert(!two.visible);
 assert.equal(vertices.version,0);
 let freed=0;
 for(const asset of [one.material,two.material,one.geometry])asset.addEventListener('dispose',()=>freed++);
 fx.dispose();fx.dispose();
 assert.equal(scene.children.length,0);assert.equal(freed,3);
 console.log('OK · independent wave slots and shared geometry, triangles per wave',count);
}
