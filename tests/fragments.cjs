/* Exercise the actual instanced buffers, including prop reports produced by the villa. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
require('../build_apk/assets/worlds.js');
require('../build_apk/assets/arcade-fx.js');
const at=new T.Vector3(0,.54,0),origin=new T.Vector3(.08,.58,-.54);
const matrix=new T.Matrix4(),point=new T.Vector3(),size=new T.Vector3();
const det=(f,n)=>{for(let i=0;i<n;i++)f.update(1/60)};
function inspect(mesh,index){
  mesh.getMatrixAt(index,matrix);
  assert(matrix.elements.every(Number.isFinite));
  point.setFromMatrixPosition(matrix);
  size.setFromMatrixScale(matrix);
  return matrix;
}
function seated(mesh,floor){
  const vertices=mesh.geometry.attributes.position;
  for(let i=0;i<mesh.count;i++){
    inspect(mesh,i);
    let low=Infinity;
    for(let j=0;j<vertices.count;j++){
      point.fromBufferAttribute(vertices,j).applyMatrix4(matrix);
      low=Math.min(low,point.y);
    }
    assert(Math.abs(low-floor-.002)<1e-5,mesh.name+' height '+low);
  }
}
function pieces(scene){return scene.getObjectByName('Effetti arcade').children.filter(o=>o.name.startsWith('Frammenti '))}
function emit(fx,b){fx.propDebris(b.center,b.materialType,b.count,b.origin,b)}
for(const low of [false,true]){
  global.UTQuality={low};
  const scene=new T.Scene(),map=ArcWorld.create('house',scene);
  const fx=ArcFX.createWorldFX(scene,map),meshes=pieces(scene);
  const [board,clay,leaf,glass,chip]=meshes;
  assert.equal(meshes.length,5);
  for(const name of ['table','glass','vase']){
    const prop=map._props.find(e=>e.kind===name);
    assert(prop,name);
    const b=prop.bounds;
    const hit={kind:'prop',prop,point:new T.Vector3((b.x1+b.x2)/2,b.y2,(b.z1+b.z2)/2),normal:new T.Vector3(0,1,0)};
    if(name==='table'){
      const hitReport=map.shoot(hit,'pistol',1);
      assert.equal(hitReport.propBreaks[0].kind,'chip');
      emit(fx,hitReport.propBreaks[0]);
      assert(chip.count>=2&&chip.count<=3&&!board.count);
    }
    const report=map.shoot(hit,'launcher',1);
    assert(prop.destroyed);
    const event=report.propBreaks.find(e=>e.id===prop.id);
    assert.equal(event.kind,name);assert(event.width>0&&event.depth>0&&event.height>0);
    emit(fx,event);
    assert(!map.shoot(hit,'launcher',1).propBreaks.length);
    if(name==='table'){
      assert.equal(board.count,10);
      for(let i=0;i<10;i++){
        inspect(board,i);
        assert(point.x>=b.x1&&point.x<=b.x2&&point.z>=b.z1&&point.z<=b.z2);
        if(i<4)assert(Math.abs(matrix.elements[1])>event.height*.7,'four upright legs');
        else assert(size.x>event.width*.45&&size.z>event.depth*.3,'six top sections');
      }
    }
  }
  assert(clay.count>=(low?14:21));assert(leaf.count>=(low?4:6));
  assert.equal(glass.count,low?23:36);
  assert(glass.material.transparent&&glass.material.opacity<1);
  assert(!meshes.some(m=>m.geometry.isBoxGeometry));
  const before=board.instanceMatrix.array.slice();
  det(fx,12);assert.notDeepEqual(board.instanceMatrix.array,before);
  det(fx,310);
  const settled=meshes.map(m=>m.instanceMatrix.version);
  det(fx,75);
  assert.deepEqual(meshes.map(m=>m.instanceMatrix.version),settled,'no further uploads for settled debris');
  assert.equal(board.count,10);
  let disposed=0;
  const assets=new Set();
  for(const m of meshes){
    assets.add(m);assets.add(m.geometry);assets.add(m.material);
    if(m.material.map)assets.add(m.material.map);
  }
  for(const a of assets)a.addEventListener('dispose',()=>disposed++);
  fx.dispose();assert.equal(disposed,assets.size);map.dispose();
}
global.UTQuality.low=false;
{
  const scene=new T.Scene();
  let sweeps=0,floor=0;
  const world={floorRevision:0,bloodDistance(a,d,r){sweeps++;return Math.min(r,.32)},bloodFloor(){return floor},footHeight(){return floor}};
  const fx=ArcFX.createWorldFX(scene,world),meshes=pieces(scene),glass=meshes[3];
  const shard={kind:'glass',width:1.55,height:.9,depth:.04};
  fx.propDebris(at,'glass',36,origin,shard);
  assert.equal(sweeps,36);
  const initial=glass.instanceMatrix.array.slice();
  det(fx,270);
  for(let i=0;i<36;i++){
    inspect(glass,i);
    assert(Math.hypot(point.x-initial[16*i+12],point.z-initial[16*i+14])<.34);
  }
  assert.equal(sweeps,36,'wall sweep is only performed at emission');
  seated(glass,0);
  floor=-3.6;world.floorRevision++;
  det(fx,245);seated(glass,floor);
  const storage=meshes.map(m=>m.instanceMatrix.array);
  for(let i=0;i<60;i++){
    fx.propDebris(at,'ceramic_foliage',34,origin,{kind:'vase',width:.54,height:1.08,depth:.54});
    fx.propDebris(at,'wood',25,origin,{kind:'table',width:2.1,height:.86,depth:.87});
    fx.propDebris(at,'glass',36,origin,shard);
  }
  det(fx,330);
  for(const [i,m] of meshes.entries()){
    assert.equal(m.count,m.instanceMatrix.count);
    assert.equal(m.instanceMatrix.array,storage[i]);
    seated(m,floor);
  }
  assert.equal(fx.stats.propFragments,meshes.reduce((n,m)=>n+m.count,0));
  fx.dispose();
}
console.log('OK · prop reports, table legs, glass, curved ceramic, settled fragments, floor breach, reuse and disposal');
