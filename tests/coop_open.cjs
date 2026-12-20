/* node tests/coop_open.cjs (Node 22+). Mondo aperto in co-op su un relay Python
 * reale in loopback: hello con la modalità, due simulazioni sulla città vera,
 * fotogrammi validi con i giocatori a 300 m, interest culling (70 m, 40 attori,
 * 12 cadaveri), fotogrammi entro 6 KB, pausa condivisa e fine partita
 * (docs/OPEN_WORLD.md §1, §6). Solo l'endpoint Android e il TLS sono sostituiti. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {spawn}=require('node:child_process');
const {setTimeout:sleep}=require('node:timers/promises');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..'),assets=path.join(root,'build_apk/assets');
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

// ---------------------------------------------------------------- simulations
global.window=globalThis;
const T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
const saved=new Map();
global.localStorage={getItem:k=>saved.get(k)??null,setItem(k,v){saved.set(k,v)},removeItem(k){saved.delete(k)}};
for(const name of ['roster','reload-rig','actor-data','openworld','worlds','arcade-fx','damage-look','enemy-rigs',
 'sword-pose','sword-moves','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','sword-wave',
 'ow-waves','combat','coop-replica','coop-game'])require(path.join(assets,name+'.js'));
const actorFactory=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
 })})};
 try{return actorFactory(...args)}finally{delete global.document}
};
const source=fs.readFileSync(path.join(assets,'main.js'),'utf8');
const heroes=vm.runInNewContext(source.slice(source.indexOf('const HEROES = ['),source.indexOf('const clamp = (v,lo,hi)'))+';HEROES;');
const look=id=>heroes.find(h=>h.id===id);
const OW=UTOpenWaves,dt=1/60;

// ---------------------------------------------------------------- relay
let server,port,stderr='',startup='',startupError;
const sockets=new Set();
async function until(predicate,description,timeout=8000,pump){
 const end=Date.now()+timeout;
 while(!predicate()){
  if(startupError)throw startupError;
  if(server&&(server.exitCode!==null||server.signalCode))throw Error('Relay stopped · '+stderr);
  if(Date.now()>end)throw Error('Timeout · '+description+' '+stderr);
  if(pump)pump();
  await sleep(10);
 }
}
async function boot(){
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

// One phone: coop-link + coop-relay in their own context (as in the WebView),
// the simulation in this process. The link hands packets to the simulation.
function phone(heroId){
 const p={heroId,waiting:null,connected:null,setup:null,begun:0,pauses:[],results:[],errors:[],suspends:[],
  frames:0,accepted:0,rejected:0,maxBytes:0,inputs:0,events:[],sim:null};
 function WebSocket(url,protocols){
  assert.equal(String(url),endpoint);
  const local='ws://127.0.0.1:'+port+'/room';
  const socket=protocols===undefined?new WebSocketClient(local):new WebSocketClient(local,protocols);
  sockets.add(socket);socket.addEventListener('close',()=>sockets.delete(socket),{once:true});
  return socket;
 }
 Object.setPrototypeOf(WebSocket,WebSocketClient);
 const env={TurnoLAN:{relayUrl:()=>endpoint},WebSocket,URL,console,performance,
  setTimeout,clearTimeout,setInterval,clearInterval,crypto:globalThis.crypto,TextEncoder,TextDecoder};
 env.window=env;
 const ctx=vm.createContext(env);
 for(const file of ['coop-link.js','coop-relay.js'])vm.runInContext(fs.readFileSync(path.join(assets,file),'utf8'),ctx,{filename:file});
 p.relay=ctx.UTRelay;assert(p.relay?.available());
 p.link=ctx.UTCoop.create({
  status(kind,data){
   if(kind==='waiting')p.waiting=clean(data);
   if(kind==='connected')p.connected=clean(data);
  },
  load(meta){
   p.setup=clean(meta);
   p.sim=simulate(p,meta);
   return true;
  },
  begin(){p.begun++},
  input(row){p.inputs++;return p.sim.game.input(clean(row))},
  frame(f){
   p.frames++;
   const bytes=Buffer.byteLength(JSON.stringify(f));
   p.maxBytes=Math.max(p.maxBytes,bytes);
   p.last=clean(f);
   const ok=p.sim.game.frame(p.last);
   if(ok)p.accepted++;else p.rejected++;
   return ok;
  },
  pause(on){p.pauses.push(on)},
  suspend(on){p.suspends.push(on)},
  finish(won,stats){p.results.push([won,clean(stats)])},
  closed(msg){p.errors.push(msg)}
 });
 return p;
}
function simulate(p,meta){
 const scene=new T.Scene(),world=ArcWorld.create('openworld',scene);
 assert(world.open,'la città espone world.open');
 const hero=look(p.heroId);
 const player={...world.spawn,yaw:0,vx:0,vy:0,vz:0,speed:0,sword:!!hero.sword,heroBonus:hero.bonus};
 const game=UTCoopGame.create({host:meta.host,scene,world,player,level:meta.level,mode:meta.mode,seed:meta.seed,
  mateLook:look(meta.mateId),link:p.link,openSettings:{low:false},
  effect(type,v={}){p.events.push(type==='banner'?'banner:'+v.text:type)},
  onFinish(won,stats){p.link.end(won,stats)}});
 assert(game.prepareStage());
 return {scene,world,player,game};
}

// ---------------------------------------------------------------- checks
function cullingOf(packet){
 // a: host pose, b: guest pose. Actor rows: [slot,look,id,flags,hp,maxHp,x,y,z,…,kind] (coordinates in cm).
 const gx=packet.b[0],gz=packet.b[2],rows=packet.entities.a;
 let live=0,corpses=0,far=0;
 for(const r of rows){
  // 128 ragdoll, 512 at rest: a resting body omits its 39 joint offsets.
  assert.equal(r.length,(r[3]&128)&&!(r[3]&512)?19+39:19,'riga attore aperta');
  const kind=r[18]&7,boss=!!(r[3]&32),d=Math.hypot(r[6]/100-gx,r[8]/100-gz);
  if(r[4]>0){
   live++;
   if(boss)assert.equal(kind,7);
   if(d>70.5&&!boss&&!(r[18]&8))far++;
  }else{corpses++;assert(d<=45.5,'cadavere oltre 45 m: '+d.toFixed(1))}
 }
 assert(rows.length<=40,'più di 40 attori: '+rows.length);
 assert(corpses<=12,'più di 12 cadaveri: '+corpses);
 assert.equal(far,0,'attore fuori dal raggio di interesse');
 return {live,corpses};
}

async function run(){
 assert.equal(typeof WebSocketClient,'function','Use Node 22 or later with native WebSocket support');
 const peers=[];
 try{
  await boot();
  const a=phone('edo'),b=phone('skanderbeg');peers.push(a,b);
  // Hello with the mode: the host offers the open world, the guest learns it.
  assert(a.link.host('edo',a.relay,1,'open'));
  await until(()=>a.waiting||a.errors.length,'codice stanza');
  assert.deepEqual(a.errors,[]);
  assert(b.link.join('',a.waiting.code,'skanderbeg',b.relay));
  await until(()=>a.begun&&b.begun||a.errors.length||b.errors.length,'handshake e barriera di caricamento',20000);
  assert.deepEqual([a.errors,b.errors],[[],[]]);
  assert.deepEqual([a.link.mode,b.link.mode],['open','open']);
  assert.deepEqual([a.setup.mode,b.setup.mode,a.setup.level,b.setup.level],['open','open',1,1]);
  assert.deepEqual([a.connected.mode,b.connected.mode,b.connected.host],['open','open',false]);
  assert.equal(a.setup.seed,b.setup.seed);
  const host=a.sim,guest=b.sim,sim=host.game.simulation;
  assert(sim.open&&host.game.open&&guest.game.open,'combat in modalità open su entrambi');
  assert.equal(sim.state().total,OW.total(true));
  // The guest HUD is the city one from the start, even before the first
  // host frame (it used to flash "Liv. 1 · Rimasti 325").
  const first=OW.waveTotal(1,true)+OW.bosses(1),early=guest.game.state().open;
  assert.deepEqual(early&&[early.wave,early.waveTotal],[1,first],'HUD ospite prima del primo fotogramma');
  assert.equal(sim.state().open.waveTotal,first);

  const controls={x:0,y:0,fire:false,swordTap:false};
  const point=new T.Vector3();
  let keepAlive=true;
  function tick(n){
   for(let i=0;i<n;i++){
    if(keepAlive){host.player.hp=100;host.game.partner.hp=100}
    point.set(guest.player.x,guest.player.y+1.3,guest.player.z+4);
    guest.game.guestStep(dt,controls,0,0,point);
    host.world.update(dt,[host.player,host.game.partner,...host.game.actors()]);
    host.game.hostStep(dt,0,0);
    host.game.update(dt);
   }
  }
  // Real time on the relay: three fixed steps, then let the sockets deliver.
  async function play(seconds,check){
   const steps=Math.round(seconds/dt);
   for(let s=0;s<steps;s+=3){tick(3);check?.();await sleep(4)}
  }
  await play(1.2);
  await until(()=>b.accepted>5&&a.inputs>5,'fotogrammi e comandi');
  assert.equal(b.rejected,0,'fotogramma rifiutato in partenza');
  assert.equal(guest.game.state().open.wave,1);
  assert.equal(guest.game.state().total,OW.total(true));

  // Players 300 m apart: the guest's character is the host's partner.
  const far=host.world.open.nearestFree(0,-292);
  assert(far,'cella libera a sud');
  Object.assign(host.game.partner,{x:far.x,y:far.y,z:far.z,vx:0,vy:0,vz:0});
  const gap=Math.hypot(far.x-host.player.x,far.z-host.player.z);
  assert(gap>=290,'giocatori a '+gap.toFixed(0)+' m');
  const before=b.accepted;
  await play(1.5);
  await until(()=>b.accepted>before+10,'fotogrammi a 300 m');
  assert.equal(b.rejected,0,'fotogrammi a 300 m rifiutati');
  assert(Math.abs(b.last.b[0]-far.x)<1&&Math.abs(b.last.b[2]-far.z)<1,'posa remota fuori posto');
  assert(Math.hypot(guest.player.x-far.x,guest.player.z-far.z)<1.5,'il guest non segue la sua posa');
  assert(Math.hypot(guest.game.partner.x-host.player.x,guest.game.partner.z-host.player.z)<1.5,'compagno non a 300 m');

  // Open limits: ±450 m poses, the HUD block and the replicated kind are validated.
  for(const change of [f=>f.a[0]=455,f=>f.b[2]=-470,f=>{delete f.s.o},f=>f.s.o[0]=7,f=>f.s.o.pop(),
    f=>f.s.n[1]=OW.total(false),f=>f.entities.l=2]){
   const bad=clean(b.last);change(bad);
   assert.equal(guest.game.frame(bad),false,'fotogramma aperto non valido accettato: '+change);
  }
  // The rejected copies leave the guest intact: the next live frames still pass.

  // Culling: a crowded wave around both players; only the guest's 70 m are sent.
  assert(sim._skipToWave(4));
  let hostFar=0,maxLive=0,checked=0;
  const watch=()=>{
   if(!b.last||b.last===watch.seen)return;
   watch.seen=b.last;checked++;
   const g=host.game.partner;
   for(const e of sim._npcs)if(e.hp>0&&!e.isBoss&&Math.hypot(e.p.x-g.x,e.p.z-g.z)>75)hostFar++;
   maxLive=Math.max(maxLive,cullingOf(b.last).live);
  };
  await play(8,watch);
  await until(()=>checked>40,'fotogrammi dell\'ondata 4',8000,watch);
  assert.equal(b.rejected,0,'fotogrammi dell\'ondata 4 rifiutati');
  assert(hostFar>0,'nessuno zombie lontano dal guest: il culling non è stato messo alla prova');
  assert(maxLive>0,'nessuno zombie vicino al guest');
  const s=guest.game.state();
  assert.equal(s.open.wave,4);assert.equal(s.wave,4);
  assert(guest.game.actors().length<=40);
  // Corpses: kill everything near the guest, then check the 12-corpse cap.
  for(const e of sim._npcs.slice()){
   const g=host.game.partner;
   if(e.hp>0&&!e.shielded&&!e.isBoss&&Math.hypot(e.p.x-g.x,e.p.z-g.z)<40)sim._damage(e,e.hp,{zone:'torso',at:e.p,direction:{x:0,y:0,z:1}},'pistol');
  }
  await play(1,watch);
  assert(a.maxBytes===0,'il guest non invia fotogrammi');
  assert(b.maxBytes>0&&b.maxBytes<=6144,'fotogramma di '+b.maxBytes+' byte');

  // Shared pause from the guest: no frame crosses the link until the host resumes.
  assert(b.link.setPaused(true));
  await until(()=>a.link.paused&&b.link.paused,'pausa condivisa');
  const paused=b.frames;
  tick(30);await sleep(60);
  assert.equal(b.frames,paused,'fotogrammi durante la pausa');
  assert(!b.link.sendInput(Array(16).fill(0)));
  assert(a.link.setPaused(false));
  await until(()=>!b.link.paused,'ripresa');
  assert.deepEqual(a.pauses,[true,false]);assert.deepEqual(b.pauses,a.pauses);
  host.game.reset();guest.game.reset();
  await play(.5);
  await until(()=>b.frames>paused,'fotogrammi dopo la pausa');

  // End of the match: both players down. The result is the open shape (docs §6).
  keepAlive=false;
  host.player.hp=0;host.game.partner.hp=0;
  await until(()=>a.results.length&&b.results.length||a.errors.length||b.errors.length,'fine partita',8000,()=>tick(3));
  assert.deepEqual([a.errors,b.errors],[[],[]]);
  const [won,stats]=b.results[0];
  assert.equal(won,false);
  assert.deepEqual(Object.keys(stats).sort(),['kills','mode','seconds','wave','won']);
  assert.equal(stats.mode,'open');assert.equal(stats.wave,4);assert.equal(stats.won,false);
  assert.deepEqual(a.results,b.results);
  const record=JSON.parse(saved.get('turno.openworld'));
  assert.equal(record.best.wave,4,'record salvato dall\'host');
  assert(!a.link.playing&&!b.link.playing);
  console.log('Co-op mondo aperto · relay reale: '+b.accepted+' fotogrammi validi, max '+b.maxBytes+' B, '+
   maxLive+' zombie vivi inviati al massimo, ondata '+stats.wave+'.');
 }finally{
  for(const p of peers){p.link.leave();p.sim?.game.dispose()}
  for(const socket of sockets)socket.close();
  if(server&&server.exitCode===null){server.kill();await sleep(50)}
 }
}
// ---------------------------------------------------------------- in-process cases
// Host and guest simulations wired directly (no relay): every host frame goes to
// the guest at once, every guest input to the host. Deterministic regressions.
function pair(hostHero='edo',guestHero='skanderbeg'){
 const out={frames:0,rejected:0,bytes:[],events:[],last:null};
 function make(authority){
  const scene=new T.Scene(),world=ArcWorld.create('openworld',scene);
  const hero=look(authority?hostHero:guestHero);
  const player={...world.spawn,yaw:0,vx:0,vy:0,vz:0,speed:0,sword:!!hero.sword,heroBonus:hero.bonus};
  const link={
   sendFrame(f){
    const text=JSON.stringify(f);out.bytes.push(text.length);out.last=JSON.parse(text);out.frames++;
    if(!out.guest.game.frame(out.last))out.rejected++;
    return true;
   },
   sendInput(q){return out.host.game.input(clean(q))}
  };
  const game=UTCoopGame.create({host:authority,scene,world,player,level:1,mode:'open',seed:777,
   mateLook:look(authority?guestHero:hostHero),link,openSettings:{low:false},
   effect(type,v={}){if(!authority)out.events.push(type==='banner'?'banner:'+v.text:type)},onFinish(){}});
  assert(game.prepareStage());
  return {scene,world,player,game};
 }
 out.host=make(true);out.guest=make(false);
 out.sim=out.host.game.simulation;
 const point=new T.Vector3(),idle={x:0,y:0,fire:false,swordTap:false};
 out.step=(n,controls=idle,keep=true)=>{
  const h=out.host,g=out.guest;
  for(let i=0;i<n;i++){
   if(keep){h.player.hp=100;if(h.game.partner.hp>0&&h.game.partner.hp<100&&!out.wounded)h.game.partner.hp=100}
   point.set(g.player.x,g.player.y+1.3,g.player.z+4);
   g.game.guestStep(dt,controls,0,0,point);
   h.world.update(dt,[h.player,h.game.partner,...h.game.actors()]);
   h.game.hostStep(dt,0,0);h.game.update(dt);
  }
 };
 out.dispose=()=>{out.host.game.dispose();out.guest.game.dispose();out.host.world.dispose();out.guest.world.dispose()};
 return out;
}
function direct(){
 // 1. A co-op seal mission that nobody completes for 45 s. The timer is the
 // solo countdown only: the guest must keep accepting every frame.
 {
  const p=pair();
  p.step(30);
  assert(p.sim._skipToWave(3));
  let mission=null;
  for(let i=0;i<45*60;i+=30){p.step(30);mission=mission||p.sim.state().open.mission}
  assert(mission&&!mission.solo,'nessuna missione co-op avviata');
  assert.equal(p.rejected,0,'fotogrammi rifiutati durante la missione lunga');
  const g=p.guest.game.state().open.mission;
  assert(g&&g.timer===0&&p.sim.state().open.mission.timer===0,'timer co-op non a zero');
  // The HUD destination is one object per seal (main.js reroutes on a new reference).
  const s1=p.sim.state(),s2=p.sim.state();
  if(s1.destination)assert.equal(s1.destination,s2.destination,'destinazione ricreata a ogni state()');
  p.dispose();
 }
 // 2. The guest opens a supply crate: the pickup event (kind 'supply') is valid
 // on the guest, which shows the host's banner and its own new health.
 {
  const p=pair('edo','salo');
  p.step(30);p.wounded=true;
  const site=p.host.world.open.supplySites[0],crates=p.sim.state().open.supplyCrates;
  Object.assign(p.host.game.partner,{x:site.x,y:site.y,z:site.z,vx:0,vz:0,hp:50});
  p.step(40);
  assert.equal(p.rejected,0,'fotogramma con la cassa del guest rifiutato');
  assert(p.host.game.partner.hp>50,'la cassa non ha curato il guest');
  assert.equal(p.sim.state().open.supplyCrates,crates-1);
  assert(p.events.includes('banner:Cassa di rifornimento'),'nessun banner della cassa sul guest');
  assert.equal(p.guest.game.state().lastPickup,'supply');
  p.dispose();
 }
 // 3. Samurai guest: the dash cooldown and the counter state reach its HUD.
 {
  const p=pair('edo','skanderbeg');
  p.step(30);
  const dash={x:0,y:0,fire:false,swordTap:false,dash:true};
  p.step(1,dash);p.step(6);
  const s=p.guest.game.state();
  assert(s.dashCooldown>0&&s.dashCooldown<=1.6,'cooldown dello scatto assente sul guest: '+s.dashCooldown);
  assert.equal(typeof s.counterReady,'boolean');
  assert.equal(p.rejected,0);
  // 4. A held attack survives input jitter and is never unleashed by silence.
  const host=p.host.game,partnerCharge=()=>host.simulation.mateSwordCharge??host.mateSwordCharge;
  p.step(120);
  const hold=t=>[0,0,0,0,0,0,1,0,0,0,1,4,0,0,0,t];
  for(let t=.05;t<=.8;t+=.05){assert(host.input(hold(+t.toFixed(3))));p.host.game.hostStep(dt,0,0);p.host.game.update(dt);
   for(let k=0;k<2;k++){p.host.game.hostStep(dt,0,0);p.host.game.update(dt)}}
  assert(host.mateSwordCharge>=0,'nessuna carica in corso');
  for(let k=0;k<24;k++){p.host.game.hostStep(dt,0,0);p.host.game.update(dt)}   // 0.4 s of silence
  assert(host.mateSwordCharge>=0&&host.mateSlashProgress<0,'il silenzio ha rilasciato la carica');
  for(let k=0;k<90;k++){p.host.game.hostStep(dt,0,0);p.host.game.update(dt)}   // past 1.5 s
  assert.equal(host.mateSwordCharge,-1,'carica non annullata dopo il silenzio');
  assert(host.mateSlashProgress<0,'Iaido scatenato dal silenzio');
  // Hold and release in the same host tick (TCP batch): the stroke still happens.
  for(let k=0;k<60;k++){p.host.game.hostStep(dt,0,0);p.host.game.update(dt)}
  assert(host.input(hold(.05)));assert(host.input([0,0,0,0,0,0,1,0,0,0,1,4,0,0,0,0]));
  p.host.game.hostStep(dt,0,0);p.host.game.update(dt);
  assert(host.mateSlashProgress>=0,'colpo perso con pressione e rilascio nello stesso tick');
  p.dispose();
 }
 // 5. Long-session traffic: resting corpses omit their joints, broken props
 // travel as new breaks (the scene bitset resends them) and the guest still agrees.
 {
  const p=pair();
  p.step(30);
  assert(p.sim._skipToWave(2));p.step(240);
  const g=p.host.game.partner;
  for(const e of p.sim._npcs.slice())if(e.hp>0&&!e.isBoss&&!e.shielded)
   p.sim._damage(e,e.hp,{zone:'torso',at:e.p,direction:{x:0,y:0,z:1}},'pistol');
  const props=p.host.world._props.filter(o=>!o.destroyed&&Math.hypot(o.bounds.x1-g.x,o.bounds.z1-g.z)<60).slice(0,6);
  for(const o of props)p.host.world.breakProp(o.id);
  p.step(6*60);
  assert.equal(p.rejected,0,'fotogrammi rifiutati con cadaveri e prop rotte');
  const rows=p.last.entities.a,rest=rows.filter(r=>r[3]&512),rag=rows.filter(r=>r[3]&128);
  if(rag.length)assert(rest.length>0,'nessun cadavere fermo marcato STILL');
  for(const r of rest)assert.equal(r.length,19);
  if(props.length){
   const frames=[];for(let i=0;i<40;i++){p.step(3);frames.push(p.last.entities.b.length)}
   // 2.0: in the city the periodic full list is replaced by the scene bitset B
   // (world.sceneFrame, docs/V2_0.md §5.5); entities.b only carries new breaks.
   assert(frames.some(n=>n===0),'prop rotte non inviate come delta: '+frames.join(','));
   for(const o of props)assert(p.guest.world._props[o.id-1].destroyed,'prop rotta non replicata');
  }
  p.dispose();
 }
 console.log('OK · casi diretti: missione co-op oltre 30 s, cassa del guest, HUD samurai, carica e silenzio, cadaveri fermi e prop delta');
}

direct();
run().then(()=>process.exit(0),error=>{console.error(error);process.exit(1)});
