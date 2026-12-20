/* Skanderbeg T1 (Arte ninja): flying kick 8, blade fan 9, flurry 10.
 * Table values of §2b.2, input combinations and tier gating, lift, thrusts,
 * poses, and the production rig playing them (leap, free hand throw). */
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
for(const name of ['actor-data','roster','reload-rig','arcade-fx','damage-look','enemy-rigs',
 'sword-pose','sword-moves','skanderbeg','actors'])require(path.join(assets,name+'.js'));
const M=UTSwordMoves,A=M.ACT,dt=1/60,near=(a,b,e=1e-9)=>Math.abs(a-b)<e;
function allocated(fn,calls){
 const space=()=>v8.getHeapSpaceStatistics().find(s=>s.space_name==='new_space').space_used_size;
 for(let i=0;i<3;i++)fn();
 gc();const before=space();fn();return (space()-before)/calls;
}

// ---- Constants and table (§2b.1/§2b.2).
assert.deepEqual([M.SLASHES,M.IAIDO,M.DASH,M.PARRY,M.COUNTER,M.FLYKICK,M.KUNAI,M.FLURRY,M.TURBINE,M.COUNT],[4,4,5,6,7,8,9,10,11,12]);
assert.equal(M.first,4);assert.equal(M.count,12);assert.equal(M.moves.length,12);
assert.deepEqual([A.FLYKICK,A.KUNAI,A.FLURRY,A.FURY,A.FURY_END,A.FURY_TICK],[9,10,11,12,13,14]);
for(let i=0;i<8;i++){const m=M.moves[i];assert.ok(m.tier===0&&m.lift===0&&m.throwAt===-1&&m.stabs===null&&m.stabHalf===.04&&m.area===0&&m.cone===0)}
const fly=M.moves[8],fan=M.moves[9],flurry=M.moves[10];
assert.equal(fly.name,'Calcio volante');assert.equal(fly.duration,.78);assert.deepEqual([...fly.active],[.40,.64]);
assert.equal(fly.reach,2.2);assert.ok(near(fly.cone,Math.PI/3));assert.equal(fly.damage,2);assert.equal(fly.chain,.85);
assert.deepEqual({...fly.dash},{min:3.2,max:3.2,start:.05,end:.50});assert.deepEqual([...fly.iframes],[.10,.45]);
assert.deepEqual([...fly.trail],[...fly.active]);assert.equal(fly.tier,1);assert.equal(fly.lift,1.2);
assert.ok(fly.land===.62&&fly.shock===2.2&&fly.stagger===.6);
assert.equal(fan.name,'Ventaglio di lame');assert.equal(fan.duration,.52);assert.deepEqual([...fan.active],[0,0]);
assert.equal(fan.throwAt,.30);assert.deepEqual([...fan.trail],[.25,.40]);assert.equal(fan.chain,.80);assert.equal(fan.damage,.6);
assert.equal(fan.cooldown,4);assert.equal(fan.tier,1);assert.equal(fan.reach,16);
assert.equal(flurry.name,'Affondo multiplo');assert.equal(flurry.duration,1);assert.equal(flurry.reach,2.5);
assert.ok(near(flurry.cone,14*Math.PI/180));assert.equal(flurry.damage,.7);assert.equal(flurry.chain,.86);
assert.deepEqual([...flurry.stabs],[.12,.24,.36,.48,.60,.72]);assert.deepEqual([...flurry.stabsOff],[.18,.30,.42,.54,.66,.78]);
assert.deepEqual({...flurry.dash},{min:1.2,max:1.2,start:.10,end:.80});assert.deepEqual([...flurry.trail],[...flurry.active]);
assert.ok(near(M.heavyDamage(8,false),244)&&near(M.heavyDamage(9,false),73.2)&&near(M.heavyDamage(10,false),85.4,1e-9));
assert.ok(near(M.dashOffset(8,1,0),3.2)&&near(M.dashOffset(10,1,0),1.2)&&M.dashOffset(8,.04,0)===0);
assert.ok(M.invulnerable(8,.2)&&M.invulnerable(8,.10)&&!M.invulnerable(8,.45)&&!M.invulnerable(10,.2));
for(let i=0;i<12;i++)for(const tier of [0,1,2,3])assert.equal(M.duration(i,tier),M.moves[i].duration*(tier>=2&&i<4?.9:1));
// Lift: 1.2·sin(π·(t-.05)/.57) up to the landing at t=.62, else 0.
let peak=0,peakAt=0;
for(let k=0;k<=1000;k++){
 const t=k/1000,h=M.lift(8,t);
 assert.ok(h>=0&&h<=1.2+1e-12);
 if(h>peak){peak=h;peakAt=t}
 assert.ok(near(h,t<.62&&t>.05?1.2*Math.sin(Math.PI*(t-.05)/.57):0,1e-12),'lift '+t);
 for(const i of [0,4,5,9,10,11])assert.equal(M.lift(i,t),0);
}
assert.ok(peak>1.19&&peakAt>.32&&peakAt<.36,'peak '+peak+' at '+peakAt);
assert.equal(M.lift(8,.62),0);assert.equal(M.lift(8,-1),0);assert.equal(M.lift(8,NaN),0);
// Thrusts: six (T1) or twelve (T2) windows of ±.04.
const expect=(t,tier,k)=>assert.equal(M.stabActive(10,t,tier),k,'stab '+t+' tier '+tier);
expect(.12,1,0);expect(.72,1,5);expect(.155,1,0);expect(.18,1,-1);expect(.42,1,-1);
expect(.18,2,6);expect(.42,2,8);expect(.78,2,11);expect(.50,2,3);expect(.9,2,-1);expect(-1,2,-1);
assert.equal(M.stabActive(4,.12,2),-1);
let windows=[0,0];
for(const tier of [1,2]){let last=-1;for(let k=0;k<=4000;k++){const s=M.stabActive(10,k/4000,tier);if(s>=0&&s!==last)windows[tier-1]++;last=s}}
assert.deepEqual(windows,[6,12]);

// ---- Poses 8-10: unit, continuous, guard at both ends.
const q={},rest=UTSword.pose(0,-1,{});
const same=(a,b,e=1e-9)=>['x','y','z','dx','dy','dz'].every(k=>Math.abs(a[k]-b[k])<e);
for(const i of [8,9,10]){
 assert.ok(same(M.pose(i,0,{}),rest)&&same(M.pose(i,1,{}),rest)&&same(M.pose(i,-1,{}),rest));
 let prev=null;
 for(let k=0;k<=4000;k++){
  const t=k/4000;M.pose(i,t,q);
  assert.ok([q.x,q.y,q.z,q.dx,q.dy,q.dz].every(Number.isFinite)&&near(Math.hypot(q.dx,q.dy,q.dz),1));
  assert.ok(Math.hypot(q.x,q.z)<.75&&q.y>.85&&q.y<1.75,'grip '+i+'/'+t);
  if(prev){
   const jump=Math.hypot(q.x-prev.x,q.y-prev.y,q.z-prev.z)+1.4*Math.hypot(q.dx-prev.dx,q.dy-prev.dy,q.dz-prev.dz);
   assert.ok(jump<.035,'continuous '+i+' at '+t+': '+jump);
  }
  prev={...q};
 }
}
// Flying kick: overhead at the apex, descending cut ending low ahead.
assert.ok(M.pose(8,.34,{}).dy>.95,'blade up at the apex');
assert.ok(M.pose(8,.52,{}).dz>.9&&M.pose(8,.64,{}).dy<-.6,'chop down ahead');
for(let t=.40;t<.64;t+=.01)assert.ok(M.pose(8,t+.01,{}).dy<M.pose(8,t,{}).dy+1e-9,'descending '+t);
// Flurry: level thrusts reach forward on every centre.
for(const c of flurry.stabs){const p=M.pose(10,c,{});assert.ok(p.z>.6&&Math.abs(p.dy)<.05&&p.dz>.98,'thrust '+c)}
for(const c of flurry.stabsOff)assert.ok(M.pose(10,c,{}).z<.2,'retracted '+c);
// Fan: blade drawn back low on the right while throwing.
assert.ok(M.pose(9,.30,{}).x<-.25&&M.pose(9,.30,{}).dz<-.5);

// ---- Input combinations and gating.
function run(s,seconds,input={}){
 const acts=[];
 for(let n=Math.round(seconds/dt),i=0;i<n;i++){const a=M.chain(s,dt,input);if(a)acts.push(a)}
 return acts;
}
function state(tier){const s=M.createState();s.tier=tier;return s}
// Tier 0: none of the ninja moves.
let s=state(0);
assert.equal(M.chain(s,dt,{dash:true}),A.DASH);run(s,.1);
assert.notEqual(M.chain(s,dt,{tap:true}),A.FLYKICK);
s=state(0);assert.equal(M.chain(s,dt,{kunai:true}),A.NONE);assert.equal(s.move,-1);
s=state(0);M.chain(s,dt,{parry:true});run(s,.3);assert.notEqual(M.chain(s,dt,{tap:true}),A.FLURRY);
// Flying kick during the dash (t<.9).
s=state(1);M.chain(s,dt,{dash:true});run(s,.1);
assert.equal(M.chain(s,dt,{tap:true}),A.FLYKICK);assert.equal(s.move,8);assert.equal(s.t,0);
let acts=run(s,.78);assert.deepEqual(acts,[A.END]);
// Held key edge counts too (touch: press during the dash).
s=state(1);M.chain(s,dt,{dash:true});run(s,.2);
assert.equal(M.chain(s,dt,{held:true}),A.FLYKICK);
// Within 0.25 s of the dash end, not later.
for(const [after,kick] of [[.15,true],[.3,false]]){
 s=state(1);M.chain(s,dt,{dash:true});
 while(s.move===5)M.chain(s,dt,{});
 run(s,after-dt);
 const a=M.chain(s,dt,{tap:true});
 assert.equal(a===A.FLYKICK,kick,'after dash '+after+': '+a);
 if(!kick)assert.equal(a,A.SLASH);
}
// Blade fan: tier 1, cooldown 4 s, refused during an active window.
s=state(1);
assert.equal(M.chain(s,dt,{kunai:true}),A.KUNAI);assert.equal(s.move,9);assert.equal(s.kunaiCooldown,4);
acts=run(s,1);assert.deepEqual(acts,[A.END]);
assert.equal(M.chain(s,dt,{kunai:true}),A.NONE);
let waited=1+dt;
while(M.chain(s,dt,{kunai:true})!==A.KUNAI)waited+=dt;
assert.ok(Math.abs(waited+dt-4)<2*dt,'kunai cooldown '+waited);
s=state(1);M.chain(s,dt,{tap:true});run(s,.4);
assert.equal(M.chain(s,dt,{kunai:true}),A.NONE,'not inside a contact window');
// Flurry: attack during the parry after its perfect window, no counter.
s=state(1);M.chain(s,dt,{parry:true});run(s,.1);
assert.notEqual(M.chain(s,dt,{tap:true}),A.FLURRY,'too early (t<.275)');
s=state(1);M.chain(s,dt,{parry:true});run(s,.25);
assert.equal(M.chain(s,dt,{tap:true}),A.FLURRY);assert.equal(s.move,10);
acts=run(s,1);assert.deepEqual(acts,[A.END]);
s=state(1);M.chain(s,dt,{parry:true});run(s,.1);M.block(s);run(s,.15);
assert.equal(M.chain(s,dt,{tap:true}),A.COUNTER,'a ready counter wins');
// The kick cannot be parried away; the flurry ends before the chain.
s=state(1);M.chain(s,dt,{dash:true});run(s,.05);M.chain(s,dt,{tap:true});run(s,.2);
assert.equal(M.chain(s,dt,{parry:true}),A.NONE);assert.equal(s.move,8);
const busy=state(1),input={held:false,tap:false,dash:false,parry:false,kunai:false};
const cost=allocated(()=>{for(let k=0;k<20000;k++){
 input.held=k%90<40;input.tap=k%97===0;input.dash=k%173===0;input.parry=k%131===0;input.kunai=k%251===0;
 M.chain(busy,dt,input);if(busy.move===6&&k%7===0)M.block(busy);
}},20000);
assert.ok(cost<12,'chain allocates '+cost+' B/call');

// ---- Rig: leap, landing, free hand throw, palms on the grip.
const look={sex:'Uomo',id:'skanderbeg',build:1,hair:0,skin:1,face:2,sword:true,scaleY:1.06,widthScale:1.07,tier:1};
const actor=ArcActors.create(look);actor.damageLook.prepare();
const node=n=>actor.root.getObjectByName(n),sword=node('Spada'),trail=node('Scia della lama');
assert.ok(!node('Spada sinistra'),'T1 keeps one blade');
const st={x:1,y:0,z:-2,yaw:.4,speed:0,aimYaw:.4};
function draw(p=-1,slash=0){actor.update(dt,{...st,slash,slashProgress:p});actor.root.updateMatrixWorld(true)}
const V=()=>new T.Vector3(),a=V(),b=V(),v=V(),w=V();
function palm(s,off){v.set(0,-s*off,0).applyMatrix4(sword.matrixWorld);w.set(-s*.034,-.105,0).applyMatrix4(node(s===1?'handL':'handR').matrixWorld);return v.distanceTo(w)}
for(let i=0;i<40;i++)draw();
const hips0=node('hips').getWorldPosition(V()).y,foot0=node('footL').getWorldPosition(V()).y;
for(const m of [8,9,10]){
 const D=M.moves[m].duration;
 let top=0,footTop=0,away=0;
 for(let k=0;k<=Math.ceil(D/dt);k++){
  const p=Math.min(1,k*dt/D);draw(p,m);
  UTSword.pose(m,p,q);actor.getBladeWorld(a,b);
  const lift=M.lift(m,p);
  v.set(q.x+.19*q.dx,q.y+.19*q.dy+lift,q.z+.19*q.dz).applyMatrix4(actor.root.matrixWorld);
  assert.ok(v.distanceTo(a)<1e-5,'blade base with lift '+m+'/'+p);
  assert.ok(palm(-1,.072)<.002,'right palm '+m+'/'+p);
  if(m!==9)assert.ok(palm(1,.072)<.002,'left palm '+m+'/'+p);
  else away=Math.max(away,palm(1,.072));
  const [t0,t1]=M.moves[m].trail;assert.equal(trail.visible,p>t0&&p<t1);
  if(trail.visible){v.fromBufferAttribute(trail.geometry.attributes.position,4).applyMatrix4(trail.matrixWorld);assert.ok(v.distanceTo(b)<1e-5,'trail follows the leap')}
  top=Math.max(top,node('hips').getWorldPosition(v).y-hips0);
  footTop=Math.max(footTop,node('footL').getWorldPosition(v).y-foot0);
 }
 if(m===8){assert.ok(top>1.1&&top<1.35,'leap '+top);assert.ok(footTop>1,'feet leave the ground '+footTop)}
 else assert.ok(top<.15,'grounded '+m);
 if(m===9)assert.ok(away>.15,'free hand throws: '+away);
 for(let i=0;i<60;i++)draw(-1,m);
 assert.ok(Math.abs(node('hips').getWorldPosition(v).y-hips0)<.004&&palm(1,.072)<.002,'back to guard after '+m);
}
actor.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
actor.dispose();
console.log('OK · ninja T1: flying kick (leap 1.2 m, 3.2 m, iframes, cone), blade fan (cooldown 4 s), flurry (6/12 thrusts), gating, poses, rig');
