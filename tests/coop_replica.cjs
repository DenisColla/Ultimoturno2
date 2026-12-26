/* Two different villa scenes and real rigs. The guest only receives JSON. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['roster','reload-rig','actor-data','worlds','arcade-fx','damage-look','enemy-rigs',
  'actors','ragdoll','boss-encounters','combat','coop-replica','coop-game','parliament'])require('../build_apk/assets/'+name+'.js');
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
 if(!replica.apply(packet))throw new Error('Rejected host snapshot '+JSON.stringify([packet.t,packet.a.map(r=>r.slice(0,20)),packet.e]));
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
 assert.equal(initial.a.length,8);assert(initial.a.every(r=>r.length===60));
 assert(guest.getObjectByName('Villa · ospite').children.filter(o=>o.visible&&o.isGroup).length>=8);
 const next=()=>structuredClone({...initial,t:2});
 for(const mutate of [s=>s.v++,s=>s.l++,s=>s.p[0].push(-1),s=>s.w[0][0]=2000,s=>s.w[1].push([0,0,'!']),
  s=>s.w[2].push(23456),s=>s.w[3].push([1,0,6,5,.1]),s=>s.w[4]=[],s=>s.c.push([-1]),s=>s.o.push([16,1,1,1]),
  s=>s.a[0][3]|=8,s=>s.a[0][3]|=256,s=>s.a.push(s.a[0]),s=>s.a[0][6]=NaN,s=>s.a[1][1]=42,
  s=>s.a.forEach(a=>a[1]=0),s=>s.b=[9999],s=>s.a[0].pop(),s=>s.s.push([8,1,1]),s=>s.e.push([1,3,'../../foreign'])]){
  const frame=next();mutate(frame);assert(!replica.apply(frame));
 }
 const markerPacket=UTReplica.snapshot(hostGame,world);
 markerPacket.x=1;assert(replica.apply(markerPacket));replica.update(dt);
 assert(guest.getObjectByName('Uscita · ospite').visible);
 send();assert(!guest.getObjectByName('Uscita · ospite').visible);
 assert.equal(replica.pickups().length,hostGame.pickups().length);
 // Damaged wall and door geometry must survive a dropped packet.
 const forward=new T.Vector3(0,0,1);
 for(const [x,z,kind] of [[-13,-9,'panel'],[7,1,'door']]){
  const o=new T.Vector3(x,1.55,z),hit=world.probe(o,forward,4);
  assert.equal(hit.kind,kind);assert.equal(mirror.probe(o,forward,4).kind,kind);
  assert(world.shoot(hit,'shotgun',hit.distance).count>0);
  UTReplica.snapshot(hostGame,world);
  send();
  assert.equal(mirror.probe(o,forward,4)?.kind,world.probe(o,forward,4)?.kind);
  assert.notEqual(mirror.probe(o,forward,4)?.kind,kind);
 }
 const entrance=world.doors[0];
 world.update(.1,[{x:entrance.x+1.5,y:0,z:entrance.z}]);
 send();assert(Math.abs(entrance.angle)>.1);
 mirror.update(.1,[]);assert(Math.abs(mirror.doors[0].angle-entrance.angle)<.001);
 const table=world._props.find(p=>p.kind==='table');
 world.breakProp(table.id);
 const sleeper=hostGame._propsList.find(e=>e.ambush&&world.sectorAt(e.place)==='A');
 player.invulnerable=partner.invulnerable=true;Object.assign(partner,sleeper.place);tick(3);
 assert(mirror._props[table.id-1].destroyed);
 assert(sleeper.isExtra&&events.some(e=>e.type==='ambush'));
 const event=(type,data)=>UTReplica.capture(hostGame,type,data);
 const dir=new T.Vector3(0,0,1),at=new T.Vector3(0,1,0),end=new T.Vector3(0,1,2);
 for(const partner of [false,true])event('shot',{at,end,direction:dir,partner,weapon:partner?'ak':'mp5'});
 event('bodyImpact',{partner:true,victim:'player',at,direction:dir,normal:new T.Vector3(0,0,-1),zone:'torso',hp:90,damage:10});
 event('bodyImpact',{partner:false,victim:'player',at,direction:dir,normal:new T.Vector3(0,0,-1),zone:'torso',hp:77,damage:23});
 event('hurt',{partner:true,hp:90,amount:10,at});event('lens',{partner:true,amount:.5});
 event('reload',{partner:true,duration:3.9,weapon:'m249'});
 event('pickup',{partner:true,kind:'ammo',gain:170,hp:100});
 damage(sleeper,7);tick(12);
 for(const type of ['shot','mateShot','hurt','reload'])assert.equal(events.filter(e=>e.type===type).length,1,type);
 assert.equal(events.find(e=>e.type==='reload').data.weapon,'m249');
 assert.equal(events.find(e=>e.type==='shot').data.weapon,'ak');
 assert.equal(events.find(e=>e.type==='mateShot').data.weapon,'mp5');
 assert.equal(events.find(e=>e.type==='pickup').data.gain,170);
 assert.equal(events.find(e=>e.type==='bodyImpact'&&e.data.victim==='player').data.hp,90);
 assert.equal(events.find(e=>e.type==='mateImpact').data.hp,77);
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
 assert(!events.some(e=>e.type==='eliteMutation'));
 assert(events.some(e=>e.type==='bossSpeech'));assert(events.some(e=>e.type==='bossLand'));
 const shot=hostGame.liveBoss.encounter.shots[0];
 shot.active=shot.root.visible=true;shot.root.position.set(1,2,3);
 const volley=send();assert.deepEqual(volley.s[0].slice(0,4),[0,100,200,300]);
 damage(hostGame.liveBoss);send();assert(!replica.liveBoss);
 assert(events.some(e=>e.type==='bossSilence'));
 assert.equal(guestPlayer.hp,partner.hp,'guest never computes damage');
 assert.equal(guest.getObjectByName('Villa · ospite').children.length,poolSize,'actor pool grew');
 console.log('OK · replica, ragdolls, gates, blast damage, doors, supplies, events, boss and validation · max bytes',maxBytes);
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
  const link={
   sendFrame(s){
    const packet=JSON.parse(JSON.stringify(s));
    if(nframe===0){
     for(const corrupt of [
      x=>x.s.n[0]=13,x=>x.s.n[1]=10,x=>x.s.n[3]=3,x=>x.s.f[0]=3,
      x=>x.s.w[0]='unknown',x=>x.s.m.push(x.s.m[0]),x=>x.s.m[0][2]=-2,
      x=>x.s.d=[10,20,99],x=>x.s.l[1]={},x=>x.b[6]=-5,x=>x.a[14]=100
     ]){
      const bad=structuredClone(packet);corrupt(bad);
      assert(!guest.game.frame(bad));
     }
    }
    assert(guest.game.frame(packet));nframe++;
   },
   sendInput(q){
    if(ninput===0){
     assert(!host.game.input(q.slice(0,12)));
     assert(!host.game.input([...q.slice(0,12),ArcCombat.order.length+1]));
     assert(!host.game.input([Infinity,...q.slice(1)]));
    }
    assert(host.game.input(q));ninput++;
   }
  };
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
 assert.equal(guest.game.state().reserve,Infinity);
 assert.equal(guest.game.state().ammoTable.pistol[1],Infinity);
 assert.equal(guest.game.state().total,14);
 console.log('host and guest packets',nframe,ninput,'events',guest.events.slice(0,11));
 assert(guest.events.includes('shot'));assert(guest.events.includes('mateShot'));assert(guest.events.includes('reload'));
 // The helper sees the same confirmed timer on either device. Moving out
 // of reach resets it, even when the previous three frames were almost full.
 const a=host.player,b=host.game.partner;
 a.invulnerable=b.invulnerable=true;
 const advance=n=>{for(let i=0;i<n;i++)host.game.update(dt)};
 for(const [down,helper,recovering,rescuer] of [[a,b,host,guest],[b,a,guest,host]]){
  Object.assign(down,host.world.spawn,{hp:0});Object.assign(helper,host.world.spawn,{hp:100});helper.x+=1;
  advance(60);
  assert.equal(rescuer.game.state().mateDown,true);
  assert.equal(rescuer.game.state().revive,0);
  assert(Math.abs(rescuer.game.state().mateRevive-.5)<.001);
  assert(Math.abs(recovering.game.state().revive-.5)<.001);
  helper.x+=2;advance(3);assert.equal(rescuer.game.state().mateRevive,0);
  const aid=rescuer.game.state();
  rescuer.game.guideRescue(aid,0);
  assert.equal(aid.aidStatus,'far');
  assert(Math.abs(aid.aidDistance-3)<.001);assert(Math.abs(aid.aidBearing-Math.PI/2)<.001);
  helper.x-=2;advance(3);assert(Math.abs(rescuer.game.state().mateRevive-.025)<.001);
  advance(117);assert.equal(down.hp,50);
  assert.equal(rescuer.game.state().mateDown,false);
  assert.equal(rescuer.game.state().mateRevive,0);
 }
 for(const x of [guest,host]){x.game.dispose();x.world.dispose()}
}

// Independently drive the host scene and replay sparse snapshots, including
// a solo lift recall after the guest fell through the floor.
for(const kind of ['ship','office','parliament']){
 const make=()=>ArcWorld.create(kind,new T.Scene(),{stage:4});
 const host=make(),guest=make(),a={...host.spawn,hp:100},b={...host.spawn,hp:100};
 if(kind==='office'||kind==='ship'){
  const from=new T.Vector3(),to=new T.Vector3(),aid=()=>ArcCombat.reviveStatus(host,a,b,from,to);
  assert.equal(aid(),'near');
  b.y=a.y+3;assert.equal(aid(),'up');
  b.y=a.y-3;assert.equal(aid(),'down');
  b.y=a.y;b.x=a.x+2.01;assert.equal(aid(),'far');
  Object.assign(b,a);
  const through={clearLine(p,q){assert.equal(p.y,a.y+.88);assert.equal(q.y,b.y+.88);return false}};
  assert.equal(ArcCombat.reviveStatus(through,a,b,from,to),'blocked');
 }
 host.bindCoopPartner(b);guest.bindReplica(true);
 const fx={debris(){}};
 function copy(){
  const packet=JSON.parse(JSON.stringify(host.sceneFrame()));
  assert(guest.validScene(packet));guest.applyScene(packet,fx);
  guest.update(.1,[b,a]);
  if(guest.lift){
   assert.equal(guest.activeStage,host.activeStage);
   for(const k of ['floor','phase','top','to','riding','hostRiding','partnerRiding','signal','waitingMate'])
    assert.equal(guest.lift[k],host.lift[k]);
   assert(Math.abs(guest.lift.surface.y1-host.lift.surface.y1)<.001);
  }
 }
 function advance(n){for(let i=0;i<n;i++){host.update(.1,[a,b]);if(i%3===0)copy()}copy()}
 try{
  if(kind==='parliament'){
   const forward=new T.Vector3(0,0,1);
   for(let i=0;i<5;i++){
    const hit=host.probe(new T.Vector3(i*.31,6.1,9),forward,6);
    assert.equal(hit.kind,'flag');host.shoot(hit,'ak');
   }
   host.blast(new T.Vector3(0,6,11.8));copy();copy();
   assert(guest.presidencyFlag.burning);
   assert.equal(guest.presidencyFlag.holes,host.presidencyFlag.holes);
   assert.equal(guest.presidencyFlag.damage,host.presidencyFlag.damage);
  }else{
   const cell=host._floorCells[0];
   assert(cell);
   const p={x:(cell.x1+cell.x2)*.5,y:cell.y,z:(cell.z1+cell.z2)*.5};
   const hit={kind:'slab',coreCell:cell,point:p,normal:{x:0,y:1,z:0}};
   host.shoot(hit,'barrett');host.shoot(hit,'barrett');copy();copy();
   assert(guest._floorCells[cell.id].isBroken);
   assert.equal(guest.floorRevision,host.floorRevision);
  }
  if(kind==='office'){
   const l=host.lift,[ground,upper]=l.stops;
   host.unlockLift(1);advance(6);
   Object.assign(b,ground.entry);advance(3);assert(l.waitingMate&&!l.riding);
   Object.assign(a,ground.entry);advance(10);assert(l.hostRiding&&l.partnerRiding);
   advance(24);assert.equal(guest.activeStage,1);assert.equal(a.y,b.y);assert.notEqual(a.x,b.x);
   Object.assign(a,upper.call);Object.assign(b,ground.call);advance(36);
   assert.equal(l.floor,0);assert.equal(l.phase,'open');
   Object.assign(b,ground.entry);advance(10);assert(!l.hostRiding&&l.partnerRiding);assert.equal(a.y,upper.call.y);
   advance(24);assert.equal(b.y,a.y);
   Object.assign(a,ground.call);a.hp=0;advance(2);assert.equal(a.hp,0);assert.equal(a.y,upper.call.y);
  }
 }finally{host.dispose();guest.dispose()}
 console.log('OK · mirrored geometry and scene state',kind);
}

// Both screens use the same encounter meshes. Exercise long-running boss
// attacks that an accelerated all-level playthrough can finish before seeing.
for(const level of [6,7,13]){
 const duo=level===13,kind=duo?'parliament':level===6?'ship':'office';
 const scene=new T.Scene(),group=new T.Group(),guest=new T.Scene(),world=ArcWorld.create(kind,scene),mirror=ArcWorld.create(kind,guest);
 const host={x:0,y:0,z:4,hp:100},mate={x:.25,y:0,z:4,hp:100};
 world.bindCoopPartner(mate);scene.add(group);
 const voices=[],damage=[],recipes=[UTRoster.levelBosses[level-1]];
 if(duo)recipes.push(UTRoster.finalRival);
 const replica=UTReplica.create({level,scene:guest,world:mirror,player:mate,
  effect(type,d){if(type==='bossSpeech')voices.push(d)}});
 const total=ArcCombat.coopQuota(level),game={level,total,_npcs:[],exitMarker:false,bolts:[],pickupFrame:()=>[[],[],[]]};
 const arena={clearLine:()=>true,support:()=>0,cameraCast:()=>1,move:(p,x,z)=>({x:p.x+x,z:p.z+z,y:p.y})};
 function mirrorNow(){
  const packet=JSON.parse(JSON.stringify(UTReplica.snapshot(game,world)));
  assert(replica.apply(packet));replica.update(.05);
  for(const src of game._npcs){
   if(!src.hp)continue;
   const dest=src.recipe.id===replica.liveBoss.recipe.id?replica.liveBoss:replica.liveRival;
   assert.equal(dest.id,src.id);assert.equal(dest.hp,src.hp);assert.equal(dest.phase,src.phase);
   assert.equal(dest.model.root.name,src.model.root.name);
   const v=src.encounter.visuals,w=dest.encounter.visuals;
   assert.equal(v.length,w.length);
   for(let j=0;j<v.length;j++){
    assert.equal(w[j].visible,v[j].visible);
    if(v[j].visible){
     assert(v[j].position.distanceTo(w[j].position)<.01);assert(v[j].scale.distanceTo(w[j].scale)<.01);
    }
   }
   for(let j=0;j<src.encounter.shots.length;j++)
    assert.equal(dest.encounter.shots[j].root.visible,src.encounter.shots[j].active);
  }
  return packet;
 }
 function tick(n){
  for(let i=0;i<n;i++){
   for(const e of game._npcs)if(e.hp>0)e.encounter.update(.05,host);
   if(i%3===0)mirrorNow();
  }
 }
 try{
  assert(replica.prepareStage());
  for(const [slot,recipe] of recipes.entries()){
   const lookIndex=Number((recipe.visualRecipe.baseArchetype||'z7').slice(1))-1;
   const e={slot,recipe,id:total+slot,isBoss:true,phase:1,duel:duo,lookIndex,eyeHeight:3,meleeDamage:25,
    model:{root:{name:recipe.displayName},eyeHeight:3.5,setBossPhase(){}},hp:duo?5100:4488,path:[],p:{x:0,y:0,z:0},yaw:0};
   game._npcs.push(e);
   e.encounter=UTEncounters.create(e,{world:arena,group,player:host,partner:mate,speed:.9,
    capsuleEntry:()=>Infinity,notify(){},emit:(t,d)=>UTReplica.capture(game,t,d),
    hit(impact,amount,at,target){damage.push([amount,target])}});
   e.encounter.land();
  }
  mirrorNow();
  const [a,b]=game._npcs;
  if(level===6){
   assert.equal(voices[0].worldVoice,a.recipe.worldVoice);
   a.encounter.transform();mirrorNow();
   assert.equal(replica.liveBoss.scale,2.35);
   tick(160);
   assert.equal(damage.filter(([amount,v])=>v===host&&amount===25).length,1);
   assert.equal(damage.filter(([amount,v])=>v===mate&&amount===25).length,1);
   assert.equal(damage.filter(([amount])=>amount===22).length,2);
  }else if(level===7){
   const gas=a.encounter.shots.find(s=>s.kind==='gas');
   gas.root.position.set(.1,.2,4);gas.dir.set(0,-1,0);gas.active=true;gas.range=.1;
   tick(1);damage.length=0;tick(11);assert.equal(damage.filter(([amount])=>amount===22).length,2);
  }else{
   tick(104);assert.equal(voices.length,2);
   assert.equal(voices[0].voiceId,a.recipe.voiceId);assert.equal(voices[1].voiceId,b.recipe.voiceId);
   for(const e of [a,b]){
    const s=e.encounter.shots[0];s.root.position.set(e.slot,2,4);s.active=true;
   }
   const packet=mirrorNow();assert(packet.s.some(s=>s[0]===0));assert(packet.s.some(s=>s[0]===32));
   a.hp=0;a.encounter.stop();b.encounter.enrage();mirrorNow();assert(!replica.liveRival);
   assert.equal(replica.liveBoss.recipe.id,b.recipe.id);
  }
 }finally{
  for(const e of game._npcs)e.encounter.dispose();
  replica.dispose();world.dispose();mirror.dispose();
 }
 console.log('OK · mirrored boss attacks, voice and per-player hazards',level);
}
