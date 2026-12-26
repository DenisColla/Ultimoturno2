/* Nemici comuni: comparsa, percorsi, inseguimento, morso, imboscate, balzi e separazione tra i corpi.
 * Lo stato condiviso della partita (M) appartiene a combat.js. */
(function(host){
'use strict';
  const {AMBUSH_RANGE,RISE,WALL_RISE,MUTATION,hasElite,seeded,KIND_INDEX,PACE,clamp,flat,validPoint}=host.UTCombatEconomy;
  const RX=host.UTReactions;
  function create(M){
    const {library,standingBody,bodyTouches,npcBody,world,player,getPlayerBody,partner,getPartnerBody,level,playZombieVoice,
      open,OW,training,coop,nextArchetype,tier,clawDamage,swingTime,swingRest,STRIKE,CLAW_REACH,lift,sectors,
      openGrowth,openDeck,npcs,pools,corpses,group,fx,rags,groundFoot,canSee,emit,propOrigin,scratchA,scratchB,bosses,
      notify,recycle,props,hideRebar,hurtPlayer,alive,politics:PO}=M;
    const eliteStage=!open&&hasElite(level);
    const runnerRng=seeded((training?313:level*4217)+String(world.kind||'').length*97+(world.rooms?.length||1)*53);
    const runnerBag=(()=>{
      let bag=[],idx=0,cycle=0;
      function refill(){
        const len=4+(cycle++%2);
        bag.length=len;bag[0]=true;for(let i=1;i<len;i++)bag[i]=false;
        for(let i=len-1;i>0;i--){const j=Math.floor(runnerRng()*(i+1));const t=bag[i];bag[i]=bag[j];bag[j]=t}
        idx=0;
      }
      refill();
      return {next(){if(idx>=bag.length)refill();return bag[idx++]}};
    })();
    const pursuit = training ? 1.49 : 1.332*Math.pow(open?1.09:PACE,tier);
    // Brute shoves: one decaying push per survivor, moved through world.move.
    const knock=[{x:0,z:0,t:0},{x:0,z:0,t:0}];
    const enemyVoices=seeded(level*31103+37),entryDraw=seeded(level*13591+(training?11:53));
    const MAX_CROWD=26,EXTRA_IDS=8,aimPoint={x:0,y:0,z:0};
    const clawContact={direction:new THREE.Vector3(),normal:new THREE.Vector3(),at:new THREE.Vector3(),zone:'shoulders',capsuleT:.5};
    // Keep the fallen pose until the first frame of the rise. Wall bodies
    // land at the clear foothold in front of the panel, never inside it.
    function wake(e,shot){
      if(!e.ambush||M.finished||M.cleared||lift?.riding)return false;
      const r=e.rag,pos=r?.pos,wall=!!(e.pinned&&r?.pins.length);
      const p={...e.place};
      if(!wall&&pos){
        const feet={x:(pos[30]+pos[36])*.5,y:e.p.y,z:(pos[32]+pos[38])*.5};
        if(world.canSpawnAt(feet))Object.assign(p,feet);
        else if(world.canSpawnAt(e.p))Object.assign(p,e.p);
      }
      const hp=training?45:open?44+(level-1)*7:PO.vitality();
      e.model.beginRise?.(wall);
      e.ambush=false;
      const i=props.indexOf(e);if(i>=0)props.splice(i,1);
      hideRebar(e);rags.remove(r);
      Object.assign(e,enemyRecord(e.model,e.lookIndex,p,[],hp,9000+M.ambushWoken++),{
        isExtra:true,corpse:false,prop:false,pinned:false,anchor:null,rag:null,charge:0,
        rising:wall?WALL_RISE:RISE,riseDuration:wall?WALL_RISE:RISE,
        attackTimer:.36,zones:{},limp:null,woke:M.age,navTimer:0
      });
      enemyTraits(e);
      e.model.setGadget?.(RX.gadgetFor(e.lookIndex,e.id));
      e.model.root.visible=true;npcs.push(e);
      animate(e,0,0,0,0);
      emit('ambush',{at:{...p},shot:!!shot,wall,runner:false,elite:false});notify();
      return true;
    }
    function ambushNear(e,p){
      return p.hp>0&&Math.abs(e.p.y-p.y)<.85&&flat(e.p,p)<AMBUSH_RANGE&&visibleAt(e.p,p,1.08);
    }
    function pathBetween(a,b) {
      if(flat(a,b)<.5 && Math.abs(a.y-b.y)<.45)return [b];
      return world.route(a,b)||[];
    }
    // A stationary transformation needs a shorter sightline than a moving
    // wave in the fog. Sample a small arc once per tenth entrance. Prefer a
    // clear view of both the face and the shoulder, in the current sector.
    const revealAngles=[-.24,.26,-.46,.48,0,-.69,.67];
    const revealRanges=[10.4,8.5,12.25];
    function nearTeammate(anchor,p){
      if(!coop)return false;
      const other=anchor===player?partner:player;
      return other.hp>0&&Math.abs(other.y-p.y)<1.8&&flat(other,p)<3.4;
    }
    function mutationEntrance(player){
      if(!world.canSpawnAt||!world.room||!world.floorIndexAt||!world.storeyHeight||player.vy||lift?.riding)return null;
      const sector=world.sectorAt(player);
      if(!training&&sector!==sectors[M.stage])return null;
      const origin=scratchA.set(player.x,player.y+1.4,player.z);
      const floor=world.floorIndexAt(player.y),y=floor*world.storeyHeight;
      if(Math.abs(y-player.y)>.1)return null;
      const side=(M.spawned+1)%20===0?-1:1;
      for(const d of revealRanges)for(const angle of revealAngles){
        const yaw=player.yaw+angle*side;
        const p={x:player.x+d*Math.sin(yaw),y,z:player.z+d*Math.cos(yaw)};
        if(world.sectorAt(p)!==sector||!world.canSpawnAt(p)||nearTeammate(player,p))continue;
        if(npcs.some(e=>e.hp>0&&Math.abs(e.p.y-y)<1.70&&flat(e.p,p)<1.65))continue;
        if(props.some(e=>Math.abs(e.p.y-y)<1&&flat(e.p,p)<1.6))continue;
        if(world.doors?.some(door=>Math.abs(door.y-y)<1&&flat(p,door)<2.1))continue;
        if(!canSee(origin,scratchB.set(p.x,y+1.54,p.z))||!canSee(origin,scratchB.set(p.x,y+.94,p.z)))continue;
        const path=pathBetween(p,player);
        if(path.length)return {p,path,site:{label:world.room(p),floor,sector}};
      }
      return null;
    }
    // The host simulates one shared encounter. A downed participant cannot
    // pin the next wave, the mutation or the boss in the previous sector.
    function waveAnchor(){
      if(!coop||partner.hp<=0)return player;
      if(player.hp<=0||world.sectorAt(player)!==sectors[M.stage]&&world.sectorAt(partner)===sectors[M.stage])return partner;
      return player;
    }
    function pickSpawn(forRelocation,extra=false) {
      const player=waveAnchor();
      const reveal=eliteStage&&!forRelocation&&!extra&&(M.spawned+1)%10===0;
      if(reveal){
        const entry=mutationEntrance(player);
        if(entry)return entry;
      }
      if(M.previousAnchors!==world.spawns){
        M.previousAnchors=world.spawns;
        const anchors=(M.previousAnchors||[]).filter(validPoint);
        M.sites=world.spawnSites?world.spawnSites(anchors.length===M.previousAnchors?.length?M.previousAnchors:anchors):
          anchors.map((anchor,i)=>({anchor,pads:[anchor],floor:Math.round(anchor.y/3.5),label:'Ingresso '+(i+1)}));
        M.squads=[];M.recentSites=[];
      }
      const high=scratchA.set(player.x,player.y+1.35,player.z),ranked=[];
      // Establish three separated approaches before sending the rest of each
      // group. Further waves can reuse rooms after the party has moved on.
      const newGroup=M.squads.length<Math.min(3,M.sites.length),vertical=newGroup&&M.squads.length===2;
      const groupSize=level>=3?3:2;
      const occupied=M.squads.map(s=>s.site);
      const preferLanding=vertical&&entryDraw()<.54;
      for(const site of M.sites){
        const a=site.anchor,dx=a.x-player.x,dz=a.z-player.z;
        const planar=Math.max(.01,Math.hypot(dx,dz)),dy=Math.abs(a.y-player.y);
        const group=M.squads.find(s=>s.site===site);
        let score=entryDraw()*12-Math.min(32,Math.abs(planar-11))*.22;
        if(newGroup){
          if(group)score-=90;
          if(vertical){
            // Start the third group on another level when there is one. An
            // upstairs room and the stair landing lead to different journeys.
            if(dy>1.8)score+=50-Math.max(0,dy-4)*1.6;
            if(preferLanding===!!site.landing)score+=12;
          }else{
            if(dy>1.8)score-=35;
            if(site.landing)score-=10;
          }
          if(M.squads.length){
            let alignment=-1;
            for(const other of occupied){
              const x=other.anchor.x-player.x,z=other.anchor.z-player.z;
              alignment=Math.max(alignment,(x*dx+z*dz)/(Math.max(.01,Math.hypot(x,z))*planar));
            }
            score+=14*(1-alignment);
          }
          const last=M.recentSites.lastIndexOf(site);
          if(last>=0)score-=Math.max(0,8-(M.recentSites.length-1-last));
        }else if(group&&group.count<groupSize){
          score+=48-12*group.count;
        }else if(group)score-=30;
        const pads=[];
        for(const p of site.pads){
          const d=flat(p,player),otherFloor=Math.abs(player.y-p.y)>1.8;
          if((!otherFloor&&d<3.4)||nearTeammate(player,p))continue;
          if(npcs.some(e=>e.hp>0 && Math.abs(e.p.y-p.y)<1.70 && flat(e.p,p)<1.03))continue;
          const visible=canSee(high,scratchB.set(p.x,p.y+1.12,p.z));
          const inFront=(p.x-player.x)*Math.sin(player.yaw)+(p.z-player.z)*Math.cos(player.yaw)>d*.25;
          // A visible reinforcement needs room to approach. In the indoor
          // maps this usually means entering behind a real door or corner.
          if(world.spawnSites && visible&&d<(inFront?12:6.5))continue;
          if(forRelocation&&visible&&(inFront||d<12))continue;
          // Prefer a safe in-view entrance for a transformation.
          const show=reveal&&visible&&inFront&&Math.abs(p.y-player.y)<1.8&&d<19;
          pads.push({p,visible,show,order:entryDraw()+(show?2:visible?0:.45)});
        }
        if(pads.length){
          pads.sort((a,b)=>b.order-a.order);
          ranked.push({site,pads,score:score+(pads[0].show?160:pads[0].visible?0:3)});
        }
      }
      ranked.sort((a,b)=>b.score-a.score);
      for(const entry of ranked)for(const {p} of entry.pads) {
        // A swinging door may now occupy a pad which was clear at map load.
        if(world.canSpawnAt&&!world.canSpawnAt(p))continue;
        const path=pathBetween(p,player);
        if(!path.length)continue;
        if(!forRelocation){
          const group=M.squads.find(s=>s.site===entry.site);
          if(group)group.count++;else M.squads.push({site:entry.site,count:1});
          M.recentSites.push(entry.site);if(M.recentSites.length>9)M.recentSites.shift();
          if(M.squads.reduce((n,s)=>n+s.count,0)>=groupSize*Math.min(3,M.sites.length))M.squads=[];
        }
        return {p,path,site:entry.site};
      }
      return null;
    }
    // Only the scheduled deck advances the runner draw and the tenth slot.
    function enemyTraits(e,forced=''){
      if(open&&!e.isExtra){PO.resetTraits(e);openTraits(e);return}
      e.isRunner=!e.isExtra&&runnerBag.next();
      e.scale=1;e.radius=.27;e.height=1.66;e.heavy=e.shielded=e.pushes=false;
      e.speedFactor=e.isRunner?1.55:1;e.animRate=e.isRunner?1.43:1;
      e.elite=eliteStage&&!e.isExtra&&(M.spawned+1)%10===0;
      e.isElite=false;e.mutation=0;e.waiting=0;e.sightCheck=0;
      e.meleeDamage=clawDamage;
      e.nextVoiceAt=e.archetypeId<=5?M.age:Infinity;
      e.model.setElite?.(false);
      e.kind=e.elite?'elite':e.isRunner?'runner':'normal';e.kindIndex=KIND_INDEX[e.kind];
      if(!e.isExtra||forced)PO.arcadeTraits(e,M.spawned+1,forced);else PO.resetTraits(e);
    }
    // Open-world kinds: the wave's growth times the kind's traits (docs §3).
    // e.kind is assigned by the wave deck before this call.
    function openTraits(e){
      const t=OW.TRAITS[e.kind]||OW.TRAITS.normal,g=openGrowth;
      e.kindIndex=KIND_INDEX[e.kind];
      e.isRunner=e.kind==='runner';e.elite=!!t.mutate;
      e.isElite=false;e.mutation=0;e.waiting=0;e.sightCheck=0;
      e.speedFactor=t.speed*g.speed;e.animRate=Math.min(2.5,t.anim*(1+(g.speed-1)*.5));
      e.maxHp=e.hp=Math.round(e.hp*t.hp*g.hp);
      e.baseDamage=clawDamage*g.dmg;e.meleeDamage=Math.round(e.baseDamage*t.dmg);
      e.scale=t.scale;e.radius=.27*t.scale;e.height=1.66*t.scale;
      e.heavy=!!t.heavy;e.shielded=!!t.shield;e.leapRange=t.leap||0;e.pushes=!!t.push;
      e.leap=0;e.leapCool=1.2;e.hop=0;e.farTime=0;e.immuneAt=0;e.frozen=0;e.slowed=0;
      e.steer||(e.steer={x:0,y:0,z:0});
      e.nextVoiceAt=e.archetypeId<=5?M.age:Infinity;
      e.model.setElite?.(false);
      e.model.setKind?.(e.kind,t.scale);
      if(e.shielded)e.model.setShield?.(M.twinPower<=0);
    }
    function mutate(e,dt,player){
      if(!e.mutation){
        e.waiting+=dt;e.sightCheck-=dt;
        // A short, still silhouette before the convulsion. Give an offscreen
        // arrival time to come into view, but never stall a wave behind a wall.
        if(e.waiting<.50)return;
        if(e.waiting<1.95){
          if(e.sightCheck>0)return;
          e.sightCheck=.10;
          const dx=e.p.x-player.x,dz=e.p.z-player.z;
          if(dx*Math.sin(player.yaw)+dz*Math.cos(player.yaw)<.35*Math.hypot(dx,dz)||
             !visibleAt(e.p,player,1.28))return;
        }
      }
      const old=e.mutation,next=old+dt/MUTATION;
      const t=e.mutation=next>1-1e-8?1:next;
      e.model.setEliteProgress?.(t);
      if(old<.23&&t>=.23)emit('eliteMutation',{at:{...e.p},archetypeId:e.archetypeId});
      if(old<.51&&t>=.51){
        const p=propOrigin.set(e.p.x,e.p.y+1.28,e.p.z);
        fx?.light?.(p,2.1,0xe6462c,2.4,12);
        fx?.dust?.(p,2,0x6a2b28);
      }
      if(t<1)return;
      // Preserve every point of damage taken while changing. No resurrection.
      const lost=e.maxHp-e.hp;e.maxHp*=2.8;e.hp=e.maxHp-lost;
      e.isElite=true;e.meleeDamage=(e.baseDamage??clawDamage)*1.3;
      e.navTimer=0;e.attackTimer=.3;e.model.setElite?.(true);
    }
    function spawn() {
      const entry=open?openEntry(null):pickSpawn(false);if(!entry)return false;
      const archetypeId=nextArchetype(),i=archetypeId-1;
      const pool=pools.get(i);
      if(!pool?.length){
        // Reuse a matching old body if earlier gibs left the pool unbalanced.
        const old=corpses.findIndex(c=>c.lookIndex===i&&!c.isBoss);
        if(old<0){M.remaining++;return false}
        recycle(corpses.splice(old,1)[0]);
      }
      const model=pool.pop();
      model.damageLook?.reset();
      const p={x:entry.p.x,y:entry.p.y,z:entry.p.z};
      const vitality=training?45:open?44+tier*7:PO.vitality();
      const e=enemyRecord(model,i,p,entry.path,vitality,M.spawned);
      if(open)e.kind=openDeck[M.spawned-M.waveStart]||'normal';
      enemyTraits(e);
      model.setGadget?.(RX.gadgetFor(i,M.spawned,e.kind));
      model.root.visible=true;group.add(model.root);npcs.push(e);animate(e,0,0,0,0);
      M.spawned++;emit('spawn',{at:{...p},room:entry.site.label,sector:entry.site.sector,floor:entry.site.floor,landing:!!entry.site.landing,runner:e.isRunner,elite:e.elite,archetypeId,kind:e.kind});
      if(open&&e.shielded)M.sentinelArrived(e);
      notify();return true;
    }
    // Rinforzi fuori quota (scorta del boss, assedio durante una fuga): non contano
    // per l'avanzamento, usano solo corpi già pronti e hanno numeri 9010-9017.
    let extras=0;
    function spawnExtra(kind=''){
      if(open||training||npcs.length>=MAX_CROWD)return null;
      let id=-1;
      for(let k=0;k<EXTRA_IDS&&id<0;k++){const n=9010+(extras+k)%EXTRA_IDS;
        if(!npcs.some(e=>e.id===n)&&!corpses.some(e=>e.id===n)){id=n;extras=(n-9010+1)%EXTRA_IDS}}
      if(id<0){const old=corpses.findIndex(c=>c.id>=9010&&!c.isBoss);if(old<0)return null;id=corpses[old].id;recycle(corpses.splice(old,1)[0])}
      let i=-1;
      for(let k=0;k<library.length&&i<0;k++){const n=(extras*3+k)%library.length;if(pools.get(n)?.length)i=n}
      if(i<0){const old=corpses.findIndex(c=>!c.isBoss);if(old<0)return null;i=corpses[old].lookIndex;recycle(corpses.splice(old,1)[0])}
      const entry=pickSpawn(true)||pickSpawn(false,true);if(!entry)return null;
      const model=pools.get(i).pop();model.damageLook?.reset();
      const p={x:entry.p.x,y:entry.p.y,z:entry.p.z},e=enemyRecord(model,i,p,entry.path,PO.vitality(),id);
      e.isExtra=true;enemyTraits(e,kind);model.setGadget?.(RX.gadgetFor(i,id,e.kind));
      model.root.visible=true;group.add(model.root);npcs.push(e);animate(e,0,0,0,0);
      emit('spawn',{at:{...p},room:entry.site.label,sector:entry.site.sector,floor:entry.site.floor,landing:false,runner:false,elite:false,archetypeId:e.archetypeId,kind:e.kind,extra:true});
      notify();return e;
    }
    function enemyRecord(model,i,p,path,hp,id){
      return {p,model,lookIndex:i,archetypeId:library[i].archetypeId,hp,maxHp:hp,id,
        yaw:Math.atan2(player.x-p.x,player.z-p.z),path,goal:{...player},navTimer:.7+(id%3)*.10,
        attackTimer:.9,swing:0,swingSide:id%2,hitTime:0,deadTime:0,nextTouch:0,contactUntil:0,impulse:0,
        impactDir:{x:0,z:1},impactHeight:.6,stuck:0,attempts:0,lastProgress:{...p},progressClock:0,
        speedFactor:1,isRunner:false,animRate:1,vy:0,
        trip:0,tripSpan:1,tripSide:1,twist:0,snap:0,grab:0,greed:0};
    }
    function animate(e,dt,vx,vz,speed) {
      e.model.update(dt,{...e.p,y:e.hop?e.p.y+e.hop:e.p.y,yaw:e.yaw,speed,vx,vz,moving:speed>.045,
        firing:0,dead:Math.min(1,e.deadTime/.69),swing:e.swing,swingSide:e.swingSide,
        hit:e.hitTime,impactDir:e.impactDir,impactHeight:e.impactHeight,
        trip:RX.tripPose(e),twist:e.twist,snap:e.snap,grab:e.grab,footHeight:e.falling?null:groundFoot,
        airborne:e.falling||e.hop>.04,charge:e.charge,limp:e.limp||null,animRate:e.animRate||1,isBoss:e.isBoss,
        isElite:e.isElite,mutation:e.mutation,rise:e.rising>0?1-e.rising/e.riseDuration:undefined,bossPhase:e.phase||0});
    }
    // Bodies pressing together stop the walk. Damage only comes from a landed claw.
    function touch(e,player) {
      const near=Math.abs(e.p.y-player.y)<1.9&&flat(e.p,player)<(e.isBoss?3.1:2.05);
      if(!near||!visibleAt(e.p,player,1.10))return false;
      if(!bodyTouches(npcBody(e),(player===partner?getPartnerBody:getPlayerBody)?.()||standingBody(player)))return false;
      e.contactUntil=M.age+.18;return true;
    }
    // The raised arm comes down from above the shoulder: the wound opens high on
    // the chest and the push carries down and through.
    function visibleAt(a,b,h){
      return canSee(scratchA.set(a.x,a.y+h,a.z),scratchB.set(b.x,b.y+h,b.z));
    }
    function strike(e,player) {
      let dx=player.x-e.p.x,dz=player.z-e.p.z,len=Math.hypot(dx,dz);
      if(len<1e-4){dx=Math.sin(e.yaw);dz=Math.cos(e.yaw);len=1}
      dx/=len;dz/=len;
      const across=e.swingSide?-1:1,sx=-dz*across*.35,sz=dx*across*.35;
      clawContact.direction.set(dx+sx,-.62,dz+sz).normalize();
      clawContact.at.set(player.x-dx*.19+sx*.3,player.y+1.30,player.z-dz*.19+sz*.3);
      clawContact.normal.set(-dx,.3,-dz).normalize();
      clawContact.attackerZone=e.swingSide?'handR':'handL';clawContact.attackerId=e.id;
      const before=player.hp;
      hurtPlayer(e,clawContact,e.meleeDamage??clawDamage,e.p,true,player);
      // The Brute's blow also throws the survivor back (applied in stepKnock).
      if(e.pushes&&player.hp>0&&player.hp<before){
        const k=player===partner?knock[1]:knock[0];k.x=dx*6.2;k.z=dz*6.2;k.t=.32;
        emit('shove',{at:{x:e.p.x,y:e.p.y,z:e.p.z},partner:player===partner});
      }
    }
    const ringPts=open?Array.from({length:8},()=>({x:0,y:0,z:0})):null;
    const relocPts=open?Array.from({length:4},()=>({x:0,y:0,z:0})):null;
    const openSite={label:'',sector:'A',floor:0,landing:false};
    function nearestSurvivor(p){
      if(!coop||!alive(partner))return alive(player)?player:null;
      if(!alive(player))return partner;
      return (p.x-player.x)**2+(p.z-player.z)**2<=(p.x-partner.x)**2+(p.z-partner.z)**2?player:partner;
    }
    // Never within 14 m of a survivor, never on top of another body.
    function safeSpot(q){
      const S=OW.SPAWN.safe*OW.SPAWN.safe;
      if(alive(player)&&(q.x-player.x)**2+(q.z-player.z)**2<S)return false;
      if(coop&&alive(partner)&&(q.x-partner.x)**2+(q.z-partner.z)**2<S)return false;
      for(const o of npcs)if(o.hp>0&&Math.abs(o.p.y-q.y)<1.7&&(o.p.x-q.x)**2+(o.p.z-q.z)**2<1.06)return false;
      return true;
    }
    function entryFor(q){
      openSite.label=world.open.districtAt?.(q.x,q.z)?.name||'Piazza Grande';
      return {p:{x:q.x,y:q.y,z:q.z},path:[],site:openSite};
    }
    // A new entry (e=null) comes from the ring of the anchor chosen in turn
    // (24-45 m, out of sight first). A relocation (e) lands 20-45 m from the
    // survivor nearest to it.
    function openEntry(e){
      const S=OW.SPAWN,O=world.open;
      if(e){
        const a=nearestSurvivor(e.p);if(!a)return null;
        const n=O.spawnRing(a.x,a.z,S.relocateMin,S.relocateMax,relocPts,relocPts.length,++M.ringSeed);
        for(let i=0;i<n;i++)if(safeSpot(relocPts[i]))return entryFor(relocPts[i]);
        return null;
      }
      if(M.ringNext>=M.ringCount||M.age>=M.ringClock){
        let a=alive(player)?player:partner;
        if(coop){M.ringAnchor=1-M.ringAnchor;if(M.ringAnchor&&alive(partner))a=partner}
        if(!a)return null;
        M.ringCount=O.spawnRing(a.x,a.z,S.min,S.max,ringPts,ringPts.length,++M.ringSeed);M.ringNext=0;M.ringClock=M.age+2.5;
      }
      while(M.ringNext<M.ringCount){const q=ringPts[M.ringNext++];if(safeSpot(q))return entryFor(q)}
      return null;
    }
    // Stragglers beyond 75 m of both survivors for 8 s come back closer, out of sight.
    function openFar(e,dt){
      const S=OW.SPAWN,limit=S.far*S.far;
      let near=Infinity;
      if(alive(player))near=(e.p.x-player.x)**2+(e.p.z-player.z)**2;
      if(coop&&alive(partner))near=Math.min(near,(e.p.x-partner.x)**2+(e.p.z-partner.z)**2);
      if(near<=limit){e.farTime=0;return}
      e.farTime+=dt;if(e.farTime<S.farTime)return;
      e.farTime=0;
      const alt=openEntry(e);if(!alt)return;
      e.p=alt.p;e.path.length=0;e.stuck=0;e.leap=0;e.hop=0;e.vy=0;
      Object.assign(e.lastProgress,e.p);
      emit('relocate',{targetId:e.id,at:{x:e.p.x,y:e.p.y,z:e.p.z}});
    }
    const flowDir={dx:0,dz:0};
    function openSteer(e,target,distance){
      if(distance<3.2&&Math.abs(e.p.y-target.y)<.6&&visibleAt(e.p,target,.72))return target;
      const dir=world.open.flow(target===partner?1:0,e.p.x,e.p.z,flowDir);
      if(!dir)return target;
      e.steer.x=e.p.x+dir.dx*2;e.steer.y=e.p.y;e.steer.z=e.p.z+dir.dz*2;
      return e.steer;
    }
    // Segugio: a 0.42 s pounce of up to 4 m once the prey is in clear view.
    const LEAP_TIME=.42;
    function stepLeap(e,dt,target,distance,sameFloor){
      e.leapCool-=dt;
      if(e.leap<=0){
        if(e.leapCool>0||e.swing>0||!sameFloor||distance>e.leapRange||distance<1.3||!visibleAt(e.p,target,.9))return false;
        const dx=target.x-e.p.x,dz=target.z-e.p.z,len=Math.hypot(dx,dz)||1;
        e.leapX=dx/len;e.leapZ=dz/len;e.leapSpeed=Math.min(e.leapRange,distance-.55)/LEAP_TIME;e.leap=LEAP_TIME;
        e.yaw=Math.atan2(dx,dz);
        emit('leap',{targetId:e.id,at:{x:e.p.x,y:e.p.y,z:e.p.z}});
      }
      e.leap=Math.max(0,e.leap-dt);
      const u=1-e.leap/LEAP_TIME,old=e.p,step=e.leapSpeed*dt;
      e.hop=e.leap>0?Math.sin(Math.PI*u)*.62:0;
      const moved=world.move(old,e.leapX*step,e.leapZ*step,e.radius||.27,true,e.height);
      if(validPoint(moved))e.p=moved;   // world.move returns a fresh point
      if(e.leap<=0){e.leapCool=2.4;e.attackTimer=Math.min(e.attackTimer,.05)}
      const vx=(e.p.x-old.x)/dt,vz=(e.p.z-old.z)/dt;
      animate(e,dt,vx,vz,Math.hypot(vx,vz));
      return true;
    }
    // Separation through a hashed 1.5 m grid, rebuilt once per tick: each
    // zombie reads its 3×3 neighbourhood instead of every other body.
    const SEP_CELL=1.5,SEP_N=256,SEP_MAX=64,sepHead=new Int16Array(SEP_N),sepNext=new Int16Array(SEP_MAX),
      sepItems=new Array(SEP_MAX).fill(null),sepOut={x:0,z:0};
    let sepCount=0,sepStamp=0;
    const sepKey=(i,j)=>(Math.imul(i,73856093)^Math.imul(j,19349663))&(SEP_N-1);
    function buildSeparationGrid(){
      sepHead.fill(-1);sepCount=0;
      for(const e of npcs){
        if(e.hp<=0||e.falling||sepCount===SEP_MAX)continue;
        const k=sepKey(Math.floor(e.p.x/SEP_CELL),Math.floor(e.p.z/SEP_CELL));
        sepItems[sepCount]=e;sepNext[sepCount]=sepHead[k];sepHead[k]=sepCount++;
      }
      for(let i=sepCount;i<SEP_MAX&&sepItems[i];i++)sepItems[i]=null;
    }
    function gridSeparation(e,old){
      let sx=0,sz=0;const ci=Math.floor(old.x/SEP_CELL),cj=Math.floor(old.z/SEP_CELL),stamp=++sepStamp;
      for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
        for(let n=sepHead[sepKey(ci+di,cj+dj)];n>=0;n=sepNext[n]){
          const other=sepItems[n];
          if(other===e||other.sepStamp===stamp)continue;
          other.sepStamp=stamp;
          if(other.hp<=0||Math.abs(other.p.y-old.y)>.8)continue;
          const x=old.x-other.p.x,z=old.z-other.p.z,d=Math.hypot(x,z);
          const spacing=e.duel&&other.duel?e.radius+other.radius+.32:Math.max(.58,(e.radius||.27)+(other.radius||.27)+.04);
          if(d<spacing&&d>.001){sx+=x/d*(spacing-d);sz+=z/d*(spacing-d)}
        }
      }
      sepOut.x=sx;sepOut.z=sz;return sepOut;
    }
    function stepKnock(dt){
      for(let i=0;i<2;i++){
        const k=knock[i],who=i?partner:player;
        if(k.t<=0)continue;
        if(!alive(who)){k.t=0;continue}
        k.t-=dt;
        const moved=world.move(who,k.x*dt,k.z*dt,.28,true);
        if(validPoint(moved)){who.x=moved.x;who.y=moved.y;who.z=moved.z}
        const f=Math.exp(-dt*6);k.x*=f;k.z*=f;
      }
    }
    function prey(e){
      if(!coop)return player;
      if(!e.prey||e.prey.hp<=0||M.age>=e.reconsider){
        const prev=e.prey;
        let next=player;
        if(player.hp<=0)next=partner;
        else if(partner.hp>0){
          const a=Math.hypot(e.p.x-player.x,e.p.y-player.y,e.p.z-player.z);
          const b=Math.hypot(e.p.x-partner.x,e.p.y-partner.y,e.p.z-partner.z);
          if(b<a)next=partner;
          // Office floors have no enemy route through the lift shaft.
          if(lift){
            const floor=world.sectorAt(e.p);
            if(world.sectorAt(player)===floor)next=player;
            if(world.sectorAt(partner)===floor&&(world.sectorAt(player)!==floor||b<a))next=partner;
          }
          // Prefer the other survivor when the nearer one is behind cover and
          // an unobstructed approach exists. Reconsider three times a second.
          const other=next===partner?player:partner;
          if((!lift||world.sectorAt(e.p)===world.sectorAt(other))&&
            !visibleAt(e.p,next,1.1)&&visibleAt(e.p,other,1.1))next=other;
        }
        e.prey=next;e.reconsider=M.age+.32;
        if(prev!==next){
          e.path.length=0;e.navTimer=0;
          if(prev){e.swing=0;e.attackTimer=Math.max(e.attackTimer,.16)}
        }
      }
      return e.prey;
    }
    function track(e,dt,player) {
      const radius=e.radius||.27;
      if(e.hp>0&&e.elite&&!e.isElite){
        e.impulse=0;e.hitTime=Math.max(0,e.hitTime-3*dt);
        mutate(e,dt,player);animate(e,dt,0,0,0);return;
      }
      if(e.impulse>.035&&!e.rag){
        const moved=world.move(e.p,e.impactDir.x*e.impulse*dt,e.impactDir.z*e.impulse*dt,radius,false,e.height);
        if(validPoint(moved))e.p=moved;
        e.impulse*=Math.exp(-dt*6.6);
      }
      RX.step(e,dt);
      if(e.hp<=0){e.deadTime+=dt;if(!e.rag)animate(e,dt,0,0,0);return}
      if(e.charge>0){animate(e,dt,0,0,0);return}
      if(e.rising>0){
        e.rising=e.rising<=dt+1e-8?0:e.rising-dt;
        e.hitTime=Math.max(0,e.hitTime-dt*3);animate(e,dt,0,0,0);return;
      }
      // Frost nova: frozen still (no claw), then slowed to ×0.3.
      if(e.frozen>0){
        e.frozen=Math.max(0,e.frozen-dt);e.swing=0;e.attackTimer=Math.max(e.attackTimer,.25);
        e.hitTime=Math.max(0,e.hitTime-dt*3);animate(e,dt,0,0,0);return;
      }
      if(e.slowed>0)e.slowed=Math.max(0,e.slowed-dt);
      if(!e.isBoss&&playZombieVoice&&M.age>=e.nextVoiceAt){
        const dx=e.p.x-player.x,dy=e.p.y-player.y,dz=e.p.z-player.z;
        const audible=dx*dx+dy*dy+dz*dz<40*40;
        e.nextVoiceAt=M.age+(audible&&playZombieVoice(e)?14+enemyVoices()*7:.27);
      }
      e.hitTime=Math.max(0,e.hitTime-dt*3);e.attackTimer-=dt;
      // Boss senza fiato: fermo e scoperto finché dura la finestra.
      if(e.isBoss&&e.exposed>0){e.swing=0;e.attackTimer=Math.max(e.attackTimer,.45);animate(e,dt,0,0,0);return}
      if(open&&!e.isBoss)openFar(e,dt);
      const distance=flat(e.p,player),sameFloor=Math.abs(e.p.y-player.y)<.85;
      if(!e.isBoss&&(PO.active||e.greed>0)){
        if(PO.greedy(e,dt)||PO.rush(e,dt,player,distance,sameFloor))return;
        if(e.grab>0)e.grab=Math.max(0,e.grab-dt*4);
      }
      const reach=CLAW_REACH*(e.scale||1);
      const inRange=distance<reach+.22&&sameFloor;
      const visible=inRange&&(e.isBoss?
        canSee(e.model.eyePosition(e.eyes),e.sightTarget.set(player.x,player.y+1.1,player.z)):
        visibleAt(e.p,player,1.1));
      const reaching=visible&&distance<reach;
      // Commit to a full overhead swing: raise, slash on STRIKE, recover. Backing
      // away during the raise makes it miss.
      if(e.swing>0){
        const before=e.swing;e.swing=Math.min(1,e.swing+dt/swingTime);
        if(before<STRIKE&&e.swing>=STRIKE){
          if(visible&&M.age+1e-8>=(player===partner?M.mateGrace:M.grace)&&!M.finished)strike(e,player);
          else emit('miss',{at:{...e.p}});
        }
        if(e.swing>=1){e.swing=0;e.attackTimer=swingRest*PO.rest(e)}
      }else if(reaching&&e.attackTimer<=0){e.swing=.001;e.swingSide=1-e.swingSide;emit('swing',{at:{...e.p}})}
      if(touch(e,player)||reaching&&distance<(e.isBoss?1.25:.28)){
        // A Hound that reaches its prey mid-pounce lands there: stepLeap no
        // longer runs, so a pending leap would leave it hanging in the air.
        if(e.leap>0||e.hop>0){e.leap=0;e.hop=0;e.leapCool=2.4}
        e.stuck=0;e.progressClock=0;e.lastProgress={...e.p};
        e.yaw=Math.atan2(player.x-e.p.x,player.z-e.p.z);
        animate(e,dt,0,0,0);return;
      }
      if(e.leapRange&&stepLeap(e,dt,player,distance,sameFloor))return;
      if(PO.active&&!e.isBoss&&PO.preach(e,dt,player,distance,sameFloor))return;
      let to;
      // Open world: the shared flow field replaces per-zombie routes (docs §2).
      if(open&&!e.isBoss)to=openSteer(e,player,distance);
      else{
      const close=flat(e.p,player)<1.50 && Math.abs(e.p.y-player.y)<.17 && visibleAt(e.p,player,.72);
      e.navTimer-=dt;
      // A route has approach waypoints at doors and switchbacks. Keep them
      // while pursuing a stationary target, or a mid-door replan cuts corners.
      const targetMoved=flat(player,e.goal)>1.15 || Math.abs(player.y-e.goal.y)>.48;
      if(!close && e.navTimer<=0 && (targetMoved || !e.path.length)) {
        const spot=e.isBoss?null:PO.aim(e,player,distance,aimPoint),side=spot&&pathBetween(e.p,spot);
        e.path=e.isBoss?world.route(e.p,player,radius):side?.length?side:pathBetween(e.p,player);e.goal={...player};e.navTimer=.70+(e.id%4)*.1;
      }
      while(e.path.length && flat(e.p,e.path[0])<.095 && Math.abs(e.p.y-e.path[0].y)<.44)e.path.shift();
      to=close?player:e.path[0];
      }
      // Shuffle while the arm goes up, lunge into the slash, then stagger.
      const lunge=e.swing<=0?1:e.swing<.38?.45:e.swing<.62?1.65:.3;
      // A limping zombie drags its bad leg: 72% speed, never below 0.75 m/s.
      const pace=pursuit*e.speedFactor*PO.pace(e)*(e.slowed>0?.3:1),speed=(e.limp&&pace>0?Math.max(.75,pace*.72):pace)*lunge*RX.pace(e);
      const old=e.p;
      if(to) {
        let dx=to.x-old.x,dz=to.z-old.z,dist=Math.hypot(dx,dz);
        if(dist>.01) {
          dx/=dist;dz/=dist;
          let sx=0,sz=0;
          if(open){const push=gridSeparation(e,old);sx=push.x;sz=push.z}
          else for(const other of npcs) {
            if(other===e||other.hp<=0||Math.abs(other.p.y-old.y)>.8)continue;
            const x=old.x-other.p.x,z=old.z-other.p.z,d=Math.hypot(x,z);
            const spacing=e.duel&&other.duel?e.radius+other.radius+.32:.58;
            if(d<spacing&&d>.001){sx+=x/d*(spacing-d);sz+=z/d*(spacing-d)}
          }
          dx+=clamp(sx*2,-.48,.48);dz+=clamp(sz*2,-.48,.48);
          const advance=Math.min(dist,dt*speed)/Math.max(1,Math.hypot(dx,dz));
          const moved=world.move(old,dx*advance,dz*advance,radius,true,e.height);
          if(validPoint(moved))e.p={x:moved.x,y:moved.y,z:moved.z};
        }
      }
      if(e.vy<0||e.p.y>=.5){
        const floorY=world.support(e.p.x,e.p.z,e.p.y);
        if(Number.isFinite(floorY)&&(e.vy<0||e.p.y>floorY+.32)){
          e.vy=(e.vy||0)-18*dt;e.p.y+=e.vy*dt;
          if(e.p.y<=floorY){e.p.y=floorY;e.vy=0;e.path=[];e.navTimer=0}
        }else e.vy=0;
      }else e.vy=0;
      const vx=(e.p.x-old.x)/dt,vz=(e.p.z-old.z)/dt,v=Math.hypot(vx,vz);
      if(e.swing>0&&e.swing<.66){
        const a=Math.atan2(player.x-e.p.x,player.z-e.p.z)-e.yaw;
        e.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*10);
      }else if(v>.025) {
        const target=Math.atan2(vx,vz),a=target-e.yaw;
        e.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*7);
      }else if(e.ward&&!to){
        // Un Portaborse al suo posto guarda chi minaccia il protetto.
        const a=Math.atan2(player.x-e.p.x,player.z-e.p.z)-e.yaw;
        e.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*7);e.stuck=0;
      }
      e.progressClock+=dt;
      if(e.progressClock>=1) {
        const displaced=flat(e.lastProgress,e.p)+Math.abs(e.lastProgress.y-e.p.y);
        e.stuck=displaced>.24?0:e.stuck+e.progressClock;
        e.progressClock=0;e.lastProgress={...e.p};
        // A boss is wider than some doorways: pacing in front of one is not
        // progress. Ten seconds out of sight without getting any closer along
        // its route, and it finds another way in.
        if(e.isBoss){
          const seen=canSee(scratchA.set(player.x,player.y+1.4,player.z),scratchB.set(e.p.x,e.p.y+.9,e.p.z));
          let left=0,from=e.p;
          for(let i=0;i<=e.path.length;i++){const q=i<e.path.length?e.path[i]:player;left+=Math.hypot(q.x-from.x,q.y-from.y,q.z-from.z);from=q}
          if(seen||!(left>e.nearestYet-.4)){e.blind=0;e.nearestYet=left}else e.blind++;
          if(e.blind>=10){e.stuck=10;e.blind=0;e.nearestYet=Infinity}
        }
        if(e.stuck>3.5 && e.progressClock===0){e.path=[];e.navTimer=0;}
        const stranded=lift&&!training&&world.sectorAt(e.p)!==sectors[M.stage]&&world.sectorAt(player)===sectors[M.stage];
        if(!e.isExtra&&(stranded||e.stuck>9 && (!canSee(scratchA.set(player.x,player.y+1.4,player.z),
          scratchB.set(e.p.x,e.p.y+.9,e.p.z)) || flat(player,e.p)>13))) {
          const rival=e.duel?bosses[1-e.slot]:null;
          const landing=e.isBoss&&!lift?.riding?world.planBossDrop(player,radius,e.height,rival?.hp>0?rival.p:null):null;
          const alt=e.isBoss?(landing&&{p:landing,path:world.route(landing,player,radius)}):open?openEntry(e):pickSpawn(!stranded);
          if(alt){e.p={x:alt.p.x,y:alt.p.y,z:alt.p.z};e.path=alt.path;e.stuck=0;e.lastProgress={...e.p}}
        }
      }
      animate(e,dt,vx,vz,v);
    }
    return {wake,ambushNear,pathBetween,waveAnchor,spawn,spawnExtra,enemyRecord,animate,strike,buildSeparationGrid,stepKnock,prey,track};
  }
  host.UTCombatAI={create};
})(typeof window==='undefined'?globalThis:window);
