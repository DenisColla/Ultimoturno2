/* Authoritative two-player simulation. No sockets or campaign data. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
const saved=new Map(),writes=[];
global.localStorage={
 getItem:k=>saved.get(k)??null,
 setItem(k,v){saved.set(k,v);writes.push(k)},
 removeItem(k){saved.delete(k);writes.push(k)}
};
for(const name of ['roster','actor-data','worlds','damage-look','enemy-rigs','actors','ragdoll','boss-encounters','combat'])
 require('../build_apk/assets/'+name+'.js');
const actorFactory=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
 })})};
 try{return actorFactory(...args)}finally{delete global.document}
};
// An upgraded campaign must not affect the loadout or get modified.
ArcEconomy.setPoints(2000000);ArcEconomy.grantWeapon('mp5');
ArcEconomy.grantUpgrade('speed');ArcEconomy.grantUpgrade('laser');ArcEconomy.setAdrenaline(2);
writes.length=0;
const dt=1/60,near=(v,n)=>assert(Math.abs(v-n)<1e-6,v+' != '+n);
const point=(x,y,z)=>new T.Vector3(x,y,z);
function fixture(villa=false,level=1){
 const scene=new T.Scene(),events=[],results=[];
 const world=villa?ArcWorld.create('house',scene):{
  kind:level>=10?'parliament':'house',spawns:[{x:0,y:0,z:6}],spawn:{x:0,y:0,z:0,yaw:0},
  foodSites:level>=10?[[{x:0,y:0,z:-5}]]:[],canSpawnAt:()=>true,
  support:()=>0,move:p=>({...p}),route:(a,b)=>[{...b}],sectorAt:()=>'A',clearLine:()=>true
 };
 const player={...world.spawn,vx:0,vz:0,vy:0,speed:0},partner={...player,x:player.x+.8,heroBonus:.06};
 const game=ArcCombat.create({scene,player,partner,world,mode:'coop',level,ambushSeed:42,
  effect(type,data){if(type!=='spawn')events.push({type,data})},onFinish(won,s){results.push([won,s.kills])}});
 assert(game.prepareStage());
 const find=key=>events.filter(e=>e.type===key).map(e=>e.data);
 function tick(n=1){
  for(let i=0;i<n;i++){
   world.update?.(dt,[player,partner,...game.actors()]);
   game.update(dt);
  }
 }
 return {game,player,partner,world,tick,find,results,dispose(){game.dispose();world.dispose?.();assert(!scene.getObjectByName('Arcade'))}};
}
function hit(game,e){
 game._damage(e,e.hp,{at:point(e.p.x,e.p.y+1,e.p.z),direction:point(0,0,1),normal:point(0,0,-1),zone:'torso'},'pistol');
}
{
 const f=fixture(),{game,player,partner,tick,find}=f;
 try{
  const a=game.state();
  assert.equal(a.mode,'coop');assert.deepEqual(a.weapons,['pistol']);assert.deepEqual(game.pickups().map(x=>x.kind),['shotgun']);assert.equal(a.total,14);
  assert.equal(a.mateHp,100);assert.equal(a.mateAmmo,12);assert.equal(a.mateReload,-1);
  assert(!a.laser&&!a.points&&!a.adrenaline&&!game.useAdrenaline());
  assert(!game.buy('kevlar').ok&&!game.equip('mp5')&&!game.equip('launcher'));
  const r=game.movePartner(dt,{roll:true,y:1},0);
  assert(r.rolling&&partner.invulnerable&&!game.motion.rolling);assert(!game.canFirePartner());
  assert(game.canFire());
  for(let i=0;i<60;i++){
   const h=game.movePlayer(dt,{y:1,joystickEdge:false},0),g=game.movePartner(dt,{y:1,joystickEdge:false},0);
   player.vz=h.vz;partner.vz=g.vz;
  }
  near(player.vz,2.85);near(partner.vz,2.85*1.06);
  assert(!partner.invulnerable);
  tick(30);
  const target=game._npcs[0],torso=target.model.contactBody().find(c=>c.zone==='torso');
  function fire(p){
   const o=point(p.x,p.y+1.25,p.z),d=point(0,0,0).lerpVectors(torso.a,torso.b,.5).sub(o).normalize();
   return (p===partner?game.firePartner:game.fire)(o,d);
  }
  assert(fire(partner));near(target.hp,44-34*1.06);
  assert(!fire(partner));assert(fire(player));assert.equal(target.hp,0);
  assert.equal(game.state().kills,1);assert.equal(find('kill').length,1);assert.equal(find('hit')[0].partner,true);
  assert(find('shot')[0].partner&&!find('shot')[1].partner);
  assert.equal(game.state().ammo,11);assert.equal(game.state().mateAmmo,11);
  assert(game.reloadPartner());assert(!game.reloadPartner());tick(30);
  assert(game.state().mateReload>.4&&!game.state().reloading&&game.canFire());
  assert(!game.canFirePartner());assert(find('reload')[0].partner);tick(36);
  assert.equal(game.state().mateAmmo,12);assert.equal(game.state().mateReload,-1);
  assert.equal(game.state().ammo,11);
  assert(game.firePartner(point(partner.x,1.3,0),point(-1,0,0)));
  assert.equal(player.hp,100,'no friendly fire');
  game._setPlayTime(60);tick(5);
  assert.equal(game.state().weapon,'launcher');assert.equal(game.partnerState().weapon,'launcher');assert(game.state().overdrive>14);
  assert(!game.equip('pistol')&&!game.equipPartner('pistol'));assert.equal(game.bolts.length,16);
  assert(game.firePartner(point(partner.x,1.3,0),point(-1,0,0)));
  assert.equal(game.partnerState().ammo,2);assert.equal(game.state().ammo,3);
  assert(game.bolts[0].guest);near(game.bolts[0].factor,1.06);
  game._setOverdrive(.1);tick(10);
  assert.equal(game.weapon,'pistol');assert.equal(game.mateWeapon,'pistol');
  assert.equal(game.state().ammo,11);assert.equal(game.partnerState().ammo,11);
 }finally{f.dispose()}
}
// A guest with no campaign progress uses its own magazines, earned taunts,
// food and shared floor supplies. Only a host may remove world pickups.
{
 const f=fixture(false,12),{game,player,partner,world,tick,find}=f;
 const group=new T.Group(),replica=ArcCombat.createPickupReplica(world,group,12);
 const sync=()=>{
  const packet=JSON.parse(JSON.stringify(game.pickupFrame()));
  assert(replica.apply(packet));replica.update(dt);
  assert.equal(replica.list().length,game.pickups().length);
  assert.equal(replica.ammo().length,game._ammoDrops().length);
 };
 try{
  sync();assert(!replica.apply([[0,0],[],[]]));assert(!replica.apply([[],[[0,0,0,-1,0]],[]]));
  assert(!replica.apply([[],[],[[0,99,0,40,0]]]));assert.equal(replica.list().length,game.pickups().length);
  assert(game.equipPartner('barrett'));assert.equal(game.weapon,'pistol');
  player.invulnerable=partner.invulnerable=true;
  tick(30);
  for(let i=1;i<=3;i++){
   const npc=game._npcs.find(e=>e.hp>0);
   assert(npc);
   const torso=npc.model.contactBody().find(c=>c.zone==='torso');
   const from=point(partner.x,partner.y+1.25,partner.z);
   assert(game.firePartner(from,point(0,0,0).lerpVectors(torso.a,torso.b,.5).sub(from).normalize()));
   assert.equal(game.partnerState().personalKills,i);
   assert.equal(game.state().mateKills,i);
   assert.equal(game.state().personalKills,0);
   assert.equal(game.state().ammo,12);assert.equal(game.state().mateAmmo,5-i);
   tick(80);sync();
  }
  assert.deepEqual(find('taunt').map(e=>[e.partner,e.kills]),[[true,3]]);
  assert(game.reloadPartner());tick(190);
  assert.deepEqual(game.partnerState().ammoTable.barrett,[5,12]);
  assert.deepEqual(game.state().ammoTable.barrett,[5,15]);
  Object.assign(partner,{x:0,z:-5,hp:70});tick();
  assert(partner.hp>70&&partner.hp<=73.5);assert.equal(player.hp,100);
  assert.equal(game.partnerState().lastPickup,'health');assert.equal(game.state().pickupSerial,0);
  sync();game._dropAmmo(partner);sync();tick();
  assert.equal(game.partnerState().lastPickup,'ammo');
  assert(game.partnerState().ammoTable.barrett[1]>12);
  assert.equal(game.state().pickupSerial,0);
  Object.assign(partner,{x:0,z:6});tick();sync();
  assert.equal(game.mateWeapon,'shotgun');assert.equal(game.weapon,'pistol');
  assert.equal(game.partnerState().specialAmmo,3);assert.equal(game.state().specialAmmo,0);
  assert(!game.pickups().some(i=>i.kind==='lek'));
 }finally{replica.dispose();assert.equal(group.children.length,0);f.dispose()}
}
// Both players can be revived. Leaving the radius or breaking line of sight
// resets the full two-second timer; no movement or firing while down.
for(const guest of [true,false]){
 const f=fixture(),{game,player,partner,world,tick,find,results}=f;
 try{
  tick(35);const e=game._npcs[0];
  const victim=guest?partner:player,helper=guest?player:partner;
  Object.assign(victim,{x:.9,y:0,z:6,hp:10});
  tick(85);assert.equal(victim.hp,0);
  assert.equal(find('hurt')[0].partner,guest);assert.equal(find('down')[0].partner,guest);
  assert.equal(e.prey,helper);assert.equal(results.length,0);
  assert(game.state()[guest?'mateDown':'down']);
  const motion=(guest?game.movePartner:game.movePlayer)(dt,{roll:true,sprint:true,x:1},0);
  assert.equal(motion.vx,0);assert(!motion.rolling&&!motion.sprinting);
  assert(!(guest?game.canFirePartner:game.canFire)());
  Object.assign(helper,{x:2.6,y:0,z:6});tick(60);
  const key=guest?'mateRevive':'revive';
  near(game.state()[key],.5);
  world.clearLine=()=>false;tick(1);near(game.state()[key],0);
  world.clearLine=()=>true;tick(70);helper.x=4;tick(1);near(game.state()[key],0);
  helper.x=2.6;tick(119);assert.equal(victim.hp,0);tick(1);assert.equal(victim.hp,50);
  assert.equal(find('revive').length,1);near(game.state()[key],0);
  assert((guest?game.canFirePartner:game.canFire)());tick(115);
  assert.equal(victim.hp,50,'post-revival protection');
  victim.hp=0;helper.hp=0;tick(5);assert.deepEqual(results,[[false,0]]);
 }finally{f.dispose()}
}
// Actual villa, placement, gate and end-of-level boss. The guest alone can
// wake a sleeper and advance into the garden while the host is down.
{
 const f=fixture(true),{game,player,partner,world,tick,find,results}=f;
 try{
  player.invulnerable=partner.invulnerable=true;
  assert.equal(game.exitMarker,false);
  assert.equal(new Set(game._propsList.map(e=>e.archetypeId)).size,8);
  const sleeper=game._propsList.find(e=>e.ambush&&world.sectorAt(e.place)==='A');
  Object.assign(partner,sleeper.place);tick(3);assert(sleeper.isExtra);
  hit(game,sleeper);assert.equal(game.state().kills,0);
  Object.assign(partner,world.spawn);partner.x+=.6;
  let crossed=false;
  for(let frame=0;frame<1800&&!game.liveBoss;frame++){
   tick();
   for(const e of game._npcs)if(e.hp>0&&!e.isBoss&&!e.isExtra)hit(game,e);
   if(world.sectorGate.open&&!crossed){
    assert.equal(game.state().kills,7);player.hp=0;
    Object.assign(partner,world.sectorGate.targets[0]);crossed=true;
   }
  }
  assert(crossed&&game.liveBoss);assert.equal(game.state().kills,14);
  assert.equal(find('bossEnter').length,1);assert(!game.bulletCam.active);
  tick(170);const b=game.liveBoss;
  assert.equal(b.prey,partner);assert(b.encounter.shots.length>0);
  // The host is down. Check a released boss projectile against the
  // second player's collision capsule, independently of aiming.
  const shot=b.encounter.shots[0],hp=partner.hp;
  shot.root.position.set(partner.x,partner.y+.96,partner.z-.46);
  shot.dir.set(0,0,1);shot.range=2;shot.active=shot.root.visible=true;shot.waiting=false;
  partner.invulnerable=false;tick(3);partner.invulnerable=true;
  assert(partner.hp<hp&&!shot.active);assert.equal(find('hurt').at(-1).partner,true);
  assert.equal(game.state().points,0);assert.equal(game.state().score,0);
  assert.equal(game.state().weapon,'pistol');assert(game.state().akUnlocked);
  assert.deepEqual(game.state().ammoTable.ak,[25,25]);assert.deepEqual(game.partnerState().ammoTable.ak,[25,25]);
  assert(game.equipPartner('ak'));assert.equal(game.mateWeapon,'ak');assert.equal(game.weapon,'pistol');
  assert.equal(game.state().bossMaxHp,Math.round(34*60*1.2));
  assert.deepEqual(find('taunt').map(e=>[e.partner,e.kills]),[[false,3],[false,6],[false,9],[false,12]]);
  assert.equal(find('eliteMutation').length,0);
  assert.equal(find('bulletCamStart').length,0);
  hit(game,b);tick(100);assert.deepEqual(results,[[true,14]]);
 }finally{f.dispose()}
}
// 2.0 (docs/V2_0.md D4, §2.6): co-op Lek credited once at the end, host solo value of every kill, plus the win and pair bonus
// (the lost match had 0 kills, the won one 12). Nothing else is written.
assert(ArcEconomy.points>=2000000+14*100000+500000);assert.equal(ArcEconomy.adrenaline,2);
assert.deepEqual([...new Set(writes)].filter(k=>k!=='turno.points'&&k!=='turno.lek'),[]);
console.log('OK · independent input, damage and reload, revive, team defeat, guest ambush, gate, boss and isolated rewards');
