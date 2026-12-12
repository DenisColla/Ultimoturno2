/* Arcade events identify one actual animated capsule per applied loss of life. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
global.THREE=require('../build_apk/assets/three.js');
const V=(x,y,z)=>new THREE.Vector3(x,y,z),models=[],blood=[];
let skeleton;
const ball=(zone,point,r)=>({zone,a:point,b:point,r});
const eps=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
let lastFx;
global.ArcFX={createWorldFX(){
 const fx={ticks:0,update(){this.ticks++},dispose(){},shot(){},trace(){},explode(){},impact(){},
  blood(at,dir,normal,source,floor){blood.push({at:at.clone(),dir:dir.clone(),normal:normal.clone(),source,floor})}
 };lastFx=fx;return fx;
}};
global.ArcActors={create(){
 const root=new THREE.Group(),paint=[],model={root,paint,resets:0,offset:0,
  damageLook:{hit(data){paint.push(data);data.surface=data.zone==='head'?'skin':'cloth'},reset(){model.resets++;paint.length=0}},
  update(dt,s){root.position.set(s.x,s.y,s.z);model.last=s},dispose(){},
  contactBody(){return skeleton(root.position,model.offset)}
 };models.push(model);return model;
}};
require('../build_apk/assets/combat.js');
function fixture(spawns,body){
 const player={x:0,y:0,z:0,yaw:0},scene=new THREE.Scene(),events=[];
 const world={spawns:spawns.map(([x,z])=>({x,y:0,z})),support:()=>0,move:p=>({...p}),route:(a,b)=>[b],clearLine:()=>true};
 const game=ArcCombat.create({scene,player,world,mode:'training',level:1,getPlayerBody:body?()=>body(player):undefined,
  profiles:[{sex:'Uomo'}],effect:(k,v)=>events.push([k,v])});
 return {game,player,world, events, impacts:()=>events.filter(([k])=>k==='bodyImpact').map(([,v])=>v),
   tick(n=1){for(let i=0;i<n;i++)game.update(1/60)}};
}
// A near miss against a sleeve must not intercept an actual head hit.
skeleton=(p,offset)=>[ball('foreL',V(p.x+.069,p.y+1.516,p.z-.30),.06),
 ball('head',V(p.x,p.y+1.53,p.z),.14),ball('handR',V(p.x+.62+offset,p.y+1.13,p.z),.075)];
const f=fixture([[0,5]]);
f.game.addEnemies();f.tick(20);
const start=V(0,1.3,0);
function shoot(f,origin,target){return f.game.fire(origin,target.clone().sub(origin).normalize())}
models[0].offset=.34;
f.world.clearLine=()=>false;shoot(f,start,V(.96,1.13,5));assert.equal(f.impacts().length,0);
f.world.clearLine=()=>true;f.tick(26);shoot(f,start,V(.96,1.13,5));
const hand=f.impacts()[0];assert.equal(hand.zone,'handR');assert.equal(hand.bone,'handR');
assert.equal(hand.lethal,false);eps(hand.damage,34);assert.equal(hand.hp,11);
eps(hand.at.distanceTo(V(.96,1.13,5)),.075);assert.equal(models[0].paint[0],hand);
f.tick(26);shoot(f,start,V(0,1.53,5));
const head=f.impacts()[1];assert.equal(head.zone,'head');assert.equal(head.bone,'head');assert.equal(head.source,'pistol');
assert.equal(head.actor,models[0]);assert.equal(models[0].paint[1],head);assert.equal(head.surface,'skin');
eps(head.at.distanceTo(V(0,1.53,5)),.14);eps(head.direction.length(),1);eps(head.normal.length(),1);assert.ok(head.normal.dot(head.direction)<-.98);
eps(head.damage,11);assert.ok(head.lethal);assert.equal(head.hp,0);eps(blood[1].floor,0);
assert.ok(head.at.distanceTo(blood[1].at)<1e-6);assert.equal(f.impacts().length,2);assert.equal(blood.length,2);
eps(hand.at.distanceTo(V(.96,1.13,5)),.075); // Old payload still records the original surface.
f.game.endTrainingEnemies();f.game.addEnemies();f.tick(20);assert.equal(models[0].resets,1);assert.equal(models[0].paint.length,0);f.game.dispose();

skeleton=(p)=>[ball('handR',V(p.x+.75,p.y+1.2,p.z),.10)];
const touch=fixture([[4,4]],p=>[ball('foreL',V(p.x-.75,p.y+1.2,p.z),.11)]);
touch.game.addEnemies();touch.tick(20);const npc=touch.game.actors()[0];
Object.assign(touch.player,{x:npc.x+1.65,y:npc.y,z:npc.z});
touch.world.clearLine=()=>false;touch.tick(15);assert.equal(touch.impacts().length,0);
touch.world.clearLine=()=>true;touch.tick(12);
const t=touch.impacts()[0];assert.equal(t.victim,'player');assert.equal(t.actor,null);assert.equal(t.zone,'foreL');
assert.equal(t.attackerZone,'handR');assert.equal(t.hp,90);assert.equal(t.damage,10);
eps(t.at.distanceTo(V(touch.player.x-.75,1.2,touch.player.z)),.11);eps(t.normal.x,-1);eps(t.direction.x,1);
touch.tick(15);assert.equal(touch.impacts().length,1);touch.tick(60);assert.equal(touch.impacts().length,2);
touch.tick(800);
assert.equal(touch.impacts().length,10);assert.equal(touch.game.state().hp,0);
const before=lastFx.ticks;touch.tick(8);assert.equal(lastFx.ticks,before+8);assert.equal(touch.impacts().length,10);
touch.game.dispose();

skeleton=(p)=>[ball('head',V(p.x,p.y+1.48,p.z),.14),ball('foreR',V(p.x+.5,p.y+1.2,p.z),.09)];
for(const weapon of ['shotgun','launcher']){
 const h=fixture([[0,5],[1.6,5],[-1.6,5],[-7,-6],[5,-7],[-8,1],[9,4],[5,9]]);
 if(weapon==='shotgun'){
  const item=h.game.pickups().find(p=>p.kind==='shotgun');Object.assign(h.player,{...item});h.tick(1);
  Object.assign(h.player,{x:0,y:0,z:0});assert.equal(h.game.state().weapon,weapon);
 }else h.game.equip(weapon);
 h.world.spawns=[{x:0,y:0,z:5},{x:1.6,y:0,z:5},{x:-1.6,y:0,z:5}];
 h.game.addEnemies();h.tick(130);
 // A solid wall shields the left-side actor from both the front cone and the blast.
 h.world.clearLine=(a,b)=> (a.x+.73)*(b.x+.73)>=0;
 const old=blood.length;
 shoot(h,start,V(0,1.48,5));h.tick(65);
 const hits=h.impacts();
 assert.equal(hits.length,2,weapon+' hits every exposed actor exactly once');
 assert.equal(new Set(hits.map(e=>e.targetId)).size,2);assert.equal(blood.length-old,2);
 for(const e of hits){
  assert.ok(e.at.x>-.72);assert.equal(e.source,weapon);assert.equal(e.heavy,true);assert.ok(e.lethal);
  assert.ok(e.zone==='head'||e.zone==='foreR');
  const p=e.actor.root.position,center=e.zone==='head'?V(p.x,1.48,p.z):V(p.x+.5,1.2,p.z);
  eps(e.at.distanceTo(center),e.zone==='head'?.14:.09);
 }
 const first=hits.find(e=>e.actor.root.position.x===0);assert.equal(first.zone,'head');
 h.game.dispose();
}
console.log('PASS animated head/hand, hidden target, unshared impact snapshots, recycled appearances, exact arm contact, once-per-damage effects, lethal presentation ticks, separate shotgun and blast surface hits behind cover.');
