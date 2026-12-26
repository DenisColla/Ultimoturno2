/* Mondo aperto 1.9.0: sei ondate sulla mappa openworld reale, in singolo e in co-op.
 * Calendario, tipi e scalature, cap dei vivi, Sentinella immune, «Sigilli gemelli»
 * (sequenziali in singolo, simultanei in co-op), boss dell'ondata 6, vittoria,
 * risultato e salvataggio, prestazioni del tick con 16 zombie (docs/OPEN_WORLD.md §3-§4). */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
const saved=new Map();
global.localStorage={getItem:k=>saved.get(k)??null,setItem(k,v){saved.set(k,v)},removeItem(k){saved.delete(k)}};
for(const name of ['roster','actor-data','worlds','openworld','damage-look','enemy-rigs','actors','ragdoll','boss-encounters','ow-waves','powerups','combat'])
 require('../build_apk/assets/'+name+'.js');
const actorFactory=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
 })})};
 try{return actorFactory(...args)}finally{delete global.document}
};
const OW=window.UTOpenWaves,KINDS=OW.KINDS;
const near=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<=eps,a+' != '+b);

// ------------------------------------------------------------------ 1. rules
{
 // La tabella del doc dà 72 per l'ondata 6 ma la sua composizione somma 71: fa fede la composizione.
 const singles=[20,30,40,50,60,71];
 for(let w=1;w<=6;w++){
  let n=0;for(const k of KINDS)n+=OW.count(w,k,false);
  assert.equal(n,singles[w-1],'totale ondata '+w);
  assert.equal(OW.waveTotal(w,false),singles[w-1]-OW.bosses(w));
  // Co-op: ×1,2 arrotondato, boss e Sentinella invariati.
  for(const k of KINDS){
   const s=OW.count(w,k,false),c=OW.count(w,k,true);
   assert.equal(c,k==='boss'||k==='sentinel'?s:Math.round(s*1.2),k+' w'+w);
  }
  const g=OW.growth(w);
  near(g.hp,1+.14*(w-1));near(g.speed,1+.04*(w-1));near(g.dmg,1+.10*(w-1));
 }
 assert.deepEqual(OW.composition(3,false),{normal:22,runner:8,elite:6,armored:3,sentinel:1});
 assert.deepEqual([OW.bosses(5),OW.bosses(6)],[0,2]);
 assert.deepEqual([OW.cap(false,false),OW.cap(true,false),OW.cap(false,true),OW.cap(true,true)],[12,16,10,14]);
 assert.equal(OW.total(false),20+30+40+50+60+69);
 assert.deepEqual(OW.KINDS,['normal','runner','elite','armored','hound','brute','sentinel','boss','spin']);
 // Mazzo: composizione esatta e Sentinella tra i primi tre ingressi.
 let x=7;const rng=()=>(x=(x*16807)%2147483647)/2147483647;
 for(let w=1;w<=6;w++)for(const coop of [false,true]){
  const deck=OW.deck(w,coop,rng),count={};
  for(const k of deck)count[k]=(count[k]||0)+1;
  const want=OW.composition(w,coop);delete want.boss;
  assert.deepEqual(count,want);
  if(want.sentinel)assert(deck.indexOf('sentinel')<=3);
 }
 // Missione pura: singolo sequenziale con finestra di 25 s.
 const pairs=[[{x:0,z:0},{x:100,z:0}],[{x:0,z:50},{x:80,z:50}]];
 assert.equal(OW.pickPair(pairs,0,40,-1),1);assert.equal(OW.pickPair(pairs,0,40,1),0);
 const p0={x:0,z:0,hp:100},p1={x:100,z:0,hp:100},players=[p0,null];
 let m=OW.createMission(1,pairs,0,true),ev=null;
 for(let i=0;i<19;i++)ev=OW.stepMission(m,.1,players)||ev;
 assert.equal(ev,null);assert.equal(m.phase,'hold');
 for(let i=0;i<3&&!ev;i++)ev=OW.stepMission(m,.1,players);
 assert.equal(ev,'seal');assert(m.a.lit&&m.step===1&&m.timer===25);
 p0.x=50;
 for(let i=0;i<249;i++)assert.equal(OW.stepMission(m,.1,players),null);
 assert.equal(OW.stepMission(m,.2,players),'reset');assert(!m.a.lit&&m.step===0);
 p0.x=0;ev=null;for(let i=0;i<25&&!ev;i++)ev=OW.stepMission(m,.1,players);
 assert.equal(ev,'seal');
 p0.x=100;for(let i=0;i<10;i++)OW.stepMission(m,.1,players);
 p0.x=200;for(let i=0;i<4;i++)OW.stepMission(m,.1,players);   // fuori: la carica scende
 assert(m.hold>0&&m.hold<.5);
 p0.x=100;ev=null;for(let i=0;i<25&&!ev;i++)ev=OW.stepMission(m,.1,players);
 assert.equal(ev,'power');assert.equal(m.phase,'done');
 // Co-op: entrambi nello stesso momento per 3 s; uno solo non basta.
 p0.x=0;p1.x=100;players[1]=p1;
 m=OW.createMission(2,pairs,0,false);
 p1.x=200;for(let i=0;i<60;i++)assert.equal(OW.stepMission(m,.1,players),null);
 assert.equal(m.hold,0);assert(m.a.on&&!m.b.on);
 p1.x=100;for(let i=0;i<20;i++)OW.stepMission(m,.1,players);
 near(m.hold,2/3,1e-9);
 p1.x=200;for(let i=0;i<10;i++)OW.stepMission(m,.1,players);
 near(m.hold,2/3-.5/3,1e-9);   // −0,5 s di carica al secondo
 p1.x=100;ev=null;for(let i=0;i<40&&!ev;i++)ev=OW.stepMission(m,.1,players);
 assert.equal(ev,'power');
 // Scambio dei ruoli: un giocatore per sigillo, non importa quale.
 m=OW.createMission(3,pairs,0,false);p0.x=100;p1.x=0;
 for(let i=0;i<31;i++)ev=OW.stepMission(m,.1,players);
 assert.equal(m.phase,'done');
}

// ------------------------------------------------------------------ 2. partite
const dt=1/30;
const zero=new T.Vector3();
function contactFor(e){
 return {at:new T.Vector3(e.p.x,e.p.y+1.1,e.p.z),direction:new T.Vector3(0,0,1),normal:new T.Vector3(0,0,-1),zone:'torso',capsuleT:.5};
}
function match(coop,{low=false}={}){
 const scene=new T.Scene(),world=ArcWorld.create('openworld',scene),events=[],results=[];
 const player={...world.spawn,vx:0,vz:0,vy:0,speed:0};
 const partner=coop?{...world.spawn,x:world.spawn.x+1.2,vx:0,vz:0,vy:0,speed:0}:undefined;
 const game=ArcCombat.create({scene,world,player,partner,mode:'open',ambushSeed:11,openSettings:{low},
  effect(type,data){events.push({type,data})},onFinish(won,s){results.push([won,s])}});
 while(!game.prepareStage(40));
 const find=t=>events.filter(e=>e.type===t).map(e=>e.data);
 function tick(n=1){for(let i=0;i<n;i++){world.update(dt,[player,partner,...game.actors()].filter(Boolean));game.update(dt)}}
 return {scene,world,game,player,partner,events,results,find,tick,
  dispose(){game.dispose();world.dispose();assert(!scene.getObjectByName('Arcade'))}};
}
// Ondate intere: chi entra viene abbattuto, Sentinella e boss a parte.
function playWaves(f,{coop}){
 const {game,player,partner,world,find,tick}=f;
 const seen=new Map(),maxAlive=[],capacity=OW.cap(coop,false);
 let sentinelDone=0;const immuneSeen=new Set();
 const hp0=44+OW.BASE_TIER*7;
 for(let guard=0;guard<40000&&!f.results.length;guard++){
  player.hp=player.maxHp;if(partner)partner.hp=partner.maxHp;
  tick();
  const s=game.state(),w=s.open.wave;
  let alive=0;
  for(const e of game._npcs){
   if(e.hp<=0)continue;alive++;
   if(!seen.has(e)){
    seen.set(e,w);
    // Scalature del tipo e dell'ondata.
    if(!e.isBoss){
     const t=OW.TRAITS[e.kind],g=OW.growth(w);
     assert.equal(e.kindIndex,KINDS.indexOf(e.kind));
     assert.equal(e.maxHp,Math.round(hp0*t.hp*g.hp),e.kind+' hp w'+w);
     near(e.speedFactor,t.speed*g.speed,1e-9);
     near(e.scale,t.scale);
     assert.equal(!!e.heavy,!!t.heavy);
     if(e.kind==='hound')assert.equal(e.leapRange,4);
     if(e.kind==='armored')assert.equal(game.swordPower(e),122);
     if(e.kind==='normal')assert.equal(game.swordPower(e),e.hp);
    }else assert.equal(e.kindIndex,7);
   }
  }
  maxAlive.push(alive);
  assert(alive<=capacity,'cap superato: '+alive);
  for(const e of game._npcs.slice()){
   if(e.hp<=0||e.falling)continue;
   if(e.shielded){
    if(game.twinPower>0){game._damage(e,e.hp,contactFor(e),'pistol');sentinelDone++;continue}
    // Immune: nessun danno, evento 'immune'.
    const before=e.hp,n=find('immune').length;
    game._damage(e,500,contactFor(e),'pistol');
    assert.equal(e.hp,before);
    // L'evento è limitato a uno ogni 0,15 s: lo verifica il primo colpo.
    if(!immuneSeen.has(e)){immuneSeen.add(e);assert.equal(find('immune').length,n+1,'immune non emesso')}
    // Attivazione dei sigilli: un passaggio di missione per tick.
    const m=game.mission;assert(m,'missione assente con la Sentinella');
    if(m.solo){
     const target=m.step===0?m.a:m.b;Object.assign(player,{x:target.x,z:target.z,y:target.y});
    }else{
     Object.assign(player,{x:m.a.x,z:m.a.z,y:m.a.y});Object.assign(partner,{x:m.b.x,z:m.b.z,y:m.b.y});
    }
    continue;
   }
   game._damage(e,e.hp*(e.isBoss?1:1),contactFor(e),'pistol');
  }
 }
 return {seen,sentinelDone,maxAlive};
}
function checkComposition(seen,coop){
 const per=[{},{},{},{},{},{},{}];
 for(const [e,w] of seen)per[w][e.kind]=(per[w][e.kind]||0)+1;
 for(let w=1;w<=6;w++)assert.deepEqual(per[w],OW.composition(w,coop),'composizione ondata '+w);
}
// ---- singolo
{
 ArcEconomy.setPoints(0);
 const f=match(false),{game,find}=f;
 try{
  const s=game.state();
  assert.equal(s.mode,'open');assert.equal(s.open.waves,6);assert.equal(s.open.wave,1);assert.equal(s.open.waveTotal,20);
  assert.equal(s.total,OW.total(false));assert.equal(s.coop,false);
  assert(game.pickups().filter(p=>p.kind==='supply').length===f.world.open.supplySites.length);
  const t0=Date.now();
  const {seen,sentinelDone,maxAlive}=playWaves(f,{coop:false});
  const elapsed=Date.now()-t0;
  assert.equal(f.results.length,1,'partita non conclusa');
  const [won,end]=f.results[0];
  assert.equal(won,true);
  assert.deepEqual(Object.keys(end.result).sort(),['kills','mode','seconds','wave','won']);
  assert.equal(end.result.mode,'open');assert.equal(end.result.wave,6);assert.equal(end.result.kills,OW.total(false));
  checkComposition(seen,false);
  assert.equal(sentinelDone,3);
  assert(Math.max(...maxAlive)<=12);   // qui si abbatte all'ingresso: il cap pieno è provato più sotto
  // Missione in singolo: sigillo A, poi B; potere ×3; sigilli spenti alla fine.
  assert.equal(find('mission').filter(m=>m.phase==='start').length,3);
  assert(find('mission').some(m=>m.phase==='seal'));
  assert.equal(find('twinPower').filter(p=>p.on).length,3);
  assert(find('immune').length>=3);
  assert.equal(find('wave').length,5);assert.equal(find('waveClear').length,5);
  assert.deepEqual(find('waveClear').map(c=>c.bonus),[1,2,3,4,5].map(w=>1500*w*1000));
  assert.equal(find('bossEnter').length,2);
  // 2.0: new power-up sites at every wave (24 alone), no co-op Lek in single player.
  assert.deepEqual(find('powerSites').map(p=>p.wave),[1,2,3,4,5,6]);
  assert(find('powerSites').every(p=>p.count===24));
  assert.equal(end.coopLek,undefined);
  const rec=JSON.parse(saved.get('turno.openworld'));
  assert.deepEqual(rec,{best:{wave:6,kills:OW.total(false),seconds:end.result.seconds},clears:1});
  assert.deepEqual(ArcCombat.openRecord(),rec);
  console.log('singolo: 6 ondate, '+end.result.kills+' uccisioni, '+end.result.seconds+' s di gioco in '+elapsed+' ms');
 }finally{f.dispose()}
}
// ---- Sentinella, potere ×3 e casse in dettaglio (singolo)
{
 const f=match(false),{game,player,tick,find}=f;
 try{
  assert(game._skipToWave(3));
  assert.equal(game.state().open.wave,3);assert.equal(game.state().open.waveTotal,40);
  let sentinel=null;
  for(let i=0;i<400&&!sentinel;i++){player.hp=100;tick();sentinel=game._npcs.find(e=>e.shielded)}
  assert(sentinel,'Sentinella non comparsa');
  assert.equal(sentinel.kind,'sentinel');assert(sentinel.scale===1.35);
  const m=game.mission;assert(m&&m.solo&&m.phase==='seek');
  const st=game.state();assert(st.destination&&st.objective==='Attiva il Sigillo A');
  assert.equal(st.open.mission.a.x,m.a.x);
  const d=Math.hypot(m.a.x-m.b.x,m.a.z-m.b.z);assert(d>=60&&d<=140,'sigilli a '+d+' m');
  game._damage(sentinel,1e4,contactFor(sentinel),'launcher');assert.equal(sentinel.hp,sentinel.maxHp);
  // Il potere triplica il danno su tutti i nemici e infrange lo scudo.
  const other=game._npcs.find(e=>!e.shielded&&e.hp>0&&!e.heavy);
  Object.assign(player,{x:m.a.x,z:m.a.z,y:m.a.y});
  for(let i=0;i<70;i++)tick();
  assert.equal(game.state().open.mission.a.on,true);
  Object.assign(player,{x:m.b.x,z:m.b.z,y:m.b.y});
  for(let i=0;i<70&&!game.twinPower;i++)tick();
  assert(game.twinPower>39);
  assert.equal(game.state().open.power>0,true);
  if(other&&other.hp>0){const before=other.hp;game._damage(other,5,contactFor(other),'pistol');near(before-other.hp,15,1e-6)}
  const before=sentinel.hp;game._damage(sentinel,10,contactFor(sentinel),'pistol');near(before-sentinel.hp,30,1e-6);
  // Potere esaurito con la Sentinella viva: scudo e nuova coppia di sigilli.
  const first=game.mission.id;
  for(let i=0;i<41/dt;i++){player.hp=100;tick()}
  assert.equal(game.twinPower,0);assert(game.mission&&game.mission.id!==first&&game.mission.phase!=='done');
  const hp=sentinel.hp;game._damage(sentinel,50,contactFor(sentinel),'pistol');assert.equal(sentinel.hp,hp);
  // Casse di rifornimento: salute, munizioni e Lek nel singolo.
  const crate=game.pickups().find(p=>p.kind==='supply');
  player.hp=40;const lek=ArcEconomy.points;
  Object.assign(player,{x:crate.x,y:crate.y,z:crate.z});tick();
  assert.equal(player.hp,80);assert.equal(ArcEconomy.points-lek,500*1000);
  assert.equal(game.state().open.supplyCrates,f.world.open.supplySites.length-1);
  assert(find('pickup').some(p=>p.kind==='supply'));
 }finally{f.dispose()}
}
// ---- co-op
{
 const f=match(true),{game,find}=f;
 try{
  const s=game.state(),lek0=ArcEconomy.points;
  assert.equal(s.mode,'open');assert.equal(s.coop,true);assert.equal(s.open.waveTotal,24);
  assert.deepEqual(s.weapons,['pistol','mp5','m870','python']);
  assert.equal(s.points,0);
  const {seen,sentinelDone,maxAlive}=playWaves(f,{coop:true});
  assert.equal(f.results.length,1);
  const [won,end]=f.results[0];
  assert.equal(won,true);assert.equal(end.result.wave,6);assert.equal(end.result.kills,OW.total(true));
  checkComposition(seen,true);
  assert.equal(sentinelDone,3);assert(Math.max(...maxAlive)<=16);
  assert(!find('mission').some(m=>m.phase==='seal'),'in co-op i sigilli sono simultanei');
  assert.equal(find('twinPower').filter(p=>p.on).length,3);
  assert(find('waveClear').every(c=>c.bonus===0),'nessun bonus Lek in co-op');
  assert.equal(end.points,0);
  // 2.0 co-op Lek (docs/V2_0.md §2.6): personal kills × 50 + 750·w for the six waves, credited once.
  assert(find('powerSites').length===6&&find('powerSites').every(p=>p.count===30));
  assert(end.coopLek>=ArcCombat.coopLek(0,6,true),'co-op Lek '+end.coopLek);
  assert.equal(ArcEconomy.points-lek0,end.coopLek);
  assert.equal(game.creditCoopLek(true),end.coopLek);assert.equal(ArcEconomy.points-lek0,end.coopLek);
  console.log('co-op: 6 ondate, '+end.result.kills+' uccisioni, '+end.result.seconds+' s di gioco');
 }finally{f.dispose()}
}
// ---- co-op: un sigillo per giocatore, nello stesso momento
{
 const f=match(true),{game,player,partner,tick}=f;
 try{
  game._skipToWave(5);
  for(let i=0;i<400&&!game.mission;i++){player.hp=partner.hp=100;tick()}
  const m=game.mission;assert(m&&!m.solo);
  let st=game.state(),pst=game.partnerState();
  assert.equal(st.destination.x,m.a.x);assert.equal(pst.destination.x,m.b.x);
  // In sequenza non basta: l'host esce prima che arrivi il compagno.
  Object.assign(player,{x:m.a.x,z:m.a.z,y:m.a.y});
  for(let i=0;i<4/dt;i++){player.hp=partner.hp=100;tick()}
  assert.equal(game.mission.hold,0);
  Object.assign(player,{x:m.a.x+40,z:m.a.z});Object.assign(partner,{x:m.b.x,z:m.b.z,y:m.b.y});
  for(let i=0;i<4/dt;i++){player.hp=partner.hp=100;tick()}
  assert.equal(game.twinPower,0);assert.equal(game.state().objective.length>0,true);
  assert.equal(game.partnerState().objective,'Aspetta il compagno sul suo sigillo');
  Object.assign(player,{x:m.a.x,z:m.a.z,y:m.a.y});
  for(let i=0;i<3.2/dt&&!game.twinPower;i++){player.hp=partner.hp=100;tick()}
  assert(game.twinPower>0,'potere gemello non ottenuto');
 }finally{f.dispose()}
}
// ---- prestazioni: 16 zombie all'inseguimento, attori reali
{
 const f=match(true),{game,player,partner,world,tick}=f;
 try{
  player.invulnerable=partner.invulnerable=true;
  game._skipToWave(4);
  for(let i=0;i<30/dt&&game.state().alive<16;i++){player.hp=partner.hp=100;tick()}
  assert.equal(game.state().alive,16);
  const kinds=new Set(game._npcs.map(e=>e.kind));
  for(let i=0;i<4/dt;i++){player.hp=partner.hp=100;tick()}
  const N=600,start=process.hrtime.bigint();
  for(let i=0;i<N;i++){
   player.hp=partner.hp=100;
   // I giocatori corrono lungo il viale: gli zombie inseguono con il flow field.
   const a=i/N*Math.PI;Object.assign(player,world.move(player,Math.cos(a)*.08,Math.sin(a)*.08,.28,true));
   world.update(1/60,[player,partner]);game.update(1/60);
  }
  const ms=Number(process.hrtime.bigint()-start)/1e6/N;
  // Ognuno insegue il sopravvissuto più vicino: qui il compagno fermo è circondato.
  let closest=Infinity,near=0;
  for(const e of game._npcs)if(e.hp>0){
   const d=Math.min(Math.hypot(e.p.x-player.x,e.p.z-player.z),Math.hypot(e.p.x-partner.x,e.p.z-partner.z));
   closest=Math.min(closest,d);if(d<10)near++;
  }
  assert(closest<2&&near>=8,'gli zombie non raggiungono i giocatori ('+closest.toFixed(1)+' m, '+near+' entro 10 m)');
  assert(f.find('leap').length>0,'nessun balzo dei Segugi');
  console.log('tick con 16 zombie ('+[...kinds].join(', ')+'): '+ms.toFixed(3)+' ms');
  assert(ms<8,'tick troppo lento: '+ms.toFixed(2)+' ms');
 }finally{f.dispose()}
}
// ---- sconfitta: il giocatore resta fermo e cade all'ondata 2
{
 saved.delete('turno.openworld');
 const f=match(false),{game,tick}=f;
 try{
  game._skipToWave(2);
  for(let i=0;i<240/dt&&!f.results.length;i++)tick();
  assert.equal(f.results.length,1,'il giocatore non è caduto');
  const [won,end]=f.results[0];
  assert.equal(won,false);
  assert.deepEqual(end.result,{won:false,kills:end.kills,wave:2,seconds:end.result.seconds,mode:'open'});
  assert.equal(end.result.kills,OW.waveTotal(1,false));
  assert.deepEqual(JSON.parse(saved.get('turno.openworld')),{best:{wave:2,kills:20,seconds:end.result.seconds},clears:0});
 }finally{f.dispose()}
}
// ---- Bruto: il colpo spinge indietro il giocatore
{
 const f=match(false),{game,player,tick,find}=f;
 try{
  game._skipToWave(6);
  let brute=null;
  for(let i=0;i<120/dt&&!brute;i++){
   player.hp=100;tick();brute=game._npcs.find(e=>e.kind==='brute'&&e.hp>0&&!e.falling);
   // Gli altri vengono abbattuti all'ingresso finché non arriva un Bruto.
   if(!brute)for(const e of game._npcs.slice())if(e.hp>0&&!e.shielded&&!e.isBoss&&!e.falling)game._damage(e,e.hp,contactFor(e),'pistol');
  }
  assert(brute,'Bruto non comparso');
  assert(brute.pushes&&brute.heavy&&brute.scale===1.5);
  for(const e of game._npcs)if(e!==brute&&!e.isBoss)e.p.x+=200;   // solo il Bruto vicino
  let from=null;
  for(let i=0;i<6/dt&&!find('shove').length;i++){
   player.hp=100;from={x:player.x,z:player.z};tick();
   if(Math.hypot(brute.p.x-player.x,brute.p.z-player.z)>1.1){
    Object.assign(player,{x:brute.p.x+.9*Math.sign(player.x-brute.p.x||1),z:brute.p.z,y:brute.p.y});
   }
  }
  assert.equal(find('shove').length,1,'spinta del Bruto assente');
  const hit={x:player.x,z:player.z};
  for(let i=0;i<10;i++){player.hp=100;tick()}
  assert(Math.hypot(player.x-hit.x,player.z-hit.z)>.5,'il giocatore non è stato spinto');
 }finally{f.dispose()}
}
// ---- preset Bassa: cap 10 in singolo
{
 const f=match(false,{low:true}),{game,player,tick}=f;
 try{
  let peak=0;
  for(let i=0;i<20/dt;i++){player.hp=100;tick();peak=Math.max(peak,game.state().alive)}
  assert.equal(peak,10);
 }finally{f.dispose()}
}
// ---- Segugio: se tocca la preda a metà balzo atterra lì, non resta sospeso
{
 const f=match(false),{game,player,tick}=f;
 try{
  player.invulnerable=true;
  game._skipToWave(4);
  let hound=null;
  for(let i=0;i<30/dt&&!hound;i++){player.hp=100;tick();hound=game._npcs.find(e=>e.kind==='hound'&&e.hp>0&&!e.falling&&!e.rising)}
  assert(hound,'Segugio non comparso');
  for(const e of game._npcs)if(e!==hound&&!e.isBoss)e.p.x+=200;
  Object.assign(hound.p,{x:player.x+.25,y:player.y,z:player.z});
  hound.leap=.2;hound.hop=.45;hound.leapX=1;hound.leapZ=0;hound.leapSpeed=4;
  for(let i=0;i<3;i++){player.hp=100;tick()}
  assert.equal(hound.hop,0,'Segugio sospeso in aria a contatto con la preda');
  assert.equal(hound.leap,0);
 }finally{f.dispose()}
}
// ---- cadaveri: al massimo 14 a terra nel mondo aperto (budget di draw call, docs §2)
{
 const f=match(false),{game,player,tick}=f;
 try{
  player.invulnerable=true;
  let killed=0;
  for(let i=0;i<60/dt&&killed<24;i++){
   player.hp=100;tick();
   for(const e of game._npcs.slice())if(e.hp>0&&!e.shielded&&!e.isBoss&&!e.falling&&!e.rising){game._damage(e,e.hp,contactFor(e),'pistol');killed++}
  }
  for(let i=0;i<2/dt;i++){player.hp=100;tick()}
  assert(killed>=20,'abbattuti solo '+killed);
  assert(game._corpses.length<=14,'cadaveri a terra: '+game._corpses.length);
 }finally{f.dispose()}
}
// ---- co-op: i due flow field si aggiornano in tick diversi (0,25 s di scarto)
{
 const f=match(true),{game,world,player,partner,tick}=f;
 try{
  const calls=[],set=world.open.setFlowTarget;let frame=0;
  world.open.setFlowTarget=(i,x,z)=>{calls.push([frame,i]);return set(i,x,z)};
  for(;frame<6/dt;frame++){player.hp=partner.hp=100;tick()}
  world.open.setFlowTarget=set;
  const frames=i=>calls.filter(c=>c[1]===i).map(c=>c[0]);
  const a=frames(0),b=frames(1);
  assert(a.length>=10&&b.length>=10,'flow field non aggiornati: '+a.length+'/'+b.length);
  for(const t of a)assert(!b.includes(t),'due flow field nello stesso tick ('+t+')');
 }finally{f.dispose()}
}
console.log('open waves ok');
