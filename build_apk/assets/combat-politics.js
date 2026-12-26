/* Satira giocabile nei 13 livelli: avidità davanti alle mazzette, arredi che esplodono, lampadari
 * che cadono e cinque figure del potere (Esattore, Portaborse, Capocorrente, Burocrate, Guardia del corpo)
 * con le loro tattiche di gruppo. Lo stato condiviso della partita (M) appartiene a combat.js.
 * Regole e numeri: docs/SATIRA.md. Nei cicli non si crea nulla; il caso usa solo semi fissi. */
(function(host){
'use strict';
  const RX=host.UTReactions;
  // Un volto nuovo per mondo: villa, nave, compagnia, Parlamento.
  const LINEUP=[[],[],['hound'],['hound'],['armored','hound'],['armored','hound'],['hound','armored'],
    ['spin','armored','hound'],['spin','hound','armored'],['sentinel','spin','armored','hound'],
    ['brute','armored','spin','sentinel','hound'],['sentinel','spin','brute','armored','hound'],
    ['spin','brute','sentinel','armored','hound'],['brute','spin','sentinel','armored','hound']];
  const TRAITS=Object.freeze({
    hound:{hp:.8,speed:1.85,dmg:1,scale:.9,anim:1.9,leap:4},
    armored:{hp:1.9,speed:1,dmg:1.25,scale:1.08,anim:1,heavy:true,guard:true},
    spin:{hp:1.5,speed:.95,dmg:.9,scale:1.03,anim:1,mega:true},
    sentinel:{hp:2.2,speed:.95,dmg:1.15,scale:1.18,anim:.95,heavy:true,shield:true},
    brute:{hp:3.4,speed:.85,dmg:1.4,scale:1.35,anim:.9,heavy:true,push:true,rush:true}
  });
  for(const k in TRAITS)Object.freeze(TRAITS[k]);
  const GREED_RANGE=8,GREED_MIN=2.5,GREED_MAX=3,CRUSH_RANGE=2.2,CRUSH_HEAVY=400;
  const GUARD_BACK=7,GUARD_SHOT=.45,SEALS=2,COOP_WINDOW=2,AURA=12,AURA_SPEED=1.24,HOLD=6.5,SLOGAN=5.5;
  const RUSH={near:2.4,far:8.5,wind:.7,speed:6.6,time:1.15,cool:5.5,cover:100};
  const FLANK_LEVEL=5,FLANK=2.6;
  // Punti vita dei comuni: crescono come prima fino al livello 6, poi quasi si fermano.
  const vitality=level=>44+Math.min(5,level-1)*7+Math.max(0,level-6)*2.5;
  // La casella dell'ingresso decide il tipo: 5, 15, 25… e dal livello 7 anche 8, 18, 28…
  // Le decine restano dei mutanti. Ritorna '' per un ingresso comune.
  function kindFor(level,slot){
    const list=LINEUP[level];
    if(!list?.length||slot%10===0)return '';
    const early=slot%10===5,late=level>=7&&slot%10===8;
    if(!early&&!late)return '';
    const turn=late?Math.floor(slot/10)*2+1:level>=7?Math.floor(slot/10)*2:Math.floor(slot/10);
    return list[turn%list.length];
  }
  const profile=kind=>host.UTRoster?.arcadeSpecials?.find(s=>s.kind===kind)||null;
  // Colpo pesante: caricato, contrattacco, onda, affondo, lanciagranate o calibro .50.
  const heavyStroke=(source,power,opts)=>source==='launcher'||source==='barrett'||source==='shotgun'||
    source==='sword'&&!!(opts?.charged||opts?.wave||opts?.impale||opts?.mult>=2||power>=240);

  // ---- Figure disegnate su entrambi i telefoni: il filo che lega il Burocrate alla
  // timbratrice accesa più vicina e il fumetto dello slogan.
  const centre={x:0,y:0,z:0};
  function nearestStamp(world,p){
    // Una timbratrice oltre un varco ancora chiuso non conta: lo scudo deve potersi abbattere subito.
    let best=null,range=Infinity;const opened=world.gatesOpen;
    for(const prop of world._props||[]){
      if(prop.satire!=='stamp'||prop.destroyed||!prop.bounds)continue;
      const b=prop.bounds,dx=(b.x1+b.x2)*.5-p.x,dz=(b.z1+b.z2)*.5-p.z,d=dx*dx+dz*dz+(Math.abs(b.y1-p.y)>1.5?1e5:0);
      if(d>=range)continue;
      if(opened>=0){centre.x=p.x+dx;centre.y=b.y1;centre.z=p.z+dz;if(world.sectorAt(centre).charCodeAt(0)-65>opened)continue}
      range=d;best=prop;
    }
    return range<1e5?best:null;
  }
  function createShow(scene,world){
    const T=host.THREE,group=new T.Group();group.name='Potere in scena';scene.add(group);
    const cord=new T.Mesh(new T.CylinderGeometry(.018,.018,1,6,1,true),new T.MeshBasicMaterial({color:0xff5a3c,transparent:true,
      opacity:.6,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
    cord.name='Filo dei timbri';cord.visible=false;cord.frustumCulled=false;group.add(cord);
    const from=new T.Vector3(),to=new T.Vector3(),up=new T.Vector3(0,1,0),dir=new T.Vector3();
    const canvas=host.document?.createElement?.('canvas'),context=canvas?.getContext?.('2d');
    let balloon=null,texture=null,left=0,owner=null,clock=0;
    if(context?.fillText){
      canvas.width=512;canvas.height=128;texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
      balloon=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false}));
      balloon.name='Slogan';balloon.scale.set(2.3,.575,1);balloon.visible=false;balloon.renderOrder=7;group.add(balloon);
    }
    function say(e,text){
      owner=e;left=2.6;
      if(!balloon)return;
      const c=context;c.clearRect(0,0,512,128);
      c.fillStyle='rgba(255,246,224,.95)';c.fillRect(4,4,504,98);c.beginPath();c.moveTo(236,100);c.lineTo(276,100);c.lineTo(256,126);c.fill();
      c.strokeStyle='#a3202a';c.lineWidth=7;c.strokeRect(6,6,500,94);
      c.fillStyle='#7d1420';c.textAlign='center';c.textBaseline='middle';
      let size=44;do c.font='bold '+size+'px sans-serif';while(c.measureText(text).width>470&&(size-=3)>18);
      c.fillText(text,256,55);texture.needsUpdate=true;
    }
    function link(e){
      const prop=e&&nearestStamp(world,e.p);
      cord.visible=!!prop;if(!prop)return;
      const b=prop.bounds;
      from.set((b.x1+b.x2)*.5,b.y2-.05,(b.z1+b.z2)*.5);to.set(e.p.x,e.p.y+1.15*(e.scale||1),e.p.z);
      dir.subVectors(to,from);const length=dir.length()||1;
      cord.position.addVectors(from,to).multiplyScalar(.5);cord.quaternion.setFromUnitVectors(up,dir.multiplyScalar(1/length));
      cord.scale.set(1+.35*Math.sin(clock*9),length,1+.35*Math.sin(clock*9));
    }
    function step(dt,shielded){
      clock+=dt;link(shielded);
      if(left>0){
        left-=dt;const on=left>0&&owner?.hp>0;
        if(balloon){balloon.visible=on;if(on)balloon.position.set(owner.p.x,owner.p.y+2.35*(owner.scale||1),owner.p.z)}
        if(!on){left=0;owner=null}
      }
    }
    function dispose(){group.removeFromParent();cord.geometry.dispose();cord.material.dispose();texture?.dispose();balloon?.material.dispose()}
    return {say,step,dispose,get text(){return owner},_cord:cord};
  }

  function create(M){
    const {world,level,open,training,coop,player,partner,npcs,fx,emit,banner,damage,makeContact,clawDamage,notify,bosses,
      canSee,clamp,flat,tasks,KIND_INDEX,applyWorldBreakFX,scratchA,scratchB,validPoint}=M;
    const active=!open&&!training,queue=[],falls=[],shown=new Set(),show=active&&M.scene?createShow(M.scene,world):null;
    const crush=makeContact(),crushOpts={direct:false,blast:0},push={x:0,y:0,z:0};
    let clock=0,batchClock=0;
    if(active)world.onSatire=b=>queue.push(b);
    const common=e=>e.hp>0&&!e.isBoss&&!e.heavy&&!e.falling&&!(e.elite&&(e.mutation>0||e.isElite))&&!(e.rising>0)&&!e.pendingImpact;
    const isTask=prop=>{if(tasks)for(const list of tasks)for(const q of list)if(q.prop===prop)return true;return false};

    // ---- Comparsa
    function resetTraits(e){
      e.greed=e.grab=0;e.lootX=e.lootZ=0;e.guard=0;e.guardAt=0;e.mega=false;e.seals=0;e.hostHit=e.guestHit=-9;
      e.rushCool=2;e.rushWind=e.rushTime=0;e.rushX=e.rushZ=0;e.rush=false;e.fired=0;e.sloganAt=0;e.immuneAt=0;e.ward=null;
      e.flank=0;e.leap=0;e.hop=0;e.leapRange=0;
    }
    // e.kind è già quello comune; qui un ingresso scelto diventa una figura del potere.
    function arcadeTraits(e,slot,forced=''){
      resetTraits(e);
      if(!active)return;
      e.flank=level>=FLANK_LEVEL&&!e.isRunner?[0,1,-1][e.id%3]:0;
      let kind=forced||(e.elite?'':kindFor(level,slot));
      if(kind==='sentinel'&&(!nearestStamp(world,e.p)||npcs.some(o=>o.hp>0&&o.shielded)))kind='armored';
      const t=TRAITS[kind];if(!t)return;
      e.kind=kind;e.kindIndex=KIND_INDEX[kind];e.isRunner=false;e.elite=false;e.flank=0;
      e.speedFactor=t.speed;e.animRate=t.anim;e.maxHp=e.hp=Math.round(e.hp*t.hp);
      e.baseDamage=clawDamage;e.meleeDamage=Math.round(clawDamage*t.dmg);
      e.scale=t.scale;e.radius=.27*t.scale;e.height=1.66*t.scale;
      e.heavy=!!t.heavy;e.shielded=!!t.shield;e.seals=t.shield?SEALS:0;e.leapRange=t.leap||0;e.leapCool=1.2;
      e.pushes=!!t.push;e.rush=!!t.rush;e.guard=t.guard?1:0;e.mega=!!t.mega;e.sloganAt=M.age+1.2;
      e.model.setKind?.(kind,t.scale);
      if(e.shielded||e.mega)e.model.setShield?.(true);
      if(!shown.has(kind)){
        shown.add(kind);const who=profile(kind);
        if(who){banner(who.name+': '+who.hint);emit('special',{kind,name:who.name,targetId:e.id})}
      }
    }

    // ---- Oggetti politici
    function greedNear(at,seconds){
      let n=0;
      for(const e of npcs){
        if(!common(e)||e.mega||Math.abs(e.p.y-at.y)>1.9)continue;
        const dx=e.p.x-at.x,dz=e.p.z-at.z;if(dx*dx+dz*dz>GREED_RANGE*GREED_RANGE)continue;
        const a=e.id*2.39996,r=.35+(e.id%4)*.27;
        e.greed=clamp(seconds-.25*(e.id%3),GREED_MIN,GREED_MAX);
        e.lootX=at.x+Math.sin(a)*r;e.lootZ=at.z+Math.cos(a)*r;e.shoveAt=.35+(e.id%5)*.11;
        e.swing=0;e.leap=0;e.hop=0;e.path.length=0;e.navTimer=0;e.prey=null;n++;
      }
      return n;
    }
    // Il pacco di Salo tenta anche chi porta armatura, scudo o megafono: non i boss né i mutanti.
    function lure(at,seconds,range){
      let n=0;
      for(const e of npcs){
        if(e.hp<=0||e.isBoss||e.falling||e.pendingImpact||e.rising>0||e.elite&&(e.mutation>0||e.isElite)||Math.abs(e.p.y-at.y)>1.9)continue;
        const dx=e.p.x-at.x,dz=e.p.z-at.z;if(dx*dx+dz*dz>range*range)continue;
        const a=e.id*2.39996,r=.45+(e.id%4)*.3;
        e.greed=seconds;e.lootX=at.x+Math.sin(a)*r;e.lootZ=at.z+Math.cos(a)*r;e.shoveAt=.35+(e.id%5)*.11;
        e.swing=0;e.leap=0;e.hop=0;e.rushWind=e.rushTime=0;e.path.length=0;e.navTimer=0;e.prey=null;n++;
      }
      emit('greed',{at:{x:at.x,y:at.y,z:at.z},count:n,kind:'parcel'});
      return n;
    }
    function fallen(at){
      let n=0;
      M.tauntBatch++;
      try{
        for(const e of npcs){
          if(e.hp<=0||e.falling||e.pendingImpact||Math.abs(e.p.y-at.floor)>1.6)continue;
          if((e.p.x-at.x)**2+(e.p.z-at.z)**2>(CRUSH_RANGE+(e.radius||.27))**2)continue;
          crush.at.set(e.p.x,e.p.y+1.35*(e.scale||1),e.p.z);crush.direction.set(0,-1,0);crush.normal.set(0,1,0);
          crush.zone='torso';crush.capsuleT=.5;
          const shield=e.shielded;if(shield)dropShield(e,'Lo schianto ha strappato i timbri');
          damage(e,e.heavy||e.isBoss?CRUSH_HEAVY*(e.isBoss?.5:1):e.hp,'launcher',crush,crushOpts,null,1,false);n++;
        }
      }finally{M.tauntBatch--;M.flushTaunt()}
      crush.at.set(at.x,at.floor+.1,at.z);
      fx?.dust?.(crush.at,9);emit('crumble',{at:{x:at.x,y:at.floor,z:at.z},count:44,blast:true});
      return n;
    }
    function react(b){
      const rule=host.UTSatire?.RULES[b.satire];if(!rule)return;
      const at=b.center;M.team?.broke(b.satire,b.id);
      if(rule.burst)fx?.paper?.(rule.burst,at,b.origin);
      if(rule.greed){
        const n=greedNear(at,rule.greed);
        emit('greed',{at:{x:at.x,y:at.y,z:at.z},count:n,kind:b.satire});
        if(n)banner(n>1?'Tangenti! In '+n+' si buttano sui soldi':'Tangenti! Uno si butta sui soldi');
      }else if(rule.burst)emit('papers',{at:{x:at.x,y:at.y,z:at.z},kind:b.satire});
      if(rule.drop){
        const y=world.bloodFloor?.(at.x,at.z,at.y),floor=Number.isFinite(y)?y:0;
        falls.push({x:at.x,z:at.z,floor,left:Math.sqrt(Math.max(.2,2*(at.y-floor)/9.81))});
      }
      if(rule.seal)for(const e of npcs)if(e.shielded&&e.hp>0&&e.sealId===b.id)dropShield(e,'Timbratrice distrutta: il Burocrate è scoperto');
    }

    // ---- Difese: ritorna il moltiplicatore del danno, 0 se il colpo è stato fermato.
    function dropShield(e,text){
      e.shielded=false;e.seals=0;e.model.setShield?.(false);
      scratchA.set(e.p.x,e.p.y+1.2,e.p.z);fx?.paper?.('stamp',scratchA,null);
      emit('papers',{at:{x:e.p.x,y:e.p.y+1.2,z:e.p.z},kind:'stamp'});if(text)banner(text);notify();
    }
    function defend(e,power,source,contact,opts,guest){
      if(!active||e.isBoss)return 1;
      const strong=heavyStroke(source,power,opts);
      if(e.shielded){
        if(guest)e.guestHit=M.age;else e.hostHit=M.age;
        const together=coop&&Math.abs(e.guestHit-e.hostHit)<=COOP_WINDOW;
        if(strong&&M.age>=e.immuneAt)e.seals--;
        if(!together&&e.seals>0)return 0;
        dropShield(e,together?'Colpiti insieme: cavilli annullati':'Cavilli e timbri a pezzi');
        return 1;
      }
      if(e.guard>0&&!(e.greed>0)){
        const from=guest?partner:player,dx=from.x-e.p.x,dz=from.z-e.p.z,d=Math.hypot(dx,dz)||1;
        const facing=(dx*Math.sin(e.yaw)+dz*Math.cos(e.yaw))/d;
        if(source==='sword'){
          if(facing<-.1)return 1;
          e.guard=0;e.guardAt=M.age+GUARD_BACK;
          if(strong)return 1;
          // La valigetta para il fendente: lui arretra di mezzo passo e resta scoperto.
          e.twist=e.swingSide?-.7:.7;e.swing=0;e.attackTimer=Math.max(e.attackTimer,.5);
          e.impactDir={x:-dx/d,z:-dz/d};e.impulse=1.2;
          return 0;
        }
        if(facing>.1&&(contact.zone==='torso'||contact.zone==='shoulders'))return strong?.8:GUARD_SHOT;
      }
      return 1;
    }
    // Il megafono salta con un colpo alla testa o al braccio che lo regge.
    function wounded(e,zone,direction){
      if(!e.mega||!(zone==='head'||zone==='neck'||/^(arm|fore|hand)R$/.test(zone)))return;
      e.mega=false;const mesh=e.model.megaphone;
      if(mesh)fx?.gadget?.(mesh,direction,e.p.y);
      e.model.setShield?.(false);
      emit('gadget',{kind:5,at:{x:e.p.x,y:e.p.y+1.5,z:e.p.z},targetId:e.id});
      if(e.hp>0)banner('Megafono abbattuto: il corteo si calma');
    }

    // ---- Comportamenti. Ognuno ritorna true quando ha già mosso e disegnato il corpo.
    function walk(e,dx,dz,speed,dt){
      const old=e.p,moved=world.move(old,dx*speed*dt,dz*speed*dt,e.radius||.27,true,e.height);
      if(validPoint(moved))e.p=moved;
      push.x=(e.p.x-old.x)/dt;push.z=(e.p.z-old.z)/dt;
      return Math.hypot(push.x,push.z);
    }
    function greedy(e,dt){
      if(!(e.greed>0))return false;
      e.greed=Math.max(0,e.greed-dt);e.attackTimer=Math.max(e.attackTimer,.45);e.swing=0;
      let dx=e.lootX-e.p.x,dz=e.lootZ-e.p.z;const d=Math.hypot(dx,dz);
      let sx=0,sz=0,near=null;
      for(const o of npcs){
        if(o===e||o.hp<=0||Math.abs(o.p.y-e.p.y)>.8)continue;
        const x=e.p.x-o.p.x,z=e.p.z-o.p.z,l=Math.hypot(x,z);
        if(l<.66&&l>.001){sx+=x/l*(.66-l);sz+=z/l*(.66-l);if(o.greed>0)near=o}
      }
      // Gomitate: chi è già sul mucchio spinge il vicino di lato.
      if((e.shoveAt-=dt)<=0){
        e.shoveAt=.55+(e.id%4)*.12;
        if(near){near.twist=(e.id&1)?.75:-.75;near.impactDir={x:-(sx||dx||1),z:-(sz||dz)};
          const l=Math.hypot(near.impactDir.x,near.impactDir.z)||1;near.impactDir.x/=l;near.impactDir.z/=l;near.impulse=Math.max(near.impulse,1)}
      }
      const down=d<.5||e.greed<.35&&d<1.2;
      e.grab=clamp(e.grab+(down&&e.greed>.3?dt*5:-dt*4),0,1);
      let speed=0;push.x=push.z=0;
      if(d>.12||sx||sz){
        const l=d||1,k=d>.12?1:0;dx=dx/l*k+sx*3;dz=dz/l*k+sz*3;const n=Math.max(1,Math.hypot(dx,dz));
        speed=walk(e,dx/n,dz/n,Math.min(d>.5?2.7:1.1,d/dt+1),dt);
      }
      if(d>.2){const yaw=Math.atan2(e.lootX-e.p.x,e.lootZ-e.p.z);e.yaw+=Math.atan2(Math.sin(yaw-e.yaw),Math.cos(yaw-e.yaw))*Math.min(1,dt*9)}
      if(e.greed===0){e.path.length=0;e.navTimer=0}
      M.animate(e,dt,push.x,push.z,speed);return true;
    }
    // Una carica dritta: prende la rincorsa, sfonda gli arredi leggeri e spinge chi trova.
    function rush(e,dt,who,distance,sameFloor){
      if(!e.rush)return false;
      if(e.rushTime<=0&&e.rushWind<=0){
        e.rushCool-=dt;
        if(e.rushCool>0||e.swing>0||!sameFloor||distance<RUSH.near||distance>RUSH.far||
          !canSee(scratchA.set(e.p.x,e.p.y+1.7,e.p.z),scratchB.set(who.x,who.y+1.5,who.z)))return false;
        e.rushWind=RUSH.wind;emit('leap',{targetId:e.id,at:{x:e.p.x,y:e.p.y,z:e.p.z}});
      }
      if(e.rushWind>0){
        e.rushWind-=dt;const dx=who.x-e.p.x,dz=who.z-e.p.z,l=Math.hypot(dx,dz)||1;
        e.yaw=Math.atan2(dx,dz);e.rushX=dx/l;e.rushZ=dz/l;e.grab=Math.min(.55,e.grab+dt*2.4);
        if(e.rushWind<=0){e.rushWind=0;e.rushTime=RUSH.time}
        M.animate(e,dt,0,0,0);return true;
      }
      e.rushTime-=dt;e.grab=.4;
      smash(e,.55);
      const speed=walk(e,e.rushX,e.rushZ,RUSH.speed,dt);
      let stop=speed<RUSH.speed*.3;
      if(flat(e.p,who)<.95*(e.scale||1)&&sameFloor){M.strike(e,who);stop=true}
      if(stop||e.rushTime<=0){
        if(speed<RUSH.speed*.3)smash(e,.8);
        e.rushTime=0;e.rushCool=RUSH.cool;e.grab=0;e.attackTimer=Math.max(e.attackTimer,.7);e.path.length=0;e.navTimer=0;
      }
      M.animate(e,dt,push.x,push.z,speed);return true;
    }
    function smash(e,ahead){
      const x=e.p.x+e.rushX*ahead,z=e.p.z+e.rushZ*ahead,r=.62*(e.scale||1);
      for(const prop of world._props||[]){
        const b=prop.bounds;
        if(prop.destroyed||!b||prop.maxHp>RUSH.cover||b.y1>e.p.y+1.6||b.y2<e.p.y+.1)continue;
        const dx=x-clamp(x,b.x1,b.x2),dz=z-clamp(z,b.z1,b.z2);
        if(dx*dx+dz*dz>r*r||isTask(prop))continue;
        const out=world.hitProp(prop.id,999,scratchA.set(e.p.x,e.p.y+.8,e.p.z));
        applyWorldBreakFX(out,scratchA);
        emit('crumble',{at:{x,y:e.p.y+.6,z},count:26,wood:prop.materialType==='wood',blast:true});
      }
    }
    // Il Capocorrente tiene le distanze finché ha qualcuno da aizzare.
    function preach(e,dt,who,distance,sameFloor){
      if(!e.mega||e.kind!=='spin')return false;
      let crowd=0;for(const o of npcs)if(o!==e&&o.hp>0&&!o.isBoss)crowd++;
      if(!crowd||!sameFloor||distance>HOLD||distance<2||!canSee(scratchA.set(e.p.x,e.p.y+1.4,e.p.z),scratchB.set(who.x,who.y+1.4,who.z)))return false;
      e.yaw=Math.atan2(who.x-e.p.x,who.z-e.p.z);
      if(e.swing>0)return false;
      M.animate(e,dt,0,0,0);return true;
    }
    // Dove andare quando la preda è lontana: di fianco, oppure davanti a chi va protetto.
    function aim(e,who,distance,out){
      if(!active||!(distance>3.4))return null;
      if(e.guard!==undefined&&e.kind==='armored'){
        const w=e.ward;
        if(w&&w.hp>0&&distance>4){
          const dx=who.x-w.p.x,dz=who.z-w.p.z,l=Math.hypot(dx,dz);
          if(l>3){const r=1.25+(w.radius||.27)+(e.id&1)*.35,side=(e.id&2?1:-1)*.45;
            out.x=w.p.x+dx/l*r-dz/l*side;out.y=w.p.y;out.z=w.p.z+dz/l*r+dx/l*side;return world.canSpawnAt(out)?out:null}
        }
        return null;
      }
      if(!e.flank||distance>13)return null;
      const dx=e.p.x-who.x,dz=e.p.z-who.z,l=Math.hypot(dx,dz)||1;
      out.x=who.x+dx/l*1.1-dz/l*FLANK*e.flank;out.y=who.y;out.z=who.z+dz/l*1.1+dx/l*FLANK*e.flank;
      return world.canSpawnAt(out)&&world.sectorAt(out)===world.sectorAt(who)?out:null;
    }
    const pace=e=>e.fired>M.age?AURA_SPEED:1;
    const rest=e=>e.fired>M.age?.72:1;

    // ---- Orologio
    function groups(){
      let shielded=null;
      for(const e of npcs){
        if(e.hp<=0)continue;
        if(e.shielded){
          const prop=nearestStamp(world,e.p);e.sealId=prop?prop.id:0;
          if(!prop)dropShield(e,'Nessuna timbratrice accesa: il Burocrate è scoperto');else shielded=e;
        }
        if(e.kind==='armored'){
          if(e.guard<=0&&M.age>=e.guardAt)e.guard=1;
          let best=null,range=14*14;
          for(const o of npcs){
            if(o.hp<=0||o===e||!(o.isBoss&&!o.falling||o.mega||o.shielded))continue;
            const d=(o.p.x-e.p.x)**2+(o.p.z-e.p.z)**2;if(d<range&&Math.abs(o.p.y-e.p.y)<1.5){range=d;best=o}
          }
          e.ward=best;
        }
        if(e.mega&&e.kind==='spin'){
          for(const o of npcs)if(o!==e&&common(o)&&Math.abs(o.p.y-e.p.y)<2&&(o.p.x-e.p.x)**2+(o.p.z-e.p.z)**2<AURA*AURA)o.fired=M.age+.5;
          if(M.age>=e.sloganAt){
            const list=profile('spin')?.slogans||[];e.sloganAt=M.age+SLOGAN;
            if(list.length){const line=(e.id+Math.floor(M.age/SLOGAN))%list.length;show?.say(e,list[line]);
              emit('slogan',{at:{x:e.p.x,y:e.p.y+1.6,z:e.p.z},targetId:e.id,line,text:list[line]})}
          }
        }
      }
      linked=shielded;
    }
    let linked=null;
    function step(dt){
      if(!active)return;
      for(let i=0;i<queue.length;i++)react(queue[i]);
      queue.length=0;
      for(let i=falls.length-1;i>=0;i--){const f=falls[i];f.left-=dt;if(f.left<=0){falls.splice(i,1);fallen(f)}}
      if((clock-=dt)<=0){clock=.2;groups()}
      show?.step(dt,linked?.hp>0&&linked.shielded?linked:null);
    }
    // Con il boss dei mondi alti arrivano due Portaborse a fargli da scudo.
    function escort(){
      if(!active||level<8)return 0;
      let n=0;for(let i=0;i<2;i++)if(M.spawnExtra('armored'))n++;
      return n;
    }
    function dispose(){if(active)world.onSatire=null;show?.dispose()}
    return {active,resetTraits,arcadeTraits,defend,wounded,greedy,rush,preach,aim,pace,rest,step,escort,dispose,dropShield,lure,
      vitality:()=>vitality(level),_falls:falls};
  }
  host.UTPolitics={LINEUP,TRAITS,GREED_RANGE,GREED_MIN,GREED_MAX,CRUSH_RANGE,AURA,AURA_SPEED,SEALS,RUSH,vitality,kindFor,
    heavyStroke,nearestStamp,createShow,create};
})(typeof window==='undefined'?globalThis:window);
