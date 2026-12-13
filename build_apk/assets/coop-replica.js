/* Villa co-op · The host owns the simulation. The guest only poses local models.
 * Positions are sent as integer centimetres, angles as milliradians. A complete
 * snapshot includes all bodies, including 13 joints for each fallen actor. */
(function(host){
  'use strict';
  const T=host.THREE,VERSION=1,MAX_ACTORS=19,MAX_EVENTS=24;
  const PROP=1,PIN=2,EXTRA=4,ELITE=8,RUNNER=16,BOSS=32,FALL=64,RAG=128;
  const SHOT=1,WOUND=2,SPEECH=3,HURT=4,LENS=5,RELOAD=6,HIT=7,KILL=8,BURST=9,CAST=10,SPLASH=11;
  const lengths=[0,9,16,3,7,3,3,2,2,5,5,5];
  const zones=['torso','shoulders','head','neck','armL','armR','foreL','foreR','handL','handR',
    'thighL','thighR','shinL','shinR','footL','footR','hips'];
  const parts=['head','armL','armR','handL','handR','thighL','thighR'];
  const sources=new WeakMap();
  const q=(n,k=100)=>Math.round((Number.isFinite(n)?n:0)*k);
  const wrapped=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function channel(game){
    let c=sources.get(game);
    if(!c){
      c={frame:0,event:0,log:[],slots:new WeakMap(),next:11};
      sources.set(game,c);
    }
    return c;
  }
  // Copy borrowed contact vectors immediately. No strings, URLs or models travel.
  function capture(game,type,d={}){
    if(!game)return;
    const c=channel(game),p=d.at,u=d.direction,n=d.normal;
    let a;
    if(type==='shot'&&p&&d.end){
      a=[0,SHOT,+!!d.partner,q(p.x),q(p.y),q(p.z),q(d.end.x),q(d.end.y),q(d.end.z)];
    }else if(type==='bodyImpact'&&p&&u&&n&&!d.corpse){
      if(d.victim==='player'&&!d.partner)return;
      const id=d.victim==='player'?-999:d.targetId;
      a=[0,WOUND,id,Math.max(0,zones.indexOf(d.zone)),q(d.damage,10),q(d.hp,10),
        q(p.x),q(p.y),q(p.z),q(u.x),q(u.y),q(u.z),q(n.x),q(n.y),q(n.z),d.burst?2:d.killed?1:0];
    }else if(type==='bossSpeech')a=[0,SPEECH,d.line];
    else if(type==='burst'||type==='bossCast'||type==='goreSplash'){
      if(!p)return;
      a=[0,type==='burst'?BURST:type==='bossCast'?CAST:SPLASH,q(p.x),q(p.y),q(p.z)];
    }else if(!d.partner)return;
    else if(type==='hurt'&&p)a=[0,HURT,q(d.hp,10),q(d.amount,10),q(p.x),q(p.y),q(p.z)];
    else if(type==='lens')a=[0,LENS,q(d.amount)];
    else if(type==='reload')a=[0,RELOAD,q(d.duration)];
    else if(type==='hit'||type==='kill')a=[0,type==='hit'?HIT:KILL];
    if(!a)return;
    a[0]=++c.event;
    if(c.log.length>=MAX_EVENTS)c.log.shift();
    c.log.push({a,until:c.frame+3});
  }
  function encode(c,e){
    // Waking changes a combat ID. Keep the original rig and pose across that change.
    let slot=c.slots.get(e);
    if(slot===undefined){
      slot=e.isExtra||e.prop?c.next++:e.id;
      c.slots.set(e,slot);
    }
    const p=e.p,r=e.rag?.pos;
    let cuts=0;
    if(e.model?.damageLook?.cutCount)for(let i=0;i<parts.length;i++){
      if(e.model.damageLook.missing(parts[i]))cuts|=1<<i;
    }
    const flags=(e.prop?PROP:0)|(e.pinned?PIN:0)|(e.isExtra?EXTRA:0)|(e.isElite?ELITE:0)|
      (e.isRunner?RUNNER:0)|(e.isBoss?BOSS:0)|(e.falling?FALL:0)|(r?RAG:0);
    const a=[slot,e.lookIndex,e.id,flags,q(e.hp,10),q(e.maxHp||e.hp,10),q(p.x),q(p.y),q(p.z),
      q(wrapped(e.yaw),1000),q(e.swing)*(e.swingSide?-1:1),q(e.hitTime),q(Math.min(1,(e.deadTime||0)/.69)),
      q(e.mutation),e.rising>0?q(1-e.rising/e.riseDuration):-1,q(e.charge),e.limp==='L'?-1:e.limp==='R'?1:0,cuts];
    if(r)for(let i=0;i<39;i++)a.push(q(r[i])-a[6+i%3]);
    return a;
  }
  function snapshot(game,world){
    const c=channel(game),actors=[],broken=[],shots=[];
    c.frame++;
    for(const list of [game._propsList,game._npcs,game._corpses]){
      if(list)for(const e of list)if(!e.gibbed)actors.push(encode(c,e));
    }
    for(const p of world._props||[])if(p.destroyed)broken.push(p.id);
    const volley=game.liveBoss?.encounter?.shots;
    if(volley)for(let i=0;i<volley.length;i++){
      const s=volley[i];if(!s.active)continue;
      const p=s.root.position,r=s.root.quaternion;
      shots.push([i,q(p.x),q(p.y),q(p.z),q(r.x,1000),q(r.y,1000),q(r.z,1000),q(r.w,1000)]);
    }
    while(c.log.length&&c.log[0].until<c.frame)c.log.shift();
    return {v:VERSION,t:c.frame,g:+!!world.sectorGate?.open,x:+!!game.exitMarker,a:actors,b:broken,s:shots,e:c.log.map(x=>x.a)};
  }
  const int=(v,lo,hi)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi;
  const list=(a,n)=>Array.isArray(a)&&a.length<=n;
  function valid(frame,last,maxProp){
    if(!frame||frame.v!==VERSION||!int(frame.t,last+1,2147483647)||!int(frame.g,0,1)||!int(frame.x,0,1)||
       !list(frame.a,MAX_ACTORS)||!list(frame.b,maxProp)||!list(frame.s,6)||!list(frame.e,MAX_EVENTS))return false;
    let seen=0,used=0,prior=0;
    for(const a of frame.a){
      if(!Array.isArray(a)||!int(a[0],0,18)||seen&(1<<a[0])||!int(a[1],0,7)||!int(a[2],-208,9003)||
        !int(a[3],0,255)||a.length!==(a[3]&RAG?57:18)||!!(a[3]&BOSS)!==(a[0]===10)||
        !int(a[4],0,50000)||!int(a[5],a[4],50000)||!int(a[9],-3142,3142)||!int(a[10],-100,100)||
        !int(a[11],0,100)||!int(a[12],0,100)||!int(a[13],0,100)||!int(a[14],-1,100)||
        !int(a[15],0,100)||!int(a[16],-1,1)||!int(a[17],0,127))return false;
      for(let j=6;j<9;j++)if(!int(a[j],-6400,6400))return false;
      for(let j=18;j<a.length;j++)if(!int(a[j],-2000,2000))return false;
      seen|=1<<a[0];
    }
    for(const id of frame.b){
      if(!int(id,prior+1,maxProp))return false;
      prior=id;
    }
    for(const s of frame.s){
      if(!Array.isArray(s)||s.length!==8||!int(s[0],0,5)||used&(1<<s[0]))return false;
      for(let i=1;i<8;i++)if(!int(s[i],-6400,6400))return false;
      if(Math.abs(Math.hypot(s[4],s[5],s[6],s[7])-1000)>2)return false;
      used|=1<<s[0];
    }
    prior=0;
    const lines=host.UTRoster.levelBosses[0].catchphrases.length;
    for(const a of frame.e){
      if(!Array.isArray(a)||!int(a[0],prior+1,2147483647)||!int(a[1],1,lengths.length-1)||a.length!==lengths[a[1]])return false;
      for(let i=2;i<a.length;i++)if(!int(a[i],-12000,a[1]===WOUND&&(i===4||i===5)?50000:12000))return false;
      if(a[1]===WOUND){
        if(a[2]!==-999&&!int(a[2],0,10)&&!int(a[2],9000,9003))return false;
        for(let i=9;i<=14;i++)if(Math.abs(a[i])>100)return false;
      }
      if(a[1]===HURT&&(!int(a[2],0,1000)||!int(a[3],0,1000)))return false;
      if(a[1]===SPEECH&&!int(a[2],1,lines)||a[1]===SHOT&&!int(a[2],0,1)||
         a[1]===WOUND&&(!int(a[3],0,zones.length-1)||!int(a[15],0,2)||a[4]<0||a[5]<0)||
         a[1]===RELOAD&&!int(a[2],1,300)||a[1]===LENS&&!int(a[2],0,100))return false;
      prior=a[0];
    }
    return true;
  }
  function create({scene,world,player,effect=()=>{},playZombieVoice}){
    const looks=host.ARCADE_BODIES.zombies,recipe=host.UTRoster.levelBosses[0];
    const group=new T.Group();group.name='Villa · ospite';scene.add(group);
    const fx=host.ArcFX.createWorldFX(scene,world);
    const bars=host.UTEncounters.eliteBars(group,1);
    // At most two regular draws per look in level one and one sleeper
    // of each look in the host's shuffled prop deck.
    const pools=looks.map(()=>[]),all=[],positions=[],live=[],wanted=new Uint8Array(8);
    const ground=(x,z,y)=>world.footHeight?.(x,z,y)??y;
    const slots=Array.from({length:MAX_ACTORS},(_,slot)=>({
      slot,p:new T.Vector3(),goal:new T.Vector3(),joints:new Float32Array(39),pose:{footHeight:ground},
      model:null,seen:0,hp:0,cuts:0,hit:false,mutation:0,rag:false,blood:false
    }));
    const boss=slots[10],at=new T.Vector3(),normal=new T.Vector3(),dir=new T.Vector3(),end=new T.Vector3();
    const seenProps=new Uint8Array((world._props?.length||0)+1);
    const exitMaterial=new T.MeshBasicMaterial({color:0x61eed0,transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide});
    const marker=new T.Group(),ring=new T.Mesh(new T.RingGeometry(.76,.87,32),exitMaterial);
    const arrow=new T.Mesh(new T.ConeGeometry(.19,.42,5),exitMaterial);
    ring.rotation.x=-Math.PI*.5;arrow.rotation.z=Math.PI;arrow.position.y=1.65;
    marker.add(ring,arrow);marker.name='Uscita · ospite';marker.visible=false;group.add(marker);
    if(world.exit){marker.position.copy(world.exit);marker.position.y+=.055}
    const signalGeometry=new T.IcosahedronGeometry(1,1);
    const signalMaterial=new T.MeshBasicMaterial({color:0xff9a26,transparent:true,opacity:.85});
    const signal=new T.Mesh(signalGeometry,signalMaterial);signal.visible=false;group.add(signal);
    const rods=new T.InstancedMesh(new T.CylinderGeometry(.017,.019,.72,6),
      new T.MeshStandardMaterial({color:0x5b2f19,roughness:.86,metalness:.38}),8);
    rods.count=0;rods.frustumCulled=false;group.add(rods);
    const stamp=new T.Object3D();
    let last=0,event=0,clock=0,loading=0,disposed=false,encounter=null,projectiles=null,bossModel=null;
    function build(i,isBoss){
      const look=looks[i];
      const m=isBoss?host.ArcActors.create({...look,sex:'Uomo',build:1},true,2,{boss:recipe}):host.ArcActors.create(look,true);
      m.root.visible=false;m.damageLook?.prepare?.();group.add(m.root);all.push(m);
      if(!isBoss){m.prepareRise?.();pools[i].push(m)}
      return m;
    }
    function prepareStage(budget=Infinity){
      if(disposed)return false;
      const deadline=performance.now()+budget;
      while(loading<25){
        if(loading===24){
          bossModel=build(0,true);
          boss.isBoss=true;boss.scale=2;boss.recipe=recipe;boss.phase=1;boss.model=bossModel;
          bossModel.root.name=recipe.displayName;
          // Reuse the original meshes without advancing AI, collisions or attacks.
          encounter=host.UTEncounters.create(boss,{world,player,group,fx,emit:()=>{},speed:.9});
          projectiles=encounter.shots.map(o=>({root:o.root,goal:new T.Vector3(),q:new T.Quaternion(),seen:0}));
        }else build(loading%8,false);
        loading++;
        if(performance.now()>=deadline)return loading===25;
      }
      return true;
    }
    function release(e){
      if(!e.model)return;
      if(e===boss&&e.hp>0)effect('bossSilence',{actor:e.model});
      e.hp=0;e.model.root.visible=false;e.model.stopSpeaking?.();e.model.ragdollRelease?.();
      e.model.setElite?.(false);e.model.damageLook?.reset?.();
      if(e!==boss)pools[e.lookIndex].push(e.model);
      e.model=null;e.rag=false;e.blood=false;e.cuts=e.seen=e.mutation=0;
    }
    function pose(e,dt){
      const s=e.pose;
      s.x=e.p.x;s.y=e.p.y;s.z=e.p.z;s.yaw=e.yaw;
      s.vx=e.vx;s.vz=e.vz;s.speed=Math.hypot(e.vx,e.vz);s.moving=s.speed>.045;
      s.isBoss=e===boss;s.airborne=e.falling;s.footHeight=e.falling?null:ground;
      s.bossPhase=e===boss?1:0;s.charge=e.charge;s.isElite=e.isElite;s.mutation=e.mutation;
      e.model.update(dt,s);
    }
    function readActor(a,t){
      const e=slots[a[0]],flags=a[3],prop=!!(flags&PROP),old=e.seen!==0;
      const yaw=a[9]/1000,wasPinned=e.pinned,wasProp=e.prop,wasFalling=e.falling;
      if(!e.model){
        if(e===boss)e.model=bossModel;
        else e.model=pools[a[1]].pop();
        e.nextVoice=clock;
      }
      e.id=a[2];e.lookIndex=a[1];e.archetypeId=looks[e.lookIndex].archetypeId;e.seen=t;
      if(e===boss&&e.hp>0&&a[4]===0)effect('bossSilence',{actor:e.model});
      e.hit=false;e.lost=old?Math.max(0,e.hp-a[4]/10):0;
      e.hp=a[4]/10;e.maxHp=a[5]/10;e.prop=prop;e.pinned=!!(flags&PIN);e.falling=!!(flags&FALL);
      e.goal.set(a[6]/100,a[7]/100,a[8]/100);e.goalYaw=yaw;
      if(!old||e.p.distanceToSquared(e.goal)>9||old&&wasProp&&!prop){
        e.p.copy(e.goal);e.yaw=yaw;
      }
      e.vx=e.vz=0;e.isElite=!!(flags&ELITE);e.charge=a[15]/100;
      e.pose.animRate=e===boss?.9:flags&RUNNER?1.43:1;
      e.pose.limp=a[16]<0?'L':a[16]>0?'R':null;
      e.pose.swing=Math.abs(a[10])/100;e.pose.swingSide=+(a[10]<0);
      e.pose.hit=a[11]/100;e.pose.dead=a[12]/100;e.pose.rise=a[14]<0?undefined:a[14]/100;
      const growth=a[13]/100;
      if(e.mutation!==growth){
        if(e.mutation<.23&&growth>=.23)effect('eliteMutation',{at:e.p});
        e.mutation=growth;e.model.setEliteProgress?.(growth);
      }
      if(e.cuts!==a[17]){
        for(let i=0;i<parts.length;i++)if((a[17]&~e.cuts)&(1<<i))e.model.damageLook?.removePart?.(parts[i]);
        e.cuts=a[17];
      }
      if(old&&wasProp&&!prop){
        e.model.beginRise?.(wasPinned);effect('ambush',{at:e.p,wall:wasPinned});
        e.nextVoice=clock;
      }
      if(flags&RAG){
        let dirty=!e.rag;
        for(let i=0;i<39;i++){
          const v=Math.fround((a[6+i%3]+a[18+i])/100);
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
      if(e===boss&&old&&wasFalling&&!e.falling){effect('bossLand',{at:e.goal});fx.dust(e.goal,10)}
      if(e.hp>0){positions.push(e.p);live.push(e)}
    }
    function wound(e,zone,damage,hp,lethal,guest=false){
      const data={at,direction:dir,normal,zone,bone:zone==='torso'?'spine':zone,damage,hp,
       actor:e?.model,victim:guest?'player':'zombie',targetId:guest?'player':e?.id,
       source:guest?'touch':'pistol',killed:!!lethal,lethal:!!lethal,tier:1};
      if(!guest){
        if(e)e.hit=true;
        fx.impactMist(at,dir,normal);
        if(lethal===2)fx.burst(at,dir,ground(at.x,at.z,at.y));
        else{
          e?.model.damageLook?.hit(data);
          fx.blood(at,dir,normal,'pistol',ground(at.x,at.z,at.y),zone);
        }
      }
      effect('bodyImpact',data);
    }
    function replay(a){
      switch(a[1]){
        case SHOT:{
          at.set(a[3]/100,a[4]/100,a[5]/100);end.set(a[6]/100,a[7]/100,a[8]/100);
          dir.subVectors(end,at);if(dir.lengthSq()<1e-6)return;dir.normalize();
          fx.shot('pistol',at,dir);fx.trace(at,end,'pistol');
          effect(a[2]?'shot':'mateShot',{at,end,direction:dir,weapon:'pistol'});break;
        }
        case WOUND:{
          at.set(a[6]/100,a[7]/100,a[8]/100);
          dir.set(a[9],a[10],a[11]).normalize();normal.set(a[12],a[13],a[14]).normalize();
          const target=slots.find(e=>e.seen===last&&e.id===a[2]);
          wound(target,zones[a[3]],a[4]/10,a[5]/10,a[15],a[2]===-999);break;
        }
        case SPEECH:{
          if(boss.hp>0)effect('bossSpeech',{actor:boss.model,bossId:recipe.id,voiceId:recipe.id,
            line:a[2],text:recipe.catchphrases[a[2]-1],at:boss.p,phase:1});
          break;
        }
        case HURT:effect('hurt',{at:at.set(a[4]/100,a[5]/100,a[6]/100),hp:a[2]/10,amount:a[3]/10});break;
        case LENS:effect('lens',{amount:a[2]/100});break;
        case RELOAD:effect('reload',{weapon:'pistol',duration:a[2]/100});break;
        case HIT:effect('hit',{});break;
        case KILL:effect('kill',{});break;
        case BURST:case CAST:case SPLASH:{
          at.set(a[2]/100,a[3]/100,a[4]/100);
          if(a[1]===BURST)fx.explode(at);
          effect(a[1]===BURST?'burst':a[1]===CAST?'bossCast':'goreSplash',{at});break;
        }
      }
    }
    function apply(frame){
      if(disposed||!valid(frame,last,seenProps.length-1))return false;
      wanted.fill(0);
      let incoming=0;
      for(const row of frame.a){
        const e=slots[row[0]];
        if(e.seen&&e.lookIndex!==row[1])return false;
        if(e!==boss&&++wanted[row[1]]>3)return false;
        incoming|=1<<row[0];
      }
      prepareStage();
      const previous=last;last=frame.t;positions.length=live.length=0;
      for(const e of slots)if(e.seen&&!(incoming&(1<<e.slot)))release(e);
      marker.visible=!!(frame.x&&world.exit);
      if(frame.g&&!world.sectorGate.open)world.openSectorGate();
      for(const id of frame.b){
        if(seenProps[id])continue;
        seenProps[id]=1;
        const b=world.breakProp(id);
        if(b)fx.propDebris(b.center,b.materialType,b.count,b.origin,b);
      }
      for(const row of frame.a)readActor(row,last);
      for(const s of frame.s){
        const o=projectiles[s[0]];
        o.goal.set(s[1]/100,s[2]/100,s[3]/100);o.q.set(s[4]/1000,s[5]/1000,s[6]/1000,s[7]/1000).normalize();
        if(!previous||o.seen!==previous||o.root.position.distanceToSquared(o.goal)>4){
          o.root.position.copy(o.goal);o.root.quaternion.copy(o.q);
        }
        o.root.visible=true;o.seen=last;
      }
      for(const o of projectiles)if(o.seen!==last)o.root.visible=false;
      for(const a of frame.e)if(a[0]>event){event=a[0];replay(a)}
      for(const e of slots)if(e.seen===last&&e.lost&&!e.hit){
        at.copy(e.p);at.y+=e===boss?2.3:1.13;
        dir.subVectors(at,player).normalize();normal.copy(dir).negate();
        wound(e,'torso',e.lost,e.hp,e.hp<=0?1:0);
      }
      return true;
    }
    function update(dt){
      if(disposed||loading<25||!last||!(dt>0)||!Number.isFinite(dt))return;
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
        if(e!==boss&&e.hp>0&&e.archetypeId<=5&&clock>=e.nextVoice){
          e.nextVoice=clock+(d<1600&&playZombieVoice?.(e)?15:.35);
        }
      }
      rods.count=pins;if(pins)rods.instanceMatrix.needsUpdate=true;
      const landing=boss.hp>0&&boss.falling;
      encounter.ring.visible=landing;
      if(landing){
        encounter.ring.position.set(boss.goal.x,.04,boss.goal.z);
        encounter.ring.scale.setScalar(1.03+.22*Math.sin(clock*15));
      }
      signal.visible=boss.hp>0&&boss.charge>0;
      if(signal.visible){
        signal.position.set(boss.p.x+.83*Math.sin(boss.yaw),boss.p.y+1.92,boss.p.z+.83*Math.cos(boss.yaw));
        signal.scale.setScalar(.08+.21*boss.charge);
      }
      for(const o of projectiles)if(o.root.visible){
        o.root.position.lerp(o.goal,blend);o.root.quaternion.slerp(o.q,blend);
      }
      if(marker.visible){marker.rotation.y=clock*.8;arrow.position.y=1.65+.14*Math.sin(clock*3)}
      bars.update(live);fx.update(dt);
    }
    function aimDistance(o,d,max=45){
      let nearest=max;
      for(const e of live){
        const scale=e===boss?2:1,dx=e.p.x-o.x,dy=e.p.y+.92*scale-o.y,dz=e.p.z-o.z;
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
      encounter?.dispose();bars.dispose();fx.dispose();
      rods.dispose();rods.geometry.dispose();rods.material.dispose();
      signalGeometry.dispose();signalMaterial.dispose();
      exitMaterial.dispose();ring.geometry.dispose();arrow.geometry.dispose();
      group.removeFromParent();group.clear();
    }
    return {prepareStage,apply,update,dispose,aimDistance,actors:()=>positions,
      get liveBoss(){return boss.hp>0?boss:null}};
  }
  host.UTReplica={snapshot,capture,create};
})(window);
