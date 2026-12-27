/* Short blades (docs/PERSONAGGI.md): hunting knife, pair of knives and sai in
 * the hands of both sword heroes. Moves 24-27, rig, kills and wounds in the
 * real combat loop, and nothing changed for the long swords.
 * node tests/knives.cjs */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const assets=path.resolve(__dirname,'../build_apk/assets');
global.window=globalThis;
const T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
const disk=new Map();
global.localStorage={getItem:k=>disk.has(k)?disk.get(k):null,setItem(k,v){disk.set(k,String(v))},removeItem(k){disk.delete(k)}};
for(const name of ['roster','reload-rig','arcade-fx','actor-data','worlds','damage-look','enemy-rigs','upgrades','wardrobe',
 'sword-pose','samurai-data','samurai-moves','knife-moves','knives','sword-moves','samurai','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','sword-wave','combat'])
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

const knight=heroes.find(h=>h.id==='skanderbeg'),K=UTKnifeMoves;
assert.equal(M.total,28);assert.equal(M.kit(0,0).SLASH,0);assert.equal(M.kit(1,0).SLASH,12);
for(const style of [0,1])for(const arm of [1,2,3])assert.equal(M.kit(style,arm).SLASH,24);
// Hands: continuous, within reach, blades apart in the paired strokes.
const a={},b={},p={},near=(x,y)=>{let m=9;for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){const u=-.08+i*.0235,v=-.08+j*.0235;
 m=Math.min(m,Math.hypot(x.x+u*x.dx-y.x-v*y.dx,x.y+u*x.dy-y.y-v*y.dy,x.z+u*x.dz-y.z-v*y.dz))}return m};
for(let i=12;i<28;i++)for(const f of [M.knifeMain,M.knifeOff]){
 let step=0;for(let k=0;k<=600;k++){f(i,Math.min(.99999,k/600),a);assert(Math.abs(Math.hypot(a.dx,a.dy,a.dz)-1)<1e-6);assert(Math.hypot(a.x,a.z)<.96&&a.y>.74&&a.y<1.78,`reach ${i} ${k} ${a.x} ${a.y} ${a.z}`);
  if(k)step=Math.max(step,Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z));Object.assign(p,a)}
 assert(step<.06,'no jump '+i+' '+step);if(i===21)continue;f(i,-1,p);f(i,.99999,a);assert(Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)<.01,'closes in the guard '+i);
}
for(let i=24;i<28;i++)for(let k=0;k<100;k++){M.knifeMain(i,k/100,a);M.knifeOff(i,k/100,b);const d=near(a,b);assert(d>.045,`blades apart ${i} ${k} ${d}`)}
// Rig of both heroes: the palms stay on the short grips.
for(const base of [knight,hero])for(const arm of [1,2,3]){
 const actor=ArcActors.create(UTWardrobe.compose({...base,tier:0},base===hero?[0,0,arm]:[0,0,0,0,arm]),false),v=new T.Vector3(),w=new T.Vector3(),q=new T.Quaternion();
 const find=n=>actor.root.getObjectByName(n),sword=find('Spada'),left=find('Spada sinistra');
 assert(find(arm===3?'Sai':'Coltello da caccia'),'blade built');assert(!find('Lama')&&!find('Katana'));
 assert.equal(left.children.some(c=>c.isMesh&&c.visible&&/Sai|Coltello/.test(c.name)),arm>1,'the single knife leaves the other hand free');
 const state={x:0,y:0,z:0,yaw:0,speed:0,slash:24,slashProgress:-1,charge:-1};
 for(const i of [24,25,26,27,16,17,18,6]){
  for(let k=0;k<30;k++)actor.update(dt,state);
  const d=M.duration(i,0);
  for(let t=0;t<1;t+=dt/d){actor.update(dt,{...state,slash:i,slashProgress:t});actor.root.updateMatrixWorld(true);
   for(const [hand,blade] of [['handR',sword],['handL',left]]){find(hand).getWorldPosition(v);blade.getWorldPosition(w);v.sub(w);v.applyQuaternion(blade.getWorldQuaternion(q).invert());
    assert(Math.hypot(v.x,v.z)<.12&&Math.abs(v.y)<.19,`palm ${base.id} ${arm} ${i} ${t.toFixed(2)} ${hand} ${v.x} ${v.y} ${v.z}`)}}
 }
 actor.dispose();
}
// ---- Combat, in the loop of main.js.
function scenario(style,arm,run,stats){
 const scene=new T.Scene(),world=ArcWorld.create('empty',scene);
 const player={...world.spawn,vy:0,vx:0,vz:0,speed:0,sword:true,swordStyle:style,swordArm:arm};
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
 try{world.prepareRoutes?.();assert(game.prepareStage());run({scene,world,game,player,input,frame,ticks,of,events,enemies,place,reset,until})}
 finally{game.dispose();world.dispose()}
}
for(const style of [0,1])for(const arm of [1,2,3])scenario(style,arm,({scene,game,input,frame,ticks,of,events,enemies,place,reset})=>{
 const seen=new Set(),crowd=enemies(4);reset();
 for(let n=0;n<4;n++){
  const e=crowd[n];place(e,0,1.35);
  // The combo goes on while the pause is short.
  input.swordTap=true;frame();assert.equal(game.slash,24+n,'combo '+n);seen.add(game.slash);
  ticks(Math.ceil(M.duration(24+n,0)/dt*.8));
  assert(e.hp<=0,`move ${24+n} of arm ${arm} kills at 1.35 m`);
  const hits=of('swordHit').filter(h=>h.id===e.id);assert(hits.length);
  if(!hits.at(-1).split){assert(e.model.damageLook.markCount>0,'open wound');assert(e.model.damageLook.holes.some(h=>h.x>0&&h.y>1.5),'a gash, not a stain')}
  while(game.slashProgress>=0)frame();
 }
 assert.equal(seen.size,4);reset();
 const [far]=enemies(1);place(far,0,3.6);input.swordTap=true;frame();ticks(50);assert(far.hp>0,'a knife does not reach like a sword');reset();
});
console.log('Passed the short blades: 4 strokes, 3 arms, both heroes.');
