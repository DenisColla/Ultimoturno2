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
  if(score>=threshold)uniforms.uSpread.value=Math.min(10,uniforms.uSpread.value+dt*6.4);
 }
 return {intersect,normal,hit,blast,update,mark,record(fn){record=fn},setLow(on){uniforms.uSimple.value=on},
  get damage(){return score/100},get holes(){return holes},get burning(){return score>=threshold}};
}

function build({T,stage,H,paint,ROOM,STONE,zone,point,location,foodSites,slabs,stairs,stairZones,akAmmoSpawns,
 lightSites,registerProp,shape,box,cyl,addSolid,solidBox,wall,glass,sign,plant,surface,layers,resources,solids}){
 const wings=stage>=2,outside=stage>=3,PI=Math.PI,rise=.24,upper=rise*6;
 const cream='#dfc7a2',ivory='#fff0cc',wood='#87482f',mahogany='#653328',leather='#9e2335',
  red='#941e31',brass='#dda956',lamp='#ffc06a',dark='#292433',stone='#918b84',blue='#537685';
 const b=(c,x,y,z,w,h,d,m)=>box(0,c,x,y,z,w,h,d,m);
 const block=(c,x,y,z,w,h,d,m)=>solidBox(0,c,x,y,z,w,h,d,m).o;
 const room=(name,x1,x2,z1,z2,y=0,roof=true)=>Object.assign(zone(0,name,x1,x2,z1,z2,roof),{y});
 const spawnAt=(name,x,y,z)=>{
  const p=location(name,x,y,z);foodSites[0].push(p);return p;
 };
 function floor(x1,x2,z1,z2,y,tone,roof=true,m='matte'){
  paint(0,x1,x2,z1,z2,roof?ROOM:STONE);
  surface(x1,x2,z1,z2,y);
  const x=(x1+x2)/2,z=(z1+z2)/2,w=x2-x1,d=z2-z1;
  b(tone,x,y-.16,z,w,.32,d,m);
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
 function lantern(x,y,z,drop,name){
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
  },'table');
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
   if(collide)block(c,x,y,z,w,h,d,'plaster');else b(c,x,y+h/2,z,w,h,d);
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
   b(leather,x,1.94,11.56,1.0,x===0?1.72:1.32,.23);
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
   b('#ffc780',4.26*s,5.66,12.25,.135,7.77,.12,'glow');
  }
  for(let i=-12;i<=12;i++)cyl(0,i%2?leather:'#72192a',i*.36,5.60,12.58,.42,8.16,.48);
  for(const x of [-4.6,4.6])column(x,0,12.24,10.05,.64);
  presidencyFlag=presidencyFire(T,flag(0,6.1,12.17,7.2),resources);
  sign(0,'KUVENDI',0,3.24,12.10,PI,4.85);
  for(const h of [2.54,9.4,9.65])b(brass,0,h,12.03,9.3,.085,.18,'metal');
  for(const x of [-12.5,-8,8,12.5]){
   column(x,0,12.34,10.34,.77);
   for(let j=0;j<4;j++)b(j%2?wood:mahogany,x+1.49+j*.36,4.5,12.70,.31,8.9,.15,'walnut');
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
    b(leather,s*16.76,5.65,z+1.04,.08,5.75,1.27);
    b(brass,s*16.66,2.78,z+1.04,.09,.08,1.28);
   }
   for(const z of [-8,-3,2,7]){
    b('#e29450',s*16.70,2.88,z+1.04,.045,.086,1.30,'glow');
    b('#e29450',s*16.70,5.58,z+1.04,.045,5.4,.039,'glow');
   }
   for(const x of [3,11])column(s*x,upper,-12.4,H-upper-.22,.65);
  }
  for(const z of [-9,-3,3,9])for(const x of [-13,-5,5,13]){
   lantern(x,4.65-z*.065,z,5.73+z*.065,'Aula plenaria');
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
  floor(-35,35,18,33,0,'#53525b',false);
  floor(-35,35,-33,-25,0,'#53525b',false);
  for(const s of [-1,1]){
   floor(s<0?-35:4,s<0?-4:35,-25,-18,0,'#53525b',false);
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
   floor(x-3.5,x+3.5,-18,18,0,'#5e5960',false);
   room(s<0?'Via ovest':'Via est',x-3.5,x+3.5,-18,18,0,false);
   for(const z of [-15,-5,5,15])spawnAt('Via laterale',x,0,z);
   for(const z of [-29,29]){
    for(const u of [4,14,24,32])spawnAt('Viale',s*u,0,z);
    for(let i=0;i<8;i++){
     const vivid=i%3===0;
     const h=7+(i*3+s+3)%5*3;
     const t=s*(2.25+4.5*i),end=Math.sign(z)*39;
     b(vivid?'#514859':'#343543',t,h/2,end,4.47,h,7);
     for(let yy=2.2;yy<h-.85;yy+=3)for(const d of [-1,1]){
      const lit=(d+s+i+Math.round(yy))%4===0;
      b(lit?lamp:'#1b222d',t+d,yy,end-Math.sign(z)*3.54,1.05,1.4,.08,lit?'glow':'matte');
     }
    }
   }
   for(const z of [-27,-17,-8,0,8,17,27]){
    b('#303040',s*39,6,z,7,12,8);
    b('#ba814d',s*35.46,4.25,z,.08,.23,7,'glow');
   }
   for(const z of [-28,28])for(let i=0;i<8;i++)b(cream,s*(2+4*i),.011,z,2,.018,.14);
   b(stone,s*34.7,.34,0,.43,.69,66);
   b(stone,0,.34,s*32.7,70,.69,.43);
   addSolid(s*34.7,0,0,.45,.69,66);addSolid(0,0,s*32.7,70,.69,.45);
   if(s>0)b('#a89c83',0,.017,21.10,69,.034,6.21);
   for(const x of [-30,-20,-10,0,10,20,30]){
    const z=s*24;
    if(x===0)continue;
    cyl(0,dark,x,2.07,z,.14,4.14,.14,'metal');
    cyl(0,brass,x,4.20,z,.75,.19,.75,'metal');
    cyl(0,'#ffd895',x,3.86,z,.46,.54,.46,'beacon');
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
   for(let i=-2;i<=2;i++)b(ivory,i*.95,.031,s*26.9,.51,.029,4);
  }
  sign(0,'Galleria alta',0,4.90,-18.32,PI,4.42);
 }
 hall();if(wings)wing();if(outside)street();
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
 return {spawn,exit,near,seats,presidencyFlag};
}
host.UTParliament={build};
})(typeof window==='undefined'?globalThis:window);
