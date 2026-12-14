/* Material fracture and fabric combustion. Mono PCM is rendered once per
 * context, independent of gameplay randomness, network traffic and frame rate. */
(function(host){
 'use strict';
 const RATE=24000,TAU=2*Math.PI;
 const WOOD=0,GLASS=1,CLAY=2,METAL=3,CUSHION=4,IGNITE=5,FIRE=6;
 const lengths=[.78,1.22,.96,1.04,.64,.78,4.71];
 const peaks=[.162,.126,.133,.123,.124,.143,.122];
 function material(type){
  switch(type){
   case 'glass':case 'glass_tech':return GLASS;
   case 'ceramic_foliage':case 'ceramic':return CLAY;
   case 'metal':return METAL;
   case 'fabric':return CUSHION;
   default:return WOOD;
  }
 }

 function synth(context,id){
  const n=Math.round(lengths[id]*RATE);
  const pcm=context.createBuffer(1,n,RATE),wave=pcm.getChannelData(0);
  let seed=90348+id*7151;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  // Each event is a band of noise and/or a damped material resonance.
  // Wrap the tails of embers across the seam of the sustained fire.
  function burst(time,gain,decay,cutoff,hz=0,rise=.0008){
   let index=Math.floor(time*RATE),low=0,env=gain,attack=1;
   const smooth=1-Math.exp(-TAU*cutoff/RATE),fall=Math.exp(-1/(RATE*decay));
   const onset=Math.exp(-1/(RATE*rise)),omega=TAU*hz/RATE;
   const end=Math.min(Math.ceil(decay*RATE*5),id===FIRE?n:n-index);
   if(hz){
    // Two-pole recursion for an impact exciting an irregular resonator.
    const coef=2*Math.cos(omega)*fall,feedback=fall*fall;
    let b=0,a=Math.sin(omega)*gain;
    for(let i=0;i<end;i++){
     wave[index++]+=a*(1-attack);attack*=onset;
     const next=coef*a-feedback*b;b=a;a=next;
    }
    return;
   }
   for(let i=0;i<end;i++){
    const noise=random()*2-1;
    low+=(noise-low)*smooth;
    wave[index]+=low*env*(1-attack);
    env*=fall;attack*=onset;if(++index>=n)index=0;
   }
  }
  if(id===GLASS||id===CLAY||id===METAL){
   const glass=id===GLASS,metal=id===METAL;
   const base=glass?1630:metal?326:614,span=glass?3480:metal?1220:1560;
   burst(0,1.55,.034,glass?6400:2600);
   burst(.009,1.74,.06,670);
   // Rapid primary fracture followed by independently bouncing splinters.
   const count=glass?44:metal?12:19;
   for(let i=0;i<count;i++){
    let t=random()**2*(lengths[id]-.32),f=base+span*random(),g=(.13+.28*random())*(1-t*.58);
    if(metal)g*=1.24;
    const ring=(metal?.096:glass?.036:.024)*(.65+.7*random());
    burst(t,g,ring,0,f);
    burst(t,g*.32,ring*.57,0,f*1.76);
    burst(t,g*1.47,.012,4050);
    if(i%3===0)burst(t+.059+.12*random(),g*.47,ring*.84,0,f);
   }
  }else if(id===WOOD||id===CUSHION){
   const soft=id===CUSHION;
   burst(0,1.8,.046,550);
   burst(.008,.53,.043,0,soft?94:153);
   // Dry staggered fibre snaps and a heavier second impact on the floor.
   for(let i=0;i<15;i++){
    const t=.002+random()**2*.148;
    burst(t,soft?.63:1.04,.012+random()*.008,soft?2050:4600);
    burst(t,.23,.015,0,240+random()*700);
   }
   burst(.205,1.48,.065,366,0,.004);
   burst(.209,.82,.018,soft?1510:3600);
   for(let i=0;i<9;i++){
    const t=.15+random()*.29;
    burst(t,.61,.019,soft?544:1320);
    burst(t,.19,.018,0,126+random()*330);
   }
  }else if(id===IGNITE){
   burst(0,.84,.114,2700,0,.026);
   burst(.038,2.52,.118,610,0,.045);
   burst(.09,3.8,.121,170,0,.052);
  }else{
   // Diffuse, slowly fluctuating airflow and sparse short crackles.
   let roar=0,hiss=0,strength=.75,target=.75;
   for(let i=0;i<n;i++){
    if(i%3600===0)target=.38+random()*.72;
    strength+=(target-strength)*.00072;
    roar+=(random()*2-1-roar)*.042;
    hiss+=(random()*2-1-hiss)*.29;
    wave[i]=(roar*1.82+hiss*.41)*strength*Math.min(1,i/880,(n-1-i)/880);
   }
   for(let i=0;i<133;i++){
    const t=random()*lengths[id],g=.24+.91*random()**3;
    burst(t,g,.003+random()*.01,1640+random()*3900);
    if(i%5===0)burst(t+.016,g*.57,.004,2800);
   }
  }
  let peak=0;
  for(let i=0;i<n;i++){
   if(id!==FIRE)wave[i]*=Math.min(1,(n-i-1)/480);
   peak=Math.max(peak,Math.abs(wave[i]));
  }
  const scale=peaks[id]/Math.max(1e-6,peak);
  for(let i=0;i<n;i++)wave[i]*=scale;
  return pcm;
 }
 function create(context,output=context?.destination){
  if(!output||!context?.createGain||!context.createBuffer||!context.createBufferSource)return null;
  const cache=[],sample=i=>cache[i]||(cache[i]=synth(context,i));
  let warmed=false;
  function warm(){
   if(warmed)return;
   warmed=true;
   // Keep the first render of a level responsive even on a slow WebView.
   let i=0;
   function build(){
    if(context.state==='closed')return;
    sample(i++);
    if(i===lengths.length)return;
    if(host.requestIdleCallback)host.requestIdleCallback(build,{timeout:350});
    else if(host.requestAnimationFrame)host.requestAnimationFrame(build);
    else build();
   }
   build();
  }
  const slot=()=>{
   const gain=context.createGain(),pan=context.createStereoPanner?.(),filter=context.createBiquadFilter?.();
   if(filter){filter.type='lowpass';filter.Q.value=-3;filter.connect(gain)}
   gain.connect(pan||output);pan?.connect(output);
   return {gain,pan,filter,source:null,x:0,y:0,z:0,volume:0};
  };
  const voices=Array.from({length:5},slot),fire=slot();
  const pending=Array.from({length:5},()=>({x:0,y:0,z:0,d2:Infinity,volume:1}));
  const cooldown=new Float64Array(5);
  let ear=null,angle=0,origin=null,stage=0,next=0,serial=0,hasBreak=false;
  function distance2(p){
   return (p.x-ear.x)**2+(p.y-ear.y-1.5)**2+(p.z-ear.z)**2;
  }
  // Keep the nearest instance of each material in a cascade. A monitor
  // falling off a desk still sounds different from the supporting timber.
  function broken(part){
   const p=part?.center;
   if(!p||part.kind==='chip'||!Number.isFinite(p.x+p.y+p.z)||context.state!=='running')return;
   const id=material(part.materialType),q=pending[id],d2=ear?distance2(p):0;
   if(d2>=q.d2||d2>42*42||context.currentTime<cooldown[id])return;
   q.x=p.x;q.y=p.y;q.z=p.z;q.d2=d2;
   q.volume=part.kind==='door'?.64:part.materialType==='glass_tech'?.82:1;
   hasBreak=true;
  }
  function locate(v,time,instant=false){
   const d2=distance2(v),dx=v.x-ear.x,dz=v.z-ear.z;
   const side=(Math.sin(angle)*dz-Math.cos(angle)*dx)/Math.max(1,Math.hypot(dx,dz));
   // A broad source radiates farther once the entire banner is burning.
   const gain=v.volume/Math.sqrt(1+d2/(v===fire?85:23));
   const cutoff=Math.min(context.sampleRate*.45,1500+8200/(1+d2*.007));
   const pan=side*(v===fire?.46:.73);
   if(instant){
    v.pan?.pan.setValueAtTime(pan,time);
    v.filter?.frequency.setValueAtTime(cutoff,time);
    v.gain.gain.setValueAtTime(gain,time);
   }else{
    v.pan?.pan.setTargetAtTime(pan,time,.032);
    v.filter?.frequency.setTargetAtTime(cutoff,time,.045);
    v.gain.gain.setTargetAtTime(gain,time,v===fire?.18:.036);
   }
  }
  function release(v){
   if(!v.source)return;
   const src=v.source;v.source=null;
   const t=context.currentTime;
   v.gain.gain.cancelScheduledValues(t);
   v.gain.gain.setTargetAtTime(0,t,.006);
   src.stop(t+.028);
  }
  function start(v,id,p,time,volume){
   const src=context.createBufferSource();
   src.buffer=sample(id);src.loop=id===FIRE;
   // A few milliseconds for the crack to separate from the primary impact,
   // plus the travel time of the sound from the struck object.
   const delay=src.loop?0:.024+Math.min(.12,Math.sqrt(distance2(p))/343);
   if(!src.loop)src.playbackRate.value=.93+(++serial*7%15)*.01;
   v.source=src;v.x=p.x;v.y=p.y;v.z=p.z;v.volume=volume;
   src.connect(v.filter||v.gain);
   src.onended=()=>{src.disconnect();if(v.source===src)v.source=null};
   if(src.loop)v.gain.gain.setValueAtTime(0,time);
   locate(v,time,!src.loop);
   src.start(time+delay);
  }
  function impact(id,p,t,volume){
   for(const v of voices)if(!v.source){start(v,id,p,t,volume);return}
  }
  function stop(){
   for(const v of voices)release(v);
   release(fire);
   for(const q of pending)q.d2=Infinity;
   ear=null;cooldown.fill(0);hasBreak=false;next=0;
   // Retain just the last origin coordinates/object identity to avoid a
   // duplicate ignition on resume. New levels have their own fireOrigin.
  }
  function update(player,yaw,flag){
   if(context.state!=='running'){if(ear)stop();return}
   ear=player;angle=yaw;
   const t=context.currentTime;
   if(t<next&&!hasBreak)return;
   if(t>=next){
    next=t+.05;
    for(const v of voices)if(v.source)locate(v,t);
    const p=flag?.fireOrigin,group=p&&flag.damage>0?(flag.burning?2:1):0;
    if(p!==origin){release(fire);stage=0;origin=p}
    if(group){
     const full=group===2;
     if(group>stage)impact(IGNITE,p,t,full?1.42:.78);
     const intensity=full?1.12:.17+flag.damage*1.47;
     if(!fire.source)start(fire,FIRE,p,t,intensity);
     else{fire.volume=intensity;fire.x=p.x;fire.y=p.y;fire.z=p.z;locate(fire,t)}
    }else release(fire);
    stage=group;
   }
   if(hasBreak){
    for(let i=0;i<pending.length;i++){
     const q=pending[i];
     if(q.d2===Infinity)continue;
     impact(i,q,t,q.volume);
     q.d2=Infinity;cooldown[i]=t+.083;
    }
    hasBreak=false;
   }
  }
  return {warm,broken,update,stop,sample:()=>sample(GLASS)};
 }
 host.UTEnvironmentSFX={create};
})(typeof window==='undefined'?globalThis:window);
