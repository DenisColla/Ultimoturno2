/* node tests/ow_houses.cjs · Mondo aperto 2.0: case visitabili (docs/V2_0.md §3.3, §3.5).
 * Metà delle case candidate è aperta, deterministica, collegata alla rete di strade; si entra
 * camminando, houseAt/indoor/hasCeiling/room rispondono dentro, nessuno spawn né boss nelle stanze,
 * i campi di flusso portano gli zombie dentro, gli interni sono un pool di 4 stanze con isteresi
 * 18/26 m e i power-up hanno un sito per casa. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['openworld','worlds'])require('../build_apk/assets/'+name+'.js');
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const ms=f=>{const t=process.hrtime.bigint();const r=f();return [r,Number(process.hrtime.bigint()-t)/1e6]};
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
const sceneA=new T.Scene(),world=ArcWorld.create('openworld',sceneA,{}),open=world.open,nav=open._nav,H=open.houses,S=open.structures;
const inside=h=>({x:h.x,y:0,z:h.z});
// Point just inside the door, on the room side.
const pastDoor=(h,k=1.2)=>({x:h.door.x-h.door.nx*k,y:0,z:h.door.z-h.door.nz*k});

// ---- 1. Quante, quali, deterministiche
{
 const st=open.stats;
 console.log('case visitabili',H.length,'su',st.houseCandidates,'candidate (obiettivo',st.houseTarget+'), collegate',st.houseLinked);
 assert.equal(st.houseTarget,Math.round(st.houseCandidates*.5));
 assert(H.length>=Math.floor(st.houseCandidates*.45)&&H.length<=st.houseTarget,'quota case '+H.length);
 assert(st.houseLinked>=Math.ceil(H.length*.95),'case collegate '+st.houseLinked);
 assert.equal(open.powerSites.length,H.length);
 const districts=new Set(H.map(h=>h.district));assert(districts.size>=4,'distretti con case '+districts.size);
 for(const h of H){
  const rec=S[h.structure];
  assert.equal(rec.house,h.id);assert(!rec.landmark&&rec.block>=0);
  assert.equal(h.door.w,2.8);assert(Math.abs(Math.hypot(h.door.nx,h.door.nz)-1)<1e-9);
  assert(Math.min(rec.sx,rec.sz)>=6,'casa troppo stretta '+h.id);
  assert(typeof h.districtName==='string'&&h.districtName.length>0);
  const site=open.powerSites[h.site];assert(site.house===h.id&&site.district===h.district&&Math.abs(site.y-.52)<1e-9);
  assert.equal(open.houseAt(site.x,site.z),h.id,'sito fuori dalla stanza '+h.id);
  assert(rec.doorProp&&rec.doorProp.kind==='door');
 }
 const b=ArcWorld.create('openworld',new T.Scene(),{}),bh=b.open.houses;
 assert.equal(bh.length,H.length);
 for(let i=0;i<H.length;i++)assert(bh[i].structure===H[i].structure&&bh[i].door.x===H[i].door.x&&bh[i].door.z===H[i].door.z&&bh[i].site===H[i].site,'casa '+i+' non deterministica');
 b.dispose();
}

// ---- 2. Dentro: houseAt, indoor, hasCeiling, room; sul tetto no
{
 for(const h of H){
  const p=inside(h);
  assert.equal(open.houseAt(p.x,p.z),h.id);
  assert(open.indoor(p)&&world.hasCeiling(p),'soffitto '+h.id);
  assert.equal(world.room(p),'Casa · '+h.districtName);
  assert.equal(open.indoor({x:p.x,y:3.4,z:p.z}),false,'tetto');
 }
 const out={x:H[0].door.x+H[0].door.nx*3,y:0,z:H[0].door.z+H[0].door.nz*3};
 assert.equal(open.houseAt(out.x,out.z),-1);assert.equal(world.hasCeiling(out),false);
 assert.equal(world.hasCeiling(world.spawn),false);
}

// ---- 3. Connessione: percorso dallo spawn fino al centro della stanza, camminando
{
 let ok=0,tested=0,worstMs=0;
 const step=Math.max(1,Math.floor(H.length/40));
 for(let i=0;i<H.length&&tested<40;i+=step){
  const h=H[i],goal=inside(h);tested++;
  const [path,t]=ms(()=>world.route(world.spawn,goal));worstMs=Math.max(worstMs,t);
  if(!path.length)continue;
  const p=walk(world,world.spawn,path,.3);
  if(flat(p,goal)<.6&&open.houseAt(p.x,p.z)===h.id)ok++;
 }
 console.log('percorsi spawn → stanza riusciti',ok,'su',tested,'(peggiore',worstMs.toFixed(1),'ms)');
 assert(ok>=Math.ceil(tested*.9),'case raggiungibili '+ok+'/'+tested);
 // Every door is linked: the cell just inside the door belongs to the main component.
 let linked=0;
 for(const h of H){const q=pastDoor(h);const id=nav.cellOf(q.z)*nav.NN+nav.cellOf(q.x);if(nav.free[id]&&nav.comp[id]===nav.main)linked++}
 console.log('porte collegate alla componente principale',linked,'su',H.length);
 assert(linked>=Math.ceil(H.length*.95));
}

// ---- 4. Niente spawn, boss o nearestFree dentro le stanze
{
 const out=[];let inRoom=0,total=0;
 for(const h of H.slice(0,60)){
  const n=open.spawnRing(h.x,h.z,4,30,out,12,h.id+3);total+=n;
  for(let i=0;i<n;i++)if(open.houseAt(out[i].x,out[i].z)>=0)inRoom++;
  const f=open.nearestFree(h.x,h.z);assert(f&&open.houseAt(f.x,f.z)<0,'nearestFree in casa '+h.id);
  const drop=world.planBossDrop(h.x,h.z);if(drop)assert(open.houseAt(drop.x,drop.z)<0,'boss in casa '+h.id);
 }
 assert(total>0);assert.equal(inRoom,0,'spawn nelle stanze');
 for(const p of world.spawns)assert.equal(open.houseAt(p.x,p.z),-1);
}

// ---- 5. Un campo di flusso porta lo zombie dentro la casa dove si nasconde il giocatore
{
 let ok=0,tested=0;
 for(const h of H.slice(0,H.length).filter((_,i)=>i%19===0)){
  const target=inside(h);tested++;
  open.setFlowTarget(0,target.x,target.z);
  const start=open.nearestFree(h.door.x+h.door.nx*14,h.door.z+h.door.nz*14);
  let p={...start},k=0;const fo={dx:0,dz:0};
  while(flat(p,target)>1.2&&k++<1500){const f=open.flow(0,p.x,p.z,fo);if(!f)break;p=world.move(p,f.dx*.25,f.dz*.25,.3)}
  if(open.houseAt(p.x,p.z)===h.id)ok++;
 }
 console.log('zombie entrati seguendo il flusso',ok,'su',tested);
 assert(ok>=Math.ceil(tested*.9));
}

// ---- 6. Interni: pool di 4, 6 mesh, isteresi 18/26 m, nessuna allocazione
{
 const I=open._interiors;
 assert.equal(I.INTERIORS,4);assert.equal(I.meshes.length,6);
 assert(I.meshes.every(m=>m.isInstancedMesh&&m.frustumCulled===false));
 const tick=(...actors)=>{for(let i=0;i<13;i++)world.update(1/60,actors)};
 const far={x:0,y:0,z:-330};tick(far);
 assert.equal(I.active,0);assert(I.meshes.every(m=>!m.visible),'interni visibili senza case vicine');
 const h=H[7],d=h.door;
 const at=r=>({x:d.x+d.nx*r,y:0,z:d.z+d.nz*r});
 tick(at(19));assert(![...I.slots].includes(h.id),'attivata a 19 m');
 tick(at(16));assert([...I.slots].includes(h.id),'non attivata a 16 m');assert(I.meshes.every(m=>m.visible));
 tick(at(24));assert([...I.slots].includes(h.id),'rilasciata a 24 m (isteresi)');
 tick(at(27.5));assert(![...I.slots].includes(h.id),'non rilasciata a 27.5 m');
 // Two players in the densest street: at most 4 rooms at once.
 let worst=0;
 for(let i=0;i<H.length;i+=3){tick(pastDoor(H[i],-2),pastDoor(H[(i+50)%H.length],-2));worst=Math.max(worst,I.active)}
 console.log('stanze attive al massimo',worst,'(pool 4), attivazione',I.lastMs.toFixed(3),'ms');
 assert(worst<=4&&worst>=2);
 // Co-op (review 2.0): a partner parked at the door with the most neighbours holds only its
 // 2 nearest rooms, and the other player finds the room active at every door it reaches.
 {
  const near=h=>H.filter(g=>g!==h&&Math.hypot(g.door.x-h.door.x,g.door.z-h.door.z)<18).length;
  const dense=H.reduce((b,h)=>near(h)>near(b)?h:b,H[0]);
  assert(near(dense)>=3,'nessuna porta con 3 vicine');
  const mate={x:dense.door.x+dense.door.nx*1.5,y:0,z:dense.door.z+dense.door.nz*1.5};
  tick(far);I.check([far,mate]);I.check([far,mate]);
  const held=()=>[...I.slots].filter(x=>x>=0&&Math.hypot(H[x].door.x-mate.x,H[x].door.z-mate.z)<26).length;
  assert.equal(held(),2,'il compagno fermo tiene '+held()+' stanze su 4');
  const left=new Set(H.map(h=>h.id));left.delete(dense.id);
  const p={x:H[0].door.x+H[0].door.nx*1.5,y:0,z:H[0].door.z+H[0].door.nz*1.5};left.delete(0);
  let tested=0,miss=0,maxHeld=0;
  for(let k=0;k<80&&left.size;k++){
   let best=null,bd=Infinity;
   for(const id of left){const d=H[id].door,q=(d.x-p.x)**2+(d.z-p.z)**2;if(q<bd){bd=q;best=H[id]}}
   left.delete(best.id);
   const tx=best.door.x+best.door.nx*1.5,tz=best.door.z+best.door.nz*1.5,sx=p.x,sz=p.z,n=Math.ceil(Math.hypot(tx-sx,tz-sz));
   for(let i=1;i<=n;i++){p.x=sx+(tx-sx)*i/n;p.z=sz+(tz-sz)*i/n;I.check([p,mate]);maxHeld=Math.max(maxHeld,held())}
   I.check([p,mate]);I.check([p,mate]);tested++;
   if(![...I.slots].includes(best.id))miss++;
   assert(I.active<=4);
  }
  console.log('co-op: porte visitate',tested,'senza interno',miss,'· stanze del compagno al massimo',maxHeld);
  assert.equal(miss,0,miss+' porte su '+tested+' senza interno con il compagno fermo');
 }
 // Activation: time and allocations (no THREE objects).
 const names=['Vector3','Matrix4','Quaternion','Euler','Color','Object3D','Mesh','InstancedMesh','BufferGeometry'],orig={};let built=0;
 for(const k of names){const C=orig[k]=T[k];T[k]=class extends C{constructor(...a){super(...a);built++}}}
 let total=0,n=0;
 try{
  for(let i=0;i<H.length;i++){
   tick(far);
   const [,t]=ms(()=>I.check([pastDoor(H[i],-2)]));total+=t;n++;
  }
 }finally{for(const k of names)T[k]=orig[k]}
 console.log('check con attivazione: medio',(total/n).toFixed(3),'ms, oggetti THREE',built);
 assert.equal(built,0);
 assert(total/n<=.05,'controllo con attivazione '+total/n);
 assert(I.lastMs<=.05,'attivazione '+I.lastMs);
 // A collapsed house releases its room and its power-up.
 tick(pastDoor(h,-2));assert([...I.slots].includes(h.id));
 open.setPowers([h.site,3]);assert.equal(open.powerList().length,2);
 assert.equal(open.collapseStructure(h.structure)!==null,true);
 tick(pastDoor(h,-2));
 assert(![...I.slots].includes(h.id),'stanza di una casa crollata');assert(open.houseCollapsed(h.id));
 assert.equal(open.powerList().length,0,'power-up di una casa crollata');
 assert.equal(open.indoor(inside(h)),false);
}

// ---- 7. Power-up: setPowers, powerNear, takePower
{
 const a=H[20],b=H[21];
 const n=open.setPowers([a.site,0,b.site,4,a.site,2,9999,1,b.site,12]);
 assert.equal(n,2);assert.deepEqual(open.powerList().slice(),[a.site,0,b.site,4]);
 const s=open.powerSites[a.site];
 assert.equal(open.powerNear(s.x+.5,0,s.z),a.site);
 assert.equal(open.powerNear(s.x+1.6,0,s.z),-1);
 assert.equal(open.powerNear(s.x,5,s.z),-1);
 assert.equal(open.takePower(a.site),0);assert.equal(open.takePower(a.site),-1);
 assert.equal(open.powerNear(s.x,0,s.z),-1);
 assert.deepEqual(open.powerList().slice(),[b.site,4]);
 assert.equal(open._powers.beacon.visible,true);
 open.setPowers([]);assert.equal(open._powers.beacon.visible,false);
 // A collapsing house takes its beacon and ring along (review 2.0): with another site still
 // active the mesh stays visible, so a stale instance would float over the rubble.
 const c=H[22],d=H[23],m=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),sc=new T.Vector3();
 const scaleOf=(mesh,i)=>{mesh.getMatrixAt(i,m);m.decompose(pos,q,sc);return sc.x};
 assert.notEqual(c.structure,d.structure);
 assert.equal(open.setPowers([c.site,2,d.site,1]),2);
 assert(scaleOf(open._powers.beacon,0)>.3&&scaleOf(open._powers.ring,0)>1);
 const v=open._powers.beacon.instanceMatrix.version;
 assert(open.collapseStructure(c.structure)!==null);
 const cs=open.powerSites[c.site];
 world.update(1/60,[{x:cs.x+3,y:0,z:cs.z+3}]);
 assert.equal(scaleOf(open._powers.beacon,0),0,'beacon fantasma sulla casa crollata');
 assert.equal(scaleOf(open._powers.ring,0),0,'anello fantasma sulla casa crollata');
 assert(open._powers.beacon.instanceMatrix.version>v,'matrice del beacon non caricata');
 assert(scaleOf(open._powers.beacon,1)>.3,'il beacon dell\'altra casa è sparito');
 assert.deepEqual(open.powerList().slice(),[d.site,1]);assert.equal(open._powers.beacon.visible,true);
 assert.equal(open.powerNear(cs.x,cs.y,cs.z),-1);
 open.setPowers([]);
}
world.dispose();
console.log('ow houses ok');
