/* 2.0 hero upgrades inside combat.js (docs/V2_0.md §2.6): owner.stats from
 * UTUpgrades.stats() scale damage (every weapon, explosions), walking and
 * sprint speed and maximum health; the partner's stats come from the co-op
 * kit. Levels at 0 behave exactly like the 1.9 hero bonus. Co-op Lek: each
 * phone credits its own share once (kills × 50, 750·w per open-world wave). */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
const saved=new Map();
global.localStorage={getItem:k=>saved.get(k)??null,setItem(k,v){saved.set(k,String(v))},removeItem(k){saved.delete(k)}};
for(const name of ['roster','actor-data','boss-encounters','combat','upgrades'])require('../build_apk/assets/'+name+'.js');
const U=window.UTUpgrades;
const near=(a,b,eps=1e-8)=>assert(Math.abs(a-b)<eps,a+' vs '+b);
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const contact={at:vec(0,1,6),normal:vec(0,0,-1),direction:vec(0,0,1),zone:'torso'};
const dt=1/60,LEK=1000;
global.ArcActors={create(){
  const root=new T.Group(),a=vec(0,0,0),body=[{zone:'torso',a,b:a,r:.22}];
  return {root,update(_,p){root.position.copy(p);a.set(p.x,p.y+1,p.z)},dispose(){},contactBody:()=>body};
}};
function fixture(stats,{partnerStats,mode='training'}={}){
  const player={x:0,y:0,z:0,yaw:0,vx:0,vz:0};
  if(stats)player.stats=stats;
  const partner=partnerStats!==undefined?{x:1,y:0,z:0,yaw:0,vx:0,vz:0,stats:partnerStats||undefined}:undefined;
  const world={kind:'house',spawn:{x:0,y:0,z:0,yaw:0},foodSites:[],canSpawnAt:()=>true,
    spawns:[{x:0,y:0,z:6}],sectorAt:()=>'A',support:()=>0,move:p=>({...p}),route:(_,b)=>[{...b}],clearLine:()=>true};
  const events=[];
  const game=ArcCombat.create({scene:new T.Scene(),player,partner,world,mode,level:1,
    effect(type,data){if(type==='bodyImpact')events.push(data.damage)}});
  assert(game.prepareStage());
  const tick=n=>{for(let i=0;i<n;i++)game.update(dt)};
  if(mode==='training')assert(game.addEnemies());
  tick(40);if(mode==='training')assert(game._npcs.length);
  return {game,player,partner,tick,events,npc:game._npcs[0]};
}
function walk(f,sprint){
  const {player,game}=f;player.vx=player.vz=0;
  for(let i=0;i<60;i++){const m=game.movePlayer(dt,{y:1,sprint,joystickEdge:false},0);player.vx=m.vx;player.vz=m.vz}
  return player.vz;
}

// ---- 1. Levels at 0 reproduce the 1.9 hero bonus (Edo +3 %, Aaron +6 %).
for(const bonus of [0,.03,.06]){
  const s=U.stats('edo',bonus,{dmg:0,hp:0,spd:0});
  near(s.dmg,1+bonus);near(s.spd,1+bonus);assert.equal(s.maxHp,100);assert.equal(s.tier,0);
  const f=fixture(s);
  assert.equal(f.player.maxHp,100);
  near(f.game.statFactor(false,'dmg'),1+bonus);
  near(walk(f,false),2.85*(1+bonus));
  f.npc.hp=f.npc.maxHp=1000;f.npc.zones={};
  f.game._damage(f.npc,8,contact,'pistol');near(1000-f.npc.hp,8*(1+bonus));
  f.game.dispose();
}

// ---- 2. Edo at level 5 everywhere: ×1.40 damage, ×1.15 speed, 150 HP.
const top=U.stats('edo',0,{dmg:5,hp:5,spd:5});
near(top.dmg,1.4);near(top.spd,1.15);assert.equal(top.maxHp,150);
{
  const f=fixture(top),{game,player,npc,events}=f;
  assert.equal(player.maxHp,150);assert.equal(player.hp,150);
  near(game.statFactor(false,'dmg'),1.4);near(game.statFactor(false,'spd'),1.15);
  near(game.damageFactor(false),1.4);
  near(walk(f,false),2.85*1.15);near(walk(f,true),2.85*1.42*1.15);
  // The roll keeps its distance (3.3 m) and its 20 protected frames.
  player.vx=player.vz=0;let travel=0,guard=0;
  for(let i=0;i<26;i++){const m=game.movePlayer(dt,{roll:i===0,y:1},0);travel+=m.vz*dt;if(m.iframe)guard++}
  near(travel,3.3);assert.equal(guard,20);
  // Shots and every shop weapon.
  npc.hp=npc.maxHp=5000;
  assert(game.fire(vec(0,1,0),vec(0,0,1)));near(events[0],34*1.4);
  for(const id of ArcCombat.order){
    npc.zones={};const before=npc.hp;
    game._damage(npc,8,contact,id);near(before-npc.hp,8*1.4,1e-6);
  }
  game.dispose();
}
// Explosions scale too (rocket on an elite, as in hero_bonuses.cjs).
function blast(stats){
  const {game,npc,player,tick,events}=fixture(stats);
  npc.hp=npc.maxHp=1000;npc.elite=true;npc.isElite=true;
  game._setPlayTime(60);tick(1);
  assert.equal(game.state().weapon,'launcher');
  assert(game.fire(vec(0,1,0),vec(0,0,1)));
  tick(35);assert.equal(events.length,1);
  game.dispose();return events[0];
}
near(blast(top),blast(null)*1.4,1e-6);

// ---- 3. Skanderbeg's tiers: his own statistics (applied to heavy bodies by the blade).
{
  const t3=U.stats('skanderbeg',0,{tier:3});
  assert.deepEqual([t3.tier,t3.maxHp],[3,150]);near(t3.dmg,1.8);near(t3.spd,1.12);
  const f=fixture(t3);
  assert.equal(f.player.maxHp,150);near(f.game.statFactor(false,'dmg'),1.8);
  f.game.dispose();
}

// ---- 4. Co-op: each player has his own stats (the partner's from the kit).
{
  const mateStats=U.stats('salo',0,U.fromKit('salo',[0,2,3,1]));
  near(mateStats.dmg,1.16);assert.equal(mateStats.maxHp,130);
  const f=fixture(top,{partnerStats:mateStats,mode:'coop'});
  const {game,player,partner}=f;
  assert.equal(player.maxHp,150);assert.equal(partner.maxHp,130);assert.equal(partner.hp,130);
  near(game.statFactor(false,'dmg'),1.4);near(game.statFactor(true,'dmg'),1.16);
  near(game.statFactor(true,'spd'),1.03);near(game.damageFactor(true),1.16);
  game.dispose();
  // A partner without stats keeps 100 HP.
  const g=fixture(null,{partnerStats:null,mode:'coop'});
  assert.equal(g.player.maxHp,100);assert.equal(g.partner.maxHp,100);
  g.game.dispose();
}

// ---- 5. Co-op Lek: the solo value of every kill, 1500·w per wave cleared, and the pair bonus on a win.
assert.equal(ArcCombat.coopLek({earned:900*LEK,waves:3,open:true}),(900+1500+3000+4500)*LEK);
assert.equal(ArcCombat.coopLek({earned:900*LEK,waves:3}),900*LEK);
assert.equal(ArcCombat.coopLek({waves:6,open:true}),1500*21*LEK);
assert.equal(ArcCombat.coopLek({waves:9,open:true}),ArcCombat.coopLek({waves:6,open:true}),'at most six waves');
assert.equal(ArcCombat.coopLek({won:true,pairs:3}),(500+3*250)*LEK);
assert.equal(ArcCombat.coopLek({won:true,pairs:99}),(500+6*250)*LEK);
assert.equal(ArcCombat.coopLek({earned:-3,waves:-1,open:true}),0);
{
  ArcEconomy.setPoints(0);
  const f=fixture(null,{partnerStats:null,mode:'coop'}),{game,tick}=f;
  for(let i=0;i<600&&!game._npcs.some(e=>e.hp>0);i++)tick(1);
  const npc=game._npcs.find(e=>e.hp>0);assert(npc,'no co-op enemy');
  npc.zones={};game._damage(npc,npc.hp+10,{...contact,at:vec(npc.p.x,npc.p.y+1,npc.p.z)},'pistol');
  assert(npc.hp<=0);
  const credit=game.creditCoopLek(false);
  assert.equal(credit,100*LEK);assert.equal(ArcEconomy.points,100*LEK);
  assert.equal(game.creditCoopLek(true),credit,'credited once');assert.equal(ArcEconomy.points,100*LEK);
  game.dispose();
  // Single player: nothing from this path.
  const g=fixture(null);assert.equal(g.game.creditCoopLek(true),0);g.game.dispose();
}

// ---- 6. «Ricomincia da capo» also clears upgrades and wardrobe.
for(const k of ['heroUpgrades','wardrobe','wardrobeOwned','points'])saved.set('turno.'+k,'1');
ArcEconomy.reset();
for(const k of ['heroUpgrades','wardrobe','wardrobeOwned','points'])assert(!saved.has('turno.'+k),k+' kept');

console.log('OK upgrades in combat · 1.9 bonus at level 0, damage/speed/health ×stats, roll intact, explosions, Skanderbeg tiers, co-op stats per player, co-op Lek once, reset');
