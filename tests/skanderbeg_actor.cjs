'use strict';
// Exercise the production skeleton with deterministic input. Only image I/O is stubbed.
const assert=require('node:assert/strict');
const path=require('node:path');
const assets=path.resolve(__dirname,'../build_apk/assets');
global.window=global;
const T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['actor-data','roster','arcade-fx','reload-rig','damage-look','sword-pose','skanderbeg','actors']){
 require(path.join(assets,name+'.js'));
}
const look={sex:'Uomo',id:'skanderbeg',build:1,hair:0,skin:1,face:2,sword:true,scaleY:1.06,widthScale:1.07};
const actor=ArcActors.create(look),other=ArcActors.create(look);
actor.damageLook.prepare();
const node=name=>actor.root.getObjectByName(name);
const sword=node('Spada'),flames=node('Vampa'),blade=node('Lama');
assert.equal(actor.equip('sword'),true);
for(const id of ['pistol','ak','shotgun','launcher',null])assert.equal(actor.equip(id),false);
assert.ok(sword.visible);
assert.equal(actor.getMuzzleWorld(new T.Vector3(),new T.Vector3()),false);
assert.equal(UTSword.duration,.82);
assert.equal(UTSword.count,4);
assert.equal(UTSword.waveStart,.50);
assert.equal(UTSword.waveRange,15);
const V=()=>new T.Vector3(),a=V(),b=V(),v=V(),w=V(),f=V(),g=V(),q={};
const state={x:1.5,y:0,z:-2.3,yaw:.52,speed:0,aimYaw:.52};
function draw(slashProgress=-1,slash=0,extra={}){
 actor.update(1/60,{...state,slash,slashProgress,...extra});
 actor.root.updateMatrixWorld(true);
}
draw();
const first=node('footL').getWorldPosition(v).clone(),normal=blade.material;
const trail=node('Scia della lama'),ribbon=trail.geometry.attributes.position;
const toe=()=>v.set(0,-.081*look.scaleY,.215*look.widthScale).applyMatrix4(node('footR').matrixWorld);
const support=toe().clone();
for(let slash=0;slash<UTSword.count;slash++){
 let minX=0,maxX=0;
 for(let i=0;i<=100;i++){
  const p=i/100;
  draw(p,slash);
  UTSword.pose(slash,p,q);
  assert.ok(actor.getBladeWorld(a,b));
  assert.ok(Math.abs(a.distanceTo(b)-1.21)<1e-6&&b.y>0);
  // The rear shoe rotates around a fixed toe while the hips lead the shoulders.
  assert.ok(toe().distanceTo(support)<.002,'rear foot drift at '+slash+' / '+p);
  if(i===44)assert.ok(node('hips').rotation.y*node('spine').rotation.y<0);
  assert.equal(trail.visible,i>30&&i<72);
  if(trail.visible){
   v.fromBufferAttribute(ribbon,4).applyMatrix4(trail.matrixWorld);
   assert.ok(v.distanceTo(b)<1e-5,'leading edge tracks the physical tip');
   minX=Math.min(minX,q.x+1.4*q.dx);maxX=Math.max(maxX,q.x+1.4*q.dx);
  }
  f.set(q.x,q.y,q.z);g.set(q.dx,q.dy,q.dz);
  assert.ok(Math.abs(g.length()-1)<1e-6);
  assert.ok(v.copy(f).addScaledVector(g,.19).applyMatrix4(actor.root.matrixWorld).distanceTo(a)<1e-6);
  assert.ok(v.copy(f).addScaledVector(g,1.4).applyMatrix4(actor.root.matrixWorld).distanceTo(b)<1e-6);
  for(const s of [-1,1]){
   v.set(0,-s*.072,0).applyMatrix4(sword.matrixWorld);
   w.set(-s*.034,-.105,0).applyMatrix4(node(s===1?'handL':'handR').matrixWorld);
   assert.ok(v.distanceTo(w)<.002,'palm slipped from grip at '+slash+' / '+p);
  }
  if(i===30)assert.ok(slash===2?q.dx>.9:q.dy>.9);
  if(i===50){
   assert.ok(Math.abs(q.dx)<1e-6&&Math.abs(q.dy)<1e-6&&q.dz>.999);
   assert.ok(node('footL').getWorldPosition(v).distanceTo(first)>.32);
  }
  if(i===72)assert.ok(slash===2?q.dx<-.9:((slash===1?q.dx<0:q.dx>0)&&q.dy<-.5));
  if(slash===3&&p===UTSword.waveStart){
   const attack=UTSword.pose(0,p,{});
   assert.ok(q.z>attack.z+.05,'the wave stroke drives farther forward');
   assert.ok(node('footL').getWorldPosition(v).distanceTo(first)>.42);
   const before=UTSword.pose(slash,p-.001,{}),after=UTSword.pose(slash,p+.001,{});
   const dx=after.dx-before.dx,dy=after.dy-before.dy;
   assert.ok(dx>0&&dy<0&&Math.abs(dx/dy+1)<.05,'down-left diagonal at release');
  }
 }
 assert.ok(maxX-minX>(slash===2?3.5:2.1),'sweep width '+slash);
}
for(let slash=0;slash<UTSword.count;slash++){
 draw(UTSword.waveStart,slash,{flaming:true});
 assert.ok(flames.visible&&normal!==blade.material);
 assert.ok(!other.root.getObjectByName('Vampa').visible);
 assert.ok(trail.visible&&!other.root.getObjectByName('Scia della lama').visible);
 assert.ok(trail.material.color.r>trail.material.color.b);
 draw();
 assert.ok(!flames.visible&&normal===blade.material);
}
for(const transition of [{rollProgress:.5},{dead:1}]){
 draw(-1,0,transition);
 assert.ok(!sword.visible&&!trail.visible&&!actor.getBladeWorld(a,b));
 draw();
 assert.ok(sword.visible&&actor.getBladeWorld(a,b));
}
actor.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
assert.ok(actor.getTorchWorld(a,b)&&Math.abs(b.length()-1)<1e-6);
let freed=0;
for(const item of [trail.material,trail.geometry,flames.material,node('Mantello dei Castriota').geometry])item.addEventListener('dispose',()=>freed++);
assert.equal(node('Corazza').geometry,other.root.getObjectByName('Corazza').geometry);
actor.dispose();
assert.equal(freed,4);
other.dispose();
console.log('Skanderbeg rig OK: 404 paired blade and hand poses, wave release, planted toe, hip lead, blade trail, flame, roll, fall and disposal');
