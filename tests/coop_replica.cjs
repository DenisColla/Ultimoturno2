/* Two different villa scenes and real rigs. The guest only receives JSON. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['roster','reload-rig','actor-data','worlds','arcade-fx','damage-look','enemy-rigs',
  'actors','ragdoll','boss-encounters','combat','coop-replica','coop-game'])require('../build_apk/assets/'+name+'.js');
const actorFactory=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
 })})};
 try{return actorFactory(...args)}finally{delete global.document}
};
const scene=new T.Scene(),guest=new T.Scene(),world=ArcWorld.create('house',scene),mirror=ArcWorld.create('house',guest);
const player={...world.spawn,vx:0,vz:0,vy:0,speed:0},partner={...player,x:player.x+.8};
const events=[],voices=[],guestPlayer={...partner};
let hostGame;
hostGame=ArcCombat.create({scene,player,partner,world,mode:'coop',level:1,ambushSeed:42,
 effect(type,data){if(hostGame)UTReplica.capture(hostGame,type,data)}});
const replica=UTReplica.create({scene:guest,world:mirror,player:guestPlayer,
 effect(type,data){events.push({type,data})},playZombieVoice:e=>{voices.push(e.archetypeId);return true}});
const dt=1/60;
let maxBytes=0,steps=0;
function send(){
 const packed=JSON.stringify(UTReplica.snapshot(hostGame,world)),packet=JSON.parse(packed);
 maxBytes=Math.max(maxBytes,packed.length);
 assert(packed.length<16*1024);
 if(!replica.apply(packet))throw new Error('Rejected host snapshot '+JSON.stringify([packet.t,packet.a.map(r=>r.slice(0,18)),packet.e]));
 assert(!replica.apply(packet),'no duplicate frame events');
 assert.equal(replica.actors().length,hostGame.actors().length);
 return packet;
}
function tick(n=1){
 for(let j=0;j<n;j++){
  world.update(dt,[player,partner,...hostGame.actors()]);hostGame.update(dt);
  Object.assign(guestPlayer,partner);
  if(++steps%3===0)send();
  replica.update(dt);
 }
}
function damage(e,power=e.hp){
 const at=new T.Vector3(e.p.x,e.p.y+1,e.p.z);
 hostGame._damage(e,power,{at,normal:new T.Vector3(0,0,-1),direction:new T.Vector3(0,0,1),zone:'torso'},'pistol');
}
try{
 assert(hostGame.prepareStage());
 let slices=0;
 while(!replica.prepareStage(0))assert(++slices<26);
 assert(slices>0);
 replica.update(dt);assert.equal(replica.liveBoss,null);
 const poolSize=guest.getObjectByName('Villa · ospite').children.length;
 const initial=send();
 assert.equal(initial.x,0);
 assert.equal(new Set(initial.a.map(r=>r[1])).size,8);
 assert.equal(initial.a.length,8);assert(initial.a.every(r=>r.length===57));
 assert(guest.getObjectByName('Villa · ospite').children.filter(o=>o.visible&&o.isGroup).length>=8);
 const next=()=>structuredClone({...initial,t:2});
 for(const mutate of [s=>s.v++,s=>s.a.push(s.a[0]),s=>s.a[0][6]=NaN,s=>s.a[1][1]=42,
  s=>s.a.forEach(a=>a[1]=0),s=>s.b=[9999],s=>s.a[0].pop(),s=>s.s.push([8,1,1]),s=>s.e.push([1,3,'../../foreign'])]){
  const frame=next();mutate(frame);assert(!replica.apply(frame));
 }
 const markerPacket=UTReplica.snapshot(hostGame,world);
 markerPacket.x=1;assert(replica.apply(markerPacket));replica.update(dt);
 assert(guest.getObjectByName('Uscita · ospite').visible);
 send();assert(!guest.getObjectByName('Uscita · ospite').visible);
 const table=world._props.find(p=>p.kind==='table');
 world.breakProp(table.id);
 const sleeper=hostGame._propsList.find(e=>e.ambush&&world.sectorAt(e.place)==='A');
 player.invulnerable=partner.invulnerable=true;Object.assign(partner,sleeper.place);tick(3);
 assert(mirror._props[table.id-1].destroyed);
 assert(sleeper.isExtra&&events.some(e=>e.type==='ambush'));
 const event=(type,data)=>UTReplica.capture(hostGame,type,data);
 const dir=new T.Vector3(0,0,1),at=new T.Vector3(0,1,0),end=new T.Vector3(0,1,2);
 for(const partner of [false,true])event('shot',{at,end,direction:dir,partner});
 event('bodyImpact',{partner:true,victim:'player',at,direction:dir,normal:new T.Vector3(0,0,-1),zone:'torso',hp:90,damage:10});
 event('hurt',{partner:true,hp:90,amount:10,at});event('lens',{partner:true,amount:.5});
 event('reload',{partner:true,duration:1.05});
 damage(sleeper,7);tick(12);
 for(const type of ['shot','mateShot','hurt','reload'])assert.equal(events.filter(e=>e.type===type).length,1,type);
 assert(events.some(e=>e.type==='bodyImpact'&&e.data.victim==='player'));
 assert(events.some(e=>e.type==='bodyImpact'&&e.data.victim==='zombie'));
 damage(sleeper);Object.assign(partner,world.spawn);partner.x+=.6;
 let crossed=false;
 for(let i=0;i<2000&&!hostGame.liveBoss;i++){
  tick();
  for(const e of hostGame._npcs)if(e.hp>0&&!e.isBoss&&!e.isExtra&&(!e.elite||e.isElite))damage(e);
  if(!crossed&&world.sectorGate.open){
   Object.assign(partner,world.sectorGate.targets[0]);crossed=true;
  }
 }
 assert(crossed&&mirror.sectorGate.open&&hostGame.liveBoss);
 tick(165);
 assert(replica.liveBoss&&replica.liveBoss.hp===hostGame.liveBoss.hp);
 assert(voices.length>0&&voices.every(i=>i<=5));
 assert(events.some(e=>e.type==='eliteMutation'));
 assert(events.some(e=>e.type==='bossSpeech'));assert(events.some(e=>e.type==='bossLand'));
 const shot=hostGame.liveBoss.encounter.shots[0];
 shot.active=shot.root.visible=true;shot.root.position.set(1,2,3);
 const volley=send();assert.deepEqual(volley.s[0].slice(0,4),[0,100,200,300]);
 damage(hostGame.liveBoss);send();assert(!replica.liveBoss);
 assert(events.some(e=>e.type==='bossSilence'));
 assert.equal(guestPlayer.hp,partner.hp,'guest never computes damage');
 assert.equal(guest.getObjectByName('Villa · ospite').children.length,poolSize,'actor pool grew');
 console.log('OK · replica, ragdolls, gate, break IDs, events, elite, boss and validation · max bytes',maxBytes);
}finally{
 replica.dispose();hostGame.dispose();world.dispose();mirror.dispose();
 assert(!guest.getObjectByName('Villa · ospite'));assert(!guest.getObjectByName('Effetti arcade'));
}

// End-to-end local transport through the same interface used by both phones.
{
 const mateLook={id:'salo',name:'Salo Beriso',sex:'Uomo',bonus:.03,build:1,hair:1,skin:1,face:2,shirt:0,shirtColor:'#b81414',goldChain:true,gait:'incerto'};
 let guest,host,nframe=0,ninput=0;
 function make(authority){
  const scene=new T.Scene(),world=ArcWorld.create('house',scene);
  const player={...world.spawn,hp:100,vx:0,vz:0,speed:0,yaw:0,vy:0},events=[];
  const link={sendFrame(s){assert(guest.game.frame(JSON.parse(JSON.stringify(s))));nframe++},sendInput(q){assert(host.game.input(q));ninput++}};
  const game=UTCoopGame.create({scene,world,player,mateLook,host:authority,seed:42,link,effect(type,d){events.push(type)},onChange(){},onFinish(){}});
  return {game,player,world,scene,events};
 }
 host=make(true);guest=make(false);
 host.game.prepareStage();guest.game.prepareStage();
 const dt=1/60,pt=new T.Vector3(0,1.3,30);
 for(let i=0;i<300;i++){
  const controls={x:0,y:i>10&&i<60?.45:0,roll:false,sprint:false,joystickEdge:false,fire:i===80||i===110};
  guest.game.guestStep(dt,controls,0,0,pt);
  if(i===150)guest.game.reload();
  host.game.hostStep(dt,0,0);
  host.game.update(dt);
  if(i===100)host.game.fire(new T.Vector3(0,1,1),new T.Vector3(0,0,1));
 }
 assert.equal(nframe,100);assert.equal(ninput,100);
 console.log('host and guest packets',nframe,ninput,'events',guest.events.slice(0,11));
 assert(guest.events.includes('shot'));assert(guest.events.includes('mateShot'));assert(guest.events.includes('reload'));
 for(const x of [guest,host]){x.game.dispose();x.world.dispose()}
}
