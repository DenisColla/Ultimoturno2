/* Boss: ingresso, caduta dal cielo, barre della vita, frasi e comportamento speciale.
 * Lo stato condiviso della partita (M) appartiene a combat.js. */
(function(host){
'use strict';
  const {KIND_INDEX,pistolBaseDamage,BOSS_SCALE,BOSS_SPEED_FACTOR,clamp,flat}=host.UTCombatEconomy;
  function create(M){
    const {library,capsuleEntry,world,player,partner,level,open,OW,coop,clawDamage,riding,duel,inventories,npcs,group,fx,
      emit,heavyBars,bosses,notify,hurtPlayer,applyWorldBreakFX}=M;
    // Two bosses share the finale: level 13's duel and the open world's wave 6.
    const pairBosses=duel||open;
    // I tre atti e il palco valgono nei 13 livelli (docs/BOSS_ED_EROI.md); la città tiene i suoi duelli.
    const acts=!!M.journey&&!open&&!!host.UTBossStage,hall=acts?host.UTBossStage.create(world):null;
    const blow=M.makeContact(),blowOpts={direct:true,blast:0,backfire:true};
    const heavyList=[],heavyProxies=heavyBars?Array.from({length:6},()=>({isElite:true,hp:0,maxHp:1,model:null,p:{x:0,y:0,z:0}})):null;
    function updateHeavyBars(){
      let n=0;
      for(const e of npcs){
        if(n===heavyProxies.length)break;
        if(!e.heavy||e.isBoss||e.hp<=0)continue;
        const q=heavyProxies[n];heavyList[n++]=q;
        q.hp=e.hp;q.maxHp=e.maxHp;q.model=e.model;
        q.p.x=e.p.x;q.p.z=e.p.z;q.p.y=e.p.y+1.66*(e.scale||1)+.42-2.06;
      }
      heavyList.length=n;heavyBars.update(heavyList);
    }
    function focusedBoss(){
      if(M.arrivalPending)return null;
      if(bosses[0]?.hp>0)return bosses[0];
      return bosses[1]?.hp>0?bosses[1]:null;
    }
    function secondBoss(){
      return !M.arrivalPending&&pairBosses&&bosses[0].hp>0&&bosses[1].hp>0?bosses[1]:null;
    }
    function flushTaunt() {
      if(M.tauntBatch>0)return;
      for(const gear of inventories){
        const prev=gear.tauntKills,next=gear.personalKills;gear.tauntKills=next;
        for(let n=prev-prev%3+3;n<=next;n+=3)emit('taunt',{kills:n,partner:gear.guest});
      }
    }
    function bossCaption(boss){
      return boss.phase===2?boss.bossName:(boss.recipe.hudName||boss.bossName);
    }
    // The global stage selects the encounter.
    function prepareBoss(recipe,slot){
      if(!recipe)throw new Error('Boss non configurato per il livello '+level);
      const base=recipe.visualRecipe.baseArchetype;
      const i=base?library.findIndex(s=>'z'+s.archetypeId===base):(level-1)%library.length;
      const settings={...library[i],sex:'Uomo',build:1,archetypeId:library[i].archetypeId};
      const model=ArcActors.create(settings,true,BOSS_SCALE,{boss:recipe});
      model.damageLook?.prepare?.();
      const fortitude=open?OW.BOSS_FORTITUDE:duel?116:60+(level-1)*6;
      const bossMaxHp=Math.round(pistolBaseDamage*fortitude*(coop?1.2:1));
      const e=M.enemyRecord(model,i,{x:0,y:0,z:0},[],bossMaxHp,M.total+slot);
      model.root.name=recipe.displayName;model.root.visible=false;group.add(model.root);
      Object.assign(e,{isBoss:true,kind:'boss',kindIndex:KIND_INDEX.boss,heavy:true,recipe,bossName:recipe.displayName,phase:1,scale:BOSS_SCALE,
        speedFactor:BOSS_SPEED_FACTOR,animRate:BOSS_SPEED_FACTOR,entered:false,falling:false,
        slot,duel:pairBosses,charge:0,nextVoiceAt:Infinity,meleeDamage:duel?Math.round(clawDamage*1.12):clawDamage,
        radius:.27*BOSS_SCALE,height:1.66*BOSS_SCALE,eyeHeight:model.eyeHeight,
        target:new THREE.Vector3(),origin:new THREE.Vector3(),eyes:new THREE.Vector3(),sightTarget:new THREE.Vector3()});
      e.encounter=window.UTEncounters.create(e,{world,player,partner,group,fx,emit,notify,capsuleEntry,
        speed:BOSS_SPEED_FACTOR,acts,stage:hall,
        // La valigetta tornata al mittente: un colpo solo, mai oltre la soglia dell'atto.
        backfire(power,at,guest){
          blow.at.set(e.p.x,e.p.y+e.height*.6,e.p.z);blow.normal.set(Math.sin(e.yaw),0,Math.cos(e.yaw));
          blow.direction.copy(blow.normal).negate();blow.zone='torso';blow.capsuleT=.5;
          M.damage(e,power,'launcher',blow,blowOpts,null,1,guest);
        },hit(contact,amount,at,victim){
          if(!M.finished&&!riding(victim)&&e.hp>0)hurtPlayer(e,contact,amount,at,false,victim);
        }});
      e.ring=e.encounter.ring;
      e.rival=()=>{const o=bosses[1-e.slot];return o?.hp>0&&!o.falling?o:null};
      // Secondo atto: la coalizione. Uomini di fiducia dagli ingressi, uno in più in due.
      e.reinforce=()=>{
        const kinds=level<3?['','']:level<7?['hound','']:level<10?['armored','hound']:['armored','spin','hound'];
        for(let i=0;i<kinds.length+(coop?1:0)-(pairBosses?1:0);i++)M.spawnExtra(kinds[i%kinds.length]);
      };
      return e;
    }
    function enterBoss(){
      // Reserve both landing sites before adding either actor. A crowded
      // entrance must not split the finale into two one-on-one fights.
      for(let i=0;i<bosses.length;i++){
        const e=bosses[i],avoid=i?bosses[0].plan:null;
        const plan=world.planBossDrop(M.waveAnchor(),e.radius,e.height,avoid);
        if(!plan||(avoid&&flat(plan,avoid)<e.radius*2)){M.retryArrival=M.age+.35;return}
        e.plan=plan;
      }
      for(const e of bosses)startFall(e);
      M.arrivalPending=false;
      for(const e of bosses)emit('bossEnter',{at:e.target,targetFloor:e.plan.targetFloor,maxHp:e.maxHp,bossId:e.recipe.id});
      notify();
    }
    function startFall(e){
      const plan=e.plan;e.entered=e.falling=true;e.fallTime=0;
      e.nextFloor=world.storeys-1;
      e.p.x=plan.x;e.p.y=plan.roofTopY+14;e.p.z=plan.z;
      const target=M.waveAnchor();e.yaw=Math.atan2(target.x-plan.x,target.z-plan.z);
      e.ring.position.set(plan.x,plan.targetY+.04,plan.z);e.ring.visible=true;
      e.target.set(plan.x,plan.targetY,plan.z);
      e.model.root.visible=true;npcs.push(e);M.animate(e,0,0,0,0);
    }
    function stepBossFall(e,dt){
      const plan=e.plan;
      e.fallTime+=dt;
      const y=Math.max(plan.targetY,plan.roofTopY+14-12*e.fallTime*e.fallTime);
      // A long frame can cross several floors. Break each exactly once,
      // from the roof down, without passing the landing to the blast system.
      while(e.nextFloor>plan.targetFloor&&y<=e.nextFloor*world.storeyHeight){
        const k=e.nextFloor--,out=world.breachBossFloor(plan,k);
        if(!out?.count)continue;
        const at=e.origin.set(plan.x,k*world.storeyHeight,plan.z);
        applyWorldBreakFX(out,at);
        fx?.debris?.(out,at,1.55);fx?.dust?.(at,12);
        emit('crumble',{at,count:out.count,blast:true,floor:k});
      }
      e.p.y=y;
      e.ring.scale.setScalar(1.03+.22*Math.sin(e.fallTime*15));
      e.ring.material.opacity=.68+.27*Math.sin(e.fallTime*15);
      M.animate(e,dt,0,0,0);
      if(y>plan.targetY)return;
      e.falling=false;e.landedAt=M.age;
      e.navTimer=0;Object.assign(e.lastProgress,e.p);
      fx?.dust?.(e.target,14);
      emit('bossLand',{at:e.target,targetFloor:plan.targetFloor,bossId:e.recipe.id});e.encounter.land();
      if(e.slot===0)M.politics.escort();
      notify();
    }
    function stepBoss(e,dt){
      if(e.falling){stepBossFall(e,dt);return}
      if(e.ring.visible){
        const t=clamp((M.age-e.landedAt)/.6,0,1);
        e.ring.scale.setScalar(.85+5.5*t);e.ring.material.opacity=1-t;e.ring.visible=t<1;
      }
      if(!M.finished)e.encounter.update(dt,M.prey(e));
    }
    const bossNote=boss=>boss?.encounter.scripted&&!boss.falling?host.UTBossStage.note(boss.encounter.act,boss.encounter.status()):'';
    function reflect(who,yaw,reach,wide,guest){let n=0;for(const e of bosses)if(e.entered&&e.hp>0)n+=e.encounter.reflect(who,yaw,reach,wide,guest);return n}
    function intercept(from,ray,max,guest){for(const e of bosses){if(!e.entered||e.hp<=0)continue;const d=e.encounter.shoot(from,ray,max,guest);if(d>0)return d}return 0}
    return {bossNote,reflect,intercept,updateHeavyBars,focusedBoss,secondBoss,flushTaunt,bossCaption,prepareBoss,enterBoss,stepBoss};
  }
  host.UTCombatBosses={create};
})(typeof window==='undefined'?globalThis:window);
