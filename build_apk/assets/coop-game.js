/* Two phones, one simulation. This wraps only Villa 1. The guest sends controls,
 * not positions, scores, life, elapsed times, hits or rewards. */
(function(host){
 'use strict';
 const T=host.THREE,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const short=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const packet=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6);
 const scale=n=>Math.round(n*1000)/1000;
 const inputValid=p=>packet(p,12)&&Math.abs(p[0])<=1&&Math.abs(p[1])<=1&&Math.abs(p[2])<=3.142&&
  Math.abs(p[3])<=.8&&p.slice(4,9).every(n=>n===0||n===1)&&p.slice(9).every(n=>Math.abs(n)<100);
 const poseValid=p=>packet(p,14)&&p.slice(0,3).every(n=>Math.abs(n)<45)&&p[6]>=0&&p[6]<=100&&
  Math.abs(p[3])<3.15&&Math.abs(p[4])<=12&&Math.abs(p[5])<=12&&p[7]>=-1&&p[7]<=1&&
  p[8]>=0&&p[8]<=1&&p[9]>=0&&p[9]<=6&&p[10]>=0&&p[10]<=1.16&&
  (p[11]===1||p[11]===0)&&Math.abs(p[12])<3.15&&Math.abs(p[13])<=.8;
 const pose=(a,m,reload,yaw,pitch)=>[a.x,a.y,a.z,a.yaw,a.vx,a.vz,a.hp,reload,m.rollProgress,
  m.stamina,m.rollCooldown,+m.sprinting,yaw,pitch].map(scale);
 const pack=s=>[s.kills,s.total,s.wave,s.score,s.ammo,s.mateAmmo,s.revive,s.mateRevive,+s.crossing,
  s.bossHp,s.bossMaxHp,+s.bossFalling,+s.bossCharging,s.remaining,s.sectorHalf||0].map(scale);
 const validStatus=s=>packet(s,15)&&s.every(n=>n>=0)&&s[1]===10&&s[0]<=10&&s[2]<=2&&s[4]<=12&&s[5]<=12&&
  s[6]<=1&&s[7]<=1&&s[9]<=s[10]&&s[10]<=5000&&s[13]<=10;
 const emptyInput=()=>({x:0,y:0,sprint:false,joystickEdge:false,fire:false,roll:false,reload:false});
 function create({scene,world,player,mateLook,host:authority,seed,link,effect,playZombieVoice,getPlayerBody,onChange,onFinish}){
  const origin=world.spawn,other=host.ArcActors.create(mateLook,false);
  const partner={...origin,hp:100,maxHp:100,invulnerable:false,vx:0,vz:0,vy:0,speed:0,heroBonus:mateLook.bonus};
  player.hp=player.maxHp=100;player.invulnerable=false;
  player.x=origin.x+(authority?-.55:.55);partner.x=origin.x+(authority?.55:-.55);
  other.equip('pistol');other.damageLook.prepare();scene.add(other.root);
  const fireAt=new T.Vector3(),forward=new T.Vector3(),aim=new T.Vector3(),start=new T.Vector3(),dir=new T.Vector3();
  const idle={active:false,phase:'off'},remote=emptyInput();
  const movement={rolling:false,rollProgress:0,stamina:6,sprinting:false,rollYaw:0,rollCooldown:0};
  const sourcePose={...player},allyPose={...partner};
  const view={mode:'coop',level:1,weapon:'pistol',weapons:['pistol'],capacity:12,ammo:12,reserve:Infinity,points:0,
   score:0,kills:0,total:10,remaining:10,wave:1,hp:100,maxHp:100,mateHp:100,mateName:mateLook.name,
   revive:0,mateRevive:0,down:false,mateDown:false,armor:0,specialAmmo:0,overdrive:0,adrenaline:0,
   bossHp:0,bossMaxHp:0,bossPhase:1,zoneName:'Villa',crossing:false,sectorHalf:5,reloadProgress:-1};
  let active=true,age=0,sendClock=0,lastInput=-1,aimYaw=0,aimPitch=0,flash=0,otherHp=100,
   selfYaw=0,selfPitch=0,gotFrame=false,requestedReload=false,requestedRoll=false,tap=false,ended=false;
  let game=null,replica=null,allyReload=-1,allyRoll=0,lastState=null;
  function actorEffect(type,data={}){
   if(authority&&game)host.UTReplica.capture(game,type,data);
   if(type==='mateShot'||authority&&data.partner&&type==='shot'){
    flash=.71;other.cycleShot('pistol');effect('mateShot',data);return;
   }
   if(authority&&data.partner){
    if(type==='bodyImpact'&&data.victim==='player')other.damageLook.hit(data);
    if(type!=='goreSplash'&&type!=='burst'&&type!=='gore')return;
   }
   effect(type,data);
  }
  if(authority)game=host.ArcCombat.create({scene,world,player,partner,mode:'coop',level:1,
   ambushSeed:seed,playZombieVoice,getPlayerBody,getPartnerBody:()=>other.contactBody(),effect:actorEffect,onChange,
   onFinish(won,s){
    if(!ended){ended=true;onFinish(won,{kills:s.kills,score:s.score,level:1,mode:'coop'})}
   }});
  else replica=host.UTReplica.create({scene,world,player,effect:actorEffect,playZombieVoice});
  const foot=(x,z,y)=>world.footHeight(x,z,y);
  function animateMate(dt){
   const p=partner;
   if(p.hp!==otherHp){other.damageLook.health(p.hp);otherHp=p.hp}
   flash*=Math.exp(-dt*12.5);
   other.update(dt,{x:p.x,y:p.y,z:p.z,yaw:p.yaw,vx:p.vx,vz:p.vz,speed:p.speed,moving:p.speed>.035,
    aiming:p.hp>0&&!allyRoll,aimYaw,aimPitch,aimTarget:aim,footHeight:foot,reloadProgress:allyReload,
    rollProgress:allyRoll,rollYaw:p.yaw,dead:p.hp>0?0:1,firing:flash});
  }
  function direct(){
   const cp=Math.cos(aimPitch);
   forward.set(Math.sin(aimYaw)*cp,Math.sin(aimPitch),Math.cos(aimYaw)*cp);
   aim.set(partner.x,partner.y+1.35,partner.z).addScaledVector(forward,35);
  }
  direct();animateMate(0);
  function input(p){
   if(!authority||!active||!inputValid(p))return false;
   remote.x=p[0];remote.y=p[1];aimYaw=p[2];aimPitch=p[3];
   remote.sprint=!!p[4];remote.joystickEdge=!!p[5];remote.fire=!!p[6];
   remote.roll=remote.roll||!!p[7];remote.reload=remote.reload||!!p[8];
   direct();
   // Only an aim point close to the given view direction is used. Physical
   // occlusion is always evaluated again on the host's current world.
   fireAt.set(p[9]-partner.x,p[10]-partner.y-1.35,p[11]-partner.z);
   if(fireAt.lengthSq()<=50*50&&fireAt.dot(forward)>.2&&fireAt.normalize().dot(forward)>.55)aim.set(p[9],p[10],p[11]);
   lastInput=age;return true;
  }
  function acceptPose(target,p){
   target.x=p[0];target.y=p[1];target.z=p[2];target.yaw=p[3];target.vx=p[4];target.vz=p[5];
   target.speed=Math.hypot(p[4],p[5]);target.hp=p[6];
  }
  function smooth(a,b,blend){
   if(Math.abs(b.x-a.x)+Math.abs(b.z-a.z)>1.9)blend=1;
   a.x+=(b.x-a.x)*blend;a.y+=(b.y-a.y)*blend;a.z+=(b.z-a.z)*blend;
   a.yaw=short(a.yaw+short(b.yaw-a.yaw)*blend);
   a.vx=b.vx;a.vz=b.vz;a.speed=b.speed;a.hp=b.hp;
  }
  function frame(packet){
   if(authority||!active||!packet||!poseValid(packet.a)||!poseValid(packet.b)||!validStatus(packet.s))return false;
   const {a,b,s}=packet;
   if(!replica.apply(packet.entities))return false;
   acceptPose(sourcePose,b);acceptPose(allyPose,a);
   if(!gotFrame){smooth(player,sourcePose,1);smooth(partner,allyPose,1);gotFrame=true}
   player.hp=b[6];partner.hp=a[6];
   aimYaw=a[12];aimPitch=a[13];allyRoll=a[8];allyReload=a[7];
   movement.rollProgress=b[8];movement.rolling=b[8]>0;movement.rollYaw=b[3];
   movement.stamina=b[9];movement.rollCooldown=b[10];movement.sprinting=!!b[11];
   Object.assign(view,movement,{hp:b[6],mateHp:a[6],down:b[6]<=0,mateDown:a[6]<=0,reloading:b[7]>=0,reloadProgress:b[7],
    kills:s[0],total:s[1],wave:s[2],score:s[3],ammo:s[5],revive:s[7],mateRevive:s[6],crossing:!!s[8],
    bossHp:s[9],bossMaxHp:s[10],bossFalling:!!s[11],bossCharging:!!s[12],remaining:s[13],sectorHalf:s[14]||null,
    bossName:s[9]?host.UTRoster.levelBosses[0].displayName:'',bossPosition:replica.liveBoss?.p||null,
    destination:s[8]?world.sectorGate.targets[0]:null,objective:s[8]?'Esci in Giardino!':'',
    zoneName:world.sectorAt(player)==='A'?'Villa':'Giardino'});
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
   tap=tap||controls.fire;
   if(due(dt)){
    link.sendInput([scale(controls.x),scale(controls.y),scale(yaw),scale(pitch),+!!controls.sprint,+!!controls.joystickEdge,
     +!!tap,+!!requestedRoll,+!!requestedReload,scale(point.x),scale(point.y),scale(point.z)]);
    requestedReload=requestedRoll=tap=false;
   }
   const blend=1-Math.exp(-dt*25);
   smooth(player,sourcePose,blend);smooth(partner,allyPose,blend);
   world.update(dt,[player,partner,...replica.actors()]);
   direct();animateMate(dt);replica.update(dt);
  }
  function hostStep(dt,yaw,pitch){
   age+=dt;selfYaw=yaw;selfPitch=pitch;
   if(age-lastInput>.28)Object.assign(remote,emptyInput());
   const m=game.movePartner(dt,remote,aimYaw),p=partner;
   const next=world.move(p,m.vx*dt,m.vz*dt,.28,true);
   p.vx=(next.x-p.x)/dt;p.vz=(next.z-p.z)/dt;p.speed=Math.hypot(p.vx,p.vz);
   p.x=next.x;p.y=next.y;p.z=next.z;p.yaw=m.rolling?m.rollYaw:aimYaw;
   if(remote.reload){game.reloadPartner();remote.reload=false}
   allyRoll=m.rollProgress;allyReload=lastState?.mateReload??-1;animateMate(dt);
   if(remote.fire&&!m.rolling&&p.hp>0&&game.canFirePartner()){
    other.pointAt(aim);
    if(other.getMuzzleWorld(start,dir))game.firePartner(start,dir);
   }
  }
  function update(dt){
   game.update(dt);
   if(!active||ended||!due(dt))return;
   const s=lastState=game.state();
   link.sendFrame({a:pose(player,game.motion,game.reloadProgress,selfYaw,selfPitch),
    b:pose(partner,game.mateMotion,s.mateReload,aimYaw,aimPitch),s:pack(s),
    entities:host.UTReplica.snapshot(game,world)});
  }
  return {
   guest:!authority,partner,input,frame,hostStep,guestStep,update,
   reset(){lastInput=-1;Object.assign(remote,emptyInput());requestedReload=requestedRoll=tap=false;sendClock=0},
   prepareStage(ms){return (game||replica).prepareStage(ms)},
   state(){if(!game)return view;const s=game.state();s.mateName=mateLook.name;return s},
   get liveBoss(){return (game||replica).liveBoss},get bulletCam(){return game?.bulletCam||idle},
   get motion(){return game?.motion||movement},get reloadProgress(){return game?game.reloadProgress:view.reloadProgress},
   get simulation(){return game},
   actors(){return (game||replica).actors()},pickups(){return []},
   aimDistance(o,d,n){return (game||replica).aimDistance(o,d,n)},
   movePlayer(dt,controls,yaw){return game.movePlayer(dt,controls,yaw)},
   fire(o,d){return game.fire(o,d)},canFire(){return !!game&&game.canFire()},
   reload(){if(player.hp>0){if(game)game.reload();else requestedReload=true}},
   refreshBodies(){game?.refreshBodies()},equip(){return false},buy(){return {ok:false}},shopStatus(){return {}},useAdrenaline(){return false},
   dispose(){if(!active)return;active=false;(game||replica).dispose();other.root.removeFromParent();other.dispose()}
  };
 }
 host.UTCoopGame={create,inputValid,poseValid,validStatus};
})(typeof window==='undefined'?globalThis:window);
