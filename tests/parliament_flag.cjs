/* Use the shipped geometry, combat traces and projectile travel in the chamber.
 * Only the unrendered training dummies are stand-ins. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
for(const name of ['parliament','worlds','roster','actor-data','boss-encounters','combat'])
  require('../build_apk/assets/'+name+'.js');
const v=(x,y,z)=>new T.Vector3(x,y,z);
const center=v(0,6.1,12.17),forward=v(0,0,1),backward=v(0,0,-1);
const aim=p=>center.clone().sub(p).normalize();
const dt=1/60;
function chamber(stage,check){
  const scene=new T.Scene(),world=ArcWorld.create('parliament',scene,{stage});
  try{
    const flag=world.presidencyFlag;
    assert(flag,'missing presidency flag in stage '+stage);
    assert.equal(flag.damage,0);
    assert.equal(flag.holes,0);
    assert.equal(flag.burning,false);
    check(world,flag,scene);
  }finally{
    world.dispose();
    assert.equal(scene.children.length,0);
  }
}
function contact(world,origin,dir=forward){
  const hit=world.probe(origin,dir,45);
  assert.equal(hit?.kind,'flag',JSON.stringify(origin));
  assert(Math.abs(hit.distance-world.rayDistance(origin,dir,45))<1e-5);
  assert(Math.abs(hit.point.z-center.z)<.09,'trace escaped the cloth folds');
  assert(dir.dot(hit.normal)<0);
  const short=hit.distance-.12;
  assert.equal(world.probe(origin,dir,short),null);
  assert.equal(world.rayDistance(origin,dir,short),short);
  return hit;
}
for(const stage of [1,2,3,4])chamber(stage,(world,flag)=>{
  const origin=v(0,6.1,9);
  const seated=v(world.spawn.x,world.spawn.y+1.3,world.spawn.z);
  contact(world,seated,aim(seated));
  for(const sign of [-1,1]){
    contact(world,v(sign*3.57,6.1,9));
    contact(world,v(0,6.1+sign*2.02,9));
    for(const miss of [v(sign*3.64,6.1,9),v(0,6.1+sign*2.10,9)]){
      const wall=world.probe(miss,forward,6);
      assert.notEqual(wall?.kind,'flag');
      world.shoot(wall,'pistol');
    }
    if(stage>=3)assert.notEqual(world.probe(v(4.97*sign,4.9,22),backward,6)?.kind,'flag');
  }
  // A shorter path to another object must win, even when aimed at the eagle.
  const behindSeat=v(-13,1.3,-1),blocked=world.probe(behindSeat,aim(behindSeat),45);
  assert.equal(blocked.kind,'prop');
  assert.equal(world.rayDistance(behindSeat,aim(behindSeat),45),blocked.distance);
  world.shoot(blocked,'pistol');
  // An obstructed trace and an explosion across the back wall must not ignite it.
  assert.notEqual(world.probe(v(0,6.1,14),backward,6)?.kind,'flag');
  world.blast(v(0,6.1,13.4),1);
  world.blast(v(0,6.1,6),1);
  assert.equal(flag.damage,0);
  assert.equal(flag.holes,0);
  world.shoot(contact(world,origin),'pistol');
  assert(flag.damage>0&&flag.damage<.25);
  assert.equal(flag.burning,false);
  assert.equal(flag.holes,1);
  world.update(dt,[world.spawn]);
  assert.equal(flag.holes,1);
  world.shoot(contact(world,v(2,7,9)),'pistol');
  assert.equal(flag.holes,2);
  for(let n=0;n<40&&!flag.burning;n++){
    const before=flag.damage;
    world.shoot(contact(world,origin),'pistol');
    assert(flag.damage>before,'repeated hit failed to add damage');
    assert.equal(flag.burning,flag.damage>=.25);
  }
  assert(flag.burning&&flag.damage>=.25);
  for(const low of [true,false]){
    world.setLowQuality(low);
    for(let i=0;i<240;i++)world.update(dt,[world.spawn]);
    assert(flag.burning&&flag.damage>=.25&&flag.damage<=1,'ignition lost on quality change');
  }
  console.log('Parlamento',stage,'· cloth bounds, range, concealment, holes and persistent flames');
});
function explosiveDamage(offset){
  let damage;
  chamber(4,(world,flag)=>{
    const hit=contact(world,v(0,6.1,9));
    world.blast(v(0,6.1,hit.point.z-offset),1);
    damage=flag.damage;
    assert.equal(flag.burning,damage>=.25);
  });
  return damage;
}
const closeDamage=explosiveDamage(.012),edgeDamage=explosiveDamage(1.65);
assert(closeDamage>edgeDamage&&edgeDamage>0,'falloff within explosion radius');

global.ArcActors={create:()=>({root:new T.Group(),dispose(){},update(){},contactBody(){return []}})};
// The high banner cannot be reached by the fourth hero's melee animation.
const ranged=ArcCombat.order.filter(id=>id!=='sword');
for(const id of ranged)ArcEconomy.grantWeapon(id);
for(const id of ranged)chamber(4,(world,flag,scene)=>{
  const player={...world.spawn};
  const game=ArcCombat.create({world,scene,player,mode:'training',level:1});
  function tick(n=1){
    for(let i=0;i<n;i++){world.update(dt,[player]);game.update(dt)}
  }
  try{
    assert(game.prepareStage());
    if(id==='ak'){
      game.addEnemies();game.addEnemies();
      for(let i=0;i<600&&!game.state().akUnlocked;i++){
        tick();
        for(const e of game._npcs)if(e.hp>0){
          const at=v(e.p.x,e.p.y+1,e.p.z);
          game._damage(e,e.hp*4,{at,normal:backward,direction:forward,zone:'torso'},'pistol');
        }
      }
      game.endTrainingEnemies();
    }
    if(id==='shotgun'){
      Object.assign(player,game.pickups().find(p=>p.kind==='shotgun'));
      tick(4);
    }
    if(id==='launcher'){game._setPlayTime(60);tick()}
    else assert(game.equip(id),id);
    assert.equal(game.state().weapon,id);
    // The flamethrower only reaches six metres: from just below the cloth.
    Object.assign(player,{x:1.6,y:0,z:id==='flamer'?9.6:6.3});
    const from=v(player.x,player.y+1.35,player.z);
    assert.equal(flag.damage,0);
    assert(game.fire(from,aim(from)),id);
    if(id==='launcher')assert.equal(flag.damage,0,'projectile still in flight');
    tick(60);
    assert(flag.damage>0&&flag.holes>0,id+' did not scorch the main flag');
    assert.equal(flag.burning,flag.damage>=.25);
  }finally{game.dispose()}
});
// Also build with the same textured rendering path as the WebView, skipping
// network and canvas painting. The main and exterior flags share the texture.
{
  const context=new Proxy({}, {get:()=>()=>({addColorStop(){}})});
  global.document={createElement:()=>({getContext:()=>context}),head:{appendChild(){}}};
  let fabric;
  T.TextureLoader.prototype.load=url=>{
    const texture=new T.Texture();
    if(url.endsWith('albanian-flag.webp'))fabric=texture;
    return texture;
  };
  const released=[];
  chamber(4,(world,flag,scene)=>{
    const cloth=scene.getObjectByName('Bandiera della presidenza');
    const flame=scene.getObjectByName('Fuoco della presidenza');
    assert(cloth&&fabric&&flame&&!flame.visible);
    const u=flame.material.uniforms,mask=u.uBurn.value;
    const shader={uniforms:{},fragmentShader:'#include <map_fragment>'};
    cloth.material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.uBurn.value,mask,'the fire and perforation must align');
    const {width,height,data}=mask.image;
    function sample(x,y,channel){
      const i=Math.floor(width*((u.uSize.value.x/2-x)+u.uPad.value.x)/u.uSpan.value.x);
      const j=Math.floor(height*((y-center.y+u.uSize.value.y/2)+u.uPad.value.y)/u.uSpan.value.y);
      return data[(i+j*width)*4+channel];
    }
    for(const resource of [cloth.material,cloth.geometry,fabric,flame.geometry,flame.material,mask,u.uNoise.value]){
      resource.addEventListener('dispose',()=>released.push(resource));
    }
    const hit=contact(world,v(-1.6,5.25,9));
    world.shoot(hit,'pistol');
    world.update(dt,[world.spawn]);
    assert(flag.holes===1&&flame.visible&&u.uTime.value>0&&u.uSpread.value<0);
    assert(sample(-1.6,5.25,0)>178,'hole in front of hit');
    assert(sample(-1.6,5.58,1)>sample(-1.6,4.92,1),'flame rises');
    assert.equal(sample(1.6,5.25,0),0,'hit was not mirrored');
    assert.equal(sample(-1.6,6.95,0),0,'hit was not flipped');
    for(let i=0;i<8;i++)world.blast(hit.point);
    world.setLowQuality(true);
    const version=mask.version;
    for(let i=0;i<240;i++)world.update(dt,[world.spawn]);
    assert(flag.burning&&flag.damage<=1&&flame.visible&&u.uSimple.value);
    assert(u.uSpread.value>=Math.hypot(u.uSize.value.x,u.uSize.value.y),'fire reaches both corners');
    assert.equal(mask.version,version,'animate without uploading new textures every frame');
  });
  assert.equal(released.length,7);
  assert.equal(new Set(released).size,7);
}
console.log('OK · local and radial fire, reset, all',ranged.length,'ranged training profiles');
