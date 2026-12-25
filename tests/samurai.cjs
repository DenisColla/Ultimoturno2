/* The Samurai (docs/SAMURAI.md): move kit and clock, rig (palms on the
 * grip, feet locked to the ground), impalements, delayed cuts,
 * slow motion, stick combos in the real combat loop, tiers,
 * shop, wardrobe, co-op ranges and no THREE allocation in the steady loop.
 * node tests/samurai.cjs */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const assets=path.resolve(__dirname,'../build_apk/assets');
global.window=globalThis;
const T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
const disk=new Map();
global.localStorage={getItem:k=>disk.has(k)?disk.get(k):null,setItem(k,v){disk.set(k,String(v))},removeItem(k){disk.delete(k)}};
for(const name of ['roster','reload-rig','arcade-fx','actor-data','worlds','damage-look','enemy-rigs','upgrades','wardrobe',
 'sword-pose','samurai-data','samurai-moves','sword-moves','samurai','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','sword-wave','combat'])
 require(path.join(assets,name+'.js'));
const createActor=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})})};
 try{return createActor(...args)}finally{delete global.document}
};
const M=UTSwordMoves,S=UTSamuraiMoves,dt=1/60;
const source=fs.readFileSync(path.join(assets,'main.js'),'utf8');
const heroes=vm.runInNewContext(source.slice(source.indexOf('const HEROES = ['),source.indexOf('const clamp = (v,lo,hi)'))+';HEROES;');
const hero=heroes.find(h=>h.id==='samurai');
assert(hero.sword&&hero.style===1&&hero.price===7000000);

// ---- Kit and clock.
assert.equal(M.moves.length,24);assert.equal(M.count,12,'Skanderbeg keeps his twelve moves');
assert.deepEqual(M.kit(1),{SLASH:12,IAIDO:16,COUNTER:17,KUNAI:18,FLYKICK:19,FLURRY:20,TURBINE:21,leapTier:2});
assert.equal(M.kit(0).IAIDO,M.IAIDO);
for(let i=12;i<24;i++){
 const out={},prev={};
 if(i!==21)assert(Math.abs(M.duration(i,2)/M.duration(i,0)-(i===23?.90:.78))<1e-9);
 for(const f of [M.pose,M.offhand]){
  let step=0;
  for(let k=0;k<=600;k++){
   f(i,Math.min(.99999,k/600),out);
   assert(Math.abs(Math.hypot(out.dx,out.dy,out.dz)-1)<1e-6);
   assert(Math.hypot(out.x,out.z)<.95&&out.y>.8&&out.y<1.75,'grip within reach, move '+i);
   if(k)step=Math.max(step,Math.hypot(out.x-prev.x,out.y-prev.y,out.z-prev.z));
   Object.assign(prev,out);
  }
  assert(step<.06,'no jump in move '+i+': '+step);
 }
}
// Real body mechanics: no somersault, no turntable; the only whole turns are
// the stepped Kaiten and the storm. Nobody jumps higher than a man in armour.
assert.equal(M.flip,undefined);
for(let i=12;i<21;i++){
 const b=new Float64Array(8);
 for(let k=0;k<=200;k++){M.body(i,k/200,b);assert(Math.abs(b[0])<1.3,'pelvis turned away in move '+i+': '+b[0]);assert(M.lift(i,k/200)<=.63)}
}
{const b=new Float64Array(8);let last=0,peak=0;
 for(let k=1;k<=400;k++){M.body(23,k/400*.9999,b);const yaw=b[0]+M.spinYaw(23,k/400*.9999);peak=Math.max(peak,Math.abs(yaw-last)*400/M.duration(23,0));last=yaw}
 assert(Math.abs(Math.abs(last)-2*Math.PI)<.05,'Kaiten goes all the way round '+last);assert(peak<16,'pelvis speed rad/s '+peak)}

// ---- Rig: palms on the grips through every move, planted feet, dispose.
for(const tier of [0,1,3]){
 const actor=ArcActors.create({...hero,tier},false),v=new T.Vector3(),w=new T.Vector3(),q=new T.Quaternion(),inv=new T.Quaternion();
 const find=n=>actor.root.getObjectByName(n),sword=find('Spada'),sword2=find('Spada sinistra');
 assert.equal(!!sword2,tier>=1);assert(find('Armatura del Samurai').isSkinnedMesh&&!find('cloth').visible);
 assert(!find('Elmo di Skanderbeg')&&!find('Mantello dei Castriota'));
 const state={x:0,y:0,z:0,yaw:0,speed:0,slash:12,slashProgress:-1,charge:-1};
 let triangles=0;
 actor.root.traverseVisible(m=>{if(m.isMesh)triangles+=(m.geometry.index?.count||0)/3});
 assert(triangles<30000,'light model '+triangles);
 const last=tier===3?21:tier===1?18:17;
 for(let i=12;i<24;i++){
  if(i>last&&i<22)continue;
  const d=M.duration(i,tier);
  for(let k=0;k<30;k++)actor.update(dt,{...state,slashProgress:-1});
  for(let t=0;t<1;t+=dt/d){
   actor.update(dt,{...state,slash:i,slashProgress:t});actor.root.updateMatrixWorld(true);
   for(const [hand,blade] of tier?[['handR',sword],['handL',sword2]]:[['handR',sword],['handL',sword]]){
    if(i===16&&hand==='handL'&&t<.85)continue; // the left hand leaves the scabbard first
    // Distance of the wrist from the axis of the grip.
    find(hand).getWorldPosition(v);blade.getWorldPosition(w);v.sub(w);blade.getWorldQuaternion(q);v.applyQuaternion(inv.copy(q).invert());
    const off=Math.hypot(v.x,v.z);
    assert(off<.115&&Math.abs(v.y)<.19,`palm off the grip: tier ${tier} move ${i} t ${t.toFixed(2)} ${hand} ${off.toFixed(3)} ${v.y.toFixed(3)}`);
   }
   if(!M.lift(i,t))for(const s of ['footL','footR']){const y=find(s).getWorldPosition(v).y;assert(y>.02&&y<.55,`foot ${s} move ${i} t ${t.toFixed(2)} y ${y}`)}
  }
 }
 actor.dispose();
}

// ---- Combat, in the loop of main.js.
function scenario(run,stats){
 const scene=new T.Scene(),world=ArcWorld.create('empty',scene);
 const player={...world.spawn,vy:0,vx:0,vz:0,speed:0,sword:true,swordStyle:1};
 if(stats)player.stats=stats;
 const events=[];
 const game=ArcCombat.create({scene,world,mode:'training',player,level:1,ambushSeed:18,effect:(type,d)=>{
  if(/^sword|^kill$|^kunai$|^banner$/.test(type))events.push({type,id:d.targetId,...d,at:null})}});
 const input={x:0,y:0,fire:false,swordTap:false,roll:false,parry:false,dash:false,kunai:false,fury:false,sprint:false},dir=new T.Vector3();
 function frame(yaw=0){
  const m=game.movePlayer(dt,input,yaw);
  world.update(dt,[player,...game.actors()]);
  const next=world.move(player,m.vx*dt,m.vz*dt,.28,true);
  player.vx=(next.x-player.x)/dt;player.vz=(next.z-player.z)/dt;player.speed=Math.hypot(player.vx,player.vz);
  player.x=next.x;player.z=next.z;player.y=next.y;
  const attack=input.fire||input.swordTap;input.swordTap=false;
  if(!m.rolling&&attack&&game.canFire()){dir.set(Math.sin(yaw),0,Math.cos(yaw));game.fire(player,dir)}
  game.update(dt);
 }
 const ticks=n=>{for(let i=0;i<n;i++)frame()},of=type=>events.filter(e=>e.type===type),usable=e=>e.hp>0&&!e.isExtra;
 function enemies(n){
  while(game._npcs.filter(usable).length<n){assert(game.addEnemies());ticks(80)}
  return game._npcs.filter(usable).slice(0,n);
 }
 function place(e,x,z){
  e.p.x=player.x+x;e.p.y=player.y;e.p.z=player.z+z;e.path=[];e.yaw=Math.atan2(-x,-z);e.speedFactor=0;e.navTimer=5;e.attackTimer=50;e.swing=0;e.impulse=0;
 }
 function reset(){
  for(const e of game._npcs)if(e.hp>0){e.heavy=false;place(e,30+e.id,30)}
  Object.assign(player,world.spawn,{vx:0,vz:0,hp:player.maxHp});
  Object.assign(input,{x:0,y:0,fire:false,swordTap:false,roll:false,parry:false,dash:false,kunai:false,fury:false});
  for(let i=0;i<110;i++)frame();
  assert.equal(game.slashProgress,-1);events.length=0;
 }
 const until=(f,n=200)=>{for(let i=0;i<n;i++){if(f())return true;frame()}return false};
 try{world.prepareRoutes?.();assert(game.prepareStage());run({world,game,player,input,frame,ticks,of,events,enemies,place,reset,until})}
 finally{game.dispose();world.dispose()}
}

scenario(({game,player,input,frame,ticks,of,events,enemies,place,reset,until})=>{
 assert.equal(game.swordStyle,1);assert.equal(game.state().swordStyle,1);ticks(10);
 // Four different strokes, then again; never the shock wave.
 for(let i=0;i<5;i++){
  input.swordTap=true;frame();
  assert.equal(game.slash,12+i%4);
  const chain=M.moves[game.slash].chain;assert(until(()=>game.slashProgress<0||game.slashProgress>=chain));
 }
 assert.equal(of('swordWave').length,0);reset();

 // Kesagiri cuts a common body in two.
 const [a,b,c]=enemies(3);
 place(a,0,1.3);input.swordTap=true;frame();const first=game.slash;ticks(70);
 assert(a.hp<=0&&of('swordHit').some(h=>h.id===a.id&&h.killed),'stroke '+first+' kills');reset();

 // Tsuki: run through, held alive on the steel, dead when it is torn out.
 const thrust=()=>{game._moves().combo=2;input.swordTap=true;frame();assert.equal(game.slash,14)};
 place(b,.1,1.9);place(c,2.8,.4);thrust();
 assert(until(()=>of('swordImpale').length>0));
 assert(b.hp>0&&of('swordImpale')[0].phase==='in'&&of('swordImpale')[0].held);
 ticks(8);
 assert(b.hp>0&&b.frozen>0,'held on the blade');
 assert(Math.abs(Math.hypot(b.p.x-player.x,b.p.z-player.z)-1.12)<.25,'pulled to the hilt');
 until(()=>b.hp<=0);
 assert(b.hp<=0&&b.gibbed===of("swordHit").some(h=>h.id===b.id&&h.split)&&b.hop===0,'comes off the blade '+[b.hp,b.gibbed,b.hop]);assert(c.hp===c.maxHp,'beside the thrust');
 assert(of('swordHit').filter(h=>h.id===b.id).every(h=>h.impale));
 reset();

 // A roll breaks the thrust: the body still comes off the blade, dead.
 const [d]=enemies(1);
 place(d,0,1.6);thrust();until(()=>of('swordImpale').length>0);ticks(2);
 assert(d.hp>0);input.roll=true;frame();ticks(3);assert(d.hp<=0,'released by the roll');reset();

 // A heavy body takes the thrust once and is never pinned.
 const [h]=enemies(1);
 h.heavy=true;h.hp=h.maxHp=2000;place(h,0,1.7);thrust();ticks(80);
 assert(h.hp>0&&!(h.frozen>0));assert.equal(Math.round(h.maxHp-h.hp),Math.round(122*M.moves[14].damage));reset();

 // Charged iai: 7 m through the crowd.
 const [e1,e2]=enemies(2);
 const z=player.z;input.fire=true;until(()=>game.swordCharge>=1);assert.equal(game.swordCharge,1);
 place(e1,.4,3);place(e2,-.9,5.4);const z0=player.z;input.fire=false;frame();assert.equal(game.slash,16);ticks(75);
 assert(Math.abs(player.z-z0-7)<.05,'iai run '+(player.z-z0));assert(e1.hp<=0&&e2.hp<=0);reset();

 // Third tap with the stick: back, right, left (no tier: a single thrust).
 for(const [x,y,move] of [[0,-1,22],[1,0,23],[-1,0,17],[0,1,14],[0,0,14]]){
  game._moves().combo=2;Object.assign(input,{x,y,swordTap:true});frame();
  assert.equal(game.slash,move,'stick '+[x,y]);input.x=input.y=0;until(()=>game.slashProgress<0);reset();
 }
 // The retreating cut reaches its victim before the leap back.
 const [r1]=enemies(1);place(r1,0,1.7);const back=player.z;
 game._moves().combo=2;Object.assign(input,{y:-1,swordTap:true});frame();input.y=0;until(()=>game.slashProgress<0);
 assert(r1.hp<=0,'cut while retreating');assert(Math.abs(back-player.z-3.4)<.1,'leap back '+(back-player.z));reset();
 // A pause starts the combo again.
 game._moves().combo=2;ticks(70);input.swordTap=true;frame();assert.equal(game.slash,12);until(()=>game.slashProgress<0);reset();

 // Delayed cut and slow motion.
 const [s1]=enemies(1);place(s1,0,1.3);game._film(99,99,1);game._moves().combo=0;input.swordTap=true;frame();until(()=>s1.hp<=0);
 let hit=of('swordHit').find(h=>h.id===s1.id&&h.killed);assert(hit.split&&hit.still>=.7&&hit.still<=1.1);
 assert(!game.slow.active&&game.stepSlow(dt)===1);reset();
 const [s2]=enemies(1);place(s2,0,1.3);game._film(1,99,0);input.swordTap=true;frame();until(()=>s2.hp<=0);
 assert(game.slow.active);let slowest=1,real=0;while(game.slow.active){slowest=Math.min(slowest,game.stepSlow(dt));real+=dt}
 assert(slowest<.3&&real>2.5&&real<3.2);reset();
 // One impalement in 4 to 6 is slowed, and then the body is torn in two.
 const [s3]=enemies(1);place(s3,0,1.7);game._film(99,1,0);thrust();until(()=>s3.hp<=0);
 assert(game.slow.active);while(game.slow.active)game.stepSlow(dt);
 assert(of('swordHit').some(h=>h.id===s3.id&&h.impale&&h.split),'torn in two');reset();
 // Over many kills about one body in four stays up.
 game._film(1e9,1e9,0);let stood=0,total=0; // not while the blade burns: fire has its own death
 for(let i=0;i<40;i++){const [e]=enemies(1);place(e,0,1.3);e.hp=1;game._moves().combo=i%2;input.swordTap=true;frame();until(()=>e.hp<=0,60);
  const k=of('swordHit').find(h=>h.id===e.id&&h.killed);if(k&&!k.flaming){total++;if(k.still>0)stood++}until(()=>game.slashProgress<0);events.length=0}
 assert(total>=20&&stood>=total/5&&stood<=total/2.5,'delayed cuts '+stood+' of '+total);reset();

 // Without tiers the special buttons do nothing.
 input.kunai=true;frame();assert.equal(game.slashProgress,-1);input.fury=true;frame();assert.equal(game.slashProgress,-1);

 // In-game change of hero: same weapon, other moves.
 assert(game.setSword(true,0));input.swordTap=true;frame();assert(game.slash<4);until(()=>game.slashProgress<0);
 assert(game.setSword(true,1));input.swordTap=true;frame();assert(game.slash>=12);
});

scenario(({game,player,input,frame,ticks,of,enemies,place,reset,until})=>{
 ticks(10);assert.equal(game.swordTier,3);
 // Futatsu-zuki: up to three bodies, lifted, no thrown blades.
 const [a,b,c]=enemies(3);place(a,0,2.2);place(b,.5,2.4);place(c,-.5,2.5);
 input.kunai=true;frame();assert.equal(game.slash,18);
 until(()=>of('swordImpale').length>=3,60);assert.equal(of('swordImpale').length,3);
 let up=0;until(()=>{up=Math.max(up,a.hop);return a.hp<=0});
 assert(up>.3,'lifted '+up);assert([a,b,c].every(e=>e.hp<=0&&e.hop===0));
 assert.equal(of('kunai').length,0);assert(game.state().kunaiCooldown>0);
 until(()=>game.slashProgress<0);input.kunai=true;frame();assert.equal(game.slashProgress,-1,'cooldown');reset();
 // Dash + attack: falcon dive. Parry + attack: sixteen cuts.
 const [d]=enemies(1);
 input.dash=true;frame();ticks(4);input.swordTap=true;frame();assert.equal(game.slash,19);
 place(d,0,5);until(()=>of('swordLand').length>0);assert.equal(of('swordLand').length,1);until(()=>game.slashProgress<0);reset();
 input.parry=true;frame();ticks(Math.ceil(.25/dt));input.swordTap=true;frame();assert.equal(game.slash,20);
 const [e]=enemies(1);e.heavy=true;e.hp=e.maxHp=1e5;place(e,0,1.9);until(()=>game.slashProgress<0);
 assert.equal(of('swordHit').filter(h=>h.id===e.id).length,16,'sixteen contacts');reset();
 // Storm of blades: 8 s, looping, area ticks out to 3.7 m.
 game._moves().furyGauge=1;const [f]=enemies(1);place(f,2.6,-2.4);input.fury=true;frame();
 assert.equal(game.slash,21);assert(of('banner').some(x=>/TEMPESTA/.test(x.text)));ticks(30);assert(f.hp<=0,'behind and beside');
 // Steady loop without THREE allocations.
 let made=0;const V=T.Vector3,Q=T.Matrix4;
 class Vc extends V{constructor(...a){super(...a);made++}}
 class Mc extends Q{constructor(...a){super(...a);made++}}
 T.Vector3=Vc;T.Matrix4=Mc;ticks(60);T.Vector3=V;T.Matrix4=Q;assert.equal(made,0,'allocations in the loop');
 until(()=>of('swordFury').some(x=>x.phase==='end'),60*9);assert(of('swordFury').some(x=>x.phase==='end'));
},{dmg:1.8,hp:1.5,spd:1.12,maxHp:150,tier:3});

// ---- Shop: the wallet keeps Skanderbeg's old format; tiers and looks.
const E=ArcEconomy,U=UTUpgrades,W=UTWardrobe;
E.setPoints(30e6);
assert.equal(U.buyTier('samurai').reason,'Acquista prima il Samurai.');
assert(E.buyHero('samurai',7e6).ok&&E.ownsHero('samurai')&&!E.ownsHero('skanderbeg'));
assert.deepEqual(JSON.parse(disk.get('turno.lek')),{hero:'samurai',balance:23e6});
assert(E.buyHero('samurai',7e6).ok);assert.equal(E.points,23e6,'charged once');
assert(E.buyHero('skanderbeg',7e6).ok);
assert.deepEqual(JSON.parse(disk.get('turno.lek')),{hero:'skanderbeg',samurai:true,balance:16e6});
assert(!E.buyHero('nessuno',7e6).ok);
assert.equal(U.buyTier('samurai').tier,1);assert.equal(U.levels('samurai').tier,1);assert.equal(U.levels('skanderbeg').tier,0);
assert.equal(U.tierNames('samurai').length,3);assert(U.validKit('samurai',[3,0,0,0])&&!U.validKit('samurai',[1,1,0,0]));
assert.equal(U.stats('samurai',0).maxHp,115);
E.setPoints(20e6);assert(W.buy('samurai','armor',2).ok&&W.set('samurai','armor',2).ok);
const dressed=W.compose(hero,W.look('samurai'));assert.equal(dressed.armorFinish,2);assert.equal(dressed.bladeColor,0);
assert(!W.valid('samurai',[0,0,0,0]));

// ---- Co-op ranges.
for(const n of ['coop-replica','coop-game'])require(path.join(assets,n+'.js'));
const pose=(slash,t=.5)=>[0,0,0,0,0,0,100,-1,0,6,0,0,0,0,0,slash,t,0,-1,0,0];
const ok=(i,tier,style)=>UTCoopGame.poseValid(pose(i),45,tier,style);
for(let i=12;i<18;i++)assert(ok(i,0,1)&&!ok(i,3,0));
assert(!ok(18,0,1)&&ok(18,1,1)&&!ok(19,1,1)&&ok(20,2,1)&&!ok(21,2,1)&&ok(21,3,1)&&ok(22,0,1)&&ok(23,0,1)&&!ok(24,3,1)&&!ok(22,3,0));
assert(ok(5,0,1)&&ok(6,0,1)&&!ok(4,3,1)&&!ok(11,3,1)&&ok(11,3,0));

// ---- Two phones: every packet accepted, both screens show the same moves.
for(const [a,b,tier] of [[hero,hero,3],[heroes[0],hero,1],[heroes[3],hero,2],[hero,heroes[0],0]]){
 const looks=[{...a,tier:a.sword?tier:0},{...b,tier:b.sword?tier:0}],copy=o=>JSON.parse(JSON.stringify(o));
 let leader,guest,frames=0;
 const make=(host,mine,mate)=>{
  const scene=new T.Scene(),world=ArcWorld.create('house',scene),t=mine.tier|0,events=[];
  const p={...world.spawn,yaw:0,vx:0,vy:0,vz:0,speed:0,sword:!!mine.sword,swordStyle:mine.style|0,heroBonus:mine.bonus,stats:mine.sword?U.stats(mine.id,0,U.fromKit(mine.id,[t,0,0,0])):undefined};
  const link={sendInput(r){assert(leader.game.input(copy(r)));return true},
   sendFrame(f){assert(guest.game.frame(copy(f)),'frame refused, move '+f.a[15]+' '+f.b[15]);frames++;return true}};
  const game=UTCoopGame.create({host,scene,player:p,world,level:2,mateLook:mate,seed:42,link,mateKit:mate.sword?[2,mate.tier,0,0,0,W.look(mate.id)]:null,
   effect(type,v={}){events.push({type,partner:v.partner,slash:v.slash,phase:v.phase})}});
  assert(game.prepareStage());return {game,p,world,events};
 };
 leader=make(true,looks[0],looks[1]);guest=make(false,looks[1],looks[0]);
 try{
  assert.equal(guest.game.swordStyle,b.style|0);assert.equal(guest.game.mateSwordStyle,a.sword?a.style|0:0);
  assert.equal(leader.game.mateSwordStyle,b.sword?b.style|0:0);
  leader.p.invulnerable=leader.game.partner.invulnerable=true;
  const seen=new Set(),far=new T.Vector3(0,1,6);
  const kun=tier>0&&b.sword;
  for(let i=0;i<(kun?420:330);i++){
   const c={x:0,y:0,fire:false,swordTap:!!b.sword&&i%6===0&&i<300,kunai:kun&&i>=390&&i%4===0};
   guest.game.guestStep(dt,c,0,0,far);
   leader.world.update(dt,[leader.p,leader.game.partner,...leader.game.actors()]);
   leader.game.hostStep(dt,0,0);
   if(a.sword&&i%50===0)leader.game.fire(leader.p,new T.Vector3(0,0,1));
   leader.game.update(dt);
   if(guest.game.slashProgress>=0)seen.add(guest.game.slash);
   if(guest.game.mateSlashProgress>=0)seen.add('m'+guest.game.mateSlash);
  }
  assert(frames>50);
  if(b.id==='samurai')for(const m of [12,13,14,15].concat(kun?[18]:[]))assert(seen.has(m),'guest sees his move '+m+' of '+[...seen]);
  if(a.id==='samurai')assert([...seen].some(m=>/^m1[2-5]$/.test(m)),'guest sees the host');
  if(a.sword&&a.id!=='samurai')assert([...seen].some(m=>/^m[0-3]$/.test(m)));
 }finally{leader.game.dispose();guest.game.dispose();leader.world.dispose();guest.world.dispose()}
}
console.log('OK · Samurai: kit, poses, rig T0/T1/T3, stick combos, delayed cuts, slow motion, impalements, iai, tiers, storm, shop, wardrobe, co-op ranges, two phones');
