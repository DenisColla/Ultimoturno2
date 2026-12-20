/* Thrown blades of the ninja fan: fan of 5/8, 32 m/s, 16 m range (0.5 s),
 * hit callback with segments, recycling of a full pool, no allocation per
 * step, and the InstancedMesh renderer of sword-fx (kunai.sync). */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const v8=require('node:v8'),vm=require('node:vm');
v8.setFlagsFromString('--expose_gc');
const gc=vm.runInNewContext('gc');
const assets=path.resolve(__dirname,'../build_apk/assets');
global.window=global;
const T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['actor-data','roster','reload-rig','worlds','arcade-fx','damage-look','enemy-rigs',
 'sword-pose','sword-moves','actors','sword-fx'])require(path.join(assets,name+'.js'));
const M=UTSwordMoves,near=(a,b,e=1e-6)=>Math.abs(a-b)<e,dt=1/60;
function allocated(fn,calls){
 const space=()=>v8.getHeapSpaceStatistics().find(s=>s.space_name==='new_space').space_used_size;
 for(let i=0;i<3;i++)fn();
 gc();const before=space();fn();return (space()-before)/calls;
}

assert.deepEqual([M.KUNAI_COOLDOWN,M.KUNAI_SPEED,M.KUNAI_RANGE,M.KUNAI_HEIGHT],[4,32,16,1.25]);
assert.deepEqual({...M.kunaiFan(1)},{count:5,spread:50*Math.PI/180});
assert.deepEqual({...M.kunaiFan(2)},{count:8,spread:70*Math.PI/180});
assert.equal(M.kunaiFan(3).count,8);assert.equal(M.kunaiFan(0).count,5);
assert.equal(M.moves[9].throwAt,.30);

// ---- No allocation in the hot path (throw + step every frame). Measured
// first, with one stable callback as combat passes it: a call site that has
// seen many different callbacks boxes the coordinates (V8, not the pool).
const hot=M.createKunai(),test=(i,x0,y0,z0,x1,y1,z1)=>x1*x1+z1*z1>100;
const cost=allocated(()=>{for(let k=0;k<20000;k++){if(k%30===0)M.throwKunai(hot,k%7,0,k%5,k*.1,8,1.2,1);M.stepKunai(hot,dt,test)}},20000);
assert.ok(cost<8,'throw/step allocate '+cost+' B/frame');

// ---- Pool and fan geometry.
const pool=M.createKunai();
assert.equal(pool.n,16);
for(const k of ['x','y','z','vx','vz','life'])assert.ok(pool[k] instanceof Float32Array&&pool[k].length===16);
assert.ok(pool.owner instanceof Uint8Array&&pool.alive instanceof Uint8Array);
assert.equal(M.createKunai(0).n,1);
const yaw=.6,fan1=M.kunaiFan(1);
assert.equal(M.throwKunai(pool,2,0.5,-3,yaw,fan1.count,fan1.spread,3),5);
const angles=[];
for(let i=0;i<16;i++)if(pool.alive[i]){
 assert.ok(near(pool.x[i],2)&&near(pool.y[i],1.75)&&near(pool.z[i],-3),'leaves at the chest: y+1.25');
 assert.ok(near(Math.hypot(pool.vx[i],pool.vz[i]),32,1e-4));
 assert.ok(near(pool.life[i],.5));assert.equal(pool.owner[i],3);
 angles.push(Math.atan2(pool.vx[i],pool.vz[i]));
}
assert.equal(angles.length,5);
angles.sort((a,b)=>a-b);
assert.ok(near(angles[0],yaw-fan1.spread/2,1e-5)&&near(angles[4],yaw+fan1.spread/2,1e-5)&&near(angles[2],yaw,1e-5));
for(let i=1;i<5;i++)assert.ok(near(angles[i]-angles[i-1],fan1.spread/4,1e-5),'even fan');
// One blade: straight ahead.
const one=M.createKunai(4);M.throwKunai(one,0,0,0,0,1,1,0);assert.ok(near(one.vx[0],0)&&near(one.vz[0],32,1e-4));
// Invalid input throws nothing.
assert.equal(M.throwKunai(pool,NaN,0,0,0,5,1,0),0);assert.equal(M.throwKunai(null,0,0,0,0,5,1,0),0);

// ---- Flight: 16 m in 0.5 s, then gone; segments handed to the hit test.
const fly=M.createKunai();M.throwKunai(fly,0,0,0,0,1,0,0);
let travelled=0,last=null,steps=0;
const seg=(i,x0,y0,z0,x1,y1,z1)=>{
 assert.ok(near(y0,1.25)&&near(y1,1.25));
 if(last)assert.ok(near(x0,last[0])&&near(z0,last[1]),'segments are contiguous');
 travelled+=Math.hypot(x1-x0,z1-z0);last=[x1,z1];steps++;return false;
};
while(M.stepKunai(fly,dt,seg)>0)assert.ok(steps<100);
assert.ok(near(travelled,16,1e-3),'range '+travelled);
assert.ok(Math.abs(steps*dt-.5)<=dt+1e-9,'life '+steps*dt);
assert.equal(fly.alive[0],0);assert.equal(M.stepKunai(fly,dt,seg),0);
// Stopped by the first enemy or wall: the callback returning true ends it.
const wall=M.createKunai();M.throwKunai(wall,0,0,0,0,5,50*Math.PI/180,1);
const hits=[];
M.stepKunai(wall,.1,(i,x0,y0,z0,x1,y1,z1)=>{if(z1>4){hits.push(i);return true}return false});
assert.equal(hits.length,0);
let live=M.stepKunai(wall,.1,(i,x0,y0,z0,x1,y1,z1)=>{
 if(Math.abs(x1)<.5&&z1>3){hits.push(i);return true}return false;
});
assert.equal(hits.length,1,'only the central blade hits the post');
assert.equal(live,4);assert.equal(wall.alive[hits[0]],0);
assert.equal(M.stepKunai(wall,0,()=>true),0,'no time, no step');
assert.equal(M.stepKunai(wall,dt,null),4,'no callback: flight only');

// ---- Recycling: a full pool replaces the blades closest to expiry.
const full=M.createKunai(8);
M.throwKunai(full,0,0,0,0,8,1,1);
M.stepKunai(full,.2,null);
for(let i=0;i<4;i++)full.life[i]-=.1*(i+1); // older blades: 0.2,0.1,0.0,-0.1 left... expire soonest
full.life[3]=.05;
const before=Array.from(full.life);
M.throwKunai(full,9,0,9,Math.PI,3,0,2);
const replaced=[];for(let i=0;i<8;i++)if(full.owner[i]===2)replaced.push(i);
assert.equal(replaced.length,3);
const order=before.map((l,i)=>[l,i]).sort((a,b)=>a[0]-b[0]).slice(0,3).map(p=>p[1]).sort();
assert.deepEqual(replaced.sort(),order,'soonest to expire recycled');
for(const i of replaced)assert.ok(near(full.x[i],9)&&near(full.life[i],.5));
assert.equal(full.alive.reduce((a,b)=>a+b,0),8);
assert.equal(M.throwKunai(full,0,0,0,0,40,1,1),8,'capped by the pool size');

// ---- Renderer: one InstancedMesh of 16, synced from the pool.
global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})})};
const world={floorRevision:0,bloodFloor:()=>0,pushOut:()=>false,bloodDistance:(a,d,r)=>r};
const scene=new T.Scene(),cuts=UTSwordFX.create(scene,world,{pool(){}});
const mesh=scene.getObjectByName('Lame lanciate');
assert.ok(mesh&&mesh.isInstancedMesh&&mesh===cuts.kunai.mesh);
assert.equal(cuts.kunai.capacity,16);assert.equal(mesh.count,0);assert.equal(mesh.visible,false);
const view=M.createKunai(),fan2=M.kunaiFan(2);
M.throwKunai(view,1,0,2,-.4,fan2.count,fan2.spread,0);
let version=mesh.instanceMatrix.version;
assert.equal(cuts.kunai.sync(view,dt),8);
assert.equal(mesh.count,8);assert.ok(mesh.visible);assert.ok(mesh.instanceMatrix.version>version);
const m4=new T.Matrix4(),p=new T.Vector3(),qt=new T.Quaternion(),sc=new T.Vector3(),tipDir=new T.Vector3();
let k=0;
for(let i=0;i<view.n;i++){
 if(!view.alive[i])continue;
 mesh.getMatrixAt(k++,m4);m4.decompose(p,qt,sc);
 assert.ok(near(p.x,view.x[i])&&near(p.y,view.y[i])&&near(p.z,view.z[i]),'instance at the blade');
 tipDir.set(0,0,1).applyQuaternion(qt);
 const h=Math.hypot(tipDir.x,tipDir.z);
 assert.ok(h>.999&&near(Math.atan2(tipDir.x,tipDir.z),Math.atan2(view.vx[i],view.vz[i]),1e-4),'tip along the flight');
}
while(M.stepKunai(view,dt,null)>0)cuts.kunai.sync(view,dt);
assert.equal(cuts.kunai.sync(view,dt),0);assert.equal(mesh.count,0);assert.equal(mesh.visible,false);
M.throwKunai(view,0,0,0,0,8,1,0);
const syncCost=allocated(()=>{for(let n=0;n<5000;n++){if(n%31===0)M.throwKunai(view,0,0,0,n,8,1,0);M.stepKunai(view,dt,null);cuts.kunai.sync(view,dt)}},5000);
assert.ok(syncCost<16,'sync allocates '+syncCost+' B/frame');
assert.equal(cuts.kunai.sync(null,dt),0);
let freed=0;mesh.geometry.addEventListener('dispose',()=>freed++);
cuts.dispose();assert.equal(freed,1);assert.equal(cuts.kunai.sync(view,dt),0,'disposed: nothing drawn');
console.log('OK · kunai: fan 5/8, 32 m/s, 16 m in 0.5 s, contiguous hit segments, first hit stops, recycling, no allocation, InstancedMesh sync');
