/* Navigable, layered sets. Distances are in metres, Y is the height of the soles. */
(function(host){
'use strict';
const templates=new Map(), scripts=new Map(), encoded=new Map();
function script(path){
 if(!scripts.has(path))scripts.set(path,new Promise((ok,fail)=>{
  const el=document.createElement('script');el.src='world-media/'+path;el.onload=ok;el.onerror=fail;document.head.appendChild(el);
 }));
 return scripts.get(path);
}
// Horror grime: the plaster photograph with soot bands at the top and the skirting,
// damp stains, hairline cracks and two old blood runs, baked once into a canvas that
// every level reuses (texture +y is the top of each wall face).
let grimeCanvas=null;
function grimePlaster(img){
 if(grimeCanvas)return grimeCanvas;
 const S=512,cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d');
 if(!g)return null;
 g.drawImage(img,0,0,S,S);
 let seed=91;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 // Overall dinginess, then soot under the ceiling and grime along the floor.
 g.fillStyle='rgba(34,28,22,.30)';g.fillRect(0,0,S,S);
 let grad=g.createLinearGradient(0,0,0,150);grad.addColorStop(0,'rgba(14,10,8,.72)');grad.addColorStop(1,'rgba(14,10,8,0)');
 g.fillStyle=grad;g.fillRect(0,0,S,150);
 grad=g.createLinearGradient(0,350,0,S);grad.addColorStop(0,'rgba(20,14,9,0)');grad.addColorStop(1,'rgba(18,12,8,.78)');
 g.fillStyle=grad;g.fillRect(0,350,S,S-350);
 // Damp blotches and water runs from the ceiling.
 for(let i=0;i<34;i++){
  const x=R()*S,y=R()*S,r=18+R()*60,b=g.createRadialGradient(x,y,0,x,y,r);
  b.addColorStop(0,'rgba(40,30,20,'+(.10+R()*.16)+')');b.addColorStop(1,'rgba(40,30,20,0)');g.fillStyle=b;g.fillRect(x-r,y-r,2*r,2*r);
 }
 for(let i=0;i<14;i++){
  const x=12+R()*(S-24),w=3+R()*10,len=60+R()*220,b=g.createLinearGradient(0,0,0,len);
  b.addColorStop(0,'rgba(48,36,22,.38)');b.addColorStop(1,'rgba(48,36,22,0)');g.fillStyle=b;g.fillRect(x,0,w,len);
 }
 // Hairline cracks, mostly vertical so they survive the horizontal stretch on long walls.
 g.lineCap='round';
 for(let i=0;i<9;i++){
  let x=20+R()*(S-40),y=R()<.5?R()*80:S-R()*120;const down=y<S/2?1:-1;
  g.strokeStyle='rgba(22,17,13,'+(.32+R()*.3)+')';g.lineWidth=.6+R()*1.0;g.beginPath();g.moveTo(x,y);
  for(let n=0,m=6+R()*10;n<m;n++){x+=(R()-.5)*16;y+=down*(8+R()*16);g.lineTo(x,y);
   if(R()<.2){g.moveTo(x,y);g.lineTo(x+(R()-.5)*26,y+down*(6+R()*14));g.moveTo(x,y)}}
  g.stroke();
 }
 // Old blood: a smear at shoulder height that ran down the wall.
 for(const [x0,y0] of [[150,190],[390,232]]){
  const col=a=>'rgba('+(70+R()*30|0)+',6,8,'+a+')';
  const b=g.createRadialGradient(x0,y0,0,x0,y0,26);b.addColorStop(0,col(.62));b.addColorStop(1,col(0));g.fillStyle=b;g.fillRect(x0-30,y0-30,60,60);
  for(let i=0;i<6;i++){const x=x0-18+R()*36,w=1.5+R()*4,len=40+R()*170;
   const d=g.createLinearGradient(0,y0,0,y0+len);d.addColorStop(0,col(.6));d.addColorStop(1,col(.05));g.fillStyle=d;g.fillRect(x-w/2,y0,w,len);
   g.fillStyle=col(.5);g.beginPath();g.arc(x,y0+len,w*.7,0,Math.PI*2);g.fill()}
 }
 grimeCanvas=cv;return cv;
}
function getModel(id){
 if(!templates.has(id))templates.set(id,Promise.all([script('meshopt-decoder.js'),script('gltf-loader.js'),script(id+'.js')]).then(()=>{
  const text=atob(encoded.get(id));encoded.delete(id);
  const bytes=new Uint8Array(text.length);for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);
  const loader=new host.AtelierGLTFLoader().setMeshoptDecoder(host.MeshoptDecoder);
  return new Promise((ok,fail)=>loader.parse(bytes.buffer,'',file=>ok(file.scene),fail));
 }));
 return templates.get(id);
}
function create(kind,scene,options={}){
 const T=host.THREE;
 // The open world lives in openworld.js (same contract, plus world.open).
 if(kind==='openworld'){if(host.UTOpenWorld)return host.UTOpenWorld.create(scene,options);kind='empty'}
 if(!['house','ship','office','empty','parliament','openworld'].includes(kind))kind='empty';
 // Arcade levels are separate places (stages.js). Without a level, the four
 // complete buildings remain available for training and tests.
 const journey=options.level&&kind!=='empty'&&host.UTStages?host.UTStages.get(options.level):null;
 const base=journey?.base,plain=!!journey&&!base;
 const parliament=kind==='parliament'&&(!journey||base==='chamber');
 const parliamentStage=parliament?journey?1:Math.max(1,Math.min(4,Math.trunc(options.stage)||4)):0;
 let chamber=null,coopPartner=null,replicating=false;
 function bindCoopPartner(p){
  coopPartner=p;
  chamber?.presidencyFlag.record(p?recordFire:null);
 }
 function bindReplica(on){replicating=on}
 const house=kind==='house'&&!plain,ship=kind==='ship'&&!plain,office=kind==='office'&&!plain,bare=kind==='empty';
 const W=plain?journey.W:parliament?35:bare?37:ship?11:office?17:22,D=plain?journey.D:parliament?33:bare?37:ship?28:office?19:22;
 const count=office?3:ship?2:1,H=plain?journey.H:parliament?10.6:house?3.7:ship?3.45:3.85;
 const floorStage=journey?.storey||0;
 let breakSeed=137*W+113*D+17*count;
 const breakRandom=()=>((breakSeed=breakSeed*16807%2147483647)/2147483647);
 const root=new T.Group();scene.add(root);root.name=kind;
 const layers=[],batches=[],solids=[],slabs=[],doors=[],stairs=[],landmarks=[],spawns=[],zones=[];
 const encounterSites=new Map(),landings=[],lightSites=[];
 const byStorey=Array.from({length:count},()=>[]),resources=[];
 const trim=house?'#594535':ship?'#203e4a':'#44595e',accent=house?'#236956':ship?'#ad512c':'#107e86';
 const R_PLAYER=.28,GRID_STEP=.5,INV_GRID=1/GRID_STEP;
 const sectorGate={name:ship?'Boccaporto':house?'Porta sul retro':'Passaggio',open:false,targets:[]};
 const gateParts=[],spawnsB=[];
 const spawnBanks=journey&&!parliament?Array.from({length:Math.max(3,journey.share.length)},(_,i)=>i?[]:spawns):
  office?[spawns,spawnsB,[]]:[spawns,spawnsB];
 // Ordered crossings and missions of a journey level. "opened" only grows.
 const crossings=[],tasks=journey?journey.share.map(()=>[]):null;
 let opened=0;
 const clock={value:0};
 let activeSpawns=spawns,buildingGraph=false,ignoreStacks=false,lift=null,activeStage=0;
 const nearbyModels=[];
 const CELL=.085,panels=[],instanced=Array.from({length:count+1},()=>new Map());
 const destructibleProps=[],floorCells=[],coreRegions=[],brokenCoreByStorey=new Uint16Array(count);
 const gridW=2*W*INV_GRID+2,gridD=(2*D+(bare?29:0)+8)*INV_GRID+2;
 const walkableTileMask=Array.from({length:count},()=>new Uint8Array(gridW*gridD));
 const surfaceGrid=new Array(gridW*gridD),noSurfaces=[];
 const gridX=x=>Math.floor((x+W)*INV_GRID),gridZ=z=>Math.floor((z+D+4)*INV_GRID);
 function surfacesAt(x,z){
  const ix=gridX(x),iz=gridZ(z);
  return ix<0||ix>=gridW||iz<0||iz>=gridD?noSurfaces:surfaceGrid[iz*gridW+ix]||noSurfaces
 }
 const regionGrid=Array.from({length:count},()=>new Int16Array(gridW*gridD).fill(-1));
 const doorZones=[],stairZones=[],akAmmoSpawns=[],foodSites=spawnBanks.map(()=>[]);
 // Index the maximum footprint once. Each stamp only visits its local bucket.
 const gridArea=gridW*gridD,voidOpeningBounds=[],openingGrid=new Array(count*gridArea),maxMarkRadius=1.5;
 const bloodGrid=new Array(count*gridArea);
 function indexBounds(grid,item,b,pad,ypad){
  const x0=Math.max(0,gridX(b.x1-pad)),x1=Math.min(gridW-1,gridX(b.x2+pad));
  const z0=Math.max(0,gridZ(b.z1-pad)),z1=Math.min(gridD-1,gridZ(b.z2+pad));
  const k0=nearestStorey(b.y1-ypad),k1=nearestStorey(b.y2+ypad);
  for(let k=k0;k<=k1;k++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
   (grid[k*gridArea+z*gridW+x]??=[]).push(item);
  }
 }
 function indexOpenings(){
  for(const d of doors){
   const dx=d.along?d.wide:.14,dz=d.along?.14:d.wide;
   voidOpeningBounds.push({x1:d.x-dx,x2:d.x+dx,z1:d.z-dz,z2:d.z+dz,y1:d.y,y2:d.y+2.35});
   // The hinge can be at either end of the opening. Use the swept box for
   // broad phase only. Intersect the actual door leaves at their current angle.
   const r=d.wide+.10;
   indexBounds(bloodGrid,{door:d,seen:0},{x1:d.x-r,x2:d.x+r,z1:d.z-r,z2:d.z+r,y1:d.y,y2:d.y+2.35},.01,.01);
  }
  for(const g of gateParts)voidOpeningBounds.push(g.blocker);
  for(const r of stairZones)voidOpeningBounds.push({...r,y1:r.k*H,y2:(r.k+1)*H});
  if(lift)voidOpeningBounds.push({x1:-2.1,x2:2.1,z1:-15.1,z2:stopZ+.2,y1:0,y2:count*H});
  for(const b of voidOpeningBounds)indexBounds(openingGrid,b,b,maxMarkRadius,H);
  // Navigation uses a single coarse box around a piece of furniture.
  // Drops must pass under desks and between the rotated seats in Parliament.
  for(const prop of destructibleProps)indexBloodParts(prop);
  for(const s of solids)if(s.stack)for(const b of s.parts)indexBounds(bloodGrid,{box:b,slab:false,seen:0},b,.001,.001);
  for(const b of solids)if(!b.prop?.bloodParts&&!b.stack)indexBounds(bloodGrid,{box:b,slab:false,seen:0},b,.001,.001);
  for(const b of slabs)indexBounds(bloodGrid,{box:b,slab:true,seen:0},b,.001,.001);
 }
 // Register rigid parts once in the same grid as walls. Local x/z bounds
 // stay axis-aligned, even if the visual instance is rotated around y.
 function bloodPart(prop,x,y,z,w,h,d,c=1,s=0){
  const u=(Math.abs(c*w)+Math.abs(s*d))*.5,v=(Math.abs(s*w)+Math.abs(c*d))*.5;
  const box={x1:-w*.5,x2:w*.5,z1:-d*.5,z2:d*.5,y1:y-h*.5,y2:y+h*.5,x,z,c,s,prop,exact:true,local:true};
  indexBounds(bloodGrid,{box,seen:0},{x1:x-u,x2:x+u,z1:z-v,z2:z+v,y1:box.y1,y2:box.y2},.002,.002);
  prop.bloodParts=true;
 }
 // Parti piane dei modelli fotografici che reggono una macchia: centro e misure, nello spazio del modello.
 const FLAT={bench:[[0,.41,.45,1.02,.78,.12],[0,.765,.27,1.07,.05,.5],[0,.4,-.2,.78,.14,.5],[0,.85,-.53,.84,.78,.14]],
  desk:[[0,.77,0,2.4,.04,.99],[.78,.38,.02,.46,.64,.8]],tribune:[[0,.63,0,1.5,1.05,.84],[0,1.19,0,1.78,.05,.99]]};
 function indexBloodParts(prop){
  if(prop.kind==='glass')return; // Glass already has its exact box.
  for(const ref of prop.instanceRefs){
   const m=batches[ref.k].get(ref.key)[ref.index][0].elements;
   const w=Math.hypot(m[0],m[2]),h=m[5],d=Math.hypot(m[8],m[10]),flat=FLAT[ref.key.split(':')[0]];
   if(flat){
    const c=m[0]/w,s=-m[2]/w;
    for(const [x,y,z,a,b,e] of flat)bloodPart(prop,m[12]+c*x*w+s*z*d,m[13]+y*h,m[14]+c*z*d-s*x*w,a*w,b*h,e*d,c,s);
    continue;
   }
   if(h<.015||Math.abs(m[4])+Math.abs(m[6])>.001||Math.max(w,h,d)<.18)continue;
   if(ref.key.startsWith('box:')&&w>.001&&d>.001){
    bloodPart(prop,m[12],m[13],m[14],w,h,d,m[0]/w,-m[2]/w);
   }else if(prop.kind==='vase'&&ref.key.startsWith('cyl:')){
    // Twelve flat facets match the pot mesh. Never stamp the empty volume
    // of the leaves above it or project a large square across its corners.
    const a=Math.PI/12,r=Math.cos(a)*w*.5-.006;
    for(let i=0;i<12;i++){
     const c=Math.cos((2*i+1)*a),s=Math.sin((2*i+1)*a);
     bloodPart(prop,m[12]+s*r,m[13],m[14]+c*r,w*Math.sin(a),h,.012,c,s);
    }
    bloodPart(prop,m[12],m[13],m[14],r*Math.SQRT2,h,r*Math.SQRT2);
   }
  }
 }
 // Local bounds of the broad surfaces on the imported villa furniture.
 // Built once using the same transform as the model, not its walk blocker.
 function indexBloodModel(prop,id,x,y,z,scale,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const part=(dx,dy,dz,w,h,d)=>bloodPart(prop,x+(c*dx+s*dz)*scale,y+dy*scale,z+(c*dz-s*dx)*scale,
   w*scale,h*scale,d*scale,c,s);
  if(id==='m099'){ // Table, clear space under the top.
   part(0,.768,-.026,2.03,.11,1.10);
   for(const a of [-.815,.815])for(const b of [-.39,.39])part(a,.36,b,.08,.72,.08);
  }else if(id==='m026'){ // Sofa
   part(0,.20,.064,1.54,.373,.51);part(0,.437,-.247,1.46,.65,.13);
  }else if(id==='m000'){ // Upholstered chair
   part(0,.29,.069,.57,.42,.49);part(0,.63,-.32,.57,.74,.10);
   for(const a of [-.33,.33])part(a,.44,.03,.13,.61,.56);
  }else if(id==='m027')part(0,.234,0,.595,.45,.43);
  else if(id==='m011'){ // Shelves
   part(0,.696,0,.54,.028,.41);part(0,.194,0,.55,.02,.41);part(0,.439,-.18,.49,.48,.015);
  }else if(id==='m098'){ // Dining chair
   part(0,.375,.045,.41,.153,.38);part(0,.59,-.143,.38,.54,.118);
  }
 }
 function overlapsOpening(p,r,halfHeight){
  const x=gridX(p.x),z=gridZ(p.z);
  if(x<0||x>=gridW||z<0||z>=gridD||r>maxMarkRadius||halfHeight>H)return true;
  const bucket=openingGrid[nearestStorey(p.y)*gridArea+z*gridW+x];
  if(bucket)for(const b of bucket){
   if(p.x>=b.x1-r&&p.x<=b.x2+r&&p.z>=b.z1-r&&p.z<=b.z2+r&&
      p.y>=b.y1-halfHeight&&p.y<=b.y2+halfHeight)return true;
  }
  return false;
 }
 // Acqua, pozzanghere e muri che colano solo dove il luogo è bagnato davvero (stages.js `wet`):
 // fogne, porto, ponte scoperto, viale sotto la pioggia. Altrove cemento, legno e tappeti restano opachi.
 const wetPlace=journey?!!journey.wet:ship;
 const img=typeof document!=='undefined',solidMat={},currentFloor={value:0};let disposed=false,propPropId=0;
 // The low preset shares diffuse, occlusion and decal maps with the originals.
 // Keep both material identities stable so changing quality never reloads a texture
 // or modifies a GLTF template shared by the next level.
 let lowQuality=false,profileName='high',nightSky=null,serverVapor=null;
 let seaMesh=null,seaHigh=null,seaMedium=null,seaLow=null;
 const simpleByFull=new WeakMap(),fullBySimple=new WeakMap();
 function qualityMaterial(full){
  if(!lowQuality)return fullBySimple.get(full)||full;
  if(!full.isMeshStandardMaterial||full.isMeshPhysicalMaterial)return full;
  let simple=simpleByFull.get(full);
  if(!simple){
   simple=new T.MeshLambertMaterial({
    color:full.color,map:full.map,aoMap:full.aoMap,aoMapIntensity:full.aoMapIntensity,
    emissive:full.emissive,emissiveIntensity:full.emissiveIntensity,emissiveMap:full.emissiveMap,
    alphaMap:full.alphaMap,lightMap:full.lightMap,lightMapIntensity:full.lightMapIntensity,
    flatShading:full.flatShading,fog:full.fog
   });
   // Copy side, vertex colours, alpha/depth and polygon offset, leaving the
   // expensive wet-surface hooks, reflections, normal and roughness maps behind.
   T.Material.prototype.copy.call(simple,full);
   const key=full.customProgramCacheKey();
   if(full.userData.sheet)simple.onBeforeCompile=full.onBeforeCompile;
   if(full.userData.worldUV)worldTexture(simple,full.userData.worldUV);
   if(full.userData.kit)host.UTKit.dress(simple);
   if(key.startsWith('wet-pbr'))simple.color.multiplyScalar(.78);
   if(key.startsWith('wet-wall'))simple.color.multiplyScalar(.92);
   simpleByFull.set(full,simple);fullBySimple.set(simple,full);resources.push(simple);
  }
  return simple;
 }
 function applyQuality(o){
  if(o.isMesh&&!Array.isArray(o.material))o.material=qualityMaterial(o.material);
 }
 function setLowQuality(on,profile=on?'low':'high'){
  if(disposed||profileName===profile)return;
  profileName=profile;lowQuality=!!on;
  gardenQuality?.(profile);
  chamber?.presidencyFlag.setLow(lowQuality);
  root.traverse(applyQuality);
  if(serverVapor)serverVapor.visible=!lowQuality;
  // Drawing the opaque sky last lets the depth test reject covered pixels.
  if(nightSky)nightSky.renderOrder=lowQuality?10:-2;
  if(seaMesh){
   if(lowQuality&&!seaLow){
    seaLow=new T.PlaneGeometry(174,174,40,40).rotateX(-Math.PI/2);
    resources.push(seaLow);
   }
   if(profile==='medium'&&!seaMedium){
    seaMedium=new T.PlaneGeometry(174,174,68,68).rotateX(-Math.PI/2);
    resources.push(seaMedium);
   }
   seaMesh.geometry=lowQuality?seaLow:profile==='medium'?seaMedium:seaHigh;
  }
 }
 const refU=host.__arcReflectionUniforms||(host.__arcReflectionUniforms={
  uReflectionMap:{value:null},
  uReflectionMatrix:{value:new T.Matrix4()},
  uActiveFloorY:{value:0},
  uMirrorPass:{value:0},
  uHasReflection:{value:0},
  uWetTime:{value:0}
 });
 function patchWetShader(shader,label,pairs){
  for(const [target,rep] of pairs){
   if(shader.vertexShader.includes(target)){shader.vertexShader=shader.vertexShader.replace(target,rep);continue;}
   if(shader.fragmentShader.includes(target)){shader.fragmentShader=shader.fragmentShader.replace(target,rep);continue;}
   console.warn('[WetShader]',label,'missing target:',target);
  }
 }
 // Quel che si vede oltre i muri: facciate d'epoca, torri di vetro e mare dagli oblò. Una scatola per
 // edificio; finestre, cornici, serrande e luci nascono nel fragment shader.
 const VIEW_VERTEX=`varying vec2 vWall,vSize;varying vec3 vAt,vTone,vFace;varying float vId;
  #include <fog_pars_vertex>
  void main(){
   vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   vec4 at=modelMatrix*instanceMatrix*vec4(position,1.);
   vAt=at.xyz;vFace=normalize(mat3(instanceMatrix)*(normal/size));
   bool side=abs(normal.x)>.5;
   vWall=vec2(((side?position.z:position.x)+.5)*(side?size.z:size.x),(position.y+.5)*size.y);
   vSize=vec2(side?size.z:size.x,size.y);
   vId=fract(dot(instanceMatrix[3].xz,vec2(.1373,.3191)))*97.+(side?3.:0.);
   #ifdef USE_INSTANCING_COLOR
    vTone=instanceColor;
   #else
    vTone=vec3(1.);
   #endif
   vec4 mvPosition=viewMatrix*at;gl_Position=projectionMatrix*mvPosition;
   #include <fog_vertex>
  }`;
 const VIEW_FRAGMENT=`uniform sampler2D grain;uniform float clock;
  varying vec2 vWall,vSize;varying vec3 vAt,vTone,vFace;varying float vId;
  #include <common>
  #include <fog_pars_fragment>
  float cellNoise(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float softNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(cellNoise(i),cellNoise(i+vec2(1,0)),f.x),mix(cellNoise(i+vec2(0,1)),cellNoise(i+vec2(1,1)),f.x),f.y);}
  float boxMask(vec2 p,vec2 c,vec2 h,float e){vec2 d=abs(p-c)-h;return 1.-smoothstep(-e,e,max(d.x,d.y));}
  // Una stanza dietro il vetro: pareti, soffitto e tenda scorrono con lo sguardo.
  vec3 roomBehind(vec2 q,vec3 look,float seed){
   vec2 p=q+look.xy/max(.25,look.z)*.55;
   float back=smoothstep(.0,.3,p.x)*smoothstep(1.,.7,p.x);
   float lampSpot=exp(-9.*dot(p-vec2(.5,.86),p-vec2(.5,.86)));
   vec3 warm=mix(vec3(.62,.36,.13),vec3(.42,.47,.44),step(.72,fract(seed*7.3)));
   float curtain=step(fract(seed*3.7),.55)*(smoothstep(.3,.18,q.x)+smoothstep(.7,.82,q.x));
   float folds=.75+.25*sin(q.x*70.);
   vec3 c=warm*(.26+.3*back+1.1*lampSpot)*(.55+.45*p.y);
   float shelf=step(fract(seed*11.),.5)*boxMask(p,vec2(.3,.32),vec2(.14,.3),.01);
   c*=1.-.6*shelf;
   return mix(c,warm*.42*folds,clamp(curtain,0.,1.));
  }
  void main(){
   vec3 eye=normalize(vAt-cameraPosition),c;
  #ifdef SEA
   float h=eye.y+.03,t=clock;
   vec2 cloud=eye.xz/max(.08,h)*.35+t*.01;
   vec3 sky=mix(vec3(.115,.15,.185),vec3(.035,.05,.07),smoothstep(0.,.5,h))*(.7+.6*softNoise(cloud*2.));
   vec2 w=eye.xz/max(.02,-h);
   float swell=softNoise(w*vec2(1.7,1.2)+t*.35)*.6+softNoise(w*4.3-t*.5)*.4;
   vec3 sea=mix(vec3(.008,.02,.03),vec3(.06,.1,.125),smoothstep(.35,.95,swell));
   sea+=vec3(.2,.23,.24)*smoothstep(.8,.96,swell)*smoothstep(-.6,-.03,h);
   c=mix(sea,sky,smoothstep(-.004,.004,h));
   c+=vec3(.05,.06,.065)*pow(1.-abs(dot(eye,vFace)),3.);
   gl_FragColor=vec4(c,1.);
  #else
   vec3 g=texture2D(grain,vWall*vec2(.21,.19)+vId*.13).rgb;
   float rough=dot(g,vec3(.6)),stain=softNoise(vec2(vWall.x*1.7+vId,vWall.y*.12));
   vec3 across=normalize(cross(vec3(0,1,0),vFace)+1e-5),look=vec3(dot(eye,across),eye.y,max(.05,-dot(eye,vFace)));
   if(abs(vFace.y)>.5){c=vTone*.18*rough;}
   else{
  #ifdef TOWER
    // Facciata continua: pannelli di vetro, marcapiani, uffici accesi a gruppi.
    vec2 grid=vWall/vec2(1.45,3.2),cell=floor(grid),q=fract(grid);
    float bright=cellNoise(vec2(floor(cell.x/3.),cell.y)+vId),one=cellNoise(cell+vId*1.7);
    float lit=step(.77,bright*.75+one*.25);
    float mull=1.-smoothstep(.02,.035,min(q.x,1.-q.x)),slab=1.-smoothstep(.13,.15,q.y);
    vec3 r=reflect(eye,vFace);
    vec3 glass=mix(vec3(.012,.02,.03),vec3(.1,.13,.16),smoothstep(-.1,.7,r.y))*(.75+.5*softNoise(r.xz*5.+one*.6))+vTone*.12;
    vec2 p=q+look.xy/max(.3,look.z)*.4;
    float strip=smoothstep(.06,.0,abs(fract(p.x*1.)-.5)-.16)*smoothstep(.05,.0,abs(p.y-.9));
    vec3 office=mix(vec3(.34,.36,.33),vec3(.36,.26,.14),step(.5,fract(bright*9.)))*(.2+.45*q.y+1.3*strip)*(.7+.3*one);
    float blind=step(1.-.62*fract(one*5.),q.y);office*=mix(1.,.45+.2*sin(q.y*110.),blind);
    c=mix(glass,office+glass*.35,lit);
    c=mix(c,vTone*(.34+.2*rough),max(mull*.8,slab));
    c*=1.-.5*(smoothstep(.15,.14,q.y)-smoothstep(.13,.12,q.y));
  #else
    // Palazzo di città: intonaco macchiato, persiane, davanzali, serrande al piano strada.
    float bays=max(1.,floor(vSize.x/2.5)),wide=vSize.x/bays,floorId=floor(vWall.y/3.1),y=mod(vWall.y,3.1),x=mod(vWall.x,wide);
    vec2 cell=vec2(floor(vWall.x/wide),floorId);float one=cellNoise(cell+vId),two=fract(one*17.3);
    float top=vSize.y-vWall.y,mid=wide*.5;
    c=vTone*(.5+.75*rough)*(.72+.5*stain);
    // Colature sotto i davanzali e umido alla base.
    c*=1.-.35*smoothstep(.5,.8,softNoise(vec2(vWall.x*7.,vWall.y*.35)+vId))*smoothstep(1.2,.2,y);
    c*=mix(.45,1.,smoothstep(0.,1.6,vWall.y+.5*stain));
    if(top<.5){c*=1.25-.7*smoothstep(.1,.0,abs(top-.36))-.5*smoothstep(.06,.0,abs(top-.12));}
    else if(floorId<.5){
     // Negozi chiusi: serranda ondulata in una cornice di pietra.
     vec2 p=vec2(x,y);float stone=boxMask(p,vec2(mid,1.25),vec2(1.02,1.3),.012),door=boxMask(p,vec2(mid,1.16),vec2(.88,1.16),.01);
     c=mix(c,vTone*1.35*(.5+.6*rough),stone);
     float wave=.5+.5*sin(y*62.8);
     vec3 metal=mix(vec3(.05,.06,.062),vec3(.085,.05,.035),step(.6,two))*(.5+.75*wave)*(.6+.8*softNoise(vec2(vWall.x*3.,y*2.)+vId));
     metal*=.45+.55*smoothstep(2.32,2.05,y);
     metal=mix(metal,vec3(.02,.05,.09)+.05*rough,smoothstep(.62,.66,softNoise(vec2(vWall.x*2.6,y*3.4)+vId*3.))*step(.45,one)*step(y,1.7));
     c=mix(c,metal,door);
     c=mix(c,vTone*1.5*rough,boxMask(vec2(x,y),vec2(mid,2.86),vec2(wide,.07),.01));
     c*=1.-.45*boxMask(vec2(x,y),vec2(mid,2.72),vec2(wide,.07),.03);
    }else{
     vec2 p=vec2(x-mid,y-1.62);
     float trim=boxMask(p,vec2(0),vec2(.66,.93),.012),hole=boxMask(p,vec2(0),vec2(.5,.76),.008);
     float sill=boxMask(p,vec2(0,-.94),vec2(.76,.055),.01),under=boxMask(p,vec2(0,-1.06),vec2(.74,.09),.06);
     float hood=boxMask(p,vec2(0,1.),vec2(.76,.06),.01),shadow=boxMask(p,vec2(0,.88),vec2(.74,.09),.05);
     c*=1.-.5*under;c=mix(c,vTone*1.45*(.5+.6*rough),max(trim,max(sill,hood)));c*=1.-.45*shadow*(1.-hood);
     float open=step(.3,two);
     // Persiane: spalancate sul muro oppure chiuse sulla finestra.
     vec3 wood=mix(vec3(.028,.06,.05),vec3(.075,.045,.028),step(.5,fract(vId*3.1)))*(.7+.6*rough);
     float slat=.45+.55*smoothstep(.0,.6,fract(y*15.));
     float outer=max(boxMask(p,vec2(-.93,0),vec2(.245,.77),.008),boxMask(p,vec2(.93,0),vec2(.245,.77),.008))*open;
     c=mix(c,c*.55,max(boxMask(p,vec2(-.9,-.05),vec2(.26,.78),.05),boxMask(p,vec2(.96,-.05),vec2(.26,.78),.05))*open);
     c=mix(c,wood*slat,outer);
     vec2 q=(p+vec2(.5,.76))/vec2(1.,1.52);
     float lit=step(.68,one)*open;
     vec3 r=reflect(eye,vFace);
     vec3 pane=mix(vec3(.007,.011,.017),vec3(.07,.09,.115),smoothstep(-.05,.6,r.y))*(.6+.8*softNoise(r.xz*6.+two*9.));
     pane+=lit*roomBehind(q,look,one);
     float bars=max(1.-smoothstep(.03,.045,abs(p.x)),max(1.-smoothstep(.02,.032,abs(p.y-.3)),1.-boxMask(p,vec2(0),vec2(.44,.7),.01)));
     pane=mix(pane,vec3(.16,.15,.135)*(.4+.6*rough),bars);
     pane*=.55+.45*smoothstep(.76,.5,p.y);
     vec3 shut=wood*slat*(1.-.6*(1.-smoothstep(.008,.02,abs(p.x))));
     c=mix(c,mix(shut,pane,open),hole);
     // Condizionatore qua e là, come in ogni via vera.
     float unit=step(.8,fract(one*31.))*boxMask(p,vec2(.0,-1.2),vec2(.36,.2),.008);
     float fan=smoothstep(.17,.15,length(p-vec2(-.1,-1.2)))*(.45+.4*step(.5,fract(length(p-vec2(-.1,-1.2))*32.)));
     c=mix(c,vec3(.13,.135,.13)*(.6+.5*rough)*(1.-fan*.75),unit);
     c=mix(c,vTone*1.35*rough,boxMask(vec2(x,y),vec2(mid,.05),vec2(wide,.05),.01));
    }
  #endif
   }
   gl_FragColor=vec4(c,1.);
   #include <fog_fragment>
  #endif
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`;
 const WET_GLSL_NOISE=`
float wetHash21(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*0.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float wetVNoise(vec2 p){
 vec2 i=floor(p);vec2 f=fract(p);
 vec2 u=f*f*(3.0-2.0*f);
 return mix(mix(wetHash21(i),wetHash21(i+vec2(1.0,0.0)),u.x),mix(wetHash21(i+vec2(0.0,1.0)),wetHash21(i+vec2(1.0,1.0)),u.x),u.y);
}`;
 const WET_WORLD_VERT=`#include <worldpos_vertex>
vec4 wetWorldPos=vec4(transformed,1.0);
#ifdef USE_BATCHING
 wetWorldPos=batchingMatrix*wetWorldPos;
#endif
#ifdef USE_INSTANCING
 wetWorldPos=instanceMatrix*wetWorldPos;
#endif
wetWorldPos=modelMatrix*wetWorldPos;
vWetWorldPos=wetWorldPos.xyz;
vec3 wetWN=objectNormal;
#ifdef USE_BATCHING
 mat3 wbm=mat3(batchingMatrix);
 wetWN/=max(vec3(1e-5),vec3(dot(wbm[0],wbm[0]),dot(wbm[1],wbm[1]),dot(wbm[2],wbm[2])));
 wetWN=wbm*wetWN;
#endif
#ifdef USE_INSTANCING
 mat3 wim=mat3(instanceMatrix);
 wetWN/=max(vec3(1e-5),vec3(dot(wim[0],wim[0]),dot(wim[1],wim[1]),dot(wim[2],wim[2])));
 wetWN=wim*wetWN;
#endif
mat3 wmm=mat3(modelMatrix);
wetWN/=max(vec3(1e-5),vec3(dot(wmm[0],wmm[0]),dot(wmm[1],wmm[1]),dot(wmm[2],wmm[2])));
vWetWorldNormal=normalize(wmm*wetWN);`;
 function applyWetFloorShader(m){
  m.onBeforeCompile=shader=>{
   shader.uniforms.uReflectionMap=refU.uReflectionMap;
   shader.uniforms.uReflectionMatrix=refU.uReflectionMatrix;
   shader.uniforms.uActiveFloorY=refU.uActiveFloorY;
   shader.uniforms.uMirrorPass=refU.uMirrorPass;
   shader.uniforms.uHasReflection=refU.uHasReflection;
   shader.uniforms.uWetTime=refU.uWetTime;
   patchWetShader(shader,'wet-pbr-v2',[
    ['#include <common>\n#include <batching_pars_vertex>',`#include <common>\nuniform mat4 uReflectionMatrix;\nvarying vec3 vWetWorldPos;\nvarying vec3 vWetWorldNormal;\nvarying vec4 vReflectCoord;\n#include <batching_pars_vertex>`],
    ['#include <worldpos_vertex>',WET_WORLD_VERT+'\nvReflectCoord=uReflectionMatrix*wetWorldPos;'],
    ['#include <common>\n#include <packing>',`#include <common>\nuniform sampler2D uReflectionMap;\nuniform float uActiveFloorY;\nuniform float uMirrorPass;\nuniform float uHasReflection;\nuniform float uWetTime;\nvarying vec3 vWetWorldPos;\nvarying vec3 vWetWorldNormal;\nvarying vec4 vReflectCoord;\n${WET_GLSL_NOISE}\n#include <packing>`],
    ['#include <color_fragment>',`#include <color_fragment>
float wetIsTop=smoothstep(0.65,0.85,normalize(vWetWorldNormal).y);
float wetStorey=floor(vWetWorldPos.y*0.25+0.5);
vec2 wetXZ=vWetWorldPos.xz+vec2(wetStorey*17.3,wetStorey*31.7);
float wetWx=wetVNoise(wetXZ*0.34+vec2(3.1,-1.7))-0.5;
float wetWz=wetVNoise(wetXZ*0.34+vec2(-7.3,5.9))-0.5;
vec2 wetP=wetXZ+vec2(wetWx,wetWz)*1.45;
float wetField=wetVNoise(wetP*0.44)*0.58+wetVNoise(wetP*1.12+vec2(11.4,-6.2))*0.28+wetVNoise(wetP*2.65+vec2(-4.7,9.3))*0.14;
float wetPuddle=smoothstep(0.465,0.515,wetField)*wetIsTop;
float wetDamp=smoothstep(0.35,0.485,wetField)*wetIsTop;
float wetRim=smoothstep(0.425,0.468,wetField)*(1.0-smoothstep(0.478,0.525,wetField))*wetIsTop;
float wetMacro=wetVNoise(wetXZ*0.29+vec2(5.1,2.3))*0.65+wetVNoise(wetXZ*0.92)*0.35;
diffuseColor.rgb*=mix(0.88,1.12,wetMacro);
diffuseColor.rgb*=mix(1.0,0.46,wetDamp);
diffuseColor.rgb*=mix(1.0,0.68,wetRim);
float wetRw1=sin(vWetWorldPos.x*6.5+uWetTime*1.35+sin(vWetWorldPos.z*3.8))*0.5;
float wetRw2=cos(vWetWorldPos.z*7.2-uWetTime*1.10+cos(vWetWorldPos.x*4.1))*0.5;
vec3 wetWaterWorldN=normalize(vec3((wetRw1+wetRw2)*0.014,1.0,(wetRw2-wetRw1)*0.014));`],
    ['#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=mix(roughnessFactor,0.34,wetDamp*0.68);
roughnessFactor=mix(roughnessFactor,0.025,wetPuddle);`],
    ['#include <normal_fragment_maps>',`#include <normal_fragment_maps>
vec3 wetWaterViewN=normalize((viewMatrix*vec4(wetWaterWorldN,0.0)).xyz);
float wetFlatten=clamp(wetDamp*0.38+wetPuddle*0.57,0.0,0.95);
normal=normalize(mix(normal,wetWaterViewN,wetFlatten));`],
    ['#include <lights_physical_fragment>',`#include <lights_physical_fragment>
material.roughness=mix(material.roughness,0.025,wetPuddle);`],
    ['#include <lights_fragment_maps>',`#include <lights_fragment_maps>
float wetIsActiveFloor=1.0-smoothstep(0.15,0.22,abs(vWetWorldPos.y-uActiveFloorY));
float wetActivePlanar=wetPuddle*wetIsActiveFloor*uHasReflection*(1.0-uMirrorPass);
#if defined( RE_IndirectDiffuse )
 iblIrradiance*=0.20;
#endif
#if defined( RE_IndirectSpecular )
 float wetEnvBoost=mix(0.28,mix(2.8,0.95,wetActivePlanar),max(wetPuddle,wetDamp*0.45));
 radiance*=wetEnvBoost;
#endif`],
    ['#include <aomap_fragment>',`#include <aomap_fragment>
if(wetActivePlanar>0.001){
 vec2 wetReflUv=vReflectCoord.xy/max(vReflectCoord.w,0.0001);
 vec2 wetSampleUv=clamp(wetReflUv+wetWaterWorldN.xz*0.28*wetPuddle,vec2(0.002),vec2(0.998));
 vec3 wetReflCol=texture2D(uReflectionMap,wetSampleUv).rgb;
 vec3 wetViewDirW=normalize(cameraPosition-vWetWorldPos);
 float wetNDotV=clamp(dot(wetWaterWorldN,wetViewDirW),0.0,1.0);
 float wetFresnel=mix(0.18,0.94,pow(1.0-wetNDotV,3.2));
 reflectedLight.indirectSpecular+=wetReflCol*(wetFresnel*wetActivePlanar*1.18);
}`]
   ]);
  };
  m.customProgramCacheKey=()=>'wet-pbr-v2';
  m.needsUpdate=true;
 }
 // Textures follow metres of the world, not the size of each box: no more plaster or
 // planks stretched along a twenty-metre slab. Works on both the full and the light material.
 const WORLD_UV=(u,v)=>`
{vec3 uvN=abs(objectNormal);vec4 uvW=vec4(transformed,1.0);
#ifdef USE_INSTANCING
 uvW=instanceMatrix*uvW;uvN=abs(mat3(instanceMatrix)*(objectNormal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));
#endif
 uvW=modelMatrix*uvW;uvN=abs(mat3(modelMatrix)*uvN);
 vec2 uvM=uvN.y>max(uvN.x,uvN.z)?uvW.xz/${u.toFixed(2)}:uvN.x>uvN.z?uvW.zy/vec2(${u.toFixed(2)},${v.toFixed(2)}):uvW.xy/vec2(${u.toFixed(2)},${v.toFixed(2)});
#ifdef USE_MAP
 vMapUv=uvM;
#endif
#ifdef USE_NORMALMAP
 vNormalMapUv=uvM;
#endif
#ifdef USE_ROUGHNESSMAP
 vRoughnessMapUv=uvM;
#endif
#ifdef USE_AOMAP
 vAoMapUv=uvM;
#endif
}`;
 function worldTexture(m,size){
  const setup=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.userData.worldUV=size;
  m.onBeforeCompile=shader=>{setup.call(m,shader);shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',WORLD_UV(...size)+'\n#include <worldpos_vertex>')};
  m.customProgramCacheKey=()=>key+'|uv'+size;
 }
 // Dry surfaces: a faint large-scale tone, no puddles, and a mirror-free studio reflection.
 // Walls also darken softly where they meet floor and ceiling.
 const CREASE=`float creaseY=mod(vWetWorldPos.y+0.02,${H.toFixed(3)});
diffuseColor.rgb*=mix(1.0,mix(0.66,1.0,smoothstep(0.0,0.6,creaseY))*mix(0.76,1.0,smoothstep(0.0,0.55,${H.toFixed(3)}-creaseY)),1.0-smoothstep(0.35,0.65,abs(normalize(vWetWorldNormal).y)));`;
 function applyDryShader(m,floor){
  const key=(floor?'dry-floor':'dry-wall')+H;
  m.onBeforeCompile=shader=>{
   patchWetShader(shader,key,[
    ['#include <common>\n#include <batching_pars_vertex>',`#include <common>\nvarying vec3 vWetWorldPos;\nvarying vec3 vWetWorldNormal;\n#include <batching_pars_vertex>`],
    ['#include <worldpos_vertex>',WET_WORLD_VERT],
    ['#include <common>\n#include <packing>',`#include <common>\nvarying vec3 vWetWorldPos;\nvarying vec3 vWetWorldNormal;\n${WET_GLSL_NOISE}\n#include <packing>`],
    ['#include <color_fragment>',`#include <color_fragment>
diffuseColor.rgb*=mix(0.90,1.08,wetVNoise(${floor?'vWetWorldPos.xz*0.45':'vec2(vWetWorldPos.x+vWetWorldPos.z,vWetWorldPos.y)*0.5'}));
${floor?'':CREASE}`],
    ['#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=max(roughnessFactor,${floor?'0.6':'0.82'});`],
    ['#include <lights_fragment_maps>',`#include <lights_fragment_maps>
#if defined( RE_IndirectDiffuse )
 iblIrradiance*=0.20;
#endif
#if defined( RE_IndirectSpecular )
 radiance*=${floor?'0.34':'0.18'};
#endif`]
   ]);
  };
  m.customProgramCacheKey=()=>key;m.needsUpdate=true;
 }
 function applyWetWallShader(m){
  m.onBeforeCompile=shader=>{
   patchWetShader(shader,'wet-wall-v2',[
    ['#include <common>\n#include <batching_pars_vertex>',`#include <common>\nvarying vec3 vWetWorldPos;\nvarying vec3 vWetWorldNormal;\n#include <batching_pars_vertex>`],
    ['#include <worldpos_vertex>',WET_WORLD_VERT],
    ['#include <common>\n#include <packing>',`#include <common>\nvarying vec3 vWetWorldPos;\nvarying vec3 vWetWorldNormal;\n${WET_GLSL_NOISE}\n#include <packing>`],
    ['#include <color_fragment>',`#include <color_fragment>
vec3 wetWallN=normalize(vWetWorldNormal);
float wetIsWall=1.0-smoothstep(0.35,0.65,abs(wetWallN.y));
float wetWallU=abs(wetWallN.x)>0.5?vWetWorldPos.z:vWetWorldPos.x;
float wetWallY=vWetWorldPos.y;
float wetMacroGrime=wetVNoise(vec2(wetWallU*0.28+1.9,wetWallY*0.33-2.4))*0.65+wetVNoise(vec2(wetWallU*0.85,wetWallY*0.95))*0.35;
diffuseColor.rgb*=mix(0.84,1.14,wetMacroGrime);
float wetSt1=wetVNoise(vec2(wetWallU*2.1+4.3,wetWallY*0.19-1.2));
float wetSt2=wetVNoise(vec2(wetWallU*6.4-9.1,wetWallY*0.34+3.7));
float wetBlotch=wetVNoise(vec2(wetWallU*0.48+2.7,wetWallY*0.58+8.1))*0.65+wetVNoise(vec2(wetWallU*1.15-5.2,wetWallY*1.25))*0.35;
float wetWallField=(wetSt1*0.65+wetSt2*0.35)*0.58+wetBlotch*0.42;
float wetWallMask=smoothstep(0.515,0.605,wetWallField)*wetIsWall;
diffuseColor.rgb*=mix(1.0,0.70,wetWallMask);
${CREASE}`],
    ['#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=mix(roughnessFactor,0.14,wetWallMask);`],
    ['#include <normal_fragment_maps>',`#include <normal_fragment_maps>
normal=normalize(mix(normal,nonPerturbedNormal,wetWallMask*0.70));`],
    ['#include <lights_physical_fragment>',`#include <lights_physical_fragment>
material.roughness=mix(material.roughness,0.14,wetWallMask);`],
    ['#include <lights_fragment_maps>',`#include <lights_fragment_maps>
#if defined( RE_IndirectDiffuse )
 iblIrradiance*=0.20;
#endif
#if defined( RE_IndirectSpecular )
 radiance*=mix(0.25,2.6,wetWallMask);
#endif`]
   ]);
  };
  m.customProgramCacheKey=()=>'wet-wall-v3'+H;
  m.needsUpdate=true;
 }
 const unit={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,12),leaf:new T.SphereGeometry(.5,8,6),cone:new T.ConeGeometry(.5,1,12),
  ring:new T.TorusGeometry(.43,.065,6,22),hex:new T.CylinderGeometry(.5,.5,1,6)};
 for(const g of Object.values(unit))if(g.attributes.uv)g.setAttribute('uv1',g.attributes.uv);
 // Baked occlusion: furniture darkens toward its base, in every quality profile and at no cost.
 for(const [name,g] of Object.entries(unit)){
  const p=g.attributes.position,c=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++)c.fill(name==='ring'?1:.72+.28*Math.min(1,Math.max(0,p.getY(i)+.5)),i*3,i*3+3);
  g.setAttribute('color',new T.BufferAttribute(c,3));
 }
 resources.push(...Object.values(unit));
 for(let k=0;k<=count;k++){let g=new T.Group();root.add(g);layers.push(g);batches.push(new Map())}
 function loadPBRTex(file,srgb,rx=1,ry=1){
  const t=new T.TextureLoader().load('world-media/'+file);
  t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=2;
  resources.push(t);return t;
 }
 function mat(type){
  if(type==='kit'&&host.UTKit?.material)return solidMat.kit||(solidMat.kit=host.UTKit.material(T));
  if(!solidMat[type]){
   if(type==='lampPool'){
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
     vertexShader:'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
     fragmentShader:'varying vec2 v;void main(){float f=1.-smoothstep(.0,.5,length(v));gl_FragColor=vec4(1.,.65,.26,.21*f*f);}'});
    resources.push(m);return solidMat[type]=m;
   }
   if(img&&['facade','tower','sea'].includes(type)){
    const m=new T.ShaderMaterial({fog:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),grain:{value:loadPBRTex('plaster-albedo.webp',true,1,1)},clock},
     defines:{[type.toUpperCase()]:1},vertexShader:VIEW_VERTEX,fragmentShader:VIEW_FRAGMENT});
    resources.push(m);return solidMat[type]=m;
   }
   const isFloor=type.startsWith('floor_'),baseType=isFloor?type.slice(6):type;
   const opts={color:0xffffff,roughness:baseType==='metal'?.74:baseType==='teak'||baseType==='walnut'?.85:.92,metalness:baseType==='metal'?.46:0};
   if(baseType==='glass')Object.assign(opts,{transparent:true,opacity:.27,roughness:.13,metalness:.18,depthWrite:false});
   const m=baseType==='glow'||baseType==='beacon'?new T.MeshBasicMaterial({color:0xffffff,fog:baseType!=='beacon'}):new T.MeshStandardMaterial(opts);
   if(img&&baseType==='plaster'){
    m.map=loadPBRTex('plaster-albedo.webp',true,2,1);
    m.normalMap=loadPBRTex('plaster-normal.webp',false,2,1);
    m.normalScale=new T.Vector2(wetPlace?.6:.35,wetPlace?.6:.35);
    m.roughnessMap=loadPBRTex('plaster-roughness.webp',false,2,1);
    m.aoMap=loadPBRTex('plaster-ao.webp',false,2,1);
    m.aoMapIntensity=.55;
   }else if(img&&['teak','walnut'].includes(baseType)){
    m.map=loadPBRTex(baseType+'-albedo.webp',true,1,1);
    m.normalMap=loadPBRTex(baseType+'-normal.webp',false,1,1);
    m.normalScale=new T.Vector2(.75,.75);
    m.roughnessMap=loadPBRTex(baseType+'-roughness.webp',false,1,1);
    m.aoMap=loadPBRTex(baseType+'-ao.webp',false,1,1);
    m.aoMapIntensity=.5;
   }else if(img&&baseType==='metal'){
    m.normalMap=loadPBRTex('metal-normal.webp',false,1,1);
    m.normalScale=new T.Vector2(.65,.65);
    m.roughnessMap=loadPBRTex('metal-roughness.webp',false,1,1);
   }
   if(baseType==='grass'){
    m.onBeforeCompile=shader=>{
     shader.vertexShader='varying vec2 lawn;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n lawn=(instanceMatrix*vec4(position,1.)).xz;');
     shader.fragmentShader='varying vec2 lawn;\n'+WET_GLSL_NOISE+'\n'+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.rgb*=.49+.66*wetVNoise(lawn*.95)+.49*wetVNoise(lawn*vec2(32.,16.));');
    };
   }else if(isFloor)wetPlace?applyWetFloorShader(m):applyDryShader(m,true);
   else if(baseType==='plaster')wetPlace?applyWetWallShader(m):applyDryShader(m,false);
   if(baseType==='plaster')worldTexture(m,[3,3.6]);
   else if(isFloor&&(baseType==='teak'||baseType==='walnut'))worldTexture(m,[2.2,2.2]);
   else if(isFloor&&baseType==='metal')worldTexture(m,[1.6,1.6]);
   if(!isFloor&&['matte','metal','teak','walnut'].includes(baseType))m.vertexColors=true;
   resources.push(m);solidMat[type]=m;
  }
  return solidMat[type];
 }
 let activePropRecord=null;
 function shape(k,geo,type,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  const key=geo+':'+type,b=batches[k];if(!b.has(key))b.set(key,[]);
  const q=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz));
  const list=b.get(key);list.push([new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(sx,sy,sz)),color]);
  const ref={k,key,index:list.length-1};
  if(activePropRecord)activePropRecord.instanceRefs.push(ref);
  return ref;
 }
 function box(k,color,x,y,z,w,h,d,type='matte'){return shape(k,'box',type,color,x,y,z,w,h,d)}
 function cyl(k,color,x,y,z,w,h,d=w,type='matte'){return shape(k,'cyl',type,color,x,y,z,w,h,d)}
 function addSolid(x,y,z,w,h,d){
  const o={x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2,y1:y,y2:y+h};
  solids.push(o);
  for(let i=0;i<count;i++)if(o.y2>i*H-.01&&o.y1<(i+1)*H+.1)byStorey[i].push(o);
  if(activePropRecord)activePropRecord.solidRefs.push(o);
  return o;
 }
 function registerProp(k,hp,materialType,supportRef,fn,kind='furniture'){
  const prop={id:++propPropId,k,hp,maxHp:hp,materialType,kind,supportRef,instanceRefs:[],solidRefs:[],meshRoot:null,
   decals:[],alive:[1],
   bounds:{x1:Infinity,x2:-Infinity,y1:Infinity,y2:-Infinity,z1:Infinity,z2:-Infinity},destroyed:false};
  const prev=activePropRecord;activePropRecord=prop;
  try{fn(prop)}finally{activePropRecord=prev}
  for(const s of prop.solidRefs){
   s.prop=prop;
   prop.bounds.x1=Math.min(prop.bounds.x1,s.x1);prop.bounds.x2=Math.max(prop.bounds.x2,s.x2);
   prop.bounds.y1=Math.min(prop.bounds.y1,s.y1);prop.bounds.y2=Math.max(prop.bounds.y2,s.y2);
   prop.bounds.z1=Math.min(prop.bounds.z1,s.z1);prop.bounds.z2=Math.max(prop.bounds.z2,s.z2);
  }
  if(!prop.solidRefs.length)prop.bounds=null;
  destructibleProps.push(prop);
  return prop;
 }
 // Un modello fotografico di prop-kit.js: base in (x,y,z), fronte verso `yaw`.
 function kit(k,name,color,x,y,z,yaw=0,sx=1,sy=sx,sz=sx){return shape(k,name,'kit',color,x,y,z,sx,sy,sz,0,yaw,0)}
 function kitMesh(name){
  const g=host.UTKit?.geometry(T,name),m=g?new T.Mesh(g,mat('kit')):new T.Object3D();
  m.castShadow=m.receiveShadow=true;return m;
 }
 // Mobile a moduli: `cols` campate e `rows` ripiani, ognuno un oggetto con la sua vita. Per fucili,
 // passi e telecamera è un solido solo fatto di pezzi, come i muri. `yaw` a quarti di giro.
 const stacks=[],MODULE={old:[1,.5,.36],new:[1,.5,.36],bind:[1,.5,.36],cart:[1,.5,.36],rack:[1,.74,.72],vault:[1,.62,.36],elec:[.8,.76,.8]};
 const LOOSE={old:'tome',new:'tome',bind:'tome',cart:'carton',rack:'blade',vault:'tray',elec:'blade'};
 function stack(k,{x,z,y=k*H,yaw=0,cols,rows,w,h,d,names,seed=1,hp=44,matter='wood',tint,sides=1,satire}){
  const cs=Math.round(Math.cos(yaw)),sn=Math.round(Math.sin(yaw)),st={k,cells:[],rows,cols,left:0,solid:null,nodes:null,links:null};
  let r=(Math.abs(Math.round(seed))*7919+13)%2147483647;const rnd=()=>(r=r*16807%2147483647)/2147483647;
  for(let side=0;side<sides;side++)for(let col=0;col<cols;col++)for(let row=0;row<rows;row++){
   const f=side?-1:1,u=((col+.5)-cols/2)*w*f,v=sides>1?d/2*f:0,px=x+u*cs+v*sn,pz=z-u*sn+v*cs;
   const name=names[Math.floor(rnd()*names.length)],family=name.replace(/\d+$/,''),m=MODULE[family],facing=yaw+(side?Math.PI:0);
   const prop=registerProp(k,hp,matter,{kind:'floor',k,x1:px-.3,x2:px+.3,z1:pz-.3,z2:pz+.3},p=>{
    p.tint=tint;kit(k,name,'#ffffff',px,y+row*h,pz,facing,w/m[0],h/m[1],d/m[2]);
    const ex=(cs?w:d)/2,ez=(cs?d:w)/2;
    p.solidRefs.push({x1:px-ex,x2:px+ex,z1:pz-ez,z2:pz+ez,y1:y+row*h,y2:y+(row+1)*h,exact:true,tint});
   },'module');
   Object.assign(prop,{stack:st,row,col,side,loose:LOOSE[family],facing});if(satire)prop.satire=satire;
   st.cells.push(prop);
  }
  st.left=st.cells.length;
  const b=st.cells.map(p=>p.bounds),low=q=>Math.min(...b.map(c=>c[q])),high=q=>Math.max(...b.map(c=>c[q]));
  const x1=low('x1'),x2=high('x2'),z1=low('z1'),z2=high('z2');
  st.solid=addSolid((x1+x2)/2,y,(z1+z2)/2,x2-x1,rows*h,z2-z1);
  st.solid.stack=st;st.solid.parts=st.cells.map(p=>p.solidRefs[0]);stacks.push(st);
  return st;
 }
 // Exact visual boxes accept surface marks; approximate model bounds and glass do not.
 function solidBox(k,col,x,y,z,w,h,d,type='matte'){const ref=box(k,col,x,y+h/2,z,w,h,d,type),o=addSolid(x,y,z,w,h,d);o.exact=true;o.tint=col;return {ref,o}}
 function surface(x1,x2,z1,z2,y1,y2=y1){
  const s={x1,x2,z1,z2,y1,y2,broken:false};
  for(let iz=gridZ(z1);iz<=gridZ(z2);iz++)for(let ix=gridX(x1);ix<=gridX(x2);ix++){
   (surfaceGrid[iz*gridW+ix]??=[]).push(s);
  }
  return s
 }
 function ground(k,x1,x2,z1,z2,col,matType){
  const y=k*H;surface(x1,x2,z1,z2,y);
  const rawType=matType||(house||ship&&k===2?'teak':bare?'matte':'plaster');
  const floorType=rawType==='grass'||rawType.startsWith('floor_')?rawType:'floor_'+rawType;
  box(k,col,(x1+x2)/2,y-.085,(z1+z2)/2,x2-x1,.17,z2-z1,floorType);
  slabs.push({x1,x2,z1,z2,y1:y-.17,y2:y,k,broken:false});
 }
 function trimLine(k,x,y,z,w,d,col=trim){return box(k,col,x,y,z,w,.075,d)}
 function point(x,y,z){return{x,y,z}}
 function location(label,x,y,z,spawnable=true){const v={label,x,y,z};landmarks.push(v);if(spawnable)spawns.push(v);return v}
 function originals(k,id,x,y,z,scale=1,yaw=0,prop=null){
  if(prop)indexBloodModel(prop,id,x,y,z,scale,yaw);
  if(!img)return;
  getModel(id).then(source=>{
   if(disposed||prop?.destroyed)return;
   const m=source.clone(true);m.position.set(x,y,z);m.rotation.y=yaw;m.scale.setScalar(scale);
   m.traverse(c=>{if(c.isMesh){c.castShadow=true;c.receiveShadow=true;if(lowQuality)applyQuality(c)}});
   layers[k].add(m);nearbyModels.push({m,k,x,z});
   if(prop)prop.meshRoot=m;
  }).catch(()=>{});
 }
 function sign(k,title,x,y,z,angle=0,width=2.1){
  if(!img)return;const cv=document.createElement('canvas');cv.width=512;cv.height=112;
  const g=cv.getContext('2d');if(!g)return;g.fillStyle=ship?'#ece7c7':'#134a43';g.fillRect(0,0,512,112);
  g.fillStyle=ship?'#293940':'#f1eabc';g.font='600 51px sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillText(title.toUpperCase(),256,58,482);
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.LinearFilter;
  const m=new T.MeshBasicMaterial({map:tex}),geo=new T.PlaneGeometry(width,width*112/512),mesh=new T.Mesh(geo,m);
  mesh.position.set(x,y,z);mesh.rotation.y=angle;layers[k].add(mesh);resources.push(tex,m,geo);
 }
 // A single pane owns its visual instance and collider. Breaking one leaves
 // the adjacent windows, frame, sill and progression gates in place.
 function glassPane(k,col,x,y,z,w,h,d){
  return registerProp(k,12,'glass',null,p=>{
   p.tint=col;
   solidBox(k,col,x,y,z,w,h,d,'glass').o.glass=true;
  },'glass');
 }
 // A sparse, irregular fringe on the lower frame remains after shattering.
 // One batched mesh per storey, with all transforms prepared at level load.
 function prepareSills(){
  let geometry,material;
  for(let k=0;k<count;k++){
   const panes=destructibleProps.filter(p=>p.k===k&&p.kind==='glass'&&p.framed);
   if(!panes.length)continue;
   if(!geometry){
    const verts=[];
    for(const [x,w,h] of [[-.5,.067,.14],[-.44,.05,.062],[-.33,.047,.03],[-.16,.038,.045],[.22,.034,.025],[.36,.05,.074],[.405,.058,.048],[.445,.055,.17]]){
     verts.push(x,0,0,x+w,0,0,x+w*(x<0?.29:.75),h,0);
    }
    geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    material=new T.MeshBasicMaterial({color:0xbfe8f3,transparent:true,opacity:.61,side:T.DoubleSide,depthWrite:false});
    resources.push(geometry,material);
   }
   const edges=new T.InstancedMesh(geometry,material,panes.length);
   edges.name='Schegge sul davanzale';edges.count=0;edges.frustumCulled=false;edges.visible=false;
   layers[k].add(edges);
   for(const p of panes){
    const b=p.bounds,w=b.x2-b.x1,d=b.z2-b.z1;
    const m=new T.Matrix4().makeRotationY((w>d?0:Math.PI/2)+(p.id%2?Math.PI:0));
    m.scale({x:Math.max(w,d),y:.81+(p.id%5)*.11,z:1});
    m.setPosition((b.x1+b.x2)*.5,b.y1,(b.z1+b.z2)*.5);
    p.sill={edges,m};
   }
  }
 }
 function wall(k,axis,a,b,fix,col,h=H-.1,thick=.16,finish='plaster'){
  if(b-a<.02)return;const along=axis==='x',x=along?(a+b)/2:fix,z=along?fix:(a+b)/2,w=along?b-a:thick,d=along?thick:b-a,y=k*H;
  // A breach may never bypass the crossing between two sectors.
  if(journey?.solid?.(axis,fix)){solidBox(k,col,x,y,z,w,h,d,finish).o.wallAlong=along;return}
  if(finish==='glass'){
   const n=Math.ceil((b-a)/2.4),span=(b-a)/n;
   for(let i=0;i<n;i++){
    const u=a+(i+.5)*span;
    glassPane(k,col,along?u:fix,y,along?fix:u,along?span:thick,h,along?thick:span);
   }
   return;
  }
  const made=solidBox(k,col,x,y,z,w,h,d,finish),trimRef=trimLine(k,x,y+.10,z,w+(along?0:.052),d+(along?.052:0));
  // Every wall is a destructible panel: a grid of small cells sharing one collision box.
  const cols=Math.max(1,Math.round((b-a)/CELL)),rows=Math.max(1,Math.round(h/CELL));
  const P={id:panels.length,k,along,a,b,fix,y0:y,h,thick,finish,color:new T.Color(col),cols,rows,cw:(b-a)/cols,ch:h/rows,
   alive:new Uint8Array(cols*rows).fill(1),dmg:new Float32Array(cols*rows),lost:0,solid:made.o,body:made.ref,trim:trimRef,mesh:null,decals:[]};
  P.holes=new Uint32Array((cols+1)*(rows+1));
  made.o.panel=P;panels.push(P);
 }
 function threshold(k,axis,a,b,fix,mid,col,label){
  const wide=1.84,lo=mid-wide/2,hi=mid+wide/2,along=axis==='x',y=k*H,dh=2.34;
  wall(k,axis,a,lo,fix,col);wall(k,axis,hi,b,fix,col);
  box(k,col,along?mid:fix,y+(H+dh)/2,along?fix:mid,along?wide:.16,H-dh,along?.16:wide,'plaster');
  for(const n of [lo,hi])box(k,trim,along?n:fix,y+dh/2,along?fix:n,along?.095:.21,dh,along?.21:.095);
  box(k,trim,along?mid:fix,y+dh,along?fix:mid,along?wide+.08:.21,.10,along?.21:wide+.08);
  // The automatic double doors swing toward the room and leave a continuous
  // clear corridor. Each leaf has a real hinge and a collidable swept edge.
  const orientation=along?0:-Math.PI/2,leaf=wide*.5,openSign=along?1:Math.sign(fix);
  const d={x:along?mid:fix,y,z:along?fix:mid,wide:leaf,along,angle:0,sign:openSign,hold:0,leaves:[]};
  for(let i=0;i<2;i++){
   const shift=i?hi:lo,pivot=new T.Group(),base=orientation+i*Math.PI;
   pivot.position.set(along?shift:fix,y,along?fix:shift);pivot.rotation.y=base;layers[k].add(pivot);
   const item={px:pivot.position.x,pz:pivot.position.z,base,dir:i?-1:1,pivot,door:d,meshes:[]};d.leaves.push(item);
   function panel(x,yy,z,w,h,depth,color,material='matte'){
    const m=new T.Mesh(unit.box,mat(material).clone());m.material.color.set(color);m.position.set(x,yy,z);m.scale.set(w,h,depth);pivot.add(m);resources.push(m.material);
    item.meshes.push(m);return m;
   }
   const tone=house?'#916749':ship?'#677e84':'#4a696d';
   panel(leaf/2,dh/2,0,leaf-.043,dh-.045,.083,tone,house?'walnut':'metal');
   panel(leaf*.51,dh*.69,0,leaf*.57,.50,.099,house?'#836042':'#b4d6cb');
   panel(leaf-.18,1.04,0,.19,.055,.17,'#ceb878','metal');
   // The leaf itself splinters cell by cell. Its grid covers the main slab in hinge space.
   const x0=.0215,lw=leaf-.043,lh=dh-.045,cols=Math.max(4,Math.round(lw/.115)),rows=Math.max(8,Math.round(lh/.117));
   Object.assign(item,{wood:house,tone:new T.Color(tone),x0,y0:.0225,lw,lh,cols,rows,cw:lw/cols,ch:lh/rows,
    alive:new Uint8Array(cols*rows).fill(1),dmg:new Float32Array(cols*rows),lost:0,parts:null,mesh:null,broken:false,marks:null,chips:null,decals:[]});
  }
  doors.push(d);
  doorZones.push({k,x1:(along?lo:fix)-R_PLAYER*2.5,x2:(along?hi:fix)+R_PLAYER*2.5,z1:(along?fix:lo)-R_PLAYER*2.5,z2:(along?fix:hi)+R_PLAYER*2.5});
  if(label){
   if(along)sign(k,label,mid,y+2.68,fix+.098,0,1.65);
   else {const dir=fix<0?1:-1;sign(k,label,fix+dir*.103,y+2.65,mid,dir*Math.PI/2,1.82)}
  }
 }
 function flush(){
  for(let k=0;k<=count;k++)for(const [key,list] of batches[k]){
   const [geo,type]=key.split(':'),m=new T.InstancedMesh(unit[geo]||host.UTKit?.geometry(T,geo)||unit.box,mat(type),list.length);
   for(let i=0;i<list.length;i++){m.setMatrixAt(i,list[i][0]);m.setColorAt(i,new T.Color(list[i][1]))}
   m.computeBoundingSphere();m.receiveShadow=true;m.castShadow=type!=='glow'&&type!=='beacon'&&type!=='glass'&&type!=='lampPool';
   layers[k].add(m);instanced[k].set(key,m);
  }
 }
 function plant(k,x,z,y=k*H){
  registerProp(k,20,'ceramic_foliage',{kind:'floor',k,x1:x-.27,x2:x+.27,z1:z-.27,z2:z+.27},p=>{
   p.tint='#bf7954';
   cyl(k,'#bf7954',x,y+.24,z,.54,.48);
   for(let i=0;i<7;i++){const a=i*2.39;shape(k,'leaf','matte',i%2?'#54745f':'#79976a',x+Math.sin(a)*.16,y+.71+i%2*.085,z+Math.cos(a)*.16,.19,.73,.11,Math.cos(a)*.47,0,Math.sin(a)*.47)}
   addSolid(x,y,z,.54,1.08,.54);
  },'vase');
 }
 function cabinet(k,x,z,w,d,h,col='#78624e',fixtures=null){
  const y=k*H;
  const chest=registerProp(k,95,'wood',{kind:'floor',k,x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2},p=>{
   p.tint=col;fixtures?.();
   const o=addSolid(x,y,z,w,h,d),n=Math.max(1,Math.round(w/.74));o.exact=true;o.tint=col;
   for(let i=0;i<n;i++)kit(k,'cabinet',col,x-w/2+(i+.5)*w/n,y,z,0,w/n/.72,h,d/.52);
  });
  if(office||parliament||plain)chest.satire='desk';
 }
 function bed(k,x,z,tone,double=false){
  const y=k*H,w=double?2.05:1.55,d=2.45;
  registerProp(k,100,'fabric',{kind:'floor',k,x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2},p=>{
   p.tint=tone;kit(k,double?'bed2':'bed1',tone,x,y,z);
   addSolid(x,y,z,w,.35,d).exact=true;addSolid(x,y,z-1.22,w+.12,1.03,.12).exact=true;
   addSolid(x,y+.35,z,w,.3,d).propOnlyRay=true;
  });
  registerProp(k,45,'wood',{kind:'floor',k,x1:x+w/2+.21,x2:x+w/2+.77,z1:z-1.10,z2:z-.58},p=>{
   originals(k,'m011',x+w/2+.49,y,z-.84,.80,0,p);addSolid(x+w/2+.49,y,z-.84,.56,.52,.52);
  });
 }
 // The dining-table model measures 2.256 × .877 × 1.390 before scaling.
 // Use the full footprint for both room variants, including the overhang.
 function diningTable(k,x,z,scale){
  const y=k*H,w=2.256*scale,h=.877*scale,d=1.390*scale;
  return registerProp(k,68,'wood',{kind:'floor',k,x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2},p=>{
   p.tint='#a78660';
   originals(k,'m099',x,y,z,scale,0,p);
   addSolid(x,y,z,w,h,d);
  },'table');
 }
 function desk(k,x,z,facing=1){
  const y=k*H;
  const table=registerProp(k,68,'wood',{kind:'floor',k,x1:x-1.2,x2:x+1.2,z1:z-.5,z2:z+.5},p=>{
   p.tint='#aa8c70';
   kit(k,'desk','#aa8c70',x,y,z,facing>0?Math.PI:0);
   const o=addSolid(x,y+.75,z,2.4,.11,.99);o.exact=true;o.tint='#aa8c70';
   for(const a of [-.99,.99])addSolid(x+a,y,z,.12,.8,.82);
  },'table');
  if(office||parliament||plain)table.satire='desk';
  // The display, its base and keyboard are supported by this desk.
  table.display=registerProp(k,28,'glass_tech',{kind:'floor',k,x1:x-.45,x2:x+.45,z1:z-.3,z2:z+.3},()=>{
   kit(k,'pc','#526467',x,y+.86,z+.1*facing,facing>0?0:Math.PI);
   const ms=addSolid(x,y+.86,z+.14*facing,.88,.68,.28);ms.propOnlyRay=true;
  });
  const cz=z-.94*facing;
  registerProp(k,42,'fabric',{kind:'floor',k,x1:x-.31,x2:x+.31,z1:cz-.31,z2:cz+.31},()=>{
   kit(k,'chair','#4c5a58',x,y,cz,facing>0?.18:Math.PI+.18);addSolid(x,y,cz,.56,.93,.56);
  });
 }
 function vendor(k,x,z){
  const y=k*H;kit(k,'vending','#334d52',x,y,z);addSolid(x,y,z,.97,2.05,.74).exact=true;
 }
 // The housing is static; the tube under it belongs to the atmosphere (flicker and blackouts).
 function lightFixture(k,x,z,y=k*H+H-.24,room=''){
  box(k,'#787f75',x,y,z,.42,.13,1.27,'metal');lightSites.push({k,x,y:y-.071,z,room});
 }
 function findWallPanel(k,x,z,y){
  let best=null,bestD=Infinity;
  for(const P of panels){
   if(P.k!==k||y<P.y0||y>P.y0+P.h)continue;
   const u=P.along?x:z,fix=P.along?z:x;
   if(u<P.a-.1||u>P.b+.1)continue;
   const d=Math.abs(fix-P.fix);
   if(d<.35&&d<bestD){bestD=d;best=P}
  }
  if(!best)return null;
  const u=(best.along?x:z)-best.a,v=y-best.y0;
  return {kind:'panel',panel:best,cell:cellAt(best,u,v)};
 }
 function frameArt(k,x,z,y,w,rotation=0){
  const sx=rotation?0.065:w,sz=rotation?w:.065;
  const sup=findWallPanel(k,x,z,y)||{kind:'floor',k,x1:x-sx/2,x2:x+sx/2,z1:z-sz/2,z2:z+sz/2};
  registerProp(k,22,'wood',sup,()=>{
   box(k,trim,x,y,z,sx,1.02,sz);const dx=rotation?.041:0,dz=rotation?0:.041;
   box(k,'#dcc689',x+dx,y,z+dz,rotation?.015:w-.11,.91,rotation?w-.11:.015);
   shape(k,'leaf','matte','#4b847e',x+dx*1.35,y-.13,z+dz*1.35,rotation?.019:w*.70,.56,rotation?w*.70:.019);
   shape(k,'leaf','matte','#b96945',x+dx*1.5+(rotation?0:-.27),y+.21,z+dz*1.5+(rotation?-.27:0),rotation?.021:.25,.25,rotation?.25:.021);
   const s=addSolid(x,y-.51,z,Math.max(.14,sx+.08),1.02,Math.max(.14,sz+.08));
   s.propOnlyRay=true;
  });
 }
 function fitRoom(k,i,side,x1,x2,z1,z2,name){
  const y=k*H,cx=(x1+x2)/2,cz=(z1+z2)/2,w=x2-x1,d=z2-z1,sg=side?1:-1;
  const outer=side?x2:x1,rim=outer-sg*1.35;
  if(/Camera|Terza camera|Cabine|Infermeria/.test(name)){
   bed(k,rim-sg*.9,z1+2.10,['#9b6155','#709b8a','#9a8b66'][(i+k+side)%3],house&&k===1&&!side);
   if(ship)bed(k,rim-sg*.95,z2-2.0,'#5f7c80');
   else cabinet(k,rim-sg*1.2,z2-.65,2.1,.72,1.52);
  }else if(name==='Cucina'||name==='Cambusa'){
   cabinet(k,cx,z1+.62,Math.min(w-2.2,5.9),.98,.97,'#486f65',()=>{
    kit(k,'stove','#c9d2cc',cx-.6,y,z1+.66);
   });
   registerProp(k,120,'metal',{kind:'floor',k,x1:rim-.55,x2:rim+.55,z1:z1+1.865,z2:z1+2.835},()=>{
    kit(k,'fridge','#aebbb4',rim,y,z1+2.35,-sg*Math.PI/2);addSolid(rim,y,z1+2.35,1.0,1.92,.97).exact=true;
   });
   diningTable(k,cx+sg*.88,z2-2.07,.90);
  }else if(name.includes('Bagno')){
   const bx=rim-sg*1.0;kit(k,'bath','#e1e9d8',bx,y,z1+1.51,0);addSolid(bx,y,z1+1.51,2.22,.58,1.10);
   kit(k,'toilet','#f1eee1',rim,y,z2-1.6,-sg*Math.PI/2);addSolid(rim,y,z2-1.6,.68,.8,.67);
   registerProp(k,95,'wood',{kind:'floor',k,x1:cx-.72,x2:cx+.72,z1:z1+.24,z2:z1+.88},p=>{
    p.tint='#a7ac9a';kit(k,'sink','#a7ac9a',cx,y,z1+.56);addSolid(cx,y,z1+.56,1.45,.82,.64).exact=true});
  }else if(/Soggiorno|studio|Sala da pranzo|Quadrato|Mensa|consiglio|riunioni/.test(name)){
   if(/Soggiorno|studio|Quadrato/.test(name)){
    registerProp(k,85,'fabric',{kind:'floor',k,x1:cx-1.1,x2:cx+1.1,z1:z1+1.05,z2:z1+1.95},p=>{originals(k,'m026',cx,y,z1+1.5,1.1,0,p);addSolid(cx,y,z1+1.5,2.05,1.05,.82)});
    registerProp(k,55,'fabric',{kind:'floor',k,x1:rim-.45,x2:rim+.45,z1:z2-2.45,z2:z2-1.55},p=>{originals(k,'m000',rim,y,z2-2.0,1.05,sg*Math.PI*.43,p);addSolid(rim,y,z2-2,.86,1,.84)});
    if(name==='Soggiorno'){registerProp(k,50,'glass_tech',{kind:'floor',k,x1:cx+.25,x2:cx+1.07,z1:z2-1.16,z2:z2-.54},p=>{originals(k,'m027',cx+.66,y,z2-.85,1.3,Math.PI,p);addSolid(cx+.66,y,z2-.85,.82,1.0,.62)})}
   }else{
    // In the journey a boss walks this room: the table leaves it a way on both sides.
    const tx=cx-sg*(journey?.10:.62);
    diningTable(k,journey?tx:cx-sg*.60,cz,journey?1.08:1.23);
    for(const dir of [-1,1]){registerProp(k,40,'wood',{kind:'floor',k,x1:tx-.31,x2:tx+.31,z1:cz+dir*1.09-.29,z2:cz+dir*1.09+.29},p=>{originals(k,'m098',tx,y,cz+dir*1.09,1,dir===1?Math.PI:0,p);addSolid(tx,y,cz+dir*1.09,.61,1,.58)})}
   }
   plant(k,rim,z1+1.0);
  }else if(/Archivio|Biblioteca|Deposito|Stiva|Magazzino|impianti/.test(name)){
   if(ship){
    for(let n=0;n<3;n++){const x=rim-sg*(.45+n*.85),z=z1+1.35;registerProp(k,55,'wood',{kind:'floor',k,x1:x-.39,x2:x+.39,z1:z-.39,z2:z+.39},p=>{p.tint='#80593a';kit(k,n%2?'barrel':'crate',n%2?'#34606e':'#8a6440',x,y,z,n,n%2?1.05:.8,n%2?1.05:.94);addSolid(x,y,z,.77,.94,.77)})}
    for(let j=0;j<2;j++){const x=rim-sg*(j*1.6+.5);registerProp(k,65,'wood',{kind:'floor',k,x1:x-.62,x2:x+.62,z1:z2-2.31,z2:z2-.97},p=>{p.tint='#986d46';kit(k,'crate','#986d46',x,y,z2-1.64,0,1.22,1.12,1.33);addSolid(x,y,z2-1.64,1.22,1.12,1.33).exact=true;})}
   }else{
    stack(k,{x:outer-sg*3.92,z:z1+.71,cols:5,rows:4,w:.99,h:.5,d:.4,names:/impianti|Deposito|Magazzino/.test(name)?['cart0','bind0','cart1']:['old0','new0','old1','bind0','new1','old2'],
     seed:i*13+k*5+side,hp:40,matter:'wood',tint:'#a2855a'});
    cabinet(k,rim,z2-.65,1.77,.76,1.12);
   }
  }else if(/pausa|caffè/.test(name)){
   vendor(k,cx,z1+.63);vendor(k,cx+1.13,z1+.63);
   registerProp(k,55,'wood',{kind:'floor',k,x1:rim-.43,x2:rim+.43,z1:z2-2.37,z2:z2-1.69},p=>{originals(k,'m012',rim,y,z2-2.03,.82,0,p);addSolid(rim,y,z2-2.03,.85,1.08,.68)});
   registerProp(k,55,'fabric',{kind:'floor',k,x1:cx+sg*2.15-.45,x2:cx+sg*2.15+.45,z1:z2-2.17,z2:z2-1.33},p=>{originals(k,'m000',cx+sg*2.15,y,z2-1.75,1,Math.PI,p);addSolid(cx+sg*2.15,y,z2-1.75,.9,1,.84)});
  }else if(name==='Terrazza'){
   for(const z of [z1+1.12,z2-1.12])plant(k,rim,z);
   registerProp(k,55,'wood',{kind:'floor',k,x1:cx-1.04,x2:cx+1.04,z1:z1+1.35,z2:z1+1.93},()=>{
    for(const dx of [-.75,.75])solidBox(k,'#475e58',cx+dx,y,z1+1.64,.10,.46,.54,'metal');
    box(k,'#af9878',cx,y+.49,z1+1.64,2.08,.11,.58,'teak');addSolid(cx,y,z1+1.64,2.08,.55,.58);
   });
  }else{
   desk(k,cx+sg*.92,z1+2.30,-1);
   if(w>12&&d>=8)desk(k,cx+sg*1.6,z2-2.35);
   cabinet(k,rim,z2-.65,1.44,.68,1.17);
   plant(k,rim,z1+1.03);
  }
  // Standing marks stay just inside each doorway, clear of the furniture.
  // Keep the dining-room waypoint clear of the full-width table and the door swing.
  const inset=name==='Sala da pranzo'?1.0:1.35;
  location(name,side?x1+inset:x2-inset,y,cz,false);
 }
 function rail(k,axis,a,b,fix,height=1.10){
  const y=k*H,along=axis==='x',len=b-a;
  for(let i=0,n=Math.ceil(len/2.5);i<=n;i++){const t=a+i*len/n;
   cyl(k,'#445c60',along?t:fix,y+height/2,along?fix:t,.085,height,.085,'metal')}
  for(const h of [.46,height])box(k,h>.6?'#b19973':'#748783',along?(a+b)/2:fix,y+h,along?fix:(a+b)/2,along?len:.075,.074,along?.075:len,'metal');
  voidOpeningBounds.push(addSolid(along?(a+b)/2:fix,y,along?fix:(a+b)/2,along?len:.12,height,along?.12:len));
 }
 const cameraRamps=[];
 function overlapsAny(rects,x1,x2,z1,z2){
  for(const r of rects)if(x1<r.x2&&x2>r.x1&&z1<r.z2&&z2>r.z1)return true;
  return false;
 }
 function cellAtReg(reg,x,z){
  if(!reg||x<reg.x1-.0001||x>reg.x2+.0001||z<reg.z1-.0001||z>reg.z2+.0001)return null;
  const ix=clamp(Math.floor((x-reg.x1)/reg.dw),0,reg.nx-1);
  const iz=clamp(Math.floor((z-reg.z1)/reg.dd),0,reg.nz-1);
  const id=reg.grid[ix*reg.nz+iz];
  return id>=0?floorCells[id]:null;
 }
 function isRegHoleAt(reg,x,z){
  if(!reg.brokenCount)return false;
  const c=cellAtReg(reg,x,z);
  return !!c&&c.isBroken;
 }
 function isHoleAt(k,x,z){
  if(k<=0||k>=count||!brokenCoreByStorey[k])return false;
  const ix=gridX(x),iz=gridZ(z);
  if(ix<0||iz<0||ix>=gridW||iz>=gridD)return false;
  const rId=regionGrid[k][iz*gridW+ix];
  if(rId<0)return false;
  return isRegHoleAt(coreRegions[rId],x,z);
 }
 function partitionFloorRegion(k,rx1,rx2,rz1,rz2,floorCol,ceilCol,safeAreas,matType,margin=R_PLAYER*2.35+.10){
  const w=rx2-rx1,d=rz2-rz1;if(w<=.01||d<=.01)return;
  const y=k*H,ceilY=(k-1)*H+H-.202;
  const minCore=R_PLAYER*2.4;
  let mLat=margin;
  if(w<R_PLAYER*6.6){
   ground(k,rx1,rx2,rz1,rz2,floorCol,matType);
   box(k-1,ceilCol,(rx1+rx2)/2,ceilY,(rz1+rz2)/2,w,.064,d);
   slabs.push({x1:rx1,x2:rx2,z1:rz1,z2:rz2,y1:ceilY-.032,y2:ceilY+.032,k:k-1,broken:false});
   return;
  }
  if(w<2*mLat+minCore)mLat=Math.max(R_PLAYER*2.35,(w-minCore)*.5);
  let mEnd=Math.min(d*.5,margin);
  if(d<R_PLAYER*6.6){
   ground(k,rx1,rx2,rz1,rz2,floorCol,matType);
   box(k-1,ceilCol,(rx1+rx2)/2,ceilY,(rz1+rz2)/2,w,.064,d);
   slabs.push({x1:rx1,x2:rx2,z1:rz1,z2:rz2,y1:ceilY-.032,y2:ceilY+.032,k:k-1,broken:false});
   return;
  }
  if(d<2*mEnd+minCore)mEnd=Math.max(R_PLAYER*2.35,(d-minCore)*.5);
  const cx1=rx1+mLat,cx2=rx2-mLat,cz1=rz1+mEnd,cz2=rz2-mEnd;
  const safeRects=[[rx1,cx1,rz1,rz2],[cx2,rx2,rz1,rz2],[cx1,cx2,rz1,cz1],[cx1,cx2,cz2,rz2]];
  for(const [sx1,sx2,sz1,sz2] of safeRects){
   if(sx2-sx1<=.01||sz2-sz1<=.01)continue;
   ground(k,sx1,sx2,sz1,sz2,floorCol,matType);
   box(k-1,ceilCol,(sx1+sx2)/2,ceilY,(sz1+sz2)/2,sx2-sx1,.064,sz2-sz1);
   slabs.push({x1:sx1,x2:sx2,z1:sz1,z2:sz2,y1:ceilY-.032,y2:ceilY+.032,k:k-1,broken:false});
  }
  const coreW=cx2-cx1,coreD=cz2-cz1;
  const nx=Math.max(1,Math.round(coreW/.75)),nz=Math.max(1,Math.round(coreD/.75));
  const dw=coreW/nx,dd=coreD/nz;
  const regId=coreRegions.length;
  const reg={id:regId,k,x1:cx1,x2:cx2,z1:cz1,z2:cz2,y,ceilY,nx,nz,dw,dd,grid:new Int32Array(nx*nz).fill(-1),cells:[],brokenCount:0};
  coreRegions.push(reg);
  const gx0=gridX(cx1),gx1=gridX(cx2),gz0=gridZ(cz1),gz1=gridZ(cz2);
  const rGrid=regionGrid[k];
  for(let gz=gz0;gz<=gz1;gz++)for(let gx=gx0;gx<=gx1;gx++)rGrid[gz*gridW+gx]=regId;
  const regSurf=surface(cx1,cx2,cz1,cz2,y);regSurf.coreRegion=reg;
  const fRegSlab={x1:cx1,x2:cx2,z1:cz1,z2:cz2,y1:y-.17,y2:y,k,broken:false,coreRegion:reg,isFloor:true};
  const cRegSlab={x1:cx1,x2:cx2,z1:cz1,z2:cz2,y1:ceilY-.032,y2:ceilY+.032,k:k-1,broken:false,coreRegion:reg,isFloor:false};
  slabs.push(fRegSlab,cRegSlab);
  for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++){
   const x1=cx1+ix*dw,x2=x1+dw,z1=cz1+iz*dd,z2=z1+dd;
   if(overlapsAny(safeAreas,x1,x2,z1,z2)){
    const fBase=matType||(house||ship&&k===2?'teak':'plaster');
    box(k,floorCol,(x1+x2)/2,y-.085,(z1+z2)/2,dw,.17,dd,fBase.startsWith('floor_')?fBase:'floor_'+fBase);
    box(k-1,ceilCol,(x1+x2)/2,ceilY,(z1+z2)/2,dw,.064,dd);
    // After a breach, swept collisions switch from the whole slab to these
    // individual pieces. Retain the safe parts as solid, non-damageable boxes.
    reg.cells.push({isPerimeterSafe:true,fSlab:{x1,x2,z1,z2,y1:y-.17,y2:y},
     cSlab:{x1,x2,z1,z2,y1:ceilY-.032,y2:ceilY+.032}});
   }else{
    const fSlab={x1,x2,z1,z2,y1:y-.17,y2:y,k,broken:false};
    const cSlab={x1,x2,z1,z2,y1:ceilY-.032,y2:ceilY+.032,k:k-1,broken:false};
    const cell={id:floorCells.length,k,x1,x2,z1,z2,y,ceilY,hp:115,maxHp:115,broken:false,isBroken:false,isDestructibleCore:true,isPerimeterSafe:false,
     alive:new Uint8Array([1]),decals:[],region:reg,
     floorCol,ceilCol,matType:matType||(house||ship&&k===2?'teak':'plaster'),fSlab,cSlab,fRef:null,cRef:null};
    fSlab.coreCell=cell;cSlab.coreCell=cell;
    cell.fRef=box(k,floorCol,(x1+x2)/2,y-.085,(z1+z2)/2,dw,.17,dd,cell.matType.startsWith('floor_')?cell.matType:'floor_'+cell.matType);
    cell.cRef=box(k-1,ceilCol,(x1+x2)/2,ceilY,(z1+z2)/2,dw,.064,dd);
    reg.grid[ix*nz+iz]=cell.id;
    reg.cells.push(cell);
    floorCells.push(cell);
   }
  }
 }
 // The half-metre mask is authoritative for floors, open sky, façades and sectors.
 // Rectangles are merged once, before creating the existing indexed PBR slabs.
 const ROOM=1,LAWN=2,STONE=3,DECK=4,SHAFT=5,RAMP=6,PORCH=7,BOW=8,BASIN=9;
 const roofTopY=ship?H+8.08:count*H;
 const floorNames=['Hall e generatori','Server Farm','Laboratorio attico'];
 const floorBanks=['A','B','C'];
 const stopZ=-11,carZ=-13;
 const safeZones=Array.from({length:count},()=>[]);
 function paint(k,x1,x2,z1,z2,code=ROOM){
  for(let j=gridZ(z1);j<gridZ(z2);j++)walkableTileMask[k].fill(code,j*gridW+gridX(x1),j*gridW+gridX(x2));
 }
 function tile(k,x,z){
  const i=gridX(x),j=gridZ(z);
  return k<0||k>=count||i<0||i>=gridW||j<0||j>=gridD?0:walkableTileMask[k][j*gridW+i];
 }
 function hasCeiling(p){
  const t=tile(nearestStorey(p.y),p.x,p.z);
  return t===ROOM||t===SHAFT||t===PORCH;
 }
 const SECTORS=['A','B','C','D','E'];
 function sectorIndex(p){return journey.sector(p.x,p.z,p.y)}
 function sectorAt(p){
  if(journey&&!parliament)return SECTORS[sectorIndex(p)]||'Z';
  if(parliament)return 'A';
  if(office)return floorBanks[nearestStorey(p.y)];
  if(ship)return p.y>=H-.001?'B':p.y>.10?'corridor':'A';
  if(bare)return p.z<D?'A':p.z<D+8?'corridor':'B';
  return tile(0,p.x,p.z)===ROOM?'A':'B';
 }
 function zone(k,name,x1,x2,z1,z2,covered=true){
  const z={k,name,x1,x2,z1,z2,hasCeiling:covered,sector:sectorAt(point((x1+x2)/2,k*H,(z1+z2)/2))};
  zones.push(z);return z;
 }
 function sites(k,bank,label,points){
  for(const [x,z] of points){
   const p=location(label,x,k*H,z,false);
   spawnBanks[bank].push(p);foodSites[bank].push(p);
  }
 }
 function protect(k,x1,x2,z1,z2){
  safeZones[k].push({k,x1,x2,z1,z2,isPerimeterSafe:true});
 }
 function rectangles(mask,visit){
  const cells=mask.slice();
  for(let j=0;j<gridD;j++)for(let i=0;i<gridW;i++){
   const kind=cells[j*gridW+i];if(!kind)continue;
   let right=i+1,bottom=j+1;
   while(right<gridW&&cells[j*gridW+right]===kind)right++;
   outer:while(bottom<gridD){
    for(let x=i;x<right;x++)if(cells[bottom*gridW+x]!==kind)break outer;
    bottom++;
   }
   for(let row=j;row<bottom;row++)cells.fill(0,row*gridW+i,row*gridW+right);
   visit(kind,i*GRID_STEP-W,right*GRID_STEP-W,j*GRID_STEP-D-4,bottom*GRID_STEP-D-4);
  }
 }
 function buildFloors(){
  for(let k=0;k<count;k++){
   const safe=safeZones[k].concat(doorZones.filter(r=>r.k===k),stairZones.filter(r=>r.k===k));
   const cap=new Uint8Array(gridW*gridD),mask=walkableTileMask[k];
   for(let i=0;i<mask.length;i++){
    if((mask[i]===ROOM||mask[i]===PORCH)&&!walkableTileMask[k+1]?.[i])cap[i]=1;
   }
   // The tapered ends otherwise merge into strips too shallow for a core.
   // Pack the centre of the bow separately, retaining both outer walkways.
   let packed=ship&&k===1?mask.slice():mask;
   if(packed!==mask)for(let j=gridZ(11);j<gridZ(21);j++)packed.fill(BOW,j*gridW+gridX(-5.5),j*gridW+gridX(5.5));
   if(!k&&basins.length){
    packed=mask.slice();
    for(const b of basins)for(let j=gridZ(b.z1);j<gridZ(b.z2);j++)packed.fill(BASIN,j*gridW+gridX(b.x1),j*gridW+gridX(b.x2));
   }
   rectangles(packed,(code,x1,x2,z1,z2)=>{
    if(code===SHAFT||code===RAMP||code===BASIN)return;
    const paint=code===LAWN?'#475e32':code===STONE?'#899295':code===PORCH?'#9b6b45':
     house?'#9c674a':ship?(k?'#617888':'#56666c'):bare?'#91978a':['#8c959e','#516776','#8594a1'][k];
    const own=journey?.floor?.[code];
    if(own){ground(k,x1,x2,z1,z2,own[0],own[1]);return}
    const type=code===LAWN?'grass':bare?'matte':code===STONE?'plaster':house?'teak':ship?'metal':'plaster';
    if(!k)ground(k,x1,x2,z1,z2,paint,type);
    else partitionFloorRegion(k,x1,x2,z1,z2,paint,'#75828b',safe,type,1.55);
    if(house&&code===STONE){
     for(let x=x1+1;x<x2;x++)box(k,'#344048',x,.002,(z1+z2)/2,.019,.004,z2-z1);
     for(let z=z1+1;z<z2;z++)box(k,'#344048',(x1+x2)/2,.002,z,x2-x1,.004,.019);
    }
   });
   rectangles(cap,(_,x1,x2,z1,z2)=>{
    const cy=(k+1)*H-.202;
    box(k,journey?.ceiling||(house?'#dccbb7':'#647b87'),(x1+x2)/2,cy,(z1+z2)/2,x2-x1,.064,z2-z1);
    slabs.push({x1,x2,z1,z2,y1:cy-.032,y2:cy+.032,k,broken:false});
   });
  }
 }
 function gate(axis,fix,mid,width,label,k=0){
  const along=axis==='x',x=along?mid:fix,z=along?fix:mid,base=k*H;
  const gate=addSolid(x,base,z,along?width:.24,2.7,along?.24:width);
  gate.sectorGate=true;
  const parts=[];
  function panel(col,dx,y,w,h,d){
   parts.push(box(k,col,x+(along?dx:0),base+y,z+(along?0:dx),along?w:d,h,along?d:w,house?'walnut':'metal'));
  }
  panel(house?'#552c1b':'#284051',0,1.35,width,2.7,.22);
  for(const side of [-1,1]){
   panel(house?'#90522d':'#53636a',side*width*.25,1.36,width*.44,2.41,.26);
   for(const y of [.37,2.23])panel('#c09454',side*width*.25,y,width*.43,.09,.31);
   panel('#deb75e',side*.17,1.22,.08,.43,.35);
  }
  solidBox(k,trim,x,base+2.7,z,along?width:.25,plain&&!journey.indoor||k&&ship?.22:H-2.7,along?.25:width,'metal');
  const lampMat=new T.MeshBasicMaterial({color:0xffb52e}),lamp=new T.Mesh(unit.box,lampMat);
  lamp.name='SectorGate';lamp.position.set(x,base+2.77,z);lamp.scale.set(along?width:.36,.1,along?.36:width);
  layers[k].add(lamp);resources.push(lampMat);
  gateParts.push({blocker:gate,parts,lamp});
  crossings.push({name:label,axis,target:point(x,base,z),entry:gateParts.at(-1)});
  Object.assign(sectorGate,{x,z,width,axis,name:label});
  sign(k,label,x-(along?0:.14),base+3.04,z-(along?.14:0),along?Math.PI:-Math.PI/2,2.25);
 }
 function openCrossing(entry){
  entry.blocker.destroyed=true;entry.lamp.material.color.setHex(0x4fe3ff);
  for(const ref of entry.parts)hideInstance(ref);
 }
 function openSectorGate(training=false){
  if(journey&&!parliament){
   const next=journey.gates[opened],found=next&&crossings.find(c=>c.name===next);
   if(!found)return;
   opened++;sectorGate.open=true;
   if(spawnBanks[opened]){activeStage=opened;activeSpawns=spawnBanks[opened]}
   openCrossing(found.entry);
   return;
  }
  if(office){if(training){lift.training=true;unlockLift(2)}return;}
  if(sectorGate.open)return;
  sectorGate.open=true;activeStage=1;
  for(const entry of gateParts)openCrossing(entry);
  activeSpawns=training?spawns.concat(spawnsB):spawnsB;
 }
 // Merge contiguous mask edges. Only the rear door bridges house and garden.
 function boundaries(k){
  const m=walkableTileMask[k];
  for(const along of [true,false]){
   const stride=along?gridW:1,outer=along?gridD:gridW,inner=along?gridW:gridD;
   for(let line=0;line<outer;line++){
    let start=0,last=0;
    for(let u=0;u<=inner;u++){
     const index=along?line*gridW+u:u*gridW+line;
     const a=u===inner||!line?0:m[index-stride],b=u===inner?0:m[index];
     const edge=!a||!b?(a||b):house&&(a===ROOM)!==(b===ROOM)?ROOM:0;
     if(edge===last)continue;
     if(last){
      const axis=along?'x':'z',min=start*.5-(along?W:D+4),max=u*.5-(along?W:D+4),fix=line*.5-(along?D+4:W);
      if(house&&along&&fix===2&&min<0&&max>0){
       facade(k,axis,min,-1.65,fix);facade(k,axis,1.65,max,fix);gate('x',fix,0,3.3,'Giardino');
      }else if(plain)outline(k,axis,min,max,fix,last);
      else if(house&&last!==ROOM)fence(axis,min,max,fix);
      else if(ship&&k===1)rail(k,axis,min,max,fix);
      else facade(k,axis,min,max,fix);
     }
     start=u;last=edge;
    }
   }
  }
 }
 // Outer border of a journey level: full walls indoors, a parapet outdoors.
 function outline(k,axis,a,b,fix,code){
  const along=axis==='x',e=journey.edge,h=e.h||H,y=k*H;
  const x=along?(a+b)/2:fix,z=along?fix:(a+b)/2;
  solidBox(k,e.col,x,y,z,along?b-a+.2:.24,h,along?.24:b-a+.2,e.type).o.wallAlong=along;
  if(e.cap)box(k,e.cap,x,y+h+.04,z,along?b-a+.24:.3,.08,along?.3:b-a+.24,'metal');
  else if(code===ROOM)for(const [q,s] of [[.09,.31],[1.1,.28]])box(k,trim,x,y+q,z,along?b-a:s,.12,along?s:b-a,'metal');
  if(!journey.indoor)voidOpeningBounds.push(addSolid(x,y,z,along?b-a:.2,Math.max(h,2.6),along?.2:b-a));
 }
 function facade(k,axis,a,b,fix){
  const along=axis==='x',length=b-a,y=k*H;
  const x=along?(a+b)*.5:fix,z=along?fix:(a+b)*.5;
  const w=along?length:.2,d=along?.2:length;
  if(ship||length<2){
   solidBox(k,ship?'#496171':trim,x,y,z,w,H,d,'metal').o.wallAlong=along;return;
  }
  const sill=house?.91:.23,top=house?2.62:H-.38,col=house?'#d6b797':'#23394a';
  solidBox(k,col,x,y,z,w,sill,d,house?'plaster':'metal').o.wallAlong=along;
  solidBox(k,col,x,y+top,z,w,H-top,d,house?'plaster':'metal').o.wallAlong=along;
  const n=Math.ceil(length/(house?2.4:2.9)),span=length/n;
  for(let i=0;i<=n;i++){
   const v=a+span*i;
   if(i<n){
    const u=v+span*.5;
    glassPane(k,house?'#c6e6e2':'#64abc6',along?u:fix,y+sill,along?fix:u,
     along?span:.07,top-sill,along?.07:span).framed=true;
   }
   box(k,col,along?v:fix,y+H/2,along?fix:v,along?.14:.24,H,along?.24:.14,house?'walnut':'metal');
  }
 }
 function fence(axis,a,b,fix){
  const along=axis==='x',len=b-a;
  for(let i=0,n=Math.ceil(len/.30);i<=n;i++){
   const v=a+i*len/n,w=i%8?.065:.14;
   box(0,'#293a39',along?v:fix,.97,along?fix:v,w,1.94,w,'metal');
   if(i%8===0)cyl(0,'#bf925b',along?v:fix,2.01,along?fix:v,.18,.14);
  }
  for(const y of [.27,1.68])box(0,'#574638',along?(a+b)/2:fix,y,along?fix:(a+b)/2,along?len:.12,.13,along?.12:len,'walnut');
  voidOpeningBounds.push(addSolid(along?(a+b)/2:fix,0,along?fix:(a+b)/2,along?len:.16,2,along?.16:len));
 }
 let gardenQuality=null;
 function villaGarden(){
  // Foliage has its own seed. Loading an orchard never consumes a spawn,
  // destruction or co-op random number. Only the original trunks block travel.
  let seed=97657;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647),tau=Math.PI*2;
  const trees=[[-11,17],[-6,11],[6,10],[10,17.5],[19.8,-10],[20,3],[19,17],[14,-5]];
  const lamps=[[-3,6.4],[3,6.4],[-9.5,15.7],[13.7,12],[18.7,-2]];
  const orchard=new T.Group();orchard.name='Frutteto';layers[0].add(orchard);
  const wood=[],leaves=[],grass=[],horizon=[],shadows=[];
  const base=(name,rows,material)=>{
   const geometry=new T.BufferGeometry(),pos=[],rgb=[],uv=[],indices=[];
   for(const row of rows){
    const i=pos.length/3;
    indices.push(i,i+1,i+2,i,i+2,i+3);
    for(const v of row){
     pos.push(v[0],v[1],v[2]);uv.push(v[3],v[4]);rgb.push(v[5],v[6],v[7]);
    }
   }
   for(const [key,data,size] of [['position',pos,3],['color',rgb,3],['uv',uv,2]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(data,size));
   geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
   const mesh=new T.Mesh(geometry,material);
   mesh.name=name;orchard.add(mesh);resources.push(geometry);
   return geometry;
  };
  // One cutout atlas. Draw individual veins and twigs only on creation, with
  // a padding border so that filtered mip levels don't bleed between species.
  function atlas(){
   if(!img||typeof HTMLCanvasElement==='undefined')return null;
   const page=document.createElement('canvas');page.width=page.height=768;
   const c=page.getContext('2d');if(!c)return null;
   const grey=n=>'rgb('+n+','+n+','+n+')';
   function stem(x,y,u,v,width,value){
    c.strokeStyle=grey(value);c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
   }
   function leaflet(x,y,a,s,width){
    c.save();c.translate(x,y);c.rotate(a);
    const w=width*s,shade=160+(rnd()*93|0);
    c.fillStyle=grey(shade);c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-w*.8,-s*.44,-w*.52,-s*.74,0,-s);
    c.bezierCurveTo(w*.44,-s*.63,w,-s*.42,0,0);c.fill();
    c.fillStyle=grey(shade*.72|0);c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-w*.8,-s*.44,-w*.52,-s*.74,0,-s);c.fill();
    stem(0,0,0,-s*.9,.84,240);c.restore();
   }
   for(let q=0;q<4;q++){
    c.save();c.translate(q%2*384,q>1?384:0);
    c.beginPath();c.rect(5,5,374,374);c.clip();
    if(q<2){
     const n=q===0?14:23;
     for(let j=0;j<n;j++){
      const side=j%2?1:-1,t=(j+rnd())/n;
      const x=185+side*25*rnd(),y=342-t*211;
      const u=x+side*(64+90*rnd())*(1-t*.27),v=Math.max(52,y-20-rnd()*116);
      stem(192,372,x,y,3,103);stem(x,y,u,v,2,118);
      for(let k=0;k<11;k++){
       const t=k*.082+.17,h=k%2?1:-1;
       const px=x+(u-x)*t,py=y+(v-y)*t;
       const a=Math.atan2(u-x,y-v)+h*(.55+rnd()*.98);
       const len=13+rnd()*23;
       stem(px,py,px+Math.sin(a)*len,py-Math.cos(a)*len,1.8,131);
       for(let l=-1;l<=1;l++)leaflet(px+Math.sin(a)*len,py-Math.cos(a)*len,a+l*.85,14+rnd()*(q?36:24),q?.41:.35);
      }
     }
    }else if(q===2){
     for(let i=0;i<78;i++){
      const u=22+rnd()*340,h=(.47+.53*Math.sin(Math.PI*u/384))*(66+rnd()*280);
      c.fillStyle=grey(189+(rnd()*64|0));c.beginPath();c.moveTo(u-3,382);
      const bend=rnd()*88-36;
      c.quadraticCurveTo(u,382-h*.77,u+bend,382-h);
      c.quadraticCurveTo(u+3,382-h*.6,u+3,382);c.fill();
     }
    }else{
     // Distant cypresses grouped in uneven, wind-blown clumps.
     for(let j=0;j<21;j++){
      const u=8+rnd()*368,h=82+rnd()*232,w=28+rnd()*38;
      stem(u,384,u,384-h,4,126);
      for(let k=0;k<132;k++){
       const f=rnd(),x=u+(rnd()-.5)*Math.sqrt(f)*w,y=384-h*(1-f);
       stem(u,y,x,y-6-rnd()*13,2+rnd()*4,120+(rnd()*120|0));
       c.fillStyle=grey(173+(rnd()*77|0));
       c.beginPath();c.ellipse(x,y-11,2+rnd()*5,3+rnd()*14,rnd()-.5,0,tau);c.fill();
      }
     }
    }
    c.restore();
   }
   const texture=new T.CanvasTexture(page);texture.colorSpace=T.SRGBColorSpace;
   resources.push(texture);return texture;
  }
  function barkMap(){
   if(!img||typeof HTMLCanvasElement==='undefined')return null;
   // Vertical furrows with broken reddish edges rather than polished lumber.
   const page=document.createElement('canvas');page.width=256;page.height=512;
   const c=page.getContext('2d');if(!c)return null;
   c.fillStyle='#ab9e8e';c.fillRect(0,0,256,512);
   for(let i=0;i<3600;i++){
    const x=rnd()*256,y=rnd()*512-111,w=rnd()*2+.4,h=6+rnd()*112;
    const a=3*(rnd()-.5),b=rnd()*6-3;
    c.lineWidth=w;c.strokeStyle=i%4?'#36281859':'#efe7dc65';
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+a,y+h*.32,x+b,y+h*.62);c.lineTo(x+a,y+h);c.stroke();
   }
   // Soften the join over the bottom 16 rows.
   for(let i=0;i<16;i++){
    c.globalAlpha=i/15;c.drawImage(page,0,0,256,1,0,496+i,256,1);
   }
   const texture=new T.CanvasTexture(page);texture.wrapS=texture.wrapT=T.RepeatWrapping;
   resources.push(texture);return texture;
  }
  function shade(x,z,r,d){
   const v=(i,j)=>[x+(i-.5)*r,.003,z+(j-.5)*d,i,j,1,1,1];
   shadows.push([v(0,0),v(1,0),v(1,1),v(0,1)]);
  }
  // Build oriented cards and tapered branches into fixed indexed buffers.
  const quad=(rows,q,x,y,z,angle,w,h,bend,col,lum)=>{
   const c=Math.cos(angle),s=Math.sin(angle),u=(q%2)*.5,v=q<2?.5:0;
   const vertex=(i,j,l)=>[x+c*w*i-s*bend*j,y+h*j,z+s*w*i+c*bend*j,u+.25+i*.49,v+.005+j*.49,
    col[0]*l,col[1]*l,col[2]*l];
   rows.push([vertex(-.5,0,lum*.32),vertex(.5,0,lum*.42),vertex(.5,1,lum),vertex(-.5,1,lum*.89)]);
  };
  const branch=(a,b,r1,r2,sides,shade,vertical=false)=>{
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],d=Math.hypot(dx,dy,dz);
   const r=Math.hypot(dx,dz),cx=r>0?dz/r:1,cz=r>0?-dx/r:0;
   const ring=(p,r,i,light)=>{
    const t=i*tau/sides,s=Math.sin(t),c=Math.cos(t);
    const brightness=light*(.77+.08*rnd()+.18*Math.sin(t));
    // Adjacent trunk rings share a horizontal plane even where the trunk
    // bends, so the bark stays continuous when viewed from below.
    const warp=vertical?1+.047*Math.sin(t*5)+.073*Math.cos(t*3):1;
    return [p[0]+r*(vertical?warp*c:c*cx+s*cz*dy/d),p[1]+(vertical?0:r*s*(cx*dz-cz*dx)/d),
     p[2]+r*(vertical?-warp*s:c*cz-s*cx*dy/d),
     i/sides,p[1]*.42,.185*brightness,.14*brightness,.105*brightness];
   };
   for(let i=0;i<sides;i++)wood.push([ring(a,r1,i,shade),ring(b,r2,i,shade+.15),ring(b,r2,i+1,shade+.15),ring(a,r1,i+1,shade)]);
  };
  const crowns=[[.39,.52,.21],[.27,.41,.22],[.48,.5,.18],[.32,.48,.20]];
  const bushes=[[.29,.43,.21],[.45,.49,.2],[.24,.4,.21]];
  const grasses=[[.18,.32,.073],[.16,.29,.098],[.24,.31,.12],[.165,.28,.091]];
  const extra=[],fine=[];
  for(const [x,z] of trees){
   addSolid(x,0,z,.57,3.4,.57);
   const angle=rnd()*tau,scale=.85+.36*rnd(),color=crowns[Math.floor(rnd()*crowns.length)];
   const a=[x,0,z],b=[x+.064*Math.cos(angle),.47,z+.064*Math.sin(angle)];
   const c=[x+.13*rnd()-.065,1.29,z+.125*rnd()-.063],d=[x,1.86+rnd()*.23,z];
   branch(a,b,.38,.26,14,.47,true);branch(b,c,.26,.225,14,.62,true);branch(c,d,.225,.21,14,.77,true);
   shade(x,z,2.4,2.1);shade(x,z,4.7,4.1);
   for(let i=0;i<7;i++){
    const t=angle+i*tau/7,r=.45+rnd()*.24;
    branch([x,.21+rnd()*.11,z],[x+r*Math.cos(t),-.03,z+r*Math.sin(t)],.117,.035,5,.4);
   }
   const apex=[x+.15*Math.sin(angle),3.62*scale,z+.15*Math.cos(angle)];
   branch(d,apex,.21,.067,14,.92,true);
   for(let j=0;j<10;j++){
    const t=angle+j*2.4,radius=scale*(2.15-j*.146)*(.84+.38*rnd()),height=scale*(1.15+j*.223);
    const f=j*.097,root=d.map((p,n)=>p*(1-f)+apex[n]*f),sway=t+1.12*rnd()-.56;
    const v=[x+Math.cos(sway)*radius*.56,Math.max(root[1]+.17,2.1+height*(.32+.36*rnd())),z+Math.sin(sway)*radius*.56];
    const end=[x+Math.cos(t)*radius,2.02+height,z+Math.sin(t)*radius];
    branch(root,v,.1-f*.05,.059-f*.028,7,.85);branch(v,end,.061-f*.028,.018,6,.88);
    for(let n=-1;n<=1;n++){
     const rot=t+n*(.67+rnd()*.39);
     const tip=[end[0]+.59*Math.cos(rot),end[1]+.76*rnd()-.31,end[2]+.59*Math.sin(rot)];
     branch(v,tip,.033,.011,4,.87);
     for(let i=0;i<5;i++){
      const angle=rot+i*2.4;
      quad(i<2?leaves:i===2?extra:fine,0,tip[0]-.27*Math.cos(angle),tip[1]-.74+rnd()*.65,
       tip[2]-.27*Math.sin(angle),angle,(1.13+.56*rnd())*scale,(.91+.64*rnd())*scale,
       rnd()-.5,color,(.81+.7*rnd())*(.62+height*.26));
     }
    }
   }
  }
  for(let j=0;j<28;j++){
   const x=j<17?-12.5+j*1.93:21.25,z=j<17?20.43:-11+(j-17)*2.36;
   const size=.68+.54*rnd(),color=bushes[Math.floor(rnd()*3)];
   // Davanti ad argani e tastiere niente siepe: si deve vedere che cosa toccare.
   const clear=journey&&[[2.6,20.2],[20.9,-6],[20.9,17]].some(p=>Math.hypot(p[0]-x,p[1]-z)<1.75);
   if(!clear)shade(x,z,2.45,2.4);
   for(let i=0;i<22;i++){
    const a=2.4*i,r=rnd()*.75;
    quad(clear?[]:i<10?leaves:i<17?extra:fine,1,x+Math.cos(a)*r,-.025,z+Math.sin(a)*r,
     a+Math.PI*.5,.53+.56*rnd(),size*(1.15-.59*r)*(.68+rnd()*.52),-r*.51,color,.61+rnd()*.81);
   }
  }
  for(let i=0;i<38;i++){
   const a=tau*i/38,r=31+26*rnd();
   quad(horizon,3,4+Math.cos(a)*r,-2,3+Math.sin(a)*r,a+Math.PI*.5,10+10*rnd(),8+10*rnd(),0,[.034,.046,.069],.78);
  }
  for(let j=0;j<19_000;j++){
   const x=-14+rnd()*36,z=-13+rnd()*34;
   if(tile(0,x,z)!==LAWN||tile(0,x-.2,z)!==LAWN||tile(0,x+.2,z)!==LAWN||
      tile(0,x,z-.2)!==LAWN||tile(0,x,z+.2)!==LAWN)continue;
   const field=.11*Math.sin(2.2*x)+.14*Math.sin(z*.84+.74*x)+.81;
   quad(grass,2,x,-.007,z,tau*rnd(),.13+.22*rnd(),(.105+rnd()*.085)*field,rnd()*.052-.025,
    grasses[Math.floor(rnd()*4)],(1.05+rnd()*.62));
  }
  const bark=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:barkMap()});
  const foliage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:atlas(),alphaTest:.29});
  // Diffuse sky fill on the reverse of thin leaves and an up-facing normal
  // on the lawn blend the blades into the ground even in the flashlight.
  foliage.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\nnormal=normalize(normal*.36+vec3(viewMatrix[1].xyz));')
    .replace('#include <lights_lambert_fragment>',
     '#include <lights_lambert_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.051,.082,.107);');
  };
  const backdrop=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:foliage.map,alphaTest:.26,fog:false});
  const shadow=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
   vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v;void main(){float a=max(0.,1.-dot(v,v));gl_FragColor=vec4(.002,.003,.001,.54*a*a);}'});
  shadow.forceSinglePass=true;
  resources.push(bark,foliage,backdrop,shadow);
  base('Cortecce',wood,bark);base('Cipressi',horizon,backdrop);base('Ombre del frutteto',shadows,shadow);
  const canopy=base('Chiome e siepi',leaves.concat(extra,fine),foliage);
  const turf=base('Erba bassa',grass,foliage);
  const sparse=leaves.length*6,medium=sparse+extra.length*6;
  gardenQuality=profile=>{
   const low=profile==='low',high=profile==='high';
   canopy.setDrawRange(0,low?sparse:high?canopy.index.count:medium);
   turf.setDrawRange(0,6*Math.floor(turf.index.count/6*(low?.22:high?1:.56)));
  };
  gardenQuality('high');
  // Drop assembly-time vertex lists before returning the quality callback.
  wood.length=leaves.length=extra.length=fine.length=grass.length=horizon.length=shadows.length=0;
  for(const [x,z] of lamps){
   cyl(0,'#243638',x,1.35,z,.11,2.7,.11,'metal');addSolid(x,0,z,.22,2.85,.22);
   cyl(0,'#fcdaa0',x,2.78,z,.42,.52,.42,'beacon');
   shape(0,'cone','metal','#274247',x,3.17,z,.8,.36,.8);
   for(let i=0;i<6;i++)cyl(0,'#41351f',x+Math.cos(i*tau/6)*.212,2.78,z+Math.sin(i*tau/6)*.212,.027,.56,.027,'metal');
   for(const y of [2.52,3.04])cyl(0,'#47331e',x,y,z,.49,.07,.49,'metal');
   cyl(0,'#674f2c',x,.18,z,.22,.36,.22,'metal');
   box(0,'#ffbf63',x,.009,z,5,.003,5,'lampPool');
  }
 }
 function villa(){
  // The courtyard between the two unequal wings flows into the eastern orchard.
  paint(0,-14,22,-13,21,LAWN);
  paint(0,-2,2,2,20,STONE);paint(0,-14,22,12,15,STONE);
  paint(0,15,18,-13,12,STONE);paint(0,-4,4,2,5,PORCH);
  paint(0,-14,13,-13,2);paint(0,-14,-6,2,10);paint(0,6,13,2,8);
  boundaries(0);
  sectorGate.targets.push(point(0,0,5.8));
  threshold(0,'z',-13,2,-5,-4,'#c69e76','Soggiorno');
  threshold(0,'z',-13,2,5,-7,'#b79e7b','Cucina');
  threshold(0,'x',-14,-6,2,-10,'#ceaf88','Camera');
  threshold(0,'x',6,13,2,7.6,'#bc997b','Sala da pranzo');
  wall(0,'x',-14,-9,-7,'#ccb38c');
  wall(0,'x',9,13,-3,'#ac9174');
  for(const x of [-3.5,3.5]){
   for(const z of [-9,-2,4.6]){
    cyl(0,'#dbc099',x,H/2,z,.41,H);addSolid(x,0,z,.41,H,.41);
    for(const y of [.18,H-.33])box(0,'#714327',x,y,z,.62,.29,.62,'walnut');
   }
   for(let j=0;j<19;j++){
    const side=Math.sign(x),z=-12.65+j*.75;
    if(Math.abs(z-(side<0?-4:-7))<1.2)continue;
    box(0,'#79462f',side*4.89,.57,z,.05,1.10,.71,'walnut');
    box(0,'#bc874f',side*4.87,1.14,z,.09,.08,.75,'metal');
   }
  }
  for(const [name,x1,x2,z1,z2,side] of [['Soggiorno',-14,-5,-12,2,0],['Cucina',5,13,-13,-3,1],
   ['Camera',-14,-6,2,10,0],['Sala da pranzo',6,13,2,8,1]]){
   zone(0,name,x1,x2,z1,z2);fitRoom(0,0,side,x1,x2,z1,z2,name);
   lightFixture(0,(x1+x2)/2,(z1+z2)/2);
  }
  cabinet(0,11.55,.9,1.9,.83,1.6);frameArt(0,-11,-6.88,1.9,2.2);
  plant(0,-2.7,-11.6);plant(0,2.7,-11.6);
  for(const z of [-9,-3,.7])lightFixture(0,0,z);
  zone(0,'Veranda',-4,4,2,5);zone(0,'Ingresso',-14,13,-13,2);
  zone(0,'Giardino est',13,22,-13,21,false);zone(0,'Giardino',-14,13,2,21,false);
  villaGarden();
  sites(0,0,'Villa',[[-12,-5],[-8,-9],[-8,7],[-11,7],[7,-10],[11,-6],[11,5],[10,-1],[2,.5],[-2,-11]]);
  sites(0,1,'Giardino',[[-11,13],[-7,18],[4,18],[10,13],[15.8,7],[16.4,-8],[19,-5],[19,9],[1,8],[-4,7]]);
  akAmmoSpawns.push(point(-7,0,-2),point(7,0,-2),point(1,0,11),point(16,0,1));
 }
 function diagonal(k,x,z,w,d,h,angle,col,container=false){
  const y=k*H,s=Math.sin(angle),c=Math.cos(angle);
  if(container)kit(k,'container',col,x,y,z,angle,w/6,h/2.6,d/2.4);else shape(k,'box','metal',col,x,y+h/2,z,w,h,d,0,angle);
  // Short overlapping collision prisms follow the rotated long axis.
  const n=Math.ceil(w/.42);
  for(let i=0;i<n;i++){
   const t=w*((i+.5)/n-.5);
   const hw=(Math.abs(c)*w/n+Math.abs(s)*d)/2,hd=(Math.abs(s)*w/n+Math.abs(c)*d)/2;
   addSolid(x+c*t,y,z-s*t,hw*2,h,hd*2);
   if(container)protect(k,x+c*t-hw,x+c*t+hw,z-s*t-hd,z-s*t+hd);
  }
 }
 function porthole(k,x,y,z,yaw){
  const flank=Math.abs(Math.sin(yaw))>.5;shape(k,'cyl','sea','#ffffff',x+Math.sin(yaw)*.066,y,z+Math.cos(yaw)*.066,.92,.012,.92,flank?0:Math.PI/2,0,flank?Math.PI/2:0);
  kit(k,'porthole','#ffffff',x,y,z,yaw);
 }
 function engine(k,x,z){
  const y=k*H;
  kit(k,'engine','#5d6d64',x,y,z);addSolid(x,y,z,3.8,.43,2.0);addSolid(x,y,z,3.48,2.24,1.8);
 }
 function companionway(){
  const x1=-5,x2=5,z1=-17,z2=-13,zc=-15,steps=19,slope=H/10;
  gate('z',x1,zc,4,'Ponte scoperto');
  sectorGate.targets.push(point(6.5,H,zc),point(6.5,H,zc));
  stairs.push({start:point(x1,0,zc),end:point(x2,H,zc)});
  cameraRamps.push({start:x1,end:x2,y:0,slope,normalY:1/Math.hypot(1,slope),top:H/steps+.01,bottom:-.204,z1,z2});
  surface(x1,x2,z1,z2,0,H).steps=steps;
  for(let k=0;k<2;k++)stairZones.push({k,x1:-8,x2:8,z1:-19,z2:-11,isPerimeterSafe:true});
  for(let i=0;i<steps;i++){
   const w=10/steps,x=x1+(i+.5)*w,y=(i+1)*H/steps;
   box(0,'#556c73',x,y-.105,zc,w+.004,.21,4,'metal');
   box(0,'#efbd52',x-w*.43,y+.004,zc,.075,.012,3.95);
  }
  for(const z of [z1,z2]){
   solidBox(0,'#344c58',0,0,z,10,H,.14,'metal');
   rail(1,'x',x1,x2,z);
   for(const s of [-1,1])shape(0,'box','metal','#ffc35e',0,H*.5+.9,z+s*.12,Math.hypot(10,H),.09,.08,0,0,Math.atan(slope));
  }
  solidBox(0,'#344c58',x2,0,zc,.12,H-.18,4,'metal');
  rail(1,'z',z1,z2,x1);
 }
 function vessel(){
  for(let k=0;k<2;k++){
   const code=k?DECK:ROOM;
   paint(k,-10,10,-26.5,11,code);
   for(let i=0;i<16;i++)paint(k,-10+i*.5,10-i*.5,11+i,12+i,code);
   paint(k,-5,5,-17,-13,RAMP);
   boundaries(k);
  }
  companionway();
  zone(0,'Stiva',-10,10,-26.5,-10);zone(0,'Corridoi di servizio',-10,10,-10,4);
  zone(0,'Sala macchine',-10,10,4,25);
  zone(1,'Prua',-10,10,11,27,false);zone(1,'Ponte scoperto',-10,10,-26.5,11,false);
  for(const side of [-1,1]){
   const x=side*3.7;
   threshold(0,'z',-9,2,x,-4,'#647c85','Stiva');
   for(const z of [-9,2])diagonal(0,side*4.7,z+(z<0?-1:1),2.89,.24,H,side*(z<0?1:-1)*Math.PI/4,'#456373');
   engine(0,side*4.5,7);
   for(const off of [0,.46,.91]){
    shape(0,'cyl','metal',off?'#7d9196':'#b95334',side*(6.9+off),H-.54,-1,.23,22,.23,Math.PI/2);
   }
   for(const z of [-20,-7,0,8]){
    porthole(0,side*9.92,1.78,z,-side*Math.PI/2);
    cyl(0,'#ffb52e',side*2.7,H-.4,z,.13,.17,.13,'beacon');kit(0,'beacon','#ffffff',side*2.7,H-.4,z);
   }
   for(const z of [-7,.5]){
    shape(0,'ring','metal','#ec3f24',side*3.45,1.32,z,.84,.84,.84,0,Math.PI/2);
    for(let i=0;i<3;i++)shape(0,'box','metal','#ec3f24',side*3.45,1.32,z,.065,.66,.055,i*Math.PI/3);
   }
   for(const z of [-22,-11,-5,1,8,15])lightFixture(0,side*2,z);
   for(const z of [-21,13]){
    const wx=side*5.4;
    protect(1,wx-.84,wx+.84,z-.8,z+.8);
    kit(1,'windlass','#3d5b63',wx,H,z,side>0?Math.PI:0);addSolid(wx,H,z,1.62,1.08,1.5);
   }
   for(const z of [-8,1,9])box(1,'#e8c263',side*8.3,H+.008,z,.10,.01,6);
  }
  diagonal(1,-4.6,-6,6.4,2.4,2.6,.34,'#92382c',true);
  diagonal(1,4.6,-1,6.9,2.4,2.6,-.49,'#3d6d80',true);
  diagonal(1,-3.85,7,6.2,2.3,2.6,-.36,'#a56a23',true);
  diagonal(1,4.8,-9,5.4,2.12,2.45,.42,'#4d7f72',true);
  protect(1,-2.8,2.8,-22.86,-19.14);
  solidBox(1,'#576572',0,H,-21,5.6,3.1,3.72,'metal');
  for(const x of [-1.27,1.27])glassPane(1,'#78c9d3',x,H+1.82,-19.12,2.54,.86,.09).framed=true;
  // Plancia: fascia bianca, tettuccio, oblò sui fianchi e corrimano, come una vera sovrastruttura.
  box(1,'#c9cfcb',0,H+2.86,-21,5.66,.34,3.78,'metal');box(1,'#8c9696',0,H+3.16,-21,6.1,.12,4.2,'metal');
  box(1,'#7a2f28',0,H+.2,-21,5.64,.38,3.76,'metal');
  for(const s of [-1,1]){
   for(const z of [-22,-20])porthole(1,s*2.8,H+1.75,z,s*Math.PI/2);
   porthole(1,s*1.5,H+1.75,-22.87,Math.PI);
   cyl(1,'#d8dcd6',s*2.95,H+1.02,-21,.05,3.5,.05,'metal');
   kit(1,'horn','#b9c0ba',s*2.2,H+3.2,-20.2,0,.6);
  }
  cyl(1,'#95adb6',0,H+5.25,-21,.38,5,.38,'metal');
  for(const h of [4.7,6.2,7.2])box(1,'#e4e6df',0,H+h,-21,4.2,.18,.24,'metal');
  cyl(1,'#ffb52e',0,H+7.91,-21,.22,.33,.22,'beacon');
  sign(1,'Plancia',0,H+1.12,-19.08,0,1.7);
  sites(0,0,'Stiva',[[-7,-20],[7,-19],[0,-22],[-8,-6],[8,-7],[-7,1],[7,2],[-2,12],[3,16],[0,22]]);
  sites(1,1,'Ponte',[[8,-22],[-8,-22],[-8,-11],[8,-5],[-8,3],[8,6],[5.7,10],[-5,15],[0,20],[0,24]]);
  for(const [x,z] of [[-8,-16],[7,9],[1,14]])akAmmoSpawns.push(point(x,0,z));
  akAmmoSpawns.push(point(7,H,-15),point(0,H,16));
  protect(1,-1.4,1.4,-13,26);protect(1,-10,10,21,27);
  for(const z of [-18,-11,4.5])protect(1,-10,10,z-.85,z+.85);
 }
 // The car owns the only walking surface in the shaft. Each landing has
 // its own pair of sliding leaves and a solid interlock while the car is away.
 function installLift(){
  const car=new T.Group(),stops=[];
  car.name='Ascensore';layers[count].add(car);
  function piece(parent,color,x,y,z,w,h,d,lit=false){
   const material=lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,metalness:.5,roughness:.35});
   const mesh=new T.Mesh(unit.box,material);resources.push(material);
   mesh.scale.set(w,h,d);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  piece(car,0x557180,0,-.085,carZ,4,.17,4);
  piece(car,0x283947,0,3.28,carZ,4,.13,4);
  piece(car,0xbedffc,0,3.2,carZ,2.3,.05,1.35,true);
  piece(car,0x324951,0,1.62,-14.83,3.8,3.24,.12);
  for(const s of [-1,1]){
   piece(car,0x455661,s*1.87,1.62,carZ,.09,3.24,3.72);
   piece(car,0x68d8ee,s*1.81,1.06,carZ,.05,.07,3.62,true);
  }
  for(let k=0;k<count;k++){
   const y=k*H,leaves=[];
   protect(k,-5.5,5.5,-18.5,-5);
   for(const s of [-1,1]){
    solidBox(k,'#213849',s*2,y,carZ,.2,H,4.2,'metal');
    solidBox(k,'#364c57',s*1.65,y,stopZ,.7,H,.25,'metal');
    leaves.push(piece(layers[k],0x738690,s*.65,y+1.44,stopZ,1.3,2.88,.17));
    box(k,'#6cbad5',s*1.36,y+1.42,stopZ+.14,.045,2.84,.04,'beacon');
   }
   solidBox(k,'#203142',0,y,-15,4,H,.16,'metal');
   solidBox(k,'#203142',0,y+2.88,stopZ,2.6,H-2.88,.24,'metal');
   const interlock=addSolid(0,y,stopZ,2.6,2.88,.18);
   const button=piece(layers[k],0xffad45,1.65,y+1.32,stopZ+.15,.23,.31,.055,true);
   sign(k,'Ascensore  /  0'+(k+1),0,y+3.19,stopZ+.15,0,2.5);
   sign(k,'Richiamo',1.68,y+1.8,stopZ+.16,0,.71);
   for(const s of [-1,1])box(k,'#87d9ed',s*1.55,y+.012,-9.85,.054,.022,2.1,'glow');
   box(k,'#87d9ed',0,y+.012,-8.8,3.15,.022,.054,'glow');
   stops.push({leaves,interlock,button,call:point(0,y,-9.65),entry:point(0,y,-12.55),isPerimeterSafe:true});
  }
  lift={car,stops,floor:0,top:0,to:0,phase:'locked',time:0,deltaY:0,riding:false,training:false,
   surface:surface(-2,2,-15,stopZ,0),isPerimeterSafe:true,signal:0,playedSignal:0,armed:true,waitingMate:false,hostRiding:false,partnerRiding:false};
  lift.surface.isPerimeterSafe=true;
 }
 function unlockLift(k){
  if(!lift||k<=lift.top||k>=count)return;
  lift.top=k;lift.signal++;
  if(lift.phase==='locked'||lift.phase==='sealing'){
   lift.time=lift.phase==='sealing'?.34-lift.time:0;lift.phase='opening';
  }
 }
 function liftTarget(p){
  const k=nearestStorey(p.y),stop=lift.stops[k];
  return lift.floor===k&&lift.phase==='open'?stop.entry:stop.call;
 }
 function trip(k,p,m=null){
  const l=lift;
  l.to=k;l.riding=!!(p||m);l.phase=l.phase==='locked'?'moving':'closing';l.time=0;l.armed=false;
  l.hostRiding=!!p;l.partnerRiding=!!m;
  if(p){l.x=p.hp===0?-.48:p.x;l.z=p.hp===0?carZ:p.z}
  if(m){l.mx=m.hp===0?.48:m.x;l.mz=m.hp===0?carZ:m.z}
  l.stops[l.floor].interlock.destroyed=false;
 }
 function calling(p,k){
  return p.hp!==0&&k<lift.floor&&Math.abs(p.y-k*H)<.06&&Math.abs(p.x)<=2&&p.z>stopZ&&p.z< -8.5;
 }
 function insideCar(p){
  return Math.abs(p.y-lift.floor*H)<.06&&Math.abs(p.x)<1.65&&p.z<stopZ-.48&&p.z>-15;
 }
 function updateLift(dt,p){
  const l=lift,k=nearestStorey(p.y),stop=l.stops[l.floor];
  l.deltaY=0;l.waitingMate=false;
  const m=coopPartner;
  if(m&&!l.riding){
   // A downed player cannot call the lift from a breached lower storey.
   // Return them to the call pad without healing; the teammate must still revive them.
   const down=p.hp===0?p:m.hp===0?m:null,other=down===p?m:p;
   if(down&&!down.vy&&!other.vy&&down.y<other.y-H+.05){
    const floor=nearestStorey(other.y),pad=l.stops[floor].call;
    down.x=pad.x;down.y=pad.y;down.z=pad.z;down.currentFloorIndex=floor;
   }
  }
  if(l.phase==='open'||l.phase==='locked'){
   const mk=m?nearestStorey(m.y):-1;
   if(Math.abs(p.y-k*H)<.06&&p.z>stopZ+.35||m&&Math.abs(m.y-mk*H)<.06&&m.z>stopZ+.35)l.armed=true;
   if(calling(p,k)||m&&calling(m,mk)){
    trip(calling(p,k)?k:mk,null);l.signal++;
   }else if(l.phase==='locked')return;
   else if(l.armed&&(l.floor<l.top||l.training)&&(insideCar(p)||m&&insideCar(m))){
    // A fallen player can return alone after a breach. For an ordinary
    // ascent both living players must be inside before the doors close.
    const hostAboard=insideCar(p)||p.hp===0&&k===l.floor,guestAboard=m&&(insideCar(m)||m.hp===0&&mk===l.floor);
    if(!hostAboard&&k<=l.floor||m&&!guestAboard&&mk<=l.floor){l.waitingMate=true;return}
    const destination=l.training?(k+1)%count:l.top;
    trip(destination,hostAboard?p:null,guestAboard?m:null);
   }else if(!l.training&&l.floor===l.top&&(k!==l.top||p.z>stopZ+1.5)&&(!m||mk!==l.top||m.z>stopZ+1.5)){
    // Close only after the rider clears the threshold. A lower-floor
    // call remains available even when the next quota is still locked.
    l.phase='sealing';l.time=0;stop.interlock.destroyed=false;
   }else return;
  }
  l.time+=dt;
  const moving=l.phase==='moving',duration=moving?2.2:.34;
  const f=l.time+1e-9>=duration?1:l.time/duration,t=f*f*(3-2*f);
  if(moving){
   const y=(l.floor+(l.to-l.floor)*t)*H;
   l.deltaY=y-l.surface.y1;
   l.surface.y1=l.surface.y2=l.car.position.y=y;
   if(f>=1){l.floor=l.to;l.phase='opening';l.time=0;l.signal++}
  }else{
   const opening=l.phase==='opening',dx=.65+1.31*(opening?t:1-t);
   stop.leaves[0].position.x=-dx;stop.leaves[1].position.x=dx;
   if(l.hostRiding&&!opening){p.x=l.x*(1-t)-(l.partnerRiding?.48:0)*t;p.z=l.z+(carZ-l.z)*t}
   if(l.partnerRiding&&!opening){m.x=l.mx*(1-t)+(l.hostRiding?.48:0)*t;m.z=l.mz+(carZ-l.mz)*t}
   if(f>=1){
    l.time=0;
    if(opening){
     stop.interlock.destroyed=true;stop.button.material.color.setHex(0x4af7c6);
     if(l.riding){
      activeStage=l.floor;activeSpawns=spawnBanks[activeStage];l.riding=l.hostRiding=l.partnerRiding=false;
     }else l.armed=true;
     l.phase='open';
    }else{stop.button.material.color.setHex(0xffad45);l.phase=l.phase==='sealing'?'locked':'moving'}
   }
  }
  if(l.hostRiding){p.y=l.surface.y1;p.vx=p.vy=p.vz=p.speed=0}
  if(l.partnerRiding){m.y=l.surface.y1;m.vx=m.vy=m.vz=m.speed=0}
 }
 function recoverLanding(p){
  if(!lift)return;
  const k=nearestStorey(p.y),call=lift.stops[k].call;
  if(k>=activeStage)return;
  // A hole above a rack or an isolated slab must not trap the player.
  // Run the connectivity check only on landing, never while walking.
  if(free(p.x,p.y,p.z,R_PLAYER,false)&&route(p,call).length)return;
  p.x=call.x;p.z=call.z;p.vx=p.vz=p.speed=0;
 }
 function serverFarm(){
  const lights=[],mist=[],racks=[];
  for(const x of [-10,-5,0,5,10])for(const z of [-3.6,3.6]){
   const center=z+(x%10===0?1.15:-1.15);
   protect(1,x-.76,x+.76,center-2.58,center+2.58);
   // Due file di armadi spalla a spalla: cinque campate per quattro moduli su ogni lato.
   const st=stack(1,{x,z:center,yaw:Math.PI/2,cols:5,rows:4,sides:2,w:1.024,h:.757,d:.73,names:['rack0','rack1','rack2'],
    seed:x*31+z*7+99,hp:60,matter:'glass_tech',tint:'#3b4a55'});
   box(1,'#161c22',x,H+.012,center,1.5,.024,5.2,'metal');
   for(const p of st.cells){
    const b=p.bounds,s=p.side?-1:1,from=lights.length;
    for(let j=0;j<6;j++)lights.push([(s>0?b.x2:b.x1)-s*.03,b.y1+.09+j*.115,b.z1+.12+(j*37%9)*.09,j+p.row+p.col]);
    p.leds={from,to:lights.length,mesh:null};racks.push(p);
   }
   for(let i=0;i<10;i++)mist.push(x+Math.sin(i*5)*.52,H+.13,center+Math.cos(i*3)*2.43);
  }
  const ledMat=new T.ShaderMaterial({uniforms:{time:clock},
   vertexShader:`uniform float time;varying vec3 rgb;
    void main(){vec4 p=instanceMatrix*vec4(position,1.);
     float seed=dot(instanceMatrix[3].xyz,vec3(7.6,9.92,3.3));
     rgb=instanceColor*(.21+.79*step(-.23,sin(seed+time*(3.3+mod(seed,6.)))));
     gl_Position=projectionMatrix*modelViewMatrix*p;}`,
   fragmentShader:`varying vec3 rgb;void main(){gl_FragColor=vec4(rgb,1.);
    #include <colorspace_fragment>
   }`});
  const leds=new T.InstancedMesh(unit.box,ledMat,lights.length);
  const m=new T.Matrix4().makeScale(.03,.012,.022),colors=[0x34acff,0x00ff9e,0x3264ff,0xffb52e];
  lights.forEach(([x,y,z,n],i)=>{leds.setMatrixAt(i,m.setPosition(x,y,z));leds.setColorAt(i,new T.Color(colors[n%4]))});
  leds.name='LED rack';layers[1].add(leds);for(const p of racks)p.leds.mesh=leds;
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(mist,3));
  const vapor=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:clock},
   vertexShader:`uniform float time;varying float alpha;
    void main(){float q=fract(time*.22+dot(position.xz,vec2(1.5,3.7)));
     vec4 v=modelViewMatrix*vec4(position+vec3(.36*sin(time+position.z),q*3.37,.21*cos(time*.8+position.x)),1.);
     alpha=.13*sin(q*3.14159);gl_PointSize=clamp((150.+q*240.)/max(1.,-v.z),2.,98.);
     gl_Position=projectionMatrix*v;}`,
   fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.71,.9,1.,alpha*(1.-smoothstep(.07,.5,length(gl_PointCoord-.5))));}`});
  serverVapor=new T.Points(geo,vapor);layers[1].add(serverVapor);resources.push(geo,vapor,ledMat);
 }
 function tower(){
  for(let k=0;k<3;k++){
   const y=k*H,b=16-k;
   paint(k,-13,13,-17,17);
   paint(k,-b,-13,-10+k,5-k);paint(k,13,b,-5+k,10-k);
   paint(k,-2,2,-15,stopZ,SHAFT);boundaries(k);
   for(const x of [-11,11])for(const z of [-8,8]){
    solidBox(k,'#35495d',x,y,z,.77,H,.77,'metal');
    box(k,'#83cbef',x,y+H-.48,z,.81,.13,.81,'glow');
   }
   for(const x of [-9,0,9])for(const z of [-8,0,9,14])lightFixture(k,x,z);
   const turn=k===1?-1:1;
   for(const s of [-1,1]){
    const side=s*turn;
    wall(k,'x',side<0?-12:3,side<0?-3:12,s*9.8,'#83cae7',H-.24,.14,'glass');
    wall(k,'z',s<0?-14.8:7.9,s<0?-7.9:14.8,side*6.4,'#536577',H-.21,.21,'metal');
    protect(k,s*11.7-1,s*11.7+1,-16,16);
    protect(k,-12,12,s*15.8-.95,s*15.8+.95);
    protect(k,-12,12,s*7.4-.85,s*7.4+.85);
   }
   protect(k,-1.75,1.75,6.7,17);
   zone(k,'Ascensore',-2,2,-15,-10.9);
   zone(k,['Hall blindata','Ingresso CED','Core direzionale'][k],-13,13,-17,-7);
   zone(k,floorNames[k],-b,b,-7,8);
   zone(k,['Quadri elettrici','Rete e raffreddamento','Uffici vetrati'][k],-13,13,8,17);
   sites(k,k,floorNames[k],[[-11.6,-14],[11,-14],[-8.8,-7],[8.8,-7],[-12,1],[12,1],[-8,7.2],[8,7.2],[-10,14],[10,14],[2,15.4]]);
   for(const s of [-1,1])akAmmoSpawns.push(point(s*3,y,7.3));
  }
  installLift();
  for(const side of [-1,1]){
   engine(0,side*5,side*2);
   wall(0,'z',side<0?-6:-1,side<0?1:6,side*8.8,'#536675',H-.18,.23,'metal');
   wall(0,'x',side<0?-9:2,side<0?-2:9,side*5.5,'#78bdcd',H-.3,.15,'glass');
   shape(0,'cyl','metal','#839799',side*4,H-.58,0,.53,27,.53,Math.PI/2);
   for(let i=0;i<4;i++){
    const x=side*(1.5+i*1.12);
    solidBox(0,'#35495a',x,0,11.8,1.05,2.18,.82,'metal');
    for(let r=0;r<5;r++)box(0,r===1?'#ffc444':'#5fdae3',x,1.86-r*.23,11.36,.58,.057,.05,'glow');
   }
  }
  sign(0,'Sala macchine',0,2.82,6,Math.PI,3.2);
  serverFarm();
  const y=2*H;
  protect(2,-2.3,2.3,-2.56,2.56);
  shape(2,'hex','metal','#142737',0,y+1.67,0,5.1,3.34,5.1);
  addSolid(0,y,0,4.35,3.34,4.62);
  for(let j=0;j<11;j++)shape(2,'hex',j%3?'metal':'beacon',j%3?'#526b7a':'#41caf6',0,y+.25+j*.29,0,5.22,.076,5.22);
  for(const s of [-1,1]){
   wall(2,'z',-5,5,s*7,'#89d7e2',H-.15,.12,'glass');
   for(const z of [-5,5])wall(2,'x',s<0?-10:7,s<0?-7:10,z,'#8ccce5',H-.15,.12,'glass');
   desk(2,s*9.7,2.5);desk(2,s*9.7,-2.5,-1);desk(2,s*4,12.2,-1);
   plant(2,s*4,14.4);
  }
  sign(2,'Laboratorio',0,y+2.8,-2.7,Math.PI,2.6);
  // Stagger towers beyond the glazing. Window strips share the beacon batch.
  for(let i=0;i<52;i++){
   const a=i*Math.PI/26,r=31+i*7%16,h=4+i*17%31,x=Math.cos(a)*r,z=Math.sin(a)*r;
   shape(count,'box','tower',['#1d2c3a','#2b3138','#22303a'][i%3],x,h*.5-14,z,4+i%3*1.3,h,4+i%2*1.7,0,-a);
  }
 }
 function horizon(){
  if(bare)return;
  const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{time:clock,storm:{value:ship||journey?.storm?1:0}},
   vertexShader:`varying vec3 dir;
    void main(){dir=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`uniform float time,storm;varying vec3 dir;
    void main(){
     vec3 d=normalize(dir);float h=max(0.,d.y);
     vec2 q=d.xz/(h+.16)*3.+vec2(.014,.007)*time*(1.+storm*3.);
     float cloud=.5+.23*sin(q.x+sin(q.y*1.4))+.18*sin(2.7*q.y+cos(q.x*1.9))+.09*sin(q.x*4.+q.y*3.);
     vec3 sky=mix(vec3(.19,.24,.3),vec3(.016,.034,.082),smoothstep(0.,.65,h));
     float m=length(d-normalize(vec3(.41,.46,.87)));
     sky+=vec3(.66,.78,.91)*(.84*(1.-smoothstep(.042,.046,m))+.39*exp(-m*7.));
     sky=mix(sky,vec3(.076,.103,.144),smoothstep(.22,.86,cloud)*(.52+.46*storm));
     gl_FragColor=vec4(sky,1.);
    }`});
  const sphere=new T.SphereGeometry(96,32,18),sky=new T.Mesh(sphere,skyMat);
  nightSky=sky;sky.name='Cielo notturno';sky.renderOrder=-2;layers[count].add(sky);resources.push(sphere,skyMat);
  if(!ship&&!journey?.sea)return;
  const seaGeo=new T.PlaneGeometry(174,174,104,104);seaGeo.rotateX(-Math.PI/2);
  const seaMat=new T.ShaderMaterial({uniforms:{time:clock},
   vertexShader:`uniform float time;varying vec3 p;
    void main(){p=position;p.y=-1.6+.18*sin(p.x*.64+time*1.6)+.14*sin(p.z*.9+p.x*.45-time*1.23);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
   fragmentShader:`uniform float time;varying vec3 p;
    void main(){float crest=sin(3.*p.z+1.7*p.x-time*1.9+.61*sin(p.x*3.+time))+.5*sin(p.z*6.+time);
     float glint=smoothstep(1.15,1.5,crest)*smoothstep(-1.74,-1.33,p.y);
     vec3 water=vec3(.018,.066,.105)+vec3(.29,.47,.59)*glint;
     gl_FragColor=vec4(mix(water,vec3(.143,.19,.25),smoothstep(9.,66.,distance(cameraPosition,p))),1.);}`});
  const sea=new T.Mesh(seaGeo,seaMat);seaMesh=sea;seaHigh=seaGeo;sea.name='Mare';layers[count].add(sea);resources.push(seaGeo,seaMat);
 }
 // Pieces used only by the journey levels. Everything is created at load time.
 function dyn(k,list,plank=false,form='box'){
  const g=new T.Group();
  for(const [color,x,y,z,w,h,d,roll=0] of list){
   const m=plank?new T.MeshStandardMaterial({color,roughness:.85}):new T.MeshBasicMaterial({color});
   const mesh=new T.Mesh(unit[form],m);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
   if(w>d)mesh.rotation.z=roll;else mesh.rotation.x=roll;
   g.add(mesh);resources.push(m);
  }
  layers[k].add(g);return g;
 }
 function task(sector,kind,x,y,z,label,done=null,prop=null){
  const rule=host.UTStages.KINDS[kind];
  const q={kind,x,y,z,label,radius:rule.radius,seconds:rule.seconds,done:false,progress:0,onDone:done,prop};
  tasks[sector].push(q);return q;
 }
 // Il volante gira e lo schermo si riempie mentre qualcuno ci lavora: `turned` avanza da sé su ogni
 // telefono, quindi anche il compagno vede la valvola muoversi senza dati in più sulla rete.
 const TURNS=3;
 function wheel(k,x,y,z,yaw){
  const m=kitMesh('wheel');m.rotation.order='YXZ';m.position.set(x,y,z);m.rotation.y=yaw;layers[k].add(m);return m;
 }
 const CODE=['KUVENDI//SYS 7','> login ********','> route 10.13.0.1','> unlock --all','> sync','ACCESS OK'];
 function screen(k,x,y,z,yaw){
  if(!img)return null;
  const cv=document.createElement('canvas');cv.width=256;cv.height=192;const g=cv.getContext('2d');if(!g)return null;
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
  const m=new T.MeshBasicMaterial({map}),geo=new T.PlaneGeometry(.4,.3),mesh=new T.Mesh(geo,m);
  mesh.rotation.order='YXZ';mesh.position.set(x,y,z);mesh.rotation.set(-.12,yaw,0);layers[k].add(mesh);resources.push(map,m,geo);
  let shown=-1;
  const it={write(p){
   const n=Math.floor(p*78);if(n===shown)return;shown=n;let left=n+14;
   g.fillStyle='#04140c';g.fillRect(0,0,256,192);g.font='600 21px monospace';g.fillStyle=p>=1?'#bff7ff':'#4dff9a';
   CODE.forEach((line,i)=>{if(left>0)g.fillText(line.slice(0,left)+(left<=line.length?'_':''),12,30+i*25);left-=line.length});
   g.strokeStyle='#2a8f5a';g.strokeRect(12,166,232,14);g.fillRect(14,168,228*p,10);map.needsUpdate=true;
  }};
  it.write(0);return it;
 }
 // Il lavoro a mano che questa persona sta facendo: ferma davanti a una valvola o a una tastiera.
 function workAt(p){
  if(!tasks||!p||!(p.hp>0)||p.speed>.9||(busyHands.get(p)||0)>clock.value)return null;
  const list=tasks[opened];if(!list)return null;
  for(const q of list){
   if(q.done||!q.hand||Math.abs(p.y-q.y)>=1.2||(p.x-q.x)**2+(p.z-q.z)**2>q.radius*q.radius)continue;
   q.workedAt=clock.value;return q;
  }
  return null;
 }
 // Chi spara o colpisce ha le mani occupate per un attimo.
 // Il segno appartiene a questo luogo: scritto sulla persona, l'orologio nuovo della partita seguente la bloccava per minuti.
 const busyHands=new WeakMap();
 function takeHands(p){busyHands.set(p,clock.value+.7)}
 function stepHands(dt){
  if(!tasks)return;
  for(const list of tasks)for(const q of list){
   if(!q.hand||q.turned>=1)continue;
   q.working=!q.done&&clock.value-q.workedAt<.15;
   if(q.done)q.turned=Math.min(1,(q.turned||0)+dt*2);
   else if(clock.value-q.workedAt<.15)q.turned=Math.min(.985,(q.turned||0)+dt/q.seconds);
   else continue;
   if(q.wheel)q.wheel.rotation.z=-q.turned*TURNS*2*Math.PI;
   q.screen?.write(q.turned);
  }
 }
 // A guarded load that never stands still: it runs between its points, is hit by shots
 // and blades like any prop, and never blocks a route (the bodies are pushed aside).
 let convoy=null,satireHook=null;
 function cart(sector,k,points,label,hp,speed,parts,w=1.5,h=1.55){
  const legs=[];let length=0;
  for(let i=1;i<points.length;i++){
   const [ax,az]=points[i-1],[bx,bz]=points[i],d=Math.hypot(bx-ax,bz-az);
   legs.push({ax,az,dx:(bx-ax)/d,dz:(bz-az)/d,from:length,to:length+d});length+=d;
  }
  const group=new T.Group();group.add(kitMesh(parts));layers[k].add(group);group.name='Carico in movimento';
  const prop=registerProp(k,hp,'wood',null,()=>{const o=addSolid(points[0][0],k*H,points[0][1],w,h,w);o.propOnlyRay=true});
  prop.meshRoot=group;prop.satire='cargo';
  const q=task(sector,'break',points[0][0],k*H,points[0][1],label,null,prop);
  convoy={prop,group,legs,length,speed,s:0,q,k,w,h,x:points[0][0],z:points[0][1],dx:legs[0].dx,dz:legs[0].dz,laps:0};
  setConvoy(0);
 }
 function setConvoy(s){
  const c=convoy;if(!c||c.prop.destroyed)return;
  c.s=Math.max(0,Math.min(c.length,s));
  let leg=c.legs[c.legs.length-1];
  for(const l of c.legs)if(c.s<=l.to){leg=l;break}
  const u=c.s-leg.from,b=c.prop.bounds,o=c.prop.solidRefs[0];
  c.x=c.q.x=leg.ax+leg.dx*u;c.z=c.q.z=leg.az+leg.dz*u;c.dx=leg.dx;c.dz=leg.dz;c.q.near=null;
  o.x1=b.x1=c.x-c.w*.5;o.x2=b.x2=c.x+c.w*.5;o.z1=b.z1=c.z-c.w*.5;o.z2=b.z2=c.z+c.w*.5;
  c.group.position.set(c.x,c.k*H,c.z);c.group.rotation.y=Math.atan2(leg.dx,leg.dz);
 }
 // Solid objectives need a free standing point beside them for the route.
 function taskPoint(q,from){
  if(!q.near){
   q.near=q;
   if(!canSpawnAt(q))for(let i=0;i<8;i++){
    const a=i*Math.PI/4,p=point(q.x+Math.sin(a)*1.2,q.y,q.z+Math.cos(a)*1.2);
    if(canSpawnAt(p)&&route(from,p).length){q.near=p;break}
   }
  }
  return q.near;
 }
 // Aim past the open gate: standing on the line would still be the old sector.
 function crossingPoint(){
  const c=crossings.find(c=>c.name===journey.gates[opened-1]);if(!c)return null;
  if(!c.beyond){
   const t=c.target,along=c.axis==='x';c.beyond=t;
   for(const s of [-1.4,1.4]){
    const p=point(t.x+(along?0:s),t.y,t.z+(along?s:0));
    if(sectorIndex(p)===opened){c.beyond=p;break}
   }
  }
  return c.beyond;
 }
 function completeTask(sector,index){
  const q=tasks?.[sector]?.[index];if(!q||q.done)return false;
  q.done=true;q.progress=1;q.onDone?.();return true;
 }
 // Acqua vera: una vasca più bassa del pavimento, con il fondo, le sponde inclinate e i gradini in
 // testa (`ends`: 1 a sud, 2 a nord, 3 entrambi). Chi ci entra scende, i corpi restano a mezz'acqua.
 const basins=[],WATER=-.075,RINGS=8,rings=Array.from({length:RINGS},()=>new T.Vector4(0,0,-99,0));
 const lampAt=Array.from({length:6},()=>new T.Vector4(0,0,0,0));
 let waterMat=null,nextRing=0,nextWader=0,wadeClock=0;
 // Sangue nell'acqua: nubi che si allargano, seguono la corrente e si diluiscono (x, z, nascita, quantità).
 const CLOUDS=12,clouds=Array.from({length:CLOUDS},()=>new T.Vector4(0,0,-99,0));
 let nextCloud=0;
 function basin(x1,x2,z1,z2,depth=.3,ends=3){
  const lip=.5,tread=.3,steps=3,mid=(z1+z2)/2,len=z2-z1,cx=(x1+x2)/2,wide=x2-x1-2*lip,mud='#3d4438';
  const south=ends&1?steps*tread:0,north=ends&2?steps*tread:0;
  basins.push({x1,x2,z1,z2,depth,level:WATER});
  surface(x1,x1+lip,z1,z2,0,-depth);surface(x2-lip,x2,z1,z2,-depth,0);
  surface(x1+lip,x2-lip,z1+south,z2-north,-depth);
  box(0,mud,cx,-depth-.05,mid,wide+.1,.1,len,'floor_plaster');slabs.push({x1,x2,z1,z2,y1:-depth-.1,y2:-depth,k:0,broken:false});
  for(const s of [-1,1]){
   shape(0,'box','plaster','#59605a',cx+s*(wide/2+lip/2),-depth/2-.045,mid,Math.hypot(lip,depth)+.05,.1,len,0,0,s*Math.atan2(depth,lip));
   box(0,'#7b8172',cx+s*(x2-x1)/2,.012,mid,.14,.05,len,'plaster');
  }
  for(const [on,z,s] of [[south,z1,1],[north,z2,-1]]){
   if(!on){box(0,'#59605a',cx,-depth/2,z+s*.02,x2-x1,depth,.04,'plaster');continue}
   for(let i=0;i<steps;i++){
    const y=-(i+1)*depth/(steps+1),a=z+s*i*tread,b=a+s*tread;
    surface(x1+lip,x2-lip,Math.min(a,b),Math.max(a,b),y);
    box(0,'#666d61',cx,y-.12,(a+b)/2,x2-x1-.3,.24,tread,'floor_plaster');
   }
  }
  if(!waterMat)waterMat=waterMaterial();
  const geo=new T.PlaneGeometry(x2-x1-.2,len);geo.rotateX(-Math.PI/2);
  // Distanza dalla sponda, dai gradini e profondità sotto ogni vertice: bastano ai bordi trasparenti.
  const n=geo.attributes.position.count,edge=new Float32Array(n*4);
  for(let i=0;i<n;i++)edge.set([x1,x2,ends&1?z1:z1-9,ends&2?z2:z2+9],i*4);
  geo.setAttribute('shore',new T.BufferAttribute(edge,4));
  const mesh=new T.Mesh(geo,waterMat);mesh.name='Acqua';mesh.position.set(cx,WATER,mid);mesh.renderOrder=1;layers[0].add(mesh);resources.push(geo);
 }
 function waterMaterial(){
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
   uniforms:{time:clock,uReflectionMap:refU.uReflectionMap,uReflectionMatrix:refU.uReflectionMatrix,uHasReflection:refU.uHasReflection,uMirrorPass:refU.uMirrorPass,
    rings:{value:rings},clouds:{value:clouds},lamps:{value:lampAt},lampColor:{value:new T.Color(journey?.light?.tint||0xffe2b4)},haze:{value:new T.Color(journey?.light?.haze||0x1d2721)}},
   vertexShader:`attribute vec4 shore;uniform mat4 uReflectionMatrix;varying vec3 p;varying vec4 vShore,mirror;varying float far;
    void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;vShore=shore;mirror=uReflectionMatrix*w;vec4 v=viewMatrix*w;far=-v.z;gl_Position=projectionMatrix*v;}`,
   fragmentShader:`uniform float time,uHasReflection,uMirrorPass;uniform sampler2D uReflectionMap;uniform vec4 rings[${RINGS}],clouds[${CLOUDS}],lamps[6];uniform vec3 lampColor,haze;
    varying vec3 p;varying vec4 vShore,mirror;varying float far;${WET_GLSL_NOISE}
    float swell(vec2 q){return wetVNoise(q*2.1+vec2(.0,-time*.55))*.55+wetVNoise(q*5.3+vec2(time*.5,-time*.8))*.24+wetVNoise(q*11.+vec2(-time*.9,time*.4))*.10;}
    void main(){
     if(uMirrorPass>.5)discard;
     float near=exp(-far*.10),h=swell(p.xz);
     vec2 slope=vec2(swell(p.xz+vec2(.045,0.))-h,swell(p.xz+vec2(0.,.045))-h)*1.55*near;
     float foam=0.;
     for(int i=0;i<${RINGS};i++){
      float age=time-rings[i].z;if(age<0.||age>2.4)continue;
      vec2 d=p.xz-rings[i].xy;float r=length(d),front=r-age*1.05;
      float a=rings[i].w*exp(-age*1.7)*exp(-abs(front)*7.);
      slope+=d/max(r,.02)*cos(front*34.)*a*.55;foam+=a*smoothstep(.55,1.,sin(front*34.))*.35+rings[i].w*exp(-age*5.)*exp(-r*r*16.)*.8;
     }
     float bank=min(min(p.x-vShore.x,vShore.y-p.x)/.5*.30,min(p.z-vShore.z,vShore.w-p.z)/.9*.27);
     float deep=clamp(bank-.075,0.,.22)/.22,lap=smoothstep(.0,.16,deep+(h-.45)*.12);
     vec3 N=normalize(vec3(-slope.x,1.,-slope.y)),V=normalize(cameraPosition-p),R=reflect(-V,N);
     float fres=.035+.965*pow(1.-max(dot(N,V),0.),4.2);
     vec3 lit=haze*.55,glint=vec3(0.);
     for(int i=0;i<6;i++){
      if(lamps[i].w<=0.)continue;
      vec3 L=lamps[i].xyz-p;float d2=dot(L,L);L*=inversesqrt(d2);float fall=lamps[i].w/(1.+d2*.16);
      lit+=lampColor*fall*max(L.y,0.)*.55;
      float s=max(dot(R,L),0.);glint+=lampColor*(pow(s,340.)*9.+pow(s,48.)*.26)*fall;
     }
     // Acqua di fogna: verde bruno torbido, più scura dove è fonda, con chiazze di schiuma che scorrono.
     float silt=wetVNoise(p.xz*.8+vec2(.0,-time*.16)),drift=wetVNoise(p.xz*vec2(3.4,1.5)+vec2(sin(time*.12),-time*.42));
     vec3 body=mix(vec3(.135,.125,.066),vec3(.046,.058,.028),deep)*(.7+.6*silt)*lit;
     // Il sangue scende a filamenti, poi la nube si apre, sbiadisce al rosa bruno e scorre via.
     float gore=0.;
     vec2 curl=vec2(wetVNoise(p.xz*3.1+vec2(time*.21,-time*.13)),wetVNoise(p.xz*3.1+vec2(7.3-time*.17,time*.11)))-.5;
     for(int i=0;i<${CLOUDS};i++){
      float age=time-clouds[i].z,load=clouds[i].w;if(age<0.||age>26.||load<=0.)continue;
      float wide=(.16+.17*sqrt(age)+.022*age)*(.55+.45*sqrt(load));
      vec2 d=p.xz-clouds[i].xy-vec2(0.,age*.055);if(dot(d,d)>wide*wide*9.)continue;
      d+=curl*wide*1.7;d.y*=.74;
      float thread=wetVNoise(d*(5.2/(.35+wide))+clouds[i].xy*3.+vec2(0.,age*.16));
      gore+=load*exp(-dot(d,d)/(wide*wide))*mix(.25+1.5*thread*thread,.75+.5*thread,clamp(age*.16,0.,1.))
       *smoothstep(0.,.35,age)*(1.-smoothstep(14.,26.,age))/(1.+age*.22);
     }
     float murk=1.-exp(-gore*1.8);
     body=mix(body*exp(-gore*vec3(.25,2.1,1.9)),mix(vec3(.30,.075,.052),vec3(.20,.012,.012),murk)*lit,murk*.86);
     vec3 sky=haze*.35+lampColor*.02;
     if(uHasReflection>.5){vec2 uv=clamp(mirror.xy/max(mirror.w,.0001)+slope*.16,vec2(.003),vec2(.997));sky=texture2D(uReflectionMap,uv).rgb;}
     float scum=smoothstep(.60,.80,drift*.72+silt*.34)*.38+(1.-smoothstep(.0,.13,deep))*smoothstep(.40,.62,h)*.30+foam;
     vec3 c=mix(body,sky,clamp(fres*1.15,0.,1.))+glint*(1.-min(scum,1.)*.8);
     c=mix(c,mix(vec3(.36,.36,.27),vec3(.42,.20,.17),murk)*lit*1.15,clamp(scum,0.,.72));
     // Il velo rosso si vede anche attraverso i riflessi, che ne prendono il colore.
     c=mix(c,c*vec3(1.08,.30,.26)+vec3(.40,.030,.026)*lit,murk*.72);
     float fog=exp(-far*far*.0011);
     gl_FragColor=vec4(mix(haze*.10,c,fog),clamp(lap*mix(.50,.93,deep)+fres*.4*lap+clamp(scum,0.,.5)*lap+murk*.35*lap,0.,1.));
     #include <colorspace_fragment>
    }`});
  resources.push(m);return m;
 }
 // Quota del pelo dell'acqua sotto questi piedi, oppure null all'asciutto.
 function waterAt(x,z,y=0){
  if(y>.1||y<-1)return null;
  for(const b of basins)if(x>b.x1+.13&&x<b.x2-.13&&z>b.z1&&z<b.z2&&support(x,z,y)<b.level-.02)return b.level;
  return null;
 }
 // Sangue in acqua in questo punto: true se c'era acqua. Le gocce vicine alimentano la stessa nube.
 function bleed(x,z,y,amount){
  if(!basins.length||waterAt(x,z,Math.min(.1,y))===null)return false;
  let best=null;
  for(const c of clouds){
   const age=clock.value-c.z;
   if(age>=0&&age<2.6&&(c.x-x)**2+(c.y+age*.055-z)**2<.10){best=c;break}
  }
  if(best){best.w=Math.min(1.7,best.w+amount*.5);return true}
  if(amount<.05)return true;
  const c=clouds[nextCloud];nextCloud=(nextCloud+1)%CLOUDS;c.set(x,z,clock.value,Math.min(1.7,amount));return true;
 }
 // Schizzi: un solo disegno, la caduta la fa la scheda grafica.
 const DROPS=96;let drops=null,nextDrop=0;
 function spatter(x,z,strength){
  if(!drops){
   const geo=new T.BufferGeometry(),from=new T.BufferAttribute(new Float32Array(DROPS*4).fill(-99),4),push=new T.BufferAttribute(new Float32Array(DROPS*3),3);
   geo.setAttribute('position',new T.BufferAttribute(new Float32Array(DROPS*3),3));geo.setAttribute('from',from);geo.setAttribute('push',push);
   const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:clock,tint:{value:new T.Color(0x9aa590)}},
    vertexShader:`attribute vec4 from;attribute vec3 push;uniform float time;varying float a;void main(){float t=time-from.w;vec3 q=vec3(from.x,from.y,from.z)+push*t;q.y-=4.9*t*t;
     a=step(0.,t)*step(from.y-.02,q.y)*step(t,1.2);vec4 v=viewMatrix*vec4(q,1.);gl_Position=a>0.?projectionMatrix*v:vec4(2.,2.,2.,1.);gl_PointSize=clamp(26./max(.5,-v.z),1.5,22.);}`,
    fragmentShader:`uniform vec3 tint;varying float a;void main(){float d=length(gl_PointCoord-.5);if(d>.5||a<=0.)discard;gl_FragColor=vec4(tint*(.35+.9*smoothstep(.5,.0,length(gl_PointCoord-vec2(.38,.34)))),.62*(1.-smoothstep(.3,.5,d)));
     #include <colorspace_fragment>
    }`});
   const points=new T.Points(geo,m);points.name='Schizzi';points.frustumCulled=false;points.renderOrder=2;layers[0].add(points);resources.push(geo,m);drops={from,push};
  }
  for(let i=0,n=Math.round(9*strength);i<n;i++){
   const a=Math.random()*6.283,r=.05+.09*Math.random(),s=(.35+Math.random()*.95)*strength;
   drops.from.setXYZW(nextDrop,x+Math.cos(a)*r,WATER,z+Math.sin(a)*r,clock.value);drops.push.setXYZ(nextDrop,Math.cos(a)*s,(1.1+Math.random()*1.5)*Math.sqrt(strength),Math.sin(a)*s);
   nextDrop=(nextDrop+1)%DROPS;
  }
  drops.from.needsUpdate=drops.push.needsUpdate=true;
 }
 function splash(x,z,strength=1){
  if(strength>.4)spatter(x,z,strength);
  const r=rings[nextRing];nextRing=(nextRing+1)%RINGS;r.set(x,z,clock.value,strength);
 }
 // Chi cammina nell'acqua lascia i cerchi: uno alla volta, a turno, senza contare tutti a ogni passo.
 function stepWater(feet){
  if(!waterMat||clock.value<wadeClock)return;
  wadeClock=clock.value+.11;
  const eye=feet[0];
  if(eye&&lightSites.length){
   // Le sei lampade più vicine sono quelle che si vedono brillare sull'acqua.
   for(let i=0;i<6;i++)lampAt[i].w=0;
   for(const l of lightSites){
    if(l.k)continue;const d=(l.x-eye.x)**2+(l.z-eye.z)**2;let far=-1,worst=d;
    for(let i=0;i<6;i++){const v=lampAt[i],e=v.w>0?(v.x-eye.x)**2+(v.z-eye.z)**2:1e9;if(e>worst){worst=e;far=i}}
    if(far>=0)lampAt[far].set(l.x,l.y,l.z,1);
   }
  }
  for(let i=0;i<Math.min(4,feet.length);i++){
   const p=feet[nextWader=(nextWader+1)%feet.length];
   const sx=p.x-(p.wadeX??p.x),sz=p.z-(p.wadeZ??p.z);p.wadeX=p.x;p.wadeZ=p.z;
   if(sx*sx+sz*sz>.0016&&waterAt(p.x,p.z,p.y)!==null){splash(p.x,p.z,.55);break}
  }
 }
 function vapour(k,sources){
  const at=[];for(const [x,z] of sources)for(let i=0;i<14;i++)at.push(x+Math.sin(i*5)*.7,k*H+.2+(i%3)*.4,z+Math.cos(i*3)*.7);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(at,3));
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:clock},
   vertexShader:`uniform float time;varying float alpha;void main(){float q=fract(time*.2+dot(position.xz,vec2(1.7,3.9)));
    vec4 v=modelViewMatrix*vec4(position+vec3(.3*sin(time+position.z),q*2.6,.2*cos(time+position.x)),1.);
    alpha=.12*sin(q*3.14159);gl_PointSize=clamp((140.+q*230.)/max(1.,-v.z),2.,96.);gl_Position=projectionMatrix*v;}`,
   fragmentShader:'varying float alpha;void main(){gl_FragColor=vec4(.8,.85,.86,alpha*(1.-smoothstep(.07,.5,length(gl_PointCoord-.5))));}'});
  serverVapor=new T.Points(geo,m);serverVapor.frustumCulled=false;layers[k].add(serverVapor);resources.push(geo,m);
 }
 // Rising flame puffs in one additive draw per fire, animated by the shared clock.
 let flameMat=null;
 function bonfire(k,x,y,z){
  y+=k*H;
  if(!flameMat){
   flameMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{time:clock},
    vertexShader:`attribute float seed;uniform float time;varying float life;void main(){float q=fract(time*(.8+seed*.5)+seed*7.3);life=q;
     vec3 p=position*(1.-q*.75)+vec3(.06*sin(time*5.+seed*40.),q*.95,.06*cos(time*4.+seed*31.));
     vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp((1.-q*.7)*330./max(.6,-v.z),2.,190.);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying float life;void main(){float d=length(gl_PointCoord-.5);float a=(1.-smoothstep(.04,.5,d))*(1.-life)*min(1.,life*8.);
     gl_FragColor=vec4(mix(vec3(1.,.62,.2),vec3(.85,.14,.03),life)*a*.62,a);}`});
   resources.push(flameMat);
  }
  const at=[],seeds=[];
  for(let i=0;i<22;i++){at.push(Math.sin(i*2.4)*.2*((i%5)/4),(i%3)*.05,Math.cos(i*2.4)*.2*((i%5)/4));seeds.push((i*.618)%1)}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(at,3));geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,1));
  const flames=new T.Points(geo,flameMat);flames.name='Fuoco';flames.position.set(x,y,z);flames.frustumCulled=false;layers[k].add(flames);resources.push(geo);
  cyl(k,'#ff9a3a',x,k*H+.035,z,4,.03,4,'lampPool');lightSites.push({k,x,y:y+.9,z,room:'Fuoco'});
 }
 function rug(k,x,z,w,d){
  const y=k*H;box(k,'#7c1f2c',x,y+.008,z,w,.016,d);
  if(w<d)for(const s of [-1,1])box(k,'#c99a4b',x+s*(w/2-.12),y+.012,z,.07,.016,d);
  else for(const s of [-1,1])box(k,'#c99a4b',x,y+.012,z+s*(d/2-.12),w,.016,.07);
 }
 let flagTexture=null;
 function flag(x,y,z,w,yaw){
  if(!img)return;
  if(!flagTexture){flagTexture=new T.TextureLoader().load('ui-media/albanian-flag.webp');flagTexture.colorSpace=T.SRGBColorSpace;resources.push(flagTexture)}
  const geo=new T.PlaneGeometry(w,w*.7,14,1),pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,.07*Math.cos(pos.getX(i)*7));
  geo.computeVertexNormals();
  const m=new T.MeshStandardMaterial({map:flagTexture,side:T.DoubleSide,roughness:.9}),mesh=new T.Mesh(geo,m);
  mesh.position.set(x,y,z);mesh.rotation.y=yaw;layers[0].add(mesh);resources.push(geo,m);
 }
 // Manifesti e schermi del regime sui muri liberi: mai davanti a porte, missioni o arredi.
 const posters=img&&journey&&host.UTPosters?host.UTPosters.create(T,{layers,resources,clock,seed:journey.level}):null;
 function postBills(){
  if(!posters)return;
  // Casa di Edo: nessuno ha mai appeso Idramo in salotto.
  const placed=posters.items,near=(x,z,k,r)=>tasks.some(l=>l.some(q=>Math.hypot(q.x-x,q.z-z)<r))||crossings.some(c=>Math.hypot(c.target.x-x,c.target.z-z)<r)||
   doors.some(d=>Math.hypot(d.x-x,d.z-z)<1.9)||Math.hypot(journey.exit.x-x,journey.exit.z-z)<2.4||placed.some(p=>p.k===k&&Math.hypot(p.x-x,p.z-z)<7.5);
  const walls=journey.level===2?[]:solids.filter(s=>(s.panel?s.panel.finish!=='glass':s.exact&&s.wallAlong!==undefined&&!s.glass)&&s.y2-s.y1>2.4);
  let n=0;
  for(const s of walls){
   const along=s.panel?s.panel.along:s.wallAlong,k=Math.round(s.y1/H),a=along?s.x1:s.z1,b=along?s.x2:s.z2,free=byStorey[k];
   if(!free||b-a<1.7||Math.abs(s.y1-k*H)>.05)continue;
   for(const side of [1,-1])for(let u=a+.85;u<=b-.85&&n<16;u+=.9){
    const face=side>0?(along?s.z2:s.x2):(along?s.z1:s.x1),x=along?u:face+side*.05,z=along?face+side*.05:u;
    const wide=b-a>8&&u>a+2.4&&u<b-2.4&&n%4===2,kind=wide?'banner':n%4===1&&!journey.wet?'screen':'poster',half=wide?2.1:.62;
    if(near(x,z,k,2.3)||!canSpawnAt(along?point(x,k*H,z+side*.75):point(x+side*.75,k*H,z)))continue;
    const X1=x-(along?half:.3),X2=x+(along?half:.3),Z1=z-(along?.3:half),Z2=z+(along?.3:half),y1=k*H+(wide?2.5:1),y2=k*H+(wide?3.1:2.5);
    if(free.some(o=>o!==s&&!o.destroyed&&o.x2>X1&&o.x1<X2&&o.z2>Z1&&o.z1<Z2&&o.y2>y1&&o.y1<y2))continue;
    if(wide&&s.y2<y2)continue;
    const yaw=along?(side>0?0:Math.PI):side*Math.PI/2;
    const it=posters.add(kind,k,x,k*H+(wide?2.8:kind==='screen'?1.95:1.78),z,yaw,wide?4.2:kind==='screen'?1.15:1);
    if(kind==='screen')box(k,'#11171b',x-(along?0:side*.03),k*H+1.95,z-(along?side*.03:0),along?1.25:.05,.75,along?.05:1.25,'metal');
    if(s.panel)(s.panel.bills??=[]).push(it);
    n++;
   }
  }
 }
 // Uno striscione teso da un lato all'altro della strada.
 function streamer(k,x,y,z,w,yaw=0){
  posters?.add('banner',k,x,k*H+y,z,yaw,w);posters?.add('banner',k,x,k*H+y,z-.02,yaw+Math.PI,w);
  for(const s of [-1,1])shape(k,'cyl','matte','#1c2023',x+s*(w/2+1.6),k*H+y+w*.041,z,.025,3.2,.025,0,0,Math.PI/2);
 }
 function buildJourney(){
  // Rooms, pickups and spawns of the shared building belong to all its floors:
  // keep only what this level declares.
  spawns.length=0;spawnsB.length=0;akAmmoSpawns.length=0;landmarks.length=0;landings.length=0;
  for(const bank of foodSites)bank.length=0;
  for(const bank of spawnBanks)bank.length=0;
  journey.build({T,H,STONE,DECK,ROOM,layers,resources,lightSites,akAmmoSpawns,point,paint,boundaries,zone,
   sites(k,sector,label,points){for(const [x,z] of points){const p=location(label,x,k*H,z,false);spawnBanks[sector].push(p);foodSites[sector].push(p)}},
   shape,box,cyl,kit,stack,wheel,screen,basin,addSolid,solidBox,wall,gate,registerProp,sign,lightFixture,plant,cabinet,desk,engine,dyn,task,cart,vapour,fire:bonfire,rug,flag,streamer});
  host.UTSatire?.decorate({T,H,shape,box,cyl,kit,addSolid,registerProp,sign,posters,
   groundAt:(x,z,y)=>y<.1?basins.reduce((g,b)=>x>b.x1&&x<b.x2&&z>b.z1&&z<b.z2?-b.depth:g,y):y},journey.level);
  // The walking floor cannot collapse: the storey below is not part of the level.
  if(floorStage)protect(floorStage,-W,W,-D,D+4);
 }
 function build(){
  if(parliament){
   sectorGate.open=true;
   chamber=host.UTParliament.build({T,clock,stage:parliamentStage,H,paint,ROOM,STONE,zone,point,location,foodSites,
    slabs,stairs,stairZones,akAmmoSpawns,lightSites,registerProp,shape,box,cyl,kit,stack,addSolid,solidBox,wall,
    glass:typeof glassPane==='function'?glassPane:solidBox,sign,plant,surface,layers,resources,solids});
   journey?.chamberTasks?.({task});
   horizon();return;
  }
  if(plain)buildJourney();
  else if(house)villa();
  else if(ship)vessel();
  else if(office)tower();
  else{
   paint(0,-W,W,-D,D,STONE);paint(0,-2,2,D,D+8,STONE);
   paint(0,-4.5,4.5,D+8,D+18,STONE);paint(0,-4.5,15.5,D+18,D+29,STONE);
   gate('x',D,0,4,'Passaggio');sectorGate.targets.push(point(0,0,D+10));
   zone(0,'Piano libero',-W,W,-D,D,false);zone(0,'Area di prova',-4.5,15.5,D+8,D+29,false);
   sites(0,0,'Piano libero',[[-18,-18],[0,-22],[18,-18],[-24,0],[24,0],[-18,18],[0,22],[18,18]]);
   sites(0,1,'Area di prova',[[0,48],[0,55],[2,60],[8,58],[11,63]]);
  }
  if(base)buildJourney();
  horizon();buildFloors();postBills();posters?.build();
  // Chi nasce o aspetta in una vasca sta sul fondo, non a pelo d'acqua.
  if(basins.length)for(const p of [...landmarks,...akAmmoSpawns])p.y=support(p.x,p.z,p.y);
  for(const prop of destructibleProps){
   const sr=prop.supportRef;
   if(sr?.kind==='floor'&&prop.k>=1)sr.cells=floorCells.filter(c=>c.k===sr.k&&sr.x1<c.x2&&sr.x2>c.x1&&sr.z1<c.z2&&sr.z2>c.z1);
  }
 }
 function isPerimeterSafe(k,x,z){
  if(!tile(k,x,z))return false;
  const reg=regionGrid[k][gridZ(z)*gridW+gridX(x)];
  return !k||reg<0||!cellAtReg(coreRegions[reg],x,z);
 }
 function onSurface(s,x,z){
  if(s.broken||x<s.x1-.0001||x>s.x2+.0001||z<s.z1-.0001||z>s.z2+.0001)return false;
  return !s.coreRegion||!isRegHoleAt(s.coreRegion,x,z);
 }
 function sy(s,x){return s.y1+(s.y2-s.y1)*Math.max(0,Math.min(1,(x-s.x1)/(s.x2-s.x1)))}
 function treadIndex(s,x){return clamp(Math.ceil((x-s.x1)*s.steps/(s.x2-s.x1)-1e-6),1,s.steps)}
 function stepY(s,i){return s.y1+i*(s.y2-s.y1)/s.steps}
 function sample(x,z,near,stepped=false){
  let result,dist=Infinity;
  for(const s of surfacesAt(x,z)){if(!onSurface(s,x,z))continue;const y=sy(s,x),d=Math.abs(near-y);
   if(d<dist){dist=d;result=stepped&&s.steps?stepY(s,treadIndex(s,x)):y}
  }return result;
 }
 function support(x,z,y=0){return sample(x,z,y)??y}
 function footHeight(x,z,y=0){return sample(x,z,y,true)??y}
 // Fragments must fall through openings. Selecting the nearest floor may
 // teleport a fragment to the level above a breach in the middle storey.
 function bloodFloor(x,z,y){
  let floor=-Infinity;
  for(const s of surfacesAt(x,z)){
   if(!onSurface(s,x,z))continue;
   const h=s.steps?stepY(s,treadIndex(s,x)):s.y1;
   if(h<=y+.24&&h>floor)floor=h;
  }
  return floor;
 }
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function nearestStorey(y){return clamp(Math.floor((y+.03)/H),0,count-1)}
 function distToDoor(d,x,z,ang){
  let best=Infinity;
  for(const leaf of d.leaves){if(leaf.broken)continue;const a=leaf.base+leaf.dir*ang,dx=Math.cos(a),dz=-Math.sin(a),s=clamp((x-leaf.px)*dx+(z-leaf.pz)*dz,.028,d.wide-.023);
   best=Math.min(best,Math.hypot(x-(leaf.px+dx*s),z-(leaf.pz+dz*s)))}
  return best;
 }
 function freeSolidsAndDoors(x,y,z,r,ignoreDoors,height=1.66){
  const nearby=chamber&&r<=1?chamber.near(x,z):byStorey[nearestStorey(y)];
  for(const o of nearby){
   if(o.destroyed||o.propOnlyRay||(buildingGraph&&o.sectorGate)||(ignoreStacks&&o.stack))continue;
   if(o.y1>=y+height||o.y2<=y+.06||x+r<=o.x1||x-r>=o.x2||z+r<=o.z1||z-r>=o.z2)continue;
   if(!o.parts){
    const ox=x-clamp(x,o.x1,o.x2),oz=z-clamp(z,o.z1,o.z2);
    if(ox*ox+oz*oz<r*r-.000001)return false;
    continue;
   }
   for(const b of o.parts){
    if(b.y2<=y+.2||b.y1>=y+height||x+r<=b.x1||x-r>=b.x2||z+r<=b.z1||z-r>=b.z2)continue;
    const ox=x-clamp(x,b.x1,b.x2),oz=z-clamp(z,b.z1,b.z2);
    if(ox*ox+oz*oz<r*r-.000001)return false;
   }
  }
  for(const d of doors){
   if(Math.abs(y-d.y)>.65||Math.abs(x-d.x)>2.3||Math.abs(z-d.z)>2.3)continue;
   if(distToDoor(d,x,z,ignoreDoors?1.49:d.angle)<r+.052||ignoreDoors&&distToDoor(d,x,z,-1.49)<r+.052)return false;
  }
  return true;
 }
 function free(x,y,z,r,ignoreDoors,allowDrop=false,height=1.66){
  const storey=nearestStorey(y);
  const checkHole=allowDrop&&brokenCoreByStorey[storey]>0;
  for(const [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r]]){
   const el=sample(x+dx,z+dz,y);
   if(el===undefined||(Math.abs(el-y)>Math.max(.37,r*1.22)&&!(checkHole&&el<y-.32&&isHoleAt(storey,x+dx,z+dz))))return false;
  }
  return freeSolidsAndDoors(x,y,z,r,ignoreDoors,height);
 }
 function step(p,dx,dz,r,ignoreDoors,allowDrop=false,height=1.66){
  const x=p.x+dx,z=p.z+dz,y=sample(x,z,p.y);
  if(y!==undefined&&Math.abs(y-p.y)<=.32&&free(x,y,z,r,ignoreDoors,allowDrop,height))return point(x,y,z);
  if(allowDrop&&y<p.y-.32&&isHoleAt(nearestStorey(p.y),x,z)&&freeSolidsAndDoors(x,p.y,z,r,ignoreDoors,height))return point(x,p.y,z);
  return null;
 }
 function move(p,dx,dz,r=.30,allowDrop=false,height=1.66){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.14)),sx=dx/n,sz=dz/n;
  let q=point(p.x,p.y,p.z);
  for(let i=0;i<n;i++){
   const direct=step(q,sx,sz,r,false,allowDrop,height);if(direct){q=direct;continue}
   if(Math.abs(sx)>=Math.abs(sz))q=step(q,sx,0,r,false,allowDrop,height)||step(q,0,sz,r,false,allowDrop,height)||q;
   else q=step(q,0,sz,r,false,allowDrop,height)||step(q,sx,0,r,false,allowDrop,height)||q;
  }return q;
 }
 // Ragdoll support: push a sphere centre `o` out of standing walls, furniture and door
 // leaves of the storey at `floorY`. `from` is the previous centre: a fast node that
 // crossed a face is returned to the side it came from, never through to the far side.
 function boxOut(o,from,r,b){
  if(b.y1>=o.y+r||b.y2<=o.y-r||o.x+r<=b.x1||o.x-r>=b.x2||o.z+r<=b.z1||o.z-r>=b.z2)return false;
  if(from.x<=b.x1-r*.5&&o.x>b.x1-r){o.x=b.x1-r;return true}
  if(from.x>=b.x2+r*.5&&o.x<b.x2+r){o.x=b.x2+r;return true}
  if(from.z<=b.z1-r*.5&&o.z>b.z1-r){o.z=b.z1-r;return true}
  if(from.z>=b.z2+r*.5&&o.z<b.z2+r){o.z=b.z2+r;return true}
  const cx=clamp(o.x,b.x1,b.x2),cz=clamp(o.z,b.z1,b.z2),dx=o.x-cx,dz=o.z-cz,d2=dx*dx+dz*dz;
  if(d2>=r*r)return false;
  if(d2>1e-10){const d=Math.sqrt(d2),k=(r-d)/d;o.x+=dx*k;o.z+=dz*k;return true}
  const l=o.x-b.x1,rr=b.x2-o.x,n=o.z-b.z1,f=b.z2-o.z,m=Math.min(l,rr,n,f);
  if(m===l)o.x=b.x1-r;else if(m===rr)o.x=b.x2+r;else if(m===n)o.z=b.z1-r;else o.z=b.z2+r;
  return true;
 }
 function pushOut(o,from,r,floorY){
  let hit=false;
  for(const s of byStorey[nearestStorey(floorY)]){
   if(s.destroyed||s.propOnlyRay)continue;
   if(s.y2<=floorY+.12||s.y1>=o.y+r||s.y2<=o.y-r||o.x+r<=s.x1||o.x-r>=s.x2||o.z+r<=s.z1||o.z-r>=s.z2)continue;
   if(s.parts){for(const b of s.parts)if(b.y2>floorY+.12&&boxOut(o,from,r,b))hit=true}
   else if(boxOut(o,from,r,s))hit=true;
  }
  for(const d of doors){
   if(o.y<d.y-r||o.y>d.y+2.34+r||Math.abs(o.x-d.x)>2.3||Math.abs(o.z-d.z)>2.3)continue;
   for(const leaf of d.leaves){
    if(leaf.broken)continue;
    const a=leaf.base+leaf.dir*d.angle,ux=Math.cos(a),uz=-Math.sin(a);
    const s=clamp((o.x-leaf.px)*ux+(o.z-leaf.pz)*uz,0,d.wide-.023),qx=leaf.px+ux*s,qz=leaf.pz+uz*s;
    let nx=o.x-qx,nz=o.z-qz,dist=Math.hypot(nx,nz);const need=r+.045;
    if(dist>=need)continue;
    // Leave on the side the node came from.
    const side=Math.sign((from.x-qx)*-uz+(from.z-qz)*ux)||1;
    nx=-uz*side;nz=ux*side;
    const along=(o.x-qx)*nx+(o.z-qz)*nz;
    if(along<need){o.x+=nx*(need-along);o.z+=nz*(need-along);hit=true}
   }
  }
  return hit;
 }
 // La ripresa degli obiettivi guarda anche un altro piano: al primo passo di gioco torna tutto com'era.
 function showPlace(p){
  const k=nearestStorey(p.y);layers[k].visible=true;
  for(const m of nearbyModels)if(m.k===k)m.m.visible=(m.x-p.x)**2+(m.z-p.z)**2<34*34;
 }
 function update(dt,actors){
  clock.value+=dt;
  chamber?.presidencyFlag.update(dt);
  const feet=actors||noSurfaces;
  stepHands(dt);if(basins.length)stepWater(feet);
  const primary=feet[0];
  if(primary){
   if(lift&&!replicating)updateLift(dt,primary);
   currentFloor.value=nearestStorey(primary.y);
   const cf=currentFloor.value;
   for(let k=0;k<count;k++)layers[k].visible=k===cf||
    (ship&&(!floorStage||k)&&primary.z< -9&&primary.z> -21)||
    (lift?.riding&&Math.abs(k*H-primary.y)<H+.22)||
    (k===cf-1&&brokenCoreByStorey[cf]>0)||
    (k===cf+1&&brokenCoreByStorey[k]>0);
   for(const p of nearbyModels)p.m.visible=layers[p.k].visible&&(p.x-primary.x)**2+(p.z-primary.z)**2<34*34;
  }
  if(replicating)return;
  for(const d of doors){
   const approaching=feet.some(p=>Math.abs(p.y-d.y)<.9&&Math.hypot(p.x-d.x,p.z-d.z)<(Math.abs(d.angle)>.1?3.5:3.25));
   if(approaching&&Math.abs(d.angle)<.00001){
    // Bidirectional hinges open away from the first visitor. A newly
    // spawned occupant just inside a room must never block its own exit.
    let nearest=null,best=Infinity;
    for(const p of feet){const range=Math.hypot(p.x-d.x,p.z-d.z);if(Math.abs(p.y-d.y)<.9&&range<best){nearest=p;best=range}}
    if(nearest)d.sign=Math.sign(d.along?nearest.z-d.z:d.x-nearest.x)||d.sign;
   }
   if(approaching)d.hold=.88;else d.hold=Math.max(0,d.hold-dt);
   const target=d.hold>0?d.sign*1.49:0,inc=clamp(target-d.angle,-dt*3.4,dt*3.4);
   if(Math.abs(inc)<.00001)continue;
   // Stop the moving leaf before it clips an occupant, including actors on the far side.
   const jammed=feet.some(p=>Math.abs(p.y-d.y)<.8&&distToDoor(d,p.x,p.z,d.angle+inc)<.32&&
        distToDoor(d,p.x,p.z,d.angle+inc)<distToDoor(d,p.x,p.z,d.angle)-.0001);
   if(!jammed){d.angle+=inc;for(const l of d.leaves)l.pivot.rotation.y=l.base+l.dir*d.angle}
  }
 }
 function boxEntry(a,b,box){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  if((a.x<box.x1&&b.x<box.x1)||(a.x>box.x2&&b.x>box.x2)||(a.z<box.z1&&b.z<box.z1)||(a.z>box.z2&&b.z>box.z2)||(a.y<box.y1&&b.y<box.y1)||(a.y>box.y2&&b.y>box.y2))return 1;
  let near=.0006,far=.9994,axis=-1,side=0;
  for(let i=0;i<3;i++){
   const val=i===0?a.x:i===1?a.y:a.z,d=i===0?dx:i===1?dy:dz,lo=i===0?box.x1:i===1?box.y1:box.z1,hi=i===0?box.x2:i===1?box.y2:box.z2;
   if(Math.abs(d)<1e-8){if(val<lo||val>hi)return 1;continue}
   const l=(lo-val)/d,h=(hi-val)/d,enter=Math.min(l,h);
   if(enter>near){near=enter;axis=i;side=l<h?-1:1}
   far=Math.min(far,Math.max(l,h));if(near>far)return 1;
  }entryAxis=axis;entrySide=side;return near;
 }
 let entryAxis=-1,entrySide=0,lastHit=null;
 function leafLocal(leaf,d,p){
  const aa=leaf.base+leaf.dir*d.angle,c=Math.cos(aa),s=Math.sin(aa);
  return point((p.x-leaf.px)*c-(p.z-leaf.pz)*s,p.y,(p.x-leaf.px)*s+(p.z-leaf.pz)*c);
 }
 const leafBox=(d)=>({x1:0,x2:d.wide-.023,y1:d.y,y2:d.y+2.34,z1:-.045,z2:.045});
 function firstSurface(a,b,any=false,record=false,ignoreProps=false){
  let nearest=1,t;
  if(record)lastHit=null;
  for(const slab of slabs){
   if(slab.broken)continue;
   const reg=slab.coreRegion;
   if(reg&&reg.brokenCount){
    if(boxEntry(a,b,slab)>=nearest)continue;
    for(const cell of reg.cells){
     if(cell.isBroken)continue;
     const boxSlab=slab.isFloor?cell.fSlab:cell.cSlab;
     t=boxEntry(a,b,boxSlab);
     if(t<nearest){nearest=t;if(record)lastHit={kind:'slab',solid:boxSlab,coreCell:cell.isPerimeterSafe?null:cell,axis:entryAxis,side:entrySide}}
    }
    if(any&&nearest<1)return nearest;
    continue;
   }
   t=boxEntry(a,b,slab);
   if(t<nearest){
    nearest=t;
    if(record){
     let coreCell=slab.coreCell||null;
     if(!coreCell&&reg){
      const hx=a.x+(b.x-a.x)*t,hz=a.z+(b.z-a.z)*t;
      coreCell=cellAtReg(reg,hx,hz);
     }
     lastHit={kind:'slab',solid:slab,coreCell,axis:entryAxis,side:entrySide};
    }
   }
   if(any&&nearest<1)return nearest;
  }
  for(const bound of solids){
   if(bound.destroyed||(bound.propOnlyRay&&any)||(ignoreProps&&bound.prop))continue;
   if(bound.parts){
    if(!bound.parts.length||ignoreProps&&bound.stack||boxEntry(a,b,bound)>=nearest)continue;
    for(const part of bound.parts){t=boxEntry(a,b,part);if(t<nearest){nearest=t;if(record)lastHit=part.prop?{kind:'prop',prop:part.prop,solid:part,axis:entryAxis,side:entrySide}:{kind:'panel',solid:bound,axis:entryAxis,side:entrySide}}}
   }else{
    t=boxEntry(a,b,bound);
    if(t<nearest){
     nearest=t;
     if(record)lastHit={kind:bound.prop?'prop':bound.panel?'panel':'solid',prop:bound.prop||null,solid:bound,axis:entryAxis,side:entrySide};
    }
   }
   if(any&&nearest<1)return nearest;
  }
  for(const d of doors){
   if(Math.max(a.y,b.y)<=d.y||Math.min(a.y,b.y)>=d.y+2.35)continue;
   if(Math.max(a.x,b.x)<d.x-2||Math.min(a.x,b.x)>d.x+2||Math.max(a.z,b.z)<d.z-2||Math.min(a.z,b.z)>d.z+2)continue;
   for(const leaf of d.leaves){
    if(leaf.broken)continue;
    const la=leafLocal(leaf,d,a),lb=leafLocal(leaf,d,b);
    for(const part of leaf.parts||[leafBox(d)]){
     t=boxEntry(la,lb,part);
     if(t<nearest){nearest=t;if(record)lastHit={kind:'door',door:d,leaf,axis:entryAxis,side:entrySide}}
    }
    if(any&&nearest<1)return nearest;
   }
  }
  // A cloth hit stops a shot. The hanging does not obstruct pathfinding,
  // line-of-sight queries or its own blast visibility test.
  if(chamber&&!any){
   t=chamber.presidencyFlag.intersect(a,b,nearest);
   if(t<nearest){
    nearest=t;
    if(record)lastHit={kind:'flag',axis:-1};
   }
  }
  return nearest;
 }
 function clearLine(a,b){return firstSurface(a,b,true)===1}
 // The wave shatters furniture as it moves. Keep doors, floors and walls
 // in the same visibility query, without disabling a collider globally.
 function wavePath(a,b){return firstSurface(a,b,false,false,true)}
 function rayDistance(a,d,range){
  const end=point(a.x+d.x*range,a.y+d.y*range,a.z+d.z*range);
  return firstSurface(a,end)*range;
 }
 // Blood only travels a few metres. Walk the intersected cells of the X/Z
 // grid, not the scene or the entire set of fragments of a damaged wall.
 // The borrowed result is consumed immediately, never retained by a decal.
 const bloodEnd=point(0,0,0),bloodHit={point:point(0,0,0),normal:point(0,0,0)};
 const leafA=point(0,0,0),leafB=point(0,0,0),leafBounds={x1:0,x2:0,y1:0,y2:0,z1:-.045,z2:.045};
 let bloodSerial=0;
 function bloodProbe(a,d,range){
  if(!(range>0)||!Number.isFinite(a.x+a.y+a.z+d.x+d.y+d.z+range))return null;
  range=Math.min(range,12);
  const dx=d.x*range,dy=d.y*range,dz=d.z*range,b=bloodEnd;
  b.x=a.x+dx;b.y=a.y+dy;b.z=a.z+dz;
  const stepX=Math.sign(dx),stepZ=Math.sign(dz);
  const deltaX=stepX?GRID_STEP/Math.abs(dx):Infinity,deltaZ=stepZ?GRID_STEP/Math.abs(dz):Infinity;
  let x=gridX(a.x),z=gridZ(a.z);
  let tx=stepX?((x+(stepX>0?1:0))*GRID_STEP-W-a.x)/dx:Infinity;
  let tz=stepZ?((z+(stepZ>0?1:0))*GRID_STEP-D-4-a.z)/dz:Infinity;
  const k0=nearestStorey(Math.min(a.y,b.y)),k1=nearestStorey(Math.max(a.y,b.y));
  const serial=++bloodSerial;
  let nearest=1,axis=-1,side=0;
  // 12 m maximum, 0.5 m cells, 36 visits even on the longest diagonal.
  for(let walk=0;walk<36;walk++){
   if(x<0||x>=gridW||z<0||z>=gridD)break;
   for(let k=k0;k<=k1;k++){
    const bucket=bloodGrid[k*gridArea+z*gridW+x];
    if(!bucket)continue;
    for(let i=0;i<bucket.length;i++){
     const item=bucket[i];
     if(item.seen===serial)continue;
     item.seen=serial;
     const door=item.door;
     if(door){
      for(const leaf of door.leaves){
       if(leaf.broken)continue;
       const angle=leaf.base+leaf.dir*door.angle,c=Math.cos(angle),s=Math.sin(angle);
       leafA.x=(a.x-leaf.px)*c-(a.z-leaf.pz)*s;leafA.z=(a.x-leaf.px)*s+(a.z-leaf.pz)*c;leafA.y=a.y;
       leafB.x=leafA.x+dx*c-dz*s;leafB.z=leafA.z+dx*s+dz*c;leafB.y=b.y;
       leafBounds.x1=leaf.x0;leafBounds.x2=leaf.x0+leaf.lw;
       leafBounds.y1=door.y+leaf.y0;leafBounds.y2=leafBounds.y1+leaf.lh;
       const t=boxEntry(leafA,leafB,leafBounds);
       if(t>=nearest)continue;
       if(leaf.lost&&!leaf.alive[cellAt(leaf,leafA.x+(leafB.x-leafA.x)*t-leaf.x0,a.y+dy*t-leafBounds.y1)])continue;
       nearest=t;axis=-1;bloodHit.kind='door';bloodHit.solid=null;bloodHit.coreCell=null;
      }
      continue;
     }
     const box=item.box;
     if(box.destroyed||box.broken||box.prop?.destroyed)continue;
     let t;
     if(box.local){
      const c=box.c,s=box.s;
      leafA.x=(a.x-box.x)*c-(a.z-box.z)*s;leafA.z=(a.x-box.x)*s+(a.z-box.z)*c;leafA.y=a.y;
      leafB.x=leafA.x+dx*c-dz*s;leafB.z=leafA.z+dx*s+dz*c;leafB.y=b.y;
      t=boxEntry(leafA,leafB,box);
     }else t=boxEntry(a,b,box);
     if(t>=nearest)continue;
     const hx=a.x+dx*t,hz=a.z+dz*t,P=box.panel;
     if(P?.lost&&!P.alive[cellAt(P,(P.along?hx:hz)-P.a,a.y+dy*t-P.y0)])continue;
     const core=box.coreRegion?cellAtReg(box.coreRegion,hx,hz):null;
     if(core?.isBroken)continue;
     nearest=t;axis=entryAxis;side=entrySide;
     bloodHit.kind=item.slab?'slab':P?'panel':'solid';bloodHit.solid=box;bloodHit.coreCell=core;
    }
   }
   if(Math.min(tx,tz)>=nearest)break;
   if(tx<tz){tx+=deltaX;x+=stepX}else{tz+=deltaZ;z+=stepZ}
  }
  if(nearest>=1)return null;
  const p=bloodHit.point,n=bloodHit.normal;
  p.x=a.x+dx*nearest;p.y=a.y+dy*nearest;p.z=a.z+dz*nearest;
  n.x=axis===0?side:0;n.y=axis===1?side:0;n.z=axis===2?side:0;
  const part=bloodHit.solid;
  if(part?.local){
   const nx=n.x;
   n.x=nx*part.c+n.z*part.s;n.z=n.z*part.c-nx*part.s;
  }
  bloodHit.distance=nearest*range;
  return bloodHit;
 }
 function bloodDistance(a,d,range){
  return bloodProbe(a,d,range)?.distance??range;
 }
 // Sweep the lens volume, including ceilings, trim colliders and doors in their current pose.
 // Expanded boxes conservatively enclose the near-plane corners even when the screen rolls.
 function cameraCast(a,b,r,hit){
  let nearest=1,push=0;
  if(hit){hit.x=hit.y=hit.z=hit.depth=0}
  const minX=Math.min(a.x,b.x)-r,maxX=Math.max(a.x,b.x)+r;
  const minY=Math.min(a.y,b.y)-r,maxY=Math.max(a.y,b.y)+r;
  const minZ=Math.min(a.z,b.z)-r,maxZ=Math.max(a.z,b.z)+r;
  function sweep(x,y,z,dx,dy,dz,x1,x2,y1,y2,z1,z2,c=1,s=0,ramp=null){
   const normalY=ramp?ramp.normalY:1;
   x1-=r;x2+=r;y1-=r/normalY;y2+=r/normalY;z1-=r;z2+=r;
   let enter=0,exit=nearest,axis=-1,sign=0,depth=0;
   if(x>x1&&x<x2&&y>y1&&y<y2&&z>z1&&z<z2){
    if(!hit){nearest=0;return}
    depth=Infinity;
    for(let i=0;i<3;i++){
     const toMetres=i===1?normalY:1;
     const low=(i===0?x-x1:i===1?y-y1:z-z1)*toMetres,high=(i===0?x2-x:i===1?y2-y:z2-z)*toMetres;
     if(low<depth){depth=low;axis=i;sign=-1}
     if(high<depth){depth=high;axis=i;sign=1}
    }
    if(nearest===0&&depth<=push)return;
   }else{
    for(let i=0;i<3;i++){
     const o=i===0?x:i===1?y:z,d=i===0?dx:i===1?dy:dz;
     const lo=i===0?x1:i===1?y1:z1,hi=i===0?x2:i===1?y2:z2;
     if(Math.abs(d)<1e-10){if(o<=lo||o>=hi)return;continue}
     const from=(lo-o)/d,to=(hi-o)/d;
     const t=Math.min(from,to);
     if(t>=enter){enter=t;axis=i;sign=from<to?-1:1}
     exit=Math.min(exit,Math.max(from,to));
     if(enter>=exit)return;
    }
    if(axis<0||enter>=nearest)return;
   }
   nearest=enter;push=depth;
   if(hit){
    const ny=axis===1?sign*normalY:0,nx=axis===0?sign:ramp?-ramp.slope*ny:0,nz=axis===2?sign:0;
    hit.x=c*nx+s*nz;hit.y=ny;hit.z=-s*nx+c*nz;hit.depth=depth;
   }
  }
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  function bound(o){
   if(minX>o.x2||maxX<o.x1||minY>o.y2||maxY<o.y1||minZ>o.z2||maxZ<o.z1)return;
   sweep(a.x,a.y,a.z,dx,dy,dz,o.x1,o.x2,o.y1,o.y2,o.z1,o.z2);
  }
  for(const slab of slabs){
   if(slab.broken)continue;
   const reg=slab.coreRegion;
   if(reg&&reg.brokenCount){
    if(minX>slab.x2||maxX<slab.x1||minY>slab.y2||maxY<slab.y1||minZ>slab.z2||maxZ<slab.z1)continue;
    for(const cell of reg.cells)if(!cell.isBroken)bound(slab.isFloor?cell.fSlab:cell.cSlab);
   }else bound(slab);
  }
  for(const solid of solids){
   if(solid.destroyed||solid.propOnlyRay)continue;
   if(!solid.parts){bound(solid);continue}
   if(minX>solid.x2||maxX<solid.x1||minY>solid.y2||maxY<solid.y1||minZ>solid.z2||maxZ<solid.z1)continue;
   for(const part of solid.parts)bound(part);
  }
  if(chamber)for(const trim of chamber.lensTrim)bound(trim);
  for(const ramp of cameraRamps){
   if(minX>ramp.end+.002||maxX<ramp.start-.002||minZ>ramp.z2||maxZ<ramp.z1||
      minY>ramp.y+H+ramp.top+r/ramp.normalY||maxY<ramp.y+ramp.bottom-r/ramp.normalY)continue;
   const elevation=a.y-ramp.y-ramp.slope*(a.x-ramp.start);
   sweep(a.x,elevation,a.z,dx,dy-ramp.slope*dx,dz,ramp.start-.002,ramp.end+.002,
    ramp.bottom,ramp.top,ramp.z1,ramp.z2,1,0,ramp);
  }
  for(const door of doors){
   if(maxY<=door.y||minY>=door.y+2.35||minX>door.x+2||maxX<door.x-2||minZ>door.z+2||maxZ<door.z-2)continue;
   for(const leaf of door.leaves){
    if(leaf.broken)continue;
    const angle=leaf.base+leaf.dir*door.angle,c=Math.cos(angle),s=Math.sin(angle);
    const x=a.x-leaf.px,z=a.z-leaf.pz;
    if(leaf.parts)for(const q of leaf.parts)sweep(x*c-z*s,a.y,x*s+z*c,dx*c-dz*s,dy,dx*s+dz*c,q.x1,q.x2,q.y1,q.y2,-.052,.052,c,s);
    else sweep(x*c-z*s,a.y,x*s+z*c,dx*c-dz*s,dy,dx*s+dz*c,0,door.wide-.023,door.y,door.y+2.34,-.052,.052,c,s);
   }
  }
  return nearest;
 }
 function room(p){
  const k=nearestStorey(p.y);
  if(ship&&tile(k,p.x,p.z)===RAMP)return 'Scala del ponte';
  if(lift?.riding)return 'Ascensore';
  const z=zones.find(z=>z.k===k&&p.x>=z.x1&&p.x<=z.x2&&p.z>=z.z1&&p.z<=z.z2);
  if(z)return z.name;
  if(ship&&k===count-1)return p.z>D*.60?'Prua':p.z< -D*.60?'Poppa':'Ponte esterno';
  return office?floorNames[k]:ship?'Stiva':house?'Villa':'Passaggio';
 }
 // Room squads can start inside the room, or on its landing. Each alternate
 // standing position is clear of furniture, on the same floor and connected
 // to the authored entrance without passing through a wall.
 function spawnSites(anchors=activeSpawns){
  const entries=anchors===spawns?anchors.concat(landings):anchors;
  return entries.map((a,i)=>{
   if(encounterSites.has(a))return encounterSites.get(a);
   const floor=nearestStorey(a.y),landing=landings.includes(a);
   const zone=zones.find(z=>z.k===floor&&a.x>=z.x1&&a.x<=z.x2&&a.z>=z.z1&&a.z<=z.z2);
   const pads=[],side=Math.sign(a.x)||1;
   if(canSpawnAt(a))pads.push(a);
   for(const [across,along] of [[.72,-1.15],[.72,1.15],[1.68,0],[-.65,-1.1],[-.65,1.1]]){
    if(bare||pads.length===3)break;
    const p=point(a.x+side*across,a.y,a.z+along),h=sample(p.x,p.z,p.y);
    if(h===undefined||Math.abs(h-a.y)>.025||!free(p.x,p.y,p.z,.34,false)||!direct(a,p,.32))continue;
    if(zone&&(p.x<zone.x1||p.x>zone.x2||p.z<zone.z1||p.z>zone.z2))continue;
    pads.push(p);
   }
   const site={label:a.label||('Ingresso '+(i+1)),floor,landing,sector:sectorAt(a),anchor:a,pads};
   encounterSites.set(a,site);return site;
  });
 }
 function canSpawnAt(p){
  if(office&&!journey&&Math.abs(p.x)<2.6&&p.z< -8)return false;
  const y=sample(p.x,p.z,p.y);
  return y!==undefined&&Math.abs(y-p.y)<.025&&free(p.x,p.y,p.z,.34,false);
 }
 function coreAt(k,x,z){
  if(k<=0||!tile(k,x,z))return null;
  const id=regionGrid[k][gridZ(z)*gridW+gridX(x)];
  return id<0?null:cellAtReg(coreRegions[id],x,z);
 }
 // Freeze a landing column once, before the fall. Score positions on the
 // existing half-metre grid, favouring a visible, clear approach in front.
 function planBossDrop(p,radius,height,avoid=null){
  const targetFloor=parliament?0:p.currentFloorIndex??nearestStorey(p.y);
  let targetY=targetFloor*H;
  const from=point(p.x,p.y+1.42,p.z),to=point(0,targetY+1.5,0);
  const sx=Math.sin(p.yaw||0),sz=Math.cos(p.yaw||0);
  let best=-Infinity,chosen=null,checkPath=false;
  function consider(x,z){
   const dx=x-p.x,dz=z-p.z,d2=dx*dx+dz*dz;
   if(d2<49||d2>100)return;
   if(avoid&&(x-avoid.x)**2+(z-avoid.z)**2<16)return;
   if(parliament)targetY=sample(x,z,p.y);
   const kind=tile(targetFloor,x,z);
   if(!kind||kind===SHAFT||kind===RAMP||targetY===undefined||sample(x,z,targetY)!==targetY)return;
   if(office&&!journey&&Math.abs(x)<2.65&&z< -8)return;
   let score=0;
   for(let f=targetFloor+1;f<count;f++){
    if(!tile(f,x,z))continue;
    const cell=coreAt(f,x,z);
    if(!cell)return;
    score+=cell.isBroken?5:12;
    if(coreAt(f,x-radius,z)&&coreAt(f,x+radius,z)&&coreAt(f,x,z-radius)&&coreAt(f,x,z+radius))score+=3;
    if(freeSolidsAndDoors(x,f*H,z,radius,false,height))score+=2;
   }
   const dist=Math.sqrt(d2);
   score+=3*(sx*dx+sz*dz)/dist-Math.abs(dist-8.5);
   if(journey&&!parliament){if(sectorAt(point(x,targetY,z))!==sectorAt(p))return}
   else if(house&&((kind===ROOM)===(sectorAt(p)==='A')))score+=16;
   if(score+8<=best||!free(x,targetY,z,radius,false,false,height))return;
   to.x=x;to.z=z;to.y=targetY+1.5;
   if(clearLine(from,to))score+=8;
   if(score<=best)return;
   if(checkPath&&!route(point(x,targetY,z),p,radius).length)return;
   best=score;chosen={x,z,y:targetY,targetFloor,targetY,roofTopY};
  }
  const x0=Math.round(p.x*2)*.5,z0=Math.round(p.z*2)*.5;
  for(let pass=0;pass<2;pass++){
   for(let z=z0-10;z<=z0+10;z+=.5)for(let x=x0-10;x<=x0+10;x+=.5)consider(x,z);
   // A player in the swept area of a moving door may have no graph node
   // for this frame. The landing itself is still physically clear.
   if(!chosen||checkPath||!nearest(p)||route(chosen,p,radius).length)break;
   best=-Infinity;chosen=null;checkPath=true;
  }
  if(!chosen){
   // Also try cell centres in narrow aisles between the safety strips.
   for(const c of floorCells)if(c.k===targetFloor+1)consider((c.x1+c.x2)*.5,(c.z1+c.z2)*.5);
  }
  return chosen;
 }
 function breachBossFloor(plan,k){
  if(k<=plan.targetFloor||k>=count)return null;
  const {x,z}=plan,center=coreAt(k,x,z);
  if(!center)return null;
  const reg=center.region,out=blank(),radius=1.12;
  const i0=Math.max(0,Math.floor((x-radius-reg.x1)/reg.dw)),i1=Math.min(reg.nx-1,Math.floor((x+radius-reg.x1)/reg.dw));
  const j0=Math.max(0,Math.floor((z-radius-reg.z1)/reg.dd)),j1=Math.min(reg.nz-1,Math.floor((z+radius-reg.z1)/reg.dd));
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
   const c=floorCells[reg.grid[i*reg.nz+j]];
   if(!c||c.k!==k||c.isPerimeterSafe||c.isBroken)continue;
   const dx=x-clamp(x,c.x1,c.x2),dz=z-clamp(z,c.z1,c.z2);
   if(dx*dx+dz*dz<=radius*radius)breakFloorCell(c,out);
  }
  return out;
 }
 // Measured three-dimensional grid; different floors may have the same X/Z.
 // Doors are edges that open on approach. Other static obstacles block edges.
 const stride=.88,graph=[],columns=new Map();
 let navReady=false,astarDist=null,astarParent=null,astarHeapId=null,astarHeapScore=null,astarHeapCost=null;
 const key=(ix,iz)=>ix*2048+iz;
 function direct(a,b,r){
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.31));let last=a.y;
  for(let i=1;i<=n;i++){const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=sample(x,z,last);
   if(y===undefined||Math.abs(y-last)>.37||!free(x,y,z,r,true))return false;last=y}
  return Math.abs(last-b.y)<.22;
 }
 function makeGraph(){
  if(navReady)return;
  // Cache the open geometry. A closed gate filters links during the search.
  buildingGraph=ignoreStacks=true;
  const minx=Math.floor(-W/stride),maxx=Math.ceil(W/stride),minz=Math.floor(-D/stride),maxz=Math.ceil((D+(bare?29:0))/stride);
  for(let ix=minx;ix<=maxx;ix++)for(let iz=minz;iz<=maxz;iz++){
   const z=iz*stride;
   const x=ix*stride;
   // Do not cache isolated nodes inside the parked car behind sealed doors.
   if(office&&tile(0,x,z)===SHAFT)continue;
   const bucket=surfacesAt(x,z);if(!bucket.length)continue;
   const ys=[];
   for(const s of bucket){if(!onSurface(s,x,z))continue;const y=sy(s,x);
    if(ys.some(v=>Math.abs(v-y)<.05)||!free(x,y,z,.33,true))continue;
    ys.push(y);const id=graph.length,node={x,y,z,ix,iz,id,disabled:false,links:[]};graph.push(node);
    const k=key(ix,iz);if(!columns.has(k))columns.set(k,[]);columns.get(k).push(node);
   }
  }
  for(const g of graph)for(const [dx,dz] of [[1,0],[0,1],[1,1],[1,-1]]){
   for(const b of columns.get(key(g.ix+dx,g.iz+dz))||[]){
    if(Math.abs(g.y-b.y)>1.05||!direct(g,b,.33))continue;
    const cost=Math.hypot(g.x-b.x,g.y-b.y,g.z-b.z);
    g.links.push([b.id,cost]);b.links.push([g.id,cost]);
   }
  }
  const gn=Math.max(1,graph.length);
  astarDist=new Float64Array(gn);
  astarParent=new Int32Array(gn);
  astarHeapId=new Int32Array(gn*4);
  astarHeapScore=new Float64Array(gn*4);
  astarHeapCost=new Float64Array(gn*4);
  buildingGraph=ignoreStacks=false;navReady=true;
  shutStacks();
 }
 // Il grafo nasce come se gli scaffali non ci fossero; poi i passi che attraversano restano
 // chiusi finché non crollano. Un mobile a terra apre davvero una strada, anche agli zombi.
 function shutStacks(){
  for(const st of stacks){
   const b=st.solid,near=graph.filter(n=>Math.abs(n.y-b.y1)<.5&&n.x>b.x1-1.3&&n.x<b.x2+1.3&&n.z>b.z1-1.3&&n.z<b.z2+1.3);
   st.nodes=near.filter(n=>!n.disabled&&!free(n.x,n.y,n.z,.33,true));
   for(const n of st.nodes)n.disabled=true;
   st.links=[];
   for(const n of near)for(const l of n.links)if(l[1]>=0&&!n.disabled&&!graph[l[0]].disabled&&!direct(n,graph[l[0]],.33)){l[1]=-l[1];st.links.push([n,l])}
  }
 }
 function openStack(st){
  if(!navReady||!st.nodes)return;
  st.nodes=st.nodes.filter(n=>{if(!free(n.x,n.y,n.z,.33,true))return true;n.disabled=false;return false});
  st.links=st.links.filter(([n,l])=>{if(!direct(n,graph[l[0]],.33))return true;l[1]=Math.abs(l[1]);return false});
 }
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 // Open leaves leave a wide body only the middle of a doorway, which the grid
 // rarely hits: lead it in and out along the axis of each door it crosses.
 function centreDoorways(from,points){
  for(const d of doors){
   const ux=Math.cos(d.leaves[0].base),uz=-Math.sin(d.leaves[0].base);
   const across=p=>(p.x-d.x)*-uz+(p.z-d.z)*ux;
   const within=p=>Math.abs(p.y-d.y)<.65&&Math.abs((p.x-d.x)*ux+(p.z-d.z)*uz)<1.1&&Math.abs(across(p))<1.3;
   const a=points.findIndex(within);if(a<0)continue;
   let b=a;while(b+1<points.length&&within(points[b+1]))b++;
   const before=a?points[a-1]:from,after=points[b+1];
   if(!after||across(before)*across(after)>=0)continue;
   const way=Math.sign(across(after)),put=[];
   for(const side of [-way,way]){
    if(side!==way&&Math.abs(across(before))<1.3)continue;
    for(const far of [1.5,1.2,.9]){
     const x=d.x-uz*side*far,z=d.z+ux*side*far,y=sample(x,z,d.y);
     if(y!==undefined&&free(x,y,z,.54,true)){put.push(point(x,y,z));break}
    }
   }
   points.splice(a,b-a+1,...put);
  }
 }
 // Whether a boss-sized body fits along a link, measured once per link.
 function tightLink(link,a,b){
  if(link[2]===undefined){
   buildingGraph=true;link[2]=!direct(a,b,.54);buildingGraph=false;
   for(const back of b.links)if(back[0]===a.id)back[2]=link[2];
  }
  return link[2];
 }
 function nearest(p){
  const ix=Math.round(p.x/stride),iz=Math.round(p.z/stride);
  let nearest=null,best=Infinity;
  for(let radius=1;radius<=4;radius++){
   for(let x=-radius;x<=radius;x++)for(let z=-radius;z<=radius;z++){
    if(radius>1&&Math.max(Math.abs(x),Math.abs(z))!==radius)continue;
    for(const n of columns.get(key(x+ix,z+iz))||[]){
     if(n.disabled)continue;
     const d=distance(n,p);
     if(d<best&&Math.abs(n.y-p.y)<1.45&&direct(p,n,.27)){best=d;nearest=n}
    }
   }if(nearest)return nearest;
  }return null;
 }
 function route(from,to,radius=.32){
  const closed=!journey&&!office&&!sectorGate.open;
  if(closed&&sectorAt(from)!==sectorAt(to))return [];
  // Sectors are numbered along the walk; anything past the last open gate is unreachable.
  const limit=journey&&!parliament?opened:Infinity;
  if(limit<Infinity&&(sectorIndex(from)>limit||sectorIndex(to)>limit))return [];
  if(direct(from,to,radius))return [point(to.x,to.y,to.z)];
  makeGraph();const first=nearest(from),last=nearest(to);if(!first||!last)return [];
  astarDist.fill(Infinity);astarDist[first.id]=0;
  astarParent.fill(-1);
  let hSize=0;
  function hPush(score,id,cost){
   if(hSize>=astarHeapId.length)return;
   let i=hSize++;
   while(i){const p=(i-1)>>1;if(astarHeapScore[p]<=score)break;astarHeapScore[i]=astarHeapScore[p];astarHeapId[i]=astarHeapId[p];astarHeapCost[i]=astarHeapCost[p];i=p}
   astarHeapScore[i]=score;astarHeapId[i]=id;astarHeapCost[i]=cost;
  }
  const broad=radius>.45;
  hPush(distance(first,last),first.id,0);
  let iters=0;
  while(hSize&&iters++<astarHeapId.length){
   const id=astarHeapId[0],cost=astarHeapCost[0];
   hSize--;
   if(hSize){
    const s=astarHeapScore[hSize],tid=astarHeapId[hSize],tc=astarHeapCost[hSize];
    let i=0;
    while(i*2+1<hSize){
     let j=i*2+1;if(j+1<hSize&&astarHeapScore[j+1]<astarHeapScore[j])j++;
     if(astarHeapScore[j]>=s)break;
     astarHeapScore[i]=astarHeapScore[j];astarHeapId[i]=astarHeapId[j];astarHeapCost[i]=astarHeapCost[j];i=j;
    }
    astarHeapScore[i]=s;astarHeapId[i]=tid;astarHeapCost[i]=tc;
   }
   if(id===last.id)break;if(cost>astarDist[id]+.00001)continue;
   const links=graph[id].links;
   for(let li=0;li<links.length;li++){
    const j=links[li][0],gap=links[li][1],nb=graph[j];
    if(nb.disabled||!(gap>=0)||(closed&&sectorAt(graph[id])!==sectorAt(nb))||limit<Infinity&&sectorIndex(nb)>limit)continue;
    // Bosses take the wide way round and squeeze through a tight one only if it is the last.
    const next=cost+gap+(broad&&tightLink(links[li],graph[id],nb)?30:0);
    if(!Number.isFinite(next)||next+.00001>=astarDist[j])continue;
    astarDist[j]=next;astarParent[j]=id;
    hPush(next+distance(nb,last),j,next);
   }
  }
  if(first!==last&&astarParent[last.id]<0)return [];
  const points=[point(to.x,to.y,to.z)];for(let j=last.id;j>=0;j=astarParent[j]){const n=graph[j];points.push(point(n.x,n.y,n.z));if(j===first.id)break}
  points.reverse();
  if(broad)centreDoorways(from,points);
  // Retain a continuous line on the stair even after smoothing; a flat point
  // on the next storey above the same XY is not a valid physically direct edge.
  const path=[];let anchor=from,i=0;
  while(i<points.length){let next=i;while(next+1<points.length&&next-i<8&&direct(anchor,points[next+1],radius))next++;
   anchor=points[next];path.push(anchor);i=next+1}
  return path;
 }
 // ---------------------------------------------------------------------------
 // Destructible surfaces. Walls and door leaves are grids of small cells. Shots
 // wear cells down; a broken cell opens a real hole for sight, bullets and, when
 // the breach is tall enough, for bodies. Unsupported fragments fall as rubble.
 const ZERO=new T.Matrix4().makeScale(0,0,0);
 const breakPlaster=new T.Color('#6a5d52'),splinter=new T.Color('#d8b27e'),metalEdge=new T.Color('#3a4347'),trimColor=new T.Color(trim);
 let breachMaterial=null,marks=null,chips=null,scorches=null;
 const markMats={},decal=new T.Object3D(),zAxis=new T.Vector3(0,0,1),nTmp=new T.Vector3(),tint=new T.Color(),white=new T.Color(1,1,1),soot=new T.Color(.13,.11,.095);
 let markSeed=73211;
 function markRandom(){return (markSeed=markSeed*16807%2147483647)/2147483647}
 function hideInstance(ref){const m=ref&&instanced[ref.k]?.get(ref.key);if(m){m.setMatrixAt(ref.index,ZERO);m.instanceMatrix.needsUpdate=true}}
 function markTexture(kind){
  const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d'),c=64,R=markRandom;
  const blob=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()};
  const crack=(from,len,width,col,squash=1)=>{
   let a=R()*Math.PI*2,r=from,x=c+Math.cos(a)*r*squash,y=c+Math.sin(a)*r;g.strokeStyle=col;g.lineWidth=width;g.beginPath();g.moveTo(x,y);
   while(r<len){r+=4+R()*6;a+=(R()-.5)*.7;x=c+Math.cos(a)*r*squash;y=c+Math.sin(a)*r;g.lineTo(x,y)}g.stroke();
  };
  if(kind==='chip'||kind==='woodchip'){
   // Exposed core along a broken edge: darker crumbs, shadows and hairline cracks.
   const wood=kind==='woodchip';
   for(let i=0;i<46;i++){
    const a=R()*Math.PI*2,r=Math.sqrt(R())*50,x=c+Math.cos(a)*r,y=c+Math.sin(a)*r,fade=1-r/58;
    if(wood){g.fillStyle='rgba('+(150+R()*60|0)+','+(105+R()*45|0)+','+(60+R()*30|0)+','+(.6+R()*.35)*fade+')';g.fillRect(x-1-R()*2,y-9-R()*16,2+R()*3.5,18+R()*34)}
    else{g.fillStyle='rgba('+(96+R()*50|0)+','+(86+R()*44|0)+','+(74+R()*40|0)+','+(.55+R()*.4)*fade+')';g.beginPath();g.moveTo(x,y);for(let k=0;k<5;k++)g.lineTo(x+(R()-.5)*16,y+(R()-.5)*16);g.fill()}
   }
   for(let i=0;i<26;i++){const a=R()*Math.PI*2,r=Math.sqrt(R())*46;blob(c+Math.cos(a)*r,c+Math.sin(a)*r,1+R()*3,wood?'rgba(36,20,10,.7)':'rgba(32,28,24,.62)')}
   for(let i=0;i<5;i++)crack(4,30+R()*26,1.2,wood?'rgba(40,22,12,.7)':'rgba(30,26,22,.6)',wood?.3:1);
  }else if(kind==='scorch'){
   // Soot: dense and broken near the blast, feathered and speckled outward.
   for(let i=0;i<260;i++){
    const a=R()*Math.PI*2,r=12+Math.pow(R(),.8)*50,rad=3+R()*11*(1-r/70);
    blob(c+Math.cos(a)*r,c+Math.sin(a)*r,rad,'rgba(16,12,9,'+(.06+R()*.2)*(1.15-r/62)+')');
   }
   const grad=g.createRadialGradient(c,c,8,c,c,60);grad.addColorStop(0,'rgba(10,8,6,.15)');grad.addColorStop(.3,'rgba(12,9,7,.55)');grad.addColorStop(1,'rgba(20,16,12,0)');
   g.fillStyle=grad;g.fillRect(0,0,128,128);
   g.globalCompositeOperation='destination-out';blob(c,c,9,'rgba(0,0,0,.85)');g.globalCompositeOperation='source-over';
  }else if(kind==='streak'){
   // A tall run of blood: a smeared source at the top, drips running to the floor.
   cv.width=64;cv.height=256;
   const col=a=>'rgba('+(78+R()*34|0)+','+(3+R()*5|0)+','+(5+R()*7|0)+','+a+')';
   const top=g.createRadialGradient(32,26,0,32,26,24);top.addColorStop(0,col(.92));top.addColorStop(.7,col(.75));top.addColorStop(1,col(0));
   g.fillStyle=top;g.fillRect(0,0,64,56);
   for(let i=0;i<7;i++){
    const x=12+R()*40,w=2+R()*6,len=70+R()*176,d=g.createLinearGradient(0,22,0,22+len);
    d.addColorStop(0,col(.85));d.addColorStop(.75,col(.6));d.addColorStop(1,col(.15));g.fillStyle=d;
    g.beginPath();g.moveTo(x-w/2,22);g.lineTo(x+w/2,22);g.lineTo(x+w*.25,22+len);g.lineTo(x-w*.25,22+len);g.fill();
    blob(x,22+len,w*.45,col(.7));
   }
   g.fillStyle=col(.35);g.fillRect(22,30,20,150);
  }else if(kind==='blood'||kind==='bloodDrop'){
   // Four different splashes in one sheet: every mark picks its own quarter
   // (markMaterial), so no two neighbours share an outline.
   const drop=kind==='bloodDrop',Q=drop?64:256;
   cv.width=cv.height=Q*2;
   for(let v=0;v<4;v++)bloodSplash(g,(v&1)*Q,(v>>1)*Q,Q,R,drop);
  }else{
   const wood=kind==='wood';
   // Impact crater: a dark bore, a shadowed bowl, chipped lip and radial cracks.
   const bowl=g.createRadialGradient(c,c,8,c,c,40);
   bowl.addColorStop(0,wood?'rgba(70,44,24,.95)':'rgba(66,58,50,.92)');bowl.addColorStop(.6,wood?'rgba(120,84,48,.6)':'rgba(120,110,98,.55)');bowl.addColorStop(1,'rgba(150,140,125,0)');
   g.fillStyle=bowl;g.fillRect(0,0,128,128);
   for(let i=0;i<(wood?30:22);i++){
    const a=R()*Math.PI*2,r=18+R()*(wood?34:26);
    g.fillStyle=wood?'rgba(232,196,142,.85)':'rgba(238,232,220,.8)';
    g.save();g.translate(c+Math.cos(a)*r*(wood?.55:1),c+Math.sin(a)*r);g.rotate(wood?(R()-.5)*.4:a);
    const w=wood?1.5+R()*2.5:3+R()*5,h=wood?8+R()*18:3+R()*5;g.fillRect(-w/2,-h/2,w,h);g.restore();
   }
   for(let i=0;i<(wood?5:8);i++)crack(16,30+R()*30,1.4,wood?'rgba(40,24,14,.75)':'rgba(34,30,26,.7)',wood?.35:1);
   const core=g.createRadialGradient(c,c,0,c,c,22);
   core.addColorStop(0,'rgba(4,3,3,1)');core.addColorStop(.7,'rgba(16,13,11,.98)');core.addColorStop(1,'rgba(40,32,26,0)');
   g.fillStyle=core;g.beginPath();g.arc(c,c,22,0,Math.PI*2);g.fill();
  }
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;resources.push(tex);return tex;
 }
 // One splash of blood: a ragged pool with thin and thick areas and a darker
 // rim, narrow rays thrown outward, and stretched droplets that follow them.
 function bloodSplash(g,ox,oy,Q,R,drop){
  const N=33,grid=new Float32Array(N*N);for(let i=0;i<grid.length;i++)grid[i]=R();
  const noise=(x,y)=>{
   const i=Math.floor(x),j=Math.floor(y),u=x-i,w=y-j,a=u*u*(3-2*u),b=w*w*(3-2*w),at=(p,q)=>grid[(q%N+N)%N*N+(p%N+N)%N];
   return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
  };
  const wave=Array.from({length:8},(_,k)=>[k+2,(.5+R()*.5)*.30/Math.pow(k+2,.55),R()*Math.PI*2]);
  const lean=R()*Math.PI*2,rays=Array.from({length:drop?3:15},()=>{
   const a=lean+(R()+R()-1)*Math.PI;return [a,.030+R()*.07,(.25+R()*R()*1.35)*(1+.5*Math.cos(a-lean))];
  });
  const TURNS=360,reach=new Float32Array(TURNS+1);
  for(let i=0;i<=TURNS;i++){
   const a=i/TURNS*Math.PI*2;let r=1+.22*Math.cos(a-lean);
   for(const [k,amp,phase] of wave)r+=amp*Math.cos(k*a+phase);
   for(const [at,width,length] of rays){const d=Math.atan2(Math.sin(a-at),Math.cos(a-at))/width;r+=length*Math.exp(-d*d)}
   reach[i]=Math.max(.35,r);
  }
  const px=g.createImageData?.(Q,Q),data=px?.data;if(!data)return;
  const c=Q/2,base=Q*(drop?.26:.195),f=9/Q*(drop?.6:1);
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
  for(let y=0;y<Q;y++)for(let x=0;x<Q;x++){
   const dx=x-c+.5,dy=y-c+.5,r=Math.hypot(dx,dy);if(r>c-2)continue;
   const t=(Math.atan2(dy,dx)/(Math.PI*2)+1)%1*TURNS,i=Math.floor(t),edge=(reach[i]*(1-t+i)+reach[i+1]*(t-i))*base;
   const fine=noise(x*f*3.1+7,y*f*3.1),broad=noise(x*f,y*f+11),d=r/edge+(fine-.5)*.34+(broad-.5)*.22;
   const body=1-smooth(.90,1.0,d);if(body<=.004)continue;
   // Where little liquid arrived the surface shows through.
   const thick=clamp(.25+1.5*broad*(1.25-d)+.35*fine,0,1),rim=smooth(.70,.90,d)*.45;
   const deep=clamp(thick*.75+rim,0,1),o=(y*Q+x)*4;
   data[o]=142-88*deep;data[o+1]=9-7*deep;data[o+2]=12-7*deep;data[o+3]=255*body*(.42+.56*Math.max(thick,rim));
  }
  g.putImageData(px,ox,oy);
  // Droplets: many tiny, few large, longer the further they flew.
  g.save();g.beginPath();g.rect(ox+1,oy+1,Q-2,Q-2);g.clip();
  for(let i=0;i<(drop?10:85);i++){
   const ray=rays[Math.floor(R()*rays.length)],a=R()<.62?ray[0]+(R()-.5)*.24:R()*Math.PI*2;
   const r=base*(1.05+Math.pow(R(),.8)*(drop?.85:1.75)),size=Math.min((c-r)*.4,Q*(.0028+.016*Math.pow(R(),3.2))*(drop?2.4:1));
   if(size<.35)continue;
   const long=1+R()*2.4*r/c;
   g.fillStyle='rgba('+(70+R()*52|0)+','+(3+R()*5|0)+','+(6+R()*6|0)+','+(.72+R()*.26)+')';
   g.beginPath();g.ellipse(ox+c+Math.cos(a)*r,oy+c+Math.sin(a)*r,size*long,size*(.75+R()*.3),a,0,Math.PI*2);g.fill();
  }
  g.restore();
 }
 function markMaterial(kind){
  if(!markMats[kind]){
   const wet=kind==='blood'||kind==='bloodDrop'||kind==='streak';
   markMats[kind]=new T.MeshStandardMaterial({map:markTexture(kind),transparent:true,depthWrite:false,roughness:wet?.29:.96,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
   if(kind==='blood'||kind==='bloodDrop'){
    // The quarter of the sheet comes from where the mark lies.
    markMats[kind].userData.sheet=true;
    markMats[kind].onBeforeCompile=shader=>{
     shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vec2 quarter=fract(sin(vec2(dot(instanceMatrix[3].xyz,vec3(12.99,78.23,37.72)),dot(instanceMatrix[3].xyz,vec3(39.35,11.14,83.16))))*437.585);
      vMapUv=vMapUv*.5+step(.5,quarter)*.5;`);
    };
    markMats[kind].customProgramCacheKey=()=>'blood-sheet';
   }
   resources.push(markMats[kind]);
  }
  return markMats[kind];
 }
 const markPlane=new T.PlaneGeometry(1,1);resources.push(markPlane);
 // A ring buffer of flat decals. Each stamp may belong to one cell of a grid
 // and disappears with it, so marks never float over a hole.
 function decalSet(kind,cap,parent){
  const mesh=new T.InstancedMesh(markPlane,qualityMaterial(markMaterial(kind)),cap);mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=2;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.setColorAt(0,white);parent.add(mesh);
  const set={mesh,cap,serial:0};
  set.owner=Array.from({length:cap},(_,i)=>({set,i,grid:null,slot:-1,cell:-1,left:-1,top:0,right:0,bottom:0}));
  return set;
 }
 const uprightX=new T.Vector3(),uprightY=new T.Vector3(),uprightM=new T.Matrix4(),worldUp=new T.Vector3(0,1,0);
 function orient(p,n,size,lift,spin=true,tall=size){
  nTmp.set(n.x,n.y,n.z).normalize();
  decal.position.set(p.x+nTmp.x*lift,p.y+nTmp.y*lift,p.z+nTmp.z*lift);
  if(spin==='upright'&&Math.abs(nTmp.y)<.95){
   // Texture +y stays world-up on a wall, so drips always run down.
   uprightX.crossVectors(worldUp,nTmp).normalize();uprightY.crossVectors(nTmp,uprightX);
   decal.quaternion.setFromRotationMatrix(uprightM.makeBasis(uprightX,uprightY,nTmp));
  }else{
   decal.quaternion.setFromUnitVectors(zAxis,nTmp);
   decal.rotateZ(typeof spin==='number'?spin:spin?markRandom()*Math.PI*2:markRandom()<.5?0:Math.PI);
  }
  decal.scale.set(size,tall,1);decal.updateMatrix();return decal.matrix;
 }
 // Intrusive slot in each surface's list. Ring-buffer recycling unlinks
 // in constant time without scanning the previous wall's marks.
 function unlinkMark(owner){
  if(!owner.grid)return;
  const list=owner.grid.decals,last=list.pop();
  if(last!==owner){last.slot=owner.slot;list[last.slot]=last}
  owner.grid=null;owner.slot=-1;
 }
 function stamp(set,p,n,size,color,grid,cell,lift=.004,spin=true,tall=size){
  const i=set.serial%set.cap,owner=set.owner[i];set.serial++;
  set.mesh.setMatrixAt(i,orient(p,n,size,lift,spin,tall));set.mesh.setColorAt(i,color);
  set.mesh.count=Math.min(set.cap,set.serial);set.mesh.instanceMatrix.needsUpdate=true;set.mesh.instanceColor.needsUpdate=true;
  if(owner.grid!==grid){
   unlinkMark(owner);
   if(grid){owner.grid=grid;owner.slot=grid.decals.length;grid.decals.push(owner)}
  }
  owner.cell=cell;owner.left=-1;
  return owner;
 }
 function forgetMarks(grid){
  for(let i=grid.decals.length-1;i>=0;i--){
   const o=grid.decals[i];
   if(grid.alive[o.cell]&&(o.left<0||intactRect(grid,o.left,o.top,o.right,o.bottom)))continue;
   o.set.mesh.setMatrixAt(o.i,ZERO);o.set.mesh.instanceMatrix.needsUpdate=true;unlinkMark(o);
  }
 }
 function addMark(p,n,size,color,grid,cell){
  if(!img)return;
  if(!marks)marks=decalSet('plaster',360,root);
  stamp(marks,p,n,size,color,grid,cell,n.y>.7?.017:.004);
 }
 // A summed-area table of missing panel cells covers the entire footprint,
 // including damage made after the mark was placed. Rebuild only on a breach.
 function intactRect(P,left,top,right,bottom){
  const h=P.holes,stride=P.cols+1,a=top*stride,b=bottom*stride;
  return h[b+right]-h[b+left]===h[a+right]-h[a+left];
 }
 let bloodSplats=null,bloodStains=null,bloodRuns=null;
 const bloodTint=new T.Color(),upN=point(0,1,0),runPoint=point(0,0,0),poolPoint=point(0,0,0);
 function bloodSets(){
  if(!img||bloodSplats)return;
  bloodSplats=decalSet('blood',600,root);bloodStains=decalSet('bloodDrop',140,root);
  bloodRuns=decalSet('streak',24,root);
  bloodSplats.mesh.name='Sangue sulle superfici';bloodStains.mesh.name='Gocce sulle superfici';
  bloodRuns.mesh.name='Colature';
 }
 function wallBlood(set,hit,p,width,height){
  const b=hit.solid,n=hit.normal;
  if(!b||b.destroyed||b.glass||hit.kind==='door'||!Number.isFinite(p.x+p.y+p.z+width+height))return false;
  const P=b.panel,along=P?P.along:b.wallAlong;
  // Only the broad faces of real walls qualify. A collision proxy, a slab
  // edge or a box representing the space between railings is not a wall.
  if(along===undefined||Math.abs(along?n.z:n.x)<.999)return false;
  const plane=along?(n.z>0?b.z2:b.z1):(n.x>0?b.x2:b.x1);
  if(Math.abs((along?p.z:p.x)-plane)>.008)return false;
  const u=along?p.x-b.x1:p.z-b.z1,v=p.y-b.y1;
  const span=along?b.x2-b.x1:b.z2-b.z1;
  const fit=Math.min(1,2*(Math.min(u,span-u)-.004)/width,2*(Math.min(v,b.y2-p.y)-.004)/height);
  if(!(fit>0))return false;
  width*=fit;height*=fit;
  if(width<.04||height<.04||overlapsOpening(p,width*.5,height*.5))return false;
  if(P){
   const left=Math.floor((u-width*.5)/P.cw),right=Math.ceil((u+width*.5)/P.cw);
   const top=Math.floor((v-height*.5)/P.ch),bottom=Math.ceil((v+height*.5)/P.ch);
   const cell=cellAt(P,u,v);
   if(!P.alive[cell]||!intactRect(P,left,top,right,bottom))return false;
   const owner=stamp(set,p,n,width,bloodTint,P,cell,.006,'upright',height);
   owner.left=left;owner.top=top;owner.right=right;owner.bottom=bottom;
  }else stamp(set,p,n,width,bloodTint,null,0,.006,'upright',height);
  return true;
 }
 // Horizontal stamps must fit their *rotated* footprint, including corners.
 // A breakable tile owns its stamps and retires them as soon as it breaks.
 function bloodSurface(p){
  for(const s of surfacesAt(p.x,p.z)){
   if(!s.steps&&Math.abs(p.y-s.y1)<.021&&onSurface(s,p.x,p.z))return s;
  }
  return null;
 }
 function floorRadius(p,b,r){
  return Math.min(r,p.x-b.x1-.002,b.x2-p.x-.002,p.z-b.z1-.002,b.z2-p.z-.002,maxMarkRadius);
 }
 function flatBlood(set,p,n,size,b,cell){
  if(!b||b.broken||cell?.isBroken)return false;
  // Safe (non-destructible) rectangles inside a core share the same grid.
  const reg=b.coreRegion;
  let r=floorRadius(p,cell||b,size/Math.SQRT2);
  if(!cell&&reg){
   const x0=reg.x1+Math.floor((p.x-reg.x1)/reg.dw)*reg.dw;
   const z0=reg.z1+Math.floor((p.z-reg.z1)/reg.dd)*reg.dd;
   r=Math.min(r,p.x-x0,x0+reg.dw-p.x,p.z-z0,z0+reg.dd-p.z);
  }
  if(!(r>.013)||overlapsOpening(p,r,.03))return false;
  stamp(set,p,n,r*Math.SQRT2,bloodTint,cell,0,n.y>.7?.018:.005,true);return true;
 }
 // Pools may span several tiles. Only re-test on changes to the floor.
 let floorRevision=0;
 function bloodPoolRadius(x,y,z,r){
  const p=poolPoint;p.x=x;p.y=y;p.z=z;
  const b=bloodSurface(p);
  if(!b)return 0;
  r=floorRadius(p,b,r);
  if(!(r>.025)||overlapsOpening(p,r,.03))return 0;
  const reg=b.coreRegion;
  if(reg?.brokenCount){
   const x0=Math.max(0,Math.floor((x-r-reg.x1)/reg.dw)),x1=Math.min(reg.nx-1,Math.floor((x+r-reg.x1)/reg.dw));
   const z0=Math.max(0,Math.floor((z-r-reg.z1)/reg.dd)),z1=Math.min(reg.nz-1,Math.floor((z+r-reg.z1)/reg.dd));
   for(let ix=x0;ix<=x1;ix++)for(let iz=z0;iz<=z1;iz++){
    const c=floorCells[reg.grid[ix*reg.nz+iz]];
    if(c?.isBroken)r=Math.min(r,Math.hypot(x-clamp(x,c.x1,c.x2),z-clamp(z,c.z1,c.z2))-.002);
   }
  }
  return Math.max(0,r);
 }
 // Clip to the actual face in the same coordinates used by bloodProbe.
 // Destructible surfaces own these slots, so breaking e.g. a pane of
 // glass retires all of its splashes through the normal forgetMarks path.
 function objectBlood(set,hit,p,width,height){
  const b=hit.solid,n=hit.normal,prop=b.prop;
  if(!b.exact||prop?.destroyed||b.panel||b.wallAlong!==undefined)return false;
  const c=b.local?b.c:1,s=b.local?b.s:0;
  const x=b.local?(p.x-b.x)*c-(p.z-b.z)*s:p.x,z=b.local?(p.x-b.x)*s+(p.z-b.z)*c:p.z;
  const dx=Math.min(x-b.x1,b.x2-x),dy=Math.min(p.y-b.y1,b.y2-p.y),dz=Math.min(z-b.z1,b.z2-z);
  const flat=Math.abs(n.y)>.99,along=Math.abs(n.x*s+n.z*c)>.99;
  if(!flat&&!along&&Math.abs(n.x*c-n.z*s)<.99)return false;
  if(Math.abs(flat?dy:along?dz:dx)>.008)return false;
  width=Math.min(width,2*(flat||along?dx:dz)-.004);
  height=Math.min(height,2*(flat?dz:dy)-.004);
  if(width<.02||height<.02||overlapsOpening(p,flat?Math.hypot(width,height)*.5:width*.5,flat?.03:height*.5))return false;
  stamp(set,p,n,width,bloodTint,prop||null,0,.004,flat?Math.atan2(s,c)*n.y:'upright',height);
  return true;
 }
 function bloodMark(hit,size,aspect=1){
  if(basins.length&&hit?.point&&hit.point.y<WATER+.01&&bleed(hit.point.x,hit.point.z,hit.point.y,.12+.35*(size||.3)))return false;
  const b=hit?.solid;
  if(!img||!b||!hit.point||!hit.normal||hit.kind==='door'||b.sectorGate||b.destroyed||b.broken)return false;
  const p=hit.point,n=hit.normal,s=Math.max(.05,size||.6);
  if(!Number.isFinite(p.x+p.y+p.z+s+aspect))return false;
  bloodTint.setRGB(1,1,1).multiplyScalar(.72+markRandom()*.28);
  const set=s<.25?bloodStains:bloodSplats;
  if(hit.kind==='slab'){
   if(Math.abs(n.y)<.999||Math.abs(p.y-(n.y>0?b.y2:b.y1))>.008)return false;
   return flatBlood(set,p,n,s,b,hit.coreCell);
  }
  const scale=Math.sqrt(clamp(aspect,.5,1.6));
  if(!b.panel&&b.wallAlong===undefined)return objectBlood(set,hit,p,s*scale,s/scale);
  return wallBlood(set,hit,p,s*scale,s/scale);
 }
 function bloodStreak(hit,width=.45,length=1.6){
  const b=hit?.solid;
  if(!img||!b||!hit.point||!hit.normal||Math.abs(hit.normal.y)>.3||b.sectorGate||b.destroyed||b.broken)return false;
  const p=hit.point;
  length=Math.min(length,(p.y-b.y1-.01)/.9,(b.y2-p.y-.01)/.1);
  if(length<.12)return false;
  runPoint.x=p.x;runPoint.y=p.y-length*.4;runPoint.z=p.z;
  bloodTint.setRGB(1,1,1).multiplyScalar(.75+markRandom()*.25);
  if(!b.panel&&b.wallAlong===undefined)return objectBlood(bloodRuns,hit,runPoint,width,length);
  return wallBlood(bloodRuns,hit,runPoint,width,length);
 }
 function bloodStain(p,size){
  if(basins.length&&p&&bleed(p.x,p.z,p.y,.10))return false;
  if(!img||!p||!Number.isFinite(p.x+p.y+p.z))return false;
  const b=bloodSurface(p);if(!b)return false;
  bloodTint.setRGB(1,1,1).multiplyScalar(.62+markRandom()*.3);
  return flatBlood(bloodStains,p,upN,size||.09,b,b.coreRegion?cellAtReg(b.coreRegion,p.x,p.z):null);
 }
 function scorch(p,n,size,grid=null,cell=0){
  if(!img||!p||!n)return;
  if(!scorches)scorches=decalSet('scorch',28,root);
  stamp(scorches,p,n,size,white,grid,cell,n.y>.7?.019:.006);
 }
 function leafSets(leaf){
  if(!leaf.marks){leaf.marks=decalSet(leaf.wood?'wood':'plaster',24,leaf.pivot);leaf.chips=decalSet(leaf.wood?'woodchip':'chip',64,leaf.pivot)}
 }
 function leafMark(leaf,local,front,size){
  if(!img)return;leafSets(leaf);
  stamp(leaf.marks,point(local.x,local.y,0),point(0,0,front),size,tint.copy(leaf.tone).lerp(white,.45),leaf,cellAt(leaf,local.x-leaf.x0,local.y-leaf.y0),.046,!leaf.wood);
 }
 const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
 // Crumbled plaster or splinters along the rim of every new opening, on both faces.
 // Each patch sits on the standing side of the edge, so none overhangs the hole.
 function edgeChips(G,dead,limit,place){
  if(!img||!dead.length)return;
  const {cols,rows,alive}=G,seen=new Set(),cand=[];
  for(const i of dead){
   const c=i%cols,r=(i-c)/cols;
   for(const [dc,dr] of DIRS){
    const nc=c+dc,nr=r+dr;if(nc<0||nr<0||nc>=cols||nr>=rows)continue;
    const j=nr*cols+nc;if(!alive[j]||seen.has(j))continue;seen.add(j);cand.push([j,dc,dr]);
   }
  }
  const step=Math.max(1,cand.length/limit);
  for(let k=0;k<cand.length;k+=step){const [j,dc,dr]=cand[Math.floor(k)];place(j,dc,dr)}
 }
 function panelChips(P,dead,limit,burnt){
  if(!chips&&img)chips=decalSet('chip',900,root);
  const t=P.thick/2,color=burnt?soot:tint.copy(P.color).lerp(white,.3);
  edgeChips(P,dead,limit,(j,dc,dr)=>{
   const c=j%P.cols,r=(j-c)/P.cols;if(r===0)return;
   const u=P.a+(c+.5+dc*.45)*P.cw,y=P.y0+(r+.5+dr*.45)*P.ch,size=P.cw*(burnt?2.6:1.9)*(.85+breakRandom()*.4);
   for(const side of [1,-1]){
    const f=P.fix+side*t;
    stamp(chips,P.along?point(u,y,f):point(f,y,u),P.along?point(0,0,side):point(side,0,0),size,color,P,j);
   }
  });
 }
 function leafChips(leaf,dead,limit){
  if(!img)return;leafSets(leaf);
  const color=tint.copy(leaf.tone).lerp(white,.25);
  edgeChips(leaf,dead,limit,(j,dc,dr)=>{
   const c=j%leaf.cols,r=(j-c)/leaf.cols,x=leaf.x0+(c+.5+dc*.45)*leaf.cw,y=leaf.y0+(r+.5+dr*.45)*leaf.ch;
   for(const side of [1,-1])stamp(leaf.chips,point(x,y,side*.0415),point(0,0,side),leaf.cw*2*(.85+breakRandom()*.4),color,leaf,j,.004,!leaf.wood);
  });
 }
 function cellAt(G,u,v){
  const c=Math.floor(u/G.cw),r=Math.floor(v/G.ch);
  return c<0||r<0||c>=G.cols||r>=G.rows?-1:r*G.cols+c;
 }
 // Wear the cells inside a disc. Cells beside an existing hole give way sooner,
 // so a sustained burst on one spot widens into a crater.
 function wound(G,u,v,radius,sure,amount,dead){
  const {cols,rows,cw,ch,alive,dmg}=G;
  const c0=Math.max(0,Math.floor((u-radius)/cw)),c1=Math.min(cols-1,Math.floor((u+radius)/cw));
  const r0=Math.max(0,Math.floor((v-radius)/ch)),r1=Math.min(rows-1,Math.floor((v+radius)/ch));
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
   const i=r*cols+c;if(!alive[i])continue;
   const d=Math.hypot((c+.5)*cw-u,(r+.5)*ch-v);if(d>radius)continue;
   let hurt;
   if(d<=sure)hurt=9;
   else{
    const f=(d-sure)/Math.max(1e-4,radius-sure);hurt=amount*(1-f*f);
    let open=0;if(c>0&&!alive[i-1])open++;if(c<cols-1&&!alive[i+1])open++;if(r>0&&!alive[i-cols])open++;if(r<rows-1&&!alive[i+cols])open++;
    hurt*=(1+.45*open)*(.78+breakRandom()*.44);
   }
   dmg[i]+=hurt;if(dmg[i]>=1){alive[i]=0;G.lost++;dead.push(i)}
  }
 }
 // Anything no longer joined to a support falls. Walls hold at floor, ceiling and
 // both ends; a door leaf hangs from its hinge column only.
 function collapse(G,dead,hingeOnly,giveUp){
  const {cols,rows,alive}=G,n=cols*rows,seen=new Uint8Array(n),stack=new Int32Array(n);let top=0;
  if(G.lost>=n*giveUp){for(let i=0;i<n;i++)if(alive[i]){alive[i]=0;G.lost++;dead.push(i)}return}
  const seed=i=>{if(alive[i]&&!seen[i]){seen[i]=1;stack[top++]=i}};
  for(let r=0;r<rows;r++){seed(r*cols);if(!hingeOnly)seed(r*cols+cols-1)}
  if(!hingeOnly)for(let c=0;c<cols;c++){seed(c);seed((rows-1)*cols+c)}
  while(top){
   const i=stack[--top],c=i%cols;
   if(c>0)seed(i-1);if(c<cols-1)seed(i+1);if(i>=cols)seed(i-cols);if(i+cols<n)seed(i+cols);
  }
  for(let i=0;i<n;i++)if(alive[i]&&!seen[i]){alive[i]=0;G.lost++;dead.push(i)}
 }
 function greedy(G,split){
  const {cols,rows,alive}=G,used=new Uint8Array(cols*rows),rects=[];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   const i=r*cols+c;if(!alive[i]||used[i])continue;
   let w=1;while(c+w<cols&&alive[i+w]&&!used[i+w])w++;
   let h=1;
   grow:while(r+h<rows&&!(r<split&&r+h>=split)){for(let q=0;q<w;q++){const j=(r+h)*cols+c+q;if(!alive[j]||used[j])break grow}h++}
   for(let y=0;y<h;y++)for(let q=0;q<w;q++)used[(r+y)*cols+c+q]=1;
   rects.push([c,r,w,h]);
  }
  return rects;
 }
 // Box strips in the grid's own frame. Faces opened by damage carry the inner colour.
 function slabGeometry(G,rects,o){
  const pos=[],nor=[],col=[],uv=[],idx=[];
  function quad(a,b,c,d,n,color,u){
   const base=pos.length/3;
   for(const p of [a,b,c,d]){pos.push(p[0],p[1],p[2]);nor.push(n[0],n[1],n[2]);col.push(color.r,color.g,color.b);const t=o.uv(p,n);uv.push(t[0],t[1])}
   idx.push(base,base+1,base+2,base,base+2,base+3);
  }
  const {cols,rows,alive}=G,X=c=>o.x0+c*G.cw,Y=r=>o.y0+r*G.ch;
  // Side faces only where the neighbouring cell is open (or at the grid edge).
  // Faces buried between two standing strips would z-fight along the seam.
  const open=(c,r)=>c<0||r<0||c>=cols||r>=rows||!alive[r*cols+c];
  function runs(n,test,emit){let s=-1;for(let i=0;i<=n;i++){const on=i<n&&test(i);if(on&&s<0)s=i;else if(!on&&s>=0){emit(s,i);s=-1}}}
  for(const [c,r,w,h] of rects){
   const x1=X(c),x2=X(c+w),y1=Y(r),y2=Y(r+h),t=o.depth(r),face=o.face(r),edge=o.edge;
   quad([x1,y1,t],[x2,y1,t],[x2,y2,t],[x1,y2,t],[0,0,1],face);
   quad([x2,y1,-t],[x1,y1,-t],[x1,y2,-t],[x2,y2,-t],[0,0,-1],face);
   const sideColor=(outside)=>outside?face:edge;
   runs(h,i=>open(c+w,r+i),(a,b)=>quad([x2,Y(r+a),t],[x2,Y(r+a),-t],[x2,Y(r+b),-t],[x2,Y(r+b),t],[1,0,0],sideColor(c+w===cols)));
   runs(h,i=>open(c-1,r+i),(a,b)=>quad([x1,Y(r+a),-t],[x1,Y(r+a),t],[x1,Y(r+b),t],[x1,Y(r+b),-t],[-1,0,0],sideColor(c===0)));
   const ledge=o.depth(r)!==o.depth(r+h);
   runs(w,i=>ledge||open(c+i,r+h),(a,b)=>quad([X(c+a),y2,t],[X(c+b),y2,t],[X(c+b),y2,-t],[X(c+a),y2,-t],[0,1,0],ledge&&!open(c+a,r+h)?face:sideColor(r+h===rows)));
   runs(w,i=>open(c+i,r-1),(a,b)=>quad([X(c+a),y1,-t],[X(c+b),y1,-t],[X(c+b),y1,t],[X(c+a),y1,t],[0,-1,0],sideColor(r===0)));
  }
  const g=new T.BufferGeometry();
  const uvAttr=new T.Float32BufferAttribute(uv,2);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('uv',uvAttr);g.setAttribute('uv1',uvAttr);
  g.setIndex(idx);g.computeBoundingSphere();return g;
 }
 function rebuildPanel(P){
  const stride=P.cols+1;
  for(let r=0;r<P.rows;r++){
   let row=0;
   for(let c=0;c<P.cols;c++){
    row+=1-P.alive[r*P.cols+c];
    const i=r*stride+c+1;P.holes[i+stride]=P.holes[i]+row;
   }
  }
  if(!P.converted){P.converted=true;if(P.bills)for(const it of P.bills)posters.remove(it);hideInstance(P.body);hideInstance(P.trim)}
  if(P.mesh){P.mesh.removeFromParent();P.mesh.geometry.dispose();P.mesh=null}
  const rects=greedy(P,1),t=P.thick/2;
  P.solid.parts=rects.map(([c,r,w,h])=>{
   const u1=P.a+c*P.cw,u2=P.a+(c+w)*P.cw,y1=P.y0+r*P.ch,y2=P.y0+(r+h)*P.ch;
   return P.along?{x1:u1,x2:u2,z1:P.fix-t,z2:P.fix+t,y1,y2}:{x1:P.fix-t,x2:P.fix+t,z1:u1,z2:u2,y1,y2};
  });
  if(!rects.length||!img)return;
  if(!breachMaterial){
   const pm=mat('plaster');
   breachMaterial=new T.MeshStandardMaterial({map:pm.map,normalMap:pm.normalMap,normalScale:pm.normalScale,
    roughnessMap:pm.roughnessMap,aoMap:pm.aoMap,aoMapIntensity:.55,vertexColors:true,roughness:.92});
   wetPlace?applyWetWallShader(breachMaterial):applyDryShader(breachMaterial,false);worldTexture(breachMaterial,[3,3.6]);
   resources.push(breachMaterial);
  }
  const face=P.color,edge=breakPlaster.clone().lerp(P.color,.25),a=P.a;
  const g=slabGeometry(P,rects,{x0:0,y0:0,depth:r=>r===0?t+.026:t,face:r=>r===0?trimColor:face,edge,
   uv:(p,n)=>n[2]?[(a+p[0])/6,p[1]/3.6]:n[0]?[p[2]*2,p[1]/3.6]:[(a+p[0])/6,p[2]*2]});
  let finish=breachMaterial;
  if(P.finish!=='plaster'){
   const key='breach_'+P.finish;
   if(!solidMat[key]){
    solidMat[key]=mat(P.finish).clone();solidMat[key].vertexColors=true;resources.push(solidMat[key]);
   }
   finish=solidMat[key];
  }
  const m=new T.Mesh(g,qualityMaterial(finish));m.receiveShadow=true;
  if(P.along)m.position.set(P.a,P.y0,P.fix);else{m.position.set(P.fix,P.y0,P.a);m.rotation.y=-Math.PI/2}
  layers[P.k].add(m);P.mesh=m;
 }
 function rebuildLeaf(leaf){
  const d=leaf.door;
  if(leaf.mesh){leaf.mesh.removeFromParent();leaf.mesh.geometry.dispose();leaf.mesh=null}
  if(leaf.broken){
   leaf.parts=[];for(const m of leaf.meshes)m.visible=false;if(leaf.marks){leaf.marks.mesh.visible=false;leaf.chips.mesh.visible=false}return;
  }
  const rects=greedy(leaf,0);
  leaf.parts=rects.map(([c,r,w,h])=>({x1:leaf.x0+c*leaf.cw,x2:leaf.x0+(c+w)*leaf.cw,y1:d.y+leaf.y0+r*leaf.ch,y2:d.y+leaf.y0+(r+h)*leaf.ch,z1:-.045,z2:.045}));
  const [slab,windowPanel,handle]=leaf.meshes;slab.visible=false;
  const lost=(x1,x2,y1,y2)=>{let n=0,k=0;for(let r=0;r<leaf.rows;r++)for(let c=0;c<leaf.cols;c++){
   const cx=leaf.x0+(c+.5)*leaf.cw,cy=leaf.y0+(r+.5)*leaf.ch;if(cx<x1||cx>x2||cy<y1||cy>y2)continue;n++;if(!leaf.alive[r*leaf.cols+c])k++}return n?k/n:0};
  const W=leaf.lw+.043;
  if(windowPanel.visible&&lost(W*.225,W*.795,1.36,1.86)>.08)windowPanel.visible=false;
  if(handle.visible&&lost(W-.28,W-.08,.98,1.1)>.14)handle.visible=false;
  if(!img||!rects.length)return;
  if(!leaf.material){
   const base=fullBySimple.get(slab.material)||slab.material;
   leaf.material=new T.MeshStandardMaterial({map:base.map,normalMap:base.normalMap,normalScale:base.normalScale,
    roughnessMap:base.roughnessMap,aoMap:base.aoMap,aoMapIntensity:base.aoMapIntensity||.5,
    vertexColors:true,roughness:base.roughness,metalness:base.metalness});
   resources.push(leaf.material);
  }
  const g=slabGeometry(leaf,rects,{x0:leaf.x0,y0:leaf.y0,depth:()=>.0415,face:()=>leaf.tone,edge:leaf.wood?splinter:metalEdge,
   uv:(p)=>[p[0]/W,p[1]/2.34]});
  const m=new T.Mesh(g,qualityMaterial(leaf.material));leaf.pivot.add(m);leaf.mesh=m;
 }
 function panelCell(P,i){
  const c=i%P.cols,r=(i-c)/P.cols,u=P.a+(c+.5)*P.cw,y=P.y0+(r+.5)*P.ch;
  return P.along?point(u,y,P.fix):point(P.fix,y,u);
 }
 const leafPoint=new T.Vector3();
 function leafCell(leaf,i){
  const c=i%leaf.cols,r=(i-c)/leaf.cols;
  leafPoint.set(leaf.x0+(c+.5)*leaf.cw,leaf.y0+(r+.5)*leaf.ch,0);leaf.pivot.localToWorld(leafPoint);
  return point(leafPoint.x,leafPoint.y,leafPoint.z);
 }
 function report(out,cells,toWorld,G,color,wood,floor){
  if(!cells.length)return;
  out.count+=cells.length;out.walls++;
  // Keep a representative sample. Every chunk still reports its true size.
  const step=Math.max(1,Math.ceil(cells.length/42));
  for(let j=0;j<cells.length;j+=step){const p=toWorld(G,cells[j]);out.cells.push({x:p.x,y:p.y,z:p.z,color:color.clone(),wood,floor,size:Math.min(G.cw,G.ch)*Math.sqrt(step)})}
 }
 function destroyProp(prop,out,origin=null,isBlast=false){
  if(!prop||prop.destroyed)return false;
  prop.destroyed=true;prop.hp=0;prop.alive[0]=0;forgetMarks(prop);
  if(prop.sill){
   const {edges,m}=prop.sill;
   edges.setMatrixAt(edges.count++,m);edges.instanceMatrix.needsUpdate=true;edges.visible=true;
  }
  for(const s of prop.solidRefs)s.destroyed=true;
  for(const ref of prop.instanceRefs)hideInstance(ref);
  if(prop.bills)for(const it of prop.bills)posters?.remove(it);
  if(prop.meshRoot){
   prop.meshRoot.visible=false;prop.meshRoot.removeFromParent();
   const index=nearbyModels.findIndex(q=>q.m===prop.meshRoot);
   if(index>=0)nearbyModels.splice(index,1);
  }
  let cx=0,cy=prop.k*H+.5,cz=0;
  if(prop.bounds&&Number.isFinite(prop.bounds.x1)){
   cx=(prop.bounds.x1+prop.bounds.x2)*.5;
   cy=(prop.bounds.y1+prop.bounds.y2)*.5;
   cz=(prop.bounds.z1+prop.bounds.z2)*.5;
  }
  const {kind,bounds:b,id,materialType,tint,satire,loose,facing}=prop;
  if(prop.leds)hideLeds(prop.leds);
  if(prop.stack)stackLost(prop);
  const count=(kind==='glass'?36:kind==='vase'?34:kind==='table'?25:16)+(isBlast?4:0);
  out.propBreaks.push({center:point(cx,cy,cz),materialType,count,origin,kind,id,tint,satire,loose,facing,bounds:b,
   width:b?b.x2-b.x1:0,height:b?b.y2-b.y1:0,depth:b?b.z2-b.z1:0});
  // Shared destruction edge, including cascades and idempotent guest replays.
  options.onPropBreak?.(out.propBreaks[out.propBreaks.length-1]);
  if(satire)satireHook?.(out.propBreaks[out.propBreaks.length-1]);
  if(prop.display)destroyProp(prop.display,out,origin,isBlast);
  return true;
 }
 // Uno scaffale perde il pezzo colpito. Quando una colonna resta senza base o mezza vuota viene giù
 // quella colonna; quando manca quasi metà del mobile crolla tutto, dal basso, in meno di un secondo.
 // Il conto lo fa solo chi ospita: al compagno arrivano gli stessi pezzi, con il loro numero.
 const falling=[];
 function stackLost(prop){
  const st=prop.stack,i=st.solid.parts.indexOf(prop.solidRefs[0]);
  if(i>=0)st.solid.parts.splice(i,1);
  if(!st.solid.parts.length)st.solid.destroyed=true;
  st.left--;
  if(prop.row===0||!st.left)openStack(st);
  if(replicating||!st.left)return;
  let fell=0;
  const drop=(p,t)=>{if(!p.destroyed&&!(p.due<=t)){if(p.due===undefined)falling.push(p);p.due=t}};
  for(const p of st.cells)if(p.destroyed)fell++;
  if(fell>=st.cells.length*.42){for(const p of st.cells)drop(p,.1+p.row*.13+(p.col*7%5)*.035);return}
  let lost=0,base=false;
  for(const p of st.cells)if(p.col===prop.col&&p.side===prop.side&&p.destroyed){lost++;if(!p.row)base=true}
  if(base||lost*2>=st.rows)for(const p of st.cells)if(p.col===prop.col&&p.side===prop.side&&p.row>prop.row)drop(p,.12+(p.row-prop.row)*.11);
 }
 // Chiamata a ogni passo da chi ospita la partita (combat.js); vuota non costa nulla.
 function stepFalls(dt,out){
  if(!falling.length)return 0;
  let n=0;
  for(let i=falling.length-1;i>=0;i--){
   const p=falling[i];
   if(p.destroyed){falling.splice(i,1);continue}
   if((p.due-=dt)>0)continue;
   falling.splice(i,1);destroyProp(p,out,null,false);n++;
  }
  return n;
 }
 function hideLeds(l){for(let i=l.from;i<l.to;i++)l.mesh.setMatrixAt(i,ZERO);l.mesh.instanceMatrix.needsUpdate=true}
 // Prop IDs are assigned in construction order, before async model loading.
 // Remote replays are idempotent and share the same collider and decal cleanup.
 // A blade or a shoulder against one prop: the same records as a shot (see shoot).
 function hitProp(id,power,at=null){
  const out=blank(),prop=destructibleProps[id-1];
  if(!prop||prop.destroyed||prop.locked||!(power>0))return out;
  prop.hp-=power;
  if(prop.hp<=0)destroyProp(prop,out,at,false);
  else if(prop.bounds){
   const b=prop.bounds,p=at||point((b.x1+b.x2)*.5,(b.y1+b.y2)*.5,(b.z1+b.z2)*.5);
   out.propBreaks.push({kind:'chip',id:prop.id,center:p,materialType:prop.materialType,tint:prop.tint,count:3,origin:p});
  }
  return out;
 }
 function breakProp(id){
  if(disposed||!Number.isInteger(id)||id<1||id>destructibleProps.length)return null;
  const prop=destructibleProps[id-1];
  if(prop.id!==id||prop.destroyed)return null;
  const out={propBreaks:[]};
  destroyProp(prop,out);
  return out.propBreaks[0];
 }
 function breakFloorCell(cell,out){
  if(!cell||cell.isBroken||cell.k===0||!cell.isDestructibleCore)return false;
  if(coopPartner)breaches.push(cell.id);
  cell.isBroken=true;cell.broken=true;cell.alive[0]=0;
  cell.fSlab.broken=true;cell.cSlab.broken=true;
  brokenCoreByStorey[cell.k]++;floorRevision++;
  if(cell.region)cell.region.brokenCount++;
  hideInstance(cell.fRef);hideInstance(cell.cRef);forgetMarks(cell);
  if(navReady){
   const ix0=Math.floor((cell.x1-.34)/stride),ix1=Math.ceil((cell.x2+.34)/stride);
   const iz0=Math.floor((cell.z1-.34)/stride),iz1=Math.ceil((cell.z2+.34)/stride);
   for(let ix=ix0;ix<=ix1;ix++)for(let iz=iz0;iz<=iz1;iz++){
    const list=columns.get(key(ix,iz));if(!list)continue;
    for(let q=0;q<list.length;q++){
     const nd=list[q];
     if(!nd.disabled&&Math.abs(nd.y-cell.y)<.4&&nd.x>=cell.x1-.33&&nd.x<=cell.x2+.33&&nd.z>=cell.z1-.33&&nd.z<=cell.z2+.33)nd.disabled=true;
    }
   }
  }
  const mx=(cell.x1+cell.x2)*.5,mz=(cell.z1+cell.z2)*.5,lowerFloor=(cell.k-1)*H;
  const col=new T.Color(cell.floorCol);
  for(let i=0;i<6;i++){
   out.cells.push({x:mx+(breakRandom()-.5)*(cell.x2-cell.x1)*.7,y:cell.y-.08,z:mz+(breakRandom()-.5)*(cell.z2-cell.z1)*.7,
    color:col,wood:cell.matType==='teak',floor:lowerFloor,size:.14+breakRandom()*.08});
  }
  out.count+=6;out.walls++;
  (out.floorBroken||(out.floorBroken=[])).push({x:mx,y:cell.y,z:mz,k:cell.k});
  // Structural cascade: destroy props standing on this floor cell (event-driven, once)
  for(const prop of destructibleProps){
   if(prop.destroyed||prop.supportRef?.kind!=='floor'||prop.supportRef.k!==cell.k)continue;
   if(prop.supportRef.cells?.includes(cell))destroyProp(prop,out,point(mx,cell.y,mz),true);
  }
  return true;
 }
 function finishPanel(P,dead,out,burnt=false){
  if(!dead.length)return;
  collapse(P,dead,false,.88);recordDamage(P);rebuildPanel(P);forgetMarks(P);panelChips(P,dead,burnt?26:dead.length>30?24:9,burnt);
  report(out,dead,panelCell,P,P.color,false,P.y0);
  // Structural cascade: destroy wall-mounted props whose backing panel cell broke
  for(const prop of destructibleProps){
   if(prop.destroyed||prop.supportRef?.kind!=='panel'||prop.supportRef.panel!==P)continue;
   const c=prop.supportRef.cell;
   if(c<0||!P.alive[c])destroyProp(prop,out,null,burnt);
  }
 }
 function finishLeaf(leaf,dead,out){
  if(!dead.length||leaf.broken)return;
  const total=leaf.cols*leaf.rows;
  collapse(leaf,dead,true,.6);recordDamage(leaf);
  if(leaf.lost>=total){
   leaf.broken=true;out.doors++;
   if(options.onPropBreak)options.onPropBreak({center:leafCell(leaf,dead[0]),materialType:leaf.wood?'wood':'metal',kind:'door'});
  }
  rebuildLeaf(leaf);
  if(!leaf.broken){forgetMarks(leaf);leafChips(leaf,dead,leaf.wood?22:14)}
  report(out,dead,leafCell,leaf,leaf.wood?splinter:leaf.tone,leaf.wood,leaf.door.y);
 }
 const blank=()=>({cells:[],count:0,walls:0,doors:0,propBreaks:[],floorBroken:[]});
 // The nearest visible surface on a ray, with its outward normal and owner.
 function probe(o,dir,range){
  const end=point(o.x+dir.x*range,o.y+dir.y*range,o.z+dir.z*range),f=firstSurface(o,end,false,true);
  if(f>=1||!lastHit)return null;
  const h=lastHit,distance=f*range,p=point(o.x+dir.x*distance,o.y+dir.y*distance,o.z+dir.z*distance);
  let n=h.kind==='flag'?chamber.presidencyFlag.normal(dir):point(-dir.x,-dir.y,-dir.z);
  if(h.axis>=0){
   const v=[0,0,0];v[h.axis]=h.side;
   if(h.kind==='door'){
    const aa=h.leaf.base+h.leaf.dir*h.door.angle,c=Math.cos(aa),s=Math.sin(aa);
    n=point(v[0]*c+v[2]*s,v[1],-v[0]*s+v[2]*c);
   }else n=point(v[0],v[1],v[2]);
  }
  return {...h,point:p,normal:n,distance};
 }
 function shoot(hit,weapon,dist=3){
  const out=blank();if(!hit)return out;
  const p=hit.point,n=hit.normal,shotgun=weapon==='shotgun',power=weapon==='ak'?.8:1;
  if(hit.kind==='flag'&&chamber){
   chamber.presidencyFlag.hit(p,weapon);
  }else if(hit.kind==='prop'&&hit.prop&&!hit.prop.destroyed){
   const dmg={pistol:24,mp5:22,ak:28,scar:45,python:68,m870:26,shotgun:95,barrett:160,m249:32,launcher:140,uzi:20,sawn:30,crossbow:90,flamer:2,minigun:28}[weapon]||25;
   if(!hit.prop.locked)hit.prop.hp-=dmg;
   if(hit.prop.hp<=0)destroyProp(hit.prop,out,p,false);
   else{
    if(hit.solid?.exact)addMark(p,n,shotgun?.17:.13,hit.solid.tint?tint.set(hit.solid.tint).lerp(white,.4):tint.setRGB(.8,.78,.75),hit.prop,0);
    if(hit.prop.kind==='table')out.propBreaks.push({kind:'chip',id:hit.prop.id,center:p,materialType:'wood',tint:hit.prop.tint,count:3,
     origin:n?point(p.x-n.x*.15,p.y-n.y*.15,p.z-n.z*.15):p});
   }
   out.color=hit.solid?.tint?new T.Color(hit.solid.tint):null;
  }else if(hit.kind==='panel'){
   const P=hit.solid.panel,u=(P.along?p.x:p.z)-P.a,v=p.y-P.y0,dead=[];
   if(shotgun){const radius=clamp(.8-.14*dist,.13,.64);wound(P,u,v,radius,dist<2.6?radius*.6:0,1.25,dead)}
   else wound(P,u,v,.16,0,.38*power,dead);
   finishPanel(P,dead,out);out.color=P.color;
   const cell=cellAt(P,u,v);if(cell>=0&&P.alive[cell])addMark(p,n,shotgun?.2:.15,tint.copy(P.color).lerp(white,.35),P,cell);
  }else if(hit.kind==='door'){
   const leaf=hit.leaf,local=leafLocal(leaf,hit.door,p),u=local.x-leaf.x0,v=p.y-hit.door.y-leaf.y0,dead=[];
   if(shotgun){const radius=clamp(.72-.12*dist,.14,.56);wound(leaf,u,v,radius,dist<2.6?radius*.6:0,1.45,dead)}
   else wound(leaf,u,v,.15,0,.55*power,dead);
   finishLeaf(leaf,dead,out);out.color=leaf.tone;out.wood=leaf.wood;
   const cell=cellAt(leaf,u,v);
   if(!leaf.broken&&cell>=0&&leaf.alive[cell])leafMark(leaf,point(local.x,p.y-hit.door.y,0),local.z>=0?1:-1,shotgun?.2:.15);
  }else if(hit.kind==='slab'&&hit.coreCell&&hit.coreCell.k>=1){
   const cell=hit.coreCell,dmg={barrett:85,shotgun:55,python:42,scar:30,ak:22,m249:24,pistol:16,mp5:15,m870:20,uzi:14,sawn:22,crossbow:35,flamer:1,minigun:22}[weapon]||18;
   cell.hp-=dmg;
   if(cell.hp<=0)breakFloorCell(cell,out);
   else addMark(p,n,shotgun?.17:.13,tint.set(cell.floorCol).lerp(white,.4),cell,0);
   out.color=new T.Color(cell.floorCol);
  }else if(hit.solid&&!hit.solid.glass&&(hit.kind==='slab'||hit.solid.exact)){
   addMark(p,n,shotgun?.17:.13,hit.solid.tint?tint.set(hit.solid.tint).lerp(new T.Color(1,1,1),.4):tint.setRGB(.8,.78,.75),null,0);
   out.color=hit.solid.tint?new T.Color(hit.solid.tint):null;
  }
  return out;
 }
 // A grenade breaches every wall, door leaf, prop, and floor core (k>=1) it can reach.
 function blast(c,power=1){
  const out=blank(),reach=2.4*power;
  chamber?.presidencyFlag.blast(c,power,clearLine);
  for(const P of panels){
   if(c.y<P.y0-reach||c.y>P.y0+P.h+reach)continue;
   const across=(P.along?c.z:c.x)-P.fix,gap=Math.max(0,Math.abs(across)-P.thick/2);
   if(gap>reach)continue;
   const u=(P.along?c.x:c.z)-P.a,len=P.b-P.a;if(u<-reach||u>len+reach)continue;
   if(gap>.06){
    const side=Math.sign(across)||1,uu=clamp(u,0,len),vv=clamp(c.y-P.y0,0,P.h),q=P.along?point(P.a+uu,P.y0+vv,P.fix+side*(P.thick/2+.05)):point(P.fix+side*(P.thick/2+.05),P.y0+vv,P.a+uu);
    if(!clearLine(c,q))continue;
   }
   const radius=(2.35*(1-gap/reach)+.2)*power,dead=[];
   wound(P,u,c.y-P.y0,radius,radius*.72,1.6,dead);finishPanel(P,dead,out,true);
  }
  for(const d of doors){
   if(Math.abs(c.y-d.y-1.1)>2.8||Math.hypot(c.x-d.x,c.z-d.z)>3.6)continue;
   for(const leaf of d.leaves){
    if(leaf.broken)continue;
    leafPoint.set(leaf.x0+leaf.lw/2,leaf.y0+leaf.lh/2,0);leaf.pivot.localToWorld(leafPoint);
    const dist=Math.hypot(c.x-leafPoint.x,c.y-leafPoint.y,c.z-leafPoint.z),dead=[];
    if(dist>3.4*power)continue;
    if(dist<1.9*power){for(let i=0;i<leaf.alive.length;i++)if(leaf.alive[i]){leaf.alive[i]=0;leaf.lost++;dead.push(i)}}
    else{const local=leafLocal(leaf,d,c),rr=(3.4*power-dist)*.9;wound(leaf,local.x-leaf.x0,c.y-d.y-leaf.y0,rr+.4,rr*.6,1.6,dead)}
    finishLeaf(leaf,dead,out);
   }
  }
  for(const prop of destructibleProps){
   if(prop.destroyed||!prop.bounds||!Number.isFinite(prop.bounds.x1))continue;
   const dx=c.x-clamp(c.x,prop.bounds.x1,prop.bounds.x2);
   const dy=c.y-clamp(c.y,prop.bounds.y1,prop.bounds.y2);
   const dz=c.z-clamp(c.z,prop.bounds.z1,prop.bounds.z2);
   const dist=Math.hypot(dx,dy,dz);
   if(dist>3.0*power)continue;
   if(!prop.locked)prop.hp-=(1-dist/(3.2*power))*145*power;
   if(prop.hp<=0)destroyProp(prop,out,c,true);
  }
  for(const cell of floorCells){
   if(cell.broken||cell.k===0||!cell.isDestructibleCore)continue;
   const dx=c.x-clamp(c.x,cell.x1,cell.x2),dz=c.z-clamp(c.z,cell.z1,cell.z2);
   const dy=Math.min(Math.abs(c.y-cell.y),Math.abs(c.y-cell.ceilY));
   if(dy>1.85*power)continue;
   const dist=Math.hypot(dx,dy,dz);
   if(dist>2.35*power)continue;
   cell.hp-=(1-dist/(2.55*power))*185*power;
   if(cell.hp<=0)breakFloorCell(cell,out);
  }
  return out;
 }
 function disposeWreck(){
  for(const P of panels)P.mesh?.geometry.dispose();
  for(const d of doors)for(const l of d.leaves){l.mesh?.geometry.dispose();l.marks?.mesh.dispose();l.chips?.mesh.dispose()}
  marks?.mesh.dispose();chips?.mesh.dispose();scorches?.mesh.dispose();bloodSplats?.mesh.dispose();bloodRuns?.mesh.dispose();bloodStains?.mesh.dispose();
 }
 function dispose(){disposed=true;disposeWreck();scene.remove(root);for(const g of layers)g.traverse(m=>{if(m.isInstancedMesh)m.dispose()});for(const r of resources)r.dispose();root.clear()}
 build();indexOpenings();flush();prepareSills();bloodSets();
 for(const p of spawns){
  if(p.y===0&&!foodSites[0].includes(p))foodSites[0].push(p);
 }
 // Only fixtures under a real ceiling light a room (open decks and the terrace have none).
 for(let i=lightSites.length-1;i>=0;i--){const L=lightSites[i];
  if(!parliament&&!slabs.some(s=>L.x>=s.x1&&L.x<=s.x2&&L.z>=s.z1&&L.z<=s.z2&&s.y1>L.y-.05&&s.y1<L.y+.5))lightSites.splice(i,1)}
 // Room lamps and screens are dimmed in the horror lighting (they glow but cast nothing).
 function setGlow(f){const m=solidMat.glow;if(m)m.color.setScalar(f)}
 const spawn=chamber?.spawn||(journey?{x:journey.spawn.x,y:floorStage*H,z:journey.spawn.z,yaw:journey.spawn.yaw}:null)||{x:0,y:0,z:bare?-3:ship?-7.5:-8,yaw:0};
 if(basins.length)spawn.y=support(spawn.x,spawn.z,spawn.y);
 update(0,[spawn]);
 // The finale ends where it began: out through the main doors.
 const exit=(journey&&chamber?.spawn?point(chamber.spawn.x,chamber.spawn.y||0,chamber.spawn.z):chamber?.exit)||(journey?point(journey.exit.x,(floorStage+(journey.exit.y||0))*H,journey.exit.z):null)||point(0,(count-1)*H,bare?60:house?18:ship?24:13);
 // Co-op sends cumulative changes. A dropped or coalesced frame must not
 // leave a solid panel, floor, closed door or lift behind on one phone.
 const grids=panels.concat(doors.flatMap(d=>d.leaves)),damage=new Map(),breaches=[],fire=[];
 const liftStates=['locked','opening','open','sealing','closing','moving'];
 const bits='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
 const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 let contact=0;
 function recordFire(p,amount,radius){
  if(fire.length>=32)fire.shift();
  fire.push([++contact,p.x,p.y,amount,radius]);
 }
 function recordDamage(g){
  if(!coopPartner)return;
  // Six cells per character, cached until the next impact on this panel.
  let s='',start=0,end=0;
  for(let i=0;i<g.alive.length;i+=6){
   let n=0;
   for(let j=0;j<6&&i+j<g.alive.length;j++)n|=(1-g.alive[i+j])<<j;
   if(!n&&!s){start++;continue}
   s+=bits[n];if(n)end=s.length;
  }
  const i=grids.indexOf(g);
  damage.set(i,[i,start,s.slice(0,end)]);
 }
 function sceneFrame(){
  const l=lift;
  return [doors.map(d=>Math.round(d.angle*1000)),[...damage.values()],breaches.slice(),fire.slice(),
   l?[activeStage,l.floor,l.top,l.to,liftStates.indexOf(l.phase),Math.round(l.surface.y1*1000),l.signal,
    +l.hostRiding,+l.partnerRiding,+l.waitingMate,Math.round(l.stops[l.floor].leaves[1].position.x*1000)]:null];
 }
 function validScene(f){
  if(!Array.isArray(f)||f.length!==5)return false;
  const [angles,holes,broken,flames,l]=f;
  if(!Array.isArray(angles)||angles.length!==doors.length||!angles.every(a=>integer(a,-1500,1500))||
   !Array.isArray(holes)||holes.length>grids.length||!Array.isArray(broken)||broken.length>floorCells.length||
   !broken.every(id=>integer(id,0,floorCells.length-1))||!Array.isArray(flames)||flames.length>(chamber?32:0))return false;
  for(const a of holes){
   if(!Array.isArray(a)||a.length!==3||!integer(a[0],0,grids.length-1))return false;
   const size=Math.ceil(grids[a[0]].alive.length/6);
   if(!integer(a[1],0,size-1)||typeof a[2]!=='string'||a[2].length>size-a[1]||!/^[0-9A-Za-z_-]+$/.test(a[2]))return false;
  }
  for(const a of flames)if(!Array.isArray(a)||a.length!==5||!a.every(Number.isFinite)||
    !integer(a[0],1,2147483647)||Math.abs(a[1])>5||a[2]<3||a[2]>10||a[3]<=0||a[3]>18||a[4]<=0||a[4]>.42)return false;
  if(!lift)return l===null;
  return Array.isArray(l)&&l.length===11&&l.every(Number.isInteger)&&l.every(v=>v>=0)&&
    l[0]<count&&l[1]<count&&l[2]<count&&l[3]<count&&l[4]<liftStates.length&&l[5]<=H*2000&&l[6]<2147483647&&
    l[7]<=1&&l[8]<=1&&l[9]<=1&&l[10]>=650&&l[10]<=1960;
 }
 function applyScene([angles,holes,broken,flames,state],fx){
  if(lift){
   const l=lift;
   activeStage=state[0];activeSpawns=spawnBanks[activeStage];
   l.floor=state[1];l.top=state[2];l.to=state[3];l.phase=liftStates[state[4]];
   l.deltaY=state[5]/1000-l.surface.y1;l.surface.y1=l.surface.y2=l.car.position.y=state[5]/1000;
   l.signal=state[6];l.hostRiding=!!state[7];l.partnerRiding=!!state[8];l.riding=l.hostRiding||l.partnerRiding;
   l.waitingMate=!!state[9];
   for(let i=0;i<count;i++){
    const stop=l.stops[i],dx=i===l.floor?state[10]/1000:.65;
    stop.leaves[0].position.x=-dx;stop.leaves[1].position.x=dx;
    stop.interlock.destroyed=i===l.floor&&l.phase==='open';
    stop.button.material.color.setHex(stop.interlock.destroyed?0x4af7c6:0xffad45);
   }
  }
  for(let i=0;i<doors.length;i++){
   const d=doors[i];d.angle=angles[i]/1000;
   for(const l of d.leaves)l.pivot.rotation.y=l.base+l.dir*d.angle;
  }
  for(const [id,x,y,amount,radius] of flames)if(id>contact){
   chamber.presidencyFlag.mark({x,y,z:12.17},amount,radius);contact=id;
  }
  let out=null;
  for(const a of holes){
   const [id,start,mask]=a,old=damage.get(id);
   if(old&&old[1]===start&&old[2]===mask)continue;
   damage.set(id,a);
   const g=grids[id],dead=[];
   for(let i=0;i<mask.length;i++){
    const n=bits.indexOf(mask[i]);if(!n)continue;
    for(let j=0;j<6;j++){
     const idx=(i+start)*6+j;
     if((n&(1<<j))&&g.alive[idx]){g.alive[idx]=0;g.lost++;dead.push(idx)}
    }
   }
   if(!dead.length)continue;
   if(!out)out=blank();
   if(g.door)finishLeaf(g,dead,out);else finishPanel(g,dead,out);
  }
  for(const id of broken)if(!floorCells[id].isBroken){
   if(!out)out=blank();
   breakFloorCell(floorCells[id],out);
  }
  if(out?.cells.length)fx.debris(out,out.cells[0]);
 }
 return {spawn,stepFalls,_stacks:stacks,bindCoopPartner,bindReplica,sceneFrame,validScene,applyScene,parliamentStage,presidencyFlag:chamber?.presidencyFlag,get spawns(){return activeSpawns},
  wet:wetPlace,journey,tasks,workAt,takeHands,showPlace,waterAt,splash,bleed,basins,completeTask,hitProp,setConvoy,get convoy(){return convoy},set onSatire(fn){satireHook=fn},get allSpawns(){return journey?spawnBanks.flat():activeSpawns},
  gateTarget:n=>crossings.find(c=>c.name===journey?.gates[n])?.target||null,
  get gatesOpen(){return journey?opened:+sectorGate.open},get crossing(){return journey?crossingPoint():null},taskPoint,
  sectorGate,openSectorGate,sectorAt,foodSites,
  floorIndexAt:nearestStorey,roofTopY,planBossDrop,breachBossFloor,
  bloodProbe,bloodDistance,bloodFloor,bloodPoolRadius,get floorRevision(){return floorRevision},
  walkableTileMask,tile,hasCeiling,isPerimeterSafe,safeZones,lift:journey?null:lift,unlockLift,liftTarget,recoverLanding,get activeStage(){return activeStage},
  akAmmoSpawns,spawnSites,canSpawnAt,stairs,doors,landmarks,exit,rooms:zones,lightSites,kind,storeys:count,setLowQuality,setGlow,bloodStreak,move,pushOut,support,footHeight,isHoleAt,update,route,prepareRoutes:makeGraph,clearLine,wavePath,rayDistance,cameraCast,room,probe,shoot,blast,breakProp,scorch,bloodMark,bloodStain,storeyHeight:H,R_PLAYER,
  _props:destructibleProps,_solids:solids,_floorCells:floorCells,_stairZones:stairZones,_doorZones:doorZones,dispose};
}
host.ArcWorld={create,receiveAsset:(id,bytes)=>encoded.set(id,bytes)};
})(typeof window==='undefined'?globalThis:window);
