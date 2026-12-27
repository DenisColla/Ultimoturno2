/* Open world (1.9.0): an imaginary Albanian city on a 400 m disc, built procedurally.
   Same contract as the worlds in worlds.js (see docs/OPEN_WORLD.md §2), plus world.open.
   Distances in metres, Y is the height of the soles, N = -Z, angles clockwise from N. */
(function(host){
'use strict';
const RADIUS=400,LIMIT=392,L2=LIMIT*LIMIT,SKY_H=12;
const CHUNK=48,CN=17,COFF=CN*CHUNK/2;            // render chunks, key geo:type:cN
const CELL=8,HN=102,HOFF=HN*CELL/2;              // collision spatial hash
const NAV=2,NN=400,NOFF=NN*NAV/2,NC=NN*NN;       // navigation grid (2 m)
const MAP_N=1024,MAP_M=.8,MAP_OFF=MAP_N*MAP_M/2; // ground texture (0.8 m per texel)
const FLOW_R=35,FLOW_W=FLOW_R*2+1;               // flow-field window: 70 m
const ASTAR_LIMIT=6000,SQ2=Math.SQRT2,D2R=Math.PI/180;
const T22=Math.tan(22.5*D2R),C22=Math.cos(22.5*D2R),S22=Math.sin(22.5*D2R);
const DISTRICTS=[
 {id:'palazzi',name:'Quartiere dei Palazzi',angle:0,landmark:'Palazzo del Governo'},
 {id:'bazar',name:'Bazar',angle:45,landmark:'Bazar Vecchio'},
 {id:'residenze',name:'Quartiere Residenziale',angle:90,landmark:'Corte dei Tigli'},
 {id:'industria',name:'Zona Industriale',angle:135,landmark:'Gru del Cantiere'},
 {id:'porto',name:'Porto',angle:180,landmark:'Porto Vecchio'},
 {id:'parco',name:'Parco del Lago',angle:225,landmark:'Lago del Parco'},
 {id:'fortezza',name:'Fortezza',angle:270,landmark:'Fortezza Vecchia'},
 {id:'stadio',name:'Stadio e Ospedale',angle:315,landmark:'Stadio Nazionale'}];
// Ground categories: colour (sRGB) and pattern code in alpha (read by the ground shader).
const CAT={out:0,asphalt:1,side:2,paving:3,grass:4,dirt:5,cobble:6,concrete:7,water:8,paint:9,pitch:10,gravel:11,pitch2:12,sand:13};
const CAT_RGBA=[[30,31,33,110],[44,46,50,255],[104,100,93,230],[132,124,110,200],[44,70,36,160],[88,72,52,110],
 [104,90,74,200],[92,93,92,230],[0,0,0,0],[196,190,166,255],[50,92,42,160],[74,70,64,110],[60,104,50,160],[118,104,80,110]];
const CAT_MINI=['#16181b','#3a3d42','#5c5953','#77705f','#29432a','#4e4030','#5c5043','#55575a','#14324a','#3a3d42','#2f5a28','#433f3a','#2f5a28','#5b5040'];
const GLSL_NOISE=`
float owHash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float owNoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
 return mix(mix(owHash(i),owHash(i+vec2(1.,0.)),u.x),mix(owHash(i+vec2(0.,1.)),owHash(i+vec2(1.,1.)),u.x),u.y);}`;
// Building faces: windows on a 3.2 m storey grid in the box's own metres, lit at random,
// darker roofs. Works on instanced unit boxes of any scale or yaw, lit (standard, lambert)
// or unlit (far impostors, MeshBasicMaterial).
function patchFacade(shader,kind){
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec4 vOwFace;varying float vOwTop,vOwSeed;')
  .replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef USE_INSTANCING
 vec3 owS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vec2 owO=instanceMatrix[3].xz;
 // Tall boxes count storeys from the ground (upper part of an enterable house).
 float owB=owS.y>2.7?instanceMatrix[3].y-owS.y*.5:0.;
#else
 vec3 owS=vec3(1.);vec2 owO=vec2(0.);float owB=0.;
#endif
 vec3 owL=position*owS;float owSide=step(.5,abs(normal.x));
 vOwFace=vec4(mix(owL.x+owS.x*.5,owL.z+owS.z*.5,owSide),owL.y+owS.y*.5+owB,mix(owS.x,owS.z,owSide),owS.y+owB);
 vOwTop=normal.y;vOwSeed=fract(sin(dot(owO,vec2(12.9898,78.233)))*43758.5453);`);
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vOwFace;varying float vOwTop,vOwSeed;')
  .replace('#include <color_fragment>',`#include <color_fragment>
 float owGlow=0.;
 if(vOwTop>.5)diffuseColor.rgb*=.42;
 else if(vOwFace.w>2.7&&vOwFace.z>2.){
  float owN=max(1.,floor(vOwFace.z/2.8)),owCu=vOwFace.x/vOwFace.z*owN,owRow=vOwFace.y/3.2;
  vec2 owC=vec2(floor(owCu),floor(owRow)),owQ=vec2(fract(owCu),fract(owRow));
  float owRows=floor((vOwFace.w-.5)/3.2),owShop=1.-step(.5,owC.y);
  if(vOwFace.w>3.1&&vOwFace.w<3.3)owRows=1.;   // ground-floor shell of an enterable house
  float owIn=step(owC.y+.5,owRows)*step(mix(.2,.08,owShop),owQ.x)*step(owQ.x,mix(.8,.92,owShop))*step(mix(.3,.08,owShop),owQ.y)*step(owQ.y,mix(.85,.78,owShop));
  float owH=fract(sin(dot(owC+vec2(vOwSeed*91.7,vOwSeed*13.1),vec2(127.1,311.7)))*43758.5453);
  float owSill=step(owC.y+.5,owRows)*step(.17,owQ.x)*step(owQ.x,.83)*step(.22,owQ.y)*step(owQ.y,.3)*(1.-owShop);
  diffuseColor.rgb*=1.+.25*owSill;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.036,.046),owIn);
  owGlow=owIn*step(mix(.8,.9,owShop),owH)*(.45+.55*fract(owH*7.31));
  float owEdge=min(vOwFace.x,vOwFace.z-vOwFace.x);
  diffuseColor.rgb*=(.76+.24*smoothstep(0.,.7,owEdge))*(.7+.3*smoothstep(0.,2.6,vOwFace.y));
 }
 ${kind==='basic'?'diffuseColor.rgb=diffuseColor.rgb*.24+vec3(1.,.64,.32)*owGlow*.85;':''}`);
 if(kind!=='basic')shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
  '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(1.,.64,.32)*owGlow*.9;');
}
// The whole city floor reads one category texture in world space: asphalt grain and
// puddles, sidewalk slabs, plaza setts, grass, dirt. Water texels are discarded.
function patchGround(shader,map,kind){
 shader.uniforms.uOwMap={value:map};
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOwW;')
  .replace('#include <begin_vertex>','#include <begin_vertex>\n vOwW=(modelMatrix*vec4(transformed,1.)).xyz;');
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uOwMap;varying vec3 vOwW;'+GLSL_NOISE)
  .replace('#include <color_fragment>',`#include <color_fragment>
 vec4 owG=texture2D(uOwMap,(vOwW.xz+${MAP_OFF.toFixed(1)})/${(MAP_OFF*2).toFixed(1)});
 if(owG.a<.03)discard;
 float owP=owG.a,owWet=0.,owN1=owNoise(vOwW.xz*.55),owN3=owNoise(vOwW.xz*9.);
 vec3 owCol=owG.rgb*(.84+.22*owN1+.1*owNoise(vOwW.xz*2.3));
 if(owP>.97){owCol*=.88+.22*owN3;owWet=smoothstep(.57,.64,owNoise(vOwW.xz*.21+3.1));}
 else if(owP>.85){vec2 t=fract(vOwW.xz*.5);owCol*=1.-.3*step(.95,max(t.x,t.y));owWet=.7*smoothstep(.6,.68,owNoise(vOwW.xz*.25));}
 else if(owP>.7){vec2 t=fract(vec2(vOwW.x*1.25+.5*step(.5,fract(vOwW.z*.625)),vOwW.z*1.25));
  owCol*=(1.-.38*step(.88,max(t.x,t.y)))*(.9+.2*owN3);owWet=.8*smoothstep(.58,.66,owNoise(vOwW.xz*.3+7.));}
 else if(owP>.5)owCol*=.68+.52*owN3;
 else owCol*=.74+.46*owN3;
 owCol*=1.-.42*owWet;
 diffuseColor.rgb*=owCol;`);
 if(kind==='standard')shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
  '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.14,owWet);');
}
// Unit prism: a triangular section in the local Y/Z plane, extruded along X (roofs, tents).
function prismGeometry(T){
 const a=[-.5,-.5,-.5],b=[-.5,-.5,.5],c=[-.5,.5,0],d=[.5,-.5,-.5],e=[.5,-.5,.5],f=[.5,.5,0],pos=[];
 for(const tri of [[a,b,c],[d,f,e],[a,e,b],[a,d,e],[a,f,d],[a,c,f],[b,f,c],[b,e,f]])for(const v of tri)pos.push(...v);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g;
}
// A flat annular sector in X/Z with the city's angle convention (x=r·sinθ, z=-r·cosθ).
function sectorRing(T,r0,r1,a0,a1,seg,y=0){
 const pos=[],idx=[];
 for(let i=0;i<=seg;i++){const t=(a0+(a1-a0)*i/seg)*D2R,s=Math.sin(t),c=-Math.cos(t);pos.push(r0*s,y,r0*c,r1*s,y,r1*c)}
 for(let i=0;i<seg;i++){const p=i*2;idx.push(p,p+1,p+3,p,p+3,p+2)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 if(g.attributes.normal.getY(0)<0){idx.reverse();g.setIndex(idx);g.computeVertexNormals()}
 return g;
}
// Seeded generators: the layout must be identical on both co-op phones (prop ids).
function rng(seed){let s=seed>>>0||1;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const clamp=(n,lo,hi)=>n<lo?lo:n>hi?hi:n;
function angleOf(x,z){let a=Math.atan2(x,-z)/D2R;if(a<0)a+=360;return a}
function districtIndex(x,z){return Math.round(angleOf(x,z)/45)%8}
// Canvas splats for the decal ring buffers (blood, bullet marks, soot).
function markCanvas(kind,seed){
 const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d');if(!g)return cv;
 const R=rng(seed),c=64,blob=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()};
 if(kind==='blood'||kind==='bloodDrop'){
  const big=kind==='blood';
  for(let i=0;i<(big?7:3);i++)blob(c+(R()-.5)*30,c+(R()-.5)*30,(big?14:6)+R()*(big?16:9),'rgba(96,6,10,.82)');
  for(let i=0;i<(big?26:12);i++){const a=R()*6.28,d=(big?22:14)+R()*(big?36:30);blob(c+Math.cos(a)*d,c+Math.sin(a)*d,1+R()*(big?5:3),'rgba(80,4,8,.78)')}
 }else if(kind==='streak'){
  const grad=g.createLinearGradient(0,0,0,128);grad.addColorStop(0,'rgba(92,6,10,.85)');grad.addColorStop(1,'rgba(70,4,8,0)');
  g.fillStyle=grad;for(let i=0;i<6;i++){const x=30+R()*68,w=3+R()*9;g.fillRect(x-w/2,4,w,70+R()*54)}
  blob(c,18,24,'rgba(96,6,10,.8)');
 }else if(kind==='scorch'){
  const grad=g.createRadialGradient(c,c,2,c,c,62);grad.addColorStop(0,'rgba(10,8,6,.92)');grad.addColorStop(.55,'rgba(18,14,10,.6)');grad.addColorStop(1,'rgba(20,16,12,0)');
  g.fillStyle=grad;g.fillRect(0,0,128,128);
 }else if(kind==='brokenGlass'){ // a shattered pane: dark hole, shards and radial cracks
  g.fillStyle='rgba(6,8,10,.9)';g.beginPath();
  for(let i=0;i<9;i++){const a=i/9*6.28+R()*.4,r=30+R()*26;i?g.lineTo(c+Math.cos(a)*r,c+Math.sin(a)*r):g.moveTo(c+Math.cos(a)*r,c+Math.sin(a)*r)}
  g.closePath();g.fill();g.strokeStyle='rgba(200,214,222,.75)';g.lineWidth=1.6;
  for(let i=0;i<12;i++){const a=R()*6.28;g.beginPath();g.moveTo(c+Math.cos(a)*20,c+Math.sin(a)*20);g.lineTo(c+Math.cos(a+(R()-.5)*.3)*62,c+Math.sin(a+(R()-.5)*.3)*62);g.stroke()}
  g.fillStyle='rgba(150,176,190,.55)';
  for(let i=0;i<7;i++){const a=R()*6.28,r=42+R()*18;g.beginPath();g.moveTo(c+Math.cos(a)*r,c+Math.sin(a)*r);g.lineTo(c+Math.cos(a+.18)*(r+14),c+Math.sin(a+.18)*(r+14));g.lineTo(c+Math.cos(a+.3)*(r-6),c+Math.sin(a+.3)*(r-6));g.fill()}
 }else if(kind==='crack'){ // blast crack in a facade panel
  g.strokeStyle='rgba(14,12,10,.85)';g.lineCap='round';
  for(let i=0;i<9;i++){let a=R()*6.28,r=4,x=c,y=c;g.lineWidth=3.2;g.beginPath();g.moveTo(x,y);
   while(r<60){r+=6+R()*8;a+=(R()-.5)*.8;x=c+Math.cos(a)*r;y=c+Math.sin(a)*r;g.lineTo(x,y);g.lineWidth=Math.max(.8,3.2-r*.05)}g.stroke()}
  const grad=g.createRadialGradient(c,c,1,c,c,22);grad.addColorStop(0,'rgba(20,18,15,.7)');grad.addColorStop(1,'rgba(30,26,22,0)');
  g.fillStyle=grad;g.fillRect(0,0,128,128);
 }else{ // bullet hole with a crumbled rim
  const grad=g.createRadialGradient(c,c,1,c,c,34);grad.addColorStop(0,'rgba(8,7,6,.95)');grad.addColorStop(.35,'rgba(40,36,32,.8)');grad.addColorStop(1,'rgba(60,55,50,0)');
  g.fillStyle=grad;g.fillRect(0,0,128,128);g.strokeStyle='rgba(20,18,16,.7)';g.lineWidth=1.4;
  for(let i=0;i<7;i++){let a=R()*6.28,r=8;g.beginPath();g.moveTo(c+Math.cos(a)*r,c+Math.sin(a)*r);
   while(r<40){r+=5+R()*6;a+=(R()-.5)*.6;g.lineTo(c+Math.cos(a)*r,c+Math.sin(a)*r)}g.stroke()}
 }
 return cv;
}
function signCanvas(title,sub){
 const cv=document.createElement('canvas');cv.width=512;cv.height=144;const g=cv.getContext('2d');if(!g)return cv;
 g.fillStyle='#16332f';g.fillRect(0,0,512,144);g.strokeStyle='#d9c98f';g.lineWidth=6;g.strokeRect(8,8,496,128);
 g.fillStyle='#f1e7bf';g.font='600 50px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(title.toUpperCase(),256,sub?58:74,470);
 if(sub){g.font='400 26px sans-serif';g.fillStyle='#c7bd94';g.fillText(sub,256,106,470)}
 return cv;
}

function create(scene,options={}){
 const T=host.THREE,img=typeof document!=='undefined';
 const root=new T.Group();root.name='openworld';scene.add(root);
 const resources=[],clock={value:0};
 let disposed=false,lowQuality=false,profileName='high',nearR=64,farR=110,coopPartner=null,replicating=false;
 // ---------------------------------------------------------------- materials
 const unit={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,12),pole:new T.CylinderGeometry(.5,.5,1,6),
  leaf:new T.IcosahedronGeometry(.5,1),cone:new T.ConeGeometry(.5,1,8),hex:new T.CylinderGeometry(.5,.5,1,6),prism:prismGeometry(T),
  ring:new T.TorusGeometry(.5,.06,4,32).rotateX(Math.PI/2)};
 resources.push(...Object.values(unit));
 const groundMap=new T.DataTexture(new Uint8Array(MAP_N*MAP_N*4),MAP_N,MAP_N);
 groundMap.colorSpace=T.SRGBColorSpace;groundMap.magFilter=T.LinearFilter;groundMap.minFilter=T.LinearMipmapLinearFilter;
 groundMap.generateMipmaps=true;groundMap.anisotropy=4;resources.push(groundMap);
 const mats={},swappable=[];
 // Each type has a full (PBR) and a light (Lambert) version, both created once.
 function material(type){
  if(mats[type])return mats[type];
  let full,low;
  const std=(o,patch)=>{const m=new T.MeshStandardMaterial(Object.assign({color:0xffffff,roughness:.9,metalness:0},o));
   const l=new T.MeshLambertMaterial({color:m.color,side:m.side,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,
    polygonOffset:m.polygonOffset,polygonOffsetFactor:m.polygonOffsetFactor,polygonOffsetUnits:m.polygonOffsetUnits,map:m.map||null});
   if(patch){m.onBeforeCompile=s=>patch(s,'standard');l.onBeforeCompile=s=>patch(s,'lambert');
    m.customProgramCacheKey=()=>'ow-'+type+'-s';l.customProgramCacheKey=()=>'ow-'+type+'-l'}
   return [m,l]};
  if(type==='facade')[full,low]=std({roughness:.86},patchFacade);
  else if(type==='far'){full=low=new T.MeshBasicMaterial({color:0xffffff});full.onBeforeCompile=s=>patchFacade(s,'basic');full.customProgramCacheKey=()=>'ow-far'}
  else if(type==='ground')[full,low]=std({roughness:.93},(s,k)=>patchGround(s,groundMap,k));
  else if(type==='metal')[full,low]=std({roughness:.58,metalness:.45});
  else if(type==='cloth')[full,low]=std({roughness:.96,side:T.DoubleSide});
  else if(type==='leaf')[full,low]=std({roughness:.95});
  else if(type==='glow'){full=low=new T.MeshBasicMaterial({color:0xffffff})}
  else if(type==='beacon'){full=low=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.9,depthWrite:false})}
  else [full,low]=std({roughness:.92});
  resources.push(full);if(low!==full)resources.push(low);
  return mats[type]={full,low};
 }
 function track(mesh,type){mesh.userData.owType=type;swappable.push(mesh);mesh.material=lowQuality?material(type).low:material(type).full;return mesh}
 const water=new T.ShaderMaterial({fog:true,uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{time:{value:0}}]),
  vertexShader:`varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
  fragmentShader:`uniform float time;varying vec3 vW;\n#include <common>\n#include <fog_pars_fragment>\nvoid main(){
   float c=sin(vW.x*.9+time*1.3+sin(vW.z*.7))+sin(vW.z*1.3-time*1.1+.5*sin(vW.x*.6))+.5*sin((vW.x+vW.z)*2.1+time*2.);
   vec3 col=vec3(.012,.036,.056)+vec3(.2,.29,.36)*smoothstep(1.5,2.2,c)*.55;
   gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}`});
 water.uniforms.time=clock;resources.push(water);
 // ---------------------------------------------------------------- render chunks
 const chunks=new Array(CN*CN),allChunks=[];
 const _m=new T.Matrix4(),_q=new T.Quaternion(),_e=new T.Euler(0,0,0,'YXZ'),_p=new T.Vector3(),_s=new T.Vector3(),_c=new T.Color();
 // activeProp / activeStruct collect the instances and solids of a prop or a structure;
 // forceChunk keeps every piece of a building in its own chunk (same batches, no new draws).
 let activeProp=null,activeStruct=null,forceChunk=null;
 function chunkAt(x,z){
  const cx=clamp(Math.floor((x+COFF)/CHUNK),0,CN-1),cz=clamp(Math.floor((z+COFF)/CHUNK),0,CN-1),i=cz*CN+cx;
  let c=chunks[i];
  if(!c){
   c=chunks[i]={i,x:-COFF+(cx+.5)*CHUNK,z:-COFF+(cz+.5)*CHUNK,group:new T.Group(),all:new T.Group(),near:new T.Group(),far:new T.Group(),batches:new Map()};
   c.group.name='Isolato '+i;c.group.add(c.all,c.near,c.far);root.add(c.group);allChunks.push(c);
  }
  return c;
 }
 // Accumulate one instance. Plain number arrays until flush(): no Matrix4 per instance.
 function put(geo,type,lod,col,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0){
  const c=forceChunk||chunkAt(x,z),key=geo+':'+type+':c'+c.i+lod;
  let b=c.batches.get(key);
  if(!b)c.batches.set(key,b={geo,type,lod,m:[],col:[],mesh:null,chunk:c});
  _e.set(rx,ry,rz);_q.setFromEuler(_e);_m.compose(_p.set(x,y,z),_q,_s.set(sx,sy,sz));
  const e=_m.elements;for(let i=0;i<16;i++)b.m.push(e[i]);
  _c.setHex(col);b.col.push(_c.r,_c.g,_c.b);
  const ref={b,i:b.col.length/3-1};
  if(activeProp)activeProp.instanceRefs.push(ref);
  if(activeStruct)activeStruct.refs.push(ref);
  return ref;
 }
 // An instance shown only later (stump, rubble): written with its true matrix so the
 // batch bounding sphere stays right, hidden just after flush() (matrix kept in `stash`).
 const lateHide=[];let stash=null;
 function putHidden(geo,type,lod,col,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0){
  const ap=activeProp,as=activeStruct;activeProp=activeStruct=null;
  const ref=put(geo,type,lod,col,x,y,z,sx,sy,sz,ry,rx,rz);
  activeProp=ap;activeStruct=as;lateHide.push(ref);return ref;
 }
 function hideLate(){
  stash=new Float32Array(lateHide.length*16);
  for(let k=0;k<lateHide.length;k++){const r=lateHide[k],a=r.b.mesh.instanceMatrix.array;r.s=k;
   for(let i=0;i<16;i++)stash[k*16+i]=a[r.i*16+i];a.fill(0,r.i*16,r.i*16+16);r.b.mesh.instanceMatrix.needsUpdate=true}
 }
 function showRef(ref){const m=ref.b.mesh;if(!m||ref.s===undefined)return;const a=m.instanceMatrix.array;for(let i=0;i<16;i++)a[ref.i*16+i]=stash[ref.s*16+i];m.instanceMatrix.needsUpdate=true}
 // Scales the colour of one instance (damage stages), before or after flush().
 function tintRef(ref,f){
  const m=ref.b.mesh;
  if(m){const a=m.instanceColor.array;a[ref.i*3]*=f;a[ref.i*3+1]*=f;a[ref.i*3+2]*=f;m.instanceColor.needsUpdate=true}
  else if(ref.b.col){const a=ref.b.col;a[ref.i*3]*=f;a[ref.i*3+1]*=f;a[ref.i*3+2]*=f}
 }
 // Rewrites the matrix of an instance that is not flushed yet (enterable houses, at build).
 function reshapeRef(ref,x,y,z,sx,sy,sz,ry){
  _e.set(0,ry,0);_q.setFromEuler(_e);_m.compose(_p.set(x,y,z),_q,_s.set(sx,sy,sz));
  const e=_m.elements;for(let i=0;i<16;i++)ref.b.m[ref.i*16+i]=e[i];
 }
 function flush(){
  for(const c of allChunks)for(const b of c.batches.values()){
   const n=b.col.length/3,m=new T.InstancedMesh(unit[b.geo],material(b.type).full,n);
   m.instanceMatrix.array.set(b.m);m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(b.col),3);
   m.computeBoundingSphere();m.receiveShadow=true;m.castShadow=false;m.name=b.geo+':'+b.type;
   (b.lod==='near'?c.near:b.lod==='far'?c.far:c.all).add(track(m,b.type));b.mesh=m;b.m=b.col=null;
  }
 }
 function hideRef(ref){const m=ref.b.mesh;if(!m)return;m.instanceMatrix.array.fill(0,ref.i*16,ref.i*16+16);m.instanceMatrix.needsUpdate=true}
 // ---------------------------------------------------------------- collision: oriented boxes in an 8 m hash
 const solids=[],hash=new Array(HN*HN),surfHash=new Array(HN*HN),surfaces=[],footprints=[];
 const hcell=v=>clamp(Math.floor((v+HOFF)/CELL),0,HN-1);
 function index(grid,o,x1,x2,z1,z2){
  for(let j=hcell(z1);j<=hcell(z2);j++)for(let i=hcell(x1);i<=hcell(x2);i++)(grid[j*HN+i]??=[]).push(o);
 }
 // A solid is an OBB: centre, half sizes along its local x/z, yaw about Y (THREE convention).
 function solid(x,z,y1,y2,sx,sz,yaw=0,tint=0x777777){
  const c=Math.cos(yaw),s=Math.sin(yaw),hx=sx/2,hz=sz/2,ex=Math.abs(c)*hx+Math.abs(s)*hz,ez=Math.abs(s)*hx+Math.abs(c)*hz;
  const o={x1:x-ex,x2:x+ex,z1:z-ez,z2:z+ez,y1,y2,cx:x,cz:z,c,s,hx,hz,exact:true,tint,prop:null,destroyed:false,seen:0,nav:true};
  solids.push(o);index(hash,o,o.x1,o.x2,o.z1,o.z2);
  if(activeProp){activeProp.solidRefs.push(o);o.prop=activeProp}
  else if(activeStruct){activeStruct.solids.push(o);o.structure=activeStruct}
  return o;
 }
 // Walkable raised surfaces (quays, wall walks, ramps) and voids (water). Height runs
 // linearly from y1 to y2 along the local x axis; `steps` quantises it for the feet.
 function surface(x,z,sx,sz,yaw,y1,y2=y1,opts={}){
  const c=Math.cos(yaw),s=Math.sin(yaw),hu=sx/2,hv=sz/2,ex=Math.abs(c)*hu+Math.abs(s)*hv,ez=Math.abs(s)*hu+Math.abs(c)*hv;
  const o=Object.assign({cx:x,cz:z,c,s,hu,hv,y1,y2,hideGround:false,void:false,steps:0,circle:false},opts);
  surfaces.push(o);index(surfHash,o,x-ex,x+ex,z-ez,z+ez);return o;
 }
 function voidCircle(x,z,r){const o={cx:x,cz:z,r2:r*r,circle:true,void:true};surfaces.push(o);index(surfHash,o,x-r,x+r,z-r,z+r);return o}
 function hy(s,lu){return s.y1+(s.y2-s.y1)*clamp((lu+s.hu)/(2*s.hu),0,1)}
 function stepY(s,lu){const t=clamp(Math.ceil(clamp((lu+s.hu)/(2*s.hu),0,1)*s.steps-1e-6),0,s.steps);return s.y1+(s.y2-s.y1)*t/s.steps}
 // Nearest walkable height to `near` at (x,z): ground (y=0) inside the disc unless water
 // or a ramp hides it, plus any raised surface. Undefined means no floor at all.
 function sample(x,z,near,stepped=false){
  let best,dist=Infinity,ground=x*x+z*z<=RADIUS*RADIUS;
  const list=surfHash[hcell(z)*HN+hcell(x)];
  if(list)for(let i=0;i<list.length;i++){
   const s=list[i],dx=x-s.cx,dz=z-s.cz;
   if(s.circle){if(dx*dx+dz*dz<s.r2)ground=false;continue}
   const lu=s.c*dx-s.s*dz,lv=s.s*dx+s.c*dz;
   if(lu<-s.hu-1e-4||lu>s.hu+1e-4||lv<-s.hv-1e-4||lv>s.hv+1e-4)continue;
   if(s.void){ground=false;continue}
   if(s.hideGround)ground=false;
   const y=hy(s,lu),d=Math.abs(near-y);
   if(d<dist){dist=d;best=stepped&&s.steps?stepY(s,lu):y}
  }
  if(ground&&Math.abs(near)<dist)best=0;
  return best;
 }
 function support(x,z,y=0){return sample(x,z,y)??y}
 function footHeight(x,z,y=0){return sample(x,z,y,true)??y}
 // Highest floor at or below y+.24 (fragments fall through water and off quays).
 function bloodFloor(x,z,y){
  let floor=-Infinity,ground=x*x+z*z<=RADIUS*RADIUS;
  const list=surfHash[hcell(z)*HN+hcell(x)];
  if(list)for(const s of list){
   const dx=x-s.cx,dz=z-s.cz;
   if(s.circle){if(dx*dx+dz*dz<s.r2)ground=false;continue}
   const lu=s.c*dx-s.s*dz,lv=s.s*dx+s.c*dz;
   if(lu<-s.hu||lu>s.hu||lv<-s.hv||lv>s.hv)continue;
   if(s.void){ground=false;continue}
   if(s.hideGround)ground=false;
   const h=s.steps?stepY(s,lu):hy(s,lu);
   if(h<=y+.24&&h>floor)floor=h;
  }
  if(ground&&0<=y+.24&&floor<0)floor=0;
  return floor;
 }
 function topHeight(x,z){
  let top,ground=x*x+z*z<=RADIUS*RADIUS;
  const list=surfHash[hcell(z)*HN+hcell(x)];
  if(list)for(const s of list){
   const dx=x-s.cx,dz=z-s.cz;
   if(s.circle){if(dx*dx+dz*dz<s.r2)ground=false;continue}
   const lu=s.c*dx-s.s*dz,lv=s.s*dx+s.c*dz;
   if(lu<-s.hu||lu>s.hu||lv<-s.hv||lv>s.hv)continue;
   if(s.void){ground=false;continue}
   if(s.hideGround)ground=false;
   const h=hy(s,lu);if(top===undefined||h>top)top=h;
  }
  if(ground&&top===undefined)top=0;
  return top;
 }
 function solidBlocks(o,x,y,z,r,height){
  if(o.destroyed||o.propOnlyRay||o.noWalk||o.y1>=y+height||o.y2<=y+.06||x+r<=o.x1||x-r>=o.x2||z+r<=o.z1||z-r>=o.z2)return false;
  const dx=x-o.cx,dz=z-o.cz,lu=o.c*dx-o.s*dz,lv=o.s*dx+o.c*dz;
  const ox=lu-clamp(lu,-o.hx,o.hx),oz=lv-clamp(lv,-o.hz,o.hz);
  return ox*ox+oz*oz<r*r-1e-6;
 }
 function freeSolids(x,y,z,r,height=1.66){
  const i0=hcell(x-r),i1=hcell(x+r),j0=hcell(z-r),j1=hcell(z+r);
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const list=hash[j*HN+i];if(!list)continue;
   for(let n=0;n<list.length;n++)if(solidBlocks(list[n],x,y,z,r,height))return false;
  }
  return true;
 }
 function free(x,y,z,r,height=1.66){
  const lim=Math.max(.37,r*1.22);
  let el=sample(x+r,z,y);if(el===undefined||Math.abs(el-y)>lim)return false;
  el=sample(x-r,z,y);if(el===undefined||Math.abs(el-y)>lim)return false;
  el=sample(x,z+r,y);if(el===undefined||Math.abs(el-y)>lim)return false;
  el=sample(x,z-r,y);if(el===undefined||Math.abs(el-y)>lim)return false;
  return freeSolids(x,y,z,r,height);
 }
 // ---------------------------------------------------------------- destructible props
 const props=[];
 function prop(kind,hp,materialType,tint,navBlock,fn){
  const p={id:props.length+1,k:0,kind,hp,maxHp:hp,materialType,tint,navBlock,instanceRefs:[],solidRefs:[],meshRoot:null,
   decals:[],alive:[1],bounds:{x1:Infinity,x2:-Infinity,y1:Infinity,y2:-Infinity,z1:Infinity,z2:-Infinity},destroyed:false};
  activeProp=p;try{fn(p)}finally{activeProp=null}
  for(const s of p.solidRefs){const b=p.bounds;
   b.x1=Math.min(b.x1,s.x1);b.x2=Math.max(b.x2,s.x2);b.y1=Math.min(b.y1,s.y1);b.y2=Math.max(b.y2,s.y2);b.z1=Math.min(b.z1,s.z1);b.z2=Math.max(b.z2,s.z2);
   s.nav=navBlock;
  }
  if(!p.solidRefs.length)p.bounds=null;
  props.push(p);return p;
 }
 // ---------------------------------------------------------------- ground categories (texture + minimap)
 const cat=new Uint8Array(MAP_N*MAP_N).fill(CAT.asphalt);
 const texel=v=>(v+MAP_OFF)/MAP_M-.5;
 function paintRows(z1,z2,fn){
  for(let j=Math.max(0,Math.ceil(texel(z1)));j<=Math.min(MAP_N-1,Math.floor(texel(z2)));j++)fn(j,-MAP_OFF+(j+.5)*MAP_M);
 }
 function fillSpan(j,x1,x2,code,a0,a1){
  const i0=Math.max(0,Math.ceil(texel(x1))),i1=Math.min(MAP_N-1,Math.floor(texel(x2)));if(i1<i0)return;
  if(a0===undefined){cat.fill(code,j*MAP_N+i0,j*MAP_N+i1+1);return}
  const z=-MAP_OFF+(j+.5)*MAP_M;
  for(let i=i0;i<=i1;i++)if(inSector(angleOf(-MAP_OFF+(i+.5)*MAP_M,z),a0,a1))cat[j*MAP_N+i]=code;
 }
 function inSector(a,a0,a1){a=((a-a0)%360+360)%360;return a<=((a1-a0)%360+360)%360||a1-a0>=360}
 function paintAnnulus(r0,r1,code,a0,a1){
  paintRows(-r1,r1,(j,z)=>{
   const o=Math.sqrt(Math.max(0,r1*r1-z*z));
   if(r0<=Math.abs(z))fillSpan(j,-o,o,code,a0,a1);
   else{const i=Math.sqrt(r0*r0-z*z);fillSpan(j,-o,-i,code,a0,a1);fillSpan(j,i,o,code,a0,a1)}
  });
 }
 function paintDisc(x,z,r,code){paintRows(z-r,z+r,(j,zz)=>{const o=Math.sqrt(Math.max(0,r*r-(zz-z)**2));fillSpan(j,x-o,x+o,code)})}
 function paintBox(x,z,sx,sz,yaw,code){
  const c=Math.cos(yaw),s=Math.sin(yaw),hx=sx/2,hz=sz/2,ex=Math.abs(c)*hx+Math.abs(s)*hz,ez=Math.abs(s)*hx+Math.abs(c)*hz;
  if(Math.abs(s)<1e-6||Math.abs(c)<1e-6){paintRows(z-ez,z+ez,j=>fillSpan(j,x-ex,x+ex,code));return}
  paintRows(z-ez,z+ez,(j,zz)=>{
   const i0=Math.max(0,Math.ceil(texel(x-ex))),i1=Math.min(MAP_N-1,Math.floor(texel(x+ex)));
   for(let i=i0;i<=i1;i++){const dx=-MAP_OFF+(i+.5)*MAP_M-x,dz=zz-z,lu=c*dx-s*dz,lv=s*dx+c*dz;
    if(lu>=-hx&&lu<=hx&&lv>=-hz&&lv<=hz)cat[j*MAP_N+i]=code}
  });
 }
 // ---------------------------------------------------------------- local district frames
 // u runs outward along the district axis, v to its right (clockwise). Local boxes are
 // given as (u,v) centre and sizes along u/v; THREE yaw -θ puts local x along v.
 function frame(deg){
  const t=deg*D2R,dx=Math.sin(t),dz=-Math.cos(t),qx=Math.cos(t),qz=Math.sin(t);
  return {deg,yaw:-t,dx,dz,qx,qz,x:(u,v)=>u*dx+v*qx,z:(u,v)=>u*dz+v*qz,u:(x,z)=>x*dx+z*dz,v:(x,z)=>x*qx+z*qz};
 }
 const frames=DISTRICTS.map(d=>frame(d.angle));
 const lput=(F,geo,type,lod,col,u,v,y,su,h,sv,yaw=0,rx=0,rz=0)=>put(geo,type,lod,col,F.x(u,v),y,F.z(u,v),sv,h,su,F.yaw+yaw,rx,rz);
 const lsolid=(F,u,v,y1,y2,su,sv)=>solid(F.x(u,v),F.z(u,v),y1,y2,sv,su,F.yaw);
 const lpaint=(F,u,v,su,sv,code)=>paintBox(F.x(u,v),F.z(u,v),sv,su,F.yaw,code);
 const reserved=DISTRICTS.map(()=>[]);
 function inWedge(u,v,m){return Math.abs(v)*C22-u*S22<=-m}
 function okPt(k,u,v){
  const r=Math.hypot(u,v);
  if(r<78||r>374||(r>220&&r<248)||!inWedge(u,v,10.5))return false;
  for(const z of reserved[k])if(u>z.u1&&u<z.u2&&v>z.v1&&v<z.v2)return false;
  return true;
 }
 function okRect(k,u,v,su,sv){
  const a=su/2,b=sv/2;
  for(const [du,dv] of [[-a,-b],[-a,b],[a,-b],[a,b],[0,0],[-a,0],[a,0],[0,-b],[0,b]])if(!okPt(k,u+du,v+dv))return false;
  return true;
 }
 const lightSites=[],landmarks=[],spawns=[],supply=[],akAmmo=[],seals=[];
 const roomName=(x,z)=>{const r2=x*x+z*z;return r2<45*45?'Piazza Grande':r2<76*76?"Viale dell'Anello":DISTRICTS[districtIndex(x,z)].name};
 // ---------------------------------------------------------------- street furniture
 // Every piece of street furniture is a destructible prop (2.0): ids are stable on both phones.
 function tree(x,z,s=1,col=0x2f5b2a){
  return prop('tree',60,'wood',0x4a3828,true,p=>{
   put('cyl','matte','all',0x4a3828,x,1.3*s,z,.34*s,2.6*s,.34*s);
   put('leaf','leaf','all',col,x,3.5*s,z,3.4*s,2.7*s,3.4*s,x*.7);
   put('leaf','leaf','all',col+0x060a04,x+.6*s,4.5*s,z-.4*s,2.2*s,1.9*s,2.2*s,z*.3);
   solid(x,z,0,2.6*s,.42*s,.42*s,0,0x4a3828).tree=true;
   p.showRefs=[putHidden('cyl','matte','all',0x3a2a1c,x,.22*s,z,.44*s,.44*s,.44*s,x)];   // the stump left behind
  });
 }
 function lamp(x,z,ax,az,y=0){
  const yaw=Math.atan2(ax,az),hx=x+ax*.9,hz=z+az*.9;
  return prop('lamp',50,'metal',0x2b3033,true,p=>{
   put('pole','metal','near',0x2b3033,x,y+2.9,z,.17,5.8,.17);
   put('box','metal','near',0x2b3033,x+ax*.5,y+5.78,z+az*.5,.09,.09,1.1,yaw);
   put('box','glow','all',0xffd7a0,hx,y+5.62,hz,.34,.12,.56,yaw);
   solid(x,z,y,y+5.8,.26,.26,0,0x2b3033).pole=true;
   p.light={k:0,x:hx,y:y+5.5,z:hz,room:roomName(x,z),index:-1,dead:false};lightSites.push(p.light);
  });
 }
 function bench(x,z,yaw){
  return prop('bench',40,'wood',0x5d4630,true,()=>{
   put('box','matte','near',0x5d4630,x,.45,z,1.8,.08,.5,yaw);put('box','matte','near',0x5d4630,x+Math.sin(yaw)*-.22,.78,z+Math.cos(yaw)*-.22,1.8,.42,.07,yaw);
   put('box','metal','near',0x262a2c,x,.22,z,1.6,.44,.42,yaw);solid(x,z,0,.95,1.8,.52,yaw,0x5d4630);
  });
 }
 // A 2.4 m fence run along (dx,dz): two posts and two rails, same batches as the trunks
 // (wood) or the lamp poles (metal). Never more than FENCE_MAX in the city.
 const FENCE_MAX=320;let fences=0;
 function fence(x,z,dx,dz,metal,y=0){
  if(fences>=FENCE_MAX)return null;fences++;
  const yaw=Math.atan2(-dz,dx),geo=metal?'pole':'cyl',type=metal?'metal':'matte',lod=metal?'near':'all',col=metal?0x3b4246:0x6a4e32;
  return prop('fence',25,metal?'metal':'wood',col,true,()=>{
   for(const t of [-1.12,1.12])put(geo,type,lod,col,x+dx*t,y+.55,z+dz*t,.1,1.1,.1);
   for(const h of [.42,.9])put(geo,type,lod,col,x,y+h,z,.07,2.4,.07,yaw,0,Math.PI/2);
   solid(x,z,y,y+1.1,2.4,.12,yaw,col);
  });
 }
 const local=(x,z,yaw,lx,lz)=>[x+lx*Math.cos(yaw)+lz*Math.sin(yaw),z-lx*Math.sin(yaw)+lz*Math.cos(yaw)];
 function car(x,z,yaw,col,y=0){
  return prop('car',240,'metal',col,true,()=>{
   put('box','metal','near',col,x,y+.62,z,1.8,.62,4.2,yaw);
   const [cx,cz]=local(x,z,yaw,0,-.25);
   put('box','matte','near',0x1a2026,cx,y+1.17,cz,1.62,.5,2.2,yaw);
   put('box','metal','near',col,cx,y+1.44,cz,1.5,.05,2.0,yaw);
   for(const [lx,lz] of [[-.86,1.3],[.86,1.3],[-.86,-1.32],[.86,-1.32]]){const [wx,wz]=local(x,z,yaw,lx,lz);put('cyl','matte','near',0x141414,wx,y+.33,wz,.66,.24,.66,yaw,0,Math.PI/2)}
   solid(x,z,y,y+1.5,1.9,4.3,yaw,col);
  });
 }
 function barrel(x,z,col,y=0){
  return prop('barrel',45,'metal',col,false,()=>{
   put('cyl','metal','near',col,x,y+.45,z,.6,.9,.6);put('cyl','metal','near',0x2a2622,x,y+.62,z,.62,.05,.62);put('cyl','metal','near',0x2a2622,x,y+.28,z,.62,.05,.62);
   solid(x,z,y,y+.9,.58,.58,0,col);
  });
 }
 function crate(x,z,s,yaw,y=0,col=0x8a6a42){
  return prop('crate',35,'wood',col,false,()=>{
   put('box','matte','near',col,x,y+s/2,z,s,s,s,yaw);put('box','matte','near',col-0x1a1410,x,y+s/2,z,s*1.02,s*.16,s*1.02,yaw);
   solid(x,z,y,y+s,s,s,yaw,col);
  });
 }
 function dumpster(x,z,yaw){
  return prop('dumpster',160,'metal',0x2f5a3c,true,()=>{
   put('box','metal','near',0x2f5a3c,x,.55,z,1.9,1.0,1.1,yaw);put('box','metal','near',0x23402c,x,1.08,z,1.96,.08,1.16,yaw,.12);
   solid(x,z,0,1.15,1.95,1.15,yaw,0x2f5a3c);
  });
 }
 function stall(x,z,yaw,col){
  return prop('stall',70,'fabric',col,true,()=>{
   put('box','matte','near',0x7a5a3a,x,.5,z,2.6,1.0,1.0,yaw);
   for(const [lx,lz] of [[-1.25,-.45],[1.25,-.45],[-1.25,.45],[1.25,.45]]){const [px,pz]=local(x,z,yaw,lx,lz);put('pole','matte','near',0x4a3828,px,1.1,pz,.07,2.2,.07)}
   put('prism','cloth','near',col,x,2.5,z,2.9,.7,1.8,yaw);
   for(let i=0;i<3;i++){const [gx,gz]=local(x,z,yaw,-.8+i*.8,.1);put('box','matte','near',[0xb8402e,0xd9a53a,0x6e8a3a][i],gx,1.12,gz,.6,.24,.5,yaw)}
   solid(x,z,0,1.25,2.6,1.05,yaw,0x7a5a3a);
  });
 }
 function cart(x,z,yaw){
  return prop('cart',50,'wood',0x7d5e3a,false,()=>{
   put('box','matte','near',0x7d5e3a,x,.72,z,1.0,.45,1.7,yaw);
   for(const lx of [-.56,.56]){const [wx,wz]=local(x,z,yaw,lx,0);put('cyl','matte','near',0x3a2c1e,wx,.42,wz,.84,.1,.84,yaw,0,Math.PI/2)}
   solid(x,z,0,1.0,1.1,1.7,yaw,0x7d5e3a);
  });
 }
 function container(x,z,yaw,col,y=0,lod='all'){
  return prop('container',400,'metal',col,true,()=>{
   put('box','metal',lod,col,x,y+1.3,z,2.44,2.6,6.06,yaw);put('box','metal','near',col-0x101010,x,y+2.62,z,2.5,.06,6.1,yaw);
   solid(x,z,y,y+2.6,2.44,6.06,yaw,col);
  });
 }
 // Cylinders collide as the union of two boxes (an octagon).
 function round(x,z,y1,y2,d){solid(x,z,y1,y2,d*.83,d*.83,0);solid(x,z,y1,y2,d*.83,d*.83,Math.PI/4)}
 function sign(x,y,z,yaw,title,sub){
  if(!img)return;
  const tex=new T.CanvasTexture(signCanvas(title,sub));tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.LinearFilter;
  const m=new T.MeshBasicMaterial({map:tex}),g=new T.PlaneGeometry(4.2,4.2*144/512),mesh=new T.Mesh(g,m);
  mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.name='Insegna '+title;chunkAt(x,z).near.add(mesh);resources.push(tex,m,g);
  if(activeProp)activeProp.meshRoot=mesh;
 }
 function signPost(x,z,yaw,title,sub){
  return prop('signPost',30,'metal',0x2b3033,false,()=>{
   put('pole','metal','near',0x2b3033,x-Math.cos(yaw)*1.9,1.4,z+Math.sin(yaw)*1.9,.1,2.8,.1);
   put('pole','metal','near',0x2b3033,x+Math.cos(yaw)*1.9,1.4,z-Math.sin(yaw)*1.9,.1,2.8,.1);
   sign(x,2.55,z,yaw,title,sub);
   solid(x,z,0,3.2,4.3,.2,yaw).propOnlyRay=true;
  });
 }
 function landmark(k,x,z,y=0){
  const d=DISTRICTS[k],p={id:d.id,name:d.landmark,label:d.landmark,district:d.name,x,y,z};
  landmarks.push(p);spawns.push(p);return p;
 }
 // ---------------------------------------------------------------- buildings
 const darken=(c,f)=>((((c>>16)&255)*f)<<16)|((((c>>8)&255)*f)<<8)|((c&255)*f);
 // ---------------------------------------------------------------- structures (2.0: damage stages, collapse)
 // Every building is a structure: explosions wear it down (blast), stages darken it and
 // the houses, sheds and warehouses collapse into rubble. Landmarks, walls and stands only
 // take the damage stages. Kept apart from the props (waveProps, frame.b never see them).
 const structures=[],houseCands=[],HOUSE_K=[1,2,4,5,6];
 function structure(x,z,sx,sz,yaw,h,col,landmark,box){
  const floors=Math.max(1,Math.round((h-.6)/3.2)),maxHp=220*floors+1.5*sx*sz;
  const rec={id:structures.length,solid:null,solids:[],refs:[],rubbleRefs:[],decals:[],maxDecals:720,hp:maxHp,maxHp,stage:0,collapsed:false,house:-1,landmark:!!landmark,
   x,z,sx,sz,yaw,c:Math.cos(yaw),s:Math.sin(yaw),h,floors,box:!!box,col,footprint:-1,block:-1,seen:0,queued:false,stageSer:-99,collapseSer:-99,
   walls:null,door:null,doorProp:null,face:-1,shift:0,windows:null};
  structures.push(rec);return rec;
 }
 // Rubble heap: 4 dark pieces in the building's own facade batch, shown on collapse.
 function rubble(rec){
  const {x,z,sx,sz,yaw,col}=rec,dark=darken(col,.5),R=rng(0x7B0B+rec.id*977);
  rec.rubbleRefs.push(putHidden('box','facade','near',dark,x,.45,z,sx*.78,.9,sz*.78,yaw));
  for(let i=0;i<3;i++){const [px,pz]=local(x,z,yaw,(R()-.5)*sx*.5,(R()-.5)*sz*.5),w=1.4+R()*Math.min(sx,sz)*.28;
   rec.rubbleRefs.push(putHidden('box','facade','near',darken(col,.42+R()*.2),px,.9+R()*.5,pz,w,.7+R()*.9,w*(.6+R()*.6),yaw+R()*3,(R()-.5)*.7,(R()-.5)*.7))}
 }
 function building(F,u,v,su,sv,h,col,R,opts={}){
  const x=F.x(u,v),z=F.z(u,v),yaw=F.yaw,rec=structure(x,z,sv,su,yaw,h,col,opts.landmark,true);
  activeStruct=rec;forceChunk=chunkAt(x,z);
  try{buildingParts(x,z,yaw,su,sv,h,col,R,opts,rec)}finally{activeStruct=null}
  if(!rec.landmark)rubble(rec);
  forceChunk=null;
  if(opts.block!==undefined){rec.block=opts.block;if(HOUSE_K.includes(opts.block))houseCands.push(rec)}
  return rec;
 }
 function buildingParts(x,z,yaw,su,sv,h,col,R,opts,rec){
  put('box','facade','near',col,x,h/2,z,sv,h,su,yaw);
  put('box','far','far',col,x,h/2,z,sv,h,su,yaw);
  const o=solid(x,z,0,h,sv,su,yaw,col);o.building=true;rec.solid=o;rec.footprint=footprints.length;footprints.push([x,z,sv,su,yaw,h]);
  if(opts.roof){ // pitched tiles
   const rh=Math.min(3.2,Math.min(su,sv)*.35);
   if(su>=sv)put('prism','matte','near',opts.roof,x,h+rh/2,z,su+.5,rh,sv+.5,yaw+Math.PI/2);
   else put('prism','matte','near',opts.roof,x,h+rh/2,z,sv+.5,rh,su+.5,yaw);
   return;
  }
  put('box','facade','near',darken(col,.72),x,h+.25,z,sv+.3,.6,su+.3,yaw);
  if(opts.plain)return;
  // Rooftop clutter: stair house, water tanks, air conditioning, antennas.
  const pick=R();
  if(pick<.45){const [tx,tz]=local(x,z,yaw,(R()-.5)*sv*.5,(R()-.5)*su*.5);put('cyl','metal','near',0x6a6e70,tx,h+1.6,tz,1.6,1.8,1.6);put('pole','metal','near',0x3a3e40,tx,h+.5,tz,.9,1,.9)}
  if(pick>.3){const [tx,tz]=local(x,z,yaw,(R()-.5)*sv*.4,(R()-.5)*su*.4);put('box','facade','near',darken(col,.85),tx,h+1.25,tz,3,2.5,3.4,yaw)}
  if(pick>.7){const [tx,tz]=local(x,z,yaw,(R()-.5)*sv*.6,(R()-.5)*su*.6);put('pole','metal','near',0x8a8f92,tx,h+3,tz,.06,6,.06);put('box','glow','all',0xff3020,tx,h+6.05,tz,.18,.18,.18)}
 }
 // Fill one block with buildings according to a style (all sizes in metres, local frame).
 function block(k,F,R,st,u1,u2,v1,v2){
  if(st.custom){st.custom(k,F,R,u1,u2,v1,v2);return}
  const bu=u2-u1,bv=v2-v1,nu=Math.max(1,Math.round(bu/st.lotU)),nv=Math.max(1,Math.round(bv/st.lotV));
  const lu=bu/nu,lv=bv/nv,g=st.gap;
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
   const u=u1+(i+.5)*lu,v=v1+(j+.5)*lv,interior=i>0&&i<nu-1&&j>0&&j<nv-1;
   if(interior&&st.court){if(okPt(k,u,v)&&R()<.7)tree(F.x(u,v),F.z(u,v),.9+R()*.3);continue}
   // Courtyard blocks keep two walk-through passages on opposite sides.
   if(st.court&&nu>2&&nv>2&&((i===0&&j===nv>>1)||(i===nu-1&&j===(nv-1)>>1)))continue;
   if(R()<st.empty){
    if(okRect(k,u,v,lu-g,lv-g)){
     const t=R();
     if(t<.45)car(F.x(u,v),F.z(u,v),F.yaw+(R()<.5?0:Math.PI/2)+(R()-.5)*.4,st.cars[Math.floor(R()*st.cars.length)]);
     else if(t<.75)tree(F.x(u,v),F.z(u,v),1+R()*.3);
     else dumpster(F.x(u,v),F.z(u,v),F.yaw+R()*.4);
    }
    continue;
   }
   const f=fitLot(k,u,v,lu-g,lv-g,lu-g-R()*st.jitter,lv-g-R()*st.jitter,!st.court);
   if(!f)continue;
   const r=Math.hypot(u,v),boost=1+st.center*clamp((260-r)/180,0,1);
   const h=Math.round((st.h0+R()*(st.h1-st.h0))*boost/3.2)*3.2+.6;
   building(F,f.u,f.v,f.su,f.sv,h,st.palette[Math.floor(R()*st.palette.length)],R,{roof:st.roof&&R()<st.roofChance?st.roof:0,block:k});
  }
  if(st.court&&nu>2&&nv>2)courtFence(F,u1+lu+1.4,u2-lu-1.4,v1+lv+1.4,v2-lv-1.4,[v1+(nv>>1)*lv,v1+((nv>>1)+1)*lv],[v1+((nv-1)>>1)*lv,v1+(((nv-1)>>1)+1)*lv]);
 }
 // Fences (2.0): their own generator, so the rest of the city keeps its layout.
 const fenceR=rng(0xFE7CE);let courtFences=0,parkFences=0,portFences=0;
 function fenceRun(F,ua,va,ub,vb,metal,skip,cap,count){
  const len=Math.hypot(ub-ua,vb-va),n=Math.floor(len/2.4),du=(ub-ua)/len,dv=(vb-va)/len;
  const dx=F.x(du,dv),dz=F.z(du,dv);let placed=0;
  for(let i=0;i<n&&count+placed<cap;i++){
   const t=(i+.5)*len/n,u=ua+du*t,v=va+dv*t;
   if(skip(i,u,v)||fenceR()<.18)continue;
   const x=F.x(u,v),z=F.z(u,v),y=topHeight(x,z)||0;
   if(!freeSolids(x,y,z,.4,2)||!freeSolids(x+dx*1.1,y,z+dz*1.1,.3,2)||!freeSolids(x-dx*1.1,y,z-dz*1.1,.3,2))continue;
   if(fence(x,z,dx,dz,metal,y))placed++;
  }
  return placed;
 }
 // Courtyards: a metal fence around the inner garden, open in front of the two passages.
 function courtFence(F,ua,ub,va,vb,gateA,gateB){
  const shut=(g,v)=>v>g[0]-.6&&v<g[1]+.6;
  courtFences+=fenceRun(F,ua,va,ua,vb,true,(i,u,v)=>shut(gateA,v),200,courtFences);
  courtFences+=fenceRun(F,ub,va,ub,vb,true,(i,u,v)=>shut(gateB,v),200,courtFences);
  courtFences+=fenceRun(F,ua,va,ub,va,true,()=>false,200,courtFences);
  courtFences+=fenceRun(F,ua,vb,ub,vb,true,()=>false,200,courtFences);
 }
 // Largest footprint (up to su×sv) inside the lot that keeps clear of avenues, rings and
 // reserved areas: shrink toward the district axis and outward, where the wedge is wider.
 const fitBox={u:0,v:0,su:0,sv:0};
 function fitLot(k,u,v,lotU,lotV,su,sv,shrink=true){
  for(let t=0;t<(shrink?4:1);t++){
   const cu=u+(lotU-su)/2,cv=v-Math.sign(v)*(lotV-sv)/2;
   if(su>=5&&sv>=5&&okRect(k,cu,cv,su,sv)){fitBox.u=cu;fitBox.v=cv;fitBox.su=su;fitBox.sv=sv;return fitBox}
   su*=.8;sv*=.8;
  }
  return null;
 }
 function district(k,st){
  const F=frames[k],R=rng(9173+k*7919);
  for(let u=st.u0;u<372;u+=st.bu+st.su){
   for(const sg of [1,-1]){
    for(let v=st.spine;;v+=st.bv+st.sv){
     if(v*C22-(u+st.bu)*S22>-4)break;
     const a=sg>0?v:-(v+st.bv),b=sg>0?v+st.bv:-v,uc=u+st.bu/2,vc=(a+b)/2;
     if(reserved[k].some(z=>uc>z.u1-2&&uc<z.u2+2&&vc>z.v1-2&&vc<z.v2+2))continue;
     lpaint(F,uc,vc,st.bu,st.bv,st.ground||CAT.side);
     block(k,F,R,st,u,u+st.bu,a,b);
     // Street life on the block's outer edge.
     if(st.streetCars&&R()<st.streetCars){
      const cu=u-st.su*.5+(R()<.5?-1.4:1.4),cv=vc+(R()-.5)*st.bv*.6;
      if(streetSpot(k,cu,cv,2.4))car(F.x(cu,cv),F.z(cu,cv),F.yaw+Math.PI/2+(R()-.5)*.3,st.cars[Math.floor(R()*st.cars.length)]);
     }
     if(R()<.25){const cu=u+st.bu+1.2,cv=vc+(R()-.5)*st.bv*.5;if(streetSpot(k,cu,cv,.6))barrel(F.x(cu,cv),F.z(cu,cv),[0x7a2e22,0x2c4f6e,0x8a7a2a][Math.floor(R()*3)])}
    }
   }
  }
  // The spine: lamps on alternate sidewalks.
  for(let u=84,n=0;u<370;u+=26,n++){
   const sg=n%2?1:-1,v=sg*5.6;
   if(streetSpot(k,u,v,.3))lamp(F.x(u,v),F.z(u,v),-sg*Math.cos(F.deg*D2R),-sg*Math.sin(F.deg*D2R));
  }
 }
 // A spot on a street of district k, clear of the rings, avenues, reserved areas and solids.
 function streetSpot(k,u,v,r){
  const d=Math.hypot(u,v);
  if(d<80||d>370||(d>216&&d<252)||!inWedge(u,v,10))return false;
  for(const z of reserved[k])if(u>z.u1-r&&u<z.u2+r&&v>z.v1-r&&v<z.v2+r)return false;
  const F=frames[k];return freeSolids(F.x(u,v),0,F.z(u,v),r+.4,2);
 }
 const CARS=[0x7a1f1f,0x2b4a6b,0x8c8c88,0x3c3c3c,0x6b5a2a,0x1f4a3a,0xb0aea6,0x4a2a4a];
 // ---------------------------------------------------------------- Piazza Grande, rings, avenues
 const AVENUES=[22.5,67.5,112.5,157.5,202.5,247.5,292.5,337.5];
 const nearAvenue=(a,m)=>AVENUES.some(f=>Math.abs(((a-f)%360+540)%360-180)<m);
 function polar(r,deg){return [r*Math.sin(deg*D2R),-r*Math.cos(deg*D2R)]}
 function plaza(){
  // Equestrian monument on a stepped pedestal, facing south over the square.
  const stone=0x8e8a80,bronze=0x5a4a2e;
  for(const [s,h] of [[11,.6],[9,1.4],[6.2,6.2]]){put('box','matte','all',stone-(h>2?0x0c0c0c:0),0,h/2,0,s,h,s);solid(0,0,0,h,s,s,0,stone)}
  put('box','matte','all',0x6f6a60,0,6.35,0,6.6,.3,6.6);
  const y=6.5;
  put('box','metal','all',bronze,0,y+2.1,0,1.35,1.45,3.6);                   // horse body
  for(const [lx,lz,t] of [[-.42,1.25,-.35],[.42,1.25,.2],[-.42,-1.2,.15],[.42,-1.2,-.1]])put('pole','metal','near',bronze,lx,y+.75,lz,.26,1.6,.26,0,t);
  put('box','metal','all',bronze,0,y+3.2,1.95,.55,1.5,.7,0,.55);              // neck
  put('box','metal','all',bronze,0,y+3.75,2.55,.45,.55,1.0,0,.35);            // head
  put('box','metal','near',bronze,0,y+2.2,-1.95,.2,1.1,.25,0,-.5);            // tail
  put('box','metal','all',bronze,0,y+3.55,-.15,.75,1.4,.5);                   // rider
  put('leaf','metal','all',bronze,0,y+4.45,-.1,.42,.5,.42);
  put('prism','metal','near',bronze,0,y+3.4,-.55,.9,1.5,.5,0,.25);            // cape
  put('box','metal','near',bronze,.55,y+4.4,0,.18,1.1,.18,0,0,-.6);           // raised arm
  put('box','metal','near',0x9a958a,1.2,y+5.5,.05,.07,1.9,.12,0,0,-.35);     // sword
  sign(0,3.3,3.12,0,'Piazza Grande','Skanderbeg');
  // Fountain south of the monument.
  put('cyl','matte','all',0x7d786c,0,.35,26,13,.7,13);round(0,26,0,.75,13);
  put('cyl','matte','near',0x6b665c,0,1.2,26,1.4,2.4,1.4);put('cyl','matte','near',0x7d786c,0,2.3,26,4,.3,4);put('cyl','matte','near',0x6b665c,0,3.1,26,.6,1.6,.6);
  if(true){const g=new T.CylinderGeometry(6.1,6.1,.06,32),m=new T.Mesh(g,water);m.position.set(0,.6,26);m.name='Acqua della fontana';chunkAt(0,26).near.add(m);resources.push(g)}
  for(let a=0;a<360;a+=30){
   const [x,z]=polar(43.5,a+15);lamp(x,z,-x/43.5,-z/43.5);
   const [bx,bz]=polar(37,a);if(Math.abs(bx)>3||bz<0)bench(bx,bz,Math.atan2(-bx,-bz));
  }
  for(let a=0;a<360;a+=9){if(nearAvenue(a,6))continue;const [x,z]=polar(52,a);tree(x,z,1.05)}
  for(let a=0;a<360;a+=15){if(nearAvenue(a,4.5))continue;const [x,z]=polar(74.6,a);lamp(x,z,-x/74.6,-z/74.6)}
 }
 function curbRing(r,step){for(let a=0;a<360;a+=step){const [x,z]=polar(r,a+step/2);put('box','matte','near',0x7d786e,x,.08,z,2*r*Math.sin(step*D2R/2)+.05,.16,.25,-(a+step/2)*D2R)}}
 function rings(){
  paintAnnulus(0,45,CAT.paving);paintAnnulus(45,58,CAT.grass);paintAnnulus(49.5,51.5,CAT.paving);
  paintAnnulus(58,60,CAT.side);paintAnnulus(60,72,CAT.asphalt);paintAnnulus(72,76,CAT.side);
  paintAnnulus(222,228,CAT.side);paintAnnulus(228,240,CAT.asphalt);paintAnnulus(240,246,CAT.side);
  paintAnnulus(374,378,CAT.side);paintAnnulus(378,390,CAT.asphalt);paintAnnulus(390,392.5,CAT.side);
  paintAnnulus(392.5,MAP_OFF*1.5,CAT.out);paintAnnulus(392.5,MAP_OFF*1.5,CAT.water,150,210);
  for(const [r,n] of [[66,96],[234,240]])for(let i=0;i<n;i+=2){const a=i*360/n,[x,z]=polar(r,a+90/n);paintBox(x,z,.45,2*Math.PI*r/n*.9,-(a+90/n)*D2R,CAT.paint)}
  curbRing(60,3);curbRing(72,3);curbRing(228,1.5);curbRing(240,1.5);curbRing(378,1);
  for(let a=0;a<360;a+=7.5){if(nearAvenue(a,2.5))continue;let [x,z]=polar(243,a);lamp(x,z,-x/243,-z/243);
   if(!(a>=150&&a<=210)){[x,z]=polar(376.2,a+3.75);lamp(x,z,x/376,z/376)}}
 }
 function avenues(){
  for(const f of AVENUES){
   const t=f*D2R,dx=Math.sin(t),dz=-Math.cos(t),qx=Math.cos(t),qz=Math.sin(t),R=rng(f*31);
   const at=(r,o)=>[r*dx+o*qx,r*dz+o*qz];
   let [x,z]=at(218.5,0);paintBox(x,z,18,347,-t,CAT.side);paintBox(x,z,12,347,-t,CAT.asphalt);
   for(let r=78;r<390;r+=9){[x,z]=at(r,0);paintBox(x,z,.45,4,-t,CAT.paint)}
   for(let r=78;r<376;r+=6){if(r>222&&r<246)continue;for(const o of [-6.1,6.1]){[x,z]=at(r+3,o);put('box','matte','near',0x7d786e,x,.08,z,.25,.16,6,-t)}}
   for(let r=84,n=0;r<372;r+=16,n++){
    if(r>214&&r<254)continue;
    for(const o of [-8.1,8.1]){[x,z]=at(r,o);tree(x,z,.95+R()*.2)}
    if(n%2===0){const o=n%4?7.2:-7.2;[x,z]=at(r+8,o);lamp(x,z,-Math.sign(o)*qx,-Math.sign(o)*qz)}
   }
   // Abandoned traffic on the outer lanes, never on the centre line.
   for(let r=90;r<366;r+=22){
    if(r>210&&r<256||R()>.42)continue;
    const o=(R()<.5?-1:1)*(3.4+R()*1.2),[cx,cz]=at(r,o);
    if(freeSolids(cx,0,cz,2.6,2))car(cx,cz,-t+(o>0?Math.PI:0)+(R()-.5)*.5,CARS[Math.floor(R()*CARS.length)]);
   }
   for(let r=100;r<360;r+=37){if(r>214&&r<254)continue;const o=(R()<.5?-1:1)*9.5,[bx,bz]=at(r,o);
    if(freeSolids(bx,0,bz,1,2)){if(R()<.5)barrel(bx,bz,0x7a2e22);else crate(bx,bz,.9,R())}}
  }
 }
 // ---------------------------------------------------------------- city border
 function border(){
  const stone=0x5e5a52,R=rng(77);
  for(let a=0;a<360;a+=2.5){
   const m=a+1.25;if(m>=150&&m<=210)continue;
   const [x,z]=polar(396,m),yaw=-m*D2R,len=2*396*Math.sin(1.25*D2R)+.2;
   put('box','matte','all',stone,x,3.5,z,len,7,4,yaw);solid(x,z,0,7,len,4,yaw,stone);
   for(let i=-3;i<=3;i+=2){const [mx,mz]=local(x,z,yaw,i*len/8,-1.6);put('box','matte','near',stone,mx,7.5,mz,1.1,1,.8,yaw)}
  }
  for(let a=7.5;a<360;a+=15){if(a>=150&&a<=210)continue;const [x,z]=polar(398,a);put('cyl','matte','all',0x57534c,x,5,z,9,10,9);round(x,z,0,10,9)}
  for(const f of AVENUES){if(f>150&&f<210)continue;const [x,z]=polar(394.1,f);put('box','metal','near',0x23272a,x,3,z,10,6,.3,-f*D2R);put('box','matte','all',0x4d4943,x,6.4,z,13,1.6,4.6,-f*D2R)}
  // Harbour edge: railing over the sea.
  for(let a=150;a<210;a+=1.5){const [x,z]=polar(391.6,a+.75),y=sample(x,z,1.4);if(y===undefined)continue;
   put('box','metal','near',0x3b4246,x,y+1.0,z,2*391.6*Math.sin(.75*D2R),.08,.08,-(a+.75)*D2R);put('pole','metal','near',0x3b4246,x,y+.5,z,.07,1,.07)}
  // Distant skyline beyond the walls (one unlit mesh, never collides).
  const sky=[];
  for(let a=0;a<360;a+=3.2){if(a>140&&a<220)continue;
   for(const r of [428+R()*20,470+R()*40]){const w=10+R()*18,h=12+R()*34,[x,z]=polar(r,a+R()*2);sky.push([x,z,w,h,-a*D2R+R()*.3,[0x7d7a72,0x6e7378,0x857868,0x6a6458][Math.floor(R()*4)]])}}
  const mesh=new T.InstancedMesh(unit.box,material('far').full,sky.length);
  sky.forEach(([x,z,w,h,yaw,col],i)=>{_m.compose(_p.set(x,h/2,z),_q.setFromEuler(_e.set(0,yaw,0)),_s.set(w,h,w*.8));mesh.setMatrixAt(i,_m);mesh.setColorAt(i,_c.setHex(col))});
  mesh.name='Skyline oltre le mura';mesh.computeBoundingSphere();root.add(track(mesh,'far'));
 }
 // ---------------------------------------------------------------- district helpers (local frame)
 const lbox=(F,type,lod,col,u,v,y1,y2,su,sv,coll=true)=>{lput(F,'box',type,lod,col,u,v,(y1+y2)/2,su,y2-y1,sv);return coll?lsolid(F,u,v,y1,y2,su,sv):null};
 const lsurf=(F,u,v,su,sv,y1,y2,opts)=>surface(F.x(u,v),F.z(u,v),su,sv,F.yaw+Math.PI/2,y1,y2,opts);
 const reserve=(k,u1,u2,v1,v2)=>reserved[k].push({u1,u2,v1,v2});
 const ltree=(F,u,v,s=1,col)=>tree(F.x(u,v),F.z(u,v),s,col);
 const llamp=(F,u,v,au,av,y=0)=>lamp(F.x(u,v),F.z(u,v),F.x(au,av),F.z(au,av),y);
 const vmax=(u,m=10.5)=>(u*S22-m)/C22;
 // Paint every texel of a local region accepted by `test(u,v)`.
 function paintLocal(F,u1,u2,v1,v2,code,test){
  let x1=Infinity,x2=-Infinity,z1=Infinity,z2=-Infinity;
  for(const [u,v] of [[u1,v1],[u1,v2],[u2,v1],[u2,v2]]){const x=F.x(u,v),z=F.z(u,v);x1=Math.min(x1,x);x2=Math.max(x2,x);z1=Math.min(z1,z);z2=Math.max(z2,z)}
  paintRows(z1,z2,(j,z)=>{
   const i0=Math.max(0,Math.ceil(texel(x1))),i1=Math.min(MAP_N-1,Math.floor(texel(x2)));
   for(let i=i0;i<=i1;i++){const x=-MAP_OFF+(i+.5)*MAP_M,u=F.u(x,z),v=F.v(x,z);
    if(u>=u1&&u<=u2&&v>=v1&&v<=v2&&(!test||test(u,v)))cat[j*MAP_N+i]=code}
  });
 }
 // A walkable flight from height ya at u1 to yb at u2: real steps, or a smooth ramp.
 // Steps are ray-only colliders; the surface carries the feet.
 function flight(F,u1,u2,v,sv,ya,yb,col,steps=true,rails=[]){
  const lo=Math.min(u1,u2),hi=Math.max(u1,u2),len=hi-lo,yl=u1<u2?ya:yb,yh=u1<u2?yb:ya;
  const n=steps?Math.max(2,Math.round(Math.abs(yh-yl)/.18)):0;
  if(n)for(let i=0;i<n;i++){const h=yl+(yh-yl)*(i+1)/n;lbox(F,'matte','near',col,lo+len*(i+.5)/n,v,0,h,len/n+.02,sv).noWalk=true}
  else{
   lput(F,'box','matte','near',col,(lo+hi)/2,v,(yl+yh)/2-.2,Math.hypot(len,yh-yl),.4,sv,0,Math.atan2(yh-yl,len));
   for(let i=0;i<6;i++){const a=yl+(yh-yl)*i/6,b=yl+(yh-yl)*(i+1)/6;lsolid(F,lo+len*(i+.5)/6,v,0,Math.min(a,b),len/6,sv).noWalk=true}
  }
  lsurf(F,(lo+hi)/2,v,len,sv,yl,yh,{hideGround:true,steps:n});
  for(const side of rails)lbox(F,'matte','near',darken(col,.8),(lo+hi)/2,v+side*(sv/2+.15),0,Math.max(yl,yh)+.95,len,.3);
 }
 // A raised walkable block (quays, terraces, bastions).
 function platform(F,u,v,su,sv,h,col,bottom=-.6,lod='all'){
  lbox(F,'matte',lod,col,u,v,bottom,h,su,sv);footprints.push([F.x(u,v),F.z(u,v),sv,su,F.yaw,h*2]);
  return lsurf(F,u,v,su,sv,h,h,{hideGround:true});
 }
 const signAt=(F,u,v,y,title,sub)=>sign(F.x(u,v),y,F.z(u,v),F.yaw,title,sub);
 // ---------------------------------------------------------------- N · Quartiere dei Palazzi
 function palazzi(){
  const k=0,F=frames[k],R=rng(1001),stone=0xcdbfa2,cream=0xd9cfb8;
  reserve(k,84,184,-50,50);
  paintLocal(F,80,184,-50,50,CAT.paving,(u,v)=>inWedge(u,v,10));
  for(const s of [-1,1]){
   paintLocal(F,90,130,s>0?9:-40,s>0?40:-9,CAT.grass,(u,v)=>inWedge(u,v,14));
   for(let u=92;u<=132;u+=8)ltree(F,u,s*(vmax(u)-2.5),1.1,0x335f2c);
   for(let u=96;u<=132;u+=12)llamp(F,u,s*22,0,-s);
   lput(F,'pole','metal','all',0x9a9fa2,122,s*13,6,.16,12,.16);lsolid(F,122,s*13,0,12,.3,.3);
   lput(F,'box','cloth','near',s>0?0xb3161c:0x1c1a1a,122,s*13+s*1.3,10.9,.05,1.5,2.4);
   car(F.x(126,s*31),F.z(126,s*31),F.yaw,0x15171a);car(F.x(133,s*28),F.z(133,s*28),F.yaw+.3*s,0x15171a);
  }
  // Terrace, ceremonial stairs, colonnade and pediment, dome over the palace.
  platform(F,143,0,14,80,1.6,0xb9ad92);
  flight(F,124,136,0,34,0,1.6,0xbfb39a,true);
  building(F,163,0,26,84,18,stone,R,{plain:true,landmark:true});
  for(let v=-30;v<=30;v+=5){lput(F,'cyl','matte','near',cream,148.4,v,5.8,1,8.4,1);lsolid(F,148.4,v,1.6,10,.82,.82)}
  lbox(F,'matte','all',stone,147.6,0,10,11,5.2,66);
  lput(F,'prism','matte','all',cream,147.6,0,12.6,5.2,3.2,40);
  lput(F,'cyl','matte','all',0xc4b89c,163,0,20,11,4,11);
  lput(F,'leaf','metal','all',0x4f6f60,163,0,22,10.4,8,10.4);
  lput(F,'pole','metal','near',0x9a9fa2,163,0,27.5,.12,4,.12);
  signAt(F,135.85,22,.95,'Palazzo del Governo','Quartiere dei Palazzi');
  landmark(k,F.x(118,0),F.z(118,0));
  district(k,{u0:80,bu:34,su:10,bv:30,sv:10,spine:6,lotU:17,lotV:15,gap:1.4,empty:.08,jitter:2,center:.9,h0:12,h1:22,
   palette:[0xb9ad96,0xa89c86,0xc4b8a0,0x9a8f7e,0xb3a48a,0xc9c0ae],roof:0,roofChance:0,streetCars:.45,cars:[0x15171a,...CARS],ground:CAT.side});
 }
 // ---------------------------------------------------------------- NE · Bazar
 function bazar(){
  const k=1,F=frames[k],R=rng(2002),cloth=[0xa8322a,0xc79a3a,0x2f6a8a,0x7a3a6a,0x3a7a4a,0xb8642a];
  reserve(k,112,186,-36,36);
  lpaint(F,149,0,74,72,CAT.cobble);
  for(let u=118;u<=174;u+=6.5)for(const v of [-24,-9,9,24])if(R()>.1)stall(F.x(u,v),F.z(u,v),F.yaw+Math.PI/2,cloth[Math.floor(R()*cloth.length)]);
  for(let i=0;i<26;i++){
   const u=116+R()*60,v=(R()-.5)*60;
   if(Math.abs(Math.abs(v)-9)<2.6||Math.abs(Math.abs(v)-24)<2.6||Math.abs(v)<3||!freeSolids(F.x(u,v),0,F.z(u,v),1.6,2))continue;
   if(R()<.45)cart(F.x(u,v),F.z(u,v),R()*6.3);else crate(F.x(u,v),F.z(u,v),.75+R()*.3,R()*6.3);
  }
  for(let u=120;u<=172;u+=17)for(const s of [-1,1])llamp(F,u,s*16.5,0,-s);
  building(F,180,0,7,7,22.6,0xc2a27a,R,{roof:0x7a3a22,landmark:true});
  lput(F,'box','glow','all',0xf0e2b0,176.4,0,18.5,.12,2.2,2.2);
  signPost(F.x(112,14),F.z(112,14),F.yaw,'Bazar Vecchio','Mercato');
  landmark(k,F.x(146,0),F.z(146,0));
  district(k,{u0:80,bu:26,su:8,bv:22,sv:7,spine:5,lotU:11,lotV:10,gap:.8,empty:.12,jitter:1.5,center:.3,h0:6,h1:12.5,
   palette:[0xc9a57a,0xb88a5e,0xd6c09a,0xa8764e,0xcfb48a],roof:0x8a4a32,roofChance:.55,streetCars:.25,cars:CARS,ground:CAT.cobble});
 }
 // ---------------------------------------------------------------- E · Quartiere Residenziale
 function residenze(){
  const k=2,F=frames[k],R=rng(3003);
  reserve(k,146,212,-34,34);
  lpaint(F,179,0,62,64,CAT.grass);lpaint(F,179,0,62,4,CAT.paving);lpaint(F,179,0,4,64,CAT.paving);
  paintLocal(F,170,188,-9,9,CAT.paving,(u,v)=>Math.hypot(u-179,v)<8.5);
  for(let u=153;u<=207;u+=7)for(let v=-28;v<=28;v+=7){if(Math.abs(v)<5||Math.abs(u-179)<10)continue;ltree(F,u,v,1.15+R()*.25,0x3d6b2e)}
  // Bandstand: posts, a ring roof and a lamp, open on every side.
  for(let a=0;a<360;a+=60){const u=179+3.6*Math.cos(a*D2R),v=3.6*Math.sin(a*D2R);lput(F,'pole','metal','near',0x3a3e40,u,v,1.6,.16,3.2,.16);lsolid(F,u,v,0,3.2,.22,.22)}
  lput(F,'cone','matte','all',0x5a3428,179,0,4.2,9,2.2,9);lput(F,'cyl','matte','near',0x8a8478,179,0,.15,8.4,.3,8.4);
  for(const [u,v,a] of [[160,4,0],[198,-4,Math.PI],[170,-4,0],[190,4,Math.PI]])bench(F.x(u,v),F.z(u,v),F.yaw+a+Math.PI/2);
  for(const [u,v] of [[152,3.5],[206,-3.5],[179,30],[179,-30]])llamp(F,u,v,0,v>0?-1:1);
  signPost(F.x(146,12),F.z(146,12),F.yaw,'Corte dei Tigli','Giardino');
  landmark(k,F.x(166,0),F.z(166,0));
  district(k,{u0:80,bu:46,su:10,bv:46,sv:10,spine:6,lotU:11.5,lotV:11.5,gap:.4,court:true,empty:.03,jitter:.6,center:.35,h0:9,h1:17,
   palette:[0xd8c8a8,0xc8b8a0,0xe0d0b8,0xb8a890,0xd0b090,0xc0c8c0],roof:0x6a3a2c,roofChance:.2,streetCars:.6,cars:CARS,ground:CAT.side});
 }
 // ---------------------------------------------------------------- SE · Zona Industriale
 const BOXES=[0x8a2e22,0x2e5a8a,0x3a7a3a,0xb07a20,0x5a5a5e,0x7a4a2a,0x2a6a6a];
 function stack(F,u,v,levels,R,y=0,along=false,lod='all'){
  let below=null;
  for(let i=0;i<levels;i++){const p=container(F.x(u,v),F.z(u,v),F.yaw+(along?Math.PI/2:0),BOXES[Math.floor(R()*BOXES.length)],y+i*2.6,i?'near':lod);if(below)below.above=p;below=p}
 }
 function shed(k,F,R,u1,u2,v1,v2){
  let u=(u1+u2)/2,v=(v1+v2)/2,su=u2-u1-4,sv=v2-v1-4;
  if(R()<.2){ // open yard with stacked containers
   for(let du=-su/2+4;du<su/2-3;du+=7.5)for(const dv of [-sv/4,sv/4])if(R()<.7&&okRect(k,u+du,v+dv,7,3))stack(F,u+du,v+dv,1+Math.floor(R()*2.4),R);
   return;
  }
  const f=fitLot(k,u,v,su,sv,su,sv);if(!f||f.su<8||f.sv<8)return;
  const h=7+Math.floor(R()*4),col=[0x8c8e88,0x9a8f80,0x7e8890,0xa09a8c,0x6e7478][Math.floor(R()*5)];
  u=f.u;v=f.v;su=f.su;sv=f.sv;
  building(F,u,v,su,sv,h,col,R,{plain:true});
  for(let x=u-su/2+3;x<u+su/2-2;x+=6)lput(F,'prism','matte','near',0x4a4e52,x,v,h+1.2,5,2.4,sv-1);
  if(R()<.25){const cu=u+su/2-2,cv=v+sv/2-2;lput(F,'cyl','matte','all',0x7a5a48,cu,cv,h+8,1.6,16,1.6)}
 }
 function industria(){
  const k=3,F=frames[k],R=rng(4004),yellow=0xd2a21e;
  reserve(k,134,202,-34,34);
  lpaint(F,168,0,68,68,CAT.gravel);
  // Tower crane: mast, jib and counter-jib, cab, hook and beacon.
  lbox(F,'metal','all',yellow,170,-14,0,34,2.2,2.2);
  lput(F,'box','metal','all',yellow,174,-14,34.7,52,1.4,1.4);
  lbox(F,'matte','all',0x6a6a66,152,-14,32.4,35,4,2.6);
  lput(F,'box','metal','near',0x2a2e32,170,-14,36.2,2.6,2.2,2.4);
  lput(F,'pole','metal','near',0x2a2e32,193,-14,25.5,.06,18,.06);lput(F,'box','metal','near',yellow,193,-14,16.2,1.2,.9,.8);
  lput(F,'box','glow','all',0xff3020,170,-14,37.6,.3,.3,.3);
  for(let u=140;u<=196;u+=7.5)for(const v of [12,24])if(R()<.8)stack(F,u,v,1+Math.floor(R()*3),R);
  for(const [u,v] of [[146,-26],[158,-26]]){lput(F,'cyl','metal','all',0xa8aca8,u,v,5,8,10,8);round(F.x(u,v),F.z(u,v),0,10,8);lput(F,'leaf','metal','near',0xa8aca8,u,v,10,8,1.6,8)}
  for(let i=0;i<10;i++){const u=140+R()*56,v=(R()-.5)*14;if(freeSolids(F.x(u,v),0,F.z(u,v),1,2))barrel(F.x(u,v),F.z(u,v),[0x7a2e22,0x2c4f6e,0x8a7a2a][i%3])}
  llamp(F,140,0,0,1);llamp(F,196,0,0,-1);
  signPost(F.x(132,12),F.z(132,12),F.yaw,'Gru del Cantiere','Zona Industriale');
  landmark(k,F.x(176,2),F.z(176,2));
  district(k,{u0:80,bu:40,su:12,bv:36,sv:12,spine:7,custom:shed,streetCars:.3,cars:[0x5a5a5e,0x8a7a2a,0x2b4a6b,0xb0aea6],ground:CAT.concrete});
 }
 // ---------------------------------------------------------------- S · Porto
 function porto(){
  const k=4,F=frames[k],R=rng(5005),quay=0x6c675e;
  reserve(k,244,420,-140,140);
  lpaint(F,282,0,64,180,CAT.concrete);lpaint(F,325,0,22,224,CAT.concrete);
  // Warehouses with pitched roofs on the landward apron.
  for(const v of [-80,-30,30,80])building(F,271,v,34,24,10.2,[0x8a8478,0x7c8288,0x9a8c78,0x80786c][Math.floor(R()*4)],R,{roof:0x5a5048});
  // Quay at +1.4 m, reached by three ramps; piers run out over the basins.
  platform(F,325,0,22,224,1.4,quay,-1.4);
  for(const v of [-60,0,60])flight(F,302,314,v,12,0,1.4,0x77726a,false,[-1,1]);
  for(const v of [-70,0,70])platform(F,368,v,64,16,1.4,quay,-1.4);
  for(const [v,w] of [[-95,34],[-35,54],[35,54],[95,34]]){lsurf(F,368,v,64,w,0,0,{void:true});lpaint(F,368,v,64,w,CAT.water)}
  for(const s of [-1,1])lput(F,'box','matte','near',0x5a564e,368,s*112.5,-.6,64,1.2,1);
  // Stacked containers at the back of the quay, never in front of a ramp.
  for(let v=-104;v<=104;v+=7){if(Math.abs(v+60)<9||Math.abs(v)<9||Math.abs(v-60)<9||R()<.4)continue;stack(F,330.5,v,1+Math.floor(R()*2),R,1.4,true)}
  // Two gantry cranes straddling the quay edge.
  for(const vc of [-35,35]){
   for(const u of [316,334])for(const s of [-1,1]){lbox(F,'metal','all',0x2f6f9a,u,vc+s*5,1.4,24,1.2,1.2)}
   lput(F,'box','metal','all',0x2f6f9a,342,vc,24.8,84,1.6,2.2);
   for(const u of [316,334])lput(F,'box','metal','near',0x2f6f9a,u,vc,24,1.4,1.2,11.2);
   lput(F,'box','metal','near',0xd8d2c0,346,vc,22.6,3.4,2.8,3);lput(F,'box','glow','all',0xff3020,384,vc,25.8,.3,.3,.3);
  }
  // A freighter moored in the east basin.
  lbox(F,'metal','all',0x2a2f36,368,35,-1.2,5.2,52,13);
  lput(F,'prism','metal','all',0x2a2f36,397,35,2.2,6,6,13,Math.PI/2);
  lbox(F,'facade','all',0xd8d8d0,352,35,5.2,13.2,10,12);
  lput(F,'cyl','metal','near',0xa02a22,350,35,15.4,3,4.4,3);
  for(let u=360;u<=388;u+=7)lput(F,'box','metal','near',BOXES[Math.floor(R()*BOXES.length)],u,35,6.5,6,2.6,10);
  // Lighthouse at the head of the central pier.
  lput(F,'cyl','matte','all',0xe8e4dc,388,0,8,4,13.2,4);lput(F,'cyl','matte','all',0xa8302a,388,0,17.6,3.6,6,3.6);
  round(F.x(388,0),F.z(388,0),1.4,20.6,4);lput(F,'box','beacon','all',0xfff0b0,388,0,21.4,1.6,1.6,1.6);
  for(let v=-104;v<=104;v+=26){if(Math.abs(v)<9||Math.abs(Math.abs(v)-60)<9)continue;lamp(F.x(316,v),F.z(316,v),F.x(1,0),F.z(1,0),1.4)}
  for(const v of [-70,70])for(let u=348;u<=384;u+=18)lamp(F.x(u,v+7),F.z(u,v+7),F.x(0,-1),F.z(0,-1),1.4);
  for(const [u,v] of [[300,-90],[296,-40],[298,40],[294,90]])if(freeSolids(F.x(u,v),0,F.z(u,v),2.6,2))car(F.x(u,v),F.z(u,v),F.yaw+Math.PI/2,CARS[Math.floor(R()*CARS.length)]);
  signPost(F.x(296,9),F.z(296,9),F.yaw,'Porto Vecchio','Banchina');
  // Metal fences along the pier edges over the basins.
  for(const v of [-70,0,70])for(const s of [-7.6,7.6])portFences+=fenceRun(F,340,v+s,398,v+s,true,i=>i%3===2,40,portFences);
  landmark(k,F.x(320,-20),F.z(320,-20),1.4);
  district(k,{u0:80,bu:30,su:9,bv:26,sv:8,spine:6,lotU:15,lotV:13,gap:1,empty:.12,jitter:2,center:.4,h0:7,h1:15,
   palette:[0x9aa4a8,0xb0a088,0x8c96a0,0xc2b49a,0xa89880],roof:0x5a3a2a,roofChance:.35,streetCars:.4,cars:CARS,ground:CAT.side});
 }
 // ---------------------------------------------------------------- SW · Parco del Lago
 const LAKE={u:162,r:34};
 function parco(){
  const k=5,F=frames[k],R=rng(6006);
  reserve(k,76,304,-160,160);
  paintLocal(F,78,304,-130,130,CAT.grass,(u,v)=>inWedge(u,v,9));
  paintLocal(F,LAKE.u-42,LAKE.u+42,-42,42,CAT.paving,(u,v)=>{const d=Math.hypot(u-LAKE.u,v);return d<41.5&&d>LAKE.r-.5});
  paintLocal(F,LAKE.u-36,LAKE.u+36,-36,36,CAT.water,(u,v)=>Math.hypot(u-LAKE.u,v)<LAKE.r);
  paintLocal(F,78,LAKE.u-38,-2.2,2.2,CAT.paving);
  paintLocal(F,LAKE.u+38,300,-2.2,2.2,CAT.paving);
  paintLocal(F,190,212,-48,-30,CAT.paving,(u,v)=>Math.hypot(u-201,v+40)<7.5);
  const lx=F.x(LAKE.u,0),lz=F.z(LAKE.u,0);
  voidCircle(lx,lz,LAKE.r);
  {const g=new T.CircleGeometry(LAKE.r+.6,48).rotateX(-Math.PI/2),m=new T.Mesh(g,water);m.position.set(lx,-.45,lz);m.name='Lago del Parco';chunkAt(lx,lz).near.add(m);resources.push(g)}
  for(let a=0;a<360;a+=7.5){const t=(a+3.75)*D2R,u=LAKE.u+(LAKE.r+.3)*Math.cos(t),v=(LAKE.r+.3)*Math.sin(t);lput(F,'box','matte','near',0x7d786e,u,v,-.15,.6,.7,2*(LAKE.r+.3)*Math.sin(3.75*D2R)+.1,t)}
  for(let a=15;a<360;a+=30){const t=a*D2R,u=LAKE.u+39.6*Math.cos(t),v=39.6*Math.sin(t);llamp(F,u,v,-Math.cos(t),-Math.sin(t))}
  for(let a=0;a<360;a+=30){const t=a*D2R,u=LAKE.u+37*Math.cos(t),v=37*Math.sin(t);bench(F.x(u,v),F.z(u,v),Math.atan2(F.x(Math.cos(t),Math.sin(t)),F.z(Math.cos(t),Math.sin(t))))}
  // Gazebo east of the lake.
  for(let a=0;a<360;a+=45){const u=201+4*Math.cos(a*D2R),v=-40+4*Math.sin(a*D2R);lput(F,'pole','matte','near',0xe0dcd0,u,v,1.7,.22,3.4,.22);lsolid(F,u,v,0,3.4,.26,.26)}
  lput(F,'cone','matte','all',0x4a5a5e,201,-40,4.5,10,2.6,10);lput(F,'cyl','matte','near',0xbab4a8,201,-40,.1,9,.2,9);
  // A small wood: trees and shrubs, clear of the paths, the ring road and the lake shore.
  for(let i=0;i<340;i++){
   const u=80+R()*222,v=(R()*2-1)*vmax(u,9);
   const r=Math.hypot(u,v),dl=Math.hypot(u-LAKE.u,v);
   if(r<80||(r>218&&r<250)||dl<43||Math.abs(v)<4.5||Math.hypot(u-201,v+40)<10||!inWedge(u,v,10.5))continue;
   const x=F.x(u,v),z=F.z(u,v);if(!freeSolids(x,0,z,2.2,2))continue;
   if(R()<.22){put('leaf','leaf','near',0x2e4f26,x,.6,z,2.2,1.4,2.2,R()*6)}
   else tree(x,z,.9+R()*.6,[0x2f5b2a,0x3a6a2e,0x2a4f30,0x456e2a][Math.floor(R()*4)]);
  }
  for(let u=88;u<LAKE.u-38;u+=16)llamp(F,u,3.2,0,-1);
  for(let u=LAKE.u+46;u<300;u+=16){if(u>214&&u<254)continue;llamp(F,u,3.2,0,-1)}
  signPost(F.x(LAKE.u-44,8),F.z(LAKE.u-44,8),F.yaw,'Lago del Parco','Parco');
  landmark(k,F.x(LAKE.u-42,-3),F.z(LAKE.u-42,-3));
  district(k,{u0:304,bu:30,su:10,bv:30,sv:10,spine:6,lotU:15,lotV:15,gap:4,empty:.25,jitter:3,center:0,h0:6,h1:9.5,
   palette:[0xe0d8c8,0xd8c8b0,0xc8c0b0,0xe8e0d0],roof:0x7a3a2a,roofChance:.85,streetCars:.2,cars:CARS,ground:CAT.grass});
  // Wooden fences along the main path through the wood, with gaps every third run.
  for(const v of [-4.2,4.2])for(const [a,b] of [[88,LAKE.u-40],[LAKE.u+42,212],[256,298]])
   parkFences+=fenceRun(F,a,v,b,v,false,i=>i%3===2,80,parkFences);
 }
 // ---------------------------------------------------------------- W · Fortezza
 function fortezza(){
  const k=6,F=frames[k],R=rng(7007),stone=0x7d766a,U1=254,U2=354,V=50,T=5,H=6;
  reserve(k,246,362,-58,58);
  paintLocal(F,U1,U2,-V,V,CAT.dirt);paintLocal(F,232,U1,-8,8,CAT.cobble);
  // Wall runs: [u1,u2,v1,v2]. The east wall has the gate; the west wall a breach.
  const runs=[[U1,U1+T,-V,-6],[U1,U1+T,6,V],[U2-T,U2,-V,-21],[U2-T,U2,-11,V],[U1,U2,-V,-V+T],[U1,U2,V-T,V]];
  const walls=structure(F.x(304,0),F.z(304,0),2*V,U2-U1,F.yaw,H,stone,true,false);walls.sx=2*V;walls.sz=U2-U1;
  walls.maxHp=walls.hp=220*2+1.5*(2*V*T*2+(U2-U1)*T*4);
  activeStruct=walls;
  for(const [a,b,c,d] of runs){
   const u=(a+b)/2,v=(c+d)/2,su=b-a,sv=d-c;
   lbox(F,'matte','all',stone,u,v,0,H,su,sv);lsurf(F,u,v,su,sv,H,H,{hideGround:true});footprints.push([F.x(u,v),F.z(u,v),sv,su,F.yaw,H*2]);
   // Outer parapet: a low wall with merlons (only the wall is solid).
   const ou=su>sv?u:(a===U1?a+.25:b-.25),ov=su>sv?(c===-V?c+.25:d-.25):v,lu=su>sv?su:.5,lv=su>sv?.5:sv;
   lbox(F,'matte','near',darken(stone,.9),ou,ov,H,H+.95,lu,lv);
   const n=Math.floor((su>sv?su:sv)/2.4);
   for(let i=0;i<n;i++){const t=(i+.5)/n;lput(F,'box','matte','near',darken(stone,.9),su>sv?a+t*su:ou,su>sv?ov:c+t*sv,H+1.3,su>sv?1.2:.5,.7,su>sv?.5:1.2)}
  }
  activeStruct=null;walls.solid=walls.solids[0];
  // Corner bastions, walkable at the wall-walk height.
  for(const [u,v] of [[U1+2.5,-V+2.5],[U1+2.5,V-2.5],[U2-2.5,-V+2.5],[U2-2.5,V-2.5]]){
   platform(F,u,v,9,9,H,darken(stone,.95),0);lbox(F,'matte','all',darken(stone,.9),u+Math.sign(u-304)*3.6,v+Math.sign(v)*3.6,H,H+2.4,1.8,1.8);
  }
  // Gate lintel (no bridge over it) and rubble in the breach.
  lbox(F,'matte','all',darken(stone,.85),U1+2.5,0,4.4,H,T,12);
  for(let i=0;i<7;i++)lput(F,'box','matte','near',stone,U2-2.5+(R()-.5)*6,-16+(R()-.5)*9,.25,1+R()*1.4,.5+R()*.6,1+R()*1.4,R()*3);
  // Ramps up the inside faces of the long walls.
  for(const s of [-1,1]){
   flight(F,300,275,s*(V-T-2.5),5,0,H,0x8a8276,false,[-s]);
   platform(F,267,s*(V-T-2.5),16,5,H,0x8a8276,0);
  }
  // Keep, well and stores in the courtyard.
  building(F,332,0,16,16,18,0x6e685e,R,{plain:true,landmark:true});
  for(let i=0;i<6;i++)lput(F,'box','matte','near',0x6e685e,332+(i%3-1)*6,(i<3?-1:1)*7.8,18.6,1.4,1.2,.5);
  lput(F,'cyl','matte','near',0x5e584e,300,12,.5,3,1,3);round(F.x(300,12),F.z(300,12),0,1,3);
  for(let i=0;i<9;i++){const u=270+R()*50,v=(R()-.5)*60;if(Math.abs(Math.abs(v)-42)<5||!freeSolids(F.x(u,v),0,F.z(u,v),1.5,2))continue;
   if(R()<.5)crate(F.x(u,v),F.z(u,v),.9,R()*6.3);else if(R()<.5)barrel(F.x(u,v),F.z(u,v),0x5a4a3a);else cart(F.x(u,v),F.z(u,v),R()*6.3)}
  for(const s of [-1,1])llamp(F,250,s*8,0,-s);
  signPost(F.x(244,12),F.z(244,12),F.yaw,'Fortezza Vecchia','Fortezza');
  landmark(k,F.x(300,-10),F.z(300,-10));
  district(k,{u0:80,bu:24,su:7,bv:22,sv:6,spine:5,lotU:12,lotV:11,gap:.6,empty:.1,jitter:1.2,center:.2,h0:6,h1:11,
   palette:[0xb8a888,0xa89878,0xc8b898,0x988870,0xb0a080],roof:0x8a4a32,roofChance:.7,streetCars:.15,cars:CARS,ground:CAT.cobble});
 }
 // ---------------------------------------------------------------- NW · Stadio e Ospedale
 function stadio(){
  const k=7,F=frames[k],R=rng(8008),UC=312,A=70,B=50,SEG=32;
  reserve(k,256,372,-78,78);reserve(k,122,198,-42,42);
  paintLocal(F,UC-B,UC+B,-A,A,CAT.dirt,(u,v)=>((u-UC)/(B-12))**2+(v/(A-12))**2<1);
  paintLocal(F,UC-B,UC+B,-A,A,CAT.concrete,(u,v)=>{const e=((u-UC)/B)**2+(v/A)**2;return e<1&&((u-UC)/(B-12))**2+(v/(A-12))**2>=1});
  paintLocal(F,UC-30,UC+30,-50,50,CAT.pitch,(u,v)=>Math.floor((v+50)/10)%2===0);
  paintLocal(F,UC-30,UC+30,-50,50,CAT.pitch2,(u,v)=>Math.floor((v+50)/10)%2===1);
  paintLocal(F,UC-.3,UC+.3,-50,50,CAT.paint);
  // Stands: three stepped tiers per segment, open at the four entrances (one structure).
  const stands=structure(F.x(UC,0),F.z(UC,0),2*A,2*B,F.yaw,7.8,0x8a8e92,true,false);stands.maxHp=stands.hp=3200;
  activeStruct=stands;
  for(let i=0;i<SEG;i++){
   if(i%8===0)continue;
   const f=(i/SEG)*Math.PI*2,d=Math.PI/SEG;
   const tw=(a,b,phi)=>[UC+b*Math.cos(phi),a*Math.sin(phi)];
   for(let j=0;j<3;j++){
    const ra=A-10+j*4,rb=B-10+j*4,[u,v]=tw(ra,rb,f),[u1,v1]=tw(ra,rb,f-d),[u2,v2]=tw(ra,rb,f+d);
    const x=F.x(u,v),z=F.z(u,v),tx=F.x(u2-u1,v2-v1),tz=F.z(u2-u1,v2-v1),len=Math.hypot(tx,tz)+.3,yaw=Math.atan2(-tz,tx),h=2.6*(j+1);
    put('box','matte','all',[0x8a8e92,0x7a3a3a,0x8a8e92][j],x,h/2,z,len,h,4.05,yaw);
    if(j===1)solid(x,z,0,7.8,len,12,yaw,0x8a8e92);
   }
  }
  activeStruct=null;stands.solid=stands.solids[0];
  for(const [cu,cv] of [[UC-B-3,-A*.72],[UC-B-3,A*.72],[UC+B+1,-A*.72],[UC+B+1,A*.72]].map(([u,v])=>[u+(u<UC?10:-10)*.4,v])){
   lbox(F,'metal','all',0x5a5e62,cu,cv,0,30,1.2,1.2);lput(F,'box','glow','all',0xf8f4e0,cu,cv,30.5,1.6,1.8,4.2);
   lightSites.push({k:0,x:F.x(cu,cv),y:30,z:F.z(cu,cv),room:'Stadio Nazionale'});
  }
  for(const s of [-1,1]){
   for(const dv of [-3.7,3.7])lput(F,'pole','metal','near',0xf0f0f0,UC+dv,s*50,1.2,.14,2.4,.14);
   lput(F,'box','metal','near',0xf0f0f0,UC,s*50,2.42,7.6,.14,.14);
  }
  signPost(F.x(UC-B-6,10),F.z(UC-B-6,10),F.yaw,'Stadio Nazionale','Stadio e Ospedale');
  landmark(k,F.x(UC,0),F.z(UC,0));
  // Hospital: main block with an emergency bay, ambulances in the yard.
  lpaint(F,160,0,72,80,CAT.concrete);
  building(F,166,-14,36,40,22.6,0xe4e2da,R,{landmark:true});
  lput(F,'box','glow','all',0xd02020,147.85,-14,19,.1,3.2,1);lput(F,'box','glow','all',0xd02020,147.85,-14,19,.1,1,3.2);
  signAt(F,147.8,-4,3.1,'Ospedale Civile','Pronto soccorso');
  lbox(F,'matte','all',0xcfccc4,144,14,3.6,4,8,12,false);
  for(const v of [8.6,19.4]){lput(F,'pole','metal','near',0x3a3e40,140.6,v,1.8,.16,3.6,.16);lsolid(F,140.6,v,0,3.6,.2,.2)}
  for(const [u,v] of [[136,10],[136,17],[150,26],[160,26]])car(F.x(u,v),F.z(u,v),F.yaw+(u>140?Math.PI/2:0),0xe8e8e0);
  for(const s of [-1,1])llamp(F,128,s*30,1,0);
  district(k,{u0:80,bu:32,su:10,bv:30,sv:10,spine:6,lotU:16,lotV:15,gap:2,empty:.1,jitter:2,center:.6,h0:14,h1:30,
   palette:[0x9aa0a6,0xb0b4b0,0x8c9298,0xc0bcb0,0xa8a49c],roof:0,roofChance:0,streetCars:.5,cars:CARS,ground:CAT.side});
 }
 // ---------------------------------------------------------------- supply crates and seal pads
 function supplyCrate(x,z,yaw){
  put('box','matte','near',0x3c4a2e,x,.42,z,1.3,.84,.8,yaw);put('box','matte','near',0x2c3622,x,.87,z,1.36,.06,.86,yaw);
  put('box','glow','all',0xf2c14e,x,.91,z,.5,.03,.14,yaw);
  solid(x,z,0,.9,1.3,.8,yaw,0x3c4a2e);
  const [px,pz]=local(x,z,yaw,0,1.35);
  supply.push({x:px,y:0,z:pz,label:'Rifornimento',district:roomName(px,pz)});
 }
 // Free street spots along a district spine, searched outward from u0.
 function spineSpots(k,u0,u1,r,n){
  const F=frames[k],out=[];
  for(let u=u0;u<u1&&out.length<n;u+=3)for(const v of [3.2,-3.2]){
   if(out.length>=n||!streetSpot(k,u,v,r))continue;
   if(out.some(p=>Math.hypot(p[0]-u,p[1]-v)<40))continue;
   out.push([u,v]);
  }
  return out.map(([u,v])=>[F.x(u,v),F.z(u,v)]);
 }
 function supplies(){
  for(let k=0;k<8;k++){
   for(const [x,z] of spineSpots(k,92,210,2.2,1).concat(spineSpots(k,256,366,2.2,1))){
    const yaw=Math.atan2(x,z)+Math.PI/2;supplyCrate(x,z,yaw);
   }
  }
 }
 const sealCandidates=[];
 function sealSpots(){
  for(let k=0;k<8;k++)for(const [x,z] of spineSpots(k,100,370,2.6,4))sealCandidates.push({x,z,k});
  for(const f of AVENUES)for(const r of [110,190,300]){const [x,z]=polar(r,f+(r%2?1:-1)*0);if(freeSolids(x,0,z,3,2))sealCandidates.push({x,z,k:-1})}
  for(let a=0;a<360;a+=60){const [x,z]=polar(66,a+11);if(freeSolids(x,0,z,3,2))sealCandidates.push({x,z,k:-2})}
 }
 // ---------------------------------------------------------------- ground, sea, sky
 function infrastructure(){
  const g=new T.PlaneGeometry(MAP_OFF*2,MAP_OFF*2).rotateX(-Math.PI/2),ground=new T.Mesh(g,material('ground').full);
  ground.name='Suolo della città';ground.receiveShadow=true;root.add(track(ground,'ground'));resources.push(g);
  const sg=sectorRing(T,300,1300,138,222,42,-.55),sea=new T.Mesh(sg,water);sea.name='Mare';root.add(sea);resources.push(sg);
  const lg=sectorRing(T,400,1300,222,498,96,-.05),land=new T.Mesh(lg,material('matte').full);land.name='Campagna';
  root.add(track(land,'matte'));resources.push(lg);
  const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new T.Color(0x05070c)},low:{value:new T.Color(0x1a1e24)}},
   vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
   fragmentShader:'uniform vec3 top,low;varying vec3 vD;void main(){float h=normalize(vD).y;gl_FragColor=vec4(mix(low,top,smoothstep(-.02,.45,h)),1.);\n#include <colorspace_fragment>\n}'});
  const sky=new T.Mesh(new T.SphereGeometry(130,24,12),skyMat);sky.name='Cielo della città';sky.frustumCulled=false;sky.renderOrder=-10;
  resources.push(sky.geometry,skyMat);
  // Follows the camera and borrows the climate's fog colour for a seamless horizon.
  sky.userData.follows=true;   // stays out of the static freeze below
  sky.onBeforeRender=(renderer,sc,camera)=>{
   sky.position.copy(camera.position);sky.updateMatrixWorld();
   const f=sc.fog;if(f)skyMat.uniforms.low.value.copy(f.color);
   skyMat.uniforms.top.value.copy(skyMat.uniforms.low.value).multiplyScalar(.35);
  };
  root.add(sky);
 }

 // ---------------------------------------------------------------- enterable houses (2.0)
 // Half of the dwellings of the bazar, fortress, residences, park and harbour: the full
 // collider becomes six 0.3 m walls (door side in two pieces plus the lintel) and a ceiling
 // block from 3.2 m up; the near facade splits into the upper storeys and a ground-floor
 // shell. Choice, doors and power sites are seeded: identical on both co-op phones.
 const WALL_T=.3,WALL_H=3.2,DOOR_W=2.8,DOOR_H=2.6;
 const houses=[],powerSites=[];let houseTarget=0,houseShuffled=[],houseNext=0,provisional=[];
 const toWorld=(rec,lx,lz,out)=>{out[0]=rec.x+lx*rec.c+lz*rec.s;out[1]=rec.z-lx*rec.s+lz*rec.c;return out};
 const tw=[0,0];
 function maxShift(rec,f){return (f<2?rec.sx/2:rec.sz/2)-DOOR_W/2-WALL_T-.3}
 // Wall pieces in the house frame: fn(lx,lz,sx,sz,y1,y2). Faces: 0 +z, 1 -z, 2 +x, 3 -x.
 function wallPieces(rec,f,d,fn){
  const hx=rec.sx/2,hz=rec.sz/2,t=WALL_T;
  for(let w=0;w<4;w++){
   const alongX=w<2,sg=w%2?-1:1,cx=alongX?0:sg*(hx-t/2),cz=alongX?sg*(hz-t/2):0,L=alongX?2*hx:2*hz-2*t;
   if(w!==f){fn(cx,cz,alongX?L:t,alongX?t:L,0,WALL_H);continue}
   const a=-L/2,b=L/2,d0=d-DOOR_W/2,d1=d+DOOR_W/2,p1=(a+d0)/2,l1=d0-a,p2=(d1+b)/2,l2=b-d1;
   if(alongX){fn(p1,cz,l1,t,0,WALL_H);fn(p2,cz,l2,t,0,WALL_H);fn(d,cz,DOOR_W,t,DOOR_H,WALL_H)}
   else{fn(cx,p1,t,l1,0,WALL_H);fn(cx,p2,t,l2,0,WALL_H);fn(cx,d,t,DOOR_W,DOOR_H,WALL_H)}
  }
 }
 function faceNormal(rec,f,out){const lx=f===2?1:f===3?-1:0,lz=f===0?1:f===1?-1:0;out[0]=lx*rec.c+lz*rec.s;out[1]=-lx*rec.s+lz*rec.c;return out}
 const fnrm=[0,0];
 function hollow(rec,f,d){
  const walls=[];
  wallPieces(rec,f,d,(lx,lz,sx,sz,y1,y2)=>{toWorld(rec,lx,lz,tw);const o=solid(tw[0],tw[1],y1,y2,sx,sz,rec.yaw,rec.col);o.structure=rec;o.wall=true;walls.push(o)});
  const ceil=solid(rec.x,rec.z,WALL_H,rec.h,rec.sx,rec.sz,rec.yaw,rec.col);ceil.structure=rec;ceil.building=true;walls.push(ceil);
  rec.solid.destroyed=true;rec.walls=walls;rec.face=f;rec.shift=d;
  const hx=rec.sx/2,hz=rec.sz/2;
  toWorld(rec,f===2?hx:f===3?-hx:d,f===0?hz:f===1?-hz:d,tw);faceNormal(rec,f,fnrm);
  rec.door={x:tw[0],z:tw[1],nx:fnrm[0],nz:fnrm[1],w:DOOR_W};
 }
 function unhollow(rec){if(rec.walls)for(const o of rec.walls)o.destroyed=true;rec.walls=null;rec.door=null;rec.solid.destroyed=false}
 // Faces ordered by how open the street is in front of them.
 function faceOrder(rec){
  const score=[0,0,0,0];
  for(let f=0;f<4;f++){
   const hx=rec.sx/2,hz=rec.sz/2;toWorld(rec,f===2?hx:f===3?-hx:0,f===0?hz:f===1?-hz:0,tw);faceNormal(rec,f,fnrm);
   for(const [d,r] of [[1.6,.6],[2.6,1],[5,1.6]]){const x=tw[0]+fnrm[0]*d,z=tw[1]+fnrm[1]*d;if(sample(x,z,0)===0&&freeSolids(x,0,z,r,2))score[f]++}
  }
  return [0,1,2,3].sort((a,b)=>score[b]-score[a]||a-b);
 }
 function hollowProvisional(){
  const R=rng(0x2000C0DE);houseShuffled=houseCands.slice();
  for(let i=houseShuffled.length-1;i>0;i--){const j=Math.floor(R()*(i+1)),t=houseShuffled[i];houseShuffled[i]=houseShuffled[j];houseShuffled[j]=t}
  houseTarget=Math.round(.5*houseCands.length);
  while(provisional.length<houseTarget){const rec=nextHouse();if(!rec)break;provisional.push(rec)}
 }
 function nextHouse(){
  while(houseNext<houseShuffled.length){
   const rec=houseShuffled[houseNext++];
   if(Math.min(rec.sx,rec.sz)<6)continue;
   rec.faces=faceOrder(rec);hollow(rec,rec.faces[0],0);return rec;
  }
  return null;
 }
 // ---------------------------------------------------------------- build
 const t0=Date.now();
 palazzi();bazar();residenze();industria();porto();parco();fortezza();stadio();
 plaza();rings();avenues();supplies();sealSpots();border();
 hollowProvisional();
 // ---------------------------------------------------------------- navigation grid (2 m cells)
 const navFree=new Uint8Array(NC),navH=new Float32Array(NC),navComp=new Int32Array(NC);
 // navRoom: cells inside an enterable house (house index + 1); no spawns, boss drops there.
 const navRoom=new Uint8Array(NC);
 let mainComp=1,compDirty=true,navRevision=0,relabelDeferred=false,relabelAt=0,lastRelabel=-1;
 const cellOf=v=>Math.floor((v+NOFF)/NAV),cellC=i=>-NOFF+(i+.5)*NAV;
 const inGrid=(i,j)=>i>=0&&j>=0&&i<NN&&j<NN;
 function navCell(i,j){
  const x=cellC(i),z=cellC(j),id=j*NN+i;
  navFree[id]=0;
  if(x*x+z*z>(LIMIT-1)*(LIMIT-1))return;
  const h=topHeight(x,z);if(h===undefined)return;
  navH[id]=h;
  // A 1.2 m core on one level, clear of solids by half a metre.
  let e=sample(x+.6,z,h);if(e===undefined||Math.abs(e-h)>.45)return;
  e=sample(x-.6,z,h);if(e===undefined||Math.abs(e-h)>.45)return;
  e=sample(x,z+.6,h);if(e===undefined||Math.abs(e-h)>.45)return;
  e=sample(x,z-.6,h);if(e===undefined||Math.abs(e-h)>.45)return;
  if(freeSolids(x,h,z,.5,1.66))navFree[id]=1;
 }
 // Edges between neighbouring cells: walked at quarter points, so a rail or a kerb wall
 // between two clear cell centres still separates them. Bit 1: east, bit 2: south.
 const navEdge=new Uint8Array(NC);
 function edgeOK(a,b){
  const ha=navH[a],hb=navH[b];if(Math.abs(ha-hb)>.5)return false;
  const ax=cellC(a%NN),az=cellC((a-a%NN)/NN),bx=cellC(b%NN),bz=cellC((b-b%NN)/NN);
  let y=ha;
  for(let k=1;k<=3;k++){
   const t=k/4,x=ax+(bx-ax)*t,z=az+(bz-az)*t,e=sample(x,z,y);
   if(e===undefined||Math.abs(e-y)>.37)return false;
   y=e;if(!freeSolids(x,y,z,.25,1.6))return false;
  }
  return Math.abs(y-hb)<=.37;
 }
 function navEdges(i,j){
  const id=j*NN+i;let m=0;
  if(navFree[id]){if(i+1<NN&&navFree[id+1]&&edgeOK(id,id+1))m|=1;if(j+1<NN&&navFree[id+NN]&&edgeOK(id,id+NN))m|=2}
  // Bit 4: the centre of the square to the south-east is clear too (diagonal moves cross it).
  if((m&3)===3){const x=cellC(i)+NAV/2,z=cellC(j)+NAV/2,y=sample(x,z,navH[id]);if(y!==undefined&&Math.abs(y-navH[id])<.37&&freeSolids(x,y,z,.3,1.6))m|=4}
  navEdge[id]=m;
 }
 for(let j=0;j<NN;j++)for(let i=0;i<NN;i++)navCell(i,j);
 for(let j=0;j<NN;j++)for(let i=0;i<NN;i++)navEdges(i,j);
 const DI=[1,-1,0,0,1,1,-1,-1],DJ=[0,0,1,-1,1,-1,1,-1],DC=[1,1,1,1,SQ2,SQ2,SQ2,SQ2];
 const east=id=>(navEdge[id]&1)!==0,south=id=>(navEdge[id]&2)!==0;
 // Neighbour n of cell id, or -1. A diagonal needs all four sides of its square.
 function link(id,n){
  const i=id%NN,j=(id-i)/NN,ni=i+DI[n],nj=j+DJ[n];
  if(!inGrid(ni,nj))return -1;
  const m=nj*NN+ni;
  switch(n){
   case 0:return east(id)?m:-1;
   case 1:return east(m)?m:-1;
   case 2:return south(id)?m:-1;
   case 3:return south(m)?m:-1;
  }
  const a=j*NN+ni,b=nj*NN+i;   // the two orthogonal corners
  const ok=(DI[n]>0?east(id)&&east(b):east(a)&&east(m))&&(DJ[n]>0?south(id)&&south(a):south(b)&&south(m));
  return ok&&(navEdge[Math.min(j,nj)*NN+Math.min(i,ni)]&4)?m:-1;
 }
 const queue=new Int32Array(NC);
 // compSize[label]: cells per component, kept for the local merge in refreshNav.
 const compSize=new Int32Array(NC+1);let labels=0;
 function labelComponents(){
  navComp.fill(0);compSize.fill(0);let label=0,best=0;
  for(let s=0;s<NC;s++){
   if(!navFree[s]||navComp[s])continue;
   label++;let head=0,tail=0,size=0;queue[tail++]=s;navComp[s]=label;
   while(head<tail){const id=queue[head++];size++;for(let n=0;n<4;n++){const m=link(id,n);if(m>=0&&!navComp[m]){navComp[m]=label;queue[tail++]=m}}}
   compSize[label]=size;
   if(size>best){best=size;mainComp=label}
  }
  labels=label;compDirty=false;relabelDeferred=false;lastRelabel=clock.value;
 }
 labelComponents();
 const freeCount=()=>{let n=0;for(let i=0;i<NC;i++)n+=navFree[i];return n};
 // A relabel caused by a collapse waits for update() (next frame, at most one every 0.5 s).
 function ensureComponents(){if(compDirty&&!(relabelDeferred&&clock.value<relabelAt))labelComponents()}
 // Nearest walkable cell to (x,z) within `reach` cells, optionally of one component and near height y.
 function nearestCell(x,z,reach=4,comp=0,y=null,outdoor=false){
  const ci=cellOf(x),cj=cellOf(z);let best=-1,bd=Infinity;
  for(let r=0;r<=reach;r++){
   for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){
    if(Math.max(Math.abs(di),Math.abs(dj))!==r)continue;
    const i=ci+di,j=cj+dj;if(!inGrid(i,j))continue;const id=j*NN+i;
    if(!navFree[id]||(comp&&navComp[id]!==comp)||(y!==null&&Math.abs(navH[id]-y)>1.2)||(outdoor&&navRoom[id]))continue;
    const d=(cellC(i)-x)**2+(cellC(j)-z)**2;if(d<bd){bd=d;best=id}
   }
   if(best>=0&&r*NAV>=Math.sqrt(bd)-NAV)return best;
  }
  return best;
 }
 // A* on the grid (octile metric, mildly weighted), bounded expansions.
 const aG=new Float32Array(NC),aP=new Int32Array(NC),aS=new Uint32Array(NC),aClosed=new Uint32Array(NC);
 const HEAP=1<<16,heapId=new Int32Array(HEAP),heapF=new Float32Array(HEAP);
 let aGen=0,heapN=0;
 function hpush(id,f){
  if(heapN>=HEAP)return;
  let i=heapN++;
  while(i){const p=(i-1)>>1;if(heapF[p]<=f)break;heapF[i]=heapF[p];heapId[i]=heapId[p];i=p}
  heapF[i]=f;heapId[i]=id;
 }
 function hpop(){
  const top=heapId[0];heapN--;
  if(heapN){
   const f=heapF[heapN],id=heapId[heapN];let i=0;
   while(i*2+1<heapN){let j=i*2+1;if(j+1<heapN&&heapF[j+1]<heapF[j])j++;if(heapF[j]>=f)break;heapF[i]=heapF[j];heapId[i]=heapId[j];i=j}
   heapF[i]=f;heapId[i]=id;
  }
  return top;
 }
 function octile(a,b){const ai=a%NN,bi=b%NN,dx=Math.abs(ai-bi),dz=Math.abs((a-ai)/NN-(b-bi)/NN);return Math.max(dx,dz)+(SQ2-1)*Math.min(dx,dz)}
 let lastExpanded=0;
 function astar(s,t,limit=ASTAR_LIMIT,w=1.3){
  aGen++;heapN=0;aG[s]=0;aP[s]=-1;aS[s]=aGen;hpush(s,octile(s,t)*w);
  let expanded=0;
  while(heapN){
   const id=hpop();
   if(aClosed[id]===aGen)continue;aClosed[id]=aGen;
   if(id===t){lastExpanded=expanded;return true}
   if(++expanded>limit)break;
   const g=aG[id];
   for(let n=0;n<8;n++){
    const m=link(id,n);if(m<0||aClosed[m]===aGen)continue;
    const ng=g+DC[n];
    if(aS[m]===aGen&&aG[m]<=ng)continue;
    aS[m]=aGen;aG[m]=ng;aP[m]=id;hpush(m,ng+octile(m,t)*w);
   }
  }
  lastExpanded=expanded;return false;
 }
 // Cells of the last search from t back to s, appended to `pts` as [x,z,y] in forward order.
 function collect(s,t,pts){
  const start=pts.length;
  for(let id=t;id>=0&&id!==s;id=aP[id])pts.push([cellC(id%NN),cellC((id-id%NN)/NN),navH[id]]);
  const tail=pts.splice(start).reverse();for(const p of tail)pts.push(p);
 }
 // Straight walk on the grid with exact clearance (r) against solids every 30 cm.
 function lineFree(x0,z0,y0,x1,z1,r=.3,skip=.9){
  const len=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.ceil(len/.3));let last=y0,lastCell=-1;
  for(let k=1;k<=n;k++){
   const t=k/n,x=x0+(x1-x0)*t,z=z0+(z1-z0)*t,i=cellOf(x),j=cellOf(z);
   if(!inGrid(i,j))return false;
   const id=j*NN+i,edge=t*len<skip||(1-t)*len<skip;
   if(id!==lastCell){
    if(!navFree[id]&&!edge)return false;
    lastCell=id;
   }
   const y=sample(x,z,last);
   if(y===undefined||Math.abs(y-last)>.37)return false;
   if(!freeSolids(x,y,z,r,1.5))return false;
   last=y;
  }
  return true;
 }
 // ---------------------------------------------------------------- houses: door validation, then the static build
 // Every chosen house must open on the main walkable network. A local search from the room
 // reaches a labelled street cell; otherwise the door slides ±0.7 m, then moves to another
 // face, and in the end the house is dropped for the next candidate.
 function renav(rec){
  const r=Math.max(rec.sx,rec.sz)*.75+2.5,i0=Math.max(0,cellOf(rec.x-r)),i1=Math.min(NN-1,cellOf(rec.x+r)),j0=Math.max(0,cellOf(rec.z-r)),j1=Math.min(NN-1,cellOf(rec.z+r));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)navCell(i,j);
  for(let j=Math.max(0,j0-1);j<=j1;j++)for(let i=Math.max(0,i0-1);i<=i1;i++)navEdges(i,j);
 }
 function insideHouse(rec,id,m){
  const dx=cellC(id%NN)-rec.x,dz=cellC((id-id%NN)/NN)-rec.z,lx=rec.c*dx-rec.s*dz,lz=rec.s*dx+rec.c*dz;
  return Math.abs(lx)<rec.sx/2+m&&Math.abs(lz)<rec.sz/2+m;
 }
 function houseLinked(rec){
  const s=nearestCell(rec.x,rec.z,1);if(s<0||!insideHouse(rec,s,0))return false;
  aGen++;let head=0,tail=0;queue[tail++]=s;aClosed[s]=aGen;
  while(head<tail&&tail<1200){
   const id=queue[head++];
   if(!insideHouse(rec,id,1.2)&&navComp[id]===mainComp)return true;
   for(let n=0;n<4;n++){const m=link(id,n);if(m>=0&&aClosed[m]!==aGen){aClosed[m]=aGen;queue[tail++]=m}}
  }
  return false;
 }
 function tryLink(rec){
  if(houseLinked(rec))return true;
  for(const f of rec.faces){
   const lim=maxShift(rec,f);
   for(const d of [0,.7,-.7]){
    if(Math.abs(d)>lim||(f===rec.faces[0]&&d===0))continue;
    unhollow(rec);hollow(rec,f,d);renav(rec);
    if(houseLinked(rec))return true;
   }
  }
  return false;
 }
 const houseList=[];
 {
  const work=provisional.slice();
  for(let w=0;w<work.length;w++){
   const rec=work[w];
   if(tryLink(rec)){houseList.push(rec);continue}
   unhollow(rec);renav(rec);
   if(houseList.length+work.length-w-1<houseTarget){const next=nextHouse();if(next){renav(next);work.push(next)}}
  }
  houseList.sort((a,b)=>a.id-b.id);
  labelComponents();
 }
 let houseLinkedCount=0;
 function finalizeHouses(){
  const swatch=[0x6a4a2e,0x5a3e26,0x7a5434,0x4e3a2a,0x3e4a52];
  for(const rec of houseList){
   const id=houses.length,d=DISTRICTS[rec.block],hx=rec.sx/2,hz=rec.sz/2;
   rec.house=id;
   // Room cells (inside the walls) and the connectivity statistic.
   const r=Math.max(hx,hz)+1,i0=cellOf(rec.x-r),i1=cellOf(rec.x+r),j0=cellOf(rec.z-r),j1=cellOf(rec.z+r);
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const cid=j*NN+i,dx=cellC(i)-rec.x,dz=cellC(j)-rec.z,lx=rec.c*dx-rec.s*dz,lz=rec.s*dx+rec.c*dz;
    if(Math.abs(lx)<hx-WALL_T&&Math.abs(lz)<hz-WALL_T)navRoom[cid]=id+1;
   }
   const c0=nearestCell(rec.x,rec.z,1);if(c0>=0&&navComp[c0]===mainComp)houseLinkedCount++;
   // Near facade: upper storeys plus a ground-floor shell with the doorway (same batch).
   forceChunk=chunkAt(rec.x,rec.z);
   reshapeRef(rec.refs[0],rec.x,(WALL_H+rec.h)/2,rec.z,rec.sx,rec.h-WALL_H,rec.sz,rec.yaw);
   activeStruct=rec;
   wallPieces(rec,rec.face,rec.shift,(lx,lz,sx,sz,y1,y2)=>{toWorld(rec,lx,lz,tw);put('box','facade','near',rec.col,tw[0],(y1+y2)/2,tw[1],sx,y2-y1,sz,rec.yaw)});
   activeStruct=null;
   // Door: two wooden leaves ajar at 75° against the inner wall. Bullets and the camera
   // stop on them, walkers pass (noWalk): the navigation keeps the doorway open.
   const dr=rec.door,ax=-dr.nz,az=dr.nx,col=swatch[rec.id%swatch.length];
   rec.doorProp=prop('door',60,'wood',col,false,()=>{
    for(const sg of [-1,1]){
     const hxp=dr.x-dr.nx*WALL_T+ax*sg*(DOOR_W/2-.05),hzp=dr.z-dr.nz*WALL_T+az*sg*(DOOR_W/2-.05);
     const c75=Math.cos(75*D2R),s75=Math.sin(75*D2R),ex=-sg*ax*c75-dr.nx*s75,ez=-sg*az*c75-dr.nz*s75;
     const cx=hxp+ex*.68,cz=hzp+ez*.68,yaw=Math.atan2(-ez,ex);
     put('box','facade','near',col,cx,1.25,cz,1.36,2.5,.07,yaw);
     solid(cx,cz,0,2.5,1.36,.07,yaw,col).noWalk=true;
    }
   });
   rec.doorProp.house=id;
   forceChunk=null;
   const site={id:powerSites.length,house:id,district:d.id,x:rec.x,y:.52,z:rec.z};powerSites.push(site);
   houses.push({id,district:d.id,districtName:d.name,x:rec.x,z:rec.z,yaw:rec.yaw,sx:rec.sx,sz:rec.sz,floors:rec.floors,
    door:{x:dr.x,z:dr.z,nx:dr.nx,nz:dr.nz,w:DOOR_W},site:site.id,structure:rec.id});
  }
 }
 finalizeHouses();
 flush();hideLate();infrastructure();
 // Ground texture from the category map (alpha = surface pattern for the shader).
 {const d=groundMap.image.data;for(let i=0;i<cat.length;i++){const c=CAT_RGBA[cat[i]],o=i*4;d[o]=c[0];d[o+1]=c[1];d[o+2]=c[2];d[o+3]=c[3]}groundMap.needsUpdate=true}
 // Plaza lamps first: the lighting FX drives only the first sites of the list.
 lightSites.sort((a,b)=>(a.x*a.x+a.z*a.z)-(b.x*b.x+b.z*b.z));
 for(let i=0;i<lightSites.length;i++)lightSites[i].index=i;
 const buildMs=Date.now()-t0;
 // ---------------------------------------------------------------- road graph (long routes)
 const roads=[];
 function roadNode(x,z){
  const id=nearestCell(x,z,4,mainComp);if(id<0)return;
  const nx=cellC(id%NN),nz=cellC((id-id%NN)/NN);
  if(roads.some(n=>(n.x-nx)**2+(n.z-nz)**2<64))return;
  roads.push({id,x:nx,z:nz,y:navH[id],links:[]});
 }
 for(let a=0;a<360;a+=22.5){roadNode(...polar(66,a));roadNode(...polar(30,a+11.25))}
 for(let a=0;a<360;a+=7.5){roadNode(...polar(234,a));roadNode(...polar(384,a))}
 for(const f of AVENUES)for(const r of [105,145,185,280,330])roadNode(...polar(r,f));
 for(let k=0;k<8;k++)for(let u=90;u<=370;u+=28)roadNode(frames[k].x(u,0),frames[k].z(u,0));
 for(let a=0;a<roads.length;a++)for(let b=a+1;b<roads.length;b++){
  const A=roads[a],B=roads[b],d=Math.hypot(A.x-B.x,A.z-B.z);
  if(d>64||!lineFree(A.x,A.z,A.y,B.x,B.z,.3,0))continue;
  A.links.push([b,d]);B.links.push([a,d]);
 }
 const roadDist=new Float32Array(roads.length),roadPrev=new Int32Array(roads.length),roadDone=new Uint8Array(roads.length);
 function roadPath(a,b){
  roadDist.fill(Infinity);roadPrev.fill(-1);roadDone.fill(0);roadDist[a]=0;
  for(;;){
   let u=-1,best=Infinity;
   for(let i=0;i<roads.length;i++)if(!roadDone[i]&&roadDist[i]<best){best=roadDist[i];u=i}
   if(u<0||u===b)break;roadDone[u]=1;
   for(const [v,d] of roads[u].links)if(best+d<roadDist[v]){roadDist[v]=best+d;roadPrev[v]=u}
  }
  if(!(roadDist[b]<Infinity))return null;
  const out=[];for(let i=b;i>=0;i=roadPrev[i])out.push(i);return out.reverse();
 }
 // Closest road node reachable from cell `id` by a short grid search.
 function roadAccess(id,x,z){
  const order=roads.map((n,i)=>[i,(n.x-x)**2+(n.z-z)**2]).filter(e=>e[1]<120*120).sort((a,b)=>a[1]-b[1]);
  for(let q=0;q<order.length&&q<6;q++){const n=roads[order[q][0]];if(astar(id,n.id,2500,1.2))return order[q][0]}
  return -1;
 }
 // ---------------------------------------------------------------- seals, spawns, landmarks on the walkable network
 const point=(x,y,z)=>({x,y,z});
 const sealPairs=[];
 {
  const ok=[];
  for(const c of sealCandidates){const id=nearestCell(c.x,c.z,3,mainComp);if(id>=0)ok.push({x:cellC(id%NN),z:cellC((id-id%NN)/NN),k:c.k})}
  const used=new Uint8Array(ok.length);
  for(let a=0;a<ok.length&&sealPairs.length<12;a++){
   if(used[a])continue;
   let pick=-1,score=-Infinity;
   for(let b=0;b<ok.length;b++){
    if(b===a||used[b])continue;
    const d=Math.hypot(ok[a].x-ok[b].x,ok[a].z-ok[b].z);if(d<60||d>140)continue;
    const sc=-Math.abs(d-100)+(ok[a].k!==ok[b].k?15:0);if(sc>score){score=sc;pick=b}
   }
   if(pick<0)continue;used[a]=used[pick]=1;
   sealPairs.push([{x:ok[a].x,z:ok[a].z},{x:ok[pick].x,z:ok[pick].z}]);
  }
 }
 // Seal pads (stone discs) and their glowing rings, driven by open.setSeal().
 const sealPads=new T.InstancedMesh(unit.cyl,material('matte').full,Math.max(1,sealPairs.length*2));
 const sealRings=new T.InstancedMesh(unit.ring,material('beacon').full,Math.max(1,sealPairs.length*2));
 sealPads.name='Basamenti dei Sigilli';sealRings.name='Sigilli';sealRings.frustumCulled=false;
 sealRings.instanceMatrix.setUsage(T.DynamicDrawUsage);
 sealPairs.forEach((pair,i)=>pair.forEach((s,j)=>{
  const n=i*2+j;_m.compose(_p.set(s.x,.03,s.z),_q.identity(),_s.set(3.6,.06,3.6));sealPads.setMatrixAt(n,_m);sealPads.setColorAt(n,_c.setHex(0x3a3630));
  _m.makeScale(0,0,0);sealRings.setMatrixAt(n,_m);sealRings.setColorAt(n,_c.setHex(0xffc24a));
 }));
 if(!sealPairs.length){sealPads.count=0;sealRings.count=0}
 sealPads.computeBoundingSphere();root.add(track(sealPads,'matte'),sealRings);
 function setSeal(pair,side,level=1){
  const n=pair*2+side;if(!(n>=0&&n<sealPairs.length*2))return;
  const s=sealPairs[pair][side],l=clamp(+level||0,0,1);
  if(l>0)_m.compose(_p.set(s.x,.12,s.z),_q.identity(),_s.set(3.4,3.4*(.4+.6*l),3.4));else _m.makeScale(0,0,0);
  sealRings.setMatrixAt(n,_m);sealRings.setColorAt(n,_c.setRGB(1,.55+.45*l,.2+.8*l*l));
  sealRings.instanceMatrix.needsUpdate=true;sealRings.instanceColor.needsUpdate=true;
 }
 // ---------------------------------------------------------------- low level queries
 function canSpawnAt(p){
  if(!p||p.x*p.x+p.z*p.z>(LIMIT-.5)**2)return false;
  const y=sample(p.x,p.z,p.y);
  return y!==undefined&&Math.abs(y-p.y)<.025&&free(p.x,p.y,p.z,.34);
 }
 function nearestFree(x,z,out){
  ensureComponents();
  const id=nearestCell(x,z,40,mainComp,null,true);if(id<0)return null;
  out=out||{x:0,y:0,z:0};out.x=cellC(id%NN);out.z=cellC((id-id%NN)/NN);out.y=navH[id];return out;
 }
 for(const p of landmarks){
  if(canSpawnAt(p)&&navComp[nearestCell(p.x,p.z,1)]===mainComp)continue;
  const q=nearestFree(p.x,p.z);if(q){p.x=q.x;p.y=q.y;p.z=q.z}
 }
 for(const s of supply)s.y=support(s.x,s.z,0);
 for(let k=0;k<8;k++){
  for(const [x,z] of spineSpots(k,120,360,1.2,2)){const y=support(x,z,0);spawns.push({id:DISTRICTS[k].id+'-'+spawns.length,name:DISTRICTS[k].name,label:DISTRICTS[k].name,x,y,z})}
  for(const [x,z] of spineSpots(k,170,250,1.2,1))akAmmo.push(point(x,support(x,z,0),z));
 }
 const rooms=[{name:'Piazza Grande',k:0,y:0,x1:-45,x2:45,z1:-45,z2:45,sector:'A',covered:false}];
 DISTRICTS.forEach((d,k)=>{
  let x1=Infinity,x2=-Infinity,z1=Infinity,z2=-Infinity;
  for(const r of [76,LIMIT])for(let a=-22.5;a<=22.5;a+=4.5){const [x,z]=polar(r,d.angle+a);x1=Math.min(x1,x);x2=Math.max(x2,x);z1=Math.min(z1,z);z2=Math.max(z2,z)}
  rooms.push({name:d.name,k:0,y:0,x1,x2,z1,z2,sector:'A',covered:false});
 });
 // ---------------------------------------------------------------- rays (8 m hash DDA, oriented boxes, ground plane)
 let serial=0,entryAxis=-1,entrySide=0;
 let hitKind='',hitSolid=null,hitNx=0,hitNy=0,hitNz=0,hitAxis=-1,hitSide=0;
 const groundSlab={kind:'slab',x1:-RADIUS,x2:RADIUS,y1:-1,y2:0,cx:0,cz:0,c:1,s:0,hx:RADIUS,hz:RADIUS,exact:true,tint:0x55575a,prop:null,destroyed:false,ground:true,seen:0};
 const la=point(0,0,0),lb=point(0,0,0),obb={x1:0,x2:0,y1:0,y2:0,z1:0,z2:0};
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
  }
  entryAxis=axis;entrySide=side;return near;
 }
 function hitOBB(o,a,b){
  const c=o.c,s=o.s;
  la.x=(a.x-o.cx)*c-(a.z-o.cz)*s;la.z=(a.x-o.cx)*s+(a.z-o.cz)*c;la.y=a.y;
  lb.x=(b.x-o.cx)*c-(b.z-o.cz)*s;lb.z=(b.x-o.cx)*s+(b.z-o.cz)*c;lb.y=b.y;
  obb.x1=-o.hx;obb.x2=o.hx;obb.z1=-o.hz;obb.z2=o.hz;obb.y1=o.y1;obb.y2=o.y2;
  return boxEntry(la,lb,obb);
 }
 function groundAt(x,z){
  if(x*x+z*z>RADIUS*RADIUS)return false;
  const list=surfHash[hcell(z)*HN+hcell(x)];
  if(list)for(let i=0;i<list.length;i++){
   const s=list[i],dx=x-s.cx,dz=z-s.cz;
   if(s.circle){if(dx*dx+dz*dz<s.r2)return false;continue}
   if(!s.void)continue;
   const lu=s.c*dx-s.s*dz,lv=s.s*dx+s.c*dz;if(lu>=-s.hu&&lu<=s.hu&&lv>=-s.hv&&lv<=s.hv)return false;
  }
  return true;
 }
 function record(o){
  hitSolid=o;hitKind=o.ground?'slab':o.prop?'prop':'solid';hitAxis=entryAxis;hitSide=entrySide;
  const lx=entryAxis===0?entrySide:0,ly=entryAxis===1?entrySide:0,lz=entryAxis===2?entrySide:0;
  hitNx=o.c*lx+o.s*lz;hitNy=ly;hitNz=-o.s*lx+o.c*lz;
 }
 function firstSurface(a,b,any=false,rec=false,ignoreProps=false){
  let nearest=1;const ser=++serial;
  if(rec){hitKind='';hitSolid=null;hitAxis=-1}
  if(a.y>=0&&b.y<0){
   const t=Math.max(.0006,a.y/(a.y-b.y));
   if(t<nearest&&groundAt(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)){
    nearest=t;if(any)return nearest;
    if(rec){entryAxis=1;entrySide=1;record(groundSlab)}
   }
  }
  const dx=b.x-a.x,dz=b.z-a.z;
  let i=hcell(a.x),j=hcell(a.z);const bi=hcell(b.x),bj=hcell(b.z),si=dx>0?1:dx<0?-1:0,sj=dz>0?1:dz<0?-1:0;
  const tdx=si?CELL/Math.abs(dx):Infinity,tdz=sj?CELL/Math.abs(dz):Infinity;
  let tx=si?((i+(si>0?1:0))*CELL-HOFF-a.x)/dx:Infinity,tz=sj?((j+(sj>0?1:0))*CELL-HOFF-a.z)/dz:Infinity,tIn=0;
  for(let guard=0;guard<4*HN;guard++){
   if(tIn>=nearest)break;
   const list=hash[j*HN+i];
   if(list)for(let k=0;k<list.length;k++){
    const o=list[k];if(o.seen===ser)continue;o.seen=ser;
    if(o.destroyed||(o.propOnlyRay&&any)||(ignoreProps&&o.prop))continue;
    const t=hitOBB(o,a,b);
    if(t<nearest){nearest=t;if(rec)record(o);if(any)return nearest}
   }
   if(i===bi&&j===bj)break;
   if(tx<tz){tIn=tx;tx+=tdx;i+=si}else{tIn=tz;tz+=tdz;j+=sj}
   if(i<0||j<0||i>=HN||j>=HN)break;
  }
  return nearest;
 }
 function clearLine(a,b){return firstSurface(a,b,true)===1}
 function wavePath(a,b){return firstSurface(a,b,false,false,true)}
 const rEnd=point(0,0,0);
 function rayDistance(a,d,range){rEnd.x=a.x+d.x*range;rEnd.y=a.y+d.y*range;rEnd.z=a.z+d.z*range;return firstSurface(a,rEnd)*range}
 function probe(o,dir,range){
  const end=point(o.x+dir.x*range,o.y+dir.y*range,o.z+dir.z*range),f=firstSurface(o,end,false,true);
  if(f>=1||!hitSolid)return null;
  const distance=f*range,p=point(o.x+dir.x*distance,o.y+dir.y*distance,o.z+dir.z*distance);
  const n=hitAxis>=0?point(hitNx,hitNy,hitNz):point(-dir.x,-dir.y,-dir.z);
  return {kind:hitKind,prop:hitSolid.prop||null,solid:hitSolid,axis:hitAxis,side:hitSide,point:p,normal:n,distance};
 }
 // Shared result, consumed immediately by the blood FX (never retained).
 const bloodEnd=point(0,0,0),bloodHit={point:point(0,0,0),normal:point(0,0,0),distance:0,kind:'',solid:null,coreCell:null};
 function bloodProbe(a,d,range){
  if(!(range>0)||!Number.isFinite(a.x+a.y+a.z+d.x+d.y+d.z+range))return null;
  range=Math.min(range,12);
  bloodEnd.x=a.x+d.x*range;bloodEnd.y=a.y+d.y*range;bloodEnd.z=a.z+d.z*range;
  const f=firstSurface(a,bloodEnd,false,true);
  if(f>=1||!hitSolid)return null;
  const p=bloodHit.point,n=bloodHit.normal;
  p.x=a.x+d.x*range*f;p.y=a.y+d.y*range*f;p.z=a.z+d.z*range*f;
  if(hitAxis>=0){n.x=hitNx;n.y=hitNy;n.z=hitNz}else{n.x=-d.x;n.y=-d.y;n.z=-d.z}
  bloodHit.kind=hitKind;bloodHit.solid=hitSolid;bloodHit.distance=f*range;
  return bloodHit;
 }
 function bloodDistance(a,d,range){return bloodProbe(a,d,range)?.distance??range}
 // ---------------------------------------------------------------- camera sweep (same contract as worlds.js)
 let ccNearest=1,ccPush=0,ccHit=null,ccR=0;
 function sweep(x,y,z,dx,dy,dz,x1,x2,y1,y2,z1,z2,c,s){
  x1-=ccR;x2+=ccR;y1-=ccR;y2+=ccR;z1-=ccR;z2+=ccR;
  let enter=0,exit=ccNearest,axis=-1,sign=0,depth=0;
  if(x>x1&&x<x2&&y>y1&&y<y2&&z>z1&&z<z2){
   if(!ccHit){ccNearest=0;return}
   depth=Infinity;
   for(let i=0;i<3;i++){
    const low=i===0?x-x1:i===1?y-y1:z-z1,high=i===0?x2-x:i===1?y2-y:z2-z;
    if(low<depth){depth=low;axis=i;sign=-1}
    if(high<depth){depth=high;axis=i;sign=1}
   }
   if(ccNearest===0&&depth<=ccPush)return;
  }else{
   for(let i=0;i<3;i++){
    const o=i===0?x:i===1?y:z,d=i===0?dx:i===1?dy:dz,lo=i===0?x1:i===1?y1:z1,hi=i===0?x2:i===1?y2:z2;
    if(Math.abs(d)<1e-10){if(o<=lo||o>=hi)return;continue}
    const from=(lo-o)/d,to=(hi-o)/d,t=Math.min(from,to);
    if(t>=enter){enter=t;axis=i;sign=from<to?-1:1}
    exit=Math.min(exit,Math.max(from,to));
    if(enter>=exit)return;
   }
   if(axis<0||enter>=ccNearest)return;
  }
  ccNearest=enter;ccPush=depth;
  if(ccHit){const nx=axis===0?sign:0,ny=axis===1?sign:0,nz=axis===2?sign:0;ccHit.x=c*nx+s*nz;ccHit.y=ny;ccHit.z=-s*nx+c*nz;ccHit.depth=depth}
 }
 function cameraCast(a,b,r,hit){
  ccNearest=1;ccPush=0;ccHit=hit||null;ccR=r;
  if(hit){hit.x=hit.y=hit.z=hit.depth=0}
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  const minX=Math.min(a.x,b.x)-r,maxX=Math.max(a.x,b.x)+r,minY=Math.min(a.y,b.y)-r,maxY=Math.max(a.y,b.y)+r,minZ=Math.min(a.z,b.z)-r,maxZ=Math.max(a.z,b.z)+r;
  if(minY<0&&groundAt(a.x,a.z))sweep(a.x,a.y,a.z,dx,dy,dz,minX-1,maxX+1,-2,0,minZ-1,maxZ+1,1,0);
  const ser=++serial,i0=hcell(minX),i1=hcell(maxX),j0=hcell(minZ),j1=hcell(maxZ);
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const list=hash[j*HN+i];if(!list)continue;
   for(let k=0;k<list.length;k++){
    const o=list[k];if(o.seen===ser)continue;o.seen=ser;
    if(o.destroyed||o.propOnlyRay||minX>o.x2||maxX<o.x1||minY>o.y2||maxY<o.y1||minZ>o.z2||maxZ<o.z1)continue;
    const c=o.c,s=o.s,px=a.x-o.cx,pz=a.z-o.cz;
    sweep(px*c-pz*s,a.y,px*s+pz*c,dx*c-dz*s,dy,dx*s+dz*c,-o.hx,o.hx,o.y1,o.y2,-o.hz,o.hz,c,s);
    if(!hit&&ccNearest===0)return 0;
   }
  }
  return ccNearest;
 }
 // ---------------------------------------------------------------- ragdoll push-out
 const lo=point(0,0,0),lf=point(0,0,0);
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
  let hit=false;const ser=++serial;
  const i0=hcell(o.x-r),i1=hcell(o.x+r),j0=hcell(o.z-r),j1=hcell(o.z+r);
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const list=hash[j*HN+i];if(!list)continue;
   for(let k=0;k<list.length;k++){
    const s=list[k];if(s.seen===ser)continue;s.seen=ser;
    if(s.destroyed||s.propOnlyRay||s.noWalk||s.y2<=floorY+.12||s.y1>=o.y+r||s.y2<=o.y-r||o.x+r<=s.x1||o.x-r>=s.x2||o.z+r<=s.z1||o.z-r>=s.z2)continue;
    const c=s.c,sn=s.s;
    let px=o.x-s.cx,pz=o.z-s.cz;lo.x=px*c-pz*sn;lo.z=px*sn+pz*c;lo.y=o.y;
    px=from.x-s.cx;pz=from.z-s.cz;lf.x=px*c-pz*sn;lf.z=px*sn+pz*c;lf.y=from.y;
    obb.x1=-s.hx;obb.x2=s.hx;obb.z1=-s.hz;obb.z2=s.hz;obb.y1=s.y1;obb.y2=s.y2;
    if(boxOut(lo,lf,r,obb)){o.x=s.cx+c*lo.x+sn*lo.z;o.z=s.cz-sn*lo.x+c*lo.z;hit=true}
   }
  }
  const d2=o.x*o.x+o.z*o.z;
  if(d2>(LIMIT+.5)**2){const k=(LIMIT+.5)/Math.sqrt(d2);o.x*=k;o.z*=k;hit=true}
  return hit;
 }
 // ---------------------------------------------------------------- movement
 let stX=0,stY=0,stZ=0;
 // One sub-step. Beyond r=392 a step may only bring the walker back inside.
 function stepTo(x0,y0,z0,dx,dz,r,allowDrop,height){
  const x=x0+dx,z=z0+dz,d2=x*x+z*z;
  if(d2>L2&&d2>=x0*x0+z0*z0)return false;
  const y=sample(x,z,y0);
  if(y===undefined)return false;
  if(Math.abs(y-y0)<=.32&&(free(x,y,z,r,height)||allowDrop&&ledge(x,y,z,r,height))){stX=x;stY=y;stZ=z;return true}
  // Off a ledge: keep the height, gravity in main.js does the rest.
  if(allowDrop&&y<y0-.32&&freeSolids(x,y0,z,r,height)){stX=x;stY=y0;stZ=z;return true}
  return false;
 }
 // Like free(), but a lower floor under the body's edge is fine: the player may walk off a ledge.
 function ledge(x,y,z,r,height){
  const lim=Math.max(.37,r*1.22);
  let el=sample(x+r,z,y);if(el===undefined||el>y+lim)return false;
  el=sample(x-r,z,y);if(el===undefined||el>y+lim)return false;
  el=sample(x,z+r,y);if(el===undefined||el>y+lim)return false;
  el=sample(x,z-r,y);if(el===undefined||el>y+lim)return false;
  return freeSolids(x,y,z,r,height);
 }
 const C45=Math.SQRT1_2;
 function move(p,dx,dz,r=.30,allowDrop=false,height=1.66){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.14)),sx=dx/n,sz=dz/n;
  let x=p.x,y=p.y,z=p.z;
  for(let i=0;i<n;i++){
   const major=Math.abs(sx)>=Math.abs(sz);
   if(stepTo(x,y,z,sx,sz,r,allowDrop,height)||
      (major?stepTo(x,y,z,sx,0,r,allowDrop,height)||stepTo(x,y,z,0,sz,r,allowDrop,height)
            :stepTo(x,y,z,0,sz,r,allowDrop,height)||stepTo(x,y,z,sx,0,r,allowDrop,height))||
      // Slanted walls: slide along either diagonal of the wish direction.
      stepTo(x,y,z,(sx-sz)*C45*C45,(sz+sx)*C45*C45,r,allowDrop,height)||
      stepTo(x,y,z,(sx+sz)*C45*C45,(sz-sx)*C45*C45,r,allowDrop,height)){x=stX;y=stY;z=stZ}
   else break;
  }
  return point(x,y,z);
 }
 // ---------------------------------------------------------------- decals (lazy, only with a DOM)
 const markMats={},markPlane=new T.PlaneGeometry(1,1);resources.push(markPlane);
 const decal=new T.Object3D(),nTmp=new T.Vector3(),zAxis=new T.Vector3(0,0,1),upX=new T.Vector3(),upY=new T.Vector3(),upM=new T.Matrix4(),worldUp=new T.Vector3(0,1,0);
 const ZERO=new T.Matrix4().makeScale(0,0,0),tint=new T.Color(),white=new T.Color(1,1,1),bloodTint=new T.Color();
 let markSeed=4111;const markRandom=()=>(markSeed=markSeed*16807%2147483647)/2147483647;
 function markMaterial(kind){
  if(!markMats[kind]){
   const tex=new T.CanvasTexture(markCanvas(kind==='plaster'?'hole':kind,kind.length*977+13));tex.colorSpace=T.SRGBColorSpace;
   markMats[kind]=new T.MeshLambertMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
   resources.push(tex,markMats[kind]);
  }
  return markMats[kind];
 }
 const markSets=[];   // every decal set, for the sweep of a collapsing building
 function decalSet(kind,cap,name){
  const mesh=new T.InstancedMesh(markPlane,markMaterial(kind),cap);mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=2;mesh.name=name;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.setColorAt(0,white);root.add(mesh);
  const set={mesh,cap,serial:0,owner:new Array(cap).fill(null)};markSets.push(set);
  return set;
 }
 let bloodSplats=null,bloodStains=null,bloodRuns=null,marks=null,scorches=null;
 function bloodSets(){
  if(!img||bloodSplats)return;
  bloodSplats=decalSet('blood',600,'Sangue sulle superfici');bloodStains=decalSet('bloodDrop',140,'Gocce sulle superfici');bloodRuns=decalSet('streak',24,'Colature');
 }
 function orient(p,n,size,lift,spin,tall){
  nTmp.set(n.x,n.y,n.z).normalize();
  decal.position.set(p.x+nTmp.x*lift,p.y+nTmp.y*lift,p.z+nTmp.z*lift);
  if(spin==='upright'&&Math.abs(nTmp.y)<.95){
   upX.crossVectors(worldUp,nTmp).normalize();upY.crossVectors(nTmp,upX);
   decal.quaternion.setFromRotationMatrix(upM.makeBasis(upX,upY,nTmp));
  }else{
   decal.quaternion.setFromUnitVectors(zAxis,nTmp);
   decal.rotateZ(typeof spin==='number'?spin:spin?markRandom()*Math.PI*2:0);
  }
  decal.scale.set(size,tall,1);decal.updateMatrix();return decal.matrix;
 }
 // Ring buffer; a destroyed prop takes its own marks with it.
 function stamp(set,p,n,size,color,owner,lift=.004,spin=true,tall=size){
  const i=set.serial%set.cap;set.serial++;
  set.mesh.setMatrixAt(i,orient(p,n,size,lift,spin,tall));set.mesh.setColorAt(i,color);
  set.mesh.count=Math.min(set.cap,set.serial);set.mesh.instanceMatrix.needsUpdate=true;set.mesh.instanceColor.needsUpdate=true;
  set.owner[i]=owner||null;
  if(owner&&owner.decals.length<(owner.maxDecals||96))owner.decals.push(set,i);
 }
 function forgetMarks(prop){
  for(let k=0;k<prop.decals.length;k+=2){const set=prop.decals[k],i=prop.decals[k+1];if(set.owner[i]!==prop)continue;set.owner[i]=null;set.mesh.setMatrixAt(i,ZERO);set.mesh.instanceMatrix.needsUpdate=true}
  prop.decals.length=0;
 }
 // A building's list stops at maxDecals and keeps entries the ring has already reused, so a
 // long fight fills it with stale ones: a collapse sweeps every set's owners instead
 // (≈1.4k slots, once per collapse, no allocation).
 function sweepMarks(owner){
  for(let k=0;k<markSets.length;k++){
   const set=markSets[k],o=set.owner;let hit=false;
   for(let i=0;i<set.cap;i++)if(o[i]===owner){o[i]=null;set.mesh.setMatrixAt(i,ZERO);hit=true}
   if(hit)set.mesh.instanceMatrix.needsUpdate=true;
  }
  owner.decals.length=0;
 }
 // Room left on the face of an oriented box around a point (half extents along the face).
 const room2={u:0,v:0};
 function faceRoom(b,p,n){
  if(b.ground){room2.u=room2.v=99;return room2}
  const dx=p.x-b.cx,dz=p.z-b.cz,lx=b.c*dx-b.s*dz,lz=b.s*dx+b.c*dz;
  const nx=b.c*n.x-b.s*n.z;
  if(Math.abs(n.y)>.9){room2.u=Math.min(lx+b.hx,b.hx-lx);room2.v=Math.min(lz+b.hz,b.hz-lz);return room2}
  room2.u=Math.abs(nx)>.7?Math.min(lz+b.hz,b.hz-lz):Math.min(lx+b.hx,b.hx-lx);
  room2.v=Math.min(p.y-b.y1,b.y2-p.y);return room2;
 }
 function bloodMark(hit,size,aspect=1){
  const b=hit?.solid;
  if(!img||!b||!hit.point||!hit.normal||hit.kind==='door'||b.destroyed)return false;
  const p=hit.point,n=hit.normal,s=Math.max(.05,size||.6);
  if(!Number.isFinite(p.x+p.y+p.z+s+aspect)||n.y<-.9)return false;
  bloodSets();bloodTint.setRGB(1,1,1).multiplyScalar(.72+markRandom()*.28);
  const set=s<.25?bloodStains:bloodSplats,f=faceRoom(b,p,n);
  if(n.y>.9){
   const r=Math.min(s/Math.SQRT2,f.u-.002,f.v-.002,2.2);
   if(!(r>.013))return false;
   stamp(set,p,n,r*Math.SQRT2,bloodTint,b.prop||b.structure,b.ground?.018:.005,true);return true;
  }
  if(Math.abs(n.y)>.1)return false;
  const scale=Math.sqrt(clamp(aspect,.5,1.6)),w=Math.min(s*scale,2*f.u-.004),h=Math.min(s/scale,2*f.v-.004);
  if(w<.04||h<.04)return false;
  stamp(set,p,n,w,bloodTint,b.prop||b.structure,.006,'upright',h);return true;
 }
 const runPoint=point(0,0,0),upN=point(0,1,0);
 function bloodStreak(hit,width=.45,length=1.6){
  const b=hit?.solid;
  if(!img||!b||b.ground||!hit.point||!hit.normal||Math.abs(hit.normal.y)>.3||b.destroyed)return false;
  const p=hit.point;
  length=Math.min(length,(p.y-b.y1-.01)/.9,(b.y2-p.y-.01)/.1);
  if(length<.12)return false;
  runPoint.x=p.x;runPoint.y=p.y-length*.4;runPoint.z=p.z;
  const f=faceRoom(b,runPoint,hit.normal);width=Math.min(width,2*f.u-.004);if(width<.04)return false;
  bloodSets();bloodTint.setRGB(1,1,1).multiplyScalar(.75+markRandom()*.25);
  stamp(bloodRuns,runPoint,hit.normal,width,bloodTint,b.prop||b.structure,.006,'upright',length);return true;
 }
 // Largest disc of floor around (x,z) at height y, clipped to raised surfaces and water.
 function bloodPoolRadius(x,y,z,r){
  const f=bloodFloor(x,z,y);
  if(!(Math.abs(f-y)<.03))return 0;
  const list=surfHash[hcell(z)*HN+hcell(x)];
  if(list)for(const s of list){
   const dx=x-s.cx,dz=z-s.cz;
   if(s.circle){r=Math.min(r,Math.sqrt(dx*dx+dz*dz)-Math.sqrt(s.r2)-.002);continue}
   const lu=s.c*dx-s.s*dz,lv=s.s*dx+s.c*dz;
   const inside=lu>=-s.hu&&lu<=s.hu&&lv>=-s.hv&&lv<=s.hv;
   if(inside&&!s.void&&Math.abs(hy(s,lu)-y)<.03){if(s.steps||s.y1!==s.y2)return 0;r=Math.min(r,lu+s.hu,s.hu-lu,lv+s.hv,s.hv-lv)}
   else if(!inside){const ox=Math.max(0,Math.abs(lu)-s.hu),oz=Math.max(0,Math.abs(lv)-s.hv);if(s.void||s.hideGround)r=Math.min(r,Math.hypot(ox,oz)-.002)}
  }
  return Math.max(0,Math.min(r,2.2));
 }
 function bloodStain(p,size){
  if(!img||!p||!Number.isFinite(p.x+p.y+p.z))return false;
  const f=bloodFloor(p.x,p.z,p.y);if(!(Math.abs(f-p.y)<.021))return false;
  const r=bloodPoolRadius(p.x,f,p.z,(size||.09)/Math.SQRT2);if(!(r>.013))return false;
  bloodSets();bloodTint.setRGB(1,1,1).multiplyScalar(.62+markRandom()*.3);
  stamp(bloodStains,p,upN,r*Math.SQRT2,bloodTint,null,.018,true);return true;
 }
 function addMark(p,n,size,color,owner){
  if(!img)return;
  if(!marks)marks=decalSet('plaster',360,'Fori di proiettile');
  stamp(marks,p,n,size,color,owner,n.y>.7?.017:.004);
 }
 function scorch(p,n,size){
  if(!img||!p||!n)return;
  if(!scorches)scorches=decalSet('scorch',28,'Bruciature');
  stamp(scorches,p,n,size,white,null,n.y>.7?.019:.006);
 }
 // ---------------------------------------------------------------- destruction
 // collapses: {id,x,z,yaw,sx,sz,h}; structureHits: {id,stage}; windows: {x,y,z,nx,ny,nz,materialType,count}.
 const blank=()=>({cells:[],count:0,walls:0,doors:0,propBreaks:[],floorBroken:[],collapses:[],structureHits:[],windows:[]});
 // A broken prop only frees cells and edges, so components can only merge,
 // and only through the edges of its window: join them there instead of
 // relabelling the 160k-cell grid. Anything else falls back to a full pass.
 const WIN=1024,winFree=new Uint8Array(WIN),winEdge=new Uint8Array(WIN),root_=new Int32Array(WIN),seen_=new Int32Array(WIN),keep_=new Int32Array(WIN);
 function refreshNav(b){
  const i0=Math.max(0,cellOf(b.x1)-1),i1=Math.min(NN-1,cellOf(b.x2)+1),j0=Math.max(0,cellOf(b.z1)-1),j1=Math.min(NN-1,cellOf(b.z2)+1);
  const a0=Math.max(0,i0-1),b0=Math.max(0,j0-1),w=i1-a0+1,h=j1-b0+1,local=!compDirty&&w*h<=WIN;
  if(local)for(let j=b0;j<=j1;j++)for(let i=a0;i<=i1;i++){const id=j*NN+i,k=(j-b0)*w+i-a0;winFree[k]=navFree[id];winEdge[k]=navEdge[id]}
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)navCell(i,j);
  for(let j=b0;j<=j1;j++)for(let i=a0;i<=i1;i++)navEdges(i,j);
  navRevision++;
  if(!local||!mergeLocal(a0,b0,i1,j1,w))compDirty=true;
 }
 function mergeLocal(a0,b0,i1,j1,w){
  // 1. Nothing may have been lost; new free cells get a label of their own.
  for(let j=b0;j<=j1;j++)for(let i=a0;i<=i1;i++){
   const id=j*NN+i,k=(j-b0)*w+i-a0;
   if(winFree[k]&&!navFree[id]||(winEdge[k]&~navEdge[id])!==0)return false;
   if(navFree[id]&&!navComp[id]){if(labels>=NC)return false;navComp[id]=++labels;compSize[labels]=1}
  }
  // 2. Union of the labels joined by the window's edges. Every edge that
  // changed is stored (east / south bit) on a cell of the window.
  let count=0;
  const top=n=>{while(root_[n]!==n)n=root_[n];return n};
  const find=l=>{for(let n=0;n<count;n++)if(seen_[n]===l)return top(n);
   if(count===WIN)return -1;seen_[count]=l;root_[count]=count;return count++};
  for(let j=b0;j<=j1;j++)for(let i=a0;i<=i1;i++){
   const id=j*NN+i;if(!navFree[id])continue;
   for(let n=0;n<4;n+=2){
    const m=link(id,n);if(m<0||navComp[m]===navComp[id])continue;
    const x=find(navComp[id]),y=find(navComp[m]);if(x<0||y<0)return false;
    if(x!==y)root_[y]=x;
   }
  }
  // 3. Each merged set keeps its largest label; the others are flooded into it.
  for(let n=0;n<count;n++)keep_[n]=-1;
  for(let n=0;n<count;n++){const r=top(n);if(keep_[r]<0||compSize[seen_[n]]>compSize[keep_[r]])keep_[r]=seen_[n]}
  const i2=Math.min(NN-1,i1+1),j2=Math.min(NN-1,j1+1);
  for(let n=0;n<count;n++){
   const keep=keep_[top(n)],l=seen_[n];
   if(l===keep)continue;
   let start=-1;
   for(let j=b0;j<=j2&&start<0;j++)for(let i=a0;i<=i2;i++)if(navComp[j*NN+i]===l){start=j*NN+i;break}
   if(start<0)return false;
   let head=0,tail=0;queue[tail++]=start;navComp[start]=keep;
   while(head<tail){const id=queue[head++];for(let k=0;k<4;k++){const m=link(id,k);if(m>=0&&navComp[m]===l){navComp[m]=keep;queue[tail++]=m}}}
   compSize[keep]+=compSize[l];compSize[l]=0;
   if(compSize[keep]>compSize[mainComp])mainComp=keep;
  }
  return true;
 }
 let propRev=0;
 function destroyProp(prop,out,origin=null,isBlast=false){
  if(!prop||prop.destroyed)return false;
  prop.destroyed=true;prop.hp=0;prop.alive[0]=0;forgetMarks(prop);propRev++;
  let walk=false;
  for(const s of prop.solidRefs){s.destroyed=true;if(!s.noWalk&&!s.propOnlyRay)walk=true}
  for(const ref of prop.instanceRefs)hideRef(ref);
  if(prop.showRefs)for(const ref of prop.showRefs)showRef(ref);
  if(prop.meshRoot)prop.meshRoot.visible=false;
  const b=prop.bounds;
  if(b&&walk)refreshNav(b);
  const center=b?point((b.x1+b.x2)*.5,(b.y1+b.y2)*.5,(b.z1+b.z2)*.5):point(0,.5,0);
  const {kind,id,materialType,tint:col}=prop;
  const count=(kind==='car'?28:kind==='stall'?24:kind==='container'?24:kind==='fence'||kind==='signPost'?10:16)+(isBlast?4:0);
  const e={center,materialType,count,origin,kind,id,tint:col,bounds:b,width:b?b.x2-b.x1:0,height:b?b.y2-b.y1:0,depth:b?b.z2-b.z1:0,
   light:prop.light?prop.light.index:-1,explode:isBlast&&kind==='car'?.7:isBlast&&kind==='barrel'?.55:0};
  if(prop.light)prop.light.dead=true;
  out.propBreaks.push(e);
  options.onPropBreak?.(e);
  // A stacked container brings down the one above it.
  if(prop.above&&!prop.above.destroyed)destroyProp(prop.above,out,origin,isBlast);
  return true;
 }
 function breakProp(id){
  if(disposed||!Number.isInteger(id)||id<1||id>props.length)return null;
  const prop=props[id-1];
  if(prop.id!==id||prop.destroyed)return null;
  const out={propBreaks:[]};destroyProp(prop,out);return out.propBreaks[0];
 }
 const DAMAGE={pistol:24,mp5:22,ak:28,scar:45,python:68,m870:26,shotgun:95,barrett:160,m249:32,launcher:140,uzi:20,sawn:30,crossbow:90,flamer:2,minigun:28};
 function shoot(hit,weapon,dist=3){
  const out=blank();if(!hit)return out;
  const p=hit.point,n=hit.normal,shotgun=weapon==='shotgun';
  if(hit.kind==='prop'&&hit.prop&&!hit.prop.destroyed){
   hit.prop.hp-=DAMAGE[weapon]||25;
   if(hit.prop.hp<=0)destroyProp(hit.prop,out,p,false);
   else if(p&&n)addMark(p,n,shotgun?.17:.13,tint.set(hit.solid?.tint??0xaaaaaa).lerp(white,.4),hit.prop);
   out.color=hit.solid?.tint!=null?new T.Color(hit.solid.tint):null;
  }else if(hit.solid&&!hit.solid.destroyed&&p&&n){
   const rec=hit.solid.structure;
   if(!(rec&&rec.box&&!rec.collapsed&&hitWindow(rec,p,n,out)))addMark(p,n,shotgun?.17:.13,tint.set(hit.solid.tint??0xaaaaaa).lerp(white,.4),rec||null);
   out.color=new T.Color(hit.solid.tint??0x888888);
  }
  return out;
 }
 // A shot on a window pane of the facade shader (same grid: 2.8 m columns, 3.2 m storeys,
 // glass rectangle inside the cell): shards and a broken-glass decal, cosmetic only.
 function hitWindow(rec,p,n,out){
  const dx=p.x-rec.x,dz=p.z-rec.z,lx=rec.c*dx-rec.s*dz,lz=rec.s*dx+rec.c*dz,nlx=rec.c*n.x-rec.s*n.z,nlz=rec.s*n.x+rec.c*n.z;
  if(Math.abs(n.y)>.5)return false;
  const side=Math.abs(nlx)>Math.abs(nlz),width=side?rec.sz:rec.sx,coord=(side?lz:lx)+width/2,y=p.y;
  if(!(width>2)||rec.h<=2.7||y<0||y>rec.h)return false;
  const cols=Math.max(1,Math.floor(width/2.8)),cu=coord/width*cols,col=Math.floor(cu),row=Math.floor(y/3.2),qx=cu-col,qy=y/3.2-row;
  const rows=Math.floor((rec.h-.5)/3.2),shop=row===0;
  if(row>=rows||qx<(shop?.08:.2)||qx>(shop?.92:.8)||qy<(shop?.08:.3)||qy>(shop?.78:.85))return false;
  const key=((side?2:0)+((side?nlx:nlz)>0?1:0))*100000+col*100+row;
  if(!rec.windows)rec.windows=new Set();
  if(rec.windows.has(key))return true;
  rec.windows.add(key);
  out.windows.push({x:p.x,y:p.y,z:p.z,nx:n.x,ny:n.y,nz:n.z,materialType:'glass',count:8,structure:rec.id});
  if(glassSet){
   const cw=width/cols,wx=(col+.5)*cw-width/2,wy=(row+(shop?.43:.575))*3.2,ww=cw*(shop?.84:.6),wh=3.2*(shop?.7:.55);
   const off=(side?rec.sx:rec.sz)/2+.002,olx=side?Math.sign(nlx)*off:wx,olz=side?wx:Math.sign(nlz)*off;
   winPt.x=rec.x+olx*rec.c+olz*rec.s;winPt.z=rec.z-olx*rec.s+olz*rec.c;winPt.y=wy;
   stamp(glassSet,winPt,n,ww,white,rec,.006,'upright',wh);
  }
  return true;
 }
 const winPt=point(0,0,0),crackPt=point(0,0,0),crackN=point(0,0,0);
 // Explosions: props as before, plus cumulative damage to structures (only explosive damage
 // wears buildings down). structK: rocket 1.6, explosive rounds 0.4, chain explosions 1.0.
 function blast(c,power=1,structK=1.6,out){
  out=out||blank();const reach=3*power;
  if(!c||!Number.isFinite(c.x+c.y+c.z)||!(power>0))return out;
  const i0=hcell(c.x-reach),i1=hcell(c.x+reach),j0=hcell(c.z-reach),j1=hcell(c.z+reach),ser=++serial;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const list=hash[j*HN+i];if(!list)continue;
   for(let k=0;k<list.length;k++){
    const s=list[k],rec=s.structure;
    if(rec){if(!rec.collapsed&&rec.seen!==ser){rec.seen=ser;if(structK>0)damageStructure(rec,c,power,structK,reach,out)}continue}
    const prop=s.prop;if(!prop||prop.destroyed||prop.seen===ser||!prop.bounds)continue;prop.seen=ser;
    const b=prop.bounds,dist=Math.hypot(c.x-clamp(c.x,b.x1,b.x2),c.y-clamp(c.y,b.y1,b.y2),c.z-clamp(c.z,b.z1,b.z2));
    if(dist>reach)continue;
    prop.hp-=(1-dist/(3.2*power))*145*power;
    if(prop.hp<=0)destroyProp(prop,out,c,true);
   }
  }
  return out;
 }
 // ---------------------------------------------------------------- structures: damage, stages, collapse
 const STAGE_TINT=[1,.72,.5];
 let obbX=0,obbY=0,obbZ=0,obbAxis=0;   // nearest point (local) of the last obbDistance
 function obbDistance(cx,cz,cc,ss,hx,hz,y1,y2,p){
  const dx=p.x-cx,dz=p.z-cz,lx=cc*dx-ss*dz,lz=ss*dx+cc*dz;
  const ox=Math.max(0,Math.abs(lx)-hx),oz=Math.max(0,Math.abs(lz)-hz),oy=p.y<y1?y1-p.y:p.y>y2?p.y-y2:0;
  obbX=clamp(lx,-hx,hx);obbZ=clamp(lz,-hz,hz);obbY=clamp(p.y,y1,y2);obbAxis=ox>=oz?0:2;
  return Math.sqrt(ox*ox+oy*oy+oz*oz);
 }
 function damageStructure(rec,c,power,structK,reach,out){
  let dist;
  if(rec.box)dist=obbDistance(rec.x,rec.z,rec.c,rec.s,rec.sx/2,rec.sz/2,0,rec.h,c);
  else{dist=Infinity;for(let i=0;i<rec.solids.length;i++){const o=rec.solids[i];const d=obbDistance(o.cx,o.cz,o.c,o.s,o.hx,o.hz,o.y1,o.y2,c);if(d<dist)dist=d}}
  if(dist>reach)return;
  const dmg=(1-dist/(3.2*power))*145*power*structK;if(!(dmg>0))return;
  rec.hp-=dmg;
  if(rec.landmark&&rec.hp<1)rec.hp=1;
  // Blast crack on the facade panel facing the explosion.
  if(crackSet&&rec.box&&dist>0&&power>=.6){
   const sx=obbAxis===0?Math.sign(obbX):0,sz=obbAxis===2?Math.sign(obbZ):0;
   crackPt.x=rec.x+obbX*rec.c+obbZ*rec.s;crackPt.z=rec.z-obbX*rec.s+obbZ*rec.c;crackPt.y=clamp(obbY,.4,rec.h-.4);
   crackN.x=sx*rec.c+sz*rec.s;crackN.y=0;crackN.z=-sx*rec.s+sz*rec.c;
   stamp(crackSet,crackPt,crackN,1.2+power*1.4,white,rec,.008,true);
  }
  const stage=rec.hp<=rec.maxHp*.33?2:rec.hp<=rec.maxHp*.66?1:0;
  if(stage>rec.stage){setStage(rec,stage);out.structureHits.push({id:rec.id,stage})}
  if(!rec.landmark&&rec.hp<=0)requestCollapse(rec,out);
 }
 const damaged=[];
 function setStage(rec,stage){
  if(stage<=rec.stage)return;
  const f=STAGE_TINT[stage]/STAGE_TINT[rec.stage];
  for(let i=0;i<rec.refs.length;i++)tintRef(rec.refs[i],f);
  if(rec.stage===0)damaged.push(rec.id);
  rec.stage=stage;rec.stageSer=sceneSer;sceneRev++;
  if(scorches||img){crackPt.x=rec.x;crackPt.y=0;crackPt.z=rec.z;crackN.x=crackN.z=0;crackN.y=1;scorch(crackPt,crackN,Math.min(6,Math.max(rec.sx,rec.sz)*.6))}
 }
 // At most one collapse per frame; the others wait in a small preallocated queue.
 const CQ=16,cq=new Int16Array(CQ);let cqHead=0,cqN=0,frameNo=0,lastCollapseFrame=-1;
 function requestCollapse(rec,out){
  if(rec.collapsed||rec.queued||rec.landmark)return;
  if(lastCollapseFrame!==frameNo||cqN>=CQ){collapseStructure(rec,out);return}
  rec.queued=true;cq[(cqHead+cqN)%CQ]=rec.id;cqN++;
 }
 const collapsedIds=new Int16Array(512);let collapsedN=0;
 const RUBBLE_MINI='#4a443c';
 function collapseStructure(rec,out){
  if(rec.collapsed||rec.landmark)return false;
  rec.collapsed=true;rec.queued=false;rec.hp=0;lastCollapseFrame=frameNo;
  for(let i=0;i<rec.refs.length;i++)hideRef(rec.refs[i]);
  for(let i=0;i<rec.rubbleRefs.length;i++)showRef(rec.rubbleRefs[i]);
  sweepMarks(rec);    // cracks, glass, bullet holes and blood on the walls go with them
  // The collider shrinks in place to a heap (it stays in the same hash buckets).
  const o=rec.solid;o.destroyed=false;o.hx*=.6;o.hz*=.6;o.y1=0;o.y2=1.8;
  const ex=Math.abs(o.c)*o.hx+Math.abs(o.s)*o.hz,ez=Math.abs(o.s)*o.hx+Math.abs(o.c)*o.hz;
  o.x1=o.cx-ex;o.x2=o.cx+ex;o.z1=o.cz-ez;o.z2=o.cz+ez;
  if(rec.walls)for(let i=0;i<rec.walls.length;i++)rec.walls[i].destroyed=true;
  if(rec.doorProp&&!rec.doorProp.destroyed)destroyProp(rec.doorProp,out,null,true);
  // A power-up inside goes with the house: takePower hides its beacon and ring instance too.
  if(rec.house>=0){releaseHouse(rec.house);takePower(houses[rec.house].site)}
  // Navigation: rubble frees the ring around a solid block (local merge) but fills a hollow
  // room; a full relabel then waits for the next frame, at most one every 0.5 s.
  const r=Math.max(rec.sx,rec.sz)*.75+.5;
  nb.x1=rec.x-r;nb.x2=rec.x+r;nb.z1=rec.z-r;nb.z2=rec.z+r;
  const was=compDirty;refreshNav(nb);
  if(compDirty&&!was){relabelDeferred=true;relabelAt=Math.max(clock.value+1e-6,lastRelabel+.5)}
  if(collapsedN<collapsedIds.length)collapsedIds[collapsedN++]=rec.id;
  rec.collapseSer=sceneSer;sceneRev++;
  out.collapses.push({id:rec.id,x:rec.x,z:rec.z,yaw:rec.yaw,sx:rec.sx,sz:rec.sz,h:rec.h});
  if(miniCanvas){try{const g=miniCanvas.getContext('2d');g.save();g.translate((rec.x+RADIUS)*miniK,(rec.z+RADIUS)*miniK);g.rotate(-rec.yaw);g.fillStyle=RUBBLE_MINI;
   g.fillRect(-rec.sx*miniK/2,-rec.sz*miniK/2,rec.sx*miniK,rec.sz*miniK);g.restore()}catch(e){}}
  return true;
 }
 const nb={x1:0,x2:0,z1:0,z2:0};
 // Events produced outside a blast (queued collapses, run by update()).
 const late=blank();
 function flushEvents(out){
  if(!out)return 0;
  const n=late.collapses.length+late.structureHits.length+late.propBreaks.length;
  if(!n)return 0;
  moveAll(late.collapses,out.collapses);moveAll(late.structureHits,out.structureHits);moveAll(late.propBreaks,out.propBreaks);
  return n;
 }
 function moveAll(a,b){if(b)for(let i=0;i<a.length;i++)b.push(a[i]);a.length=0}
 // ---------------------------------------------------------------- prop queries (combat: sword, wave, chains)
 function propsInBox(x1,z1,x2,z2,cb){
  if(typeof cb!=='function')return 0;
  const ser=++serial;let n=0;
  for(let j=hcell(z1);j<=hcell(z2);j++)for(let i=hcell(x1);i<=hcell(x2);i++){
   const list=hash[j*HN+i];if(!list)continue;
   for(let k=0;k<list.length;k++){
    const p=list[k].prop;if(!p||p.destroyed||p.seen===ser||!p.bounds)continue;p.seen=ser;
    const b=p.bounds;if(b.x2<x1||b.x1>x2||b.z2<z1||b.z1>z2)continue;
    n++;cb(p);
   }
  }
  return n;
 }
 function hitProp(prop,dmg,out,origin=null){
  if(!prop||prop.destroyed||!(dmg>0))return false;
  prop.hp-=dmg;
  if(prop.hp>0)return false;
  return destroyProp(prop,out||late,origin,false);
 }
 function damagePropsNear(x,z,r,dmg,out,origin=null){
  if(!Number.isFinite(x+z+r)||!(r>0)||!(dmg>0))return 0;
  const ser=++serial;let n=0;out=out||late;
  for(let j=hcell(z-r);j<=hcell(z+r);j++)for(let i=hcell(x-r);i<=hcell(x+r);i++){
   const list=hash[j*HN+i];if(!list)continue;
   for(let k=0;k<list.length;k++){
    const p=list[k].prop;if(!p||p.destroyed||p.seen===ser||!p.bounds)continue;p.seen=ser;
    const b=p.bounds,dx=x-clamp(x,b.x1,b.x2),dz=z-clamp(z,b.z1,b.z2);
    if(dx*dx+dz*dz>r*r)continue;
    if(hitProp(p,dmg,out,origin))n++;
   }
  }
  return n;
 }
 // ---------------------------------------------------------------- routes
 function cellPoint(id){return [cellC(id%NN),cellC((id-id%NN)/NN),navH[id]]}
 // Pull the string: keep a point only when the straight walk to the next one is blocked.
 // Grid steps into or out of a house room go straight through the doorway: two waypoints
 // one metre either side of the door, so a diagonal step never clips a jamb.
 function doorSteps(from,pts){
  let prev=roomAt(from.x,from.z);
  for(let k=0;k<pts.length;k++){
   const cur=roomAt(pts[k][0],pts[k][1]);
   if(cur!==prev&&(cur<0||prev<0)){
    const h=houses[cur>=0?cur:prev],d=h.door,sg=cur>=0?1:-1,y=pts[k][2];
    pts.splice(k,0,[d.x+d.nx*sg,d.z+d.nz*sg,y],[d.x-d.nx*sg,d.z-d.nz*sg,y]);k+=2;
   }
   prev=cur;
  }
 }
 function roomAt(x,z){const i=cellOf(x),j=cellOf(z);return inGrid(i,j)?navRoom[j*NN+i]-1:-1}
 function smooth(from,pts,to){
  if(houses.length)doorSteps(from,pts);
  const out=[];let ax=from.x,az=from.z,ay=from.y,i=0;
  while(i<pts.length){
   let next=i;
   while(next+1<pts.length&&next-i<12&&lineFree(ax,az,ay,pts[next+1][0],pts[next+1][1],.36))next++;
   const q=pts[next];out.push(point(q[0],q[2],q[1]));ax=q[0];az=q[1];ay=q[2];i=next+1;
  }
  out.push(point(to.x,to.y,to.z));
  return out;
 }
 function route(from,to,radius=.32){
  if(!from||!to||disposed)return [];
  ensureComponents();
  const d=Math.hypot(to.x-from.x,to.z-from.z);
  if(d<45&&lineFree(from.x,from.z,from.y,to.x,to.z,Math.min(radius,.34),.9))return [point(to.x,to.y,to.z)];
  const s=nearestCell(from.x,from.z,3,0,from.y),t=nearestCell(to.x,to.z,3,0,to.y);
  if(s<0||t<0||navComp[s]!==navComp[t])return [];
  const pts=[];
  if(astar(s,t)){collect(s,t,pts);return smooth(from,pts,to)}
  // Long haul: grid to the nearest road node, road graph, grid to the goal.
  const a=roadAccess(s,from.x,from.z);if(a<0)return [];
  collect(s,roads[a].id,pts);
  const b=roadAccess(t,to.x,to.z);if(b<0)return [];
  const tail=[];collect(t,roads[b].id,tail);tail.reverse();tail.push(cellPoint(t));
  const chain=roadPath(a,b);if(!chain)return [];
  for(let q=1;q<chain.length;q++){const n=roads[chain[q]];pts.push([n.x,n.z,n.y])}
  for(let q=1;q<tail.length;q++)pts.push(tail[q]);
  return smooth(from,pts,to);
 }
 // ---------------------------------------------------------------- flow fields toward the players
 const flows=[0,1].map(()=>({dist:new Uint16Array(FLOW_W*FLOW_W),i0:0,j0:0,ci:-1,cj:-1,x:0,z:0,rev:-1,valid:false}));
 const FLOW_NONE=65535;
 function setFlowTarget(index,x,z){
  const f=flows[index];if(!f||!Number.isFinite(x+z))return;
  f.x=x;f.z=z;
  const id=nearestCell(x,z,4);
  if(id<0){f.valid=false;return}
  const ci=id%NN,cj=(id-ci)/NN;
  if(f.valid&&ci===f.ci&&cj===f.cj&&f.rev===navRevision)return;
  f.ci=ci;f.cj=cj;f.rev=navRevision;f.i0=ci-FLOW_R;f.j0=cj-FLOW_R;f.valid=true;
  const dist=f.dist;dist.fill(FLOW_NONE);
  // Dijkstra on the window, 10/14 integer costs.
  heapN=0;dist[FLOW_R*FLOW_W+FLOW_R]=0;hpush(id,0);
  while(heapN){
   const g=heapF[0],cur=hpop(),li=cur%NN-f.i0,lj=(cur-cur%NN)/NN-f.j0;
   if(g>dist[lj*FLOW_W+li])continue;
   for(let n=0;n<8;n++){
    const m=link(cur,n);if(m<0)continue;
    const mi=m%NN-f.i0,mj=(m-m%NN)/NN-f.j0;
    if(mi<0||mj<0||mi>=FLOW_W||mj>=FLOW_W)continue;
    const ng=g+(n<4?10:14),k=mj*FLOW_W+mi;
    if(ng<dist[k]){dist[k]=ng;hpush(m,ng)}
   }
  }
 }
 const flowOut={dx:0,dz:0};
 function flow(index,x,z,out){
  const f=flows[index];if(!f||!f.valid)return null;
  out=out||flowOut;
  const ci=cellOf(x),cj=cellOf(z),li=ci-f.i0,lj=cj-f.j0;
  if(li<0||lj<0||li>=FLOW_W||lj>=FLOW_W)return null;
  let here=f.dist[lj*FLOW_W+li];
  if(here===0){const dx=f.x-x,dz=f.z-z,l=Math.hypot(dx,dz);if(l<1e-4)return null;out.dx=dx/l;out.dz=dz/l;return out}
  // Best neighbour; from a blocked cell (hugging a wall) any reachable neighbour will do.
  let best=-1,bd=here===FLOW_NONE?FLOW_NONE:here;
  const id=cj*NN+ci;
  for(let n=0;n<8;n++){
   const ni=li+DI[n],nj=lj+DJ[n];if(ni<0||nj<0||ni>=FLOW_W||nj>=FLOW_W)continue;
   const v=f.dist[nj*FLOW_W+ni];if(v>=bd)continue;
   if(here!==FLOW_NONE&&link(id,n)<0)continue;
   if(n>=4&&here===FLOW_NONE&&(f.dist[lj*FLOW_W+ni]===FLOW_NONE||f.dist[nj*FLOW_W+li]===FLOW_NONE))continue;
   bd=v;best=n;
  }
  if(best<0)return null;
  const tx=cellC(ci+DI[best]),tz=cellC(cj+DJ[best]),dx=tx-x,dz=tz-z,l=Math.hypot(dx,dz);
  if(l<1e-4){out.dx=DI[best]/DC[best];out.dz=DJ[best]/DC[best];return out}
  out.dx=dx/l;out.dz=dz/l;return out;
 }
 // ---------------------------------------------------------------- spawning
 const eye=point(0,0,0),feet=point(0,0,0);
 function spawnRing(ax,az,minR,maxR,out,count,seed=1){
  if(!out||!(count>0))return 0;
  ensureComponents();
  const R=rng(seed),anchor=nearestCell(ax,az,3),comp=anchor>=0?navComp[anchor]:mainComp;
  eye.x=ax;eye.z=az;eye.y=(anchor>=0?navH[anchor]:support(ax,az,0))+1.55;
  let n=0;
  for(let pass=0;pass<2&&n<count;pass++){
   for(let tries=0;tries<count*16&&n<count;tries++){
    const a=R()*Math.PI*2,r=minR+(maxR-minR)*Math.sqrt(R()),i=cellOf(ax+Math.sin(a)*r),j=cellOf(az-Math.cos(a)*r);
    if(!inGrid(i,j))continue;
    const id=j*NN+i;if(!navFree[id]||navComp[id]!==comp||navRoom[id])continue;
    const x=cellC(i),z=cellC(j),y=navH[id],d=Math.hypot(x-ax,z-az);
    if(d<minR||d>maxR)continue;
    feet.x=x;feet.y=y;feet.z=z;if(!canSpawnAt(feet))continue;
    let near=false;for(let q=0;q<n;q++)if((out[q].x-x)**2+(out[q].z-z)**2<4.84){near=true;break}
    if(near)continue;
    feet.y=y+1.3;
    if(pass===0&&clearLine(eye,feet))continue;   // first pass: out of sight only
    const o=out[n]||(out[n]={x:0,y:0,z:0});o.x=x;o.y=y;o.z=z;n++;
   }
  }
  return n;
 }
 const encounterSites=new Map();
 function spawnSites(anchors=spawns){
  return anchors.map((a,i)=>{
   if(encounterSites.has(a))return encounterSites.get(a);
   const pads=[];
   if(canSpawnAt(a))pads.push(a);
   for(const [ox,oz] of [[.72,-1.15],[.72,1.15],[1.68,0],[-.65,-1.1],[-.65,1.1]]){
    if(pads.length===3)break;
    const p=point(a.x+ox,a.y,a.z+oz);
    if(canSpawnAt(p)&&lineFree(a.x,a.z,a.y,p.x,p.z,.3,0))pads.push(p);
   }
   const site={label:a.label||('Ingresso '+(i+1)),floor:0,landing:false,sector:'A',anchor:a,pads};
   encounterSites.set(a,site);return site;
  });
 }
 // Boss entry: a street landing 7-10 m away, dropped from the nearest roof line.
 function roofNear(x,z,reach){
  let top=0;const ser=++serial;
  for(let j=hcell(z-reach);j<=hcell(z+reach);j++)for(let i=hcell(x-reach);i<=hcell(x+reach);i++){
   const list=hash[j*HN+i];if(!list)continue;
   for(const o of list){if(o.seen===ser)continue;o.seen=ser;if(o.building&&!o.destroyed&&!(o.structure&&o.structure.collapsed)&&o.y2>top)top=o.y2}
  }
  return top;
 }
 const bossFrom=point(0,0,0),bossTo=point(0,0,0);
 function planBossDrop(p,radius=.5,height=2.2,avoid=null){
  let px,pz,py,yaw;
  if(typeof p==='number'){px=p;pz=radius;radius=.5;height=2.2;py=support(px,pz,0);yaw=0}
  else{if(!p)return null;px=p.x;pz=p.z;py=p.y||0;yaw=p.yaw||0}
  ensureComponents();
  const pc=nearestCell(px,pz,3,0,py),comp=pc>=0?navComp[pc]:mainComp;
  const sx=Math.sin(yaw),sz=Math.cos(yaw);
  bossFrom.x=px;bossFrom.y=py+1.42;bossFrom.z=pz;
  let best=-Infinity,chosen=null;
  for(let z=Math.round(pz)-10;z<=Math.round(pz)+10;z+=1)for(let x=Math.round(px)-10;x<=Math.round(px)+10;x+=1){
   const dx=x-px,dz=z-pz,d2=dx*dx+dz*dz;
   if(d2<49||d2>100||(avoid&&(x-avoid.x)**2+(z-avoid.z)**2<16))continue;
   const y=sample(x,z,py);if(y===undefined||Math.abs(y-py)>1.6)continue;
   const c=nearestCell(x,z,0);if(c<0||navComp[c]!==comp||navRoom[c])continue;
   const dist=Math.sqrt(d2);let score=3*(sx*dx+sz*dz)/dist-Math.abs(dist-8.5);
   if(score+10<=best||!free(x,y,z,radius,height))continue;
   bossTo.x=x;bossTo.y=y+1.5;bossTo.z=z;if(clearLine(bossFrom,bossTo))score+=8;
   if(score<=best)continue;
   best=score;chosen={x,z,y,targetFloor:0,targetY:y,roofTopY:0};
  }
  if(!chosen){
   const q=nearestFree(px+sx*8,pz+sz*8);if(!q)return null;
   chosen={x:q.x,z:q.z,y:q.y,targetFloor:0,targetY:q.y,roofTopY:0};
  }
  chosen.targetY=chosen.y=support(chosen.x,chosen.z,chosen.y);
  chosen.roofTopY=Math.max(chosen.y+8,roofNear(chosen.x,chosen.z,24)||14);
  return chosen;
 }
 function breachBossFloor(){return null}
 function recoverLanding(p){
  if(!p||sample(p.x,p.z,p.y)!==undefined)return;
  const q=nearestFree(p.x,p.z);if(q){p.x=q.x;p.y=q.y;p.z=q.z;p.vx=p.vz=p.speed=0}
 }
 // ---------------------------------------------------------------- minimap (pre-rendered once)
 const MINI=512,miniK=MINI/(2*RADIUS);
 let miniCanvas=null;
 if(img){
  try{
   miniCanvas=document.createElement('canvas');miniCanvas.width=miniCanvas.height=MINI;
   const g=miniCanvas.getContext('2d');
   if(g&&g.createImageData){
    const im=g.createImageData(MINI,MINI),d=im.data,pal=CAT_MINI.map(h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
    for(let y=0;y<MINI;y++)for(let x=0;x<MINI;x++){
     const wx=(x+.5)/miniK-RADIUS,wz=(y+.5)/miniK-RADIUS,o=(y*MINI+x)*4;
     if(wx*wx+wz*wz>RADIUS*RADIUS)continue;
     const ti=Math.min(MAP_N-1,Math.max(0,Math.floor((wx+MAP_OFF)/MAP_M))),tj=Math.min(MAP_N-1,Math.max(0,Math.floor((wz+MAP_OFF)/MAP_M)));
     const c=pal[cat[tj*MAP_N+ti]];d[o]=c[0];d[o+1]=c[1];d[o+2]=c[2];d[o+3]=255;
    }
    g.putImageData(im,0,0);
    for(const [x,z,sx,sz,yaw,h] of footprints){
     const l=Math.min(1,h/30);g.fillStyle='rgb('+(118+70*l|0)+','+(112+64*l|0)+','+(104+58*l|0)+')';
     g.save();g.translate((x+RADIUS)*miniK,(z+RADIUS)*miniK);g.rotate(-yaw);g.fillRect(-sx*miniK/2,-sz*miniK/2,sx*miniK,sz*miniK);g.restore();
    }
   }
  }catch(e){miniCanvas=null}
 }
 const minimap={size:MINI,metersPerPixel:1/miniK,canvas:miniCanvas,
  toMap(x,z,out){out=out||{x:0,y:0};out.x=(x+RADIUS)*miniK;out.y=(z+RADIUS)*miniK;return out},
  // Draw the map so that world (cx,cz) lands at the centre of ctx's canvas, `scale` pixels per metre.
  draw(ctx,cx,cz,scale){
   if(!miniCanvas||!ctx||!(scale>0))return;
   const w=ctx.canvas?ctx.canvas.width:MINI,h=ctx.canvas?ctx.canvas.height:MINI,hw=w/2/scale*miniK,hh=h/2/scale*miniK;
   ctx.drawImage(miniCanvas,(cx+RADIUS)*miniK-hw,(cz+RADIUS)*miniK-hh,hw*2,hh*2,0,0,w,h);
  }};

 // ---------------------------------------------------------------- 2.0 decals created at build (1 draw each once used)
 let glassSet=null,crackSet=null;
 if(img){glassSet=decalSet('brokenGlass',160,'Vetri rotti');crackSet=decalSet('crack',120,'Crepe')}
 // ---------------------------------------------------------------- interiors on demand (visual only)
 // A pool of INTERIORS rooms shared by every house: six instanced meshes created here,
 // at most 32 instances per room. Furniture stands only along the walls, in the band the
 // navigation already keeps free of walkers, so activating a room changes nothing for AI.
 const INTERIORS=4,ICAPS=[6,12,4,2,3,5],IGEO=['box','box','box','box','box','cyl'],ITYPE=['matte','wood','metal','glow','beacon','metal'];
 const ACT_R2=18*18,REL_R2=26*26;
 const iMeshes=[],iUsed=new Uint8Array(INTERIORS*6),slotHouse=new Int16Array(INTERIORS).fill(-1),houseSlot=new Int8Array(Math.max(1,houses.length)).fill(-1);
 let interiorsActive=0,interiorTimer=0,lastActivateMs=0;
 for(let k=0;k<6;k++){
  const n=ICAPS[k]*INTERIORS,m=new T.InstancedMesh(unit[IGEO[k]],material(ITYPE[k]).full,n);
  m.name='Interni · '+ITYPE[k]+(IGEO[k]==='cyl'?' (cilindri)':'');m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  _m.makeScale(0,0,0);for(let i=0;i<n;i++){m.setMatrixAt(i,_m);m.setColorAt(i,_c.setHex(0xffffff))}
  m.visible=false;root.add(track(m,ITYPE[k]));iMeshes.push(m);
 }
 // Integer hash in [0,1): per-house furniture without a generator object.
 function ih(n){n|=0;n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);n^=n>>>16;return (n>>>0)/4294967296}
 let iRec=null,iSlot=0;
 function iPut(k,col,lx,ly,lz,sx,sy,sz,ry){
  const u=iUsed[iSlot*6+k];if(u>=ICAPS[k])return;
  iUsed[iSlot*6+k]=u+1;
  const r=iRec,wx=r.x+lx*r.c+lz*r.s,wz=r.z-lx*r.s+lz*r.c;
  _e.set(0,r.yaw+ry,0);_q.setFromEuler(_e);_m.compose(_p.set(wx,ly,wz),_q,_s.set(sx,sy,sz));
  const m=iMeshes[k],i=iSlot*ICAPS[k]+u;m.setMatrixAt(i,_m);m.setColorAt(i,_c.setHex(col));
 }
 const FLOORS=[0x6b5a46,0x7a6a58,0x5c5048,0x8a7a62,0x5e6064],RUGS=[0x7a2a26,0x2a4a6a,0x6a5a2a,0x3a5a3a,0x5a3a5a],FABRIC=[0x5a6a7a,0x7a4a3a,0x4a5a3a,0x6a6a62],WOOD=[0x5a3e28,0x6e4c30,0x4a3424,0x7a5a3a];
 // Lays out house h in slot `slot`: floor, ceiling, rug, pedestal, lamp, wall furniture.
 function layoutInterior(slot,h){
  const house=houses[h],rec=structures[house.structure],seed=h*7919+17,ix=rec.sx/2-WALL_T,iz=rec.sz/2-WALL_T;
  iRec=rec;iSlot=slot;for(let k=0;k<6;k++)iUsed[slot*6+k]=0;
  iPut(0,FLOORS[ih(seed)*5|0],0,.025,0,2*ix,.05,2*iz,0);
  iPut(0,0xd8d0c0,0,3.165,0,2*ix,.05,2*iz,0);
  iPut(0,RUGS[ih(seed+1)*5|0],0,.056,0,Math.min(2.8,ix*1.3),.012,Math.min(2,iz*1.2),0);
  iPut(0,0x8a8478,0,.24,0,.7,.48,.7,0);
  iPut(0,0x5e5a54,0,.5,0,.86,.05,.86,0);
  iPut(3,0xfff0d0,0,3.1,0,.7,.06,.7,0);
  for(let w=0;w<4;w++){
   if(w===rec.face)continue;
   const alongX=w<2,sg=w%2?-1:1,L=(alongX?2*ix:2*iz)-.4,ry=alongX?0:Math.PI/2;
   let cur=-L/2+ih(seed+w*13)*.8;
   for(let n=0;n<6;n++){
    const t=ih(seed+w*31+n*7)*6|0,W=[1,1.4,1.8,.9,1.6,.45][t],D=[.34,.44,.6,.5,.5,.45][t];
    if(cur+W>L/2)break;
    const a=cur+W/2,off=(alongX?iz:ix)-D/2-.02,lx=alongX?a:sg*off,lz=alongX?sg*off:a;
    const bx=alongX?0:sg,bz=alongX?sg:0,wood=WOOD[ih(seed+n)*4|0];
    if(t===0)iPut(1,wood,lx,.95,lz,W,1.9,D,ry);
    else if(t===1){iPut(1,wood,lx,.4,lz,W,.8,D,ry);iPut(4,0x6fb4ff,lx+bx*(D/2-.06),1.08,lz+bz*(D/2-.06),.9,.5,.04,ry)}
    else if(t===2){const f=FABRIC[ih(seed+n*3)*4|0];iPut(1,f,lx-bx*.05,.21,lz-bz*.05,W,.42,D-.1,ry);iPut(1,f,lx+bx*(D/2-.07),.62,lz+bz*(D/2-.07),W,.5,.14,ry)}
    else if(t===3)iPut(2,0x6e7478,lx,1,lz,W,2,D,ry);
    else if(t===4){iPut(1,0xc8c2b4,lx,.45,lz,W,.9,D,ry);iPut(5,0x9aa0a4,lx-bx*.05,.98,lz-bz*.05,.32,.16,.32,0)}
    else iPut(5,0x4a5a4a,lx,.35,lz,W,.7,W,0);
    cur+=W+.2+ih(seed+w*5+n)*1.1;
   }
  }
  // Unused instances of the slot stay at zero scale.
  _m.makeScale(0,0,0);
  for(let k=0;k<6;k++){const m=iMeshes[k];for(let u=iUsed[slot*6+k];u<ICAPS[k];u++)m.setMatrixAt(slot*ICAPS[k]+u,_m);m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
 }
 function setInteriorsVisible(){const on=interiorsActive>0;for(let k=0;k<6;k++)if(iMeshes[k].visible!==on)iMeshes[k].visible=on}
 function activateHouse(h){
  let slot=-1;for(let s=0;s<INTERIORS;s++)if(slotHouse[s]<0){slot=s;break}
  if(slot<0)return false;
  const t=typeof performance!=='undefined'?performance.now():0;
  layoutInterior(slot,h);slotHouse[slot]=h;houseSlot[h]=slot;interiorsActive++;setInteriorsVisible();
  if(t)lastActivateMs=performance.now()-t;
  return true;
 }
 function releaseSlot(slot){
  const h=slotHouse[slot];if(h<0)return;
  _m.makeScale(0,0,0);
  for(let k=0;k<6;k++){const m=iMeshes[k];for(let u=0;u<ICAPS[k];u++)m.setMatrixAt(slot*ICAPS[k]+u,_m);m.instanceMatrix.needsUpdate=true}
  slotHouse[slot]=-1;houseSlot[h]=-1;interiorsActive--;setInteriorsVisible();
 }
 function releaseHouse(h){if(h>=0&&h<houses.length&&houseSlot[h]>=0)releaseSlot(houseSlot[h])}
 // Houses by the hash cell of their door, for the 18 m activation search.
 const houseGrid=new Array(HN*HN);
 for(const h of houses)(houseGrid[hcell(h.door.z)*HN+hcell(h.door.x)]??=[]).push(h.id);
 // Each player (at most two) is owed the 2 nearest houses within 18 m, active or not, so the
 // pool of 4 always covers both. A room nobody is within 26 m of is released; a room within
 // 26 m that is no one's nearest pair stays (hysteresis) until a wanted house needs its slot.
 const want=new Int16Array(4);let nWant=0;
 function doorDist2(h,actors,na){
  const d=houses[h].door;let best=Infinity;
  for(let a=0;a<na;a++){const p=actors[a];if(!p||!Number.isFinite(p.x+p.z))continue;const q=(p.x-d.x)**2+(p.z-d.z)**2;if(q<best)best=q}
  return best;
 }
 function wanted(h){for(let i=0;i<nWant;i++)if(want[i]===h)return true;return false}
 function checkInteriors(actors){
  const na=Math.min(2,actors.length);nWant=0;
  for(let a=0;a<na;a++){
   const p=actors[a];if(!p||!Number.isFinite(p.x+p.z))continue;
   let b1=-1,d1=ACT_R2,b2=-1,d2=ACT_R2;
   for(let j=hcell(p.z-18);j<=hcell(p.z+18);j++)for(let i=hcell(p.x-18);i<=hcell(p.x+18);i++){
    const list=houseGrid[j*HN+i];if(!list)continue;
    for(let k=0;k<list.length;k++){
     const h=list[k];if(structures[houses[h].structure].collapsed)continue;
     const d=houses[h].door,q=(p.x-d.x)**2+(p.z-d.z)**2;
     if(q<d1){b2=b1;d2=d1;b1=h;d1=q}else if(q<d2){b2=h;d2=q}
    }
   }
   if(b1>=0&&!wanted(b1))want[nWant++]=b1;
   if(b2>=0&&!wanted(b2))want[nWant++]=b2;
  }
  let missing=0,free=0;
  for(let i=0;i<nWant;i++)if(houseSlot[want[i]]<0)missing++;
  for(let s=0;s<INTERIORS;s++){
   const h=slotHouse[s];if(h<0){free++;continue}
   if(structures[houses[h].structure].collapsed||!wanted(h)&&doorDist2(h,actors,na)>REL_R2){releaseSlot(s);free++}
  }
  // Still short: the farthest rooms outside everyone's nearest pair make way.
  while(free<missing){
   let worst=-1,wd=-1;
   for(let s=0;s<INTERIORS;s++){const h=slotHouse[s];if(h<0||wanted(h))continue;const q=doorDist2(h,actors,na);if(q>wd){wd=q;worst=s}}
   if(worst<0)break;
   releaseSlot(worst);free++;
  }
  for(let i=0;i<nWant;i++)if(houseSlot[want[i]]<0)activateHouse(want[i]);
 }
 function houseAt(x,z){const i=cellOf(x),j=cellOf(z);return inGrid(i,j)?navRoom[j*NN+i]-1:-1}
 function indoor(p){
  if(!p||!Number.isFinite(p.x+p.z))return false;
  const h=houseAt(p.x,p.z);
  return h>=0&&!structures[houses[h].structure].collapsed&&!(p.y>=WALL_H);
 }
 // ---------------------------------------------------------------- power-up sites (beacon + ring: 2 draw calls)
 const BEACONS=32,POWER_MAX=30,KIND_COLORS=[0xff7a1a,0x3ad1ff,0xff3b3b,0x6aa8ff,0xffd23a,0x9be8ff,0xc06bff,0x46e07a,0xfff27a,0xff9a2a];
 const siteKind=new Int8Array(Math.max(1,powerSites.length)).fill(-1),beaconSite=new Int16Array(BEACONS).fill(-1);
 const powerFlat=[];let powerCount=0,powersRev=0;
 const beaconMesh=new T.InstancedMesh(unit.box,material('beacon').full,BEACONS),ringMesh=new T.InstancedMesh(unit.ring,material('beacon').full,BEACONS);
 beaconMesh.name='Power-up';ringMesh.name='Anelli dei power-up';
 for(const m of [beaconMesh,ringMesh]){m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);_m.makeScale(0,0,0);
  for(let i=0;i<BEACONS;i++){m.setMatrixAt(i,_m);m.setColorAt(i,_c.setHex(0xffffff))}m.visible=false;root.add(track(m,'beacon'))}
 function writeBeacon(n,spin){
  const id=beaconSite[n];
  if(id<0||siteKind[id]<0){_m.makeScale(0,0,0);beaconMesh.setMatrixAt(n,_m);ringMesh.setMatrixAt(n,_m);return}
  const site=powerSites[id];
  _e.set(.6155,spin,.7854);_q.setFromEuler(_e);_m.compose(_p.set(site.x,site.y+.62+.06*Math.sin(spin*1.7),site.z),_q,_s.set(.38,.38,.38));beaconMesh.setMatrixAt(n,_m);
  _q.identity();_m.compose(_p.set(site.x,site.y+.05,site.z),_q,_s.set(1.15,1,1.15));ringMesh.setMatrixAt(n,_m);
 }
 function powersChanged(){
  powersRev++;sceneRev++;powerFlat.length=0;powerCount=0;
  for(let n=0;n<BEACONS;n++){const id=beaconSite[n];if(id>=0&&siteKind[id]>=0){powerFlat.push(id,siteKind[id]);powerCount++}}
  beaconMesh.visible=ringMesh.visible=powerCount>0;
 }
 function setPowers(flat){
  siteKind.fill(-1);beaconSite.fill(-1);
  let n=0;
  if(Array.isArray(flat))for(let i=0;i+1<flat.length&&n<POWER_MAX;i+=2){
   const id=flat[i],k=flat[i+1];
   if(!Number.isInteger(id)||id<0||id>=powerSites.length||!Number.isInteger(k)||k<0||k>9||siteKind[id]>=0)continue;
   if(structures[houses[powerSites[id].house].structure].collapsed)continue;
   siteKind[id]=k;beaconSite[n]=id;beaconMesh.setColorAt(n,_c.setHex(KIND_COLORS[k]));ringMesh.setColorAt(n,_c);n++;
  }
  for(let i=0;i<BEACONS;i++)writeBeacon(i,i*.7);
  beaconMesh.instanceMatrix.needsUpdate=ringMesh.instanceMatrix.needsUpdate=true;beaconMesh.instanceColor.needsUpdate=ringMesh.instanceColor.needsUpdate=true;
  powersChanged();
  return powerCount;
 }
 function takePower(id){
  if(!Number.isInteger(id)||id<0||id>=powerSites.length||siteKind[id]<0)return -1;
  const k=siteKind[id];siteKind[id]=-1;
  for(let n=0;n<BEACONS;n++)if(beaconSite[n]===id){writeBeacon(n,0);beaconMesh.instanceMatrix.needsUpdate=ringMesh.instanceMatrix.needsUpdate=true}
  powersChanged();return k;
 }
 function powerNear(x,y,z,r=1.3){
  const h=houseAt(x,z);if(h<0)return -1;
  const site=powerSites[houses[h].site];if(siteKind[site.id]<0)return -1;
  const dx=x-site.x,dz=z-site.z;
  return dx*dx+dz*dz<=r*r&&Math.abs((y||0)-site.y)<2?site.id:-1;
 }
 function spinBeacons(p){
  let any=false;
  for(let n=0;n<BEACONS;n++){
   const id=beaconSite[n];if(id<0||siteKind[id]<0)continue;
   const site=powerSites[id];if((site.x-p.x)**2+(site.z-p.z)**2>1600)continue;
   writeBeacon(n,clock.value*2.2+n);any=true;
  }
  if(any)beaconMesh.instanceMatrix.needsUpdate=true;
 }
 // ---------------------------------------------------------------- co-op world state (host → guest deltas, docs/V2_0.md §5.5)
 // sceneFrame() = [C, S, P, B, R]: collapsed ids (recent + rotating window), damage stages,
 // the active power-up set when it changes and every 40 snapshots, the bitset of every
 // broken prop every 40 snapshots, a revision. Arrays are reused: serialise at once.
 const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',B64I=new Int8Array(128).fill(-1);
 for(let i=0;i<64;i++)B64I[B64.charCodeAt(i)]=i;
 const BIT_CHARS=Math.ceil(props.length/6),bitBuf=new Uint16Array(BIT_CHARS);
 const scC=[],scS=[],scP=[],sceneOut=[scC,scS,null,null,0];
 let sceneSer=0,sceneRev=0,powersSent=-1,bitsetRev=-1,bitsetStr='';
 function propBitset(){
  if(bitsetRev===propRev)return bitsetStr;
  for(let c=0;c<BIT_CHARS;c++){let v=0;for(let b=0;b<6;b++){const i=c*6+b;if(i<props.length&&props[i].destroyed)v|=1<<b}bitBuf[c]=B64.charCodeAt(v)}
  bitsetStr=String.fromCharCode.apply(null,bitBuf);bitsetRev=propRev;return bitsetStr;
 }
 function sceneFrame(){
  const ser=++sceneSer,refresh=ser%40===1;
  scC.length=0;scS.length=0;
  for(let i=collapsedN-1;i>=0&&scC.length<16;i--){const rec=structures[collapsedIds[i]];if(ser-rec.collapseSer>3)break;scC.push(rec.id)}
  if(collapsedN){const start=(ser*8)%collapsedN,n=Math.min(8,collapsedN);for(let k=0;k<n;k++)scC.push(collapsedIds[(start+k)%collapsedN])}
  for(let i=0;i<damaged.length&&scS.length<32;i++){const rec=structures[damaged[i]];if(ser-rec.stageSer<=3)scS.push(rec.id,rec.stage)}
  if(damaged.length){const start=(ser*8)%damaged.length,n=Math.min(8,damaged.length);for(let k=0;k<n;k++){const rec=structures[damaged[(start+k)%damaged.length]];scS.push(rec.id,rec.stage)}}
  if(powersRev!==powersSent||refresh){scP.length=0;for(let i=0;i<powerFlat.length;i++)scP.push(powerFlat[i]);sceneOut[2]=scP;powersSent=powersRev}else sceneOut[2]=null;
  sceneOut[3]=refresh?propBitset():null;
  sceneOut[4]=sceneRev&65535;
  return sceneOut;
 }
 const isInt=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
 function validScene(f){
  if(!Array.isArray(f)||f.length!==5)return false;
  const C=f[0],S=f[1],P=f[2],B=f[3];
  if(!Array.isArray(C)||C.length>24||!Array.isArray(S)||S.length>48||S.length%2)return false;
  for(let i=0;i<C.length;i++)if(!isInt(C[i],0,structures.length-1))return false;
  for(let i=0;i<S.length;i+=2)if(!isInt(S[i],0,structures.length-1)||!isInt(S[i+1],1,2))return false;
  if(P!==null){
   if(!Array.isArray(P)||P.length>POWER_MAX*2||P.length%2)return false;
   for(let i=0;i<P.length;i+=2)if(!isInt(P[i],0,powerSites.length-1)||!isInt(P[i+1],0,9))return false;
  }
  if(B!==null){
   if(typeof B!=='string'||B.length!==BIT_CHARS)return false;
   for(let i=0;i<B.length;i++){const c=B.charCodeAt(i);if(c>127||B64I[c]<0)return false}
  }
  return isInt(f[4],0,65535);
 }
 // Guest side: converge on the host's world. Effects only near the local player.
 const sceneEvents=blank(),fxPt=point(0,0,0),fxInfo={kind:'building',width:0,height:0,depth:0,tint:0x7d766a};
 let sceneFx=null,viewX=0,viewZ=0;
 function sceneEffects(fx){
  const ev=sceneEvents;
  if(fx)for(let i=0;i<ev.collapses.length;i++){
   const e=ev.collapses[i];if((e.x-viewX)**2+(e.z-viewZ)**2>6400)continue;
   fx.collapseDust?.(e.x,e.z,e.sx,e.sz);
   fxPt.x=e.x;fxPt.y=1.2;fxPt.z=e.z;fxInfo.width=e.sx*.7;fxInfo.depth=e.sz*.7;fxInfo.height=2.4;fxInfo.tint=structures[e.id].col;
   fx.propDebris?.(fxPt,'stone',40,null,fxInfo);
  }
  if(fx)for(let i=0;i<ev.propBreaks.length;i++){
   const b=ev.propBreaks[i];
   if(b.light>=0)fx.killLight?.(b.light);
   if((b.center.x-viewX)**2+(b.center.z-viewZ)**2<=3600)fx.propDebris?.(b.center,b.materialType,b.count,b.origin,b);
  }
  ev.collapses.length=ev.structureHits.length=ev.propBreaks.length=ev.windows.length=0;
 }
 function applyScene(f,fx){
  if(!validScene(f))return false;
  if(fx)sceneFx=fx;
  const C=f[0],S=f[1],P=f[2],B=f[3];
  for(let i=0;i<C.length;i++){const rec=structures[C[i]];if(rec.collapsed||rec.queued||rec.landmark)continue;rec.fromScene=true;requestCollapse(rec,sceneEvents)}
  for(let i=0;i<S.length;i+=2){const rec=structures[S[i]];if(!rec.collapsed&&S[i+1]>rec.stage)setStage(rec,S[i+1])}
  if(P)setPowers(P);
  if(B)for(let c=0;c<BIT_CHARS;c++){
   const v=B64I[B.charCodeAt(c)];if(!v)continue;
   for(let b=0;b<6;b++)if(v>>b&1){const p=props[c*6+b];if(p&&!p.destroyed)destroyProp(p,sceneEvents,null,false)}
  }
  sceneEffects(fx);
  return true;
 }
 function popCollapse(){
  const rec=structures[cq[cqHead]];cqHead=(cqHead+1)%CQ;cqN--;rec.queued=false;
  if(rec.collapsed)return;
  if(rec.fromScene){collapseStructure(rec,sceneEvents);sceneEffects(sceneFx)}
  else collapseStructure(rec,late);
 }
 // ---------------------------------------------------------------- per frame, quality, disposal
 let visX=Infinity,visZ=Infinity,visRev=0,qualityRev=1;
 let updateMs=0;
 function update(dt,actors){
  if(disposed)return;
  clock.value+=dt||0;frameNo++;
  // Deferred relabel after a collapse, then at most one queued collapse per frame.
  if(compDirty&&relabelDeferred&&clock.value>=relabelAt)labelComponents();
  if(cqN&&lastCollapseFrame!==frameNo)popCollapse();
  const primary=actors&&actors[0];
  if(!primary||!Number.isFinite(primary.x+primary.z))return;
  viewX=primary.x;viewZ=primary.z;
  if((interiorTimer-=dt||0)<=0){interiorTimer=.2;checkInteriors(actors)}
  if(powerCount)spinBeacons(primary);
  if(visRev===qualityRev&&(primary.x-visX)**2+(primary.z-visZ)**2<9)return;
  visX=primary.x;visZ=primary.z;visRev=qualityRev;
  for(let i=0;i<allChunks.length;i++){
   const c=allChunks[i],d=Math.max(0,Math.hypot(c.x-visX,c.z-visZ)-CHUNK*.6);
   const show=d<=farR;
   if(c.group.visible!==show)c.group.visible=show;
   if(!show)continue;
   const near=d<nearR;
   if(c.near.visible!==near)c.near.visible=near;
   if(c.far.visible===near)c.far.visible=!near;
  }
 }
 function setLowQuality(on,profile=on?'low':'high'){
  if(disposed||profileName===profile)return;
  profileName=profile;lowQuality=!!on;
  for(const m of swappable){const t=material(m.userData.owType);m.material=lowQuality?t.low:t.full}
  nearR=profile==='low'?44:profile==='medium'?54:64;farR=profile==='low'?92:profile==='medium'?100:110;
  qualityRev++;
 }
 function setGlow(f){const m=mats.glow;if(m)m.full.color.setScalar(f)}
 function dispose(){
  if(disposed)return;disposed=true;scene.remove(root);
  root.traverse(m=>{if(m.isInstancedMesh)m.dispose()});
  for(const r of resources)r.dispose();root.clear();encounterSites.clear();
 }
 // ---------------------------------------------------------------- API
 const spawn={x:0,y:0,z:14,yaw:Math.PI};
 const exit=point(0,0,-16);
 const sectorGate={name:'Città',open:true,targets:[]};
 const tile=(k,x,z)=>{if(k)return 0;const i=cellOf(x),j=cellOf(z);return inGrid(i,j)?navFree[j*NN+i]:0};
 update(0,[spawn]);
 // Everything built so far is static: compose each matrix once instead of on
 // every render (about 2600 objects). Later additions (decals) keep the default.
 root.traverse(o=>{if(!o.userData.follows){o.updateMatrix();o.matrixAutoUpdate=false}});
 root.updateMatrixWorld(true);
 const open={radius:RADIUS,limit:LIMIT,landmarks,sealPairs,supplySites:supply,districts:DISTRICTS,
  districtAt:(x,z)=>x*x+z*z<76*76?null:DISTRICTS[districtIndex(x,z)],
  spawnRing,flow,setFlowTarget,nearestFree,minimap,setSeal,
  view:{far:140,fogDensity:.016,reflections:false},
  _footprints:footprints,_cat:cat,
  // 2.0: devastation, enterable houses, power-up sites.
  structures,houses,powerSites,houseAt,indoor,propsInBox,hitProp,damagePropsNear,flushEvents,
  setPowers,takePower,powerNear,powerList:()=>powerFlat,
  houseCollapsed:h=>h>=0&&h<houses.length&&structures[houses[h].structure].collapsed,
  collapseStructure:id=>{const rec=structures[id];if(!rec||rec.collapsed||rec.landmark)return null;const out=blank();collapseStructure(rec,out);return out},
  get navRevision(){return navRevision},
  _interiors:{meshes:iMeshes,slots:slotHouse,get active(){return interiorsActive},get lastMs(){return lastActivateMs},check:checkInteriors,INTERIORS},
  _powers:{beacon:beaconMesh,ring:ringMesh,kinds:siteKind},
  // Tests: the component labels and a forced full pass (refreshNav merges locally).
  _nav:{comp:navComp,free:navFree,room:navRoom,relabel:labelComponents,cellOf,cellC,NN,get main(){return mainComp},get dirty(){return compDirty},get deferred(){return relabelDeferred}},
  stats:{buildMs,solids:solids.length,props:props.length,walkableCells:freeCount(),roadNodes:roads.length,lastExpanded:()=>lastExpanded,
   structures:structures.length,houses:houses.length,houseCandidates:houseCands.length,houseTarget,houseLinked:houseLinkedCount,fences,lightSites:lightSites.length}};
 return {spawn,bindCoopPartner:p=>{coopPartner=p},bindReplica:on=>{replicating=!!on},
  sceneFrame,validScene,applyScene,parliamentStage:0,presidencyFlag:undefined,get spawns(){return spawns},sectorGate,openSectorGate:()=>{},
  sectorAt:()=>'A',foodSites:[supply],floorIndexAt:()=>0,roofTopY:SKY_H*2,planBossDrop,breachBossFloor,
  bloodProbe,bloodDistance,bloodFloor,bloodPoolRadius,get floorRevision(){return 0},
  walkableTileMask:[navFree],tile,hasCeiling:p=>indoor(p),isPerimeterSafe:(k,x,z)=>tile(k,x,z)>0,safeZones:[[]],lift:null,unlockLift:()=>{},liftTarget:()=>null,recoverLanding,
  get activeStage(){return 0},akAmmoSpawns:akAmmo,spawnSites,canSpawnAt,stairs:[],doors:[],landmarks,exit,rooms,lightSites,kind:'openworld',storeys:1,
  setLowQuality,setGlow,bloodStreak,move,pushOut,support,footHeight,isHoleAt:()=>false,update,route,prepareRoutes:()=>{},clearLine,wavePath,rayDistance,
  cameraCast,room:p=>{const h=indoor(p)?houseAt(p.x,p.z):-1;return h>=0?'Casa · '+houses[h].districtName:roomName(p.x,p.z)},probe,shoot,blast,breakProp,scorch,bloodMark,bloodStain,storeyHeight:SKY_H,R_PLAYER:.28,
  _props:props,_floorCells:[],_stairZones:[],_doorZones:[],open,dispose};
}
host.UTOpenWorld={create,RADIUS,LIMIT,DISTRICTS};
})(typeof window==='undefined'?globalThis:window);
