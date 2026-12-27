/* Ultimo Turno — stage-makeup material, registered to the original skinned surfaces. */
(function(host){
 'use strict';
 const T=host.THREE;
 const slots=12, cell=.105, sampleLimit=54;
 const grids=new WeakMap();
 let plate=null,sampleSerial=0;
 const vec=()=>new T.Vector3(), clamp=T.MathUtils.clamp;
 function getPlate(){
  if(!plate){
   // Derived from the 8.9 portrait-plates makeup swatch. R is its ranked coverage,
   // G pigment, B its wet film. This data texture is shared, with no sRGB transform.
   plate=new T.TextureLoader().load('actor-media/impact-plate.webp');
   plate.wrapS=plate.wrapT=T.MirroredRepeatWrapping;
   plate.colorSpace=T.NoColorSpace;plate.anisotropy=2;
  }
  return plate;
 }
 const cellKey=(x,y,z)=>x+32+(y+8)*64+(z+32)*4096;
 function surfaceGrid(g){
  let grid=grids.get(g);if(grid)return grid;
  const pos=g.attributes.position,indices=g.index.array,centers=new Float32Array(indices.length),bins=new Map();
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i],b=indices[i+1],c=indices[i+2];
   const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3,y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3,z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3;
   centers[i]=x;centers[i+1]=y;centers[i+2]=z;
   const id=cellKey(Math.floor(x/cell),Math.floor(y/cell),Math.floor(z/cell));
   if(!bins.has(id))bins.set(id,[]);bins.get(id).push(i);
  }
  grid={bins,centers,pose:new Float32Array(pos.count*3),serial:new Uint32Array(pos.count)};
  grids.set(g,grid);return grid;
 }
 const tempIndex=[],tri=new T.Triangle(),nearest=vec(),weights=vec(),rest=vec(),normal=vec();
 const boneScratch=new T.Matrix4(),localBone=new T.Matrix4(),restBone=new T.Matrix4();
 const nearestCandidates=[],worldAt=vec(),worldNormal=vec(),est=vec(),estN=vec(),axis=vec();
 const palette=[]; // matrix scratch used only during a hit, shared across every actor
 function poseVertex(mesh,grid,n,out){
  const at=n*3;
  if(grid.serial[n]!==sampleSerial){
   const g=mesh.geometry,indices=g.attributes.skinIndex.array,w=g.attributes.skinWeight.array;
   const vi=n*4,pos=g.attributes.position;
   // Bind vertices in this rig are authored directly in model space.
   let x=0,y=0,z=0;
   const px=pos.getX(n),py=pos.getY(n),pz=pos.getZ(n);
   for(let j=0;j<4;j++){
    const weight=w[vi+j];if(!weight)continue;
    const m=palette[indices[vi+j]].elements;
    x+=weight*(m[0]*px+m[4]*py+m[8]*pz+m[12]);
    y+=weight*(m[1]*px+m[5]*py+m[9]*pz+m[13]);
    z+=weight*(m[2]*px+m[6]*py+m[10]*pz+m[14]);
   }
   grid.pose[at]=x;grid.pose[at+1]=y;grid.pose[at+2]=z;grid.serial[n]=sampleSerial;
  }
  return out.fromArray(grid.pose,at);
 }
 function refine(mesh,seed,hit,hitNormal,best){
  const g=mesh.geometry,grid=surfaceGrid(g),{bins,centers}=grid,indices=g.index.array;
  const ix=Math.floor(seed.x/cell),iy=Math.floor(seed.y/cell),iz=Math.floor(seed.z/cell);
  nearestCandidates.length=0;
  let found=0;
  // A short list of nearby bind triangles keeps posed evaluation bounded, including close-ups of the face.
  for(let x=ix-1;x<=ix+1;x++)for(let y=iy-1;y<=iy+1;y++)for(let z=iz-1;z<=iz+1;z++){
   const bucket=bins.get(cellKey(x,y,z));if(!bucket)continue;
   for(const i of bucket){
    const dx=centers[i]-seed.x,dy=centers[i+1]-seed.y,dz=centers[i+2]-seed.z;
    const entry=tempIndex[found]||(tempIndex[found]=[0,0]);found++;
    entry[0]=i;entry[1]=dx*dx+dy*dy+dz*dz;nearestCandidates.push(entry);
   }
  }
  nearestCandidates.sort((a,b)=>a[1]-b[1]);
  const pos=g.attributes.position,norm=g.attributes.normal;
  for(let k=0;k<Math.min(sampleLimit,found);k++){
   const i=nearestCandidates[k][0],a=indices[i],b=indices[i+1],c=indices[i+2];
   poseVertex(mesh,grid,a,tri.a);poseVertex(mesh,grid,b,tri.b);poseVertex(mesh,grid,c,tri.c);
   tri.closestPointToPoint(hit,nearest);tri.getNormal(normal);
   // Prefer the visible/lit side and the outer garment when two layers are almost coincident.
   const score=nearest.distanceToSquared(hit)+Math.max(0,-normal.dot(hitNormal))*.00055+(mesh.name==='body'?.000025:0);
   if(score>=best.score)continue;
   tri.getBarycoord(nearest,weights);
   if(weights.x<-.001||!Number.isFinite(weights.x+weights.y+weights.z))continue;
   best.score=score;best.surface=mesh.name==='cloth'?'cloth':'skin';
   best.at.copy(nearest);
   best.rest.set(0,0,0).addScaledVector(rest.fromBufferAttribute(pos,a),weights.x)
    .addScaledVector(rest.fromBufferAttribute(pos,b),weights.y).addScaledVector(rest.fromBufferAttribute(pos,c),weights.z);
   best.n.set(0,0,0).addScaledVector(rest.fromBufferAttribute(norm,a),weights.x)
    .addScaledVector(rest.fromBufferAttribute(norm,b),weights.y).addScaledVector(rest.fromBufferAttribute(norm,c),weights.z).normalize();
  }
 }
 const shaderHead=`
 varying vec3 dmgRest;
 varying vec3 dmgNorm;
 uniform sampler2D dmgPlate;
 uniform float dmgAmount;
 uniform float dmgSeed;
 uniform int dmgCount;
 uniform vec4 dmgP[${slots}];
 uniform vec4 dmgN[${slots}];
 uniform vec4 dmgH[${slots}];
 `;
 const shade=`
 vec3 p=dmgRest, n=normalize(dmgNorm);
 vec2 uv=vec2(1.17*p.x+.88*p.z+.08*p.y,1.12*p.y+.24*p.z-.09*p.x)+vec2(dmgSeed,.47*dmgSeed);
 vec3 sw=texture2D(dmgPlate,uv).rgb;
 float coat=smoothstep(1.-dmgAmount-.024,1.-dmgAmount+.024,sw.r)*smoothstep(0.,.025,dmgAmount);
 coat=mix(coat,1.,smoothstep(.97,1.,dmgAmount));
 float mark=0., tear=0., edge=0., wet=sw.b, bone=0., boneRim=0., hole=0., raw=0., cav=0.;
 for(int k=0;k<${slots};k++){
   if(k>=dmgCount)break;
   vec3 d=p-dmgP[k].xyz;
   float r=dmgP[k].w;
   if(dmgH[k].x>0.)cav=max(cav,1.-smoothstep(.26,.38,length(d)));
   if(dot(d,d)>r*r*3.4)continue;
   vec3 face=dmgN[k].xyz;
   vec3 u=normalize(cross(abs(face.y)>.94?vec3(0.,0.,1.):vec3(0.,1.,0.),face));
   vec3 w=cross(face,u);
   vec2 local=vec2(dot(d,u),dot(d,w))/r;
   float facing=smoothstep(-.30,.44,dot(face,n));
   float depth=1.-smoothstep(.45,1.12,abs(dot(d,face))/r);
   vec2 q=local*vec2(1.0,.90);
   vec3 spot=texture2D(dmgPlate,local*.46+vec2(.17*float(k)+dmgSeed,.23*float(k)+.19)).rgb;
   float rim=length(q+vec2(spot.g-.35,sw.b-.4)*.22);
   float mass=1.-smoothstep(.42+spot.g*.13,.68+spot.r*.29,rim);
   float drops=smoothstep(.72,.94,spot.r)*(1.-smoothstep(.68,1.46,rim));
   float run=abs(local.x+.10*sin(local.y*9.+float(k))+.13*(spot.g-.5));
   float streak=(1.-smoothstep(.032,.13+spot.g*.07,run))*smoothstep(-1.6,-.52,local.y)*(1.-smoothstep(-.51,-.14,local.y));
   float pigment=max(mass,max(drops,streak*.92))*depth*facing;
   wet=mix(wet,max(spot.b,.68*mass),pigment);
   mark=max(mark,pigment);
   // Real openings: x half width, y length over width, z its turn, w 1 for
   // buckshot. The rim follows the plate, so no two holes share an outline.
   if(dmgH[k].x>0.&&!(gl_FrontFacing&&dot(face,n)<-.1)){
     float ca=cos(dmgH[k].z),sa=sin(dmgH[k].z);
     vec2 m=vec2(dot(d,u),dot(d,w));
     m=vec2(ca*m.x+sa*m.y,ca*m.y-sa*m.x);
     vec3 rag=texture2D(dmgPlate,m*5.5+vec2(.31*float(k),.57*float(k)+dmgSeed)).rgb;
     float a=atan(m.y,m.x),jag=.78+.30*rag.r+.16*rag.g+.11*sin(3.*a+float(k)*2.1)+.08*sin(7.*a+float(k));
     float taper=max(.16,1.-.62*pow(min(1.,abs(m.x)/(dmgH[k].x*dmgH[k].y)),2.));
     float open=length(vec2(m.x/dmgH[k].y,m.y/mix(1.,taper,step(1.5,dmgH[k].y))))/(dmgH[k].x*jag);
     if(dmgH[k].w>.5)for(int j=0;j<6;j++){
       float t=float(j)*1.047+float(k)*.7,far=dmgH[k].x*(1.45+.55*fract(sin(t*7.3)*43.7));
       open=min(open,length(m-far*vec2(cos(t),sin(t)))/(dmgH[k].x*(.20+.16*rag.r)));
     }
     float through=1.-smoothstep(.9,1.6,abs(dot(d,face))/max(.05,dmgH[k].x*2.4));
     hole=max(hole,step(open,1.)*step(.35,through));
     raw=max(raw,(1.-smoothstep(1.02,1.42+.4*rag.b,open))*through*depth);
   }
   // w: +1 torn cloth, +2 a heavy round that opened the wound to the bone.
   if(dmgN[k].w>1.5){
     float core=length(q*vec2(1.,1.25)+vec2(spot.g-.5,spot.r-.5)*.12);
     bone=max(bone,(1.-smoothstep(.20,.30,core))*depth*facing);
     boneRim=max(boneRim,(1.-smoothstep(.30,.48,core))*depth*facing);
   }
   if(mod(dmgN[k].w,2.)>.5){
     float rip=length(vec2(local.x+.19*local.y,local.y*.52))*2.2+spot.g*.24+sw.b*.12;
     tear=max(tear,(1.-smoothstep(.48,.65,rip))*depth*facing);
     edge=max(edge,(1.-smoothstep(.09,.23,abs(rip-.62)))*depth*facing);
   }
 }
 float ink=max(coat,mark);
 float baseLum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 vec3 dry=mix(vec3(.060,.0035,.008),vec3(.176,.005,.012),sw.g);
 vec3 fresh=mix(vec3(.245,.005,.012),vec3(.44,.008,.021),max(sw.g,wet));
 vec3 pigment=mix(dry,fresh,.25+.67*wet)*(.71+.55*sqrt(clamp(baseLum,0.,1.)));
 diffuseColor.rgb=mix(diffuseColor.rgb,pigment,ink*(.88+.12*max(dmgAmount,mark)));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.004,.01),boneRim*.92);
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.78,.70,.56),vec3(1.,.95,.84),sw.g)*(.85+.3*sw.b),bone);
 if(hole>.5)discard;
 vec3 meat=mix(vec3(.13,.004,.008),vec3(.52,.035,.040),clamp(sw.r*.7+sw.b*.6-.1,0.,1.));
 diffuseColor.rgb=mix(diffuseColor.rgb,meat,raw*.94);
  `;
 const cavity=`
 if(!gl_FrontFacing&&cav>0.){
   float rib=smoothstep(.55,.9,sin(p.y*92.+4.*p.x*p.x*30.+sw.g*1.6))*smoothstep(1.02,1.08,p.y)*(1.-smoothstep(1.36,1.42,p.y))*(1.-smoothstep(.17,.20,abs(p.x)));
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(vec3(.16,.006,.010),vec3(.66,.060,.055),clamp(sw.r*sw.r+.45*sw.b,0.,1.)),vec3(.80,.62,.48),rib*.8),cav);
   totalEmissiveRadiance+=diffuseColor.rgb*.16*cav;
   ink=max(ink,cav);wet=mix(wet,.85,cav);bone=0.;
 }
 `;
 // The same weights drive the renderer's cut plane and the frozen fragment topology.
 // Keep shared data on the geometry; the selected regions belong to each actor.
 const partChannels={armL:0,armR:1,thighL:2,thighR:3,head:4,handL:5,handR:6};
 const bodyParts={head:'head'};
 for(const side of ['L','R']){
  for(const name of ['arm','fore','hand'])bodyParts[name+side]='arm'+side;
  for(const name of ['thigh','shin','foot'])bodyParts[name+side]='thigh'+side;
 }
 function prepareInfluences(mesh){
  const g=mesh.geometry;if(g.attributes.arcLimbWeights)return;
  const count=g.attributes.position.count,limbs=new Uint8Array(count*4),tips=new Uint8Array(count*3);
  const ji=g.attributes.skinIndex.array,w=g.attributes.skinWeight.array;
  const sets=mesh.skeleton.bones.map(b=>{
   const name=b.name.replace(/^blend-/,'');
   const digit=/^f([LR])\d/.exec(name),end=/^(?:foot|toe)([LR])$/.exec(name);
   const whole=digit?'arm'+digit[1]:end?'thigh'+end[1]:bodyParts[name];
   const finger=digit?'hand'+digit[1]:/^hand[LR]$/.test(name)?name:null;
   return [partChannels[whole],partChannels[finger]].filter(x=>x!==undefined);
  });
  for(let i=0;i<count;i++)for(let j=0;j<4;j++){
   const k=i*4+j,weight=Math.round(w[k]*255);if(!weight)continue;
   for(const ch of sets[ji[k]]){
    const target=ch<4?limbs:tips,off=ch<4?i*4+ch:i*3+ch-4;
    target[off]=Math.min(255,target[off]+weight);
   }
  }
  g.setAttribute('arcLimbWeights',new T.Uint8BufferAttribute(limbs,4,true));
  g.setAttribute('arcTipWeights',new T.Uint8BufferAttribute(tips,3,true));
 }
 function partWeights(mesh,part){
  prepareInfluences(mesh);
  const c=partChannels[part];
  return {attribute:c<4?mesh.geometry.attributes.arcLimbWeights:mesh.geometry.attributes.arcTipWeights,channel:c<4?c:c-4};
 }
 function attach(actor,zombie=false){
  if(actor.damageLook)return actor.damageLook;
  const body=actor.root.getObjectByName('body'),cloth=actor.root.getObjectByName('cloth');
  if(!body?.isSkinnedMesh||!cloth?.isSkinnedMesh)return null;
  const skeleton=body.skeleton,bones=new Map(skeleton.bones.map((b,i)=>[b.name,i]));
  while(palette.length<skeleton.bones.length)palette.push(new T.Matrix4());
  const hitRest=Array.from({length:slots},vec);
  let seed=1;
  const marks=Array.from({length:slots},()=>new T.Vector4()),normals=Array.from({length:slots},()=>new T.Vector4()),holes=Array.from({length:slots},()=>new T.Vector4(0,1,0,0));
  const cut=new T.Vector4(0,0,0,0),cutTips=new T.Vector3(),removed=new Set(),hiddenAttachments=new Map();
  const uniforms={dmgP:{value:marks},dmgN:{value:normals},dmgH:{value:holes},dmgCount:{value:0},dmgAmount:{value:0},dmgSeed:{value:zombie?(actor.archetypeId*.173)%1:.173},dmgCut:{value:cut},dmgCutTips:{value:cutTips}};
  let health=100,stage=0,coverage=0,active=false,materialsReady=false,disposed=false,cleanFace=false;
  const bindings=[],owned=new Set(),mapped=[body,cloth],rec={at:vec(),rest:vec(),n:vec(),score:Infinity,surface:''};
  const getKind=m=>m===body?'skin':m===cloth?'cloth':m.parent.name==='head'?'hair':'shoe';
  function pigmentMaterial(base,kind,transform){
   const material=base.clone(),setup=base.onBeforeCompile,priorKey=base.customProgramCacheKey();
   const rigid=!!transform;
   // Through a hole the far wall of the body shows: wet flesh and ribs.
   if(zombie&&!rigid)material.side=T.DoubleSide;
   material.onBeforeCompile=shader=>{
    setup.call(base,shader);
    Object.assign(shader.uniforms,uniforms,{dmgPlate:{value:getPlate()}});
    if(rigid){
     shader.uniforms.dmgBind={value:transform};shader.uniforms.dmgBindNormal={value:new T.Matrix3().getNormalMatrix(transform)};
    }
    const vary='varying vec3 dmgRest;varying vec3 dmgNorm;\n';
    shader.vertexShader=vary+(rigid?'uniform mat4 dmgBind;uniform mat3 dmgBindNormal;\n':'attribute vec4 arcLimbWeights;attribute vec3 arcTipWeights;uniform vec4 dmgCut;uniform vec3 dmgCutTips;varying float dmgHidden;\n')+shader.vertexShader
     .replace('#include <begin_vertex>','#include <begin_vertex>\n'+(rigid?'dmgRest=(dmgBind*vec4(position,1.)).xyz;dmgNorm=dmgBindNormal*normal;':'dmgRest=position;dmgNorm=normal;dmgHidden=max(dot(arcLimbWeights,dmgCut),dot(arcTipWeights,dmgCutTips));'));
    const clothTear=kind==='cloth'?`
     float fiber=.5+.5*sin(p.y*1960.+p.x*830.);
     float threadFade=1.-smoothstep(.45,1.6,fwidth(p.y)*450.);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.156,.065,.036)*(.85+.42*fiber*threadFade),edge*.56);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.012,.016)*(.82+.55*fiber*threadFade),tear*.89);`:'';
    shader.fragmentShader=shaderHead+(rigid?'':'varying float dmgHidden;\n')+shader.fragmentShader.replace('#include <metalnessmap_fragment>',
     (rigid?'':'if(dmgHidden>.52)discard;\n')+'if(dmgAmount>0.0||dmgCount>0){\n'+shade+clothTear+(zombie&&!rigid?cavity:'')+'\nroughnessFactor=mix(roughnessFactor,mix(.79,'+(kind==='cloth'?'.49':kind==='hair'?'.39':'.29')+',wet),ink*.88);\nroughnessFactor=mix(roughnessFactor,.55,bone);\n}\n#include <metalnessmap_fragment>');
   };
   material.customProgramCacheKey=()=>priorKey+'-arc-damage-9-'+(zombie?'z':'')+kind;
   owned.add(material);return material;
  }
  function prepare(){
   if(materialsReady)return;
   materialsReady=true;
   // Accessories use their bind transform. Eyes/teeth, the live weapon and the floor shadow stay legible.
   const meshes=mapped.slice();
   actor.root.traverse(m=>{
    if(!m.isMesh||!m.parent?.isBone||!m.geometry?.attributes.position)return;
    if(/^foot[LR]$/.test(m.parent.name)||(m.parent.name==='head'&&m.geometry.type!=='SphereGeometry'))meshes.push(m);
   });
   for(const mesh of meshes){
    const kind=getKind(mesh),base=mesh.material;
    let bind=null;
    if(mesh===body||mesh===cloth){
     prepareInfluences(mesh);
    }else{
     mesh.updateMatrix();
     bind=skeleton.boneInverses[bones.get(mesh.parent.name)].clone().invert().multiply(mesh.matrix);
    }
    const paint=m=>pigmentMaterial(m,kind,bind);
    const dirty=Array.isArray(base)?base.map(paint):paint(base);
    const phase=mesh.userData.phaseMaterials;
    const next=phase?{base:mesh===body?phase:phase[0],dirty:mesh===body?phase.map(paint):paint(phase[0])}:null;
    bindings.push({mesh,base,dirty,next,paintedFace:mesh===body&&dirty[1]});
   }
  }
  function useDirty(){
   if(active||disposed)return;prepare();active=true;
   for(const b of bindings)b.mesh.material=b.dirty;
   if(cleanFace)protectFace(true);
  }
  function protectFace(on){
   cleanFace=on;
   for(const b of bindings)if(b.paintedFace)b.dirty[1]=on?b.base[1]:b.paintedFace;
  }
  function usePhaseMaterials(){
   prepare();
   for(const b of bindings)if(b.next){
    b.base=b.next.base;b.dirty=b.next.dirty;b.next=null;
    b.mesh.material=active?b.dirty:b.base;
    if(b.mesh===body)b.paintedFace=b.dirty[1];
   }
  }
  function prewarm(){
   if(disposed)return;getPlate();useDirty();
   for(const mesh of mapped)surfaceGrid(mesh.geometry);
  }
  function clear(){
   seed=1;
   active=false;health=100;stage=coverage=0;uniforms.dmgCount.value=uniforms.dmgAmount.value=0;cut.set(0,0,0,0);cutTips.set(0,0,0);removed.clear();
   for(const [mesh,visible] of hiddenAttachments)mesh.visible=visible;hiddenAttachments.clear();
   for(const b of bindings)b.mesh.material=b.base;
  }
  function setHealth(hp){
   hp=clamp(Number(hp),0,100);if(disposed||!Number.isFinite(hp)||hp===health)return;
   health=hp;if(hp===100){clear();return}
   const damage=(100-hp)*.01;
   stage=hp>70?1:hp>40?2:hp>15?3:4;
   coverage=hp<30?(.7+.30*(1-Math.pow(hp/30,1.35))):damage;
   // The swatch accumulates pigment along its streams. These measured ranks correspond
   // to the requested fraction on front/back views of a clothed, lit body.
   if(coverage<=.10)uniforms.dmgAmount.value=coverage*.66;
   else if(coverage<=.40)uniforms.dmgAmount.value=.066+(coverage-.10)*.63;
   else if(coverage<=.70)uniforms.dmgAmount.value=.255+(coverage-.40)*1.05;
   else if(coverage<=.93)uniforms.dmgAmount.value=.57+(coverage-.70)*1.19;
   else uniforms.dmgAmount.value=.8437+(coverage-.93)*(.1563/.07);
   useDirty();
  }
  function hit(event){
   if(disposed||!event?.at)return null;
   const a=event.at;if(!Number.isFinite(a.x+a.y+a.z))return null;
   worldAt.copy(a);
   worldNormal.copy(event.normal||axis.copy(event.direction||{x:0,y:0,z:-1}).negate());
   if(worldNormal.lengthSq()<1e-8)worldNormal.set(0,0,1);else worldNormal.normalize();
   actor.root.updateWorldMatrix(true,true);
   const bi=bones.get(event.bone)??bones.get(event.zone)??0,bone=skeleton.bones[bi];
   restBone.copy(skeleton.boneInverses[bi]).invert();
   localBone.copy(bone.matrixWorld).invert();boneScratch.multiplyMatrices(restBone,localBone);
   est.copy(worldAt).applyMatrix4(boneScratch);estN.copy(worldNormal).transformDirection(boneScratch);
   if(!Number.isFinite(est.x+est.y+est.z))return null;
   for(let i=0;i<skeleton.bones.length;i++){
    const m=palette[i];
    m.multiplyMatrices(skeleton.bones[i].matrixWorld,skeleton.boneInverses[i]);
   }
   sampleSerial++;rec.score=Infinity;rec.rest.copy(est);rec.n.copy(estN);rec.at.copy(worldAt);rec.surface='skin';
   for(const m of mapped)refine(m,est,worldAt,worldNormal,rec);
   let count=uniforms.dmgCount.value;
   let replace=-1,near=Infinity;
   for(let i=0;i<count;i++){
    const c=marks[i],dist=(c.x-rec.rest.x)**2+(c.y-rec.rest.y)**2+(c.z-rec.rest.z)**2;
    if(dist<near){near=dist;replace=i}
   }
   return place(event,bone,count,replace,near);
  }
  // Size of the opening for a calibre tier (entry, exit), metres.
  // Half length of the longest tear: it must not reach the arms.
  const LONGEST=.118;
  const ENTRY=[.016,.026,.040],EXIT=[.027,.046,.072];
  const rayO=vec(),rayD=vec(),out=vec(),far=vec(),farN=vec();
  // Where a round leaves the body: along its path in the bind pose, the
  // first wall that faces away from the entry.
  function exitPoint(dir,limit){
   rayO.copy(rec.rest).addScaledVector(dir,.012);
   let best=limit,found=false;
   // The skin is open under the clothes: either layer can be the wall.
   for(const mesh of mapped){
   const g=mesh.geometry,grid=surfaceGrid(g),pos=g.attributes.position,idx=g.index.array,seen=++sampleSerial;
   if(!grid.tri)grid.tri=new Uint32Array(idx.length/3);
   for(let s=0;s<=limit;s+=cell*.5){
    out.copy(rayO).addScaledVector(dir,s);
    const ix=Math.floor(out.x/cell),iy=Math.floor(out.y/cell),iz=Math.floor(out.z/cell);
    for(let x=ix-1;x<=ix+1;x++)for(let y=iy-1;y<=iy+1;y++)for(let z=iz-1;z<=iz+1;z++){
     const bucket=grid.bins.get(cellKey(x,y,z));if(!bucket)continue;
     for(const i of bucket){
      if(grid.tri[i/3]===seen)continue;grid.tri[i/3]=seen;
      tri.a.fromBufferAttribute(pos,idx[i]);tri.b.fromBufferAttribute(pos,idx[i+1]);tri.c.fromBufferAttribute(pos,idx[i+2]);
      tri.getNormal(normal);const facing=normal.dot(dir);if(facing<.08)continue;
      const t=rayD.subVectors(tri.a,rayO).dot(normal)/facing;
      if(t<.02||t>=best)continue;
      nearest.copy(rayO).addScaledVector(dir,t);
      if(!tri.containsPoint(nearest))continue;
      best=t;found=true;far.copy(nearest);farN.copy(normal);
     }
    }
    if(found&&s>best+cell)break;
   }
   }
   return found;
  }
  function openHole(slot,size,stretch,turn,shot){
   const h=holes[slot],w=Math.max(size,h.x*1.12);
   h.x=Math.min(.062,w);h.y=Math.min(Math.max(stretch,h.y),LONGEST/h.x);h.z=turn;h.w=shot?1:0;
  }
  function freeSlot(){
   const n=uniforms.dmgCount.value;
   if(n<slots){uniforms.dmgCount.value=n+1;holes[n].set(0,1,0,0);return n}
   // The smallest wound gives way.
   let k=0;for(let i=1;i<slots;i++)if(holes[i].x+marks[i].w*.1<holes[k].x+marks[k].w*.1)k=i;
   holes[k].set(0,1,0,0);return k;
  }
  function place(event,bone,count,replace,near){
   const heavy=!!event.heavy,lethal=!!(event.lethal||event.killed);
   // Wound tier by calibre: 1 pistol/SMG, 2 rifles and buckshot, 3 magnum, .50 and blast.
   const tier=event.tier>=1&&event.tier<=3?Math.round(event.tier):heavy?2:1;
   let radius=[.068,.104,.152][tier-1]*(heavy&&tier<3?1.12:1)*(1+((++seed*.193)%1)*.19);
   if(event.zone==='head'||event.zone==='handL'||event.zone==='handR')radius*=.84;
   let slot=count;
   if(count===slots||near<.00028){
    slot=replace;radius=Math.min(tier===3?.21:.185,Math.max(radius,marks[slot].w)*1.12);
   }else {uniforms.dmgCount.value=count+1;holes[slot].set(0,1,0,0)}
   marks[slot].set(rec.rest.x,rec.rest.y,rec.rest.z,radius);
   const torn=(heavy||tier===3)&&rec.surface==='cloth'&&(lethal||tier===3);
   normals[slot].set(rec.n.x,rec.n.y,rec.n.z,(torn?1:0)+(tier===3&&!zombie?2:0));
   let pierced=false,opened=0;
   if(zombie&&!event.mild){
    const rnd=k=>{const v=Math.sin((seed+k)*12.9898+uniforms.dmgSeed.value*78.233)*43758.5453;return v-Math.floor(v)};
    const trunk=event.zone==='torso'||event.zone==='pelvis'||event.zone==='shoulders',hand=/^(hand|foot)/.test(event.zone||''),head=event.zone==='head';
    const shot=event.source==='shotgun',blade=!!event.blade;
    let size=ENTRY[tier-1]*(.85+.4*rnd(1))*(heavy?1.2:1)*(hand?.6:head?.8:trunk?1.1:.85),stretch=1+.35*rnd(2),turn=6.283*rnd(3);
    if(blade&&event.planeNormal){
     // The lips of a cut follow the blade across the surface it met.
     const n=event.planeNormal;axis.set(n.x,n.y,n.z).cross(worldNormal);
     turn=Math.atan2(axis.y,axis.x*worldNormal.z-axis.z*worldNormal.x);
     if(turn>1.5708)turn-=Math.PI;else if(turn<-1.5708)turn+=Math.PI;
    }
    if(blade){size=.013+.006*rnd(1);stretch=event.gash?event.gash/size:4.2;if(event.stab){size=.017+.007*rnd(1);stretch=2.1}}
    openHole(slot,size,stretch,turn,shot);
    marks[slot].w=Math.min(.24,Math.max(marks[slot].w,size*Math.min(stretch,9)*1.15));
    const travel=event.direction&&rayD.set(event.direction.x,event.direction.y,event.direction.z);
    if(travel&&travel.lengthSq()>1e-6&&(!blade||event.through)&&(tier>1||lethal||rnd(4)<.45)){
     // boneScratch still maps the struck bone to its bind pose.
     const dir=axis.copy(travel).normalize().transformDirection(boneScratch);
     if(exitPoint(dir,trunk?.42:head?.30:.24)){
      pierced=true;const k=freeSlot();
      // A round that crosses the belly on its way out can open half of it.
      const gash=!blade&&trunk&&event.zone!=='shoulders'&&(tier===3||lethal&&rnd(5)<.35||heavy&&rnd(5)<.5);
      const width=blade?size:EXIT[tier-1]*(.85+.45*rnd(6))*(hand?.55:trunk?1:.72);
      marks[k].set(far.x,far.y,far.z,Math.min(.24,Math.max(.075,width*(gash?3.4:2.4))));
      normals[k].set(farN.x,farN.y,farN.z,0);
      if(!blade)opened=gash?width*3:width;
      openHole(k,width,blade?stretch:gash?2.4+1.4*rnd(7):1.15+.5*rnd(7),gash?(rnd(8)-.5)*.9:6.283*rnd(8),false);
      if(gash&&k!==slot&&rnd(9)<.55){
       // The tear also runs across the front.
       openHole(slot,size*.8,3+2*rnd(10),(rnd(11)-.5)*.8,shot);
       marks[slot].w=Math.min(.24,Math.max(marks[slot].w,size*4));
      }
     }
    }
   }
   event.surface=rec.surface;useDirty();
   return {zone:event.zone,bone:bone.name,surface:rec.surface,tear:torn,tier,pierced,opened,rest:hitRest[slot].copy(rec.rest)};
  }
  const oldDispose=actor.dispose;
  function dispose(){
   if(disposed)return;clear();disposed=true;
   for(const m of owned)m.dispose();
   owned.clear();bindings.length=0;
  }
  actor.dispose=function(){dispose();return oldDispose.call(this)};
  function removePart(part){
   if(!zombie||disposed||partChannels[part]===undefined||removed.has(part))return false;
   if(/^hand[LR]$/.test(part)&&removed.has('arm'+part.slice(-1)))return false;
   const ch=partChannels[part];
   if(ch<4)cut.setComponent(ch,1);else cutTips.setComponent(ch-4,1);
   const parent=part==='head'?'head':/^thigh[LR]$/.test(part)?'foot'+part.slice(-1):null;
   if(parent)for(const mesh of skeleton.getBoneByName(parent).children){
    if(!mesh.isMesh||mesh.userData.arcSeam)continue;
    hiddenAttachments.set(mesh,mesh.visible);mesh.visible=false;
   }
   if(part==='head')protectFace(false);
   removed.add(part);useDirty();return true;
  }
  const detachHand=side=>removePart('hand'+side);
  const missing=zone=>removed.has(zone)||removed.has(bodyParts[zone]);
  actor.damageLook={hit,health:setHealth,reset:clear,dispose,prepare:prewarm,protectFace,usePhaseMaterials,detachHand,removePart,missing,get cutCount(){return removed.size},get stage(){return stage},get coverage(){return coverage},get markCount(){return uniforms.dmgCount.value},get holes(){return holes}};
  return actor.damageLook;
 }
 host.ArcDamageLook={attach,partWeights};
})(window);
