/* Skanderbeg T2 (Doppia lama): offhand pose for every move, strokes 10%
 * faster, second blade, scabbard and trail only from tier 2, one palm on
 * each grip, getBladeWorld2 on the offhand pose, clean dispose. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const assets=path.resolve(__dirname,'../build_apk/assets');
global.window=global;
const T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['actor-data','roster','reload-rig','arcade-fx','damage-look','enemy-rigs',
 'sword-pose','sword-moves','skanderbeg','actors'])require(path.join(assets,name+'.js'));
const M=UTSwordMoves,dt=1/60,near=(a,b,e=1e-9)=>Math.abs(a-b)<e;

// ---- Pure offhand pose: unit, finite, mirrored rules.
const o={},m={},rest=M.twinMain(0,-1,{}),single=UTSword.pose(0,-1,{});
assert.ok(rest.x<single.x-.05,'the pair stands wider than one sword');
for(const t of [-1,1,NaN])assert.ok(near(M.offhand(4,t,o).x,-rest.x)&&near(o.dx,-rest.dx)&&near(o.y,rest.y));
assert.ok(near(M.mirrored(4,-1,o).x,-single.x)&&near(o.dx,-single.dx),'the Samurai keeps the narrow guard');
assert.ok(near(M.offhand(99,.5,o).x,-rest.x),'unknown move: mirrored guard');
for(let i=0;i<M.count;i++)for(let k=0;k<=400;k++){
 const t=k/400*.999;M.offhand(i,t,o);
 assert.ok([o.x,o.y,o.z,o.dx,o.dy,o.dz].every(Number.isFinite)&&near(Math.hypot(o.dx,o.dy,o.dz),1,1e-9),'offhand '+i+'/'+t);
}
// The blades never touch and no hand crosses the body in the strokes, the
// dash, the leap and the thrusts (the parry crosses on purpose, 7 cm apart).
const apart=(p,q)=>{
 let best=9;
 for(let i=0;i<=30;i++)for(let j=0;j<=30;j++){
  const a=-.12+i*.045,b=-.12+j*.045;
  best=Math.min(best,Math.hypot(p.x+a*p.dx-q.x-b*q.dx,p.y+a*p.dy-q.y-b*q.dy,p.z+a*p.dz-q.z-b*q.dz));
 }
 return best;
};
for(const [i,gap] of [[0,.25],[1,.25],[2,.25],[3,.25],[4,.09],[5,.18],[7,.08],[8,.15],[10,.12]])for(let k=0;k<100;k++){
 const t=k/100;M.twinMain(i,t,m);M.offhand(i,t,o);
 assert.ok(apart(m,o)>gap,`blades apart ${i}/${t}: ${apart(m,o)}`);
 if(i!==4&&i!==7)assert.ok(m.x<-.05&&o.x>.05,`hands on their own side ${i}/${t}`);
}
// Every stroke cuts with both blades, the left one after the right.
for(let i=0;i<4;i++){const r=M.twinWindow(i,false),l=M.twinWindow(i,true);assert.ok(r[0]<l[0]&&r[1]<l[1]&&l[1]<.75)}
M.twinMain(6,.4,m);M.offhand(6,.4,o);
assert.ok(near(o.y,m.y)&&near(o.x,-m.x)&&o.z-m.z>.06&&m.dx>.3&&o.dx<-.3,'crossed guard');
// Counter and whirlwind: opposite side of the turn.
M.pose(11,.3,m);M.offhand(11,.3,o);assert.ok(near(o.x,-m.x)&&near(o.z,-m.z)&&near(o.dx,-m.dx)&&near(o.dz,-m.dz));
M.pose(7,.4,m);M.offhand(7,.4,o);assert.ok(near(o.x,-m.x)&&near(o.z,-m.z));
// Flurry: alternating thrusts (offhand out while the main hand retracts).
M.twinMain(10,.24,m);M.offhand(10,.24,o);assert.ok(m.z>.6&&o.z<m.z-.25,"left drawn back");
M.twinMain(10,.30,m);M.offhand(10,.30,o);assert.ok(o.z>.6&&m.z<o.z-.25,"right drawn back");
// Durations: slashes ×0.9 from T2 only.
for(let i=0;i<12;i++){
 assert.equal(M.duration(i,0),M.moves[i].duration);assert.equal(M.duration(i,1),M.moves[i].duration);
 assert.ok(near(M.duration(i,2),M.moves[i].duration*(i<4?.9:1))&&M.duration(i,3)===M.duration(i,2));
}
const s=M.createState();s.tier=2;M.chain(s,dt,{tap:true});
let frames=1;while(M.chain(s,dt,{})!==M.ACT.END)frames++;
assert.ok(Math.abs(frames*dt-M.moves[0].duration*.9)<=dt,'slash lasts '+frames*dt);

// ---- Rig parts per tier.
const base={sex:'Uomo',id:'skanderbeg',build:1,hair:0,skin:1,face:2,sword:true,scaleY:1.06,widthScale:1.07};
const names=['Spada sinistra','Fodero destro','Scia della seconda lama','Aura gemella sinistra'];
for(const tier of [0,1]){
 const a=ArcActors.create({...base,tier});
 for(const n of names)assert.ok(!a.root.getObjectByName(n),n+' absent at T'+tier);
 const b=new T.Vector3(),c=new T.Vector3();
 a.update(dt,{x:0,y:0,z:0,yaw:0,speed:0,aimYaw:0});
 assert.equal(a.getBladeWorld2(b,c),false);assert.equal(a.swordTier,tier);
 a.dispose();
}
const actor=ArcActors.create({...base,tier:2});actor.damageLook.prepare();
const node=n=>actor.root.getObjectByName(n);
for(const n of names)assert.ok(node(n),n+' at T2');
assert.equal(actor.swordTier,2);
const sword=node('Spada'),sword2=node('Spada sinistra'),trail2=node('Scia della seconda lama');
// The second blade shares the cached geometry of the first.
const meshesOf=g=>{const r=[];g.traverse(x=>x.isMesh&&r.push(x));return r};
const g1=new Set(meshesOf(sword).map(x=>x.geometry)),g2=meshesOf(sword2).filter(x=>x.name!=='Aura gemella sinistra'&&!/Fiamm|fuoco/i.test(x.name));
assert.ok(g2.some(x=>g1.has(x.geometry)),'shared blade geometry');

const st={x:-1,y:0,z:3,yaw:-.7,speed:0,aimYaw:-.7};
function draw(p=-1,slash=0){actor.update(dt,{...st,slash,slashProgress:p});actor.root.updateMatrixWorld(true)}
const V=()=>new T.Vector3(),a=V(),b=V(),v=V(),w=V(),q={};
// Palm of each hand on the centre of its own grip.
function palm(side){
 const blade=side===1?sword2:sword;
 v.set(0,0,0).applyMatrix4(blade.matrixWorld);
 w.set(-side*.034,-.105,0).applyMatrix4(node(side===1?'handL':'handR').matrixWorld);
 return v.distanceTo(w);
}
for(let i=0;i<40;i++)draw();
const pulls=[];
for(let move=0;move<12;move++){
 const D=M.duration(move,2);
 let seen=false,worst=0;
 for(let k=0;k<=Math.ceil(D/dt);k++){
  const p=Math.min(1,k*dt/D);draw(p,move);
  if(move===11)continue; // the spin turns the whole body; checked on the main blade elsewhere
  assert.ok(actor.getBladeWorld2(a,b),'second blade visible');
  if(move!==4||p>.3){
   // Orientation = offhand pose; position = offhand pose, pulled back into
   // the left arm's reach when the coiled torso carries it too far.
   M.offhand(move,p,q);
   const lift=M.lift(move,p);
   v.set(q.x+.19*q.dx,q.y+.19*q.dy+lift,q.z+.19*q.dz).applyMatrix4(actor.root.matrixWorld);
   const pull=v.distanceTo(a);worst=Math.max(worst,pull);
   assert.ok(pull<.2,'getBladeWorld2 near the offhand pose '+move+'/'+p+': '+pull);
   w.set(q.dx,q.dy,q.dz).transformDirection(actor.root.matrixWorld);
   v.copy(b).sub(a).normalize();
   assert.ok(v.distanceTo(w)<1e-5,'getBladeWorld2 direction = offhand '+move+'/'+p);
  }
  assert.ok(palm(-1)<.002,'right palm on its grip '+move+'/'+p+': '+palm(-1));
  assert.ok(palm(1)<.002,'left palm on the second grip '+move+'/'+p+': '+palm(1));
  if(trail2.visible){seen=true;v.fromBufferAttribute(trail2.geometry.attributes.position,4).applyMatrix4(trail2.matrixWorld);assert.ok(v.distanceTo(b)<1e-5,'second trail at its tip')}
 }
 if(move<4||move===7||move===8||move===10)assert.ok(seen,'second trail during '+move);
 pulls.push(move+':'+worst.toFixed(3));
 for(let i=0;i<40;i++)draw(-1,move);
}
// Guard: both palms still on their grips, blades apart.
assert.ok(palm(-1)<.002&&palm(1)<.002);
actor.getBladeWorld(a,b);const a1=a.clone();actor.getBladeWorld2(a,b);
assert.ok(a.distanceTo(a1)>.15,'two separate blades in guard');
actor.root.traverse(x=>assert.ok(x.matrixWorld.elements.every(Number.isFinite)));
// Dispose frees the second trail too.
let freed=0;const geo=trail2.geometry;geo.addEventListener('dispose',()=>freed++);
actor.dispose();
assert.equal(freed,1,'second trail geometry disposed');
if(process.env.VERBOSE)console.log('reach pull (m)',pulls.join(' '));
console.log('OK · dual blade T2: offhand for all 12 moves, ×0.9 strokes, parts only from T2, palms on both grips, getBladeWorld2, second trail, dispose');
