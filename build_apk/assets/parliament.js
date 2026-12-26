/* Fourth world. All coordinates are in metres. Only build the unlocked wings.
 * Floor strips own both their geometry and their walkable top surface. */
(function(host){
'use strict';
// The central hanging is corrugated along X. Each strip uses the same two
// vertices for intersections and drawing, without a scene-wide ray cast.
function presidencyFire(T,cloth,resources){
 const pos=cloth.geometry.attributes.position,cols=cloth.geometry.parameters.widthSegments;
 const {x,y,z}=cloth.position,w=cloth.geometry.parameters.width,h=cloth.geometry.parameters.height;
 const left=x-w/2,bottom=y-h/2,step=w/cols,clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
 const depths=new Float32Array(cols+1),slopes=new Float32Array(cols);
 for(let i=0;i<=cols;i++){
  depths[i]=z-pos.getZ(cols-i);
  if(i)slopes[i-1]=(depths[i]-depths[i-1])/step;
 }
 function depth(px){
  const u=clamp((px-left)/step,0,cols),i=Math.min(cols-1,Math.floor(u));
  return depths[i]+slopes[i]*(u-i)*step;
 }
 let slope=0;
 function intersect(a,b,limit){
  if(Math.max(a.z,b.z)<z-.086||Math.min(a.z,b.z)>z+.086||
     Math.max(a.y,b.y)<bottom||Math.min(a.y,b.y)>bottom+h||
     Math.max(a.x,b.x)<left||Math.min(a.x,b.x)>left+w)return limit;
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  const lo=clamp(Math.floor((Math.min(a.x,b.x)-left)/step),0,cols-1);
  const hi=clamp(Math.floor((Math.max(a.x,b.x)-left)/step),0,cols-1);
  for(let i=lo;i<=hi;i++){
   const k=slopes[i],den=dz-dx*k;
   if(Math.abs(den)<1e-8)continue;
   const offset=a.x-left-i*step,t=(depths[i]+k*offset-a.z)/den;
   if(t<0||t>=limit)continue;
   const u=offset+dx*t,v=a.y+dy*t-bottom;
   if(u>=-1e-7&&u<=step+1e-7&&v>=0&&v<=h){limit=t;slope=k}
  }
  return limit;
 }
 function normal(d){
  const nz=(d.z-d.x*slope>0?-1:1)/Math.sqrt(1+slope*slope);
  return {x:-slope*nz,y:0,z:nz};
 }

 // Padded cloth-space atlas: char and perforation, local convection, glow.
 // Only an impact writes pixels. Motion lives entirely in the fragment shader.
 const W=384,H=288,spanX=8.64,spanY=6.48,padX=(spanX-w)/2,padY=.45;
 const pixels=new Uint8Array(W*H*4),map=new T.DataTexture(pixels,W,H);
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
 let seed=8129;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 // Tiled turbulence, with different scales in each channel. Keep one small
 // lookup texture shared by all flames instead of a particle emitter per hit.
 const N=128,noise=new Uint8Array(N*N*4);
 for(let i=0;i<noise.length;i++)noise[i]=rand()*256;
 const grain=new T.DataTexture(noise,N,N);
 grain.wrapS=grain.wrapT=T.RepeatWrapping;
 grain.magFilter=grain.minFilter=T.LinearFilter;grain.needsUpdate=true;
 const uniforms={uBurn:{value:map},uNoise:{value:grain},uTime:{value:0},uSpread:{value:-1},
  uOrigin:{value:new T.Vector2()},uSimple:{value:false},uSize:{value:new T.Vector2(w,h)},
  uPad:{value:new T.Vector2(padX,padY)},uSpan:{value:new T.Vector2(spanX,spanY)}};
 const mat=cloth.material;
 mat.customProgramCacheKey=()=> 'presidency-cloth-v1';
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms);
  s.fragmentShader=`uniform sampler2D uBurn;
    uniform vec2 uSize,uPad,uSpan,uOrigin;
    uniform float uTime,uSpread;
    `+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    #ifdef USE_MAP
     vec2 clothCoord=vMapUv*uSize;
     vec3 singe=texture2D(uBurn,(clothCoord+uPad)/uSpan).rgb;
     if(singe.r>.70)discard;
     float rim=smoothstep(.44,.67,singe.r);
     float black=smoothstep(.025,.24,singe.r);
     float scorched=1.-smoothstep(uSpread-.45,uSpread+.25,length(clothCoord-uOrigin));
     diffuseColor.rgb*=1.-.78*scorched;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.013,.003,.001),black);
     diffuseColor.rgb+=vec3(1.95,.22,.006)*rim*(.8+.2*sin(uTime*9.+clothCoord.x*27.));
    #endif`);
 };

 const geo=new T.PlaneGeometry(spanX,spanY,cols+8,1);
 const firePos=geo.attributes.position;
 for(let i=0;i<firePos.count;i++){
  const px=x-firePos.getX(i);
  firePos.setZ(i,z-depth(px)+.018);
 }
 const flameMat=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,side:T.FrontSide,toneMapped:false,
  vertexShader:`
    varying vec2 vFire;
    void main(){
     vFire=uv;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
   varying vec2 vFire;
   uniform sampler2D uBurn,uNoise;
   uniform vec2 uSize,uPad,uSpan,uOrigin;
   uniform float uTime,uSpread;
   uniform bool uSimple;
   void main(){
    vec2 p=vFire*uSpan-uPad;
    vec3 heat=texture2D(uBurn,vFire).rgb;
    if(uSpread<0. && heat.b<.002 && heat.g<.002 &&
       texture2D(uBurn,vFire-vec2(0.,.039)).g<.002)discard;
    // The two noise fields advect upwards at different rates. Hot cores
    // are yellow, cooler filaments turn red and their edges fade to smoke.
    float t=uTime;
    vec2 drift=p-vec2(.045*sin(3.*t+p.y*2.),1.46*t);
    vec2 swirl=texture2D(uNoise,drift*vec2(.023,.013)).rg-.5;
    vec2 q=drift+swirl*vec2(.37,.15);
    float n=texture2D(uNoise,q*vec2(.053,.028)).b;
    float fine=uSimple?n:texture2D(uNoise,(q+vec2(.04,-.42)*t)*vec2(.119,.077)).g;
    float f=.52*n+.21*fine+.27*(swirl.y+.5);
    // Lift the local flame away from the aperture, leaving the hot
    // torn edge visible at the base even on a small display.
    float localHeat=texture2D(uBurn,vFire+vec2(.014*swirl.x,-.036-.015*swirl.y)).g;
    float flame=(localHeat*1.10+.97*f-.45)*smoothstep(.0,.4,localHeat);
    float glow=.17*heat.b;
    flame*=1.-smoothstep(.28,.65,heat.r);
    if(uSpread>=0.){
     float edge=min(p.x,uSize.x-p.x);
     float reach=1.-smoothstep(uSpread-.65,uSpread+.1,distance(p,uOrigin)-.46*f);
     float side=smoothstep(-.28,.14,edge+swirl.x*.31);
     float foot=smoothstep(-.23,.09,p.y+.13*swirl.y);
     float top=p.y-uSize.y;
     float veil=1.-smoothstep(.0,1.42,top);
     float source=side*foot*veil*reach;
     float strand=texture2D(uNoise,q*vec2(.039,.010)).r;
     float tongues=.36+1.17*(f-.5)+.58*(strand-.5)+.17*swirl.x;
     float ridge=.30*(1.-smoothstep(0.,.61,abs(top)))+.20*(1.-smoothstep(.0,.32,abs(edge)));
     ridge+=.27*(1.-smoothstep(.0,.72,p.y));
     float sheet=source*(tongues+ridge)-max(0.,top)*.12;
     flame=max(flame,sheet);
     glow=max(glow,source*(.13+.21*n));
    }
    float core=smoothstep(.49,1.18,flame);
    float body=smoothstep(.21,.57,flame);
    vec3 fire=mix(vec3(.83,.027,.001),vec3(1.53,.225,.006),body);
    fire=mix(fire,vec3(2.2,1.14,.20),core);
    float alpha=max(glow,smoothstep(.10,.59,flame)*.94);
    if(uSpread>=0. && !uSimple){
     // Advected individual embers break up the top of the fire.
     vec2 grid=(p-vec2(.08*sin(4.*p.y+t),t*1.92))*vec2(4.5,2.4);
     vec2 mote=texture2D(uNoise,(floor(grid)+.5)/128.).gb;
     vec2 offset=(fract(grid)-(.24+.52*mote))*vec2(1.,.79);
     float spark=(1.-smoothstep(.018,.083,length(offset)))*step(.82,mote.y)
       *(1.-smoothstep(uSpread-.5,uSpread+.25,length(p-uOrigin)))
       *(1.-smoothstep(uSize.y+1.,uSize.y+1.8,p.y))*smoothstep(0.,.6,p.y);
     fire=mix(fire,vec3(2.3,1.1,.07),spark);
     alpha=max(alpha,spark);
    }
    if(alpha<.012)discard;
    gl_FragColor=vec4(fire,alpha);
    #include <colorspace_fragment>
   }`
 });
 const flame=new T.Mesh(geo,flameMat);flame.name='Fuoco della presidenza';
 flame.position.set(x,bottom-padY+spanY/2,z);flame.rotation.y=Math.PI;
 flame.visible=false;cloth.parent.add(flame);
 resources.push(map,grain,geo,flameMat);
 let score=0,holes=0,record=null;
 // Track the actual ignition point, then the whole cloth as the flame spreads.
 const fireOrigin={x,y,z};
 const threshold=25,scale=W/spanX;
 function mark(p,amount,radius){
  if(!Number.isFinite(p.x+p.y+p.z)||!(amount>0))return;
  if(record)record(p,amount,radius);
  const u=clamp(left+w-p.x,0,w),v=clamp(p.y-bottom,0,h);
  const cx=(u+padX)*scale,cy=(v+padY)*scale;
  const prior=pixels[4*(Math.floor(cy)*W+Math.floor(cx))];
  if(prior<178)holes++;
  else radius*=1.24;
  const length=radius*3.4+.16,area=radius*2.7;
  const x1=Math.max(0,Math.floor(cx-area*scale)),x2=Math.min(W-1,Math.ceil(cx+area*scale));
  const y1=Math.max(0,Math.floor(cy-area*scale)),y2=Math.min(H-1,Math.ceil(cy+(length+area)*scale));
  for(let j=y1;j<=y2;j++)for(let i=x1;i<=x2;i++){
   const k=(i+j*W)*4,dx=(i+.5-cx)/scale,dy=(j+.5-cy)/scale;
   const r=Math.sqrt(dx*dx+dy*dy)/radius;
   const scar=Math.max(0,1.21-r*(.57+.26*rand()));
   const height=Math.max(0,dy)/length;
   const tongue=Math.max(0,1.13-height-Math.abs(dx-.035*Math.sin(10*dy)*height)/radius*.55+Math.min(0,dy)/radius);
   const halo=Math.max(0,1-Math.hypot(dx,dy*.66)/area);
   pixels[k]=Math.max(pixels[k],Math.min(255,255*scar));
   pixels[k+1]=Math.max(pixels[k+1],Math.min(255,255*tongue));
   pixels[k+2]=Math.max(pixels[k+2],255*halo);
  }
  map.needsUpdate=true;flame.visible=true;
  const before=score;score=Math.min(100,score+amount);
  if(before<threshold){
   const weight=amount/score;
   fireOrigin.x+=(p.x-fireOrigin.x)*weight;
   fireOrigin.y+=(p.y-fireOrigin.y)*weight;
   fireOrigin.z=depth(fireOrigin.x);
  }
  if(before<threshold&&score>=threshold){
   uniforms.uOrigin.value.set(u,v);uniforms.uSpread.value=0;
  }
 }
 function hit(p,kind){
  const heavy=kind==='shotgun'||kind==='m870';
  if(kind==='launcher')mark(p,18,.41);
  else mark(p,heavy?3.5:kind==='ak'?4:5,heavy?.165:.14);
 }
 const nearest={x:0,y:0,z:0};
 function blast(c,power,clearLine){
  const reach=2.4*power;
  if(!(reach>0)||Math.abs(c.z-z)>reach+.086)return;
  nearest.x=clamp(c.x,left,left+w);nearest.y=clamp(c.y,bottom,bottom+h);
  nearest.z=depth(nearest.x);
  const d=Math.hypot(nearest.x-c.x,nearest.y-c.y,nearest.z-c.z);
  if(d>=reach||!clearLine(c,nearest))return;
  const intensity=Math.min(1,power*(1-Math.max(0,d-.06)/reach));
  mark(nearest,18*intensity,.13+.29*intensity);
 }
 function update(dt){
  if(!flame.visible)return;
  uniforms.uTime.value+=dt;
  if(score>=threshold){
   uniforms.uSpread.value=Math.min(10,uniforms.uSpread.value+dt*6.4);
   const spread=1-Math.exp(-dt*2.7);
   fireOrigin.x+=(x-fireOrigin.x)*spread;
   fireOrigin.y+=(y-fireOrigin.y)*spread;
   fireOrigin.z+=(z-fireOrigin.z)*spread;
  }
 }
 return {intersect,normal,hit,blast,update,mark,fireOrigin,record(fn){record=fn},setLow(on){uniforms.uSimple.value=on},
  get damage(){return score/100},get holes(){return holes},get burning(){return score>=threshold}};
}

// Only the two CPU byte arrays are reused between levels. Every GL resource
// is owned by its own scene and released on exit. Keep this seed independent
// of the layout, so the second visit produces identical geometry.
let roadTextures;
function makeRoadTextures(){
 let seed=7519;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 // Build a tileable field in octaves. Reuse its low frequencies for the
 // shape of the damp patches, stone stains and banks of distant mist.
 const N=512,M=N-1,field=new Float32Array(N*N);
 for(const size of [4,8,16,32,64]){
  const t=new Float32Array(size*size),mask=size-1;
  for(let i=0;i<t.length;i++)t[i]=rand()-.5;
  for(let z=0;z<N;z++){
   const v=z*size/N,y=v|0,dy=v-y,a=y*size,b=((y+1)&mask)*size;
   for(let x=0;x<N;x++){
    const u=x*size/N,l=u|0,r=(l+1)&mask,dx=u-l;
    field[z*N+x]+=((t[a+l]*(1-dx)+t[a+r]*dx)*(1-dy)+(t[b+l]*(1-dx)+t[b+r]*dx)*dy);
   }
  }
 }
 const patina=new Uint8ClampedArray(N*N*4),relief=new Uint8ClampedArray(patina.length);
 const heights=new Float32Array(N*N);
 for(let i=0;i<field.length;i++){
  const k=4*i,v=field[i],wet=Math.min(1,Math.max(0,(-v-.35)*2.2));
  const stone=rand()+rand()-1,grit=rand()>.976?65:0;
  const color=102+v*18+stone*49+grit*.84-7*wet;
  patina[k]=color;patina[k+1]=color+1;patina[k+2]=color+2;patina[k+3]=126+v*75;
  heights[i]=v*6+stone*26+grit*.38;
  relief[k+3]=221+stone*50-wet*159;
 }
 // Worn tar seams, narrow fractures and short branching cracks. Coordinates
 // wrap through the edge of the tile so a fissure can cross a repeat.
 function crack(x,z,a,n,branch){
  for(let i=0;i<n;i++){
   const j=((z|0)&M)*N+((x|0)&M),k=4*j;
   patina[k]*=.27;patina[k+1]*=.27;patina[k+2]*=.27;heights[j]-=27;
   if(!branch&&rand()<.031)crack(x,z,a+rand()*2.2-1.1,10+rand()*34,true);
   a+=(rand()-.5)*.62;x+=Math.cos(a);z+=Math.sin(a);
  }
 }
 for(let i=0;i<14;i++)crack(rand()*N,rand()*N,rand()*6.28,23+rand()*101,false);
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){
  const j=z*N+x,k=4*j;
  relief[k]=128+heights[z*N+((x-1)&M)]-heights[z*N+((x+1)&M)];
  relief[k+1]=128+heights[((z-1)&M)*N+x]-heights[((z+1)&M)*N+x];
  relief[k+2]=252;
 }
 return {patina,relief,N};
}

// The street is one continuous surface around the building. A repeatable
// material for the aggregate and vertex colours for the painted lines avoid
// placing hundreds of tiny objects on top of the walkable slabs.
function boulevard(T,parent,resources,clock){
 let seed=2261667375;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function texture(pixels,w,h,color){
  const t=new T.DataTexture(pixels,w,h);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=2;
  if(color)t.colorSpace=T.SRGBColorSpace;
  t.needsUpdate=true;resources.push(t);return t;
 }
 function mesh(name,g,m){
  const o=new T.Mesh(g,m);o.name=name;parent.add(o);resources.push(g,m);return o;
 }
 const {patina,relief,N}=roadTextures||(roadTextures=makeRoadTextures());
 const asphalt=texture(new Uint8Array(patina.buffer),N,N,true);
 const detail=texture(new Uint8Array(relief.buffer),N,N,false);
 // One shared PBR material for the street, the damaged road paint and the
 // entrance paving. On low settings the existing world pass keeps albedo
 // and vertex colours while swapping out normal mapping and reflections.
 const positions=[],colors=[],uv=[],indices=[];
 function tile(x1,x2,z1,z2,y,color,u=0,v=0,scale=6.4){
  const i=positions.length/3;
  for(const [x,z] of [[x1,z1],[x1,z2],[x2,z2],[x2,z1]]){
   positions.push(x,y,z);uv.push(x/scale+u,-z/scale+v);
   colors.push(...color);
  }
  indices.push(i,i+1,i+2,i,i+2,i+3);
 }
 // Carry the road, tyre tracks and gutter shadows continuously around the
 // perimeter. Keep the rear staircase open and leave room for impact marks.
 function lane(x1,x2,z1,z2){
  const vertical=z1===-18;
  const cols=Math.ceil((x2-x1)*(vertical?2:.67)),rows=Math.ceil((z2-z1)*(vertical?.67:2)),start=positions.length/3;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const x=x1+(x2-x1)*i/cols,z=z1+(z2-z1)*j/rows,az=Math.abs(z);
   const side=az<24,offset=side?Math.abs(x)-31.5:az-28;
   const dirt=1-.32*Math.exp(-Math.abs(Math.abs(offset)-2.5)*3.2)-.18*Math.exp(-Math.abs(Math.abs(offset)-.9)*4);
   const edge=Math.min(35-Math.abs(x),33-az,Math.max(Math.abs(x)-28,az-18));
   const intensity=dirt*(.96+rand()*.23)*Math.min(1,.38+edge*.46);
   const rust=rand()*.13;
   positions.push(x,0,z);uv.push(x/6.4,-z/6.4);colors.push(intensity,intensity*(1-rust),intensity*(1-rust*1.6));
   if(i&&j){
    const p=start+j*(cols+1)+i;
    indices.push(p-cols-2,p-1,p,p-cols-2,p,p-cols-1);
   }
  }
 }
 lane(-35,35,18,33);lane(-35,35,-33,-25);
 for(const s of [-1,1]){
  const shade=[.27,.28,.32];
  tile(-52,52,s<0?-48:33,s<0?-33:48,-.01,shade);
  tile(s<0?-48:35,s<0?-35:48,-33,33,-.01,shade);
  lane(s<0?-35:4,s<0?-4:35,-25,-18);lane(s<0?-35:28,s<0?-28:35,-18,18);
  for(let i=0;i<7;i++){
   const x=s*(4.1+4*i);
   for(const z of [-28,28])tile(x-1,x+1,z-.072,z+.072,.002,[3.5,3.1,2.38]);
  }
  // Tyre lanes wear through the paint, particularly on the crossings.
  for(let i=-2;i<=2;i++)for(let j=0;j<20;j++){
   const off=-3.10+j*.31,d=Math.abs(off),t=s*28+off;
   const c=(Math.abs(d-.9)<.28||Math.abs(d-2.5)<.28?1.88:3.88)+Math.sin(i*9+j)*.31;
   tile(i*.95-.26,i*.95+.26,t,t+.31,.003,[c,c*.96,c*.89]);
  }
 }
 // Stagger the stone pavers and recess the grout very slightly below them.
 for(let row=0;row<8;row++){
  const a=18+row*.775;
  for(let j=-31;j<31;j++){
   const u=(j+(row%2)*.5)*1.16,c=1.55+rand()*.44;
   const x1=Math.max(-34.5,u+.015),x2=Math.min(34.5,u+1.145);
   if(x1<x2)tile(x1,x2,a+.014,a+.761,.004,[c,c*.86,c*.69],rand(),rand(),2.4);
  }
 }
 const ground=new T.BufferGeometry();
 ground.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 ground.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 ground.setIndex(indices);ground.computeVertexNormals();
 const pavement=new T.MeshStandardMaterial({map:asphalt,normalMap:detail,normalScale:new T.Vector2(.86,.86),
  roughness:.92,vertexColors:true,emissive:0x838991,emissiveMap:asphalt,emissiveIntensity:.155});
 const reflections=host.__arcReflectionUniforms;
 pavement.customProgramCacheKey=()=>'boulevard-wet-1';
 pavement.onBeforeCompile=shader=>{
  shader.uniforms.uRoadReflection=reflections.uReflectionMap;
  shader.uniforms.uRoadProject=reflections.uReflectionMatrix;
  shader.uniforms.uRoadActive=reflections.uHasReflection;
  shader.vertexShader='uniform mat4 uRoadProject; varying vec4 roadUV;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n roadUV=uRoadProject*vec4(position,1.);');
  shader.fragmentShader='uniform sampler2D uRoadReflection; uniform float uRoadActive; varying vec4 roadUV;\n'+
   shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float roadWet=1.-texture2D(normalMap,vNormalMapUv).a;
    roughnessFactor=clamp(1.02-roadWet,.13,1.);`).replace('#include <aomap_fragment>',`#include <aomap_fragment>
    if(uRoadActive>.5&&roadWet>.29){
     vec2 reflected=roadUV.xy/max(.01,roadUV.w)+normal.xz*.011;
     float grazing=1.-max(0.,dot(normal,normalize(vViewPosition)));
     reflectedLight.indirectSpecular+=texture2D(uRoadReflection,clamp(reflected,.001,.999)).rgb*
       smoothstep(.29,.72,roadWet)*(.07+.37*grazing*grazing);
    }`);
 };
 mesh('Asfalto · Viale del Parlamento',ground,pavement).receiveShadow=true;
 // Two staggered rows beyond the playable area. The haze belongs to the city
 // material, so it cannot hide enemies, the exit, or the inside of the hall.
 const faces=[],coords=[],shade=[],tri=[];
 function facade(a,b,c,d,h,id,light){
  const i=faces.length/3,span=Math.max(1,Math.round(Math.hypot(c-a,d-b)/2.28));
  for(const [x,z,u,v] of [[a,b,0,0],[c,d,span,0],[c,d,span,h],[a,b,0,h]]){
   faces.push(x,v,z);coords.push(u,v/3.08);shade.push(id,light);
  }
  tri.push(i,i+1,i+2,i,i+2,i+3);
 }
 for(const s of [-1,1])for(const axis of [0,1])for(const row of [0,1]){
  const face=(x,z,x2,z2,h,id,l)=>axis?facade(z,x,z2,x2,h,id,l):facade(x,z,x2,z2,h,id,l);
  const max=row?54:39;
  for(let i=-max;i<max;){
   const end=Math.min(max,i+6+rand()*7),id=rand()*28;
   const h=(row?6:2+Math.floor(rand()*3))*3.08+Math.floor(rand()*3)*3.08+.31;
   const z=s*((axis?38:36)+row*12+rand()*3);
   face(i,z,end,z,h,id,.89);face(i,z,i,z+s*6,h,id,.56);face(end,z,end,z+s*6,h,id,.57);
   const from=i+(end-i)*.32,to=from+(end-i)*.32;
   face(from,z+s,to,z+s,h+.63+rand()*.65,id*.7,.6);i=end;
  }
 }
 const city=new T.BufferGeometry();
 city.setAttribute('position',new T.Float32BufferAttribute(faces,3));
 city.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
 city.setAttribute('block',new T.Float32BufferAttribute(shade,2));city.setIndex(tri);
 const mist=new T.ShaderMaterial({side:T.DoubleSide,
  uniforms:{uGrain:{value:asphalt},uClock:clock||{value:0}},
  vertexShader:`attribute vec2 block;varying vec2 vBlock,vWindow;varying vec3 vWorld;
   void main(){
    vWorld=position;vWindow=uv;vBlock=block;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`uniform sampler2D uGrain;uniform float uClock;
   varying vec2 vBlock,vWindow;varying vec3 vWorld;
   float randomCell(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
   }
   void main(){
    vec2 cell=floor(vWindow),q=fract(vWindow);
    float id=floor(vBlock.x*12.+.5);
    float style=fract(id*.13579),room=randomCell(cell+id);
    float edge=max(abs(q.x-.5)*1.78,abs(q.y-.528)*1.98);
    float grain=texture2D(uGrain,vWindow*.18,1.).a;
    float frame=1.-smoothstep(.505,.526,edge);
    float cornice=smoothstep(.88,.9,q.y)-smoothstep(.96,.975,q.y);
    float lintel=smoothstep(.20,.24,q.y)-smoothstep(.25,.275,q.y);
    vec3 facade=mix(vec3(.007,.012,.021),vec3(.036,.034,.031),style)*vBlock.y;
    facade*=.62+.54*grain-.47*cornice+.3*lintel-.6*frame;
    float glass=1.-smoothstep(.424,.45,edge);
    float trim=step(.024,abs(q.x-.51))*step(.019,abs(q.y-.619));
    float glow=step(.74,room);
    float blind=step(q.y,.46+.32*fract(room*16.));
    vec3 warm=mix(vec3(.68,.35,.102),vec3(.23,.31,.36),step(.8,fract(room*20.)));
    vec3 pane=vec3(.002,.006,.012)+warm*glow*(.35+.65*blind)*(.44+.54*grain)*(.46+.45*q.y);
    facade=mix(facade,pane,glass*trim);
    if(cell.y<.5){
     float bay=step(.125,q.y)*step(q.y,.755)*step(.095,q.x)*step(q.x,.905);
     float awning=step(.759,q.y)*step(q.y,.806);
     vec3 shop=mix(vec3(.002,.003,.004),vec3(.065,.05,.024),glow);
     facade=mix(facade,shop*(1.-.44*q.y),bay);
     facade+=awning*mix(vec3(.028,.03,.032),vec3(.21,.105,.032),glow);
    }
    facade*=mix(.38,1.,smoothstep(.2,2.1,vWorld.y));
    vec2 wind=vec2(uClock*.009,uClock*.003);
    vec2 p=vec2(vWorld.x+vWorld.z,vWorld.y);
    float veil=texture2D(uGrain,p*vec2(.008,.015)+wind,4.2).a;
    veil=.68*veil+.32*texture2D(uGrain,p*vec2(.018,.056)+wind*.62,3.8).a;
    float farBank=smoothstep(12.,56.,distance(cameraPosition,vWorld));
    float lowBank=1.-smoothstep(.4,9.,vWorld.y);
    float haze=clamp(.064+.49*farBank+.53*lowBank+.55*(veil-.5),.04,.96);
    vec3 air=mix(vec3(.022,.036,.057),vec3(.075,.097,.129),veil);
    gl_FragColor=vec4(mix(facade,air,haze)*(.48+.52*smoothstep(-.4,1.8,vWorld.y)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
 mesh('Palazzi · Nebbia urbana',city,mist);
}

function build({T,clock,stage,H,paint,ROOM,STONE,zone,point,location,foodSites,slabs,stairs,stairZones,akAmmoSpawns,
 lightSites,registerProp,shape,box,cyl,addSolid,solidBox,wall,glass,sign,plant,surface,layers,resources,solids}){
 const wings=stage>=2,outside=stage>=3,PI=Math.PI,rise=.24,upper=rise*6;
 const cream='#dfc7a2',ivory='#fff0cc',wood='#87482f',mahogany='#653328',leather='#9e2335',
  red='#941e31',brass='#dda956',lamp='#ffc06a',dark='#292433',stone='#918b84',blue='#537685';
 const b=(c,x,y,z,w,h,d,m)=>box(0,c,x,y,z,w,h,d,m);
 // Visible trim stands proud of the structural walls. Keep these boxes out
 // of movement, projectile collision, routing and destructible objects.
 const lensTrim=[];
 function trim(x,y,z,w,h,d){
  lensTrim.push({x1:x-w/2,x2:x+w/2,y1:y-h/2,y2:y+h/2,z1:z-d/2,z2:z+d/2});
 }
 function trimBox(c,x,y,z,w,h,d,m){
  b(c,x,y,z,w,h,d,m);trim(x,y,z,w,h,d);
 }
 const block=(c,x,y,z,w,h,d,m)=>solidBox(0,c,x,y,z,w,h,d,m).o;
 const room=(name,x1,x2,z1,z2,y=0,roof=true)=>Object.assign(zone(0,name,x1,x2,z1,z2,roof),{y});
 const spawnAt=(name,x,y,z)=>{
  const p=location(name,x,y,z);foodSites[0].push(p);return p;
 };
 function floor(x1,x2,z1,z2,y,tone,roof=true,m='matte'){
  paint(0,x1,x2,z1,z2,roof?ROOM:STONE);
  surface(x1,x2,z1,z2,y);
  const x=(x1+x2)/2,z=(z1+z2)/2,w=x2-x1,d=z2-z1;
  if(m!=='street')b(tone,x,y-.16,z,w,.32,d,m);
  slabs.push({x1,x2,z1,z2,y1:y-.32,y2:y,k:0,broken:false});
 }
 function roof(x1,x2,z1,z2,y){
  b(cream,(x1+x2)/2,y,(z1+z2)/2,x2-x1,.32,z2-z1);
  slabs.push({x1,x2,z1,z2,y1:y-.16,y2:y+.16,k:0,broken:false});
 }
 function column(x,y,z,height,r=.56){
  cyl(0,cream,x,y+height/2,z,r,height,r,'plaster');
  for(const [h,w,color] of [[.14,1.38,stone],[.32,1.2,brass],[height-.36,1.16,brass],[height-.15,1.48,ivory]])
   cyl(0,color,x,y+h,z,w*r,.20,w*r);
  addSolid(x,y,z,r*1.1,height,r*1.1);
 }
 // In the chamber a lantern is a trap: shot down, it lands on whoever stands below.
 function lantern(x,y,z,drop,name,trap=false){
  if(trap){
   b('#45362c',x,y+drop/2+.5,z,.046,drop-1,.046);
   registerProp(0,24,'glass',null,p=>{
    p.tint='#ffe3a6';b('#45362c',x,y+.55,z,.046,.9,.046);
    cyl(0,brass,x,y+.10,z,1.1,.10,1.1,'metal');cyl(0,lamp,x,y,z,.86,.16,.86,'beacon');
    addSolid(x,y-.15,z,1.15,.42,1.15);
   },'glass').satire='chandelier';
   lightSites.push({x,y:y-.18,z,k:0,room:name});return;
  }
  b('#45362c',x,y+drop/2,z,.046,drop,.046);
  cyl(0,brass,x,y+.10,z,.72,.10,.72,'metal');
  cyl(0,lamp,x,y,z,.58,.13,.58,'beacon');
  lightSites.push({x,y:y-.10,z,k:0,room:name});
 }
 // A row of raised desks follows the shallow bow of the chamber. Position the
 // backrests, lecterns, screens and reading lights in each seat's local frame.
 let seats=0;
 function bench(x,y,z,yaw){
  const co=Math.cos(yaw),si=Math.sin(yaw);
  const piece=(c,h,d,w,th,depth,m='matte',dx=0)=>
   shape(0,'box',m,c,x+co*dx+si*d,y+h,z+co*d-si*dx,w,th,depth,0,yaw);
  registerProp(0,56,'wood',null,()=>{
   piece(wood,.79,.27,1.06,.105,.48,'walnut');
   piece(mahogany,.39,.45,.99,.73,.11,'walnut');
   piece(brass,.855,.49,1.02,.04,.04);
   piece('#271f27',.865,.32,.4,.06,.22);
   piece(seats%5?'#7fb5af':'#ffc667',.90,.32,.34,.015,.15,'glow');
   piece(leather,.45,-.22,.82,.16,.51);
   piece(mahogany,.23,-.22,.57,.45,.42,'walnut');
   piece(leather,.78,-.47,.84,.83,.135);
   piece(brass,1.20,-.47,.86,.036,.14);
   for(const side of [-.42,.42])piece(wood,.66,-.20,.085,.12,.58,'walnut',side);
   addSolid(x,y,z,1.02,1.18,1.03);
  },'table').satire='bench';
  seats++;
 }
 // Narrow, flat strips keep the normal physics and navigation grid valid.
 // Each change of height, even at the join between segments, is one step.
 const bands=[[0,5,0],[5,7,.8],[7,9,1.6],[9,11,2.8],[11,13,4.4],[13,17,5.8]];
 const front=3.1,pitch=2.3;
 function terraces(){
  for(const s of [-1,1])for(const [a,end,offset] of bands){
   const x1=s>0?a:-end,x2=s>0?end:-a;
   const edge=front+offset;
   floor(x1,x2,edge,13,0,'#775140',true,'floor_teak');
   for(let i=1;i<=6;i++){
    const near=edge-pitch*(i-1),far=i===6?-13:near-pitch;
    const h=rise*i;
    floor(x1,x2,far,near,h,i%2?'#793a39':'#693037');
    b(brass,(x1+x2)/2,h-.04,near+.012,x2-x1,.065,.028,'metal');
    b('#ffaa51',(x1+x2)/2,h-.135,near+.016,x2-x1,.023,.02,'beacon');
    // A broad central aisle and two aisles through the curved side banks.
    if(a===0){
     b(red,s*.84,h+.006,(near+far)/2,1.67,.01,near-far);
     b(brass,s*1.64,h+.013,(near+far)/2,.035,.012,near-far);
    }
    if(i===6)continue;
    const positions=a===0?[2.36,3.55,4.72]:a===5?[5.94]:a===9?[9.72,10.91]:a===11?[12.04]:[];
    for(const v of positions){
     const curved=.028*v*v-offset;
     bench(s*v,h,near-pitch/2+Math.min(.34,Math.max(-.34,curved)),Math.atan(-s*.056*v));
    }
   }
  }
  for(const [x,offset] of [[0,0],[-8,1.6],[8,1.6],[-14.8,5.8],[14.8,5.8]]){
   const a=front+offset;
   stairs.push({start:point(x,0,a+.3),end:point(x,upper,a-5*pitch-.55)});
   stairZones.push({k:0,x1:x-1.34,x2:x+1.34,z1:a-5*pitch-.22,z2:a+.22,isPerimeterSafe:true});
  }
 }
 // Wide doorways have over-door lintels with enough clearance for the
 // larger enemies. A locked wing has no floor, walkable tile or spawn behind it.
 function portals(axis,fix,a,bound,centres,open,color,height,width=3.8){
  const along=axis==='x';
  const span=(start,end,y,h,c,thickness=.32,collide=true)=>{
   if(end<=start)return;
   const u=(start+end)/2,len=end-start;
   const x=along?u:fix,z=along?fix:u,w=along?len:thickness,d=along?thickness:len;
   if(collide)block(c,x,y,z,w,h,d,'plaster');else trimBox(c,x,y+h/2,z,w,h,d);
  };
  let cursor=a;
  for(const [center,base] of centres){
   const lo=center-width/2,hi=center+width/2,top=base+4.05;
   span(cursor,lo,0,height,color);
   span(lo,hi,top,height-top,color);
   span(lo-.25,lo,base,4.07,brass,.48,false);
   span(hi,hi+.25,base,4.07,brass,.48,false);
   span(lo-.25,hi+.25,top,.16,brass,.50,false);
   if(!open){
    span(lo,hi,base,4.05,mahogany);
    for(let i=0;i<6;i++)span(lo+.16+i*width/6,lo+.21+i*width/6,base+.14,3.75,brass,.36,false);
   }
   const x=along?center:fix,z=along?fix:center;
   b(open?'#6ae5b9':'#fe453d',x,top+.25,z,along?1.8:.54,.065,along?.54:1.8,'beacon');
   cursor=hi;
  }
  span(cursor,bound,0,height,color);
 }
 let flagMap=null,presidencyFlag=null;
 function flag(x,y,z,w,angle=PI){
  if(!flagMap&&typeof document!=='undefined'){
   flagMap=new T.TextureLoader().load('ui-media/albanian-flag.webp');
   flagMap.colorSpace=T.SRGBColorSpace;resources.push(flagMap);
  }
  const geo=new T.PlaneGeometry(w,w*.57,40,4);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,.085*Math.cos(pos.getX(i)*6));
  geo.computeVertexNormals();
  const mat=new T.MeshBasicMaterial({map:flagMap,color:0xf9e7e5,side:T.DoubleSide});
  const cloth=new T.Mesh(geo,mat);cloth.name='Bandiera della presidenza';
  cloth.position.set(x,y,z);cloth.rotation.y=angle;layers[0].add(cloth);
  resources.push(geo,mat);
  return cloth;
 }
 function dais(){
  // Tiered walnut rostrum, two tiers of crimson valances and a paired microphone.
  for(const [w,h,d,z] of [[11,.26,2.85,10.8],[9.6,.50,2.40,11],[8.52,.83,2.05,11.1]]){
   block(wood,0,0,z,w,h,d,'walnut');b(brass,0,h+.022,z,w+.05,.044,d+.07);
  }
  for(const x of [-3,-1.5,0,1.5,3]){
   b(mahogany,x,1.16,10.84,1.32,.68,.50,'walnut');
   trimBox(leather,x,1.94,11.56,1.0,x===0?1.72:1.32,.23);
   b(brass,x,1.54,10.83,1.38,.074,.62,'metal');
  }
  addSolid(0,.83,11,8.5,1.1,1.6);
  registerProp(0,94,'wood',null,()=>{
   block(mahogany,0,0,7.3,1.55,1.15,.84,'walnut');
   b(wood,0,1.15,7.3,1.86,.13,1.12,'walnut');
   b(brass,0,1.05,6.85,1.56,.04,.04);
   for(const s of [-1,1])b('#ec934b',s*.69,.51,6.865,.032,.88,.036,'glow');
   for(const x of [-.45,.45]){
    shape(0,'cyl','metal',dark,x,1.43,7.31,.04,.55,.04,.49);
    b('#fb3a35',x,1.66,7.43,.07,.07,.12,'beacon');
   }
  },'table');
  // Warm inset light below each platform. These are colour strips and
  // pooled light impressions, with no extra real-time shadow maps.
  for(const [w,h,z] of [[10.85,.19,9.36],[9.48,.46,9.78],[8.46,.75,10.05]])
   b('#e99345',0,h,z,w,.049,.048,'glow');
  for(const s of [-1,1]){
   trimBox('#ffc780',4.26*s,5.66,12.25,.135,7.77,.12,'glow');
  }
  for(let i=-12;i<=12;i++)cyl(0,i%2?leather:'#72192a',i*.36,5.60,12.58,.42,8.16,.48);
  trim(0,5.60,12.58,24*.36+.42,8.16,.48);
  for(const x of [-4.6,4.6])column(x,0,12.24,10.05,.64);
  presidencyFlag=presidencyFire(T,flag(0,6.1,12.17,7.2),resources);
  sign(0,'KUVENDI',0,3.24,12.10,PI,4.85);
  for(const h of [2.54,9.4,9.65])trimBox(brass,0,h,12.03,9.3,.085,.18,'metal');
  for(const x of [-12.5,-8,8,12.5]){
   column(x,0,12.34,10.34,.77);
   for(let j=0;j<4;j++)trimBox(j%2?wood:mahogany,x+1.49+j*.36,4.5,12.70,.31,8.9,.15,'walnut');
  }
 }
 function rotunda(){
  roof(-17,17,-13,13,H-.13);
  // Suspended coffered drum, radial brass ribs, and a continuous amber cornice.
  for(let i=0;i<36;i++){
   const a=i*PI/18,s=Math.sin(a),c=Math.cos(a);
   const chord=(r,h,thick,d,tone,type='matte')=>shape(0,'box',type,tone,r*s,h,r*c,r*.178,thick,d,0,a);
   chord(9.75,9.95,.58,.56,mahogany,'walnut');
   chord(9.45,9.72,.085,.06,lamp,'beacon');
   chord(9.37,9.95,.08,.08,brass);
   chord(6,9.48,.21,.21,brass,'metal');
   chord(3.55,9.03,.095,.15,'#ffb96a','beacon');
   shape(0,'box','matte',wood,6.5*s,9.87,6.5*c,.115,.18,7,0,a);
   if(i%3===0&&Math.abs(s)>.1){
    cyl(0,brass,4.9*s,7.80,4.9*c,.036,4,.036);
    cyl(0,ivory,4.9*s,5.93,4.9*c,.39,.83,.39,'beacon');
    cyl(0,brass,4.9*s,5.43,4.9*c,.46,.17,.46,'metal');
   }
  }
  for(const s of [-1,1]){
   for(const y of [6.8,7.10,9.18,9.68]){
    const c=y===7.10?lamp:brass,m=y===7.10?'glow':'matte';
    b(c,16.75*s,y,0,.26,.12,26,m);
    b(c,0,y,12.72*s,33.5,.12,.2,m);
   }
   for(const z of [-8,-3,2,7]){
    const y=z<=-3?upper:z<=2?.72:.24;
    column(16.37*s,y,z,H-y-.22,.67);
    trimBox(leather,s*16.76,5.65,z+1.04,.08,5.75,1.27);
    b(brass,s*16.66,2.78,z+1.04,.09,.08,1.28);
   }
   for(const z of [-8,-3,2,7]){
    b('#e29450',s*16.70,2.88,z+1.04,.045,.086,1.30,'glow');
    b('#e29450',s*16.70,5.58,z+1.04,.045,5.4,.039,'glow');
   }
   for(const x of [3,11])column(s*x,upper,-12.4,H-upper-.22,.65);
  }
  for(const z of [-9,-3,3,9])for(const x of [-13,-5,5,13]){
   lantern(x,4.65-z*.065,z,5.73+z*.065,'Aula plenaria',true);
  }
 }
 function hall(){
  terraces();
  room('Tribuna presidenziale',-7,7,6,13);
  room('Galleria alta',-17,17,-13,-9,upper);
  room('Parterre',-9,9,3.2,9);
  room('Emiciclo',-17,17,-13,13);
  for(const s of [-1,1]){
   portals('z',s*17,-13,13,[[-10.6,upper],[10.45,0]],wings,cream,H);
   for(const z of [-10.6,10.45])
    sign(0,wings?(z<0?'Galleria':'Transatlantico'):'Accesso chiuso',s*16.69,z<0?5.03:3.58,z,-s*PI/2,2.4);
   for(const x of [3.8,8.5,13.3])spawnAt('Galleria alta',s*x,upper,-10.65);
   for(const [x,z] of [[3,5.25],[7.6,6.42],[6.68,10.75],[10.4,8.92],[14.5,10.7]])spawnAt('Aula',s*x,0,z);
   spawnAt('Corridoio dei seggi',s*14.75,upper,-5.7);
   akAmmoSpawns.push(point(s*14.8,upper,-8),point(s*8.15,0,9.3));
  }
  spawnAt('Parterre',0,0,4.4);
  portals('x',-13,-17,17,[[-7,upper],[7,upper]],wings,cream,H);
  portals('x',13,-17,17,[[-10.25,0],[10.25,0]],wings,cream,H,3.35);
  dais();rotunda();
 }
 function writingTable(x,y,z,w,d){
  registerProp(0,83,'wood',null,()=>{
   block(wood,x,y+.77,z,w,.135,d,'walnut');
   for(const s of [-1,1])block(mahogany,x+s*(w/2-.16),y,z,.17,.77,d-.2,'walnut');
   for(let j=0;j<4;j++)b(j%2?ivory:blue,x+Math.sin(j)*.34,y+.923+j*.025,z+Math.cos(j),.47,.03,.35);
  },'table');
 }
 function office(s,high,name,mid,length){
  const x=s*25,y=high?upper:0;
  room(name,x-3,x+3,mid-length/2,mid+length/2,y);
  floor(x-3,x+3,mid-length/2,mid+length/2,y,high?'#7b573b':'#9f8560',true,'floor_teak');
  portals('z',s*22,mid-length/2,mid+length/2,[[mid,y]],true,cream,7.3,3.24);
  sign(0,name,s*21.78,y+3.44,mid,-s*PI/2,2.65);
  if(high){
   for(const end of [-1,1]){
    for(let i=0;i<5;i++){
     b(mahogany,x,y+.10+.51*i,mid+end*(length*.5-.51),4.4,.09,.65,'walnut');
     for(let j=0;j<12;j++){
      const tag=j+3*i;
      b([leather,blue,brass,cream][tag%4],x-1.94+.355*j,y+.38+.51*i,mid+end*(length*.5-.51),.31,.45,.53);
     }
    }
    block(wood,x,y,mid+end*(length*.5-.58),4.55,.20,.74,'walnut');
    addSolid(x,y,mid+end*(length*.5-.58),4.55,2.72,.72);
   }
   writingTable(x+.45*s,y,mid,1.3,3.3);
  }else if(mid>5){
   writingTable(x+.3*s,y,mid,1.28,4.3);
   for(const side of [-1,1])for(const offset of [-1.4,0,1.4]){
    const cx=x+.30*s+1.1*side,cz=mid+offset;
    registerProp(0,40,'fabric',null,()=>{
     b(leather,cx,.45,cz,.69,.14,.67);
     b(leather,cx+.31*side,.78,cz,.11,.73,.68);
     cyl(0,dark,cx,.20,cz,.31,.40,.31,'metal');
     addSolid(cx,0,cz,.69,1.12,.68);
    });
   }
  }else{
   plant(0,x+1.7*s,mid+length/2-.94);
   for(const dz of [-1.7,1.7]){
    block(leather,x+1.7*s,0,mid+dz,1.15,.51,2.3);
    b(wood,x+2.17*s,.76,mid+dz,.26,.56,2.42,'walnut');
   }
  }
  lantern(x,y+3.66,mid,7.24-y-3.66,name);
  for(const dz of [-1,1])spawnAt(name,x-1.38*s,y,mid+dz*(length*.5-1.76));
 }
 function wing(){
  // Rear foyer and two high-level portals behind the seating banks.
  floor(-22,22,-18,-13,upper,'#ac9285',true,'floor_plaster');
  floor(-22,22,13,18,0,'#ac9285',true,'floor_plaster');
  roof(-22,22,-18,-13,7.32);roof(-22,22,13,18,7.32);
  room('Foyer del loggione',-22,22,-18,-13,upper);
  room('Vestibolo d’onore',-22,22,13,18);
  portals('x',-18,-28,28,[[0,upper]],outside,cream,7.34,6.1);
  portals('x',18,-28,28,[[-9.8,0],[0,0],[9.8,0]],outside,cream,7.34);
  sign(0,outside?'Piazza':'Accesso chiuso',0,3.3,17.73,PI,2.96);
  for(const s of [-1,1]){
   roof(s<0?-28:17,s<0?-17:28,-13,13,7.32);
   roof(s<0?-28:22,s<0?-22:28,-18,-13,7.32);
   roof(s<0?-28:22,s<0?-22:28,13,18,7.32);
   const cx=s*19.5;
   room(s<0?'Galleria ovest':'Galleria est',cx-2.5,cx+2.5,-13,-6,upper);
   room(s<0?'Portico ovest':'Portico est',cx-2.5,cx+2.5,-6,13);
   floor(cx-2.5,cx+2.5,-13,-6,upper,'#ac9285',true,'floor_plaster');
   for(let i=0;i<6;i++){
    const y=(5-i)*rise;
    floor(cx-2.5,cx+2.5,-6+i,-5+i,y,stone);
    b(brass,cx,y-.025,-5+i,4.96,.06,.02);
   }
   stairs.push({start:point(cx,0,.4),end:point(cx,upper,-6.4)});
   stairZones.push({k:0,x1:cx-2.5,x2:cx+2.5,z1:-6,z2:0});
   floor(cx-2.5,cx+2.5,0,13,0,'#ac9285',true,'floor_plaster');
   for(const z of [-11.4,-5.9,-1,5,11]){
    lantern(cx,4.78,z,2.46,'Galleria');
    if(z>0||z< -6)spawnAt('Galleria',cx,z>0?0:upper,z);
   }
   for(const edge of [17.18,21.82]){
    for(const [z,y,d] of [[-7.03,upper,1.96],[-12.56,upper,.72],[3,0,5.76],[7.25,0,2.14]]){
     if(edge>20&&z>0&&z<5)continue;
     b(mahogany,s*edge,y+.19,z,.069,.38,d,'walnut');
     b(brass,s*edge,y+.40,z,.08,.048,d);
    }
   }
   for(const z of [-1.1,4,8]){
    const y=z<0?.24:0;
    b(mahogany,17.27*s,y+1.47,z,.14,2.4,1.5,'walnut');
    b(brass,17.39*s,y+1.47,z,.16,2.25,1.37);
    b(s<0?leather:blue,17.47*s,y+1.47,z,.12,2.11,1.21);
   }
   for(const z of [-6,6])wall(0,'x',s<0?-28:22,s<0?-22:28,z,cream,7.3,.24);
   office(s,true,s<0?'Archivio':'Biblioteca',-12,12);
   office(s,false,s<0?'Sala stampa':'Salone rosso',0,12);
   office(s,false,s<0?'Commissione I':'Commissione II',12,12);
   // Window bays are breakable. The stone sill always protects the perimeter.
   for(let i=0;i<12;i++){
    const z=-16.5+3*i,y=z< -6?upper:0;
    block(cream,28*s,0,z,.32,1.16+y,3,'plaster');
    block(cream,28*s,y+3.93,z,.32,7.34-y-3.93,3,'plaster');
    glass(0,'#80a2b3',28*s,1.16+y,z,.08,2.77,2.92).framed=true;
    block(wood,28*s,y+1.16,z-1.49,.34,2.77,.12,'walnut');
   }
   for(const z of [-15.5,15.5]){
    const y=z<0?upper:0;
    for(const x of [5,14,20])spawnAt('Transatlantico',x*s,y,z);
    for(const x of [4,11,18]){
     lantern(x*s,y+4.14,z,3.1-y,'Transatlantico');
     b(red,x*s,y+.012,z,7,.022,2.1);
     for(const edge of [-1,1])b(brass,x*s,y+.024,z+edge,7,.014,.042);
    }
    plant(0,21.32*s,z-.6,y);
   }
  }
 }
 // The outer ring is open to the sky. A full staircase at the back joins
 // street level to the high foyer without requiring a second floor or lift.
 function street(){
  boulevard(T,layers[0],resources,clock);
  floor(-35,35,18,33,0,null,false,'street');
  floor(-35,35,-33,-25,0,null,false,'street');
  for(const s of [-1,1]){
   floor(s<0?-35:4,s<0?-4:35,-25,-18,0,null,false,'street');
   block(cream,4*s,0,-21.5,.29,1.92,7,'plaster');
   b(brass,4*s,1.97,-21.5,.42,.12,7,'metal');
  }
  for(let i=0;i<7;i++){
   const h=Math.min(i+1,6)*rise;
   floor(-4,4,-25+i,-24+i,h,cream,false);
   b(brass,0,h-.076,-25.016+i,7.88,.085,.044,'metal');
  }
  stairs.push({start:point(0,0,-25.65),end:point(0,upper,-18.54)});
  stairZones.push({k:0,x1:-4,x2:4,z1:-25,z2:-18});
  room('Viale del Parlamento',-35,35,18,33,0,false);
  room('Piazza del loggione',-35,35,-33,-18,0,false);
  for(const s of [-1,1]){
   const x=s*31.5;
   floor(x-3.5,x+3.5,-18,18,0,null,false,'street');
   room(s<0?'Via ovest':'Via est',x-3.5,x+3.5,-18,18,0,false);
   for(const z of [-15,-5,5,15])spawnAt('Via laterale',x,0,z);
   for(const z of [-29,29]){
    for(const u of [4,14,24,32])spawnAt('Viale',s*u,0,z);
   }
   // The gutter catches lamp glints and breaks up the long curb silhouette.
   for(let i=-15;i<=15;i++){
    b('#4f555b',2.2*i,.025,s*32.36,2.18,.05,.27);
    b('#4f555b',s*34.36,.025,i*2.08,.27,.05,2.06);
   }
   for(const x of [-25,-15,-5,5,15,25]){
    b('#302e2a',x,.006,s*31.84,.77,.011,.43);
    for(let j=-4;j<=4;j++)b('#62584e',x+j*.08,.013,s*31.84,.032,.006,.41);
   }
   // Concrete lane dividers have short expansion joints and a weathered cap.
   for(let i=0;i<22;i++){
    b(stone,s*34.7,.34,-31.5+3*i,.43,.69,2.978,'plaster');
    b(stone,-35+(i+.5)*70/22,.34,s*32.7,70/22-.022,.69,.43,'plaster');
   }
   b('#5d6260',s*34.7,.69,0,.44,.038,66);
   b('#5d6260',0,.69,s*32.7,70,.038,.44);
   addSolid(s*34.7,0,0,.45,.69,66);addSolid(0,0,s*32.7,70,.69,.45);
   for(const x of [-30,-20,-10,0,10,20,30]){
    const z=s*24;
    if(x===0)continue;
    cyl(0,dark,x,2.07,z,.14,4.14,.14,'metal');
    cyl(0,brass,x,4.20,z,.75,.19,.75,'metal');
    cyl(0,'#ffd895',x,3.86,z,.46,.54,.46,'beacon');
    cyl(0,dark,x,3.55,z,.52,.094,.52,'metal');
    cyl(0,dark,x,.21,z,.28,.42,.28,'metal');
    for(const i of [-1,1])for(const j of [-1,1])b(dark,x+i*.163,3.86,z+j*.163,.021,.58,.021,'metal');
    addSolid(x,0,z,.2,4.35,.2);
    cyl(0,lamp,x,.048,z,4.7,.036,4.7,'lampPool');
    if(Math.abs(x)!==30)lightSites.push({x,y:3.5,z,k:0,room:'Viale'});
   }
   for(const z of [-23,-14,-4,4,14,23])cyl(0,dark,31.5*s,.03,z,.52,.06,.52);
  }
  // Portico, triangular pediment and illuminated inscription over the square.
  for(const s of [-1,1]){
   for(const x of [2.91,7,12.85,17.15,22.0,26.42]){
    column(x*s,0,21.4,7.52,.98);
    cyl(0,'#ffb661',x*s,.47,21.4,1.14,.095,1.14,'glow');
    cyl(0,'#ffca73',x*s,6.95,21.4,1.18,.13,1.18,'glow');
    cyl(0,lamp,x*s,.041,21.4,3.8,.028,3.8,'lampPool');
   }
   flag(s*4.97,4.90,18.42,4.8,0);
   b(brass,s*4.97,6.37,18.42,5.18,.09,.13,'metal');
   for(const x of [14.1,17.2,20.3,23.4,26.5]){
    b(wood,x*s,3.76,18.21,2.36,5.65,.07,'walnut');
    b('#263448',x*s,3.78,18.27,2.07,5.32,.08);
    for(const y of [2.7,4.7])b(brass,x*s,y,18.325,2.03,.05,.024,'glow');
    b(brass,x*s,3.8,18.324,.065,5.4,.026,'glow');
   }
   shape(0,'box','matte',ivory,8*s,8.88,21.5,16.56,.36,.91,0,0,-s*.162);
   shape(0,'box','metal',brass,8*s,8.62,21.99,16.32,.11,.08,0,0,-s*.162);
  }
  b(cream,0,7.48,19.77,56.9,.51,4.75,'plaster');
  b(brass,0,7.20,22.18,56.95,.19,.19,'metal');
  b('#ffca8b',0,7.62,22.19,56.71,.075,.08,'beacon');
  for(let i=0;i<14;i++)b(cream,0,7.78+.17*i,21.4,31-2.1*i,.171,.63,'plaster');
  sign(0,'KUVENDI',0,8.47,21.96,0,6.62);
  for(const x of [-26,26])plant(0,x,23);
  for(const s of [-1,1]){
   for(const x of [3.7,10,16.3,22.6])column(x*s,0,-18.42,7.22,.71);
  }
  sign(0,'Galleria alta',0,4.90,-18.32,PI,4.42);
 }
 hall();host.UTSatire?.chamber({H,shape,box,cyl,addSolid,registerProp,sign});if(wings)wing();if(outside)street();
 // Collision neighbourhoods include the widest boss radius. They reference
 // live solids, so broken furniture immediately stops blocking every route.
 const buckets=new Map(),key=(x,z)=>Math.floor(x/3)*128+Math.floor(z/3),empty=[];
 for(const solid of solids)for(let i=Math.floor((solid.x1-1)/3);i<=Math.floor((solid.x2+1)/3);i++)
  for(let j=Math.floor((solid.z1-1)/3);j<=Math.floor((solid.z2+1)/3);j++){
   const k=i*128+j;if(!buckets.has(k))buckets.set(k,[]);
   buckets.get(k).push(solid);
  }
 const near=(x,z)=>buckets.get(key(x,z))||empty;
 const spawn={x:0,y:upper,z:-9.40,yaw:0};
 const exit=outside?point(0,0,26.4):wings?point(0,0,15.5):point(0,0,5.38);
 return {spawn,exit,near,seats,presidencyFlag,lensTrim};
}
host.UTParliament={build};
})(typeof window==='undefined'?globalThis:window);
