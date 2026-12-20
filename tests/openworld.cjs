/* Open world 1.9.0: build, collisions, border, rays, routes, flow fields, spawns, budget, quality, disposal. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
require('../build_apk/assets/openworld.js');
require('../build_apk/assets/worlds.js');

const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const ms=f=>{const t=process.hrtime.bigint();const r=f();return [r,Number(process.hrtime.bigint()-t)/1e6]};
// Follow a list of waypoints with world.move, as an actor would (0.25 m per call).
function walk(world,from,path,r=.3,limit=6000){
 let p={x:from.x,y:from.y,z:from.z};
 for(const goal of path){
  for(let i=0;i<limit&&flat(p,goal)>.2;i++){
   const d=flat(p,goal),s=Math.min(.25,d),q=world.move(p,(goal.x-p.x)/d*s,(goal.z-p.z)/d*s,r);
   if(flat(q,p)<1e-4)return p;
   p=q;
  }
 }
 return p;
}
function count(scene){
 let meshes=0,instances=0,tris=0;
 scene.traverse(o=>{if(!o.isMesh)return;meshes++;const n=o.isInstancedMesh?o.count:1,g=o.geometry;instances+=n;tris+=n*(g.index?g.index.count:g.attributes.position.count)/3});
 return {meshes,instances,tris};
}
// Draw calls and triangles inside a camera frustum after the world's chunk culling.
function visible(world,scene,x,z,yaw){
 world.update(1/60,[{x,y:world.support(x,z,0),z}]);
 const cam=new T.PerspectiveCamera(54,16/9,.045,140);
 cam.position.set(x-Math.sin(yaw)*3,2,z-Math.cos(yaw)*3);cam.lookAt(x+Math.sin(yaw)*10,1.4,z+Math.cos(yaw)*10);cam.updateMatrixWorld();
 scene.updateMatrixWorld(true);
 const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 let calls=0,tris=0;
 scene.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh&&!o.count)return;
  const g=o.geometry;
  if(o.frustumCulled!==false){const bs=(o.boundingSphere||(g.computeBoundingSphere(),g.boundingSphere)).clone().applyMatrix4(o.matrixWorld);if(!fr.intersectsSphere(bs))return}
  calls++;tris+=(o.isInstancedMesh?o.count:1)*(g.index?g.index.count:g.attributes.position.count)/3;
 });
 return {calls,tris};
}

// ---------------------------------------------------------------- 1. build in Node without a DOM
let scene=new T.Scene();
const [world,buildMs]=ms(()=>ArcWorld.create('openworld',scene,{}));
console.log('build',buildMs.toFixed(0)+' ms',world.open.stats.buildMs+' ms geometry',JSON.stringify({...world.open.stats,lastExpanded:undefined}));
assert.equal(world.kind,'openworld');
assert(buildMs<3000,'build too slow: '+buildMs);
assert.equal(world.open.radius,400);
assert.equal(world.storeys,1);
assert.equal(world.sectorAt({x:300,y:0,z:0}),'A');
assert.equal(world.sectorGate.open,true);
assert.equal(world.hasCeiling(world.spawn),false);
assert.equal(world.floorIndexAt(5),0);
assert.equal(world.lift,null);
// Every API entry point of worlds.js is present.
for(const key of ['spawn','bindCoopPartner','bindReplica','sceneFrame','validScene','applyScene','spawns','sectorGate','openSectorGate','sectorAt','foodSites',
 'floorIndexAt','roofTopY','planBossDrop','breachBossFloor','bloodProbe','bloodDistance','bloodFloor','bloodPoolRadius','floorRevision','walkableTileMask','tile',
 'hasCeiling','isPerimeterSafe','safeZones','unlockLift','liftTarget','recoverLanding','activeStage','akAmmoSpawns','spawnSites','canSpawnAt','stairs','doors',
 'landmarks','exit','rooms','lightSites','kind','storeys','setLowQuality','setGlow','bloodStreak','move','pushOut','support','footHeight','isHoleAt','update','route',
 'prepareRoutes','clearLine','wavePath','rayDistance','cameraCast','room','probe','shoot','blast','breakProp','scorch','bloodMark','bloodStain','storeyHeight',
 'R_PLAYER','_props','dispose','open'])assert(key in world,'missing '+key);
assert(world.validScene(world.sceneFrame()));
// 2.0 (docs/V2_0.md §3): destructible structures, enterable houses, power-up sites, budgets.
for(const key of ['structures','houses','powerSites','houseAt','indoor','propsInBox','hitProp','damagePropsNear','flushEvents','setPowers','takePower',
 'powerNear','powerList','houseCollapsed','collapseStructure','navRevision','_interiors','_powers'])assert(key in world.open,'missing open.'+key);
console.log('build 2.0:',buildMs.toFixed(0),'ms (riferimento 1.9: 450 ms), strutture',world.open.stats.structures,'case',world.open.stats.houses);
assert(buildMs<1500,'build 2.0 oltre 1,5 s: '+buildMs);
assert(world._props.length<=1800&&world.open.structures.length<=480);
{const h=world.open.houses[0];assert(world.hasCeiling({x:h.x,y:0,z:h.z})&&world.room({x:h.x,y:0,z:h.z}).startsWith('Casa · '))}
// Landmarks, seals and supply crates sit on the walkable network.
const open=world.open;
assert.equal(open.landmarks.length,8);
assert.equal(new Set(open.landmarks.map(l=>l.name)).size,8);
for(const l of open.landmarks)assert(world.canSpawnAt(l),l.name);
assert(open.sealPairs.length>=6,'seal pairs '+open.sealPairs.length);
for(const [a,b] of open.sealPairs){
 const d=flat(a,b);assert(d>=60&&d<=140,'seal distance '+d);
 for(const s of [a,b])assert(world.canSpawnAt({x:s.x,y:world.support(s.x,s.z,0),z:s.z}));
}
assert(open.supplySites.length>=8);
for(const s of open.supplySites)assert(world.canSpawnAt(s),'supply '+s.x+','+s.z);
assert.deepEqual(world.foodSites,[open.supplySites]);
assert(world.spawns.length>=8&&world.spawns.every(p=>world.canSpawnAt(p)));
assert(world.akAmmoSpawns.every(p=>world.canSpawnAt(p)));
assert(world.spawnSites().every(s=>s.pads.length>=1&&s.sector==='A'));
assert(world.canSpawnAt(world.spawn));
assert(world.lightSites.length>=72&&Math.hypot(world.lightSites[0].x,world.lightSites[0].z)<80);
assert.equal(world.room({x:0,z:10}),'Piazza Grande');
assert.equal(world.room({x:0,z:-200}),'Quartiere dei Palazzi');
assert.equal(world.room({x:-250,z:0}),'Fortezza');

// ---------------------------------------------------------------- 2. move, support, platforms, border
{
 const s=world.spawn;
 let p=world.move(s,0,3,.28);assert(Math.abs(p.z-(s.z+3))<1e-6&&p.y===0,'free walk');
 assert.notEqual(p,s);
 // The monument's pedestal (5.5 m half size) stops a walker.
 p=walk(world,{x:0,y:0,z:12},[{x:0,y:0,z:0}]);assert(p.z>5.5+.25,'pedestal '+p.z);
 // Border: walking outward from r=385 stops at r<=392 (south-west, off the harbour).
 const a=225*Math.PI/180,o={x:385*Math.sin(a),y:0,z:-385*Math.cos(a)};
 p=walk(world,o,[{x:399*Math.sin(a),y:0,z:-399*Math.cos(a)}]);
 assert(Math.hypot(p.x,p.z)<=392+1e-6&&Math.hypot(p.x,p.z)>390,'border '+Math.hypot(p.x,p.z));
 // ...and the walker can always come back in.
 const back=world.move(p,-Math.sin(a),Math.cos(a),.28);assert(Math.hypot(back.x,back.z)<Math.hypot(p.x,p.z));
 // The quay (+1.4 m) cannot be climbed from the street, only by its ramps.
 p=walk(world,{x:30,y:0,z:300},[{x:30,y:0,z:320}]);assert(p.y===0&&p.z<314,'quay wall');
 p=walk(world,{x:0,y:0,z:296},[{x:0,y:0,z:322}]);assert(Math.abs(p.y-1.4)<1e-6&&p.z>321,'quay ramp '+JSON.stringify(p));
 assert.equal(world.support(0,322,1.4),1.4);
 // From the quay into a basin: water stops the walker; off the quay's side the player may drop.
 p=walk(world,{x:-35,y:1.4,z:330},[{x:-35,y:1.4,z:345}]);assert(p.z<336.2&&p.y===1.4,'basin');
 const drop=world.move({x:0,y:1.4,z:320},-118,0,.28,true);assert(drop.x<-112&&drop.y===1.4&&world.support(drop.x,drop.z,1.4)===0,'drop');
 // Palace stairs up to the terrace (+1.6 m), stepped feet.
 p=walk(world,{x:0,y:0,z:-118},[{x:0,y:0,z:-142}]);assert(Math.abs(p.y-1.6)<1e-6,'stairs '+p.y);
 const mid=world.footHeight(0,-130.1,.8);assert(mid>0&&mid<1.6);
 // Fortress: up the ramp beside the north wall, then onto the wall walk (+6 m).
 p=walk(world,{x:-305,y:0,z:42.5},[{x:-301,y:0,z:42.5},{x:-271,y:0,z:42.5},{x:-271,y:0,z:47.5}]);
 assert(Math.abs(p.y-6)<1e-6&&p.z>47,'wall walk '+JSON.stringify(p));
 // The lake is not walkable.
 const lake=open.landmarks.find(l=>l.id==='parco');
 assert.equal(world.support(-114.5,114.5,0),0);
 const shore=walk(world,lake,[{x:-162*Math.SQRT1_2,y:0,z:162*Math.SQRT1_2}]);
 assert(Math.hypot(shore.x+162*Math.SQRT1_2,shore.z-162*Math.SQRT1_2)>33.9,'lake');
 // Ragdoll push-out leaves the pedestal on the side the node came from.
 const node={x:0,y:2,z:3},hit=world.pushOut(node,{x:0,y:2,z:4},.2,0);assert(hit&&node.z>=3.3-1e-9);
}

// ---------------------------------------------------------------- 3. rays and camera
{
 const eye={x:0,y:1.6,z:14},plaza={x:30,y:1.6,z:14};
 assert.equal(world.clearLine(eye,plaza),true);
 assert.equal(world.clearLine(eye,{x:0,y:1.6,z:-16}),false);       // the monument is in the way
 const d=world.rayDistance(eye,{x:0,y:0,z:-1},40);assert(Math.abs(d-(14-3.1))<.01,'ray '+d);
 const h=world.probe(eye,{x:0,y:0,z:-1},40);assert(h&&h.kind==='solid'&&h.normal.z===1&&Math.abs(h.point.z-3.1)<.01);
 const g=world.probe(eye,{x:0,y:-1,z:0},5);assert(g&&g.kind==='slab'&&g.normal.y===1&&Math.abs(g.distance-1.6)<1e-6);
 const b=world.bloodProbe(eye,{x:0,y:0,z:-1},8);assert.equal(b,null);
 assert.equal(world.bloodDistance(eye,{x:0,y:0,z:-1},8),8);
 assert(world.bloodProbe(eye,{x:0,y:0,z:-1},12).distance<11);
 const hit={x:0,y:0,z:0,depth:0};
 let t=world.cameraCast({x:0,y:3,z:10},{x:0,y:3,z:0},.2,hit);
 assert(Math.abs(t-(10-3.3)/10)<1e-3&&hit.z===1,'cameraCast '+t);
 t=world.cameraCast({x:0,y:2,z:14},{x:0,y:-1,z:14},.1,hit);assert(Math.abs(t-1.9/3)<1e-3&&hit.y===1);
 assert.equal(world.cameraCast({x:20,y:2,z:14},{x:24,y:2,z:14},.2,hit),1);
 // Oriented (rotated) colliders: a ray along a 45° street never sees through a building.
 const [,castMs]=ms(()=>{for(let i=0;i<2000;i++)world.cameraCast({x:i%50,y:2,z:14},{x:i%50+3,y:2.4,z:17},.15,hit)});
 assert(castMs<400,'cameraCast cost '+castMs);
 assert.equal(world.bloodFloor(0,14,1),0);
 assert.equal(world.bloodFloor(-114.5,114.5,1),-Infinity);
 assert(world.bloodPoolRadius(0,0,14,.5)>.4);
}

// ---------------------------------------------------------------- 4. routes between far districts
{
 const L=id=>open.landmarks.find(l=>l.id===id);
 for(const [a,b] of [['palazzi','porto'],['fortezza','industria'],['stadio','parco'],['bazar','fortezza']]){
  const from=L(a),to=L(b),[path,took]=ms(()=>world.route(from,to));
  assert(path.length>1,'route '+a+'→'+b);
  const end=path[path.length-1];assert(end.x===to.x&&end.z===to.z);
  const reached=walk(world,from,path,.3);
  console.log('route',a,'→',b,Math.round(flat(from,to))+' m',path.length+' pts',took.toFixed(1)+' ms','reached',flat(reached,to).toFixed(2));
  assert(flat(reached,to)<.5,'walk '+a+'→'+b+' stopped at '+JSON.stringify(reached));
  assert(took<120,'route time '+took);
 }
 // Up onto the quay and the fortress walls through their ramps.
 const quay={x:-20,y:1.4,z:325},wall={x:-280,y:6,z:47.5};
 for(const goal of [quay,wall]){
  const path=world.route(world.spawn,goal);assert(path.length>1);
  const p=walk(world,world.spawn,path,.3);assert(flat(p,goal)<.5&&Math.abs(p.y-goal.y)<.01,'raised route '+JSON.stringify(p));
 }
 assert.deepEqual(world.route(world.spawn,{x:-114.5,y:0,z:114.5}),[]);   // middle of the lake
}

// ---------------------------------------------------------------- 5. flow field toward a player
{
 const target=open.nearestFree(-110,-110);
 const [,flowMs]=ms(()=>open.setFlowTarget(0,target.x,target.z));
 assert(flowMs<40,'flow build '+flowMs);
 const out={dx:0,dz:0};
 for(const [sx,sz] of [[-70,-85],[-150,-130],[-95,-150],[-60,-150]]){
  const start=open.nearestFree(sx,sz);
  let p={...start},steps=0;
  while(flat(p,target)>2&&steps++<3000){
   const f=open.flow(0,p.x,p.z,out);if(!f)break;
   assert(Math.abs(Math.hypot(f.dx,f.dz)-1)<1e-6);
   p=world.move(p,f.dx*.25,f.dz*.25,.3);
  }
  console.log('flow from',start.x,start.z,'steps',steps,'left',flat(p,target).toFixed(2));
  assert(flat(p,target)<=2.2,'flow stalled at '+JSON.stringify(p));
 }
 assert.equal(open.flow(0,300,300,out),null);   // outside the 70 m window
 assert.equal(open.flow(1,0,0,out),null);       // partner field not set
}

// ---------------------------------------------------------------- 6. spawn ring, nearest free point
{
 const out=[],a={x:0,z:-100},n=open.spawnRing(a.x,a.z,20,45,out,10,7);
 assert(n>=8,'spawnRing '+n);
 const eye={x:a.x,y:1.55,z:a.z};let hidden=0;
 for(let i=0;i<n;i++){
  const p=out[i],d=flat(p,a);assert(d>=20&&d<=45);assert(world.canSpawnAt(p));
  if(!world.clearLine(eye,{x:p.x,y:p.y+1.3,z:p.z}))hidden++;
  for(let j=0;j<i;j++)assert(flat(p,out[j])>=2.2);
 }
 console.log('spawnRing',n,'points,',hidden,'out of sight');
 assert(hidden>=Math.ceil(n/2));
 const again=out[0];assert.equal(open.spawnRing(a.x,a.z,20,45,out,10,7),n);assert.equal(out[0],again);   // reuses the objects
 const q=open.nearestFree(0,0);assert(q&&flat(q,{x:0,z:0})>5&&world.canSpawnAt(q));
 const drop=world.planBossDrop(world.spawn,.6,2.4,null);
 assert(drop&&flat(drop,world.spawn)>=7&&flat(drop,world.spawn)<=10.01&&drop.targetY===world.support(drop.x,drop.z,drop.y)&&drop.roofTopY>drop.y+5);
 const drop2=world.planBossDrop(0,-200);assert(drop2&&drop2.targetFloor===0&&world.canSpawnAt(drop2));
 assert.equal(world.breachBossFloor(drop,1),null);
}

// ---------------------------------------------------------------- 7. destruction
{
 const car=world._props.find(p=>p.kind==='car'),events=[];
 assert(car&&car.bounds&&car.materialType==='metal');
 const c={x:(car.bounds.x1+car.bounds.x2)/2,y:.8,z:(car.bounds.z1+car.bounds.z2)/2};
 assert.equal(world.canSpawnAt({x:c.x,y:0,z:c.z}),false);
 const e=world.breakProp(car.id);assert(e&&e.kind==='car'&&e.id===car.id&&e.count>0);
 assert.equal(world.breakProp(car.id),null);
 assert(car.destroyed&&car.solidRefs.every(s=>s.destroyed));
 const barrel=world._props.find(p=>p.kind==='barrel'&&!p.destroyed);
 const bc={x:(barrel.bounds.x1+barrel.bounds.x2)/2,y:.5,z:(barrel.bounds.z1+barrel.bounds.z2)/2};
 const out=world.blast(bc,1);assert(out.propBreaks.some(b=>b.id===barrel.id));
 const crate=world._props.find(p=>p.kind==='crate'&&!p.destroyed);
 const cc={x:(crate.bounds.x1+crate.bounds.x2)/2,y:.4,z:(crate.bounds.z1+crate.bounds.z2)/2};
 const from={x:cc.x+4,y:.4,z:cc.z},hit=world.probe(from,{x:-1,y:0,z:0},6);
 if(hit&&hit.kind==='prop'){let r;for(let i=0;i<4&&!crate.destroyed;i++)r=world.shoot(world.probe(from,{x:-1,y:0,z:0},6),'ak');assert(crate.destroyed)}
}

// ---------------------------------------------------------------- 8. budget, culling, quality, disposal
{
 const c=count(scene);
 console.log('scene',JSON.stringify(c));
 assert(c.meshes<2500&&c.instances<20000);
 let worst={calls:0,tris:0};
 for(const [x,z] of [[0,14],[0,-120],[90,-90],[250,0],[150,150],[0,320],[-110,110],[-300,0],[-215,-215],[0,-234]])
  for(const yaw of [0,1.57,3.14,-1.57]){const v=visible(world,scene,x,z,yaw);if(v.calls>worst.calls)worst.calls=v.calls;if(v.tris>worst.tris)worst.tris=v.tris}
 console.log('worst view',JSON.stringify(worst));
 assert(worst.calls<=150&&worst.tris<=300000);
 // 2.0: the same views with power-up beacons on and interiors active (players at house doors).
 {
  const H=world.open.houses,flatP=[];for(let i=0;i<32;i++)flatP.push(H[(i*6)%H.length].site,i%10);
  assert.equal(world.open.setPowers(flatP),30,'al massimo 30 siti attivi (co-op)');
  let w2={calls:0,tris:0},active=0;
  for(let i=0;i<H.length;i+=12){
   const h=H[i],x=h.door.x+h.door.nx*2,z=h.door.z+h.door.nz*2;
   for(const yaw of [0,1.57,3.14,-1.57]){const v=visible(world,scene,x,z,yaw);w2.calls=Math.max(w2.calls,v.calls);w2.tris=Math.max(w2.tris,v.tris)}
   active=Math.max(active,world.open._interiors.active);
  }
  console.log('worst view 2.0 (interni + power-up)',JSON.stringify(w2),'stanze attive',active);
  assert(active>=1&&w2.calls<=150&&w2.tris<=300000);
  assert(world.validScene(world.sceneFrame()));
  world.open.setPowers([]);
 }
 // Chunks beyond 110 m are hidden.
 world.update(1/60,[{x:0,y:0,z:300}]);
 const plazaChunk=scene.getObjectByName('openworld').children.find(o=>o.name.startsWith('Isolato')&&Math.abs(o.children.length)&&o.visible===false);
 assert(plazaChunk,'far chunks hidden');
 const root=scene.getObjectByName('openworld'),original=new Map();
 root.traverse(o=>{if(o.isMesh)original.set(o,o.material)});
 world.setLowQuality(true,'low');
 let swapped=0;
 for(const [o,m] of original){if(m.isMeshStandardMaterial){assert(o.material.isMeshLambertMaterial,o.name);assert.equal(o.material.side,m.side);swapped++}}
 assert(swapped>50);
 world.setLowQuality(false,'high');
 for(const [o,m] of original)assert.equal(o.material,m);
 world.setGlow(.5);
 let disposed=0;const seen=new Set();
 root.traverse(o=>{if(!o.isMesh)return;for(const r of [o.geometry,...[].concat(o.material)])if(!seen.has(r)){seen.add(r);r.addEventListener('dispose',()=>disposed++)}});
 world.dispose();
 assert.equal(scene.getObjectByName('openworld'),undefined);
 assert(disposed>=seen.size*.9,'disposed '+disposed+'/'+seen.size);
}

// ---------------------------------------------------------------- 9. second build with a canvas DOM: signs, decals, minimap
{
 let drawn=null;
 const ctx=new Proxy({},{get:(o,k)=>k==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='canvas'?{width:160,height:160}:
  k==='drawImage'?(...a)=>{drawn=a}:()=>({addColorStop(){}}),set:()=>true});
 global.document={createElement:()=>({getContext:()=>ctx}),head:{appendChild(){}}};
 scene=new T.Scene();
 const w=ArcWorld.create('openworld',scene,{});
 assert(w.open.minimap.canvas&&w.open.minimap.size===512);
 w.open.minimap.draw(ctx,100,-50,2);
 assert(drawn&&drawn[0]===w.open.minimap.canvas&&drawn[7]===160&&drawn[8]===160);
 assert(Math.abs(drawn[1]+drawn[3]/2-(100+400)*512/800)<1e-6);
 const hit=w.probe({x:0,y:1.6,z:14},{x:0,y:0,z:-1},40);
 assert.equal(w.bloodMark(hit,.6),true);
 assert.equal(w.bloodStreak(hit,.4,1.2),true);
 assert.equal(w.bloodStain({x:3,y:0,z:14},.2),true);
 w.scorch({x:3,y:0,z:14},{x:0,y:1,z:0},1.2);
 assert(w.shoot(hit,'pistol').propBreaks.length===0);
 assert(scene.getObjectByName('Sangue sulle superfici').count>=1);
 assert(scene.getObjectByName('Insegna Piazza Grande'));
 w.open.setSeal(0,1,.6);w.open.setSeal(0,1,0);
 // Review 2.0: two buildings shot in turn (30/70) fill the first one's list (720 entries) with
 // entries the shared ring has reused; its collapse must still take every hole on its walls.
 {
  const S=w.open.structures,cands=S.filter(r=>r.floors>=2&&r.block>=0&&r.house<0&&!r.landmark);
  const A=cands[0],B=cands[1];
  const hitAt=(rec,u)=>{const lz=rec.sz/2;return {kind:'solid',solid:rec.solid,
   point:{x:rec.x+u*rec.c+lz*rec.s,y:3.3,z:rec.z-u*rec.s+lz*rec.c},normal:{x:rec.s,y:0,z:rec.c}}};
  let seed=12345;const R=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
  for(let k=0;k<3000;k++){const rec=R()<.3?A:B;w.shoot(hitAt(rec,(R()-.5)*(rec.sx-1)),'pistol')}
  assert(!A.collapsed&&!B.collapsed);
  const marks=scene.getObjectByName('Fori di proiettile'),m=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),sc=new T.Vector3();
  const holes=rec=>{let n=0;for(let i=0;i<marks.count;i++){marks.getMatrixAt(i,m);m.decompose(pos,q,sc);if(sc.x===0)continue;
   const dx=pos.x-rec.x,dz=pos.z-rec.z,lx=dx*rec.c-dz*rec.s,lz=dx*rec.s+dz*rec.c;if(Math.abs(lx)<=rec.sx/2&&Math.abs(lz-rec.sz/2)<.05)n++}return n};
  const onA=holes(A),onB=holes(B);
  assert(onA>50&&onB>50,'fori '+onA+'/'+onB);
  assert.equal(A.decals.length,A.maxDecals,'lista dei decal non piena: lo scenario non riproduce il caso');
  assert(w.open.collapseStructure(A.id));
  assert.equal(holes(A),0,holes(A)+' fori sospesi sopra le macerie');
  assert.equal(holes(B),onB,'il crollo ha tolto fori dall\'altro edificio');
  assert.equal(A.decals.length,0);
 }
 w.dispose();
 delete global.document;
}
console.log('openworld ok');
