/* Pair both simulation wrappers and rigs over JSON. Place two distant targets
 * in line, then discard the initial launch and impact packets independently. */
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../build_apk/assets');
global.window=globalThis;
const T=global.THREE=require(path.join(root,'three.js'));
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['roster','reload-rig','actor-data','worlds','arcade-fx','damage-look','enemy-rigs',
 'sword-pose','sword-moves','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','sword-wave','combat','coop-replica','coop-game'])
 require(path.join(root,name+'.js'));
const source=fs.readFileSync(path.join(root,'main.js'),'utf8');
const heroes=vm.runInNewContext(source.slice(source.indexOf('const HEROES = ['),source.indexOf('const clamp = (v,lo,hi)'))+';HEROES;');
const knight=heroes.find(h=>h.sword);
assert.equal(knight.id,'skanderbeg');
const factory=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
 })})};
 try{return factory(...args)}finally{delete global.document}
};
let dt=1/60;
const copy=obj=>JSON.parse(JSON.stringify(obj)),near=(a,b)=>assert(Math.abs(a-b)<.001,a+' vs '+b);
const forward=new T.Vector3(0,0,1),point=new T.Vector3(0,1,6),base=new T.Vector3(),tip=new T.Vector3();
const seen=[],makeCuts=UTSwordFX.create;
UTSwordFX.create=(scene,...args)=>{
 const cuts=makeCuts(scene,...args),hit=cuts.hit;
 cuts.hit=(e,at,n,d,fire,lethal,opts)=>{
  assert(e.model);near(n.length(),1);near(d.length(),1);
  const local=[at.x-e.p.x,at.y-e.p.y,at.z-e.p.z];
  const split=hit(e,at,n,d,fire,lethal,opts);
  seen.push({scene,id:e.id,local,fire,lethal,split,charged:!!opts?.charged,impulse:opts?.impulse});return split;
 };
 return cuts;
};
for(const [a,b] of [[heroes[0],knight],[knight,heroes[1]],[knight,knight]]){
 let leader,guest,frames=0,corrupt=false,dropStart=true,dropWaveHit=true;
 const swords=+!!a.sword + +!!b.sword,rangeHits=[];
 const fronts=new Set(),shown=new Set();
 const marker=(phone,slot)=>phone.scene.getObjectByName('Onda di Skanderbeg '+slot);
 const make=(host,look,mateLook)=>{
  const scene=new T.Scene(),world=ArcWorld.create('house',scene);
  const p={...world.spawn,yaw:0,vx:0,vy:0,vz:0,speed:0,sword:!!look.sword,heroBonus:look.bonus};
  const link={
   sendInput(row){assert(leader.game.input(copy(row)));return true},
   sendFrame(frame){
    const packet=copy(frame);
    if(!frames){
     for(const change of [f=>f.a[15]=8,f=>f.b[16]=1.01,f=>f.a[17]=2,f=>f.a[18]=1.2,f=>f.b[19]=2,f=>f.a.pop(),
       f=>f.s.w[1]=a.sword?'pistol':'sword',f=>f.s.m.push([b.sword?'pistol':'sword',1,1])]){
      const bad=copy(packet);change(bad);assert(!guest.game.frame(bad));
     }
    }
    const cut=packet.entities.e.find(k=>k[1]===15);
    if(cut&&!corrupt){
     corrupt=true;
     for(const [key,val] of [[2,-1],[3,9],[4,128],[5,7777],[11,2001],[17,-4000],[18,101]]){
      const bad=copy(packet);bad.entities.e.find(k=>k[1]===15)[key]=val;
      assert(!guest.game.frame(bad));
     }
     return true; // Drop the first hit. The next frame recovers it once.
    }
    if(packet.entities.f){
     if(dropStart){
      dropStart=false;
      assert(packet.entities.e.some(row=>row[1]===16));
      const mutations=[f=>f.push(copy(f[0])),f=>f[0][0]=2,f=>f[0][1]=10000,
       f=>f[0][4]=3456,f=>f[0][5]=1501,f=>f[0][5]=-1,f=>f[0][6]=2,f=>f[0].pop()];
      if(swords===1)mutations.push(f=>f[0][0]=1-f[0][0]);
      for(const mutate of mutations){
       const bad=copy(packet);mutate(bad.entities.f);
       assert(!guest.game.frame(bad));
      }
      const bad=copy(packet);bad.entities.e.find(k=>k[1]===16)[3]=2;
      assert(!guest.game.frame(bad));
      return true;
     }
     for(const [slot,x,y,z,yaw,distance,flaming] of packet.entities.f){
      fronts.add(slot);
      const w=leader.game.simulation.waves[slot];
      assert(w.active);
      for(const [v,c] of [[w.x,x],[w.y,y],[w.z,z],[w.distance,distance]])assert(Math.abs(v-c/100)<=.0051);
      near(yaw/1000,w.yaw);assert.equal(flaming,+w.flaming);
     }
    }
    if(dropWaveHit&&packet.entities.e.some(row=>row[1]===15&&(row[4]&32))){
     dropWaveHit=false;return true;
    }
    assert(guest.game.frame(packet));frames++;return true;
   }
  };
  const events=[];
  const game=UTCoopGame.create({host,scene,player:p,world,level:2,mateLook,seed:42,link,
   effect(type,v={}){events.push({type,partner:v.partner,source:v.source,id:v.targetId,slash:v.slash,flaming:v.flaming,wave:v.wave})}});
  assert(game.prepareStage());return {scene,world,p,game,events};
 };
 function tick(n=1,action=false,yaw=0){
  for(let i=0;i<n;i++){
   const controls={x:0,y:0,fire:false,swordTap:!!(action&&i===0&&b.sword)};
   guest.game.guestStep(dt,controls,yaw,0,point);assert(!controls.swordTap);
   for(const slot of [0,1]){
    const node=marker(guest,slot);
    if(!node.visible)continue;
    shown.add(slot);
    const d=node.material.uniforms.travel.value;
    assert(d>=0&&d<=UTSword.waveRange&&Number.isFinite(node.position.x+node.position.y+node.position.z));
    if(rangeHits.length&&rangeHits[0].hp>0)assert.equal(node.material.uniforms.heat.value,1);
   }
   leader.world.update(dt,[leader.p,leader.game.partner,...leader.game.actors()]);
   leader.game.hostStep(dt,yaw,0);
   if(action&&i===0&&a.sword)assert(leader.game.fire(leader.p,forward));
   leader.game.update(dt);
  }
 }
 function loadout({game},look,hot=false){
  const s=game.state();
  assert.equal(!!s.sword,!!look.sword);
  assert.equal(s.weapon,look.sword?'sword':hot?'launcher':'pistol');
  assert.equal(s.flaming,!!look.sword&&hot);assert.equal(game.flaming,s.flaming);
  assert(!game.equip('sword'));
  if(!look.sword)return;
  assert.deepEqual(s.weapons,['sword']);assert.deepEqual(s.ammoTable,{});
  assert.equal(s.reserve+s.ammo+s.capacity+s.specialAmmo,0);
  assert(!game.equip('pistol')&&!game.equip('ak')&&!game.equip('launcher'));
  assert(!game.reload());
 }
 try{
  dt=1/60;seen.length=0;leader=make(true,a,b);guest=make(false,b,a);
  const g=leader.game.simulation,p=b.sword?leader.game.partner:leader.p;
  leader.p.invulnerable=leader.game.partner.invulnerable=true;
  assert.equal(typeof leader.game.mateActor.getBladeWorld==='function',!!b.sword);
  assert.equal(typeof guest.game.mateActor.getBladeWorld==='function',!!a.sword);
  loadout(leader,a);loadout(guest,b);tick(45);
  loadout(leader,a);loadout(guest,b);
  const e=g._npcs.find(o=>o.hp>0&&!o.isExtra);assert(e);
  Object.assign(e.p,{x:p.x,y:p.y,z:p.z+1.25});
  e.path=[];e.yaw=Math.PI;e.speedFactor=0;e.navTimer=5;e.attackTimer=5;
  g._setPlayTime(60);tick(9);loadout(leader,a,true);loadout(guest,b,true);
  for(const index of [0,1,2,3,0]){
   if(index===3){
    // Put two targets in a line beyond melee reach, in both owners' paths.
    for(const z of g._npcs)if(z.hp>0&&!z.isExtra&&rangeHits.length<2){
     Object.assign(z.p,{x:0,y:p.y,z:p.z+4.4+rangeHits.length*2.7});
     z.path=[];z.yaw=Math.PI;z.speedFactor=0;z.navTimer=5;z.attackTimer=5;
     rangeHits.push(z);
    }
    assert.equal(rangeHits.length,2);
   }
   tick(6,true);tick(6,false,1.1); // The active stroke must keep its initial facing.
   for(const [owner,remote,look] of [[leader,guest,a],[guest,leader,b]])if(look.sword){
    assert.equal(owner.game.slash,index);assert.equal(remote.game.mateSlash,index);
    near(owner.game.slashYaw,0);near(remote.game.mateSlashYaw,0);
    near(owner.game.slashProgress,remote.game.mateSlashProgress);
    assert(owner.game.slashProgress>0&&owner.game.slashProgress<.4);
    assert(remote.game.mateFlaming);assert(remote.game.mateActor.getBladeWorld(base,tip));
    assert(Math.abs(base.distanceTo(tip)-1.21)<.01);
   }
   if(index===3){
    tick(16);
    assert(rangeHits.every(z=>z.hp>0),'front must travel to a distant target');
    tick(32);
    assert(rangeHits.every(z=>z.hp===0));
   }else tick(48);
   assert.equal(guest.game.slashProgress,-1);
  }
  assert(corrupt&&!dropStart&&!dropWaveHit);assert.equal(e.hp,0);
  assert.equal(fronts.size,swords);assert.deepEqual(fronts,shown);
  for(const slot of [0,1])assert(!marker(guest,slot).visible);
  for(const z of rangeHits){
   const hits=seen.filter(hit=>hit.id===z.id);
   assert.equal(hits.length,2);
   assert(hits.every(x=>x.fire&&x.lethal&&x.split));
   for(const phone of [leader,guest]){
    const strikes=phone.events.filter(x=>x.type==='swordHit'&&x.id===z.id&&x.wave);
    assert.equal(strikes.length,1,'wave contact must not replay twice');
   }
  }
  const pair=seen.filter(hit=>hit.id===e.id);
  assert.equal(pair.length,2);
  assert.equal(pair[0].scene,leader.scene);assert.equal(pair[1].scene,guest.scene);
  assert(pair.every(x=>x.fire&&x.lethal&&x.split));
  pair[0].local.forEach((v,i)=>assert(Math.abs(v-pair[1].local[i])<.011));
  for(const [phone,local,mate] of [[leader,a,b],[guest,b,a]]){
   // The detached meshes on the guest use the same gravity as on the host.
   let settled=0;
   for(const mesh of phone.scene.getObjectByName('Tagli · spada').children){
    if(!mesh.name.startsWith('Sezione ')||!mesh.visible)continue;
    const g=mesh.geometry;
    let low=Infinity;
    for(let i=0;i<g.drawRange.count;i++){
     base.fromBufferAttribute(g.attributes.position,g.index.array[i]).applyQuaternion(mesh.quaternion);
     low=Math.min(low,base.y+mesh.position.y);
    }
    assert(Math.abs(low)<.012,'a severed half did not land on the Villa floor');
    settled++;
   }
   assert(settled>=6);
   for(const [who,partner] of [[local,false],[mate,true]]){
    const list=phone.events.filter(e=>e.type==='swordSwing'&&!!e.partner===partner);
    assert.deepEqual(list.map(e=>e.slash),who.sword?[0,1,2,3,0]:[]);
    assert(list.every(e=>e.flaming));
    const launches=phone.events.filter(e=>e.type==='swordWave'&&!!e.partner===partner);
    assert.equal(launches.length,+!!who.sword);
    assert(launches.every(e=>e.flaming));
   }
   assert.equal(phone.events.filter(e=>e.type==='swordHit').length,seen.length/2);
   if(phone===guest)assert.equal(phone.events.filter(e=>e.type==='bodyImpact'&&e.source==='sword').length,seen.length/2);
   assert(!phone.events.some(e=>['shot','mateShot','reload'].includes(e.type)));
  }
  g._setOverdrive(.1);tick(12);loadout(leader,a);loadout(guest,b);
  assert(!guest.game.mateFlaming&&!leader.game.mateFlaming);
  assert.equal(leader.game.state().kills,guest.game.state().kills);
  assert.equal(leader.game.state().mateKills,guest.game.state().personalKills);
  if(!a.sword){
   // Fast-forward the remaining wave. Keep the boss alive for the first
   // burning strike so that the replica must attach fire to its moving rig.
   dt=.05;
   const hit={at:new T.Vector3(),normal:new T.Vector3(0,0,-1),direction:forward,zone:'torso'};
   for(let j=0;j<1800&&(!g.liveBoss||g.liveBoss.falling);j++){
    if(g.state().crossing)for(const who of [leader.p,leader.game.partner])Object.assign(who,leader.world.sectorGate.targets[0]);
    for(const z of g._npcs)if(z.hp>0&&!z.isBoss&&!z.isExtra&&(!z.elite||z.isElite)){
     hit.at.set(z.p.x,z.p.y+1,z.p.z);g._damage(z,z.hp,hit,'pistol');
    }
    tick();
   }
   const boss=g.liveBoss;assert(boss&&!boss.falling);
   g._setPlayTime(60);tick(2);
   const maxHp=boss.hp,first=(g.mateSlash+1)%4;
   let strikes=0;
   while(boss.hp>0&&strikes<30){
    // Alternate overlap (one hit even when both blade and wave connect)
    // and a distant target that only the travelling wave can reach.
    const fourth=(first+strikes)%4===3,far=fourth&&strikes%8>=4;
    Object.assign(boss.p,{x:p.x,y:p.y,z:p.z+(far?4.8:1.48)});
    boss.path=[];boss.yaw=Math.PI;boss.speedFactor=0;boss.navTimer=5;boss.attackTimer=5;
    const before=boss.hp;
    tick(2);tick(20,true);strikes++;
    if(far)for(const phone of [leader,guest]){
     const latest=phone.events.findLast(e=>e.type==='swordHit'&&e.id===boss.id);
     assert(latest.wave&&latest.partner===(phone===leader));
    }
    assert.equal(before-boss.hp,Math.min(fourth?366:122,before));
    if(boss.hp>0)assert.equal(guest.game.liveBoss.hp,boss.hp);
   }
   let expected=0;
   for(let hp=maxHp;hp>0;expected++)hp-=(first+expected)%4===3?366:122;
   assert.equal(strikes,expected);
   const hits=seen.filter(hit=>hit.id===boss.id);
   const hostHits=hits.filter(hit=>hit.scene===leader.scene);
   assert.equal(hostHits.length,strikes);
   assert(hostHits[0].fire&&!hostHits[0].lethal);
   assert(hostHits.at(-1).lethal&&hostHits.at(-1).split);
   // A non-burning hit without a split only needs the regular wound event.
   const visible=hostHits.filter(hit=>hit.fire||hit.split);
   const shapes=list=>list.map(hit=>[hit.fire,hit.lethal,hit.split]);
   assert.deepEqual(shapes(hits.filter(hit=>hit.scene===guest.scene)),shapes(visible));
   for(const phone of [leader,guest])assert.equal(phone.events.filter(e=>e.type==='swordHit'&&e.id===boss.id).length,strikes);
   console.log('OK · guest boss strikes',strikes,'host and replica');
  }
  console.log('OK · paired swords',a.id,b.id,frames,'frames, 4+1 swings, dropped cut, dropped wave, loadouts and fire');
  if(a.sword&&b.sword)samurai();
 function samurai(){
  // Samurai moves over the network (docs §5-§6): the guest's hold, parry and
  // dash reach the host's state machine through the 16-number input; poses
  // carry moves 4-7 and the charge; charged cuts fly apart on both phones.
  dt=1/60;
  const mate=leader.game.partner,M=UTSwordMoves;
  function drive(n,controls={},yaw=0){
   for(let i=0;i<n;i++){
    const c={x:0,y:0,fire:false,swordTap:false,parry:false,dash:false,...(i===0?controls:{fire:!!controls.fire,x:controls.x||0,y:controls.y||0})};
    guest.game.guestStep(dt,c,yaw,0,point);
    assert(!c.parry&&!c.dash,'the guest consumes its edges');
    leader.world.update(dt,[leader.p,mate,...leader.game.actors()]);
    leader.game.hostStep(dt,yaw,0);leader.game.update(dt);
   }
  }
  drive(70);
  let victim=null;
  for(let i=0;i<600&&!victim;i++){drive(1);victim=g._npcs.find(o=>o.hp>0&&!o.isExtra&&!o.isBoss)}
  assert(victim,'an enemy for the Iaido');
  const park=(e,z)=>{Object.assign(e.p,{x:mate.x+.2,y:mate.y,z:mate.z+z});e.path=[];e.yaw=Math.PI;e.speedFactor=0;e.navTimer=5;e.attackTimer=50};
  park(victim,30);
  const seenBefore=seen.length,startZ=mate.z;
  // Hold attack 1.3 s on the guest: charge on the host, mirrored back.
  drive(78,{fire:true});
  assert.equal(leader.game.mateSlashProgress,-1,'no stroke while held');
  assert.equal(leader.game.mateSwordCharge,1);near(guest.game.swordCharge,1);
  assert.equal(guest.game.slashProgress,-1);
  park(victim,3);
  drive(1);drive(4);
  assert.equal(leader.game.mateSlash,M.IAIDO);assert.equal(guest.game.slash,M.IAIDO);
  assert.equal(guest.game.swordCharge,-1);
  drive(50);
  assert(mate.z-startZ>5.5,'partner ran the Iaido '+(mate.z-startZ));
  assert.equal(victim.hp,0);
  const cut=seen.slice(seenBefore).filter(h=>h.id===victim.id);
  assert.equal(cut.length,2,'cut on host and replayed on the guest');
  assert(cut.every(h=>h.charged&&h.lethal&&h.split&&Math.abs(h.impulse-1)<.011),'charged halves on both phones');
  assert.equal(cut[0].scene,leader.scene);assert.equal(cut[1].scene,guest.scene);
  for(const [phone,partner] of [[leader,true],[guest,false]]){
   const swing=phone.events.filter(e=>e.type==='swordSwing'&&!!e.partner===partner).at(-1);
   assert.equal(swing.slash,M.IAIDO);
  }
  // Parry and dash are edges in p[13]/p[14]; the moves come back in p[15].
  drive(40);
  drive(1,{parry:true});drive(5);
  assert.equal(leader.game.mateSlash,M.PARRY);assert.equal(guest.game.slash,M.PARRY);
  assert(guest.game.slashProgress>0);
  drive(60);
  // The stick steers the dash (yaw 0: stick x is world -X, stick y is +Z).
  // Pick a side of the Villa with 6 m of free floor.
  const sticks=[[1,0],[-1,0],[0,1],[0,-1]],free=([sx,sy])=>{
   const q=leader.world.move(mate,-sx*6,sy*6,.28,true);return Math.hypot(q.x-mate.x,q.z-mate.z)>5.95};
  let stick=sticks.find(free);
  if(!stick){Object.assign(mate,leader.world.spawn);drive(10);stick=sticks.find(free)}
  assert(stick,'room for a dash');
  const x0=mate.x,z0=mate.z,[sx,sy]=stick;
  drive(1,{dash:true,x:sx,y:sy});drive(4,{x:sx,y:sy});drive(6);
  assert.equal(leader.game.mateSlash,M.DASH);assert.equal(guest.game.slash,M.DASH);
  drive(30);
  assert(Math.hypot(mate.x-x0+6*sx,mate.z-z0-6*sy)<.25,'partner dash '+[mate.x-x0,mate.z-z0]);
  drive(40);
  // A parry by the partner is replayed once on the guest as its own.
  const parries=()=>guest.events.filter(e=>e.type==='swordParry');
  assert.equal(parries().length,0);
  UTReplica.capture(g,'swordParry',{partner:true,perfect:true,at:{x:mate.x,y:mate.y+1.6,z:mate.z}});
  drive(12);
  assert.equal(parries().length,1);assert.equal(parries()[0].partner,false);
  // 2.0: 21 numbers (p[19] aura|fury bits, p[20] power-up mask).
  assert(UTCoopGame.poseValid([0,0,0,0,0,0,100,-1,0,6,0,0,0,0,0,7,.5,0,-1,1,0]));
  assert(!UTCoopGame.poseValid([0,0,0,0,0,0,100,-1,0,6,0,0,0,0,0,7,.5,0,.5,1,0]),'charge and stroke together');
  assert(!UTCoopGame.poseValid([0,0,0,0,0,0,100,-1,0,6,0,0,0,0,0,7,.5,0,-1,1]),'a 1.9 pose of 20 numbers');
  assert(!UTCoopGame.inputValid([0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1.6]));
  assert(!UTCoopGame.inputValid([0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0]));
  assert(UTCoopGame.inputValid([0,0,0,0,0,0,1,0,0,0,0,0,0,1,1,1.5]));
  console.log('OK · samurai co-op: guest Iaido charge/release with charged halves on both phones, parry and dash edges');
 }
 }finally{
  for(const x of [leader,guest])if(x){x.game.dispose();x.world.dispose()}
 }
}
