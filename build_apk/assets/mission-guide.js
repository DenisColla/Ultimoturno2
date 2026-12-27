/* Dove andare e cosa toccare: un cerchio che pulsa a terra e una freccia che rimbalza sopra ogni obiettivo
   del settore aperto, più una breve ripresa che li mostra uno per uno. In solitaria la ripresa ferma la
   partita e si salta con un tocco; in due la partita non si ferma e restano cerchi e frecce. */
(function(host){
'use strict';
const MAX=8,SHOT=1.7,SHOWN=3;
// Cerchio dove mettersi (raggio) e altezza della freccia, per tipo di lavoro.
const LOOK=Object.freeze({turn:{ring:.62,top:2.72},type:{ring:.62,top:2.12},slam:{ring:.8,top:2.45},hold:{ring:3.1,top:2.3},break:{ring:1.05,top:2}});
const GOLD=[1,.5,.02],CYAN=[.1,.75,1];
function create({scene,world,quiet=false}){
 const T=host.THREE,group=new T.Group();group.name='Guida agli obiettivi';scene.add(group);
 const flat=g=>{g.rotateX(-Math.PI/2);return g};
 const paint=(opacity,extra)=>new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity,depthWrite:false,fog:false,toneMapped:false,...extra});
 // Punta in giù, spigolosa e piena: si legge anche piccola e controluce.
 const tip=new T.ConeGeometry(.25,.42,4);tip.rotateX(Math.PI);tip.rotateY(Math.PI/4);
 const layer=(name,geometry,material,order)=>{
  const m=new T.InstancedMesh(geometry,material,MAX);m.name=name;m.count=0;m.frustumCulled=false;m.renderOrder=order;
  m.castShadow=m.receiveShadow=false;m.setColorAt(0,new T.Color(1,1,1));group.add(m);return m;
 };
 const glow={blending:T.AdditiveBlending,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2};
 const ring=layer('Cerchio',flat(new T.RingGeometry(.86,1,48)),paint(.95,glow),6);
 const wave=layer('Onda',flat(new T.RingGeometry(.94,1,48)),paint(.8,glow),6);
 const disc=layer('Alone',flat(new T.CircleGeometry(.86,40)),paint(.16,glow),5);
 const arrow=layer('Freccia',tip,paint(1,{transparent:false,depthWrite:true}),7);
 // La stessa freccia, tenue, attraverso muri e scaffali: dice da che parte cercare.
 const ghost=layer('Freccia oltre i muri',tip,paint(.3,{depthTest:false}),8);
 const all=[ring,wave,disc,arrow,ghost];
 const m4=new T.Matrix4(),at=new T.Vector3(),size=new T.Vector3(),turn=new T.Quaternion(),still=new T.Quaternion(),up=new T.Vector3(0,1,0),tint=new T.Color();
 const goal=new T.Vector3(),eye=new T.Vector3(),from=new T.Vector3(),side=new T.Vector3(),keepAt=new T.Vector3(),keepTurn=new T.Quaternion();
 const list=[];let clock=0,shown=-1,closing=-1,tour=null;
 const open=()=>{
  list.length=0;const now=world.tasks?.[world.gatesOpen|0];
  if(now)for(const q of now)if(!q.done&&!q.prop?.destroyed&&list.length<MAX)list.push(q);
  return list;
 };
 const place=(mesh,i,x,y,z,sx,sy,q,c,k)=>{
  mesh.setMatrixAt(i,m4.compose(at.set(x,y,z),q,size.set(sx,sy,sx)));mesh.setColorAt(i,tint.setRGB(c[0]*k,c[1]*k,c[2]*k));
 };
 function draw(dt,camera){
  clock+=dt;const tasks=open(),beat=.5+.5*Math.sin(clock*5.2),out=(clock*.75)%1;
  tasks.forEach((q,i)=>{
   const l=LOOK[q.kind]||LOOK.break,h=q.hand||q,c=q.working?CYAN:GOLD;
   const top=q.y+(q.prop?.bounds?Math.max(1.5,q.prop.bounds.y2-q.y+.55):l.top);
   const far=Math.hypot(camera.position.x-h.x,camera.position.y-top,camera.position.z-h.z),grow=Math.min(2.6,Math.max(1,far/7));
   turn.setFromAxisAngle(up,clock*2.4);
   place(ring,i,q.x,q.y+.035,q.z,l.ring,1,still,c,.55+.6*beat);
   place(disc,i,q.x,q.y+.03,q.z,l.ring,1,still,c,.5+.8*beat);
   place(wave,i,q.x,q.y+.04,q.z,l.ring*(1+.7*out),1,still,c,1.15*(1-out));
   const y=top+.17*grow+.13*Math.abs(Math.sin(clock*3.6));
   place(arrow,i,h.x,y,h.z,grow,grow,turn,c,1);place(ghost,i,h.x,y,h.z,grow,grow,turn,c,1);
  });
  for(const mesh of all){mesh.count=tasks.length;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}
 }
 // Da davanti, dove si lavora; se lì c'è un muro, dal lato più libero.
 function frameShot(q){
  const h=q.hand||q;goal.set(h.x,q.y+1.25,h.z);let best=-1;
  const face=q.yaw===undefined?0:q.yaw+Math.PI;
  for(const turnBy of [.45,-.45,0,.95,-.95,1.6,-1.6,2.4,-2.4,Math.PI]){
   const a=face+turnBy;side.set(goal.x+Math.sin(a)*4.3,q.y+2.25,goal.z+Math.cos(a)*4.3);
   from.copy(goal).lerp(side,.16);
   const room=world.cameraCast?world.cameraCast(from,side,.16):1;
   if(room>best+.12){best=room;eye.copy(from).lerp(side,Math.max(.1,room-.03))}
   if(best>.97)break;
  }
  tour.eye.copy(eye);tour.goal.copy(goal);tour.age=0;tour.label=q.label;
 }
 function begin(camera){
  const tasks=open();if(quiet||!tasks.length||tour)return false;
  keepAt.copy(camera.position);keepTurn.copy(camera.quaternion);
  // Più obiettivi uguali e lontani: i tre più vicini bastano a capire.
  const near=tasks.slice().sort((a,b)=>(a.x-keepAt.x)**2+(a.z-keepAt.z)**2-(b.x-keepAt.x)**2-(b.z-keepAt.z)**2).slice(0,SHOWN);
  tour={queue:near,index:0,total:tasks.length,age:0,label:'',eye:new T.Vector3(),goal:new T.Vector3()};
  frameShot(near[0]);return true;
 }
 function end(camera){
  if(!tour)return;tour=null;camera.position.copy(keepAt);camera.quaternion.copy(keepTurn);camera.updateMatrixWorld();
 }
 /** Quando farla partire: appena si entra in un settore, e di nuovo se restano solo gli obiettivi. */
 function due(state){
  if(quiet||tour||!state.tasking)return false;
  const stage=world.gatesOpen|0;
  if(shown!==stage){shown=stage;return true}
  if(closing!==stage&&state.sectorHalf&&state.kills>=state.sectorHalf){closing=stage;return true}
  return false;
 }
 /** Un fotogramma di ripresa: false quando è finita. */
 function film(dt,camera){
  if(!tour)return false;
  tour.age+=dt;
  if(tour.age>=SHOT){tour.index++;if(tour.index>=tour.queue.length){end(camera);return false}frameShot(tour.queue[tour.index])}
  const u=tour.age/SHOT,push=.28*u*u*(3-2*u);
  world.showPlace?.(tour.queue[tour.index]);
  camera.position.copy(tour.eye).lerp(tour.goal,push);camera.lookAt(tour.goal);camera.updateMatrixWorld();
  return true;
 }
 return {draw,due,begin,film,skip:end,get touring(){return !!tour},get caption(){return tour?tour.label:''},
  get place(){return tour?(tour.index+1)+'/'+tour.queue.length:''},get tasks(){return list},
  dispose(){tour=null;group.removeFromParent();for(const m of all)m.dispose();const seen=new Set();for(const m of all){seen.add(m.geometry);seen.add(m.material)}for(const r of seen)r.dispose()}};
}
host.UTGuide={create,SHOT,MAX,LOOK};
})(typeof window==='undefined'?globalThis:window);
