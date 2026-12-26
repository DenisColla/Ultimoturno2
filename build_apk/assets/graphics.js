/* Graphics only. No identifying hardware strings, network access or saved benchmark.
 * The initial guess is a ceiling. The warmed level can lower it before the menu. */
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
  const times=samples.filter(t=>Number.isFinite(t)&&t>=2).sort((a,b)=>a-b);
  // Too few frames in the short intro say nothing about the phone: shaders were
  // still compiling. Start one step down; headroom() in play decides the rest.
  if(times.length<5)return candidate==='high'?'medium':'low';
  // Ignore a single decode or scheduling hiccup. Repeated missed frames count.
  const typical=times[Math.floor(times.length/2)],tail=times[Math.floor((times.length-1)*.8)];
  if(candidate==='high'){
   if(typical<=20&&tail<=25)return 'high';
   return typical<=44&&tail<=55?'medium':'low';
  }
  return typical<=29&&tail<=36?'medium':'low';
 }
 function sample(candidate,draw,available,raf=host.requestAnimationFrame.bind(host),now=()=>performance.now()){
  // Work is limited to the intro. Never stall the menu waiting for a background tab,
  // query graphics driver strings or block the render thread with a GPU readback.
  if(candidate==='low')return Promise.resolve('low');
  return new Promise(resolve=>{
   let done=false,previous=0,warm=2;
   const samples=[],deadline=now()+550;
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
    if(samples.length>=10){finish();return}
    try{draw()}catch(error){console.warn('Prova grafica interrotta',error);finish(true);return}
    previous=t;raf(step);
   }
   const timer=setTimeout(finish,600);
   raf(step);
  });
 }
 const ORDER=['low','medium','high'];
 // Automatic mode only. Twenty seconds of steady play at full scale raise the next
 // level by one step; a raised step that struggles is taken back and not retried.
 function headroom(top){
  let good=0,bad=0,raised='',barred=9;
  return {
   feed(level,seconds,ms,slowShare,full){
    const at=ORDER.indexOf(level),cap=Math.min(ORDER.indexOf(top),barred-1);
    good=full&&ms<=17.4&&slowShare<=.04?good+seconds:0;
    bad=raised===level&&(ms>25||slowShare>.35)?bad+seconds:0;
    if(bad>=8){barred=at;bad=good=0;raised='';return ORDER[Math.max(0,at-1)]}
    if(good>=20&&at<cap){good=0;raised=ORDER[at+1];return raised}
    return '';
   },
   get barred(){return barred}
  };
 }
 host.UTGraphics={headroom,preference,ceiling,limit,adapt,classify,sample,profiles};
})(typeof window==='undefined'?globalThis:window);
