/* node tests/coop_v2.cjs · Co-op 2.0 (docs/V2_0.md §5): hello a 4 elementi con il kit
 * (potenziamenti e aspetto) validato e applicato, rifiuto della 1.9, mutazioni negative,
 * doppia lama e Furia replicate (input p[16], posa p[19]/p[20], evento KUNAI), power-up e
 * crolli sincronizzati sulla città vera, Lek co-op e banda ≤ 6 KB per fotogramma. */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const assets=path.resolve(__dirname,'../build_apk/assets');
const load=name=>fs.readFileSync(path.join(assets,name),'utf8');
const clean=v=>JSON.parse(JSON.stringify(v));
const KIT_MAX=200,FRAME_MAX=6*1024;
function memory(seed={}){
 const m=new Map(Object.entries(seed).map(([k,v])=>[k,JSON.stringify(v)]));
 return {getItem:k=>m.get(k)??null,setItem(k,v){m.set(k,String(v))},removeItem(k){m.delete(k)}};
}
// Saved profiles: Salo with upgrades and a free outfit; Skanderbeg at tier 3 with a bought cloak.
const HOST_SAVE={'turno.heroUpgrades':{edo:{dmg:0,hp:0,spd:0},salo:{dmg:2,hp:3,spd:1},aaron:{dmg:0,hp:0,spd:0},skanderbeg:{tier:0}},
 'turno.wardrobe':{salo:[1,2,0,0,0]},'turno.heroes':['edo','salo']};
const GUEST_SAVE={'turno.heroUpgrades':{skanderbeg:{tier:3}},'turno.wardrobe':{skanderbeg:[0,1,0,1]},'turno.wardrobeOwned':['knight.cloak.1']};
const HOST_KIT=[3,0,2,3,1,[1,2,0,0,0]],GUEST_KIT=[3,3,0,0,0,[0,1,0,1]];

// ---------------------------------------------------------------- 1. coop-link: hello and kit
const linkSource=load('coop-link.js');
function linkPair(mutateGuestHello){
 const queue=[],peers=[];
 const timers={setInterval:()=>0,clearInterval(){},setTimeout:()=>0,clearTimeout(){}};
 function phone(side,save){
  const log=[],sent=[];
  const transport={host(){},join(){},close(){},send(text){
   if(side===1&&mutateGuestHello){
    const msg=JSON.parse(text);
    if(msg[0]==='hello'){msg[2]=mutateGuestHello(msg[2]);text=JSON.stringify(msg)}
   }
   sent.push(text);queue.push([1-side,text]);return true;
  }};
  const win={performance:{now:()=>0},crypto:{getRandomValues:b=>{b[0]=4242}},TurnoLAN:transport,localStorage:memory(save),
   ArcEconomy:{ownsHero:id=>id==='skanderbeg'}};
  vm.runInNewContext(load('upgrades.js'),{window:win});vm.runInNewContext(load('wardrobe.js'),{window:win});
  vm.runInNewContext(linkSource,{window:win,...timers});
  const api=win.UTCoop;
  const link=api.create({status:(k,d)=>log.push([k,clean(d??null)]),load(p){log.push(['load',clean(p)]);return new Promise(()=>{})},
   begin(){},frame:()=>true,input:()=>true,pause(){},suspend(){},finish(){},closed(m){log.push(['closed',m])}});
  return {side,log,sent,link,api,receive:api.receive,entries:k=>log.filter(r=>r[0]===k)};
 }
 const a=phone(0,HOST_SAVE),b=phone(1,GUEST_SAVE);peers.push(a,b);
 const flush=()=>{let n=64;while(queue.length){assert(--n>0);const [to,text]=queue.shift();peers[to].receive('data',text)}};
 assert(a.link.host('salo',undefined,1));
 a.receive('waiting',JSON.stringify({ip:'192.168.1.9',code:'12345678'}));
 assert(b.link.join('192.168.1.9','12345678','skanderbeg'));
 a.receive('connected','host');b.receive('connected','guest');flush();
 return {a,b,shut(){a.link.leave();b.link.leave()}};
}
{
 const {a,b,shut}=linkPair();
 const hello=t=>JSON.parse(t.sent.find(x=>JSON.parse(x)[0]==='hello'))[2];
 const ha=hello(a),hb=hello(b);
 assert.equal(ha.length,4);assert.equal(hb.length,4);
 assert.equal(JSON.stringify(ha[3]),JSON.stringify(HOST_KIT),'kit dell\'host');
 assert.equal(JSON.stringify(hb[3]),JSON.stringify(GUEST_KIT),'kit del guest');
 for(const h of [ha,hb])assert(JSON.stringify(h).length<=KIT_MAX,'hello oltre '+KIT_MAX+' caratteri');
 const la=a.entries('load')[0]?.[1],lb=b.entries('load')[0]?.[1];
 assert(la&&lb,'nessun caricamento');
 assert.deepEqual(la.mateKit,GUEST_KIT);assert.deepEqual(lb.mateKit,HOST_KIT);
 assert.deepEqual(la.kit,HOST_KIT);assert.equal(la.mateId,'skanderbeg');assert.equal(lb.mateId,'salo');
 assert.deepEqual(clean(a.link.mateKit),GUEST_KIT);
 assert(!a.entries('closed').length&&!b.entries('closed').length);
 shut();
}
// A 1.9 phone (3-element hello) or another game version: «Versioni incompatibili».
for(const mutate of [h=>h.slice(0,3),h=>{h[3][0]=1;return h},h=>{h[0]='UT/1.9/5';return h}]){
 const {a,shut}=linkPair(mutate);
 assert.equal(a.entries('closed').length,1,'hello incompatibile accettato');
 assert.equal(a.entries('closed')[0][1],'Versioni incompatibili. Aggiornate il gioco su entrambi i telefoni.');
 assert(!a.entries('load').length);shut();
}
// Kits outside the rules: refused as invalid, never loaded.
for(const mutate of [h=>{h[3][1]=4;return h},h=>{h[3][2]=1;return h},h=>{h[3][5][1]=99;return h},h=>{h[3][5]=[0,0,0];return h},
 h=>{h[3]=h[3].slice(0,5);return h},h=>{h[3][1]=1.5;return h},h=>{h[3][5][0]=-1;return h},h=>{h[3]='x'.repeat(240);return h},h=>{h.push(0);return h}]){
 const {a,shut}=linkPair(mutate);
 assert.equal(a.entries('closed').length,1,'kit non valido accettato: '+mutate);
 assert.doesNotMatch(a.entries('closed')[0][1],/incompatibili/);
 assert(!a.entries('load').length);shut();
}
// Range-only fallback when the modules are missing (old harnesses): neutral kit, still validated.
{
 const win={};vm.runInNewContext(linkSource,{window:win,setInterval:()=>0,clearInterval(){},setTimeout:()=>0,clearTimeout(){}});
 const api=win.UTCoop;
 assert.equal(JSON.stringify(api.localKit('edo')),'[3,0,0,0,0,[0,0,0,0,0]]');
 assert.equal(JSON.stringify(api.localKit('skanderbeg')),'[3,0,0,0,0,[0,0,0,0]]');
 assert(api.kitValid('skanderbeg',[3,3,0,0,0,[0,1,0,1]]));
 assert(!api.kitValid('edo',[3,0,6,0,0,[0,0,0,0,0]])&&!api.kitValid('skanderbeg',[3,4,0,0,0,[0,0,0,0]]));
}
console.log('OK · hello 2.0 con kit ≤ '+KIT_MAX+' caratteri, kit applicato ai due telefoni, 1.9 rifiutata, 9 kit non validi rifiutati');

// ---------------------------------------------------------------- 2. two simulations on the city
global.window=globalThis;
const T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
global.localStorage=memory();
for(const name of ['roster','reload-rig','actor-data','openworld','worlds','arcade-fx','damage-look','enemy-rigs','upgrades','wardrobe',
 'sword-pose','sword-moves','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','sword-wave',
 'ow-waves','powerups','combat','coop-replica','coop-game'])require(path.join(assets,name+'.js'));
const actorFactory=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
 })})};
 try{return actorFactory(...args)}finally{delete global.document}
};
const main=load('main.js');
const HEROES=vm.runInNewContext(main.slice(main.indexOf('const HEROES = ['),main.indexOf('const clamp = (v,lo,hi)'))+';HEROES;');
const hero=id=>HEROES.find(h=>h.id===id);
const U=UTUpgrades,W=UTWardrobe,dt=1/60;
// The kit as main.js applies it: stats from the levels, the look composed with the tier.
const fromKit=(id,kit)=>U.fromKit(id,kit.slice(1,5));
const dressed=(id,kit)=>{const h=hero(id),t=h.sword?kit[1]:0;return W.compose(t?{...h,tier:t}:h,kit[5])};
function pair(hostId,hostKit,guestId,guestKit){
 const out={frames:0,rejected:0,bytes:[],events:[],hostEvents:[],last:null,probe:null};
 function make(authority){
  const scene=new T.Scene(),world=ArcWorld.create('openworld',scene);
  const id=authority?hostId:guestId,kit=authority?hostKit:guestKit,mateId=authority?guestId:hostId,mateKit=authority?guestKit:hostKit;
  const h=hero(id);
  const player={...world.spawn,yaw:0,vx:0,vy:0,vz:0,speed:0,sword:!!h.sword,heroBonus:h.bonus,stats:U.stats(id,h.bonus,fromKit(id,kit))};
  const link={
   sendFrame(f){
    const text=JSON.stringify(f);out.bytes.push(Buffer.byteLength(text));out.last=JSON.parse(text);out.frames++;
    if(out.probe){const probe=out.probe;out.probe=null;probe(clean(out.last))}
    if(!out.guest.game.frame(out.last))out.rejected++;
    return true;
   },
   sendInput(q){return out.host.game.input(clean(q))}
  };
  const game=UTCoopGame.create({host:authority,scene,world,player,level:1,mode:'open',seed:4242,
   mateLook:dressed(mateId,mateKit),mateKit,link,openSettings:{low:false},
   effect(type,v={}){(authority?out.hostEvents:out.events).push({type,partner:!!v.partner,kind:v.kind,phase:v.phase})},onFinish(){}});
  assert(game.prepareStage());
  return {scene,world,player,game};
 }
 out.host=make(true);out.guest=make(false);out.sim=out.host.game.simulation;
 const point=new T.Vector3(),idle={x:0,y:0,fire:false,swordTap:false};
 out.step=(n,controls=idle)=>{
  const h=out.host,g=out.guest;
  for(let i=0;i<n;i++){
   h.player.hp=h.player.maxHp;if(h.game.partner.hp>0)h.game.partner.hp=h.game.partner.maxHp;
   point.set(g.player.x,g.player.y+1.3,g.player.z+4);
   g.game.guestStep(dt,i?idle:{...controls},0,0,point);
   h.world.update(dt,[h.player,h.game.partner,...h.game.actors()]);
   h.game.hostStep(dt,0,0);h.game.update(dt);
  }
 };
 out.dispose=()=>{out.host.game.dispose();out.guest.game.dispose();out.host.world.dispose();out.guest.world.dispose()};
 return out;
}
const p=pair('salo',HOST_KIT,'skanderbeg',GUEST_KIT);
const H=p.host,G=p.guest,sim=p.sim;
// Upgrades and look applied on both phones.
{
 const mate=H.game.partner;
 assert.equal(mate.stats.tier,3);assert.equal(mate.maxHp,150,'vita del guest dal kit');assert.equal(H.player.maxHp,130,'vita dell\'host');
 assert(Math.abs(sim.statFactor(true,'dmg')-1.8)<1e-9,'danno del guest dal kit');
 assert(Math.abs(sim.statFactor(false,'dmg')-1.03*1.16)<1e-9&&Math.abs(sim.statFactor(false,'spd')-1.03*1.03)<1e-9,'statistiche dell\'host');
 assert.equal(H.game.mateSwordTier,3);assert.equal(G.game.swordTier,3);assert.equal(G.game.mateSwordTier,0);
 assert.equal(H.game.mateStats.tier,3);
 assert(H.scene.getObjectByName('Spada sinistra'),'il compagno T3 non impugna la seconda spada');
 assert(!G.scene.getObjectByName('Spada sinistra'),'seconda spada sul compagno umano');
 const look=H.game.mateActor.settings?.wardrobe??null;
 if(look)assert.deepEqual(clean(look),[0,1,0,1]);
}
// An invalid kit leaves the partner with its 1.9 rules (no stats, tier 0).
{
 const scene=new T.Scene(),world=ArcWorld.create('house',scene),h=hero('skanderbeg');
 const game=UTCoopGame.create({host:true,scene,world,player:{...world.spawn,yaw:0,vx:0,vy:0,vz:0,speed:0,sword:false,heroBonus:0},level:1,seed:1,
  mateLook:dressed('skanderbeg',[3,0,0,0,0,[0,0,0,0]]),mateKit:[3,5,0,0,0,[0,0,0,0]],link:{sendFrame:()=>true,sendInput:()=>true},effect(){},onFinish(){}});
 assert.equal(game.partner.stats,undefined);assert.equal(game.mateSwordTier,0);
 game.dispose();world.dispose();void h;
}
p.step(40);
assert.equal(p.rejected,0,'fotogrammi rifiutati all\'avvio');
// Health travels as a percentage (D6): the host's 130 HP read as 100% on the guest.
assert.equal(G.game.state().mateHp,100);
// The host's HUD reads the partner's health as a percentage too (review 2.0): the 150 HP
// guest at 110 HP is 73%, not «100% Vita» until it drops below 100 HP.
{
 const mate=H.game.partner;
 mate.hp=110;assert.equal(H.game.state().mateHp,73,'vita del compagno sull\'host in HP assoluti');
 mate.hp=.2;assert.equal(H.game.state().mateHp,1);
 mate.hp=mate.maxHp;assert.equal(H.game.state().mateHp,100);
}
// Food banner on the guest (review 2.0): the gain travels as a percentage of the guest's
// maxHp, the scale of its view (maxHp 100). A +40% medkit on 150 HP is 60 HP → 40, not 60.
{
 const real=sim.partnerState;
 sim.partnerState=()=>Object.assign(real(),{lastPickup:'health',pickupGain:60});
 try{p.step(4)}finally{sim.partnerState=real}
 const s=G.game.state();
 assert.equal(s.lastPickup,'health');assert.equal(s.maxHp,100);
 assert.equal(s.pickupGain,40,'guadagno del cibo in HP assoluti sul guest');
 assert.equal(Math.round(1000*s.pickupGain/s.maxHp)/10,40,'banner «+40% VITA»');
 // Other pickups keep their count (Lek, rounds).
 sim.partnerState=()=>Object.assign(real(),{lastPickup:'ammo',pickupGain:24});
 try{p.step(4)}finally{sim.partnerState=real}
 assert.equal(G.game.state().pickupGain,24);
 assert.equal(p.rejected,0);
}
// Negative mutations of a real frame: tier gating, bit ranges, power and blade events.
let mutations=0;
{
 let probed=false;
 p.probe=f=>{
  probed=true;
  const bad=[
   x=>x.b[19]=4,x=>x.b[20]=1024,x=>x.b[20]=-1,x=>x.b[20]=1.5,x=>x.b[15]=12,x=>x.b.pop(),x=>x.a.pop(),
   x=>x.a[15]=8,x=>x.a[15]=11,x=>x.a[19]=2,           // the human host (tier 0): no ninja move, no fury
   x=>x.b[6]=101,x=>x.b[6]=-1,
   x=>x.entities.e.push([0,19,0,7,50]),x=>x.entities.e.push([0,19,0,10,50]),x=>x.entities.e.push([0,19,2,1,50]),
   x=>x.entities.e.push([0,19,0,1,601]),x=>x.entities.e.push([0,19,0,1]),
   x=>x.entities.e.push([0,20,1,0,100,0,0,9]),x=>x.entities.e.push([0,20,1,0,100,0,0,0]),x=>x.entities.e.push([0,20,0,0,100,0,0,5]),
   x=>x.entities.e.push([0,20,1,0,100,0,0,5,1])];
  for(const mutate of bad){const copy=clean(f);mutate(copy);assert(!G.game.frame(copy),'mutazione accettata: '+mutate);mutations++}
  const ok=clean(f);ok.entities.e.push([0,20,1,0,100,0,0,5]);void ok;
 };
 p.step(3);assert(probed);assert.equal(p.rejected,0);
 // The 17th input number: only 0..3.
 const base=[0,0,0,0,0,0,1,0,0,0,1,4,0,0,0,0];
 assert(H.game.input([...base,3]));assert(!H.game.input([...base,4]));assert(!H.game.input([...base,-1]));assert(!H.game.input([...base,1.5]));
 assert(!H.game.input([...base,0,0]));
 p.step(3);
}
// Blade fan (T1+): the guest's «Lame» reaches the host, the KUNAI event is replayed on the guest.
{
 p.step(300); // the probe input above (bit0) already threw one fan: wait past the 4 s recharge
 assert(p.events.some(e=>e.type==='kunai'),'il bit «Lame» del 17° numero non ha lanciato');
 const before=p.events.filter(e=>e.type==='kunai').length;
 p.step(1,{x:0,y:0,fire:false,swordTap:false,kunai:true});p.step(40);
 assert(p.events.filter(e=>e.type==='kunai').length>before,'nessun ventaglio di lame replicato sul guest');
 assert(sim._moves(true).kunaiCooldown>0,'il ventaglio del guest non è partito sull\'host');
 assert(G.game.state().kunaiCooldown>0,'ricarica delle lame assente nell\'HUD del guest');
 assert.equal(p.rejected,0);
}
// Fury (T3): input bit1 → host fury → pose p[19] bit1 → guest flag and banner event.
{
 p.step(300);
 const mv=sim._moves(true);mv.furyGauge=1;mv.furyLock=0;
 p.step(1,{x:0,y:0,fire:false,swordTap:false,fury:true});p.step(8);
 assert.equal(H.game.mateFury,1,'Furia del guest non avviata sull\'host');
 assert(p.last.b[19]&2,'bit della Furia assente nella posa');
 assert.equal(G.game.fury,1,'Furia non visibile sul guest');
 assert(p.events.some(e=>e.type==='swordFury'&&e.phase==='start'&&!e.partner),'nessun evento di inizio Furia sul guest');
 assert.equal(p.last.b[15],11,'mossa Turbine non replicata');
 p.step(9*60);
 assert.equal(H.game.mateFury,0);assert.equal(G.game.fury,0);
 assert(p.events.some(e=>e.type==='swordFury'&&e.phase==='end'&&!e.partner));
 assert.equal(p.rejected,0,'fotogrammi rifiutati durante la Furia');
}
// Power-ups: given on the host to both players → POWER event, pose mask p[20], HUD pw*.
{
 const speed=UTPowerUps.KINDS.indexOf('speed'),shield=UTPowerUps.KINDS.indexOf('shield');
 sim._givePower(speed,true);sim._givePower(shield,false);p.step(6);
 const s=G.game.state();
 assert(s.pw1>0&&s.pw1<=12.01,'secondi del power-up assenti nell\'HUD del guest: '+s.pw1);
 assert(s.powers.some(x=>x.id==='speed'),'chip del power-up assente');
 assert(G.game.powerMask&1<<speed,'maschera del guest');assert(G.game.matePowerMask&1<<shield,'maschera dell\'host sul guest');
 assert(H.game.matePowerMask&1<<speed);
 assert(p.events.some(e=>e.type==='power'&&!e.partner&&e.kind===speed),'evento POWER del guest');
 assert(p.events.some(e=>e.type==='power'&&e.partner&&e.kind===shield),'evento POWER dell\'host');
 assert.equal(p.rejected,0);
}
// Power-up sites and collapses: the guest's city converges on the host's.
{
 p.step(50);
 assert.deepEqual(clean(G.world.open.powerList()),clean(H.world.open.powerList()),'siti dei power-up diversi');
 const free=H.world.open.structures.filter(s=>!s.landmark&&!s.collapsed),d=s=>Math.hypot(s.x-H.player.x,s.z-H.player.z);
 const rec=free.reduce((best,s)=>!best||d(s)<d(best)?s:best,null);
 assert(rec,'nessun edificio vicino');
 assert(H.world.open.collapseStructure(rec.id));
 p.step(20); // the debris hurts the 150 HP guest: HURT carries hp > 100 (regression 2.0)
 assert(G.world.open.structures[rec.id].collapsed,'crollo non replicato');
 assert(p.events.some(e=>e.type==='collapse'),'nessun evento di crollo sul guest');
 if(rec.house>=0)assert(G.world.open.houseCollapsed(rec.house));
 p.step(50);
 assert.deepEqual(clean(G.world.open.powerList()),clean(H.world.open.powerList()),'siti dopo il crollo');
 assert.equal(p.rejected,0);
}
// Co-op Lek (D4): personal kills × 50 Lek, 750·w per cleared wave, once per match.
{
 assert.equal(ArcCombat.coopLek(10,2,true),(10*50+750+1500)*1000);
 assert.equal(ArcCombat.coopLek(10,2,false),500*1000);
 const eco=ArcEconomy,before=eco.points;
 const first=sim.creditCoopLek(false),second=sim.creditCoopLek(true);
 assert.equal(first,second);assert.equal(eco.points,before+first,'Lek accreditati due volte');
}
// Bandwidth: every frame within 6 KB.
const max=Math.max(...p.bytes);
assert(max<=FRAME_MAX,'fotogramma di '+max+' B');
console.log('OK · città in co-op: kit applicato (vita 150/130, danno ×1,8, doppia lama), '+mutations+' mutazioni rifiutate, Lame e Furia replicate, power-up e crolli sincronizzati, Lek una volta');
console.log('OK · banda: '+p.frames+' fotogrammi, massimo '+max+' B (limite '+FRAME_MAX+')');
p.dispose();
