/* Exercise the real GPU instance buffers and combat damage paths without a GL context. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
for(const name of ['roster','actor-data','worlds','arcade-fx','boss-encounters','combat'])
  require('../build_apk/assets/'+name+'.js');
const batch=scene=>scene.getObjectByName('Effetti arcade').children.find(o=>o.material?.uniforms?.hitMask);
function puffs(mesh){
  const g=mesh.geometry;
  let count=0;
  for(let i=0;i<g.instanceCount;i++)if(g.attributes.particle.getX(i)===5)count++;
  return count;
}

{
  const scene=new T.Scene(),at=new T.Vector3(0,1,1),incoming=new T.Vector3(0,0,-1),normal=new T.Vector3(0,0,1);
  let queries=0,limit=Infinity;
  const fx=ArcFX.createWorldFX(scene,{bloodDistance(a,d,range){queries++;return Math.min(limit,range)}});
  const mesh=batch(scene),group=mesh.parent,n=group.children.length;
  const {center,dimensions,tint}=mesh.geometry.attributes,storage=center.array;
  const mask=mesh.material.uniforms.hitMask.value;
  assert(mask.image.data.some(x=>x>160));
  mesh.onAfterRender();
  fx.impactMist(at,incoming,normal);
  assert(mesh.visible);
  assert.equal(puffs(mesh),4);
  assert.equal(queries,4);
  const width=dimensions.getX(3),alpha=dimensions.getW(3),start=center.getZ(3);
  assert(start>at.z&&width>.3&&alpha>.8&&tint.getX(3)>tint.getY(3));
  fx.update(.06);
  assert(dimensions.getX(3)>width&&dimensions.getW(3)<alpha&&center.getZ(3)>start);
  fx.update(.34);
  assert.equal(mesh.geometry.instanceCount,0);
  assert(!mesh.visible);
  assert.equal(queries,4,'no repeated collision tests during flight');

  global.UTQuality={low:false,medium:true};
  fx.impactMist(at,incoming,normal);
  assert.equal(puffs(mesh),3);
  fx.update(.4);
  global.UTQuality={low:true};
  limit=.03;
  fx.impactMist(at,incoming,null);
  assert.equal(puffs(mesh),2);
  fx.update(.18);
  assert(center.getZ(1)<=at.z+limit);
  fx.update(.3);
  fx.impactMist(new T.Vector3(NaN,0,0),incoming,normal);
  assert.equal(puffs(mesh),0);
  fx.impactMist(at,null,new T.Vector3(0,1,0));
  assert(storage.every(Number.isFinite));
  fx.update(.4);
  global.UTQuality.low=false;
  limit=Infinity;
  for(let i=0;i<100;i++)fx.impactMist(at,incoming,normal);
  assert.equal(puffs(mesh),center.count);
  assert.equal(group.children.length,n);
  assert.equal(center.array,storage);
  fx.update(.4);
  assert.equal(puffs(mesh),0);
  fx.impact(at,incoming,'surface');
  fx.blood(at,incoming,normal,'touch',0);
  assert.equal(puffs(mesh),0,'no zombie cloud on walls or player');
  let disposed=0;
  mask.addEventListener('dispose',()=>disposed++);
  fx.dispose();
  assert.equal(disposed,1);
  assert.equal(group.parent,null);
}

// A minimal actor avoids canvas and texture loading. Combat, world and FX are real.
{
  let painted=0;
  global.ArcActors={create(look){return {
    root:new T.Group(),archetypeId:look.archetypeId,update(){},dispose(){},
    damageLook:{hit(){painted++},reset(){}}
  }}};
  const scene=new T.Scene(),world=ArcWorld.create('empty',scene),player={...world.spawn};
  const events=[];
  const game=ArcCombat.create({scene,world,player,mode:'training',level:1,ambushSeed:42,
    effect(type,data){if(type==='bodyImpact')events.push(data)}
  });
  assert(game.prepareStage());
  assert(game.addEnemies());
  for(let i=0;i<240&&game._npcs.length<3;i++)game.update(1/60);
  const [e,b,c]=game._npcs,mesh=batch(scene);
  function hit(target,power=1,expected=4){
    const contact={at:new T.Vector3(target.p.x,target.p.y+1,target.p.z),
      normal:new T.Vector3(0,0,-1),direction:new T.Vector3(0,0,1),zone:'torso'};
    const before=puffs(mesh);
    game._damage(target,power,contact,'pistol');
    assert.equal(puffs(mesh)-before,expected);
    return events.at(-1);
  }
  hit(e);
  assert.equal(painted,1,'ordinary wound still painted');
  e.elite=true;hit(e);e.elite=false;
  e.isBoss=true;e.encounter={guard:()=>1,gate:()=>0};hit(e);e.isBoss=false;e.encounter=null;
  assert(hit(e,e.hp).killed);
  hit(e,1,0);
  assert(hit(b,9999).burst);
  game.bulletCam.phase='impact';game.bulletCam.targetId=c.id;
  assert(hit(c,c.hp).cinematic);
  // Only fully settled bodies in dense fog can be culled. Switch back in place.
  const body={p:{x:player.x+26,z:player.z},rag:{sleeping:true},model:{root:new T.Group()}};
  game._corpses.push(body);scene.fog=new T.FogExp2(0,.086);
  UTQuality.low=true;game.refreshBodies();assert(!body.model.root.visible);
  UTQuality.low=false;game.refreshBodies();assert(body.model.root.visible);
  UTQuality.low=true;scene.fog.density=.025;game.refreshBodies();assert(body.model.root.visible);
  game._corpses.pop();UTQuality.low=false;
  game.dispose();world.dispose();
}
console.log('Impact mist OK: hit paths, high/medium/low, collision, fade, recycling and disposal');
