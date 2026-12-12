// The shipped movement and animation still run at their 60 Hz simulation step.
// Compress waiting in a replay by skipping intermediate GPU draw calls only.
(() => {
  const request = window.requestAnimationFrame.bind(window);
  let frame, time=0, shift=0, simulating=false;
  window.requestAnimationFrame = fn => {
    if(fn.name!=='frame')return request(fn);
    frame=fn;
    if(simulating)return 0;
    return request(t=>{if(!simulating){time=t+shift;fn(time)}});
  };
  for(const name of ['WebGLRenderingContext','WebGL2RenderingContext']) {
    const proto=window[name]?.prototype;
    if(!proto)continue;
    for(const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','clear']) {
      const original=proto[method];
      if(!original)continue;
      proto[method]=function(...args){if(!simulating)return original.apply(this,args)};
    }
  }
  window.replayGame = fn => {
    if(!frame)throw Error('Missing loop');
    simulating=true;
    const advance=(dt=1/30)=>{time+=dt*1000;frame(time)};
    try{return fn(advance)}
    finally {
      ArcUI.resetInput();
      shift=time-performance.now();simulating=false;
    }
  };
})();
