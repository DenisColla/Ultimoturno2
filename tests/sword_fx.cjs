/* Inspect the triangles of actual posed rigs, independently of WebGL. */
'use strict';
const assert=require('node:assert/strict');
const root='../build_apk/assets/';
global.window=globalThis;
const T=global.THREE=require(root+'three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['roster','reload-rig','actor-data','worlds','arcade-fx','damage-look','enemy-rigs','actors','sword-fx']){
 require(root+name+'.js');
}
global.document={createElement:()=>({getContext:()=>({
 createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
})})};
function actor(z,id){
 const boss=!!z.visualRecipe,scale=boss?2:1;
 const model=ArcActors.create(boss?{archetypeId:1,build:1}:z,true,scale,{boss:boss?z:null});
 if(!boss&&id===2)model.setElite(true);
 if(z.phase2)model.setBossPhase(2);
 const e={p:{x:1,y:0,z:5},hp:0,id,scale,model,yaw:.78};
 model.damageLook.prepare();
 model.update(1/60,{...e.p,yaw:e.yaw,speed:0});
 return e;
}
const scene=new T.Scene(),splash=[];
let floor=0;
const world={floorRevision:0,bloodFloor:()=>floor,pushOut:()=>false,bloodDistance:(a,d,r)=>r};
const cuts=UTSwordFX.create(scene,world,{pool(...args){splash.push(args)}});
const group=scene.getObjectByName('Tagli · spada');
const flames=group.getObjectByName('Fiamme sui corpi');
// 2.0: the kunai InstancedMesh lives in the same group.
const kunaiMesh=group.getObjectByName('Lame lanciate');
assert.ok(kunaiMesh&&kunaiMesh.isInstancedMesh&&!kunaiMesh.visible);
const meshes=group.children.filter(m=>m!==flames&&m!==kunaiMesh);
// Pool of half pairs per quality (Alta 10, Media 8, Bassa 6).
assert.equal(meshes.length,2*cuts.slots);assert.equal(cuts.slots,10);
const buffers=meshes.map(m=>m.geometry.attributes.position.array);
function tick(n){for(let i=0;i<n;i++)cuts.update(1/60)}
const P=new T.Vector3(),N=new T.Vector3(),D=new T.Vector3(),A=new T.Vector3();
function strike(e,i,fire=true,kill=true){
 A.set(e.p.x,e.p.y+1.14*e.scale,e.p.z);
 N.set([1,-1,0][i],1,0).normalize();
 D.set([-1,1,1][i],i===2?0:-1,.08).normalize();
 return cuts.hit(e,A,N,D,fire,kill);
}
function section(mesh){
 const g=mesh.geometry,{position,layer}=g.attributes;
 const sign=mesh.name==='Sezione superiore'?1:-1;
 assert.ok(mesh.visible&&g.drawRange.count>0);
 let caps=0,body=0;
 for(let j=0;j<g.drawRange.count;j++){
  const i=g.index.array[j];
  P.fromBufferAttribute(position,i).add(mesh.position).sub(A);
  const d=sign*P.dot(N);
  assert.ok(d>=-.0011,'each half stays on its side of the plane');
  if(layer.getW(i)===4){
   assert.ok(Math.abs(d)<.0011,'cut face follows the plane');caps++;
  }else body++;
 }
 assert.ok(caps>24&&body>100,'both cut face and outer skin present');
}
function settled(m){
 const g=m.geometry;
 let min=Infinity;
 for(let j=0;j<g.drawRange.count;j++){
  P.fromBufferAttribute(g.attributes.position,g.index.array[j]).applyQuaternion(m.quaternion).add(m.position);
  min=Math.min(min,P.y);
 }
 assert.ok(m.visible&&Math.abs(min-floor)<.01,'ground contact');
}
const boss=actor(UTRoster.levelBosses.find(z=>z.phase2)||UTRoster.levelBosses[0],4);
boss.hp=100;
assert.equal(strike(boss,2,true,false),false);
tick(2);
assert.ok(flames.visible&&flames.geometry.instanceCount>0);
assert.ok(meshes.every(m=>!m.visible));
const base=flames.geometry.attributes.base,x=base.getX(0);
boss.p.x+=2;tick(1);
assert.ok(Math.abs(base.getX(0)-x-2)<1e-4);
boss.p.x-=2;tick(240);
assert.equal(flames.visible,false);
assert.equal(boss.hp,100,'no second damage from fire FX');
assert.equal(strike(boss,1,true,false),false);
tick(1);boss.id++;tick(1);
assert.equal(flames.visible,false,'pooled enemy no longer burns');
boss.hp=0;
const enemies=[actor(ARCADE_BODIES.zombies[0],1),actor(ARCADE_BODIES.zombies[1],2),boss];
for(const [i,e] of enemies.entries()){
 assert.equal(strike(e,i,i===1),true);
 section(meshes[i*2]);section(meshes[i*2+1]);
}
const frozen=buffers[0].slice();
enemies[0].model.update(.05,{x:40,y:8,z:6,yaw:3,speed:2});
tick(120);
assert.deepEqual(buffers[0],frozen,'releasing the original actor does not change the cut');
assert.ok(flames.visible&&splash.length===6);
const bodies=meshes.slice(0,6);
bodies.forEach(settled);
floor=-2;world.floorRevision++;tick(60);
bodies.forEach(settled);
assert.ok(flames.visible);
tick(90);
assert.equal(flames.visible,false);
// A wall has no upward normal. A tabletop can support a section, but
// removing the prop must wake it even if no floor tile changed.
const shelf={prop:{destroyed:false}};
world.bloodProbe=(origin,direction,length)=>{
 const distance=origin.y;
 if(!shelf.prop.destroyed&&distance>=0&&distance<length){
  return {normal:{y:1},point:{y:0},solid:shelf};
 }
 return {normal:{y:0},point:{y:origin.y},solid:null};
};
assert(strike(enemies[1],1,false));tick(120);
const onTop=meshes.slice(6,8);
onTop.forEach(m=>assert(m.position.y>0&&m.position.y<.5));
shelf.prop.destroyed=true;tick(90);
onTop.forEach(settled);
delete world.bloodProbe;
floor=0;
for(let i=0;i<meshes.length+5;i++)assert.equal(strike(enemies[1],i%3),true);
tick(2);
assert.ok(meshes.every((m,i)=>m.visible&&buffers[i]===m.geometry.attributes.position.array));
assert.equal(group.children.length,meshes.length+2);
const resources=new Set([flames.material.uniforms.grain.value]);
for(const m of group.children){resources.add(m.geometry);resources.add(m.material)}
for(const asset of resources)asset.addEventListener('dispose',()=>resources.delete(asset));
cuts.dispose();cuts.dispose();tick(2);
assert.equal(resources.size,0);
assert.equal(group.parent,null);
assert.equal(strike(enemies[0],2),false);
console.log('PASS sword FX — three cut planes, elite and boss, pooled skin, falling floor, fire, disposal');
