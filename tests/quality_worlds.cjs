/* Exercise the real world builders, skipping only image decoding, GLTF and canvas painting. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
const context=new Proxy({}, {get:()=>()=>({addColorStop(){}})});
global.document={createElement:()=>({getContext:()=>context}),head:{appendChild(){}}};
require('../build_apk/assets/worlds.js');
for(const kind of ['empty','house','ship','office']){
 const scene=new T.Scene(),world=ArcWorld.create(kind,scene),root=scene.getObjectByName(kind);
 const original=new Map(),simple=new Map(),spawns=world.spawns;
 root.traverse(o=>{if(o.isMesh)original.set(o,o.material)});
 const sea=root.getObjectByName('Mare'),seaHigh=sea?.geometry,sky=root.getObjectByName('Cielo notturno');
 const vapor=root.getObjectByProperty('isPoints',true);
 if(kind==='ship')assert.equal(seaHigh.index.count/3,21632);
 if(kind==='office')assert(vapor.visible);
 world.setLowQuality(false);
 for(const [o,m] of original)assert.equal(o.material,m);
 world.setLowQuality(true);
 world.update(1/60,[world.spawn]);
 assert.equal(world.spawns,spawns);
 const seaLow=sea?.geometry;
 if(sea)assert.equal(seaLow.index.count/3,3200);
 if(sky)assert(sky.renderOrder>0);
 if(kind==='office')assert(!vapor.visible);
 let wet=0,ao=0;
 for(const [o,m] of original){
  const light=o.material;
  if(!m.isMeshStandardMaterial){assert.equal(light,m);continue}
  assert(light.isMeshLambertMaterial);
  for(const key of ['map','aoMap','aoMapIntensity','opacity','transparent','vertexColors','polygonOffset','depthWrite','side'])
   assert.equal(light[key],m[key],key);
  assert(!light.normalMap&&!light.roughnessMap);
  if(m.aoMap)ao++;
  if(m.customProgramCacheKey().startsWith('wet-')){
   wet++;
   assert.notEqual(light.onBeforeCompile,m.onBeforeCompile);
  }
  simple.set(o,light);
 }
 assert(simple.size);
 // Only the ship is wet without a journey: house and office stay dry.
 if(kind!=='empty')assert(ao);
 assert.equal(wet>0,kind==='ship'&&world.wet);
 // A decal created while playing on low must also be reversible.
 world.scorch(world.spawn,{x:0,y:1,z:0},.2);
 const decal=root.children.find(o=>o.isInstancedMesh&&!original.has(o));
 assert(decal.material.isMeshLambertMaterial&&decal.material.polygonOffset);
 simple.set(decal,decal.material);
 world.setLowQuality(false,'medium');
 const seaMedium=sea?.geometry;
 if(sea)assert.equal(seaMedium.index.count/3,9248);
 if(kind==='office')assert(vapor.visible);
 for(const [o,m] of original)assert.equal(o.material,m);
 world.setLowQuality(false);
 for(const [o,m] of original)assert.equal(o.material,m);
 assert(decal.material.isMeshStandardMaterial);
 if(sea)assert.equal(sea.geometry,seaHigh);
 if(sky)assert.equal(sky.renderOrder,-2);
 if(kind==='office')assert(vapor.visible);
 world.setLowQuality(true);
 for(const [o,m] of simple)assert.equal(o.material,m);
 if(sea)assert.equal(sea.geometry,seaLow);
 const owned=new Set(simple.values());if(seaLow)owned.add(seaLow);if(seaMedium)owned.add(seaMedium);
 let disposed=0;
 for(const resource of owned)resource.addEventListener('dispose',()=>disposed++);
 world.dispose();
 assert.equal(disposed,owned.size);
 console.log(kind,simple.size,'lightweight meshes,',wet,'wet shaders skipped,',ao,'AO maps retained');
}
