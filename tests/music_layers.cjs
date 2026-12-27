/* Colonna sonora a tre strati: partenza sullo stesso istante, pericolo, isteresi, pausa, voci, file mancanti. */
'use strict';
const assert=require('node:assert/strict');
require('../build_apk/assets/music-layers.js');
const M=globalThis.UTMusic;
function mock(fail,late){
 const starts=[],gains=[],waiting={};
 const audio={currentTime:10,
  createGain(){const g={connect(){},disconnect(){},gain:{value:0,end:0,cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(v,t){(this.steps??=[]).push([t,v]);this.value=v;this.end=t}}};gains.push(g);return g},
  createBiquadFilter(){return {connect(){},disconnect(){},frequency:{},Q:{}}},
  createBufferSource(){return {connect(){},disconnect(){},start(at,offset){Object.assign(this,{at,offset});starts.push(this)},stop(t){this.end=t}}}};
 const load=file=>new Promise((yes,no)=>{
  const name=file.split('/').pop().slice(0,-4),done=()=>fail===name?no(Error(name)):yes({name,duration:fail==='length'&&name==='climax'?63:64});
  if(late)waiting[name]=done;else done();
 });
 const music=M.create({audio,bus:{},load,onReady:()=>music&&music.start()});
 return {audio,music,starts,gains,get master(){return gains.at(-4).gain},get layer(){return gains.slice(-3).map(g=>g.gain)},waiting};
}
const settle=()=>new Promise(setImmediate);
(async()=>{
 console.warn=()=>{};
 // Danger: height, distance, crowd, boss in flight.
 const me={x:0,y:0,z:0},at=(x,y=0)=>({x,y,z:0}),calm={bossHp:0};
 assert.equal(M.danger(calm,me,[]),0);
 assert.equal(M.danger(calm,me,[at(12),at(13)]),0);
 assert.equal(M.danger(calm,me,[at(12),at(13),at(-14)]),1);
 assert.equal(M.danger(calm,me,[at(5)]),1);
 assert.equal(M.danger(calm,me,[at(1,4),at(2,4),at(3,4)]),0,'another floor');
 assert.equal(M.danger({bossHp:90,bossFalling:true},me,[]),0);
 assert.equal(M.danger({bossHp:90},me,[]),2);
 // One clock: same instant, same offset.
 const a=mock();await settle();
 a.music.start();
 assert.equal(a.starts.length,3);assert.equal(new Set(a.starts.map(s=>(s.at-s.offset)%64)).size,1);
 assert(a.starts.every(s=>s.loop));
 assert.ok(a.layer[0].value>0&&a.layer[1].value===0&&a.layer[2].value===0,'exploration');
 assert.equal(a.music.start(),false,'no second set of loops');
 a.music.feed(1);assert.ok(a.layer[1].value>0&&a.layer[2].value===0,'assault');
 a.music.feed(2);assert.ok(a.layer[2].value>a.layer[1].value,'climax');
 // A short lull does not switch the score off.
 a.music.feed(0);a.audio.currentTime+=M.CALM-1;a.music.feed(0);assert.equal(a.music.level,2);
 a.music.feed(2);a.audio.currentTime+=2;a.music.feed(0);assert.equal(a.music.level,2,'the count of quiet starts again');
 a.audio.currentTime+=M.CALM;a.music.feed(0);assert.equal(a.music.level,0);assert.equal(a.layer[2].value,0);
 // Voices.
 a.music.duck(true);assert.equal(a.master.value,M.DUCK);a.music.duck(false);assert.equal(a.master.value,1);
 // Pause keeps bar and level, a new level begins from the top.
 a.music.feed(1);a.audio.currentTime=50;const bar=(50-a.starts[0].at)%64;a.music.stop(true);
 assert(a.starts.every(s=>s.end>=50+M.LEAVE));assert.equal(a.master.value,0);
 // No gate: the tail lasts seconds and slows down towards silence.
 const old=a.master,tail=old.steps.slice(-5);assert.equal(tail.at(-1)[0],50+M.LEAVE);assert(M.LEAVE>=2&&M.ENTER>=2&&M.RISE>=2);
 assert(tail[0][1]-tail[1][1]>3*(tail[3][1]-tail[4][1]));
 a.audio.currentTime=90;a.music.start();assert.notEqual(a.master,old,'crossfade: the new bed has its own volume');
 assert.equal(a.starts.length,6);for(const s of a.starts.slice(3))assert.ok(Math.abs(s.offset-bar)<1e-9);
 assert.equal(a.music.level,1);a.music.stop();assert.equal(a.music.level,0);
 a.music.start();assert.ok(a.starts.slice(6).every(s=>s.offset===0));
 // Late, missing or longer layers never stop or shift the carpet.
 const b=mock(null,true);b.waiting.dark_minor_pad();await settle();
 assert.equal(b.starts.length,1);b.audio.currentTime+=71;b.waiting.climax();b.waiting.assault();await settle();
 assert.equal(b.starts.length,3);
 for(const s of b.starts.slice(1))assert.ok(Math.abs((s.at-b.starts[0].at)%64-s.offset)<1e-9,'late layer in time');
 for(const [fail,count] of [['climax',2],['length',2],['dark_minor_pad',0]]){
  const c=mock(fail);await settle();c.music.start();c.music.feed(2);c.music.stop();assert.equal(c.starts.length,count,fail);
 }
 console.log('OK musica · tre strati sullo stesso istante, pericolo, quiete, voci, pausa e file mancanti');
})().catch(e=>{console.error(e);process.exitCode=1});
