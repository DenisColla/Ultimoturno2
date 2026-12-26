/* Adaptive score of the levels: three loops of the same 64 seconds, 120 beats
 * per minute and chords, started on the same sample and mixed by danger.
 *   0 exploration  dark_minor_pad  the tense carpet, always present
 *   1 assault      assault         lodra, ostinato bass and çifteli
 *   2 climax       climax          bosses: brass, lament and iso-polyphony
 * Only gains move, so no change of level can ever fall out of time.
 * The 1804 dance of the main menu belongs to menu-sound.js. */
(()=>{
'use strict';
const LAYERS=Object.freeze([
 Object.freeze({file:'audio-music/dark_minor_pad.ogg',gain:.17,cutoff:850}),
 Object.freeze({file:'audio-music/assault.ogg',gain:.125,cutoff:4200}),
 Object.freeze({file:'audio-music/climax.ogg',gain:.14,cutoff:3600})
]);
// How much of each layer is heard at each level of danger.
const MIX=Object.freeze([Object.freeze([1,0,0]),Object.freeze([.85,1,0]),Object.freeze([.6,.5,1])]);
const DUCK=.41,NEAR=16,CLOSE=7,CROWD=3,CALM=6,RISE=.9,FALL=3.2;
/** Danger from the HUD state and the living enemies: 0 calm, 1 horde, 2 boss. */
function danger(state,player,actors){
 if(state.bossHp>0&&!state.bossFalling)return 2;
 let near=0;
 for(const p of actors){
  if(Math.abs((p.y||0)-(player.y||0))>2.6)continue;
  const d=Math.hypot(p.x-player.x,p.z-player.z);
  if(d<CLOSE)return 1;
  if(d<NEAR&&++near>=CROWD)return 1;
 }
 return 0;
}
function ramp(gain,audio,value,seconds){
 const t=audio.currentTime;
 if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(t);
 else{const now=gain.value;gain.cancelScheduledValues(t);gain.setValueAtTime(now,t)}
 gain.linearRampToValueAtTime(value,t+seconds);
}
/** `load(file)` resolves to a seamless AudioBuffer, `bus` is the music volume. */
function create({audio,bus,load,onReady}){
 const master=audio.createGain();
 master.gain.value=0;master.connect(bus);
 const parts=LAYERS.map(layer=>{
  const filter=audio.createBiquadFilter(),gain=audio.createGain();
  filter.type='lowpass';filter.frequency.value=layer.cutoff;filter.Q.value=-3;
  gain.gain.value=0;gain.connect(filter);filter.connect(master);
  return {layer,gain,buffer:null,source:null};
 });
 let playing=false,origin=0,offset=0,level=0,calmSince=-1,ducked=false;
 const length=()=>parts[0].buffer.duration;
 function join(part,at){
  if(!part.buffer||part.source)return;
  const source=audio.createBufferSource();
  source.buffer=part.buffer;source.loop=true;source.connect(part.gain);
  source.onended=()=>source.disconnect();
  part.source=source;source.start(at,(at-origin)%length());
 }
 function blend(seconds){
  for(let i=0;i<parts.length;i++)ramp(parts[i].gain.gain,audio,LAYERS[i].gain*MIX[level][i],seconds);
 }
 function start(){
  if(playing||!parts[0].buffer)return false;
  playing=true;calmSince=-1;
  const at=audio.currentTime+.03;origin=at-offset;
  for(const part of parts)join(part,at);
  blend(.03);ramp(master.gain,audio,ducked?DUCK:1,offset?.35:.86);
  return true;
 }
 function stop(keep=false){
  if(playing){
   playing=false;
   offset=Math.max(0,audio.currentTime-origin)%length();
   ramp(master.gain,audio,0,.045);
   for(const part of parts){const old=part.source;part.source=null;if(old)old.stop(audio.currentTime+.05)}
  }
  if(!keep){offset=0;level=0}
 }
 function duck(speaking,seconds=.15){
  ducked=!!speaking;
  if(playing)ramp(master.gain,audio,ducked?DUCK:1,seconds);
 }
 /** Rises at once, falls one step only after some seconds of real quiet. */
 function feed(wanted){
  if(!playing||!(wanted>=0))return level;
  const now=audio.currentTime;
  if(wanted>=level)calmSince=-1;
  if(wanted>level){level=Math.min(2,wanted);blend(RISE)}
  else if(wanted<level){
   if(calmSince<0)calmSince=now;
   else if(now-calmSince>=CALM){level=wanted;calmSince=-1;blend(FALL)}
  }
  return level;
 }
 // The carpet comes first; the other two join it in time when they are ready.
 const ready=load(LAYERS[0].file).then(buffer=>{
  parts[0].buffer=buffer;onReady?.();
  return Promise.all(parts.slice(1).map(part=>load(part.layer.file).then(found=>{
   // A loop of another length would drift away from the carpet.
   if(Math.abs(found.duration-buffer.duration)>.001)throw Error('Durata');
   part.buffer=found;if(playing)join(part,audio.currentTime+.03);
  }).catch(()=>console.warn('Strato musicale non disponibile'))));
 }).catch(()=>console.warn('Colonna sonora non disponibile'));
 return {start,stop,duck,feed,ready,get playing(){return playing},get level(){return level}};
}
globalThis.UTMusic=Object.freeze({create,danger,LAYERS,MIX,DUCK,CALM});
})();
