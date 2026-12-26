/* Abilità di Edo, Salo e Aaron, battute proprie e motivi personali (docs/BOSS_ED_EROI.md). */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const n of ['stages','satire-props','paper-fx','roster','reload-rig','arcade-fx','actor-data','worlds','parliament','damage-look','enemy-rigs',
 'sword-pose','sword-moves','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','sword-wave','combat','hero-stories'])
 require('../build_apk/assets/'+n+'.js');
const createActor=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})})};
 try{return createActor(...args)}finally{delete global.document}
};
const ok=s=>console.log('OK · '+s),A=UTAbilities,near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<=e,a+' ≠ '+b);
function scenario(hero,run,{level=7,sword=false,training=false}={}){
 const scene=new T.Scene(),world=ArcWorld.create(level<=3?'house':level<=6?'ship':'office',scene,{level});
 const player={...world.spawn,vy:0,vx:0,vz:0,speed:0,sword,hero,hp:100,maxHp:100},events=[];
 const game=ArcCombat.create({scene,world,mode:training?'training':'arcade',player,level,ambushSeed:18,effect(type,d){events.push({type,...d})}});
 const input={x:0,y:0,fire:false,roll:false,fury:false};
 const step=(n=1,dt=1/60)=>{for(let i=0;i<n;i++){
  player.hp=100;player.invulnerable=true;
  const m=game.movePlayer(dt,input,player.yaw||0);Object.assign(player,world.move(player,m.vx*dt,m.vz*dt,.28,true));player.vx=m.vx;player.vz=m.vz;
  world.update(dt,[player,...game.actors()]);game.update(dt)}};
 try{
  world.prepareRoutes?.();assert(game.prepareStage());player.invulnerable=true;
  for(let i=0;i<600&&!training&&game._npcs.filter(e=>e.hp>0&&!e.falling&&!(e.rising>0)).length<4;i++)step(4);
  const foes=game._npcs.filter(e=>e.hp>0&&!e.isBoss&&!e.falling&&!(e.rising>0)&&!e.elite);
  const put=(e,dx,dz)=>{e.p.x=player.x+dx;e.p.z=player.z+dz;e.p.y=player.y;e.path.length=0;e.swing=0;e.attackTimer=5};
  const hit=(e,power=10,zone='torso',src='ak')=>{const d=new T.Vector3(e.p.x-player.x,0,e.p.z-player.z).normalize(),b=e.hp;
   game._damage(e,power,{at:new T.Vector3(e.p.x,e.p.y+1.2,e.p.z),direction:d,normal:d.clone().negate(),zone,capsuleT:.5},src);return b-e.hp};
  const find=t=>events.filter(e=>e.type===t);
  run({scene,world,player,game,step,input,foes,put,hit,find,events});
 }finally{game.dispose();world.dispose()}
}

// ---- Catalogo
assert.deepEqual(A.LIST.slice(1).map(s=>s.id),['edo','salo','aaron']);
assert.equal(new Set(A.LIST.slice(1).flatMap(s=>[s.label,s.icon,s.name])).size,9);
ok('tre abilità con nome, icona e ricarica propri');

// ---- Edo: stordisce, respinge, accelera e fa più male da vicino
scenario('edo',({player,game,step,input,foes,put,hit,find})=>{
 const [a,b,c]=foes;put(a,0,2);put(b,1.5,0);
 const base=hit(a,4);near(base,4*game.damageFactor());
 const d0=Math.hypot(a.p.x-player.x,a.p.z-player.z);
 assert.equal(game.state().ability,1);assert.equal(game.state().furyGauge,1);
 input.fury=true;step();
 assert.equal(input.fury,false);assert.equal(find('ability').length,1);assert.equal(find('ability')[0].ability,1);
 assert(a.frozen>1.2&&b.frozen>1.2,'stordimento');
 near(hit(a,4),base*A.LIST[1].damage,1e-3);
 step(30);assert(Math.hypot(a.p.x-player.x,a.p.z-player.z)>d0+.4,'spinta');
 // Lontano dal raggio il bonus non vale.
 put(c||b,0,9);near(hit(c||b,4),base,1e-3);
 const s=game.state();assert(s.furyLeft>5&&s.furyLeft<6);assert(s.furyGauge<.1);
 near(game._skills.rate({skill:game._skill()}),A.LIST[1].rate);
 input.fury=true;step();assert.equal(find('ability').length,1,'in ricarica non parte');
 step(60*17);assert.equal(game.state().furyGauge,1);input.fury=true;step();assert.equal(find('ability').length,2);
});
ok('Urlo del Popolo');

// ---- Salo: il pacco attira anche chi ha l'armatura, poi la toglie ed esplode
scenario('salo',({player,world,game,step,input,foes,put,find})=>{
 assert.equal(game.state().ability,2);
 player.yaw=0;input.fury=true;step();
 const cast=find('ability')[0],at=cast.to;assert.equal(cast.ability,2);
 assert(Math.hypot(at.x-player.x,at.z-player.z)<=8.01);
 const heavy=foes[0],other=foes[1];
 heavy.heavy=true;heavy.guard=1;heavy.hp=heavy.maxHp=2000;
 for(const [e,d] of [[heavy,2.4],[other,-2]]){e.p.x=at.x+d*.6;e.p.z=at.z+d*.6;e.p.y=at.y;e.path.length=0}
 step(40);assert(heavy.greed>0&&other.greed>0,'attirati');assert(find('greed').some(e=>e.kind==='parcel'));
 const before=heavy.hp;step(110);
 assert.equal(heavy.guard,0);assert(before-heavy.hp>=200,'botto '+(before-heavy.hp));assert(other.hp<=0);
 assert(find('burst').length>=1);assert(!game._skills.packs.some(p=>p.on));
});
ok('Busta d’Appalto Truccata');

// ---- Aaron: due rotolate, arma carica, tre secondi di mira
scenario('aaron',({player,world,game,step,input,foes,put,hit,find})=>{
 assert.equal(game.state().ability,3);
 const [e]=foes;e.hp=e.maxHp=5000;put(e,0,3);
 const head=hit(e,5,'head'),body=hit(e,5);
 const mag=()=>game.state();
 for(let i=0;i<4;i++){game.fire({x:player.x,y:player.y+1.3,z:player.z},new T.Vector3(0,1,.01).normalize());step(20)}
 assert(mag().ammo<mag().capacity,'arma usata');
 const x=player.x,z=player.z;input.y=1;
 // Verso la direzione libera più lunga: la stanza di partenza ha pareti vicine.
 player.yaw=[0,1,2,3,4,5,6,7].map(i=>i*Math.PI/4).map(a=>{const p={x,y:player.y,z};for(let i=0;i<60;i++)Object.assign(p,world.move(p,Math.sin(a)*.12,Math.cos(a)*.12,.28,true));return [Math.hypot(p.x-x,p.z-z),a]}).sort((a,b)=>b[0]-a[0])[0][1];input.fury=true;
 let rolls=0,was=false,iframes=0;
 for(let i=0;i<60;i++){step();const r=game.state().rolling;if(r&&!was)rolls++;was=r&&game.state().rollProgress>0;if(player.invulnerable)iframes++;
  if(i===0)assert.equal(mag().ammo,mag().capacity,'ricarica istantanea')}
 input.y=0;assert.equal(find('ability').length,1);
 assert(Math.hypot(player.x-x,player.z-z)>3.4,'strada '+Math.hypot(player.x-x,player.z-z));assert(iframes>18);
 const s=game.state();assert(s.furyLeft>1.5&&s.furyLeft<=3,'mira '+s.furyLeft);
 put(e,0,3);e.hp=5000;near(hit(e,5,'head'),head*A.LIST[3].damage,1e-3);near(hit(e,5),body,1e-3);
 step(200);assert.equal(game.state().furyLeft,0);near(hit(e,5,'head'),head,1e-3);
});
ok('Scatto d’Inchiesta');

// ---- Cambio eroe: la ricarica resta; la spada non ha abilità
scenario('edo',({player,game,step,input,find})=>{
 input.fury=true;step(30);player.hero='salo';const g=game.state();assert.equal(g.ability,2);assert(g.furyGauge<.1,'il cambio non azzera');
 input.fury=true;step(2);assert.equal(find('ability').length,1);
});
scenario('skanderbeg',({game,step,input,find})=>{input.fury=true;step(3);assert.equal(game.state().ability,0);assert.equal(find('ability').length,0)},{sword:true});
ok('cambio in pausa e spada');

// ---- Battute: file, testo e traduzione; nessuna condivisa
{
 const R=UTRoster,root=path.join(__dirname,'../build_apk/assets'),seen=new Set();
 assert.deepEqual(Object.keys(R.heroLines),['salo','aaron']);
 for(const id in R.heroLines){assert.equal(R.heroLines[id].length,5);
  for(const l of R.heroLines[id]){assert(l.text&&l.caption&&!seen.has(l.text));seen.add(l.text);
   assert(fs.existsSync(path.join(root,l.file)));assert(R.speechSeconds[l.file]>.5)}}
 const json=JSON.parse(fs.readFileSync(path.join(__dirname,'../politician_roster.json'),'utf8'));
 assert.deepEqual(json.heroLines,R.heroLines);
 ok('battute di Salo e Aaron');
}

// ---- Motivi personali: 39 testi, un punto raggiungibile per livello, salvataggio
{
 const S=UTStories,store={};global.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}};
 const all=Object.values(S.TALES).flatMap(t=>t.lines);assert.equal(all.length,39);assert.equal(new Set(all).size,39);
 for(let level=1;level<=13;level++){
  const scene=new T.Scene(),world=ArcWorld.create(level<=3?'house':level<=6?'ship':level<=9?'office':'parliament',scene,{level}),spots=[];
  for(const hero of ['edo','salo','aaron']){
   const player={...world.spawn,hp:100},told=[],n=scene.children.length;
   const c=S.create({scene,world,player,hero,level,tell:(a,b)=>told.push([a,b])});assert(c,'L'+level+' '+hero);spots.push(c.at.x+'|'+c.at.z);
   assert(Math.abs(c.at.y-player.y)<30);
   if(Math.hypot(player.x-c.at.x,player.z-c.at.z)>2){c.update(.1);assert.equal(told.length,0)}
   player.x=c.at.x;player.y=c.at.y;player.z=c.at.z;c.update(.1);c.update(.1);
   assert.deepEqual(told,[[S.TALES[hero].lines[level-1],S.TALES[hero].title+' '+level+' / 13']]);
   c.dispose();assert.equal(scene.children.length,n);
  }
  world.dispose();
 }
 assert.equal(S.found('salo').length,13);assert.equal(S.create({scene:new T.Scene(),world:{allSpawns:[]},hero:'samurai',level:1}),null);
 ok('39 indizi nei 13 livelli');
}
