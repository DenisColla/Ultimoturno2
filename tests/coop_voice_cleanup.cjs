/* A guest can lose an actor between two voice ticks. Exercise the real voice
 * callbacks and replica pool with an audio clock whose onended is delivered
 * manually, after the next snapshot, pause or result screen. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'../build_apk/assets');
global.window=globalThis;
const T=global.THREE=require(path.join(root,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['roster','reload-rig','actor-data','worlds','arcade-fx','damage-look',
 'enemy-rigs','actors','ragdoll','boss-encounters','combat','coop-replica'])require(path.join(root,name+'.js'));
const main=fs.readFileSync(path.join(root,'main.js'),'utf8');
const start=main.indexOf('  function voiceAttempt('),effects=main.indexOf('  function scareBuffer(');
const playback=main.indexOf('  function positionVoice('),end=main.indexOf('  for(let i=0;i<TAUNT_URLS.length;',main.indexOf('  function updateZombieVoices('));
assert(start>0&&effects>start&&playback>effects&&end>playback);
const createVoices=new Function('T','player','console=globalThis.console',`
 const audio={state:'running',currentTime:0,createBufferSource(){
  return {connect(){},disconnect(){},start(){this.started=true},stop(){this.stopped=true}};
 }};
 const voiceBanks=Array.from({length:6},()=>[{buffer:{},duration:3}]);
 const voiceSlots=[],splashSlots=[],scareSlots=[];
 let voiceTick=0,voiceSpace=null,worldLine=null,pendingWorldSpeech=null,bossSource=null,bossActor=null;
 let devicePaused=false,defeat=false,yaw=0,section='playing';
 function silenceBoss(){}
 ${main.slice(start,effects)}
 ${main.slice(playback,end)}
 const channel={input:{},mix:{distance:15},position(){},fade(){}};
 const slot={channel,point:new T.Vector3(),source:null,owner:null,next:null};
 primeVoice(slot);voiceSlots.push(slot);
 return {slot,playZombieVoice,releaseZombieVoice,
         stopZombieAudio,updateZombieVoices};
`);
const scene=new T.Scene(),world=ArcWorld.create('house',scene),player={...world.spawn};
const voices=createVoices(T,player),{slot}=voices;
const replica=UTReplica.create({scene,world,player,level:1,playZombieVoice:voices.playZombieVoice,
 releaseZombieVoice:voices.releaseZombieVoice});
let serial=0;
function snapshot(id){
 const a=id===null?[]:[[id,0,id,0,440,440,0,0,0,0,0,0,0,0,-1,0,0,0,0,0,0]];
 assert(replica.apply({v:6,l:1,t:++serial,w:world.sceneFrame(),p:[[],[],[]],a,b:[],s:[],c:[],o:[],e:[],g:0,x:0}));
}
try{
 global.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
 })})};
 try{assert(replica.prepareStage())}finally{delete global.document}
 snapshot(0);replica.update(1/60);
 const enemy=slot.owner,model=enemy.model,source=slot.source;
 assert(source.started);
 snapshot(null); // Removed by the authoritative simulation while still talking.
 assert.equal(enemy.model,null);
 assert(!slot.owner&&source.stopped,'replica must release speech before the next audio tick');
 voices.updateZombieVoices(.1);
 voices.stopZombieAudio();voices.stopZombieAudio();
 assert(!slot.owner&&source.stopped);
 snapshot(1);
 const stop=model.stopSpeaking;
 let stops=0;
 model.stopSpeaking=()=>{stops++;stop()};
 source.onended();
 assert.equal(stops,0,'a late callback stopped speech on a reused model');
 replica.update(1/60);
 assert.equal(slot.owner.model,model);
 source.onended();
 assert.equal(stops,0,'a duplicate callback silenced the new owner');
 slot.source.onended();
 assert(!slot.owner&&slot.source);assert.equal(stops,1);
}finally{replica.dispose();world.dispose()}

function actor(id){
 return {id,hp:10,archetypeId:1,p:{...player},model:{root:{visible:true},stops:0,starts:0,
  voicePosition:p=>p,speak(){this.starts++},stopSpeaking(){this.stops++}}};
}
for(const action of ['manual','ended','tick']){
 for(const change of ['removed','new id','new model']){
  const {slot,playZombieVoice,stopZombieAudio,updateZombieVoices}=createVoices(T,player);
  const a=actor(1);assert(playZombieVoice(a));
  const source=slot.source;
  if(change==='removed'){a.model=null;a.hp=0}
  if(change==='new id')a.id++;
  if(change==='new model')a.model=actor(2).model;
  if(action==='manual')stopZombieAudio();
  if(action==='tick')updateZombieVoices(.1);
  source.onended();
  assert(!slot.owner&&slot.source);
  assert(!a.model||a.model.stops===0,'changed actor was silenced');
 }
}
for(const change of ['none','removed','new id','new model','pause']){
 const {slot,playZombieVoice,stopZombieAudio,releaseZombieVoice}=createVoices(T,player);
 const a=actor(1),next=actor(2);
 assert(playZombieVoice(a));
 const source=slot.source;
 assert(playZombieVoice(next));assert.equal(slot.next,next);assert(source.stopped);
 if(change==='removed'){releaseZombieVoice(next);next.hp=0;next.model=null}
 if(change==='new id')next.id++;
 if(change==='new model')next.model=actor(3).model;
 if(change==='pause')stopZombieAudio();
 source.onended();
 assert(!slot.next);
 if(change==='none'){
  assert.equal(slot.owner,next);assert.equal(next.model.starts,1);
  slot.source.onended();assert.equal(next.model.stops,1);
 }else{
  assert(!slot.owner,'stale queued voice restarted after '+change);
  assert(!next.model||next.model.starts===0&&next.model.stops===0);
 }
}
// Android may interrupt a buffer before the scheduled fade. A rejected
// stop must leave the slot usable, including after a delayed ended event.
{
 const warnings=[],logger={warn:(label,error)=>warnings.push(error)};
 const {slot,playZombieVoice,stopZombieAudio}=createVoices(T,player,logger);
 const a=actor(1),next=actor(2),interruption=new Error('audio source already stopped');
 assert(playZombieVoice(a));
 const interrupted=slot.source;
 interrupted.stop=()=>{throw interruption};
 stopZombieAudio();
 assert.deepEqual(warnings,[interruption]);assert(!slot.owner&&!slot.fading);
 assert.equal(a.model.stops,1);assert(playZombieVoice(next));
 interrupted.onended();
 assert.equal(slot.owner,next);assert.equal(next.model.stops,0);
 slot.source.onended();assert.equal(next.model.stops,1);
}
console.log('OK · speaking replica removed, recycled model, natural completion, interrupted stop, queue and stale callbacks');
