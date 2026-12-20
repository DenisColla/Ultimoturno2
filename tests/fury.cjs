/* Skanderbeg T3 (Furia dell'aquila): gauge (kills, heavy kills, passive),
 * activation, 8 s of whirlwind with 8 area ticks per second, dash only,
 * 12 s lock, locked frames, rig aura and red-gold trail; sword-fx pools
 * per quality and the per-frame cut budget. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const assets=path.resolve(__dirname,'../build_apk/assets');
global.window=global;
const T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['actor-data','roster','reload-rig','worlds','arcade-fx','damage-look','enemy-rigs',
 'sword-pose','sword-moves','skanderbeg','actors','sword-fx'])require(path.join(assets,name+'.js'));
const M=UTSwordMoves,A=M.ACT,dt=1/60,near=(a,b,e=1e-9)=>Math.abs(a-b)<e;

// ---- Constants and table.
assert.deepEqual([M.FURY_SECONDS,M.FURY_LOCK,M.FURY_TICK,M.FURY_RADIUS,M.FURY_DY,M.FURY_SPEED,M.FURY_TAKEN,M.FURY_KILLS,M.FURY_PASSIVE,M.GAIN_COMMON,M.GAIN_HEAVY],
 [8,12,.125,3.5,1.6,1.15,.5,8,.01,.06,.20]);
const turbine=M.moves[11];
assert.equal(turbine.name,'Turbine');assert.equal(turbine.tier,3);assert.equal(turbine.duration,.45);
assert.equal(turbine.area,3.5);assert.equal(turbine.reach,3.5);assert.ok(turbine.spin&&turbine.charged);assert.equal(turbine.damage,.5);
assert.ok(near(M.spinYaw(11,.5),-Math.PI)&&near(M.spinYaw(11,.25),-Math.PI/2)&&M.spinYaw(11,1)===0,'one full turn per loop');
const q={};for(let k=0;k<=400;k++){M.pose(11,k/400*.999,q);assert.ok(near(Math.hypot(q.dx,q.dy,q.dz),1)&&q.y>.8&&q.y<1.7)}
M.pose(11,.0005,q);const q2=M.pose(11,.9995,{});
assert.ok(Math.hypot(q.x-q2.x,q.y-q2.y,q.z-q2.z)<.01&&Math.hypot(q.dx-q2.dx,q.dz-q2.dz)<.01,'the whirlwind loops seamlessly');

function state(tier){const s=M.createState();s.tier=tier;return s}
function run(s,seconds,input={}){
 const acts=[];
 for(let n=Math.round(seconds/dt),i=0;i<n;i++)acts.push(M.chain(s,dt,input));
 return acts;
}
// ---- Gauge: kills (T3 only), heavy kills, passive 1%/s, cap 1.
let s=state(2);assert.equal(M.gain(s,false),0);assert.equal(M.gain(s,true),0);run(s,5);assert.equal(s.furyGauge,0);
s=state(3);
assert.ok(near(M.gain(s,false),.06)&&near(M.gain(s,true),.26));
for(let i=0;i<20;i++)M.gain(s,true);assert.equal(s.furyGauge,1);
s=state(3);run(s,10);assert.ok(near(s.furyGauge,.1,1e-6),'passive '+s.furyGauge);
// Not before the gauge is full; not below T3.
s=state(3);s.furyGauge=.99;assert.notEqual(M.chain(s,dt,{fury:true}),A.FURY);
s=state(2);s.furyGauge=1;assert.notEqual(M.chain(s,dt,{fury:true}),A.FURY);assert.equal(s.fury,0);
// ---- Activation and 8 s of whirlwind.
s=state(3);for(let i=0;i<17;i++)M.gain(s,false);M.gain(s,true);assert.equal(s.furyGauge,1);
assert.equal(M.chain(s,dt,{fury:true}),A.FURY);
assert.equal(s.fury,8);assert.equal(s.move,11);assert.equal(s.t,0);
let ticks=0,ends=0,frames=0,others=0;
const keys=[{tap:true},{held:true},{parry:true},{kunai:true},{fury:true},{}];
while(s.fury>0||frames===0){
 const a=M.chain(s,dt,keys[frames%keys.length]);frames++;
 if(a===A.FURY_TICK)ticks++;else if(a===A.FURY_END)ends++;
 else if(a!==A.NONE&&a!==A.END)others++;
 if(s.fury>0)assert.equal(s.move,11,'the whirlwind loops');
 assert.ok(frames<1000);
}
assert.equal(ends,1);assert.equal(others,0,'attack, parry, kunai and fury ignored');
assert.ok(Math.abs(frames*dt-8)<=dt,'fury lasts '+frames*dt);
assert.ok(ticks>=63&&ticks<=64,'8 ticks per second: '+ticks);
assert.equal(s.move,-1);assert.equal(s.furyGauge,0);assert.ok(near(s.furyLock,12));
// Lock: no gain, no passive, no restart for 12 s.
assert.equal(M.gain(s,true),0);run(s,6);assert.equal(s.furyGauge,0);
s.furyGauge=1;assert.notEqual(M.chain(s,dt,{fury:true}),A.FURY,'locked');
run(s,6);assert.equal(s.furyLock,0);assert.equal(M.chain(s,dt,{fury:true}),A.FURY,'ready again after 12 s');
// Dash allowed during the fury; the whirlwind resumes after it.
s=state(3);s.furyGauge=1;M.chain(s,dt,{fury:true});run(s,1);
assert.equal(M.chain(s,dt,{dash:true}),A.DASH);assert.equal(s.move,5);
let dashTicks=0;while(s.move===5){if(M.chain(s,dt,{})===A.FURY_TICK)dashTicks++}
assert.ok(dashTicks>0,'ticks continue through the dash');
M.chain(s,dt,{});assert.equal(s.move,11,'back to the whirlwind');
// Locked frames (roll, fall): the clock runs, ticks pause, the end still fires.
s=state(3);s.furyGauge=1;M.chain(s,dt,{fury:true});
let locked=run(s,2,{locked:true});
assert.ok(!locked.includes(A.FURY_TICK));assert.ok(near(s.fury,6,1e-9));
locked=run(s,6.2,{locked:true});assert.equal(locked.filter(a=>a===A.FURY_END).length,1);
assert.equal(s.fury,0);assert.ok(s.furyLock>11.7);
// A slow frame never gives more than two ticks of catch-up.
s=state(3);s.furyGauge=1;M.chain(s,dt,{fury:true});
let burst=0;for(let i=0;i<4;i++)if(M.chain(s,.5,{})===A.FURY_TICK)burst++;
assert.ok(burst<=4);
s=state(3);s.furyGauge=1;M.chain(s,dt,{fury:true});M.chain(s,.9,{});
assert.ok(s.tick<=2*M.FURY_TICK);

// ---- Rig: aura on, red-gold trail always visible, off afterwards.
const actor=ArcActors.create({sex:'Uomo',id:'skanderbeg',build:1,hair:0,skin:1,face:2,sword:true,scaleY:1.06,widthScale:1.07,tier:3});
actor.damageLook.prepare();
const node=n=>actor.root.getObjectByName(n),aura=node('Aura gemella'),aura2=node('Aura gemella sinistra'),trail=node('Scia della lama');
assert.ok(aura&&aura2&&trail&&node('Spada sinistra'));
const st={x:0,y:0,z:0,yaw:0,speed:0,aimYaw:0};
for(let i=0;i<30;i++)actor.update(dt,{...st,slashProgress:-1});
assert.ok(!aura.visible||aura.material.opacity<.01);
s=state(3);s.furyGauge=1;M.chain(s,dt,{fury:true});
for(let i=0;i<60;i++){M.chain(s,dt,{});actor.update(dt,{...st,slash:s.move,slashProgress:s.t,fury:s.fury})}
assert.ok(aura.visible&&aura.material.opacity>.2,'fury aura');
assert.ok(aura2.visible,'aura on both blades');
assert.ok(trail.visible,'trail always on during the fury');
assert.equal(trail.material.color.getHex(),0xff5a1e,'red-gold tone 3');
const c=aura.material.color;assert.ok(c.r===1&&c.b<.1&&c.g>.2&&c.g<.65);
while(s.fury>0){M.chain(s,dt,{});actor.update(dt,{...st,slash:s.move,slashProgress:s.t,fury:s.fury})}
for(let i=0;i<90;i++)actor.update(dt,{...st,slashProgress:-1,fury:0});
assert.ok(!aura.visible||aura.material.opacity<.01,'aura off after the fury');
assert.ok(!trail.visible);
actor.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
actor.dispose();

// ---- sword-fx: half pools per quality, budget of 3 cuts per frame.
global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})})};
const world={floorRevision:0,bloodFloor:()=>0,pushOut:()=>false,bloodDistance:(a,d,r)=>r};
for(const [quality,slots] of [[{},10],[{medium:true},8],[{low:true},6]]){
 global.UTQuality=quality;
 const scene=new T.Scene(),cuts=UTSwordFX.create(scene,world,{pool(){}});
 assert.equal(cuts.slots,slots,'slots '+JSON.stringify(quality));
 const group=scene.getObjectByName('Tagli · spada');
 assert.equal(group.children.filter(m=>m.name==='Sezione superiore').length,slots);
 assert.equal(cuts.budget,3);assert.equal(cuts.capacity(),3);
 cuts.dispose();
}
global.UTQuality={low:true};
const scene=new T.Scene(),cuts=UTSwordFX.create(scene,world,{pool(){}});
const zombie=global.ARCADE_BODIES?.zombies?.[0];
function body(i){
 const model=ArcActors.create(zombie||{archetypeId:1,build:1},true,1);
 model.damageLook.prepare();
 const e={p:{x:i,y:0,z:4},hp:0,id:i+1,scale:1,model,yaw:0};
 model.update(dt,{...e.p,yaw:0,speed:0});model.root.updateMatrixWorld(true);
 return e;
}
const at=new T.Vector3(),n=new T.Vector3(0,1,0),d=new T.Vector3(1,0,0);
const bodies=Array.from({length:5},(_,i)=>body(i));
let cut=0;
for(const e of bodies){at.set(e.p.x,1.1,e.p.z);if(cuts.hit(e,at,n,d,false,true,{charged:true,impulse:80}))cut++}
assert.equal(cut,3,'three cuts per frame');assert.equal(cuts.capacity(),0);
at.set(bodies[4].p.x,1.1,4);assert.ok(cuts.hit(bodies[4],at,n,d,false,true,{force:true}),'force skips the budget');
cuts.update(dt);assert.equal(cuts.capacity(),3,'budget resets each frame');
cuts.dispose();for(const e of bodies)e.model.dispose();
delete global.UTQuality;
console.log('OK · fury T3: gauge (kills, heavy, passive), 8 s whirlwind, 8 ticks/s, dash only, 12 s lock, locked frames, aura and red-gold trail, cut pools 10/8/6, budget 3');
