/* Two phones, one simulation. One campaign across both transports. The guest sends controls,
 * not positions, scores, life, elapsed times, hits or rewards. */
(function(host){
 'use strict';
 const T=host.THREE,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const short=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const packet=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6);
 const scale=n=>Math.round(n*1000)/1000;
 const arms=host.ArcCombat.order;
 const inputValid=p=>packet(p,13)&&Math.abs(p[0])<=1&&Math.abs(p[1])<=1&&Math.abs(p[2])<=3.142&&
  Math.abs(p[3])<=.8&&p.slice(4,9).every(n=>n===0||n===1)&&p.slice(9,12).every(n=>Math.abs(n)<128)&&Number.isInteger(p[12])&&p[12]>=0&&p[12]<=arms.length;
 // A pose carries the stroke number, normalized phase and fire state.
 // Only the simulation can set them. Inputs still carry a single action bit.
 const poseValid=p=>packet(p,18)&&p.slice(0,3).every(n=>Math.abs(n)<45)&&p[6]>=0&&p[6]<=100&&
  Math.abs(p[3])<3.15&&Math.abs(p[4])<=12&&Math.abs(p[5])<=12&&p[7]>=-1&&p[7]<=1&&
  p[8]>=0&&p[8]<=1&&p[9]>=0&&p[9]<=6&&p[10]>=0&&p[10]<=1.16&&
  (p[11]===1||p[11]===0)&&Math.abs(p[12])<3.15&&Math.abs(p[13])<=.8&&Math.abs(p[14])<=32&&
  Number.isInteger(p[15])&&p[15]>=0&&p[15]<=3&&(p[16]===-1||p[16]>=0&&p[16]<=1)&&(p[17]===0||p[17]===1);
 const pose=(a,m,reload,yaw,pitch,stroke,progress,heading,flaming)=>[
  a.x,a.y,a.z,short(a.yaw),clamp(a.vx,-12,12),clamp(a.vz,-12,12),a.hp,reload,
  m.rollProgress,m.stamina,m.rollCooldown,+m.sprinting,
  short(a.sword&&progress>=0?heading:yaw),pitch,a.vy||0,
  a.sword?stroke:0,a.sword?progress:-1,+(!!a.sword&&!!flaming)
 ].map(scale);
 const matches=(p,id,sword)=>sword?id==='sword'&&p[7]===-1:id!=='sword'&&p[15]===0&&p[16]===-1&&p[17]===0;
 // Fixed lists keep the HUD small at 20 Hz and prevent arbitrary network
 // properties reaching the UI. -1 is the only encoding for an endless reserve.
 const numbers=('level total kills personalKills mateKills wave waves score alive remaining ammo mateAmmo capacity '+
  'specialAmmo reserve revive mateRevive reloadDuration akKills overdrive overdriveIn finiteAmmo ammoBoxes '+
  'pickupSerial pickupGain hpPacks shotgunPacks bossHp bossMaxHp bossPhase rivalHp rivalMaxHp exitDistance sectorHalf').split(' ');
 const flags='akUnlocked crossing waitingMate exitRequired bossFalling bossCharging rivalFalling rivalCharging'.split(' ');
 const labels='zoneName objective sector lastPickup bossName bossId rivalName rivalId'.split(' ');
 const reserve=n=>n===Infinity?-1:n;
 function pack(s){
  const d=s.destination;
  return {n:numbers.map(k=>scale(reserve(s[k]??0))),f:flags.map(k=>+!!s[k]),
   l:labels.map(k=>s[k]||'').concat(s.pickupFood?.label||''),d:d?[d.x,d.y,d.z].map(scale):null,
   w:[s.weapon,s.mateWeapon],m:s.weapons.map(id=>{
    const a=s.ammoTable[id];
    return id==='sword'?[id,0,0]:[id,a?a[0]:s.specialAmmo,a?reserve(a[1]):0];
   })};
 }
 const labelOK=v=>typeof v==='string'&&v.length<=120&&!/[\x00-\x1f]/.test(v);
 function validStatus(s,level=s?.n?.[0]){
  if(!s||!packet(s.n,numbers.length)||!packet(s.f,flags.length)||!s.f.every(i=>i===0||i===1)||
   !Array.isArray(s.l)||s.l.length!==labels.length+1||!s.l.every(labelOK)||
   !(s.d===null||packet(s.d,3)&&s.d.every(n=>Math.abs(n)<64))||
   !Array.isArray(s.w)||s.w.length!==2||!s.w.every(id=>arms.includes(id))||
   !Array.isArray(s.m)||!s.m.length||s.m.length>arms.length)return false;
  const n=s.n;
  if(!Number.isInteger(level)||level<1||level>host.ArcCombat.levels.length||n[0]!==level||
   n[1]!==host.ArcCombat.coopQuota(level)||n[2]>n[1]||n[3]+n[4]!==n[2]||
   !n.every((x,i)=>x>=0||numbers[i]==='reserve'&&x===-1))return false;
  for(const name of ['kills','personalKills','mateKills','wave','waves','score','alive','remaining','ammo','mateAmmo']){
   if(!Number.isInteger(n[numbers.indexOf(name)]))return false;
  }
  for(const name of ['revive','mateRevive'])if(n[numbers.indexOf(name)]>1)return false;
  for(const k of ['boss','rival'])if(n[numbers.indexOf(k+'Hp')]>n[numbers.indexOf(k+'MaxHp')])return false;
  const seen=new Set();
  for(const row of s.m){
   if(!Array.isArray(row)||row.length!==3||!arms.includes(row[0])||seen.has(row[0])||
    !Number.isInteger(row[1])||row[1]<0||row[1]>10000||!Number.isInteger(row[2])||row[2]<-1||row[2]>10000)return false;
   seen.add(row[0]);
  }
  if(s.w[0]==='sword'){
   return seen.size===1&&seen.has('sword')&&s.m[0][1]===0&&s.m[0][2]===0&&
    ['ammo','capacity','specialAmmo','reserve'].every(key=>n[numbers.indexOf(key)]===0);
  }
  return !seen.has('sword')&&seen.has('pistol')&&(seen.has(s.w[0])||s.w[0]==='launcher');
 }
 function unpack(view,s){
  numbers.forEach((key,i)=>{view[key]=s.n[i]});
  flags.forEach((key,i)=>{view[key]=!!s.f[i]});
  labels.forEach((key,i)=>{view[key]=s.l[i]});
  view.pickupFood=s.l[labels.length]?{label:s.l[labels.length]}:null;
  if(view.reserve===-1)view.reserve=Infinity;
  if(!view.sectorHalf)view.sectorHalf=null;
  view.weapon=s.w[0];view.mateWeapon=s.w[1];view.ammoTable={};view.weapons=[];
  for(const [id,count,stock] of s.m){
   view.weapons.push(id);
   if(id!=='shotgun'&&id!=='sword')view.ammoTable[id]=[count,stock===-1?Infinity:stock];
  }
  // Keep the previous destination reference to reuse the pathfinding cache.
  const d=s.d,t=view.destination;
  if(!d)view.destination=null;
  else if(!t||t.x!==d[0]||t.y!==d[1]||t.z!==d[2])view.destination={x:d[0],y:d[1],z:d[2]};
 }
 const emptyInput=()=>({x:0,y:0,sprint:false,joystickEdge:false,fire:false,roll:false,reload:false});
 function create({scene,world,player,mateLook,host:authority,seed,level=1,link,effect,playZombieVoice,releaseZombieVoice,getPlayerBody,onChange,onFinish}){
  const origin=world.spawn,other=host.ArcActors.create(mateLook,false);
  const partner={...origin,sword:!!mateLook.sword,hp:100,maxHp:100,invulnerable:false,vx:0,vz:0,vy:0,speed:0,heroBonus:mateLook.bonus};
  player.hp=player.maxHp=100;player.invulnerable=false;
  player.x=origin.x+(authority?-.55:.55);partner.x=origin.x+(authority?.55:-.55);
  const first=partner.sword?'sword':'pistol';
  other.equip(first);other.damageLook.prepare();scene.add(other.root);
  const fireAt=new T.Vector3(),forward=new T.Vector3(),aim=new T.Vector3(),start=new T.Vector3(),dir=new T.Vector3();
  const idle={active:false,phase:'off'},remote=emptyInput();
  const movement={rolling:false,rollProgress:0,stamina:6,sprinting:false,rollYaw:0,rollCooldown:0};
  const sourcePose={...player},allyPose={...partner};
  const aidFrom=new T.Vector3(),aidTo=new T.Vector3();
  function guideRescue(data,yaw){
   if(data.down||!data.mateDown||data.mateRevive>0)return;
   // Calculate from the latest confirmed positions, not guest interpolation.
   const a=authority?player:sourcePose,b=authority?partner:allyPose;
   const dx=b.x-a.x,dz=b.z-a.z;
   data.aidBearing=Math.hypot(dx,dz)<.05?0:short(yaw-Math.atan2(dx,dz));
   data.aidDistance=Math.hypot(dx,b.y-a.y,dz);
   data.aidStatus=host.ArcCombat.reviveStatus(world,a,b,aidFrom,aidTo);
  }
  const total=host.ArcCombat.coopQuota(level);
  const view={mode:'coop',level,weapon:'pistol',weapons:['pistol'],capacity:12,ammo:12,reserve:Infinity,points:0,
   score:0,kills:0,personalKills:0,mateKills:0,total,remaining:total,wave:1,hp:100,maxHp:100,mateHp:100,mateName:mateLook.name,
   revive:0,mateRevive:0,down:false,mateDown:false,armor:0,specialAmmo:0,overdrive:0,adrenaline:0,
   bossHp:0,bossMaxHp:0,bossPhase:1,zoneName:'',crossing:false,sectorHalf:null,reloadProgress:-1};
  Object.assign(view,{sword:!!player.sword,mateWeapon:first,slash:3,slashProgress:-1,slashYaw:0,flaming:false,
   mateSlash:3,mateSlashProgress:-1,mateSlashYaw:0,mateFlaming:false});
  if(player.sword)Object.assign(view,{weapon:'sword',weapons:['sword'],ammoTable:{},capacity:0,ammo:0,reserve:0});
  let lastPose=0;
  let active=true,age=0,sendClock=0,lastInput=-1,aimYaw=0,aimPitch=0,flash=0,otherHp=100,
   selfYaw=0,selfPitch=0,gotFrame=false,requestedReload=false,requestedRoll=false,tap=false,ended=false;
  let game=null,replica=null,allyReload=-1,allyRoll=0,held=first,request=0,fireEdge=false;
  let previousKills=0,previousMateKills=0;
  function equip(id){
   if(!active||ended||player.hp<=0||player.sword||id==='sword'||!arms.includes(id)||id==='launcher')return false;
   if(game)return game.equip(id);
   if(view.overdrive>0||!view.weapons.includes(id))return false;
   request=arms.indexOf(id)+1;return true;
  }
  function carry(id){
   if(id!==held){other.equip(id);held=id}
  }
  function actorEffect(type,data={}){
   if(type==='taunt'){effect(type,data);return}
   if(authority&&game)host.UTReplica.capture(game,type,data);
   if(type==='mateImpact'){other.damageLook.hit(data);return}
   if(type==='mateShot'||authority&&data.partner&&type==='shot'){
    flash=.71;other.cycleShot(data.weapon||held);effect('mateShot',data);return;
   }
   if(authority&&data.partner){
    if(type==='bodyImpact'&&data.victim==='player')other.damageLook.hit(data);
    if(type!=='goreSplash'&&type!=='burst'&&type!=='gore'&&type!=='swordHit'&&type!=='swordSwing'&&type!=='swordWave')return;
   }
   effect(type,data);
  }
  if(authority)game=host.ArcCombat.create({scene,world,player,partner,mode:'coop',level,
   ambushSeed:seed,playZombieVoice,getPlayerBody,getPartnerBody:()=>other.contactBody(),effect:actorEffect,onChange,
   onFinish(won,s){
    if(!ended){ended=true;onFinish(won,{kills:s.kills,score:s.score,level,mode:'coop'})}
   }});
  else replica=host.UTReplica.create({scene,world,player,level,mateSword:partner.sword,effect:actorEffect,playZombieVoice,releaseZombieVoice});
  const foot=(x,z,y)=>world.footHeight(x,z,y);
  const listener={x:0,y:0,z:0};
  // Blend between 20 Hz poses, never advancing past the next expected snapshot.
  function interpolated(t){
   return t<0?-1:Math.min(1,t+Math.min(.05,age-lastPose)/host.UTSword.duration);
  }
  function animateMate(dt){
   const p=partner;
   if(p.hp!==otherHp){other.damageLook.health(p.hp);otherHp=p.hp}
   flash*=Math.exp(-dt*12.5);
   listener.x=player.x;listener.y=player.y+1.55;listener.z=player.z;
   const state=game||view,slashProgress=p.hp<=0?-1:game?game.mateSlashProgress:interpolated(view.mateSlashProgress);
   const swing=p.sword&&slashProgress>=0,heading=swing?state.mateSlashYaw:aimYaw;
   other.update(dt,{x:p.x,y:p.y,z:p.z,yaw:swing?heading:p.yaw,vx:p.vx,vz:p.vz,speed:p.speed,moving:p.speed>.035,
    slash:state.mateSlash,slashProgress,flaming:p.hp>0&&state.mateFlaming,
    aiming:!p.sword&&p.hp>0&&!allyRoll,aimYaw:heading,aimPitch,aimTarget:p.sword?null:aim,cameraPos:listener,footHeight:foot,reloadProgress:allyReload,
    rollProgress:allyRoll,rollYaw:p.yaw,dead:p.hp>0?0:1,firing:flash});
  }
  function direct(){
   const cp=Math.cos(aimPitch);
   forward.set(Math.sin(aimYaw)*cp,Math.sin(aimPitch),Math.cos(aimYaw)*cp);
   aim.set(partner.x,partner.y+1.35,partner.z).addScaledVector(forward,35);
  }
  direct();animateMate(0);
  function input(p){
   if(!authority||!active||ended||!inputValid(p))return false;
   remote.x=p[0];remote.y=p[1];aimYaw=p[2];aimPitch=p[3];
   remote.sprint=!!p[4];remote.joystickEdge=!!p[5];remote.fire=!!p[6];fireEdge=fireEdge||remote.fire;
   if(!partner.sword&&p[12]&&arms[p[12]-1]!=='sword')game.equipPartner(arms[p[12]-1]);
   remote.roll=remote.roll||!!p[7];remote.reload=!partner.sword&&(remote.reload||!!p[8]);
   direct();
   // Only an aim point close to the given view direction is used. Physical
   // occlusion is always evaluated again on the host's current world.
   fireAt.set(p[9]-partner.x,p[10]-partner.y-1.35,p[11]-partner.z);
   if(fireAt.lengthSq()<=50*50&&fireAt.dot(forward)>.2&&fireAt.normalize().dot(forward)>.55)aim.set(p[9],p[10],p[11]);
   lastInput=age;return true;
  }
  function acceptPose(target,p){
   target.x=p[0];target.y=p[1];target.z=p[2];target.yaw=p[3];target.vx=p[4];target.vz=p[5];
   target.speed=Math.hypot(p[4],p[5]);target.hp=p[6];target.vy=p[14];
  }
  function smooth(a,b,blend){
   if(Math.abs(b.x-a.x)+Math.abs(b.z-a.z)>1.9)blend=1;
   a.x+=(b.x-a.x)*blend;a.y+=(b.y-a.y)*blend;a.z+=(b.z-a.z)*blend;
   a.yaw=short(a.yaw+short(b.yaw-a.yaw)*blend);
   a.vx=b.vx;a.vz=b.vz;a.speed=b.speed;a.hp=b.hp;a.vy=b.vy;
   a.currentFloorIndex=world.floorIndexAt(a.y);
  }
  function frame(packet){
   if(authority||!active||!packet||!poseValid(packet.a)||!poseValid(packet.b)||!validStatus(packet.s,level))return false;
   const {a,b,s}=packet;
   if(!matches(a,s.w[1],partner.sword)||!matches(b,s.w[0],player.sword)||
      s.n[3]<previousKills||s.n[4]<previousMateKills||!replica.apply(packet.entities))return false;
   lastPose=age;
   const wasFlaming=view.flaming;
   view.slash=b[15];view.slashProgress=b[16];view.slashYaw=b[12];view.flaming=!!b[17];
   view.mateSlash=a[15];view.mateSlashProgress=a[16];view.mateSlashYaw=a[12];view.mateFlaming=!!a[17];
   acceptPose(sourcePose,b);acceptPose(allyPose,a);
   if(!gotFrame){smooth(player,sourcePose,1);smooth(partner,allyPose,1);gotFrame=true}
   player.hp=b[6];partner.hp=a[6];
   aimYaw=a[12];aimPitch=a[13];allyRoll=a[8];allyReload=a[7];
   movement.rollProgress=b[8];movement.rolling=b[8]>0;movement.rollYaw=b[3];
   movement.stamina=b[9];movement.rollCooldown=b[10];movement.sprinting=!!b[11];
   const helping=view.mateRevive>0;
   unpack(view,s);carry(view.mateWeapon);
   Object.assign(view,movement,{hp:b[6],mateHp:a[6],down:b[6]<=0,mateDown:a[6]<=0,reloading:b[7]>=0,
    reloadProgress:b[7],mateReload:a[7],bossPosition:replica.liveBoss?.p||null,rivalPosition:replica.liveRival?.p||null});
   if(wasFlaming!==view.flaming)effect('banner',{text:view.flaming?'SPADA INFUOCATA · 15 s':'La fiamma si è spenta'});
   if(helping!==(view.mateRevive>0)||wasFlaming!==view.flaming)onChange?.();
   // The counters survive a dropped frame. Play each line once per speaker.
   while(previousKills+3<=view.personalKills)effect('taunt',{partner:false,kills:previousKills+=3});
   while(previousMateKills+3<=view.mateKills)effect('taunt',{partner:true,kills:previousMateKills+=3});
   return true;
  }
  function due(dt){
   sendClock+=dt;
   if(sendClock+1e-8<.05)return false;
   sendClock-=.05;return true;
  }
  function guestStep(dt,controls,yaw,pitch,point){
   age+=dt;
   requestedRoll=requestedRoll||controls.roll;controls.roll=false;
   tap=tap||controls.fire||!!(player.sword&&controls.swordTap);controls.swordTap=false;
   if(due(dt)){
    const sent=link.sendInput([scale(controls.x||0),scale(controls.y||0),scale(short(yaw)),scale(pitch),+!!controls.sprint,+!!controls.joystickEdge,
     +!!tap,+!!requestedRoll,+!!requestedReload,scale(point.x),scale(point.y),scale(point.z),request]);
    if(!active)return; // A failed write can close and dispose this session.
    if(sent!==false){requestedReload=requestedRoll=tap=false;request=0}
   }
   const blend=1-Math.exp(-dt*25);
   smooth(player,sourcePose,blend);smooth(partner,allyPose,blend);
   world.update(dt,[player,partner,...replica.actors()]);
   direct();animateMate(dt);replica.update(dt);
  }
  function hostStep(dt,yaw,pitch){
   age+=dt;selfYaw=yaw;selfPitch=pitch;
   if(age-lastInput>.28){Object.assign(remote,emptyInput());fireEdge=false}
   const m=game.movePartner(dt,remote,aimYaw),p=partner,lift=world.lift;
   const next=lift?.partnerRiding?p:world.move(p,m.vx*dt,m.vz*dt,.28,true);
   p.vx=(next.x-p.x)/dt;p.vz=(next.z-p.z)/dt;p.speed=Math.hypot(p.vx,p.vz);
   p.x=next.x;p.z=next.z;p.yaw=m.rolling?m.rollYaw:aimYaw;
   if(m.rolling)p.vx=p.vz=0;
   if(lift?.partnerRiding){p.y=lift.surface.y1;p.vy=0}
   else{
    const ground=p.vy<0||next.y>=.5?world.support(p.x,p.z,next.y):null;
    if(Number.isFinite(ground)&&(p.vy<0||next.y>ground+.32)){
     p.vy-=18*dt;p.y=next.y+p.vy*dt;
     if(p.y<=ground){p.y=ground;p.vy=0;world.recoverLanding(p)}
    }else{p.y=next.y;p.vy=0}
   }
   p.currentFloorIndex=world.floorIndexAt(p.y);
   if(remote.reload){game.reloadPartner();remote.reload=false}
   carry(game.mateWeapon);allyRoll=m.rollProgress;animateMate(dt);
   const firing=remote.fire||fireEdge;fireEdge=false;
   if(firing&&!m.rolling&&p.hp>0&&game.canFirePartner()){
    if(p.sword)game.firePartner(p,forward);
    else{
     other.pointAt(aim);
     if(other.getMuzzleWorld(start,dir))game.firePartner(start,dir);
    }
   }
  }
  function update(dt){
   game.update(dt);
   if(!active||ended||!due(dt))return;
   const s=game.partnerState();allyReload=s.reloadProgress;
   link.sendFrame({
    a:pose(player,game.motion,game.reloadProgress,selfYaw,selfPitch,game.slash,game.slashProgress,game.slashYaw,game.flaming),
    b:pose(partner,game.mateMotion,s.reloadProgress,aimYaw,aimPitch,game.mateSlash,game.mateSlashProgress,game.mateSlashYaw,game.mateFlaming),
    s:pack(s),
    entities:host.UTReplica.snapshot(game,world)});
  }
  return {
   guest:!authority,partner,input,frame,hostStep,guestStep,update,guideRescue,
   reset(){request=0;fireEdge=false;lastInput=-1;Object.assign(remote,emptyInput());requestedReload=requestedRoll=tap=false;sendClock=0},
   prepareStage(ms){return (game||replica).prepareStage(ms)},
   state(){if(!game)return {...view};const s=game.state();s.mateName=mateLook.name;return s},
   get mateActor(){return other},get liveRival(){return (game||replica).liveRival},
   get liveBoss(){return (game||replica).liveBoss},get bulletCam(){return game?.bulletCam||idle},
   get motion(){return game?.motion||movement},get reloadProgress(){return game?game.reloadProgress:view.reloadProgress},
   get slash(){return (game||view).slash},get slashYaw(){return (game||view).slashYaw},
   get slashProgress(){return game?game.slashProgress:interpolated(view.slashProgress)},
   get flaming(){return (game||view).flaming},
   get mateSlash(){return (game||view).mateSlash},get mateSlashYaw(){return (game||view).mateSlashYaw},
   get mateSlashProgress(){return game?game.mateSlashProgress:interpolated(view.mateSlashProgress)},
   get mateFlaming(){return (game||view).mateFlaming},
   get simulation(){return game},
   actors(){return (game||replica).actors()},pickups(){return (game||replica).pickups?.()||[]},
   aimDistance(o,d,n){return (game||replica).aimDistance(o,d,n)},
   movePlayer(dt,controls,yaw){return game.movePlayer(dt,controls,yaw)},
   fire(o,d){return game.fire(o,d)},canFire(){return !!game&&game.canFire()},
   reload(){if(!player.sword&&player.hp>0){if(game)game.reload();else requestedReload=true}},
   refreshBodies(){game?.refreshBodies()},equip,buy(){return {ok:false}},shopStatus(){return {}},useAdrenaline(){return false},
   dispose(){if(!active)return;active=false;(game||replica).dispose();other.root.removeFromParent();other.dispose()}
  };
 }
 host.UTCoopGame={create,inputValid,poseValid,validStatus};
})(typeof window==='undefined'?globalThis:window);
