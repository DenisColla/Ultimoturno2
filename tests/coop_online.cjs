/* node tests/coop_online.cjs (Node 22+). A real Python relay and two WebSocket
 * clients on loopback. Only the Android endpoint and the TLS hop are replaced. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:sleep}=require('node:timers/promises');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
// RELAY_CMD="node relay-cf/test/dev.cjs" runs this test against the Cloudflare
// relay instead of Python (docs/V2_0.md §1.4). PORT=0 and HOST are always set.
function relayCommand(){
 const parts=(process.env.RELAY_CMD||'').trim().split(/\s+/).filter(Boolean);
 if(!parts.length)return [process.platform==='win32'?'python':'python3',['-u','relay/server.py']];
 if(parts.some(p=>p.includes('relay-cf'))&&!fs.existsSync(path.join(root,'relay-cf','node_modules')))throw Error('Esegui npm ci in relay-cf');
 return [parts[0]==='node'?process.execPath:parts[0],parts.slice(1)];
}
const endpoint='wss://relay.example/room';
const WebSocketClient=globalThis.WebSocket;
const clean=v=>JSON.parse(JSON.stringify(v));
let server,port,stderr='',startup='',startupError;
const sockets=new Set();
async function until(predicate,description,timeout=5000){
 const untilTime=Date.now()+timeout;
 while(!predicate()){
  if(startupError)throw startupError;
  if(server&&(server.exitCode!==null||server.signalCode))throw Error('Relay stopped · '+stderr);
  if(Date.now()>untilTime)throw Error('Timeout · '+description+' '+stderr);
  await sleep(12);
 }
}
async function boot(){
 if(process.env.UT_TEST_RELAY_PORT){
  port=Number(process.env.UT_TEST_RELAY_PORT);
  assert(Number.isInteger(port)&&port>0&&port<65536);
 }else{
  server=spawn(...relayCommand(),{cwd:root,env:{...process.env,PORT:'0',HOST:'127.0.0.1'},
   stdio:['ignore','pipe','pipe']});
  server.on('error',e=>{startupError=e});
  server.stderr.on('data',data=>{stderr=(stderr+data).slice(-600)});
  server.stdout.on('data',data=>{
   if(port)return;
   startup=(startup+data).slice(-400);
   const report=startup.match(/Relay pronto sulla porta (\d+)\r?\n/);
   if(report)port=Number(report[1]);
  });
  await until(()=>port,'python relay startup');
 }
 const response=await fetch('http://127.0.0.1:'+port+'/healthz',{
  redirect:'error',signal:AbortSignal.timeout(3000)
 });
 assert.equal(response.status,200);assert.equal((await response.text()).trim(),'ok');
}
function phone(){
 const p={addresses:[],waiting:null,role:null,setup:null,begun:0,pauses:[],results:[],errors:[],inputs:[],frames:[]};
 // Test the production WSS selection before redirecting the transport to the
 // isolated relay. No public socket is opened.
 function WebSocket(url,protocols){
  assert.equal(String(url),endpoint);
  const local='ws://127.0.0.1:'+port+'/room';
  const socket=protocols===undefined?new WebSocketClient(local):new WebSocketClient(local,protocols);
  sockets.add(socket);socket.addEventListener('close',()=>sockets.delete(socket),{once:true});
  p.addresses.push(String(url));return socket;
 }
 Object.setPrototypeOf(WebSocket,WebSocketClient);
 const env={TurnoLAN:{relayUrl:()=>endpoint},WebSocket,URL,console,performance,
  setTimeout,clearTimeout,setInterval,clearInterval,crypto:globalThis.crypto,TextEncoder,TextDecoder};
 env.window=env;
 const ctx=vm.createContext(env);
 for(const file of ['coop-link.js','coop-relay.js']){
  const code=fs.readFileSync(path.join(root,'build_apk/assets',file),'utf8');
  vm.runInContext(code,ctx,{filename:file});
 }
 p.relay=ctx.UTRelay;assert(p.relay?.available());
 p.link=ctx.UTCoop.create({
  status(kind,data){
   if(kind==='waiting')p.waiting=clean(data);
   if(kind==='connected'){p.role=data.host?'host':'guest';p.stage=data.level}
   if(kind==='ready')p.vote=clean(data);
  },
  async load(meta){p.setup=clean(meta);if(!meta.host)await sleep(70)},
  begin(){p.begun++},
  input(a){p.inputs.push(clean(a))},
  frame(f){p.frames.push(clean(f))},
  pause(on){p.pauses.push(on)},
  finish(won,stats){p.results.push([won,clean(stats)])},
  closed(msg){p.errors.push(msg)}
 });
 return p;
}
async function connect(a,b,level=1,leader='salo',partner='aaron'){
 assert(a.link.host(leader,a.relay,level));
 await until(()=>a.waiting||a.errors.length,'waiting for room code');
 assert.deepEqual(a.errors,[]);
 const {online,code,ip}=a.waiting;
 assert.equal(online,true);assert.match(code,/^\d{8}$/);assert.equal(ip,'');
 assert(b.link.join('',code,partner,b.relay));
 await until(()=>a.begun&&b.begun||a.errors.length||b.errors.length,'handshake and ready barrier');
 assert.deepEqual([a.errors,b.errors],[[],[]]);
 assert.deepEqual([a.role,b.role,a.begun,b.begun],['host','guest',1,1]);
 assert(a.link.playing&&b.link.playing);
 assert(a.setup.host&&!b.setup.host);
 assert.deepEqual([a.stage,b.stage,a.setup.level,b.setup.level],[level,level,level,level]);
 assert(Number.isInteger(a.setup.seed)&&a.setup.seed===b.setup.seed);
 assert.deepEqual([a.setup.mateId,b.setup.mateId],[partner,leader]);
 assert.deepEqual([a.addresses,b.addresses],[[endpoint],[endpoint]]);
}
async function run(){
 assert.equal(typeof WebSocketClient,'function','Use Node 22 or later with native WebSocket support');
 const peers=[];
 try{
  await boot();
  const a=phone(),b=phone();peers.push(a,b);
  await connect(a,b);
  const inputs=[],frames=[];
  for(let i=0;i<6;i++){
   const input=[i/10,0,.25,0,1,0,0,0,0,0,1,4,0];
   const frame={s:[i,12],entities:{t:i+1,v:2,b:[1,3],a:Array(20).fill(Array(40).fill(100+i))}};
   inputs.push(input);frames.push(frame);
   assert(b.link.sendInput(input));assert(a.link.sendFrame(frame));
   await sleep(50);
  }
  await until(()=>a.inputs.length===6&&b.frames.length===6,'bidirectional exchange');
  assert.deepEqual(a.inputs,inputs);assert.deepEqual(b.frames,frames);
  assert(!a.frames.length&&!b.inputs.length);
  assert(b.link.setPaused(true));
  await until(()=>a.link.paused&&b.link.paused,'guest pause');
  assert(!b.link.sendInput(inputs[0])&&!a.link.sendFrame(frames[0]));
  assert(a.link.setPaused(false));
  await until(()=>!b.link.paused,'host resume');
  assert.deepEqual(a.pauses,[true,false]);assert.deepEqual(b.pauses,a.pauses);
  const stats={kills:14,score:0,level:1,mode:'coop'};
  assert(!b.link.end(true,stats));assert(a.link.end(true,stats));
  await until(()=>b.results.length,'shared result');
  assert.deepEqual(a.results,[[true,stats]]);assert.deepEqual(a.results,b.results);
  const players=[a,b];
  const quotas=[14,22,26,31,34,36,38,41,43,46,48,50,54];
  // Defeat, then retry aboard the ship. Keep the same two sockets throughout.
  const stages=[2,3,4,5,6,6,7,8,9,10,11,12,13];
  for(const [i,stage] of stages.entries()){
   const first=players[i%2],other=players[1-i%2],retry=stage===stages[i-1];
   const previous=a.setup.seed;
   assert(first.link.next()&&!first.link.next());
   await until(()=>other.vote?.peer&&!other.vote.local,'peer confirmation');
   assert(!first.link.playing&&!other.link.playing);
   assert(other.link.next());
   await until(()=>a.begun===i+2&&b.begun===i+2,'next ready barrier');
   assert(a.link.playing&&b.link.playing&&a.setup.seed===b.setup.seed&&a.setup.seed!==previous);
   for(const p of players){
    assert.equal(p.stage,stage);assert.equal(p.setup.level,stage);
    assert.equal(p.setup.continuing,!retry);assert.equal(p.addresses.length,1);
    assert(!p.errors.length);p.vote=null;
   }
   const won=stage!==stages[i+1];
   assert(a.link.end(won,{...stats,level:stage,kills:won?quotas[stage-1]:2}));
   await until(()=>b.results.length===i+2,'level '+stage+' result');
   assert.deepEqual(a.results,b.results);
  }
  assert(!a.link.next()&&!b.link.next());
  b.link.leave();await until(()=>!a.link.active,'room closed at end');
  assert(!a.errors.length&&!b.errors.length);
  const c=phone(),d=phone();peers.push(c,d);
  await connect(c,d,10,'skanderbeg','salo');
  const wave={entities:{v:2,l:10,t:1,f:[[0,-55,114,-525,0,275,1]],e:[[1,16,0,1,-55,114,-800]]}};
  assert(c.link.sendFrame(wave));
  await until(()=>d.frames.length===1,'sword wave over relay');
  assert.deepEqual(d.frames[0],wave);c.link.leave();
  await until(()=>d.errors.length,'partner leaves during play');
  assert.equal(d.errors.length,1);assert(!d.link.active&&!d.link.playing);
  const e=phone(),f=phone();peers.push(e,f);
  await connect(e,f,12,'edo','skanderbeg');
  assert(e.link.end(true,{...stats,level:12,kills:quotas[11]}));
  await until(()=>f.results.length,'penultimate level result');
  assert(f.link.next());
  await until(()=>e.vote?.peer,'ready at result');
  e.link.leave();
  await until(()=>f.errors.length,'partner leaves at result');
  assert(!f.link.active&&!f.link.next());
  console.log('OK · real loopback WebSockets, WSS endpoint selection, 13 levels in one room, retry, input, frames, pause, finish and disconnect');
 }finally{
  for(const p of peers)p.link.leave();
  for(const ws of sockets)ws.close();
  if(server&&server.pid&&server.exitCode===null&&!server.signalCode){
   const done=once(server,'exit');
   server.kill();
   const guard=setTimeout(()=>server.kill('SIGKILL'),1500);
   try{await done}finally{clearTimeout(guard)}
  }
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});
