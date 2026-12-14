/* Solo and training. Keep the actual levels, animated enemy capsules, blade
 * trajectory, clock, effects and encounter rules. Skip GPU texture uploads.
 * The scenarios reposition actors and set the level clock. All damage
 * comes from game.fire. Pass --baal to also play through both boss phases. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
const saved=new Map([['turno.lek','6999999']]);
let readOnly=false;
global.localStorage={
  getItem:key=>saved.get(key)??null,
  removeItem:key=>saved.delete(key),
  setItem(key,value){if(readOnly)throw Error('Storage unavailable');saved.set(key,value)}
};
for(const name of ['roster','reload-rig','arcade-fx','actor-data','worlds','damage-look','enemy-rigs',
  'sword-pose','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','combat'])
  require('../build_apk/assets/'+name+'.js');
const createActor=ArcActors.create;
ArcActors.create=(...args)=>{
  global.document={createElement:()=>({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
  })})};
  try{return createActor(...args)}finally{delete global.document}
};

const hero='skanderbeg',price=7000000;
const purchase=()=>ArcEconomy.buyHero(hero,price);
assert(!purchase().ok&&!ArcEconomy.ownsHero(hero));
assert.equal(ArcEconomy.points,price-1);
ArcEconomy.setPoints(price+317);
assert(!ArcEconomy.buyHero(hero,1).ok);
readOnly=true;
assert(!purchase().ok&&!ArcEconomy.ownsHero(hero));
assert.equal(ArcEconomy.points,price+317);
readOnly=false;
assert(purchase().ok&&ArcEconomy.ownsHero(hero));
assert.equal(ArcEconomy.points,317);
purchase();
assert.equal(ArcEconomy.points,317);
ArcEconomy.addPoints(1000);
const combatModule=require.resolve('../build_apk/assets/combat.js');
delete require.cache[combatModule];require(combatModule);
assert(ArcEconomy.ownsHero(hero));assert.equal(ArcEconomy.points,1317);
ArcEconomy.grantWeapon('mp5');ArcEconomy.grantUpgrade('laser');

const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' != '+y);
const front=new T.Vector3(0,0,1);
function scenario(mode,level,run){
  const scene=new T.Scene(),world=ArcWorld.create(level===6?'ship':'house',scene);
  const player={...world.spawn,vy:0,vx:0,vz:0,speed:0,sword:true};
  const events=[],result=[];
  let time=0;
  const game=ArcCombat.create({scene,world,mode,player,level,ambushSeed:18,
    effect(type,d){
      // Copy the values now. The game reuses hit vectors on subsequent ticks.
      if(type==='swordHit'){
        for(const v of [d.at,d.direction,d.planeNormal])assert([v.x,v.y,v.z].every(Number.isFinite));
        near(Math.hypot(d.planeNormal.x,d.planeNormal.y,d.planeNormal.z),1);
        events.push({type,time,id:d.targetId,fire:d.flaming,killed:d.killed,split:d.split,
          direction:{...d.direction},normal:{...d.planeNormal},at:{...d.at}});
      }else if(type==='swordSwing')events.push({type,time,index:d.slash,fire:d.flaming});
      else if(type==='bodyImpact'&&d.source==='sword')events.push({type,time,id:d.targetId,hp:d.hp});
      else if(['goreSplash','shot','reload','taunt','bulletCamStart'].includes(type))events.push({type,time});
    },
    onFinish(won,s){result.push([won,s.level,s.kills])}
  });
  const filter=type=>events.filter(e=>e.type===type);
  function step(n=1,dt=1/60){
    for(let i=0;i<n;i++){
      time+=dt;
      world.update(dt,[player,...game.actors()]);game.update(dt);
    }
  }
  function swing(dt=1/60,heading=front){
    const start=time,first=events.length;
    assert(game.canFire()&&game.fire(player,heading));
    assert(!game.canFire()&&!game.fire(player,front),'two attacks started together');
    let active=false;
    for(let i=0;i<Math.ceil(.9/dt);i++){
      step(1,dt);
      if(game.slashProgress>=0)active=true;
      assert.equal(game.weapon,'sword');
      assert(!game.bulletCam.active);
    }
    assert(active);assert.equal(game.slashProgress,-1);
    const hits=events.slice(first).filter(e=>e.type==='swordHit');
    assert.equal(new Set(hits.map(e=>e.id)).size,hits.length,'same enemy hit twice in one swing');
    for(const h of hits)assert(h.time-start>=.30*UTSword.duration-1e-6&&h.time-start<=.72*UTSword.duration+dt);
    return hits;
  }
  try{
    world.prepareRoutes();assert(game.prepareStage());
    player.invulnerable=true;
    run({world,game,player,step,swing,filter,result});
    assert.equal(filter('shot').length+filter('reload').length+filter('bulletCamStart').length,0);
  }finally{game.dispose();world.dispose()}
}
function place(player,e,z,x=0){
  e.p.x=player.x+x;e.p.y=player.y;e.p.z=player.z+z;
  e.path=[];e.yaw=Math.PI;e.speedFactor=0;e.navTimer=5;e.attackTimer=5;
  assert(e.model.contactBody().length>5,'use the animated rig');
}
function swordOnly(game){
  const s=game.state();
  assert(s.sword&&!s.laser&&!s.akUnlocked&&!s.reloading);
  assert.equal(s.weapon,'sword');assert.deepEqual(s.weapons,['sword']);
  assert.deepEqual([s.ammo,s.capacity,s.reserve,s.specialAmmo],[0,0,0,0]);
  assert.deepEqual(s.ammoTable,{});
  for(const id of ArcCombat.order)if(id!=='sword')assert.equal(game.equip(id),false,id);
  assert(!game.reload());assert.equal(game.weapon,'sword');
}
scenario('training',1,({world,game,player,step,swing,filter})=>{
  swordOnly(game);
  ArcEconomy.setPoints(price);
  assert(!game.buy('m249').ok);assert.equal(ArcEconomy.points,price);
  const gear=game.pickups().filter(p=>p.kind==='shotgun'||p.kind==='akAmmo');
  assert.equal(new Set(gear.map(item=>item.kind)).size,2);
  for(const item of gear){
    Object.assign(player,{x:item.x,y:item.y,z:item.z});step();swordOnly(game);
  }
  const food=game.pickups().find(item=>item.kind==='health');
  Object.assign(player,{x:food.x,y:food.y,z:food.z,hp:70});step();
  near(player.hp,70+player.maxHp*food.tierPct);swordOnly(game);
  Object.assign(player,world.spawn);
  assert(game.addEnemies());step(80);
  const [a,b,c]=game._npcs.filter(e=>!e.isExtra);
  // Both positions are reachable, but a Villa wall interrupts the sweep.
  Object.assign(player,{x:-10,z:-7.65});place(player,a,1.30);
  assert(world.canSpawnAt(player)&&world.canSpawnAt(a.p));
  assert(!world.clearLine({...player,y:1.13},{...a.p,y:1.13}));
  step();assert.deepEqual(swing(),[]);assert.equal(a.hp,a.maxHp);
  Object.assign(player,world.spawn);
  place(player,a,-1.3);place(player,b,3.8);place(player,c,0,3.6);
  step();assert.deepEqual(swing(),[]);
  place(player,a,1.25,.62);place(player,b,1.25,-.62);step();
  const hits=swing();
  assert.deepEqual(hits.map(h=>h.id),[a.id,b.id],'third swing crosses left to right');
  assert(hits.every(h=>h.killed&&!h.fire&&h.normal.y>.85&&h.direction.x<0));
  assert(hits.every(h=>h.split),'the same horizontal sweep must split both models');
  assert.equal(a.hp+b.hp,0);assert.equal(c.hp,c.maxHp);
  game._setPlayTime(59.95);step(2);assert(!game.flaming);
  step();assert(game.flaming);near(game.state().overdrive,15);swordOnly(game);
  place(player,c,1.25);step(1,.1);
  const fire=swing(.1);
  assert.equal(fire.length,1);assert(fire[0].fire&&fire[0].killed&&fire[0].split);assert.equal(c.hp,0);
  assert.deepEqual(filter('swordSwing').map(s=>s.index),[0,1,2,0]);
  assert.equal(filter('taunt').length,1);assert(filter('goreSplash').length>=3);
  step(139,.1);assert(game.flaming);near(game.state().overdrive,.1);
  step(1,.1);assert(!game.flaming);swordOnly(game);
  near(game.state().overdriveIn,45);
  step(450,.1);assert(game.flaming);near(game.state().overdrive,15);
  assert(game.setSword(false));assert.equal(game.weapon,'launcher');
  assert(game.setSword(true));swordOnly(game);assert(game.flaming);
  assert(game.setSword(false));step(150,.1);assert.equal(game.weapon,'pistol');
  assert(game.equip('mp5'));assert(game.setSword(true));swordOnly(game);
  assert(game.setSword(false));assert.equal(game.weapon,'mp5');
  // A return to Skanderbeg cannot resume an attack left in progress.
  assert(game.setSword(true));assert(game.fire(player,front));step(6);
  assert(game.setSword(false));assert.equal(game.slashProgress,-1);
  assert(game.setSword(true));step(60);assert.equal(game.slashProgress,-1);
  assert(game.addEnemies());step(80);
  const [side,forward]=game._npcs.filter(e=>e.hp>0&&!e.isExtra);
  place(player,side,0,1.3);place(player,forward,1.3);step();
  const turned=swing(1/60,new T.Vector3(1,0,0));
  assert.deepEqual(turned.map(h=>h.id),[side.id]);assert(forward.hp>0);
  // Rolling during the wind-up cancels the queued contact.
  assert(game.fire(player,front));
  const input={roll:true};
  for(let i=0;i<60;i++){game.movePlayer(1/60,input,0);step()}
  assert.equal(game.slashProgress,-1);assert.equal(forward.hp,forward.maxHp);
  game.endTrainingEnemies();Object.assign(player,world.spawn);
  assert(game.toggleTargets());
  const [target]=game.targets();
  const approach=new T.Vector3().subVectors(target,player).setY(0).normalize();
  Object.assign(player,{x:target.x-1.3*approach.x,y:target.y,z:target.z-1.3*approach.z});
  swing(1/60,approach);assert.equal(game.state().targetHits,1);
});

function campaign(level){
 scenario('arcade',level,({world,game,player,step,swing,filter,result})=>{
  // Fight each scheduled enemy at a fixed mark in the current sector. Use
  // the real mutation clock, gate, boss landing and completion conditions.
  const count=ArcCombat.levels[level-1],baal=level===6;
  let elites=0;
  for(let n=0;n<count;n++){
    if(n===Math.ceil(count/2)){
      assert(world.sectorGate.open);
      Object.assign(player,world.sectorGate.targets[0]);
      if(baal)Object.assign(player,{x:0,z:16});
    }
    const candidate=()=>game._npcs.find(e=>e.id===n&&e.hp>0);
    for(let i=0;i<120&&!candidate();i++)step(1,.1);
    const enemy=candidate();assert(enemy,'missing scheduled enemy '+n);
    for(const other of game._npcs)if(other!==enemy)other.speedFactor=0;
    place(player,enemy,1.28);step();
    if(enemy.elite){
      for(let i=0;i<40&&!enemy.isElite;i++)step(1,.1);
      assert(enemy.isElite&&enemy.hp>100);elites++;
    }
    const hits=swing(.05);
    const hit=hits.find(h=>h.id===n);
    assert(hit?.killed,'enemy survived '+n);
    if(n===0||enemy.elite)assert(hit.split,'missing cut for '+n);
    if(n===0)assert(hit.direction.x>0&&hit.direction.y<-.4,'diagonal to the left');
    if(n===1)assert(hit.direction.x<0&&hit.direction.y<-.4,'diagonal to the right');
    if(n===2)assert(hit.direction.x<0&&hit.normal.y>.85,'horizontal swing');
    assert.equal(enemy.hp,0);assert.equal(game.state().kills,n+1);
  }
  assert.equal(elites,Math.floor(count/10));swordOnly(game);
  assert.equal(game.state().personalKills,count);assert(!game.state().akUnlocked);
  for(let i=0;i<50&&(!game.liveBoss||game.liveBoss.falling);i++)step(1,.1);
  const boss=game.liveBoss;
  assert(boss&&!boss.falling);assert.equal(boss.hp,boss.maxHp);
  let strikes=0;
  while(boss.hp>0&&strikes<40){
    if(strikes===1){game._setPlayTime(60);step();assert(game.flaming)}
    place(player,boss,1.48);step();
    const before=boss.hp,gate=baal&&boss.phase===1?boss.maxHp/2:0;
    const hits=swing(.05).filter(h=>h.id===boss.id);
    assert.equal(hits.length,1);
    near(before-boss.hp,Math.min(122,before-gate));
    if(boss.hp>0)assert(!hits[0].split&&!hits[0].killed);
    if(gate&&boss.hp===gate)assert.equal(boss.phase,2);
    if(strikes===1)assert(hits[0].fire);
    strikes++;
  }
  const phases=baal?2:1;
  assert.equal(strikes,phases*Math.ceil(boss.maxHp/phases/122));
  assert.equal(filter('bodyImpact').filter(h=>h.id===boss.id).length,strikes);
  if(baal){assert(game.state().exitRequired);Object.assign(player,world.exit)}
  step(14,.1);
  assert.deepEqual(result,[[true,level,count]]);
  console.log('OK · level',level,'kills',count,'élites',elites,'boss hits',strikes,'phases',phases);
 });
}
campaign(2);
if(process.argv.includes('--baal'))campaign(6);
console.log('OK · purchase, loadout, pickup exclusion, Villa wall, combo, group hit and flames 15/60');
