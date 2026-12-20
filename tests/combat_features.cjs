/* Regression scenarios for the 1.0.2 game. All positions are in the virtual scene. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
global.THREE=require('../build_apk/assets/three.js');
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const vec=p=>V(p.x,p.y,p.z);
const sphere=(p,r)=>({a:p,b:p,r});
let createContacts=null;
const actorRecords=[];
global.ArcActors={create(){
  const root=new THREE.Group(),record={root,state:null};
  actorRecords.push(record);
  const model={root,update(dt,s){record.state=s;root.position.set(s.x,s.y,s.z)},dispose(){}};
  if(createContacts)model.contactBody=()=>createContacts(record.state);
  return model;
}};
// combat.js legge roster, dati degli attori e incontri boss al caricamento.
for(const name of ['roster','actor-data','boss-encounters'])require('../build_apk/assets/'+name+'.js');
require('../build_apk/assets/combat.js');
function fixture({mode='training',body,level=1}={}){
  const scene=new THREE.Scene(),player={x:0,y:0,z:0,yaw:0},events=[],finishes=[];
  const loc=(x,z)=>({x,y:0,z});
  const world={
    spawns:[[4,4],[5,-4],[7,2],[-7,2],[-3,6],[-4,-3],[1,8],[6,9],[9,-7],[-8,-7]].map(v=>loc(...v)),
    clearLine(){return true},support(){return 0},sectorAt(){return 'A'},route(a,b){return [b]},
    move(p){return {...p}},
    // Le porzioni di cibo hanno sostituito i medikit: siti cibo del settore A.
    foodSites:[[[3,-6],[-6,4],[8,0],[0,-9],[-9,0]].map(v=>loc(...v))],canSpawnAt(){return true}
  };
  const game=ArcCombat.create({scene,player,world,mode,level,getPlayerBody:body?()=>body(player):undefined,
    effect:(k,v)=>events.push([k,v]),onFinish:(w,s)=>finishes.push([w,s])});
  return {game,scene,player,world,events,finishes,tick(n=1){for(let i=0;i<n;i++)game.update(1/60)}};
}
// Il corpo a corpo non è più il contatto reale dei polsi (1.0.2): lo zombie entro
// CLAW_REACH (1,22 m) carica un fendente completo e colpisce allo STRIKE se vede
// il giocatore sullo stesso piano. Restano muro, altro piano, cadenza e sconfitta.
for(const mode of ['training','arcade']){
  const f=fixture({mode});
  if(mode==='training')f.game.addEnemies();
  while(!f.game.actors().length)f.tick();
  const e=f.game.actors()[0];
  Object.assign(f.player,{x:e.x+1.0,y:e.y,z:e.z});
  f.world.clearLine=()=>false;f.tick(80);assert.equal(f.game.state().hp,100,'no contact through wall');
  f.world.clearLine=()=>true;f.player.y=e.y+3.45;f.tick(80);assert.equal(f.game.state().hp,100,'other storey');
  f.player.y=e.y;
  for(let i=0;i<120&&f.game.state().hp===100;i++)f.tick();
  const blow=100-f.game.state().hp;assert.ok(blow>=10,'claw on both modes');
  f.tick(15);assert.equal(f.game.state().hp,100-blow,'no per-frame damage');
  for(let i=0;i<180&&f.game.state().hp===100-blow;i++)f.tick();
  assert.equal(f.game.state().hp,100-2*blow,'held contact repeats');
  const hp=f.game.pickups().find(p=>p.kind==='health');assert.ok(hp);
  const before=f.game.state().hp;
  Object.assign(f.player,hp);f.player.y+=3.45;f.tick();assert.equal(f.game.state().hp,before);
  f.player.y=hp.y;f.world.clearLine=()=>false;f.tick();assert.equal(f.game.state().hp,before);
  f.world.clearLine=()=>true;f.tick();assert.ok(f.game.state().hp>before);assert.equal(f.game.state().pickupGain,f.game.state().hp-before);
  assert.equal(f.game.state().pickupSerial,1);assert.equal(f.game.state().lastPickup,'health');
  Object.assign(f.player,{x:e.x+1.0,y:e.y,z:e.z});
  for(let i=0;i<6000&&!f.finishes.length;i++)f.tick();
  assert.equal(f.finishes.length,1);assert.equal(f.finishes[0][0],false);assert.equal(f.game.state().hp,0);
  const hurts=f.events.filter(([k])=>k==='hurt').map(([,v])=>v.amount);
  assert.ok(hurts.slice(0,-1).every(n=>n===blow),'same blow each swing');
  f.game.dispose();
}
createContacts=null;
const f=fixture(),g=f.game;
const all=g.pickups();assert.equal(all.filter(p=>p.kind==='shotgun').length,2);
assert.ok(!g.state().weapons.includes('shotgun'));assert.equal(g.equip('shotgun'),false);
const health=all.find(p=>p.kind==='health');Object.assign(f.player,health);f.tick();assert.equal(g.pickups().length,all.length,'medkit remains at full health');
g.equip('ak');
const gold=all.find(p=>p.kind==='shotgun');Object.assign(f.player,gold);f.tick();
assert.equal(g.state().weapon,'shotgun');assert.equal(g.state().ammo,3);assert.equal(g.state().specialAmmo,3);
assert.equal(g.state().lastPickup,'shotgun');assert.equal(g.state().pickupSerial,1);
Object.assign(f.player,{x:0,y:0,z:0});
f.world.spawns=[[-2,5],[0,5],[1.5,5],[-1.3,7],[3,6],[0,-5]].map(([x,z])=>({x,y:0,z}));
g.addEnemies();g.addEnemies();f.tick(230);assert.equal(g.actors().length,6);
f.world.clearLine=(a,b)=>{
 const t=(3-a.z)/(b.z-a.z);
 return !(t>0&&t<1&&a.x+(b.x-a.x)*t>1.3&&a.x+(b.x-a.x)*t<1.7);
};
const origin=V(.07,1.36,.27),ray=V(0,0,1);
assert.ok(g.aimDistance(origin,ray,2)===null);assert.ok(g.aimDistance(origin,ray,12)>4);
assert.ok(g.fire(origin,ray));assert.equal(g.state().kills,4,'front group, cover and rear exclusion');assert.equal(g.state().ammo,2);
const shot=f.events.find(([k])=>k==='shot')[1];assert.ok(shot.at.distanceTo(origin)<1e-8,'visual and action use the muzzle');
f.world.move=(p,dx,dz)=>({x:p.x+dx,y:p.y,z:Math.min(5.16,p.z+dz)});
f.tick(10);
// A bruciapelo lo shotgun ora fa esplodere i corpi (gore 'burst') invece della
// vecchia caduta cinematica spinta contro il muro: si verificano le uccisioni.
const blasts=f.events.filter(([k,v])=>k==='kill'&&v.source==='shotgun').map(([,v])=>v);
assert.equal(blasts.length,4);assert.ok(blasts.every(v=>v.direction.z>.78&&v.killed),'blast along the shot');
f.tick(50);assert.ok(g.fire(origin,ray));f.tick(60);assert.ok(g.fire(origin,ray));
// L'AK non è più in dotazione iniziale (equip('ak') fallisce): si torna alla pistola.
assert.equal(g.state().weapon,'pistol');assert.equal(g.state().specialAmmo,0);assert.ok(!g.state().weapons.includes('shotgun'));
g.dispose();
console.log('PASS claw swing through walls and storeys, cadence and defeat in both modes, food pickups, rare reserve, muzzle origin, cone with cover, close-range burst kills and automatic weapon return.');
