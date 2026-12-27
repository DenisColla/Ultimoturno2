/* Obiettivi della partita: missioni e varchi dell’Arcade, ondate, Sigilli gemelli e potenziamenti
 * del mondo aperto. Lo stato condiviso della partita (M) appartiene a combat.js. */
(function(host){
'use strict';
  const {kit,LEK,economy,flat}=host.UTCombatEconomy;
  function create(M){
    const {makeContact,world,player,partner,OW,PW,coop,capacity,lift,journey,tasks,quotas,openGrowth,openDeck,openSeed,
      deckRng,host,inventories,banner,npcs,fx,liveCount,emit,bosses,loot,notify,finish,damage,alive,powerFlat,worldOut,
      applyWorldBreakFX,hurtPlayer,training,scratchA}=M;
    const {BLOW=.6}=globalThis.UTStages||{};
    const missionPlayers=[null,null],sealLevels=[-1,-1];
    function objective(){
      if(journey)return 'Vai: '+(journey.gates[M.stage]||journey.leave);
      if(lift)return "Prendi l'Ascensore -> Piano "+(M.stage+2);
      if(world.kind==='house')return 'Esci in Giardino!';
      if(world.kind==='ship')return 'Sali sul Ponte Scoperto!';
      return 'Attraversa il passaggio';
    }
    // Missions: stay next to a point, hold an area or break an object. Any
    // living survivor can do it; progress on a point fades, an area pauses.
    const tasksLeft=n=>tasks?.[n]?tasks[n].reduce((sum,q)=>sum+(q.done?0:1),0):0;
    const onTask=(q,who)=>!!who&&who.hp>0&&Math.abs(who.y-q.y)<1.2&&flat(who,q)<=q.radius;
    // Volanti e tastiere: si lavora da fermi, con le mani libere, e il lavoro fatto resta.
    const atWork=(q,who)=>!!who&&world.workAt(who)===q;
    function stepTasks(dt){
      if(!tasks||M.passage||M.cleared)return;
      const list=tasks[M.stage];if(!list)return;
      stepConvoy(dt,list);
      for(let i=0;i<list.length;i++){
        const q=list[i];if(q.done)continue;
        const near=q.hand?atWork(q,player)||coop&&atWork(q,partner):onTask(q,player)||coop&&onTask(q,partner);
        const old=q.progress;
        if(q.prop?.destroyed)q.progress=1;
        else if(q.prop){
          // Un impianto si sfascia: ogni sparo, fendente o spallata toglie vita all'oggetto.
          q.blow=near?(q.blow||0)+dt:0;
          if(q.blow>=BLOW){
            q.blow-=BLOW;
            const b=q.prop.bounds;scratchA.set(q.x,q.y+1,q.z);
            applyWorldBreakFX(world.hitProp(q.prop.id,q.prop.maxHp*BLOW/q.seconds+.01),scratchA);
            emit('crumble',{at:{x:(b.x1+b.x2)*.5,y:q.y+1,z:(b.z1+b.z2)*.5},count:10,wood:q.prop.materialType==='wood'});
          }
          q.progress=q.prop.destroyed?1:Math.min(.99,Math.max(0,1-q.prop.hp/q.prop.maxHp));
        }else if(near)q.progress=Math.min(1,q.progress+dt/q.seconds);
        else if(q.kind!=='hold'&&!q.hand)q.progress=Math.max(0,q.progress-dt*.5);
        if(q.progress<1){if((old*20|0)!==(q.progress*20|0))notify();continue}
        if(q.kind==='slam')slam(q);
        world.completeTask(M.stage,i);
        emit('task',{at:{x:q.x,y:q.y,z:q.z},left:tasksLeft(M.stage)});
        const left=tasksLeft(M.stage);
        banner(left?q.label+': '+(list.length-left)+' / '+list.length:'Missione completata');
        notify();
      }
      tryPassage();
    }
    // L'imposta si chiude di colpo: chi sta entrando dalla finestra viene respinto.
    function slam(q){
      for(const e of npcs){
        if(e.hp<=0||e.isBoss||e.falling||Math.abs(e.p.y-q.y)>1.2)continue;
        const dx=e.p.x-q.x,dz=e.p.z-q.z,d=Math.hypot(dx,dz);if(d>2.6)continue;
        e.impactDir={x:d>.01?dx/d:0,z:d>.01?dz/d:1};e.impulse=5;e.hitTime=1;e.swing=0;e.attackTimer=Math.max(e.attackTimer,1);
      }
      scratchA.set(q.x,q.y+1.2,q.z);fx?.dust?.(scratchA,6);
      emit('crumble',{at:{x:q.x,y:q.y+1.2,z:q.z},count:30,wood:true,blast:true});
    }
    // Il carico corre tra i suoi punti. Se arriva in fondo passa, e ne parte subito un altro
    // con i rinforzi: non si perde la partita, si perde il vantaggio.
    function stepConvoy(dt,list){
      const c=world.convoy;if(!c||c.prop.destroyed||!list.includes(c.q))return;
      if(!c.told){c.told=true;banner('Carico in movimento: fermalo!')}
      const s=c.s+c.speed*dt;
      if(s>=c.length){
        c.laps++;c.prop.hp=c.prop.maxHp;world.setConvoy(0);
        banner('Il carico è passato: ne arriva un altro, scortato');
        for(let i=0;i<2;i++)M.spawnExtra(i?'':'armored');
      }else world.setConvoy(s);
      shoveAside(player,c);
      for(const e of npcs)if(e.hp>0&&!e.isBoss&&!e.falling)shoveAside(e.p,c);
    }
    function shoveAside(p,c){
      const dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz),r=c.w*.5+.3;
      if(d>=r||Math.abs(p.y-c.k*world.storeyHeight)>1)return;
      const k=(r-d)/(d||1),moved=world.move(p,(d?dx:1)*k,(d?dz:0)*k,.27,false);
      if(moved&&Number.isFinite(moved.x)){p.x=moved.x;p.z=moved.z}
    }
    // ---- Fuga a tempo sotto assedio. Scaduto il tempo il luogo brucia: ferite continue
    // finché non si passa il varco, mai una sconfitta immediata.
    let escape=null;
    const blaze={isBoss:false,id:-1,hp:0,p:{x:0,y:0,z:0}},burn=M.makeContact();
    function startEscape(stage){
      const rule=journey?.escape;if(!rule||rule.stage!==stage||escape||training)return;
      escape={rule,left:rule.seconds+(coop?6:0),siege:rule.siege??6,call:.4,boom:.9,burn:0,count:0,stage:M.stage};
      banner(rule.text+' tra '+Math.ceil(escape.left)+' secondi: corri!');
      emit('escape',{phase:'start',seconds:escape.left});notify();
    }
    function stepEscape(dt){
      if(!escape)return;
      const x=escape;
      if(x.rule.stage!=='exit'&&M.stage!==x.stage){
        banner(x.rule.done);emit('escape',{phase:'end',late:x.left<=0});escape=null;notify();return;
      }
      const before=Math.ceil(x.left);x.left=Math.max(0,x.left-dt);
      if((x.call-=dt)<=0&&x.siege>0){x.call=2.4;x.siege--;M.spawnExtra(x.siege%3===1?'hound':'')}
      if((x.boom-=dt)<=0){
        // Scoppi alle spalle, sempre più fitti: solo scena, il danno arriva a tempo scaduto.
        x.boom=x.left>0?1+x.left*.06:.75;const a=++x.count*2.4,o=alive(player)?player:partner,r=4.5+x.count%3;
        scratchA.set(o.x+Math.sin(a)*r,o.y+.5,o.z+Math.cos(a)*r);
        if(world.sectorAt(scratchA)===world.sectorAt(o)){fx?.dust?.(scratchA,9,0xff8a4a);fx?.light?.(scratchA,3.4,0xff7a30,5,7)}
        emit('crumble',{at:{x:scratchA.x,y:scratchA.y,z:scratchA.z},count:50,blast:true});
      }
      if(x.left<=0&&(x.burn-=dt)<=0){
        x.burn=.8;
        for(const who of coop?[player,partner]:[player])if(alive(who)&&!M.finished){
          blaze.p.x=who.x;blaze.p.y=who.y;blaze.p.z=who.z;
          burn.at.set(who.x,who.y+1.1,who.z);burn.direction.set(0,1,0);burn.normal.set(0,-1,0);
          hurtPlayer(blaze,burn,7,blaze.p,false,who);
        }
      }
      if(Math.ceil(x.left)!==before){if(x.left<=5&&x.left>0||!x.left&&before)emit('escape',{phase:'tick',seconds:Math.ceil(x.left)});notify()}
    }
    const escapeText=()=>!escape?'':' · '+(escape.left>0?escape.rule.text+' '+Math.ceil(escape.left)+' s':'Brucia tutto, esci!');
    function tryPassage(){
      if(!M.passage&&M.stage<quotas.length-1&&M.kills>=quotas[M.stage]&&!tasksLeft(M.stage))openPassage();
    }
    function nextTask(who){
      const list=!M.passage&&!M.cleared&&tasks?.[M.stage];if(!list)return null;
      let best=null,range=Infinity;
      for(const q of list){if(q.done)continue;const d=flat(q,who);if(d<range){range=d;best=q}}
      return best;
    }
    function taskText(who){
      const q=nextTask(who);if(!q)return '';
      const list=tasks[M.stage],done=list.length-tasksLeft(M.stage);
      const pct=q.progress>0?' · '+Math.floor(q.progress*100)+'%':'';
      return q.label+(list.length>1?' '+done+'/'+list.length:'')+pct;
    }
    function openPassage(){
      M.passage=true;
      if(lift)world.unlockLift(M.stage+1);else world.openSectorGate();
      M.squads=[];M.recentSites=[];M.previousAnchors=null;M.nextSpawn=.1;
      banner(lift?objective():'Obiettivo: '+objective());
      startEscape(M.stage);
      notify();
    }
    // ---- Sigilli gemelli
    function paintSeals(){
      if(!M.mission)return;
      for(let side=0;side<2;side++){
        const s=side?M.mission.b:M.mission.a;
        const raw=s.lit||M.mission.phase==='done'?1:s.on?.45+.55*M.mission.hold:.3;
        const level=Math.round(raw*20)/20;
        if(level!==sealLevels[side]){sealLevels[side]=level;world.open.setSeal?.(M.mission.pair,side,level)}
      }
    }
    function startMission(){
      const pairs=world.open.sealPairs;if(!pairs?.length)return;
      const both=coop&&alive(partner)&&alive(player);
      const mx=both?(player.x+partner.x)/2:player.x,mz=both?(player.z+partner.z)/2:player.z;
      const i=OW.pickPair(pairs,mx,mz,M.lastPair);if(i<0)return;
      M.lastPair=i;M.mission=OW.createMission(++M.missionSerial,pairs,i,!coop);
      for(const s of [M.mission.a,M.mission.b]){const y=world.support(s.x,s.z,0);s.y=Number.isFinite(y)?y:0}
      sealLevels[0]=sealLevels[1]=-1;paintSeals();
      banner(coop?'Sigilli gemelli: un giocatore per sigillo!':'Sigilli gemelli: attiva il Sigillo A, poi il B');
      emit('mission',{phase:'start',id:M.mission.id,solo:M.mission.solo,a:{x:M.mission.a.x,z:M.mission.a.z},b:{x:M.mission.b.x,z:M.mission.b.z}});
      notify();
    }
    function endMission(){
      if(!M.mission)return;
      world.open.setSeal?.(M.mission.pair,0,0);world.open.setSeal?.(M.mission.pair,1,0);
      emit('mission',{phase:'end',id:M.mission.id});
      M.mission=null;sealLevels[0]=sealLevels[1]=-1;
    }
    function sentinelArrived(e){
      if(M.twinPower>0){e.model.setShield?.(false);return}
      if(!M.mission)startMission();
    }
    function sentinelDown(e){
      for(const o of npcs)if(o!==e&&o.shielded&&o.hp>0)return;
      endMission();
      banner(M.twinPower>0?'Sentinella abbattuta!':'Sentinella abbattuta · sigilli spenti');
    }
    function startPower(){
      M.twinPower=OW.SEAL.power;
      for(const e of npcs)if(e.shielded&&e.hp>0)e.model.setShield?.(false);
      paintSeals();
      banner('POTERE GEMELLO · '+OW.SEAL.power+' s');emit('twinPower',{on:true,seconds:M.twinPower});notify();
    }
    function stepPower(dt){
      if(M.twinPower<=0)return;
      M.twinPower=Math.max(0,M.twinPower-dt);
      if(M.twinPower>0)return;
      emit('twinPower',{on:false,seconds:0});
      let shielded=false;
      for(const e of npcs)if(e.shielded&&e.hp>0){shielded=true;e.model.setShield?.(true)}
      endMission();
      if(shielded){startMission();banner('Lo scudo è tornato: riaccendete i Sigilli!')}
      else banner('Il Potere Gemello si è esaurito');
      notify();
    }
    function stepMissionOpen(dt){
      if(!M.mission||M.mission.phase==='done')return;
      missionPlayers[0]=player;missionPlayers[1]=coop?partner:null;
      const event=OW.stepMission(M.mission,dt,missionPlayers);
      paintSeals();
      if(event==='power')startPower();
      else if(event==='seal'){
        banner('Sigillo A attivo · raggiungi il Sigillo B entro '+OW.SEAL.soloWindow+' s');
        emit('mission',{phase:'seal',id:M.mission.id});notify();
      }else if(event==='reset'){
        banner('Tempo scaduto · riattiva il Sigillo A');
        emit('mission',{phase:'reset',id:M.mission.id});notify();
      }
    }
    // ---- wave clock
    function beginWave(w){
      M.wave=w;M.waveStart=M.spawned;M.waveEnd=Math.min(M.total,M.spawned+OW.waveTotal(w,coop));
      M.waveKillBase=M.kills;OW.growth(w,openGrowth);OW.deck(w,coop,deckRng,openDeck);
      M.bossCue=OW.bosses(w)>0;M.intermission=0;M.nextSpawn=.6;M.ringNext=M.ringCount;
      refreshPowers(w);
      banner('Ondata '+w+'/'+OW.WAVES);
      emit('wave',{wave:w,waves:OW.WAVES,total:M.waveEnd-M.waveStart,bosses:OW.bosses(w)});notify();
    }
    function waveCleared(){
      if(M.wave>=OW.WAVES){if(M.age>=M.lastFallUntil)finish(true);return}
      const bonus=coop?0:OW.bonus(M.wave)*LEK; // In coppia si riscuote alla fine.
      if(bonus)economy.addPoints(bonus);
      M.intermission=OW.INTERMISSION;
      const crates=loot.restock?.('supply')||0;
      banner('Ondata '+M.wave+' superata!'+(bonus?' +'+economy.format(bonus):''));
      emit('waveClear',{wave:M.wave,next:M.wave+1,bonus,seconds:M.intermission,crates});notify();
    }
    function waveLeftCount(){
      if(M.intermission>0)return 0;
      return Math.max(0,M.waveEnd-M.spawned)+liveCount()+(M.bossCue&&M.arrivalPending?bosses.length:0);
    }
    function stepOpen(dt,wdt){
      // Each flow field is refreshed every 0.5 s. In co-op the two Dijkstra
      // passes alternate 0.25 s apart instead of landing on the same tick.
      M.flowClock-=dt;
      if(M.flowClock<=0){
        M.flowClock=coop?.25:.5;M.flowTurn=coop?1-M.flowTurn:0;
        if(M.flowTurn===0){if(alive(player))world.open.setFlowTarget(0,player.x,player.z)}
        else if(alive(partner))world.open.setFlowTarget(1,partner.x,partner.z);
      }
      M.buildSeparationGrid();M.stepKnock(dt);stepMissionOpen(dt);stepPower(dt);
      if(PW)stepPowers(dt);
      // Collapses queued by world.blast (at most one per frame) surface here.
      if(world.open.flushEvents?.(worldOut))flushWorldOut(null,false);
      if(M.intermission>0){
        M.intermission=Math.max(0,M.intermission-dt);
        if(M.intermission===0)beginWave(M.wave+1);
      }else{
        M.nextSpawn-=wdt;
        if(M.nextSpawn<=0&&M.spawned<M.waveEnd&&liveCount()<capacity){
          const ok=M.spawn();M.nextSpawn=ok?(M.spawned-M.waveStart<4?.3:.55):.45;
        }
        // Wave 6: both bosses drop from a nearby roof once 40% of the wave has fallen.
        if(M.bossCue&&M.arrivalPending&&M.kills-M.waveKillBase>=Math.ceil(.4*(M.waveEnd-M.waveStart))&&M.age>=M.retryArrival&&!M.waveAnchor().vy){
          M.enterBoss();if(!M.arrivalPending)M.bossCue=false;
        }
        if(M.spawned===M.waveEnd&&liveCount()===0&&!M.bossCue&&!M.focusedBoss())waveCleared();
      }
      if((M.mission||M.intermission>0||M.twinPower>0)&&M.age-M.lastNotify>.25)notify();
    }let powerClock=0;
    const starOrigin=new THREE.Vector3(),starContact=makeContact();
    function refreshPowers(w){
      if(!PW||!world.open?.setPowers||!world.open.powerSites)return 0;
      const n=PW.pickSites(world.open.powerSites,w,openSeed,coop,world.open.houseCollapsed,powerFlat);
      world.open.setPowers(powerFlat);
      emit('powerSites',{wave:w,count:n});
      return n;
    }
    function givePower(gear,kind,site=-1,length=0){
      const o=gear.owner,k=PW.give(gear.power,kind,gear.sword,length);
      if(k<0)return -1;
      const c=PW.catalog[k];
      let gain=0;
      if(k===PW.HEAL){const before=o.hp;o.hp=Math.min(o.maxHp,o.hp+o.maxHp*c.values.heal);gain=Math.round(o.hp-before)}
      else if(k===PW.FROST)frostNova(o,c.values,gear.guest);
      const seconds=k===PW.HEAL?0:PW.left(gear.power,k);
      emit('power',{partner:gear.guest,kind:k,id:c.id,name:c.name,icon:c.icon,color:c.color,seconds,site,gain,
        text:k===PW.HEAL?c.name+'! +'+gain:c.name+'! '+Math.ceil(seconds)+' s',at:{x:o.x,y:o.y,z:o.z}});
      notify();
      return k;
    }
    // Frost nova at pickup: 8 m, frozen for 2.5 s (never the shielded Sentinel).
    function frostNova(o,values,guest){
      const r2=values.novaRadius*values.novaRadius;let n=0;
      for(const e of npcs){
        if(e.hp<=0||e.falling||e.shielded&&M.twinPower<=0)continue;
        if((e.p.x-o.x)**2+(e.p.z-o.z)**2>r2||Math.abs(e.p.y-o.y)>3)continue;
        e.frozen=Math.max(e.frozen||0,values.novaFreeze);e.swing=0;n++;
      }
      emit('frostNova',{at:{x:o.x,y:o.y,z:o.z},radius:values.novaRadius,count:n,partner:guest});
    }
    // «Invincibile»: 200 damage/s to bodies touching the player (within 1 m), in 0.1 s steps.
    function starTouch(gear,step){
      const o=gear.owner,v=PW.catalog[PW.STAR].values;
      starOrigin.set(o.x,o.y+1.1,o.z);
      M.tauntBatch++;
      try{
        for(const e of npcs){
          if(e.hp<=0||e.falling||e.pendingImpact||Math.abs(e.p.y-o.y)>1.6)continue;
          const reach=v.contactRadius+(e.radius||.27)+.28;
          if((e.p.x-o.x)**2+(e.p.z-o.z)**2>reach*reach)continue;
          if(e.shielded&&M.twinPower<=0)continue;
          starContact.at.set(e.p.x,e.p.y+1.1*(e.scale||1),e.p.z);
          starContact.direction.set(e.p.x-o.x,0,e.p.z-o.z);
          if(starContact.direction.lengthSq()<1e-8)starContact.direction.set(0,0,1);
          starContact.direction.normalize();starContact.normal.copy(starContact.direction).negate();
          starContact.zone='torso';starContact.capsuleT=.5;
          damage(e,v.contactDps*step,'pistol',starContact,null,null,1,gear.guest);
        }
      }finally{M.tauntBatch--;M.flushTaunt()}
    }
    function stepPowers(dt){
      for(const gear of inventories){
        const gone=PW.tick(gear.power,dt);
        if(gone){emit('powerEnd',{partner:gear.guest,mask:gone});notify()}
        // «Munizioni infinite»: nothing to reload, an emptied magazine refills at once.
        if(PW.infinite(gear.power)&&!gear.sword){
          const m=gear.magazines[gear.activeWeapon];
          if(m&&gear.activeWeapon!=='shotgun'){if(m.until>M.age){m.until=0;m.duration=0}if(m.rounds<=0)m.rounds=kit[gear.activeWeapon].capacity}
        }
      }
      if(!coop&&PW.magnet(host.power)){const v=PW.catalog[PW.MAGNET].values;loot.magnet?.(player,v.radius,v.pull,dt)}
      if(!world.open)return;
      powerClock-=dt;
      if(powerClock>0)return;
      const step=.1-powerClock;powerClock=.1;
      for(const gear of inventories){
        const o=gear.owner;
        if(o.hp<=0)continue;
        if(PW.invulnerable(gear.power))starTouch(gear,Math.min(.2,step));
        const site=world.open.powerNear(o.x,o.y,o.z,PW.PICKUP_RADIUS);
        if(site<0)continue;
        const kind=world.open.takePower(site);
        if(kind>=0)givePower(gear,kind,site);
      }
    }
    function flushWorldOut(origin,guest){
      const o=worldOut;
      if(o.propBreaks.length||o.collapses.length||o.structureHits.length||o.windows.length)applyWorldBreakFX(o,origin,guest,0);
      o.propBreaks.length=o.collapses.length=o.structureHits.length=o.windows.length=o.floorBroken.length=o.cells.length=0;
    }
    function districtName(p){return world.open.districtAt?.(p.x,p.z)?.name||'Piazza Grande'}
    // state().open (docs §3) plus the HUD fields that change meaning in the open world.
    function openStatus(out,gear){
      const owner=gear.owner,left=waveLeftCount(),m=M.mission;
      out.remaining=left;out.waves=OW.WAVES;out.zoneName=districtName(owner);out.coop=coop;
      const kinds={elite:0,armored:0,hound:0,brute:0,sentinel:0,boss:0};
      let near=null,best=Infinity;
      for(const e of npcs){
        if(e.hp<=0||e.isExtra)continue;
        if(e.kind in kinds)kinds[e.kind]++;
        const d=(e.p.x-owner.x)**2+(e.p.z-owner.z)**2;
        if(d<best){best=d;near=e}
      }
      let seal=null;
      if(m&&m.phase!=='done')seal=m.solo?(m.step===0?m.a:m.b):gear.guest?m.b:m.a;
      // One object per seal: main.js recomputes the HUD route when the
      // destination reference changes, so a fresh copy per state() would
      // run world.route() at every HUD update.
      out.destination=seal?seal.dest||(seal.dest={x:seal.x,y:seal.y,z:seal.z}):null;
      const mine=seal?.on,mate=m&&!m.solo?(gear.guest?m.a:m.b):null;
      out.objective=M.intermission>0?'Prossima ondata tra '+Math.ceil(M.intermission)+' s':
        M.twinPower>0?'Potere Gemello · '+Math.ceil(M.twinPower)+' s':
        !seal?'':m.solo?(m.step===0?(mine?'Resta sul Sigillo A':'Attiva il Sigillo A'):(mine?'Resta sul Sigillo B':'Sigillo B entro '+Math.ceil(m.timer)+' s')):
        mine?(mate.on?'Resta sul sigillo!':'Aspetta il compagno sul suo sigillo'):'Raggiungi il Sigillo '+(gear.guest?'B':'A');
      out.open={wave:M.wave,waves:OW.WAVES,waveLeft:left,waveTotal:M.waveEnd-M.waveStart+OW.bosses(M.wave),
        intermission:Math.round(M.intermission*100)/100,kinds,
        mission:m?{id:m.id,phase:m.phase,a:{x:m.a.x,z:m.a.z,on:m.a.on||m.a.lit},b:{x:m.b.x,z:m.b.z,on:m.b.on||m.b.lit},
          hold:Math.round(m.hold*1000)/1000,solo:m.solo,timer:Math.round(m.timer*100)/100}:null,
        power:Math.round(M.twinPower*100)/100,
        nearest:near&&left<=6&&M.intermission<=0?{bearing:Math.atan2(near.p.x-owner.x,near.p.z-owner.z),distance:Math.round(Math.sqrt(best))}:null,
        supplyCrates:loot?.count('supply')||0};
      return out;
    }
    return {objective,tasksLeft,stepTasks,tryPassage,nextTask,taskText,endMission,sentinelArrived,sentinelDown,startPower,
      beginWave,stepOpen,refreshPowers,givePower,stepPowers,flushWorldOut,openStatus,startEscape,stepEscape,escapeText};
  }
  host.UTCombatMissions={create};
})(typeof window==='undefined'?globalThis:window);
