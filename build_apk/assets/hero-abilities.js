/* Le abilità attive dei tre eroi armati (docs/BOSS_ED_EROI.md):
 * Edo Ramo, Urlo del Popolo; Salo Beriso, Busta d'Appalto Truccata; Aaron Velai, Scatto d'Inchiesta.
 * Le regole girano solo sul telefono che ospita la partita; `createShow` disegna onda e pacco su entrambi.
 * Un solo stato per giocatore, nessuna allocazione nei cicli, nessun caso. */
(function(host){
'use strict';
  const LIST=Object.freeze([null,
    Object.freeze({id:'edo',index:1,name:'Urlo del Popolo',label:'URLO',icon:'shout',cooldown:16,seconds:6,
      hint:'Stordisce e respinge chi ti sta intorno. Per 6 secondi spari più in fretta e fai più male da vicino.',
      range:7,height:1.7,stun:1.5,push:7.5,close:6,damage:1.45,rate:.7}),
    Object.freeze({id:'salo',index:2,name:'Busta d’Appalto Truccata',label:'BUSTA',icon:'parcel',cooldown:18,seconds:0,
      hint:'Lancia un pacco di mazzette: i corrotti ci si buttano sopra, poi esplode e strappa armature e scudi.',
      throwAt:8,flight:.55,fuse:1.7,lure:9,power:300,strip:5,bare:20}),
    Object.freeze({id:'aaron',index:3,name:'Scatto d’Inchiesta',label:'SCATTO',icon:'focus',cooldown:14,seconds:3,
      hint:'Due rotolate di fila, arma subito carica e 3 secondi di mira ferma: più danno alla testa e ai punti deboli.',
      rolls:2,haste:1.55,damage:1.8,spread:.2})
  ]);
  const byId=id=>{for(let i=1;i<LIST.length;i++)if(LIST[i].id===id)return LIST[i];return null};
  const indexOf=id=>byId(id)?.index||0;
  const clamp=(v,a,b)=>v<a?a:v>b?b:v;

  function create(M){
    const {npcs,emit,banner,canSee,notify}=M,T=host.THREE;
    const chest=new T.Vector3(),mark=new T.Vector3();
    const packs=[];
    const state=()=>({spec:null,cool:0,active:0,rolls:0,focus:false});
    // L'eroe può cambiare in pausa: la ricarica resta, così il cambio non la azzera.
    function of(gear){
      const s=gear.skill||(gear.skill=state()),spec=gear.sword?null:byId(gear.owner.hero);
      if(s.spec!==spec){const share=s.spec?s.cool/s.spec.cooldown:0;s.spec=spec;s.cool=spec?share*spec.cooldown:0;s.active=0;s.rolls=0}
      return s;
    }
    const ready=gear=>{const s=of(gear);return !!s.spec&&s.cool<=0&&gear.owner.hp>0&&!M.finished};
    function tell(gear,spec,x,y,z){
      const o=gear.owner;
      emit('ability',{ability:spec.index,id:spec.id,at:{x:o.x,y:o.y,z:o.z},to:{x,y,z},partner:gear.guest});
      banner(spec.name.toUpperCase(),gear.guest);
    }
    function cast(gear,motion,yaw,dx,dz){
      if(!ready(gear)||motion.rolling||gear.owner.vy)return false;
      const s=gear.skill,spec=s.spec,o=gear.owner;
      s.cool=spec.cooldown;
      if(spec.id==='edo'){s.active=spec.seconds;tell(gear,spec,o.x,o.y,o.z);shout(gear,spec,yaw)}
      else if(spec.id==='salo')toss(gear,spec,yaw);
      else{
        s.rolls=spec.rolls;tell(gear,spec,o.x+dx,o.y,o.z+dz);
        M.fillMagazine(gear);
      }
      notify();return true;
    }
    // Onda d'urto: tutt'intorno, ma non attraverso i muri.
    function shout(gear,spec,yaw){
      const o=gear.owner;chest.set(o.x,o.y+1.2,o.z);
      for(const e of npcs){
        if(e.hp<=0||e.falling||e.pendingImpact||e.rising>0||Math.abs(e.p.y-o.y)>spec.height)continue;
        const dx=e.p.x-o.x,dz=e.p.z-o.z,d=Math.hypot(dx,dz);
        if(d>spec.range||!canSee(chest,mark.set(e.p.x,e.p.y+1.1*(e.scale||1),e.p.z)))continue;
        if(e.isBoss)continue;
        const near=1-d/(spec.range*1.35),k=e.heavy||e.elite?.55:1,l=d||1;
        e.swing=0;e.leap=0;e.hop=0;e.greed=0;e.rushWind=e.rushTime=0;
        e.frozen=Math.max(e.frozen||0,spec.stun*k);e.snap=k;e.hitTime=1;
        if(e.impactDir){e.impactDir.x=dx/l;e.impactDir.z=dz/l}else e.impactDir={x:dx/l,z:dz/l};
        e.impulse=Math.max(e.impulse||0,spec.push*near*k);
      }
      M.reflect(o,yaw,5,true,gear.guest);
    }
    // Il pacco parte in avanti e si ferma prima del muro, sul pavimento.
    function toss(gear,spec,yaw){
      const o=gear.owner,sx=Math.sin(yaw),cz=Math.cos(yaw);
      chest.set(o.x,o.y+1.2,o.z);
      let reach=spec.throwAt;
      for(;reach>1&&!canSee(chest,mark.set(o.x+sx*(reach+.35),o.y+1.2,o.z+cz*(reach+.35)));)reach-=.5;
      const x=o.x+sx*reach,z=o.z+cz*reach,floor=M.groundFoot(x,z,o.y),y=Number.isFinite(floor)&&Math.abs(floor-o.y)<3?floor:o.y;
      let p=null;for(const q of packs)if(!q.on){p=q;break}
      if(!p)packs.push(p={on:false,t:0,lured:false,guest:false,at:{x:0,y:0,z:0},gear:null});
      p.on=true;p.t=0;p.lured=false;p.guest=gear.guest;p.gear=gear;p.at.x=x;p.at.y=y;p.at.z=z;
      tell(gear,spec,x,y,z);
    }
    function detonate(p){
      const spec=LIST[2],at=p.at;
      p.on=false;
      // Prima cadono armature e scudi, poi arriva il botto.
      for(const e of npcs){
        if(e.hp<=0||e.falling||e.isBoss||Math.abs(e.p.y-at.y)>1.9||(e.p.x-at.x)**2+(e.p.z-at.z)**2>spec.strip*spec.strip)continue;
        if(e.guard>0){e.guard=0;e.guardAt=M.age+spec.bare}
        if(e.shielded&&!M.open)M.politics.dropShield(e,'La busta ha comprato anche lo scudo');
      }
      M.blast(at.x,at.y+.5,at.z,spec.power,p.gear);
    }
    function update(dt){
      for(const gear of M.inventories){
        const s=of(gear);if(!s.spec)continue;
        if(s.cool>0){s.cool=Math.max(0,s.cool-dt);if(!s.cool)notify()}
        if(gear.owner.hp<=0){s.active=0;s.rolls=0}
        else if(s.active>0){s.active=Math.max(0,s.active-dt);if(!s.active)notify()}
      }
      for(const p of packs){
        if(!p.on)continue;
        p.t+=dt;const spec=LIST[2];
        if(!p.lured&&p.t>=spec.flight){p.lured=true;M.politics.lure(p.at,spec.fuse+.2,spec.lure)}
        if(p.t>=spec.flight+spec.fuse)detonate(p);
      }
    }
    // Aaron: la rotolata successiva parte appena finisce la precedente, poi la mira si ferma.
    function nextRoll(gear,motion){
      const s=gear.skill;
      if(!s||!(s.rolls>0)||motion.rolling)return 0;
      if(--s.rolls===0){s.active=s.spec.seconds;notify();return 0}
      return s.spec.haste;
    }
    const startRoll=gear=>gear.skill.spec.haste;
    // Moltiplicatore del colpo: Edo da vicino, Aaron sulla testa e sui boss scoperti.
    function edge(gear,e,source,head){
      const s=gear?.skill;
      if(!s||!(s.active>0)||source==='launcher')return 1;
      if(s.spec.id==='edo')return (e.p.x-gear.owner.x)**2+(e.p.z-gear.owner.z)**2<=s.spec.close**2?s.spec.damage:1;
      return s.spec.id==='aaron'&&(head||e.isBoss&&e.exposed)?s.spec.damage:1;
    }
    const rate=gear=>gear.skill?.active>0&&gear.skill.spec.id==='edo'?gear.skill.spec.rate:1;
    const steady=gear=>gear?.skill?.active>0&&gear.skill.spec.id==='aaron'?gear.skill.spec.spread:1;
    return {of,cast,update,nextRoll,startRoll,edge,rate,steady,ready,packs};
  }

  // ---- Figure: l'onda dell'urlo, il pacco in volo e a terra, il cerchio della mira.
  function createShow(scene){
    const T=host.THREE,group=new T.Group();group.name='Abilità degli eroi';scene.add(group);
    const ringGeometry=new T.RingGeometry(.86,1,48),boxGeometry=new T.BoxGeometry(.52,.2,.38),bandGeometry=new T.BoxGeometry(.54,.06,.4),
      sealGeometry=new T.CylinderGeometry(.075,.075,.03,14);
    const glow=color=>new T.MeshBasicMaterial({color,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
    const paper=new T.MeshStandardMaterial({color:0xc79b5d,roughness:.85}),tape=new T.MeshStandardMaterial({color:0x2f7d4a,roughness:.6,emissive:0x0d3b1f}),
      seal=new T.MeshBasicMaterial({color:0xff3b2a,toneMapped:false});
    const waves=Array.from({length:6},()=>{const m=new T.Mesh(ringGeometry,glow(0xffb347));m.rotation.x=-Math.PI*.5;m.visible=false;group.add(m);return {m,t:0,wait:0,size:1}});
    const parcels=Array.from({length:2},()=>{
      const root=new T.Group(),box=new T.Mesh(boxGeometry,paper),band=new T.Mesh(bandGeometry,tape),dot=new T.Mesh(sealGeometry,seal),halo=new T.Mesh(ringGeometry,glow(0xff5a3c));
      box.castShadow=true;dot.position.y=.115;halo.rotation.x=-Math.PI*.5;halo.position.y=.03;
      const body=new T.Group();body.add(box,band,dot);root.add(body,halo);root.visible=false;group.add(root);
      return {root,body,dot,halo,on:false,t:0,x0:0,y0:0,z0:0,x1:0,y1:0,z1:0};
    });
    let turn=0;
    function play(index,at,to){
      if(index===1||index===3)for(let i=0;i<(index===1?3:1);i++){
        const w=waves[turn++%waves.length];w.t=0;w.wait=i*.11;w.size=index===1?LIST[1].range:1.9;
        w.m.position.set(at.x,at.y+.12+i*.5,at.z);w.m.material.color.setHex(index===1?i===1?0xff5a30:0xffc561:0x4fe3d8);w.m.visible=false;w.on=true;
      }
      if(index===2){
        const p=parcels[0].on&&!parcels[1].on?parcels[1]:parcels[0];
        p.on=true;p.t=0;p.x0=at.x;p.y0=at.y+1.3;p.z0=at.z;p.x1=to.x;p.y1=to.y+.1;p.z1=to.z;p.root.visible=true;
      }
    }
    function update(dt){
      for(const w of waves){
        if(!w.on)continue;
        if(w.wait>0){w.wait-=dt;continue}
        w.t+=dt/.55;const t=Math.min(1,w.t);
        w.m.visible=t<1;w.on=t<1;w.m.scale.setScalar(.3+w.size*(1-(1-t)*(1-t)));w.m.material.opacity=.8*(1-t);
      }
      const spec=LIST[2],life=spec.flight+spec.fuse;
      for(const p of parcels){
        if(!p.on)continue;
        p.t+=dt;const u=Math.min(1,p.t/spec.flight),fuse=clamp((p.t-spec.flight)/spec.fuse,0,1);
        p.root.position.set(p.x0+(p.x1-p.x0)*u,p.y0+(p.y1-p.y0)*u+1.5*4*u*(1-u)*.5,p.z0+(p.z1-p.z0)*u);
        p.body.rotation.set(u<1?u*6.283:0,u*2.4,0);
        const blink=fuse>0&&Math.sin(p.t*(10+fuse*34))>0;
        p.dot.visible=blink||!fuse;p.body.scale.setScalar(1+(blink?.06+.1*fuse:0));
        p.halo.scale.setScalar(.5+3.8*fuse);p.halo.material.opacity=fuse>0?.25+.45*fuse*(blink?1:.5):0;
        if(p.t>=life){p.on=false;p.root.visible=false}
      }
    }
    function dispose(){
      scene.remove(group);
      for(const g of [ringGeometry,boxGeometry,bandGeometry,sealGeometry])g.dispose();
      for(const m of [paper,tape,seal])m.dispose();
      for(const w of waves)w.m.material.dispose();for(const p of parcels)p.halo.material.dispose();
    }
    return {group,play,update,dispose};
  }
  host.UTAbilities={LIST,byId,indexOf,create,createShow};
})(typeof window==='undefined'?globalThis:window);
