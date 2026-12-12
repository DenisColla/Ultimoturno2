const assert=require('node:assert/strict');
global.THREE=require('../build_apk/assets/three.js');
require('../build_apk/assets/worlds.js');
for(const kind of ['empty','house','ship','office']){
 const world=ArcWorld.create(kind,new THREE.Scene());
 // In V4 the second sector opens after a quota. Test walking routes
 // using training rules and check the barrier separately before opening.
 if(!world.lift) {
  const locked=world.landmarks.find(m=>world.sectorAt(m)!==world.sectorAt(world.spawn));
  assert(locked && world.route(world.spawn,locked).length===0,'Gate starts closed');
 }
 world.openSectorGate(true);
 const failed=[],pathResults=[];
 const starts=process.argv.includes('--all-pairs')?world.landmarks:[world.spawn];
 const marks=[...world.landmarks,{...world.exit,label:'Uscita'}];
 for(const start of starts)for(const m of marks){
  // The lift, not the walking graph, connects office floors.
  const floor=world.floorIndexAt(m.y);
  const from=world.lift && world.floorIndexAt(start.y)!==floor ? world.lift.stops[floor].call : start;
  let p={...from};const route=world.route(p,m);let frames=0;
  if(!route.length){failed.push([start.label??'Ingresso',m.label,'no route']);continue}
  for(const wp of route){
   while(Math.hypot(wp.x-p.x,wp.z-p.z)>.10&&frames++<4200){
    const dx=wp.x-p.x,dz=wp.z-p.z,mag=Math.hypot(dx,dz),step=Math.min(.09,mag);
    world.update(1/40,[p]);p=world.move(p,dx*step/mag,dz*step/mag,.28);
   }
  }
  pathResults.push(frames);
  if(Math.hypot(p.x-m.x,p.z-m.z,p.y-m.y)>.20)failed.push([start.label??'Ingresso',m.label,'blocked',p,{x:m.x,z:m.z,y:m.y},frames]);
 }
 for(const s of world.stairs){
  const n=20,inc=(s.end.x-s.start.x)/n;
  const samples=Array.from({length:n+1},(_,i)=>world.support(s.start.x+i*inc,s.start.z,s.start.y+i/n*(s.end.y-s.start.y)));
  assert(samples.every((v,i)=>!i||v>samples[i-1]-.001),'Monotonic stair surface');
  assert(world.footHeight(s.start.x+inc*.5,s.start.z,s.start.y)>=samples[0],'Tread above ramp');
 }
 console.log(kind,marks.length*starts.length,'routes',world.doors.length,'doors',world.stairs.length,'stairs',failed.length,'failures',Math.max(...pathResults));
 if(failed.length){console.log(JSON.stringify(failed));process.exitCode=1}
 world.dispose();
}
