/* Two separate WebViews and a FIFO bridge. The same suite exercises the
 * explicit online transport in a browser with no native object. */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const script=fs.readFileSync(path.join(__dirname,'../build_apk/assets/coop-link.js'),'utf8');
const ip='192.168.17.7',code='00307261';
const copy=obj=>JSON.parse(JSON.stringify(obj));
function deferred(){
 let resolve,reject;
 const promise=new Promise((yes,no)=>{resolve=yes;reject=no});
 return {promise,resolve,reject};
}
function pair(online=false){
 let clock=0,id=0;
 const jobs=new Map(),queue=[];
 function later(fn,ms,repeat=false){
  jobs.set(++id,{fn,at:clock+ms,period:repeat?ms:0});return id;
 }
 function advance(ms){
  const end=clock+ms;
  while(true){
   let best=null,taskId;
   for(const [key,job] of jobs)if(job.at<=end&&(!best||job.at<best.at)){best=job;taskId=key}
   if(!best)break;
   clock=best.at;
   if(best.period)best.at+=best.period;
   else jobs.delete(taskId);
   best.fn();
  }
  clock=end;
 }
 const peers=[];
 function phone(side){
  const log=[],loaded=deferred(),calls=[],sent=[];
  const endpoint={side,log,loaded,calls,sent,blocked:0};
  const transport={
   host(){calls.push('host')},
   join(addr,key){calls.push([addr,key])},
   close(){calls.push('close')},
   send(text){
    if(endpoint.blocked){endpoint.blocked--;return false}
    sent.push(text);queue.push([1-side,text]);return true;
   }
  };
  const ctx={window:{performance:{now:()=>clock},crypto:{getRandomValues:b=>{b[0]=2741922}}},
   setInterval:(fn,n)=>later(fn,n,true),clearInterval:key=>jobs.delete(key),
   setTimeout:later,clearTimeout:key=>jobs.delete(key)};
  if(!online)ctx.window.TurnoLAN=transport;
  vm.runInNewContext(script,ctx);
  const api=ctx.window.UTCoop;
  const link=api.create({
   status:(key,data)=>log.push([key,data]),
   load(p){log.push(['load',copy(p)]);endpoint.onLoad?.(p);return loaded.promise},
   begin(){log.push(['begin'])},
   frame(data){log.push(['frame',copy(data)]);return endpoint.game?.frame(data)??!endpoint.reject},
   input(data){log.push(['input',copy(data)]);return endpoint.game?.input(data)??!endpoint.reject},
   pause(on){log.push(['pause',on]);endpoint.game?.reset()},
   finish(won,stats){log.push(['finish',won,copy(stats)])},
   closed(msg){log.push(['closed',msg])}
  });
  return Object.assign(endpoint,{link,receive:api.receive,transport:online?transport:undefined,
   entries:key=>log.filter(row=>row[0]===key)});
 }
 const a=phone(0),b=phone(1);peers.push(a,b);
 function flush(){
  let limit=256;
  while(queue.length){assert(--limit>0);const [to,text]=queue.shift();peers[to].receive('data',text)}
 }
 function open(){
  assert(a.link.host('salo',a.transport));
  a.receive('waiting',JSON.stringify(online?{online:true,ip:'',code}:{ip,code}));
  assert(b.link.join(online?'':ip,code,'aaron',b.transport));
  assert.deepEqual(b.calls,[[online?'':ip,code]]);
  assert.equal(a.entries('waiting')[0][1].code,code);
  assert(!a.link.active&&!b.link.playing);
 }
 function connect(){
  open();a.receive('connected','host');b.receive('connected','guest');
 }
 function shut(){
  a.link.leave();b.link.leave();assert.equal(jobs.size,0,'no leaked heartbeat or retry');
 }
 async function live(){
  connect();flush();
  a.loaded.resolve();b.loaded.resolve();await turn();flush();
  assert(a.link.playing&&b.link.playing);
 }
 return {a,b,queue,open,connect,flush,live,advance,shut};
}
const turn=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 for(const online of [false,true]){
  const {a,b,connect,flush,queue,advance,shut}=pair(online);
  connect();assert(!a.link.playing&&a.link.isHost&&!b.link.isHost);
  flush();
  assert.deepEqual(a.entries('load')[0][1],{host:true,mateId:'aaron',seed:2741922});
  assert.deepEqual(b.entries('load')[0][1],{host:false,mateId:'salo',seed:2741922});
  assert.equal(a.entries('connected')[0][1],'host');
  assert.equal(b.entries('connected')[0][1],'guest');
  const first=online?b:a,second=online?a:b;
  first.loaded.resolve();await turn();flush();
  assert(!a.link.playing&&!b.link.playing&&!a.link.sendFrame({})&&!b.link.sendInput([]));
  advance(26000); // one phone stalls on its first rendered frame
  assert(a.link.active&&b.link.active&&!a.link.playing&&!b.link.playing);
  flush();
  for(let i=0;i<8;i++){advance(4000);flush()}
  second.loaded.resolve();await turn();flush();
  for(const p of [a,b])assert.equal(p.entries('begin').length,1);
  assert(!a.link.sendInput([])&&!b.link.sendFrame({})&&!b.link.end(true,{}));
  for(let n=0;n<20;n++){
   advance(50);
   assert(b.link.sendInput([n,0]));
   assert(a.link.sendFrame({s:[n],entities:[]}));
   flush();
  }
  assert.equal(a.entries('input').length,20);assert.equal(b.entries('frame').length,20);
  a.receive('data',b.sent.at(-1));b.receive('data',a.sent.at(-2));
  assert.equal(a.entries('input').length,20);assert.equal(b.entries('frame').length,20);
  assert(b.link.setPaused(true));flush();
  assert(a.link.paused&&b.link.paused);assert(!b.link.sendInput([0])&&!a.link.sendFrame({}));
  for(let i=0;i<10;i++){advance(4000);flush()}
  assert(a.link.setPaused(false));flush();
  for(const p of [a,b])assert.deepEqual(p.entries('pause'),[['pause',true],['pause',false]]);
  a.blocked=1;
  assert(!a.link.sendFrame({x:1}));assert(a.link.sendFrame({x:2}));flush();
  assert.deepEqual(b.entries('frame').at(-1)[1],{x:2});
  const result={score:90,kills:10};
  assert(a.link.end(true,result));assert(!a.link.end(true,result));
  queue.push(queue[0]);flush();
  for(const p of [a,b]){
   assert(!p.link.playing&&p.link.active);
   assert.deepEqual(p.entries('finish'),[['finish',true,result]]);
   p.receive('closed','fine');assert(!p.entries('closed').length);
  }
  shut();
 }
 {
  const {a,b,open,shut}=pair();
  open();a.link.leave();b.link.leave();
  a.receive('waiting',JSON.stringify({code,ip}));a.receive('connected','host');
  assert.equal(a.entries('waiting').length,1);assert(!a.link.active&&a.calls.at(-1)==='close');shut();
 }
 for(const addr of ['','::1','127.0.0.1','172.32.0.1','8.8.8.8','192.168.4.256','010.0.0.1']){
  const {b,shut}=pair();
  assert(!b.link.join(addr,code,'edo'));assert(!b.link.join(ip,'123','edo'));assert(!b.calls.length);shut();
 }
 {
  const {a,b,connect,queue,flush,shut}=pair();
  connect();
  const p=JSON.parse(queue[0][1]);p[2][0]='different';queue[0][1]=JSON.stringify(p);
  flush();assert(!b.link.active&&!b.entries('load').length);
  assert.match(b.entries('closed')[0][1],/incompatibili/);
  a.link.leave();a.loaded.resolve();await turn();assert(!a.entries('begin').length);shut();
 }
 {
  const {a,b,live,advance,shut}=pair();
  await live();advance(22000);
  assert(!a.link.active&&!b.link.active);
  assert.equal(a.entries('closed').length,1);shut();
 }
 for(const action of ['cancel','reject','expire','block']){
  const {a,b,connect,flush,advance,shut}=pair();
  connect();flush();
  if(action==='cancel')a.link.leave();
  if(action==='reject')a.loaded.reject(Error('load'));
  if(action==='expire')advance(92000);
  if(action==='block')a.blocked=500;
  a.loaded.resolve();b.loaded.resolve();await turn();
  if(action==='block')advance(2600);
  assert(!a.link.active&&!a.link.playing&&!a.entries('begin').length);
  assert.equal(a.entries('closed').length,action==='cancel'?0:1);shut();
 }
 for(const bad of ['{','[1,2,3]','["input",999,[1e900]]','["input",999,{}]',
  '["end",999,[true,{}]]','["input",999,[{"__proto__":{}}]]',' '.repeat(131073)]){
  const {a,live,shut}=pair();
  await live();a.receive('data',bad);assert(!a.link.active&&!a.entries('input').length);shut();
 }
 {
  const {a,b,live,flush,advance,shut}=pair(true);
  await live();a.blocked=2;a.link.setPaused(true);assert(!b.link.paused);
  advance(100);flush();assert(a.link.paused&&b.link.paused);
  b.link.setPaused(false);flush();assert(!a.link.paused&&!b.link.paused);
  a.link.sendFrame({x:'€'.repeat(48000)});assert(!a.link.active);shut();
 }
 {
  const {a,b,live,flush,shut}=pair();
  await live();a.reject=true;b.link.sendInput([1,1]);flush();
  assert.equal(a.entries('closed').length,1);shut();
 }
 if(process.argv.includes('--game'))await villa();
 console.log('OK · paired LAN and online links, barrier, sequence, pause, replay, timeouts, malformed packets, backpressure and teardown');
})().catch(err=>{console.error(err);process.exitCode=1});

// Optional integration run with real maps, actors, motion, combat, events,
// snapshot codec and partner controls. Skip image loading and screen rendering.
async function villa(){
 const src=path.resolve(__dirname,'../build_apk/assets');
 global.window=globalThis;
 const T=global.THREE=require(path.join(src,'three.js'));
 T.TextureLoader.prototype.load=()=>new T.Texture();
 for(const name of ['roster','reload-rig','actor-data','worlds','arcade-fx','damage-look',
   'enemy-rigs','actors','ragdoll','boss-encounters','combat','coop-replica','coop-game'])
  require(path.join(src,name+'.js'));
 const factory=ArcActors.create;
 ArcActors.create=(...args)=>{
  global.document={createElement:()=>({getContext:()=>({
   fillRect(){},moveTo(){},bezierCurveTo(){},stroke(){},beginPath(){},createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
  })})};
  try{return factory(...args)}finally{delete global.document}
 };
 const source=fs.readFileSync(path.join(src,'main.js'),'utf8');
 const heroes=vm.runInNewContext(source.slice(source.indexOf('const HEROES = ['),source.indexOf('const clamp = (v,lo,hi)'))+';HEROES;');
 const {a,b,live,flush,advance,shut}=pair(true),dt=1/60;
 for(const p of [a,b]){
  p.onLoad=info=>{
   const scene=new T.Scene(),world=p.world=ArcWorld.create('house',scene);
   const player=p.player={...world.spawn,heroBonus:heroes[p.side+1].bonus,vx:0,vz:0,vy:0,speed:0};
   p.game=UTCoopGame.create({...info,scene,player,world,link:p.link,mateLook:heroes.find(h=>h.id===info.mateId),
    effect(){},onChange(){},playZombieVoice:()=>true,onFinish:(won,s)=>p.link.end(won,s)});
   assert(p.game.prepareStage());
  };
 }
 function step(j){
  const yaw=Math.sin(j*.031)*3.14,pitch=Math.cos(j*.021)*.72;
  const input={x:Math.cos(j*.026),y:Math.sin(j*.09),roll:j%83===0,sprint:j%79<27,fire:j%12===0};
  b.game.guestStep(dt,{...input},yaw,pitch,{x:4,y:1,z:0});flush();
  const p=a.player,g=a.game;
  const {vx,vz,rollYaw,rolling}=g.movePlayer(dt,input,yaw);
  a.world.update(dt,[p,g.partner,...g.actors()]);g.hostStep(dt,yaw,pitch);
  const next=a.world.move(p,vx*dt,vz*dt,.28,true);
  p.vx=rolling?0:(next.x-p.x)/dt;p.vz=rolling?0:(next.z-p.z)/dt;
  Object.assign(p,next,{yaw:rolling?rollYaw:yaw,speed:Math.hypot(vx,vz)});
  g.update(dt);advance(dt*1000);flush();
  assert(a.link.active&&b.link.active);
 }
 try{
  await live();
  const g=a.game.simulation,m=a.world._props.find(p=>p.kind==='table');
  const kill=e=>g._damage(e,e.hp,{at:new T.Vector3(e.p.x,e.p.y+1,e.p.z),
   normal:new T.Vector3(0,0,-1),direction:new T.Vector3(0,0,1),zone:'torso'},'pistol');
  let crossed=false,bossTicks=0;
  for(let i=0;i<2500&&a.link.playing;i++){
   if(i===90){
    b.link.setPaused(true);flush();assert(a.link.paused&&b.link.paused);
    a.link.setPaused(false);flush();assert(!a.link.paused&&!b.link.paused);
   }
   if(i===95)a.world.breakProp(m.id);
   step(i);
   for(const e of g._npcs)if(e.hp>0&&!e.isBoss&&!e.isExtra&&(!e.elite||e.isElite))kill(e);
   if(a.world.sectorGate.open&&!crossed){Object.assign(a.game.partner,a.world.sectorGate.targets[0]);crossed=true}
   if(g.liveBoss&&!g.liveBoss.falling&&bossTicks++===145)kill(g.liveBoss);
  }
  assert(b.world._props[m.id-1].destroyed&&b.world.sectorGate.open);
  assert.deepEqual(a.entries('finish'),b.entries('finish'));
  assert.equal(a.entries('finish').length,1);
  const [,won,stats]=a.entries('finish')[0];assert(won&&stats.kills===10);
  const frames=b.entries('frame').length;
  assert(frames>100&&Math.abs(a.entries('input').length-frames)<=1);
  console.log('OK · synchronized Villa victory, frames',frames,'largest packet',Math.max(...a.sent.map(t=>t.length)));
 }finally{
  shut();for(const p of [a,b]){p.game?.dispose();p.world?.dispose()}
 }
}
