/* node tests/story_foley.cjs · Local cutscene clock, save/resume and mixer isolation. */
'use strict';
const assert=require('node:assert/strict');
require('../build_apk/assets/story-foley.js');
const {schedule}=global.UTStoryFoley;
const ambient={},effects={};
function mock(){
 const sources=[],nodes=[];
 class Node{
  connect(bus){this.bus=bus}
  disconnect(){assert(!this.closed);this.closed=true}
 }
 const audio={
  sources,nodes,currentTime:1,state:'running',
  createBuffer(ch,n,hz){
   const data=Array.from({length:ch},()=>new Float32Array(n));
   return {duration:n/hz,getChannelData:i=>data[i]};
  },
  createBufferSource(){
   const src=Object.assign(new Node(),{
    start(when,cursor=0){
     assert(when>=audio.currentTime&&cursor>=0&&cursor<this.buffer.duration);
     this.when=when;this.cursor=cursor;
    },
    stop(t=audio.currentTime){this.end=t}
   });
   sources.push(src);
   return src;
  },
  createGain(){
   const node=Object.assign(new Node(),{gain:{
    setValueAtTime(v,t){this.value=v},
    linearRampToValueAtTime(v,t){this.value=v;this.end=t},
    cancelAndHoldAtTime(t){}
   }});
   nodes.push(node);return node;
  }
 };
 return audio;
}
const lines=[{start:2.1,end:4.08},{start:4.75,end:10.73}];
for(const [world,cues] of Object.entries({
 house:[.38,.429,1.08,1.129,1.78,1.829,10.83,12.19],
 ship:[4.2],office:[3.96],parliament:[.25,.92,1.49,4.3]
})){
 const audio=mock(),plan={audio,world,lines,duration:12.96,when:1.04,offset:0,ambient,effects};
 const track=schedule(plan);
 assert.equal(audio.sources.length,1+cues.length);
 const [room,...fx]=audio.sources;
 assert(room.loop&&room.bus.bus===ambient);
 assert(Math.abs(room.end-14)<1e-6);
 for(let i=0;i<fx.length;i++){
  const src=fx[i];
  assert(!src.loop&&src.bus.bus===effects);
  assert(Math.abs(src.when-1.04-cues[i])<1e-6);
 }
 for(const src of audio.sources){
  let peak=0,sum=0;
  for(let c=0;c<2;c++)for(const v of src.buffer.getChannelData(c)){
   peak=Math.max(peak,Math.abs(v));sum+=v*v;
  }
  assert(peak>0&&peak<.22&&sum>0);
  assert(src.end<=room.end&&src.end>src.when);
 }
 const count=audio.sources.length;
 audio.currentTime=1.28;
 track.stop();track.stop();
 for(const src of audio.sources){
  assert(src.end<=audio.currentTime+.0121);
  src.onended?.();
 }
 assert(audio.sources.every(s=>s.closed)&&audio.nodes.every(s=>s.closed));
 const resume=schedule({...plan,offset:6,when:8.7});
 const rest=audio.sources.slice(count);
 assert.equal(rest.length,world==='house'?3:1,'never replay old cuts');
 assert.equal(rest[0].buffer,room.buffer);
 assert(Math.abs(rest[0].cursor-(6%room.buffer.duration))<1e-6);
 if(world==='house'){
  assert(Math.abs(rest[1].when-(8.7+10.83-6))<1e-6);
  assert(Math.abs(rest[2].when-(8.7+12.19-6))<1e-6);
 }
 audio.state='suspended';resume.stop();
 assert(rest.every(s=>s.closed));
 const after=audio.sources.length;
 schedule({...plan,offset:plan.duration}).stop();
 assert.equal(audio.sources.length,after);
}
{
 // L'epilogo ha quattro battute: penna, contratto, strappo e microfono posato seguono le voci.
 const audio=mock(),talk=[{start:4.2,end:9.57},{start:10.67,end:15.06},{start:20.46,end:22.75},{start:26.55,end:29.83}];
 const track=schedule({audio,world:'epilogue',lines:talk,duration:39.03,when:1.04,offset:0,ambient,effects});
 const at=audio.sources.slice(1).map(s=>+(s.when-1.04).toFixed(2));
 assert.equal(at.length,15);for(const t of [17.41,18.44,23.73,30.99])assert(at.includes(t),t+' in '+at);
 track.stop();
}
console.log('OK · five story soundscapes, mix, cues, elapsed offsets and cleanup');
