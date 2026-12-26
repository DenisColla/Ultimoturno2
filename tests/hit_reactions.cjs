/* Colpi localizzati: gamba, spalla, testa e accessori che saltano via. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
for(const m of ['roster','actor-data','boss-encounters'])require('../build_apk/assets/'+m+'.js');
const ball=(zone,p,r)=>({zone,a:p,b:p,r}),V=(x,y,z)=>new T.Vector3(x,y,z);
const flown=[];
global.ArcFX={createWorldFX:()=>new Proxy({gadget(mesh,dir,floor){flown.push({mesh,dir:{...dir},floor})}},{get:(o,k)=>o[k]||(()=>{})})};
global.ArcActors={create(){
 const root=new T.Group(),mesh=new T.Mesh(),model={root,gadget:0,gadgetMesh:mesh,setGadget(k){model.gadget=k},
  damageLook:{hit(){},reset(){}},update(dt,s){root.position.set(s.x,s.y,s.z);model.last={...s}},dispose(){},
  contactBody(){
   const {x,y,z}=root.position,s=Math.sin(model.last.yaw),c=Math.cos(model.last.yaw),at=(a,h)=>V(x+c*a,y+h,z-s*a);
   return [ball('head',at(0,1.6),.12),ball('armL',at(.32,1.3),.09),ball('armR',at(-.32,1.3),.09),ball('torso',at(0,1.15),.16),ball('thighL',at(.14,.6),.1),ball('thighR',at(-.14,.6),.1)];
  }};
 root.add(mesh);return model;
}};
require('../build_apk/assets/combat.js');
const RX=UTReactions;
function match(){
 const player={x:0,y:0,z:0,yaw:0},events=[];
 const world={sectorAt:()=>'A',spawns:[{x:0,y:0,z:9}],support:()=>0,move:(p,dx=0,dz=0)=>({x:p.x+dx,y:p.y,z:p.z+dz}),route:(a,b)=>[b],clearLine:()=>true};
 const game=ArcCombat.create({scene:new T.Scene(),player,world,mode:'training',level:1,effect:(k,v)=>events.push([k,v])});
 assert(game.prepareStage());game.addEnemies();
 const tick=n=>{for(let i=0;i<n;i++)game.update(1/60)};
 tick(10);
 const e=game._npcs[0];e.hp=e.maxHp=5000;
 const shoot=(zone)=>{
  tick(24);
  const aim=e.model.contactBody().find(s=>s.zone===zone).a,from=V(0,1.3,0);
  assert(game.fire(from,aim.sub(from).normalize()));
  return events.filter(x=>x[0]==='hit').at(-1)?.[1].reaction;
 };
 return {game,e,events,tick,shoot,player};
}

// Gamba: il nemico cede dal lato giusto, perde quasi tutta la velocità e poi riparte.
{
 const m=match(),{e}=m;
 e.isRunner=true;e.speedFactor=1.55;
 const travel=n=>{const z=e.p.z;m.tick(n);return Math.abs(e.p.z-z)/n*60};
 m.tick(20);const full=travel(20);
 assert.equal(m.shoot('thighL'),'trip');assert.equal(e.tripSide,1);
 assert(e.model.last.trip>=0);m.tick(1);assert(e.model.last.trip>0&&e.model.last.trip<=1);
 e.impulse=0;const slowed=travel(12);
 assert(slowed<full*.35,`corridore non rallentato: ${slowed} su ${full}`);
 m.tick(70);assert.equal(e.trip,0);assert.equal(e.model.last.trip,0);
 // La raffica sulla stessa gamba non riparte da capo a ogni colpo.
 e.limp=null;RX.strike(e,'thigh','R',{x:e.p.x,y:0,z:e.p.z},{x:0,z:1});
 assert.equal(e.tripSide,-1);const left=e.trip;
 RX.step(e,.1);assert.equal(RX.strike(e,'thigh','R',e.p,{x:0,z:1}),'');assert(Math.abs(e.trip-(left-.1))<1e-9);
 m.game.dispose();
}
// Un corpo comune inciampa meno a lungo di un corridore, uno pesante quasi per niente.
{
 const e=RX.clear({hp:50,yaw:0,p:{x:0,y:0,z:0},attackTimer:0});
 const low=o=>{Object.assign(RX.clear(e),{isRunner:false,heavy:false,isBoss:false},o);RX.strike(e,'thigh','L',e.p,{x:0,z:1});return [RX.pace(e),e.trip]};
 const common=low({}),runner=low({isRunner:true}),brute=low({heavy:true}),boss=low({isBoss:true});
 assert(runner[0]<common[0]&&common[0]<brute[0]&&runner[1]>common[1]&&common[1]>brute[1]);
 assert.deepEqual(boss,[1,0]);
}
// Spalla o braccio: il busto gira dal lato colpito e la zampata già alzata si annulla.
{
 const m=match(),{e}=m;
 e.p.z=1.2;m.tick(3);e.swing=.3;e.attackTimer=0;
 m.tick(0);
 // Di fronte al giocatore il nemico guarda verso -z: la sua sinistra è a x negativa.
 const aim=e.model.contactBody().find(s=>s.zone==='armL').a,from=V(0,1.3,-.4);
 assert(m.game.fire(from,aim.sub(from).normalize()));
 const hit=m.events.filter(x=>x[0]==='hit').at(-1)[1];
 assert.equal(hit.zone,'armL');assert.equal(hit.reaction,'twist');
 assert.equal(e.swing,0);assert(e.attackTimer>=RX.ATTACK_DELAY-1e-9);
 assert(e.twist>.5,'la spalla sinistra deve andare indietro: '+e.twist);
 const before=e.twist;m.tick(12);assert(e.twist>0&&e.twist<before*.45);assert.equal(e.model.last.twist,e.twist);
 e.twist=0;m.tick(12);assert.equal(m.shoot('armR'),'twist');assert(e.twist<-.5);
 // Al centro del petto resta il sussulto di tutto il corpo.
 e.twist=0;assert.equal(m.shoot('torso'),'');assert.equal(e.twist,0);
 m.game.dispose();
}
// Testa: scatto del collo e l'accessorio vola via una volta sola.
{
 const m=match(),{e}=m;flown.length=0;
 e.model.setGadget(2);
 assert.equal(m.shoot('head'),'snap');assert(e.snap>.9);
 const gadget=m.events.filter(x=>x[0]==='gadget');
 assert.equal(gadget.length,1);assert.equal(gadget[0][1].kind,2);assert.equal(e.model.gadget,0);
 assert.equal(flown.length,1);assert(flown[0].dir.z>.9&&flown[0].floor===e.p.y);
 m.shoot('head');assert.equal(flown.length,1);
 // Anche il colpo che uccide lo fa saltare.
 e.model.setGadget(3);e.hp=1;m.shoot('head');assert.equal(e.hp,0);assert.equal(flown.length,2);
 m.game.dispose();
}
// Chi porta cosa: sempre uguale per lo stesso corpo, tutti e quattro i tipi, mai sui tipi speciali.
{
 const seen=[0,0,0,0,0];
 for(let look=0;look<8;look++)for(let id=0;id<100;id++){const k=RX.gadgetFor(look,id,'normal');assert.equal(k,RX.gadgetFor(look,id));seen[k]++}
 assert(seen[0]>200&&seen[0]<440);for(let k=1;k<5;k++)assert(seen[k]>60,'accessorio raro '+seen);
 for(const kind of ['sentinel','brute','hound','elite'])for(let id=0;id<20;id++)assert.equal(RX.gadgetFor(1,id,kind),0);
}
console.log(JSON.stringify({ok:true}));
