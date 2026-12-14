/* Exercise the shipped motion, camera queue and health logic with stationary test actors. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
for(const name of ['roster','actor-data','boss-encounters','combat'])require('../build_apk/assets/'+name+'.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' vs '+b);
const vec=(x,y,z)=>new T.Vector3(x,y,z);
const contact={at:vec(0,1,6),normal:vec(0,0,-1),direction:vec(0,0,1),zone:'torso'};
const dt=1/60;
global.ArcActors={create(){
  const root=new T.Group(),a=vec(0,0,0),body=[{zone:'torso',a,b:a,r:.22}];
  return {root,update(_,p){root.position.copy(p);a.set(p.x,p.y+1,p.z)},dispose(){},contactBody:()=>body};
}};
function fixture(mode='training'){
  const player={x:0,y:0,z:0,yaw:0,vx:0,vz:0};
  const world={spawns:[{x:0,y:0,z:6}],sectorAt:()=>'A',support:()=>0,move:p=>({...p}),
    route:(_,b)=>[b],clearLine:()=>true};
  const events=[];
  const game=ArcCombat.create({scene:new T.Scene(),player,world,mode,level:1,
    effect(type,data){if(type==='bodyImpact')events.push(data.damage)}});
  assert(game.prepareStage());
  const tick=n=>{for(let i=0;i<n;i++)game.update(dt)};
  if(mode==='training')assert(game.addEnemies());
  tick(40);assert(game._npcs.length);
  return {game,player,tick,events,npc:game._npcs[0]};
}
function move(f,bonus,sprint){
  const {player,game}=f;
  player.heroBonus=bonus;player.vx=player.vz=0;
  let distance=0;
  for(let i=0;i<60;i++){
    const m=game.movePlayer(dt,{y:1,sprint,joystickEdge:false},0);
    player.vx=m.vx;player.vz=m.vz;distance+=Math.hypot(m.vx,m.vz)*dt;
    assert.equal(m.sprinting,sprint);
  }
  return {speed:player.vz,distance};
}
{
  const {game}=fixture();
  const step=(seconds,y,joystickEdge)=>{
    for(let i=0;i<Math.round(seconds/dt);i++)
      game.movePlayer(dt,{y,joystickEdge},0);
    return game.motion;
  };
  near(step(6,1,true).stamina,0);
  assert(step(1,1,true).exhausted);
  assert(!step(2,1,true).sprinting);
  near(game.motion.stamina,0);
  near(step(1,0,false).stamina,1);
  assert(!step(.1,1,true).sprinting);
  near(step(5,.40,false).stamina,6);
  assert(step(.1,1,true).sprinting);
  assert(!game.movePlayer(dt,{sprint:true,x:0,y:0},0).sprinting);
  game.dispose();
}
for(const sprint of [false,true]){
  const f=fixture(),base=move(f,undefined,sprint);
  near(base.speed,2.85*(sprint?1.42:1));
  for(const bonus of [.03,.06,0]){
    const sample=move(f,bonus,sprint);
    near(sample.speed,base.speed*(1+bonus));
    near(sample.distance,base.distance*(1+bonus));
  }
  near(f.game.motion.stamina,sprint?2:6);
  f.game.dispose();
}
for(const bonus of [0,.03,.06]){
  const {game,npc,player,events}=fixture();
  // The roll covers the same distance and grants the same protection.
  player.heroBonus=bonus;
  let travel=0,guard=0;
  for(let i=0;i<26;i++){
    const m=game.movePlayer(dt,{roll:i===0,y:1},0);
    travel+=m.vz*dt;if(m.iframe)guard++;
  }
  near(travel,3.3);assert.equal(guard,20);
  npc.hp=npc.maxHp=1000;
  assert(game.fire(vec(0,1,0),vec(0,0,1)));
  near(events[0],34*(1+bonus));
  for(const id of ArcCombat.order){
    npc.zones={};const before=npc.hp;
    game._damage(npc,8,contact,id);
    near(before-npc.hp,8*(1+bonus));
    near(events.at(-1),8*(1+bonus));
  }
  // Switching during pause cannot rewrite a shot in flight or compound bonuses.
  game.bulletCam.active=true;game.bulletCam.phase='flight';
  const before=npc.hp;
  game._damage(npc,7,contact,'pistol');near(npc.hp,before);
  player.heroBonus=0;
  game.advanceBulletCam(1.6,()=>{});
  near(before-npc.hp,7*(1+bonus));
  assert(!game.bulletCam.active);game.dispose();
}
function blast(bonus){
  const {game,npc,player,tick,events}=fixture();
  npc.hp=npc.maxHp=1000;npc.elite=true;npc.isElite=true;
  game._setPlayTime(60);tick(1);player.heroBonus=bonus;
  assert.equal(game.state().weapon,'launcher');
  assert(game.fire(vec(0,1,0),vec(0,0,1)));
  assert.equal(events.length,0);
  player.heroBonus=0;tick(35);
  assert.equal(events.length,1);near(1000-npc.hp,events[0]);
  game.dispose();return events[0];
}
const initial=blast(0);
for(const bonus of [.03,.06])near(blast(bonus),initial*(1+bonus));
{
  // A bonus that crosses the lethal threshold must trigger the same milestone
  // cut as an ordinary elimination, even after changing hero in pause.
  const {game,npc,player}=fixture('arcade');
  npc.hp=36;game.bulletCam.interval=1;player.heroBonus=.06;
  assert(game.fire(vec(0,1,0),vec(0,0,1)));
  assert(game.bulletCam.active);near(npc.hp,36);
  player.heroBonus=0;game.advanceBulletCam(1.6,()=>{});
  assert.equal(npc.hp,0);assert.equal(game.state().kills,1);
  game.dispose();
}
console.log('OK · hero bonuses, walk, sprint, roll, damage, flight and Bullet Cam');
