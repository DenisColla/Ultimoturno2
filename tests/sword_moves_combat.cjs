/* Samurai moves in the real combat loop (docs §5). Every tick mirrors
 * main.js: movePlayer with the UI controls, world.move with its velocity,
 * the legacy fire() path, then combat.update. Covers the combo buffer, the
 * Iaido charge and release with charged halves, the dash with invulnerability
 * and path cuts, perfect/simple parries against real claws, the spinning
 * counter, heavy bodies, the per-frame cut budget with ragdoll fallback,
 * roll cancels and no THREE allocation in the steady loop. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const assets=path.resolve(__dirname,'../build_apk/assets');
global.window=globalThis;
const T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
global.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
for(const name of ['roster','reload-rig','arcade-fx','actor-data','worlds','damage-look','enemy-rigs',
 'sword-pose','sword-moves','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','sword-wave','combat'])
 require(path.join(assets,name+'.js'));
const createActor=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
 })})};
 try{return createActor(...args)}finally{delete global.document}
};
const M=UTSwordMoves,dt=1/60,near=(a,b,eps=1e-6,msg)=>assert(Math.abs(a-b)<=eps,(msg||'')+' '+a+' != '+b);

function scenario(kind,run,stats){
 const scene=new T.Scene(),world=ArcWorld.create(kind,scene);
 const player={...world.spawn,vy:0,vx:0,vz:0,speed:0,sword:true};
 if(stats)player.stats=stats;
 const events=[];let time=0;
 const game=ArcCombat.create({scene,world,mode:'training',player,level:1,ambushSeed:18,
  effect(type,d){
   if(type==='swordHit')events.push({type,time,id:d.targetId,killed:d.killed,split:d.split,charged:d.charged,impulse:d.impulse,wave:d.wave});
   else if(type==='swordSwing')events.push({type,time,slash:d.slash,move:d.move,charged:d.charged});
   else if(type==='swordCharge')events.push({type,time,phase:d.phase,charge:d.charge});
   else if(type==='swordParry')events.push({type,time,perfect:d.perfect,id:d.targetId});
   else if(type==='hurt')events.push({type,time,amount:d.amount});
   else if(type==='swing')events.push({type,time});
   else if(type==='kill')events.push({type,time,id:d.targetId,ragdoll:d.ragdoll});
   // 2.0: tier moves (docs/V2_0.md §2b).
   else if(type==='kunai')events.push({type,time,count:d.count,spread:d.spread});
   else if(type==='swordFury')events.push({type,time,phase:d.phase,lock:d.lock});
   else if(type==='swordLand')events.push({type,time,radius:d.radius});
   if(type==='swordHit'){const h=events.at(-1);h.fury=!!d.fury;h.kunai=!!d.kunai}
   else if(type==='swordSwing'){const s=events.at(-1);s.tier=d.tier;s.fury=!!d.fury;s.loop=!!d.loop}
  }});
 const input={x:0,y:0,fire:false,swordTap:false,roll:false,parry:false,dash:false,sprint:false};
 const dir=new T.Vector3();
 // One main.js tick (main.js:1423-1475) for the local swordsman.
 function frame(yaw=0){
  time+=dt;
  const m=game.movePlayer(dt,input,yaw);
  world.update(dt,[player,...game.actors()]);
  const next=world.move(player,m.vx*dt,m.vz*dt,.28,true);
  player.vx=(next.x-player.x)/dt;player.vz=(next.z-player.z)/dt;player.speed=Math.hypot(player.vx,player.vz);
  player.x=next.x;player.z=next.z;player.y=next.y;
  const attack=input.fire||input.swordTap;input.swordTap=false;
  if(!m.rolling&&attack&&game.canFire()){dir.set(Math.sin(yaw),0,Math.cos(yaw));game.fire(player,dir)}
  game.update(dt);
 }
 const ticks=(n,yaw)=>{for(let i=0;i<n;i++)frame(yaw)};
 const of=type=>events.filter(e=>e.type===type);
 const usable=e=>e.hp>0&&!e.isExtra;
 function enemies(n){
  while(game._npcs.filter(usable).length<n){assert(game.addEnemies());ticks(80)}
  return game._npcs.filter(usable).slice(0,n);
 }
 // Park an enemy at (x, z) from the player: still, facing him, not attacking.
 function place(e,x,z,attack=false){
  e.p.x=player.x+x;e.p.y=player.y;e.p.z=player.z+z;
  e.path=[];e.yaw=Math.atan2(-x,-z);e.speedFactor=0;e.navTimer=5;e.attackTimer=attack?0:50;e.swing=0;e.impulse=0;
 }
 function reset(){
  // Heavy test bodies go back to ordinary ones (training holds 6 at most).
  for(const e of game._npcs)if(e.hp>0){e.heavy=false;place(e,30+e.id,30)}
  Object.assign(player,world.spawn,{vx:0,vz:0,hp:player.maxHp});
  Object.assign(input,{x:0,y:0,fire:false,swordTap:false,roll:false,parry:false,dash:false,kunai:false,fury:false});
  ticks(110);
  assert.equal(game.slashProgress,-1);assert.equal(game.swordCharge,-1);
  events.length=0;
 }
 try{
  world.prepareRoutes?.();assert(game.prepareStage());
  run({world,game,player,input,frame,ticks,of,events,enemies,place,reset,now:()=>time});
 }finally{game.dispose();world.dispose()}
}

scenario('empty',({game,player,input,frame,ticks,of,events,enemies,place,reset,now})=>{
 assert.equal(game.weapon,'sword');assert.equal(game.swordCharge,-1);assert.equal(game.swordAura,0);
 ticks(10);

 // ---- Combo with buffer. A tap between ticks starts at once; a tap .18 s
 // before the chain window is queued and fires as it opens (t=.72).
 input.swordTap=true;frame();
 assert.equal(game.slash,0);assert(game.slashProgress>=0);
 const first=of('swordSwing')[0].time;
 ticks(Math.round((.72*.82-.18)/dt)-1);input.swordTap=true;
 for(let i=0;i<40&&game.slash===0;i++)frame();
 assert.equal(game.slash,1);
 near(of('swordSwing')[1].time-first,.72*.82,dt+1e-9,'buffered stroke');
 // A tap during the wind-up (beyond the buffer) is dropped.
 ticks(6);input.swordTap=true;ticks(60);
 assert.deepEqual(of('swordSwing').map(e=>e.slash),[0,1]);
 // Inside the window: immediate, and the fourth stroke is still the wave.
 for(let i=0;i<2;i++){input.swordTap=true;frame();ticks(Math.ceil(.75*.82/dt))}
 assert.deepEqual(of('swordSwing').map(e=>e.slash),[0,1,2,3]);
 reset();

 // ---- Iaido: a hold charges (no stroke on press), the release dashes 2.5-6 m
 // with a wide charged cut; normal bodies split and fly, heavy ones take 122×3.
 const [a,b,heavy]=enemies(3);
 heavy.heavy=true;heavy.hp=heavy.maxHp=2000;
 const x0=player.x,z0=player.z;
 input.fire=true;frame();
 assert.equal(game.slashProgress,-1,'a held press waits for the release');
 assert(!game.canFire(),'fire() must not steal a held press');
 ticks(Math.round(.45/dt));
 assert.deepEqual(of('swordCharge').map(e=>e.phase),['start']);
 assert(game.swordCharge>0&&game.swordCharge<.2);
 // Charging is a slow, planted walk.
 input.y=1;ticks(20);assert(player.speed<1.3,'charging walk '+player.speed);input.y=0;ticks(10);
 ticks(Math.round(.5/dt));
 assert.equal(game.swordCharge,1);assert.deepEqual(of('swordCharge').map(e=>e.phase),['start','full']);
 assert.equal(game.state().swordCharge,1);
 const zIaido=player.z;
 place(a,.4,3.2);place(b,-1.1,4.6);place(heavy,.2,5.6);
 input.fire=false;frame();
 assert.equal(game.slash,M.IAIDO);
 const release=of('swordSwing').at(-1);assert(release.charged&&release.slash===4);
 assert.equal(of('swordCharge').at(-1).phase,'release');near(of('swordCharge').at(-1).charge,1);
 ticks(Math.ceil(.75/dt));
 near(player.z-zIaido,6,.02,'full Iaido run');near(player.x,x0,.02);
 const iaidoHits=of('swordHit');
 assert.deepEqual(new Set(iaidoHits.map(h=>h.id)),new Set([a.id,b.id,heavy.id]));
 assert(iaidoHits.every(h=>h.charged&&Math.abs(h.impulse-1)<1e-9));
 assert(iaidoHits.filter(h=>h.id!==heavy.id).every(h=>h.killed&&h.split),'charged cut splits normal bodies');
 assert.equal(heavy.maxHp-heavy.hp,M.heavyDamage(M.IAIDO,false),'heavy body takes 122 × 3');
 assert(heavy.hp>0);
 reset();

 // A weak charge still runs at least 2.5 m.
 input.fire=true;ticks(Math.round(.42/dt));const zWeak=player.z;input.fire=false;frame();
 assert.equal(game.slash,M.IAIDO);ticks(50);
 assert(player.z-zWeak>2.5&&player.z-zWeak<2.8,'weak Iaido '+(player.z-zWeak));
 reset();

 // ---- Roll cancels a charge: no Iaido on the later release.
 input.fire=true;ticks(Math.round(.7/dt));assert(game.swordCharge>=0);
 input.roll=true;input.y=-1;frame();assert.equal(game.swordCharge,-1);
 assert.equal(of('swordCharge').at(-1).phase,'cancel');
 ticks(30);input.fire=false;input.y=0;ticks(30);
 assert(!of('swordSwing').length,'released after a roll');
 reset();

 // ---- Dash: 6 m along the stick in .22 s, invulnerable, cuts everyone on
 // the path (normal damage), 1.6 s cooldown.
 const [c,d,e2,brute]=enemies(4);
 brute.heavy=true;brute.hp=brute.maxHp=1000;
 const xd=player.x,zd=player.z;
 // Stick to the right of the view (yaw 0) is world -X.
 place(c,-2,.3);place(d,-4.2,-.6);place(e2,-1,4);place(brute,-5.5,.4);
 input.x=1;input.dash=true;frame();input.x=0;
 assert.equal(game.slash,M.DASH);assert(player.invulnerable,'dash iframes');
 ticks(Math.ceil(.22/dt)-1);
 near(player.x-xd,-6,.05,'dash run');near(player.z,zd,.02);
 ticks(20);assert(!player.invulnerable);
 const dashHits=of('swordHit');
 assert.deepEqual(new Set(dashHits.map(h=>h.id)),new Set([c.id,d.id,brute.id]),'path cut');
 assert(e2.hp===e2.maxHp,'off the path');
 assert.equal(brute.maxHp-brute.hp,M.heavyDamage(M.DASH,false),'dash is a normal hit');
 assert(dashHits.every(h=>!h.charged));
 assert(game.state().dashCooldown>0);
 input.dash=true;frame();assert.equal(game.slashProgress,-1,'dash on cooldown');
 ticks(Math.ceil(1.6/dt));input.dash=true;frame();assert.equal(game.slash,M.DASH);assert(game.slashProgress>=0);
 assert.equal(of('swordSwing').filter(e=>e.slash===M.DASH).length,2);
 reset();

 // ---- Parry against a real claw. The claw lands STRIKE·swingTime after
 // the swing starts (training: .55×.62 s).
 const strike=.55*.62;
 const [z,z2,back]=enemies(3);
 function claw(lead){
  place(z,0,.95,true);
  let started=-1;
  for(let i=0;i<120&&started<0;i++){frame();if(of('swing').length)started=now()}
  assert(started>=0,'zombie swings');
  const wait=Math.round((strike-lead)/dt)-1;
  ticks(Math.max(0,wait));
  if(lead!==null){input.parry=true}
  for(let i=0;i<40&&!of('hurt').length&&!of('swordParry').length;i++)frame();
 }
 // No parry: full claw.
 claw(null);
 assert.equal(of('hurt').length,1);const full=of('hurt')[0].amount;assert(full>=10);
 reset();
 // Late parry (.34 s in the guard): a quarter of the damage.
 claw(.34);
 assert.equal(of('swordParry').length,1);assert(!of('swordParry')[0].perfect);
 assert.equal(of('hurt')[0].amount,Math.round(full*M.parryFactor));
 assert(!game.state().counterReady);
 reset();
 // Perfect parry (.12 s): no damage, the zombie reels, the counter opens.
 const hp=player.hp;
 claw(.12);
 assert.equal(of('swordParry').length,1);assert(of('swordParry')[0].perfect);
 assert.equal(of('swordParry')[0].id,z.id);
 assert.equal(player.hp,hp);assert(!of('hurt').length);
 assert.equal(z.swing,0);assert(z.attackTimer>=1);assert(z.hitTime>0);
 assert(game.state().counterReady);
 // ---- Counter: the next press spins 360° (2.4 m), a charged cut that also
 // reaches behind; heavy bodies take 122 × 2.5.
 back.heavy=true;back.hp=back.maxHp=1000;
 place(z,.3,1.4);place(z2,1.6,-.4);place(back,-.2,-1.9);
 input.swordTap=true;frame();
 assert.equal(game.slash,M.COUNTER);assert(of('swordSwing').at(-1).charged);
 assert(!game.state().counterReady);
 ticks(Math.ceil(.85/dt));
 const spin=of('swordHit');
 assert.deepEqual(new Set(spin.map(h=>h.id)),new Set([z.id,z2.id,back.id]),'spin reaches all round');
 assert(spin.every(h=>h.charged));
 assert(spin.filter(h=>h.id!==back.id).every(h=>h.killed&&h.split));
 assert.equal(back.maxHp-back.hp,Math.round(M.heavyDamage(M.COUNTER,false)));
 reset();
 // The counter window closes after .8 s: then a tap is a plain stroke.
 const [w]=enemies(1);
 const zw=w;
 place(zw,0,.95,true);
 let swung=false;for(let i=0;i<120&&!swung;i++){frame();swung=of('swing').length>0}
 ticks(Math.round((strike-.1)/dt));input.parry=true;
 for(let i=0;i<40&&!of('swordParry').length;i++)frame();
 assert(of('swordParry')[0].perfect);place(zw,10,10);
 ticks(Math.ceil(.85/dt));assert(!game.state().counterReady);
 ticks(10);input.swordTap=true;frame();assert.notEqual(game.slash,M.COUNTER);
 reset();

 // ---- Budget: at most 3 new cuts per frame; the rest fall as ragdolls.
 const line=enemies(6);
 line.forEach((e,i)=>place(e,-.9-.32*i,.15+.02*i));
 input.dash=true;input.x=1;frame();input.x=0;ticks(30);
 const kills=of('kill').filter(k=>line.some(e=>e.id===k.id));
 assert.equal(kills.length,6);
 const byFrame=new Map();
 for(const h of of('swordHit'))if(h.split)byFrame.set(h.time,(byFrame.get(h.time)||0)+1);
 assert([...byFrame.values()].every(n=>n<=3),'cuts per frame '+[...byFrame.values()]);
 assert(kills.some(k=>k.ragdoll),'over budget falls back to the ragdoll');
 reset();

 // ---- No THREE allocation in the steady loop: charge, release, dash, parry.
 const names=['Vector3','Vector2','Quaternion','Matrix4','Matrix3','Euler','Color','Box3','Sphere','Ray','Raycaster'];
 const saved=names.map(n=>T[n]);let count=0;
 names.forEach((n,i)=>{T[n]=class extends saved[i]{constructor(...v){super(...v);count++}}});
 try{
  input.fire=true;ticks(80);input.fire=false;ticks(50);
  input.dash=true;ticks(40);input.parry=true;ticks(60);
  input.swordTap=true;ticks(60);
 }finally{names.forEach((n,i)=>{T[n]=saved[i]})}
 assert.equal(count,0,'THREE objects built in the loop');
});

// Walls: the dash slides along them and never cuts through cover.
scenario('house',({world,game,player,input,frame,ticks,of,enemies,place})=>{
 const [a]=enemies(1);
 Object.assign(player,{x:-10,z:-7.65});
 place(a,0,1.3);
 assert(!world.clearLine({...player,y:1.1},{...a.p,y:1.1}),'Villa wall in between');
 const z0=player.z;
 input.dash=true;frame();ticks(40);
 assert.equal(a.hp,a.maxHp,'no cut through the wall');
 assert(Math.abs(player.z-z0)<1.3,'the wall stops the dash '+(player.z-z0));
 assert(world.clearLine({x:-10,y:1.1,z:-7.65},{x:player.x,y:1.1,z:player.z}),'still on the near side');
});

// Stroke 0 on a small grid of spots: which ones does it cut (tier 1 vs tier 2)?
const TWIN_SPOTS=[[-.8,.4],[.4,.4],[.8,.8],[1.2,1.2],[.4,1.2],[0,1.6],[-.4,1.2]],twinHits={1:[],2:[]};
function strokeGrid(tier,{input,frame,ticks,of,enemies,place,reset}){
 for(const [x,z] of TWIN_SPOTS){
  const [e]=enemies(1);reset();place(e,x,z);
  input.swordTap=true;frame();ticks(Math.ceil(M.duration(0,tier)/dt)+2);
  twinHits[tier].push(of('swordHit').some(h=>h.id===e.id));
 }
 reset();
}
// ---- 2.0 (docs/V2_0.md §2b): Skanderbeg's tiers in the real combat loop.
// T1: flying kick (dash → attack), blade fan (kunai, 4 s cooldown), flurry (parry → attack).
scenario('empty',({game,player,input,frame,ticks,of,events,enemies,place,reset})=>{
 const stats=player.stats;
 // Tier 0: the new inputs do nothing.
 stats.tier=0;input.kunai=true;ticks(40);
 assert(!of('swordSwing').some(s=>s.slash===M.KUNAI)&&!of('kunai').length,'kunai without T1');
 stats.tier=1;reset();
 assert.equal(game.swordTier,1);assert.equal(game.state().swordTier,1);

 // Flying kick: dash, then attack within the dash → 3.2 m leap and a downward cut.
 const [a]=enemies(1);place(a,30,30);
 input.dash=true;frame();ticks(6);
 const z0=player.z;place(a,0,3.9);
 input.swordTap=true;frame();
 assert.equal(game.slash,M.FLYKICK,'dash + attack = flying kick');
 assert.equal(of('swordSwing').at(-1).slash,M.FLYKICK);
 ticks(Math.ceil(M.moves[M.FLYKICK].duration/dt)+2);
 near(player.z-z0,3.2,.06,'flying kick run');
 assert(of('swordHit').some(h=>h.id===a.id&&h.killed),'flying kick cut');
 assert.equal(of('swordLand').length,1);near(of('swordLand')[0].radius,2.2);
 reset();

 // Blade fan: 5 blades on 50°, a common struck at 8 m dies with a cut; 4 s cooldown.
 const [b]=enemies(1);place(b,0,8);
 input.kunai=true;frame();
 assert.equal(game.slash,M.KUNAI);
 ticks(Math.ceil(.32*M.moves[M.KUNAI].duration/dt)+1);
 assert.equal(of('kunai').length,1);assert.equal(of('kunai')[0].count,5);
 near(of('kunai')[0].spread,50*Math.PI/180,1e-6);
 ticks(40);
 assert(of('swordHit').some(h=>h.id===b.id&&h.kunai&&h.killed),'kunai kill');
 assert(game.state().kunaiCooldown>3&&game.state().kunaiCooldown<4);
 input.kunai=true;ticks(30);
 assert.equal(of('kunai').length,1,'cooldown 4 s');
 ticks(Math.ceil(3.6/dt));
 input.kunai=true;ticks(40);
 assert.equal(of('kunai').length,2,'blade fan after the cooldown');
 reset();

 // Flurry: attack during the parry after the perfect window → stabs, each one hits the heavy body.
 const [h]=enemies(1);h.heavy=true;h.hp=h.maxHp=5000;place(h,0,1.7);
 input.parry=true;frame();ticks(Math.ceil(.235/dt));
 input.swordTap=true;frame();
 assert.equal(game.slash,M.FLURRY,'parry + attack = flurry');
 ticks(Math.ceil(M.moves[M.FLURRY].duration/dt)+4);
 const stabs=of('swordHit').filter(e=>e.id===h.id).length;
 assert(stabs>=4&&stabs<=6,'flurry stabs on the heavy body: '+stabs);
 near(5000-h.hp,stabs*M.heavyDamage(M.FLURRY,false),1e-6,'flurry ×0.7 per stab');
 reset();
},{tier:1,dmg:1,hp:1,spd:1,maxHp:100});

// T2: twin blades. Strokes 0-3 last ×0.9, the fan throws 8 blades on 70°, the second blade cuts too.
scenario('empty',h=>{
 const {game,input,frame,ticks,of,reset}=h;
 assert.equal(game.swordTier,2);
 input.swordTap=true;frame();const p1=game.slashProgress;frame();
 near(game.slashProgress-p1,dt/M.duration(0,2),1e-9,'stroke 0 ×0.9');
 near(M.duration(0,2),M.moves[0].duration*.9,1e-12);
 reset();
 input.kunai=true;ticks(40);
 assert.equal(of('kunai').at(-1).count,8);near(of('kunai').at(-1).spread,70*Math.PI/180,1e-6);
 reset();
 strokeGrid(2,h);
},{tier:2,dmg:1.5,hp:1,spd:1,maxHp:100});
// The off-hand blade (mirrored, t-.12) cuts where the single blade does not, and loses nothing.
scenario('empty',h=>strokeGrid(1,h),{tier:1,dmg:1,hp:1,spd:1,maxHp:100});
assert(TWIN_SPOTS.some((s,i)=>twinHits[2][i]&&!twinHits[1][i]),'second blade adds no cut: '+JSON.stringify(twinHits));
assert(TWIN_SPOTS.every((s,i)=>twinHits[2][i]||!twinHits[1][i]),'twin blades lose a cut: '+JSON.stringify(twinHits));

// T3: Eagle fury. Full gauge + Fury → 8 s whirlwind, a tick every 0.125 s kills commons
// within 3.5 m (≤3 new cuts per frame), heavies take 122·0.5·dmg per tick; then 12 s lock.
scenario('empty',({game,player,input,frame,ticks,of,events,enemies,place,reset})=>{
 const mv=game._moves();
 assert.equal(game.swordTier,3);assert.equal(game.fury,0);
 // Without a full gauge the button does nothing.
 input.fury=true;ticks(10);assert(!of('swordFury').length);
 // Gauge: +0.06 per common kill.
 const [k]=enemies(1);place(k,0,1.2);mv.furyGauge=0;
 input.swordTap=true;ticks(50);
 assert(k.hp<=0);assert(mv.furyGauge>=.06&&mv.furyGauge<.1,'gauge '+mv.furyGauge);
 reset();
 const ring=enemies(5),[heavy]=enemies(6).filter(e=>!ring.includes(e));
 ring.forEach((e,i)=>{const a=i/5*Math.PI*2;place(e,Math.sin(a)*2.2,Math.cos(a)*2.2)});
 heavy.heavy=true;heavy.hp=heavy.maxHp=9000;place(heavy,3,0);
 const far=enemies(6).find(e=>e!==heavy&&!ring.includes(e));
 const claw=()=>{const hp=player.hp;game._strike(heavy);const lost=hp-player.hp;player.hp=player.maxHp;return lost};
 const clawRaw=claw();assert(clawRaw>0);ticks(25);
 mv.furyGauge=1;input.fury=true;frame();
 assert.deepEqual(of('swordFury').map(e=>e.phase),['start']);
 assert.equal(claw(),Math.max(1,Math.round(clawRaw*M.furyTaken)),'fury halves the damage taken');
 assert.equal(game.fury,1);assert.equal(game.state().fury,true);assert.equal(game.slash,M.TURBINE);
 ticks(Math.ceil(.2/dt));
 assert(ring.every(e=>e.hp<=0),'commons within 3.5 m die on the first tick');
 assert(of('swordHit').filter(h=>ring.some(e=>e.id===h.id)).every(h=>h.fury));
 const byFrame=new Map();
 for(const h of of('swordHit'))if(h.split)byFrame.set(h.time,(byFrame.get(h.time)||0)+1);
 assert([...byFrame.values()].every(n=>n<=3),'cuts per frame '+[...byFrame.values()]);
 const heavyHits=of('swordHit').filter(h=>h.id===heavy.id).length;
 assert(heavyHits>=1);
 near(9000-heavy.hp,heavyHits*122*.5*1.8,1e-6,'heavy per tick 122·0.5·dmg');
 // Moving during the fury: the whirlwind keeps looping (one swing event per turn).
 input.y=1;ticks(Math.ceil(2/dt));input.y=0;
 assert(of('swordSwing').filter(s=>s.loop&&s.fury).length>=3,'whirlwind loop');
 // Other inputs are ignored; the end comes after 8 s with a 12 s lock.
 input.kunai=true;ticks(5);assert(!of('kunai').length);
 for(let i=0;i<9/dt&&of('swordFury').length<2;i++)frame();
 assert.deepEqual(of('swordFury').map(e=>e.phase),['start','end']);
 near(of('swordFury')[1].time-of('swordFury')[0].time,M.furySeconds,2*dt);
 assert.equal(game.fury,0);assert.equal(mv.furyGauge,0);assert(mv.furyLock>11.9);
 ticks(60);assert.equal(mv.furyGauge,0,'no charge during the lock');
 mv.furyGauge=1;input.fury=true;ticks(5);assert.equal(of('swordFury').length,2,'locked');
 if(far)assert(far.hp>0||far.p.x>20,'far bodies untouched');
 reset();

 // No THREE allocation while the fury spins and the kunai fly.
 const names=['Vector3','Vector2','Quaternion','Matrix4','Matrix3','Euler','Color','Box3','Sphere','Ray','Raycaster'];
 const saved=names.map(n=>T[n]);let count=0;
 mv.furyLock=0;mv.furyGauge=1;
 const bodies=enemies(4);bodies.forEach((e,i)=>place(e,i-1.5,2));
 names.forEach((n,i)=>{T[n]=class extends saved[i]{constructor(...v){super(...v);count++}}});
 try{input.fury=true;ticks(90);input.dash=true;ticks(60)}
 finally{names.forEach((n,i)=>{T[n]=saved[i]})}
 assert.equal(count,0,'THREE objects built in the fury loop');
},{tier:3,dmg:1.8,hp:1.3,spd:1.15,maxHp:130});

console.log('OK sword moves in combat · buffer, Iaido charge/run/halves, dash iframes/path/cooldown, parry perfect/simple, counter spin, heavy ×3/×2.5, cut budget, walls, no allocations · 2.0 T1 flying kick/kunai/flurry, T2 twin blade ×0.9, T3 fury ticks/cuts/lock, no allocations');
