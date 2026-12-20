/* Two phones, one simulation. One campaign across both transports. The guest sends controls,
 * not positions, scores, life, elapsed times, hits or rewards. The open world (mode 'open')
 * reuses the same packets with wider coordinate limits and an extra HUD block. */
(function(host){
 'use strict';
 const T=host.THREE,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const short=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const packet=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6);
 const scale=n=>Math.round(n*1000)/1000;
 const arms=host.ArcCombat.order;
 const bit=n=>n===0||n===1,MOVE_LAST=7,HOLD=1.5;
 // Controls (UT/2.0/5): p[13] parry and p[14] dash are press edges, p[15]
 // is how long attack has been held (s, 0 when up) for the Iaido charge.
 const inputValid=(p,reach=128)=>packet(p,16)&&Math.abs(p[0])<=1&&Math.abs(p[1])<=1&&Math.abs(p[2])<=3.142&&
  Math.abs(p[3])<=.8&&p.slice(4,9).every(bit)&&p.slice(9,12).every(n=>Math.abs(n)<reach)&&Number.isInteger(p[12])&&p[12]>=0&&p[12]<=arms.length&&
  bit(p[13])&&bit(p[14])&&p[15]>=0&&p[15]<=HOLD;
 // A pose carries the move (0-3 strokes, 4-7 samurai moves), normalized
 // phase, fire state, Iaido charge (-1 idle) and the Twin Power aura.
 // Only the simulation can set them. reach: 45 m for the campaign maps,
 // OPEN_REACH on the 400 m city.
 const OPEN_REACH=450;
 const poseValid=(p,reach=45)=>packet(p,20)&&p.slice(0,3).every(n=>Math.abs(n)<reach)&&p[6]>=0&&p[6]<=100&&
  Math.abs(p[3])<3.15&&Math.abs(p[4])<=12&&Math.abs(p[5])<=12&&p[7]>=-1&&p[7]<=1&&
  p[8]>=0&&p[8]<=1&&p[9]>=0&&p[9]<=6&&p[10]>=0&&p[10]<=1.16&&
  bit(p[11])&&Math.abs(p[12])<3.15&&Math.abs(p[13])<=.8&&Math.abs(p[14])<=32&&
  Number.isInteger(p[15])&&p[15]>=0&&p[15]<=MOVE_LAST&&(p[16]===-1||p[16]>=0&&p[16]<=1)&&bit(p[17])&&
  (p[18]===-1||p[18]>=0&&p[18]<=1)&&bit(p[19])&&(p[16]===-1||p[18]===-1);
 const pose=(a,m,reload,yaw,pitch,stroke,progress,heading,flaming,charge,aura)=>[
  a.x,a.y,a.z,short(a.yaw),clamp(a.vx,-12,12),clamp(a.vz,-12,12),a.hp,reload,
  m.rollProgress,m.stamina,m.rollCooldown,+m.sprinting,
  short(a.sword&&progress>=0?heading:yaw),pitch,a.vy||0,
  a.sword?stroke:0,a.sword?progress:-1,+(!!a.sword&&!!flaming),
  a.sword&&progress<0&&charge>=0?Math.min(1,charge):-1,+(!!a.sword&&aura>0)
 ].map(scale);
 const matches=(p,id,sword)=>sword?id==='sword'&&p[7]===-1:id!=='sword'&&p[15]===0&&p[16]===-1&&p[17]===0&&p[18]===-1&&p[19]===0;
 // Clock length of a replicated move, for interpolation between poses.
 const strokeTime=i=>i>=4&&host.UTSwordMoves?host.UTSwordMoves.moves[i].duration:host.UTSword.duration;
 // Fixed lists keep the HUD small at 20 Hz and prevent arbitrary network
 // properties reaching the UI. -1 is the only encoding for an endless reserve.
 const numbers=('level total kills personalKills mateKills wave waves score alive remaining ammo mateAmmo capacity '+
  'specialAmmo reserve revive mateRevive reloadDuration akKills overdrive overdriveIn finiteAmmo ammoBoxes '+
  'pickupSerial pickupGain hpPacks shotgunPacks bossHp bossMaxHp bossPhase rivalHp rivalMaxHp exitDistance sectorHalf dashCooldown').split(' ');
 // dashCooldown and counterReady drive the samurai buttons on the guest (ui.js samuraiHUD).
 const flags='akUnlocked crossing waitingMate exitRequired bossFalling bossCharging rivalFalling rivalCharging counterReady'.split(' ');
 const DASH_COOLDOWN=host.UTSwordMoves?.moves[host.UTSwordMoves.DASH]?.cooldown??1.6;
 const labels='zoneName objective sector lastPickup bossName bossId rivalName rivalId'.split(' ');
 const reserve=n=>n===Infinity?-1:n;
 // Open world block (docs §3): wave clock, mission, Twin Power and the
 // nearest zombie for this player. A fixed list of numbers, as above.
 const OPEN_KINDS=['elite','armored','hound','brute','sentinel','boss'],PHASES=['seek','hold','done'];
 const OPEN_FIELDS=13+OPEN_KINDS.length+3+3,OPEN_KILLS=2000;
 // The mission timer is the solo countdown (25 s); the co-op mission keeps it at 0.
 const SOLO_WINDOW=host.UTOpenWaves?.SEAL.soloWindow??25;
 function packOpen(o){
  const m=o.mission,n=o.nearest;
  const row=[o.wave,o.waveLeft,o.waveTotal,o.intermission,o.power,m?m.id:0,m?PHASES.indexOf(m.phase):0,
   m?m.a.x:0,m?m.a.z:0,m?+!!m.a.on:0,m?m.b.x:0,m?m.b.z:0,m?+!!m.b.on:0];
  for(const k of OPEN_KINDS)row.push(o.kinds?.[k]||0);
  row.push(m?m.hold:0,m?+!!m.solo:0,m?clamp(m.timer,0,SOLO_WINDOW):0,n?n.bearing:0,n?n.distance:-1,o.supplyCrates||0);
  return row.map(scale);
 }
 const whole=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
 function validOpen(o){
  if(!packet(o,OPEN_FIELDS))return false;
  const [wave,left,size,pause,power,id,phase,ax,az,aon,bx,bz,bon]=o,k=13+OPEN_KINDS.length;
  if(!whole(wave,1,6)||!whole(left,0,300)||!whole(size,0,300)||!(pause>=0&&pause<=12.01)||!(power>=0&&power<=40.01)||
   !whole(id,0,1e5)||!whole(phase,0,2)||!bit(aon)||!bit(bon)||!(Math.abs(ax)<OPEN_REACH&&Math.abs(az)<OPEN_REACH&&
   Math.abs(bx)<OPEN_REACH&&Math.abs(bz)<OPEN_REACH))return false;
  for(let i=13;i<k;i++)if(!whole(o[i],0,100))return false;
  const [hold,solo,timer,bearing,distance,crates]=o.slice(k);
  return hold>=0&&hold<=1&&bit(solo)&&timer>=0&&timer<=SOLO_WINDOW+.01&&Math.abs(bearing)<=3.142&&
   (distance===-1||distance>=0&&distance<=2*OPEN_REACH)&&whole(crates,0,100)&&(id>0||phase===0&&!aon&&!bon);
 }
 function openView(view,first=0){
  return view.open||(view.open={wave:1,waves:6,waveLeft:first,waveTotal:first,intermission:0,power:0,
   kinds:{},mission:null,nearest:null,supplyCrates:0,_mission:{id:0,phase:'seek',a:{x:0,z:0,on:false},b:{x:0,z:0,on:false},hold:0,solo:false,timer:0},
   _nearest:{bearing:0,distance:0}});
 }
 function unpackOpen(view,o){
  const v=openView(view);
  [v.wave,v.waveLeft,v.waveTotal,v.intermission,v.power]=o;
  const k=13+OPEN_KINDS.length;
  OPEN_KINDS.forEach((name,i)=>{v.kinds[name]=o[13+i]});
  if(o[5]>0){
   const m=v.mission=v._mission;
   m.id=o[5];m.phase=PHASES[o[6]];m.a.x=o[7];m.a.z=o[8];m.a.on=!!o[9];m.b.x=o[10];m.b.z=o[11];m.b.on=!!o[12];
   m.hold=o[k];m.solo=!!o[k+1];m.timer=o[k+2];
  }else v.mission=null;
  if(o[k+4]>=0){v.nearest=v._nearest;v.nearest.bearing=o[k+3];v.nearest.distance=o[k+4]}else v.nearest=null;
  v.supplyCrates=o[k+5];
  return v;
 }
 function pack(s){
  const d=s.destination;
  return {o:s.open?packOpen(s.open):undefined,n:numbers.map(k=>scale(reserve(s[k]??0))),f:flags.map(k=>+!!s[k]),
   l:labels.map(k=>s[k]||'').concat(s.pickupFood?.label||''),d:d?[d.x,d.y,d.z].map(scale):null,
   w:[s.weapon,s.mateWeapon],m:s.weapons.map(id=>{
    const a=s.ammoTable[id];
    return id==='sword'?[id,0,0]:[id,a?a[0]:s.specialAmmo,a?reserve(a[1]):0];
   })};
 }
 const labelOK=v=>typeof v==='string'&&v.length<=120&&!/[\x00-\x1f]/.test(v);
 // mode 'open': level 1, the six-wave quota and the extra block are required.
 function validStatus(s,level=s?.n?.[0],mode='levels'){
  const open=mode==='open',reach=open?OPEN_REACH:64;
  if(!s||!packet(s.n,numbers.length)||!packet(s.f,flags.length)||!s.f.every(i=>i===0||i===1)||
   !Array.isArray(s.l)||s.l.length!==labels.length+1||!s.l.every(labelOK)||
   (open?!validOpen(s.o):s.o!==undefined)||
   !(s.d===null||packet(s.d,3)&&s.d.every(n=>Math.abs(n)<reach))||
   !Array.isArray(s.w)||s.w.length!==2||!s.w.every(id=>arms.includes(id))||
   !Array.isArray(s.m)||!s.m.length||s.m.length>arms.length)return false;
  const n=s.n;
  // The open world counts the two wave-6 bosses among the kills.
  const quota=open?host.UTOpenWaves?.total(true):host.ArcCombat.coopQuota(level);
  if(!Number.isInteger(level)||level<1||level>host.ArcCombat.levels.length||n[0]!==level||(open&&level!==1)||
   n[1]!==quota||n[2]>(open?Math.min(OPEN_KILLS,n[1]+2):n[1])||n[3]+n[4]!==n[2]||
   !n.every((x,i)=>x>=0||numbers[i]==='reserve'&&x===-1))return false;
  if(open&&(n[numbers.indexOf('waves')]!==6||n[numbers.indexOf('wave')]!==s.o[0]))return false;
  for(const name of ['kills','personalKills','mateKills','wave','waves','score','alive','remaining','ammo','mateAmmo']){
   if(!Number.isInteger(n[numbers.indexOf(name)]))return false;
  }
  for(const name of ['revive','mateRevive'])if(n[numbers.indexOf(name)]>1)return false;
  if(n[numbers.indexOf('dashCooldown')]>DASH_COOLDOWN+.001)return false;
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
  if(s.o)unpackOpen(view,s.o);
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
 // drop: the host discards a charge in progress without unleashing it (combat.js swordControl).
 const emptyInput=()=>({x:0,y:0,sprint:false,joystickEdge:false,fire:false,roll:false,reload:false,
  swordTap:false,parry:false,dash:false,held:false,drop:false});
 // Input silence (s): movement stops at once; a held attack survives jitter and
 // is dropped, never released, after the longest charge.
 const QUIET=.28,HOLD_QUIET=HOLD;
 function create({scene,world,player,mateLook,host:authority,seed,level=1,mode='levels',openSettings=null,link,effect,playZombieVoice,releaseZombieVoice,getPlayerBody,onChange,onFinish}){
  // mode 'open' needs the city (world.open) and the wave table; level is always 1 there.
  const open=mode==='open'&&!!world.open&&!!host.UTOpenWaves;
  if(open)level=1;
  const reach=open?OPEN_REACH:45,aimReach=open?OPEN_REACH:128,statusMode=open?'open':'levels';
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
  const total=open?host.UTOpenWaves.total(true):host.ArcCombat.coopQuota(level);
  const view={mode:'coop',coopMode:statusMode,level,weapon:'pistol',weapons:['pistol'],capacity:12,ammo:12,reserve:Infinity,points:0,
   score:0,kills:0,personalKills:0,mateKills:0,total,remaining:total,wave:1,hp:100,maxHp:100,mateHp:100,mateName:mateLook.name,
   revive:0,mateRevive:0,down:false,mateDown:false,armor:0,specialAmmo:0,overdrive:0,adrenaline:0,
   bossHp:0,bossMaxHp:0,bossPhase:1,zoneName:'',crossing:false,sectorHalf:null,reloadProgress:-1};
  Object.assign(view,{sword:!!player.sword,mateWeapon:first,slash:3,slashProgress:-1,slashYaw:0,flaming:false,
   mateSlash:3,mateSlashProgress:-1,mateSlashYaw:0,mateFlaming:false,
   swordCharge:-1,swordAura:0,mateSwordCharge:-1,mateSwordAura:0});
  if(player.sword)Object.assign(view,{weapon:'sword',weapons:['sword'],ammoTable:{},capacity:0,ammo:0,reserve:0});
  // Until the host's first status block the guest still shows the city HUD
  // (wave 1 of 6), not the campaign fallback "Liv. 1 · Rimasti 325".
  if(open){const first=host.UTOpenWaves.waveTotal(1,true)+host.UTOpenWaves.bosses(1);openView(view,first)}
  let lastPose=0;
  let active=true,age=0,sendClock=0,lastInput=-1,aimYaw=0,aimPitch=0,flash=0,otherHp=100,
   selfYaw=0,selfPitch=0,gotFrame=false,requestedReload=false,requestedRoll=false,tap=false,ended=false,
   requestedParry=false,requestedDash=false,holdTime=0;
  let game=null,replica=null,allyReload=-1,allyRoll=0,held=first,request=0,fireEdge=false;
  let previousKills=0,previousMateKills=0,lastHeard=0,heldStepped=true;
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
   // The host's crate banner is not replicated: the guest shows the same text
   // when its own pickup event arrives (combat.js, kind 'supply').
   else if(type==='pickup'&&data.kind==='supply')effect('banner',{text:'Cassa di rifornimento'});
   if(type==='mateImpact'){other.damageLook.hit(data);return}
   if(type==='mateShot'||authority&&data.partner&&type==='shot'){
    flash=.71;other.cycleShot(data.weapon||held);effect('mateShot',data);return;
   }
   if(authority&&data.partner){
    if(type==='bodyImpact'&&data.victim==='player')other.damageLook.hit(data);
    if(type!=='goreSplash'&&type!=='burst'&&type!=='gore'&&type!=='swordHit'&&type!=='swordSwing'&&type!=='swordWave'&&
     type!=='swordParry'&&type!=='swordCharge')return;
   }
   effect(type,data);
  }
  if(authority)game=host.ArcCombat.create({scene,world,player,partner,mode:open?'open':'coop',level,
   openSettings:open?openSettings||{}:undefined,
   ambushSeed:seed,playZombieVoice,getPlayerBody,getPartnerBody:()=>other.contactBody(),effect:actorEffect,onChange,
   onFinish(won,s){
    if(ended)return;ended=true;
    // Open result (docs §6): exactly {won,kills,wave,seconds,mode:'open'}, the
    // shape coop-link validates; the host's record is already saved by combat.
    if(open){const r=s.result;onFinish(won,{won:!!won,kills:r.kills,wave:r.wave,seconds:r.seconds,mode:'open'})}
    else onFinish(won,{kills:s.kills,score:s.score,level,mode:'coop'});
   }});
  else replica=host.UTReplica.create({scene,world,player,level,mode:statusMode,mateSword:partner.sword,effect:actorEffect,playZombieVoice,releaseZombieVoice});
  // Guest side of the open world: the host's banners never cross the link, so
  // the guest derives them from the replicated wave/mission/power block.
  const sealSide=[null,null];let sealPair=-1,lastWave=0,lastMission=0,lastPower=0,lastPause=0;
  function pairOf(m){
   const pairs=world.open.sealPairs||[];
   for(let i=0;i<pairs.length;i++){
    const a=pairs[i][0],b=pairs[i][1];
    if(Math.abs(a.x-m.a.x)<.6&&Math.abs(a.z-m.a.z)<.6&&Math.abs(b.x-m.b.x)<.6&&Math.abs(b.z-m.b.z)<.6)return i;
   }
   return -1;
  }
  function paintSeals(o){
   const m=o.mission,pair=m&&m.phase!=='done'||m&&o.power>0?pairOf(m):-1;
   if(pair!==sealPair){
    if(sealPair>=0){world.open.setSeal?.(sealPair,0,0);world.open.setSeal?.(sealPair,1,0)}
    sealPair=pair;sealSide[0]=sealSide[1]=null;
   }
   if(pair<0)return;
   const lit=m.phase==='done',hold=m.hold;
   // Same brightness steps as the host's paintSeals (combat.js).
   const la=Math.round((lit||m.a.on&&m.solo&&hold===0?1:m.a.on?.45+.55*hold:.3)*20)/20;
   const lb=Math.round((lit?1:m.b.on?.45+.55*hold:.3)*20)/20;
   if(sealSide[0]!==la){world.open.setSeal?.(pair,0,la);sealSide[0]=la}
   if(sealSide[1]!==lb){world.open.setSeal?.(pair,1,lb);sealSide[1]=lb}
  }
  function openCues(o){
   if(o.wave!==lastWave){
    if(lastWave)effect('banner',{text:'ONDATA '+o.wave+' / '+o.waves});
    effect('wave',{wave:o.wave,total:o.waveTotal});lastWave=o.wave;
   }
   if(o.intermission>0&&lastPause<=0){effect('waveClear',{wave:o.wave});effect('banner',{text:'Ondata '+o.wave+' superata'})}
   lastPause=o.intermission;
   const id=o.mission?o.mission.id:0;
   if(id&&id!==lastMission){
    effect('mission',{id,solo:o.mission.solo});
    effect('banner',{text:o.mission.solo?'Sigilli gemelli · attivali uno dopo l\'altro':'Sigilli gemelli · uno a testa'});
   }
   lastMission=id;
   if(o.power>0&&lastPower<=0){effect('twinPower',{on:true,seconds:o.power});effect('banner',{text:'POTERE GEMELLO · '+Math.ceil(o.power)+' s'})}
   else if(o.power<=0&&lastPower>0)effect('twinPower',{on:false});
   lastPower=o.power;
   paintSeals(o);
  }
  const foot=(x,z,y)=>world.footHeight(x,z,y);
  const listener={x:0,y:0,z:0};
  // Blend between 20 Hz poses, never advancing past the next expected snapshot.
  function interpolated(t,stroke){
   return t<0?-1:Math.min(1,t+Math.min(.05,age-lastPose)/strokeTime(stroke));
  }
  function animateMate(dt){
   const p=partner;
   if(p.hp!==otherHp){other.damageLook.health(p.hp);otherHp=p.hp}
   flash*=Math.exp(-dt*12.5);
   listener.x=player.x;listener.y=player.y+1.55;listener.z=player.z;
   const state=game||view,slashProgress=p.hp<=0?-1:game?game.mateSlashProgress:interpolated(view.mateSlashProgress,view.mateSlash);
   const swing=p.sword&&slashProgress>=0,heading=swing?state.mateSlashYaw:aimYaw;
   other.update(dt,{x:p.x,y:p.y,z:p.z,yaw:swing?heading:p.yaw,vx:p.vx,vz:p.vz,speed:p.speed,moving:p.speed>.035,
    slash:state.mateSlash,slashProgress,flaming:p.hp>0&&state.mateFlaming,
    charge:p.hp>0?state.mateSwordCharge:-1,power:p.hp>0?state.mateSwordAura:0,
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
   if(!authority||!active||ended||!inputValid(p,aimReach))return false;
   remote.x=p[0];remote.y=p[1];aimYaw=p[2];aimPitch=p[3];
   remote.sprint=!!p[4];remote.joystickEdge=!!p[5];
   if(partner.sword&&host.UTSwordMoves){
    // The host runs the partner's sword state machine from these samples:
    // held while p[15]>0; a press with no hold, not the release of the
    // previous hold, is a tap between two packets.
    const holding=p[15]>0;
    // A hold and its release can reach one host tick together (TCP batching):
    // a hold the simulation never stepped is replayed as a tap, not lost.
    if(!holding&&remote.held&&!heldStepped)remote.swordTap=true;
    else remote.swordTap=remote.swordTap||!!p[6]&&!holding&&!remote.held;
    if(holding&&!remote.held)heldStepped=false;
    remote.held=remote.fire=holding;
    remote.parry=remote.parry||!!p[13];remote.dash=remote.dash||!!p[14];
   }else{remote.fire=!!p[6];fireEdge=fireEdge||remote.fire}
   if(!partner.sword&&p[12]&&arms[p[12]-1]!=='sword')game.equipPartner(arms[p[12]-1]);
   remote.roll=remote.roll||!!p[7];remote.reload=!partner.sword&&(remote.reload||!!p[8]);
   direct();
   // Only an aim point close to the given view direction is used. Physical
   // occlusion is always evaluated again on the host's current world.
   fireAt.set(p[9]-partner.x,p[10]-partner.y-1.35,p[11]-partner.z);
   if(fireAt.lengthSq()<=50*50&&fireAt.dot(forward)>.2&&fireAt.normalize().dot(forward)>.55)aim.set(p[9],p[10],p[11]);
   lastInput=lastHeard=age;return true;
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
   if(authority||!active||!packet||!poseValid(packet.a,reach)||!poseValid(packet.b,reach)||!validStatus(packet.s,level,statusMode))return false;
   const {a,b,s}=packet;
   if(!matches(a,s.w[1],partner.sword)||!matches(b,s.w[0],player.sword)||
      s.n[3]<previousKills||s.n[4]<previousMateKills||!replica.apply(packet.entities))return false;
   lastPose=lastHeard=age;
   const wasFlaming=view.flaming;
   view.slash=b[15];view.slashProgress=b[16];view.slashYaw=b[12];view.flaming=!!b[17];
   view.mateSlash=a[15];view.mateSlashProgress=a[16];view.mateSlashYaw=a[12];view.mateFlaming=!!a[17];
   view.swordCharge=b[18];view.swordAura=b[19];view.mateSwordCharge=a[18];view.mateSwordAura=a[19];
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
   if(open&&view.open)openCues(view.open);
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
   // Sword controls: parry and dash edges, and the attack hold for the charge.
   requestedParry=requestedParry||!!(player.sword&&controls.parry);requestedDash=requestedDash||!!(player.sword&&controls.dash);
   controls.parry=controls.dash=false;
   holdTime=player.sword&&controls.fire?Math.min(HOLD,holdTime+dt):0;
   if(due(dt)){
    const sent=link.sendInput([scale(controls.x||0),scale(controls.y||0),scale(short(yaw)),scale(pitch),+!!controls.sprint,+!!controls.joystickEdge,
     +!!tap,+!!requestedRoll,+!!requestedReload,scale(point.x),scale(point.y),scale(point.z),request,
     +requestedParry,+requestedDash,holdTime>0?Math.max(.001,scale(holdTime)):0]);
    if(!active)return; // A failed write can close and dispose this session.
    if(sent!==false){requestedReload=requestedRoll=tap=requestedParry=requestedDash=false;request=0}
   }
   const blend=1-Math.exp(-dt*25);
   smooth(player,sourcePose,blend);smooth(partner,allyPose,blend);
   world.update(dt,[player,partner,...replica.actors()]);
   direct();animateMate(dt);replica.update(dt);
  }
  function hostStep(dt,yaw,pitch){
   age+=dt;selfYaw=yaw;selfPitch=pitch;
   const quiet=age-lastInput;
   if(quiet>QUIET){
    // Losing the samples is not a release: keep the held attack through jitter,
    // then cancel the charge instead of unleashing it.
    const held=remote.held&&quiet<=HOLD_QUIET,drop=remote.drop||remote.held&&!held;
    Object.assign(remote,emptyInput());fireEdge=false;
    remote.held=remote.fire=held;remote.drop=drop;
   }
   const m=game.movePartner(dt,remote,aimYaw),p=partner,lift=world.lift;
   if(remote.held)heldStepped=true;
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
   // With sword-moves.js the partner's blade is driven by movePartner above.
   if(firing&&!m.rolling&&p.hp>0&&!(p.sword&&host.UTSwordMoves)&&game.canFirePartner()){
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
   // A snapshot advances the replica's frame counter and expires events: build
   // one only when the link can transmit it (barrier, pause, queued controls,
   // congested uplink), so CUT/SPEECH/PARRY are not lost with a refused frame.
   if(link.canSendFrame&&!link.canSendFrame())return;
   const s=game.partnerState();allyReload=s.reloadProgress;
   link.sendFrame({
    a:pose(player,game.motion,game.reloadProgress,selfYaw,selfPitch,game.slash,game.slashProgress,game.slashYaw,game.flaming,
     game.swordCharge,game.swordAura),
    b:pose(partner,game.mateMotion,s.reloadProgress,aimYaw,aimPitch,game.mateSlash,game.mateSlashProgress,game.mateSlashYaw,game.mateFlaming,
     game.mateSwordCharge,game.mateSwordAura),
    s:pack(s),
    entities:host.UTReplica.snapshot(game,world,open?partner:null)});
  }
  return {
   guest:!authority,partner,input,frame,hostStep,guestStep,update,guideRescue,
   reset(){
    request=0;fireEdge=false;lastInput=-1;
    // A pause or resume drops the partner's charge instead of releasing it.
    const drop=remote.held||remote.drop;Object.assign(remote,emptyInput());remote.drop=drop;heldStepped=true;
    requestedReload=requestedRoll=tap=requestedParry=requestedDash=false;holdTime=0;sendClock=0;
   },
   prepareStage(ms){return (game||replica).prepareStage(ms)},
   state(){if(!game)return {...view};const s=game.state();s.mateName=mateLook.name;return s},
   get mateActor(){return other},get liveRival(){return (game||replica).liveRival},
   get liveBoss(){return (game||replica).liveBoss},get bulletCam(){return game?.bulletCam||idle},
   get motion(){return game?.motion||movement},get reloadProgress(){return game?game.reloadProgress:view.reloadProgress},
   get slash(){return (game||view).slash},get slashYaw(){return (game||view).slashYaw},
   get slashProgress(){return game?game.slashProgress:interpolated(view.slashProgress,view.slash)},
   get flaming(){return (game||view).flaming},
   get mateSlash(){return (game||view).mateSlash},get mateSlashYaw(){return (game||view).mateSlashYaw},
   get mateSlashProgress(){return game?game.mateSlashProgress:interpolated(view.mateSlashProgress,view.mateSlash)},
   get mateFlaming(){return (game||view).mateFlaming},
   get swordCharge(){return (game||view).swordCharge??-1},get swordAura(){return (game||view).swordAura||0},
   get mateSwordCharge(){return (game||view).mateSwordCharge??-1},get mateSwordAura(){return (game||view).mateSwordAura||0},
   get simulation(){return game},get open(){return open},
   // Seconds since the last valid packet from the other phone (HUD link quality).
   get netAge(){return age-lastHeard},
   get twinPower(){return game?game.twinPower:view.open?.power||0},
   actors(){return (game||replica).actors()},pickups(){return (game||replica).pickups?.()||[]},
   aimDistance(o,d,n){return (game||replica).aimDistance(o,d,n)},
   movePlayer(dt,controls,yaw){return game.movePlayer(dt,controls,yaw)},
   fire(o,d){return game.fire(o,d)},canFire(){return !!game&&game.canFire()},
   reload(){if(!player.sword&&player.hp>0){if(game)game.reload();else requestedReload=true}},
   refreshBodies(){game?.refreshBodies()},equip,buy(){return {ok:false}},shopStatus(){return {}},useAdrenaline(){return false},
   dispose(){
    if(!active)return;active=false;
    if(sealPair>=0){world.open.setSeal?.(sealPair,0,0);world.open.setSeal?.(sealPair,1,0);sealPair=-1}
    (game||replica).dispose();other.root.removeFromParent();other.dispose();
   }
  };
 }
 host.UTCoopGame={create,inputValid,poseValid,validStatus,OPEN_REACH};
})(typeof window==='undefined'?globalThis:window);
