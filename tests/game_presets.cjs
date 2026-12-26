/* Run main.js with real Three.js scenes and FX, counting renderer calls without a device. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../build_apk/assets');
global.window=globalThis;
const T=global.THREE=require(path.join(root,'three.js'));
for(const name of ['roster','graphics','access','arcade-fx'])require(path.join(root,name+'.js'));
const noop=()=>{},canvas={clientWidth:900,clientHeight:420,addEventListener:noop};
const tag={hidden:true,offsetWidth:280,offsetHeight:48,style:{setProperty(k,v){this[k]=v}},classList:new Set()};
tag.classList.remove=tag.classList.delete;
const gold={hidden:true,style:{}},silver={hidden:true,style:{}};
const hud={getBoundingClientRect:()=>({width:canvas.clientWidth-24,height:canvas.clientHeight,left:12,top:0})};
let calls=0,compiles=0,settings,next,complete,started,shows=0;
class Renderer{
  constructor(){this.shadowMap={autoUpdate:true};this.capabilities={getMaxAnisotropy:()=>1};this.target=null}
  getContext(){return {isContextLost:()=>false}}
  setPixelRatio(d){this.d=d}
  setSize(w,h){canvas.width=Math.floor(this.d*w);canvas.height=Math.floor(this.d*h)}
  getRenderTarget(){return this.target}
  setRenderTarget(t){this.target=t}
  render(){calls++}
  clear(){}
  compile(){compiles++}
}
T.WebGLRenderer=Renderer;
T.TextureLoader.prototype.load=()=>new T.Texture();
Object.assign(global,{
  ResizeObserver:class{observe(){}},addEventListener:noop,devicePixelRatio:3,matchMedia:()=>({matches:false}),
  document:{getElementById:id=>({stage:canvas,bossMeter:tag,duelGold:gold,duelSilver:silver,hud})[id]||{hidden:true,style:{}},addEventListener:noop},
  fetch:()=>new Promise(noop),ArcUI:{
    init(cb){({settings,next}=cb);settings({quality:'low'})},setProgress:noop,
    showInterlude(){shows++;return new Promise(resolve=>complete=resolve)}
  }
});
let save={unlocked:9,completed:true,best:{9:11111}};
global.localStorage={getItem:k=>k==='ultimo-turno.progress.1'?JSON.stringify(save):null,setItem:noop};
require(path.join(root,'audio-decode.js'));require(path.join(root,'camera-feel.js'));
const source=fs.readFileSync(path.join(root,'main.js'),'utf8');
const run=source.replace('  boot();',`
  window.testLoop={coopProgress,progress,heroStates,parliamentStage,LEVELS,renderer,scene,atmosphere,camera,adaptive,drawScene,compileStage,resize,placeBossTag,
    prepare(map){
      world=map;worldKind=map.kind;combat=null;section='boot';horror=true;lightWorld(map.kind);
      hero={root:new T.Group(),update(){},getMuzzleWorld(){return false}};
      atmosphere.setWorld(world);atmosphere.setHorror(true);
    },
    calibrateGraphics,
    bind(map,sessionCombat){
      world=map;combat=sessionCombat;horror=true;section='playing';
      atmosphere.setWorld(world);atmosphere.setHorror(true);
    },
    clock(t){wetTime=t},phase(s){section=s},
    result(won,level,mode='arcade'){section='result';session={won,level,mode}},
    nextAction(fn){start=fn}
  };`);
const init=new Function('setTimeout',run);
for(const [unlocked,completed,expected] of [[1,false,1],[9,false,9],[9,true,10],[13,false,13],[13,true,13]]){
  Object.assign(save,{unlocked,completed});init(noop);
  assert.equal(testLoop.progress.unlocked,expected);
  assert.equal(testLoop.progress.completed,completed&&expected===13);
  assert.equal(testLoop.progress.best[9],11111);
}
assert.deepEqual(testLoop.heroStates().map(h=>[h.id,h.bonus]),[['edo',0],['salo',.03],['aaron',.06],['skanderbeg',0],['samurai',0]]);
assert.deepEqual(testLoop.LEVELS.slice(9),Array(4).fill('parliament'));
assert.deepEqual([10,11,12,13,1].map(testLoop.parliamentStage),[1,2,3,4,4]);
const {renderer,scene,atmosphere,camera,adaptive,drawScene,compileStage,resize,placeBossTag,
  bind,phase,clock,result,nextAction}=testLoop;
const map={wet:true,lightSites:[1,2,3,4,5].map(x=>({x,y:2,z:0,k:0})),storeys:1,
  setLowQuality(on,profile){this.low=on;this.profile=profile},clearLine:()=>true};
const enemy={scale:2,model:{eyePosition:v=>v.set(0,3,-10)}};
const game={liveBoss:null,bulletCam:{active:false},refreshBodies:noop};
const low=()=>settings({quality:'low'}),high=()=>settings({quality:'high'});
const countLights=name=>scene.children.filter(n=>n.name.startsWith(name)&&n.visible).length;
const frames=(n,dt)=>{for(let i=0;i<n;i++)adaptive(dt)};
const frame=expected=>{calls=0;drawScene();assert.equal(calls,expected);assert.equal(renderer.target,null)};
bind(map,game);camera.position.y=1.6;camera.updateMatrixWorld();
const player={x:0,y:0,z:0},at=new T.Vector3(),aim=new T.Vector3(0,0,-10);
function updateLights(){for(let i=0;i<18;i++)atmosphere.update(1/60,player,at,aim)}
assert(UTQuality.low);assert.equal(renderer.d,1.3);
compileStage();assert.equal(compiles,1);assert.equal(calls,0);
updateLights();
assert(!atmosphere.spot.castShadow&&atmosphere.spot.intensity>0);
assert.equal(countLights('Plafoniera'),2);assert.equal(countLights('Cono luce'),0);
assert.equal(countLights('Vampa volata'),1);
frame(1);frames(40,.05);assert(renderer.d<1.3);
frames(220,.05);assert.equal(renderer.d,.68);
frames(200,.016);assert(renderer.d>.68&&renderer.d<=1.3);
canvas.clientWidth=1280;canvas.clientHeight=720;resize();assert(canvas.width*canvas.height<=850000);
high();
assert(!map.low&&renderer.shadowMap.enabled&&atmosphere.spot.castShadow);
assert.equal(renderer.d,2.25);updateLights();
assert.equal(countLights('Plafoniera'),4);assert.equal(countLights('Cono luce'),4);
assert.equal(countLights('Vampa volata'),4);
map.wet=false;frame(5); // A dry floor never pays for the mirror.
map.wet=true;
frame(6);assert.equal(__arcReflectionUniforms.uHasReflection.value,1);
compileStage();assert.equal(compiles,3);
phase('paused');
let disposed=false;atmosphere.spot.shadow.map={dispose(){disposed=true}};
calls=0;low();assert(disposed&&map.low&&!renderer.shadowMap.enabled);
assert.equal(calls,1);low();assert.equal(calls,1);assert.equal(__arcReflectionUniforms.uHasReflection.value,0);
phase('playing');high();frame(6);
settings({quality:'medium'});frame(1);
assert(UTQuality.medium&&!UTQuality.low&&!UTQuality.high);
assert.equal(map.profile,'medium');assert(!map.low);
assert(!renderer.shadowMap.enabled&&!atmosphere.spot.castShadow);
assert.equal(__arcReflectionUniforms.uHasReflection.value,0);
assert(renderer.d>1&&renderer.d<=1.65&&canvas.width*canvas.height<=1350000);
const mediumScale=renderer.d;
updateLights();
assert.equal(countLights('Plafoniera'),3);assert.equal(countLights('Cono luce'),3);
assert.equal(countLights('Vampa volata'),2);
frames(48,.05);assert(renderer.d<mediumScale);
frames(800,.016);assert.equal(renderer.d,mediumScale);
settings({quality:'auto'});assert.equal(UTQuality.mode,'auto');
assert.equal(UTQuality.profile,'medium'); // test renderer has no GPU capabilities
high();frame(6);low();frame(1);
assert.deepEqual(UTRoster.levelBosses.filter(r=>r.hudName).map(r=>r.hudName),['Il Magnate','Il Cerimoniere','L’Architetto']);
for(const [i,r] of UTRoster.levelBosses.entries()){
  assert(r.hudName||r.displayName);
  assert.equal(r.hudName,require('../politician_roster.json').levelBosses[i].hudName);
}
tag.hidden=false;game.liveBoss=enemy;placeBossTag();assert(tag.classList.has('tracking'));
const center=tag.style.transform;assert(center.startsWith('translate3d(488px,'),center);
enemy.model.eyePosition=v=>v.set(2,3,-9);placeBossTag();assert.notEqual(tag.style.transform,center);
map.clearLine=()=>false;clock(.2);placeBossTag();assert(!tag.classList.has('tracking'));
map.clearLine=()=>true;enemy.model.eyePosition=v=>v.set(0,3,10);clock(.4);placeBossTag();assert(!tag.classList.has('tracking'));
enemy.model.eyePosition=v=>v.set(0,3,-9);placeBossTag();assert(tag.classList.has('tracking'));
enemy.model.eyePosition=v=>v.set(0,.1,-9);placeBossTag();assert(!tag.classList.has('tracking'));
enemy.model.eyePosition=v=>v.set(-2,3,-11);
game.liveRival={scale:2,model:{eyePosition:v=>v.set(2,3,-11)}};
placeBossTag();assert(!gold.hidden&&!silver.hidden);
assert.notEqual(silver.style.transform,gold.style.transform);
game.liveRival=null;placeBossTag();assert(gold.hidden&&silver.hidden);
game.liveBoss=null;placeBossTag();assert.equal(tag.style.transform,'');
(async()=>{
  // Run the boot path with the real camera, lights and render passes. A
  // manual preference must skip sampling, even after a slow calibration.
  const recommendation=[];
  ArcUI.setAutoQuality=q=>recommendation.push(q);
  const introMap={...map,kind:'house',spawn:{x:1,y:0,z:1},floorIndexAt:()=>0,cameraCast:()=>1,hasCeiling:()=>true};
  testLoop.prepare(introMap);
  const savedSample=UTGraphics.sample;
  let sampled=0;
  UTGraphics.sample=async(q,draw,available)=>{
    sampled++;assert.equal(q,'medium');assert(available());draw();return 'low';
  };
  settings({quality:'medium'});await testLoop.calibrateGraphics();assert.equal(sampled,0);
  settings({quality:'auto'});await testLoop.calibrateGraphics();
  assert.equal(sampled,1);assert.deepEqual(recommendation,['low']);
  assert.equal(UTQuality.profile,'low');assert.equal(introMap.profile,'low');
  settings({quality:'high'});await testLoop.calibrateGraphics();
  assert.equal(UTQuality.profile,'high');assert.equal(sampled,1);
  settings({quality:'auto'});assert.equal(UTQuality.profile,'low');
  UTGraphics.sample=savedSample;
  nextAction(req=>started=req);
  result(false,1);await next();result(true,13);await next();result(true,1,'training');await next();
  assert.equal(shows,0);assert(!started);
  result(true,2);const done=next();await next();assert.equal(shows,1);assert(!started);
  complete();await done;assert.deepEqual(started,{mode:'arcade',level:3});
  // Both roles persist the same campaign locally. Joining a later stage never
  // clamps the guest to the local unlock, nor does it change the solo profile.
  const store=new Map(),lobby=[],unlocks=[],solo={unlocked:1,completed:false,best:{1:43}};
  let transport,callbacks;
  store.set('ultimo-turno.progress.1',JSON.stringify(solo));
  global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  global.TurnoLAN={};global.UTRelay={available:()=>true};
  const link={active:true,host(...args){lobby.push(args)},next(){return true}};
  global.UTCoop={create(cb){transport=cb;return link}};
  Object.assign(ArcUI,{init(cb){callbacks=cb},setCoopProgress:n=>unlocks.push(n),finish:noop});
  init(noop);
  assert.equal(unlocks.at(-1),1);
  testLoop.nextAction(req=>started=req);
  callbacks.coopHostOnline(13);assert.deepEqual(lobby.pop(),['edo',UTRelay,1]);
  callbacks.coopHost(0);assert.deepEqual(lobby.pop(),['edo',undefined,1]);
  // Mondo aperto (1.9.0): only the open world adds the mode, always on level 1.
  callbacks.coopHostOnline(13,'open');assert.deepEqual(lobby.pop(),['edo',UTRelay,1,'open']);
  callbacks.coopHost(8,'open');assert.deepEqual(lobby.pop(),['edo',undefined,1,'open']);
  assert.deepEqual(callbacks.openRecord(),{best:null,clears:0});
  assert(callbacks.coopNext());
  await transport.load({level:8,host:false,continuing:false});
  assert.equal(started.level,8);assert.equal(started.mode,'coop');
  const end=(level,won)=>{
    testLoop.result(false,level,'coop');testLoop.phase('playing');
    transport.finish(won,{level,mode:'coop',kills:won?12:0,score:0});
  };
  end(1,false);assert.equal(unlocks.at(-1),1);
  await transport.load({level:1,host:false,continuing:false});
  assert.equal(started.retry,true,'same room retries without replaying the story');
  testLoop.phase('menu');
  await transport.load({level:1,host:true,continuing:false});
  assert.equal(started.retry,false,'new room opens the chapter normally');
  for(let n=1;n<=13;n++){
    end(n,true);
    assert.equal(unlocks.at(-1),Math.min(13,n+1));
    assert.deepEqual(testLoop.heroStates().map(h=>h.unlocked),[true,n>=3,n>=6,false,false]);
    assert.equal(testLoop.coopProgress.completed,n===13);
    if(n===13)break;
    started=null;
    const pending=transport.load({level:n+1,host:true,continuing:true});
    assert.equal(started,null);complete();await pending;
    assert.equal(started.level,n+1);assert.equal(started.mode,'coop');
    assert.equal(started.retry,false);
  }
  assert.equal(shows,13);
  assert.deepEqual(JSON.parse(store.get('ultimo-turno.progress.1')),solo);
  init(noop);assert.equal(unlocks.at(-1),13);assert(testLoop.coopProgress.completed);
  callbacks.coopHostOnline(13);assert.deepEqual(lobby.pop(),['edo',UTRelay,13]);
  callbacks.coopHost(8);assert.deepEqual(lobby.pop(),['edo',undefined,8]);
  started=null;testLoop.nextAction(req=>started=req);
  const cancelled=transport.load({level:3,continuing:true});
  link.active=false;complete();assert.equal(await cancelled,false);assert.equal(started,null);
  // A paused or still-pending guest can receive the authoritative result.
  // Never wait on the network to make the leave button accessible.
  const callsUI=[];
  Object.assign(link,{active:true,playing:true,paused:false,
    setPaused(v){callsUI.push(['request',v]);return true},
    leave(){this.playing=false;callsUI.push(['leave'])}});
  Object.assign(ArcUI,{openPause:waiting=>callsUI.push(['pause',waiting]),
    confirmPause:()=>callsUI.push(['confirmed']),showGame:()=>callsUI.push(['playing']),
    finish:(won,data)=>callsUI.push(['result',won,data.level]),
    openMenu:()=>callsUI.push(['menu']),coopStatus:status=>callsUI.push([status])});
  const guest=()=>{
    testLoop.result(false,2,'coop');testLoop.phase('playing');link.playing=true;link.paused=false;
    callsUI.length=0;
  };
  guest();callbacks.pause();callbacks.resume();
  assert.deepEqual(callsUI,[['request',true],['pause',true]]);
  transport.finish(false,{level:2,mode:'coop',kills:4,score:10});
  assert.deepEqual(callsUI.at(-1),['result',false,2]);
  transport.closed('Partita conclusa');
  assert.deepEqual(callsUI.slice(-2),[['leave'],['closed']]); // keep outcome
  guest();callbacks.pause();link.paused=true;transport.pause(true);
  assert.deepEqual(callsUI.at(-1),['confirmed']);
  callbacks.resume();assert.deepEqual(callsUI.at(-1),['request',false]);
  link.paused=false;transport.pause(false);assert.deepEqual(callsUI.at(-1),['playing']);
  transport.closed('Partita interrotta');assert.deepEqual(callsUI.slice(-3),[['leave'],['menu'],['closed']]);
  guest();link.playing=false;callbacks.pause();
  assert.deepEqual(callsUI,[['leave'],['menu'],['closed']]);
  guest();callbacks.pause();callbacks.coopLeave();
  assert.deepEqual(callsUI.slice(-2),[['leave'],['menu']]);
  console.log('OK · guest pause before acknowledgement, defeat in flight, retry, lost host and local exit');
  console.log('OK · independent co-op progress, hosting, guest loading, 12 transitions and cancellation');
  // Full progress and the legacy hero list must not grant a paid character.
  // Boot against a real balance, then reboot with the same save after purchase.
  const combatModule=path.join(root,'combat.js');
  global.ARCADE_BODIES={zombies:[]};
  const reboot=()=>{
    delete require.cache[require.resolve(combatModule)];require(combatModule);
    init(noop);testLoop.phase('menu');return testLoop.heroStates().find(h=>h.id==='skanderbeg');
  };
  store.set('turno.heroes',JSON.stringify(['edo','aaron','skanderbeg']));
  store.set('turno.hero','skanderbeg');
  store.set('turno.lek','6999999');
  assert.equal(reboot().unlocked,false);assert(!callbacks.selectHero('skanderbeg'));
  assert(!callbacks.buyHero('skanderbeg').ok);assert.equal(ArcEconomy.points,6999999);
  ArcEconomy.addPoints(100001);
  assert(callbacks.buyHero('skanderbeg').ok);assert.equal(ArcEconomy.points,100000);
  assert(callbacks.buyHero('skanderbeg').ok);assert.equal(ArcEconomy.points,100000);
  assert(reboot().active&&ArcEconomy.ownsHero('skanderbeg'));
  assert.equal(ArcEconomy.points,100000);
  assert(callbacks.selectHero('edo'));assert(!reboot().active);
  assert(callbacks.selectHero('skanderbeg'));assert(reboot().active);
  console.log('OK · independent hero lock, insufficient balance, purchase, repeat, selection and reboot');
  console.log('OK · display presets, 6/1/1 render calls, adaptation, lighting, nameplate and level flow');
})().catch(err=>{console.error(err);process.exitCode=1});
