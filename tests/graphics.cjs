/* Deterministic boot calibration, including deferred frames and lost focus. */
'use strict';
const assert=require('node:assert/strict');
require('../build_apk/assets/graphics.js');
const {ceiling,preference,classify,sample,adapt,limit,memory,resume,pacer,heatScale}=UTGraphics;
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
// I primi fotogrammi compilano gli shader: contano solo gli ultimi dieci.
assert.equal(classify('high',[180,95,70,66,50,48,...Array(10).fill(8.3)]),'high');
assert.equal(classify('high',Array(12).fill(70)),'medium','la prova iniziale scende di un solo gradino');
{
 // Un telefono veloce parte basso per una prova troppo corta e poi risale, un gradino per volta.
 const h=UTGraphics.headroom('high');let at='low',t=0;const steps=[];
 for(let i=0;i<60&&at!=='high';i++){t+=1.5;const n=h.feed(at,1.5,8.4,.01,true);if(n){at=n;steps.push(n+'@'+t)}}
 assert.deepEqual(steps,['medium@21','high@42']);
 let back='';for(let i=0;i<5&&!back;i++)back=h.feed('high',4,31,.5,false);assert.equal(back,'medium');
 for(let i=0;i<40;i++)assert.equal(h.feed('medium',2,8,.0,true),'','un gradino bocciato non si ritenta');
 const cap=UTGraphics.headroom('medium');for(let i=0;i<40;i++)assert.equal(cap.feed('medium',2,8,0,true),'');
 const slow=UTGraphics.headroom('high');for(let i=0;i<40;i++)assert.equal(slow.feed('low',2,24,.5,true),'');
}
assert.equal(classify('medium',[32,35,33,49,60]),'low');
{
 // In gioco si scende solo dopo dodici secondi lenti alla scala minima; il gradino bocciato resta scritto.
 const h=UTGraphics.headroom('high');let got='';
 for(let i=0;i<4;i++)assert.equal(h.feed('high',4,40,.9,false,false),'');
 for(let i=0;i<3;i++)got=h.feed('high',4,40,.9,false,true)||got;
 assert.equal(got,'medium');for(let i=0;i<40;i++)assert.equal(h.feed('medium',2,8,0,true),'');
 const again=UTGraphics.headroom('high');again.bar('high');for(let i=0;i<40;i++)assert.equal(again.feed('medium',2,8,0,true),'');
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 assert.equal(memory.read(),null);memory.write('medium','high',1000);
 assert.deepEqual(memory.read(2000),{level:'medium',barred:'high'});
 assert.deepEqual(memory.read(1000+4*864e5),{level:'medium',barred:''},'dopo tre giorni si riprova');
 store.set('turno.diag.grafica','{rotto');assert.equal(memory.read(),null);
 assert.equal(resume('high','high',null),'high');assert.equal(resume('high','medium',{level:'high',barred:''}),'high');
 assert.equal(resume('high','high',{level:'medium',barred:'high'}),'medium');assert.equal(resume('medium','high',{level:'high',barred:''}),'medium');
}
{
 // Cadenza: 120 e 144 Hz disegnano un fotogramma su due, 60 e 90 Hz tutti, «Massima» tutti finché il telefono è fresco.
 const count=(hz,mode,heat=0)=>{const p=pacer();let n=0;for(let i=0;i<hz;i++)if(p.due(1000+i*1000/hz,mode,heat))n++;return n};
 assert.equal(count(60,'cool'),60);assert.equal(count(90,'cool'),90);assert.equal(count(120,'cool'),60);assert.equal(count(144,'cool'),72);
 assert.equal(count(120,'max'),120);assert.equal(count(120,'max',1),120);assert.equal(count(120,'max',2),60);
 assert(heatScale(0)===1&&heatScale(2)<1&&heatScale(3)<heatScale(2));
}
async function bench(candidate,delay,available=()=>true){
 let time=0,count=0;
 const tier=await sample(candidate,()=>{count++},available,fn=>{
  time+=count<2?75:delay;fn();
 },()=>time);
 assert(count<=49);
 return {tier,count};
}
(async()=>{
 assert.deepEqual(await bench('low',16),{tier:'low',count:0});
 assert.deepEqual(await bench('high',16),{tier:'high',count:11});
 assert.equal((await bench('high',33)).tier,'medium');
 assert.equal((await bench('high',68)).tier,'medium');
 assert.equal((await bench('medium',22)).tier,'medium');
 { // S25 Ultra con batteria al 10%: mezzo secondo di shader, poi 120 Hz. Deve restare su Alta.
  let time=0,count=0;
  const tier=await sample('high',()=>{count++},()=>true,fn=>{time+=count<9?62:8.4;fn()},()=>time);
  assert.equal(tier,'high');assert(time<800);
 }
 assert.deepEqual(await bench('medium',16,()=>false),{tier:'low',count:0});
 console.log('OK · profile ceilings, warm-up, slow frames, lost focus, automatic selection and dynamic resolution');
})().catch(err=>{console.error(err);process.exitCode=1});
