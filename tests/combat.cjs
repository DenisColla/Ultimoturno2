/* Exercise the shipped arcade combat loop against deterministic rooms and blockers. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
global.THREE=require('../build_apk/assets/three.js');
const models=[];
global.ArcActors={create(look,zombie){
  assert.ok(zombie&&look.sex);
  const root=new THREE.Group(), record={root,look,last:null,disposed:false};
  models.push(record);
  return {root,update(dt,s){record.last=s;root.position.set(s.x,s.y,s.z)},dispose(){record.disposed=true}};
}};
require('../build_apk/assets/combat.js');
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
function fixture(mode='arcade',level=1){
  const scene=new THREE.Scene(),player={x:0,y:0,z:0,yaw:0},events=[],ends=[];
  let wall=false;
  const points=[[-6,0],[-5,4],[-5,-4],[0,-8],[4,-5],[6,-1],[7,4],[2,8],[0,9]];
  const world={
    spawns:points.map(([x,z])=>({x,y:0,z})),exit:{x:12,y:0,z:0},
    clearLine(a,b){return !wall || (a.x+.40)*(b.x+.40)>=0},
    move(a,dx,dz,radius){
      let x=a.x+dx;
      if(wall)x=a.x<-.4?Math.min(x,-.4-radius):Math.max(x,-.4+radius);
      return {x,y:a.y,z:a.z+dz};
    },
    support(){return 0},
    route(a,b){return [{...b}]}
  };
  const game=ArcCombat.create({scene,player,world,mode,level,profiles:[{sex:'Uomo',shirt:3},{sex:'Donna',shirt:2}],
    effect:(k,v)=>events.push(k),onFinish:(win,s)=>ends.push({win,...s})});
  const tick=(n=1)=>{for(let i=0;i<n;i++)game.update(1/30)};
  const shot=(p)=>{const a=V(player.x,player.y+1.24,player.z),b=V(p.x,p.y+1,p.z);return game.fire(a,b.sub(a).normalize())};
  return {scene,game,world,player,events,ends,tick,shot,wall(v){wall=v}};
}
const training=fixture('training');
const {game}=training;
assert.equal(game.actors().length,0);
assert.ok(game.toggleTargets());assert.equal(game.state().targetsOn,true);
assert.equal(game.fire(V(0,1.28,0),V(0,0,1)),true);
assert.equal(game.state().targetHits,1);
training.tick(20);game.fire(V(0,1.28,0),V(0,0,1));assert.equal(game.state().targetHits,2);
assert.equal(game.toggleTargets(),false);assert.equal(game.state().targetsOn,false);
for(const id of ['pistol','ak','launcher'])assert.ok(game.equip(id));
assert.equal(game.equip('missing'),false);
// Isolate occlusion from other enemies intercepting the test shots on our side.
const entrances=training.world.spawns;
training.world.spawns=entrances.filter(p=>p.x<-.8);
training.wall(true);
for(let n=0;n<3;n++)game.addEnemies();
training.tick(45);
assert.ok(game.actors().length>=2);
const behind=game.actors().find(p=>p.x<-.8);
assert.ok(behind);
game.equip('pistol');
for(let i=0;i<12;i++){
  training.shot(behind);training.tick(9);
}
assert.equal(game.state().kills,0);
training.wall(false);
game.endTrainingEnemies();
training.world.spawns=entrances;
assert.equal(game.state().alive,0);assert.equal(game.state().total,0);
for(const id of ['pistol','ak','launcher']){
  game.equip(id);game.addEnemies();training.tick(25);
  for(let i=0;i<110&&game.state().kills===0;i++){
    const p=game.actors()[0];if(p)training.shot(p);
    training.tick(1);
  }
  assert.ok(game.state().kills>=1,id);assert.equal(game.state().ammo,Infinity);game.endTrainingEnemies();
}
game.dispose();
const totals=[10,20,30,35,40,45,50,55,60];
for(let lv=1;lv<=9;lv++){
 const f=fixture('arcade',lv),g=f.game;
 assert.equal(g.toggleTargets(),false);assert.equal(g.state().total,totals[lv-1]);
 assert.equal(g.equip('launcher'),lv>=3);assert.equal(g.equip('ak'),lv>=2);g.equip(lv>=2?'ak':'pistol');
 let sawReload=false,maxSimultaneous=0;
 for(let i=0;i<40000&&!f.ends.length&&!g.state().exitRequired;i++){
   const npc=g.actors().sort((a,b)=>Math.hypot(a.x-f.player.x,a.z-f.player.z)-Math.hypot(b.x-f.player.x,b.z-f.player.z))[0];if(npc)f.shot(npc);
   f.tick();
   maxSimultaneous=Math.max(maxSimultaneous,g.state().alive);
   if(g.state().reloading)sawReload=true;
 }
 assert.equal(g.state().kills,totals[lv-1],JSON.stringify(g.state()));
 assert.ok(maxSimultaneous<=7);
 assert.ok(sawReload);
 if(lv%3===0){
   assert.equal(f.ends.length,0);assert.ok(g.state().exitRequired);
   Object.assign(f.player,{...f.world.exit,y:4});f.tick(10);assert.equal(f.ends.length,0);
   Object.assign(f.player,f.world.exit);f.tick(1);
 }
 assert.equal(f.ends.length,1);assert.ok(f.ends[0].win);f.tick(20);assert.equal(f.ends.length,1);g.dispose();
}
const lose=fixture('arcade',3);lose.tick(10000);assert.equal(lose.ends.length,1);assert.equal(lose.ends[0].win,false);
assert.equal(lose.ends[0].hp,0);lose.game.dispose();assert.ok(models.every(x=>x.disposed));
console.log('PASS 9 arcade levels, locks, 3 exits on the right floor, 3 weapons, walls, training cleanup, magazines, defeat and disposal.');
