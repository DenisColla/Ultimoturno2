'use strict';
// Economia e co-op della Fase 6: obiettivi satirici, stelle, Lek pieni in due, Brindisi, caveau, ripresa del settore.
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const n of ['stages','satire-props','paper-fx','roster','reload-rig','arcade-fx','actor-data','worlds','parliament','damage-look','enemy-rigs',
 'sword-pose','sword-moves','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','sword-wave','combat','coop-replica'])
 require('../build_apk/assets/'+n+'.js');
const createActor=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})})};
 try{return createActor(...args)}finally{delete global.document}
};
const kindOf=l=>l<=3?'house':l<=6?'ship':l<=9?'office':'parliament',ok=s=>console.log('OK · '+s);

function scenario(level,run,{sword=false,coop=false}={}){
 const scene=new T.Scene(),world=ArcWorld.create(kindOf(level),scene,{level});
 const player={...world.spawn,vy:0,vx:0,vz:0,speed:0,sword,hp:100,maxHp:100},partner=coop?{...player,x:player.x+.6}:null,events=[];
 let game;
 const watch=[];
 game=ArcCombat.create({scene,world,mode:coop?'coop':'arcade',player,partner,level,ambushSeed:18,
  effect(type,d){events.push({type,...d});for(const w of watch)w(type,d)}});
 const step=(n=1,dt=1/60)=>{for(let i=0;i<n;i++){world.update(dt,[player,...(partner?[partner]:[]),...game.actors()]);game.update(dt)}};
 try{
  world.prepareRoutes?.();assert(game.prepareStage());player.invulnerable=true;if(partner)partner.invulnerable=true;
  // Solo i corpi che la prova chiama: gli ingressi normali restano fermi lontano.
  const call=(kind,x,z)=>{let e=null;for(let i=0;i<40&&!(e=game._spawnExtra(kind));i++)step(6);assert(e,'nessun corpo per '+kind);
   Object.assign(e.p,{x,y:player.y,z});e.falling=null;e.rising=0;e.attackTimer=9;e.path.length=0;return e};
  const free=(dx,dz)=>({x:player.x+dx,z:player.z+dz});
  const find=t=>events.filter(e=>e.type===t);
  run({scene,world,player,partner,game,step,call,free,find,events,watch});
 }finally{game.dispose();world.dispose()}
}
const contact=(e,zone='torso',from)=>{const d=new T.Vector3(e.p.x-from.x,0,e.p.z-from.z).normalize();
 return {at:new T.Vector3(e.p.x,e.p.y+1.1,e.p.z),direction:d,normal:d.clone().negate(),zone,capsuleT:.5}};
const LEK=UTCombatEconomy.LEK,TEAM=UTTeam;

// ---- 1. Conti puri
assert.equal(TEAM.starLek(0,3),3*TEAM.STAR_LEK);assert.equal(TEAM.starLek(2,3),TEAM.STAR_LEK);
assert.equal(TEAM.starLek(3,3),TEAM.PERFECT_LEK);assert.equal(TEAM.starLek(3,2),0);assert.equal(TEAM.starLek(9,-4),0);
{
 const U=(require('../build_apk/assets/upgrades.js'),UTUpgrades);
 // Il muro di fine Fase 5 era 404,1 milioni: tutti gli eroi, le lame e l'eroe da 7 milioni, senza guardaroba.
 const sum=a=>a.reduce((x,y)=>x+y,0),old=sum([1000,2000,3500,5500,8000]),oldTier=sum([8000,16000,30000]);
 const cut=1-sum(U.PRICES)/old,cutTier=1-sum(U.TIER_PRICES)/oldTier;
 assert(cut>=.6&&cut<=.65,'eroi '+cut);assert(cutTier>=.6&&cutTier<=.65,'lame '+cutTier);
}
ok('stelle, premi e taglio dei prezzi fra 60 e 65%');

// ---- 2. Ogni obiettivo è raggiungibile nel suo livello e paga una volta sola
for(let level=1;level<=13;level++)scenario(level,({world,game,step,find})=>{
 const goal=TEAM.GOALS[level-1],props=world._props.filter(p=>goal.kinds.includes(p.satire)&&!p.destroyed);
 assert(props.length>=goal.n,'livello '+level+': '+props.length+'/'+goal.n);
 assert.equal(game.state().sideNote,goal.label+' 0/'+goal.n);
 let i=0;
 for(;i<props.length&&!game.team.goalDone;i++){if(!props[i].destroyed)world.hitProp(props[i].id,9999);step()}
 assert(game.team.goalDone,'livello '+level);assert.equal(game.state().sideNote,'');
 for(;i<props.length;i++)if(!props[i].destroyed)world.hitProp(props[i].id,9999);
 step(3);assert.equal(find('team').filter(e=>e.phase==='goal').length,1);
});
ok('i 13 obiettivi satirici si completano e pagano una volta');

// ---- 3. In due: valore pieno, Brindisi, caveau
scenario(2,({world,player,partner,game,step,call,find})=>{
 const vault=world._props.find(p=>p.satire==='safe');assert(vault);assert(vault.locked);
 const hp=vault.hp;world.hitProp(vault.id,9999);assert.equal(vault.hp,hp,'nessun colpo apre il caveau');
 // Fermi vicini: prima il tempo di attesa, poi il Brindisi.
 Object.assign(partner,{x:player.x+.8,y:player.y,z:player.z});player.hp=50;
 step(60*7);assert.equal(find('team').length,0,'non subito');
 step(60*3);assert.equal(find('team').filter(e=>e.phase==='toast').length,1);
 assert(player.hp>=60);assert.equal(game.team.damage(),TEAM.TOAST.damage);assert.equal(game.team.taken(),TEAM.TOAST.taken);
 assert(game.state().toast>0&&game.partnerState().toast>0);
 step(60*13);assert.equal(game.team.damage(),1);assert.equal(game.team.taken(),1);
 assert.equal(find('team').filter(e=>e.phase==='toast').length,1,'poi riposa');
 // Uno solo non basta; insieme si apre e paga entrambi.
 const b=vault.bounds,cx=(b.x1+b.x2)/2,cz=(b.z1+b.z2)/2,home={x:player.x,y:player.y,z:player.z};
 Object.assign(player,{x:cx+1,y:b.y1,z:cz});step(60*4);assert(vault.locked);assert.match(game.state().sideNote,/serve anche il compagno/);
 const before=game.state().earned,mate=game.state().mateEarned;
 Object.assign(partner,{x:cx-1,y:b.y1,z:cz});step(60*2);assert(vault.locked);assert.match(game.state().sideNote,/Caveau a due chiavi · \d+%/);
 step(80);assert(!vault.locked&&vault.destroyed);
 assert(game.state().earned-before>=TEAM.VAULT_LEK&&game.state().mateEarned-mate>=TEAM.VAULT_LEK);
 assert.equal(game.state().pairs,2);assert(game.state().toast===0);
 assert.equal(ArcCombat.coopLek({earned:0,won:true,pairs:2}),TEAM.WIN_LEK+2*TEAM.PAIR_LEK);
},{coop:true});
ok('Brindisi di Rakia e caveau a due chiavi');

// ---- 4. Una uccisione vale da soli quanto in due
{
 const value=coop=>{let v=0;scenario(1,({player,game,step,call,find})=>{
  const e=call('',player.x+3,player.z+3);
  game._damage(e,9999,contact(e,'torso',player),'pistol');
  // Da soli il valore viaggia nella mazzetta, in due si somma subito.
  v=coop?game.state().earned:find('kill').at(-1).points;
 },{coop});return v};
 const solo=value(false),two=value(true);
 assert(solo>0);assert.equal(two,solo);
 ok('uccisione: '+two/LEK+' Lek, da soli e in due');
}

// ---- 5. Ripresa del settore dopo una caduta definitiva
scenario(2,({world,player,partner,game,step})=>{
 const mark={stage:1,kills:0,host:3,mate:2,pairs:0};
 assert(game.resumeAt(mark));assert.equal(game.stage,1);assert(!game.resumeAt(mark),'una volta sola');
 const s=game.state();assert(s.kills>0);assert.equal(s.kills,game.sectorMark().kills);
 assert.equal(world.sectorAt(player),world.sectorAt(partner));
 step(30);assert(player.hp>0);
 assert.equal(game.sectorMark().host+game.sectorMark().mate,s.kills);
},{coop:true});
scenario(2,({game})=>{for(const bad of [null,{},{stage:0},{stage:99},{stage:1.5}])assert(!game.resumeAt(bad))},{coop:true});
ok('settore ripreso con uccisioni, missioni e posizioni coerenti');
console.log('Prove di squadra superate');
