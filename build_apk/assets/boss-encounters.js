/* Ultimo Turno | Sequenze arcade dei boss. Lo stato di ogni incontro è locale
   alla partita. Geometrie, materiali e vettori sono preparati al caricamento. */
(function(){
  'use strict';
  const T=window.THREE,PI=Math.PI;
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const patterns={
    thrown_lek_bundles:                  ['cash','cash','cashFan'],
    combat_knife_melee_and_throw:         ['blade','dash'],
    thrown_cash_and_gold_bricks:          ['gold','cashFan','goldFan'],
    explosive_money_briefcase:            ['case','casePair'],
    timed_explosive_packs_and_burst:       ['timed','burst','timedPair'],
    menorah_candelabrum_fire:             ['fireFan','fire'],
    baal_fire_pillars_and_infernal_ring:  ['pillars','inferno'],
    rapid_pistol_and_gas_canisters:       ['burst','gas','burst','gas'],
    dual_knives_dash_and_fan_throw:       ['blades','dash','blades'],
    heavy_lek_and_gold_barrage:           ['cashFan','goldFan','barrage'],
    parliament_gold:                     ['goldFan','barrage','cashFan'],
    parliament_shadow:                   ['dash','fireFan','blades']
  };
  // Each attack has its own anticipation. There is no homing after release.
  const attacks={
    cash:['cash',1,0,3.8],cashFan:['cash',3,.19,4.2],
    gold:['gold',1,0,3.5],goldFan:['gold',3,.22,4.5],
    barrage:['gold',5,.20,4.9],case:['case',1,0,4],casePair:['case',2,.16,4.5],
    timed:['pack',1,0,3.8],timedPair:['pack',2,.22,4.3],
    blade:['blade',1,0,3.3],blades:['blade',5,.16,3.9],dash:['dash',0,0,3.6],
    burst:['spark',4,.055,3.7],gas:['gas',1,0,4.2],
    fire:['fire',1,0,3],fireFan:['fire',3,.18,4],
    pillars:['pillars',0,0,3.7],inferno:['inferno',0,0,4.9]
  };

  function eliteBars(group,capacity){
    const dark=new T.SpriteMaterial({color:0x160d17,depthWrite:false,transparent:true,opacity:.91});
    const orange=new T.SpriteMaterial({color:0xff6d34,depthWrite:false,transparent:true});
    const bars=[];
    for(let i=0;i<capacity;i++){
      const back=new T.Sprite(dark),fill=new T.Sprite(orange);
      back.visible=fill.visible=false;
      back.scale.set(.84,.095,1);back.renderOrder=31;fill.renderOrder=32;
      bars.push({back,fill});group.add(back,fill);
    }
    function update(enemies){
      let n=0;
      for(const e of enemies){
        if(!e.isElite||e.hp<=0||!e.model.root.visible||n===bars.length)continue;
        const {back,fill}=bars[n++],ratio=clamp(e.hp/e.maxHp,0,1);
        back.visible=fill.visible=true;
        back.position.set(e.p.x,e.p.y+2.06,e.p.z);
        fill.position.copy(back.position);
        fill.scale.set(.79*ratio,.049,1);
        // Sprite.center expresses the axis in billboard (camera) coordinates.
        fill.center.x=.5/ratio;
      }
      while(n<bars.length){const b=bars[n++];b.back.visible=b.fill.visible=false}
    }
    return {update,dispose(){
      for(const b of bars)group.remove(b.back,b.fill);
      dark.dispose();orange.dispose();
    }};
  }

  function create(e,{world,player:host,partner,group,fx,emit,notify,capsuleEntry,speed,hit}){
    let player=host;
    const recipe=e.recipe;
    let pattern=patterns[recipe.weaponType];
    if(!pattern)throw new Error('Sequenza boss sconosciuta: '+recipe.weaponType);
    const second=recipe.phase2&&patterns[recipe.phase2.weaponType];
    const types=new Set([...pattern,...(second||[])].map(name=>attacks[name][0]));
    if(pattern.includes('barrage'))types.add('cash');
    const stage=new T.Group();stage.name='Incontro · '+recipe.displayName;group.add(stage);
    const geos=[],mats=[],instances=[];
    function geo(g){geos.push(g);return g}
    function mat(m){mats.push(m);return m}
    const lit=(color,metalness=.1,roughness=.55)=>mat(new T.MeshStandardMaterial({color,metalness,roughness}));
    const glow=(color,opacity=1)=>mat(new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));
    const slab=geo(new T.BoxGeometry(1,1,1)),ball=geo(new T.IcosahedronGeometry(1,1));
    const rim=geo(new T.RingGeometry(.91,1,48)),barrel=geo(new T.CylinderGeometry(1,1,1,10));
    const metal=lit(0x596579,.72,.24),black=lit(0x191b21,.24,.63),silver=lit(0xe4f2ff,.8,.2),
          gold=lit(0xffc241,.82,.22),bill=lit(0x82b77e),band=lit(0xffefc6),red=lit(0x891725,.09,.38);
    const hot=glow(0xff6617,.75),spark=glow(0xffeca3),smog=glow(0x9fe676,.36);
    function mesh(root,g,m,x=0,y=0,z=0,w=1,h=1,d=1){
      const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(w,h,d);root.add(o);return o;
    }
    function circle(m){
      const o=mesh(stage,rim,m);
      o.rotation.x=-PI/2;o.visible=false;
      return o;
    }
    const hue=e.duel&&e.slot?0x80e0f2:0xffc466;
    const ring=circle(glow(hue)),telegraph=mesh(stage,ball,e.duel?glow(hue,.78):hot),center=mesh(stage,ball,spark);
    telegraph.visible=center.visible=false;
    const pools=Object.create(null),shots=[];
    function shape(type,root){
      switch(type){
        case 'cash':
          mesh(root,slab,bill,0,0,0,.49,.21,.24);
          mesh(root,slab,band,0,0,0,.105,.224,.255);
          mesh(root,slab,black,0,.12,0,.073,.01,.084);
          break;
        case 'gold':
          mesh(root,slab,gold,0,0,0,.43,.175,.24);
          mesh(root,slab,band,0,.092,0,.20,.01,.095);
          break;
        case 'case':
          mesh(root,slab,metal,0,0,0,.61,.41,.19);
          mesh(root,slab,black,0,0,0,.62,.42,.045);
          mesh(root,slab,black,0,.246,0,.21,.036,.048);
          for(const d of [-1,1]){
            mesh(root,slab,silver,.09*d,.221,0,.034,.057,.048);
            mesh(root,slab,gold,.19*d,.17,.1,.066,.071,.022);
          }
          break;
        case 'blade':{
          // Arcade silhouette with a crimson edge and spinning silver facets.
          const edge=geoBlade;
          mesh(root,edge,silver,0,.147,0,.106,.5,.056);
          mesh(root,edge,red,-.023,.203,0,.067,.35,.059);
          mesh(root,slab,gold,0,-.106,0,.19,.039,.045);
          mesh(root,barrel,black,0,-.205,0,.045,.18,.045);
          break;
        }
        case 'pack':
          mesh(root,slab,red,0,0,0,.39,.27,.25);
          for(const d of [-1,1])mesh(root,slab,black,.12*d,0,0,.045,.28,.26);
          mesh(root,ball,spark,0,.13,0,.046,.046,.046);
          break;
        case 'gas':
          mesh(root,barrel,metal,0,0,0,.13,.43,.13);
          mesh(root,barrel,bill,0,0,0,.136,.14,.136);
          mesh(root,barrel,black,0,.22,0,.078,.09,.078);
          break;
        case 'spark':
          mesh(root,ball,spark,0,0,0,.087,.087,.23);
          break;
        case 'fire':
          mesh(root,ball,hot,0,0,0,.24,.24,.36);
          mesh(root,ball,spark,0,0,0,.15,.15,.22);
      }
    }
    const geoBlade=types.has('blade')?geo(new T.ConeGeometry(1,1,4)):null;
    const V=()=>new T.Vector3();
    const end=V(),normal=V(),to=V(),eye=V(),aim=V(),dashDir=V(),glowPoint=V();
    const shapePlayer={a:V(),b:V(),r:.26};
    const shapeMate=partner?{a:V(),b:V(),r:.26}:null;
    const impact={at:V(),normal:V(),direction:V(),zone:'torso',capsuleT:.55,attackerId:e.id};
    const radius={blade:.105,spark:.075,fire:.18,pack:.145,gas:.142,case:.216,cash:.17,gold:.155};
    const baseSpeed={spark:15.5,fire:10.5,blade:12.3,pack:9.5,gas:9.5,case:9.7,cash:10.5,gold:10.5};
    for(const kind of types){
      if(!radius[kind])continue;
      let count=0;
      for(const name of pattern)if(attacks[name][0]===kind)count=Math.max(count,attacks[name][1]);
      // A second volley may be in flight while an earlier one crosses a long hall.
      const list=pools[kind]=[];
      for(let i=0;i<Math.max(3,2*count);i++){
        const root=new T.Group();shape(kind,root);root.visible=false;stage.add(root);
        const o={kind,root,dir:V(),active:false,range:0,lived:0,r:radius[kind],
          speed:baseSpeed[kind]*speed,fuse:0,waiting:false,warning:kind==='pack'?circle(hot):null};
        shots.push(o);list.push(o);
      }
    }
    const m4=new T.Matrix4(),noteN=types.has('cash')||types.has('case')||types.has('gold')?32:0;
    let notes=null,noteCursor=0;
    const scraps=[];
    if(noteN){
      const paper=geo(new T.PlaneGeometry(.225,.105));
      const ink=lit(0xa6c28a);ink.side=T.DoubleSide;
      notes=new T.InstancedMesh(paper,ink,noteN);notes.frustumCulled=false;
      notes.instanceMatrix.setUsage(T.DynamicDrawUsage);notes.count=0;stage.add(notes);instances.push(notes);
      for(let i=0;i<noteN;i++)scraps.push({at:V(),vel:V(),life:0});
    }
    function flutter(pos){
      if(!notes)return;
      for(let j=0;j<10;j++){
        const idx=noteCursor++%noteN,q=scraps[idx],theta=idx*2.39996;
        q.at.copy(pos);q.life=1.04+.04*(idx%8);
        q.vel.set(Math.sin(theta)*2,1.3+.49*(idx%4),Math.cos(theta)*2);
      }
    }
    function stepNotes(dt){
      if(!notes)return;
      let n=0;
      for(let i=0;i<scraps.length;i++){
        const s=scraps[i];if(s.life<=0)continue;
        s.life-=dt;s.vel.y=Math.max(-1.85,s.vel.y-5.8*dt);
        s.at.addScaledVector(s.vel,dt);s.at.x+=Math.cos(s.life*11+i)*dt*.6;
        s.vel.x*=1-dt*1.7;s.vel.z*=1-dt*1.7;
        const a=i+s.life*6.8,b=Math.sin(i+s.life*9.1)*1.24,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
        m4.set(ca,sa*sb,sa*cb,s.at.x, 0,cb,-sb,s.at.y, -sa,ca*sb,ca*cb,s.at.z, 0,0,0,1);
        notes.setMatrixAt(n++,m4);
      }
      notes.count=n;if(n)notes.instanceMatrix.needsUpdate=true;
    }
    const fields=[];
    if(second||types.has('gas')){
      const cone=geo(new T.ConeGeometry(1,1,9));
      for(let i=0;i<(second?6:2);i++){
        const root=new T.Group();root.visible=false;stage.add(root);
        const halo=circle(second?hot:smog);
        if(second){
          mesh(root,cone,hot,0,1.24,0,.83,2.48,.83);
          mesh(root,cone,spark,0,.82,0,.49,1.64,.49);
          for(let j=0;j<3;j++)mesh(root,cone,hot,Math.sin(j*2.1)*.52,.8,Math.cos(j*2.1)*.52,.27,1.6,.27);
        }else{
          for(let j=0;j<6;j++)mesh(root,ball,smog,Math.sin(j*2.1)*.76,.36+j*.13,Math.cos(j*2.1)*.76,.93,.58,.93);
          mesh(root,cone,hot,0,.55,0,.46,1.1,.46);
        }
        fields.push({root,halo,left:0,time:0,damageDone:0});
      }
    }
    const wave=second?circle(glow(0xff510b)):null;
    // The guest builds identical encounter meshes but never runs targeting or damage.
    const visuals=[ring,telegraph,center];
    if(wave)visuals.push(wave);
    for(const f of fields)visuals.push(f.root,f.halo);
    for(const s of shots)if(s.warning)visuals.push(s.warning);
    const victims=partner?[host,partner]:[host];
    let fieldCursor=0,waveTime=-1,waveHit=0;
    function zone(x,y,z,isGas){
      const h=world.support(x,z,y);
      if(!Number.isFinite(h)||Math.abs(h-y)>.4)return;
      const f=fields[fieldCursor++%fields.length];
      f.root.position.set(x,h+.025,z);f.halo.position.copy(f.root.position);
      f.time=isGas?.14:.78;f.left=isGas?2.45:.73;f.r=isGas?1.69:.92;
      f.halo.visible=true;f.root.visible=false;f.damageDone=0;
    }
    function strikeAt(at,damage,dir=null,victim=player){
      if(victim.invulnerable||victim.hp<=0||e.hp<=0)return;
      impact.at.set(victim.x,victim.y+.92,victim.z);
      if(dir)impact.direction.copy(dir);else impact.direction.subVectors(impact.at,at).normalize();
      impact.normal.copy(impact.direction).negate();
      hit(impact,damage,at,victim);
    }
    function samePlane(a,range,victim=player){
      if(Math.abs(a.y-victim.y)>.67)return false;
      const d=Math.hypot(a.x-victim.x,a.z-victim.z);
      return d<=range&&world.clearLine(eye.set(a.x,a.y+.56,a.z),to.set(victim.x,victim.y+.62,victim.z));
    }
    function stepZones(dt){
      for(const f of fields){
        if(f.left<=0)continue;
        f.time-=dt;
        if(f.time>0){f.halo.scale.setScalar(f.r*(1+.09*Math.sin(f.time*28)));continue}
        f.left-=dt;f.halo.scale.setScalar(f.r);
        f.root.visible=f.halo.visible=f.left>0;
        f.root.rotation.y+=dt*2.8;
        f.root.scale.y=Math.max(.04,Math.min(1,-f.time*8,f.left*6))*(1+.12*Math.sin(f.left*19));
        if(f.left>0)for(let i=0;i<victims.length;i++){
          const v=victims[i],bit=1<<i;
          if(f.damageDone&bit||v.hp<=0||!samePlane(f.root.position,f.r,v))continue;
          f.damageDone|=bit;strikeAt(f.root.position,Math.round(e.meleeDamage*.88),null,v);
        }
      }
      if(waveTime<0)return;
      waveTime+=dt;
      const r=.7+waveTime*5.4*speed;
      wave.scale.setScalar(r);
      wave.material.opacity=Math.min(1,(2.25-waveTime)*2);
      if(waveTime>2.25){wave.visible=false;waveTime=-1;return}
      for(let i=0;i<victims.length;i++){
        const v=victims[i],bit=1<<i;
        if(waveHit&bit||v.hp<=0||Math.hypot(v.x-wave.position.x,v.z-wave.position.z)<=r*.91-.30||!samePlane(wave.position,r+.26,v))continue;
        waveHit|=bit;strikeAt(wave.position,e.meleeDamage,null,v);
      }
    }
    function hide(o){
      o.active=o.root.visible=o.waiting=false;
      if(o.warning)o.warning.visible=false;
    }
    function detonate(o,direct,victim=player){
      const pos=o.root.position,type=o.kind;
      hide(o);
      if(type==='blade'||type==='spark'){
        if(direct)strikeAt(pos,Math.round(e.meleeDamage*(type==='spark'?.52:.9)),o.dir,victim);
        else fx?.dust?.(pos,2);
        return;
      }
      if(type==='gas')zone(pos.x,world.support(pos.x,pos.z,pos.y),pos.z,true);
      if(type==='cash'||type==='case'||type==='gold')flutter(pos);
      fx?.explode?.(pos,direct?null:normal);emit('burst',{at:pos,slot:e.slot,notes:type==='cash'||type==='case'||type==='gold'});
      splashAt(o,host,direct&&victim===host);
      if(partner)splashAt(o,partner,direct&&victim===partner);
    }
    function splashAt(o,victim,direct){
      if(victim.hp<=0)return;
      const pos=o.root.position,type=o.kind;
      to.set(victim.x,clamp(pos.y,victim.y+.15,victim.y+1.64),victim.z);
      const distance=to.distanceTo(pos);
      const splash=type==='case'||type==='pack'?2.55:type==='gold'?2:1.55;
      if(!direct&&(distance>=splash||!world.clearLine(pos,to)))return;
      const amount=Math.round(e.meleeDamage*(direct?1:1-distance/splash));
      if(amount>0)strikeAt(pos,amount,o.dir,victim);
    }
    function launch(kind,off){
      const list=pools[kind];
      let o;
      for(const slot of list)if(!slot.active){o=slot;break}
      if(!o)return;
      const p=o.root.position.copy(glowPoint),a=off+Math.atan2(aim.x-p.x,aim.z-p.z);
      const d=Math.max(.45,Math.hypot(aim.x-p.x,aim.z-p.z));
      const low=kind==='pack'||kind==='gas';
      const dy=aim.y-(low?.83:0)-p.y;
      o.dir.set(Math.sin(a),dy/d,Math.cos(a)).normalize();
      o.range=low?Math.hypot(d,dy):62;
      o.lived=0;o.active=o.root.visible=true;o.waiting=false;o.fuse=0;
      o.root.rotation.set(0,a,0);
    }
    function stepShot(o,dt){
      const pos=o.root.position;
      o.lived+=dt;
      if(o.waiting){
        o.fuse-=dt;o.warning.scale.setScalar(1.7+.35*Math.cos(o.fuse*25));
        if(o.fuse<=0)detonate(o,false);
        return;
      }
      const step=Math.min(o.range,o.speed*dt);
      end.copy(pos).addScaledVector(o.dir,step);
      const obstacle=world.cameraCast(pos,end,o.r,normal)*step;
      // Once released, the shot keeps its trajectory and hits the first
      // living participant it meets, even if the boss changed focus.
      const ownerHit=host.hp<=0?Infinity:capsuleEntry(pos,o.dir,shapePlayer,o.r);
      const mateHit=partner?.hp>0?capsuleEntry(pos,o.dir,shapeMate,o.r):Infinity;
      const contact=Math.min(ownerHit,mateHit);
      const distance=Math.min(obstacle,contact);
      pos.addScaledVector(o.dir,distance);
      o.range-=distance;
      if(o.kind==='blade')o.root.rotation.x+=dt*17.8;
      else if(o.kind!=='spark'&&o.kind!=='fire'){o.root.rotation.z+=dt*3.25;o.root.rotation.x+=dt*5.3}
      if(contact>obstacle&&obstacle>=step&&o.range>.001)return;
      if(o.kind==='pack'){
        const h=world.support(pos.x,pos.z,pos.y);
        if(Number.isFinite(h)&&h<=pos.y+.25)pos.y=h+.15;
        o.waiting=true;o.fuse=1.65;
        o.warning.position.set(pos.x,pos.y-.11,pos.z);o.warning.visible=true;
      }else if(o.range<=.001&&o.kind!=='gas'&&contact>obstacle)hide(o);
      else detonate(o,contact<=obstacle,mateHit<ownerHit?partner:host);
    }

    // Offset the two openings so the player can read both warnings. Alternate
    // the two voices on a single audio channel, including after a long pause.
    let sequence=0,clock=0,next=e.slot?3.9:2.75,voiceAt=Infinity,voiceLine=0,speaking=false,enraged=false;
    function land(){
      if(e.slot)voiceAt=clock+5;
      else speak();
    }
    let dash=0,lateShots=0,lateAt=0,armed=false,stopped=false;
    function speak(){
      if(recipe.worldVoice){
        // The entire world-end performance plays even across the Baal transformation.
        emit('bossSpeech',{actor:e.model,bossId:recipe.id,phase:e.phase,worldVoice:recipe.worldVoice,at:e.p});
        voiceAt=clock+(window.UTRoster.speechSeconds[recipe.worldVoice]||10)+12;
        speaking=true;return;
      }
      const phase=e.phase===2?recipe.phase2:recipe;
      const list=phase.catchphrases;
      const line=voiceLine++%list.length+1;
      const voiceId=e.phase===2?'baal':recipe.voiceId||recipe.id;
      emit('bossSpeech',{actor:e.model,bossId:recipe.id,phase:e.phase,voiceId,line,text:list[line-1],at:e.p});
      voiceAt=clock+(e.duel?10:6.6+(line%3)*.51);speaking=true;
    }
    function focus(){
      const a=e.yaw;
      eye.set(e.p.x,e.p.y+e.eyeHeight*.62,e.p.z);
      end.set(eye.x+Math.sin(a)*.88,eye.y,eye.z+Math.cos(a)*.88);
      glowPoint.copy(eye).lerp(end,world.cameraCast(eye,end,.23));
      aim.set(player.x,player.y+.94,player.z);
    }
    function release(name,mode){
      const [type,n,spread,period]=mode;
      if(type==='dash'){
        dash=.34;dashDir.set(aim.x-e.p.x,0,aim.z-e.p.z).normalize();
        e.charge=.88;e.swing=.12;e.swingSide=1;
      }else if(type==='pillars'){
        if(Math.abs(player.y-e.p.y)<.8){
          zone(player.x,player.y,player.z,false);
          for(let i=0;i<4;i++){
            const a=e.yaw+PI*.5*i+.4;
            zone(player.x+Math.sin(a)*1.64,player.y,player.z+Math.cos(a)*1.64,false);
          }
        }
      }else if(type==='inferno'){
        wave.position.set(e.p.x,e.p.y+.075,e.p.z);wave.scale.setScalar(.7);wave.visible=true;
        waveTime=0;waveHit=0;
      }else if(name==='burst'){
        launch('spark',0);lateShots=n-1;lateAt=clock+.165;
      }else{
        for(let i=0;i<n;i++)launch(name==='barrage'&&i%2?'cash':type,(i-(n-1)*.5)*spread);
      }
      emit('bossCast',{at:glowPoint,attack:name,bossId:recipe.id});
      next=clock+period*(enraged?.70:e.duel?.88:1);sequence++;notify();
    }
    function dashStep(dt){
      const used=Math.min(dt,dash),step=used*11.3*speed;
      const moved=world.move(e.p,dashDir.x*step,dashDir.z*step,e.radius,true,e.height);
      if(moved&&Math.abs(moved.y-e.p.y)<.38){
        e.p.x=moved.x;e.p.z=moved.z;e.p.y=moved.y;
      }
      dash-=used;e.swing=Math.min(.99,1-dash/.34);
      if(samePlane(e.p,1.62)){strikeAt(e.p,e.meleeDamage,dashDir);dash=0}
      if(!dash){e.swing=e.charge=0;e.attackTimer=.58;e.navTimer=0}
    }
    function update(dt,target=host){
      if(stopped)return;
      player=target;
      clock+=dt;
      if(clock>=voiceAt)speak();
      shapePlayer.a.set(host.x,host.y+.26,host.z);
      shapePlayer.b.set(host.x,host.y+1.45,host.z);
      if(partner){
        shapeMate.a.set(partner.x,partner.y+.26,partner.z);
        shapeMate.b.set(partner.x,partner.y+1.45,partner.z);
      }
      for(const o of shots)if(o.active)stepShot(o,dt);
      stepNotes(dt);stepZones(dt);
      if(dash>0){dashStep(dt);return}
      if(lateShots>0&&clock>=lateAt){
        launch('spark',(lateShots-2)*.04);lateAt+=.165;lateShots--;
      }
      const name=pattern[sequence%pattern.length],mode=attacks[name];
      const lead=name==='dash'?.69:name==='inferno'?.84:.56;
      const remain=next-clock;
      if(remain>lead)return;
      if(!armed){
        e.yaw=Math.atan2(player.x-e.p.x,player.z-e.p.z);
        focus();
        if(Math.abs(e.p.y-player.y)>1.15||!world.clearLine(eye,aim)){
          next=clock+lead+.24;return;
        }
        armed=true;
      }
      e.charge=clamp(1-remain/lead,.001,1);e.attackTimer=.49;e.swing=0;
      telegraph.visible=center.visible=true;
      telegraph.position.copy(glowPoint);center.position.copy(glowPoint);
      center.scale.setScalar(.05+.17*e.charge);
      telegraph.scale.setScalar(.16+.27*e.charge+.035*Math.sin(clock*31));
      if(remain<=0){
        armed=false;telegraph.visible=center.visible=false;e.charge=0;
        release(name,mode);
      }
    }
    function clear(keepVoice=false){
      for(const o of shots)hide(o);
      for(const f of fields){f.left=0;f.root.visible=f.halo.visible=false}
      if(wave)wave.visible=false;
      if(notes){notes.count=0;for(const s of scraps)s.life=0}
      ring.visible=telegraph.visible=center.visible=armed=false;
      waveTime=-1;dash=lateShots=e.charge=e.swing=0;
      if(speaking&&!keepVoice){emit('bossSilence',{actor:e.model});speaking=false}
    }
    function transform(){
      if(!second||e.phase===2||stopped)return;
      clear(!!recipe.worldVoice);
      pattern=second;sequence=voiceLine=0;next=clock+1.68;
      e.phase=2;e.scale=2.35;e.height=1.66*e.scale;e.radius=.27*e.scale;
      e.bossName=recipe.phase2.displayName;e.model.root.name=e.bossName;
      e.model.setBossPhase(2);e.eyeHeight=e.model.eyeHeight;
      e.navTimer=0;e.path.length=0;
      ring.position.set(e.p.x,e.p.y+.05,e.p.z);
      fx?.dust?.(ring.position,12);emit('bossLand',{at:ring.position,phase:2});
      speak();notify();
    }
    function enrage(){
      if(!e.duel||stopped||enraged)return;
      // Preserve wind-up duration and the active attack when the other falls.
      enraged=true;telegraph.material.color.setHex(0xff4537);
      if(!armed)next=Math.min(next,clock+1.6);
      emit('banner',{text:recipe.displayName+' in furia!'});
    }
    function stop(){if(!stopped){stopped=true;clear()}}
    function dispose(){
      stop();group.remove(stage);stage.clear();
      for(const instance of instances)instance.dispose();
      for(const g of geos)g.dispose();
      for(const m of mats)m.dispose();
    }
    return {ring,shots,visuals,flutter,stepNotes,land,transform,update,enrage,stop,dispose};
  }
  window.UTEncounters={create,eliteBars};
})();
