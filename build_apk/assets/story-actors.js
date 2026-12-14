/* Cast for the four prologues. Each handle is self-contained and only
 * moves its own skeleton. Local +Z is forward, +X the actor's left. */
(function(host){
 'use strict';
 if(!host.THREE)return;
 const T=host.THREE,{clamp,lerp:mix,smoothstep:ease}=T.MathUtils;
 const v=()=>new T.Vector3(),q=()=>new T.Quaternion(),Y=v().set(0,1,0);
 const unit=n=>clamp(Number(n)||0,0,1);

 // Cutscene-only meshes have a lifetime separate from the shared actor cache.
 function wardrobe(){
  const geometries=new Set(),materials=new Set();
  function finish(color,roughness=.69,metalness=.07){
   const mat=new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
   materials.add(mat);return mat;
  }
  function mesh(parent,g,m,x=0,y=0,z=0){
   geometries.add(g);
   const item=new T.Mesh(g,m);
   item.position.set(x,y,z);parent.add(item);return item;
  }
  function panel(parent,m,rows){
   const points=[],indices=[];
   for(let j=0;j<rows.length;j++){
    points.push(...rows[j]);
    if(j){const k=j*2;indices.push(k-2,k-1,k,k,k-1,k+1)}
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(points,3));
   g.setIndex(indices);g.computeVertexNormals();
   return mesh(parent,g,m)
  }
  function dispose(){
   for(const g of geometries)g.dispose();
   for(const m of materials)m.dispose();
   geometries.clear();materials.clear()
  }
  return {finish,mesh,panel,dispose}
 }

 // Idramo is a fictional statesman. Use the final encounter's costume palette
 // on an original live human face, with a fitted jacket, tie and moving beard.
 function statesman(rig,wardrobe,actor,recipe){
  const {mesh,finish,panel}=wardrobe,{bones}=rig,sp=bones.spine;
  const cloth=actor.root.getObjectByName('cloth');
  const coat=finish(recipe.suitHex,.78),lapel=finish(0x303743,.48),linen=finish(0xe4ddca);
  const tie=finish(0x9e152a,.48),gold=finish(0xffc674,.26,.58);
  cloth.material=[coat,coat,lapel,coat];
  const body=actor.root.getObjectByName('body');
  const skin=finish(recipe.skinHex);
  skin.map=body.material.map;skin.normalMap=body.material.normalMap;
  skin.roughnessMap=body.material.roughnessMap;
  const original=new T.Color(0xedb795);
  skin.color.setRGB(skin.color.r/original.r,skin.color.g/original.g,skin.color.b/original.b);
  skin.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 suitRest;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nsuitRest=position;');
   // Match the fabric under the articulated sleeves even at bent elbows.
   shader.uniforms.idramoSuit={value:coat.color};
   shader.fragmentShader='varying vec3 suitRest;\nuniform vec3 idramoSuit;\n'+shader.fragmentShader.replace('#include <map_fragment>',
    '#include <map_fragment>\n'+
    'if(suitRest.y<1.53 || (abs(suitRest.x)>.072 && suitRest.y<1.581)) '+
    'diffuseColor.rgb=(abs(suitRest.x)>.173 && suitRest.y<.965)?vec3(.014,.012,.013):idramoSuit;');
  };
  skin.customProgramCacheKey=()=>'story-gloves';
  body.material=skin;
  // Side seams, linen cuffs and gold fastening.
  for(const s of [-1,1]){
   const side=s>0?'L':'R';
   mesh(sp,new T.SphereGeometry(1,20,12),coat,.19*s,.386,.060).scale.set(.101,.082,.103);
   for(const [bone,end,r0,r1] of [['arm','fore',.081,.066],['fore','hand',.067,.041]]){
    const base=bones[bone+side],d=bones[end+side].position,len=d.length();
    const sleeve=mesh(base,new T.CylinderGeometry(r0,r1,len+.035,16),coat);
    sleeve.position.copy(d).multiplyScalar(.50);
    sleeve.quaternion.setFromUnitVectors(Y,d.clone().normalize().negate());
    mesh(base,new T.SphereGeometry(r1,14,9),coat,d.x,d.y,d.z);
    if(bone==='fore'){
     const cuff=mesh(base,new T.CylinderGeometry(.043,.043,.026,16),linen);
     cuff.position.copy(d);cuff.quaternion.copy(sleeve.quaternion);
     mesh(base,new T.SphereGeometry(.007,9,6),gold,d.x+.042*s,d.y,d.z)
    }
   }
   panel(sp,lapel,[
    [.062*s,.478,.126,.112*s,.465,.126],
    [.062*s,.443,.163,.164*s,.409,.162],
    [.054*s,.392,.193,.117*s,.397,.186],
    [.052*s,.364,.216,.164*s,.388,.186],
    [.036*s,.305,.223,.126*s,.310,.214],
    [.003*s,.137,.210,.014*s,.141,.209]
   ]);
   panel(sp,linen,[
    [.005*s,.444,.154,.067*s,.496,.121],
    [.021*s,.396,.207,.064*s,.421,.181],
    [.039*s,.391,.215,.039*s,.391,.215]
   ])
  }
  panel(sp,linen,[[-.067,.449,.162,.067,.449,.162],[-.057,.374,.207,.057,.374,.207],
   [-.035,.311,.212,.035,.311,.212],[0,.152,.203,0,.152,.203]]);
  panel(sp,tie,[[-.032,.432,.186,.032,.432,.186],[-.015,.390,.211,.015,.390,.211],
   [-.021,.319,.221,.021,.319,.221],[-.024,.232,.218,.024,.232,.218],[0,.162,.214,0,.162,.214]]);
  mesh(sp,new T.SphereGeometry(.014,16,8),gold,.100,.348,.218).scale.z=.45;
  // V-shaped goatee follows the jaw rather than obscuring the lips.
  const beard=new T.Group();beard.name='Pizzetto';bones.head.add(beard);
  const whiskers=finish(0x4c494a,.95),salt=finish(0x847e78,.91);
  for(const side of [-1,1]){
   const s=side,x=t=>s*t;
   panel(beard,whiskers,[
    [x(.032),-.029,.113,x(.041),-.036,.106],
    [x(.021),-.054,.115,x(.040),-.061,.093],
    [0,-.061,.123,x(.038),-.071,.093],
    [0,-.094,.122,x(.024),-.09,.097],
    [0,-.119,.116,x(.004),-.112,.112]
   ]);
   for(let j=0;j<5;j++){
    const a=.008+.005*j,z=.124-.004*j;
    panel(beard,j%3===0?salt:whiskers,[
     [x(a),-.063,z,x(a+.004),-.063,z-.002],
     [x(a*.65),-.085,z+.002,x(a*.65+.004),-.085,z],
     [x(.001),-.119+j*.004,.118,x(.002),-.119+j*.004,.118]
    ]);
   }
   panel(bones.head,whiskers,[
    [x(.001),-.011,.131,x(.003),-.018,.131],
    [x(.02),-.016,.125,x(.018),-.023,.126],
    [x(.036),-.021,.112,x(.033),-.035,.115]
   ])
  }
  return beard;
 }

 function televisionRemote(wardrobe){
  const {mesh,finish}=wardrobe,device=new T.Group();
  device.name='Telecomando';
  const housing=finish(0x19232b,.48),keys=finish(0xf1dfbc,.56),ring=finish(0x8e9fa8,.3,.44);
  const red=finish(0xe2291f,.34),light=finish(0xff311f);
  light.emissive.set(0xff2307);
  const shape=new T.Shape(),r=.012,w=.033,l=.109;
  shape.moveTo(-w+r,-l);shape.lineTo(w-r,-l);shape.quadraticCurveTo(w,-l,w,-l+r);
  shape.lineTo(w,l-r);shape.quadraticCurveTo(w,l,w-r,l);shape.lineTo(-w+r,l);
  shape.quadraticCurveTo(-w,l,-w,l-r);shape.lineTo(-w,-l+r);shape.quadraticCurveTo(-w,-l,-w+r,-l);
  const shell=new T.ExtrudeGeometry(shape,{depth:.014,bevelThickness:.004,bevelSize:.003,bevelSegments:3,curveSegments:4});
  shell.center().rotateX(-Math.PI/2);
  mesh(device,shell,housing);
  const disc=new T.CylinderGeometry(.005,.005,.004,12);
  for(let i=0;i<9;i++)mesh(device,disc,keys,((i%3)-1)*.018,.012,.074-.015*Math.floor(i/3));
  mesh(device,disc,red,-.019,.012,.093).scale.setScalar(1.35);
  mesh(device,new T.TorusGeometry(.015,.003,6,24),ring,0,.013,.012).rotation.x=-Math.PI*.5;
  mesh(device,disc,red,0,.013,.012).scale.set(1.55,1,1.55);
  mesh(device,new T.SphereGeometry(.0034,10,6),light,0,.002,.112);
  return {device,light}
 }

 function create(look,role='hero'){
  const villain=role==='villain',recipe=host.UTRoster.levelBosses[12].visualRecipe;
  const person=villain?{sex:'Uomo',id:'idramo',build:1,widthScale:1.07,scaleY:1.04,
   hair:0,buzz:true,hairColorHex:recipe.hairHex,skin:0,face:2,shirtColor:recipe.suitHex}:look;
  const root=new T.Group(),rig={},clothes=wardrobe();
  const actor=host.ArcActors.create(person,false,1,{story:rig});
  const {bones,legs,arms,solve,shapeHand,restHand,reloadRig}=rig;
  const {hips,spine,neck,head}=bones;
  root.name=villain?'Idramo':person.name||person.id;
  root.add(actor.root);
  const beard=villain?statesman(rig,clothes,actor,recipe):null;
  const s=person.scaleY||1,knight=!!person.sword,edo=!villain&&person.id==='edo';
  const remote=edo?televisionRemote(clothes):null;
  const target=v(),pole=v(),end=q(),invHip=q(),invChest=q(),chestPos=v();
  const handRot=new T.Euler(0,0,0,'YXZ'),freeRot=q(),wrist=q(),blend=v();
  const support=v(),gesturePos=v(),gestureRot=q();
  const walkState={x:0,y:0,z:0,yaw:0,aimYaw:0,speed:0,vz:0,slashProgress:-1,flaming:false};
  const action={reloadProgress:-1};
  let prop=null,disposed=false,sitting=false;
  if(remote){remote.device.visible=false;actor.root.add(remote.device)}
  function seat(){
   sitting=true;
   actor.equip('pistol');
   prop=spine.children.find(c=>c.userData?.weapon==='pistol');
   prop.name='Oggetto di scena';
   remote.device.visible=true;
   for(const side of ['L','R']){
    const sign=side==='L'?1:-1;
    const z=side==='L'?.53:.43;
    rig.shadow.patch(side==='L'?1:2,.17*sign,.015,z+.044,.134,.201,.42)
   }
  }
  function sit(t,zap,turn,lift,breath,gesture){
   // The gaze moves first, then the rib cage and hips follow. Keep each
   // sole planted when the weight transfers across the seat.
   const rotate=ease(turn,.18,1),lean=ease(turn,.16,.51)-ease(turn,.51,.92);
   hips.position.set(-.026*rotate,.561+.006*lean,-.045+.042*lean);
   hips.rotation.set(.012,-.141*rotate,-.013*lean);
   invHip.copy(hips.quaternion).invert();
   for(const side of ['L','R']){
    const sign=side==='L'?1:-1;
    target.set(.17*sign,.081*s,side==='L'?.53:.43).sub(hips.position).applyQuaternion(invHip);
    pole.set(sign*.16,0,1).applyQuaternion(invHip);
    end.setFromAxisAngle(Y,sign*.15).premultiply(invHip);
    solve(legs[side],target,pole,end)
   }
   spine.rotation.set(.08+.008*breath+.098*lean-.084*rotate,-.86*rotate+.014*breath,.065*lean,'YXZ');
   chestPos.copy(spine.position).applyQuaternion(hips.quaternion).add(hips.position);
   invChest.copy(spine.quaternion).invert().multiply(invHip);
   // The remote follows the small press and returns onto the cushion.
   const put=ease(turn,0,.52),wobble=1-put,reach=ease(lift,.08,.54);
   const control=remote.device;
   control.position.set(.314+.087*put,.996+.055*zap-.529*put+.01*wobble*breath,.511-.393*put+.022*zap);
   control.rotation.set(-.28*wobble-.14*zap,-.28-.06*put,-.29*wobble,'YXZ');
   remote.light.emissiveIntensity=.1+zap*4;
   if(put<1)bones.fL00.rotation.x=.33-.19*zap;

   // A screen-only motion borrowed from the in-game gesture track.
   // No call to combat or change to the selected loadout.
   const sweep=ease(lift,.125,.73);
   prop.visible=lift>.105;
   prop.position.set(-.39,.526,.102).sub(chestPos).applyQuaternion(invChest);
   prop.position.lerp(blend.set(-.03,.422,.373),sweep);
   prop.position.x-=.081*Math.sin(sweep*Math.PI);
   prop.position.z+=.047*Math.sin(sweep*Math.PI);
   prop.rotation.set(.29-.49*sweep,.2*sweep,-1.37+1.12*sweep,'YXZ');
   support.copy(prop.userData.gripL);
   const play=ease(lift,.52,.76);
   if(lift>.52){
    gesturePos.copy(prop.position);gestureRot.copy(prop.quaternion);
    action.reloadProgress=.54+.459*ease(lift,.52,1);
    reloadRig.step(0,action);
    reloadRig.pose(.56,support);
    prop.position.lerp(gesturePos,1-play);
    prop.quaternion.slerp(gestureRot,1-play)
   }
   const grip=ease(lift,0,.12);
   target.set(-.266-.055*gesture,.75+.07*gesture,.243+.038*gesture).sub(chestPos).applyQuaternion(invChest);
   target.lerp(blend.copy(prop.userData.gripR).applyQuaternion(prop.quaternion).add(prop.position),grip);
   handRot.set(-1.22,-.15,-.11,'YXZ');
   end.setFromEuler(handRot).premultiply(prop.quaternion);
   freeRot.setFromEuler(handRot.set(-1.37,.37,.11,'YXZ')).premultiply(invChest);
   end.slerp(freeRot,1-grip);
   pole.set(-.79,-.67,-.5);
   solve(arms.R,target,pole,end);
   target.set(.021,-.024,-.092).applyQuaternion(control.quaternion).add(control.position).sub(chestPos).applyQuaternion(invChest);
   target.lerp(blend.copy(support).applyQuaternion(prop.quaternion).add(prop.position),reach);
   target.y+=.23*Math.sin(reach*Math.PI);
   target.z+=.11*Math.sin(reach*Math.PI);
   end.setFromEuler(handRot.set(-1.38,-.1,-.38,'YXZ')).premultiply(control.quaternion).premultiply(invChest);
   handRot.set(-.83,.24,-.98,'YXZ');
   if(play)reloadRig.wrist(handRot);
   wrist.setFromEuler(handRot).premultiply(prop.quaternion);
   end.slerp(wrist,reach);
   pole.set(.72,-.75,-.29);
   solve(arms.L,target,pole,end)
  }
  function pose(options={}){
   if(disposed)return;
   const t=Number(options.time)||0,dt=clamp(Number(options.dt)||0,0,.1);
   const mouth=unit(options.mouth),walk=unit(options.walk),gesture=unit(options.gesture);
   const yaw=clamp(Number(options.yaw)||0,-1.2,1.2),pitch=clamp(Number(options.pitch)||0,-.55,.55);
   const seated=edo&&!!options.seat,turn=seated?unit(options.turn):0;
   const breath=Math.sin(t*1.82),nod=.012*Math.sin(2.62*t)+.033*mouth;
   const lookAcross=ease(turn,0,.79);
   if(seated){
    if(!sitting)seat();
    sit(t,unit(options.zap),turn,unit(options.lift),breath,gesture);
   }else{
    if(sitting){
     actor.equip(null);prop=null;sitting=false;remote.device.visible=false;
     shapeHand('R',restHand);shapeHand('L',restHand);
    }
    walkState.speed=walkState.vz=walk*1.35;
    walkState.z+=walkState.speed*dt;
    walkState.aimYaw=.18*yaw;
    actor.update(dt,walkState);
    actor.root.position.z=0;
    if(!knight){
     spine.rotation.y+=yaw*.18+.042*gesture;
     spine.rotation.x+=.009*breath+.04*gesture;
     spine.rotation.z+=.016*gesture;
     const strength=villain?1:.72;
     bones.armR.rotation.x-=.89*gesture*strength;
     bones.armR.rotation.z-=.18*gesture;
     bones.foreR.rotation.x-=1.12*gesture*strength;
     bones.foreR.rotation.y-=.14*gesture;
     bones.handR.rotation.z+=.26*gesture;
     bones.foreL.rotation.x-=.47*gesture;
     bones.armL.rotation.z+=.12*gesture;
    }
   }
   const facing=(seated?1:.82)*yaw*(1-lookAcross)-1.04*lookAcross;
   const inclination=-pitch+nod+(seated?-.09+.1*lookAcross:0);
   neck.rotation.set(.41*inclination,.46*facing,-.024*lookAcross,'YXZ');
   head.rotation.set(.59*inclination+.009*breath,.54*facing,.024*Math.sin(t*1.23)+.032*gesture,'YXZ');
   rig.setMouth(mouth,mouth*(.35+.23*Math.sin(t*14.7)));
   if(beard){beard.position.y=-.011*mouth;beard.rotation.x=.048*mouth}
   rig.sync()
  }
  function dispose(){
   if(disposed)return;
   disposed=true;
   root.removeFromParent();clothes.dispose();actor.dispose()
  }
  return {root,pose,dispose,eyeHeight:actor.eyeHeight};
 }
 host.UTStoryActors={create};
})(window);
