/* Ultimo Turno · Arcade gesture tracks. Only combat owns ammo and elapsed reload time. */
(function(host){
  'use strict';
  const T=host.THREE;
  const ids=['pistol','ak','mp5','scar','barrett','m870','shotgun','python','launcher','m249','uzi','sawn','crossbow','flamer','minigun'];
  // Bolts, fuel and break-open barrels leave no case behind at the shot.
  const CASELESS=['launcher','barrett','python','shotgun','sawn','crossbow','flamer'];
  const ramp=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
  const windowed=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d));
  const tilt=32*Math.PI/180;

  // Independent world-space trajectories. Instance transforms are converted to
  // hero-local space so movement, rolls and camera turns never drag the debris.
  function pool(root,capacity,isMag){
    const geometry=isMag?new T.BoxGeometry(.04,.101,.049):new T.CylinderGeometry(.010,.0107,.043,9);
    const material=new T.MeshStandardMaterial({color:isMag?0x56606a:0xe9b973,roughness:.36,metalness:.61});
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.name=isMag?'Reload · magazines':'Reload · casings';
    mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(mesh);
    const slots=Array.from({length:capacity},()=>({
      age:-1,p:new T.Vector3(),v:new T.Vector3(),size:1,spin:0,floor:0,bounces:0
    }));
    const object=new T.Object3D(),local=new T.Matrix4(),rotation=new T.Quaternion();
    let cursor=0;
    function drop(device,ground,x,y,z,size){
      const i=cursor++%capacity,s=slots[i],turn=i%3-1;
      device.updateWorldMatrix(true,false);
      s.p.set(x,y,z).applyMatrix4(device.matrixWorld);
      device.getWorldQuaternion(rotation);
      s.v.set(isMag?.30:.98+turn*.12,isMag?-.77:1.04,-.34+turn*.15).applyQuaternion(rotation);
      s.floor=ground;s.age=0;s.size=size;s.spin=(i%2?-1:1)*(isMag?6.7:14.5);s.bounces=0;
    }
    function step(dt,inv,footHeight){
      let visible=0;
      for(let i=0;i<capacity;i++){
        const s=slots[i];if(s.age<0)continue;
        s.age+=dt;
        if(s.age>=1.75){s.age=-1;continue}
        if(s.bounces<3){
          s.p.addScaledVector(s.v,dt);
          s.p.y-=4.905*dt*dt;s.v.y-=9.81*dt;
          if(s.p.y<s.floor+.30&&footHeight){
            const h=footHeight(s.p.x,s.p.z,s.floor);
            if(Number.isFinite(h)&&Math.abs(h-s.floor)<.55)s.floor=h;
          }
          const rest=s.floor+(isMag?.021:.011)*s.size;
          if(s.p.y<=rest&&s.v.y<0){
            s.p.y=rest;s.v.y*=-.23;s.v.x*=.61;s.v.z*=.61;s.bounces++;
            if(s.bounces===3||Math.abs(s.v.y)<.22)s.bounces=3;
          }
        }
        object.position.copy(s.p);
        if(s.bounces===3)object.rotation.set(0,i*1.25,Math.PI*.5,'YXZ');
        else object.rotation.set(s.spin*s.age,.38+i*1.25,.25+s.age*s.spin*.66,'YXZ');
        object.scale.setScalar(s.size*(1-ramp(s.age,1.42,1.75)));
        object.updateMatrix();local.multiplyMatrices(inv,object.matrix);
        mesh.setMatrixAt(visible++,local);
      }
      mesh.count=visible;
      if(visible)mesh.instanceMatrix.needsUpdate=true;
    }
    function dispose(){
      mesh.removeFromParent();mesh.dispose();geometry.dispose();material.dispose();
    }
    return {drop,step,dispose};
  }

  function create(root,devices){
    const shells=pool(root,12,false),mags=pool(root,4,true);
    const inverseRoot=new T.Matrix4(),pos=new T.Vector3(),hand=new T.Vector3();
    const rot=new T.Euler(0,0,0,'YXZ'),attitude=new T.Quaternion();
    const tokenGeo=new T.CylinderGeometry(.015,.016,.061,12);
    tokenGeo.rotateX(Math.PI*.5);
    const tokenMat=new T.MeshStandardMaterial({color:0xe19148,metalness:.55,roughness:.37});
    const token=new T.Mesh(tokenGeo,tokenMat);
    token.name='Reload · insert';token.visible=false;
    // Preparation happens at actor construction, before the stage is playable.
    const rigs=new Map();
    for(const id of ids){
      const d=host.ArcFX.createWeapon(id);
      if(!d)continue;
      devices.set(id,d);
      const parts={};
      for(const name of ['slide','pump','latch','mag','hinge','drum','cover','spin']){
        const node=d.getObjectByName('cycle-'+name);
        if(node){parts[name]=node;node.userData.rest=node.position.clone()}
      }
      rigs.set(id,parts);
    }
    let id='',d=null,parts=null,t=-1,previous=-1,auto=-1,clock=0,ground=0;
    let spring=0,springV=0,slideTime=1,spinV=0,pending=false,handStrength=0,relax=0;
    function springImpulse(value){springV+=value}
    function resetPose(){
      if(!parts)return;
      for(const key in parts){
        const o=parts[key];o.position.copy(o.userData.rest);if(key!=='spin')o.rotation.set(0,0,0);o.visible=true;
      }
      token.rotation.set(0,0,0);token.visible=false;handStrength=relax=0;
    }
    function equip(key){
      resetPose();token.removeFromParent();
      id=key;d=devices.get(key);parts=rigs.get(key);
      t=previous=auto=-1;clock=spring=springV=spinV=0;slideTime=1;pending=false;
      if(d&&(parts.pump||parts.hinge))d.add(token);
    }
    function cycleShot(key){
      if(!d||key!==id)return;
      if(id==='shotgun'){clock=0;auto=0}
      if(id==='pistol')slideTime=0;
      if(id==='minigun')spinV=52;
      if(!CASELESS.includes(id)){
        shells.drop(d,root.position.y,.045,.055,.02,id==='m870'?1.42:.91);
      }
    }
    function step(dt,state){
      root.updateWorldMatrix(true,false);inverseRoot.copy(root.matrixWorld).invert();
      shells.step(dt,inverseRoot,state.footHeight);mags.step(dt,inverseRoot,state.footHeight);
      if(!d)return;
      ground=root.position.y;
      slideTime+=dt;
      // The barrels coast down after the trigger is released.
      if(spinV>.2){parts.spin.rotation.z+=spinV*dt;spinV*=Math.exp(-2.6*dt)}
      if(auto>=0){clock+=dt;auto=clock<.62?clock/.62:-1}
      const pct=state.reloadProgress;
      t=auto>=0?auto:Number.isFinite(pct)&&pct>=0&&pct<1?pct:-1;
      if(t<0&&previous>=0){resetPose();spring=springV=0}
      if(t>=0&&t<previous){previous=-1;resetPose();spring=springV=0}
      // Closed-form damped oscillator, stable when a single frame spans a beat.
      const k=Math.exp(-14*dt),cs=Math.cos(27*dt),sn=Math.sin(27*dt);
      const start=spring,vx=(springV+14*start)/27;
      spring=k*(cs*start+sn*vx);
      springV=k*(cs*vx-sn*start)*27-14*spring;
      pending=true;
    }
    function crossed(p){return pending&&previous<p&&t>=p&&(previous>=0||t-p<.17)}
    function pose(shoulder,grip){
      if(!d)return;
      grip.copy(d.userData.gripL);
      if(t<0){
        if(parts.slide)parts.slide.position.z=-.048*windowed(slideTime,0,.03,.035,.115);
        previous=t;pending=false;return;
      }
      const pistol=id==='pistol',drum=id==='python',sniper=id==='barrett';
      const scatter=!!parts.pump,heavy=!!parts.hinge,mag=parts.mag;
      const weight=windowed(t,0,.155,.86,1);
      const settle=heavy?.805:scatter?.833:sniper?.76:drum?.73:.811;
      if(crossed(settle))springImpulse(-2.2);
      if(mag&&!sniper&&crossed(.515))springImpulse(1.7);
      const pitch=(heavy?.04:scatter?.14:pistol?.23:sniper?.013:.16)+spring;
      const roll=scatter?-.84:sniper?0:heavy?-.15:pistol?-.34:drum?-.48:-tilt;
      pos.set(-.04,shoulder-(pistol?.18:sniper?.101:.135)+spring*.32,.344+spring*.2);
      d.position.lerp(pos,weight);
      attitude.setFromEuler(rot.set(pitch,-.09,roll,'YXZ'));
      d.quaternion.slerp(attitude,weight);
      hand.copy(d.userData.gripL);
      let palm=0;
      relax=windowed(t,.022,.1,.132,.215)*.72+windowed(t,.826,.875,.91,.985)*.63;
      token.visible=false;
      if(mag&&!sniper){
        const falling=ramp(t,.21,.286),returning=1-ramp(t,.365,.515);
        const travel=t<.30?falling:returning;
        const bend=pistol?0:-.43*travel;
        mag.position.copy(mag.userData.rest);
        mag.position.y-=travel*(pistol?.095:.15);
        mag.position.z+=travel*(pistol?-.032:-.058);
        mag.rotation.x=bend;
        if(parts.cover)parts.cover.rotation.x=-1.24*windowed(t,.115,.22,.528,.64);
        mag.visible=t<.286||t>=.37;
        if(crossed(.286)&&id!=='flamer'&&id!=='minigun')mags.drop(d,ground,0,pistol?-.201:-.203,pistol?-.082:0,pistol?.81:id==='m249'?1.31:1);
        const reach=windowed(t,.07,.215,.522,.645);
        pos.set(.042+.075*windowed(t,.277,.33,.365,.45),mag.position.y-(pistol?.025:.071),mag.position.z-.021);
        hand.lerp(pos,reach);
        relax+=.58*windowed(t,.267,.30,.34,.405)+.50*windowed(t,.5,.553,.581,.645);
      }
      if(pistol){
        const travel=windowed(t,.654,.747,.763,.811);
        parts.slide.position.z=-.061*travel;
        palm=windowed(t,.52,.65,.811,.934);
        pos.set(.042,.095,-.012+parts.slide.position.z);
        hand.lerp(pos,palm);
      }else if(drum){
        const turn=windowed(t,.16,.29,.675,.748);
        parts.drum.position.x=.061*turn;
        parts.drum.rotation.z=2*Math.PI*ramp(t,.28,.667);
        if(crossed(.34))for(let i=0;i<3;i++)shells.drop(d,ground,.057+.01*i,.043-i*.012,.004,.79);
        palm=windowed(t,.12,.25,.71,.874);
        pos.set(.072+.04*turn,.063-.09*windowed(t,.32,.4,.47,.59),-.02);
        hand.lerp(pos,palm);
      }else if(sniper){
        const out=windowed(t,.235,.355,.66,.77),back=windowed(t,.36,.484,.544,.66);
        parts.latch.position.set(.037+.083*out,.041,.018-.104*back);
        if(crossed(.46))shells.drop(d,ground,.086,.055,-.05,1.34);
        palm=windowed(t,.095,.23,.772,.894);
        pos.set(parts.latch.position.x+.044,.047,parts.latch.position.z-.034);
        hand.lerp(pos,palm);
      }else if(scatter){
        const pump=windowed(t,.688,.762,.78,.85);
        parts.pump.position.z=-.094*pump;
        hand.z+=parts.pump.position.z;
        const inserting=windowed(t,.097,.225,.565,.683);
        const pulse=ramp(t,.224,.566)*(id==='shotgun'||id==='crossbow'?1:3);
        const lift=.5-.5*Math.cos(pulse*2*Math.PI);
        token.visible=inserting>.84&&lift<.94;
        token.position.set(.013,-.162+.134*lift,.047);
        token.scale.setScalar(1);
        pos.copy(token.position);pos.x+=.04;pos.y-=.03;pos.z-=.03;
        hand.lerp(pos,inserting);
        if(crossed(.756)&&id==='shotgun')shells.drop(d,ground,.059,.053,.025,1.42);
      }else if(heavy){
        const open=windowed(t,.13,.29,.68,.812);
        parts.hinge.rotation.x=.90*open;
        const release=windowed(t,.18,.30,.34,.44),load=windowed(t,.4,.52,.68,.79);
        token.visible=t>.42&&t<.67;
        const insert=ramp(t,.45,.669);
        token.scale.setScalar(id==='sawn'?1:2.05);
        token.position.set(.11*(1-insert),.14+.078*(1-insert),-.02-.109*(1-insert));
        token.rotation.x=.9*open;
        if(crossed(.305))for(let i=0;i<(id==='sawn'?2:1);i++)shells.drop(d,ground,.046,.11-i*.02,-.06,id==='sawn'?1.42:2.1);
        pos.set(.044,.094,-.043);hand.lerp(pos,release);
        pos.copy(token.position);pos.x+=.059;pos.z-=.035;hand.lerp(pos,load);
        palm=load*.45;
      }else if(parts.latch){
        const pull=windowed(t,.64,.741,.758,.817);
        parts.latch.position.z=.018-.097*pull;
        palm=windowed(t,.53,.648,.813,.91);
        pos.set(.097,.047,parts.latch.position.z-.024);
        hand.lerp(pos,palm);
      }
      grip.copy(hand);
      handStrength=palm;
      previous=t;pending=false;
    }
    function wrist(euler){
      if(handStrength>0)euler.set(
        T.MathUtils.lerp(euler.x,-.82,handStrength),
        T.MathUtils.lerp(euler.y,.015,handStrength),
        T.MathUtils.lerp(euler.z,id==='pistol'?-2.68:-1.84,handStrength),'YXZ');
    }
    function curl(){return relax}
    function dispose(){
      token.removeFromParent();tokenGeo.dispose();tokenMat.dispose();
      shells.dispose();mags.dispose();rigs.clear();
    }
    return {equip,cycleShot,step,pose,wrist,curl,dispose};
  }
  host.ArcReloadRig={create};
})(window);
