/* Orbit the actual shoulder camera in the shipping collision worlds. The
 * renderer is not needed to measure near-plane clearance and camera travel. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const src=path.resolve(__dirname,'../build_apk/assets');
const T=global.THREE=require(path.join(src,'three.js'));
for(const script of ['camera-feel','parliament','worlds'])require(path.join(src,script+'.js'));
const main=fs.readFileSync(path.join(src,'main.js'),'utf8');
const start=main.lastIndexOf('  let ',main.indexOf('  function updateCamera('));
const fragment=main.slice(start,main.indexOf('  // The shoulder spring'));
assert(fragment.includes('function updateCamera('));
const makeCamera=new Function('T','world','player','scaleY','aspect',`
 const camera=new T.PerspectiveCamera(54,aspect,.045,150),hero={root:{visible:true}},section='playing',gameplayCam={};
 // Lens and boom change with the action while the camera slides along the walls.
 const feel=UTCameraFeel.create(),poses=[{},{running:true},{cutting:true,wide:true},{aiming:true},{firing:true}];let beat=0,calm=false;
 const defeat=false,combat=null,onLift=()=>false,activeHero=()=>({scaleY}),clamp=T.MathUtils.clamp;
 let yaw=0,pitch=0,cameraDistance=2.65,shoulderOffset=1.16;
 const pivot=new T.Vector3(),forward=new T.Vector3(),arm=new T.Vector3(),camGoal=new T.Vector3(),focus=new T.Vector3();
 ${fragment}
 return {camera,pivot,hold(){calm=true;feel.reset();camera.fov=feel.fov;camera.updateProjectionMatrix();return this},hero,step(y,p,dt=1/60,snap=false){yaw=y;pitch=p;
  if(!snap&&!calm&&dt>0){feel.step(dt,poses[(beat++/40|0)%poses.length]);camera.fov=feel.fov;camera.updateProjectionMatrix()}
  updateCamera(dt,snap);return camera.position}}
`);
const previous=new T.Vector3(),anchor=new T.Vector3(),corner=new T.Vector3(),head=new T.Vector3();
let count=0,maxTravel=0;
function check(rig,eye,first=false){
 assert(rig.hero.root.visible);
 if(!first){
  const step=previous.distanceTo(eye);
  maxTravel=Math.max(maxTravel,step);
  assert(step<=.181,'camera jump '+step+' m');
 }
 assert.equal(world.cameraCast(eye,eye,.07),1,'lens inside solid');
 assert(world.clearLine(rig.pivot,eye),'camera behind a wall');
 previous.copy(eye);count++;
}
let world;
for(const kind of ['house','ship','office','parliament']){
 world=ArcWorld.create(kind,new T.Scene(),{stage:4});
 try{
  const side=world.doors.find(d=>!d.along&&d.x<0&&d.y===0);
  const points=kind==='parliament'?[[-7.20,12.36],[-7.29,12.54],[6.88,12.47],[-6.94,12.15],[-7.2,12]]:
   side?[[.15,world.spawn.z],[side.x+.41,side.z+1.55],[side.x-.68,side.z+1.60]]:[[.15,world.spawn.z]];
  for(const [x,z] of points){
   const p={x,y:0,z,vy:0},rig=makeCamera(T,world,p,1.07,2340/1080);
   let yaw=0;
   for(let i=0;i<480;i++){
    yaw+=(i<300?1.38:-2.1)/60;
    check(rig,rig.step(yaw,-.085,1/60,!i),!i);
   }
  }
  if(kind!=='parliament')continue;
  // The brass portal and walnut panels project beyond the collision wall.
  // Leave navigation unchanged and stop only the camera against that trim.
  const a=anchor.set(-6.51,1.7,12.10),b=corner.set(-6.51,1.7,12.80);
  assert(world.cameraCast(a,b,.105)<.66,'missing walnut relief');
  assert.equal(world.move({x:-6.51,y:0,z:12.10},0,.41,.28,true).z,12.51);
  const spot={x:-7.20,y:0,z:12.36,vy:0};
  assert(world.move(spot,.01,.01,.28,true).x>spot.x);
  for(const aspect of [9/16,4/3,16/9,2340/1080,2.52,3.8])for(const scaleY of [.92,1.06,1.07]){
   // Here the hero stands still, and so must the lens.
   const rig=makeCamera(T,world,spot,scaleY,aspect).hold();
   const yaw=1.63,dt=1/60;
   const eye=rig.step(yaw,-.085,dt,true);
   const stable=eye.clone();
   for(let i=0;i<60;i++){
    rig.step(yaw,-.085);
    check(rig,eye,!i);
    assert(stable.distanceTo(eye)<1e-6,'stationary camera oscillates');
    rig.step(yaw,-.085,0); // repeated fire sampling cannot advance the spring
    assert(stable.distanceTo(eye)<1e-6);
   }
   for(const pitch of [-.78,-.085,0,.66]){
    rig.step(yaw,pitch,dt,true);
    for(const x of [-1,1])for(const y of [-1,1]){
     corner.set(x,y,-1).unproject(rig.camera);
     assert.equal(world.cameraCast(eye,corner,.005),1,'near plane cuts the wall');
    }
    head.set(spot.x+.14*Math.sin(yaw),1.80*scaleY,spot.z+.14*Math.cos(yaw)).project(rig.camera);
    assert(head.y<-.01,'crown covers crosshair');
   }
  }
 }finally{world.dispose()}
}
console.log('OK · camera, four maps, six aspect ratios, three heights ·',count,'frames · max orbit travel',maxTravel.toFixed(3),'m');
