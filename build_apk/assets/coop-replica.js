/* Campaign co-op · The host owns the simulation. The guest only poses local models.
 * Positions are sent as integer centimetres, angles as milliradians. A complete
 * snapshot includes all bodies, including 13 joints for each fallen actor.
 * Open world (docs/OPEN_WORLD.md §6): coordinates up to ±45000 cm, a kind
 * field per actor and interest culling around the guest. */
(function(host){
  'use strict';
  const T=host.THREE,VERSION=6,MAX_EVENTS=96,STRIDE=32;
  const LOCAL_PLAYER=-999,TEAMMATE=-998,HP10=1500;
  // STILL: a ragdoll whose joints match the last ones sent; the row omits them
  // and the guest keeps its last pose.
  const PROP=1,PIN=2,EXTRA=4,ELITE=8,RUNNER=16,BOSS=32,FALL=64,RAG=128,BAAL=256,STILL=512;
  const SHOT=1,WOUND=2,SPEECH=3,HURT=4,LENS=5,RELOAD=6,HIT=7,KILL=8,BURST=9,CAST=10,SPLASH=11,PICKUP=12,CRUMBLE=13;
  const SWING=14,CUT=15,WAVE=16,PARRY=17,IMMUNE=18,FROM_GUEST=1,FIRE=2,KILLED=4,SPLIT=8,MUTANT=16,SHOCK=32,CHARGED=64,FURY=128;
  // 2.0 (docs/V2_0.md §5.4): POWER [0,19,who,kind,deciseconds] at a pickup,
  // KUNAI [0,20,fromGuest,x,y,z,yaw mrad,count]: visual blades on the guest.
  const POWER=19,KUNAI=20,SLOGAN=21,ABILITY=22,STAGE=23;
  // ABILITY [0,22,fromGuest,1 Edo 2 Salo 3 Aaron,from x,y,z,to x,y,z]; STAGE [0,23,cue,slot,act,x,y,z]:
  // a boss runs out of breath, changes act or gets its own briefcase back.
  const STAGE_CUES=['bossOpen','bossAct','reflect'];
  // CUT ends with the launch impulse (0..100) of charged halves (docs §5).
  // SLOGAN [0,21,enemy,line]: the Capocorrente's balloon, text from the roster.
  const lengths=[0,10,18,4,7,3,4,2,2,6,5,5,5,5,5,19,7,7,6,5,8,4,10,8];
  const MOVE_LAST=21,NINJA_FIRST=8,TURBINE=11;
  // Samurai (style 1): moves 12-21 with the tier that unlocks each, plus the
  // shared dash (5) and parry (6). An unknown style accepts either set.
  const SAMURAI_FIRST=12,SAMURAI_TIER=[0,0,0,0,0,0,1,2,2,3];
  const moveAllowed=(i,tier,style)=>i>=SAMURAI_FIRST?style!==0&&tier>=SAMURAI_TIER[i-SAMURAI_FIRST]:
   (style!==1||i<4||i===5||i===6)&&(i<NINJA_FIRST||i<TURBINE&&tier>=1||i===TURBINE&&tier>=3);
  // One kind field per actor in every mode: UTOpenWaves.KINDS index, +16 while the
  // Sentinel's shield or the megaphone is up, +32 per quarter of the money-grabbing pose.
  // The last two fields of every row are the localized hit: stumble and torn shoulder.
  const ROW=21,GADGET=128,SHIELD=16,GRAB=32,BOSS_KIND=7,SPIN_KIND=8,SENTINEL_KIND=6,ELITE_KIND=2,RUNNER_KIND=1;
  // Interest culling for the 400 m city: actors within 70 m of the guest,
  // bosses and Sentinels always, at most 40 actors and 12 corpses.
  const INTEREST=70,CORPSE_RANGE=45,MAX_ACTORS=40,MAX_CORPSES=12;
  // Traffic for long sessions: resting joints and broken props are repeated in
  // full every REFRESH snapshots (2 s) for a guest that lost a frame; shots,
  // wounds and bursts beyond EVENT_RANGE (cm) of the guest are not sent.
  const EXTRA_SLOTS=8,EXTRA_ID=9010;
  const REFRESH=40,EVENT_RANGE=8000;
  const levelLimits={actor:6400,event:12000},openLimits={actor:45000,event:45000};
  const openTotal=()=>host.UTOpenWaves?.total(true)??0;
  const openRecipes=()=>[host.UTRoster.levelBosses.find(b=>b.levelGlobalIndex===13),host.UTRoster.finalRival];
  // Append only: the index travels in PICKUP events. 'supply' is the open-world crate.
  const supplies=['health','akAmmo','shotgun','ammo','supply'];
  const slogans=()=>host.UTRoster.arcadeSpecials?.find(s=>s.kind==='spin')?.slogans||[];
  const gun=id=>Math.max(0,host.ArcCombat.order.indexOf(id));
  const zones=['torso','shoulders','head','neck','armL','armR','foreL','foreR','handL','handR',
    'thighL','thighR','shinL','shinR','footL','footR','hips'];
  const parts=['head','armL','armR','handL','handR','thighL','thighR'];
  const sources=new WeakMap();
  const q=(n,k=100)=>Math.round((Number.isFinite(n)?n:0)*k);
  const wrapped=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function channel(game){
    let c=sources.get(game);
    if(!c){
      c={frame:0,event:0,log:[],slots:new WeakMap(),next:game.total+2,total:game.total,
        rest:new WeakMap(),broken:new Map(),near:[],nearDistance:[]};
      sources.set(game,c);
    }
    return c;
  }
  // Copy borrowed contact vectors immediately. No strings, URLs or models travel.
  function capture(game,type,d={}){
    if(!game)return;
    const c=channel(game),p=d.at,u=d.direction,n=d.normal;
    let a;
    if(type==='swordSwing'){
      a=[0,SWING,+!!d.partner,d.slash,+!!d.flaming];
    }else if(type==='power'){
      // Heal is instant: 0 deciseconds.
      const k=d.kind|0;
      if(k<0||k>9)return;
      a=[0,POWER,+!!d.partner,k,Math.max(0,Math.min(600,Math.round((Number(d.seconds)||0)*10)))];
    }else if(type==='kunai'&&p){
      a=[0,KUNAI,+!!d.partner,q(p.x),q(p.y),q(p.z),q(wrapped(d.yaw||0),1000),Math.max(1,Math.min(8,d.count|0))];
    }else if(type==='swordParry'&&p){
      a=[0,PARRY,+!!d.partner,+!!d.perfect,q(p.x),q(p.y),q(p.z)];
    }else if(type==='immune'&&p){
      // The golden shield flashes on both phones; the guest also hears it.
      a=[0,IMMUNE,d.targetId,q(p.x),q(p.y),q(p.z)];
    }else if(type==='ability'&&p&&d.to){
      a=[0,ABILITY,+!!d.partner,d.ability,q(p.x),q(p.y),q(p.z),q(d.to.x),q(d.to.y),q(d.to.z)];
    }else if(p&&STAGE_CUES.includes(type)){
      a=[0,STAGE,STAGE_CUES.indexOf(type),d.slot|0,type==='bossAct'?d.act:+!!d.partner,q(p.x),q(p.y),q(p.z)];
    }else if(type==='slogan'){
      a=[0,SLOGAN,d.targetId,d.line|0];
    }else if(type==='swordWave'&&p){
      // Replay the sound once, even if a wall stops the wave before the next snapshot.
      a=[0,WAVE,+!!d.partner,+!!d.flaming,q(p.x),q(p.y),q(p.z)];
    }else if(type==='swordHit'&&p&&u&&d.center&&d.planeNormal){
      const o=d.center,b=d.planeNormal;
      const bits=(d.partner?FROM_GUEST:0)|(d.flaming?FIRE:0)|(d.killed?KILLED:0)|(d.split?SPLIT:0)|(d.elite?MUTANT:0)|(d.wave?SHOCK:0)|
        (d.charged?CHARGED:0)|(d.fury?FURY:0);
      // A fatal cut removes the rig before the next snapshot. Retain the
      // appearance, orientation and local cut plane for the receiving phone.
      a=[0,CUT,d.targetId,d.lookIndex,bits,q(o.x),q(o.y),q(o.z),q(p.x),q(p.y),q(p.z),
         q(b.x,1000),q(b.y,1000),q(b.z,1000),q(u.x,1000),q(u.y,1000),q(u.z,1000),q(wrapped(d.yaw),1000),
         q(Number.isFinite(d.impulse)?Math.max(0,Math.min(1,d.impulse)):.6)];
    }else if(type==='shot'&&p&&d.end){
      a=[0,SHOT,+!!d.partner,q(p.x),q(p.y),q(p.z),q(d.end.x),q(d.end.y),q(d.end.z),gun(d.weapon)];
    }else if(type==='bodyImpact'&&p&&u&&n&&!d.corpse){
      const id=d.victim==='player'?(d.partner?LOCAL_PLAYER:TEAMMATE):d.targetId;
      a=[0,WOUND,id,Math.max(0,zones.indexOf(d.zone)),q(d.damage,10),q(d.hp,10),
        q(p.x),q(p.y),q(p.z),q(u.x),q(u.y),q(u.z),q(n.x),q(n.y),q(n.z),d.burst?2:d.killed?1:0,gun(d.source),d.tier||1];
    }else if(type==='bossSpeech')a=[0,SPEECH,+((game.level===13||!!game.open)&&d.bossId===host.UTRoster.finalRival.id),d.line||0];
    else if(type==='crumble'&&p)a=[0,CRUMBLE,q(p.x),q(p.y),q(p.z)];
    else if(type==='burst'||type==='bossCast'||type==='goreSplash'){
      if(!p)return;
      a=[0,type==='burst'?BURST:type==='bossCast'?CAST:SPLASH,q(p.x),q(p.y),q(p.z)];
      if(type==='burst')a.push(d.notes?1+d.slot:0);
    }else if(!d.partner)return;
    else if(type==='pickup'){
      // A kind the guest cannot name would invalidate the whole frame: skip it.
      const kind=supplies.indexOf(d.kind);
      if(kind<0)return;
      a=[0,PICKUP,kind,q(d.hp,10),q(d.gain)];
    }
    else if(type==='hurt'&&p)a=[0,HURT,q(d.hp,10),q(d.amount,10),q(p.x),q(p.y),q(p.z)];
    else if(type==='lens')a=[0,LENS,q(d.amount)];
    else if(type==='reload')a=[0,RELOAD,q(d.duration),gun(d.weapon)];
    else if(type==='hit'||type==='kill')a=[0,type==='hit'?HIT:KILL];
    if(!a)return;
    a[0]=++c.event;
    if(c.log.length>=MAX_EVENTS)c.log.shift();
    c.log.push({a,until:c.frame+3});
  }
  function encode(c,e,open,shieldUp){
    // Waking changes a combat ID. Keep the original rig and pose across that change.
    let slot=c.slots.get(e);
    if(slot===undefined){
      // Reinforcements reuse their eight numbered slots, after props and sleepers.
      slot=e.id>=EXTRA_ID?c.total+10+e.id-EXTRA_ID:e.isExtra||e.prop?c.next++:e.id;
      c.slots.set(e,slot);
    }
    const p=e.p,r=e.rag?.pos;
    // Joints travel while they move, after a gap in this body's rows and every
    // REFRESH snapshots; otherwise the row carries STILL and no joints.
    let still=false,rest=null;
    if(r){
      rest=c.rest.get(e);
      if(!rest)c.rest.set(e,rest={q:new Int32Array(39),seen:-2,sent:-REFRESH});
      let moved=rest.seen!==c.frame-1||c.frame-rest.sent>=REFRESH;
      for(let i=0;i<39;i++){const v=q(r[i]);if(v!==rest.q[i]){rest.q[i]=v;moved=true}}
      rest.seen=c.frame;
      if(moved)rest.sent=c.frame;else still=true;
    }
    let cuts=0;
    if(e.model?.damageLook?.cutCount)for(let i=0;i<parts.length;i++){
      if(e.model.damageLook.missing(parts[i]))cuts|=1<<i;
    }
    const flags=(e.prop?PROP:0)|(e.pinned?PIN:0)|(e.isExtra?EXTRA:0)|(e.isElite?ELITE:0)|
      (e.isRunner?RUNNER:0)|(e.isBoss?BOSS:0)|(e.falling?FALL:0)|(r?RAG:0)|(still?STILL:0)|(e.phase===2?BAAL:0);
    // A Hound in mid-leap travels with its hop height.
    const a=[slot,e.lookIndex,e.id,flags,q(e.hp,10),q(e.maxHp||e.hp,10),q(p.x),q(p.y+(!r&&e.hop>0?e.hop:0)),q(p.z),
      q(wrapped(e.yaw),1000),q(e.swing)*(e.swingSide?-1:1),e.snap>.02?-Math.max(1,q(e.snap)):q(e.hitTime),q(Math.min(1,(e.deadTime||0)/.69)),
      q(e.mutation),e.rising>0?q(1-e.rising/e.riseDuration):-1,q(e.charge),e.limp==='L'?-1:e.limp==='R'?1:0,cuts+GADGET*(e.model?.gadget|0)];
    a.push((open||e.kindIndex>ELITE_KIND?e.kindIndex:e.isBoss?BOSS_KIND:e.mutation>0||e.isElite?ELITE_KIND:e.isRunner?RUNNER_KIND:0)&15|((e.shielded&&shieldUp||e.mega)&&e.hp>0?SHIELD:0)|GRAB*(e.hp>0?Math.round(3*(e.grab||0)):0));
    a.push(e.trip>0?q(host.UTReactions.tripPose(e)):0,q(e.twist||0));
    if(r&&!still)for(let i=0;i<39;i++)a.push(rest.q[i]-a[6+i%3]);
    return a;
  }
  // Interest culling (open world only). The live crowd is capped at 24 by
  // the waves, so the distance test alone keeps it under MAX_ACTORS; the
  // corpses keep only the nearest MAX_CORPSES inside CORPSE_RANGE.
  function interesting(e,viewer,range){
    if(!viewer||e.isBoss||e.shielded)return true;
    const dx=e.p.x-viewer.x,dz=e.p.z-viewer.z;
    return dx*dx+dz*dz<=range*range;
  }
  // The short list lives in the game's channel, so no fallen rig outlives its match.
  function pickCorpses(c,list,viewer){
    const nearCorpses=c.near,nearDistance=c.nearDistance;
    nearCorpses.length=nearDistance.length=0;
    for(const e of list){
      if(e.gibbed)continue;
      const d=(e.p.x-viewer.x)**2+(e.p.z-viewer.z)**2;
      if(d>CORPSE_RANGE*CORPSE_RANGE)continue;
      let i=nearCorpses.length;
      if(i===MAX_CORPSES){if(d>=nearDistance[i-1])continue;i--}
      // Insertion keeps the short list ordered by distance.
      while(i>0&&nearDistance[i-1]>d){nearCorpses[i]=nearCorpses[i-1];nearDistance[i]=nearDistance[i-1];i--}
      nearCorpses[i]=e;nearDistance[i]=d;
      if(nearCorpses.length>MAX_CORPSES){nearCorpses.length=nearDistance.length=MAX_CORPSES}
    }
    return nearCorpses;
  }
  // Open world: gunfire, wounds and gore far from the guest are neither seen
  // nor heard there. The players' own wounds and boss bursts always travel.
  function remote(a,viewer){
    const t=a[1];let x,z;
    if(t===SHOT){x=a[3];z=a[5]}
    else if(t===WOUND){if(a[2]===LOCAL_PLAYER||a[2]===TEAMMATE)return false;x=a[6];z=a[8]}
    else if(t===BURST&&!a[5]||t===SPLASH){x=a[2];z=a[4]}
    else return false;
    const dx=x-viewer.x*100,dz=z-viewer.z*100;
    if(dx*dx+dz*dz<=EVENT_RANGE*EVENT_RANGE)return false;
    if(t!==SHOT)return true;
    const ex=a[6]-viewer.x*100,ez=a[8]-viewer.z*100;   // a shot also counts where it lands
    return ex*ex+ez*ez>EVENT_RANGE*EVENT_RANGE;
  }
  // One bit per mission of the level, in sector order.
  function taskMask(world){
    let mask=0,bit=0;
    if(world.journey)for(const list of world.tasks)for(const q of list){if(q.done)mask|=1<<bit;bit++}
    return mask;
  }
  // viewer: the guest's confirmed position in the open world (null = no culling).
  function snapshot(game,world,viewer=null){
    const c=channel(game),actors=[],broken=[],shots=[],visuals=[],bolts=[];
    const open=!!game.open,shieldUp=!(game.twinPower>0);
    if(!open)viewer=null;
    c.frame++;
    if(viewer){
      for(const e of game._npcs)if(!e.gibbed&&actors.length<MAX_ACTORS&&interesting(e,viewer,INTEREST))actors.push(encode(c,e,true,shieldUp));
      for(const e of pickCorpses(c,game._corpses,viewer))if(actors.length<MAX_ACTORS)actors.push(encode(c,e,true,shieldUp));
      c.near.length=c.nearDistance.length=0;
    }else for(const list of [game._propsList,game._npcs,game._corpses]){
      if(list)for(const e of list)if(!e.gibbed)actors.push(encode(c,e,open,shieldUp));
    }
    // Broken props: new ones for three snapshots, the whole list every REFRESH.
    // The guest only ever adds breaks, so a partial list is enough.
    // The open world sends the complete set as a bitset (world.sceneFrame B).
    const all=!open&&c.frame%REFRESH===1;
    for(const p of world._props||[])if(p.destroyed){
      let at=c.broken.get(p.id);
      if(at===undefined)c.broken.set(p.id,at=c.frame);
      if(all||c.frame-at<3)broken.push(p.id);
    }
    for(const e of game._npcs)if(e.isBoss&&e.hp>0){
      const offset=STRIDE*e.slot,{shots:volley,visuals:cues}=e.encounter;
      for(let i=0;i<volley.length;i++){
        const s=volley[i];if(!s.active)continue;
        const p=s.root.position,r=s.root.quaternion;
        shots.push([offset+i,q(p.x),q(p.y),q(p.z),q(r.x,1000),q(r.y,1000),q(r.z,1000),q(r.w,1000)]);
      }
      for(let i=0;i<cues.length;i++){
        const o=cues[i];if(!o.visible)continue;
        const p=o.position,r=o.scale;
        visuals.push([offset+i,q(p.x),q(p.y),q(p.z),q(r.x),q(r.y),q(r.z),q(wrapped(o.rotation.y),1000),
          q(o.material?.opacity),o.material?.color.getHex()||0]);
      }
    }
    for(let i=0;i<game.bolts.length;i++){
      const m=game.bolts[i].mesh;
      if(m.visible)bolts.push([i,q(m.position.x),q(m.position.y),q(m.position.z)]);
    }
    while(c.log.length&&c.log[0].until<c.frame)c.log.shift();
    // Full snapshots restore a travelling wave even after a lost launch frame.
    // 0 is the host, 1 the guest, independently of camera or current character pose.
    let fronts;
    if(game.waves)for(let slot=0;slot<2;slot++){
      const w=game.waves[slot];
      if(w?.active)(fronts??=[]).push([slot,q(w.x),q(w.y),q(w.z),q(wrapped(w.yaw),1000),q(w.distance),+!!w.flaming]);
    }
    const events=[];
    for(const x of c.log)if(!viewer||!remote(x.a,viewer))events.push(x.a);
    return {v:VERSION,f:fronts,t:c.frame,l:game.level,w:world.sceneFrame(),p:game.pickupFrame(),c:visuals,o:bolts,
      m:world.convoy&&!world.convoy.prop.destroyed?q(world.convoy.s):0,g:world.gatesOpen??+!!world.sectorGate?.open,k:taskMask(world),x:+!!game.exitMarker,a:actors,b:broken,s:shots,e:events};
  }
  const int=(v,lo,hi)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi;
  const list=(a,n)=>Array.isArray(a)&&a.length<=n;
  function valid(frame,last,maxProp,level,total,recipes,seen,projectiles,cues,open=false){
    const A=open?openLimits.actor:levelLimits.actor,E=open?openLimits.event:levelLimits.event,base=ROW;
    if(!frame||frame.v!==VERSION||frame.l!==level||!int(frame.t,last+1,2147483647)||!int(frame.g,0,4)||!int(frame.k??0,0,1048575)||!int(frame.m??0,0,20000)||!int(frame.x,0,1)||
       !list(frame.a,seen.length)||!list(frame.b,maxProp)||!list(frame.s,projectiles.length)||!list(frame.c,cues.length)||
       !list(frame.o,16)||!list(frame.e,MAX_EVENTS))return false;
    seen.fill(0);
    let prior=0;
    const elite=!open&&host.ArcCombat.hasElite(level);
    for(const a of frame.a){
      if(!Array.isArray(a)||!int(a[0],0,seen.length-1)||seen[a[0]]||!int(a[1],0,7)||
        !int(a[3],0,1023)||(a[3]&STILL)&&!(a[3]&RAG)||a.length!==((a[3]&RAG)&&!(a[3]&STILL)?base+39:base)||
        !int(a[4],0,100000)||!int(a[5],a[4],100000)||!int(a[9],-3142,3142)||!int(a[10],-100,100)||
        !int(a[11],-100,100)||!int(a[12],0,100)||!int(a[13],0,100)||!int(a[14],-1,100)||
        !int(a[15],0,100)||!int(a[16],-1,1)||!int(a[17],0,GADGET*5-1)||!int(a[base-2],-100,100)||!int(a[base-1],-100,100))return false;
      const [slot,,id,flags]=a,boss=slot>=total&&slot<total+recipes.length;
      if(!!(flags&BOSS)!==boss||!!(flags&(PROP|EXTRA))!==(slot>=total+2)||(flags&BAAL)&&(!boss||open||level!==6))return false;
      // Any regular slot may hold a special; the kind must agree with the flags.
      const kind=a[18]&15;
      if(!int(a[18],0,127)||kind>SPIN_KIND||open&&kind===SPIN_KIND||(kind===BOSS_KIND)!==boss||(a[18]&SHIELD)&&kind!==SENTINEL_KIND&&kind!==SPIN_KIND||
        (a[13]||flags&ELITE)&&kind!==ELITE_KIND||(flags&RUNNER)&&kind!==RUNNER_KIND&&(open||kind!==ELITE_KIND))return false;
      if(!open&&(a[13]||flags&ELITE)&&(!elite||slot>=total||(slot+1)%10!==0))return false;
      if(slot>=total+10){
        if(open||flags&PROP||id!==EXTRA_ID+slot-total-10)return false;
      }else if(slot>=total+2){
        if(flags&PROP?!int(id,-208,-201):!int(id,9000,9003))return false;
      }else if(slot!==id||slot===total+1&&!boss)return false;
      for(let j=6;j<9;j++)if(!int(a[j],-A,A))return false;
      for(let j=base;j<a.length;j++)if(!int(a[j],-2000,2000))return false;
      seen[slot]=1;
    }
    for(const id of frame.b){
      if(!int(id,prior+1,maxProp))return false;
      prior=id;
    }
    let used=0,rivalUsed=0;
    for(const s of frame.s){
      if(!Array.isArray(s)||s.length!==8||!int(s[0],0,projectiles.length-1)||!projectiles[s[0]])return false;
      const bit=1<<(s[0]%STRIDE);
      if((s[0]<STRIDE?used:rivalUsed)&bit)return false;
      if(s[0]<STRIDE)used|=bit;else rivalUsed|=bit;
      for(let i=1;i<4;i++)if(!int(s[i],-E,E))return false;
      for(let i=4;i<8;i++)if(!int(s[i],-1000,1000))return false;
      if(Math.abs(Math.hypot(s[4],s[5],s[6],s[7])-1000)>2)return false;
    }
    for(const s of frame.c){
      if(!Array.isArray(s)||s.length!==10||!int(s[0],0,cues.length-1)||!cues[s[0]])return false;
      for(let i=1;i<4;i++)if(!int(s[i],-E,E))return false;
      for(let i=4;i<8;i++)if(!int(s[i],-12000,12000))return false;
      if(!int(s[8],0,100)||!int(s[9],0,0xffffff))return false;
    }
    for(const s of frame.o){
      if(!Array.isArray(s)||s.length!==4||!int(s[0],0,15))return false;
      for(let i=1;i<4;i++)if(!int(s[i],-E,E))return false;
    }
    prior=0;
    const foe=id=>int(id,0,total+recipes.length-1)||int(id,9000,9003)||!open&&int(id,EXTRA_ID,EXTRA_ID+EXTRA_SLOTS-1);
    const lastGun=host.ArcCombat.order.length-1;
    for(const a of frame.e){
      if(!Array.isArray(a)||!int(a[0],prior+1,2147483647)||!int(a[1],1,lengths.length-1)||a.length!==lengths[a[1]])return false;
      for(let i=2;i<a.length;i++){
        const max=a[1]===WOUND&&(i===4||i===5)?100000:a[1]===PICKUP&&i===4?17000:E;
        if(!int(a[i],-E,max))return false;
      }
      if(a[1]===SWING&&(!int(a[2],0,1)||!int(a[3],0,MOVE_LAST)||!int(a[4],0,1)))return false;
      if(a[1]===SLOGAN&&(open||!foe(a[2])||!int(a[3],0,slogans().length-1)))return false;
      if(a[1]===ABILITY&&(!int(a[2],0,1)||!int(a[3],1,3)||a.slice(4).some(v=>!int(v,-A,A))))return false;
      if(a[1]===STAGE&&(!int(a[2],0,2)||!int(a[3],0,recipes.length-1)||!int(a[4],0,3)||!int(a[5],-A,A)||!int(a[6],-A,A)||!int(a[7],-A,A)))return false;
      if(a[1]===POWER&&(!open||!int(a[2],0,1)||!int(a[3],0,9)||!int(a[4],0,600)||a[3]===7&&a[4]!==0))return false;
      if(a[1]===KUNAI&&(!int(a[2],0,1)||!int(a[3],-A,A)||!int(a[4],-A,A)||!int(a[5],-A,A)||!int(a[6],-3142,3142)||!int(a[7],1,8)))return false;
      if(a[1]===PARRY&&(!int(a[2],0,1)||!int(a[3],0,1)||!int(a[4],-A,A)||!int(a[5],-A,A)||!int(a[6],-A,A)))return false;
      if(a[1]===WAVE&&(!int(a[2],0,1)||!int(a[3],0,1)||!int(a[4],-A,A)||!int(a[5],-A,A)||!int(a[6],-A,A)))return false;
      if(a[1]===IMMUNE&&(!foe(a[2])||!int(a[3],-A,A)||!int(a[4],-A,A)||!int(a[5],-A,A)))return false;
      if(a[1]===CUT){
        if(!foe(a[2]))return false;
        if(!int(a[3],0,7)||!int(a[4],0,255)||((a[4]&SPLIT)&&!(a[4]&KILLED))||!int(a[17],-3142,3142)||!int(a[18],0,100))return false;
        for(let i=5;i<=10;i++)if(Math.abs(a[i])>A)return false;
        for(let i=11;i<=14;i+=3)if(Math.abs(Math.hypot(a[i],a[i+1],a[i+2])-1000)>2)return false;
      }
      if(a[1]===WOUND){
        if(a[2]!==LOCAL_PLAYER&&a[2]!==TEAMMATE&&!foe(a[2]))return false;
        for(let i=9;i<=14;i++)if(Math.abs(a[i])>100)return false;
      }
      // 2.0: upgraded health reaches 150 (UTUpgrades maxHp), so hp and damage in tenths go to 1500.
      if(a[1]===HURT&&(!int(a[2],0,HP10)||!int(a[3],0,HP10)))return false;
      if(a[1]===SPEECH){
        const recipe=recipes[a[2]];
        if(!recipe||(recipe.worldVoice?a[3]!==0:!int(a[3],1,recipe.catchphrases.length)))return false;
      }
      if(a[1]===SHOT&&(!int(a[2],0,1)||!int(a[9],0,lastGun)||host.ArcCombat.order[a[9]]==='sword')||
         a[1]===WOUND&&(!int(a[3],0,zones.length-1)||!int(a[15],0,2)||a[4]<0||a[5]<0||!int(a[16],0,lastGun)||!int(a[17],1,3))||
         a[1]===RELOAD&&(!int(a[2],1,500)||!int(a[3],0,lastGun)||host.ArcCombat.order[a[3]]==='sword')||a[1]===LENS&&!int(a[2],0,100)||
         a[1]===BURST&&!int(a[5],0,recipes.length)||a[1]===PICKUP&&(!int(a[2],0,supplies.length-1)||!int(a[3],0,HP10)||a[4]<0))return false;
      prior=a[0];
    }
    return true;
  }
  // tiers: [host, guest] Skanderbeg tiers from the hello kits (moves 8-11,
  // the fury bit and thrown blades are refused for a lower tier).
  // styles: [host, guest] 0 Skanderbeg, 1 Samurai (moves 12-23, no blades).
  function create({scene,world,player,level=1,mode='levels',mateSword=false,tiers=[3,3],styles=[],effect=()=>{},playZombieVoice,releaseZombieVoice}){
    const open=mode==='open';
    if(open){
      if(!world.open||!host.UTOpenWaves)throw new Error('La replica del mondo aperto richiede openworld.js e ow-waves.js');
      level=1;
    }
    const looks=host.ARCADE_BODIES.zombies,recipes=open?openRecipes():[host.UTRoster.levelBosses[level-1]];
    if(!open&&level===13)recipes.push(host.UTRoster.finalRival);
    const group=new T.Group();
    group.name=(open?'Città':['Villa','Nave','Uffici','Parlamento'][Math.min(3,Math.floor((level-1)/3))])+' · ospite';
    scene.add(group);world.bindReplica(true);
    const fx=host.ArcFX.createWorldFX(scene,world),loot=host.ArcCombat.createPickupReplica(world,group,level);
    const cuts=player.sword||mateSword?host.UTSwordFX?.create(scene,world,fx):null;
    const waveFx=player.sword||mateSword?host.UTWaveFX?.create(scene,world,fx):null;
    const fronts=waveFx?Array.from({length:2},()=>({seen:0,start:new T.Vector3(),goal:new T.Vector3(),
      t:0,distance:0,previous:0,yaw:0,flaming:false})):null;
    const total=open?openTotal():host.ArcCombat.coopQuota(level),incoming=new Uint8Array(total+10+(open?0:EXTRA_SLOTS));
    const show=!open&&host.UTPolitics?.createShow(scene,world),met=new Set();
    const bars=host.UTEncounters.eliteBars(group,open?8:Math.floor(total/10));
    // Armoured, Brutes and the Sentinel share the host's six bars (open world).
    const heavyBars=host.UTEncounters.eliteBars(group,6);
    const heavyList=[],heavyProxies=Array.from({length:6},()=>({isElite:true,hp:0,maxHp:1,model:null,p:{x:0,y:0,z:0}}));
    // Reserve the same bounded number of regular actors as the host and one
    // sleeper per look. The open world has no sleepers; its host keeps at
    // most eight bodies per look (pool of 64), live and fallen together.
    const perLook=open?8:Math.min(6,Math.ceil(total/looks.length))+1;
    const regular=looks.length*perLook,budgetSize=regular+recipes.length;
    const pools=looks.map(()=>[]),all=[],positions=[],live=[],wanted=new Uint8Array(8);
    const ground=(x,z,y)=>world.footHeight?.(x,z,y)??y;
    const slots=Array.from({length:incoming.length},(_,key)=>({
      key,p:new T.Vector3(),goal:new T.Vector3(),joints:new Float32Array(39),pose:{footHeight:ground},
      model:null,seen:0,hp:0,cuts:0,hit:false,mutation:0,rag:false,blood:false,kind:0,shield:false,scale:1
    }));
    const limit=open?openLimits.actor:levelLimits.actor;
    const plainTrait={scale:1,anim:1},kinds=Object.keys(host.UTCombatEconomy.KIND_INDEX),traits=(open?host.UTOpenWaves?.TRAITS:host.UTPolitics?.TRAITS)||{};
    const bosses=slots.slice(total,total+recipes.length),at=new T.Vector3(),normal=new T.Vector3(),dir=new T.Vector3(),end=new T.Vector3();
    const cutOut=new T.Vector3(),transient=cuts?{p:new T.Vector3(),pose:{footHeight:ground},vx:0,vz:0,hp:0,scale:1}:null;
    const cutOpts={charged:false,impulse:.6,force:true};
    // Thrown blades (T1): a visual pool on the guest, fed by KUNAI events.
    const MOVES=host.UTSwordMoves,kunaiPool=cuts&&MOVES?.createKunai?MOVES.createKunai(16):null;
    const PW=host.UTPowerUps;
    const skillShow=host.UTAbilities.createShow(scene);
    const seenProps=new Uint8Array((world._props?.length||0)+1);
    const exitMaterial=new T.MeshBasicMaterial({color:0x61eed0,transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide});
    const marker=new T.Group(),ring=new T.Mesh(new T.RingGeometry(.76,.87,32),exitMaterial);
    const arrow=new T.Mesh(new T.ConeGeometry(.19,.42,5),exitMaterial);
    ring.rotation.x=-Math.PI*.5;arrow.rotation.z=Math.PI;arrow.position.y=1.65;
    marker.add(ring,arrow);marker.name='Uscita · ospite';marker.visible=false;group.add(marker);
    if(world.exit){marker.position.copy(world.exit);marker.position.y+=.055}
    const projectiles=[],cues=[];
    const boltGeo=new T.IcosahedronGeometry(.095,1),boltMat=new T.MeshBasicMaterial({color:0x7cead4});
    const bolts=Array.from({length:16},()=>{
      const root=new T.Mesh(boltGeo,boltMat);root.visible=false;group.add(root);
      return {root,goal:new T.Vector3(),seen:0};
    });
    const rods=new T.InstancedMesh(new T.CylinderGeometry(.017,.019,.72,6),
      new T.MeshStandardMaterial({color:0x5b2f19,roughness:.86,metalness:.38}),8);
    rods.count=0;rods.frustumCulled=false;group.add(rods);
    const stamp=new T.Object3D();
    let last=0,event=0,clock=0,loading=0,disposed=false,convoyGoal=0;
    function build(i,recipe){
      const look=looks[i];
      const m=recipe?host.ArcActors.create({...look,sex:'Uomo',build:1},true,2,{boss:recipe}):host.ArcActors.create(look,true,1,{kinds:open||'arcade'});
      m.root.visible=false;m.damageLook?.prepare?.();group.add(m.root);all.push(m);
      if(!recipe){m.prepareRise?.();pools[i].push(m)}
      return m;
    }
    function prepareStage(budget=Infinity){
      if(disposed)return false;
      const deadline=performance.now()+budget;
      while(loading<budgetSize){
        if(loading<regular)build(loading%looks.length);
        else{
          const slot=loading-regular,b=bosses[slot],recipe=recipes[slot],base=recipe.visualRecipe.baseArchetype;
          const i=base?looks.findIndex(l=>'z'+l.archetypeId===base):(level-1)%looks.length;
          b.isBoss=true;b.slot=slot;b.duel=bosses.length===2;b.scale=2;b.recipe=recipe;b.phase=1;b.lookIndex=i;
          b.rig=build(i,recipe);b.bossName=b.rig.root.name=recipe.displayName;
          b.encounter=host.UTEncounters.create(b,{world,player,group,fx,emit:()=>{},speed:.9,acts:!!world.journey&&!open});
          const {shots,visuals}=b.encounter;
          for(let j=0;j<shots.length;j++)projectiles[slot*STRIDE+j]={root:shots[j].root,goal:new T.Vector3(),q:new T.Quaternion(),seen:0};
          for(let j=0;j<visuals.length;j++)cues[slot*STRIDE+j]=visuals[j];
        }
        loading++;
        if(performance.now()>=deadline)return loading===budgetSize;
      }
      return true;
    }
    function release(e){
      if(!e.model)return;
      if(!e.isBoss)releaseZombieVoice?.(e);
      if(e.isBoss&&e.hp>0)effect('bossSilence',{actor:e.model});
      e.hp=0;e.model.root.visible=false;e.model.stopSpeaking?.();e.model.ragdollRelease?.();
      e.model.setElite?.(false);e.model.damageLook?.reset?.();
      e.model.setGadget?.(0);
      if(!e.isBoss&&e.kind){e.model.setShield?.(false);e.model.setKind?.('normal',1)}
      if(!e.isBoss)pools[e.lookIndex].push(e.model);
      e.kind=0;e.shield=false;e.scale=e.isBoss?2:1;
      e.model=null;e.rag=false;e.blood=false;e.cuts=e.seen=e.mutation=0;
    }
    function pose(e,dt){
      const s=e.pose;
      s.x=e.p.x;s.y=e.p.y;s.z=e.p.z;s.yaw=e.yaw;
      s.vx=e.vx;s.vz=e.vz;s.speed=Math.hypot(e.vx,e.vz);s.moving=s.speed>.045;
      s.isBoss=e.isBoss;s.airborne=e.falling;s.footHeight=e.falling?null:ground;
      s.bossPhase=e.phase||0;s.charge=e.charge;s.isElite=e.isElite;s.mutation=e.mutation;
      e.model.update(dt,s);
    }
    // Joint offsets follow the 21 fields of the row.
    const base=ROW,away={x:0,y:0,z:0};
    function readActor(a,t){
      const e=slots[a[0]],flags=a[3],prop=!!(flags&PROP),old=e.seen!==0;
      const yaw=a[9]/1000,wasPinned=e.pinned,wasProp=e.prop,wasFalling=e.falling;
      if(!e.model){
        if(e.isBoss)e.model=e.rig;
        else e.model=pools[a[1]].pop();
        e.nextVoice=clock;
      }
      e.id=a[2];e.lookIndex=a[1];e.archetypeId=looks[e.lookIndex].archetypeId;e.seen=t;
      if(e.isBoss&&e.hp>0&&a[4]===0)effect('bossSilence',{actor:e.model});
      if((flags&BAAL)&&e.phase===1){
        e.phase=2;e.scale=2.35;e.bossName=e.model.root.name=e.recipe.phase2.displayName;
        e.model.setBossPhase(2);effect('bossLand',{at:e.p,phase:2});fx.dust(e.p,12);
      }
      e.hit=false;e.lost=old?Math.max(0,e.hp-a[4]/10):0;
      e.hp=a[4]/10;e.maxHp=a[5]/10;e.prop=prop;e.pinned=!!(flags&PIN);e.falling=!!(flags&FALL);
      e.goal.set(a[6]/100,a[7]/100,a[8]/100);e.goalYaw=yaw;
      if(!old||e.p.distanceToSquared(e.goal)>9||old&&wasProp&&!prop){
        e.p.copy(e.goal);e.yaw=yaw;
      }
      e.vx=e.vz=0;e.isElite=!!(flags&ELITE);e.isExtra=!!(flags&EXTRA);e.charge=a[15]/100;
      e.pose.animRate=e.isBoss?.9:flags&RUNNER?1.43:1;
      e.pose.grab=(a[18]>>5)/3;
      if(!e.isBoss){
        // Kind and shield change only at spawn, with the Twin Power or a broken shield.
        const kind=a[18]&15,shield=!!(a[18]&SHIELD),trait=traits[kinds[kind]]||plainTrait;
        if(kind!==e.kind){e.kind=kind;e.scale=trait.scale;e.model.setKind?.(kinds[kind],trait.scale);e.shield=!shield}
        if(shield!==e.shield){
          // The megaphone flies off here too, like a wig.
          if(e.shield&&!shield&&old&&kind===SPIN_KIND&&e.hp>=0&&e.model.megaphone){
            away.x=-Math.sin(e.yaw);away.z=-Math.cos(e.yaw);
            fx.gadget?.(e.model.megaphone,away,e.p.y);effect('gadget',{at:e.p,kind:5});
          }
          e.shield=shield;e.model.setShield?.(shield);
        }
        e.heavy=!!trait.heavy;if(trait!==plainTrait||open)e.pose.animRate=Math.min(2.5,trait.anim||1);
        if(!open&&trait!==plainTrait&&!met.has(kind)){
          met.add(kind);const who=host.UTRoster.arcadeSpecials?.find(s=>s.kind===kinds[kind]);
          if(who)effect('banner',{text:who.name+': '+who.hint});
        }
      }
      e.pose.limp=a[16]<0?'L':a[16]>0?'R':null;
      e.pose.swing=Math.abs(a[10])/100;e.pose.swingSide=+(a[10]<0);
      // A head hit travels in the sign: the flinch fades with the whip of the neck.
      e.pose.hit=Math.abs(a[11])/100;e.pose.snap=a[11]<0?-a[11]/100:0;
      e.pose.trip=a[base-2]/100;e.pose.twist=a[base-1]/100;e.pose.dead=a[12]/100;e.pose.rise=a[14]<0?undefined:a[14]/100;
      const growth=a[13]/100;
      if(e.mutation!==growth){
        if(e.mutation<.23&&growth>=.23)effect('eliteMutation',{at:e.p});
        if(e.mutation<.51&&growth>=.51){
          at.set(e.p.x,e.p.y+1.28,e.p.z);fx.light(at,2.1,0xe6462c,2.4,12);fx.dust(at,2,0x6a2b28);
        }
        e.mutation=growth;e.model.setEliteProgress?.(growth);
        if(e.isElite)e.model.setElite?.(true);
      }
      const cuts=a[17]%GADGET,gadget=a[17]/GADGET|0;
      if(!e.isBoss&&gadget!==(e.model.gadget|0)){
        // Knocked off on the host's phone: here it flies away from the wearer's face.
        if(old&&!gadget){
          away.x=-Math.sin(e.yaw);away.z=-Math.cos(e.yaw);
          fx.gadget?.(e.model.gadgetMesh,away,e.p.y);effect('gadget',{at:e.p,kind:e.model.gadget});
        }
        e.model.setGadget?.(gadget);
      }
      if(e.cuts!==cuts){
        for(let i=0;i<parts.length;i++)if((cuts&~e.cuts)&(1<<i))e.model.damageLook?.removePart?.(parts[i]);
        e.cuts=cuts;
      }
      if(old&&wasProp&&!prop){
        e.model.beginRise?.(wasPinned);effect('ambush',{at:e.p,wall:wasPinned});
        e.nextVoice=clock;
      }
      // STILL keeps the last joints. Without any (a lost refresh) the body keeps
      // its death pose until the next full row.
      if(flags&RAG&&(!(flags&STILL)||e.rag)){
        let dirty=!e.rag;
        if(!(flags&STILL))for(let i=0;i<39;i++){
          const v=Math.fround((a[6+i%3]+a[base+i])/100);
          if(v!==e.joints[i])dirty=true;
          e.joints[i]=v;
        }
        e.p.copy(e.goal);
        if(dirty)e.model.ragdollPose(e.joints,e.p.y);
        if(!e.blood){
          e.blood=true;fx.pool(e.p.x,e.p.y,e.p.z,.63,4);
        }
        e.rag=true;
      }else{
        if(!old||e.rag)pose(e,0);
        e.rag=false;
      }
      e.model.root.visible=true;
      if(e.isBoss&&old&&wasFalling&&!e.falling){effect('bossLand',{at:e.goal});fx.dust(e.goal,10)}
      if(e.hp>0){positions.push(e.p);live.push(e)}
    }
    function wound(e,zone,damage,hp,lethal,id=0,source='pistol',tier=1){
      const person=id===LOCAL_PLAYER||id===TEAMMATE;
      const data={at,direction:dir,normal,zone,bone:zone==='torso'?'spine':zone,damage,hp,
       actor:e?.model,victim:person?'player':'zombie',targetId:person?'player':e?.id??id,
       source:person?'touch':source,killed:!!lethal,lethal:!!lethal,tier};
      if(!person){
        if(e)e.hit=true;
        const carried=source==='sword'&&lethal!==2&&!!fx.slash;
        if(!carried)fx.impactMist(at,dir,normal);
        if(lethal===2)fx.burst(at,dir,ground(at.x,at.z,at.y));
        else{
          if(lethal||!(e?.isBoss||e?.isElite||e?.mutation))e?.model.damageLook?.hit(data);
          const floor=ground(at.x,at.z,at.y);
          // Away from whoever holds the blade: opposite the outward normal.
          if(carried)fx.slash(at,dir,cutOut.copy(normal).negate(),lethal?1.15:.6,floor);
          else fx.blood(at,dir,normal,source,floor,zone);
        }
      }
      effect(id===TEAMMATE?'mateImpact':'bodyImpact',data);
    }
    function cut(a,split){
      const flags=a[4],fire=!!(flags&FIRE);
      if(!cuts||(!split&&!fire))return;
      const id=a[2],look=a[3];
      let e=slots.find(v=>v.seen&&v.id===id);
      if(!e&&split){
        // A sleeper may rise and be defeated before its first live pose.
        // Borrow an idle rig for this instant only. Its halves are copied.
        const model=pools[look].pop();
        if(!model)return;
        e=transient;e.id=id;e.model=model;e.lookIndex=look;e.yaw=a[17]/1000;
        e.isElite=!!(flags&MUTANT);
        e.p.set(a[5]/100,a[6]/100,a[7]/100);
        model.setElite?.(e.isElite);model.root.visible=true;pose(e,0);
      }
      if(!e)return;
      // Preserve the local section through the interpolated guest model.
      at.set((a[8]-a[5])/100,(a[9]-a[6])/100,(a[10]-a[7])/100).add(e.p);
      normal.set(a[11],a[12],a[13]).normalize();dir.set(a[14],a[15],a[16]).normalize();
      // The host already authorised this cut: skip the local per-frame budget.
      cutOpts.charged=!!(flags&CHARGED);cutOpts.impulse=a[18]/100;
      // Marks of the host (combat.js): delayed cut, body torn open.
      cutOpts.still=!cutOpts.charged&&a[18]===1?.85:0;cutOpts.tear=!cutOpts.charged&&a[18]===2;
      cuts.hit(e,at,normal,dir,fire,split,cutOpts);
      if(split&&!cutOpts.still)fx.pool(e.p.x,ground(e.p.x,e.p.z,e.p.y),e.p.z,.82,5);
      if(e===transient)release(e);
    }
    function replay(a){
      switch(a[1]){
        case WAVE:
          effect('swordWave',{partner:!a[2],flaming:!!a[3],at:at.set(a[4]/100,a[5]/100,a[6]/100)});
          break;
        case SWING:effect('swordSwing',{partner:!a[2],slash:a[3],flaming:!!a[4]});break;
        case POWER:{
          const c=PW?.catalog?.[a[3]],seconds=a[4]/10;
          if(!c)break;
          effect('power',{partner:!a[2],kind:a[3],id:c.id,name:c.name,icon:c.icon,color:c.color,seconds,
            text:a[3]===7?c.name+'!':c.name+'! '+Math.ceil(seconds)+' s'});
          break;
        }
        case KUNAI:{
          at.set(a[3]/100,a[4]/100,a[5]/100);
          if(kunaiPool){
            const fan=MOVES.KUNAI_FAN?.[a[7]>=8?1:0]||{spread:.87};
            MOVES.throwKunai(kunaiPool,at.x,at.y,at.z,a[6]/1000,a[7],fan.spread,a[2]);
          }
          effect('kunai',{partner:!a[2],at,yaw:a[6]/1000,count:a[7]});
          break;
        }
        case PARRY:effect('swordParry',{partner:!a[2],perfect:!!a[3],at:at.set(a[4]/100,a[5]/100,a[6]/100)});break;
        case IMMUNE:{
          const target=slots.find(e=>e.seen===last&&e.id===a[2]);
          target?.model?.flashShield?.();
          at.set(a[3]/100,a[4]/100,a[5]/100);
          effect('immune',{targetId:a[2],kind:kinds[target?.kind]||'sentinel',at});
          break;
        }
        case SLOGAN:{
          const target=slots.find(e=>e.seen===last&&e.id===a[2]),text=slogans()[a[3]];
          if(target&&text){show?.say(target,text);effect('slogan',{at:target.p,targetId:a[2],line:a[3],text})}
          break;
        }
        case ABILITY:{
          at.set(a[4]/100,a[5]/100,a[6]/100);end.set(a[7]/100,a[8]/100,a[9]/100);
          const spec=host.UTAbilities.LIST[a[3]];
          skillShow.play(a[3],at,end);
          effect('ability',{partner:!a[2],ability:a[3],id:spec.id,at,to:end});
          if(a[2])effect('banner',{text:spec.name.toUpperCase()});
          break;
        }
        case STAGE:{
          const type=STAGE_CUES[a[2]],recipe=recipes[a[3]];
          at.set(a[5]/100,a[6]/100,a[7]/100);
          if(type==='bossAct'){
            const line=recipe.actBanners?.[a[4]-2];if(line)effect('banner',{text:line});
            effect(type,{at,slot:a[3],act:a[4],bossId:recipe.id});
          }else effect(type,{at,slot:a[3],bossId:recipe.id,partner:type==='reflect'&&!a[4]});
          break;
        }
        case CUT:{
          if(!(a[4]&SPLIT))cut(a,false);
          effect('swordHit',{partner:!(a[4]&FROM_GUEST),targetId:a[2],wave:!!(a[4]&SHOCK),flaming:!!(a[4]&FIRE),killed:!!(a[4]&KILLED),
            charged:!!(a[4]&CHARGED),fury:!!(a[4]&FURY)});
          break;
        }
        case SHOT:{
          at.set(a[3]/100,a[4]/100,a[5]/100);end.set(a[6]/100,a[7]/100,a[8]/100);
          dir.subVectors(end,at);if(dir.lengthSq()<1e-6)return;dir.normalize();
          const weapon=host.ArcCombat.order[a[9]];
          fx.shot(weapon,at,dir);if(weapon!=='launcher')fx.trace(at,end,weapon);
          effect(a[2]?'shot':'mateShot',{at,end,direction:dir,weapon});break;
        }
        case WOUND:{
          at.set(a[6]/100,a[7]/100,a[8]/100);
          dir.set(a[9],a[10],a[11]).normalize();normal.set(a[12],a[13],a[14]).normalize();
          const target=slots.find(e=>e.seen===last&&e.id===a[2]);
          wound(target,zones[a[3]],a[4]/10,a[5]/10,a[15],a[2],host.ArcCombat.order[a[16]],a[17]);break;
        }
        case SPEECH:{
          const b=bosses[a[2]],recipe=b.recipe;
          if(b.hp>0)effect('bossSpeech',{actor:b.model,bossId:recipe.id,voiceId:recipe.voiceId||recipe.id,
            line:a[3],text:recipe.catchphrases?.[a[3]-1],worldVoice:recipe.worldVoice,at:b.p,phase:b.phase});
          break;
        }
        case HURT:effect('hurt',{at:at.set(a[4]/100,a[5]/100,a[6]/100),hp:a[2]/10,amount:a[3]/10});break;
        case LENS:effect('lens',{amount:a[2]/100});break;
        case RELOAD:effect('reload',{weapon:host.ArcCombat.order[a[3]],duration:a[2]/100});break;
        case PICKUP:effect('pickup',{kind:supplies[a[2]],hp:a[3]/10,gain:a[4]/100});break;
        case CRUMBLE:effect('crumble',{at:at.set(a[2]/100,a[3]/100,a[4]/100)});break;
        case HIT:effect('hit',{});break;
        case KILL:effect('kill',{});break;
        case BURST:case CAST:case SPLASH:{
          at.set(a[2]/100,a[3]/100,a[4]/100);
          if(a[1]===BURST){fx.explode(at);if(a[5])bosses[a[5]-1].encounter.flutter(at)}
          effect(a[1]===BURST?'burst':a[1]===CAST?'bossCast':'goreSplash',{at});break;
        }
      }
    }
    function validFronts(rows){
      if(rows===undefined)return true;
      if(!fronts||!list(rows,2))return false;
      let prior=-1;
      for(const row of rows){
        if(!Array.isArray(row)||row.length!==7||!int(row[0],prior+1,1)||!(row[0]?player.sword:mateSword)||
           !int(row[4],-3142,3142)||!int(row[5],0,host.UTSword.waveRange*100)||!int(row[6],0,1))return false;
        for(let i=1;i<=3;i++)if(!int(row[i],-limit,limit))return false;
        prior=row[0];
      }
      return true;
    }
    function syncFronts(rows,previous){
      if(rows)for(const row of rows){
        const f=fronts[row[0]],distance=row[5]/100;
        // Interpolate confirmed positions only. Never extrapolate beyond a wall.
        const fresh=!f.seen||f.seen!==previous||distance<f.distance||last-previous>2;
        f.start.lerp(f.goal,f.t);f.previous+=(f.distance-f.previous)*f.t;
        f.goal.set(row[1]/100,row[2]/100,row[3]/100);
        if(fresh){f.start.copy(f.goal);f.previous=distance}
        f.distance=distance;f.yaw=row[4]/1000;f.flaming=!!row[6];f.seen=last;f.t=0;
      }
      for(let i=0;i<fronts.length;i++){
        const f=fronts[i];
        if(f.seen&&f.seen!==last){waveFx.hide(i);f.seen=0}
      }
    }
    function animateFronts(dt){
      for(let i=0;i<fronts.length;i++){
        const f=fronts[i];if(!f.seen)continue;
        f.t=Math.min(1,f.t+dt*20);
        at.lerpVectors(f.start,f.goal,f.t);
        waveFx.show(i,at.x,at.y,at.z,f.yaw,f.previous+(f.distance-f.previous)*f.t,f.flaming);
      }
    }
    function apply(frame){
      if(disposed||!prepareStage()||!valid(frame,last,seenProps.length-1,level,total,recipes,incoming,projectiles,cues,open)||
          !world.validScene(frame.w)||!validFronts(frame.f))return false;
      wanted.fill(0);
      for(const row of frame.a){
        const e=slots[row[0]];
        if((e.seen||e.isBoss)&&e.lookIndex!==row[1])return false;
        if(!e.isBoss&&++wanted[row[1]]>perLook)return false;
      }
      // Both players can use Skanderbeg. Only the host can report impacts.
      for(const a of frame.e){
        if(a[1]!==CUT&&a[1]!==SWING&&a[1]!==WAVE&&a[1]!==PARRY&&a[1]!==KUNAI)continue;
        const guest=a[1]===CUT?a[4]&FROM_GUEST:a[2],tier=tiers[guest?1:0]|0,style=styles[guest?1:0];
        if(!(guest?player.sword:mateSword))return false;
        // 2.0 tiers: ninja moves and blades need T1, the Turbine and the fury T3.
        if(a[1]===SWING&&!moveAllowed(a[3],tier,style)||a[1]===KUNAI&&(tier<1||style===1)||a[1]===CUT&&(a[4]&FURY)&&tier<3)return false;
      }
      if(!loot.apply(frame.p))return false;
      // Split before recycling a missing rig, once even if the event is
      // repeated in a later packet. Other effects replay in event order.
      if(cuts)for(const a of frame.e)if(a[0]>event&&a[1]===CUT&&(a[4]&SPLIT))cut(a,true);
      const previous=last;last=frame.t;positions.length=live.length=0;
      if(fronts)syncFronts(frame.f,previous);
      for(const e of slots)if(e.seen&&!incoming[e.key])release(e);
      marker.visible=!!(frame.x&&world.exit);
      if(world.journey){
        // Missions and gates of a journey level: both only move forward.
        for(let left=4;left--&&world.gatesOpen<frame.g;)world.openSectorGate();
        let bit=0;
        for(const [sector,list] of world.tasks.entries())for(let i=0;i<list.length;i++,bit++)
          if(frame.k>>bit&1&&!list[i].done)world.completeTask(sector,i);
      }else if(frame.g&&!world.sectorGate.open)world.openSectorGate();
      for(const id of frame.b){
        if(seenProps[id])continue;
        seenProps[id]=1;
        const b=world.breakProp(id);
        if(b)fx.propDebris(b.center,b.materialType,b.count,b.origin,b);
        const rule=b&&!open&&host.UTSatire?.RULES[b.satire];
        if(rule?.burst){fx.paper?.(rule.burst,b.center,b.origin);effect(rule.greed?'greed':'papers',{at:b.center,kind:b.satire,count:0})}
      }
      if(!open&&world.convoy)convoyGoal=frame.m/100;
      // A building the host saw collapse: shake and rumble here too (once).
      if(open&&Array.isArray(frame.w?.[0]))for(const id of frame.w[0]){
        const rec=world.open.structures?.[id];
        if(!rec||rec.collapsed||rec.queued||rec.landmark)continue;
        effect('collapse',{id,at:at.set(rec.x,0,rec.z),sx:rec.sx,sz:rec.sz,yaw:rec.yaw,h:rec.h,kind:'building',partner:true});
      }
      world.applyScene(frame.w,fx);
      for(const row of frame.a)readActor(row,last);
      for(const o of cues)if(o)o.visible=false;
      for(const a of frame.c){
        const o=cues[a[0]];o.visible=true;
        o.position.set(a[1]/100,a[2]/100,a[3]/100);o.scale.set(a[4]/100,a[5]/100,a[6]/100);
        o.rotation.y=a[7]/1000;
        if(o.material){o.material.opacity=a[8]/100;o.material.color.setHex(a[9])}
      }
      for(const a of frame.o){
        const o=bolts[a[0]];o.goal.set(a[1]/100,a[2]/100,a[3]/100);
        if(!previous||o.seen!==previous||o.root.position.distanceToSquared(o.goal)>4)o.root.position.copy(o.goal);
        o.root.visible=true;o.seen=last;
      }
      for(const o of bolts)if(o.seen!==last)o.root.visible=false;
      for(const s of frame.s){
        const o=projectiles[s[0]];
        o.goal.set(s[1]/100,s[2]/100,s[3]/100);o.q.set(s[4]/1000,s[5]/1000,s[6]/1000,s[7]/1000).normalize();
        if(!previous||o.seen!==previous||o.root.position.distanceToSquared(o.goal)>4){
          o.root.position.copy(o.goal);o.root.quaternion.copy(o.q);
        }
        o.root.visible=true;o.seen=last;
      }
      for(const o of projectiles)if(o&&o.seen!==last)o.root.visible=false;
      for(const a of frame.e)if(a[0]>event){event=a[0];replay(a)}
      for(const e of slots)if(e.seen===last&&e.lost&&!e.hit){
        at.copy(e.p);at.y+=e.isBoss?2.3:1.13;
        dir.subVectors(at,player).normalize();normal.copy(dir).negate();
        wound(e,'torso',e.lost,e.hp,e.hp<=0?1:0);
      }
      return true;
    }
    function update(dt){
      if(disposed||loading<budgetSize||!last||!(dt>0)||!Number.isFinite(dt))return;
      dt=Math.min(.12,dt);clock+=dt;
      const blend=1-Math.exp(-dt*29);
      let pins=0;
      for(const e of slots){
        if(!e.seen)continue;
        const d=(e.p.x-player.x)**2+(e.p.z-player.z)**2;
        e.model.root.visible=e.hp>0||d<(e.prop?225:900);
        if(e.rag){
          if(e.pinned&&e.model.root.visible&&pins<8){
            stamp.position.set(e.joints[3],e.joints[4],e.joints[5]);
            stamp.rotation.set(Math.PI/2+.1,e.yaw,0,'YXZ');stamp.updateMatrix();
            rods.setMatrixAt(pins++,stamp.matrix);
          }
          continue;
        }
        const x=e.p.x,z=e.p.z;
        e.p.lerp(e.goal,blend);e.yaw+=wrapped(e.goalYaw-e.yaw)*blend;
        e.vx=(e.p.x-x)/dt;e.vz=(e.p.z-z)/dt;
        pose(e,dt);
        if(!e.isBoss&&e.hp>0&&e.archetypeId<=5&&clock>=e.nextVoice){
          e.nextVoice=clock+(d<1600&&playZombieVoice?.(e)?15:.35);
        }
      }
      rods.count=pins;if(pins)rods.instanceMatrix.needsUpdate=true;
      // The viewer culls distant supply crates on the open-world map.
      loot.update(dt,open?player:undefined);
      for(const b of bosses)b.encounter.stepNotes(dt);
      for(const o of bolts)if(o.root.visible)o.root.position.lerp(o.goal,blend);
      for(const o of projectiles)if(o?.root.visible){
        o.root.position.lerp(o.goal,blend);o.root.quaternion.slerp(o.q,blend);
      }
      if(marker.visible){marker.rotation.y=clock*.8;arrow.position.y=1.65+.14*Math.sin(clock*3)}
      if(fronts)animateFronts(dt);
      if(kunaiPool){MOVES.stepKunai(kunaiPool,dt,null);cuts.kunai?.sync?.(kunaiPool,dt)}
      if(!open){
        const c=world.convoy;
        if(c&&!c.prop.destroyed)world.setConvoy(Math.abs(convoyGoal-c.s)>3?convoyGoal:c.s+(convoyGoal-c.s)*blend);
        let clerk=null;for(const e of live)if(e.shield&&e.kind===SENTINEL_KIND){clerk=e;break}
        show?.step(dt,clerk);
      }
      bars.update(live);if(heavyBars)updateHeavyBars();cuts?.update(dt);fx.update(dt);skillShow.update(dt);
    }
    function updateHeavyBars(){
      let n=0;
      for(const e of live){
        if(n===heavyProxies.length)break;
        if(!e.heavy||e.isBoss||e.hp<=0||!e.model.root.visible)continue;
        const proxy=heavyProxies[n];heavyList[n++]=proxy;
        proxy.hp=e.hp;proxy.maxHp=e.maxHp;proxy.model=e.model;
        proxy.p.x=e.p.x;proxy.p.z=e.p.z;proxy.p.y=e.p.y+1.66*(e.scale||1)+.42-2.06;
      }
      heavyList.length=n;heavyBars.update(heavyList);
    }
    function aimDistance(o,d,max=45){
      let nearest=max;
      for(const e of live){
        const scale=e.scale||1,dx=e.p.x-o.x,dy=e.p.y+.92*scale-o.y,dz=e.p.z-o.z;
        const depth=dx*d.x+dy*d.y+dz*d.z;
        if(depth<=0||depth>=nearest)continue;
        if(Math.hypot(dx-d.x*depth,dz-d.z*depth)<.32*scale&&Math.abs(dy-d.y*depth)<.9*scale)nearest=depth;
      }
      return nearest<max?nearest:null;
    }
    function dispose(){
      if(disposed)return;
      disposed=true;positions.length=live.length=0;
      for(const e of slots)if(e.seen)release(e);
      for(const m of all)m.dispose();
      for(const b of bosses)b.encounter?.dispose();
      world.bindReplica(false);loot.dispose();bars.dispose();heavyBars?.dispose();show?.dispose?.();skillShow.dispose();cuts?.dispose();waveFx?.dispose();fx.dispose();
      rods.dispose();rods.geometry.dispose();rods.material.dispose();
      boltGeo.dispose();boltMat.dispose();
      exitMaterial.dispose();ring.geometry.dispose();arrow.geometry.dispose();
      group.removeFromParent();group.clear();
    }
    return {_npcs:slots,prepareStage,apply,update,dispose,aimDistance,actors:()=>positions,kunaiPool,
      pickups:loot.list,_ammoDrops:loot.ammo,get exitMarker(){return marker.visible},
      get liveBoss(){return bosses[0].hp>0?bosses[0]:bosses[1]?.hp>0?bosses[1]:null},
      get liveRival(){return bosses[0].hp>0&&bosses[1]?.hp>0?bosses[1]:null}};
  }
  host.UTReplica={snapshot,capture,create};
})(window);
