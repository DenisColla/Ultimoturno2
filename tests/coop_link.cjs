/* Two separate WebViews and a FIFO bridge. The same suite exercises the
 * explicit online transport in a browser with no native object. */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const script=fs.readFileSync(path.join(__dirname,'../build_apk/assets/coop-link.js'),'utf8');
const ip='192.168.17.7',code='00307261';
const quota=[12,24,36,42,48,54,60,66,72,78,84,90,96];
const outcome=(level,won=true)=>({level,score:90,kills:won?quota[level-1]:1,mode:'coop'});
const controls=x=>[x,0,0,0,0,0,0,0,0,0,1,4,0];
const copy=obj=>JSON.parse(JSON.stringify(obj));
function deferred(){
 let resolve,reject;
 const promise=new Promise((yes,no)=>{resolve=yes;reject=no});
 return {promise,resolve,reject};
}
function pair(online=false,leader='salo',partner='aaron'){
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
   status:(key,data)=>log.push([key,copy(data)]),
   load(p){
    log.push(['load',copy(p)]);
    try{endpoint.onLoad?.(p)}catch(err){console.error(err);throw err}
    return endpoint.loaded.promise;
   },
   begin(){log.push(['begin'])},
   frame(data){log.push(['frame',copy(data)]);return endpoint.game?.frame(data)??!endpoint.reject},
   input(data){log.push(['input',copy(data)]);return endpoint.game?.input(data)??!endpoint.reject},
   pause(on){log.push(['pause',on]);endpoint.game?.reset()},
   suspend(on){log.push(['suspend',on])},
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
 function open(level){
  assert(a.link.host(leader,a.transport,level));
  a.receive('waiting',JSON.stringify(online?{online:true,ip:'',code}:{ip,code}));
  assert(b.link.join(online?'':ip,code,partner,b.transport));
  assert.deepEqual(b.calls,[[online?'':ip,code]]);
  assert.equal(a.entries('waiting')[0][1].code,code);
  assert(!a.link.active&&!b.link.playing);
 }
 function connect(level){
  open(level);a.receive('connected','host');b.receive('connected','guest');
 }
 function shut(){
  a.link.leave();b.link.leave();assert.equal(jobs.size,0,'no leaked heartbeat or retry');
 }
 async function live(level){
  connect(level);flush();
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
  // 2.0: the load payload also carries both kits (docs/V2_0.md §5.1); without
  // UTUpgrades / UTWardrobe in this context they are the neutral fallback.
  const zero=[2,0,0,0,0,[0,0,0,0,0]];
  assert.deepEqual(a.entries('load')[0][1],{host:true,mateId:'aaron',seed:2741922,level:1,mode:'levels',continuing:false,mateKit:zero,kit:zero});
  assert.deepEqual(b.entries('load')[0][1],{host:false,mateId:'salo',seed:2741922,level:1,mode:'levels',continuing:false,mateKit:zero,kit:zero});
  assert.deepEqual(a.entries('connected')[0][1],{host:true,level:1,mode:'levels'});
  assert.deepEqual(b.entries('connected')[0][1],{host:false,level:1,mode:'levels'});
  const first=online?b:a,second=online?a:b;
  first.loaded.resolve();await turn();flush();
  assert.deepEqual(first.entries('loading').at(-1)[1],{local:true,peer:false});
  assert.deepEqual(second.entries('loading').at(-1)[1],{local:false,peer:true});
  assert(!a.link.playing&&!b.link.playing&&!a.link.sendFrame({})&&!b.link.sendInput([]));
  advance(26000); // one phone stalls on its first rendered frame
  assert(a.link.active&&b.link.active&&!a.link.playing&&!b.link.playing);
  flush();
  for(let i=0;i<8;i++){advance(4000);flush()}
  second.loaded.resolve();await turn();flush();
  for(const p of [a,b])assert.deepEqual(p.entries('loading').at(-1)[1],{local:true,peer:true});
  for(const p of [a,b])assert.equal(p.entries('begin').length,1);
  assert(!a.link.sendInput([])&&!b.link.sendFrame({})&&!b.link.end(true,{}));
  for(let n=0;n<20;n++){
   advance(50);
   assert(b.link.sendInput(controls(n/20)));
   assert(a.link.sendFrame({s:[n],entities:[]}));
   flush();
  }
  assert.equal(a.entries('input').length,20);assert.equal(b.entries('frame').length,20);
  a.receive('data',b.sent.at(-1));b.receive('data',a.sent.at(-2));
  assert.equal(a.entries('input').length,20);assert.equal(b.entries('frame').length,20);
  assert(b.link.setPaused(true));flush();
  assert(a.link.paused&&b.link.paused);assert(!b.link.sendInput(controls(0))&&!a.link.sendFrame({}));
  for(let i=0;i<10;i++){advance(4000);flush()}
  assert(a.link.setPaused(false));flush();
  for(const p of [a,b])assert.deepEqual(p.entries('pause'),[['pause',true],['pause',false]]);
  a.blocked=1;
  assert(!a.link.sendFrame({x:1}));assert(a.link.sendFrame({x:2}));flush();
  assert.deepEqual(b.entries('frame').at(-1)[1],{x:2});
  const result=outcome(1);
  assert(a.link.end(true,result));assert(!a.link.end(true,result));
  queue.push(queue[0]);flush();
  for(const p of [a,b]){
   assert(!p.link.playing&&p.link.active);
   assert.deepEqual(p.entries('finish'),[['finish',true,result]]);
   p.receive('closed','fine');assert.equal(p.entries('closed').length,1);assert(!p.link.next());
  }
  shut();
 }
 {
  const {a,b,open,shut}=pair();
  open();a.link.leave();b.link.leave();
  a.receive('waiting',JSON.stringify({code,ip}));a.receive('connected','host');
  assert.equal(a.entries('waiting').length,1);assert(!a.link.active&&a.calls.at(-1)==='close');shut();
 }
 for(const online of [true,false]){
  for(const [leader,partner] of [['skanderbeg','skanderbeg'],['edo','skanderbeg'],['skanderbeg','salo']]){
   const {a,b,live,shut}=pair(online,leader,partner);await live();
   assert.equal(a.entries('load')[0][1].mateId,partner);
   assert.equal(b.entries('load')[0][1].mateId,leader);shut();
  }
 }
 for(const addr of ['','::1','127.0.0.1','172.32.0.1','8.8.8.8','192.168.4.256','010.0.0.1']){
  const {b,shut}=pair();
  assert(!b.link.join(addr,code,'edo'));assert(!b.link.join(ip,'123','edo'));assert(!b.calls.length);shut();
 }
 {
  const {a,b,connect,queue,flush,shut}=pair();
  connect();
  const p=JSON.parse(queue[0][1]);
  assert.equal(p[2][0],'UT/2.0/5');
  p[2]=['UT/1.6.0/3','salo',2741922];queue[0][1]=JSON.stringify(p);
  flush();assert(!b.link.active&&!b.entries('load').length);
  assert.match(b.entries('closed')[0][1],/incompatibili/);
  a.link.leave();a.loaded.resolve();await turn();assert(!a.entries('begin').length);shut();
 }
 {
  const {a,b,live,advance,shut}=pair();
  // UT/2.0/5: silence suspends both phones; only the resume window closes.
  await live();advance(22000);
  for(const p of [a,b]){
   assert(p.link.active&&p.link.suspended&&!p.entries('closed').length);
   assert.deepEqual(p.entries('suspend'),[['suspend',true]]);
   assert(p.entries('reconnecting').length>=10);
  }
  advance(81000);
  assert(!a.link.active&&!b.link.active);
  assert.equal(a.entries('closed').length,1);assert.match(a.entries('closed')[0][1],/persa/);shut();
 }
 for(const action of ['cancel','reject','expire','block']){
  const {a,b,connect,flush,advance,shut}=pair();
  connect();flush();
  if(action==='cancel')a.link.leave();
  if(action==='reject')a.loaded.reject(Error('load'));
  if(action==='expire')advance(92000);
  if(action==='block')a.blocked=500;
  a.loaded.resolve();b.loaded.resolve();await turn();
  // A refused control is retried, never a failure in itself: the loading
  // deadline (or, live, the resume window) bounds it.
  if(action==='block'){advance(2600);assert(a.link.active);advance(90000)}
  assert(!a.link.active&&!a.link.playing&&!a.entries('begin').length);
  assert.equal(a.entries('closed').length,action==='cancel'?0:1);shut();
 }
 for(const bad of ['{','[1,2,3]','["input",999,[1e900],1]','["input",999,{},1]',
  '["input",999,[],2]','["input",999,[],0]','["end",999,[true,{}],1]','["input",999,[{"__proto__":{}}],1]',' '.repeat(131073)]){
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
  await live();
  for(const p of [[],controls(0).slice(1),controls(Infinity),controls('1')])assert(!b.link.sendInput(p));
  a.reject=true;assert(b.link.sendInput(controls(1)));flush();
  assert.equal(a.entries('closed').length,1);shut();
 }
 for(const online of [true,false]){
  for(const initial of [1,4,7,10,13]){
   const {a,b,live,flush,shut,advance}=pair(online);
   await live(initial);
   assert.equal(a.link.level,initial);assert.equal(b.link.level,initial);
   assert.equal(b.entries('load')[0][1].level,initial);
   assert.equal(a.entries('load')[0][1].continuing,false);
   assert(!a.link.next());
   const attempts=[initial,...Array.from({length:14-initial},(_,i)=>initial+i)];
   for(const [i,level] of attempts.entries()){
    const won=i!==0;
    assert.equal(a.link.level,level);assert.equal(b.link.level,level);
    assert(a.link.playing&&b.link.playing);
    assert(b.link.sendInput(controls(1))); // a final control may cross the result packet
    assert(a.link.end(won,outcome(level,won)));flush();
    assert.equal(b.entries('finish').length,i+1);
    if(won&&level===13)break;
    const first=(i%2===0)===online?b:a,second=first===a?b:a;
    assert(first.link.next()&&!first.link.next());flush();
    assert.deepEqual(first.entries('ready').at(-1)[1],{local:true,peer:false});
    assert.deepEqual(second.entries('ready').at(-1)[1],{local:false,peer:true});
    for(let n=0;n<6;n++){advance(4000);flush()}
    assert(!first.link.playing&&second.link.active);
    const seed=a.entries('load').at(-1)[1].seed;
    a.loaded=deferred();b.loaded=deferred();
    if(!i)second.blocked=1;
    assert(second.link.next());advance(50);flush();
    for(const p of [a,b]){
     assert.deepEqual(p.entries('ready').at(-1)[1],{local:true,peer:true});
     assert.equal(p.entries('load').length,i+2);
     const data=p.entries('load').at(-1)[1];
     assert.equal(data.continuing,won);
     assert.equal(data.level,level+Number(won));
     assert.notEqual(data.seed,seed);assert.equal(data.seed,a.entries('load').at(-1)[1].seed);
    }
    second.loaded.resolve();await turn();flush();
    assert(!first.link.playing&&!second.link.playing);
    first.loaded.resolve();await turn();flush();
    assert.equal(a.entries('begin').length,i+2);assert.equal(b.entries('begin').length,i+2);
    // A prior attempt with an arbitrarily high sequence cannot poison this round.
    a.receive('data',JSON.stringify(['input',999999,controls(.41),i+1]));
    assert(b.link.sendInput(controls(.42)));flush();
    assert.deepEqual(a.entries('input').at(-1)[1],controls(.42));
   }
   for(const p of [a,b]){
    assert(p.link.active&&!p.link.playing&&!p.link.next());
    assert.equal(p.entries('finish').length,attempts.length);assert.equal(p.calls.length,1);
    p.receive('closed','fine');assert(!p.entries('closed').length);
   }
   shut();
  }
 }
 for(const level of [0,14,2.1,'2',null,NaN,Infinity]){
  const {a,shut}=pair();
  assert(!a.link.host('edo',a.transport,level));assert(!a.calls.length);shut();
 }
 for(const invalid of [[14,22],[2,null],[1,0],[2,1.3],null]){
  const {a,b,connect,queue,flush,shut}=pair(true);
  connect();const h=JSON.parse(queue[0][1]);h[2][2]=invalid;queue[0][1]=JSON.stringify(h);
  flush();assert(!b.link.active&&!b.entries('load').length);
  a.loaded.resolve();await turn();shut();
 }
 for(const change of [{level:6},{mode:'arcade'},{score:-1},{kills:2},{kills:61},{extra:true}]){
  const {b,live,shut}=pair();
  await live(7);b.receive('data',JSON.stringify(['end',900,[true,{...outcome(7),...change}],1]));
  assert(!b.link.active&&!b.entries('finish').length&&b.entries('closed').length===1);shut();
 }
 {
  const {a,b,live,flush,shut,advance}=pair();
  await live(13);a.link.end(false,outcome(13,false));flush();b.link.next();flush();
  advance(22000);assert(a.link.suspended&&b.link.suspended&&a.link.active);
  advance(81000);
  assert(!a.link.active&&!b.link.active);assert(a.entries('closed').length&&b.entries('closed').length);shut();
 }
 for(const change of [null,[13,1],[11,0],[11,2741922]]){
  const {a,b,live,flush,queue,shut}=pair();
  await live(10);a.link.end(true,outcome(10));flush();
  if(change){
   // Distort a valid advance after two confirmations.
   a.link.next();flush();b.link.next();
   const [to,next]=queue.shift();assert.equal(to,0);a.receive('data',next);
   const [guest,data]=queue.shift();assert.equal(guest,1);
   const packet=JSON.parse(data);assert.equal(packet[0],'advance');
   packet[2]=change;b.receive('data',JSON.stringify(packet));
  }else b.receive('data',JSON.stringify(['advance',990,[11,1],1]));
  assert(!b.link.active&&b.entries('load').length===1);shut();
 }
 // Keep the transport alive while no gameplay is delivered. A peer can
 // answer pings even if a callback stopped its game or paused the WebView.
 for(const online of [true,false]){
  {
   const {a,b,live,advance,flush,shut}=pair(online);
   await live();
   for(let j=0;j<5;j++){advance(4000);flush()}
   assert(a.link.active&&b.link.active);
   advance(2000);flush();
   for(const p of [a,b]){
    assert(!p.link.active);
    assert.equal(p.entries('closed').length,1);
    assert.match(p.entries('closed')[0][1],/non risponde/);
   }
   shut();
  }
  {
   const {a,b,live,advance,flush,shut}=pair(online);
   await live();assert(b.link.setPaused(true));flush();
   for(let j=0;j<8;j++){advance(4000);flush()}
   assert(a.link.active&&b.link.active);
   assert(a.link.setPaused(false));flush();
   for(let j=0;j<12;j++){
    advance(3000);assert(a.link.sendFrame({tick:j}));assert(b.link.sendInput(controls(.2)));flush();
   }
   assert(a.link.playing&&b.link.playing);shut();
  }
  for(const on of [true,false]){
   const {a,b,live,advance,queue,flush,shut}=pair(online);
   await live();
   if(!on){assert(a.link.setPaused(true));flush()}
   assert(b.link.setPaused(on)&&b.link.setPaused(on));
   assert.equal(queue.length,1);queue.shift(); // no acknowledgement
   for(let j=0;j<5;j++){
    advance(4000);
    if(on){a.link.sendFrame({tick:j});b.link.sendInput(controls(.1))}
    flush();
   }
   assert(b.link.active);advance(2000);
   assert(!b.link.active&&b.entries('closed').length===1);shut();
  }
  {
   // Defeat can cross a request to pause in flight. A late control or
   // duplicate result must not close the room or replace the retry.
   const {a,b,live,queue,flush,advance,shut}=pair(online);
   await live();assert(b.link.setPaused(true));
   a.blocked=1;
   assert(a.link.end(false,outcome(1,false)));flush();
   advance(55);queue.push(queue[0]);flush();
   for(const p of [a,b]){
    assert.deepEqual(p.entries('finish'),[['finish',false,outcome(1,false)]]);
    assert(!p.entries('closed').length&&p.link.active);
    assert(p.link.next());
   }
   flush();await turn();flush();
   assert(a.link.playing&&b.link.playing);
   assert.equal(a.entries('load').length,2);assert.equal(b.entries('load').length,2);
   shut();
  }
 }
 if(process.argv.includes('--game'))await campaign();
 console.log('OK · paired LAN and online links, barrier, sequence, pause, replay, timeouts, malformed packets, backpressure and teardown');
})().catch(err=>{console.error(err);process.exitCode=1});

// --game exercises a full campaign in one room, including a defeat and retry.
// --lan switches the bridge. --from=7 --until=9 limits a run to the office.
// --sword gives the guest Skanderbeg. Add --sword-host for a pair of swords.
// Use real maps, actors, motion, combat, events and partner controls. Skip
// image loading and screen rendering.
async function campaign(){
 const src=path.resolve(__dirname,'../build_apk/assets');
 global.window=globalThis;
 const T=global.THREE=require(path.join(src,'three.js'));
 T.TextureLoader.prototype.load=()=>new T.Texture();
 const hostSword=process.argv.includes('--sword-host'),guestSword=process.argv.includes('--sword');
 const extra=hostSword||guestSword?['sword-pose','skanderbeg','sword-fx','sword-wave']:[];
 for(const name of ['roster','reload-rig','actor-data','parliament','worlds','arcade-fx','damage-look',
   'enemy-rigs',...extra,'actors','ragdoll','boss-encounters','combat','coop-replica','coop-game'])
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
 const first=Number(process.argv.find(arg=>arg.startsWith('--from='))?.slice(7)??1);
 const last=Number(process.argv.find(arg=>arg.startsWith('--until='))?.slice(8)??13);
 assert(Number.isInteger(first)&&Number.isInteger(last)&&first>=1&&last>=first&&last<=13);
 const looks=[heroes[hostSword?3:1],heroes[guestSword?3:2]];
 const {a,b,live,flush,advance,shut}=pair(!process.argv.includes('--lan'),looks[0].id,looks[1].id);
 for(const p of [a,b]){
  p.onLoad=info=>{
   p.game?.dispose();p.world?.dispose();
   const {level}=info;
   const kind=level<=3?'house':level<=6?'ship':level<=9?'office':'parliament';
   const scene=new T.Scene(),world=p.world=ArcWorld.create(kind,scene,{stage:level>=10?level-9:4});
   assert.equal(info.mateId,looks[1-p.side].id);
   const player=p.player={...world.spawn,heroBonus:looks[p.side].bonus,sword:!!looks[p.side].sword,vx:0,vz:0,vy:0,speed:0};
   p.game=UTCoopGame.create({...info,scene,player,world,link:p.link,mateLook:heroes.find(h=>h.id===info.mateId),
    effect(){},onChange(){},playZombieVoice:()=>true,onFinish:(won,s)=>p.link.end(won,s)});
   assert(p.game.prepareStage());
  };
 }
 function step(j){
  const yaw=Math.sin(j*.031)*3.14,pitch=Math.cos(j*.021)*.72;
  // Exercise several real 60 Hz render frames per packet before running
  // the remaining simulation at the network tick rate (20 Hz).
  const dt=j<120?1/60:.05;
  const input=j<90?{x:Math.cos(j*.026),y:Math.sin(j*.09),roll:j===9,sprint:j%79<27,fire:j%12===0}:{x:0,y:0};
  // Hold through the fourth strike in every map, after the shared pause.
  const combo=j>=120&&j<202;
  b.game.guestStep(dt,{...input,fire:guestSword&&combo||input.fire},yaw,pitch,{x:4,y:1,z:0});flush();
  const p=a.player,g=a.game;
  const {vx,vz,rollYaw,rolling}=g.movePlayer(dt,input,yaw);
  a.world.update(dt,[p,g.partner,...g.actors()]);g.hostStep(dt,yaw,pitch);
  const next=a.world.lift?.hostRiding?p:a.world.move(p,vx*dt,vz*dt,.28,true);
  p.vx=rolling?0:(next.x-p.x)/dt;p.vz=rolling?0:(next.z-p.z)/dt;
  Object.assign(p,next,{yaw:rolling?rollYaw:yaw,speed:Math.hypot(p.vx,p.vz)});
  p.currentFloorIndex=a.world.floorIndexAt(p.y);
  if(p.sword&&(input.fire||combo)&&g.canFire())g.fire(p,{x:Math.sin(yaw),y:0,z:Math.cos(yaw)});
  g.update(dt);advance(dt*1000);flush();
  for(const endpoint of [a,b])if(!endpoint.link.active)
   assert.fail('L'+g.state().level+' tick '+j+' side '+endpoint.side+' '+endpoint.entries('closed').at(-1));
 }
 function play(level){
  const g=a.game.simulation,w=a.world,prop=level===1&&w._props.find(p=>p.kind==='table');
  assert.equal(g.level,level);assert.equal(g.total,quota[level-1]);
  assert.equal(b.game.state().level,level);assert.equal(b.game.state().total,g.total);
  const hit={at:new T.Vector3(),normal:new T.Vector3(0,0,-1),direction:new T.Vector3(0,0,1),zone:'torso'};
  const kill=e=>{hit.at.set(e.p.x,e.p.y+1,e.p.z);g._damage(e,e.hp,hit,'pistol')};
  const moveBoth=pos=>{Object.assign(a.player,pos);Object.assign(a.game.partner,pos)};
  let bossTicks=0,liftTicks=0,exitTicks=0,changed=false;
  const seen=new Set(),bosses=new Set();
  for(let i=0;i<3200&&a.link.playing;i++){
   if(i===90){
    b.link.setPaused(true);flush();assert(a.link.paused&&b.link.paused);
    a.link.setPaused(false);flush();assert(!a.link.paused&&!b.link.paused);
   }
   if(i===95&&prop)w.breakProp(prop.id);
   if(i===150&&level>1&&!b.player.sword){
    const id=b.game.state().weapons[1];
    assert(id&&b.game.equip(id));changed=id;
   }
   step(i);
   if(!a.link.playing)break;
   if(i===155&&changed)assert.equal(b.game.state().weapon,changed);
   const remote=b.game.state();
   for(const phone of [a,b])if(phone.player.sword){
    const status=phone.game.state();assert.equal(status.weapon,'sword');
    assert.deepEqual(status.weapons,['sword']);assert(!phone.game.equip('pistol'));
   }
   for(const id of [remote.bossId,remote.rivalId])if(id)bosses.add(id);
   if(remote.bossPhase===2)seen.add('second phase');
   if(remote.waitingMate)seen.add('waiting');
   if(remote.exitRequired)seen.add('exit');
   // Skip waiting for aim or travel. The real host still resolves each hit,
   // transformation, wave, door, lift trip, boss transition and shared exit.
   for(const e of g._npcs){
    if(e.isElite)seen.add('elite');
    if(e.hp>0&&!e.isBoss&&(!e.elite||e.isElite))kill(e);
   }
   const lift=w.lift;
   if(lift?.phase==='open'){
    const stop=lift.stops[lift.floor];
    if(lift.floor<lift.top){
     Object.assign(a.game.partner,stop.entry);
     if(liftTicks++>=5)Object.assign(a.player,stop.entry);
    }else if(!lift.armed){moveBoth(stop.call);liftTicks=0}
   }else if(!lift&&w.sectorGate?.open&&!seen.has('crossed')){
    moveBoth(w.sectorGate.targets[0]);seen.add('crossed');
   }
   if(g.liveBoss&&!g.liveBoss.falling&&++bossTicks%35===0)kill(g.liveBoss);
   if(remote.exitRequired){
    Object.assign(a.game.partner,w.exit);
    if(exitTicks++>=5)Object.assign(a.player,w.exit);
   }
  }
  assert(!a.link.playing,'level '+level+' stalled at '+JSON.stringify(g.state()));
  if(prop)assert(b.world._props[prop.id-1].destroyed);
  if(level<=6)assert(b.world.sectorGate.open);
  if(w.lift){
   assert(seen.has('waiting'));assert.equal(b.world.activeStage,w.lift.stops.length-1);
  }
  assert.equal(seen.has('elite'),[2,3,5,6,8,9,11,12].includes(level));
  assert.equal(seen.has('second phase'),level===6);
  assert.equal(seen.has('exit'),[3,6,9,13].includes(level));
  assert.equal(bosses.size,level===13?2:1);
  assert.deepEqual(a.entries('finish'),b.entries('finish'));
  assert.equal(a.entries('finish').length,1);
  const [,won,stats]=a.entries('finish')[0];assert(won&&stats.level===level&&stats.kills===g.total);
  const frames=b.entries('frame').length,controls=a.entries('input');
  assert(frames>100&&Math.abs(controls.length-frames)<=1&&controls.every(([,p])=>p.length===17));
  if(hostSword||guestSword){
   const launches=new Set();
   for(const [,frame] of b.entries('frame'))for(const event of frame.entities.e){
    if(event[1]===16)launches.add(event[2]);
   }
   assert.equal(launches.has(0),hostSword);assert.equal(launches.has(1),guestSword);
  }
  const largest=Math.max(...a.sent.map(t=>Buffer.byteLength(t)));
  assert(largest<=131072);
  console.log('OK · paired',w.kind,level,'kills',stats.kills,'frames',frames,'largest packet',largest);
  // Drop recorded packets before allocating the next pair of scenes.
  for(const p of [a,b])p.log.length=p.sent.length=0;
 }
 try{
  await live(first);
  for(let level=first;level<=last;level++){
   if(level>first)await next(true);
   if(level===first){
    for(let i=0;i<30;i++)step(i);
    a.player.hp=a.game.partner.hp=0;step(30);
    assert.deepEqual(a.entries('finish'),b.entries('finish'));
    assert.equal(b.entries('finish')[0][1],false);
    for(const p of [a,b])p.log.length=p.sent.length=0;
    await next(false);
    assert.equal(a.player.hp,100);assert.equal(b.player.hp,100);
   }
   play(level);
  }
  assert.equal(a.calls.length,1);assert.equal(b.calls.length,1);
  if(last===13)assert(!a.link.next()&&!b.link.next());
 }finally{
  shut();for(const p of [a,b]){p.game?.dispose();p.world?.dispose()}
 }
 async function next(won){
  assert(a.link.next()&&b.link.next());flush();await turn();flush();
  for(const p of [a,b]){
   assert(p.link.playing);assert.equal(p.entries('load')[0][1].continuing,won);
  }
 }
}
