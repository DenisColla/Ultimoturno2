/* The Samurai hero: armour skinned to the shared skeleton, katana, lacquered
 * scabbard and the body mechanics of moves 12-21 (samurai-moves.js). The
 * sword rig of skanderbeg.js drives both heroes; this file only supplies what
 * differs. See docs/SAMURAI.md for the study of the movements. */
(function(host){
 'use strict';
 const TAU=Math.PI*2;
 const lacquer=0x15100f,cord=0x6d1417,gold=0xd9a648,brass=0x9c7434,skin=0xd8cdb6,wrap=0x17191f;
 // Wardrobe: finish of the lacquered plates and of the steel.
 const FINISHES=[null,{color:[.50,.56,.74],roughness:.92},{color:[1.75,.62,.50],roughness:.9},{color:[1.85,1.72,1.5],roughness:.85}];
 const BLADES=[null,{color:0x4a4f5c,emissive:0x10131c,glow:0x9db8ff},{color:0xffb7a8,emissive:0x5a0d0a,glow:0xff5a3a},{color:0xb9ffe2,emissive:0x0b4a37,glow:0x6dffc6}];
 const BLADE_START=.215,BLADE_TIP=1.28,GUARD=.205,SORI=.055;
 function bytes(text){
  const s=atob(text),b=new Uint8Array(s.length);
  for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);
  return b.buffer;
 }
 // The armour is stored already fitted to the hero's proportions.
 function armour(T){
  const d=host.UT_SAMURAI_MESH,g=new T.BufferGeometry();
  const pos=new Int16Array(bytes(d.pos)),out=new Float32Array(pos.length);
  for(let i=0;i<pos.length;i++)out[i]=pos[i]*1e-4;
  g.setAttribute('position',new T.BufferAttribute(out,3));
  g.setAttribute('normal',new T.BufferAttribute(new Int8Array(bytes(d.n)),3,true));
  g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(bytes(d.uv)),2,true));
  g.setAttribute('skinIndex',new T.BufferAttribute(new Uint8Array(bytes(d.joints)),4));
  g.setAttribute('skinWeight',new T.BufferAttribute(new Uint8Array(bytes(d.weights)),4,true));
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(d.idx)),1));
  return g;
 }
 // Only hands and fingers of the shared body stay in sight, as dark gloves.
 function gloves(T,source,skeleton){
  const g=new T.BufferGeometry(),at=source.attributes,index=source.index,keep=[];
  for(const name of ['position','normal','uv','skinIndex','skinWeight'])if(at[name])g.setAttribute(name,at[name]);
  g.morphAttributes=source.morphAttributes;g.morphTargetsRelative=source.morphTargetsRelative;
  const hand=skeleton.bones.map(b=>/^(hand[LR]|f[LR]\d\d)$/.test(b.name));
  const covered=v=>{
   let w=0;
   for(let k=0;k<4;k++)if(hand[at.skinIndex.getComponent(v,k)])w+=at.skinWeight.getComponent(v,k);
   return w>.35;
  };
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
   if(covered(a)&&covered(b)&&covered(c))keep.push(a,b,c);
  }
  g.setIndex(keep);return g;
 }
 // Tsuka in ray skin under a diamond wrap, pierced iron guard, gold collar.
 function hilt({plate,wire,bead}){
  plate(skin,[[-.178,.014,.019],[-.17,.0165,.0215],[0,.0150,.0195],[.17,.0165,.0215],[.196,.017,.022]],12);
  for(let i=0;i<14;i++){
   const y=-.155+i*.0245;
   for(const s of [-1,1])for(const z of [-1,1])wire(wrap,[[s*.017,y,z*.004,.0045],[s*.009,y+.008,z*.0205,.0048],[-s*.009,y+.018,z*.0205,.0048],[-s*.017,y+.026,z*.004,.0045]],5);
  }
  plate(brass,[[-.194,.010,.014],[-.190,.0175,.0225,0,0,gold],[-.168,.0185,.0235],[-.160,.0165,.0215]],12);
  plate(gold,[[.184,.0185,.0235,0,0,brass],[.198,.019,.024]],12);
  plate(lacquer,[[GUARD-.006,.020,.020],[GUARD-.005,.050,.050,0,0,brass],[GUARD-.001,.053,.053,0,0,gold],[GUARD+.003,.050,.050,0,0,brass],[GUARD+.004,.016,.016]],20);
  bead(gold,.008,.03,.021,.006,.022,.005,7);bead(gold,-.008,-.03,-.021,.006,.022,.005,7);
 }
 // Curved single edge (local +X), ridge line and bright temper band.
 function katana({surface,add,plate}){
  plate(gold,[[GUARD+.003,.019,.0075],[GUARD+.03,.0185,.007]],10);
  const ring=[[1,0,0xffffff],[.62,.42,0xeef4f8],[.18,.80,0x96a4b2],[-.28,1,0x707d8b],[-.92,.62,0x5c6874],[-1,0,0x8a97a4],
   [-.92,-.62,0x5c6874],[-.28,-1,0x707d8b],[.18,-.80,0x96a4b2],[.62,-.42,0xeef4f8]];
  const L=BLADE_TIP-BLADE_START,rows=[0,.12,.25,.38,.50,.62,.74,.85,.935,.965,.985,1];
  surface(ring.length,rows.length,(a,j,i)=>{
   const u=rows[j],[x,z,c]=ring[ring.length-1-i],tip=u>.935?(1-u)/.065:1;
   const w=.0205*(1-.22*u),bend=-SORI*u*u;
   // The point narrows from the edge towards the spine (kissaki).
   const px=x<=-.9?-w:x*w*tip-w*(1-tip);
   add(bend+px,BLADE_START+L*u,z*.0058*(1-.25*u)*Math.max(.02,tip),c);
  });
 }
 function saya({plate,wire}){
  const curve=y=>-SORI*Math.pow(Math.max(0,y+.24-BLADE_START)/(BLADE_TIP-BLADE_START),2);
  const row=(y,w,d,c)=>[y,w,d,0,curve(y),c];
  plate(lacquer,[row(-.004,.012,.006,brass),row(0,.031,.020,gold),row(.022,.031,.020,brass),row(.024,.029,.018,lacquer),row(.18,.029,.018,lacquer),
   row(.36,.028,.0175,lacquer),row(.54,.027,.017,lacquer),row(.72,.026,.0165,lacquer),row(.90,.025,.016,lacquer),row(1.02,.024,.0155,lacquer),
   row(1.022,.0265,.0175,gold),row(1.075,.025,.0165,brass),row(1.085,.010,.007,gold)],14);
  for(let i=0;i<5;i++){
   const y=.10+i*.013;
   plate(cord,[row(y-.006,.029,.018,cord),row(y,.033,.022,cord),row(y+.006,.029,.018,cord)],12);
  }
  wire(cord,[[.02,.13,.022,.005],[.035,.20,.04,.005],[.028,.30,.045,.005],[.012,.38,.035,.004],[.008,.44,.028,.002]],6);
 }
 function texture(T,file,colour){
  const t=new T.TextureLoader().load('actor-media/'+file);
  t.flipY=false;t.anisotropy=4;if(colour)t.colorSpace=T.SRGBColorSpace;return t;
 }
 /* Dress the finished actor rig: armour on the shared skeleton; the civilian
  * clothes, shoes and head stay in the graph (wounds and speech address
  * them) but are never drawn. */
 function dress({T,model,bones,geo,mat,look}){
  const body=model.getObjectByName('body'),cloth=model.getObjectByName('cloth'),skeleton=body.skeleton;
  const finish=Math.max(0,Math.min(3,Math.round(Number(look?.armorFinish)||0)));
  const maps=mat('samurai-maps',()=>new T.MeshStandardMaterial({map:texture(T,'samurai-albedo.webp',true),
   normalMap:texture(T,'samurai-normal.webp'),aoMap:texture(T,'samurai-orm.webp')}));
  const suit=mat('samurai-armour:'+finish,()=>{
   const f=FINISHES[finish],orm=maps.aoMap;
   const m=new T.MeshStandardMaterial({map:maps.map,normalMap:maps.normalMap,aoMap:orm,roughnessMap:orm,metalnessMap:orm,
    roughness:f?f.roughness:1,metalness:1,side:T.DoubleSide});
   if(f)m.color.setRGB(...f.color);
   return m;
  });
  const mesh=new T.SkinnedMesh(geo('samurai-armour',()=>armour(T)),suit);
  mesh.name='Armatura del Samurai';mesh.castShadow=true;mesh.receiveShadow=true;
  model.add(mesh);mesh.bind(skeleton,body.bindMatrix);
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.82,0),1.60);
  cloth.visible=false;
  body.geometry=geo('samurai-gloves:'+body.geometry.uuid,()=>gloves(T,body.geometry,skeleton));
  body.material=mat('samurai-glove',()=>new T.MeshStandardMaterial({color:0x1b1716,roughness:.82,metalness:.05}));
  const face=new T.Group();face.name='volto coperto';face.visible=false;
  for(const m of bones.head.children.slice())if(!m.isBone)face.add(m);
  bones.head.add(face);
  for(const side of ['L','R'])for(const m of bones['foot'+side].children)if(m.isMesh)m.visible=false;
  return mesh;
 }
 function steel(T,mat,look){
  const k=Math.max(0,Math.min(3,Math.round(Number(look?.bladeColor)||0))),b=BLADES[k];
  return mat('samurai-blade:'+k,()=>new T.MeshStandardMaterial({vertexColors:true,color:b?b.color:0xffffff,metalness:.72,roughness:.2,
   emissive:b?b.emissive:0x2c3444,side:T.DoubleSide}));
 }
 // Edge on the drawn arc: warm white by default, tinted by the blade slot.
 const edgeTint=look=>BLADES[Math.max(0,Math.min(3,Math.round(Number(look?.bladeColor)||0)))]?.glow??0xdff0ff;
 /* Body terms of a move: out[] as in skanderbeg.js (1 strike, 2 hip turn,
  * 3 twist, 4 bank, 5 bend, 6 step, 7 left foot lift, 8 rear toe, 9-11 pelvis)
  * plus 12 right foot lift. The feet turn with the spin, so a pirouette is
  * stepped on the balls of the feet instead of wringing the knees. */
 const step01=(v,a,b)=>{v=(v-a)/(b-a);v=v<=0?0:v>=1?1:v;return v*v*(3-2*v)};
 function body(index,p,plant,out){
  const M=host.UTSamuraiMoves,s=(a,b)=>step01(p,a,b),bump=(a,b)=>p>a&&p<b?Math.sin(Math.PI*(p-a)/(b-a)):0;
  let strike=0,hip=0,twist=0,bank=0,bend=0,step=0,liftL=0,liftR=0,toe=0,x=0,y=0,z=0;
  if(p>=0&&p<1)switch(index){
   case M.KESA:{
    // Coil on the back leg, stand tall for a beat, drop through the cut.
    const wind=s(0,.20)-s(.34,.44),cut=s(.36,.56)-s(.78,1);
    strike=cut;hip=-.20*wind+.26*cut;twist=-.42*wind+.46*cut;bank=-.10*wind+.12*cut;bend=-.10*wind+.24*cut;
    step=plant*(.50*(s(.26,.42)-s(.80,1)));liftL=.10*plant*bump(.24,.44);toe=.38*plant*cut;
    x=.04*cut;y=.025*wind-.17*cut;z=-.06*wind+.13*cut;break;}
   case M.GYAKU:{
    const wind=s(0,.12)-s(.12,.28),cut=s(.30,.52)-s(.76,1),whirl=s(.10,.20)-s(.54,.66);
    strike=cut;hip=.24*wind-.10*cut;twist=.42*wind+.18*whirl-.40*cut;bank=.08*wind-.12*cut;bend=.16*wind+.10*whirl-.02*cut;
    step=plant*(.16*whirl+.26*(s(.52,.66)-s(.80,1)));liftL=.17*plant*bump(.12,.44);liftR=.10*plant*bump(.36,.60);toe=.30*plant*cut;
    y=-.17*(s(0,.14)-s(.36,.60))-.05*cut;z=.05*whirl;break;}
   case M.TSUKI:{
    // Chambered at the hip, everything behind the point; tear out leaning back.
    const wind=s(0,.18)-s(.24,.31),lunge=s(.24,.32)-s(.60,.74),tear=s(.57,.67)-s(.84,1);
    strike=lunge;hip=-.22*wind+.20*lunge-.12*tear;twist=-.46*wind+.36*lunge-.34*tear;bank=.05*lunge-.05*tear;
    bend=.10*wind+.34*lunge-.12*tear;
    step=plant*(.66*(s(.22,.31)-s(.74,.98)));liftL=.09*plant*bump(.20,.32);toe=.58*plant*lunge;
    y=-.10*wind-.23*lunge-.09*tear;z=-.10*wind+.24*lunge-.02*tear;break;}
   case M.OTOSHI:{
    const crouch=s(0,.08)-s(.10,.18),air=s(.12,.22)-s(.50,.57),land=s(.52,.60)-s(.76,.98);
    strike=land;hip=.12*crouch;twist=.26*crouch-.16*(s(.16,.30)-s(.36,.46));bank=-.05*air;
    bend=.24*crouch-.20*(s(.34,.46)-s(.48,.56))+.42*land;
    step=plant*.42*land;liftL=.20*(s(.14,.26)-s(.46,.57));liftR=.10*(s(.14,.26)-s(.46,.57));toe=.45*plant*land;
    y=-.20*crouch-.33*land;z=.10*land;break;}
   case M.IAI:{
    // The head stays level while the hips slide under it; then the turn.
    const run=s(0,.10)-s(.36,.48),turn=s(.40,.50)-s(.66,.76),rest=s(.70,.82)-s(.90,1);
    strike=run;hip=-.26*(s(.08,.24)-s(.36,.46));twist=.34*(s(0,.08)-s(.08,.20))-.46*(s(.14,.32)-s(.40,.52))+.22*turn-.30*rest;
    bank=-.07*run-.05*turn;bend=.36*run+.08*turn-.04*rest;
    step=plant*(.62*run+.14*turn+.22*rest);liftL=plant*(.12*bump(0,.16)+.16*bump(.40,.58));liftR=.12*plant*bump(.54,.74);toe=.52*plant*run;
    x=.04*run;y=-.24*run-.07*turn-.10*rest;z=.20*run;break;}
   case M.HIKINUKI:{
    const lunge=s(.05,.14)-s(.36,.48),turn=s(.38,.48)-s(.68,.80),rest=s(.72,.84)-s(.90,1);
    strike=lunge;hip=.18*lunge;twist=.32*lunge-.30*turn-.20*rest;bank=.05*lunge-.08*turn;bend=.30*lunge+.10*turn;
    step=plant*(.58*lunge+.12*turn+.20*rest);liftL=plant*(.08*bump(.03,.14)+.17*bump(.40,.60));liftR=.11*plant*bump(.56,.78);toe=.50*plant*lunge;
    y=-.21*lunge-.10*turn-.10*rest;z=.20*lunge;break;}
   case M.FUTATSU:{
    // Both points drive in, the legs lift the body on the steel, then the
    // arms are thrown open and the whirl shakes the blades clean.
    const wind=s(0,.13)-s(.17,.25),lunge=s(.17,.25)-s(.54,.64),raise=s(.36,.48)-s(.55,.62),open=s(.56,.65)-s(.84,1),turn=s(.58,.66)-s(.76,.86);
    strike=lunge;twist=0;bend=.18*wind+.30*lunge-.34*raise-.20*open;
    step=plant*(.60*(s(.15,.24)-s(.56,.70))+.10*turn);liftL=plant*(.08*bump(.13,.25)+.13*bump(.60,.72));liftR=.10*plant*bump(.68,.82);toe=.50*plant*lunge;
    y=-.12*wind-.24*lunge+.17*raise-.10*open;z=-.09*wind+.22*lunge-.05*raise;break;}
   case M.HAYABUSA:{
    const crouch=s(0,.03)-s(.04,.10),air=s(.06,.14)-s(.40,.46),land=s(.42,.48)-s(.66,.82),rest=s(.74,.84)-s(.90,1);
    strike=land;bend=.20*crouch+.30*(s(.08,.18)-s(.34,.42))+.50*land;twist=-.24*rest;
    step=plant*(.44*land+.20*rest);liftL=.34*(s(.07,.16)-s(.32,.44));liftR=.30*(s(.07,.16)-s(.32,.44));toe=.60*plant*land;
    y=-.18*crouch+.02*air-.42*land-.09*rest;z=.12*land;break;}
   case M.RENGEKI:{
    strike=s(0,.08)-s(.90,1);
    const sway=Math.cos(Math.PI*(p-.12)/.10)*(s(.04,.12)-s(.86,.95));
    twist=.24*sway;hip=.11*sway;bank=.05*sway;bend=.17*strike;
    step=.30*plant*strike;liftL=.10*plant*strike*(1-strike)*4+.14*plant*bump(.36,.50);liftR=.10*plant*bump(.50,.64);toe=.26*plant*strike;
    y=-.15*strike;z=.10*strike;break;}
   default:// Arashi: low and wide, up on the toes, arms flung out by the turn.
    strike=.85;twist=-.10;bank=-.08;bend=.12;liftL=.07;liftR=.05;toe=.10*plant;y=-.13;z=.02;
  }
  out[0]=0;out[1]=strike;out[2]=hip;out[3]=twist;out[4]=bank;out[5]=bend;out[6]=step;out[7]=liftL;out[8]=toe;
  out[9]=x;out[10]=y;out[11]=z;out[12]=liftR;
  return out;
 }
 host.UTSamurai={dress,steel,edgeTint,body,hilt,katana,saya,tip:BLADE_TIP,start:BLADE_START,FINISHES,BLADES};
})(typeof window==='undefined'?globalThis:window);
