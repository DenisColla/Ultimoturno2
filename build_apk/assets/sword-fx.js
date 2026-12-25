/* Severed figures. Freeze the current world-space skin only on impact, then
 * split indexed triangles at the actual sweep plane. Neither half retains a
 * rig, damage uniforms or material that may be lent to another enemy. */
(function(host){
 'use strict';
 const T=host.THREE,clamp=T.MathUtils.clamp;
 const vec=()=>new T.Vector3();
 const capacity=12288,indexLimit=46080,sections=1000,budget=3;
 const surface=0,portrait=1,hair=2,solid=3,cut=4;
 const limbs=['armL','armR','thighL','thighR','head','handL','handR'];
 function upload(a,n){
  a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true;
 }
 function attribute(n,size){
  return new T.BufferAttribute(new Float32Array(n*size),size).setUsage(T.DynamicDrawUsage);
 }
 // One PBR draw per half, including the cut face. UV/normal interpolation
 // retains the actual costume, face and hair of the frozen actor.
 function skin(){
  const u={outfit:{value:null},faceMap:{value:null},hairMap:{value:null},heat:{value:0},scorch:{value:0}};
  const m=new T.MeshStandardMaterial({roughness:.79,side:T.DoubleSide});
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,u);
   shader.vertexShader='attribute vec4 layer;varying vec4 vLayer;varying vec2 vSkin;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nvLayer=layer;vSkin=uv;');
   shader.fragmentShader=`varying vec4 vLayer;varying vec2 vSkin;
    uniform sampler2D outfit,faceMap,hairMap;
    uniform float heat,scorch;
   `+shader.fragmentShader.replace('#include <map_fragment>',`
    float band=vLayer.w;
    vec3 surfaceColor=vLayer.rgb;
    if(band<.5)surfaceColor*=texture2D(outfit,vSkin).rgb;
    else if(band<1.5){
     vec4 face=texture2D(faceMap,vSkin);
     surfaceColor=mix(vec3(.16,.055,.022),face.rgb,face.a);
    }else if(band<2.5){
     vec4 strands=texture2D(hairMap,vSkin);
     if(strands.a<.2)discard;
     surfaceColor*=strands.rgb;
    }else if(band>3.5){
     // Fibres and fine vessels along the wet cross-section.
     vec2 q=vSkin;
     float f=sin(q.x*51.+sin(q.y*32.)*2.+cos(q.y*161.));
     float p=sin(317.*q.x-154.*q.y+f*2.);
     surfaceColor*=.77+.22*f+.15*p;
     surfaceColor+=vec3(.205,.028,.017)*smoothstep(.963,1.,p);
     totalEmissiveRadiance+=vec3(.042,.001,.001);
    }
    diffuseColor.rgb=surfaceColor*(1.-.52*scorch);
    totalEmissiveRadiance+=heat*vec3(.31,.045,.003)*(.45+surfaceColor.r);
   `).replace('#include <roughnessmap_fragment>',
    '#include <roughnessmap_fragment>\nif(band>3.5)roughnessFactor=.32;');
  };
  m.customProgramCacheKey=()=>'ut-section-v1';
  return {m,u};
 }
 function half(group,m,side){
  const g=new T.BufferGeometry();
  const p=attribute(capacity,3),n=attribute(capacity,3),uv=attribute(capacity,2),layer=attribute(capacity,4);
  const ix=new T.BufferAttribute(new Uint16Array(indexLimit),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',p);g.setAttribute('normal',n);
  g.setAttribute('uv',uv);g.setAttribute('layer',layer);g.setIndex(ix);g.setDrawRange(0,0);
  g.boundingSphere=new T.Sphere(vec(),1);
  const mesh=new T.Mesh(g,m);
  mesh.name=side===1?'Sezione superiore':'Sezione inferiore';
  mesh.visible=false;mesh.receiveShadow=true;group.add(mesh);
  return {mesh,side,p,n,uv,layer,ix,count:0,indices:0,rest:false,spin:vec(),v:vec(),
   source:new Int16Array(4096),bounds:new T.Box3(),floor:0,age:0,pooled:false,scale:1,
   // Charged flight: free tumble about flyAxis, section centroid and normal.
   charged:false,fly:0,flyRate:0,goal:0,settle:false,landed:false,drip:0,flyAxis:vec(),cut:vec(),cutN:vec(),
   // Delayed cut: turning speed the fall works up to, wait before it starts.
   ramp:0,wait:0};
 }
 function capture(){
  // Scratch shared by every impact. Each submesh is transformed once.
  const xyz=new Float32Array(4096*3),norm=new Float32Array(4096*3),dist=new Float32Array(4096);
  const removed=new Uint8Array(4096),normalMatrix=new T.Matrix3();
  const a=vec(),b=vec(),origin=vec(),plane=vec(),tan=vec(),bitan=vec();
  const high=new Uint16Array(4),low=new Uint16Array(4),pairs=new Uint16Array(sections);
  const edge0=new Uint16Array(sections),edge1=new Uint16Array(sections);
  const components=new Int32Array(2*sections),centers=new Float32Array(8*sections);
  const ends=new Map();
  let plus,minus,garment,parts,segments,overflow,points,material,tex,mask;
  function vertex(h,x,y,z,nx,ny,nz,u,v,r,g,b,kind){
   if(h.count>=capacity){overflow=true;return 0}
   const j=h.count++;
   h.p.setXYZ(j,x,y,z);h.n.setXYZ(j,nx,ny,nz);
   h.uv.setXY(j,u,v);h.layer.setXYZW(j,r,g,b,kind);
   return j;
  }
  function triangle(h,i,j,k){
   if(h.indices+3>indexLimit){overflow=true;return}
   const data=h.ix.array;
   data[h.indices++]=i;data[h.indices++]=j;data[h.indices++]=k;
  }
  function old(h,i){
   if(h.source[i]>=0)return h.source[i];
   const k=i*3,c=material.color;
   return h.source[i]=vertex(h,xyz[k],xyz[k+1],xyz[k+2],norm[k],norm[k+1],norm[k+2],
    tex?tex.getX(i):0,tex?tex.getY(i):0,c.r,c.g,c.b,mask);
  }
  function find(i){
   while(components[i]!==i){components[i]=components[components[i]];i=components[i]}
   return i;
  }
  // UV islands may duplicate an edge vertex. Weld section endpoints at
  // submillimetre resolution, keeping disjoint limbs as separate contours.
  function endpoint(j){
   const x=plus.p.getX(j),y=plus.p.getY(j),z=plus.p.getZ(j);
   const id=(Math.round(x*4000)*65536+Math.round(y*4000))*65536+Math.round(z*4000);
   let v=ends.get(id);
   if(v===undefined){
    v=points++;ends.set(id,v);components[v]=v;
    centers[4*v]=x;centers[4*v+1]=y;centers[4*v+2]=z;centers[4*v+3]=0;
   }
   return v;
  }
  function cross(i,j,nh,nl){
   const t=dist[i]/(dist[i]-dist[j]),s=1-t,k=i*3,l=j*3;
   const x=xyz[k]*s+xyz[l]*t,y=xyz[k+1]*s+xyz[l+1]*t,z=xyz[k+2]*s+xyz[l+2]*t;
   const nx=norm[k]*s+norm[l]*t,ny=norm[k+1]*s+norm[l+1]*t,nz=norm[k+2]*s+norm[l+2]*t;
   const u=tex?tex.getX(i)*s+tex.getX(j)*t:0,v=tex?tex.getY(i)*s+tex.getY(j)*t:0;
   high[nh]=vertex(plus,x,y,z,nx,ny,nz,u,v,.43,.015,.021,mask);
   low[nl]=vertex(minus,x,y,z,nx,ny,nz,u,v,.43,.015,.021,mask);
  }
  function polygon(i,j,k){
   if(removed[i]||removed[j]||removed[k])return;
   const pi=dist[i]>=0,pj=dist[j]>=0,pk=dist[k]>=0;
   if(pi===pj&&pi===pk){
    const h=pi?plus:minus;
    triangle(h,old(h,i),old(h,j),old(h,k));return;
   }
   let nh=0,nl=0;
   for(let q=0;q<3;q++){
    if(dist[i]>=0)high[nh++]=old(plus,i);else low[nl++]=old(minus,i);
    if((dist[i]>=0)!==(dist[j]>=0)){
     cross(i,j,nh,nl);
     if(segments<sections){
      if(segments%2===0)edge0[segments>>1]=high[nh];
      else edge1[segments>>1]=high[nh];
      segments++;
     }
     nh++;nl++;
    }
    const next=i;i=j;j=k;k=next;
   }
   triangle(plus,high[0],high[1],high[2]);triangle(minus,low[0],low[1],low[2]);
   if(nh===4)triangle(plus,high[0],high[2],high[3]);
   if(nl===4)triangle(minus,low[0],low[2],low[3]);
  }
  function cap(h,x,y,z,center){
   const side=-h.side,offset=side*(center ? .001 : .0007);
   const u=x*tan.x+y*tan.y+z*tan.z,v=x*bitan.x+y*bitan.y+z*bitan.z;
   return vertex(h,x+offset*plane.x,y+offset*plane.y,z+offset*plane.z,
    side*plane.x,side*plane.y,side*plane.z,u,v,center ? .72 : .29,center ? .025 : .007,.015,cut);
  }
  function seal(){
   if(!segments)return;
   ends.clear();points=0;
   for(let i=0;i<segments/2;i++){
    const a=endpoint(edge0[i]),b=endpoint(edge1[i]);
    pairs[i]=a;components[find(a)]=find(b);
   }
   for(let i=0;i<points;i++){
    const root=find(i),k=i*4;
    const c=root*4;
    if(root===i)continue;
    centers[c]+=centers[k];centers[c+1]+=centers[k+1];centers[c+2]+=centers[k+2];centers[c+3]++;
   }
   for(let i=0;i<segments/2;i++){
    const i0=edge0[i],i1=edge1[i];
    const c=find(pairs[i])*4,n=centers[c+3]+1;
    const x=centers[c]/n,y=centers[c+1]/n,z=centers[c+2]/n;
    a.fromBufferAttribute(plus.p,i0);a.x-=x;a.y-=y;a.z-=z;
    b.fromBufferAttribute(plus.p,i1);b.x-=x;b.y-=y;b.z-=z;
    const winding=a.cross(b).dot(plane);
    for(let s=0;s<2;s++){
     const h=s?minus:plus;
     const a0=cap(h,plus.p.getX(i0),plus.p.getY(i0),plus.p.getZ(i0),false);
     const a1=cap(h,plus.p.getX(i1),plus.p.getY(i1),plus.p.getZ(i1),false);
     const c0=cap(h,x,y,z,true);
     if(winding*h.side>0)triangle(h,c0,a1,a0);else triangle(h,c0,a0,a1);
    }
   }
  }
  // All shipped zombies bind in model coordinates. The skeleton palette
  // already contains each bone's world transform and inverse rest pose.
  function freeze(mesh){
   if(!mesh.isMesh||mesh.material?.isShaderMaterial||overflow)return;
   const g=mesh.geometry,attrs=g.attributes,pos=attrs.position,n=attrs.normal;
   if(!pos||!n||pos.count>dist.length)return;
   tex=attrs.uv;
   const rig=mesh.isSkinnedMesh?mesh.skeleton:null;
   const bones=rig?.boneMatrices,bind=attrs.skinIndex?.array,weights=attrs.skinWeight?.array;
   if(rig)rig.update();else normalMatrix.getNormalMatrix(mesh.matrixWorld);
   removed.fill(0,0,pos.count);
   if(rig&&parts?.cutCount){
    for(const name of limbs)if(parts.missing(name)){
     const {attribute,channel}=host.ArcDamageLook.partWeights(mesh,name);
     const data=attribute.array,stride=attribute.itemSize;
     for(let i=0;i<pos.count;i++)if(data[i*stride+channel]>132)removed[i]=1;
    }
   }
   for(let i=0;i<pos.count;i++){
    if(removed[i])continue;
    const j=i*3;
    if(rig){
     const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
     const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
     let X=0,Y=0,Z=0,Nx=0,Ny=0,Nz=0;
     for(let k=i*4;k<i*4+4;k++){
      const w=weights[k];if(!w)continue;
      const h=bind[k]*16,m=bones;
      X+=w*(x*m[h]+y*m[h+4]+z*m[h+8]+m[h+12]);
      Y+=w*(x*m[h+1]+y*m[h+5]+z*m[h+9]+m[h+13]);
      Z+=w*(x*m[h+2]+y*m[h+6]+z*m[h+10]+m[h+14]);
      Nx+=w*(nx*m[h]+ny*m[h+4]+nz*m[h+8]);
      Ny+=w*(nx*m[h+1]+ny*m[h+5]+nz*m[h+9]);
      Nz+=w*(nx*m[h+2]+ny*m[h+6]+nz*m[h+10]);
     }
     a.set(X,Y,Z);b.set(Nx,Ny,Nz).normalize();
    }else{
     a.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
     b.fromBufferAttribute(n,i).applyMatrix3(normalMatrix).normalize();
    }
    a.sub(origin);dist[i]=a.dot(plane);
    a.toArray(xyz,j);b.toArray(norm,j);
   }
   const index=g.index?.array,groups=Array.isArray(mesh.material)?g.groups:null;
   segments=0;
   for(let k=0;k<(groups?groups.length:1);k++){
    const group=groups?.[k];
    material=group?mesh.material[group.materialIndex]:mesh.material;
    if(!material?.color||!material.visible)continue;
    mask=solid;
    if(material.map){
     if(material.userData.isPortrait){mask=portrait;garment.faceMap.value=material.map}
     else if(rig){mask=surface;garment.outfit.value=material.map}
     else if(mesh.parent?.name==='head'){mask=hair;garment.hairMap.value=material.map}
    }
    plus.source.fill(-1,0,pos.count);minus.source.fill(-1,0,pos.count);
    const start=group?group.start:0,last=group?start+group.count:index?index.length:pos.count;
    for(let i=start;i<last;i+=3){
     if(index)polygon(index[i],index[i+1],index[i+2]);
     else polygon(i,i+1,i+2);
    }
   }
   seal();
  }
  return (pair,model,at,normal)=>{
   plus=pair.top;minus=pair.bottom;garment=pair.u;parts=model.damageLook;overflow=false;
   plus.count=minus.count=plus.indices=minus.indices=0;
   origin.copy(at);plane.copy(normal).normalize();
   tan.set(0,1,0);if(Math.abs(plane.y)>.9)tan.set(1,0,0);
   tan.cross(plane).normalize();bitan.crossVectors(plane,tan);
   model.root.updateWorldMatrix(true,true);
   model.root.traverseVisible(freeze);
   parts=garment=material=tex=null;
   return !overflow&&plus.indices>6&&minus.indices>6;
  };
 }
 // Draw many attached tongues of flame as one batch. The base follows the
 // tumbling body, but the plume always rises in world space.
 function fireBatch(group,slots){
  const count=slots*12+16,dim=64,noise=new Uint8Array(dim*dim*4);
  let seed=180721;
  for(let i=0;i<noise.length;i++){
   seed=1664525*seed+1013904223>>>0;noise[i]=seed>>>24;
  }
  const map=new T.DataTexture(noise,dim,dim);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3));
  g.setIndex([0,1,2,0,2,3]);g.instanceCount=0;
  const base=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
  const fuel=new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('base',base);g.setAttribute('fuel',fuel);
  const time={value:0};
  const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   uniforms:{clock:time,grain:{value:map}},
   vertexShader:`
    attribute vec4 base;attribute vec3 fuel;
    varying vec2 uvFire;varying float seed,fade;
    void main(){
     seed=fuel.x;
     fade=fuel.y;
     uvFire=vec2(position.x*2.,position.y);
     vec4 mv=modelViewMatrix*vec4(base.xyz,1.);
     mv.x+=position.x*fuel.z*base.w;
     mv.xyz+=viewMatrix[1].xyz*(position.y*base.w);
     gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`
    uniform sampler2D grain;uniform float clock;
    varying vec2 uvFire;varying float seed,fade;
    void main(){
     float y=uvFire.y,t=clock+seed*3.1;
     vec2 q=vec2(uvFire.x,y*2.7-t*2.9);
     vec2 low=texture2D(grain,q*.029+seed).rg-.5;
     float high=texture2D(grain,q*.086+low*.023-vec2(0.,t*.11)).b-.5;
     float x=abs(uvFire.x+(.10+.31*y)*sin(t*6.+4.*y)+low.x*.54);
     float root=smoothstep(.0,.29,y);
     float heat=1.-x-y*.95+low.y*.48+high*.26-(1.-root)*.36;
     float edge=abs(uvFire.x)+.55*(1.-root);
     float rim=(1.-smoothstep(.48,1.,edge))*smoothstep(0.,.19,y)*(1.-smoothstep(.74,1.,y));
     float flame=smoothstep(.03,.32,heat),smoke=.38*smoothstep(-.30,.16,heat)*smoothstep(.3,.86,y);
     float alpha=fade*rim*(flame*.85+smoke);
     if(alpha<.012)discard;
     vec3 c=mix(vec3(.067,.038,.033),vec3(2.8,.058,.001),flame);
     c=mix(c,vec3(4.,.68,.012),smoothstep(.28,.65,heat));
     c=mix(c,vec3(4.,2.,.24),smoothstep(.58,.93,heat));
     gl_FragColor=vec4(c,alpha);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`
  });
  const mesh=new T.Mesh(g,mat);
  mesh.name='Fiamme sui corpi';mesh.frustumCulled=false;mesh.visible=false;
  mesh.renderOrder=5;group.add(mesh);
  let n=0;
  function add(x,y,z,height,phase,amount,width){
   if(n>=count)return;
   base.setXYZW(n,x,y,z,height);
   fuel.setXYZ(n++,phase,amount,width);
  }
  function finish(dt){
   time.value=(time.value+dt)%1000;
   g.instanceCount=n;mesh.visible=n>0;
   if(n){upload(base,n);upload(fuel,n)}
   n=0;
  }
  return {add,finish,dispose(){g.dispose();mat.dispose();map.dispose()}};
 }
 function create(scene,world,fx){
  const group=new T.Group();
  group.name='Tagli · spada';scene.add(group);
  // 2.0: 10/8/6 pairs so the eagle fury (3 new cuts per frame at most)
  // does not recycle halves still in flight.
  const slots=host.UTQuality?.low?6:host.UTQuality?.medium?8:10;
  const flames=fireBatch(group,slots),slice=capture();
  const pool=Array.from({length:slots},(_,i)=>{
   const {m,u}=skin();
   return {id:i,top:half(group,m,1),bottom:half(group,m,-1),m,u,time:0,burn:0,charged:false,still:0,phase:0,slip:0,rate:0,pull:0,gush:0,beat:0,slide:vec()};
  });
  const targets=Array.from({length:4},()=>({e:null,id:-1,rig:null,age:0}));
  const face=vec(),swing=vec(),center=vec(),span=vec(),old=vec(),anchor=vec(),probe=vec();
  const axis=vec(),spin=new T.Quaternion(),down=vec().set(0,-1,0),roll=new T.Quaternion(),flow=vec(),up=vec().set(0,1,0);
  let cursor=0,disposed=false,revision=world.floorRevision;
  // New cuts per frame. Capturing a cut skins every vertex on the CPU, so a
  // crowd killed together falls back to ragdolls (see capacity()).
  let frameCuts=0;
  // The cut freezes a particular gait. A fixed quarter-turn can balance a
  // torso on one fingertip. Find the low-energy resting face of this pose
  // instead, favouring a low mass centre and a broad, shallow profile.
  // Search a bounded sample once per impact, never per simulation step.
  const samples=192,cloud=new Float32Array(samples*3);
  function landing(h,yaw){
   const p=h.p.array,stride=3*Math.ceil(h.count/samples);
   let size=0,cx=0,cy=0,cz=0;
   for(let j=0;j<h.count*3;j+=stride){
    cloud[size++]=p[j];cloud[size++]=p[j+1];cloud[size++]=p[j+2];
    cx+=p[j];cy+=p[j+1];cz+=p[j+2];
   }
   const norm=3/size;
   cx*=norm;cy*=norm;cz*=norm;
   const preferred=yaw+(h.side>0?Math.PI:0);
   let best=Infinity,az=preferred,t=0;
   for(let pass=0;pass<3;pass++){
    // Test 16 directions, then refine twice around the best one.
    const da=Math.PI/(8*3**pass),dy=.28/3**pass;
    const theta=az,bias=t;
    for(let i=pass?-1:-8;i<=(pass?1:7);i++){
     const a=theta+i*da,s=Math.sin(a),c=Math.cos(a);
     for(let j=-1;j<=1;j++){
      const y=bias+j*dy,r=Math.sqrt(1-y*y),x=s*r,z=c*r;
      let lo=Infinity,hi=-Infinity;
      for(let k=0;k<size;k+=3){
       const v=cloud[k]*x+cloud[k+1]*y+cloud[k+2]*z;
       lo=Math.min(lo,v);hi=Math.max(hi,v);
      }
      const score=(cx*x+cy*y+cz*z-lo)*.72+(hi-lo)*.48+
        h.scale*(Math.abs(y)*.045-.014*Math.cos(a-preferred));
      if(score<best){best=score;az=a;t=y}
     }
    }
   }
   h.spin.set(-Math.cos(az),0,Math.sin(az));
   h.target=Math.acos(t);
  }
  function launch(h,e,at,charged,impulse,tear){
   const {mesh,p,n,layer,uv,ix,count}=h;
   const box=h.bounds.makeEmpty();
   for(let i=0;i<count;i++)box.expandByPoint(probe.fromBufferAttribute(p,i));
   box.getCenter(center);box.getSize(span);
   for(let i=0;i<count;i++)p.setXYZ(i,p.getX(i)-center.x,p.getY(i)-center.y,p.getZ(i)-center.z);
   box.translate(probe.copy(center).negate());
   mesh.position.addVectors(center,at);mesh.quaternion.identity();
   mesh.geometry.boundingSphere.radius=.5*span.length();
   mesh.geometry.setDrawRange(0,h.indices);mesh.visible=true;
   upload(p,count);upload(n,count);upload(uv,count);upload(layer,count);upload(ix,h.indices);
   const scale=e.scale||1;
   h.floor=e.p.y;h.age=0;h.rest=h.pooled=false;h.scale=scale;h.shelf=null;
   h.v.copy(swing).multiplyScalar(.68).addScaledVector(face,h.side*.85);
   h.v.y=clamp(.65+h.v.y*.64,.22,1.35);
   // Torn open on two blades: the halves part to the sides of the section.
   if(tear)h.v.copy(face).multiplyScalar(h.side*(1.9+1.3*impulse)).setY(1.25+.5*h.side*face.y);
   h.ramp=h.wait=0;
   const yaw=e.yaw||0;
   landing(h,yaw);
   h.turn=clamp(swing.x*Math.cos(yaw)-swing.z*Math.sin(yaw),-1,1);
   h.tilt=0;h.speed=(h.side>0?3.2:3.85)/Math.sqrt(scale);
   h.charged=!!charged;h.fly=h.flyRate=h.goal=h.drip=0;h.settle=h.landed=false;
   section(h);
   if(h.charged)fling(h,yaw,impulse);
  }
  // Centroid of the cap in the recentred half; the cap faces -side*plane.
  function section(h){
   const l=h.layer.array,p=h.p.array;
   let n=0;h.cut.set(0,0,0);
   for(let i=0;i<h.count;i++)if(l[i*4+3]===cut){h.cut.x+=p[i*3];h.cut.y+=p[i*3+1];h.cut.z+=p[i*3+2];n++}
   if(n)h.cut.multiplyScalar(1/n);
   h.cutN.copy(face).multiplyScalar(-h.side);
  }
  // The delayed cut. The blade has passed and nothing moves: the body stands
  // for `still` seconds with a thread of blood along the seam, then the upper
  // part slides down the section, tips over the edge and falls; the legs
  // stay up a moment longer. A vertical section opens to the sides instead.
  function arm(pair,still){
   pair.still=still;pair.phase=still>0?1:0;
   if(!pair.phase)return;
   const s=pair.slide.copy(face).multiplyScalar(face.y).sub(up),slope=s.length();
   if(slope<.45){flow.copy(swing).addScaledVector(face,-swing.dot(face));flow.y=0;if(flow.lengthSq()>1e-6)s.addScaledVector(flow.normalize(),.45-slope)}
   s.addScaledVector(face,-s.dot(face)).normalize();
   pair.pull=clamp(9.81*(slope-.22),.85,5.5);pair.slip=pair.rate=0;pair.gush=.9;pair.beat=.12;
   pair.open=Math.abs(face.y)<.4;
   for(const h of [pair.top,pair.bottom]){h.v.set(0,0,0);h.ramp=h.side>0?3.4:3;h.speed=.25;h.turn*=.35}
  }
  function jet(h,count,speed,spread){
   flow.copy(h.cut).applyQuaternion(h.mesh.quaternion).add(h.mesh.position);
   axis.copy(h.cutN).applyQuaternion(h.mesh.quaternion);
   fx?.spray?.(flow,axis,count,speed,spread,h.floor);
  }
  function standing(pair,dt){
   const {top,bottom}=pair;
   pair.beat-=dt;
   if(pair.phase===1){
    if(pair.beat<=0){pair.beat=.16;flow.copy(top.cut).add(top.mesh.position);fx?.spray?.(flow,pair.slide,2,.7,.5,top.floor)}
    if(pair.time>=pair.still)pair.phase=2;
    return;
   }
   pair.rate+=pair.pull*dt;
   const step=pair.open?0:pair.rate*dt;
   pair.slip+=pair.open?.5*pair.rate*dt:step;
   top.mesh.position.addScaledVector(pair.slide,step);
   if(pair.open){
    axis.copy(top.cutN).setY(0).normalize();
    top.mesh.position.addScaledVector(axis,-.35*pair.rate*dt);bottom.mesh.position.addScaledVector(axis,.35*pair.rate*dt);
   }
   if(pair.beat<=0){pair.beat=.05;jet(top,3,1.1,.5);jet(bottom,4,1.5,.5)}
   if(pair.slip<(pair.open?.05:.17)*top.scale)return;
   pair.phase=3;bottom.wait=pair.open?.05:.34;
   if(pair.open)for(const h of [top,bottom])h.v.copy(h.cutN).setY(0).normalize().multiplyScalar(-.75);
   else top.v.copy(pair.slide).multiplyScalar(pair.rate);
   jet(bottom,20,3.2,.34);jet(top,8,1.8,.5);
   fx?.pool?.(bottom.mesh.position.x,bottom.floor,bottom.mesh.position.z,.86*bottom.scale,5);bottom.pooled=true;
  }
  // Charged stroke: the halves part along the cut plane in opposite
  // directions, 7-13 m/s horizontally and 3-6 m/s up, tumbling hard, and
  // bleed from the section while airborne.
  function fling(h,yaw,impulse){
   axis.copy(swing).addScaledVector(face,-swing.dot(face));axis.y=0;
   if(axis.lengthSq()<1e-4)axis.set(face.z,0,-face.x);
   if(axis.lengthSq()<1e-4)axis.set(Math.cos(yaw),0,-Math.sin(yaw));
   axis.normalize();
   const speed=clamp((7+6*impulse)*(h.side>0?1:.9+.1*impulse),7,13);
   h.v.set(axis.x*h.side*speed+face.x*h.side*1.2,0,axis.z*h.side*speed+face.z*h.side*1.2);
   const flat=Math.hypot(h.v.x,h.v.z)||1;
   h.v.x*=speed/flat;h.v.z*=speed/flat;
   h.v.y=h.side>0?3.2+2.8*impulse:3+2.2*impulse;
   h.flyAxis.set(h.v.z,0,-h.v.x).normalize();
   h.flyRate=(9+6*impulse)*(h.side>0?1:.8)/Math.sqrt(h.scale);
   h.speed*=2.2;h.turn*=2;
  }
  function ignite(e){
   let target=null;
   for(const f of targets){
    if(f.e===e){target=f;break}
    if(!target||!f.e||f.age>target.age)target=f;
   }
   target.e=e;target.id=e.id;target.rig=e.model;target.age=0;
  }
  /* opts (optional): charged (halves fly apart), impulse 0..1 (strength of
   * the charged launch, default .6), still (seconds the cut body stays up,
   * see arm()), tear (the halves part to the sides), force (skip the per-frame budget, for
   * cuts already authorised by the host). Calls that pass opts are refused
   * once capacity() is 0 so combat can ragdoll the body instead; calls
   * without opts keep the old unbudgeted behaviour but still count. */
  function hit(e,at,normal,direction,flaming,killed,opts){
   if(disposed||!e?.model?.root||!e.p||!at||!normal||!direction)return false;
   if(!Number.isFinite(at.x+at.y+at.z+normal.x+normal.y+normal.z+direction.x+direction.y+direction.z))return false;
   if(flaming)fx?.light?.(at,2.4,0xff6826,2.5,9);
   if(!killed){if(flaming)ignite(e);return false}
   if(opts&&!opts.force&&frameCuts>=budget){if(flaming)ignite(e);return false}
   face.copy(normal).normalize();swing.copy(direction).normalize();
   if(!face.lengthSq())return false;
   const pair=pool[cursor];
   pair.top.mesh.visible=pair.bottom.mesh.visible=false;
   pair.u.faceMap.value=pair.u.hairMap.value=pair.u.outfit.value=null;
   frameCuts++;
   if(!slice(pair,e.model,at,face)){
    if(flaming)ignite(e);
    return false;
   }
   cursor=(cursor+1)%slots;
   pair.time=0;pair.burn=flaming?4.3:0;
   for(const f of targets)if(f.e===e){
    if(f.rig===e.model&&f.id===e.id)pair.burn=Math.max(pair.burn,3.9-f.age);
    f.e=f.rig=null;
   }
   pair.u.heat.value=Math.min(1,pair.burn);pair.u.scorch.value=0;
   // impulse 0..1; values above 1 are percentages (the network CUT uses 0..100).
   const raw=Number.isFinite(opts?.impulse)?opts.impulse:.6;
   const still=opts?.still>0&&!flaming?opts.still:0;
   const charged=!!opts?.charged&&!still&&!opts.tear,impulse=clamp(raw>1?raw/100:raw,0,1);
   pair.charged=charged;
   launch(pair.top,e,at,charged,impulse,!!opts?.tear);launch(pair.bottom,e,at,charged,impulse,!!opts?.tear);
   arm(pair,still);
   return true;
  }
  // New cuts still allowed this frame (0..3).
  function room(){
   return disposed?0:Math.max(0,budget-frameCuts);
  }
  // Support function of the frozen geometry in the world-down direction.
  // Use a sparse hull while moving; settle against all vertices at rest.
  function lowest(h,exact){
   const q=h.mesh.quaternion,p=h.p.array;
   const x=2*(q.x*q.y+q.w*q.z),y=1-2*(q.x*q.x+q.z*q.z),z=2*(q.y*q.z-q.x*q.w);
   const stride=exact?3:33;
   let low=Infinity;
   for(let i=0;i<h.count*3;i+=stride)low=Math.min(low,x*p[i]+y*p[i+1]+z*p[i+2]);
   return low;
  }
  function tumble(h,dt,changed){
   const {mesh,v}=h;
   const pos=mesh.position;
   if(h.rest){
    const lost=h.shelf&&(h.shelf.destroyed||h.shelf.broken||h.shelf.prop?.destroyed);
    if(!lost&&(!changed||!world.bloodFloor||world.bloodFloor(pos.x,pos.z,h.floor)>=h.floor-.025))return;
    h.rest=false;h.age=0;v.set(0,0,0);
   }
   if(h.charged){flight(h,dt);return}
   if(h.wait>0){h.wait-=dt;return}
   if(h.ramp)h.speed=Math.min(h.ramp,h.speed+(h.side>0?7:4.2)*dt);
   old.copy(pos);
   const bottom=old.y+lowest(h,false);
   h.age+=dt;
   v.y-=9.81*dt;pos.addScaledVector(v,dt);
   const tilt=Math.min(h.target-h.tilt,h.speed*dt);
   h.tilt+=tilt;
   spin.setFromAxisAngle(h.spin,h.tilt);
   mesh.quaternion.setFromAxisAngle(axis.set(0,1,0),h.turn*Math.min(.55,h.age)).multiply(spin);
   if(world.pushOut?.(pos,old,.14*h.scale,h.floor)){v.x*=-.23;v.z*=-.23}
   let floor=world.bloodFloor?world.bloodFloor(pos.x,pos.z,bottom):
    world.footHeight?.(pos.x,pos.z,h.floor)??world.support?.(pos.x,pos.z,h.floor)??h.floor;
   const low=lowest(h,false);
   h.shelf=null;
   if(world.bloodProbe&&v.y<=0){
    probe.set(pos.x,bottom+.04,pos.z);
    const reach=probe.y-pos.y-low+.008;
    if(reach>0){
     // A probe that starts inside a wall or door has near-zero distance.
     // Only an upward-facing surface can actually support a falling piece.
     const support=world.bloodProbe(probe,down,reach);
     if(support?.normal.y>.7&&support.point.y>floor){
      floor=support.point.y;h.shelf=support.solid;
     }
    }
   }
   if(Number.isFinite(floor))h.floor=floor;
   if(pos.y+low<=floor+.004){
    const bounce=-v.y*.18;
    pos.y=floor-low+.004;
    if(v.y<0){v.y=bounce;v.x*=.54;v.z*=.54}
    if(h.tilt>=h.target&&h.age>.55&&bounce<.16&&Math.hypot(v.x,v.z)<.25){
     h.rest=true;pos.y=floor-lowest(h,true)+.004;
     if(!h.pooled&&h.count>560){
      fx?.pool?.(pos.x,floor,pos.z,.39*h.scale,5);h.pooled=true;
     }
    }
   }
   if(pos.y< -6||h.age>6)mesh.visible=false;
  }
  // Floor under a moving half; shelves count only when facing up.
  function ground(h,pos,bottom,low){
   let floor=world.bloodFloor?world.bloodFloor(pos.x,pos.z,bottom):
    world.footHeight?.(pos.x,pos.z,h.floor)??world.support?.(pos.x,pos.z,h.floor)??h.floor;
   h.shelf=null;
   if(world.bloodProbe&&h.v.y<=0){
    probe.set(pos.x,bottom+.04,pos.z);
    const reach=probe.y-pos.y-low+.008;
    if(reach>0){
     const support=world.bloodProbe(probe,down,reach);
     if(support?.normal.y>.7&&support.point.y>floor){floor=support.point.y;h.shelf=support.solid}
    }
   }
   return floor;
  }
  // Ballistic flight of a charged half. The free tumble finishes on a whole
  // turn after touchdown, so the half still rests on the face landing()
  // chose; contact costs speed, then it slides to a stop.
  function flight(h,dt){
   const {mesh,v}=h,pos=mesh.position;
   old.copy(pos);
   const bottom=old.y+lowest(h,false);
   h.age+=dt;
   v.y-=9.81*dt;pos.addScaledVector(v,dt);
   h.tilt+=Math.min(h.target-h.tilt,h.speed*dt);
   if(h.settle){
    h.fly+=Math.min(h.goal-h.fly,Math.max(3.5,h.flyRate)*dt);
    h.flyRate*=Math.exp(-2.5*dt);
   }else h.fly+=h.flyRate*dt;
   spin.setFromAxisAngle(h.spin,h.tilt);
   mesh.quaternion.setFromAxisAngle(axis.set(0,1,0),h.turn*Math.min(.55,h.age)).multiply(spin)
    .premultiply(roll.setFromAxisAngle(h.flyAxis,h.fly));
   flow.copy(pos);
   if(world.pushOut?.(pos,old,.14*h.scale,h.floor)){
    // Reflect off the wall normal implied by the push, losing most energy.
    axis.set(pos.x-flow.x,0,pos.z-flow.z);
    const fast=Math.hypot(v.x,v.z)>3;
    if(axis.lengthSq()>1e-10){
     axis.normalize();
     const into=v.x*axis.x+v.z*axis.z;
     if(into<0){v.x-=1.35*into*axis.x;v.z-=1.35*into*axis.z}
     v.x*=.7;v.z*=.7;
     if(fast)fx?.spray?.(pos,axis,10,2.4,.5,h.floor);
    }else{v.x*=-.3;v.z*=-.3}
    h.flyRate*=.6;
   }
   const low=lowest(h,false),floor=ground(h,pos,bottom,low);
   if(Number.isFinite(floor))h.floor=floor;
   if(pos.y+low<=floor+.004){
    pos.y=floor-low+.004;
    if(v.y<0){
     const impact=-v.y;
     if(!h.landed){
      h.landed=h.settle=true;h.goal=Math.ceil(h.fly/(2*Math.PI)-1e-9)*2*Math.PI;
      flow.copy(h.cut).applyQuaternion(mesh.quaternion).add(pos);
      fx?.gore?.(flow,up,.7,floor);
     }
     v.y=impact>1.2?impact*.22:0;
     if(impact>1.2){v.x*=.62;v.z*=.62}
    }
    // Sliding friction, about 0.75 g.
    const speed=Math.hypot(v.x,v.z);
    if(speed>0){const k=Math.min(speed,7.5*dt)/speed;v.x-=v.x*k;v.z-=v.z*k}
    if(h.tilt>=h.target&&h.fly>=h.goal&&h.age>.55&&v.y<.16&&Math.hypot(v.x,v.z)<.25){
     h.rest=true;v.set(0,0,0);pos.y=floor-lowest(h,true)+.004;
     if(!h.pooled&&h.count>560){fx?.pool?.(pos.x,floor,pos.z,.39*h.scale,5);h.pooled=true}
    }
   }
   // A trail of drops from the open section while it is still flying.
   h.drip-=dt;
   if(!h.landed&&h.drip<=0&&h.age<1.8){
    h.drip=.045;
    flow.copy(h.cut).applyQuaternion(mesh.quaternion).add(pos);
    axis.copy(h.cutN).applyQuaternion(mesh.quaternion);
    fx?.spray?.(flow,axis,3,1.8,.35,h.floor);
   }
   if(pos.y< -6||h.age>9)mesh.visible=false;
  }
  function plume(h,amount,seed){
   const {mesh,bounds,scale}=h;
   const n=host.UTQuality?.low?3:host.UTQuality?.medium?4:6;
   bounds.getSize(span);
   for(let i=0;i<n;i++){
    const t=i/(n-1)-.5,phase=seed+i*.357;
    anchor.set(.27*span.x*Math.cos(phase*13.),.77*t*span.y,.22*span.z*Math.sin(phase*17.));
    anchor.applyQuaternion(mesh.quaternion).add(mesh.position);
    const height=scale*(.48+.34*(1-Math.abs(t)*2))*(.96+.12*Math.sin(phase*37.));
    flames.add(anchor.x,anchor.y-.08*scale,anchor.z,height,phase,amount,.58);
   }
  }
  function update(dt){
   frameCuts=0;
   if(disposed||!(dt>0)||!Number.isFinite(dt))return;
   const changed=revision!==world.floorRevision;revision=world.floorRevision;
   for(const pair of pool){
    const {top,bottom}=pair;
    if(!(top.mesh.visible||bottom.mesh.visible))continue;
    pair.time+=dt;
    // Fast charged halves take finer steps so walls are not tunnelled.
    const fine=pair.charged&&!(top.rest&&bottom.rest);
    const steps=fine?Math.min(16,Math.ceil(dt*120)):Math.min(8,Math.ceil(dt*60));
    const step=fine?Math.min(1/90,dt/steps):Math.min(.025,dt/steps);
    // The open section keeps pumping while the legs are still up.
    if(pair.phase===3&&pair.gush>0&&(pair.gush-=dt,pair.beat-=dt)<=0){pair.beat=.055;jet(bottom,1+Math.round(7*pair.gush),1.2+2.6*pair.gush,.2)}
    for(let i=0;i<steps;i++){
     if(pair.phase===1||pair.phase===2){standing(pair,step);continue}
     if(top.mesh.visible)tumble(top,step,changed);
     if(bottom.mesh.visible)tumble(bottom,step,changed);
    }
   if(!pair.burn)continue;
   const amount=clamp((pair.burn-pair.time)/1.35,0,1);
    pair.u.scorch.value=clamp(pair.time*.46,0,1);
    pair.u.heat.value=amount*(.84+.16*Math.sin(23*pair.time));
   if(!amount){pair.burn=0;continue}
    if(top.mesh.visible)plume(top,amount,pair.id+.24);
    if(bottom.mesh.visible)plume(bottom,amount,pair.id+.78);
   }
   for(const f of targets){
    const e=f.e;if(!e)continue;
    f.age+=dt;
    if(f.age>=3.9||f.id!==e.id||e.model!==f.rig||e.gibbed||!f.rig.root.visible){
     f.e=f.rig=null;continue;
    }
    const size=e.scale||1,fade=clamp((3.9-f.age)/1.1,0,1);
    const sn=Math.sin(e.yaw||0),cs=Math.cos(e.yaw||0);
    for(let i=0;i<4;i++){
     const x=(i/3-.5)*size*.47,z=(i%2 ? .16 : -.12)*size;
     const y=e.hp>0?size*(.32+.25*i):.08;
     flames.add(e.p.x+cs*x+sn*z,e.p.y+y,e.p.z+cs*z-sn*x,.85*size,i*.15,fade,.65);
    }
   }
   flames.finish(dt);
  }
  // Thrown blades of the ninja fan: one InstancedMesh of 16 built here, fed
  // from the pure pool of UTSwordMoves (sync once per frame, no allocation).
  const kunaiMesh=(()=>{
   const g=new T.BufferGeometry(),L=.28,W=.026,H=.006;
   // Diamond blade with a short wrapped grip and ring, tip along +Z.
   const p=[0,0,L*.62, W,0,0, 0,H,0, -W,0,0, 0,-H,0, 0,0,-L*.18, .008,0,-L*.38, -.008,0,-L*.38];
   const idx=[0,1,2, 0,2,3, 0,3,4, 0,4,1, 5,2,1, 5,3,2, 5,4,3, 5,1,4, 5,6,7, 5,7,6];
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
   const m=new T.MeshStandardMaterial({color:0xb9c4cc,metalness:.8,roughness:.3,emissive:0x1b2026,side:T.DoubleSide});
   const mesh=new T.InstancedMesh(g,m,16);
   mesh.name='Lame lanciate';mesh.count=0;mesh.frustumCulled=false;mesh.visible=false;group.add(mesh);
   return mesh;
  })();
  const kM=new T.Matrix4(),kQ=new T.Quaternion(),kP=vec(),kS=vec().set(1,1,1),kE=new T.Euler();
  const kunaiSpin=new Float64Array(1); // typed slot: no boxed double per frame
  const kunai={mesh:kunaiMesh,capacity:16,sync(pool,dt=1/60){
   if(disposed||!pool)return 0;
   let n=0;
   kunaiSpin[0]=(kunaiSpin[0]+(dt>0&&dt<1?dt:0)*28)%(Math.PI*2);
   for(let i=0;i<pool.n&&n<16;i++){
    if(!pool.alive[i])continue;
    kP.set(pool.x[i],pool.y[i],pool.z[i]);
    kE.set(0,Math.atan2(pool.vx[i],pool.vz[i]),kunaiSpin[0]+i,'YXZ');kQ.setFromEuler(kE);
    kunaiMesh.setMatrixAt(n++,kM.compose(kP,kQ,kS));
   }
   kunaiMesh.count=n;kunaiMesh.visible=n>0;
   if(n)kunaiMesh.instanceMatrix.needsUpdate=true;
   return n;
  }};
  function dispose(){
   if(disposed)return;disposed=true;
   kunaiMesh.geometry.dispose();kunaiMesh.material.dispose();kunaiMesh.dispose?.();
   for(const pair of pool){
    pair.top.mesh.geometry.dispose();pair.bottom.mesh.geometry.dispose();pair.m.dispose();
    pair.u.faceMap.value=pair.u.hairMap.value=pair.u.outfit.value=null;
   }
   for(const f of targets)f.e=f.rig=null;
   flames.dispose();group.removeFromParent();group.clear();
  }
  return {hit,update,dispose,capacity:room,budget,kunai,slots};
 }
 host.UTSwordFX={create,budget};
})(typeof window==='undefined'?globalThis:window);
