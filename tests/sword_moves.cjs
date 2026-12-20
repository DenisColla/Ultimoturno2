/* Samurai moves 4-7: shared trajectories, combo/charge/parry state machine,
 * the production rig playing them, and charged halves flying apart. */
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
 'sword-pose','sword-moves','skanderbeg','actors','sword-fx'])require(path.join(assets,name+'.js'));
global.document={createElement:()=>({getContext:()=>({
 createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
})})};
const M=UTSwordMoves,A=M.ACT,TAU=Math.PI*2;
// Young-generation bytes per call of fn once optimised. Passing a double to
// a call boxes it on the caller's side (16 bytes), so that is the floor.
function allocated(fn,calls){
 const space=()=>v8.getHeapSpaceStatistics().find(s=>s.space_name==='new_space').space_used_size;
 for(let i=0;i<3;i++)fn();
 gc();const before=space();fn();return (space()-before)/calls;
}
const clock=new Float64Array(997).map((_,i)=>i/997);
// THREE objects constructed while fn runs (modules look classes up on THREE
// at call time, so counting subclasses catch every `new T.X` in the loop).
function constructed(fn){
 const names=['Vector3','Vector2','Quaternion','Matrix4','Matrix3','Euler','Color','Box3','Sphere','Ray','Raycaster'];
 const saved=names.map(n=>T[n]);let count=0;
 names.forEach((n,i)=>{T[n]=class extends saved[i]{constructor(...a){super(...a);count++}}});
 try{fn()}finally{names.forEach((n,i)=>{T[n]=saved[i]})}
 return count;
}

// ---- Table and invariants of the existing strokes.
assert.equal(UTSword.count,4);assert.equal(UTSword.duration,.82);assert.equal(UTSword.waveStart,.50);
assert.equal(M.moves.length,12);assert.equal(M.count,12);assert.equal(M.first,4);
assert.deepEqual([M.IAIDO,M.DASH,M.PARRY,M.COUNTER],[4,5,6,7]);
for(const [i,m] of M.moves.entries()){
 assert.ok(m.name&&m.duration>0&&m.active.length===2&&m.active[0]<=m.active[1]&&m.active[1]<=1,'move '+i);
 assert.ok(m.chain>0&&m.chain<=1&&m.trail[0]<=m.trail[1]&&m.reach>0);
 if(i<4)assert.ok(m.duration===UTSword.duration&&m.active[0]===.30&&m.active[1]===.72&&m.chain===.72&&m.wave===(i===3));
}
assert.ok(M.moves[4].charged&&!M.moves[4].spin&&M.moves[4].reach===2.6);
assert.ok(M.moves[7].charged&&M.moves[7].spin&&M.moves[7].reach===2.4);
assert.ok(!M.moves[5].charged&&M.moves[5].iframes[1]*M.moves[5].duration>=.22);
assert.deepEqual([M.moves[6].guard.perfect,M.moves[6].guard.simple,M.moves[6].guard.factor,M.moves[6].guard.counter],[.22,.6,.25,.8]);
// Dash curves: 6 m in 0.22 s; iaido 2.5-6 m with the charge; monotonic.
const dashEnd=.22/M.moves[5].duration;
assert.ok(Math.abs(M.dashOffset(5,dashEnd,0)-6)<1e-9&&M.dashOffset(5,1,0)===6&&M.dashOffset(5,-1,0)===0);
assert.equal(M.dashDistance(4,0),2.5);assert.equal(M.dashDistance(4,1),6);assert.ok(Math.abs(M.dashDistance(4,.5)-4.25)<1e-12);
for(const [i,c] of [[4,0],[4,1],[5,0]]){
 let prev=0,sum=0;
 for(let k=1;k<=400;k++){
  const t=k/400,d=M.dashOffset(i,t,c);
  assert.ok(d>=prev-1e-12);sum+=M.dashStep(i,(k-1)/400,t,c);prev=d;
 }
 assert.ok(Math.abs(sum-M.dashDistance(i,c))<1e-9);
}
assert.ok(M.dashOffset(5,.1*dashEnd,0)>1,'explosive start');
assert.ok(M.invulnerable(5,.3)&&!M.invulnerable(5,.6)&&!M.invulnerable(4,.3));
assert.equal(M.chargeFraction(.3),0);assert.ok(Math.abs(M.chargeFraction(.8)-.5)<1e-12);assert.equal(M.chargeFraction(3),1);
assert.equal(M.parryResult(.1),'perfect');assert.equal(M.parryResult(.22),'perfect');
assert.equal(M.parryResult(.4),'simple');assert.equal(M.parryResult(.61),'none');
assert.equal(M.heavyDamage(0,false),122);assert.equal(M.heavyDamage(4,false),366);
assert.equal(M.heavyDamage(7,false),305);assert.equal(M.heavyDamage(7,true),915);

// ---- Poses: finite, unit, continuous; start and end at the guard.
const q={},r={},rest=UTSword.pose(0,-1,{});
const same=(a,b,e=1e-9)=>['x','y','z','dx','dy','dz'].every(k=>Math.abs(a[k]-b[k])<e);
for(let i=4;i<8;i++){
 assert.ok(same(M.pose(i,1,{}),rest)&&same(M.pose(i,-1,{}),rest)&&same(M.pose(i,NaN,{}),rest));
 if(i!==4)assert.ok(same(M.pose(i,0,{}),rest));
 let prev=null,turned=0,most=0,least=0;
 for(let k=0;k<=4000;k++){
  const t=k/4000;
  M.pose(i,t,q);UTSword.pose(i,t,r);
  assert.ok(same(q,r,1e-15),'UTSword.pose delegates index '+i);
  assert.ok([q.x,q.y,q.z,q.dx,q.dy,q.dz].every(Number.isFinite));
  assert.ok(Math.abs(Math.hypot(q.dx,q.dy,q.dz)-1)<1e-9);
  // Grip stays within arm's reach of the chest, above the knees.
  assert.ok(Math.hypot(q.x,q.z)<.75&&q.y>.85&&q.y<1.75,'grip '+i+' / '+t);
  if(prev){
   const jump=Math.hypot(q.x-prev.x,q.y-prev.y,q.z-prev.z)+1.4*Math.hypot(q.dx-prev.dx,q.dy-prev.dy,q.dz-prev.dz);
   assert.ok(jump<.035,'continuous '+i+' at '+t+': '+jump);
   turned+=Math.atan2(prev.dx*q.dz-prev.dz*q.dx,prev.dx*q.dx+prev.dz*q.dz);
   most=Math.max(most,turned);least=Math.min(least,turned);
  }
  prev={...q};
 }
 if(i===7)assert.ok(most-least>TAU+2,'counter sweeps more than a full turn: '+(most-least));
}
const at=t=>M.pose(4,t,{});
// Iaido: sheathed back-down at the left hip, then a flat sweep left to right.
assert.ok(at(0).x>.1&&at(0).dz<-.85&&at(0).dy<-.35);
assert.ok(at(.06).dz<-.85,'slides out along the scabbard first');
assert.ok(at(.13).dx>.9&&at(.13).dz<0&&at(.19).dx>.75&&at(.50).dx<-.9);
let heading=Infinity;
for(let t=.13;t<=.50;t+=.005){
 const p=at(t),h=Math.atan2(p.dx,p.dz);
 assert.ok(Math.abs(p.dy)<.07&&p.y>1.1&&p.y<1.25,'level cut at '+t);
 assert.ok(h<heading+1e-9);heading=h;
}
// Dash: blade low and trailing during the run, rising cut ahead at the end.
for(let t=.12;t<=.40;t+=.02){const p=M.pose(5,t,{});assert.ok(p.dz<-.6&&p.dy<-.35&&p.y<1.02)}
assert.ok(M.pose(5,.57,{}).dz>.9&&M.pose(5,.64,{}).dx>.4&&M.pose(5,.64,{}).dy>.6);
// Parry: horizontal above the brow, in front, hilt on the left.
for(let t=.07;t<=.74;t+=.01){const p=M.pose(6,t,{});assert.ok(Math.abs(p.dy)<.08&&p.y>1.55&&p.z>.3&&p.dx<-.95&&p.x>.15)}
// Counter: level blade at arm's length while the body turns once.
assert.ok(Math.abs(M.spinYaw(7,.69)+TAU)<1e-9&&M.spinYaw(7,1)===0&&M.spinYaw(6,.5)===0);
for(let t=.3;t<=.62;t+=.01){
 const p=M.pose(7,t,{}),tip=Math.hypot(p.x+1.4*p.dx,p.z+1.4*p.dz);
 assert.ok(Math.abs(p.dy)<.07&&tip>1.8&&tip<M.moves[7].reach,'spin reach at '+t);
}
const posing=allocated(()=>{for(let k=0;k<6000;k++)UTSword.pose(4+k%4,clock[k%997],q)},6000);
assert.ok(posing<20,'pose allocates '+posing+' B/call');

// ---- State machine.
const dt=1/60;
function run(s,seconds,input={}){
 const acts=[];
 for(let n=Math.round(seconds/dt),i=0;i<n;i++){const a=M.chain(s,dt,input);if(a)acts.push([a,s.move,s.t])}
 return acts;
}
let s=M.createState();
// Tap from idle: the stroke starts on release.
assert.equal(M.chain(s,dt,{held:true}),A.NONE);run(s,.08,{held:true});
assert.equal(s.move,-1);
assert.equal(M.chain(s,dt,{}),A.SLASH);assert.equal(s.move,0);assert.equal(s.t,0);
// Pressed .18 s before the chain window: buffered, fires as it opens.
run(s,.5*.82-dt);
assert.equal(M.chain(s,dt,{held:true}),A.NONE);
let fired=-1;
for(let i=0;i<30&&fired<0;i++){
 const was=s.elapsed;
 if(M.chain(s,dt,{held:true})===A.SLASH){fired=was+dt;assert.equal(s.move,1);assert.equal(s.t,0)}
}
assert.ok(fired>=.72*.82&&fired<.72*.82+dt,'chained as the window opens: '+fired);
let acts=run(s,1.2,{held:true});
assert.deepEqual(acts.map(a=>a[0]),[A.END],'a held combo press never charges');
// Pressed too early (.43 s before the window): dropped, the stroke ends.
s=M.createState();M.chain(s,dt,{tap:true});
run(s,.2*.82);M.chain(s,dt,{tap:true});
acts=run(s,.82);
assert.deepEqual(acts.map(a=>a[0]),[A.END]);assert.equal(s.move,-1);
// Inside the window: immediate. Four strokes cycle to the wave and back.
s=M.createState();
const order=[];
for(let n=0;n<5;n++){
 M.chain(s,dt,{tap:true});order.push(s.move);
 run(s,.75*.82);
}
assert.deepEqual(order,[0,1,2,3,0]);
// Exact buffer edge: a tap .25 s ahead is kept, .27 s ahead is not.
for(const [ahead,kept] of [[.24,true],[.27,false]]){
 s=M.createState();M.chain(s,dt,{tap:true});
 const lead=Math.round((.72*.82-ahead)/dt);
 for(let i=0;i<lead;i++)M.chain(s,dt,{});
 M.chain(s,dt,{tap:true});
 const a=run(s,.4).map(x=>x[0]);
 assert.equal(a[0]===A.SLASH,kept,'buffer '+ahead);
}
// Hold: charge after 0.4 s, full at 1.2 s, the release unleashes the iaido.
for(const [hold,frac] of [[.8,.5],[2,1],[.45,.0625]]){
 s=M.createState();
 acts=run(s,hold,{held:true});
 assert.deepEqual(acts.map(a=>a[0]),[A.CHARGE]);
 assert.ok(Math.abs(s.charge-frac)<.03,'charge '+hold+': '+s.charge);
 assert.equal(M.chain(s,dt,{}),A.IAIDO);
 assert.equal(s.move,4);assert.ok(Math.abs(s.used-frac)<.03);assert.equal(s.charge,-1);
 assert.ok(Math.abs(M.dashDistance(4,s.used)-(2.5+3.5*frac))<.11);
 acts=run(s,1);assert.deepEqual(acts.map(a=>a[0]),[A.END]);
}
// A combo press held through the next stroke does not start a charge.
s=M.createState();M.chain(s,dt,{tap:true});run(s,.6);
acts=run(s,1.4,{held:true});
assert.deepEqual(acts.map(a=>a[0]),[A.SLASH,A.END]);
assert.equal(s.charge,-1);
// Dash: anytime, cancels a charge, 1.6 s cooldown.
s=M.createState();run(s,.7,{held:true});assert.ok(s.charge>=0);
assert.equal(M.chain(s,dt,{held:true,dash:true}),A.DASH);
assert.equal(s.move,5);assert.equal(s.charge,-1);
let waited=0;
for(;waited<3&&M.chain(s,dt,{dash:true})!==A.DASH;waited+=dt);
assert.ok(Math.abs(waited+dt-1.6)<1.5*dt,'dash cooldown '+(waited+dt));
// Parry: perfect, simple, none; perfect opens the counter for 0.8 s.
s=M.createState();
assert.equal(M.chain(s,dt,{parry:true}),A.PARRY);
run(s,.15);assert.equal(M.block(s),'perfect');assert.ok(s.counter>.79);
assert.equal(M.chain(s,dt,{tap:true}),A.COUNTER);assert.equal(s.move,7);assert.equal(s.counter,0);
s=M.createState();M.chain(s,dt,{parry:true});run(s,.35);
assert.equal(M.block(s),'simple');assert.equal(s.counter,0);
run(s,.3);assert.equal(M.block(s),'none');
s=M.createState();M.chain(s,dt,{parry:true});run(s,.1);M.block(s);
run(s,.9);assert.equal(s.counter,0,'counter window expires');
assert.equal(M.chain(s,dt,{tap:true}),A.SLASH);assert.equal(s.move,0);
assert.equal(M.block(M.createState()),'none');
// Parry interrupts a wind-up or a recovery, never the contact window.
s=M.createState();M.chain(s,dt,{tap:true});run(s,.1);
assert.equal(M.chain(s,dt,{parry:true}),A.PARRY);
s=M.createState();M.chain(s,dt,{tap:true});run(s,.4);
assert.equal(M.chain(s,dt,{parry:true}),A.NONE);assert.equal(s.move,0);
// Locked (roll, fall): cancel and ignore until released.
s=M.createState();run(s,.6,{held:true});
assert.equal(M.chain(s,dt,{held:true,locked:true}),A.CANCEL);
assert.ok(s.move===-1&&s.charge===-1);
assert.deepEqual(run(s,.6,{held:true}),[]);
assert.equal(M.chain(s,dt,{}),A.NONE);
const busy=M.createState(),input={held:false,tap:false,dash:false,parry:false};
const chaining=allocated(()=>{
 for(let k=0;k<20000;k++){
  input.held=k%90<50;input.tap=k%211===0;input.dash=k%173===0;input.parry=k%131===0;
  M.chain(busy,dt,input);if(busy.move===6&&k%7===0)M.block(busy);
 }
},20000);
assert.ok(chaining<12,'chain allocates '+chaining+' B/call');

// ---- Production rig plays the moves.
const look={sex:'Uomo',id:'skanderbeg',build:1,hair:0,skin:1,face:2,sword:true,scaleY:1.06,widthScale:1.07};
const actor=ArcActors.create(look),other=ArcActors.create(look);
actor.damageLook.prepare();
const node=name=>actor.root.getObjectByName(name);
const sword=node('Spada'),blade=node('Lama'),trail=node('Scia della lama'),saya=node('Fodero'),aura=node('Aura gemella');
const plain=blade.material,ribbon=trail.geometry.attributes.position;
assert.ok(saya&&aura&&saya.parent===node('hips')&&aura.parent===sword);
const state={x:1.5,y:0,z:-2.3,yaw:.52,speed:0,aimYaw:.52};
function draw(p=-1,slash=0,extra={}){
 actor.update(dt,{...state,slash,slashProgress:p,...extra});
 actor.root.updateMatrixWorld(true);
}
const V=()=>new T.Vector3(),a=V(),b=V(),v=V(),w=V(),f=V(),g=V();
function palm(s){
 v.set(0,-s*.072,0).applyMatrix4(sword.matrixWorld);
 w.set(-s*.034,-.105,0).applyMatrix4(node(s===1?'handL':'handR').matrixWorld);
 return v.distanceTo(w);
}
for(let i=0;i<30;i++)draw();
const standing=node('hips').getWorldPosition(V()).y;
for(let m=4;m<8;m++){
 const D=M.moves[m].duration,[t0,t1]=M.moves[m].trail;
 let low=Infinity,facing=0;
 for(let k=0;k<=Math.ceil(D/dt);k++){
  const p=Math.min(1,k*dt/D);
  draw(p,m);
  UTSword.pose(m,p,q);
  assert.ok(actor.getBladeWorld(a,b));
  const sheathing=m===4&&p<.12;
  f.set(q.x,q.y,q.z);g.set(q.dx,q.dy,q.dz);
  if(!sheathing){
   assert.ok(v.copy(f).addScaledVector(g,.19).applyMatrix4(actor.root.matrixWorld).distanceTo(a)<1e-5,'base '+m+' / '+p);
   assert.ok(v.copy(f).addScaledVector(g,1.4).applyMatrix4(actor.root.matrixWorld).distanceTo(b)<1e-5,'tip '+m+' / '+p);
  }
  assert.ok(palm(-1)<.002,'right palm on the grip '+m+' / '+p);
  if(m!==4||p>=.8)assert.ok(palm(1)<.002,'left palm on the grip '+m+' / '+p);
  assert.equal(trail.visible,p>t0&&p<t1,'trail window '+m+' / '+p);
  if(trail.visible){
   v.fromBufferAttribute(ribbon,4).applyMatrix4(trail.matrixWorld);
   assert.ok(v.distanceTo(b)<1e-5,'trail leading edge '+m);
   if(M.moves[m].charged)assert.ok(trail.material.color.r>.99&&trail.material.color.b<.85,'charged trail tint');
  }
  if(m===4&&p>.14&&p<.4)assert.ok(blade.material!==plain&&blade.material.emissiveIntensity>1.3,'glowing draw');
  if(m===6&&p>.1&&p<.7)assert.ok(a.y>1.55+state.y&&b.y>1.5&&Math.abs(a.y-b.y)<.15,'high guard');
  low=Math.min(low,node('hips').getWorldPosition(v).y);
  if(m===7&&Math.abs(p-.43)<dt/D){
   // Half way round the chest faces backwards.
   v.set(0,0,1).transformDirection(node('spine').matrixWorld);
   facing=v.x*Math.sin(state.yaw)+v.z*Math.cos(state.yaw);
  }
 }
 assert.ok(low<standing-.05,'lower stance '+m);
 if(m===7)assert.ok(facing<-.5,'spun round: '+facing);
 for(let i=0;i<90;i++)draw(-1,m);
 assert.ok(blade.material===plain&&!trail.visible);
 assert.ok(Math.abs(node('hips').getWorldPosition(v).y-standing)<.003,'back to rest after '+m);
}
// Charging: low stance, blade in the scabbard, left hand on it, glowing.
for(let i=0;i<60;i++)draw(-1,0,{charge:Math.min(1,i/40)});
assert.ok(node('hips').getWorldPosition(v).y<standing-.1);
assert.ok(blade.material!==plain&&blade.material.emissiveIntensity>2.5);
assert.ok(other.root.getObjectByName('Lama').material===plain,'partner blade unaffected');
actor.getBladeWorld(a,b);
const mouth=V().set(0,0,0).applyMatrix4(saya.matrixWorld),chape=V().set(0,1.18,0).applyMatrix4(saya.matrixWorld);
const axis=V().subVectors(chape,mouth).normalize();
for(const [p,from,to] of [[a,-.15,0],[b,.9,1.18]]){
 v.subVectors(p,mouth);const along=v.dot(axis);
 assert.ok(v.addScaledVector(axis,-along).length()<.01&&along>from&&along<to,'blade along the scabbard '+along);
}
assert.ok(palm(-1)<.002&&node('handL').getWorldPosition(v).distanceTo(mouth)<.15);
// Release into the iaido: blade drawn smoothly, no jump between frames.
let prevTip=b.clone(),maxStep=0;
for(let k=0;k<=Math.ceil(.72/dt);k++){
 draw(Math.min(1,k*dt/.72),4);actor.getBladeWorld(a,b);
 if(k)maxStep=Math.max(maxStep,b.distanceTo(prevTip));prevTip.copy(b);
}
assert.ok(maxStep<.75,'draw step '+maxStep);
for(let i=0;i<40;i++)draw(-1,4);
// Chained stroke at t=.72: the rig carries the blade instead of snapping.
for(let k=0;k<=Math.round(.72*.82/dt);k++)draw(k*dt/.82,0);
actor.getBladeWorld(a,b);prevTip.copy(b);
const snap=UTSword.pose(0,.72,{}),fresh=UTSword.pose(1,0,{});
assert.ok(Math.hypot(snap.x+1.4*snap.dx-fresh.x-1.4*fresh.dx,snap.y+1.4*snap.dy-fresh.y-1.4*fresh.dy,snap.z+1.4*snap.dz-fresh.z-1.4*fresh.dz)>.8);
draw(0,1);actor.getBladeWorld(a,b);
assert.ok(b.distanceTo(prevTip)<.12,'no snap on chain: '+b.distanceTo(prevTip));
for(let k=1;k<30;k++)draw(k*dt/.82,1);
actor.getBladeWorld(a,b);UTSword.pose(1,29*dt/.82,q);
assert.ok(v.set(q.x+1.4*q.dx,q.y+1.4*q.dy,q.z+1.4*q.dz).applyMatrix4(actor.root.matrixWorld).distanceTo(b)<1e-3,'carry decays');
// Twin Power aura on this rig only.
for(let i=0;i<30;i++)draw(-1,0,{power:30});
assert.ok(aura.visible&&aura.material.opacity>.15&&!other.root.getObjectByName('Aura gemella').visible);
draw(.3,7,{power:30});
assert.ok(trail.visible&&trail.material.color.r>.99&&trail.material.color.b<.3,'Twin Power trail');
for(let i=0;i<130;i++)draw(-1,0,{power:0});
assert.ok(!aura.visible);
assert.equal(constructed(()=>new T.Vector3()),1);
const slashes=constructed(()=>{for(let k=0;k<120;k++)draw((k%50)/50,k/50|0)});
const samurai=constructed(()=>{
 for(let k=0;k<120;k++){
  const m=4+(k/30|0);
  draw(k%30<4?-1:(k%30)/30,m,{charge:k<4?.5:-1,power:k%60<30?1:0});
 }
});
assert.ok(samurai<=slashes,'rig allocates per frame: '+samurai+' vs '+slashes);
for(const transition of [{rollProgress:.5},{dead:1}]){
 draw(.3,4,{...transition,charge:.5});
 assert.ok(!sword.visible&&!trail.visible&&!actor.getBladeWorld(a,b));
 for(let i=0;i<90;i++)draw();
 assert.ok(sword.visible&&blade.material===plain);
}
actor.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
let freed=0;
draw(-1,0,{charge:1});
assert.ok(blade.material!==plain);
for(const item of [aura.material,trail.material,blade.material])item.addEventListener('dispose',()=>freed++);
assert.equal(saya.geometry,other.root.getObjectByName('Fodero').geometry,'shared scabbard geometry');
actor.dispose();other.dispose();
assert.equal(freed,3);

// ---- Charged halves fly apart.
const scene=new T.Scene(),calls={spray:0,gore:0,pool:0};
let wall=Infinity;
const world={floorRevision:0,bloodFloor:()=>0,
 pushOut(o){if(o.x>wall-.14){o.x=wall-.14;return true}return false}};
const fx={spray(){calls.spray++},gore(){calls.gore++},pool(){calls.pool++}};
const cuts=UTSwordFX.create(scene,world,fx);
const group=scene.getObjectByName('Tagli · spada');
const halves=group.children.filter(m=>m.name.startsWith('Sezione'));
function zombie(id,x=0){
 const model=ArcActors.create(ARCADE_BODIES.zombies[id%2],true,1,{});
 const e={p:{x,y:0,z:5},hp:0,id,scale:1,model,yaw:0};
 model.damageLook.prepare();model.update(1/60,{...e.p,yaw:e.yaw,speed:0});
 return e;
}
const P=V(),N=V().set(0,1,0),S=V().set(1,0,.1).normalize();
function strike(e,opts){P.set(e.p.x,1.1,e.p.z);return cuts.hit(e,P,N,S,false,true,opts)}
const shown=()=>halves.filter(m=>m.visible);
function tick(n,step=dt){for(let i=0;i<n;i++)cuts.update(step)}
// Old behaviour without opts: a soft opening, well under 2 m/s.
const body=zombie(0);
assert.equal(strike(body),true);
let pair=shown(),start=pair.map(m=>m.position.clone());
tick(1);
pair.forEach((m,i)=>assert.ok(Math.hypot(m.position.x-start[i].x,m.position.z-start[i].z)/dt<2));
tick(600);
for(const impulse of [1,0]){
 for(const m of halves)m.visible=false;
 calls.spray=calls.gore=0;
 assert.equal(strike(zombie(1),{charged:true,impulse}),true);
 pair=shown();assert.equal(pair.length,2);
 const top=pair.find(m=>m.name==='Sezione superiore'),bottom=pair.find(m=>m.name==='Sezione inferiore');
 const origin=[top.position.clone(),bottom.position.clone()],q0=top.quaternion.clone();
 tick(1,1/240);
 const vel=[top,bottom].map((m,i)=>V().subVectors(m.position,origin[i]).multiplyScalar(240));
 for(const u of vel){
  const flat=Math.hypot(u.x,u.z);
  assert.ok(flat>=7-.05&&flat<=13+.05,'horizontal speed '+flat);
  assert.ok(u.y>=3-.1&&u.y<=6,'vertical speed '+u.y);
  if(impulse===1)assert.ok(flat>12.5);
 }
 assert.ok(vel[0].x*vel[1].x+vel[0].z*vel[1].z<0,'opposite directions');
 assert.ok(vel[0].x*S.x+vel[0].z*S.z>6,'upper half follows the stroke');
 tick(18);
 assert.ok(top.quaternion.angleTo(q0)>1.2,'strong rotation');
 assert.ok(calls.spray>=3,'blood trail from the section');
 assert.equal(constructed(()=>tick(12)),0,'no THREE objects per frame in flight');
 tick(60*8);
 for(const [i,m] of [top,bottom].entries()){
  const travelled=Math.hypot(m.position.x-origin[i].x,m.position.z-origin[i].z);
  assert.ok(m.visible&&travelled>(impulse?8:4.5),'distance '+travelled);
  const before=m.position.clone();tick(30);
  assert.ok(m.position.distanceTo(before)<1e-6,'at rest');
  let lowest=Infinity;const g2=m.geometry;
  for(let j=0;j<g2.drawRange.count;j++){
   v.fromBufferAttribute(g2.attributes.position,g2.index.array[j]).applyQuaternion(m.quaternion).add(m.position);
   lowest=Math.min(lowest,v.y);
  }
  assert.ok(Math.abs(lowest)<.01,'resting on the floor '+lowest);
 }
 assert.ok(calls.gore>=2,'landing splash');
}
// A wall stops the flight.
for(const m of halves)m.visible=false;
const near=zombie(0,0);wall=2;
assert.equal(strike(near,{charged:true,impulse:1}),true);
tick(60*8);
for(const m of shown())assert.ok(m.position.x<wall+.05,'stopped by the wall '+m.position.x);
wall=Infinity;
// Budget: three new cuts per frame for budgeted calls; force and legacy pass.
tick(1);
assert.equal(cuts.capacity(),3);assert.equal(UTSwordFX.budget,3);
const crowd=[0,1,2,3,4].map(i=>zombie(i,i*2));
for(let i=0;i<3;i++)assert.equal(strike(crowd[i],{charged:true}),true);
assert.equal(cuts.capacity(),0);
assert.equal(strike(crowd[3],{charged:true}),false,'over budget: ragdoll instead');
assert.equal(strike(crowd[3],{charged:true,force:true}),true);
assert.equal(strike(crowd[4]),true,'legacy calls are not refused');
tick(1);assert.equal(cuts.capacity(),3);
const resources=new Set();
for(const m of group.children){resources.add(m.geometry);resources.add(m.material)}
for(const r of resources)r.addEventListener('dispose',()=>resources.delete(r));
cuts.dispose();
assert.equal(resources.size,0);assert.equal(cuts.capacity(),0);
assert.equal(strike(crowd[0],{charged:true}),false);
console.log('PASS sword moves — iaido, dash, parry, spin poses; combo buffer, charge, cooldown, parry windows; rig, scabbard, glow, aura; charged halves, walls, budget');
