/* Deterministic boot calibration, including deferred frames and lost focus. */
'use strict';
const assert=require('node:assert/strict');
require('../build_apk/assets/graphics.js');
const {ceiling,preference,classify,sample,adapt,limit}=UTGraphics;
const gl={isWebGL2:true,maxTextureSize:16384};
assert.equal(ceiling({hardwareConcurrency:8,deviceMemory:8},gl),'high');
assert.equal(ceiling({hardwareConcurrency:8,deviceMemory:4},gl),'medium');
assert.equal(ceiling({hardwareConcurrency:2,deviceMemory:8},gl),'low');
assert.equal(ceiling({hardwareConcurrency:6,deviceMemory:2},gl),'low');
assert.equal(ceiling(undefined,gl),'medium');
assert.equal(ceiling({},{}),'medium');
assert.equal(ceiling({hardwareConcurrency:8},{maxTextureSize:2048}),'low');
assert.equal(preference('unknown'),'auto');assert.equal(preference('high'),'high');
for(const level of ['low','medium','high']){
 assert.equal(preference(level),level);
 const scale=limit(level,932,430,3);
 assert(adapt(level,50,scale,scale)<scale);
 assert.equal(adapt(level,15,scale,scale),scale);
 assert(adapt(level,40,.34,.34)<=.34);
}
assert.equal(classify('high',[16,16,16,17,17,17,17,17,17,150]),'high');
assert.equal(classify('high',[16,16,16,16,17,17,17,48,50,60]),'medium');
assert.equal(classify('medium',[16,16,16,17,17,17]),'medium');
assert.equal(classify('high',[16,16,17]),'low');
assert.equal(classify('medium',[32,35,33,49,60]),'low');
async function bench(candidate,delay,available=()=>true){
 let time=0,count=0;
 const tier=await sample(candidate,()=>{count++},available,fn=>{
  time+=count<2?75:delay;fn();
 },()=>time);
 assert(count<=12);
 return {tier,count};
}
(async()=>{
 assert.deepEqual(await bench('low',16),{tier:'low',count:0});
 assert.deepEqual(await bench('high',16),{tier:'high',count:11});
 assert.equal((await bench('high',33)).tier,'medium');
 assert.equal((await bench('high',68)).tier,'low');
 assert.equal((await bench('medium',22)).tier,'medium');
 assert.deepEqual(await bench('medium',16,()=>false),{tier:'low',count:0});
 console.log('OK · profile ceilings, warm-up, slow frames, lost focus, automatic selection and dynamic resolution');
})().catch(err=>{console.error(err);process.exitCode=1});
