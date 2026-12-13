/* Articulated actors from Atelier Posa Scene 8.9, dressed and baked in neutral pose. */
(() => {
 'use strict';
 const T=THREE, data=window.ARCADE_BODIES;
 const geometries=new Map(), materials=new Map(), textures=new Map();
 const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp, up=v(0,1,0), right=v(1,0,0);
 const colors=['#327e76','#89654a','#4d6687','#8d4851','#575460'];
 const hairs=['#33251f','#76382e','#b68d5e','#27292e'];
 const skin=['#d4aa91','#e5bfab','#98684f','#755141'];
 // Normalized attack, vowel peak and release measured on the eight recordings.
 // Keep the mouth closed in the internal pauses, especially in clips 5–7.
 const LIP_CUES=[
  [.003,.120,.204, .220,.280,.340, .393,.467,.552, .595,.761,.863],
  [.005,.150,.266, .274,.380,.480, .613,.744,.824, .833,.910,.988],
  [.008,.204,.361, .362,.403,.450, .579,.648,.720, .721,.849,.941],
  [.009,.118,.275, .313,.437,.531, .702,.761,.806, .806,.863,.933],
  [.005,.090,.166, .166,.327,.449, .520,.620,.760, .772,.903,.989],
  [.004,.204,.417, .565,.673,.711, .756,.837,.895, .902,.943,.987],
  [.005,.132,.231, .231,.352,.530, .745,.844,.988],
  [.003,.073,.124, .148,.202,.232, .233,.258,.302, .305,.341,.373,
   .390,.431,.461, .515,.555,.666, .671,.703,.726, .785,.836,.861,
   .866,.886,.914, .916,.950,.989]
 ];
 function lipAmount(cues,t){
  for(let i=0;i<cues.length;i+=3){
   if(t<cues[i])break;
   if(t>=cues[i+2])continue;
   const peak=cues[i+1],u=t<peak?(t-cues[i])/(peak-cues[i]):(cues[i+2]-t)/(cues[i+2]-peak);
   return u*u*(3-2*u);
  }
  return 0;
 }
 // Atelier Posa's local flexion, twist and fan controls for the same MakeHuman hand rig.
 const restHand=[[[4,4,8],[1,-3,6],[5,2,3]],[[-5,-4,-1],[-8,0,0],[-3,0,0]],[[-11,-1,-1],[-18,0,0],[-9,0,0]],[[-15,3,3],[-27,0,1],[-13,0,0]],[[-12,6,9],[-31,0,1],[-15,0,0]]];
 const gripHand=[[[-26,2,19],[20,-13,30],[20,9,27]],[[-20,-16,2],[-29,-5,-2],[-52,3,-2]],[[-34,0,0],[-44,-2,-2],[-50,0,-5]],[[-38,11,5],[-31,0,2],[-49,1,0]],[[-15,20,24],[-32,7,3],[-36,4,1]]];
 const read=(str,klass)=>new klass(Uint8Array.from(atob(str),ch=>ch.charCodeAt(0)).buffer);
 const memo=(map,key,fn)=>{if(!map.has(key))map.set(key,fn());return map.get(key)};
 const geo=(key,fn)=>memo(geometries,key,fn);
 const mat=(key,fn)=>memo(materials,key,fn);
 function texture(key,srgb=true){
  const file=/\.[a-z0-9]+$/i.test(key)?key:key+'.webp';
  return memo(textures,file+':'+(srgb?'s':'l'),()=>{
   const t=new T.TextureLoader().load('actor-media/'+file);
   t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;
   t.wrapS=t.wrapT=/\.png$/i.test(file)?T.ClampToEdgeWrapping:T.RepeatWrapping;t.anisotropy=2;return t
  })
 }
 const variantCache=new Map();
 function scaledVariant(variant,ws=1,sy=1){
  const d=data.variants[variant];
  if(Math.abs(ws-1)<1e-4&&Math.abs(sy-1)<1e-4)return d;
  const key=variant+':'+ws.toFixed(3)+':'+sy.toFixed(3);
  if(variantCache.has(key))return variantCache.get(key);
  const joints={};
  for(const k of Object.keys(d.joints)){const j=d.joints[k];joints[k]=[j[0]*ws,j[1]*sy,j[2]*ws]}
  const eyes=d.eyes.map(e=>[e[0]*ws,e[1]*sy,e[2]*ws]);
  const out={...d,joints,eyes};variantCache.set(key,out);return out;
 }
 function plain(col,rough=.8){return mat(col+'|'+rough,()=>new T.MeshStandardMaterial({color:col,roughness:rough}))}
 function partGeometry(variant,kind,lite,ws=1,sy=1){
  const scaled=Math.abs(ws-1)>=1e-4||Math.abs(sy-1)>=1e-4;
  return geo(variant+kind+lite+(scaled?':'+ws.toFixed(3)+':'+sy.toFixed(3):''),()=>{
   const d=data.variants[variant],p=d.parts[kind],g=new T.BufferGeometry();
   const pos=Float32Array.from(read(p.pos,Int16Array),n=>n*.0001);
   const norm=Float32Array.from(read(p.n,Int8Array),n=>n/127);
   if(kind==='body'&&!lite){
    const deltas=new Float32Array(pos.length),eye=d.eyes[0],head=d.joints.head;
    const speech=variant.startsWith('male')?new Float32Array(pos.length):null;
    for(let i=0;i<pos.length;i+=3){
     const x=pos[i],y=pos[i+1],z=pos[i+2];
     const jaw=Math.exp(-((y-eye[1]+.078)**2)/.0007);
     if(y<head[1]-.11||y>eye[1]+.01||z<eye[2]-.095||Math.abs(x)>.096)continue;
     deltas[i]=x*jaw*.13*ws;deltas[i+1]=-.007*jaw*sy;deltas[i+2]=.004*jaw*ws;
     if(speech){
      // The lower lip travels with the chin. Fade to zero at cheeks and neck.
      const drop=eye[1]-y,lip=data.mouth.drop;
      const weight=T.MathUtils.smoothstep(drop,lip-.001,lip+.002)*
       (1-T.MathUtils.smoothstep(Math.abs(x),.013,.052))*T.MathUtils.smoothstep(z,eye[2]-.025,eye[2]+.015)*
       (1-T.MathUtils.smoothstep(drop,.09,.14));
      speech[i+1]=-data.mouth.opening*sy*weight;speech[i+2]=-.003*ws*weight;
     }
    }
    g.morphTargetsRelative=true;g.morphAttributes.position=[new T.BufferAttribute(deltas,3)];
    if(speech)g.morphAttributes.position.push(new T.BufferAttribute(speech,3));
   }
   if(scaled){
    const ix=1/ws,iy=1/sy;
    for(let i=0;i<pos.length;i+=3){
     pos[i]*=ws;pos[i+1]*=sy;pos[i+2]*=ws;
     const nx=norm[i]*ix,ny=norm[i+1]*iy,nz=norm[i+2]*ix,l=Math.hypot(nx,ny,nz)||1;
     norm[i]=nx/l;norm[i+1]=ny/l;norm[i+2]=nz/l;
    }
   }
   g.setAttribute('position',new T.BufferAttribute(pos,3));
   g.setAttribute('normal',new T.BufferAttribute(norm,3));
   g.setAttribute('skinIndex',new T.Uint16BufferAttribute(read(p.joints,Uint8Array),4));
   g.setAttribute('skinWeight',new T.BufferAttribute(Float32Array.from(read(p.weights,Uint8Array),n=>n/255),4));
   if(lite)return zombieGeometry(g,d,kind,read(p.liteIdx,Uint16Array));
   if(p.uv){
    const uvAttr=new T.BufferAttribute(Float32Array.from(read(p.uv,Uint16Array),n=>n/65535),2);
    g.setAttribute('uv',uvAttr);g.setAttribute('uv1',uvAttr);
   }
   g.setIndex(new T.BufferAttribute(read(p.idx,Uint16Array),1));
   for(const [start,count,slot] of p.groups)g.addGroup(start,count,slot);
   return g
  })
 }
 // Costume and portrait UVs are computed once per neutral mesh. Only duplicate vertices
 // at projection seams. Keep every original triangle, joint and weight.
 function zombieGeometry(g,d,kind,indices){
  const pos=g.attributes.position,eyeY=d.eyes[0][1],female=d.top<1.75;
  const head=d.joints.head,shoulder=d.joints.armL,wrist=d.joints.handL;
  const remap=new Map(),source=[],uv=[],skin=[],face=[];
  function vertex(i,region){
   const key=i*5+region;
   if(remap.has(key))return remap.get(key);
   const x=pos.getX(i),y=pos.getY(i),index=source.length;
   source.push(i);remap.set(key,index);
   if(region===4){
    uv.push(clamp(.5+x/.246,.002,.998),clamp(.58+(y-eyeY)/.258,.002,.998));
   }else{
    const rear=region&1,dir=rear?-1:1;
    let u;
    if(region>=2){
     const center=mix(wrist[0],shoulder[0],clamp((y-wrist[1])/(shoulder[1]-wrist[1]),0,1));
     u=Math.sign(x)*(204+clamp((Math.abs(x)-center)/.075,-.95,.95)*52);
    }else u=clamp(x/.21,-.98,.98)*144;
    uv.push((rear*512+256+dir*u)/1024,.02+.96*y/d.top);
   }
   return index
  }
  for(let j=0;j<indices.length;j+=3){
   const a=indices[j],b=indices[j+1],c=indices[j+2];
   const x=Math.abs(pos.getX(a)+pos.getX(b)+pos.getX(c))/3;
   const y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3,z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3;
   const facial=kind==='body'&&y>eyeY-(female?.108:.12)&&z>head[2]+.018;
   const arm=kind==='body'?x>.13&&y>.72&&y<shoulder[1]:x>shoulder[0]+(female?.006:-.035)&&y>d.joints.spine[1]+.10;
   const mid=arm?shoulder[2]:y>d.joints.neck[1]?head[2]:y<.55?d.joints.shinL[2]:.018;
   const region=facial?4:(arm?2:0)+(z<mid?1:0);
   const out=facial?face:skin;
   out.push(vertex(a,region),vertex(b,region),vertex(c,region));
  }
  for(const [name,attr] of Object.entries(g.attributes)){
   const n=attr.itemSize,values=new attr.array.constructor(source.length*n);
   for(let i=0;i<source.length;i++)for(let j=0;j<n;j++)values[i*n+j]=attr.array[source[i]*n+j];
   g.setAttribute(name,new T.BufferAttribute(values,n));
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(skin.concat(face));g.addGroup(0,skin.length,0);
  if(face.length)g.addGroup(skin.length,face.length,1);
  return g
 }
 function zombieMaterial(id,face=false){
  const key=(face?'face_':'outfit_')+id;
  return mat(key,()=>{
   const map=texture(key);
   if(!face)return new T.MeshStandardMaterial({map,normalMap:texture(key+'-normal',false),
    roughnessMap:texture(key+'-roughness',false),aoMap:texture(key+'-ao',false),aoMapIntensity:.65});
   map.anisotropy=8;map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
   const m=new T.MeshStandardMaterial({map,roughness:.72,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.23});
   const recipe=window.UTRoster.regularEnemyArchetypes.find(a=>a.id===id)||
    window.UTRoster.levelBosses.find(b=>b.faceId===id)?.visualRecipe;
   const tone=new T.Color(recipe?.skinHex||'#67301e');
   m.userData.isPortrait=true;
   // Fill transparent portrait margins without punching holes through the cheeks.
   m.onBeforeCompile=shader=>{
    shader.uniforms.portraitSkin={value:tone};
    shader.fragmentShader='uniform vec3 portraitSkin;\n'+shader.fragmentShader.replace('#include <map_fragment>',
     '#include <map_fragment>\ndiffuseColor.rgb=mix(portraitSkin,diffuseColor.rgb,diffuseColor.a);diffuseColor.a=1.;');
   };
   m.customProgramCacheKey=()=>'ut-portrait-1';
   return m;
  })
 }
 // Fill the existing eye openings with the same projection as the eyelids.
 function zombieEyes(b,variant,material){
  const d=data.variants[variant],h=d.joints.head;
  for(const eye of d.eyes){
   const g=geo('portrait-eye'+variant+eye[0],()=>{
    const g=new T.SphereGeometry(.0138,12,8),{position:p,uv}=g.attributes;
    for(let i=0;i<p.count;i++)uv.setXY(i,.5+(p.getX(i)+eye[0])/.246,.58+p.getY(i)/.258);
    return g
   });
   const m=new T.Mesh(g,material);m.position.fromArray(eye).sub(v(...h));b.add(m);
  }
 }
 function skinMaterial(sex,tone){
  const dark=tone>=2,variant=sex+(dark?'dark':'light');
  return mat(variant+tone,()=>{
   const col=new T.Color(skin[tone]),ref=new T.Color(dark?(sex==='female'?'#6d3f2c':'#603e2d'):(sex==='female'?'#e4bca1':'#edb795'));
   col.setRGB(col.r/ref.r,col.g/ref.g,col.b/ref.b);
   return new T.MeshStandardMaterial({
    map:texture('anatomical-'+variant+'-albedo',true),
    normalMap:texture('anatomical-'+variant+'-normal',false),
    normalScale:new T.Vector2(.85,.85),
    roughnessMap:texture('anatomical-'+variant+'-roughness',false),
    aoMap:texture('anatomical-'+variant+'-ao',false),
    aoMapIntensity:.55,
    color:col,roughness:.76,metalness:.02
   })
  })
 }
 function fabric(col,trim=false){
  return mat('cloth'+col+trim,()=>{
   const m=new T.MeshStandardMaterial({
    color:col,roughness:.92,metalness:.03,
    normalMap:texture('cloth-normal',false),
    normalScale:new T.Vector2(.95,.95),
    roughnessMap:texture('cloth-roughness',false),
    aoMap:texture('cloth-ao',false),
    aoMapIntensity:.65
   });
   m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 fabricRest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfabricRest=position;');
    shader.fragmentShader='varying vec3 fabricRest;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat nearThreads=1.-smoothstep(.3,1.,fwidth(fabricRest.y)*270.);float threads=sin(fabricRest.x*870.)*cos(fabricRest.y*850.);diffuseColor.rgb*=1.+threads*.036*nearThreads;');
   };
   return m
  })
 }
 function proxy(name,variant,ws=1,sy=1){
  const scaled=Math.abs(ws-1)>=1e-4||Math.abs(sy-1)>=1e-4;
  return geo(name+variant+(scaled?':'+ws.toFixed(3)+':'+sy.toFixed(3):''),()=>{
   const d=data.accessories[name],g=new T.BufferGeometry();
   const pos=Float32Array.from(read(d.positions[variant],Int16Array),x=>x*.0001);
   if(scaled)for(let i=0;i<pos.length;i+=3){pos[i]*=ws;pos[i+1]*=sy;pos[i+2]*=ws}
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   const uvAttr=new T.Float32BufferAttribute(Float32Array.from(read(d.uv,Uint16Array),x=>x/65535),2);
   g.setAttribute('uv',uvAttr);g.setAttribute('uv1',uvAttr);
   g.setIndex(new T.BufferAttribute(read(d.index,Uint16Array),1));g.computeVertexNormals();return g
  })
 }
 function ball(parent,col,at,scale){
  const m=new T.Mesh(geo('sphere',()=>new T.SphereGeometry(1,12,8)),plain(col));
  m.position.copy(at);m.scale.copy(scale);parent.add(m);return m
 }
 function attachMouth(head,d,ws,sy,shape){
  const rig=new T.Group(),h=d.joints.head,eye=d.eyes[0],m=data.mouth;
  rig.name='mouthRig';rig.visible=false;
  rig.position.set(0,eye[1]-h[1]-(m.drop+.007*shape)*sy,eye[2]-h[2]+(m.forward+.004*shape)*ws);
  const w=m.halfWidth*ws*(1+.13*shape),height=m.opening*sy;
  ball(rig,'#310f14',v(0,-height*.48,0),v(w,height*.58,.004*ws));
  ball(rig,'#dfc8ac',v(0,-height*.15,.003*ws),v(w*.74,height*.115,.001*ws));
  ball(rig,'#91444d',v(0,-height*.81,.0025*ws),v(w*.68,height*.14,.001*ws));
  head.add(rig);return rig
 }
 function groomTexture(){
  return memo(textures,'strand-atlas',()=>{
   const cn=document.createElement('canvas');cn.width=256;cn.height=128;
   const ctx=cn.getContext('2d');ctx.fillStyle='#bab0a6';ctx.fillRect(0,0,256,128);
   for(let i=0;i<256;i++){
    const a=141+Math.round(46*Math.sin(i*1.35)+25*Math.sin(i*.22));
    ctx.strokeStyle='rgb('+a+','+a+','+a+')';ctx.beginPath();ctx.moveTo(i,0);
    ctx.bezierCurveTo(i+1,36,i-2,85,i+1,128);ctx.stroke()
   }
   const t=new T.CanvasTexture(cn);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.repeat.x=2;return t
  })
 }
 function buzzTexture(){
  return memo(textures,'buzz-stubble',()=>{
   const cn=document.createElement('canvas');cn.width=128;cn.height=128;
   const ctx=cn.getContext('2d'),img=ctx.createImageData(128,128),d=img.data;
   for(let y=0;y<128;y++){
    const v=y/127,edge=1-T.MathUtils.smoothstep(v,.80,1.0);
    for(let x=0;x<128;x++){
     const h=Math.sin(x*12.9898+y*78.233)*43758.5453,r=h-Math.floor(h);
     const shade=Math.round(170+r*65),a=Math.round((0.55+r*0.40)*edge*255);
     const i=(y*128+x)*4;d[i]=d[i+1]=d[i+2]=shade;d[i+3]=a;
    }
   }
   ctx.putImageData(img,0,0);
   const t=new T.CanvasTexture(cn);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.wrapT=T.ClampToEdgeWrapping;return t
  })
 }
 function buzzGeometry(variant,ws=1,sy=1){
  const scaled=Math.abs(ws-1)>=1e-4||Math.abs(sy-1)>=1e-4;
  return geo('buzz'+variant+(scaled?':'+ws.toFixed(3)+':'+sy.toFixed(3):''),()=>{
   const d=data.variants[variant],h=d.joints.head,cap=read(d.cap,Int16Array);
   const p=[],uv=[],ix=[],n=48,rows=22;
   for(let j=0;j<=rows;j++){
    for(let i=0;i<=n;i++){
     const k=(j*n+i%n)*3;
     let x=cap[k]*.0001-h[0],y=cap[k+1]*.0001-h[1],z=cap[k+2]*.0001-h[2];
     const ox=x,oy=y-.055,oz=z-.005,ol=Math.hypot(ox,oy,oz)||1;
     x=(x+ox/ol*.0024)*ws;y=(y+oy/ol*.0024)*sy;z=(z+oz/ol*.0024)*ws;
     p.push(x,y,z);uv.push((i/n)*3,j/rows);
     if(j&&i<n){const a0=(j-1)*(n+1)+i,a1=a0+n+1;ix.push(a0,a1,a0+1,a0+1,a1,a1+1)}
    }
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g
  })
 }
 function hairGeometry(variant,style,ws=1,sy=1){
  const scaled=Math.abs(ws-1)>=1e-4||Math.abs(sy-1)>=1e-4;
  return geo('hair'+variant+style+(scaled?':'+ws.toFixed(3)+':'+sy.toFixed(3):''),()=>{
   const d=data.variants[variant],h=d.joints.head,cap=read(d.cap,Int16Array);
   const p=[],uv=[],ix=[],n=48,rows=22,tail=12;
   for(let j=0;j<=rows+tail;j++){
    const layer=Math.min(rows,j),fall=Math.max(0,(j-rows)/tail);
    for(let i=0;i<=n;i++){
     const a=i/n*2*Math.PI,k=(layer*n+i%n)*3;
     let x=cap[k]*.0001-h[0],y=cap[k+1]*.0001-h[1],z=cap[k+2]*.0001-h[2];
     const front=Math.cos(a),s=Math.sin(a);
     // A shallow fringe leaves the eyes readable; the longer back panel flares over the shoulders.
     const length=(style===3?.34:.145)*(1-T.MathUtils.smoothstep(front,.08,.72))+
      .020*(.42+.58*Math.abs(s));
     y-=length*fall*(.98+.035*Math.sin(a*7));
     x+=s*(.008*Math.sin(fall*Math.PI)+.030*fall*(1-Math.max(0,front)));
     z-=fall*(style===3?.088:.036)*(1-Math.max(0,front));z+=.003*Math.cos(a*11)*fall;
     p.push(x*ws,y*sy,z*ws);uv.push(i/n,1-j/(rows+tail));
     if(j&&i<n){const a0=(j-1)*(n+1)+i,a1=a0+n+1;ix.push(a0,a1,a0+1,a0+1,a1,a1+1)}
    }
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g
  })
 }
 function attachHead(b,variant,look,dScaled,ws=1,sy=1,portrait=null){
  const d=dScaled||data.variants[variant],head=v(...d.joints.head),hairColor=look.hairColorHex||hairs[look.hairColor];
  if(portrait)zombieEyes(b,variant,portrait);
  else{
   for(const entry of d.eyes){
    const at=v(...entry).sub(head);
    ball(b,'#d7cec1',at,v(.0138*ws,.0138*sy,.0138*ws));
    ball(b,look.face===2?'#736448':look.face===1?'#547065':'#514c36',at.clone().add(v(0,0,.0122*ws)),v(.0068*ws,.0068*sy,.0026*ws));
    ball(b,'#242520',at.clone().add(v(0,0,.0146*ws)),v(.0029*ws,.003*sy,.001*ws));
   }
   const brow=look.sex==='Donna'?'eyebrow001':'eyebrow012';
   const browMat=mat(brow+hairColor,()=>new T.MeshStandardMaterial({map:texture(brow),color:hairColor,alphaTest:.16,side:T.DoubleSide,roughness:.85,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
   const brows=new T.Mesh(proxy(brow,variant,ws,sy),browMat);brows.position.z=.0008*ws;b.add(brows);
  }
  if(look.buzz){
   const buzzMat=mat('buzz'+hairColor,()=>new T.MeshStandardMaterial({map:buzzTexture(),color:hairColor,transparent:true,alphaTest:.08,roughness:.88,metalness:.02,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
   const bm=new T.Mesh(buzzGeometry(variant,ws,sy),buzzMat);b.add(bm);return bm;
  }
  if(!look.hair)return null;
  let m;
  if(look.hair===1){
   const material=mat('short'+hairColor+(look.whiteHair?':w':''),()=>{
    const m=new T.MeshStandardMaterial({
     color:look.whiteHair?new T.Color('#ffffff'):new T.Color(hairColor).multiplyScalar(2.05),
     map:texture('sculptedHair-albedo',true),
     normalMap:texture('sculptedHair-normal',false),
     normalScale:new T.Vector2(.8,.8),
     roughnessMap:texture('sculptedHair-roughness',false),
     aoMap:texture('sculptedHair-ao',false),
     aoMapIntensity:.55,
     side:T.DoubleSide,alphaTest:.34,roughness:.66
    });
    if(look.whiteHair){
     m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
       '#include <map_fragment>\nfloat hLum=dot(diffuseColor.rgb,vec3(0.3,0.59,0.11));diffuseColor.rgb=vec3(clamp(hLum*1.95+0.18,0.0,0.96))*vec3(0.95,0.96,0.99);');
     };
     m.customProgramCacheKey=()=>'arc-white-hair-1';
    }
    return m;
   });
   m=new T.Mesh(proxy('short02',variant,ws,sy),material)
  }else{
   const material=mat('flow'+hairColor,()=>new T.MeshStandardMaterial({
    color:new T.Color(hairColor).multiplyScalar(1.7),
    map:groomTexture(),
    normalMap:texture('hair-flow-normal',false),
    normalScale:new T.Vector2(.7,.7),
    roughnessMap:texture('hair-flow-roughness',false),
    side:T.DoubleSide,roughness:.58
   }));
   m=new T.Mesh(hairGeometry(variant,look.hair,ws,sy),material)
  }
  m.castShadow=true;b.add(m);return m
 }
 function shoeGeometry(variant,side,ws=1,sy=1){
  const scaled=Math.abs(ws-1)>=1e-4||Math.abs(sy-1)>=1e-4;
  return geo('shoe'+variant+side+(scaled?':'+ws.toFixed(3)+':'+sy.toFixed(3):''),()=>{
   const d=data.variants[variant],j=d.joints['foot'+side],male=variant.startsWith('male');
   const p=[],cs=[],idx=[];
   const edge=male?-.078:-.058,tip=male?.215:.198,ankle=.081;
   // Longitudinal slices give the sole a flat base and a rounded toe.
   const cross=[[edge,.013,.046],[edge+.018,.046,.069],[edge+.054,.057,.118],[.023,.053,.141],[.071,.055,.119],[.131,.057,.087],[tip-.025,.049,.062],[tip,.012,.042]];
   const panel=(z,w,h)=>[[-w*.83,-ankle,z],[-w,-ankle+.010,z],[-w*.98,-ankle+.03,z],[-w*.70,h-ankle-.004,z],[0,h-ankle+.009,z],[w*.70,h-ankle-.004,z],[w*.98,-ankle+.03,z],[w,-ankle+.010,z],[w*.83,-ankle,z]];
   const palette=['#c9c4a8','#d8caa9','#44494b','#555451','#686460','#53504c','#404448','#d8caa9','#c9c4a8'];
   for(let k=0;k<cross.length;k++){
    const pts=panel(...cross[k]);pts.forEach((v3,i)=>{p.push(v3[0]*ws,v3[1]*sy,v3[2]*ws);cs.push(...new T.Color(palette[i]).toArray())});
    if(k)for(let q=0;q<9;q++){const a=(k-1)*9+q,b=(k-1)*9+(q+1)%9;idx.push(a,a+9,b,b,a+9,b+9)}
   }
   for(let k=1;k<8;k++){idx.push(0,k+1,k);idx.push(63,63+k,64+k)}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setIndex(idx);g.computeVertexNormals();return g
  })
 }
 function eagleDecalGeometry(variant,ws=1,sy=1){
  return geo('eagleDecal:'+variant+':'+ws+':'+sy,()=>{
   // Reuse the exact shirt triangles and skinning weights, including twists during a roll.
   const shirt=partGeometry(variant,'cloth',false,ws,sy),a=shirt.attributes;
   const panel=shirt.groups.find(group=>group.materialIndex===0),idx=shirt.index.array;
   const p=[],n=[],uv=[],ji=[],jw=[],faces=[],seen=new Map();
   const span=.255*ws,center=1.307*sy,half=span*.5;
   function vertex(i){
    if(seen.has(i))return seen.get(i);
    const x=a.position.getX(i),y=a.position.getY(i),z=a.position.getZ(i);
    const nx=a.normal.getX(i),ny=a.normal.getY(i),nz=a.normal.getZ(i);
    const out=p.length/3;
    p.push(x+.0013*nx,y+.0013*ny,z+.0013*nz);n.push(nx,ny,nz);
    uv.push(.5-x/span,.5+(y-center)/span);
    for(let k=i*4;k<i*4+4;k++){ji.push(a.skinIndex.array[k]);jw.push(a.skinWeight.array[k])}
    seen.set(i,out);return out;
   }
   for(let j=panel.start;j<panel.start+panel.count;j+=3){
    const ia=idx[j],ib=idx[j+1],ic=idx[j+2];
    if(a.normal.getZ(ia)+a.normal.getZ(ib)+a.normal.getZ(ic)>-.40)continue;
    const ax=a.position.getX(ia),bx=a.position.getX(ib),cx=a.position.getX(ic);
    const ay=a.position.getY(ia),by=a.position.getY(ib),cy=a.position.getY(ic);
    if(Math.min(ax,bx,cx)>half||Math.max(ax,bx,cx)<-half||Math.min(ay,by,cy)>center+half||Math.max(ay,by,cy)<center-half)continue;
    faces.push(vertex(ia),vertex(ib),vertex(ic));
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));
   g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ji,4));
   g.setAttribute('skinWeight',new T.Float32BufferAttribute(jw,4));
   g.setIndex(faces);return g;
  })
 }
 function necklaceGeometry(variant,ws=1,sy=1){
  return geo('necklace:'+variant+':'+ws+':'+sy,()=>{
   // The front arc clears the shirt of both male builds. Bake all interlinked
   // oval links into a single mesh so the ornament costs just one draw call.
   const sp=data.variants[variant].joints.spine,slim=variant==='male0'?.004:0;
   const path=[
    [0,1.39,.141-slim],[.023,1.40,.136-slim],[.044,1.42,.125-slim],
    [.057,1.45,.109-slim],[.071,1.48,.089-slim],[.079,1.50,.065],
    [.082,1.515,.014],[.070,1.523,-.042],[0,1.53,-.061]
   ];
   for(let i=path.length-2;i>0;i--)path.push([-path[i][0],path[i][1],path[i][2]]);
   const pts=path.map(([x,y,z])=>v((x-sp[0])*ws,(y-sp[1])*sy,(z-sp[2])*ws));
   const curve=new T.CatmullRomCurve3(pts,true,'catmullrom',.5);
   const p=[],n=[],idx=[],links=48,sides=12,wire=5,step=curve.getLength()/links;
   const center=v(),axis=v(),across=v(),plane=v(),offset=v(),radial=v(),normal=v();
   for(let m=0;m<links;m++){
    const u=m/links,base=p.length/3;
    curve.getPointAt(u,center);curve.getTangentAt(u,axis);
    across.crossVectors(axis,Math.abs(axis.y)>.97?right:up).normalize().applyAxisAngle(axis,m%2?.55:-1.0208);
    plane.crossVectors(axis,across);
    for(let i=0;i<sides;i++){
     const a=2*Math.PI*i/sides,c=Math.cos(a),s=Math.sin(a);
     offset.copy(center).addScaledVector(axis,step*.685*c).addScaledVector(across,step*.38*s);
     radial.copy(axis).multiplyScalar(.38*c).addScaledVector(across,.685*s).normalize();
     for(let j=0;j<wire;j++){
      const b=2*Math.PI*j/wire,t=step*.115;
      normal.copy(radial).multiplyScalar(Math.cos(b)).addScaledVector(plane,Math.sin(b));
      p.push(offset.x+t*normal.x,offset.y+t*normal.y,offset.z+t*normal.z);n.push(normal.x,normal.y,normal.z);
      const a0=base+i*wire,a1=base+(i+1)%sides*wire,j1=(j+1)%wire;
      idx.push(a0+j,a1+j,a0+j1,a0+j1,a1+j,a1+j1);
     }
    }
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));
   g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(idx);return g;
  })
 }
 function contactShadow(parent){
  // Three feathered footprints share a draw call, including the broader shadow directly below the pelvis.
  const g=new T.BufferGeometry(),positions=new T.Float32BufferAttribute(new Float32Array(36),3),alpha=new T.Float32BufferAttribute(new Float32Array(12),1);
  positions.setUsage(T.DynamicDrawUsage);alpha.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',positions);g.setAttribute('strength',alpha);
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1],2));
  g.setIndex([0,2,1,0,3,2,4,6,5,4,7,6,8,10,9,8,11,10]);
  const material=mat('soft contact',()=>new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
   vertexShader:'attribute float strength;varying float a;varying vec2 t;void main(){a=strength;t=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying float a;varying vec2 t;void main(){float w=1.-smoothstep(.0,1.,dot(t,t));gl_FragColor=vec4(.085,.075,.062,w*w*a);}' }));
  const m=new T.Mesh(g,material);m.frustumCulled=false;m.renderOrder=1;parent.add(m);
  return {patch(i,x,y,z,rx,rz,a){
   for(let c=0;c<4;c++){positions.setXYZ(i*4+c,x+(c===0||c===3?-rx:rx),y,z+(c<2?-rz:rz));alpha.setX(i*4+c,a)}
   positions.needsUpdate=alpha.needsUpdate=true
  },dispose(){g.dispose()}}
 }
 function create(settings={},zombie=false,actorScale=1,options={}){
  const pick=(key,lo,hi,def)=>clamp(Math.round(Number.isFinite(+settings[key])?+settings[key]:def),lo,hi);
  const female=!zombie&&settings.sex!=='Uomo',look={sex:female?'Donna':'Uomo',build:pick('build',0,2,1),hair:pick('hair',0,3,female?3:1),
   skin:pick('skin',0,3,0),shirt:pick('shirt',0,4,0),hairColor:pick('hairColor',0,3,female?1:0),face:pick('face',0,2,0),gait:settings.gait,
   shirtColor:settings.shirtColor||null,hairColorHex:settings.hairColorHex||null,whiteHair:!!settings.whiteHair,buzz:!!settings.buzz,
   backEagle:!!settings.backEagle,goldChain:!!settings.goldChain};
  const scaleY=zombie?1:clamp(Number(settings.scaleY)||1,.78,1.25);
  const widthScale=zombie?1:clamp(Number(settings.widthScale)||1,.75,1.25);
  const sex=female?'female':'male',variant=sex+look.build,d=scaledVariant(variant,widthScale,scaleY),root=new T.Group(),model=new T.Group();
  root.name=zombie?'Zombie':'Giocatore';root.add(model);const shadow=contactShadow(root);
  const bones={},all=[];data.keys.forEach((key,i)=>{
   const parent=data.parents[i],b=new T.Bone();b.name=key;b.position.fromArray(d.joints[key]);
   if(parent){b.position.sub(v(...d.joints[parent]));bones[parent].add(b)}else model.add(b);
   bones[key]=b;all.push(b)
  });
  const blended=[];
  for(const [a,b] of [['arm','fore'],['thigh','shin'],['spine','arm']]){
   for(const side of ['L','R']){
    const driver=bones[b+side],base=bones[a==='spine'?a:a+side],helper=new T.Bone();
    helper.name="blend-"+driver.name;helper.position.copy(driver.position);base.add(helper);all.push(helper);blended.push([helper,driver])
   }
  }
  root.updateMatrixWorld(true);
  const skeleton=new T.Skeleton(all);
  const archetypeId=zombie?pick('archetypeId',1,8,1):null;
  const boss=options.boss,code='z'+archetypeId;
  const portrait=zombie?zombieMaterial(boss?.faceId||code,true):null;
  if(zombie){
   const recipe=boss?.visualRecipe||window.UTRoster.regularEnemyArchetypes[archetypeId-1];
   look.hairColorHex=recipe.hairHex;
   look.buzz=/buzz|receding/.test(recipe.hairStyle);
   look.hair=/mask|visor|sentinel|bald/.test(recipe.hairStyle)||look.buzz?0:1;
   look.whiteHair=recipe.hairStyle==='wavy_white';
  }
  const col=look.shirtColor||colors[look.shirt];
  const clothMats=zombie?zombieMaterial(boss?.outfitId||boss?.id||code):
   [fabric(col),fabric('#334554'),fabric(new T.Color(col).multiplyScalar(.69).getStyle(),true),fabric('#273644',true)];
  const bodyMat=zombie?[clothMats,portrait]:skinMaterial(sex,look.skin);
  for(const [type,material] of [['body',bodyMat],['cloth',clothMats]]){
   const g=partGeometry(variant,type,zombie,widthScale,scaleY),m=new T.SkinnedMesh(g,material);m.name=type;
   model.add(m);m.bind(skeleton);m.castShadow=true;m.receiveShadow=true;
   if(boss?.phase2)m.userData.phaseMaterials=type==='body'?[zombieMaterial('baal'),zombieMaterial('baal',true)]:[zombieMaterial('baal')];
   // Animated bounds cover a lowered torso, a horizontal defeat and an outstretched hand.
   m.boundingSphere=new T.Sphere(v(0,.82,0),1.52);
   if(!zombie&&type==='body')m.morphTargetInfluences[0]=[0,.92,-.80][look.face]
  }
  if(!zombie&&look.backEagle){
   const eagleMat=mat('eagle-decal-mat',()=>{
    const map=new T.TextureLoader().load('ui-media/albanian_eagle.webp');
    map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.ClampToEdgeWrapping;map.anisotropy=4;
    return new T.MeshStandardMaterial({map,alphaTest:.42,roughness:.94,metalness:0,
     polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
   });
   const decal=new T.SkinnedMesh(eagleDecalGeometry(variant,widthScale,scaleY),eagleMat);
   decal.name='eagle-decal';model.add(decal);decal.bind(skeleton);decal.receiveShadow=true;
   decal.boundingSphere=new T.Sphere(v(0,.82,0),1.52);
  }
  if(!zombie&&look.goldChain){
   const goldMat=mat('gold-chain-mat',()=>new T.MeshStandardMaterial({color:0xffcf40,emissive:0x301b01,metalness:.91,roughness:.215}));
   const chain=new T.Mesh(necklaceGeometry(variant,widthScale,scaleY),goldMat);
   chain.name='gold-chain';chain.castShadow=true;bones.spine.add(chain);
  }
  const hair=attachHead(bones.head,variant,look,d,widthScale,scaleY,portrait);
  const mouthWeights=!zombie&&!female?model.getObjectByName('body').morphTargetInfluences:null;
  const mouthRig=mouthWeights?attachMouth(bones.head,d,widthScale,scaleY,mouthWeights[0]):null;
  const shoeMat=zombie?plain(boss?.footwear==='white_adidas_3stripes'?'#ffffff':'#211f21',.54):
   mat('sneakers',()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide}));
  for(const side of ['L','R']){const shoe=new T.Mesh(shoeGeometry(variant,side,widthScale,scaleY),shoeMat);bones['foot'+side].add(shoe);shoe.castShadow=true}
  const enemyRig=zombie?window.UTEnemyRigs.create({T,geo,mat,plain,bones,boss,
   mouth:(boss||archetypeId<=5)?attachMouth(bones.head,d,1,1,0):null}):null;
  const identity=new T.Quaternion();
  const hipRest=bones.hips.position.clone(),hipQInv=new T.Quaternion();
  const arms={},legs={};
  for(const side of ['L','R']){
   const chain=(a,b,c)=>{const first=bones[a+side],mid=bones[b+side],end=bones[c+side];return {
    first,mid,end,u:mid.position.clone().normalize(),l:end.position.clone().normalize(),a:mid.position.length(),b:end.position.length()}};
   arms[side]=chain('arm','fore','hand');legs[side]=chain('thigh','shin','foot');
   shapeHand(side,restHand);
  }
  function shapeHand(side,profile){
   const sign=side==='L'?1:-1,rad=Math.PI/180;
   for(let finger=0;finger<5;finger++)for(let joint=0;joint<3;joint++){
    const [flex,twist,fan]=profile[finger][joint];
    bones['f'+side+finger+joint].rotation.set(fan*rad,twist*sign*rad,flex*sign*rad);
   }
  }
  const delta=v(),dir=v(),poleDir=v(),midPos=v(),lowerDir=v(),inverse=new T.Quaternion();
  // Solve the two rigid links in the first bone's parent space. No bone stretching.
  function solve(chain,target,pole,endQ){
   const a=chain.a,b=chain.b;delta.copy(target).sub(chain.first.position);
   const length=clamp(delta.length(),Math.abs(a-b)+.0001,a+b-.0001);dir.copy(delta).normalize();
   poleDir.copy(pole).addScaledVector(dir,-pole.dot(dir));
   if(poleDir.lengthSq()<1e-8)poleDir.copy(right).addScaledVector(dir,-right.dot(dir));
   poleDir.normalize();const along=(a*a-b*b+length*length)/(2*length);
   midPos.copy(dir).multiplyScalar(along).addScaledVector(poleDir,Math.sqrt(Math.max(0,a*a-along*along)));
   chain.first.quaternion.setFromUnitVectors(chain.u,lowerDir.copy(midPos).normalize());
   inverse.copy(chain.first.quaternion).invert();
   lowerDir.copy(dir).multiplyScalar(length).sub(midPos).normalize().applyQuaternion(inverse);
   chain.mid.quaternion.setFromUnitVectors(chain.l,lowerDir);
   if(endQ)chain.end.quaternion.copy(chain.mid.quaternion).invert().multiply(inverse).multiply(endQ)
  }
  let weapon=null,device=null,heldId=null;
  const heldDevices=new Map(), jointWorld=new T.Quaternion(), inverseChest=new T.Quaternion();
  const reloadRig=zombie?null:window.ArcReloadRig.create(root,heldDevices);
  const reloadGrip=v();
  // The supporting hand relaxes between contacts. Cache the small finger
  // curves here so the animation tick never looks up bones by string.
  const relaxJoints=[];
  if(reloadRig)for(let f=0;f<5;f++)for(let j=0;j<3;j++){
   const rad=Math.PI/180,g=gripHand[f][j],r=restHand[f][j];
   relaxJoints.push({rotation:bones['fL'+f+j].rotation,x:g[2]*rad,y:g[1]*rad,z:g[0]*rad,
    dx:(r[2]-g[2])*rad,dy:(r[1]-g[1])*rad,dz:(r[0]-g[0])*rad});
  }
  let lastRelax=0;
  function setRelax(amount){
   if(lastRelax===amount)return;
   lastRelax=amount;
   for(let j=0;j<relaxJoints.length;j++){
    const r=relaxJoints[j];r.rotation.set(r.x+amount*r.dx,r.y+amount*r.dy,r.z+amount*r.dz);
   }
  }
  function cycleShot(id){reloadRig?.cycleShot(id)}
  const sightBasis=new T.Matrix4(), sightRotation=new T.Quaternion(), kickRotation=new T.Quaternion();
  const aimPoint=v(), sightSource=v(), sightHand=v();
  const gripR=v(),gripL=v(),muzzleOffset=v(),fallAxis=v(),bodyCapsules=[],capsuleAnchors=[];
  const contactRoot=v(),contactFacing=new T.Quaternion();
  let contactsFresh=false,lastUpper=null,damageLook=null;
  function capsule(zone,from,to,r,start=[0,0,0],end=[0,0,0]){
   bodyCapsules.push({zone,a:v(),b:v(),r:r*actorScale});
   capsuleAnchors.push({from:bones[from],to:bones[to],start:v(...start),end:v(...end)});
  }
  const shoulderSpan=Math.abs(d.joints.armR[0]-d.joints.armL[0]);
  capsule('head','head','head',.090,[0,.005,.028],[0,.080,.035]);
  capsule('neck','neck','head',.060);
  capsule('torso','spine','neck',shoulderSpan*.43,[0,.007,.015],[0,-.076,.015]);
  capsule('shoulders','armL','armR',.069);
  capsule('pelvis','thighL','thighR',shoulderSpan*.34,[0,.026,0],[0,.026,0]);
  for(const side of ['L','R']){
   capsule('arm'+side,'arm'+side,'fore'+side,.056);
   capsule('fore'+side,'fore'+side,'hand'+side,.046);
   capsule('hand'+side,'hand'+side,'f'+side+'22',.041);
   capsule('thigh'+side,'thigh'+side,'shin'+side,.080);
   capsule('shin'+side,'shin'+side,'foot'+side,.059);
   capsule('foot'+side,'foot'+side,'foot'+side,.051,[0,-.027,-.022],[0,-.038,.148]);
  }
  function contactBody(){
   if(!contactsFresh||!contactRoot.equals(root.position)||!contactFacing.equals(root.quaternion)){
    root.updateWorldMatrix(true,true);
    for(let i=0;i<bodyCapsules.length;i++){
     const pose=capsuleAnchors[i],segment=bodyCapsules[i];
     segment.a.copy(pose.start).applyMatrix4(pose.from.matrixWorld);
     segment.b.copy(pose.end).applyMatrix4(pose.to.matrixWorld);
    }
    contactRoot.copy(root.position);contactFacing.copy(root.quaternion);
    contactsFresh=true;
   }
   return damageLook?.cutCount?bodyCapsules.filter(s=>!damageLook.missing(s.zone)):bodyCapsules;
  }
  function equip(id){
   if(!(window.ArcFX.hasWeapon?window.ArcFX.hasWeapon(id):['pistol','ak','launcher','shotgun'].includes(id)))id=null;
   if(heldId===id)return;
   if(device)bones.spine.remove(device);
   reloadRig?.equip(id);
   lastRelax=0;
   heldId=id;weapon=null;device=null;
   if(id){
    if(!heldDevices.has(id))heldDevices.set(id,window.ArcFX.createWeapon(id));
    device=heldDevices.get(id);device.userData.weapon=id;bones.spine.add(device);
    weapon=device.userData.form||id;
    gripR.copy(device.userData.gripR);
    gripL.copy(device.userData.gripL);
    muzzleOffset.copy(device.userData.muzzle);
   }
   shapeHand('R',id?gripHand:restHand);shapeHand('L',id?gripHand:restHand);
   contactsFresh=false;
  }
  const feet={};
  for(const side of ['L','R'])feet[side]={position:v(),start:v(),goal:v(),pitch:0,wing:0,swinging:false,fromPitch:0,heading:0,fromHeading:0};
  const target=v(),where=v(),normalPole=v(),endQ=new T.Quaternion(),soleQ=new T.Quaternion();
  const footRest={};for(const side of ['L','R'])footRest[side]=v(...d.joints['foot'+side]);
  let lastX=NaN,lastZ=NaN,lastYaw=0,elapsed=0,walkPhase=0,effort=0,deviceKick=0;
  let gaitPhase=0, travelling=false, restingLeg=null,restProgress=0;
  let pelvisDrop=0,lastHeadingX=0,lastHeadingZ=1;
  let gaitSpeed=0,atRestFor=0,filteredVX=0,filteredVZ=0;
  const swingHome=v();
  const smooth=t=>t*t*(3-2*t);
  // A supporting ankle rotates around the toe or heel without dragging that contact.
  const heelPoint=(female?-.058:-.078)*widthScale, toePoint=(female?.198:.215)*widthScale, soleDepth=.081*scaleY;
  function solePivot(pitch){return pitch>0?toePoint:heelPoint}
  function ankleLift(pitch){return soleDepth*Math.cos(pitch)+solePivot(pitch)*Math.sin(pitch)}
  function ankleTravel(pitch){return solePivot(pitch)*(1-Math.cos(pitch))+soleDepth*Math.sin(pitch)}
  const variation=zombie?(archetypeId*2.39996323)%(2*Math.PI):look.face*2.0943951;
  const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const weaponRot=new T.Euler(),handRot=new T.Euler();
  const qNeckAim=new T.Quaternion(),qNeckTaunt=new T.Quaternion(),qHeadAim=new T.Quaternion(),qHeadTaunt=new T.Quaternion(),tauntEuler=new T.Euler(0,0,0,'YXZ');
  let tauntTimer=-1,tauntHold=0,tauntWeight=0,tauntSign=0,tauntYaw=-2.65,tauntPitch=0;
  const TAUNT_IN=.14,TAUNT_OUT=.18;
  let tauntClock=null,voiceStart=0,lipCues=LIP_CUES[0];
  function setMouth(amount){
   if(!mouthRig)return;
   mouthRig.visible=amount>.001;mouthRig.scale.y=mouthWeights[1]=amount;
  }
  function stopTaunt(){
   tauntClock=null;tauntTimer=-1;tauntWeight=0;tauntSign=0;setMouth(0)
  }
  function playTaunt(duration,context,clipIndex=0){
   stopTaunt();
   lipCues=LIP_CUES[clipIndex]||LIP_CUES[0];
   tauntHold=Math.max(.001,duration);tauntTimer=0;tauntClock=context;
   // Schedule the first sample when the face has finished turning.
   voiceStart=context.currentTime+TAUNT_IN;
   return voiceStart
  }
  function finishTaunt(){
   setMouth(0);tauntClock=null;
   if(tauntTimer>=0)tauntTimer=Math.max(tauntTimer,TAUNT_IN+tauntHold);
  }
  const upper={x:0,y:0,z:0,yaw:0,swing:0,drive:0,idle:0};
  function defaultAim(state,out){
   const az=Number.isFinite(state.aimYaw)?state.aimYaw:upper.yaw;
   const el=clamp(Number(state.aimPitch)||0,-1.2,1.2),flat=1000*Math.cos(el);
   return out.set(upper.x+flat*Math.sin(az),upper.y+d.joints.armR[1]+1000*Math.sin(el),upper.z+flat*Math.cos(az));
  }
  function applyHeadTaunt(){
   if(!(tauntWeight>0))return;
   const baseSpineY=bones.spine.rotation.y;
   const spineTwist=tauntSign*.436*tauntWeight;
   bones.spine.rotation.y=clamp(baseSpineY+spineTwist,-.98,.98);
   const remYaw=clamp(shortest(tauntYaw-bones.spine.rotation.y),-2.35,2.35);
   qNeckAim.setFromEuler(bones.neck.rotation);
   qHeadAim.setFromEuler(bones.head.rotation);
   tauntEuler.set(tauntPitch*.35,remYaw*.38,tauntSign*.04*tauntWeight,'YXZ');
   qNeckTaunt.setFromEuler(tauntEuler);
   tauntEuler.set(tauntPitch*.65,remYaw*.62,tauntSign*.07*tauntWeight,'YXZ');
   qHeadTaunt.setFromEuler(tauntEuler);
   bones.neck.quaternion.copy(qNeckAim).slerp(qNeckTaunt,tauntWeight);
   bones.head.quaternion.copy(qHeadAim).slerp(qHeadTaunt,tauntWeight);
  }
  function placeArms(goal,visualKick,exactAim=false){
   if(!device||!lastUpper)return false;
   const dx=goal.x-upper.x,dz=goal.z-upper.z;
   const pitch=clamp(Math.atan2(goal.y-upper.y-d.joints.armR[1],Math.max(.05,Math.hypot(dx,dz))),-1.22,1.22);
   const turn=clamp(shortest(Math.atan2(dx,dz)-upper.yaw),-1.25,1.25);
   // Legs retain their own orientation. Split the sight turn across the spine, neck and head.
   const gaitTwist=upper.swing*effort;
   bones.spine.rotation.order='YXZ';
   bones.spine.rotation.set(.022+upper.drive*.025-pitch*.40-.036*visualKick,
    turn*.59-bones.hips.rotation.y*.76-.023*gaitTwist,-.016*turn-.018*visualKick,'YXZ');
   bones.neck.rotation.set(-.018-pitch*.16,turn*.16,0,'YXZ');
   bones.head.rotation.set(-.016-pitch*.29+.006*upper.idle,turn*.20,.007*upper.swing,'YXZ');
   bones.spine.rotation.x+=upper.hurtFront*.17;
   bones.spine.rotation.z-=upper.hurtSide*.23;
   bones.neck.rotation.x-=upper.hurtFront*.045;
   bones.head.rotation.z+=upper.hurtSide*.065;
   applyHeadTaunt();
   const chest=bones.spine;
   chest.updateWorldMatrix(true,false);chest.getWorldQuaternion(jointWorld);inverseChest.copy(jointWorld).invert();
   const shoulderHeight=d.joints.armR[1]-d.joints.spine[1];
   const carryX=weapon==='pistol'?arms.R.first.position.x*.94:-.085;
   const carryHeight=weapon==='pistol'?(d.eyes[0][1]-d.joints.armR[1])*.38:.007;
   sightSource.set(carryX,shoulderHeight+carryHeight,.021).applyMatrix4(chest.matrixWorld);
   const distanceToSight=sightSource.distanceTo(goal);
   if(distanceToSight<.004)return false;
   sightBasis.lookAt(goal,sightSource,up);sightRotation.setFromRotationMatrix(sightBasis);
   const rise=weapon==='pistol'?.145:weapon==='shotgun'?.193:weapon==='launcher'?.115:.085;
   kickRotation.setFromEuler(weaponRot.set(-rise*visualKick,.008*visualKick,-.017*visualKick,'YXZ'));
   sightRotation.multiply(kickRotation);
   // Offset the grip by the barrel's actual height. Both the muzzle position and its +Z axis
   // then lie on the finite world-space sight line, even at a nearby wall or on a staircase.
   const reach=arms.R.a+arms.R.b;
   let forwardGrip=Math.min(reach*(weapon==='pistol'?.82:.70),Math.max(-.035,distanceToSight-muzzleOffset.z-.06));
   dir.set(0,0,1).applyQuaternion(sightRotation);
   // Each shoulder defines a reachable sphere. Intersect the grip's travel line
   // with both spheres, including a vertical aim, twist of the chest and recoil.
   for(const side of ['L','R']){
    const chain=arms[side],grip=side==='L'?gripL:gripR,armLength=(chain.a+chain.b)*.982;
    where.copy(chain.first.position).applyMatrix4(chest.matrixWorld);
    delta.set(grip.x-muzzleOffset.x,grip.y-muzzleOffset.y+.009*visualKick,
     grip.z-.043*visualKick).applyQuaternion(sightRotation).add(sightSource).sub(where);
    const parallel=delta.dot(dir),perpendicularSq=delta.lengthSq()-parallel*parallel;
    forwardGrip=Math.min(forwardGrip,-parallel+Math.sqrt(Math.max(0,armLength*armLength-perpendicularSq)));
   }
   sightHand.set(-muzzleOffset.x,-muzzleOffset.y+.009*visualKick,
    forwardGrip-.043*visualKick).applyQuaternion(sightRotation).add(sightSource);
   device.position.copy(sightHand);chest.worldToLocal(device.position);
   device.quaternion.copy(inverseChest).multiply(sightRotation);
   // A fire event may occur just before the rendered frame that ends the
   // gesture. Use the unchanged sight axis on that tick.
   const gesture=reloadRig&&!exactAim;
   if(gesture){reloadRig.pose(shoulderHeight,reloadGrip);setRelax(reloadRig.curl())}
   for(const side of ['R','L']){
    const sign=side==='L'?1:-1;
    target.copy(side==='L'?(gesture?reloadGrip:gripL):gripR).applyQuaternion(device.quaternion).add(device.position);
    normalPole.set(sign*.59,-.84,-.23);
    if(side==='R')handRot.set(-1.22,-.15,-.11,'YXZ');
    else if(weapon==='pistol')handRot.set(-.83,.24,-.98,'YXZ');
    else handRot.set(-.33,.18,-1.62,'YXZ');
    if(gesture&&side==='L')reloadRig.wrist(handRot);
    endQ.setFromEuler(handRot).premultiply(device.quaternion);
    solve(arms[side],target,normalPole,endQ);
   }
   contactsFresh=false;
   return true;
  }
  function pointAt(point){
   if(rolling)return false;
   if(!point||!Number.isFinite(point.x+point.y+point.z))return false;
   aimPoint.set(point.x,point.y,point.z);
   const applied=placeArms(aimPoint,0,true);
   if(applied)for(const [helper,driver] of blended){helper.quaternion.copy(identity).slerp(driver.quaternion,.5)}
   return applied;
  }
  function getMuzzleWorld(origin,direction){
   if(!device||rolling)return false;
   device.updateWorldMatrix(true,false);
   origin.copy(muzzleOffset).applyMatrix4(device.matrixWorld);
   direction.set(0,0,1).transformDirection(device.matrixWorld);
   return true;
  }
  // The simulation owns timing, heading and travel. Rotate only the articulated
  // child, never the player root used by collisions and the shoulder camera.
  let rolling=false;
  const curlQ=new T.Quaternion(),curlEuler=new T.Euler(0,0,0,'YXZ'),curlPivot=v();
  const shoePoints=zombie?null:shoeGeometry(variant,'L',widthScale,scaleY).attributes.position;
  function curlBone(bone,x,y,z,t){
   curlQ.setFromEuler(curlEuler.set(x,y,z,'YXZ'));
   bone.quaternion.slerp(curlQ,t);
  }
  function rollPose(u,relativeYaw,tuck,groundY){
   const spin=2*Math.PI*smooth(u),tilt=Math.sin(u*Math.PI)*.17;
   curlBone(bones.hips,.15,0,-.045,tuck);
   curlBone(bones.spine,.80,.08,.105,tuck);
   curlBone(bones.neck,.38,-.15,-.075,tuck);
   curlBone(bones.head,.39,-.10,.04,tuck);
   for(const side of SIDES){
    const sign=side==='L'?1:-1;
    curlBone(bones['thigh'+side],-1.78+sign*.095,0,sign*.08,tuck);
    curlBone(bones['shin'+side],2.42+sign*.10,0,0,tuck);
    curlBone(bones['foot'+side],-.28,sign*.095,0,tuck);
    curlBone(bones['arm'+side],-1.085-sign*.10,sign*.11,sign*.29,tuck);
    curlBone(bones['fore'+side],-1.55,-sign*.38,0,tuck);
    curlBone(bones['hand'+side],-.08,-sign*.22,sign*.18,tuck);
   }
   model.rotation.set(spin,relativeYaw*tuck,tilt,'YXZ');
   curlPivot.copy(bones.hips.position);curlPivot.z+=.35*widthScale*tuck;
   model.position.copy(curlPivot).applyQuaternion(model.quaternion).multiplyScalar(-1);
   model.position.z+=hipRest.z*(1-tuck);
   // Fit the crown, dorsal curve and soles independently of the more generous
   // gameplay hit volumes. All support samples use preallocated coordinates.
   model.updateWorldMatrix(true,true);
   let lowest=Infinity;
   for(let i=0;i<capsuleAnchors.length;i++){
    const a=capsuleAnchors[i],segment=bodyCapsules[i];
    if(segment.zone==='footL'||segment.zone==='footR'){
     for(let j=0;j<shoePoints.count;j++){
      lowest=Math.min(lowest,where.fromBufferAttribute(shoePoints,j).applyMatrix4(a.from.matrixWorld).y);
     }
     continue;
    }
    const h0=where.copy(a.start).applyMatrix4(a.from.matrixWorld).y;
    const h1=where.copy(a.end).applyMatrix4(a.to.matrixWorld).y;
    const r=segment.zone==='torso'?.080:segment.zone==='pelvis'?.065:
     segment.zone==='head'?.095:(segment.zone==='handL'||segment.zone==='handR')?.025:segment.r;
    lowest=Math.min(lowest,Math.min(h0,h1)-r);
   }
   const crown=where.set(0,.085*scaleY,-.018*widthScale).applyMatrix4(bones.head.matrixWorld);
   lowest=Math.min(lowest,crown.y-.097*(scaleY+widthScale)*.5);
   const back=where.set(0,.047*scaleY,-.057*widthScale).applyMatrix4(bones.head.matrixWorld);
   lowest=Math.min(lowest,back.y-.063*widthScale);
   if(hair&&look.hair>=2){
    const strands=hair.geometry.attributes.position;
    for(let i=strands.count-49;i<strands.count;i+=2){
     lowest=Math.min(lowest,where.fromBufferAttribute(strands,i).applyMatrix4(hair.matrixWorld).y);
    }
   }
   for(const side of SIDES){
    const shoulder=where.set((side==='L'?.10:-.10)*widthScale,.34*scaleY,-.072*widthScale).applyMatrix4(bones.spine.matrixWorld);
    lowest=Math.min(lowest,shoulder.y-.008);
   }
   model.position.y+=(groundY-lowest)/actorScale;
   contactsFresh=false;
  }
  // Store only the pose of bodies that can get up. Capture the actual pose
  // at wake time, including any movement since the map was loaded.
  let risingPose=null;
  function prepareRise(){
   if(risingPose)return;
   const joints=[bones.hips,bones.spine,bones.neck,bones.head];
   for(const side of SIDES)for(const name of ['arm','fore','hand','thigh','shin','foot'])joints.push(bones[name+side]);
   risingPose={p:v(),q:new T.Quaternion(),hips:v(),wall:false,joints,rot:joints.map(()=>new T.Quaternion())};
  }
  function beginRise(wall){
   const r=risingPose;if(!r||!ragActive)return;
   r.wall=wall;r.p.copy(root.position);r.q.copy(root.quaternion);r.hips.copy(bones.hips.position);
   for(let i=0;i<r.joints.length;i++)r.rot[i].copy(r.joints[i].quaternion);
  }
  function risePose(t,groundY){
   const r=risingPose,ramp=T.MathUtils.smoothstep;
   // Pull the knees in before extending. A suspended body drops onto its
   // feet first, then recoils. Lead the movement with the head and arms.
   const brace=ramp(t,.04,.48)-ramp(t,.5,.88),reach=ramp(t,0,.32)-ramp(t,.55,1);
   const thrust=ramp(t,.44,.74)-ramp(t,.76,1);
   const bend=brace*(r.wall?.54:1);
   bones.hips.position.y-=.26*bend;
   bones.hips.position.z-=.105*bend;
   bones.spine.rotation.x+=.66*brace-.23*thrust;
   bones.spine.rotation.z+=.14*brace;
   bones.head.rotation.x-=.37*reach;
   for(const side of SIDES){
    const sign=side==='L'?1:-1;
    bones['arm'+side].rotation.x-=reach*(.96+sign*.26);
    bones['arm'+side].rotation.z+=sign*.32*reach;
    bones['fore'+side].rotation.x-=.57*brace;
    bones['thigh'+side].rotation.x-=(.99+sign*.16)*bend;
    bones['shin'+side].rotation.x+=(1.62+sign*.12)*bend;
    bones['foot'+side].rotation.x-=.48*bend;
   }
   const body=ramp(t,.04,r.wall?.52:.76),lead=ramp(t,0,.54),turn=ramp(t,.18,.91);
   root.position.lerp(r.p,1-body);root.quaternion.slerp(r.q,1-turn);
   bones.hips.position.lerp(r.hips,1-body);
   for(let i=0;i<r.joints.length;i++){
    const u=i===0||i>=4&&(i-4)%6>=3?body:lead;
    r.joints[i].quaternion.slerp(r.rot[i],1-u);
   }
   // Find the lowest support as the body rolls onto its feet. The root
   // started at the ragdoll pelvis, so move the contact shadow separately.
   root.updateWorldMatrix(true,true);
   let low=Infinity;
   for(let i=0;i<capsuleAnchors.length;i++){
    const anchor=capsuleAnchors[i],cap=bodyCapsules[i];
    const y0=where.copy(anchor.start).applyMatrix4(anchor.from.matrixWorld).y;
    const y1=where.copy(anchor.end).applyMatrix4(anchor.to.matrixWorld).y;
    low=Math.min(low,Math.min(y0,y1)-cap.r);
   }
   model.position.y+=(groundY-low)*ramp(t,0,r.wall?.4:.16)*(1-ramp(t,.8,1));
   shadow.patch(0,0,groundY-root.position.y+.018,0,.46,.53,.18);
   for(let i=1;i<=2;i++)shadow.patch(i,0,0,0,.01,.01,0);
   contactsFresh=false;
  }
  function update(dt,state){
   if(ragActive)ragdollRelease();
   dt=clamp(Number.isFinite(dt)?dt:0,0,.12);
   const animRate=clamp(Number(state.animRate)||1,.5,2.5);
   elapsed+=dt*animRate;
   enemyRig?.update(elapsed,damageLook);
   // IK works in the original rig's units. Only the root and ground queries
   // use world metres, so a larger stride never changes the pursuit speed.
   const x=(Number(state.x)||0)/actorScale,z=(Number(state.z)||0)/actorScale,y=(Number(state.y)||0)/actorScale,yaw=Number(state.yaw)||0;
   const c=Math.cos(yaw),s=Math.sin(yaw),spd=Math.max(0,Number(state.speed)||0)/actorScale;
   const vx=(Number(state.vx)||0)/actorScale,vz=(Number(state.vz)||0)/actorScale;
   const surface=(a,b)=>{const t=state.footHeight?.(a*actorScale,b*actorScale,y*actorScale)/actorScale;return Number.isFinite(t)&&Math.abs(t-y)<.52?t:y};
   // The support polygon, not an ankle-sized point, decides which tread carries the shoe.
   const tread=(a,b,shoeYaw=yaw)=>{const sn=Math.sin(shoeYaw),cs=Math.cos(shoeYaw);return Math.max(surface(a,b),surface(a+sn*toePoint,b+cs*toePoint),surface(a+sn*heelPoint,b+cs*heelPoint))};
   const dist=Math.hypot(x-lastX,z-lastZ),turn=Math.abs(shortest(yaw-lastYaw));
   const roll=zombie?0:clamp(Number(state.rollProgress)||0,0,1);
   const tuck=smooth(clamp(Math.min(roll,1-roll)/.205,0,1));
   const reset=rolling||tuck>0||state.airborne||!Number.isFinite(dist)||dist>1.8||turn>2.65;
   rolling=tuck>0;
   if(!zombie&&device)device.visible=tuck<.40;
   const moved=reset?0:Math.min(dist,.75),speed=dt>.0001?moved/dt:0;
   const dragging=zombie&&look.gait==='trascinante', unsteady=zombie&&look.gait==='incerto', nervous=zombie&&look.gait==='nervoso';
   // A wounded leg: it barely leaves the floor and the hips sag each time it carries the weight.
   const limp=zombie&&(state.limp==='L'||state.limp==='R')?state.limp:null;
   const drive=Math.min(1,spd/(zombie?3.3:2.85)), response=1-Math.exp(-dt*12);
   effort=mix(effort,drive,response);
   const sample=Math.min(speed,5.25);
   gaitSpeed=reset?0:mix(gaitSpeed,sample,1-Math.exp(-dt*17));
   atRestFor=sample<.07?atRestFor+dt:0;
   // Maintain the phase through a reversal or a brief collision. A new push need not lift
   // the same leg midway through the step which was just being recovered.
   const moving=!reset&&(zombie?speed>.045:(sample>.11||travelling&&atRestFor<.075));
   const headingLength=Math.hypot(vx,vz);
   if(moving&&dist>.0001){
    const dx=(x-lastX)/dist,dz=(z-lastZ)/dist;
    const blend=zombie||!travelling||speed<.26?1:1-Math.exp(-dt*20);
    // Filter velocity before normalizing. Two exactly opposite unit vectors otherwise
    // keep the previous heading forever if a frame skips the zero-speed instant.
    filteredVX=mix(filteredVX,dx*sample,blend);filteredVZ=mix(filteredVZ,dz*sample,blend);
    const m=Math.hypot(filteredVX,filteredVZ);
    if(m>.01){lastHeadingX=filteredVX/m;lastHeadingZ=filteredVZ/m}
   }else if(reset){
    filteredVX=vx;filteredVZ=vz;
    if(headingLength>.01){lastHeadingX=vx/headingLength;lastHeadingZ=vz/headingLength}
   }
   const sideMotion=lastHeadingX*c-lastHeadingZ*s, ahead=lastHeadingX*s+lastHeadingZ*c;
   const footSpeed=zombie?sample:gaitSpeed;
   const run=smooth(clamp((footSpeed-(zombie?1.72:1.55))/(zombie?1.45:1.15),0,1));
   const anatomyScale=(legs.R.a+legs.R.b)/.81;
   // Cadence is per complete cycle of one foot, independently of the rendered frame rate.
   const lateral=Math.abs(sideMotion),shuffle=lateral*clamp((footSpeed-.50)/1.50,0,1);
   // Use the original pace for the boss's nonlinear cadence curve. animRate
   // then slows the cycle exactly once, while stride uses actual travel.
   const pace=state.isBoss?footSpeed/animRate:footSpeed;
   const npcRate=(.48+Math.sqrt(pace)*.43+pace*.058+lateral*(.16+.085*pace))*(nervous?1.13:dragging?.92:1);
   // A compact jog and a shuffle have shorter steps than a full sprint. Shorten the
   // contact time across the body and keep the extra reach along the line of travel.
   const jogRate=.49+.56*Math.sqrt(footSpeed)+.083*footSpeed+.22*shuffle+.08*run;
   const cadence=((zombie?npcRate:jogRate)/Math.sqrt(anatomyScale))*animRate;
   const stance=zombie?.60-.235*run-.079*shuffle:.60-.176*run-.14*shuffle;
   const stride=footSpeed/Math.max(.45,cadence);
   const lead=stride*stance*mix(.46-(zombie?.135:.050)*run,.5,lateral), directionRoll=clamp(ahead,-1,1);
   const shoeYaw=yaw+sideMotion*(zombie?.23:.20)*Math.min(1,footSpeed/.80);
   const stanceWidth=(zombie?.013+.033*lateral:.003+.004*lateral)*Math.min(1,footSpeed/.65);
   function nominal(side,out,forward=0){
    const j=footRest[side],sign=side==='L'?1:-1;
    // A lateral shuffle has two slightly staggered tracks, so the shoes can pass.
    const stagger=zombie?.115:-.102*(2*smooth(clamp((ahead+.42)/.26,0,1))-1);
    const sx=j.x+sign*stanceWidth,sz=j.z+sign*sideMotion*stagger*Math.min(1,footSpeed/.75);
    out.set(x+c*sx+s*sz+lastHeadingX*forward,y,z-s*sx+c*sz+lastHeadingZ*forward);
    out.y=tread(out.x,out.z,shoeYaw);return out;
   }
   function startRest(side){
    restingLeg=side;restProgress=0;const f=feet[side];f.start.copy(f.position);f.fromPitch=f.pitch;f.fromHeading=f.heading;
    nominal(side,f.goal);
   }
   if(reset){
    for(const side of ['L','R']){
     const f=feet[side];nominal(side,f.position);f.pitch=0;f.swinging=false;f.wing=0;f.heading=yaw;
    }
    travelling=false;restingLeg=null;pelvisDrop=0;gaitPhase=0
   }else if(moving){
    if(!travelling){
     // Release one foot from the current stance. Keep the opposite foot fixed at startup.
     gaitPhase=sideMotion<-.60?(stance+.5)%1:stance;
     restingLeg=null;
     for(const side of ['L','R'])feet[side].swinging=false;
    }
    travelling=true;gaitPhase=(gaitPhase+dt*cadence)%1;walkPhase=gaitPhase*Math.PI*2;
    for(const side of ['L','R']){
     const f=feet[side],phase=(gaitPhase+(side==='L'?0:.5))%1;
     const toeOff=zombie?(.56+.51*run)*directionRoll:directionRoll>=0?(.33+.30*run)*directionRoll:.19*directionRoll;
     const heelStrike=zombie?(-.21+.18*run)*directionRoll:directionRoll>=0?(-.12+.05*run)*directionRoll:-.26*directionRoll;
     if(phase<stance){
      if(f.swinging){
       if(zombie)f.position.copy(f.goal);
       else {
        // Plant the visible shoe where it arrived. A stale prediction from a pivot
        // must never teleport a planted foot several decimetres in one frame.
        f.position.y=tread(f.position.x,f.position.z,shoeYaw);
       }
       f.heading=shoeYaw;f.swinging=false;state.onFootfall?.(side);
      }
      const u=phase/stance;
      f.pitch=heelStrike*(1-smooth(clamp(u/.30,0,1)))+toeOff*smooth(clamp((u-.58)/.42,0,1));
      f.wing=0;
     }else{
      const u=(phase-stance)/(1-stance);
      const releasing=!f.swinging;
      if(releasing){f.start.copy(f.position);f.swinging=true;f.fromPitch=f.pitch;f.fromHeading=f.heading}
      // Steer the airborne leg early in a turn, then commit to the landing already prepared.
      nominal(side,where,lead+footSpeed*(1-phase)/cadence);
      if(releasing)f.goal.copy(where);
      else f.goal.lerp(where,(1-Math.exp(-dt*(zombie?17:24)))*(zombie?1-smooth(clamp((u-.76)/.24,0,1)):1));
      f.position.lerpVectors(f.start,f.goal,smooth(u));
      if(!zombie){
       // A step sweeps past its own hip. This also keeps an old landing goal left
       // behind by a sharp turn from pulling the knee out to the side.
       nominal(side,swingHome);
       const dx=f.position.x-swingHome.x,dz=f.position.z-swingHome.z;
       const along=dx*lastHeadingX+dz*lastHeadingZ,across=dx*lastHeadingZ-dz*lastHeadingX;
       const travelLimit=(.24+.085*run-.045*shuffle)*anatomyScale;
       const nextAlong=clamp(along,-travelLimit,travelLimit);
       const nextAcross=clamp(across,-.095*anatomyScale,.095*anatomyScale);
       const settle=smooth(clamp(u/.30,0,1));
       f.position.x=mix(f.position.x,swingHome.x+nextAlong*lastHeadingX+nextAcross*lastHeadingZ,settle);
       f.position.z=mix(f.position.z,swingHome.z+nextAlong*lastHeadingZ-nextAcross*lastHeadingX,settle);
      }
      f.heading=f.fromHeading+shortest(shoeYaw-f.fromHeading)*smooth(u);
      const arc=Math.sin(Math.PI*u),upStep=Math.max(0,f.goal.y-f.start.y);
      let clearance=(zombie?.062+.033*Math.min(1,footSpeed/1.5)+.185*run:
       .040+.028*Math.min(1,footSpeed/1.35)+.052*run*(1-.45*lateral))*anatomyScale;
      if(dragging)clearance*=side==='L'?.44:.75;
      if(limp===side)clearance*=.3;
      if(unsteady)clearance*=1.08;
      f.position.y=Math.max(f.position.y,tread(f.position.x,f.position.z,f.heading))+arc*(clearance+.34*upStep);
      // The heel recovers early; the toes lift again immediately before landing.
      f.pitch=mix(f.fromPitch,heelStrike,smooth(u))+(zombie?.30:.12)*directionRoll*Math.sin(2*Math.PI*u)*arc;
      f.wing=arc;
     }
    }
   }else{
    if(travelling){
     const lifted=feet.L.swinging?'L':feet.R.swinging?'R':null;
     if(lifted)startRest(lifted);
     travelling=false;
    }
    if(!restingLeg){
     let worst=.095;
     for(const side of ['L','R']){
      const f=feet[side];nominal(side,where);
      const error=Math.max(Math.hypot(where.x-f.position.x,where.z-f.position.z),.14*Math.abs(shortest(yaw-f.heading)));
      if(error>worst){worst=error;restingLeg=side}
     }
     if(restingLeg)startRest(restingLeg);
    }
    for(const side of ['L','R']){
     const f=feet[side];f.swinging=false;f.wing=0;
     if(side===restingLeg){
      restProgress=Math.min(1,restProgress+dt*animRate/.22);const u=restProgress;
      nominal(side,f.goal);f.position.lerpVectors(f.start,f.goal,smooth(u));
      f.position.y=Math.max(f.position.y,tread(f.position.x,f.position.z,f.heading))+.045*Math.sin(u*Math.PI);
      f.heading=f.fromHeading+shortest(yaw-f.fromHeading)*smooth(u);
      f.pitch=mix(f.fromPitch,0,smooth(u));if(u>=1)restingLeg=null;
     }else{
      f.pitch*=Math.exp(-dt*15);
      f.position.y=mix(f.position.y,tread(f.position.x,f.position.z,f.heading),response);
     }
    }
   }
   const dead=clamp(Number(state.dead)||0,0,1),fall=dead*dead*(3-2*dead);
   root.position.set(x*actorScale,y*actorScale,z*actorScale);root.rotation.y=yaw;
   const impact=state.impactDir,ix=Number(impact?.x)||0,iz=Number(impact?.z)||0;
   const hitLength=Math.hypot(ix,iz),fallX=hitLength>.001?(c*ix-s*iz)/hitLength:0;
   const fallZ=hitLength>.001?(s*ix+c*iz)/hitLength:-1;
   const flinch=clamp(Number(state.hit)||0,0,1)*(1-fall);
   fallAxis.set(fallZ,0,-fallX);
   model.quaternion.setFromAxisAngle(fallAxis,1.49*fall);
   model.position.set(0,.126*fall,0);
   contactsFresh=false;
   const factor=look.gait==='nervoso'?1.5:look.gait==='incerto'?.79:1;
   const idle=Math.sin(elapsed*1.55+variation),swing=Math.sin(walkPhase);
   const off=zombie?(Math.sin(walkPhase*.5+variation)*(unsteady?.066:.024)+.012*idle):.003*idle;
   bones.hips.rotation.set(.025+effort*(zombie?.05:.025)+(zombie?.12:0),swing*(zombie?.055:.031)*effort,-swing*(zombie?.032:.009)*effort+off);
   bones.hips.position.copy(hipRest);
   // Stand tallest over the supporting leg; during running, the pelvis rises through toe-off.
   const walkBounce=-Math.cos((gaitPhase-.08)*Math.PI*4),runBounce=-Math.cos((gaitPhase-.13)*Math.PI*4);
   const lift=zombie?.021*walkBounce*(1-run)+.048*runBounce*run:.007*walkBounce*(1-run)+.011*runBounce*run;
   bones.hips.position.y+=(zombie?-.046:-.022)+effort*(-.014+lift)-.16*fall;
   bones.hips.position.x+=swing*(zombie?.018:.007)*effort+(zombie?.005:.001)*idle;
   // The feet stay planted. Shift the pelvis before leg IK, then let the upper
   // body snap back as the shoulder swells and recoil into the first stride.
   const mutation=zombie&&!boss&&!dead?state.mutation:0;
   let coil=0,burst=0,recoil=0,tremor=0;
   if(mutation>0&&mutation<1){
    const ramp=T.MathUtils.smoothstep;
    coil=ramp(mutation,.07,.32)-ramp(mutation,.40,.53);
    burst=ramp(mutation,.42,.55)-ramp(mutation,.56,.77);
    recoil=ramp(mutation,.63,.77)-ramp(mutation,.77,.99);
    tremor=(coil+.65*burst)*Math.sin(mutation*55+variation);
    bones.hips.position.y-=.15*coil+.066*recoil;
    bones.hips.position.z-=.096*coil+.04*recoil;
    bones.hips.position.x+=.028*(burst-coil);
   }
   if(limp&&travelling){
    const lp=(gaitPhase+(limp==='L'?0:.5))%1,load=lp<stance?Math.sin(Math.PI*lp/stance):0,sign=limp==='L'?1:-1;
    const k=load*(.6+.4*effort);bones.hips.position.y-=.07*k;bones.hips.rotation.z+=sign*.14*k;bones.hips.position.x+=sign*.03*k;
   }
   hipQInv.copy(bones.hips.quaternion).invert();
   // Lower the pelvis when a downhill footprint sits below the smooth body ramp.
   let drop=0;
   for(const side of ['L','R']){
    const f=feet[side],j=d.joints['thigh'+side],leg=legs[side],dx=f.position.x-x,dz=f.position.z-z;
    const shoeOffset=ankleTravel(f.pitch),heading=f.heading-yaw;
    const px=c*dx-s*dz+Math.sin(heading)*shoeOffset-j[0],pz=s*dx+c*dz+Math.cos(heading)*shoeOffset-j[2],reach=leg.a+leg.b-.003;
    const high=Math.sqrt(Math.max(0,reach*reach-px*px-pz*pz));
    const thighY=j[1]+bones.hips.position.y-hipRest.y;
    const support=f.swinging?1-smooth(clamp(f.wing/.34,0,1)):1;
    drop=Math.max(drop,(thighY-(f.position.y-y+ankleLift(f.pitch))-high)*support)
   }
   // Lower immediately for support, but release the compression smoothly after the load shifts.
   const difference=Math.max(Math.abs(feet.L.position.y-y),Math.abs(feet.R.position.y-y));
   const stairAllowance=Math.max(0,y-Math.min(feet.L.position.y,feet.R.position.y));
   const lower=clamp(drop,0,zombie?.155:.040+Math.min(.11,stairAllowance));
   if(zombie||difference>.04&&stairAllowance>.035)pelvisDrop=Math.max(lower,mix(pelvisDrop,lower,1-Math.exp(-dt*22)));
   else pelvisDrop=mix(pelvisDrop,lower,1-Math.exp(-dt*18));
   bones.hips.position.y-=pelvisDrop;
   const ground=surface(x,z);shadow.patch(0,0,ground-y+.018,-.015,.43,.55,.18*(1-.55*fall));
   for(const side of ['L','R']){
    const f=feet[side],dx=f.position.x-x,dz=f.position.z-z;
    const localX=c*dx-s*dz,localZ=s*dx+c*dz,under=surface(f.position.x,f.position.z),air=Math.max(0,f.position.y-under);
    shadow.patch(side==='L'?1:2,localX,under-y+.020,localZ+.044,.134+air*.12,.201+air*.12,.46*Math.exp(-air*9)*(1-fall)*(1-tuck));
    const heading=f.heading-yaw,advance=ankleTravel(f.pitch);
    target.set(localX+Math.sin(heading)*advance,f.position.y-y+ankleLift(f.pitch)+(fall?.045*fall:0),localZ+Math.cos(heading)*advance);
    target.sub(bones.hips.position).applyQuaternion(hipQInv);
    normalPole.set(side==='L'?.08:-.08,0,1).applyQuaternion(hipQInv);
    soleQ.setFromAxisAngle(up,heading).multiply(endQ.setFromAxisAngle(right,f.pitch));
    endQ.copy(hipQInv).multiply(soleQ);
    solve(legs[side],target,normalPole,endQ)
   }
   deviceKick=Math.max(clamp(Number(state.firing)||0,0,1),deviceKick*Math.exp(-dt*20));
   if(tauntTimer>=0){
    if(tauntClock){
     const elapsedVoice=tauntClock.currentTime-voiceStart;
     tauntTimer=Math.max(0,TAUNT_IN+elapsedVoice);
     const progress=elapsedVoice/tauntHold;
     setMouth(lipAmount(lipCues,progress));
    }else tauntTimer+=dt;
    if(tauntTimer<TAUNT_IN)tauntWeight=smooth(tauntTimer/TAUNT_IN);
    else if(tauntTimer<TAUNT_IN+tauntHold)tauntWeight=1;
    else if(tauntTimer<TAUNT_IN+tauntHold+TAUNT_OUT)tauntWeight=1-smooth((tauntTimer-TAUNT_IN-tauntHold)/TAUNT_OUT);
    else stopTaunt();
   }else tauntWeight=0;
   if(tauntWeight>0&&state.cameraPos){
    const cdx=state.cameraPos.x-x,cdz=state.cameraPos.z-z,cdy=state.cameraPos.y-(y+d.joints.head[1]),camDist=Math.hypot(cdx,cdz);
    if(camDist>.15){
     const localX=c*cdx-s*cdz;
     if(!tauntSign)tauntSign=localX>.12?1:-1;
     let relYaw=shortest(Math.atan2(cdx,cdz)-yaw);
     if(tauntSign<0&&relYaw>0)relYaw-=Math.PI*2;
     if(tauntSign>0&&relYaw<0)relYaw+=Math.PI*2;
     tauntYaw=tauntSign<0?clamp(relYaw,-2.95,-1.65):clamp(relYaw,1.65,2.95);
     tauntPitch=clamp(-Math.atan2(cdy,camDist),-.42,.32);
    }
   }
   Object.assign(upper,{x,y,z,yaw,swing,drive,idle,
    hurtSide:!zombie?(Number(state.hurtWave)||0)*(Number(state.hurtSide)||0):0,
    hurtFront:!zombie?(Number(state.hurtWave)||0)*(Number(state.hurtFront)||0):0});
   lastUpper=upper;
   reloadRig?.step(dt,state);
   if(weapon){
    if(state.aimTarget&&Number.isFinite(state.aimTarget.x+state.aimTarget.y+state.aimTarget.z))aimPoint.copy(state.aimTarget);
    else defaultAim(state,aimPoint);
    placeArms(aimPoint,deviceKick);
   }else{
    const high=clamp(Number.isFinite(state.impactHeight)?state.impactHeight:.62,0,1);
    const bend=flinch*(.13+.16*high);
    bones.spine.rotation.set(.014+.028*drive+(zombie?.10:0)-.16*fall+fallZ*bend,
     -swing*.101*effort+fallX*flinch*.12,(zombie?.046*idle:0)-fallX*bend,'YXZ');
    bones.neck.rotation.set(-.018+(zombie?.045:0)+fallZ*flinch*.10,0,(zombie?off*1.2:0)-fallX*flinch*.09,'YXZ');
    bones.head.rotation.set(-.024+.018*idle+(zombie?.043*Math.sin(elapsed*factor+variation):0)+fallZ*bend*.43,
     zombie?.077*Math.sin(elapsed*.83+variation):-.023*swing*effort,-off-fallX*bend*.45,'YXZ');
    applyHeadTaunt();
    // Overhead claw: the leading arm cocks high behind the head, then rips down
    // and across the target while the other hand grabs forward. Torso and head
    // load backwards, then throw their weight into the blow.
    const claw=zombie?clamp(Number(state.swing)||0,0,1)*(1-fall):0,lead=state.swingSide?'R':'L';
    let cock=0,slash=0;
    if(claw>0){
     if(claw<.46)cock=smooth(claw/.46);
     else if(claw<.62){const u=(claw-.46)/.16,e=u*u;cock=1-e;slash=e}
     else slash=1-smooth((claw-.62)/.38);
    }
    const rest=1-cock-slash,leadSign=lead==='L'?1:-1;
    for(const side of ['L','R']){
     const sign=side==='L'?1:-1,phase=Math.cos(walkPhase)*sign;
     const creep=zombie?(side==='L'?.42:.67)+.075*Math.sin(elapsed*factor+variation+sign):0;
     let ax=-creep+phase*effort*(zombie?.36:.68)+.30*fall,ay=sign*(zombie?.10:.02),az=sign*(.095+Math.abs(phase)*.045*effort+.16*fall);
     let fx=-.22-.57*drive+(zombie?-.20+.09*phase:0),hx=zombie?.18+.09*phase:.04;
     if(claw>0){
      if(side===lead){
       ax=ax*rest-2.95*cock-.08*slash;ay=ay*rest+sign*(.18*cock-.28*slash);az=az*rest+sign*(.48*cock-.22*slash);
       fx=fx*rest-1.7*cock-.1*slash;hx=hx*rest-.55*cock+.8*slash;
      }else{
       ax=ax*rest-1.5*cock-.62*slash;az=az*rest+sign*(.28*cock+.12*slash);
       fx=fx*rest-.28*cock-.95*slash;hx=hx*rest+.5*cock+.3*slash;
      }
     }
     if(state.charge>0){
      const up=smooth(state.charge);
      ax=mix(ax,-1.26,up);ay=mix(ay,-sign*.38,up);az=mix(az,sign*.23,up);
      fx=mix(fx,-.76,up);hx=mix(hx,.28,up);
     }
     bones['arm'+side].rotation.set(ax,ay,az);
     bones['fore'+side].rotation.set(fx,sign*.06,0);
     bones['hand'+side].rotation.set(hx,0,sign*.03);
    }
    if(coil||burst||recoil){
     const spine=bones.spine.rotation,head=bones.head.rotation;
     spine.x+=.48*coil-.49*burst+.22*recoil;
     spine.y+=.35*coil-.40*burst+.15*recoil;
     spine.z+=.20*coil-.18*burst+.038*tremor;
     bones.neck.rotation.x+=.15*coil-.16*burst;
     head.x+=.22*coil-.25*burst+.11*recoil;
     head.y-=.46*coil-.19*burst;
     head.z+=.09*tremor-.21*coil;
     bones.armR.rotation.x+=.35*coil-.82*burst-.24*recoil;
     bones.armR.rotation.z-=.28*coil+1.05*burst+.38*recoil+.046*tremor;
     bones.foreR.rotation.x-=.93*coil+.24*burst;
     bones.handR.rotation.x+=.45*coil-.49*burst+.16*tremor;
     bones.armL.rotation.x-=.66*coil+.19*burst+.36*recoil;
     bones.armL.rotation.z+=.18*coil+.69*burst;
     bones.foreL.rotation.x-=.43*coil;
    }
    if(claw>0){
     bones.spine.rotation.x+=-.24*cock+.52*slash;bones.spine.rotation.y+=leadSign*(.42*cock-.36*slash);
     bones.neck.rotation.x+=-.08*cock+.12*slash;bones.head.rotation.x+=-.14*cock+.2*slash;
    }
   }
   if(hair&&look.hair>=2){hair.rotation.x=.025*effort*Math.cos(walkPhase-.65);hair.rotation.z=-bones.head.rotation.z*.32}
   if(risingPose&&state.rise>=0&&state.rise<1)risePose(state.rise,ground*actorScale);
   if(rolling)rollPose(roll,Number.isFinite(state.rollYaw)?shortest(state.rollYaw-yaw):0,tuck,ground*actorScale);
   for(const [helper,driver] of blended){helper.quaternion.copy(identity).slerp(driver.quaternion,.5)}
   lastX=x;lastZ=z;lastYaw=yaw
  }
  // Ragdoll interface. Thirteen point masses sit on the joints of this skeleton (order fixed,
  // see ragdoll.js): pelvis, neck, head, shoulder/elbow/palm L, the same R, knee/ankle L, R.
  // ragdollPose() drives the skinned bones from those points: the trunk takes the frame of
  // pelvis, neck and shoulders, every limb bone swings from its parent toward the next node.
  const J=n=>v(...d.joints[n]);
  const palmOffset=side=>J('hand'+side).sub(J('fore'+side)).normalize().multiplyScalar(.075);
  const ragNodes=[['hips',v()],['neck',v()],['head',v(0,.06,.03)],['armL',v()],['foreL',v()],['handL',palmOffset('L')],
   ['armR',v()],['foreR',v()],['handR',palmOffset('R')],['shinL',v()],['footL',v()],['shinR',v()],['footR',v()]];
  const ragRest=new Float32Array(39);
  ragNodes.forEach(([name,off],i)=>{const p=J(name).add(off);ragRest[i*3]=p.x;ragRest[i*3+1]=p.y;ragRest[i*3+2]=p.z});
  const rn=ragNodes.map(()=>v()),rv=i=>rn[i].set(ragRest[i*3],ragRest[i*3+1],ragRest[i*3+2]);
  const rbx=v(),rby=v(),rbz=v(),rBasis=new T.Matrix4(),rCur=v(),rJoint=v(),rJoint2=v(),rTmpQ=new T.Quaternion();
  const qTorso=new T.Quaternion(),qUpper=new T.Quaternion(),qLower=new T.Quaternion(),qRoot=new T.Quaternion();
  function trunkFrame(pel,nek,sl,sr,out){
   rby.subVectors(nek,pel);if(rby.lengthSq()<1e-8)rby.set(0,1,0);rby.normalize();
   rbx.subVectors(sl,sr);rbx.addScaledVector(rby,-rbx.dot(rby));
   if(rbx.lengthSq()<1e-8){rbx.set(1,0,0).addScaledVector(rby,-rby.x);if(rbx.lengthSq()<1e-8)rbx.set(0,0,1)}
   rbx.normalize();rbz.crossVectors(rbx,rby);
   return out.setFromRotationMatrix(rBasis.makeBasis(rbx,rby,rbz));
  }
  for(let i=0;i<13;i++)rv(i);
  const restTrunkInv=trunkFrame(rn[0],rn[1],rn[3],rn[6],new T.Quaternion()).invert();
  // Rest directions (bone local == model space at rest) from each joint to its child node.
  const restAim={};
  for(const [bone,child] of [['neck',2],['armL',4],['foreL',5],['armR',7],['foreR',8],['thighL',9],['shinL',10],['thighR',11],['shinR',12]])
   restAim[bone]=rv(child).clone().sub(J(bone)).normalize();
  const restOffset=(a,b)=>J(b).sub(J(a));
  const ragOff={neck:restOffset('hips','neck'),armL:restOffset('hips','armL'),armR:restOffset('hips','armR'),thighL:restOffset('hips','thighL'),thighR:restOffset('hips','thighR'),
   foreL:restOffset('armL','foreL'),foreR:restOffset('armR','foreR'),shinL:restOffset('thighL','shinL'),shinR:restOffset('thighR','shinR')};
  let ragActive=false;const SIDES=['L','R'],never=()=>false;
  function aimBone(bone,parentQ,joint,target,outQ){
   rCur.subVectors(target,joint);const len=rCur.length();
   if(!(len>1e-5)){outQ.copy(parentQ).multiply(bone.quaternion);return}
   rCur.multiplyScalar(1/len).applyQuaternion(rTmpQ.copy(parentQ).invert());
   bone.quaternion.setFromUnitVectors(restAim[bone.name],rCur);
   outQ.copy(parentQ).multiply(bone.quaternion);
  }
  function ragdollCapture(out){
   root.updateWorldMatrix(true,true);
   for(let i=0;i<13;i++){
    const [name,off]=ragNodes[i];rCur.copy(off).applyMatrix4(bones[name].matrixWorld);
    out[i*3]=rCur.x;out[i*3+1]=rCur.y;out[i*3+2]=rCur.z;
   }
   return out;
  }
  function ragdollPose(P,floorY){
   if(damageLook?.cutCount)enemyRig?.update(elapsed,damageLook);
   if(!ragActive){
    ragActive=true;shapeHand('L',restHand);shapeHand('R',restHand);
    // A body lying flat reaches well past the walking bounds.
    for(const m of model.children)if(m.isSkinnedMesh){m.boundingSphere.center.set(0,0,0);m.boundingSphere.radius=2.05}
   }
   model.quaternion.identity();model.position.set(0,0,0);
   root.position.set(P[0],P[1],P[2]);qRoot.copy(root.quaternion).invert();
   for(let i=0;i<13;i++)rn[i].set(P[i*3]-P[0],P[i*3+1]-P[1],P[i*3+2]-P[2]).multiplyScalar(1/actorScale).applyQuaternion(qRoot);
   trunkFrame(rn[0],rn[1],rn[3],rn[6],qTorso).multiply(restTrunkInv);
   bones.hips.position.copy(rn[0]);bones.hips.quaternion.copy(qTorso);bones.spine.quaternion.identity();
   const gone=damageLook?.missing||never;
   if(!gone('head')){
    rJoint.copy(ragOff.neck).applyQuaternion(qTorso).add(rn[0]);
    aimBone(bones.neck,qTorso,rJoint,rn[2],qUpper);bones.head.quaternion.identity();
   }
   for(const side of SIDES){
    const o=side==='L'?0:3,k=side==='L'?0:2;
    if(!gone('arm'+side)){
     rJoint.copy(ragOff['arm'+side]).applyQuaternion(qTorso).add(rn[0]);
     aimBone(bones['arm'+side],qTorso,rJoint,rn[4+o],qUpper);
     rJoint2.copy(ragOff['fore'+side]).applyQuaternion(qUpper).add(rJoint);
     aimBone(bones['fore'+side],qUpper,rJoint2,rn[5+o],qLower);
     bones['hand'+side].quaternion.identity();
    }
    if(!gone('thigh'+side)){
     rJoint.copy(ragOff['thigh'+side]).applyQuaternion(qTorso).add(rn[0]);
     aimBone(bones['thigh'+side],qTorso,rJoint,rn[9+k],qUpper);
     rJoint2.copy(ragOff['shin'+side]).applyQuaternion(qUpper).add(rJoint);
     aimBone(bones['shin'+side],qUpper,rJoint2,rn[10+k],qLower);
     bones['foot'+side].quaternion.setFromAxisAngle(right,.35);
    }
   }
   for(const [helper,driver] of blended){helper.quaternion.copy(identity).slerp(driver.quaternion,.5)}
   if(hair&&look.hair>=2){hair.rotation.x=0;hair.rotation.z=0}
   // One soft blot under the trunk; the footprints go.
   const ground=Number.isFinite(floorY)?floorY-P[1]+.018:-.13;
   shadow.patch(0,(rn[0].x+rn[1].x)*.5,ground,(rn[0].z+rn[1].z)*.5,.46,.46,.17);
   shadow.patch(1,0,ground,0,.01,.01,0);shadow.patch(2,0,ground,0,.01,.01,0);
   contactsFresh=false;
  }
  function ragdollRelease(){
   if(!ragActive)return;ragActive=false;
   for(const m of model.children)if(m.isSkinnedMesh){m.boundingSphere.center.set(0,.82,0);m.boundingSphere.radius=1.52}
   for(const name of ['spine','neck','head','handL','handR','footL','footR'])bones[name].quaternion.identity();
   lastX=NaN;
  }
  const dispose=()=>{reloadRig?.dispose();root.removeFromParent();skeleton.dispose();shadow.dispose()};
  function voicePosition(out){
   bones.head.updateWorldMatrix(true,false);
   return out.setFromMatrixPosition(bones.head.matrixWorld)
  }
  const eyeOffset=v(0,d.eyes[0][1]-d.joints.head[1],d.eyes[0][2]-d.joints.head[2]);
  function eyePosition(out){
   bones.head.updateWorldMatrix(true,false);
   return out.copy(eyeOffset).applyMatrix4(bones.head.matrixWorld);
  }
  // Apply uniform scale after binding the shared skin in its rest pose.
  root.scale.setScalar(actorScale);
  update(0,{x:0,y:0,z:0,yaw:0,speed:0});
  const actor={root,archetypeId,eyeHeight:d.eyes[0][1]*actorScale,eyePosition,voicePosition,equip,cycleShot,update,pointAt,getMuzzleWorld,contactBody,dispose,playTaunt,finishTaunt,stopTaunt,ragdollCapture,ragdollPose,ragdollRelease,
   ragdollRest:actorScale===1?ragRest:ragRest.map(n=>n*actorScale),
   get ragdollActive(){return ragActive}};
  damageLook=window.ArcDamageLook?.attach(actor,zombie);
  if(enemyRig){
   const armR=bodyCapsules.find(c=>c.zone==='armR'),foreR=bodyCapsules.find(c=>c.zone==='foreR');
   let mutating=false;
   actor.setEliteProgress=t=>{
    if(boss)return;
    const growth=enemyRig.setEliteProgress(t,damageLook);
    if(mutating!==(t>0)){mutating=t>0;damageLook?.protectFace(mutating)}
    armR.r=mix(.056,.114,growth.upper)*actorScale;
    foreR.r=mix(.046,.082,growth.fore)*actorScale;
   };
   actor.setElite=on=>actor.setEliteProgress(on?1:0);
   actor.prepareRise=prepareRise;actor.beginRise=beginRise;
   actor.speak=enemyRig.speak;actor.stopSpeaking=enemyRig.stopSpeaking;
   actor.setBossPhase=phase=>{
    if(!boss?.phase2||phase!==2||actorScale===2.35)return;
    enemyRig.transform();
    const ratio=2.35/actorScale;
    actorScale=2.35;root.scale.setScalar(actorScale);
    actor.eyeHeight=d.eyes[0][1]*actorScale;
    for(const c of bodyCapsules)c.r*=ratio;
    for(let i=0;i<ragRest.length;i++)actor.ragdollRest[i]=ragRest[i]*actorScale;
    damageLook.usePhaseMaterials();
    for(const eye of bones.head.children)if(eye.material===portrait)eye.material=zombieMaterial('baal',true);
    lastX=NaN;contactsFresh=false;
   };
  }
  return actor;
 }
 window.ArcActors={create};
})();
