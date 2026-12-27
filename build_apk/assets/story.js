/* Story chapters use an independent scene but share the game's renderer and mixer.
   Times refer to the cleaned clips, never to the source file with spoken slates. */
(function(host){
 'use strict';
 const chapters={
  house:{level:1,lead:2.30,gaps:[.43,.53],tail:2.60,lengths:[1.576833,9.015625,6.579792],cues:[
   [0,'Po këta bythqirat…'],
   [0,'Perché noi promettiamo miglioramenti,',3.13,'miglioramenti, tasse in meno,',5.57,'e vogliamo un Paese libero,',7.83,'libero!'],
   [0,'Ça mutin po thotë bythqiri?',3.06,'Gli strappo la bocca, gli strappo,',4.93,'figlio di puttana!']
  ]},
  ship:{level:5,lead:1.65,gaps:[.65],tail:1.20,lengths:[7.843375,6.359042],cues:[
   [0,'Bene, adesso che ho raggiunto la nave,',3.08,'piano piano andiamo verso il Parlamento,',5.48,'che gli strappiamo la bocca, gli strappiamo.'],
   [0,'Eh! Non ti lascerò mai andare!',2.20,'L’Albania è tutta mia!',3.46,'L’Albania è mia, è mia,',5.18,'non è tua, schifoso!']
  ]},
  office:{level:8,lead:1.20,gaps:[.65],tail:1.10,lengths:[5.397833,4.847125],cues:[
   [0,'Manca poco che li ho raggiunti,',1.96,'’sti figli di puttana,',3.05,'che gli strappo la bocca, gli strappo.'],
   [0,'[Risata]']
  ]},
  parliament:{level:13,lead:1.85,gaps:[.90],tail:1.50,lengths:[7.233917,12.395],cues:[
   [0,'Vi ho raggiunto, merde!',1.65,'E adesso facciamo i conti.',3.60,'Questa è una cosa tra me e voi.',5.72,'Bythqirat e mutit!'],
   [0,'No, no, no, non ti lascerò passare.',2.86,'Il Parlamento è nostro.',4.95,'Lo proteggeremo fino alla morte.',7.09,'Il Parlamento,',8.22,'l’Albania e la vostra anima',10.27,'è nostra!',11.20,'[Risata]']
  ]},
  // Dopo la vittoria del livello 13, sempre con Edo: vedi story-epilogue.js.
  epilogue:{level:0,lead:4.20,gaps:[1.10,5.40,3.80],tail:9.20,title:3.6,lengths:[5.294875,4.324042,2.2145,3.205208],heroes:[false,true,false,true],cues:[
   [0,'Aspetta, Edo!',1.73,'Ti offro il Paese intero.',4.04,'Basta una firma.'],
   [0,'Mio padre non sapeva scrivere.',2.78,'E non ha mai venduto niente.'],
   [0,'Ripensaci! Tutti hanno un prezzo!'],
   [0,'Il turno è finito.',1.75,'Adesso parla il Paese.']
  ]}
 };
 function eligible(world,level,mode,retry){
  return !retry&&(mode==='arcade'||mode==='coop')&&Number.isInteger(level)&&chapters[world]?.level===level;
 }
 /** Il finale segue la vittoria dell'ultimo livello, da soli e in co-op. */
 const epilogue=(level,mode,won)=>!!won&&level===13&&(mode==='arcade'||mode==='coop');
 const clip=x=>Math.max(0,Math.min(1,x));
 function envelope(buffer){
  if(!buffer)return null;
  const pcm=buffer.getChannelData(0),rate=buffer.sampleRate/60,values=new Float32Array(Math.ceil(pcm.length/rate)+1);
  let prev=0;
  for(let n=0;n<values.length-1;n++){
   const a=Math.floor(n*rate),end=Math.min(pcm.length,Math.floor((n+1)*rate));let sum=0;
   for(let i=a;i<end;i++)sum+=pcm[i]*pcm[i];
   const level=clip((Math.sqrt(sum/Math.max(1,end-a))-.008)*5.8);
   prev+=(level-prev)*(level>prev?.76:.36);
   values[n]=prev;
  }
  return values;
 }
 function timeline(world,buffers=[]){
  const sheet=chapters[world];let next=sheet.lead;
  const lines=sheet.cues.map((words,i)=>{
   const buffer=buffers[i],start=next,end=start+(buffer?.duration||sheet.lengths[i]);
   next=end+(sheet.gaps[i]||0);
   return {hero:sheet.heroes?sheet.heroes[i]:i!==1,start,end,words,buffer,lip:envelope(buffer)}
  });
  return {lines,duration:next+sheet.tail};
 }
 function schedule(audio,world,lines,duration,when,offset,bus){
  const active=[];
  const foley=host.UTStoryFoley?.schedule({audio,world,lines,duration,when,offset,ambient:bus.ambient,effects:bus.effects});
  for(const l of lines){
   if(!l.buffer||l.end-offset<.01)continue;
   const source=audio.createBufferSource(),gain=audio.createGain(),nodes=[source,gain];
   const start=when+Math.max(0,l.start-offset),skip=Math.max(0,offset-l.start),stop=when+l.end-offset;
   source.buffer=l.buffer;let out=source;
   const link=n=>{nodes.push(n);out.connect(n);out=n};
   if(!l.hero&&world==='house'){
    // Small television speakers. Keep speech intelligible beneath the room tone.
    const hp=audio.createBiquadFilter();hp.type='highpass';hp.frequency.value=210;link(hp);
    const lp=audio.createBiquadFilter();lp.type='lowpass';lp.frequency.value=4900;link(lp);
   }
   out.connect(gain);gain.connect(bus.voices);
   if(!l.hero){
    const delay=audio.createDelay(.4),wet=audio.createGain(),lp=audio.createBiquadFilter();
    delay.delayTime.value={house:.027,ship:.117,office:.075,parliament:.093,epilogue:.093}[world];
    wet.gain.value=world==='house'?.076:world==='ship'?.23:.155;
    lp.frequency.value=2950;
    gain.connect(delay);delay.connect(lp);lp.connect(wet);wet.connect(bus.voices);nodes.push(delay,lp,wet);
   }
   gain.gain.setValueAtTime(0,start);
   gain.gain.linearRampToValueAtTime(l.hero?.94:.87,start+Math.min(.012,(stop-start)/2));
   source.start(start,skip);
   active.push({source,gain,nodes})
  }
  return {stop(){
   foley?.stop();
   for(const {source,gain,nodes} of active){
    const now=audio.currentTime;
    gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.005);
    try{source.stop(now+.021)}catch(_){}
    for(const n of nodes)n.disconnect()
   }
   active.length=0
  }}
 }
 function releaseSet(scene){
  const geometries=new Set(),materials=new Set(),textures=new Set();
  scene.traverse(n=>{
   if(n.geometry)geometries.add(n.geometry);
   if(n.material)for(const m of Array.isArray(n.material)?n.material:[n.material])materials.add(m);
   n.shadow?.dispose?.();
  });
  for(const m of materials){
   for(const k of Object.keys(m))if(m[k]?.isTexture&&!m[k].isRenderTargetTexture)textures.add(m[k]);
   m.dispose()
  }
  for(const tex of textures)tex.dispose();
  for(const geo of geometries)geo.dispose();
  scene.clear()
 }
 async function prepare({world,look,renderer,low=false,audio,loadBinary,decode,valid=()=>true}){
  const sheet=chapters[world],T=host.THREE;
  const buffers=await Promise.all(sheet.cues.map(async(_,i)=>{
   if(!audio)return null;
   try{
    const raw=await loadBinary('audio-story/'+world+'-'+(i+1)+'.ogg');
    if(!valid())return null;
    return await (decode?decode(audio,raw):audio.decodeAudioData(raw))
   }catch(_){return null}
  }));
  if(!valid())return null;
  const {lines,duration}=timeline(world,buffers);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.04,90);
  let hero,villain,stage,disposed=false;
  function dispose(){
   if(disposed)return;disposed=true;
   try{stage?.dispose?.()}finally{
    for(const a of [hero,villain])if(a){a.root.removeFromParent();a.dispose()}
    releaseSet(scene)
   }
  }
  try{
   hero=host.UTStoryActors.create(look,'hero');
   villain=host.UTStoryActors.create(null,'villain');
   const factory=world==='house'?host.UTStoryHouse:host.UTStoryChapters;
   stage=factory.create({scene,camera,renderer,world,low,hero,villain,lines,duration,releaseSet})
  }catch(error){dispose();throw error}
  const frame={fade:1,hero:false,text:'',silent:false,title:0};
  const render=(t,dt,aspect)=>{
   const old=renderer.toneMappingExposure;
   let h=0,v=0;frame.text='';frame.silent=false;
   for(const l of lines){
    if(t<l.start||t>=l.end)continue;
    const age=t-l.start;
    const a=age*60,j=Math.floor(a);
    const mouth=l.lip?l.lip[j]+(l.lip[j+1]-l.lip[j])*(a-j):0;
    if(l.hero)h=mouth;else v=mouth;
    let k=0;
    while(k+2<l.words.length&&age>=l.words[k+2])k+=2;
    frame.text=l.words[k+1];frame.hero=l.hero;frame.silent=!l.buffer;
   }
   camera.aspect=aspect;
   try{
    renderer.toneMappingExposure=1.06;
    stage.update(t,dt,h,v);
    camera.updateProjectionMatrix();renderer.render(scene,camera)
   }finally{renderer.toneMappingExposure=old}
   // Il titolo di chiusura entra dopo l'ultima battuta.
   frame.title=sheet.title?clip((t-lines[lines.length-1].end-sheet.title)/.9):0;
   frame.fade=Math.max(clip(1-t/.48),clip(1-(duration-t)/.52));
   return frame;
  };
  return {lines,duration,render,dispose,schedule:(when,offset,bus)=>schedule(audio,world,lines,duration,when,offset,bus)};
 }

 // The network stays in its existing load barrier until each local player
 // has finished or skipped. The world never advances beneath a cutscene.
 function play(options){
  const {world,look,renderer,audio,bus,isPaused,coop,resize}=options;
  const by=id=>document.getElementById(id);
  const overlay=by('storyScreen'),skip=by('storySkip'),cancel=by('storyLeave');
  const veil=by('storyVeil'),captions=by('storyDialogue'),speaker=by('storyName'),line=by('storyText'),closing=by('storyEnd'),sense=by('storySense');
  let told='';
  let done=false,paused=false,film=null,track=null,request=0,clock=0,prev=0,elapsed=0,sounded=false,audioFailed=false;
  let resolve;
  const finished=new Promise(r=>resolve=r);
  const now=()=>sounded?audio.currentTime:performance.now()*.001;
  function stop(){
   track?.stop();track=null
  }
  function finish(){
   if(done)return;
   done=true;clearTimeout(deadline);
   cancelAnimationFrame(request);
   document.body.removeAttribute('data-story');
   overlay.hidden=captions.hidden=closing.hidden=true;skip.onclick=cancel.onclick=null;
   try{stop();film?.dispose()}catch(e){console.warn('Chiusura della scena',e)}
   resolve()
  }
  function failed(e){console.warn('Scena interrotta',e);finish()}
  function pause(){
   if(!film||done||paused)return;
   paused=true;elapsed=Math.min(film.duration,Math.max(elapsed,now()-clock));stop()
  }
  function resume(){
   if(!film||done||!paused||isPaused())return;
   paused=false;
   sounded=!audioFailed&&audio?.state==='running';
   // Set voice and effect clocks together. A suspended device continues
   // visually with captions, including if Android cannot resume Web Audio.
   if(sounded){
    try{
     track=film.schedule(audio.currentTime+.06,elapsed,bus);
    }catch(e){console.warn('Dialoghi non disponibili',e);sounded=false;audioFailed=true}
   }
   clock=now()-elapsed+(sounded?.06:0);
   prev=elapsed
  }
  function tick(){
   if(done)return;
   try{
    if(isPaused()){pause();request=requestAnimationFrame(tick);return}
    if(paused)resume();
    if(!audioFailed&&sounded!==(audio?.state==='running')){pause();resume()}
    elapsed=Math.max(elapsed,now()-clock);
    if(elapsed>=film.duration){finish();return}
    resize();
    const canvas=renderer.domElement;
    const frame=film.render(elapsed,Math.min(.11,elapsed-prev),canvas.width/Math.max(1,canvas.height));
    prev=elapsed;
    veil.style.opacity=frame.fade.toFixed(3);
    if(frame.title){
     if(closing.hidden){closing.hidden=false;options.closing?.()}
     closing.style.opacity=frame.title.toFixed(3)
    }
    const setting=host.UTAccess?.captions||'boss';
    const silent=frame.silent||!sounded||!host.UTAccess?.voicesAudible;
    const visible=!!frame.text&&(setting==='all'||(setting==='boss'&&!frame.hero)||silent);
    captions.hidden=!visible;
    if(visible&&told!==frame.text){
     told=frame.text;
     const [top,under]=host.UTAccess?.lines?.(told)||[told,''];
     line.textContent=top;sense.textContent=under;sense.hidden=!under;
     speaker.textContent=frame.hero?look.name:'Idramo';
     captions.classList.toggle('answer',!frame.hero)
    }
    request=requestAnimationFrame(tick)
   }catch(e){failed(e)}
  }
  const deadline=setTimeout(finish,8500);
  prepare({...options,valid:()=>!done}).then(result=>{
   if(done){result?.dispose();return}
   if(!result){finish();return}
   film=result;clearTimeout(deadline);
   // Compile the initial camera cut behind the loading curtain before
   // starting the dialogue clock, even on a phone with a cold GPU.
   resize();
   const c=renderer.domElement;
   film.render(0,0,c.width/Math.max(1,c.height));
   paused=true;
   cancel.hidden=!coop;
   cancel.onclick=options.leave;skip.onclick=finish;
   captions.hidden=true;line.textContent='';sense.textContent='';sense.hidden=true;veil.style.opacity='1';
   overlay.hidden=false;document.body.dataset.story=world;
   request=requestAnimationFrame(tick)
  }).catch(failed);
  return {finished,finish,pause,resume,get elapsed(){return elapsed},get playing(){return !!film&&!done}}
 }
 host.UTStory={eligible,epilogue,prepare,play,timeline};
})(typeof window==='undefined'?globalThis:window);
