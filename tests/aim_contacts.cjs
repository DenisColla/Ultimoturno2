/* Run with Node. The actual character, articulated limbs, weapon transforms and meshes are used.
 * Only image acquisition is replaced because this regression measures geometry, not pixels. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const src=path.resolve(process.argv[2]||path.join(__dirname,'../build_apk/assets'));
global.window=global;
global.THREE=require(path.join(src,'three.js'));
const T=THREE;
T.TextureLoader.prototype.load=function(){return new T.Texture()};
for(const script of ['roster.js','reload-rig.js','arcade-fx.js','actor-data.js','damage-look.js','enemy-rigs.js','actors.js'])require(path.join(src,script));
global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})})};
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const direction=(yaw,pitch)=>vec(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
const origin=vec(),ray=vec(),physical=vec(),expected=vec(),axis=vec(),head=vec();
let checks=0,maxMiss=0,maxGrip=0,leastRise=1;
for(const sex of ['Donna','Uomo'])for(let build=0;build<3;build++){
 const a=ArcActors.create({sex,build,hair:0},false);
 const skeleton=a.root.getObjectByName('body').skeleton;
 const bone=name=>skeleton.getBoneByName(name);
 for(const kit of ['pistol','ak','launcher','shotgun']){
  a.equip(kit);
  const device=bone('spine').children.find(o=>o.userData.weapon===kit);
  assert(device);
  for(const camYaw of [-2.9,-1.08,.12,2.52])for(const camPitch of [-.70,.03,.62])for(const move of [-1,0,1]){
   const state={x:1.55,y:3.7,z:-4.8,yaw:camYaw+.43*move,speed:Math.abs(move)*2.8,
    vx:move*2.8*Math.cos(camYaw),vz:-move*2.8*Math.sin(camYaw),footHeight:()=>3.7,
    aiming:false,aimYaw:camYaw,aimPitch:camPitch,firing:0};
   const point=vec(state.x-.28*Math.cos(camYaw),state.y+1.40,state.z+.28*Math.sin(camYaw))
    .addScaledVector(direction(camYaw,camPitch),move===0?1.4:11.2);
   state.aimTarget=point;a.update(1/60,state);
   assert(a.getMuzzleWorld(origin,ray));
   const miss=expected.copy(point).sub(origin).cross(ray).length();
   assert(miss<.00001,`reticle missed by ${miss} m`);maxMiss=Math.max(maxMiss,miss);
   assert(expected.copy(point).sub(origin).dot(ray)>0);
   device.getWorldDirection(axis);assert(axis.dot(ray)>.999999);
   physical.copy(device.userData.muzzle);device.localToWorld(physical);assert(physical.distanceTo(origin)<1e-7);
   for(const side of ['R','L']){
    device.localToWorld(physical.copy(device.userData['grip'+side]));
    const error=bone('hand'+side).getWorldPosition(expected).distanceTo(physical);
    maxGrip=Math.max(maxGrip,error);assert(error<.016,`${sex} ${build} ${kit} ${side}: grip missed by ${error} m`);
   }
   const capsules=a.contactBody();assert(capsules.length>=15);
   const palm=capsules.find(c=>c.zone==='handR');
   assert(palm.a.distanceTo(bone('handR').getWorldPosition(expected))<1e-7);
   assert(capsules.every(c=>c.a.isVector3&&c.b.isVector3&&Number.isFinite(c.a.x+c.b.z)&&c.r>0));
   if(checks===0){
    const old=palm.a.clone();
    a.root.position.x+=.10;
    assert(Math.abs(a.contactBody().find(p=>p.zone==='handR').a.x-old.x-.10)<1e-8);
    a.root.position.x-=.10;
   }
   state.firing=1; a.update(1/60,state);
   assert(a.pointAt(point));a.getMuzzleWorld(origin,ray);assert(expected.copy(point).sub(origin).cross(ray).length()<1e-6);
   const level=Math.asin(ray.y);a.update(1/60,state);a.getMuzzleWorld(origin,ray);
   const rise=Math.asin(ray.y)-level;leastRise=Math.min(leastRise,rise);assert(rise>.055,`Low recoil ${rise}`);
   state.firing=0;
   for(let f=0;f<42;f++)a.update(1/60,state);
   a.getMuzzleWorld(origin,ray);assert(expected.copy(point).sub(origin).cross(ray).length()<.0001);
   checks++;
  }
 }
 a.dispose();
 const z=ArcActors.create({sex,build,hair:0},true),state={x:-3,y:.1,z:2,yaw:1.2,speed:0,footHeight:()=>.1,dead:0};
 for(const [x,w] of [[1,0],[-1,0],[0,1],[0,-1]]){
  state.impactDir={x,z:w};state.dead=0;z.update(1/60,state);
  const cap=()=>z.contactBody().find(p=>p.zone==='head');
  head.copy(cap().a);state.dead=1;z.update(1/60,state);
  const travel=expected.copy(cap().a).sub(head);
  assert(travel.x*x+travel.z*w>1.0&&travel.y<-.9,`Fall did not follow impact: ${travel.toArray()}`);
 }
 z.dispose();
}
console.log(JSON.stringify({scenes:checks,maxLineErrorMetres:maxMiss,maxWristErrorMetres:maxGrip,minRecoilRad:leastRise}));
