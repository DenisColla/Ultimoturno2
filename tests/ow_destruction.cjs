/* node tests/ow_destruction.cjs · Mondo aperto 2.0 «tutto devastabile» (docs/V2_0.md §3.1-3.2, §3.5):
 * strutture con hp e stadi, crollo dopo i razzi previsti, macerie, navigazione aggiornata, landmark
 * che non crollano, nuove prop rompibili (alberi, lampioni con killLight, recinzioni, porte),
 * catena esplosiva, damagePropsNear con gli hp, finestre, nessun oggetto THREE in blast/update. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['openworld','worlds','arcade-fx'])require('../build_apk/assets/'+name+'.js');
const ms=f=>{const t=process.hrtime.bigint();const r=f();return [r,Number(process.hrtime.bigint()-t)/1e6]};
// Count every THREE object built while `fn` runs (the world reads T.<Class> at call time).
function threeBuilt(fn){
 const names=['Vector3','Vector2','Matrix4','Quaternion','Euler','Color','Object3D','Mesh','InstancedMesh','BufferGeometry','Group','Box3','Sphere'],orig={};let n=0;
 for(const k of names){const C=orig[k]=T[k];T[k]=class extends C{constructor(...a){super(...a);n++}}}
 try{fn()}finally{for(const k of names)T[k]=orig[k]}
 return n;
}
const scene=new T.Scene(),world=ArcWorld.create('openworld',scene,{}),open=world.open,nav=open._nav;
const P=world._props,S=open.structures;
const player={x:0,y:0,z:14};
const tick=(n=1)=>{for(let i=0;i<n;i++)world.update(1/60,[player])};
// A point touching face f (0 +z, 1 -z, 2 +x, 3 -x) of a structure, at height y.
function onFace(rec,f=0,y=1.5,out=.02){
 const lx=f===2?rec.sx/2+out:f===3?-rec.sx/2-out:0,lz=f===0?rec.sz/2+out:f===1?-rec.sz/2-out:0;
 return {x:rec.x+lx*rec.c+lz*rec.s,y,z:rec.z-lx*rec.s+lz*rec.c};
}
const zero=ref=>{const a=ref.b.mesh.instanceMatrix.array;for(let i=0;i<16;i++)if(a[ref.i*16+i]!==0)return false;return true};

// ---- 1. Inventario: prop e strutture entro i limiti
{
 const kinds={};for(const p of P)kinds[p.kind]=(kinds[p.kind]||0)+1;
 console.log('prop',P.length,JSON.stringify(kinds),'strutture',S.length);
 assert(P.length<=1800,'prop '+P.length);
 for(const k of ['car','barrel','crate','dumpster','stall','cart','tree','lamp','bench','container','signPost','fence','door'])assert(kinds[k]>0,'manca '+k);
 assert(kinds.fence<=320,'recinzioni '+kinds.fence);
 assert.equal(kinds.door,open.houses.length);
 const hp={car:240,barrel:45,crate:35,dumpster:160,stall:70,cart:50,tree:60,lamp:50,bench:40,container:400,signPost:30,fence:25,door:60};
 const mat={tree:'wood',lamp:'metal',bench:'wood',container:'metal',signPost:'metal',door:'wood'};
 for(const p of P){assert.equal(p.maxHp,hp[p.kind],p.kind);if(mat[p.kind])assert.equal(p.materialType,mat[p.kind])}
 assert(P.every((p,i)=>p.id===i+1&&p.bounds),'id o bounds');
 assert(P.filter(p=>p.kind==='door').every(p=>p.solidRefs.every(s=>s.noWalk)),'porte non attraversabili');
 assert(P.filter(p=>p.kind==='signPost').every(p=>p.solidRefs.every(s=>s.propOnlyRay)));
 assert(S.length<=480,'strutture '+S.length);
 const land=S.filter(s=>s.landmark);assert.equal(land.length,6,'landmark, mura e tribune');
 assert.equal(S.filter(s=>s.block>=0).length,448,'case di isolato');
 for(const s of S){
  assert.equal(s.maxHp,s.landmark&&!s.box?s.maxHp:220*s.floors+1.5*s.sx*s.sz,'maxHp '+s.id);
  assert(s.solid&&s.solid.structure===s&&s.refs.length>=2,'record '+s.id);
  if(!s.landmark)assert(s.rubbleRefs.length>=3&&s.rubbleRefs.every(zero),'macerie nascoste '+s.id);
 }
 assert(open.stats.lightSites>=263);
}

// ---- 2. Razzi: 3 per una casa di 2 piani, ≤ 8 per una di 6; stadi e crollo
{
 const two=S.find(s=>s.floors===2&&s.block>=0&&s.house<0),six=S.filter(s=>s.floors===6&&s.block>=0);
 const hits=[];let shots=0,stages=[];
 while(!two.collapsed&&shots<10){
  const out=world.blast(onFace(two,0),1,1.6);shots++;hits.push(...out.structureHits);stages.push(two.stage);
  if(out.collapses.length){assert.equal(out.collapses[0].id,two.id);const e=out.collapses[0];assert(e.sx===two.sx&&e.sz===two.sz&&e.h===two.h&&'yaw' in e)}
  tick();
 }
 console.log('casa di 2 piani: hp',two.maxHp.toFixed(0),'crollata dopo',shots,'razzi, stadi',stages.join(','));
 assert.equal(shots,3,'razzi per 2 piani: '+shots);
 assert.deepEqual(stages,[1,2,2]);
 assert.deepEqual(hits.filter(h=>h.id===two.id).map(h=>h.stage),[1,2]);
 // Ogni casa di 2 piani cade con 3 razzi, ogni casa di 6 con al massimo 8.
 for(const s of S.filter(s=>s.floors===2&&s.block>=0))assert(3*232>=s.maxHp&&2*232<s.maxHp,'2 piani '+s.id);
 let worst=0;for(const s of six)worst=Math.max(worst,Math.ceil(s.maxHp/232));
 assert(six.length&&worst<=8,'6 piani: '+worst+' razzi');
 const one=six[0];let n=0;
 while(!one.collapsed&&n<12){world.blast(onFace(one,1,2.4),1,1.6);n++;tick()}
 console.log('casa di 6 piani: hp',one.maxHp.toFixed(0),'crollata dopo',n,'razzi');
 assert(one.collapsed&&n<=8);
 // Esplosioni ridotte: proiettili esplosivi (.45/.4) e catena (structK 1).
 const r=S.find(s=>s.floors===3&&s.block>=0&&!s.collapsed&&s.house<0),hp0=r.hp;
 const d1=(1-.02/(3.2*.45))*145*.45*.4,d2=(1-.02/3.2)*145;
 world.blast(onFace(r,2),.45,.4);assert(Math.abs(hp0-r.hp-d1)<1e-6,'colpo esplosivo '+(hp0-r.hp)+' vs '+d1);
 world.blast(onFace(r,2),1,1);assert(Math.abs(hp0-r.hp-d1-d2)<1e-6,'catena');
 // La distanza conta dall'OBB: a 2 m dalla facciata il danno cala.
 const far=S.find(s=>s.floors===4&&s.block>=0&&!s.collapsed),h1=far.hp;
 world.blast(onFace(far,3,1.5,2),1,1.6);assert(Math.abs(h1-far.hp-(1-2/3.2)*232)<1e-6,'danno a 2 m');
 world.blast(onFace(far,3,1.5,3.5),1,1.6);assert(Math.abs(h1-far.hp-(1-2/3.2)*232)<1e-6,'oltre la portata');
}

// ---- 3. Macerie e navigazione dopo un crollo
{
 const rec=S.find(s=>s.floors===3&&s.block>=0&&s.house<0&&!s.collapsed&&s.sx>=8&&s.sz>=8&&s.stage===0);
 // Free nav cells whose centre lies in the footprint (outside the 0.6 heap).
 const ring=()=>{let n=0,cell=-1;const r=Math.max(rec.sx,rec.sz);
  for(let j=nav.cellOf(rec.z-r);j<=nav.cellOf(rec.z+r);j++)for(let i=nav.cellOf(rec.x-r);i<=nav.cellOf(rec.x+r);i++){
   const dx=nav.cellC(i)-rec.x,dz=nav.cellC(j)-rec.z,lx=dx*rec.c-dz*rec.s,lz=dx*rec.s+dz*rec.c;
   if(Math.abs(lx)<rec.sx/2&&Math.abs(lz)<rec.sz/2&&(Math.abs(lx)>rec.sx*.3+.6||Math.abs(lz)>rec.sz*.3+.6)&&nav.free[j*nav.NN+i]){n++;cell=j*nav.NN+i}}
  return [n,cell]};
 assert.equal(ring()[0],0,'celle libere dentro l\'edificio');
 const rev=open.navRevision;
 const [out,took]=ms(()=>world.blast(onFace(rec,0),3,4));
 assert(rec.collapsed&&out.collapses.length===1,'crollo');
 console.log('crollo sincrono (blast con crollo)',took.toFixed(2),'ms');
 assert(took<6,'crollo troppo lento: '+took);
 assert(open.navRevision>rev,'navRevision');
 const [freed,cell]=ring();console.log('celle liberate attorno al cumulo',freed);
 assert(freed>0,'nessuna cella liberata dal crollo');
 const probe={x:nav.cellC(cell%nav.NN),z:nav.cellC(Math.floor(cell/nav.NN))};
 assert(rec.refs.every(zero),'edificio ancora visibile');
 assert(rec.rubbleRefs.every(r=>!zero(r)),'macerie invisibili');
 assert(rec.solid.y2<=1.8+1e-9&&!rec.solid.destroyed,'cumulo');
 // The heap blocks the centre; the freed ring is on the walkable network again.
 assert.equal(world.canSpawnAt({x:rec.x,y:0,z:rec.z}),false);
 const route=world.route(open.nearestFree(rec.x+20,rec.z),{x:probe.x,y:0,z:probe.z});
 assert(route.length>0,'via verso le macerie');
 // Flow field: recomputed (navRevision), it now leads into the freed ring.
 open.setFlowTarget(0,probe.x,probe.z);
 {const fo={dx:0,dz:0},st=open.nearestFree(rec.x+(rec.sx/2+10)*rec.c,rec.z-(rec.sx/2+10)*rec.s);let p={...st},k=0;
  const d=()=>Math.hypot(p.x-probe.x,p.z-probe.z);
  while(d()>2&&k++<2000){const f=open.flow(0,p.x,p.z,fo);if(!f)break;p=world.move(p,f.dx*.25,f.dz*.25,.3)}
  console.log('flow verso le macerie: passi',k,'resto',d().toFixed(2));assert(d()<=2.2,'flow dopo il crollo')}
 assert.equal(world.open.houseCollapsed(-1),false);
 // A second collapse in the same frame waits in the queue, then comes out of update().
 const a=S.find(s=>s.floors===2&&s.block>=0&&!s.collapsed&&s.house<0),b=S.find(s=>s.floors===2&&s.block>=0&&!s.collapsed&&s.house<0&&s!==a);
 tick(20);a.hp=b.hp=1;world.blast(onFace(a,0),.45,.4);const o2=world.blast(onFace(b,0),.45,.4);
 assert(a.collapsed&&!b.collapsed&&b.queued&&o2.collapses.length===0,"coda dei crolli "+[a.collapsed,b.collapsed,b.queued,o2.collapses.length,a.id,b.id]);
 tick();assert(b.collapsed,'crollo in coda eseguito');
 const late=world.open.flushEvents({collapses:[],structureHits:[],propBreaks:[]});assert(late>=1);
 // roofNear (boss) ignores the heaps.
 const drop=world.planBossDrop({x:a.x+9,y:0,z:a.z,yaw:0});assert(drop);
}

// ---- 4. Landmark: stadi sì, crollo mai
{
 for(const lm of S.filter(s=>s.landmark)){
  const c=lm.box?onFace(lm,0,2):{x:lm.solids[0].cx,y:2,z:lm.solids[0].cz};
  for(let i=0;i<60;i++)world.blast(c,2,4);
  tick();
  assert(!lm.collapsed&&lm.stage===2&&lm.hp>=1,'landmark '+lm.id+' stadio '+lm.stage);
  assert.equal(open.collapseStructure(lm.id),null);
 }
}

// ---- 5. Prop nuove: alberi (ceppo), lampioni (luce spenta), recinzioni, porte, cartelli, container impilati
{
 const out={propBreaks:[],collapses:[],structureHits:[],windows:[]};
 const tree=P.find(p=>p.kind==='tree'&&!p.destroyed);
 assert(tree.showRefs.length===1&&zero(tree.showRefs[0]),'ceppo nascosto');
 assert.equal(open.hitProp(tree,59,out),false);assert.equal(open.hitProp(tree,2,out),true);
 assert(!zero(tree.showRefs[0])&&tree.instanceRefs.every(zero),'ceppo visibile');
 const lamp=P.find(p=>p.kind==='lamp'&&p.light.index<72&&!p.destroyed);
 const breaks=[];
 const w2scene=new T.Scene(),atm=ArcFX.createAtmosphere(w2scene,{});atm.setWorld(world);atm.setHorror(true);
 open.hitProp(lamp,50,out);const e=out.propBreaks[out.propBreaks.length-1];
 assert.equal(e.kind,'lamp');assert.equal(e.light,lamp.light.index);assert(lamp.light.dead);
 assert.equal(world.lightSites[e.light],lamp.light);
 assert.equal(atm.killLight(e.light),true);
 for(let i=0;i<120;i++)atm.update(1/30,player,null,null);
 const site=atm._sites()[e.light];assert(site.level===0&&site.outUntil===Infinity,'luce ancora accesa');
 atm.dispose();
 const fence=P.find(p=>p.kind==='fence'&&!p.destroyed);
 const id=nav.cellOf((fence.bounds.z1+fence.bounds.z2)/2)*nav.NN+nav.cellOf((fence.bounds.x1+fence.bounds.x2)/2);
 const rev=open.navRevision;
 assert.equal(open.hitProp(fence,25,out),true);assert(open.navRevision>rev,'la recinzione bloccava la nav');
 const door=P.find(p=>p.kind==='door'&&!p.destroyed),r2=open.navRevision;
 assert.equal(open.hitProp(door,30,out),false);assert.equal(open.hitProp(door,30,out),true);
 assert.equal(open.navRevision,r2,'la porta non tocca la navigazione');
 const sign=P.find(p=>p.kind==='signPost');assert.equal(open.hitProp(sign,30,out),true);
 const top=P.find(p=>p.kind==='container'&&P.some(q=>q.above===p));const bottom=P.find(q=>q.above===top);
 assert.equal(open.hitProp(bottom,400,out),true);assert(top.destroyed,'container in cima rimasto sospeso');
 void id;void breaks;
}

// ---- 6. Catena arcade e damagePropsNear con gli hp
{
 const car=P.find(p=>p.kind==='car'&&!p.destroyed),c={x:(car.bounds.x1+car.bounds.x2)/2,y:.8,z:(car.bounds.z1+car.bounds.z2)/2};
 let o=world.blast(c,1);assert(!car.destroyed&&Math.abs(car.hp-(240-145))<1e-6);
 o=world.blast(c,1);const e=o.propBreaks.find(b=>b.id===car.id);assert(e&&e.explode===.7,'auto: esplosione secondaria');
 const barrel=P.find(p=>p.kind==='barrel'&&!p.destroyed);
 o=world.blast({x:(barrel.bounds.x1+barrel.bounds.x2)/2,y:.5,z:(barrel.bounds.z1+barrel.bounds.z2)/2},1);
 assert.equal(o.propBreaks.find(b=>b.id===barrel.id).explode,.55);
 const crate=P.find(p=>p.kind==='crate'&&!p.destroyed),out={propBreaks:[]};
 const cc={x:(crate.bounds.x1+crate.bounds.x2)/2,z:(crate.bounds.z1+crate.bounds.z2)/2};
 assert.equal(open.hitProp(crate,10,out),false);assert.equal(crate.destroyed,false);   // no explode outside a blast
 const box=P.find(p=>p.kind==='container'&&!p.destroyed&&!p.above&&!P.some(q=>q.above===p));
 const bx=(box.bounds.x1+box.bounds.x2)/2,bz=(box.bounds.z1+box.bounds.z2)/2;
 let n=0;for(let i=0;i<9;i++)n+=open.damagePropsNear(bx,bz,1,40,out);
 assert(!box.destroyed&&Math.abs(box.hp-40)<1e-6,'damagePropsNear ignora gli hp');
 open.damagePropsNear(bx,bz,1,40,out);assert(box.destroyed);
 const inBox=[];open.propsInBox(cc.x-3,cc.z-3,cc.x+3,cc.z+3,p=>inBox.push(p));assert(inBox.includes(crate));
 assert(inBox.every(p=>!p.destroyed));
}

// ---- 7. Finestre: un colpo sul vetro dello shader, poi solo intonaco
{
 const rec=S.find(s=>s.block>=0&&!s.collapsed&&s.floors>=3&&s.house<0&&s.sx>=8);
 const lx=2.8*.5-rec.sx/2+(Math.floor(rec.sx/2.8)>1?0:0),cu=Math.floor(rec.sx/2.8);
 const width=rec.sx,colW=width/cu,px=-width/2+colW*.5,py=3.2*1.55;   // middle of the second-storey window, column 0
 const from={x:rec.x+px*rec.c+(rec.sz/2+3)*rec.s,y:py,z:rec.z-px*rec.s+(rec.sz/2+3)*rec.c};
 const dir={x:-rec.s,y:0,z:-rec.c},hit=world.probe(from,dir,6);
 assert(hit&&hit.solid.structure===rec,'colpo sulla facciata');
 let out=world.shoot(hit,'ak');assert.equal(out.windows.length,1,'vetro');assert.equal(out.windows[0].materialType,'glass');
 out=world.shoot(world.probe(from,dir,6),'ak');assert.equal(out.windows.length,0,'vetro già rotto');
 const wall={x:rec.x+(-width/2+colW*.05)*rec.c+(rec.sz/2+3)*rec.s,y:py,z:rec.z-(-width/2+colW*.05)*rec.s+(rec.sz/2+3)*rec.c};
 out=world.shoot(world.probe(wall,dir,6),'ak');assert.equal(out.windows.length,0,'muro');
 void lx;
}

// ---- 8. Nessun oggetto THREE in blast/update; tempi (§3.5)
{
 const pts=[];for(const s of S.filter(s=>!s.collapsed&&s.block>=0).slice(0,200))pts.push(onFace(s,s.id%4,1.2,1));
 for(let i=0;i<40;i++)world.blast(pts[i],.45,.4);
 let blastMs=0;
 const built=threeBuilt(()=>{
  const [,t]=ms(()=>{for(const p of pts)world.blast(p,.45,.4)});blastMs=t/pts.length;
  for(let i=0;i<600;i++)world.update(1/60,[{x:Math.sin(i/40)*120,y:0,z:Math.cos(i/40)*120},{x:0,y:0,z:14}]);
  const c=S.find(s=>s.floors===2&&s.block>=0&&!s.collapsed);
  for(let i=0;i<4&&!c.collapsed;i++){world.blast(onFace(c,0),1,1.6);world.update(1/60,[player])}
  assert(c.collapsed);
 });
 console.log('blast con strutture',blastMs.toFixed(4),'ms, oggetti THREE creati',built);
 assert.equal(built,0,'blast/update creano oggetti THREE');
 assert(blastMs<=.05,'blast troppo lento: '+blastMs);
 // Collapse (synchronous part) on a fresh set of houses, deferred relabel.
 let worst=0,total=0,n=0;
 for(const s of S.filter(s=>!s.collapsed&&!s.landmark).slice(0,24)){
  const [,t]=ms(()=>open.collapseStructure(s.id));worst=Math.max(worst,t);total+=t;n++;tick();
 }
 let relabel=Infinity;for(let i=0;i<3;i++)relabel=Math.min(relabel,ms(()=>nav.relabel())[1]);
 console.log('crollo: medio',(total/n).toFixed(2),'ms, peggiore',worst.toFixed(2),'ms; rietichettatura',relabel.toFixed(2),'ms');
 assert(total/n<=2,'crollo medio '+total/n);
 assert(relabel<=5,'rietichettatura '+relabel);
}
world.dispose();
console.log('ow destruction ok');
