/* 2.0 power-ups and destruction in the open world (docs/V2_0.md §3.3-§3.4):
 * sites inside the enterable houses (24 alone, 30 in co-op, new ones every
 * wave), pickup within 1.3 m, timed effects (stacking up to 2× base, expiry),
 * heal, double damage, super speed, shield, «Invincibile» contact damage,
 * frost nova and slow, endless ammo, explosive rounds that hurt buildings,
 * repeated blasts that collapse a house (crushing or pushing who is inside),
 * and no THREE allocation in the steady loop. */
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
const PW=window.UTPowerUps,dt=1/30;
const near=(a,b,eps=1e-6,msg='')=>assert(Math.abs(a-b)<=eps,msg+' '+a+' != '+b);
const contactFor=e=>({at:new T.Vector3(e.p.x,e.p.y+1.1,e.p.z),direction:new T.Vector3(0,0,1),normal:new T.Vector3(0,0,-1),zone:'torso',capsuleT:.5});

function match(coop){
 const scene=new T.Scene(),world=ArcWorld.create('openworld',scene),events=[],results=[];
 const player={...world.spawn,vx:0,vz:0,vy:0,speed:0};
 const partner=coop?{...world.spawn,x:world.spawn.x+1.2,vx:0,vz:0,vy:0,speed:0}:undefined;
 const game=ArcCombat.create({scene,world,player,partner,mode:'open',ambushSeed:11,openSettings:{low:false},
  effect(type,data){events.push({type,data})},onFinish(won,s){results.push([won,s])}});
 while(!game.prepareStage(40));
 const find=t=>events.filter(e=>e.type===t).map(e=>e.data);
 function tick(n=1){for(let i=0;i<n;i++){world.update(dt,[player,partner,...game.actors()].filter(Boolean));game.update(dt)}}
 // A live common enemy parked at (dx, dz) from `who`, still and harmless.
 function enemyNear(who,dx,dz,{heavy=false}={}){
  let e=null;
  for(let i=0;i<900&&!(e=game._npcs.find(n=>n.hp>0&&!n.falling&&!n.rising&&!n.shielded&&!n.isBoss&&!!n.heavy===heavy&&!n.parked));i++){
   player.hp=player.maxHp;if(partner)partner.hp=partner.maxHp;tick();
  }
  assert(e,'no enemy');
  e.parked=true;park(e,who,dx,dz);return e;
 }
 function park(e,who,dx,dz){
  e.p.x=who.x+dx;e.p.y=who.y;e.p.z=who.z+dz;e.path=[];e.navTimer=9;e.attackTimer=60;e.swing=0;e.speedFactor=0;
 }
 return {scene,world,game,player,partner,events,results,find,tick,enemyNear,park,
  dispose(){game.dispose();world.dispose();assert(!scene.getObjectByName('Arcade'))}};
}
const siteOf=(world,id)=>world.open.powerSites[id];

// ---------------------------------------------------------------- singolo
{
 const f=match(false),{world,game,player,find,tick,enemyNear,park}=f;
 try{
  // Wave 1 sites: 24 inside enterable houses, published to the world.
  assert.deepEqual(find('powerSites')[0],{wave:1,count:24});
  const flat=game.powerSites();
  assert.equal(flat.length,48);
  for(let i=0;i<flat.length;i+=2){
   const s=siteOf(world,flat[i]);assert(s&&s.house>=0,'site in a house');
   assert(Number.isInteger(flat[i+1])&&flat[i+1]>=0&&flat[i+1]<PW.BLADE,'kind '+flat[i+1]);   // «Lama ardente» only replaces ammo
  }
  // Pickup: walking into the house within 1.3 m takes it (0.1 s checks).
  const id=flat[0],kind=flat[1],site=siteOf(world,id);
  Object.assign(player,{x:site.x,y:0,z:site.z});player.hp=60;
  for(let i=0;i<10&&!find('power').length;i++)tick();
  const got=find('power')[0];
  assert(got,'power not picked up');
  assert.equal(got.site,id);assert.equal(got.partner,false);
  const k=kind===PW.AMMO?PW.AMMO:kind;assert.equal(got.kind,k);
  assert.equal(got.name,PW.catalog[k].name);assert(got.text.startsWith(PW.catalog[k].name+'!'));
  assert(world.open.powerNear(site.x,0,site.z,1.3)<0,'site emptied');
  const s=game.state();
  if(k!==PW.HEAL){
   assert(s.powerMask&(1<<k));assert.equal(game.powerMask,s.powerMask);
   assert(s.powers.length>=1&&s.powers[0].id===PW.catalog[k].id&&s.powers[0].seconds>0);
   assert(s['pw'+k]>0);
  }else assert.equal(got.gain,player.hp-60);
  PW.clear(game._powerState());player.hp=player.maxHp;

  // Stacking: +base each time, at most 2× base.
  game._givePower('speed');game._givePower('speed');game._givePower('speed');
  near(PW.left(game._powerState(),'speed'),24,1e-6,'speed stack');
  assert.equal(find('power').at(-1).seconds,24);
  // Super speed: ×1.6 on the walk.
  PW.clear(game._powerState());
  const pace=()=>{player.vx=player.vz=0;let v=0;for(let i=0;i<40;i++){const m=game.movePlayer(1/60,{y:1,sprint:false,joystickEdge:false},0);v=Math.hypot(m.vx,m.vz)}return v};
  const base=pace();game._givePower('speed');near(pace(),base*1.6,1e-6,'super speed');
  // Expiry: 'powerEnd' with the expired bit, mask cleared.
  PW.clear(game._powerState());game._givePower('speed');
  for(let i=0;i<12.4/dt;i++){player.hp=player.maxHp;tick()}
  assert(find('powerEnd').some(e=>e.mask&(1<<PW.SPEED)&&!e.partner));assert.equal(game.powerMask&(1<<PW.SPEED),0);

  // Heal: +50 % of the maximum.
  player.hp=30;assert.equal(game._givePower('heal'),PW.HEAL);assert.equal(player.hp,80);assert.equal(find('power').at(-1).gain,50);
  player.hp=player.maxHp;

  // Double damage: ×2 on every hit.
  const e1=enemyNear(player,0,6);
  game._givePower('double');near(game.damageFactor(false),2);
  e1.hp=e1.maxHp=500;let before=e1.hp;game._damage(e1,10,contactFor(e1),'pistol');near(before-e1.hp,20,1e-6,'double');
  PW.clear(game._powerState());

  // Shield ×0.3, «Invincibile» 0, then the normal claw.
  const claw=()=>{const hp=player.hp;game._strike(e1);const lost=hp-player.hp;player.hp=player.maxHp;tick(12);return lost};
  const raw=claw();assert(raw>0);
  game._givePower('shield');near(claw(),Math.max(1,Math.round(raw*.3)),0,'shield');
  PW.clear(game._powerState());game._givePower('star');assert.equal(claw(),0,'invincible');
  // «Invincibile» burns what it touches: 200/s within 1 m.
  park(e1,player,.7,0);before=e1.hp;
  for(let i=0;i<Math.round(.5/dt);i++){player.hp=player.maxHp;park(e1,player,.7,0);tick()}
  assert(before-e1.hp>=60&&before-e1.hp<=140,'contact damage '+(before-e1.hp));
  PW.clear(game._powerState());

  // Frost: the nova freezes everyone within 8 m; then each hit slows.
  park(e1,player,0,4);e1.speedFactor=1;e1.navTimer=0;e1.attackTimer=0;e1.impulse=0;
  game._givePower('frost');
  const nova=find('frostNova').at(-1);assert(nova&&nova.count>=1&&nova.radius===8);
  assert(e1.frozen>2);
  const at={x:e1.p.x,z:e1.p.z};
  for(let i=0;i<Math.round(1.5/dt);i++){player.hp=player.maxHp;tick()}
  assert(Math.hypot(e1.p.x-at.x,e1.p.z-at.z)<.05,'frozen bodies stand still');
  game._damage(e1,1,contactFor(e1),'pistol');assert(e1.slowed>2,'frost slows on hit');
  PW.clear(game._powerState());

  // Endless ammo: a full magazine plus more, never a reload.
  game._givePower('ammo');assert.equal(find('power').at(-1).kind,PW.AMMO);
  const dir=new T.Vector3(0,0,1),from=new T.Vector3();
  for(let i=0;i<40;i++){from.set(player.x,player.y+1.4,player.z);game.fire(from,dir);tick()}
  assert(!game.state().reloading,'no reload with endless ammo');
  PW.clear(game._powerState());

  // Explosive rounds: a hit spawns a small blast ('burst' small) that also hurts the city.
  const e2=enemyNear(player,0,5);e2.hp=e2.maxHp=900;
  game._givePower('boom');
  const bursts=find('burst').length;
  game._damage(e2,5,contactFor(e2),'pistol');tick(2);
  assert(find('burst').length>bursts&&find('burst').at(-1).small,'explosive round');
  // Cooldown 0.12 s: a second hit in the same frame does not blast again.
  const b1=find('burst').length;game._damage(e2,5,contactFor(e2),'pistol');game._damage(e2,5,contactFor(e2),'pistol');
  assert(find('burst').length-b1<=1);
  PW.clear(game._powerState());

  // A house under repeated blasts collapses: 'collapse' event, its site is never refilled.
  const target=siteOf(world,flat[2]);
  const at2=new T.Vector3(target.x,1,target.z);
  let collapsed=null;
  const victim=enemyNear(player,0,40);
  for(let i=0;i<40&&!collapsed;i++){
   park(victim,{x:target.x,y:0,z:target.z},.4,.4);victim.hp=victim.maxHp=1e6;
   game._explode(at2,122);player.hp=player.maxHp;tick(3);
   collapsed=find('collapse')[0];
  }
  assert(collapsed,'house never collapsed');
  assert.equal(collapsed.kind,'building');assert(collapsed.sx>0&&collapsed.sz>0&&collapsed.h>0);
  assert(find('structureHit').length>=1,'structure hit stages');
  assert(world.open.houseCollapsed(target.house));
  assert(victim.hp<=0||find('shove').some(s=>s.collapse),'who stood inside is crushed or pushed out');
  // Next wave: 24 new sites, none in the collapsed house.
  game._skipToWave(2);
  assert.deepEqual(find('powerSites').at(-1),{wave:2,count:24});
  const flat2=game.powerSites();
  for(let i=0;i<flat2.length;i+=2)assert.notEqual(siteOf(world,flat2[i]).house,target.house);

  // No THREE allocation in the steady loop with powers, pickups and contact damage active.
  const names=['Vector3','Vector2','Quaternion','Matrix4','Matrix3','Euler','Color','Box3','Sphere','Ray','Raycaster'];
  const keep=names.map(n=>T[n]);let count=0;
  for(const kd of ['speed','double','shield','star','frost','magnet'])game._givePower(kd);
  tick(5);
  names.forEach((n,i)=>{T[n]=class extends keep[i]{constructor(...v){super(...v);count++}}});
  try{for(let i=0;i<120;i++){player.hp=player.maxHp;tick()}}
  finally{names.forEach((n,i)=>{T[n]=keep[i]})}
  assert.equal(count,0,'THREE objects built in the loop with power-ups');
  console.log('singolo: sites 24/wave, pickup, stack, speed ×1.6, expiry, heal, double, shield, star, frost, ammo, boom, collapse');
 }finally{f.dispose()}
}

// ---------------------------------------------------------------- co-op
{
 const f=match(true),{world,game,player,partner,find,tick}=f;
 try{
  assert.deepEqual(find('powerSites')[0],{wave:1,count:30});
  assert.equal(game.powerSites().length,60);
  for(let i=0;i<60;i+=2)assert.notEqual(game.powerSites()[i+1],PW.MAGNET,'no magnet in co-op');
  // The partner picks up: event with partner:true, his own mask and HUD numbers.
  const id=game.powerSites()[0],kind=game.powerSites()[1],site=siteOf(world,id);
  Object.assign(partner,{x:site.x,y:0,z:site.z});
  for(let i=0;i<10&&!find('power').length;i++){player.hp=partner.hp=100;tick()}
  const got=find('power')[0];assert(got&&got.partner===true&&got.site===id);
  if(kind!==PW.HEAL){
   assert(game.matePowerMask&(1<<got.kind));assert.equal(game.powerMask,0);
   assert(game.partnerState()['pw'+got.kind]>0);
  }
  // Effects stay per player.
  game._givePower('double',true);near(game.damageFactor(true),2);near(game.damageFactor(false),1);
  console.log('co-op: sites 30/wave, no magnet, partner pickup and per-player effects');
 }finally{f.dispose()}
}
console.log('OK power-ups in combat');
