/* Abilità degli eroi e atti dei boss sui due telefoni: il pulsante dell'ospite arriva a chi ospita,
 * gli eventi tornano indietro con figure, scritte e ricarica (docs/BOSS_ED_EROI.md). */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
global.window=globalThis;
const assets=path.join(__dirname,'..','build_apk','assets'),T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const n of ['stages','satire-props','paper-fx','roster','reload-rig','actor-data','worlds','parliament','arcade-fx','damage-look','enemy-rigs','upgrades','wardrobe',
 'sword-pose','sword-moves','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','sword-wave','combat','coop-replica','coop-game'])
 require(path.join(assets,n+'.js'));
const createActor=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})})};
 try{return createActor(...args)}finally{delete global.document}
};
const main=fs.readFileSync(path.join(assets,'main.js'),'utf8');
const HEROES=vm.runInNewContext(main.slice(main.indexOf('const HEROES = ['),main.indexOf('const clamp = (v,lo,hi)'))+';HEROES;');
const hero=id=>HEROES.find(h=>h.id===id),clean=v=>JSON.parse(JSON.stringify(v)),dt=1/60;
function pair(hostId,guestId,level=7){
 const out={rejected:0,host:null,guest:null,probe:null};
 const make=authority=>{
  const scene=new T.Scene(),world=ArcWorld.create(level<=6?'ship':'office',scene,{level}),id=authority?hostId:guestId,mateId=authority?guestId:hostId;
  const player={...world.spawn,yaw:0,vx:0,vy:0,vz:0,speed:0,sword:false,hero:id,heroBonus:hero(id).bonus},events=[];
  const link={sendFrame(f){const c=clean(f);if(out.probe){const p=out.probe;out.probe=null;p(c)}if(!out.guest.game.frame(c))out.rejected++;return true},
   sendInput(q){return out.host.game.input(clean(q))}};
  const game=UTCoopGame.create({host:authority,scene,world,player,level,mode:'levels',seed:4242,mateLook:hero(mateId),link,
   effect(type,v={}){events.push({type,...v,at:v.at&&{...v.at},to:v.to&&{...v.to}})},onFinish(){}});
  world.prepareRoutes?.();assert(game.prepareStage());
  return {scene,world,player,game,events,find:t=>events.filter(e=>e.type===t)};
 };
 out.host=make(true);out.guest=make(false);const point=new T.Vector3();
 out.step=(n,controls={})=>{for(let i=0;i<n;i++){
  const h=out.host,g=out.guest;h.player.hp=h.game.partner.hp=100;point.set(g.player.x,g.player.y+1.3,g.player.z+4);
  g.game.guestStep(dt,{x:0,y:0,fire:false,...i?{}:controls},0,0,point);
  h.world.update(dt,[h.player,h.game.partner,...h.game.actors()]);h.game.hostStep(dt,0,0);h.game.update(dt)}};
 out.dispose=()=>{for(const p of [out.host,out.guest]){p.game.dispose();p.world.dispose()}};
 return out;
}
for(const [hostId,guestId] of [['edo','salo'],['salo','aaron'],['aaron','edo']]){
 const p=pair(hostId,guestId),{host:H,guest:G}=p;
 try{
  p.step(30);assert.equal(p.rejected,0);
  assert.equal(H.game.state().ability,UTAbilities.indexOf(hostId));assert.equal(G.game.state().ability,UTAbilities.indexOf(guestId));
  assert.equal(G.game.state().furyGauge,1);
  // L'ospite preme: parte una volta sola, da entrambe le parti, e la sua ricarica scende.
  p.step(1,{fury:true});p.step(12);
  const own=G.find('ability'),seen=H.find('ability');
  assert.equal(own.length,1);assert.equal(seen.length,1);assert(seen[0].partner&&!own[0].partner);
  assert.equal(own[0].id,guestId);assert(Math.hypot(own[0].to.x-seen[0].to.x,own[0].to.z-seen[0].to.z)<.011);
  assert(G.game.state().furyGauge<.1);assert(H.game.state().furyGauge===1,'la ricarica non è condivisa');
  assert(G.scene.getObjectByName('Abilità degli eroi').children.some(o=>o.visible)&&H.scene.getObjectByName('Abilità degli eroi').children.some(o=>o.visible));
  assert(G.find('banner').some(e=>e.text===UTAbilities.byId(guestId).name.toUpperCase()));
  p.step(1,{fury:true});p.step(12);assert.equal(G.find('ability').length,1,'in ricarica');
  // Chi ospita la usa: l'ospite la vede come del compagno, senza la scritta.
  const sim=H.game.simulation,gear={owner:H.player,guest:false,skill:sim._skill(),magazines:{},activeWeapon:'pistol'};
  assert(sim._skills.cast(gear,{rolling:false},0,0,1));p.step(12);
  assert.equal(G.find('ability').length,2);assert(G.find('ability')[1].partner);assert.equal(G.find('ability')[1].id,hostId);
  // Eventi falsi: respinti senza chiudere la partita.
  let bad=0;
  p.probe=f=>{for(const e of [[0,22,0,4,0,0,0,0,0,0],[0,22,2,1,0,0,0,0,0,0],[0,22,0,1,1e6,0,0,0,0,0],[0,22,0,1],[0,23,3,0,1,0,0,0],[0,23,1,5,2,0,0,0],[0,23,1,0,9,0,0,0]]){
   const c=clean(f);e[0]=(c.entities.e.at(-1)?.[0]||1e6)+1;c.entities.e.push(e);assert(!G.game.frame(c),'accettato '+e);bad++}};
  p.step(6);assert.equal(bad,7);assert.equal(p.rejected,0);
  // Boss: cambio d'atto e finestra arrivano con la scritta giusta.
  for(const [type,d] of [['bossAct',{act:2,slot:0}],['bossOpen',{slot:0}],['reflect',{slot:0,partner:true}]])
   UTReplica.capture(sim,type,{at:{x:1,y:0,z:2},...d});
  p.step(6);
  const boss=UTRoster.levelBosses[6];
  assert.equal(G.find('bossAct').at(-1).act,2);assert.equal(G.find('bossOpen').length,1);assert.equal(G.find('reflect').at(-1).partner,false);
  assert(G.find('banner').some(e=>e.text===boss.actBanners[0]));assert.equal(p.rejected,0);
  console.log('OK · '+hostId+' ospita '+guestId);
 }finally{p.dispose()}
}
