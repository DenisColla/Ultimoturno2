/* The street is playable on stages three and four. The haze stays beyond it. */
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const T=global.THREE=require('../build_apk/assets/three.js');
require('../build_apk/assets/parliament.js');
require('../build_apk/assets/worlds.js');

let previous;
for(const stage of [1,2,3,4]){
 const scene=new T.Scene(),game=ArcWorld.create('parliament',scene,{stage});
 const road=scene.getObjectByName('Asfalto · Viale del Parlamento');
 const city=scene.getObjectByName('Palazzi · Nebbia urbana');
 if(stage<3){
  assert(!road&&!city);
  game.dispose();continue;
 }
 assert(road?.isMesh&&city?.isMesh);
 assert(road.geometry.index.count<30000&&city.geometry.index.count<3000);
 for(const [x,z] of [[0,28],[0,-28],[-31,0],[31,0]]){
  assert(game.canSpawnAt({x,y:0,z}));assert.equal(game.support(x,z),0);
 }
 const buildings=city.geometry.attributes.position;
 for(let i=0;i<buildings.count;i++){
  assert(Math.abs(buildings.getX(i))>=38||Math.abs(buildings.getZ(i))>=36);
 }
 const surface=road.geometry.attributes.normal;
 for(let i=0;i<surface.count;i++)assert(surface.getY(i)>.99);
 const full=road.material,{map,normalMap}=full;
 assert(full.isMeshStandardMaterial&&full.vertexColors);
 assert.equal(city.material.uniforms.uGrain.value,map);
 assert.equal(city.material.transparent,false);
 for(const texture of [map,normalMap]){
  assert(texture.isDataTexture&&texture.generateMipmaps);
  assert.equal(texture.wrapS,T.RepeatWrapping);assert.equal(texture.wrapT,T.RepeatWrapping);
  const bytes=texture.image.data;
  let dark=0,light=0;
  for(let i=3;i<bytes.length;i+=4){if(bytes[i]<95)dark++;if(bytes[i]>205)light++}
  assert(dark>100&&light>100,'nonuniform ambient fog and road roughness');
 }
 const {vertexShader,fragmentShader}=T.ShaderLib.standard;
 const shader={uniforms:{},vertexShader,fragmentShader};
 full.onBeforeCompile(shader);
 assert.equal(shader.uniforms.uRoadActive,global.__arcReflectionUniforms.uHasReflection);
 assert.match(shader.fragmentShader,/roadWet/);
 const hash=createHash('sha256');
 for(const geo of [road.geometry,city.geometry]){
  for(const attr of Object.values(geo.attributes)){
   assert(attr.array.every(Number.isFinite));
   hash.update(attr.array);
  }
 }
 const signature=hash.digest('hex');
 if(previous){
  assert.equal(previous.signature,signature);
  assert.notEqual(previous.map,map);
  assert.equal(previous.map.image.data.buffer,map.image.data.buffer);
 }
 previous={signature,map};
 const versions=[map.version,normalMap.version],clock=city.material.uniforms.uClock;
 const before=clock.value;
 game.update(.1,[{x:0,y:0,z:28}]);
 assert(clock.value>before);
 game.setLowQuality(true);
 assert(road.material.isMeshLambertMaterial&&road.material.vertexColors);
 assert.equal(road.material.map,map);
 const simple=road.material;
 game.setLowQuality(false,'medium');assert.equal(road.material,full);
 game.setLowQuality(false);assert.equal(road.material,full);
 assert.deepEqual([map.version,normalMap.version],versions);
 const owned=[road.geometry,city.geometry,city.material,simple,full,map,normalMap];
 const releases=new Map();
 for(const item of owned)item.addEventListener('dispose',()=>releases.set(item,(releases.get(item)||0)+1));
 game.dispose();
 for(const item of owned)assert.equal(releases.get(item),1,item.type);
 assert.equal(scene.children.length,0);
}
console.log('Parliament street OK');
