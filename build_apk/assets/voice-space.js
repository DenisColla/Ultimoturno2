/* Spatial dialogue. All distances in metres, all automation on the Web Audio clock. */
(function(host){
  'use strict';
  function distanceMix(out,d,giant){
    if(giant){
      // A large emitter projects further. As the direct path recedes, the room takes over.
      const r=Math.max(0,d-2.2),near=1/Math.sqrt(1+(r/9)**2);
      out.gain=.34+.58*near;
      out.hz=3550+10200*near;
      out.send=.115+.255*(1-near);
    }else{
      const r=Math.max(0,d-1.6),near=1/Math.sqrt(1+(r/3.3)**2);
      // Soft edge avoids abrupt stops when crossing the hearing radius.
      const edge=Math.min(1,Math.max(0,(40-d)/10));
      out.gain=.77*near*edge*edge*(3-2*edge);
      out.hz=1550+13100*near;
      out.send=0;
    }
    return out;
  }
  function locate(out,point,listener,yaw,giant){
    const dx=point.x-listener.x,dy=point.y-listener.y-1.62,dz=point.z-listener.z;
    out.distance=Math.hypot(dx,dy,dz);
    // Camera looks along +Z at zero yaw. Keep a little sound in the opposite ear.
    out.pan=(giant ? .65 : .91)*(Math.sin(yaw)*dz-Math.cos(yaw)*dx)/Math.max(1.2,out.distance);
    return distanceMix(out,out.distance,giant);
  }
  function set(param,value,now,instant){
    if(instant){
      param.cancelScheduledValues(now);
      param.setValueAtTime(value,now);
    }else param.setTargetAtTime(value,now,.035);
  }
  function channel(ctx,bus,giant=false){
    const input=ctx.createBiquadFilter(),pan=ctx.createStereoPanner?.(),dry=ctx.createGain();
    const mix={gain:0,hz:0,send:0,pan:0,distance:Infinity};
    input.type='lowpass';input.Q.value=-3;dry.gain.value=0;
    if(pan){input.connect(pan);pan.connect(dry)}else input.connect(dry);
    dry.connect(bus);
    const send=giant?ctx.createGain():null;
    if(send){input.connect(send);send.gain.value=0}
    function position(point,listener,yaw,instant){
      const now=ctx.currentTime;
      locate(mix,point,listener,yaw,giant);
      set(dry.gain,mix.gain,now,instant);
      set(input.frequency,Math.min(mix.hz,ctx.sampleRate*.46),now,instant);
      if(pan)set(pan.pan,mix.pan,now,instant);
      if(send)set(send.gain,mix.send,now,instant);
    }
    function fade(){
      const now=ctx.currentTime;
      dry.gain.setTargetAtTime(0,now,.004);
      if(send)send.gain.setTargetAtTime(0,now,.004);
    }
    return {input,position,fade,mix,send};
  }
  // Deterministic two-channel impulse response, computed once, never during a frame.
  // Early reflections arrive from opposite walls. A low-pass tones down the tail.
  function impulse(ctx){
    const fs=ctx.sampleRate,n=Math.ceil(fs*2.65),buffer=ctx.createBuffer(2,n,fs);
    let seed=87321;
    for(let side=0;side<2;side++){
      const y=buffer.getChannelData(side);
      let energy=0;
      for(let i=Math.round(.048*fs);i<n;i++){
        const t=i/fs-.048;
        seed=seed*16807%2147483647;
        const value=(seed/1073741824-1)*Math.min(t/.042,1)*Math.exp(-2.87*t);
        y[i]=value;energy+=value*value;
      }
      const scale=.90/Math.sqrt(energy);
      for(let i=0;i<n;i++)y[i]*=scale;
      y[Math.round(fs*(side ? .043 : .034))]+=.32;
      y[Math.round(fs*(side ? .067 : .083))]-=.21;
      y[Math.round(fs*(side ? .109 : .097))]+=.13;
    }
    return buffer;
  }
  function create(ctx,output=ctx.destination,effects=output){
    const mix=ctx.createDynamicsCompressor(),crowd=ctx.createGain();
    mix.threshold.value=-7;mix.knee.value=5;mix.ratio.value=6;
    mix.attack.value=.004;mix.release.value=.15;mix.connect(output);
    crowd.connect(mix);
    const boss=channel(ctx,mix,true);
    let ir=null,room=null;
    function openRoom(){
      if(room||!ctx.createConvolver)return;
      if(!ir)ir=impulse(ctx);
      const convolver=ctx.createConvolver(),tone=ctx.createBiquadFilter();
      convolver.normalize=false;convolver.buffer=ir;
      tone.type='lowpass';tone.frequency.value=4700;tone.Q.value=-3;
      boss.send.connect(convolver);convolver.connect(tone);tone.connect(mix);
      room={convolver,tone};
    }
    function closeRoom(){
      if(!room)return;
      boss.send.disconnect();room.convolver.disconnect();room.tone.disconnect();
      room=null;
    }
    function priority(bossActive,playerActive){
      set(crowd.gain,bossActive ? .28 : playerActive ? .49 : 1,ctx.currentTime,false);
    }
    return {boss,openRoom,closeRoom,priority,regular:()=>channel(ctx,crowd),effect:()=>channel(ctx,effects)};
  }
  host.UTVoiceSpace={create,locate,impulse};
})(window);
