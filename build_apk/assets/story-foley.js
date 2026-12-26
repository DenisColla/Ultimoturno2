/* Cutscene foley. Noise, surface contacts and early room reflections are
   baked once, then positioned on the dialogue clock, never on a frame tick. */
(function(host){
 'use strict';
 const rate=24000,banks=new WeakMap();
 const coefficient=hz=>1-Math.exp(-2*Math.PI*hz/rate);

 function make(audio,world){
  const bank=Object.create(null);
  let seed=0x5f293bd1;
  function noise(){
   seed=(Math.imul(seed,1664525)+1013904223)|0;
   return seed/2147483648;
  }
  function clip(key,seconds,peak,paint){
   const n=Math.ceil(rate*seconds),seam=key==='room'?2400:0;
   const mix=[new Float32Array(n+seam),new Float32Array(n+seam)];
   // A narrow band gives body to a contact, wider bands supply grit and air.
   // The two ears hear the same foreground object, but different reflections.
   function layer(start,span,lo,hi,level,rise,hold=0,pan=0){
    const from=Math.round(start*rate),end=Math.min(n+seam,from+Math.round(rate*span));
    const a=coefficient(hi),b=coefficient(lo),volume=level/Math.sqrt(a);
    const gl=volume*(1-pan),gr=volume*(1+pan),l=mix[0],r=mix[1];
    const up=1/Math.max(1,rise*rate),down=1/Math.max(1,end-from-1-(rise+hold)*rate);
    let soft=0,mid=0;
    for(let i=from;i<end;i++){
     const w=noise();
     mid+=a*(w-mid);soft+=b*(mid-soft);
     const value=(mid-soft)*Math.min(1,(i-from)*up,((end-1-i)*down)**2);
     l[i]+=gl*value;r[i]+=gr*value;
    }
   }
   function space(seconds,amount){
    for(let c=0;c<2;c++){
     const input=mix[c].slice(),out=mix[c];
     for(let j=0;j<7;j++){
      const delay=Math.round(rate*seconds*(.04+j*.065+noise()*.023));
      const level=amount*(1-j*.11);
      let filtered=0;
      for(let i=delay;i<n;i++){
       filtered+=.55*(input[i-delay]-filtered);
       out[i]+=level*filtered;
      }
     }
    }
   }
   paint(layer,space);
   // Overlap the last 100 ms of the room with the start, preserving its
   // power and slope when the source loops or resumes midway through.
   let high=.00001;
   for(const out of mix){
    for(let i=0;i<seam;i++){
     const a=i/seam;
     out[i]=out[i]*Math.sqrt(a)+out[i+n]*Math.sqrt(1-a);
    }
    for(let i=0;i<n;i++)high=Math.max(high,Math.abs(out[i]));
   }
   const pcm=audio.createBuffer(2,n,rate),gain=peak/high;
   for(let c=0;c<2;c++){
    const p=pcm.getChannelData(c);
    for(let i=0;i<n;i++)p[i]=mix[c][i]*gain;
   }
   bank[key]=pcm;
  }

  const ship=world==='ship',office=world==='office',house=world==='house';
  clip('room',5.31,ship ? .039 : office ? .031 : .022,s=>{
   const air=(lo,hi,vol,pan=0)=>s(0,5.41,lo,hi,vol,.002,5.394,pan);
   air(74,310,1);
   air(145,630,.33,-.57);air(140,650,.31,.52);
   if(house){
    air(1400,4150,.15);
   }else if(ship){
    // Wind and irregular washes against the hull.
    air(54,158,.66);
    s(.15,2.4,410,1780,.48,.56,.14,-.46);
    s(1.71,1.31,190,1150,.27,.25,0,.33);
    s(3.21,2.08,360,1950,.5,.75,.16,.51);
   }else if(office){
    air(310,810,.7,.27);air(620,2650,.51,-.47);
    air(1300,4610,.19,.42);
   }else air(410,1350,.23);
  });

  if(house){
   clip('button',.094,.109,s=>{
    s(0,.033,480,2640,1,.001,0,-.19);
    s(.002,.059,134,520,.77,.002,0,-.19);
    s(.032,.038,1480,4500,.49,.001,0,-.19);
   });
   for(let i=0;i<3;i++)clip('static'+i,[.25,.285,.23][i],.061,s=>{
    s(0,.17,530,5470,.8,.008,.025);
    s(.021,.155,138,990,.89,.036);
    s(.12,.081,1880,4960,.38,.01,.004);
    for(let j=0;j<7;j++)s(.009+(.5+.5*noise())*.147,.008,400,6700,.5,.0006);
   });
   clip('fabric',.93,.085,s=>{
    s(0,.84,145,470,.6,.18,.04,.05);
    for(const [t,g] of [[.023,.54],[.16,.83],[.252,.4],[.44,.7],[.51,.3]]){
     s(t,.26,600,3100,g,.064,.03,.06);
     s(t+.043,.16,980,4960,g*.44,.027);
    }
    s(.48,.33,108,326,.96,.031);
   });
   clip('metal',.62,.209,(s,space)=>{
    s(0,.19,360,2890,.33,.079,.03);
    s(.114,.077,490,5400,.38,.021);
    s(.14,.043,1900,7210,1,.0008);
    s(.14,.147,190,1100,.94,.002);
    s(.146,.136,84,309,.77,.006);
    s(.169,.061,2200,5190,.45,.001);
    s(.178,.26,948,1675,.19,.003);
    space(.15,.16);
   });
  }else if(ship){
   clip('hull',1.18,.189,(s,space)=>{
    s(0,.069,780,4960,.77,.001);
    s(.003,.32,95,390,.92,.003);
    s(.006,.45,440,810,.55,.003);
    s(.014,.22,1270,1670,.47,.008);
    s(.084,.13,280,2350,.21,.01);
    space(.75,.38);
   });
  }else if(office){
   clip('lift',1.31,.15,(s,space)=>{
    s(0,.077,320,2260,.74,.003);
    s(.009,.17,130,390,.66,.003);
    s(.12,.91,140,780,.34,.15,.25);
    for(const pan of [-.35,.35])s(.14,.78,850,2930,.17,.086,.22,pan);
    s(.882,.15,145,530,.41,.005);
    space(.24,.18);
   });
  }else{
   clip('step',.74,.117,(s,space)=>{
    s(0,.157,108,408,.86,.004);
    s(.006,.056,530,2150,.32,.001);
    s(.059,.16,280,1150,.45,.011);
    s(.083,.175,960,2950,.13,.06);
    space(.67,.27);
   });
   clip('mic',.59,.131,(s,space)=>{
    s(0,.044,156,870,.72,.001);
    s(.002,.162,94,312,1,.004);
    s(.08,.14,126,436,.37,.006);
    space(.54,.18);
   });
   if(world==='epilogue'){
    clip('snap',.46,.2,(s,space)=>{
     s(0,.012,1900,7600,1,.0004);s(.004,.05,620,2400,.7,.001);s(.013,.03,2600,6900,.45,.001);
     space(.5,.16);
    });
    clip('tear',1.02,.2,(s,space)=>{
     s(0,.16,420,3200,.5,.05);s(.07,.03,1500,6800,1,.0006);s(.075,.19,90,340,.9,.002);
     // Il fischio dell'impianto che resta senza microfono.
     s(.1,.62,2380,2620,.3,.05,.4);s(.13,.21,700,5200,.3,.002);
     space(.6,.2);
    });
   }
  }
  return bank;
 }

 function schedule({audio,world,lines,duration,when,offset=0,ambient,effects}){
  const sources=new Set();
  if(!audio||!lines?.length||!(duration>offset)||!['house','ship','office','parliament','epilogue'].includes(world))return {stop(){}};
  let bank=banks.get(audio);
  if(!bank||bank.world!==world){
   bank={world,clips:make(audio,world)};
   banks.set(audio,bank);
  }
  const clock=(when??audio.currentTime)-offset;
  function play(key,start,volume=1){
   const room=key==='room',buffer=bank.clips[key];
   const endAt=clock+Math.min(duration,room?duration:start+buffer.duration);
   const begin=Math.max(clock+start,clock+offset,audio.currentTime),length=endAt-begin;
   if(length<.002)return;
   const skip=Math.max(0,begin-clock-start);
   const src=audio.createBufferSource(),node=audio.createGain(),gain=node.gain;
   src.buffer=buffer;src.loop=room;
   src.connect(node);node.connect((room?ambient:effects)||audio.destination);
   const attack=Math.min(length*.4,room ? .23 : skip>.001 ? .012 : .001);
   const release=Math.min(length*.4,room ? .48 : .009);
   gain.setValueAtTime(0,begin);
   gain.linearRampToValueAtTime(volume,begin+attack);
   gain.setValueAtTime(volume,endAt-release);
   gain.linearRampToValueAtTime(0,endAt);
   const item={src,node,begin,endAt};
   src.onended=()=>{
    sources.delete(item);
    src.disconnect();node.disconnect();src.onended=null;
   };
   sources.add(item);
   src.start(begin,room?skip%buffer.duration:skip);
   src.stop(endAt);
  }
  function stop(){
   const now=audio.currentTime;
   for(const {src,node,begin,endAt} of sources){
    if(now<=begin||audio.state!=='running'||now>=endAt){
     src.stop();src.onended?.();
    }else{
     const end=Math.min(endAt,now+.012),gain=node.gain;
     if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now);
     else{
      const level=gain.value;
      gain.cancelScheduledValues(now);gain.setValueAtTime(level,now);
     }
     gain.linearRampToValueAtTime(0,end);src.stop(end);
    }
   }
   sources.clear();
  }
  play('room',0);
  const last=lines[lines.length-1];
  switch(world){
   case 'house':
    [.38,1.08,1.78].forEach((time,i)=>{
     play('button',time,[1,.87,.94][i]);
     play('static'+i,time+.049);
    });
    play('fabric',last.end+.1);
    play('metal',last.end+1.46);
    break;
   case 'ship':play('hull',lines[0].end+.12);break;
   case 'office':play('lift',lines[0].end-.12);break;
   case 'parliament':
    play('step',.25,.68);play('step',.92,.88);play('step',1.49);
    play('mic',last.start-.45);
    break;
   case 'epilogue':
    for(let i=0;i<5;i++)play('step',.45+i*.78,.62+.07*i);
    play('snap',lines[1].end+2.35);play('mic',lines[1].end+3.38,.5);
    play('tear',lines[2].end+.98);play('mic',last.end+1.16,.8);
    for(let i=0;i<6;i++)play('step',last.end+1.75+i*.62,.72-.08*i);
    break;
  }
  return {stop};
 }
 host.UTStoryFoley={schedule};
})(typeof window==='undefined'?globalThis:window);
