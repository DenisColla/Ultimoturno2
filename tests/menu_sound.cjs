'use strict';
const assert=require('node:assert/strict');
require('../build_apk/assets/menu-sound.js');
function mock(state){
 const sources=[],listeners={};
 let decode;
 const context={state,currentTime:0,
  addEventListener(name,fn){listeners[name]=fn},
  createBuffer(c,n,hz){const data=new Float32Array(n);return{duration:n/hz,getChannelData:()=>data}},
  createGain(){return {connect(){},disconnect(){},gain:{value:0,cancelScheduledValues(){},setValueAtTime(val){this.value=val},
    linearRampToValueAtTime(value,end){this.value=value;this.end=end}}}},
  createBufferSource(){return {playbackRate:{},connect(dest){this.dest=dest},disconnect(){this.closed=true},
   start(){sources.push(this)},stop(t){this.end=t}}}
 };
 const bank=UTMenuSound.create(context,()=>new Promise(done=>{decode=done}),(_,data)=>data);
 return {context,sources,bank,ready:()=>{context.state='running';listeners.statechange()},finish:()=>decode({duration:34.29})};
}
(async()=>{
 const a=mock('running');
 a.bank.menu(true);a.bank.menu(false);a.finish();await new Promise(setImmediate);
 assert.equal(a.sources.length,0,'late decode must not leak into a level');
 const b=mock('suspended');
 b.finish();await new Promise(setImmediate);b.bank.menu(true);
 assert.equal(b.sources.length,0);
 b.ready();b.ready();b.bank.menu(true);
 assert.equal(b.sources.length,1);const opening=b.sources[0];
 assert.equal(opening.dest.gain.end,2.2);assert.equal(opening.dest.gain.value,.20);
 b.context.currentTime=.33;b.bank.menu(false,.76);
 assert.equal(opening.dest.gain.value,0);assert.ok(Math.abs(opening.dest.gain.end-2.73)<.0001);
 b.bank.menu(true);opening.onended();b.ready();
 assert.equal(b.sources.length,2,'a freed source must not release the next one');
 b.bank.play('tap');b.bank.play('tap');b.bank.motion(true);b.bank.team(true,false);
 b.context.currentTime=1;b.bank.motion(true);b.bank.team(false,false);
 b.bank.play('contact');b.bank.play('contact');
 b.context.currentTime=2;b.bank.team(false,false);b.bank.motion(false);
 assert.deepEqual(b.sources.slice(2).map(s=>s.buffer.duration),[.065,.38,.52,.19]);
 let clicks=0,send;
 UTMenuSound.bind({addEventListener(key,handler,capture){assert.equal(key,'click');assert(capture);send=handler}},()=>clicks++);
 for(const [menu,disabled,id] of [[true,false,'ok'],[true,true,'blocked'],[false,false,'fireBtn'],[false,false,'pauseBtn']]){
  send({target:{closest:()=>({getAttribute:()=>null,id,disabled,closest:s=>menu&&s==='#menuRoot'})}});
 }
 assert.equal(clicks,2);
 console.log('OK menu sound · delayed load, gesture, overlapping fade, one-shot taps, roll, contact and rescue');
})().catch(err=>{console.error(err);process.exitCode=1});
