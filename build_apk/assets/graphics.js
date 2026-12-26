/* Graphics only. No identifying hardware strings or network access.
 * The initial guess is a ceiling. The boot test waits for the frames to settle and can
 * lower it by one step; only a long struggle in play goes further down. The verdict of
 * real play stays on this phone (VERDICT) and outlives the next boot test. */
(function(host){
 'use strict';
 const profiles={
  low:    {dpr:1.30,pixels:850000,min:.68,window:1.5,slow:27,fast:20},
  medium: {dpr:1.65,pixels:1350000,min:.72,window:2,slow:26,fast:19},
  high:   {dpr:2.25,pixels:Infinity,min:.72,window:4,slow:29,fast:17.3}
 };
 function preference(value){
  return value==='low'||value==='medium'||value==='high'?value:'auto';
 }
 function ceiling(nav={},caps={}){
  const cores=Number(nav.hardwareConcurrency)||0,ram=Number(nav.deviceMemory)||0;
  const tex=Number(caps.maxTextureSize)||0;
  if((ram>0&&ram<=2)||(cores>0&&cores<=2)||(tex>0&&tex<4096))return 'low';
  if(!caps.isWebGL2||tex<8192||(ram>0&&ram<=4)||(cores>0&&cores<=4)||
    (cores===0&&ram===0))return 'medium';
  return 'high';
 }
 function limit(level,w,h,dpr){
  const p=profiles[level];
  return Math.min(dpr||1,p.dpr,Math.sqrt(p.pixels/Math.max(1,w*h)));
 }
 function adapt(level,ms,scale,max){
  const p=profiles[level];
  if(ms>p.slow){
   const step=level==='high' ? .12 : ms>38 ? .18 : .10;
   return Math.min(max,Math.max(Math.min(p.min,max),scale-step));
  }
  return Math.min(max,scale+(ms<p.fast?(level==='high' ? .05 : .04):0));
 }
 function classify(candidate,samples){
  if(candidate==='low')return 'low';
  // Only the last frames count: the first ones still compile shaders and load textures.
  const times=samples.filter(t=>Number.isFinite(t)&&t>=2).slice(-SETTLED).sort((a,b)=>a-b);
  if(times.length<5)return candidate==='high'?'medium':'low';
  // Ignore a single decode or scheduling hiccup. Repeated missed frames count.
  const typical=times[Math.floor(times.length/2)],tail=times[Math.floor((times.length-1)*.8)];
  if(candidate==='high'){
   if(typical<=20&&tail<=25)return 'high';
   return 'medium';
  }
  return typical<=29&&tail<=36?'medium':'low';
 }
 const SETTLED=10,MOST=48,PATIENCE=1600;
 function sample(candidate,draw,available,raf=host.requestAnimationFrame.bind(host),now=()=>performance.now()){
  // Work is limited to the intro. Never stall the menu waiting for a background tab,
  // query graphics driver strings or block the render thread with a GPU readback.
  if(candidate==='low')return Promise.resolve('low');
  return new Promise(resolve=>{
   let done=false,previous=0,warm=2;
   const samples=[],deadline=now()+PATIENCE;
   function finish(failed=false){
    if(done)return;
    done=true;clearTimeout(timer);
    resolve(failed?'low':classify(candidate,samples));
   }
   function step(){
    if(done)return;
    const t=now();
    if(t>=deadline||!available()){finish();return}
    if(warm>0)warm--;
    else if(previous&&t>previous)samples.push(t-previous);
    // Fast phones pass as soon as ten frames in a row are good, usually within 0.2 s.
    if(samples.length>=MOST||samples.length>=SETTLED&&classify(candidate,samples)===candidate){finish();return}
    try{draw()}catch(error){console.warn('Prova grafica interrotta',error);finish(true);return}
    previous=t;raf(step);
   }
   const timer=setTimeout(finish,PATIENCE+50);
   raf(step);
  });
 }
 const ORDER=['low','medium','high'];
 // Automatic mode only. Twenty seconds of steady play at full scale raise the next
 // level by one step. A raised step that struggles is taken back and not retried; any other
 // step goes down only after twelve seconds of slow frames at the smallest scale.
 function headroom(top){
  let good=0,bad=0,worn=0,raised='',barred=9;
  return {
   // A step already refused in an earlier game (memory) is not tried again now.
   bar(level){if(level)barred=ORDER.indexOf(level)},
   feed(level,seconds,ms,slowShare,full,smallest=false){
    const at=ORDER.indexOf(level),cap=Math.min(ORDER.indexOf(top),barred-1);
    good=full&&ms<=17.4&&slowShare<=.04?good+seconds:0;
    bad=raised===level&&(ms>25||slowShare>.35)?bad+seconds:0;
    worn=smallest&&raised!==level&&ms>31?worn+seconds:0;
    if(worn>=12&&at>0){worn=bad=good=0;barred=at;return ORDER[at-1]}
    if(bad>=8){barred=at;bad=good=0;raised='';return ORDER[Math.max(0,at-1)]}
    if(good>=20&&at<cap){good=0;raised=ORDER[at+1];return raised}
    return '';
   },
   get barred(){return barred}
  };
 }
 // The level proven by real play. A step refused by play stays refused for three days,
 // then the phone gets another chance (it may just have been hot or saving battery).
 const VERDICT='turno.diag.grafica',REFUSED=3*864e5;
 const memory={
  read(now=Date.now()){
   try{
    const v=JSON.parse(host.localStorage.getItem(VERDICT)||'null');
    if(!v||!ORDER.includes(v.level))return null;
    return {level:v.level,barred:ORDER.includes(v.barred)&&now-v.at<REFUSED&&now>=v.at?v.barred:''};
   }catch(_){return null}
  },
  write(level,barred='',now=Date.now()){
   try{host.localStorage.setItem(VERDICT,JSON.stringify({level,barred,at:now}))}catch(_){}
  }
 };
 // Where to start: never above the ceiling or a refused step, never below what play has proven.
 function resume(top,tested,saved){
  let at=ORDER.indexOf(tested);
  if(saved){
   at=Math.max(at,ORDER.indexOf(saved.level));
   if(saved.barred)at=Math.min(at,ORDER.indexOf(saved.barred)-1);
  }
  return ORDER[Math.max(0,Math.min(at,ORDER.indexOf(top)))];
 }
 // Fast panels (120 Hz and up) draw every other refresh: same simulation, half the work and
 // much less heat. 60 and 90 Hz panels are untouched. 'max' follows the panel until it gets hot.
 const COOL=10.6;
 function pacer(){
  let last=-1e9;
  return {
   due(t,mode,heat=0){
    if(t<last)last=-1e9;
    if((mode!=='max'||heat>=2)&&t-last<COOL)return false;
    last=t;return true;
   },
   reset(){last=-1e9}
  };
 }
 // Android's thermal status: a smaller picture before the system slows the whole phone.
 function heatScale(heat){return heat>=3?.72:heat===2?.85:1}
 host.UTGraphics={memory,resume,pacer,heatScale,ORDER,headroom,preference,ceiling,limit,adapt,classify,sample,profiles};
})(typeof window==='undefined'?globalThis:window);
