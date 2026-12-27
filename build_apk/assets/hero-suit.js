/* Photographic figures of Edo, Salo, Aaron and Skanderbeg: one skinned mesh
 * each on the shared skeleton (hero-<id>-data.js, actor-media/hero-<id>-*.webp),
 * cloth that creases with the joints, wardrobe colours, a jaw that opens for
 * the lines, and the Kevlar vest worn in play. See docs/PERSONAGGI.md. */
(function(host){
 'use strict';
 const IDS=Object.freeze({edo:'edo',salo:'salo',aaron:'aaron',skanderbeg:'skan'});
 const data=id=>host.UT_HERO_MESH?.[IDS[id]]||null;
 const has=id=>!!data(id);
 function bytes(text){
  const s=atob(text),b=new Uint8Array(s.length);
  for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);
  return b.buffer;
 }
 const JAW_DROP=.017,JAW_BACK=.004;
 /* Upright trunk. The photographed volumes rest with the seat pushed back and
  * the belly forward; standing people carry a nearly straight back. Rows, from
  * the thigh up: height, back and front as sculpted, back and front wanted,
  * width. Between rows everything runs smoothly and the arms stay out of it. */
 const UPRIGHT=Object.freeze({
  edo:[[.60,-.08,.12,-.08,.12,1],[.80,-.091,.124,-.092,.126,.84],[.92,-.110,.122,-.102,.132,.80],[1.02,-.148,.124,-.112,.142,.77],[1.10,-.160,.148,-.116,.150,.78],[1.20,-.117,.219,-.114,.164,.85],[1.32,-.107,.215,-.122,.170,1.0],[1.42,-.109,.210,-.128,.172,1],[1.52,-.098,.180,-.106,.158,1],[1.58,-.08,.14,-.08,.14,1]],
  salo:[[.55,-.09,.10,-.09,.10,1],[.75,-.095,.105,-.095,.110,.90],[.90,-.129,.136,-.110,.146,.84],[1.0,-.118,.189,-.112,.178,.82],[1.10,-.105,.227,-.112,.194,.96],[1.22,-.108,.207,-.118,.184,1.01],[1.32,-.100,.200,-.110,.178,1],[1.42,-.06,.15,-.06,.15,1]],
  aaron:[[.60,-.07,.10,-.07,.10,1],[.80,-.076,.111,-.080,.112,.88],[.95,-.099,.111,-.092,.120,.82],[1.05,-.135,.122,-.102,.132,.82],[1.12,-.133,.184,-.104,.144,.83],[1.22,-.099,.195,-.104,.152,.86],[1.35,-.100,.191,-.114,.158,1.02],[1.45,-.108,.177,-.116,.156,1],[1.54,-.12,.17,-.12,.168,1],[1.60,-.1,.1,-.1,.1,1]]});
 function straighten(out,normal,joints,weights,rows,arms){
  // back→back', front→front': one stretch and one shift of the depth at each height.
  const at=(y,o)=>{
   let k=1;while(k<rows.length-1&&rows[k][0]<y)k++;
   const a=rows[k-1],b=rows[k],t=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0]))),u=t*t*(3-2*t),v=i=>a[i]+(b[i]-a[i])*u;
   o[0]=(v(4)-v(3))/(v(2)-v(1));o[1]=v(3)-o[0]*v(1);o[2]=v(5);return o;
  };
  const m=[1,0,1],up=[1,0,1],lo=[1,0,1],low=rows[0][0],high=rows[rows.length-1][0];
  for(let i=0;i<out.length/3;i++){
   const y=out[i*3+1];if(y<=low||y>=high)continue;
   let arm=0;for(let k=0;k<4;k++)if(arms[joints[i*4+k]])arm+=weights[i*4+k];
   const w=1-Math.min(1,arm/255);if(w<=0)continue;
   at(y,m);at(y+.02,up);at(y-.02,lo);
   const x=out[i*3],z=out[i*3+2],sz=1+(m[0]-1)*w,sx=1+(m[2]-1)*w,slope=w*((up[0]-lo[0])*z+up[1]-lo[1])/.04;
   out[i*3]=x*sx;out[i*3+2]=z*sz+m[1]*w;
   const nx=normal[i*3]/sx,nz=normal[i*3+2]/sz,ny=normal[i*3+1]-slope*nz,l=127/(Math.hypot(nx,ny,nz)||1);
   normal[i*3]=Math.round(nx*l);normal[i*3+1]=Math.round(ny*l);normal[i*3+2]=Math.round(nz*l);
  }
 }
 /* The photographed shirt followed the arms as far as the backbone: with the
  * gun up, the whole back bent and swelled at the shoulder blades. The arm now
  * owns the cloth only from the shoulder joint outwards; the rest is chest. */
 function freeBack(out,joints,weights,keys,joint){
  const spine=keys.indexOf('spine'),arms=keys.map(k=>/^(arm|fore)[LR]/.test(k)),reach=Math.abs(joint.armL[0]),pit=joint.armL[1]-.13;
  const soft=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)};
  for(let i=0;i<out.length/3;i++){
   const high=soft((out[i*3+1]-pit+.05)/.08);if(!high)continue;
   const keep=1-high*(1-soft((Math.abs(out[i*3])/reach-.46)/.50));if(keep>=1)continue;
   let moved=0,to=-1,weak=0;
   for(let k=0;k<4;k++){
    const q=i*4+k;if(arms[joints[q]]){const w=Math.round(weights[q]*keep);moved+=weights[q]-w;weights[q]=w}
    if(joints[q]===spine)to=q;
   }
   if(!moved)continue;
   if(to<0){for(let k=1;k<4;k++)if(weights[i*4+k]<weights[i*4+weak])weak=k;to=i*4+weak;moved+=weights[to];joints[to]=spine;weights[to]=0}
   weights[to]+=moved;
  }
 }
 function figure(T,d,id,keys,joint){
  const g=new T.BufferGeometry(),pos=new Int16Array(bytes(d.pos)),out=new Float32Array(pos.length);
  for(let i=0;i<pos.length;i++)out[i]=pos[i]*1e-4;
  const normal=new Int8Array(bytes(d.n)),rows=UPRIGHT[id],joints=new Uint8Array(bytes(d.joints)),weights=new Uint8Array(bytes(d.weights));
  if(rows)straighten(out,normal,joints,weights,rows,keys.map(k=>/^(arm|fore|hand|f)[LR]/.test(k)));
  freeBack(out,joints,weights,keys,joint);
  g.setAttribute('position',new T.BufferAttribute(out,3));
  g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
  g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(bytes(d.uv)),2,true));
  g.setAttribute('skinIndex',new T.BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true));
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(d.idx)),1));
  // The lower lip has vertices of its own: the mouth is a real opening.
  const jaw=new Uint8Array(bytes(d.jaw)),open=new Float32Array(pos.length);
  for(let i=0;i<jaw.length;i++){const w=jaw[i]/255;open[i*3+1]=-JAW_DROP*w;open[i*3+2]=-JAW_BACK*w}
  g.morphTargetsRelative=true;g.morphAttributes.position=[new T.BufferAttribute(open,3)];
  return g;
 }
 // Hands and fingers of the shared body: the only part of it still drawn.
 function hands(T,source,skeleton){
  const g=new T.BufferGeometry(),at=source.attributes,index=source.index,keep=[];
  for(const name of ['position','normal','uv','skinIndex','skinWeight'])if(at[name])g.setAttribute(name,at[name]);
  g.morphAttributes=source.morphAttributes;g.morphTargetsRelative=source.morphTargetsRelative;
  const hand=skeleton.bones.map(b=>/^(hand[LR]|f[LR]\d\d)$/.test(b.name));
  const inside=v=>{let w=0;for(let k=0;k<4;k++)if(hand[at.skinIndex.getComponent(v,k)])w+=at.skinWeight.getComponent(v,k);return w>.30};
  for(let i=0;i<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
   if(inside(a)&&inside(b)&&inside(c))keep.push(a,b,c);
  }
  g.setIndex(keep);
  // The cut ring of the forearm goes in under the photographed wrist.
  const p=at.position.clone(),n=at.normal;
  for(const v of new Set(keep)){
   let w=0;for(let k=0;k<4;k++)if(hand[at.skinIndex.getComponent(v,k)])w+=at.skinWeight.getComponent(v,k);
   const d=.011*Math.max(0,Math.min(1,(.97-w)/.5));if(d)p.setXYZ(v,p.getX(v)-n.getX(v)*d,p.getY(v)-n.getY(v)*d,p.getZ(v)-n.getZ(v)*d);
  }
  g.setAttribute('position',p);return g;
 }
 const textures=new Map();
 function photo(T,file,colour){
  let t=textures.get(file);if(t)return t;
  t=new T.TextureLoader().load(file);t.flipY=false;t.anisotropy=4;
  if(colour)t.colorSpace=T.SRGBColorSpace;textures.set(file,t);return t;
 }
 /* Creases. Eight joints of the resting figure: elbows, knees, thighs, chest
  * and waist. Each has a centre, the axis of the limb and the side that closes
  * when it bends; `amount` follows the bones every frame. The height field
  * lives in resting space, so the folds stay on the cloth. */
 const FOLDS=8;
 const foldCode=`
  uniform vec3 foldAt[${FOLDS}];uniform vec3 foldAxis[${FOLDS}];uniform vec4 foldSide[${FOLDS}];uniform float foldAmount[${FOLDS}];uniform float foldTwist;
  float clothFold(vec3 p){
   float h=0.;
   for(int i=0;i<${FOLDS};i++){
    float amount=foldAmount[i];if(amount<.02)continue;
    vec3 d=p-foldAt[i];float along=dot(d,foldAxis[i]);vec3 r=d-foldAxis[i]*along;float far=length(r),reach=foldSide[i].w;
    if(far>reach*1.7||abs(along)>reach*2.2)continue;
    float inner=.5+.5*dot(r,foldSide[i].xyz)/(far+1e-4);
    // Two slanting families of creases that die out around the limb: cloth
    // buckles in broken diamonds, never in rings.
    float t=along/reach,round=dot(cross(foldAxis[i],foldSide[i].xyz),r)/reach,seed=float(i)*1.7;
    float drift=sin(p.x*31.+p.z*23.+seed)*.9+sin(p.y*19.-p.z*37.+seed*2.)*.7;
    float a=sin(t*8.5+round*3.4+drift),b=sin(t*7.-round*4.1-drift*.8+seed);
    float ridge=a*a*a*(.55+.45*sin(round*2.3+seed+t*1.9))+b*b*b*.7*(.55+.45*sin(round*2.9-seed-t*1.3));
    h+=amount*(.12+.88*inner*inner)*exp(-t*t*1.3)*(1.-smoothstep(reach*1.2,reach*1.7,far))*ridge;
   }
   // Turning the chest over the pelvis drags the shirt into slanting pulls.
   float belt=foldAt[7].y,up=p.y-belt;
   if(abs(foldTwist)>.04&&up>-.05&&up<.42&&abs(p.x)<.24)
    h+=foldTwist*.6*sin(up*31.+atan(p.x,p.z)*4.*sign(foldTwist)+sin(p.x*21.)*.8)*smoothstep(-.05,.05,up)*(1.-smoothstep(.22,.42,up));
   return h;
  }`;
 function suitMaterial(T,id,d,look){
  const base='actor-media/hero-'+IDS[id]+'-',orm=photo(T,base+'orm.webp'),knight=id==='skanderbeg';
  const m=new T.MeshStandardMaterial({map:photo(T,base+'albedo.webp',true),normalMap:photo(T,base+'normal.webp'),
   aoMap:orm,roughnessMap:orm,metalnessMap:orm,roughness:1,metalness:1,aoMapIntensity:.9});
  const u={foldAt:{value:Array.from({length:FOLDS},()=>new T.Vector3())},foldAxis:{value:Array.from({length:FOLDS},()=>new T.Vector3(0,1,0))},
   foldSide:{value:Array.from({length:FOLDS},()=>new T.Vector4(0,0,1,.1))},foldAmount:{value:new Float32Array(FOLDS)},foldTwist:{value:0},
   clothMask:{value:knight?null:photo(T,base+'mask.webp')},shirtTone:{value:new T.Vector4(1,1,1,0)},pantsTone:{value:new T.Vector4(1,1,1,0)},
   steelTone:{value:new T.Vector3(1,1,1)},crest:{value:null},crestBox:{value:new T.Vector4(0,1.3,.2,0)}};
  // Wardrobe colours keep the light and shade of the photographed cloth: the
  // original tone is divided out and the chosen one goes in.
  const tone=(slot,hex,mean)=>{if(!hex||!mean)return;const c=new T.Color(hex),o=new T.Color().setRGB(...mean,T.SRGBColorSpace),l=Math.max(.02,.2126*o.r+.7152*o.g+.0722*o.b);const m=.3*c.r+.55*c.g+.15*c.b,k=q=>(q*.78+m*.22)/l;slot.value.set(k(c.r),k(c.g),k(c.b),1)};
  if(!knight){tone(u.shirtTone,look.shirtPick,d.shirt);tone(u.pantsTone,look.pantsPick,d.pants)}
  if(look.steel)u.steelTone.value.set(...look.steel);
  if(look.crest){u.crest.value=photo(T,'ui-media/albanian_eagle.webp',true);u.crestBox.value.set(0,look.crest.y,look.crest.size,1)}
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,u);
   shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
    varying vec3 vRest;varying float vBack;${foldCode}`).replace('#include <begin_vertex>',`#include <begin_vertex>
    vRest=position;vBack=-normal.z;
    transformed+=objectNormal*clothFold(position)*.0045;`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 vRest;varying float vBack;uniform sampler2D clothMask;uniform vec4 shirtTone;uniform vec4 pantsTone;uniform vec3 steelTone;uniform sampler2D crest;uniform vec4 crestBox;
    ${foldCode}`).replace('#include <map_fragment>',`#include <map_fragment>
    ${knight?`float clothPart=0.;diffuseColor.rgb*=mix(vec3(1.),steelTone,texture2D(metalnessMap,vMapUv).b);clothPart=1.-texture2D(metalnessMap,vMapUv).b;`
    :`vec3 part=texture2D(clothMask,vMapUv).rgb;float light=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)),clothPart=1.-part.b;
    diffuseColor.rgb=mix(diffuseColor.rgb,light*shirtTone.rgb,part.r*shirtTone.a);diffuseColor.rgb=mix(diffuseColor.rgb,light*pantsTone.rgb,part.g*pantsTone.a);
    if(crestBox.w>.5&&vBack>.25){
     vec2 at=vec2(-vRest.x,vRest.y-crestBox.y)/crestBox.z+.5;
     if(at.x>0.&&at.x<1.&&at.y>0.&&at.y<1.){vec4 ink=texture2D(crest,vec2(at.x,1.-at.y));diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb*(.55+2.2*light),ink.a*.88*smoothstep(.25,.5,vBack));}
    }`}
    float crease=clothFold(vRest)*clothPart;
    diffuseColor.rgb*=1.+.16*clamp(crease,-1.4,1.);`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    {
     vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec2 dh=vec2(dFdx(crease),dFdy(crease))*.0062;
     vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1)*faceDirection;
     normal=normalize(abs(det)*normal-sign(det)*(dh.x*r1+dh.y*r2));
    }`);
  };
  m.customProgramCacheKey=()=>'hero-suit:'+(knight?'steel':'cloth');
  m.userData.folds=u;return m;
 }
 /* A plate carrier laid on the hero's own chest: the radius of the torso is
  * read all round, the panels run over it with clean edges and a real rim, a
  * wide belt closes the sides under the arms and two straps cross the
  * shoulders. Weights come from the nearest point of the shirt. */
 function vestGeometry(T,source,bones,keys){
  const p=source.attributes.position,si=source.attributes.skinIndex,sw=source.attributes.skinWeight;
  const trunk=['spine','hips','neck'].map(k=>keys.indexOf(k)),COLS=48,ROWS=44,TAU=Math.PI*2;
  const top=bones.armL.y+.036,pit=bones.armL.y-.165,bottom=top-.445,base=bottom-.04,high=bones.armL.y+.12,step=(high-base)/ROWS;
  const torso=[];let front=-9,back=9;
  for(let i=0;i<p.count;i++){
   let w=0;for(let k=0;k<4;k++)if(trunk.includes(si.getComponent(i,k)))w+=sw.getComponent(i,k);
   if(w<.6||p.getY(i)<base||p.getY(i)>high)continue;
   torso.push(i);if(Math.abs(p.getX(i))<.05&&p.getY(i)<top){front=Math.max(front,p.getZ(i));back=Math.min(back,p.getZ(i))}
  }
  const axis=(front+back)/2;let field=new Float32Array(COLS*ROWS);
  for(const i of torso){
   const x=p.getX(i),z=p.getZ(i)-axis,c=Math.round((Math.atan2(x,z)/TAU+1)*COLS)%COLS,r=Math.min(ROWS-1,Math.floor((p.getY(i)-base)/step)),q=r*COLS+c;
   field[q]=Math.max(field[q],Math.hypot(x,z));
  }
  for(let pass=0;pass<14;pass++){
   const next=field.slice();
   for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    let sum=0,n=0,q=r*COLS+c;
    for(let dr=-1;dr<2;dr++)for(let dc=-1;dc<2;dc++){const rr=r+dr;if(rr<0||rr>=ROWS)continue;const v=field[rr*COLS+(c+dc+COLS)%COLS];if(v){sum+=v;n++}}
    if(n)next[q]=field[q]?(pass<8?field[q]:Math.max(field[q]*.985,sum/n)):sum/n;
   }
   field=next;
  }
  const radius=(turn,y)=>{
   const c=(turn/TAU+1)*COLS,r=Math.max(0,Math.min(ROWS-1.001,(y-base)/step-.5)),c0=Math.floor(c),r0=Math.floor(r),f=c-c0,g=r-r0,at=(a,b)=>field[b*COLS+a%COLS];
   return (at(c0,r0)*(1-f)+at(c0+1,r0)*f)*(1-g)+(at(c0,r0+1)*(1-f)+at(c0+1,r0+1)*f)*g;
  };
  const pos=[],uv=[],skinI=[],skinW=[],index=[];
  const point=(x,y,z,u,v)=>{
   let best=1e9,b=torso[0];
   for(const i of torso){const d=(p.getX(i)-x)**2+(p.getY(i)-y)**2+(p.getZ(i)-z)**2;if(d<best){best=d;b=i}}
   pos.push(x,y,z);uv.push(u,v);
   let total=0;const w=[0,1,2,3].map(k=>trunk.includes(si.getComponent(b,k))?sw.getComponent(b,k):0);for(const k of w)total+=k;
   for(let k=0;k<4;k++){skinI.push(si.getComponent(b,k));skinW.push(w[k]/(total||1))}
  };
  const sheet=(cols,rows,at)=>{
   const first=pos.length/3;
   for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++)point(...at(c/cols,r/rows,r,c));
   for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const a=first+r*(cols+1)+c,b=a+1,d=a+cols+1,e=d+1;index.push(a,b,d,b,e,d)}
  };
  // Front and back panel: the outermost rows fold in and give the thickness.
  const THICK=.026,LINES=16;
  for(const side of [0,1])sheet(24,LINES+2,(u,v,r)=>{
   const turn=(u-.5)*Math.PI+side*Math.PI,open=Math.abs(u-.5)*2,s=Math.min(1,Math.max(0,(open-.52)/.26)),edge=top-(top-pit)*s*s*(3-2*s);
   const k=Math.min(1,Math.max(0,(r-1)/LINES)),y=bottom+(edge-bottom)*k,fold=r===0||r===LINES+2;
   const d=radius(turn,Math.max(y,bottom+.10-.03*Math.min(1,Math.max(0,(r-1)/4))))+(fold?.001:THICK*(r===1||r===LINES+1?.78:1));
   return [Math.sin(turn)*d,y,axis+Math.cos(turn)*d,side*.5+.02+u*.46,(top-y)/(top-bottom)*.96+.02];
  });
  // Shoulder straps, from the top of one panel over the trapezius to the other.
  for(const sign of [-1,1]){
   const x0=sign*Math.min(.115,Math.abs(bones.armL.x)*.62),f=radius(Math.atan2(x0,front-axis),top-.012),deep=Math.sqrt(Math.max(.001,f*f-x0*x0));
   const roof=z=>{let y=top-.02;for(const i of torso){const dx=Math.abs(p.getX(i)-x0),dz=Math.abs(p.getZ(i)-z);if(dx<.035&&dz<.028)y=Math.max(y,p.getY(i))}return y};
   const N=14,path=[];
   for(let i=0;i<=N;i++){const a=i/N*Math.PI,z=axis+Math.cos(a)*(deep+.020);path.push([z,i===0||i===N?top-.03:roof(z)+.013])}
   for(let pass=0;pass<3;pass++)for(let i=1;i<N;i++)path[i][1]=Math.max(path[i][1],(path[i-1][1]+path[i+1][1])/2);
   sheet(4,N,(u,v,r)=>{const lip=u===0||u===1;return [x0+(u-.5)*.056*(lip?.9:1),path[r][1]-(lip?.011:0),path[r][0],.10+u*.08,.05+v*.5]});
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinI,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(skinW,4));
  g.setIndex(index);g.computeVertexNormals();return g;
 }
 // The chain lies on the photographed neck and collar: each link keeps its
 // shape and moves as a whole onto the nearest skin or cloth.
 function layChain(T,chain,mesh,at){
  const LINK=60,p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal,c=chain.geometry.attributes.position,links=c.count/LINK;
  const move=[],near=[];
  for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i))<.2&&p.getY(i)>at.y+c.getY(0)-.32)near.push(i);
  for(let l=0;l<links;l++){
   let x=at.x,y=at.y,z=at.z;
   for(let i=l*LINK;i<(l+1)*LINK;i++){x+=c.getX(i)/LINK;y+=c.getY(i)/LINK;z+=c.getZ(i)/LINK}
   let best=1e9,b=0;
   for(const i of near){const d=(p.getX(i)-x)**2+((p.getY(i)-y)*1.6)**2+(p.getZ(i)-z)**2;if(d<best){best=d;b=i}}
   const nx=n.getX(b),ny=n.getY(b),nz=n.getZ(b),out=.0055-((x-p.getX(b))*nx+(y-p.getY(b))*ny+(z-p.getZ(b))*nz);
   move.push([nx*out,ny*out,nz*out]);
  }
  const soft=move.map((m,l)=>m.map((v,k)=>v*.4+(move[(l+1)%links][k]+move[(l+links-1)%links][k])*.3)),g=chain.geometry.clone(),q=g.attributes.position;
  for(let i=0;i<q.count;i++){const m=soft[Math.floor(i/LINK)];q.setXYZ(i,q.getX(i)+m[0],q.getY(i)+m[1],q.getZ(i)+m[2])}
  return g;
 }
 function dress({T,id,model,bones,geo,mat,look,joints,keys}){
  const d=data(id);if(!d)return null;
  const body=model.getObjectByName('body'),cloth=model.getObjectByName('cloth'),skeleton=body.skeleton;
  const suit=suitMaterial(T,id,d,look),mesh=new T.SkinnedMesh(geo('hero-figure:'+id,()=>figure(T,d,id,keys,joints)),suit);
  mesh.name='Figura di '+id;mesh.castShadow=mesh.receiveShadow=true;model.add(mesh);mesh.bind(skeleton,body.bindMatrix);
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.82,0),1.60);
  cloth.visible=false;
  const source=body.geometry,skin=body.material;
  body.geometry=geo('hero-hands:'+source.uuid,()=>hands(T,source,skeleton));
  if(d.hand&&!Array.isArray(skin))body.material=mat('hero-hand:'+id+':'+skin.uuid,()=>{
   // Same skin as the photographed wrist.
   const m=skin.clone(),want=new T.Color().setRGB(...d.hand,T.SRGBColorSpace),mean=d.handBase?new T.Color().setRGB(...d.handBase,T.SRGBColorSpace):null;
   if(mean)m.color.setRGB(want.r/mean.r,want.g/mean.g,want.b/mean.b);return m;
  });
  // The old head, collar and shoes stay in the graph, where wounds and speech
  // look for them, and are never drawn.
  const hidden=new T.Group();hidden.name='volto coperto';hidden.visible=false;
  for(const m of bones.head.children.slice())if(!m.isBone&&m.name!=='mouthRig'&&m.name!=='copricapo'&&m.name!=='occhiali')hidden.add(m);
  bones.head.add(hidden);
  for(const side of ['L','R'])for(const m of bones['foot'+side].children)if(m.isMesh)m.visible=false;
  // Hats were cut for the drawn head: this one keeps its hair under them.
  bones.head.getObjectByName('copricapo')?.scale.multiplyScalar(1.055);
  const at=suit.userData.folds,rest=k=>new T.Vector3(...joints[k]);
  const fold=(i,a,b,c,side,reach)=>{
   const j=rest(b),axis=rest(a).sub(rest(c)).normalize();at.foldAt.value[i].copy(j);at.foldAxis.value[i].copy(axis);
   const s=new T.Vector3(0,0,side);s.addScaledVector(axis,-s.dot(axis)).normalize();at.foldSide.value[i].set(s.x,s.y,s.z,reach);
  };
  ['L','R'].forEach((s,k)=>{fold(k,'arm'+s,'fore'+s,'hand'+s,1,.075);fold(2+k,'thigh'+s,'shin'+s,'foot'+s,-1,.105);fold(4+k,'spine','thigh'+s,'shin'+s,1,.13)});
  fold(6,'neck','spine','hips',1,.20);fold(7,'neck','spine','hips',1,.16);at.foldAt.value[6].y+=.30;at.foldAt.value[7].y+=.02;
  const amount=at.foldAmount.value,bend=b=>Math.min(1,2*Math.acos(Math.min(1,Math.abs(b.quaternion.w)))/1.5),pull=id==='skanderbeg'?.45:1;
  const chain=[bones.foreL,bones.foreR,bones.shinL,bones.shinR,bones.thighL,bones.thighR],REST=.10;
  // Every frame, before the draw: cloth needs no simulation, only the angles.
  mesh.onBeforeRender=()=>{
   for(let i=0;i<6;i++)amount[i]=pull*(REST+bend(chain[i]));
   amount[6]=pull*(.02+.55*Math.max(bend(bones.armL),bend(bones.armR)));
   amount[7]=pull*(.04+1.5*Math.abs(bones.spine.rotation.x));
   at.foldTwist.value=pull*Math.max(-1,Math.min(1,bones.spine.rotation.y*1.4));
  };
  const gold=bones.spine.getObjectByName('gold-chain');
  if(gold)gold.geometry=geo('hero-chain:'+id+gold.geometry.uuid,()=>layChain(T,gold,mesh,rest('spine')));
  let vest=null;
  function setVest(on){
   if(!vest&&!on)return;
   if(!vest){
    const place={armL:rest('armL')};
    vest=new T.SkinnedMesh(geo('hero-vest:'+id,()=>vestGeometry(T,mesh.geometry,place,keys)),mat('hero-vest',()=>new T.MeshStandardMaterial({
     map:photo(T,'actor-media/kevlar-albedo.webp',true),normalMap:photo(T,'actor-media/kevlar-normal.webp'),roughness:.88,metalness:.04,side:T.DoubleSide})));
    vest.name='Giubbotto in Kevlar';vest.castShadow=vest.receiveShadow=true;model.add(vest);vest.bind(skeleton,body.bindMatrix);vest.boundingSphere=mesh.boundingSphere;
   }
   vest.visible=!!on;
  }
  return {mesh,setVest,mouth:d.mouth,mouthWidth:d.mouthWidth,setJaw(v){mesh.morphTargetInfluences[0]=v},dispose(){suit.dispose()}};
 }
 host.UTHeroSuit={has,dress,IDS};
})(typeof window==='undefined'?globalThis:window);
