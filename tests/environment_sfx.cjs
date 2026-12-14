'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
for(const name of ['environment-sfx','parliament','worlds'])require('../build_apk/assets/'+name+'.js');
const point=(x,y,z)=>({x,y,z});
const param=()=>({value:0,cancelScheduledValues(){},setValueAtTime(n){this.value=n},setTargetAtTime(n){this.value=n}});
const node=()=>({connect(next){this.next=next},disconnect(){this.closed=true}});
function listener(){
 const buffers=[],started=[];
 const ctx={sampleRate:48000,state:'running',currentTime:0,destination:node(),
  createGain(){return {...node(),gain:param()}},
  createStereoPanner(){return {...node(),pan:param()}},
  createBiquadFilter(){return {...node(),frequency:param(),Q:param()}},
  createBufferSource(){return {...node(),playbackRate:param(),
   start(t){this.time=t;started.push(this)},
   stop(t){this.stopped=t;this.onended()}
  }},
  createBuffer(ch,n,sr){
   assert.equal(ch,1);
   const data=new Float32Array(n),b={getChannelData(){return data},duration:n/sr};
   buffers.push(b);return b;
  }
 };
 const audio=UTEnvironmentSFX.create(ctx);audio.warm();audio.warm();
 const gain=s=>s.next.next.gain.value,pan=s=>s.next.next.next.pan.value;
 const advance=(player,yaw=0,flag=null)=>{ctx.currentTime+=.1;audio.update(player,yaw,flag)};
 return {ctx,audio,buffers,started,gain,pan,advance};
}
assert.equal(UTEnvironmentSFX.create(null),null);
{
 const {ctx,audio,buffers,started,advance,gain,pan}=listener();
 assert.equal(buffers.length,7);
 let bytes=0;
 for(const b of buffers){
  let peak=0,sum=0;
  const data=b.getChannelData(0);bytes+=data.byteLength;
  for(const x of data){sum+=x*x;peak=Math.max(peak,Math.abs(x))}
  assert(peak>.08&&peak<.17);
  assert(sum/data.length>.00002&&sum/data.length<.002);
  assert(Math.abs(data[0]-data.at(-1))<.003);
 }
 assert(bytes<1100000);
 const player=point(0,0,0),breakAt=x=>audio.broken({center:point(x,1.5,0),materialType:'glass'});
 advance(player);
 for(let i=40;i>0;i--)breakAt(i);
 audio.update(player,0);
 assert.equal(started.length,1);
 const glass=started[0],near=gain(glass),cut=glass.next.frequency.value;
 assert(near>.95&&near<1&&pan(glass)<0);
 assert(glass.time>ctx.currentTime&&glass.time<ctx.currentTime+.04);
 breakAt(3);audio.update(player,0);
 assert.equal(started.length,1);
 advance(point(-8,0,0),Math.PI);
 assert(gain(glass)<near*.51&&pan(glass)>0&&glass.next.frequency.value<cut);
 advance(point(-20,0,0));assert(gain(glass)<near*.25);
 for(let i=0;i<30;i++){advance(player);breakAt(1)}
 assert.equal(started.length,5,'cascade must respect voice budget');
 audio.stop();assert(started.every(s=>s.closed&&s.stopped<=ctx.currentTime+.03));
 ctx.state='suspended';breakAt(1);advance(player);ctx.state='running';advance(player);
 assert.equal(started.length,5,'no delayed replay');
 assert.equal(buffers.length,7);
}
for(const [kind,x,z] of [['house',2.4,0],['office',6,4]]){
 const a=listener(),b=listener();
 const world=ArcWorld.create(kind,new T.Scene(),{onPropBreak:a.audio.broken});
 const guest=ArcWorld.create(kind,new T.Scene(),{onPropBreak:b.audio.broken});
 const player=point(x,0,z),peer=point(x,0,z-10);
 a.advance(player);b.advance(peer);
 const hit=world.probe(point(x,1.55,z),point(0,0,1),4);
 const pane=world.shoot(hit,'pistol').propBreaks[0];
 assert.equal(pane.materialType,'glass');guest.breakProp(pane.id);
 a.advance(player);b.advance(peer);
 assert.equal(a.started.length,1);assert.equal(b.started.length,1);
 assert(a.gain(a.started[0])>b.gain(b.started[0]));
 assert.equal(a.started[0].buffer,a.buffers[1]);assert.equal(b.started[0].buffer,b.buffers[1]);
 assert.equal(guest.breakProp(pane.id),null);
 b.advance(peer);assert.equal(b.started.length,1);
 const desk=world._props.find(p=>p.kind==='table');
 a.advance(player);world.breakProp(desk.id);a.advance(player);
 assert.equal(a.started[1].buffer,a.buffers[0]);
 if(desk.display)assert.equal(a.started[2].buffer,a.buffers[1]);
 a.audio.stop();b.audio.stop();world.dispose();guest.dispose();
}
{
 const a=listener(),b=listener(),player=point(2,0,8);
 const world=ArcWorld.create('parliament',new T.Scene(),{stage:2,onPropBreak:a.audio.broken});
 const guest=ArcWorld.create('parliament',new T.Scene(),{stage:2,onPropBreak:b.audio.broken});
 world.bindCoopPartner(player);guest.bindReplica(true);
 const flag=world.presidencyFlag;
 function frame(){
  const snap=world.sceneFrame();assert(guest.validScene(snap));
  guest.applyScene(snap,{});a.advance(player,0,flag);b.advance(player,0,guest.presidencyFlag);
 }
 frame();assert.equal(a.started.length,0);
 const seat=world._props.find(p=>p.kind==='table'&&p.hp===56);
 const at=point(seat.bounds.x1,seat.bounds.y1,seat.bounds.z1);
 const hit={kind:'prop',point:at,prop:seat};
 world.shoot(hit,'pistol');frame();assert.equal(a.started.length,0,'no break on a chip');
 world.shoot(hit,'shotgun');frame();assert.equal(a.started[0].buffer,a.buffers[0]);
 flag.mark(point(2,5,12),5,.14);frame();
 assert.equal(flag.fireOrigin.x,2);assert.equal(flag.fireOrigin.y,5);
 const fire=a.started.find(s=>s.loop),small=a.gain(fire);
 assert(fire&&small>0);assert.equal(b.started.length,2);
 flag.mark(point(2,5,12),10,.14);frame();assert(a.gain(fire)>small);
 flag.mark(point(2,5,12),10,.14);frame();assert(flag.burning&&a.gain(fire)>3*small);
 flag.update(1.3);assert(flag.fireOrigin.x<.1);
 for(let i=0;i<30;i++)frame();
 assert.equal(a.started.filter(s=>s.loop).length,1);
 assert.equal(a.started.length,4);assert.equal(b.started.length,3,'no ignition on duplicate frames');
 const near=a.gain(fire);
 a.advance(point(0,0,-18),0,flag);assert(a.gain(fire)<near*.4);
 a.audio.stop();assert(a.started.every(s=>s.closed));frame();
 assert.equal(a.started.length,5);assert(a.started.at(-1).loop,'resume without a second ignition');
 a.advance(player);assert(a.started.at(-1).closed);
 b.audio.stop();world.dispose();guest.dispose();
}
console.log('OK · bounded shatter/cascade, stereo attenuation, seats, local and replicated fire, pause and reset');
