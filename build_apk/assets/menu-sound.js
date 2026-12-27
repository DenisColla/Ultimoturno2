/* Menu score and short tactile sounds. One context, local samples only. */
(function(host){
 'use strict';
 const LEVEL=.20;
 function envelope(ctx,parameter,target,seconds){
  const t=ctx.currentTime;
  if(parameter.cancelAndHoldAtTime)parameter.cancelAndHoldAtTime(t);
  else{
   const value=parameter.value;
   parameter.cancelScheduledValues(t);parameter.setValueAtTime(value,t);
  }
  // Eased, with a long tail towards silence: a straight ramp sounds cut off.
  const from=parameter.value,curve=target<from?[.34,.62,.82,.95,1]:[.05,.23,.55,.86,1];
  for(let i=0;i<5;i++)parameter.linearRampToValueAtTime(i===4?target:from+(target-from)*curve[i],t+seconds*(i+1)/5);
 }
 function create(ctx,read,decode,music=ctx.destination,effects=ctx.destination){
  const bank=Object.create(null),next=Object.create(null);
  let seed=0x9e4b7c15;
  function noise(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1}
  // Felt, cloth, leather, and a short breath. All four are non-tonal.
  function sample(name,length,peak,shape){
   const rate=24000,b=ctx.createBuffer(1,Math.floor(rate*length),rate),a=b.getChannelData(0);
   let soft=0,mid=0,low=0,max=0;
   for(let i=0;i<a.length;i++){
    const t=i/rate,v=noise();
    mid+=.42*(v-mid);soft+=.19*(v-soft);low+=.042*(v-low);
    const y=shape(t,mid-soft,soft-low,low)*Math.min(1,i/30,(a.length-1-i)/120);
    a[i]=y;max=Math.max(max,Math.abs(y));
   }
   for(let i=0;i<a.length;i++)a[i]*=peak/Math.max(.0001,max);
   bank[name]=b;
  }
  const swell=(x,center,width)=>Math.exp(-(((x-center)/width)**2));
  sample('tap',.065,.083,(t,hi,mid,lo)=>
   (mid+.32*hi)*Math.exp(-t*136)+(lo*1.6+mid*.28)*swell(t,.016,.009));
  sample('cloth',.38,.096,(t,hi,mid,lo)=>
   (mid+.25*hi)*swell(t,.087,.059)+(lo*3.1+mid*.47)*swell(t,.274,.035));
  sample('contact',.19,.154,(t,hi,mid,lo)=>
   (.5*hi+mid*.69)*Math.exp(-t*49)+lo*3.6*swell(t,.047,.034));
  sample('revive',.52,.093,(t,hi,mid,lo)=>
   (.24*hi+.6*mid+lo)*swell(t,.24,.135)+(.24*mid+lo*1.9)*swell(t,.041,.026));

  function play(name,quiet=false){
   const now=ctx.currentTime;
   if(ctx.state==='closed'||next[name]>now||!bank[name])return;
   next[name]=now+(name==='tap' ? .046 : name==='contact' ? .105 : .38);
   const sound=ctx.createBufferSource(),gain=ctx.createGain();
   sound.buffer=bank[name];sound.playbackRate.value=.99+.045*noise();
   gain.gain.value=quiet ? .52 : 1;
   sound.connect(gain);gain.connect(effects);
   sound.onended=()=>{sound.disconnect();gain.disconnect()};
   sound.start();
  }

  let buffer=null,track=null,wanted=false,fade=2.2;
  function start(){
   if(!wanted||!buffer||track||ctx.state!=='running')return;
   const source=ctx.createBufferSource(),mix=ctx.createGain();
   source.loop=true;source.buffer=buffer;mix.gain.value=0;
   source.connect(mix);mix.connect(music);
   track={source,mix};
   source.onended=()=>{source.disconnect();mix.disconnect();if(track?.source===source)track=null};
   source.start();envelope(ctx,mix.gain,LEVEL,fade);
  }
  function menu(visible,seconds=.9){
   // Under a tenth of a second the page is leaving: only then it is a cut.
   if(seconds>.1)seconds=Math.max(visible?2.2:2.4,seconds);
   wanted=visible;fade=seconds;
   if(visible){start();return}
   if(!track)return;
   const old=track;track=null;
   const end=ctx.state==='running'?seconds:0;
   envelope(ctx,old.mix.gain,0,end);
   old.source.stop(ctx.currentTime+end+.008);
  }
  ctx.addEventListener?.('statechange',start);
  read('audio-music/arnaout.ogg').then(bytes=>decode(ctx,bytes)).then(pcm=>{
   buffer=globalThis.UTAudio?.loop(pcm)||pcm;
   if(!buffer)throw Error('PCM');
   start();
  }).catch(()=>console.warn('Musica del menu non disponibile'));
  let rolling=false,fallen=false;
  function motion(active){
   if(active&&!rolling)play('cloth');
   rolling=active;
  }
  function team(selfDown,mateDown){
   if(fallen&&!selfDown&&!mateDown)play('revive');
   fallen=!!(selfDown||mateDown);
  }
  function reset(){
   rolling=false;fallen=false;
  }
  // The actual menu track serves as a continuous preview when already playing.
  return {menu,play,motion,team,reset,sample:()=>track?null:buffer,effect:()=>bank.cloth};
 }
 function bind(doc,trigger){
  // The actual click also covers keyboard activation. A drag, a disabled
  // option or the start of a touch scroll must stay silent.
  doc.addEventListener('click',event=>{
   const b=event.target?.closest?.('button,input[type="checkbox"]');
   if(!b||b.disabled||b.getAttribute('aria-disabled')==='true'||b.closest('[inert],[hidden]'))return;
   if(b.closest('#menuRoot')||b.id==='pauseBtn'||b.id==='storeBtn'||b.id==='armsBtn'||b.id==='closeArms')trigger();
  },true);
 }
 host.UTMenuSound={create,bind};
})(typeof window==='undefined'?globalThis:window);
