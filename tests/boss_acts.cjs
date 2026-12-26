/* Boss in tre atti (docs/BOSS_ED_EROI.md): soglie, finestre di vulnerabilità, valigette rispedite,
 * podi e schermi, Scudo di Immunità dell'Emiciclo e stessa costruzione sul telefono dell'ospite. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const n of ['stages','satire-props','paper-fx','roster','reload-rig','arcade-fx','actor-data','worlds','parliament','damage-look','enemy-rigs',
 'sword-pose','sword-moves','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','sword-wave','combat'])
 require('../build_apk/assets/'+n+'.js');
const createActor=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})})};
 try{return createActor(...args)}finally{delete global.document}
};
const S=UTBossStage,R=S.RULES,kindOf=l=>l<=3?'house':l<=6?'ship':l<=9?'office':'parliament',ok=s=>console.log('OK · '+s);

function scenario(level,run,{sword=false}={}){
 const scene=new T.Scene(),world=ArcWorld.create(kindOf(level),scene,{level});
 const player={...world.spawn,vy:0,vx:0,vz:0,speed:0,sword,hp:100,maxHp:100},events=[];
 const game=ArcCombat.create({scene,world,mode:'arcade',player,level,ambushSeed:18,effect(type,d){events.push({type,...d})}});
 const step=(n=1,dt=1/60)=>{for(let i=0;i<n;i++){world.update(dt,[player,...game.actors()]);game.update(dt)}};
 try{
  world.prepareRoutes?.();assert(game.prepareStage());player.invulnerable=true;
  for(let i=0;i<200&&!game._enterBoss();i++)step(6);
  const [boss,rival]=game._bosses;assert(boss.entered);
  for(let i=0;i<400&&(boss.falling||rival?.falling);i++)step();
  const find=t=>events.filter(e=>e.type===t);
  const hit=(e,power,zone='torso',src='ak',opts)=>{const d=new T.Vector3(e.p.x-player.x,0,e.p.z-player.z).normalize();
   game._damage(e,power,{at:new T.Vector3(e.p.x,e.p.y+1.4,e.p.z),direction:d,normal:d.clone().negate(),zone,capsuleT:.5},src,opts)};
  const amps=()=>world._props.filter(p=>(p.satire==='podium'||p.satire==='propaganda')&&!p.destroyed);
  const terminals=()=>world._props.filter(p=>p.satire==='terminal'&&!p.destroyed);
  const smash=p=>{const b=p.bounds;world.hitProp(p.id,9999,{x:(b.x1+b.x2)/2,y:b.y1+.6,z:b.z2+2})};
  // Avanza finché il boss non ha finestre aperte.
  const settle=()=>{for(let i=0;i<900&&(boss.encounter.exposed>0||rival?.encounter.exposed>0);i++)step()};
  run({scene,world,player,game,step,boss,rival,events,find,hit,amps,terminals,smash,settle});
 }finally{game.dispose();world.dispose()}
}

// ---- Dati: ogni boss dei 13 livelli ha tre atti diversi, con almeno una finestra per atto
{
 const ids=[...UTRoster.levelBosses,UTRoster.finalRival].map(b=>b.id);
 for(const id of ids){const a=S.ACTS[id];assert(a,id);assert.equal(a.length,3);
  assert.equal(new Set(a.map(x=>x.join())).size,3,id+': atti uguali');
  for(const act of a)assert(act.some(n=>n.endsWith('!')),id+': atto senza finestra')}
 assert.equal(new Set(ids.map(id=>S.ACTS[id].flat().join())).size,ids.length,'sequenze copiate tra boss');
 ok(ids.length+' boss, tre atti ciascuno, nessuna sequenza ripetuta');
}

// ---- Tutti i livelli: atti in ordine, soglie non saltabili, finestre che si aprono da sole
for(let level=1;level<=13;level++)scenario(level,({game,step,boss,rival,find,hit,settle,world,terminals,smash})=>{
 const enc=boss.encounter;assert(enc.scripted);assert.equal(enc.act,1);
 assert(enc.shots.length<=32&&enc.visuals.length<=32,`limite della replica: ${enc.shots.length}/${enc.visuals.length}`);
 if(rival)assert(rival.encounter.shots.length<=32&&rival.encounter.visuals.length<=32);
 if(level===13)for(const p of terminals())smash(p);
 step(2);settle();
 // Una finestra naturale entro 20 secondi, senza fare niente.
 let waited=0;while(!(enc.exposed>0)&&waited<1200){step();waited++}
 assert(waited<1200,'L'+level+': nessuna finestra');
 const names=[];
 for(let n=2;n<=3;n++){
  const before=game._npcs.length;hit(boss,1e6);
  if(level===13)for(const p of terminals())smash(p);
  const gate=S.gates(boss.recipe)[n-2]*boss.maxHp;
  assert.equal(enc.act,n);assert(Math.abs(boss.hp-gate)<1.01,`L${level} atto ${n}: ${boss.hp} ≠ ${gate}`);
  names.push(S.NAMES[enc.act-1]);step(3);settle();step(30);
  if(n===2&&level!==13)assert(game._npcs.length>=before,'coalizione');
 }
 assert.deepEqual(find('bossAct').filter(e=>e.slot===0).map(e=>e.act),[2,3]);
 if(level===13)for(const p of terminals())smash(p);
 step(2);settle();hit(boss,1e6);assert.equal(boss.hp,0,'L'+level+' deve cadere');
});
ok('13 livelli: comizio, coalizione, panico; nessun atto saltabile; finestre naturali entro 20 s');

// ---- Finestra: danno maggiore, di più sul punto debole; boss fermo e senza attacchi
scenario(1,({boss,step,hit,amps,smash,settle})=>{
 step(2);for(const p of amps())smash(p);step(2);
 assert(boss.encounter.exposed>0,'microfono spento');assert.equal(boss.encounter.status(),'open');
 let hp=boss.hp;hit(boss,10,'hips');const side=hp-boss.hp;hp=boss.hp;hit(boss,10,'torso');const weak=hp-boss.hp;
 const at={...boss.p};step(60);assert(Math.hypot(boss.p.x-at.x,boss.p.z-at.z)<.05,'deve restare fermo');
 settle();hp=boss.hp;hit(boss,10,'hips');const plain=hp-boss.hp;
 assert(Math.abs(side/plain-R.open)<.01&&Math.abs(weak/plain-R.weak)<.01,`${side} ${weak} ${plain}`);
});
scenario(2,({boss,step,hit,amps,smash,settle})=>{
 assert(amps().length>=1);
 boss.p.x=(amps()[0].bounds.x1+amps()[0].bounds.x2)/2+2;boss.p.z=(amps()[0].bounds.z1+amps()[0].bounds.z2)/2;boss.p.y=amps()[0].bounds.y1;
 assert.equal(boss.encounter.status(),'boosted');
 let hp=boss.hp;hit(boss,10,'hips');const less=hp-boss.hp;for(const p of amps())smash(p);step(2);settle();
 hp=boss.hp;hit(boss,10,'hips');assert(Math.abs(less/(hp-boss.hp)-R.boosted)<.01);
});
ok('palco: potenziato ×'+R.boosted+', senza palco scoperto ×'+R.open+' e ×'+R.weak+' sul punto debole');

// ---- Valigette rispedite: fendente, colpo da vicino, colpo da lontano
function throwCase(ctx){
 const {boss,step,player,settle}=ctx;let o=null;settle();
 for(let i=0;i<2400&&!o;i++){step();o=boss.encounter.shots.find(s=>s.active&&s.kind==='case'&&!s.returned)}
 assert(o,'nessuna valigetta');return o;
}
scenario(4,ctx=>{
 const {boss,player,step,find,game}=ctx,o=throwCase(ctx),hp=boss.hp;
 o.root.position.set(player.x+Math.sin(player.yaw||0)*1.4,player.y+1.1,player.z+Math.cos(player.yaw||0)*1.4);
 assert.equal(boss.encounter.reflect(player,(player.yaw||0)+Math.PI,2.9,false,false),0,'alle spalle non vale');
 assert.equal(boss.encounter.reflect(player,player.yaw||0,2.9,false,false),1);
 for(let i=0;i<300&&boss.hp===hp;i++)step();
 assert(boss.hp<hp,'deve tornare al mittente');assert(boss.encounter.exposed>0);assert.equal(find('reflect').length,1);
 assert(hp-boss.hp<=boss.maxHp*R.backfireShare*R.weak+1);
});
scenario(4,ctx=>{
 const {boss,player}=ctx,o=throwCase(ctx),from=new T.Vector3(player.x,player.y+1.3,player.z),hp=boss.hp;
 o.root.position.copy(from).add(new T.Vector3(0,0,15));
 const d=boss.encounter.shoot(from,new T.Vector3(0,0,1),40,false);
 assert(Math.abs(d-15)<.1);assert(!o.active,'da lontano scoppia in volo');assert.equal(boss.hp,hp);
});
ok('valigette: rispedite col fendente o da vicino, innocue se colpite da lontano');

// ---- Emiciclo: scudo, voto di fiducia, revoca, furia di chi resta
scenario(13,({boss,rival,step,hit,find,terminals,smash,settle,world})=>{
 const first=terminals().length;assert.equal(first,6);
 step(2);assert.equal(boss.encounter.status(),'immune');assert.equal(rival.encounter.status(),'immune');
 let hp=boss.hp;hit(boss,500);assert.equal(boss.hp,hp,'immune');assert(find('immune').length>0);
 const half=terminals().filter((p,i)=>i%2===0);for(const p of half.slice(0,2))smash(p);step(2);
 assert.equal(boss.encounter.status(),'immune','un terminale acceso basta');
 smash(half[2]);step(2);assert.equal(boss.encounter.status(),'open');assert.equal(rival.encounter.status(),'open');
 assert.equal(terminals().length,3);
 hit(boss,1e6);assert.equal(boss.encounter.act,2);step(2);
 assert.equal(rival.encounter.shots.length>0,true);assert.equal(boss.encounter.guard({zone:'torso'}),R.weak);
 settle();step(2);assert.equal(boss.encounter.status(),'immune','voto di fiducia');
 for(const p of terminals())smash(p);step(2);assert.equal(boss.encounter.status(),'open');
 hit(boss,1e6);assert.equal(boss.encounter.act,3);step(200);hit(boss,1e6);assert.equal(boss.hp,0);
 step(2);assert.equal(rival.encounter.act,3,'chi resta passa al panico');assert(rival.encounter.exposed>0);
 assert(find('banner').some(b=>/furia/.test(b.text)));
 settle();step(2);assert.notEqual(rival.encounter.status(),'immune');hit(rival,1e6);assert.equal(rival.hp,0);
});
ok('Emiciclo: immunità da 3 scranni, voto di fiducia con altri 3, revoca e furia di chi resta');

// ---- Ospite: stessa sequenza di colpi e figure dell'host
for(const recipe of [...UTRoster.levelBosses,UTRoster.finalRival]){
 const level=recipe.levelGlobalIndex||13,make=(full)=>{
  const model={root:new T.Group(),eyePosition:v=>v.set(0,2,0),startSpeaking(){},stopSpeaking(){},transformBoss(){}};
  const e={p:{x:0,y:0,z:0},recipe,model,slot:recipe===UTRoster.finalRival?1:0,duel:level===13,hp:1,maxHp:1,height:3.3,radius:.5,meleeDamage:10};
  return UTEncounters.create(e,{world:{storeyHeight:3.5},player:{x:1,y:0,z:1},group:new T.Group(),emit(){},speed:.9,acts:true,
   ...(full?{stage:S.create({_props:[]}),notify(){},hit(){}}:{})})};
 const a=make(true),b=make(false);
 assert.deepEqual(a.shots.map(s=>s.kind),b.shots.map(s=>s.kind));
 assert.deepEqual(a.visuals.map(v=>v.geometry?.type||v.type),b.visuals.map(v=>v.geometry?.type||v.type));
 assert(a.shots.length<=32&&a.visuals.length<=32,recipe.id+' '+a.shots.length+'/'+a.visuals.length);
}
ok('ospite: stessi colpi e stesse figure per tutti i boss');
