/* node tests/coop_resume.cjs (Node 22+). Resume v2 and protocol UT/2.0/5.
 * Part 1: two coop-link instances on a deterministic FIFO (LAN-like) bridge:
 *   hello with mode and kit, 16/17-number inputs, open world result, local suspension.
 * Part 2: the real Python relay on loopback behind two TCP proxies that can
 *   cut or freeze one phone's connection mid-game. The phones share a virtual
 *   clock, so minutes of play take seconds while sockets stay real. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const net=require('node:net');
const vm=require('node:vm');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:sleep}=require('node:timers/promises');
const root=path.resolve(__dirname,'..');
// RELAY_CMD="node relay-cf/test/dev.cjs" runs this test against the Cloudflare
// relay instead of Python (docs/V2_0.md §1.4). PORT=0 and HOST are always set.
function relayCommand(){
 const parts=(process.env.RELAY_CMD||'').trim().split(/\s+/).filter(Boolean);
 if(!parts.length)return [process.platform==='win32'?'python':'python3',['-u','relay/server.py']];
 if(parts.some(p=>p.includes('relay-cf'))&&!fs.existsSync(path.join(root,'relay-cf','node_modules')))throw Error('Esegui npm ci in relay-cf');
 return [parts[0]==='node'?process.execPath:parts[0],parts.slice(1)];
}
const read=name=>fs.readFileSync(path.join(root,'build_apk/assets',name),'utf8');
const LINK=read('coop-link.js'),RELAY=read('coop-relay.js');
const endpoint='wss://relay.example/room';
const clean=v=>JSON.parse(JSON.stringify(v));
const input=(x=0,parry=0,dash=0,charge=0)=>[x,0,.25,0,1,0,0,0,0,0,1,4,0,parry,dash,charge];
const coopStats=(level,won)=>({kills:won?[14,22,26,31,34,36,38,41,43,46,48,50,54][level-1]:1,score:0,level,mode:'coop'});

// A virtual clock shared by every phone in one scenario.
function clockwork(){
 let now=0,id=0;
 const jobs=new Map();
 const later=(fn,ms,period=0)=>{jobs.set(++id,{fn,at:now+Math.max(0,+ms||0),period});return id};
 return {
  jobs,get now(){return now},
  timers:{setTimeout:(fn,ms)=>later(fn,ms),setInterval:(fn,ms)=>later(fn,ms,ms),
   clearTimeout:k=>jobs.delete(k),clearInterval:k=>jobs.delete(k)},
  advance(ms){
   const end=now+ms;
   for(;;){
    let best=null,key;
    for(const [k,job] of jobs)if(job.at<=end&&(!best||job.at<best.at)){best=job;key=k}
    if(!best)break;
    now=best.at;
    if(best.period)best.at+=best.period;else jobs.delete(key);
    best.fn();
   }
   now=end;
  }
 };
}
function recorder(p){
 Object.assign(p,{log:[],inputs:[],frames:[],pauses:[],suspends:[],results:[],errors:[],begun:0,setup:null});
 return {
  status(kind,data){p.log.push([kind,clean(data??null)])},
  async load(info){p.setup=clean(info);p.loads=(p.loads||0)+1;return true},
  begin(){p.begun++},
  input(a){p.inputs.push(clean(a))},
  frame(f){p.frames.push(clean(f))},
  pause(on){p.pauses.push(on)},
  suspend(on){p.suspends.push(on)},
  finish(won,stats){p.results.push([won,clean(stats)])},
  closed(msg){p.errors.push(msg)}
 };
}
const turn=()=>new Promise(resolve=>setImmediate(resolve));

/* ---------- Part 1: deterministic bridge ---------- */
function lanPair(){
 const clock=clockwork(),queue=[],peers=[];
 function phone(side){
  const p={side,sent:[],calls:[],mute:false};
  const transport={
   host(){p.calls.push('host')},join(ip,code){p.calls.push([ip,code])},close(){p.calls.push('close')},
   send(text){p.sent.push(text);if(!p.mute)queue.push([1-side,text]);return true}
  };
  const ctx={window:{performance:{now:()=>clock.now},crypto:{getRandomValues:b=>{b[0]=99+side}},TurnoLAN:transport},...clock.timers};
  vm.runInNewContext(LINK,ctx);
  p.api=ctx.window.UTCoop;p.link=p.api.create(recorder(p));p.transport=transport;
  p.entries=k=>p.log.filter(r=>r[0]===k);
  return p;
 }
 const a=phone(0),b=phone(1);peers.push(a,b);
 function flush(){
  for(let n=0;queue.length;n++){assert(n<512);const [to,text]=queue.shift();peers[to].api.receive('data',text)}
 }
 async function live(level=1,mode='levels'){
  assert(a.link.host('salo',a.transport,level,mode));
  a.api.receive('waiting',JSON.stringify({ip:'192.168.1.4',code:'12345678'}));
  assert(b.link.join('192.168.1.4','12345678','edo',b.transport));
  a.api.receive('connected','host');b.api.receive('connected','guest');
  flush();await turn();flush();await turn();flush();
  assert(a.link.playing&&b.link.playing,'begin');
 }
 const shut=()=>{a.link.leave();b.link.leave();assert.equal(clock.jobs.size,0,'no leaked timers')};
 return {a,b,clock,queue,flush,live,shut};
}
async function deterministic(){
 // Hello carries the mode. Open world ignores the level and ends the room on a win.
 {
  const {a,b,flush,live,shut}=lanPair();
  await live(9,'open');
  for(const p of [a,b]){
   assert.equal(p.setup.mode,'open');assert.equal(p.setup.level,1);assert.equal(p.link.mode,'open');
   assert.deepEqual(p.entries('connected')[0][1],{level:1,host:p===a,mode:'open'});
  }
  const hello=JSON.parse(a.sent[0]);
  // 2.0 hello: a fourth element, the kit [GAME, tier, dmg, hp, spd, look] (neutral without UTUpgrades).
  assert.deepEqual(hello[2],['UT/2.0/5','salo',[1,hello[2][2][1],'open'],[5,0,0,0,0,[0,0,0,0,0]]]);
  // Inputs: 16 numbers with parry / dash bits and the Iaido charge; 2.0 adds an
  // optional 17th (bit0 Lame, bit1 Furia), so only 0..3 is accepted there.
  for(const bad of [input(0,2),input(0,0,-1),input(0,0,0,1.6),input().slice(0,15),[...input(),4],[...input(),.5],[...input(),0,0]])
   assert(!b.link.sendInput(bad));
  assert(b.link.sendInput(input(.5,1,0,1.5)));flush();
  assert.deepEqual(a.inputs,[input(.5,1,0,1.5)]);
  const forged=JSON.stringify(['input',900,input(0,0,0,9),1]);
  a.api.receive('data',forged);assert(!a.link.active);assert.equal(a.errors.length,1);
  shut();
 }
 for(const [won,stats,ok] of [
  [false,{kills:40,wave:3,seconds:312.5,mode:'open'},true],
  [true,{won:true,kills:327,wave:6,seconds:1500,mode:'open'},true],
  [true,{kills:300,wave:5,seconds:900,mode:'open'},false],
  [false,{won:true,kills:3,wave:1,seconds:10,mode:'open'},false],
  [false,{kills:3,wave:1,seconds:10,mode:'open',extra:1},false],
  [false,{kills:3,wave:7,seconds:10,mode:'open'},false],
  [false,{kills:3,score:0,level:1,mode:'coop'},false]
 ]){
  const {a,b,flush,live,shut}=lanPair();
  await live(1,'open');
  assert.equal(a.link.end(won,stats),ok,JSON.stringify(stats));flush();
  if(ok){
   assert.deepEqual(b.results,[[won,stats]]);
   // A win closes the open world; a defeat offers a retry in the same room.
   assert.equal(b.link.next(),!won);
   if(!won){assert(a.link.next());flush();await turn();flush();assert(a.link.playing&&b.link.playing);assert.equal(b.setup.level,1)}
  }
  shut();
 }
 for(const mode of ['arcade',null,1]){
  const {a,shut}=lanPair();
  assert(!a.link.host('edo',a.transport,1,mode));assert.match(a.errors[0],/modalità/);shut();
 }
 // LAN silence: both phones suspend locally, keep pinging and recover when
 // packets flow again, with no replay. Only the resume window closes the room.
 {
  const {a,b,clock,queue,flush,live,shut}=lanPair();
  await live();
  a.mute=b.mute=true;
  clock.advance(7000);
  for(const p of [a,b]){
   assert(p.link.suspended&&p.link.active);assert.deepEqual(p.suspends,[true]);
   assert.equal(p.entries('reconnecting')[0][1].seconds,90);
  }
  assert(!a.link.sendFrame({x:1})&&!b.link.sendInput(input()));
  assert(a.link.setPaused(true)); // queued, delivered after recovery
  clock.advance(30000);
  assert(a.entries('reconnecting').at(-1)[1].seconds<=61);
  a.mute=b.mute=false;queue.length=0;
  clock.advance(2000);flush();
  for(const p of [a,b]){
   assert(!p.link.suspended&&p.link.active);assert.deepEqual(p.suspends,[true,false]);
   assert.equal(p.entries('resumed').length,1);
  }
  assert.deepEqual(b.pauses,[true]);assert(a.link.setPaused(false));flush();
  assert.deepEqual(b.pauses,[true,false]);
  assert(a.link.sendFrame({x:2})&&b.link.sendInput(input()));flush();
  assert.deepEqual(b.frames,[{x:2}]);
  a.mute=b.mute=true;clock.advance(110000);
  for(const p of [a,b]){assert(!p.link.active);assert.match(p.errors[0],/persa/)}
  shut();
 }
 // Transport suspension (relay): unacknowledged controls are replayed once
 // after 'resumed'; duplicates are recognised by their reliable number.
 {
  const {a,b,clock,queue,flush,live,shut}=lanPair();
  await live();
  assert(a.link.setPaused(true));queue.length=0; // lost with the socket
  for(const p of [a,b])p.api.receive('suspended','');
  for(const p of [a,b])assert(p.link.suspended);
  clock.advance(40000);flush(); // no data can lift a transport suspension
  assert(a.link.suspended&&!b.pauses.length);
  assert(a.link.end(false,coopStats(1,false)));queue.length=0;
  for(const p of [a,b])p.api.receive('resumed','');
  // Deliver to the guest only: its acknowledgement is lost with the next drop.
  for(let i=0;i<queue.length;)if(queue[i][0]===1)b.api.receive('data',queue.splice(i,1)[0][1]);else i++;
  assert.deepEqual(b.pauses,[true]);assert.deepEqual(b.results,[[false,coopStats(1,false)]]);
  queue.length=0;
  // A second replay of the same controls changes nothing.
  for(const p of [a,b])p.api.receive('suspended','');
  for(const p of [a,b])p.api.receive('resumed','');
  flush();
  assert.deepEqual(b.pauses,[true]);assert.equal(b.results.length,1);
  assert(!a.errors.length&&!b.errors.length);
  shut();
 }
 // A phone frozen in the background during an acknowledged pause is not a
 // loss: the healthy phone keeps its socket, and a transport loss in the
 // pause gets the long window (OPEN_WORLD.md §6: a pause never closes the room).
 {
  const {a,b,clock,queue,flush,live,shut}=lanPair();
  await live();
  assert(a.link.setPaused(true));flush();
  assert.deepEqual(b.pauses,[true]);
  b.mute=true;
  clock.advance(60000);queue.length=0;
  assert(!a.link.suspended&&a.link.active,'pausa: il telefono sano ha sospettato una perdita');
  a.api.receive('suspended','');
  assert(a.link.suspended);assert(a.entries('reconnecting').at(-1)[1].seconds>500);
  clock.advance(200000);assert(a.link.active,'pausa: stanza chiusa prima della finestra lunga');
  a.api.receive('resumed','');queue.length=0;
  assert(!a.link.suspended);
  // Resuming play restores the normal suspicion against the still-frozen guest.
  assert(a.link.setPaused(false));queue.length=0;
  clock.advance(3000);assert(!a.link.suspended);
  clock.advance(4500);assert(a.link.suspended,'dopo la pausa il silenzio torna a contare');
  assert.equal(a.entries('reconnecting').at(-1)[1].seconds,90);
  shut();
 }
 // A pause the guest never acknowledged does not stretch anything.
 {
  const {a,b,clock,queue,live,shut}=lanPair();
  await live();
  b.mute=true;a.mute=true;
  assert(a.link.setPaused(true));queue.length=0;
  clock.advance(7000);
  assert(a.link.suspended);assert.equal(a.entries('reconnecting').at(-1)[1].seconds,90);
  shut();
 }
 console.log('OK · hello with mode, 16-number inputs, open world result, LAN suspension, replay of unacknowledged controls, frozen phone in a pause');
 await scriptedRelay();
}
// The relay client on a scripted socket: tickets, backoff 0.5 → 4 s, resume
// request, sync answer, retryable refusals, suspicion, budget and leave.
function scripted(){
 const clock=clockwork(),sockets=[],p={sockets,clock};
 class WebSocket{
  constructor(url){assert.equal(url,endpoint);this.at=clock.now;this.sent=[];this.readyState=0;this.bufferedAmount=0;sockets.push(this)}
  open(){this.readyState=1;this.onopen()}
  message(obj){this.onmessage({data:typeof obj==='string'?obj:JSON.stringify(obj)})}
  send(text){this.sent.push(text)}
  close(){this.readyState=3}
 }
 const ctx=vm.createContext({WebSocket,performance:{now:()=>clock.now},TurnoLAN:{relayUrl:()=>endpoint},...clock.timers});
 ctx.window=ctx;
 vm.runInContext(LINK,ctx);vm.runInContext(RELAY,ctx);
 p.relay=ctx.UTRelay;p.link=ctx.UTCoop.create(recorder(p));
 p.entries=k=>p.log.filter(r=>r[0]===k);
 return p;
}
const ticket='ab'.repeat(32),code='00004201';
async function paired(){
 const p=scripted();
 assert(p.link.join('',code,'edo',p.relay));
 const ws=p.sockets[0];ws.open();
 assert.deepEqual(JSON.parse(ws.sent[0]),{action:'join',version:1,code});
 ws.message({event:'connected',role:'guest'});
 assert.deepEqual(JSON.parse(ws.sent[1]),['hello',1,['UT/2.0/5','edo',null,[5,0,0,0,0,[0,0,0,0,0]]]]);
 assert(!p.relay.resumable);
 ws.message({event:'ticket',ticket});assert(p.relay.resumable);
 ws.message('["hello",1,["UT/2.0/5","salo",[4,77,"levels"],[5,0,0,0,0,[0,0,0,0,0]]]]');
 await turn();
 assert.equal(p.setup.level,4);assert.equal(p.setup.mode,'levels');
 assert.equal(JSON.parse(ws.sent.at(-1))[0],'ready');
 return p;
}
async function scriptedRelay(){
 {
  const p=await paired(),{sockets,clock}=p;
  sockets[0].onclose();
  assert.deepEqual(p.suspends,[true]);assert(p.relay.suspended&&p.link.suspended);
  clock.advance(499);assert.equal(sockets.length,1);clock.advance(1);
  for(const delay of [1000,2000,4000,4000]){sockets.at(-1).onclose();clock.advance(delay)}
  assert.deepEqual(sockets.map(s=>s.at),[0,500,1500,3500,7500,11500]);
  const ws=sockets.at(-1);assert.equal(ws.at,11500);ws.open();
  assert.deepEqual(JSON.parse(ws.sent[0]),{action:'resume',version:2,code,role:'guest',ticket});
  // A rate limit may clear inside the window: keep trying.
  ws.message({event:'error',message:'Troppi tentativi. Riprova tra un minuto.',retry:true});
  clock.advance(4000);
  const next=sockets.at(-1);assert.equal(next.at,15500);next.open();
  next.message({event:'reconnecting',ms:70000});
  next.message({event:'sync',id:3,ms:70000});
  assert.deepEqual(JSON.parse(next.sent.at(-1)),{action:'sync',id:3});
  assert(!p.relay.send('["x"]'));
  next.message({event:'resumed'});
  assert.deepEqual(p.suspends,[true,false]);assert(!p.relay.suspended);
  // The hello and the unconfirmed 'ready' are replayed on the new socket.
  const replay=next.sent.slice(2).map(t=>JSON.parse(t));
  assert.deepEqual(replay.map(m=>m[0]),['hello','ready','ping']);
  assert.equal(replay[1][4],1);
  next.message('["ready",2,null,1,1]');next.message('["go",3,null,1,2]');
  assert(p.link.playing&&p.begun===1);
  const ack=JSON.parse(next.sent.at(-1)); // immediate cumulative acknowledgement
  assert.deepEqual([ack[0],ack[2],ack.length],['ping',2,4]);
  // Silence: coop-link suspects the loss and the relay replaces the socket.
  clock.advance(7000);
  assert(p.link.suspended);assert.equal(next.readyState,3);
  clock.advance(500);assert.equal(sockets.at(-1).at,22500); // heartbeat at 22 s, then 0.5 s
  // Nobody answers for the rest of the window: the room is lost.
  for(let i=0;i<40&&!p.errors.length;i++){clock.advance(4000);sockets.at(-1).onclose?.()}
  assert.equal(p.errors.length,1);assert.match(p.errors[0],/Rientro non riuscito/);
  assert.equal(clock.jobs.size,0);
 }
 {
  const p=await paired(),{sockets,clock}=p;
  sockets[0].onclose();clock.advance(500);
  const ws=sockets.at(-1);ws.open();
  ws.message({event:'error',message:'Rientro non disponibile. Crea una nuova stanza.'});
  assert.deepEqual(p.errors,['Rientro non disponibile. Crea una nuova stanza.']);
  assert.equal(clock.jobs.size,0);
 }
 {
  // A paused room: the relay announces its 10-minute reservation and the
  // client's own budget follows it instead of failing after 90 s.
  const p=await paired(),{sockets,clock}=p;
  const first=sockets[0];
  first.message('["ready",2,null,1,1]');first.message('["go",3,null,1,2]');
  // A congested uplink refuses 20 Hz samples long before controls.
  first.bufferedAmount=20000;
  assert(!p.relay.canSend()&&!p.relay.send('["input",9,[0],1]')&&!p.relay.send('["frame",9,{},1]'));
  assert(p.relay.send('["askPause",9,true,1,2]'));
  first.bufferedAmount=0;assert(p.relay.canSend());
  first.message('["pause",4,true,1,3]');
  assert(p.link.playing&&p.link.paused);
  first.onclose();clock.advance(500);
  const ws=sockets.at(-1);ws.open();
  ws.message({event:'reconnecting',ms:590000});
  clock.advance(200000);assert.equal(p.errors.length,0,'budget di 90 s durante la pausa');
  clock.advance(400000);assert.match(p.errors[0]||'',/Rientro non riuscito/);
  assert.equal(clock.jobs.size,0);
 }
 {
  // Leaving on purpose tells the relay, so the partner is not kept waiting.
  const p=await paired(),ws=p.sockets[0];
  p.link.leave();
  assert.equal(ws.sent.at(-1),'{"action":"leave"}');assert.equal(ws.readyState,3);
  assert.equal(p.clock.jobs.size,0);
 }
 {
  // Before tickets exist a lost socket ends the room as before.
  const p=scripted();
  assert(p.link.join('',code,'edo',p.relay));
  const ws=p.sockets[0];ws.open();ws.message({event:'connected',role:'guest'});
  ws.onclose();
  assert.equal(p.errors.length,1);assert.equal(p.sockets.length,1);
 }
 console.log('OK · relay client: tickets, backoff 0.5 → 4 s, resume request, sync, retryable refusal, suspicion, 90 s budget, leave');
}

/* ---------- Part 2: real relay ---------- */
let server,port,stderr='';
const sockets=new Set(),proxies=[];
async function boot(){
 server=spawn(...relayCommand(),
  {cwd:root,env:{...process.env,PORT:'0',HOST:'127.0.0.1'},stdio:['ignore','pipe','pipe']});
 let startup='';
 server.stderr.on('data',d=>{stderr=(stderr+d).slice(-600)});
 server.stdout.on('data',d=>{
  startup=(startup+d).slice(-400);
  const m=startup.match(/Relay pronto sulla porta (\d+)\r?\n/);if(m&&!port)port=Number(m[1]);
 });
 const limit=Date.now()+8000;
 while(!port){
  if(server.exitCode!==null)throw Error('Relay stopped · '+stderr);
  if(Date.now()>limit)throw Error('Relay startup · '+stderr);
  await sleep(20);
 }
}
// One TCP proxy per phone: kill() resets its connections, freeze() silences
// them without closing (a half-open socket). New connections always work.
async function proxy(){
 const live=new Set();
 const srv=net.createServer(client=>{
  const pair={client,upstream:net.connect(port,'127.0.0.1'),frozen:false};
  live.add(pair);
  const drop=()=>{live.delete(pair);client.destroy();pair.upstream.destroy()};
  client.on('data',d=>{if(!pair.frozen)pair.upstream.write(d)});
  pair.upstream.on('data',d=>{if(!pair.frozen)client.write(d)});
  for(const s of [client,pair.upstream]){s.on('error',()=>{});s.on('close',drop)}
 });
 srv.listen(0,'127.0.0.1');await once(srv,'listening');
 const p={port:srv.address().port,
  kill(){for(const pair of [...live]){pair.client.resetAndDestroy();pair.upstream.resetAndDestroy()}},
  freeze(){for(const pair of live)pair.frozen=true},
  close(){p.kill();srv.close()}};
 proxies.push(p);return p;
}
function relayPhone(clock,via,side){
 const p={side};
 function WebSocket(url){
  assert.equal(String(url),endpoint);
  const socket=new globalThis.WebSocket('ws://127.0.0.1:'+via.port+'/room');
  sockets.add(socket);socket.addEventListener('close',()=>sockets.delete(socket),{once:true});
  return socket;
 }
 Object.setPrototypeOf(WebSocket,globalThis.WebSocket);
 const env={TurnoLAN:{relayUrl:()=>endpoint},WebSocket,URL,console,performance:{now:()=>clock.now},
  ...clock.timers,crypto:globalThis.crypto,TextEncoder,TextDecoder};
 env.window=env;
 const ctx=vm.createContext(env);
 vm.runInContext(LINK,ctx,{filename:'coop-link.js'});
 vm.runInContext(RELAY,ctx,{filename:'coop-relay.js'});
 p.relay=ctx.UTRelay;p.link=ctx.UTCoop.create(recorder(p));
 p.entries=k=>p.log.filter(r=>r[0]===k);
 return p;
}
// Let sockets work in real time while the virtual clock advances `step` ms
// per slice. Fails fast on any unexpected closure.
async function drive(clock,peers,until,label,{step=20,slice=8,limit=20000,each}={}){
 const end=Date.now()+limit;
 while(!until()){
  for(const p of peers)if(p.errors.length)assert.fail(label+' · side '+p.side+' closed: '+p.errors[0]);
  if(server.exitCode!==null)assert.fail('relay stopped · '+stderr);
  if(Date.now()>end)assert.fail('timeout · '+label);
  await sleep(slice);
  clock.advance(step);
  each?.();
 }
}
async function online(){
 await boot();
 const clock=clockwork(),pa=await proxy(),pb=await proxy();
 const a=relayPhone(clock,pa,0),b=relayPhone(clock,pb,1),peers=[a,b];
 try{
  assert(a.link.host('salo',a.relay,1));
  await drive(clock,peers,()=>a.entries('waiting').length,'room code');
  const code=a.entries('waiting')[0][1].code;
  assert(b.link.join('',code,'aaron',b.relay));
  await drive(clock,peers,()=>a.begun&&b.begun,'ready barrier');
  await drive(clock,peers,()=>a.relay.resumable&&b.relay.resumable,'tickets');
  let tick=0;
  const play=()=>{tick++;a.link.sendFrame({t:tick});b.link.sendInput(input(tick%2,tick%3===0?1:0,0,.5))};
  await drive(clock,peers,()=>a.inputs.length>=20&&b.frames.length>=20,'game traffic',{step:50,slice:20,each:play});
  assert.deepEqual(a.inputs.at(-1).length,16);

  // 1. The guest's TCP connection is cut while a control is in flight.
  assert(a.link.setPaused(true));pb.kill();
  await drive(clock,peers,()=>a.link.suspended&&b.link.suspended,'both suspended');
  for(const p of peers)assert.deepEqual(p.suspends,[true]);
  assert.equal(b.entries('reconnecting')[0][1].seconds,90);
  // Shared pause during the outage: no samples leave either phone.
  assert(!a.link.sendFrame({t:-1})&&!b.link.sendInput(input()));
  assert(a.link.setPaused(false)); // queued while the relay holds the barrier
  await drive(clock,peers,()=>!a.link.suspended&&!b.link.suspended,'resumed');
  for(const p of peers){assert.deepEqual(p.suspends,[true,false]);assert.equal(p.entries('resumed').length,1)}
  await drive(clock,peers,()=>b.pauses.length===2,'replayed controls');
  assert.deepEqual(b.pauses,[true,false]);assert.deepEqual(a.pauses,[true,false]);
  let frames=b.frames.length;
  await drive(clock,peers,()=>b.frames.length>frames+10,'traffic after resume',{step:50,slice:20,each:play});

  // 2. The host's socket goes silent without closing (half-open). Both
  // phones suspect the loss after 6 s and the tickets restore the seats.
  pa.freeze();
  await drive(clock,peers,()=>a.link.suspended&&b.link.suspended,'silence suspected',{step:200,slice:10});
  await drive(clock,peers,()=>!a.link.suspended&&!b.link.suspended,'half-open resumed',{step:50,slice:10});
  for(const p of peers){assert.equal(p.entries('resumed').length,2);assert.deepEqual(p.suspends,[true,false,true,false])}
  frames=b.frames.length;
  await drive(clock,peers,()=>b.frames.length>frames+10,'traffic after half-open',{step:50,slice:20,each:play});
  assert.equal(b.pauses.length,2);

  // 3. The result crosses a cut connection: delivered exactly once.
  pb.kill();assert(a.link.end(false,coopStats(1,false)));
  await drive(clock,peers,()=>b.results.length&&!a.link.suspended&&!b.link.suspended,'result after resume');
  const settled=clock.now;
  await drive(clock,peers,()=>clock.now-settled>=4000,'settle',{step:100,slice:10});
  assert.deepEqual(b.results,a.results);assert.equal(b.results.length,1);
  assert(b.link.next()&&a.link.next());
  await drive(clock,peers,()=>a.begun===2&&b.begun===2,'retry after resume');

  // 4. A deliberate exit ends the room at once for the partner.
  b.link.leave();
  await drive(clock,[a],()=>a.errors.length,'partner left',{step:100});
  assert.match(a.errors[0],/lasciato/);assert(!a.link.active);
  console.log('OK · real relay: cut socket, half-open socket, suspended → resumed, controls replayed once, result after resume, leave');
 }finally{a.link.leave();b.link.leave()}

 // 5. Twenty simulated minutes in open world mode: a frame and an input per
 // virtual second, pings every 2 s, a 3-minute shared pause, frequent
 // controls. Nothing may close, suspend or grow without bound.
 const c=relayPhone(clock,pa,2),d=relayPhone(clock,pb,3),pair=[c,d];
 try{
  assert(c.link.host('skanderbeg',c.relay,1,'open'));
  await drive(clock,pair,()=>c.entries('waiting').length,'open room');
  assert(d.link.join('',c.entries('waiting')[0][1].code,'edo',d.relay));
  await drive(clock,pair,()=>c.begun&&d.begun,'open barrier');
  assert.equal(d.setup.mode,'open');
  const start=clock.now;let n=0;
  await drive(clock,pair,()=>clock.now-start>=20*60000,'long session',{step:1000,slice:30,limit:120000,each(){
   n++;
   const minute=Math.floor((clock.now-start)/60000);
   if(minute===5&&!c.link.paused)assert(d.link.setPaused(true));
   if(minute===8&&c.link.paused)assert(c.link.setPaused(false));
   if(!c.link.paused){c.link.sendFrame({t:n});d.link.sendInput(input(0,0,n%7===0?1:0,0))}
   for(const p of pair)assert(!p.link.suspended,'suspended at virtual '+(clock.now-start));
  }});
  for(const p of pair){
   assert(p.link.active&&p.link.playing&&!p.errors.length);
   assert.deepEqual(p.pauses,[true,false]);assert.deepEqual(p.suspends,[]);
  }
  assert(d.frames.length>900&&c.inputs.length>900);
  const result={kills:327,wave:6,seconds:1200,mode:'open'};
  assert(c.link.end(true,result));
  await drive(clock,pair,()=>d.results.length,'open result');
  assert.deepEqual(d.results,[[true,result]]);assert(!d.link.next()&&!c.link.next());
  console.log('OK · 20 simulated minutes in open world over the real relay: no timeout, no suspension, shared pause, final result');
 }finally{c.link.leave();d.link.leave()}
}

(async()=>{
 assert.equal(typeof globalThis.WebSocket,'function','Use Node 22 or later with native WebSocket support');
 try{
  await deterministic();
  await online();
 }finally{
  for(const ws of sockets)try{ws.close()}catch(_){}
  for(const p of proxies)p.close();
  if(server?.pid&&server.exitCode===null){
   const done=once(server,'exit');server.kill();
   const guard=setTimeout(()=>server.kill('SIGKILL'),1500);
   try{await done}finally{clearTimeout(guard)}
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1});
