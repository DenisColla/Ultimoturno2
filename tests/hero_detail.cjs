/* Three playable rigs and the eight actual recordings. Run with Node. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const vm=require('node:vm');
const fs=require('node:fs');
const src=path.resolve(process.argv[2]||path.join(__dirname,'../build_apk/assets'));
global.window=global;
const T=global.THREE=require(path.join(src,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['actor-data','roster','arcade-fx','reload-rig','damage-look','actors'])require(path.join(src,name+'.js'));
const main=fs.readFileSync(path.join(src,'main.js'),'utf8');
const roster=vm.runInNewContext(main.match(/const HEROES = (\[[\s\S]*?\]);/)[1]);
assert.equal(roster.length,5);assert(roster[3].sword&&roster[4].sword);
const heroes=roster.filter(h=>!h.sword);
assert.equal(heroes.length,3);
function wav(i){
 const bytes=fs.readFileSync(path.join(src,'audio-player','taunt_'+i+'.wav'));
 const fmt=bytes.indexOf('fmt ')+8,data=bytes.indexOf('data')+8;
 assert.equal(bytes.readUInt16LE(fmt),1);
 assert.equal(bytes.readUInt16LE(fmt+2),1);
 assert.equal(bytes.readUInt16LE(fmt+14),16);
 const sampleRate=bytes.readUInt32LE(fmt+4),length=bytes.readUInt32LE(data-4)/2;
 const samples=Float32Array.from({length},(_,i)=>bytes.readInt16LE(data+i*2)/32768);
 return {sampleRate,length,duration:length/sampleRate,reads:0,getChannelData(channel){
  assert.equal(channel,0);this.reads++;return samples;
 }};
}
const clips=Array.from({length:8},(_,i)=>wav(i+1));
const state={x:0,y:0,z:0,yaw:0,speed:0};
for(const hero of heroes){
 const a=ArcActors.create(hero),mate=ArcActors.create(hero);
 a.damageLook.prepare();
 const get=name=>a.root.getObjectByName(name),hair=get('hair-'+hero.id);
 assert(hair&&hair.parent===get('head'));
 assert.equal(hair.geometry,mate.root.getObjectByName(hair.name).geometry);
 assert(get('gold-chain')&&get('eagle-decal'));
 const body=get('body'),cloth=get('cloth'),mouth=get('mouthRig');
 const weights=body.morphTargetInfluences;
 assert.equal(weights.length,3);
 for(const mesh of [body,cloth,hair,...mouth.children]){
  for(const name of ['position','normal'])assert(mesh.geometry.attributes[name].array.every(Number.isFinite));
 }
 for(const side of ['L','R']){
  const shoe=get('foot'+side).children.find(m=>m.isMesh&&m.geometry.attributes.color);
  assert(shoe);
  const pos=shoe.geometry.attributes.position;
  let min=Infinity;
  for(let i=0;i<pos.count;i++)min=Math.min(min,pos.getY(i));
  assert(Math.abs(min+.081*hero.scaleY)<1e-6);
 }
 const tail=get('ponytail');
 assert.equal(!!tail,hero.id==='aaron');
 if(tail){
  const swing=[];
  for(let i=0;i<160;i++){
   a.update(1/60,{...state,speed:3,vz:3,z:i*.05,yaw:Math.sin(i*.07),rollProgress:i<60?i/60:0});
   assert(Number.isFinite(tail.rotation.x)&&Math.abs(tail.rotation.z)<.7);
   swing.push(tail.rotation.z);
  }
  assert(Math.max(...swing)-Math.min(...swing)>.1);
  assert.equal(mate.root.getObjectByName('ponytail').rotation.z,0);
 }
 const clock={currentTime:0};
 for(const [index,buf] of clips.entries()){
  const start=a.playTaunt(buf.duration,clock,index,buf);
  a.update(1/60,state);
  assert(!mouth.visible);
  let peak=0,narrow=0,wide=0;
  for(let j=0;j<=120;j++){
   clock.currentTime=start+buf.duration*j/120;
   a.update(1/60,state);
   assert(weights[1]>=0&&weights[1]<=1&&Math.abs(weights[2])<=1);
   peak=Math.max(peak,weights[1]);narrow=Math.max(narrow,weights[2]);wide=Math.min(wide,weights[2]);
  }
  assert(peak>.6&&narrow-wide>.25,'clip '+(index+1));
  assert(!mouth.visible);
  a.finishTaunt();
  assert(weights[1]===0&&weights[2]===0);
 }
 const silent={length:44100,sampleRate:44100,getChannelData:()=>new Float32Array(44100)};
 clock.currentTime=a.playTaunt(1,clock,0,silent)+.12;
 a.update(1/60,state);assert(!mouth.visible);
 clock.currentTime=a.playTaunt(1,clock,0)+.12;
 a.update(1/60,state);assert(mouth.visible);
 assert(!mate.root.getObjectByName('mouthRig').visible);
 a.stopTaunt();assert(!mouth.visible);
 a.dispose();mate.dispose();
}
assert(clips.every(buf=>buf.reads===1),'analysed recordings must be shared');
console.log('OK: 3 hero rigs, 8 PCM-driven expressions, cached geometry, roll, swing, silence and fallback.');
