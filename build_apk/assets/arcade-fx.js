/* Ultimo Turno | Original equipment silhouettes, scene effects and synthesized arcade audio. */
(function(host) {
  'use strict';
  const T=host.THREE;
  const attachments=new Map();
  const finishes=[
    new T.MeshStandardMaterial({vertexColors:true,metalness:.34,roughness:.43}),
    new T.MeshStandardMaterial({vertexColors:true,metalness:.54,roughness:.34}),
    new T.MeshStandardMaterial({vertexColors:true,metalness:.04,roughness:.77}),
    new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  ];
  // The local levels have no reflection probes. A small analytical studio reflection
  // on the two hard finishes keeps moving bevels readable without an environment map.
  for(const material of finishes.slice(0,2)){
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        vec3 reflection=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float horizon=exp2(-7.*abs(reflection.y-.27))*(.60+.40*reflection.x);
        float sky=.12+.16*max(reflection.y,0.);
        float cool=pow(max(0.,dot(reflection,vec3(-.67,.67,-.32))),6.);
        float warm=pow(max(0.,dot(reflection,vec3(.40,.74,.54))),9.);
        vec3 studio=vec3(.62,.75,.80)*(sky+.72*horizon+.95*cool)+vec3(1.,.79,.57)*warm*.66;
        reflectedLight.indirectSpecular+=mix(vec3(.045),diffuseColor.rgb,metalnessFactor)*studio;
      `);
    };
  }
  const palette={body:0x43555c,shadow:0x27343a,metal:0x85969a,light:0xb8c3c0,
    rubber:0x242c2e,rubberRidge:0x4c5758,orange:0xc46b3a,
    amber:0xffc383,teal:0x4d807d,leather:0x956949,wood:0xb68253};
  const muzzlePositions={pistol:[0,.043,.184],ak:[0,.046,.388],launcher:[0,.047,.330],shotgun:[0,.054,.409],
    mp5:[0,.046,.392],m870:[0,.054,.409],python:[0,.047,.252],scar:[0,.046,.420],barrett:[0,.046,.600],m249:[0,.046,.472]};
  // Purchased guns share the hand pose of the base family they are built from.
  const weaponForm={mp5:'ak',scar:'ak',m249:'ak',barrett:'ak',m870:'shotgun',python:'pistol',
    uzi:'pistol',sawn:'pistol',crossbow:'shotgun',minigun:'launcher',flamer:'ak'};
  // Shapes and photographs of every gun (weapon-data.js, weapon-media/). The
  // forward hand rests on the wood, the tube or the clamp each photograph shows.
  const shapes=host.UTWeaponData||{};
  const foreGrip={ak:[.050,-.008,.215],mp5:[.052,.004,.215],shotgun:[.050,-.030,.250],m870:[.050,-.030,.250],
    scar:[.052,.012,.250],barrett:[.054,-.012,.230],m249:[.054,.012,.245],launcher:[.054,-.048,.110],
    uzi:[.055,-.030,-.020],sawn:[.052,-.040,.170],crossbow:[.052,-.010,.200],minigun:[.040,.075,.205],flamer:[.050,-.060,.160]};
  for(const id in shapes)muzzlePositions[id]=shapes[id].muzzle;
  const unpack=(text,Kind)=>{const raw=atob(text),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return new Kind(bytes.buffer)};
  let plain=null;
  // The photographs of a gun are read the first time it is drawn.
  function weaponMaterial(id){
    if(!plain){
      const dot=(r,g,b,srgb)=>{const t=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1);if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t};
      plain={map:dot(58,60,62,true),normalMap:dot(128,128,255),orm:dot(255,130,150)};
    }
    const m=new T.MeshStandardMaterial({map:plain.map,normalMap:plain.normalMap,roughnessMap:plain.orm,metalnessMap:plain.orm,
      roughness:1,metalness:1,envMapIntensity:1.25});
    m.name='Arma · '+id;
    let asked=false;
    m.userData.load=()=>{
      if(asked||typeof document==='undefined')return;asked=true;
      const loader=new T.TextureLoader(),read=(kind,put)=>loader.load('weapon-media/'+id+'-'+kind+'.webp',t=>{t.anisotropy=4;put(t)},undefined,()=>{});
      read('albedo',t=>{t.colorSpace=T.SRGBColorSpace;m.map=t});read('normal',t=>{m.normalMap=t});read('orm',t=>{m.roughnessMap=m.metalnessMap=t});
    };
    return m;
  }
  const loadOnSight=function(){this.material.userData.load()};
  function photoWeapon(id){
    const model=new T.Group(),material=weaponMaterial(id);
    for(const [name,pivot,p,u,index] of shapes[id].parts){
      const from=unpack(p,Int16Array),coords=unpack(u,Uint16Array);
      if(!from.length)continue;
      const geo=new T.BufferGeometry(),at=new Float32Array(from.length),uv=new Float32Array(coords.length);
      for(let i=0;i<from.length;i++)at[i]=from[i]/32767;
      for(let i=0;i<coords.length;i++)uv[i]=coords[i]/65535;
      geo.setAttribute('position',new T.BufferAttribute(at,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));
      geo.setIndex(new T.BufferAttribute(unpack(index,Uint16Array),1));geo.computeVertexNormals();geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,material);mesh.castShadow=mesh.receiveShadow=true;
      if(name){const node=new T.Group();node.name='cycle-'+name;node.position.set(...pivot);node.add(mesh);model.add(node)}
      else model.add(mesh);
    }
    model.name='Attrezzatura · '+id;return model;
  }
  function hasWeapon(id){return !!muzzlePositions[id]}
  function createWeapon(id) {
    if(!muzzlePositions[id])return null;
    if(!attachments.has(id))attachments.set(id,buildWeapon(id));
    const group=attachments.get(id).clone(true),form=weaponForm[id]||id,fore=foreGrip[id];
    group.traverse(o=>{if(o.material?.userData.load)o.onBeforeRender=loadOnSight});
    group.userData={weapon:id,form,low:id==='minigun'?.27:0,muzzle:new T.Vector3(...muzzlePositions[id]),gripR:new T.Vector3(-.025,-.03,-.078),
      gripL:fore?new T.Vector3(...fore):new T.Vector3(form==='pistol'?.055:.060,form==='pistol'?-.048:-.046,
        {pistol:-.048,ak:.141,launcher:.135,shotgun:.182}[form])};
    return group;
  }
  function buildWeapon(id) {
    if(shapes[id])return photoWeapon(id);
    // Bake static surfaces together, keeping the handful of articulated
    // silhouettes on their own pivots. Geometry is shared between clones.
    const model=new T.Group(),parts=new Map();
    function part(name='',x=0,y=0,z=0){
      if(!parts.has(name)){
        const node=name?new T.Group():model;
        if(name){node.name='cycle-'+name;node.position.set(x,y,z);model.add(node)}
        parts.set(name,{node,batches:finishes.map(()=>({p:[],n:[],c:[]}))});
      }
      batch=parts.get(name);
    }
    let batch;part();
    const grain=new T.Color(), vertex=new T.Vector3(), normal=new T.Vector3();
    function stamp(g,xyz,rx,ry,rz,tint,layer) {
      const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(...xyz);
      const nm=new T.Matrix3().getNormalMatrix(matrix), dst=batch.batches[layer];
      const p=g.attributes.position,n=g.attributes.normal,index=g.index;
      grain.set(tint);
      const count=index?index.count:p.count;
      for(let j=0;j<count;j++){
        const i=index?index.getX(j):j;
        vertex.fromBufferAttribute(p,i).applyMatrix4(matrix).sub(batch.node.position);
        normal.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();
        dst.p.push(vertex.x,vertex.y,vertex.z);dst.n.push(normal.x,normal.y,normal.z);
        dst.c.push(grain.r,grain.g,grain.b);
      }
      g.dispose();
    }
    // A continuous bevel on each silhouette catches the room light as the character turns.
    function profile(outline,width,tint,layer=0,bevel=.004,x=0) {
      const pts=new T.Shape();
      outline.forEach(([z,y],i)=>{if(i)pts.lineTo(z,y);else pts.moveTo(z,y)});
      pts.closePath();
      const depth=Math.max(.001,width-2*bevel);
      const geo=new T.ExtrudeGeometry(pts,{depth,bevelEnabled:bevel>0,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:2});
      stamp(geo,[x+depth/2,0,0],0,-Math.PI/2,0,tint,layer);
    }
    function box(x,y,z,w,h,d,color,layer=0,rx=0){
      stamp(new T.BoxGeometry(w,h,d),[x,y,z],rx,0,0,color,layer);
    }
    function sleeve(z,y,len,r,rear,tint,layer=1,x=0){
      stamp(new T.CylinderGeometry(r,rear,len,14),[x,y,z],Math.PI/2,0,0,tint,layer);
    }
    function rim(z,y,r,t,clr,layer=1) {
      stamp(new T.TorusGeometry(r,t,5,16),[0,y,z],0,0,0,clr,layer);
    }
    function studs(places,width) {
      for(const [z,y] of places)for(const side of [-1,1]){
        stamp(new T.CylinderGeometry(.0042,.0042,.0030,8),[side*width/2,y,z],0,0,Math.PI/2,palette.metal,1);
        box(side*(width/2+.0017),y,z,.001,.0012,.0049,palette.shadow);
      }
    }
    function marks(z,y,count,pitch,width,tint) {
      for(let i=0;i<count;i++)for(const side of [-1,1]){
        box(side*width/2,y,z+i*pitch,.0015,.016,.0032,tint,2,-.20);
      }
    }
    function guard(z){
      profile([[z-.010,-.013],[z+.001,-.014],[z-.005,-.063],[z-.026,-.074],[z-.072,-.073],[z-.075,-.065],[z-.028,-.064],[z-.016,-.057]],.015,palette.shadow,0,.0018);
    }
    function grip(z=.0) {
      profile([[z-.061,.006],[z+.012,.004],[z+.004,-.027],[z-.015,-.051],[z-.025,-.115],[z-.070,-.124],[z-.082,-.109],[z-.054,-.032]],.039,palette.rubber,2,.003);
      profile([[z-.063,-.045],[z-.031,-.040],[z-.041,-.095],[z-.067,-.104],[z-.076,-.099]],.043,palette.rubberRidge,2,.002);
      for(let n=0;n<4;n++)box(0,-.061-n*.009,z-.053-n*.0025,.047,.0024,.023,palette.rubber,2,-.15);
    }
    if(id==='pistol'||id==='python'){
      profile([[-.089,.017],[-.062,.035],[.102,.031],[.152,.018],[.151,-.003],[.091,-.019],[.030,-.019],[-.009,-.002],[-.061,-.005],[-.090,.006]],.048,palette.shadow,0);
      if(id==='pistol')part('slide');
      profile([[-.085,.025],[-.082,.054],[-.061,.070],[.125,.069],[.164,.059],[.174,.047],[.169,.027],[.150,.021],[-.064,.020]],.053,0x829398,1,.0045);
      part();
      sleeve(.167,.043,.030,.015,.017,palette.shadow);rim(.181,.043,.0114,.0024,palette.light);
      sleeve(.179,.043,.004,.0095,.0095,0x1e282a,2);
      grip(.003);guard(.061);
      if(id==='pistol'){
        part('mag',0,-.116,-.053);
        box(0,-.122,-.053,.043,.014,.049,palette.body,0);
        box(0,-.094,-.050,.028,.047,.034,palette.shadow,1,-.12);
        part('slide');
      }
      box(0,.071,-.059,.042,.011,.014,palette.shadow);
      box(0,.075,.132,.007,.012,.012,palette.amber,3);
      marks(-.071,.041,6,.008,.055,palette.shadow);marks(.110,.041,4,.008,.055,palette.body);
      for(const side of [-1,1])box(side*.027,.049,.051,.003,.013,.046,palette.body);
      part();
      studs([[-.034,.005],[.069,.004]],.049);
      if(id==='python'){
        // Revolver: fluted cylinder ahead of the grip and a long vented barrel.
        part('drum',0,.040,.035);
        sleeve(.035,.040,.058,.031,.031,0x5d6b70,0);
        for(let k=0;k<6;k++){const a=k/6*Math.PI*2;box(Math.cos(a)*.03,.040+Math.sin(a)*.03,.035,.006,.006,.05,palette.shadow,2)}
        part();
        sleeve(.170,.050,.170,.014,.016,0x7c8a8f,1);box(0,.066,.170,.012,.010,.17,palette.shadow,0);
        rim(.249,.050,.0125,.0022,palette.light);
      }
    }else{
      const variant=['mp5','scar','m249','barrett'].includes(id)?id:null;
      const rifle=id==='ak'||!!variant,scatter=id==='shotgun'||id==='m870';
      const furniture={mp5:0x2b3336,scar:0xa88d5f,m249:0x3d4a40,barrett:0x3a4240}[variant]||palette.wood;
      const stock=rifle?furniture:id==='m870'?0x2c3235:scatter?0x996c48:0x527672;
      profile([[-.245,.025],[-.228,.038],[-.139,.038],[-.102,.017],[-.067,.016],[-.066,-.016],[-.138,-.023],[-.201,-.047],[-.226,-.064],[-.243,-.058]],.050,stock,2,.004);
      profile([[-.251,.032],[-.242,.031],[-.239,-.060],[-.250,-.067],[-.256,-.059]],.054,palette.rubber,2,.0025);
      grip(-.009);guard(.054);
      if(rifle){
        profile([[-.101,.003],[-.093,.040],[-.064,.066],[.110,.058],[.135,.038],[.126,.003],[.047,-.019],[-.042,-.017]],.052,variant==='scar'?0x9c8358:variant?0x353f42:palette.body);
        profile([[-.073,.056],[-.055,.071],[.108,.066],[.120,.052]],.046,palette.shadow,1,.003);
        part('latch',.037,.041,.018);
        box(.041,.041,.018,.042,.012,.014,palette.metal,1);
        box(.066,.041,.018,.016,.018,.025,palette.body,0);
        part('mag',0,-.012,.077);
        profile([[.050,-.012],[.099,-.009],[.092,-.069],[.071,-.110],[.046,-.139],[.011,-.127],[.031,-.086],[.044,-.055]],.036,palette.shadow,0,.003);
        for(let s=0;s<3;s++)profile([[.043+s*.012,-.036],[.046+s*.012,-.038],[.036+s*.012,-.075],[.029+s*.012,-.091]],.039,palette.body,0,.001);
        part();
        if(!variant){
          sleeve(.252,.046,.227,.018,.023,palette.shadow);sleeve(.371,.046,.032,.021,.021,palette.metal);
          rim(.386,.046,.015,.0024,palette.light);
        }else if(variant==='mp5'){
          // Integral suppressor: a fat matte tube to the muzzle.
          sleeve(.262,.046,.262,.029,.029,0x1f2628,0);rim(.392,.046,.022,.003,palette.metal);
        }else if(variant==='scar'){
          sleeve(.30,.046,.24,.017,.021,palette.shadow);sleeve(.405,.046,.032,.022,.022,palette.metal);
          box(0,.083,.08,.03,.012,.30,palette.shadow,0);
        }else if(variant==='m249'){
          sleeve(.33,.046,.29,.019,.023,palette.shadow);sleeve(.458,.046,.03,.022,.022,palette.metal);
          part('mag');box(0,-.03,.03,.085,.075,.09,0x4a5a4c,0);part();
          part('cover',0,.08,.01);
          box(0,.09,.09,.04,.02,.16,palette.shadow,0);
          box(0,.102,.127,.035,.005,.046,palette.metal,1);part();
          for(const side of [-1,1])stamp(new T.CylinderGeometry(.005,.005,.15,6),[side*.03,-.02,.40],.5*side,0,.3*side,palette.shadow,1);
        }else{
          sleeve(.40,.046,.40,.019,.024,palette.shadow);box(0,.046,.585,.05,.04,.05,palette.metal,1);
          sleeve(.05,.125,.20,.022,.026,0x1d2426,0);rim(-.05,.125,.024,.004,palette.light);rim(.15,.125,.028,.004,palette.light);
          for(const z of [-.02,.12])box(0,.095,z,.014,.04,.014,palette.shadow,0);
          for(const side of [-1,1])stamp(new T.CylinderGeometry(.006,.006,.17,6),[side*.03,-.03,.44],.45*side,0,.3*side,palette.shadow,1);
        }
        profile([[.098,.041],[.111,.055],[.219,.054],[.246,.038],[.238,.000],[.152,-.012],[.108,-.004]],.061,furniture,2,.004);
        marks(.143,.020,8,.009,.063,0x735941);
        box(0,.069,.249,.026,.045,.014,palette.shadow);
        box(0,.092,.249,.008,.006,.010,palette.amber,3);
        studs([[-.071,.018],[.013,.018],[.096,.027]],.055);
      }else if(scatter){
        profile([[-.098,-.007],[-.105,.036],[-.086,.072],[.077,.074],[.129,.052],[.133,.008],[.087,-.017],[-.035,-.021]],.061,0x52636c);
        profile([[-.080,.064],[-.069,.082],[.081,.084],[.104,.071]],.049,palette.shadow,1,.003);
        sleeve(.245,.054,.312,.026,.032,palette.shadow);sleeve(.237,.001,.257,.020,.023,0x677e80);
        sleeve(.379,.054,.053,.032,.034,palette.metal);rim(.405,.054,.023,.0035,palette.light);
        part('pump');
        profile([[.098,.026],[.126,.034],[.237,.033],[.260,.021],[.255,-.015],[.226,-.031],[.126,-.035],[.103,-.022]],.072,stock,2,.004);
        marks(.122,-.002,9,.014,.073,palette.rubber);
        part();
        for(const side of [-1,1])box(side*.031,.035,-.002,.004,.014,.075,palette.shadow,0);
        marks(-.021,.035,3,.019,.067,id==='m870'?palette.metal:palette.amber);studs([[-.070,.027],[.064,.018]],.063);
        box(0,.087,.344,.009,.012,.022,id==='m870'?palette.light:palette.orange);
      }else{
        profile([[-.093,-.012],[-.100,.029],[-.078,.064],[.121,.066],[.192,.012],[.132,-.026],[.050,-.044],[-.047,-.031]],.075,palette.shadow,0);
        part('hinge',0,-.016,.083);
        sleeve(.132,.047,.324,.066,.059,palette.teal,0);
        for(let i=0;i<3;i++)sleeve(.007+i*.097,.047,.014,.068,.068,palette.shadow,0);
        sleeve(.301,.047,.047,.071,.074,0x839d9c);
        rim(.325,.047,.055,.006,palette.orange);sleeve(.323,.047,.005,.051,.051,0x252f35,2);
        rim(.327,.047,.033,.004,0x849a96);
        profile([[.110,-.013],[.176,-.020],[.169,-.072],[.142,-.081],[.124,-.067]],.045,palette.rubber,2);
        box(0,.126,.024,.027,.014,.096,palette.shadow);
        for(const side of [-1,1])box(side*.058,.083,.167,.006,.014,.068,palette.amber,3);
        part();
      }
    }
    for(const entry of parts.values())entry.batches.forEach((b,i)=>{
      if(!b.p.length)return;
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(b.p,3));geom.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
      geom.setAttribute('color',new T.Float32BufferAttribute(b.c,3));geom.computeBoundingSphere();
      const mesh=new T.Mesh(geom,finishes[i]);mesh.castShadow=true;mesh.receiveShadow=true;entry.node.add(mesh);
    });
    model.name='Attrezzatura · '+id;
    return model;
  }
  // Particle batches keep the draw count constant even during a crowded encounter.
  const billboardVS=`
    attribute vec3 center; attribute vec4 dimensions; attribute vec3 tint; attribute vec2 particle;
    varying vec2 uv0; varying vec3 color0; varying float alpha0; varying float type0; varying float seed0;
    void main(){
      uv0=position.xy*2.; color0=tint; alpha0=dimensions.w; type0=particle.x; seed0=particle.y;
      float c=cos(dimensions.z),s=sin(dimensions.z);
      vec2 axis=position.xy*dimensions.xy;
      vec4 mv=modelViewMatrix*vec4(center,1.);
      mv.xy+=vec2(c*axis.x-s*axis.y,s*axis.x+c*axis.y);
      gl_Position=projectionMatrix*mv;
    }`;
  // One reusable alpha mask for an impact. Bake the irregular edges, wisps
  // and flecks once during level preparation, not in every fragment.
  function impactMask(){
    const n=128,bytes=new Uint8Array(n*n*4),random=fxRandom(24813);
    for(let i=0;i<200;i++){
      const fine=i>22,theta=i*2.39996,dist=i===0?0:Math.sqrt(random())*(fine?.83:.44);
      const cx=(.5+.5*dist*Math.cos(theta))*n,cy=(.5+.5*dist*Math.sin(theta))*n;
      const r=n*(i===0?.34:fine?.009+.017*random():.076+.135*random());
      const strength=i===0?.75:fine?.48+.52*random():.26+.32*random();
      for(let y=Math.max(0,Math.floor(cy-r));y<Math.min(n,cy+r);y++){
        for(let x=Math.max(0,Math.floor(cx-r));x<Math.min(n,cx+r);x++){
          const a=Math.max(0,1-((x-cx)**2+(y-cy)**2)/(r*r)),k=(x+n*y)*4;
          bytes[k]+=(255-bytes[k])*a*a*strength;
        }
      }
    }
    for(let i=0;i<bytes.length;i+=4)bytes[i]*=.62+.38*random();
    const tex=repeatMap(bytes,n);tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;return tex;
  }
  const billboardFS=`
    #ifdef HIT_SPRAY
      uniform sampler2D hitMask;
    #endif
    varying vec2 uv0; varying vec3 color0; varying float alpha0; varying float type0; varying float seed0;
    void main(){
      float r=length(uv0), coverage;
      if(type0<.5){
        float a=atan(uv0.y,uv0.x);
        float edge=.65+.11*sin(3.*a+seed0)+.07*sin(5.*a-seed0)+.05*cos(7.*a+seed0);
        coverage=(1.-smoothstep(edge-.38,edge+.18,r))*(.74+.26*(1.-r));
      }else if(type0<1.5){
        float n=sin(uv0.x*6.+seed0)*sin(uv0.y*5.-seed0)*.055
               +sin(uv0.x*11.+uv0.y*4.+seed0)*.030;
        float blob=1.-smoothstep(.17,.95,r+n);
        coverage=blob*blob*(.75+.25*sin(uv0.y*6.+seed0)*sin(uv0.x*4.+seed0));
      }else if(type0<2.5){
        coverage=1.-smoothstep(.25,1.,r);
      }else if(type0<3.5){
        coverage=(1.-smoothstep(.07,.24,abs(r-.76)))*(1.-.40*abs(uv0.x));
      #ifdef HIT_SPRAY
      }else if(type0>4.5){
        coverage=texture2D(hitMask,uv0*.5+.5).r;
      #endif
      }else{
        // A short, perforated veil between the bigger drops. Keep its silhouette
        // ragged even when only a few pixels resolve it at the far end of a room.
        float lobes=.13*sin(uv0.x*8.+seed0)+.10*sin(uv0.y*11.-seed0);
        float edge=1.-smoothstep(.15,.83,r+lobes);
        float grain=sin(uv0.x*38.+seed0+sin(uv0.y*31.))*cos(uv0.y*53.+lobes*7.);
        float fine=.52+.36*grain*(1.-smoothstep(.04,.18,fwidth(uv0.x)+fwidth(uv0.y)));
        coverage=edge*edge*fine;
      }
      float a=alpha0*coverage;
      if(a<.009)discard;
      gl_FragColor=vec4(color0,a);
      #include <colorspace_fragment>
    }`;
  function billboardBatch(group,capacity,additive){
    const cosmetic=fxRandom(23411+capacity);
    const geometry=new T.InstancedBufferGeometry();
    const quad=new T.PlaneGeometry(1,1);geometry.index=quad.index;geometry.setAttribute('position',quad.attributes.position);
    const attr=(name,lanes)=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(capacity*lanes),lanes).setUsage(T.DynamicDrawUsage);
      geometry.setAttribute(name,a);return a;
    };
    const position=attr('center',3),scale=attr('dimensions',4),tint=attr('tint',3),particle=attr('particle',2);
    const mask=additive?null:impactMask();
    const material=new T.ShaderMaterial({vertexShader:billboardVS,fragmentShader:billboardFS,transparent:true,
      defines:mask?{HIT_SPRAY:1}:{},uniforms:mask?{hitMask:{value:mask}}:{},
      depthWrite:false,toneMapped:false,blending:additive?T.AdditiveBlending:T.NormalBlending});
    const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=additive?5:3;
    geometry.instanceCount=0;
    let warm=additive;
    mesh.visible=!warm;
    mesh.onAfterRender=()=>{warm=true;if(!geometry.instanceCount)mesh.visible=false};
    group.add(mesh);
    const items=[],pool=[];
    for(let i=0;i<capacity;i++)pool.push({p:new T.Vector3(),v:new T.Vector3(),color:new T.Color()});
    function push(at,dir,life,w,h,grow,color,opacity,type,accel=0) {
      const o=pool.pop()||items.shift();
      o.p.copy(at);o.v.copy(dir);
      o.t=0;o.life=life;o.w=w;o.h=h;o.grow=grow;o.opacity=opacity;o.type=type;o.accel=accel;
      o.rotation=cosmetic()*6.28;o.seed=cosmetic()*38;o.spin=(cosmetic()-.5)*2.5;
      o.color.set(color);items.push(o);
    }
    function step(dt){
      // Compact in place when several hits expire together. Preserve draw order.
      if(dt>0){
        let live=0;
        for(let i=0;i<items.length;i++){
          const p=items[i];p.t+=dt;
          if(p.t>=p.life)pool.push(p);else items[live++]=p;
        }
        items.length=live;
      }
      let count=0;
      for(let i=items.length-1;i>=0;i--){
        const p=items[i],phase=p.t/p.life,factor=1+(p.type===5?phase*(2-phase):phase)*p.grow;
        p.v.y+=p.accel*dt;p.p.addScaledVector(p.v,dt);
        const opacity=p.opacity*(1-phase)*(p.type===1?Math.min(1,.30+phase*6):1);
        position.setXYZ(count,p.p.x,p.p.y,p.p.z);
        tint.setXYZ(count,p.color.r,p.color.g,p.color.b);
        scale.setXYZW(count,p.w*factor,p.h*factor,p.rotation+p.spin*p.t,opacity);
        particle.setXY(count,p.type,p.seed);count++;
      }
      geometry.instanceCount=count;mesh.visible=count>0||!warm;
      if(count)position.needsUpdate=scale.needsUpdate=tint.needsUpdate=particle.needsUpdate=true;
    }
    function dispose(){geometry.dispose();quad.dispose();material.dispose();mask?.dispose()}
    return {push,step,dispose};
  }
  // A fast red fan for each live hit. Share the haze draw and its fixed pool,
  // independent of dismemberment, mesh wounds and landing droplets.
  function createImpactMist(haze,world){
    const random=fxRandom(0x935dee),n=new T.Vector3(),v=new T.Vector3(),p=new T.Vector3();
    const side=new T.Vector3(),up=new T.Vector3(),axis=new T.Vector3();
    const colors=[0xe50920,0xb00619,0xf41829,0xbc0019];
    const valid=q=>q&&Number.isFinite(q.x+q.y+q.z);
    return function impactMist(at,incoming,normal){
      if(!valid(at))return;
      if(valid(normal))n.copy(normal);else n.set(0,0,0);
      if(n.lengthSq()<1e-8&&valid(incoming))n.copy(incoming).negate();
      if(n.lengthSq()<1e-8)n.set(0,0,1);
      n.normalize();
      if(valid(incoming)&&n.dot(incoming)>0)n.negate();
      if(Math.abs(n.y)>.9)axis.set(1,0,0);else axis.set(0,1,0);
      side.crossVectors(n,axis).normalize();up.crossVectors(side,n);
      const count=host.UTQuality?.low?2:host.UTQuality?.medium?3:4,angle=random()*Math.PI*2;
      for(let i=0;i<count;i++){
        const core=i===0,life=core?.32:.22+random()*.085;
        const a=angle+i*2.39996,spread=core?.14:.88+random()*.64;
        v.copy(n).multiplyScalar(core?.67:.35+.44*random())
         .addScaledVector(side,Math.cos(a)*spread).addScaledVector(up,Math.sin(a)*spread);
        v.y+=.23;
        // Test a short segment only at emission so the centre cannot drift
        // through a nearby wall. No raycasting or new scene objects per frame.
        const speed=v.length(),distance=speed*(life+.064);
        axis.copy(v).divideScalar(speed);
        const clear=world?.bloodDistance?.(at,axis,distance)??distance;
        if(clear<distance)v.multiplyScalar(Math.max(0,clear-.01)/distance);
        p.copy(at).addScaledVector(v,.064);
        const w=core?.43:.23+random()*.105;
        haze.push(p,v,life,w,w*(core?.86:.72),core?1.18:1.04,colors[i],core?.96:.81,5,-2.8);
      }
      haze.step(0);
    };
  }
  function flameGeometry(){
    // Crossed ribbons share a small bright core and depart in different directions.
    const positions=[],uvs=[],indices=[],layers=[];
    const strips=[[.13,.0,1.00],[1.24,.09,.75],[2.30,-.10,.83],[-.81,.18,.63]];
    strips.forEach(([angle,drift,reach],layer)=>{
      const base=positions.length/3,dx=Math.cos(angle),dy=Math.sin(angle);
      for(const [z,r] of [[0,.04],[.18,.27],[.34,.34],[.61,.21],[1,.018]]){
        const center=drift*z*z;
        for(const sign of [-1,1]){
          positions.push(dx*r*sign-dy*center,dy*r*sign+dx*center,z*reach);
          uvs.push((sign+1)*.5,z);layers.push(layer);
        }
      }
      for(let j=0;j<4;j++){const v=base+2*j;indices.push(v,v+1,v+2,v+2,v+1,v+3);}
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    g.setAttribute('layer',new T.Float32BufferAttribute(layers,1));g.setIndex(indices);return g;
  }
  function muzzleFlames(group){
    const cosmetic=fxRandom(9123);
    const geometry=flameGeometry();
    const material=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
      blending:T.AdditiveBlending,toneMapped:false,
      vertexShader:`
        attribute float layer;varying vec2 shape;varying float noiseSeed;varying vec3 flameColor;
        void main(){shape=uv;noiseSeed=2.1*layer+dot(instanceMatrix[3].xyz,vec3(.39,.75,.41));flameColor=instanceColor;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        varying vec2 shape;varying float noiseSeed;varying vec3 flameColor;
        void main(){
          float along=shape.y,u=abs(shape.x*2.-1.+.14*sin(noiseSeed+9.*along));
          float edge=.62+.18*sin(12.*along+noiseSeed)+.09*sin(24.*along-noiseSeed);
          float d=(1.-smoothstep(edge*.43,edge+.24,u))*(1.-smoothstep(.72,1.,along));
          float inner=(1.-smoothstep(.04,.51,u))*(1.-smoothstep(.16,.76,along));
          vec3 tone=mix(flameColor,vec3(1.,.96,.79),inner);
          float a=d*(.87-.42*along);
          if(a<.03)discard;
          gl_FragColor=vec4(tone,a);
          #include <colorspace_fragment>
        }`
    });
    const mesh=new T.InstancedMesh(geometry,material,5);mesh.count=0;mesh.visible=false;
    mesh.frustumCulled=false;mesh.renderOrder=5;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(mesh);
    const items=[],pool=Array.from({length:5},()=>({p:new T.Vector3(),q:new T.Quaternion(),color:new T.Color()}));
    const forward=new T.Vector3(0,0,1),matrix=new T.Matrix4(),scale=new T.Vector3(),roll=new T.Quaternion();
    function add(p,dir,s){
      const o=pool.pop()||items.shift();o.p.copy(p);o.q.setFromUnitVectors(forward,dir);
      o.q.multiply(roll.setFromAxisAngle(forward,cosmetic()*6.28));
      o.color.set(s.tint);o.width=s.w*(.89+cosmetic()*.2);o.length=s.l*(1.15+cosmetic()*.28);
      o.t=0;o.life=.073+cosmetic()*.019;items.push(o);
    }
    function step(dt){
      let count=0;
      for(let i=items.length-1;i>=0;i--){
        const o=items[i];o.t+=dt;
        if(o.t>=o.life){pool.push(o);items.splice(i,1);continue;}
        const phase=o.t/o.life,w=o.width*(1.-phase*.69),len=o.length*(1.-phase*.85);
        scale.set(w,w,len);matrix.compose(o.p,o.q,scale);mesh.setMatrixAt(count,matrix);mesh.setColorAt(count,o.color);count++;
      }
      mesh.count=count;mesh.visible=count>0;
      if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
    }
    return {add,step,dispose(){mesh.dispose();geometry.dispose();material.dispose();}};
  }
  // World-space, non-additive droplets. An instanced silhouette keeps crimson liquid
  // distinct from sparks even against the white sky or a light-coloured shirt.
  // Integrate five samples along the view ray inside a spherical volume.
  // Two advected noise layers break up the optical depth without a quad edge.
  function arterialMist(group,random){
    const capacity=18,life=.30,geo=new T.IcosahedronGeometry(1,1);
    const state=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('cloudState',state);
    const bytes=new Uint8Array(64*64*4),noiseRandom=fxRandom(8459);
    for(let i=0;i<bytes.length;i++)bytes[i]=noiseRandom()*256;
    const noise=repeatMap(bytes,64);
    const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,uniforms:{densityMap:{value:noise}},
      vertexShader:`
        attribute vec2 cloudState;
        varying vec3 localPoint,viewRay;
        varying vec2 phase;
        void main(){
          vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
          localPoint=position;viewRay=w.xyz-cameraPosition;phase=cloudState;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader:`
        uniform sampler2D densityMap;
        varying vec3 localPoint,viewRay;
        varying vec2 phase;
        void main(){
          vec3 ray=normalize(viewRay);
          float chord=max(0.,-2.*dot(localPoint,ray));
          vec3 stepRay=ray*(chord*.2),p=localPoint+stepRay*.5;
          float density=0.,falloff=1.-smoothstep(.16,1.,phase.x);
          for(int i=0;i<5;i++){
            vec2 uv=p.xy+p.z*vec2(.43,-.57);
            vec2 curl=texture2D(densityMap,uv*.051+phase.y+phase.x*vec2(.01,-.03)).rg;
            float fine=texture2D(densityMap,uv*.16+curl*.038+phase.y).b;
            float depth=1.-smoothstep(.06,.86,dot(p,p));
            density+=depth*smoothstep(.13,.85,curl.r*.64+fine*.36);
            p+=stepRay;
          }
          float a=(1.-exp(-density*chord*.34))*falloff;
          if(a<.006)discard;
          vec3 shade=mix(vec3(.32,.006,.012),vec3(.069,.0007,.002),min(1.,density*.37));
          gl_FragColor=vec4(shade,a);
          #include <colorspace_fragment>
        }`
    });
    const mesh=new T.InstancedMesh(geo,mat,capacity),matrix=new T.Matrix4();
    mesh.name='Nebbia arteriosa';mesh.frustumCulled=false;mesh.count=0;mesh.renderOrder=3;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(mesh);
    const puffs=Array.from({length:capacity},()=>({p:new T.Vector3(),v:new T.Vector3(),age:life}));
    let cursor=0;
    function release(at,small){
      const count=small?2:3,offset=random()*Math.PI*2;
      for(let i=0;i<count;i++){
        const puff=puffs[cursor];cursor=(cursor+1)%capacity;
        const angle=offset+i*6.2831853/count;
        puff.age=0;puff.seed=random();puff.size=(small?.105:.17)*(.9+random()*.24);
        puff.v.set(Math.cos(angle)*.65,.25+random()*.52,Math.sin(angle)*.65);
        puff.p.copy(at).addScaledVector(puff.v,.047);
      }
      step(0);
    }
    function step(dt){
      if(dt&&!mesh.count)return;
      let n=0;
      for(const puff of puffs){
        if(puff.age>=life)continue;
        puff.age+=dt;if(puff.age>=life)continue;
        puff.p.addScaledVector(puff.v,dt);
        const t=puff.age/life,r=puff.size*(1+2.5*t*(2-t));
        matrix.makeScale(r,r,r);matrix.setPosition(puff.p);
        mesh.setMatrixAt(n,matrix);state.setXY(n++,t,puff.seed);
      }
      mesh.count=n;
      if(n){mesh.instanceMatrix.needsUpdate=state.needsUpdate=true}
    }
    return {release,step,get count(){return mesh.count},dispose(){mesh.dispose();geo.dispose();mat.dispose();noise.dispose()}};
  }
  // Wet longitudinal ridges and a frayed, translucent tail on the lathed jets.
  function tearTexture(){
    const N=64,bytes=new Uint8Array(N*N*4);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const u=6.2831853*x/N,v=y/(N-1),i=(y*N+x)*4;
      const strand=Math.sin(5*u+3*v+Math.sin(9*v+u)),thread=Math.cos(11*u-6*v);
      const s=205+33*strand+16*thread;
      bytes[i]=s;bytes[i+1]=s*.92;bytes[i+2]=s*.95;
      bytes[i+3]=255*Math.min(1,Math.max(0,(v-.055-.055*strand-.028*thread)*12));
    }
    const texture=repeatMap(bytes,N);texture.wrapT=T.ClampToEdgeWrapping;return texture;
  }
  function liquidSplashes(group,world,haze,random){
    const limit=128;
    const profile=[[0,-.89],[.24,-.38],[.43,-.07],[.51,.22],[.42,.49],[.23,.66],[0,.72]];
    const geo=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),7);
    const mat=new T.MeshStandardMaterial({roughness:.15,metalness:0,map:tearTexture(),alphaTest:.42});
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        vec3 reflection=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float sheen=pow(max(0.,dot(reflection,vec3(-.58,.65,.49))),7.);
        reflectedLight.indirectSpecular+=vec3(.20,.15,.13)*sheen;
      `);
    };
    const mesh=new T.InstancedMesh(geo,mat,limit);
    mesh.name='Spruzzi';mesh.count=0;mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Compile the actual instance-colour shader on the first room frame with zero
    // triangles. The first enemy touching the player need not compile new GPU code.
    mesh.setColorAt(0,new T.Color(0x99131a));
    let pipelineReady=false;
    mesh.onAfterRender=()=>{pipelineReady=true;if(mesh.count===0)mesh.visible=false;};
    group.add(mesh);
    const active=[],spares=[];
    for(let i=0;i<limit;i++)spares.push({p:new T.Vector3(),v:new T.Vector3(),axis:new T.Vector3()});
    const hit=new T.Vector3(),n=new T.Vector3(),ray=new T.Vector3(),tangent=new T.Vector3(),side=new T.Vector3();
    const up=new T.Vector3(0,1,0),flatDir=new T.Vector3(),aim=new T.Vector3(),transform=new T.Object3D();
    const allColors=[0x99131a,0xb9252a,0x701720,0xa5252a,0xd13635,0x841d29];
    const colors=allColors.map(c=>new T.Color(c)),floorColors=colors.map(c=>c.clone().multiplyScalar(.69));
    const brightColors=[0xc01821,0xe3363b,0x8e121e,0xb82a37,0xf64030,0x9b192a].map(c=>new T.Color(c));
    const driedColors=brightColors.map(c=>c.clone().multiplyScalar(.58));
    const patterns={
      pistol:[27,2.38,1.43],ak:[21,2.55,1.26],shotgun:[34,2.90,1.64],
      launcher:[36,3.10,1.72],touch:[16,1.20,1.05]
    };
    const finite=v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
    function acquire(){
      if(spares.length)return spares.pop();
      // An entire group can be hit on the same tick. Keep the leading drops of
      // every new burst visible and reuse smaller particles or old marks first.
      const index=active.findIndex(d=>d.t>.17||!d.anchor);
      return active.splice(index<0?0:index,1)[0];
    }
    function splash(at,incoming,outward,kind,floor,zone,burst=false){
      if(!finite(at))return;
      hit.copy(at);
      if(finite(incoming))ray.copy(incoming);else ray.set(0,0,1);
      if(ray.lengthSq()<1e-8)ray.set(0,0,1);ray.normalize();
      if(finite(outward))n.copy(outward);else n.copy(ray).negate();
      if(n.lengthSq()<1e-8)n.copy(ray).negate();n.normalize();
      // Keep the grazing component of the incoming motion. The outward component
      // starts at the skin and projects the burst into visible space.
      tangent.copy(ray).addScaledVector(n,-ray.dot(n));
      const grazing=Math.min(1,tangent.length());
      if(grazing<.01){
        aim.set(Math.abs(n.y)>.9?1:0,Math.abs(n.y)>.9?0:1,0);
        tangent.crossVectors(n,aim);
      }
      tangent.normalize();side.crossVectors(n,tangent).normalize();
      const player=kind==='touch',head=!player&&zone==='head';
      const limb=!player&&zone&&/^(arm|fore|hand|thigh|shin|foot)[LR]$/.test(zone);
      const [baseCount,speed,size]=patterns[kind]||patterns.pistol;
      const count=baseCount+(head?12:limb?5:0);
      // Rotate the fan around the impact normal. Head hits open into a radial
      // crown; limb hits produce two longer side jets. Both clear the reticle.
      const fanRotation=player?0:random()*Math.PI*2;
      for(let i=0;i<count;i++){
        const d=acquire(),lead=i<(player?3:head?8:5),near=!lead&&i%4===0;
        let angle=(i+random()*.72)*2.39996323+fanRotation;
        if(limb&&lead)angle=fanRotation+(i%2)*Math.PI+(random()-.5)*.62;
        const spread=((lead?.34:.53)+random()*(lead?.48:.73))*(head?2.45:limb?1.85:player?1:1.55);
        const radial=random()*.72+.34,drift=grazing*(.96+random()*.43);
        d.v.copy(n).multiplyScalar(radial)
           .addScaledVector(tangent,Math.cos(angle)*spread+drift)
           .addScaledVector(side,Math.sin(angle)*spread);
        d.v.y+=.10+random()*.34+(head?.30:0);
        // A low hit beneath a limb must still leave the outward-facing side.
        const inward=d.v.dot(n);if(inward<.12)d.v.addScaledVector(n,.12-inward);
        d.v.normalize().multiplyScalar(speed*(near?.16+random()*.28:.66+random()*.87)
            *(head?1.36:limb&&lead?1.23:1));
        d.p.copy(hit).addScaledVector(n,.022+random()*.012);
        d.width=size*(lead?.019+random()*.013:.009+random()*(near?.012:.016))*(head?1.23:1);
        d.stretch=(lead?1.18+random()*.34:.90+random()*.66)*(!player&&lead?1.68:1);
        // At a metre from the lens the leading jets must still read as fine
        // filaments. Their length follows velocity, not the width of the head.
        if(burst){d.width*=lead?.19:.29;d.stretch*=lead?2.45:1.7}
        d.anchor=lead;d.player=player;
        d.t=0;d.life=.59+random()*.34+(player?0:.18);d.floor=Number.isFinite(floor)?floor:-Infinity;
        d.sampled=false;d.settled=false;d.onWall=false;d.color=(random()*colors.length)|0;
        d.drag=.52+random()*.43;d.rotation=random()*Math.PI*2;
        d.axis.copy(d.v).normalize();
        // One horizontal obstruction query per drop. Do not query the entire scene
        // every simulation tick; room doors and walls enclose a short-lived burst.
        const hs=Math.hypot(d.v.x,d.v.z);
        d.clearance=Infinity;
        if(world?.bloodDistance&&hs>.01){
          flatDir.set(d.v.x/hs,0,d.v.z/hs);
          const range=hs*d.life,clear=world.bloodDistance(d.p,flatDir,range);
          if(Number.isFinite(clear)&&clear<range-.006)d.clearance=Math.max(0,clear-.014);
        }
        if(!player&&!burst&&i<(head?6:limb?4:3)){
          const life=head?.32:.26;
          aim.copy(d.v).multiplyScalar(Math.min(.64,d.clearance/Math.max(.001,hs*life)));
          if(Number.isFinite(d.floor))aim.y=Math.max(aim.y,(d.floor+.02-d.p.y)/life+.30);
          const w=(head?.42:limb?.33:.31)*size*(1-.055*i);
          haze.push(d.p,aim,life,w,w*.76,1.35,i%2?0xa71322:0x791827,.85,4,-1.7);
        }
        active.push(d);
      }
      if(!player)haze.step(0);
      step(0);
    }
    function step(dt){
      let count=0;
      for(let i=active.length-1;i>=0;i--){
        const d=active[i];d.t+=dt;
        if(d.t>=d.life){spares.push(d);active.splice(i,1);continue;}
        if(!d.settled){
          const damping=Math.max(0,1-d.drag*dt);
          d.v.x*=damping;d.v.z*=damping;
          const horizontal=Math.hypot(d.v.x,d.v.z)*dt;
          if(horizontal>0){
            const fraction=Math.min(1,d.clearance/horizontal);
            d.p.x+=d.v.x*dt*fraction;d.p.z+=d.v.z*dt*fraction;
            d.clearance=Math.max(0,d.clearance-horizontal);
            if(fraction<1){d.v.x=0;d.v.z=0;d.onWall=true;}
          }
          d.p.y+=d.v.y*dt-3.85*dt*dt;d.v.y-=7.70*dt;
          if(!d.sampled&&Number.isFinite(d.floor)&&d.v.y<0&&d.p.y<d.floor+.40){
            d.floor=world?.bloodFloor?.(d.p.x,d.p.z,d.floor)??d.floor;d.sampled=true;
          }
          if(d.p.y<-.06&&world?.bleed?.(d.p.x,d.p.z,d.p.y,.12)){spares.push(d);active.splice(i,1);continue;}
          if(d.p.y<=d.floor+.008){
            d.p.y=d.floor+.008;d.settled=true;
            d.life=Math.max(d.life,d.t+.47+(.21*d.color/5));
          }else if(d.v.lengthSq()>.025)d.axis.copy(d.v).normalize();
        }
        const fade=Math.min(1,(d.life-d.t)/.16);
        const w=Math.max(.0005,d.width*Math.sqrt(fade));
        transform.position.copy(d.p);
        if(d.settled){
          transform.rotation.set(0,d.rotation,0);
          transform.scale.set(w*1.67,.008*fade,w*1.19);
        }else{
          transform.quaternion.setFromUnitVectors(up,d.axis);
          transform.scale.set(w,w*d.stretch*(.77+.22*Math.min(2.4,d.v.length())),w*(d.onWall?.73:.92));
        }
        transform.updateMatrix();mesh.setMatrixAt(count,transform.matrix);
        const palette=d.player?(d.settled?floorColors:colors):(d.settled?driedColors:brightColors);
        mesh.setColorAt(count,palette[d.color]);count++;
      }
      mesh.count=count;mesh.visible=count!==0||!pipelineReady;
      if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
    }
    function dispose(){mesh.dispose();geo.dispose();mat.map.dispose();mat.dispose();}
    return {splash,step,dispose,material:mat};
  }
  // Ballistic blood droplets: one InstancedMesh, struct-of-arrays state, hard cap.
  // Shares the splash material (same GPU program). A landing drop may leave a stain.
  function bloodDroplets(group,world,material,random){
    const cap=600,geo=new T.LatheGeometry([[0,-1],[.24,-.45],[.75,.1],[.86,.45],[.54,.79],[0,.92]].map(([x,y])=>new T.Vector2(x,y)),6);
    const mesh=new T.InstancedMesh(geo,material,cap);mesh.name='Gocce';mesh.count=0;mesh.frustumCulled=false;mesh.visible=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const tones=[0x930814,0xb40e1e,0x70060f,0xcb101c,0x920615,0x580509].map(c=>new T.Color(c));
    for(let i=0;i<cap;i++)mesh.setColorAt(i,tones[i%tones.length]);
    group.add(mesh);
    const P=new Float32Array(cap*3),V=new Float32Array(cap*3),F=new Float32Array(cap),A=new Float32Array(cap),S=new Float32Array(cap),L=new Float32Array(cap),G=new Uint8Array(cap);
    let n=0,dirty=false;
    const m=mesh.instanceMatrix.array,main=new T.Vector3();
    const tangent=new T.Vector3(),side=new T.Vector3(),jet=new T.Vector3(),mark=new T.Vector3();
    // Flight and rebound share the same pool as the smaller secondary drops.
    const from=new T.Vector3(),direction=new T.Vector3(),jitter=fxRandom(0x97e305);
    const WET=1,LEAD=4,JET=8;
    let recycle=0;
    function kill(i){
      const j=--n;if(i===j)return;
      P[i*3]=P[j*3];P[i*3+1]=P[j*3+1];P[i*3+2]=P[j*3+2];V[i*3]=V[j*3];V[i*3+1]=V[j*3+1];V[i*3+2]=V[j*3+2];
      F[i]=F[j];A[i]=A[j];S[i]=S[j];L[i]=L[j];G[i]=G[j];
    }
    // Each live contact emits a forward fan and a complete ring of side jets.
    // Use a separate stream from gore/burst, which can differ on the guest.
    function impact(at,dir,normal){
      if(!world?.bloodProbe||!world.bloodMark||!at||!Number.isFinite(at.x+at.y+at.z))return;
      main.set(dir?.x||0,dir?.y||0,dir?.z||0);
      if(main.lengthSq()<1e-6&&normal)main.copy(normal).negate();
      if(!(main.lengthSq()>1e-6))main.set(0,0,1);
      main.normalize();
      const heading=Math.atan2(main.z,main.x),horizontal=Math.hypot(main.x,main.z),low=host.UTQuality?.low;
      const medium=host.UTQuality?.medium,fan=low?3:medium?4:6,ring=low?8:medium?12:16,phase=jitter()*.25;
      for(let k=0;k<fan+ring;k++){
        const i=n<cap?n++:recycle++%cap,o=i*3,forward=k<fan;
        const yaw=heading+(forward?(k===0?0:(jitter()-.5)*.95):phase+(k-fan+(jitter()-.5)*.45)*Math.PI*2/ring);
        const speed=forward?9.8+jitter()*2.8:5.7+jitter()*4.1;
        const planar=forward?horizontal*speed:speed;
        V[o]=Math.cos(yaw)*planar;V[o+2]=Math.sin(yaw)*planar;
        V[o+1]=forward?main.y*speed+(k===0?.8:(jitter()-.33)*4.7):jitter()*6.1-1.6;
        P[o]=at.x;P[o+1]=at.y;P[o+2]=at.z;
        F[i]=-Infinity;G[i]=JET;A[i]=0;L[i]=1.25;
        S[i]=forward?.034+jitter()*.017:.019+jitter()*.015;
      }
      dirty=true;
    }
    // Blood carried by a blade. It leaves the wound with the speed of the
    // edge and, thrown outwards as the arc goes on, opens into a thin sheet
    // in the plane of the cut: the fan starts along `dir` (velocity of the
    // edge) and bends towards `out` (away from the swordsman). power 0..1.5,
    // length: metres of blade it leaves from.
    const sheetOut=new T.Vector3(),sheetN=new T.Vector3();
    function slash(at,dir,out,power=1,floor=-Infinity,length=.18){
      if(!at||!dir||!Number.isFinite(at.x+at.y+at.z+dir.x+dir.y+dir.z))return 0;
      main.copy(dir);if(main.lengthSq()<1e-8)return 0;main.normalize();
      sheetOut.set(out?.x||0,out?.y||0,out?.z||0).addScaledVector(main,-(main.x*(out?.x||0)+main.y*(out?.y||0)+main.z*(out?.z||0)));
      if(sheetOut.lengthSq()<1e-6)sheetOut.set(-main.z,.15,main.x);
      sheetOut.normalize();sheetN.crossVectors(main,sheetOut);
      const count=Math.round(84*power*(host.UTQuality?.low?.5:host.UTQuality?.medium?.75:1));
      for(let k=0;k<count;k++){
        const i=n<cap?n++:recycle++%cap,o=i*3,u=k/count,heavy=k%7===0;
        // Ligaments: drops of the same thread share the heading, the later
        // ones slower, so the sheet reads as streaks and not as a cloud.
        const thread=k%7/7,a=-.10+1.05*Math.pow(u,1.35)+(random()-.5)*.05,ca=Math.cos(a),sa=Math.sin(a);
        const sp=(7.6-3.4*u)*(1-.42*thread)*(.88+random()*.24)*(.72+.28*Math.min(1.2,power)),lean=(random()-.5)*.13;
        V[o]=(main.x*ca+sheetOut.x*sa+sheetN.x*lean)*sp;
        V[o+1]=(main.y*ca+sheetOut.y*sa+sheetN.y*lean)*sp+.55+random()*.35;
        V[o+2]=(main.z*ca+sheetOut.z*sa+sheetN.z*lean)*sp;
        // Spread over the width of the body the edge has crossed.
        const back=-.20*random(),wide=(random()-.4)*length;
        P[o]=at.x+main.x*back+sheetOut.x*wide;P[o+1]=at.y+main.y*back+sheetOut.y*wide;P[o+2]=at.z+main.z*back+sheetOut.z*wide;
        F[i]=Number.isFinite(floor)?floor:-Infinity;A[i]=0;
        if(heavy){G[i]=JET;S[i]=.022+random()*.020;L[i]=1.4}
        else{G[i]=k%3===0?LEAD:0;S[i]=.008+random()*.012;L[i]=2.2}
      }
      dirty=true;return count;
    }
    function spray(at,dir,count,speed=2.6,spread=.55,floor=-Infinity,radial=false){
      if(!at||!Number.isFinite(at.x+at.y+at.z))return 0;
      count=Math.max(0,Math.min(60,Math.round(count*(host.UTQuality?.low ? .55 : host.UTQuality?.medium ? .78 : 1))));
      main.set(dir?.x||0,dir?.y||0,dir?.z||0);if(main.lengthSq()<1e-6)main.set(0,.3,1);main.normalize();
      if(radial){
        tangent.set(Math.abs(main.y)>.9?1:0,Math.abs(main.y)>.9?0:1,0).cross(main).normalize();
        side.crossVectors(main,tangent);
      }
      for(let k=0;k<count;k++){
        // At the cap the oldest airborne slot is reused.
        const i=n<cap?n++:recycle++%cap;
        const sp=speed*(.35+random()*.9),r=spread*Math.sqrt(random()),a=random()*6.283;
        let vx=main.x+(random()-.5)*2*r,vy=main.y+(random()-.5)*2*r+random()*.35,vz=main.z+(random()-.5)*2*r;
        const l=Math.hypot(vx,vy,vz)||1;vx=vx/l*sp+Math.cos(a)*r*.4;vy=vy/l*sp;vz=vz/l*sp+Math.sin(a)*r*.4;
        if(radial){
          // Five droplets follow each leading ligament, with a decreasing
          // initial speed and slight divergence as the jet breaks apart.
          const lane=k%5;
          if(!lane){
            const angle=Math.floor(k/5)*2.39996323+random()*.19;
            jet.copy(tangent).multiplyScalar(Math.cos(angle)).addScaledVector(side,Math.sin(angle))
               .addScaledVector(main,random()*1.4-.75).normalize().multiplyScalar(speed*(.73+random()*.47));
            jet.y+=.56;
          }
          const scale=1-lane*.13;
          vx=jet.x*scale+.14*(random()-.5);vy=jet.y*scale+.14*(random()-.5);vz=jet.z*scale+.14*(random()-.5);
        }
        P[i*3]=at.x+(random()-.5)*.06;P[i*3+1]=at.y+(random()-.5)*.06;P[i*3+2]=at.z+(random()-.5)*.06;
        V[i*3]=vx;V[i*3+1]=vy;V[i*3+2]=vz;
        F[i]=Number.isFinite(floor)?floor:-Infinity;G[i]=k%5===0?LEAD:0;A[i]=0;L[i]=2.6;
        S[i]=radial?(G[i]?.010+random()*.004:.003+random()*.005):.005+random()*.011;
      }
      dirty=true;return count;
    }
    function land(i,hit){
      const n=hit.normal,p=hit.point,o=i*3;
      if(!n||!p||hit.kind==='door'||(!n.x&&!n.y&&!n.z))return false;
      const primary=G[i]===JET;
      if(!primary&&G[i]!==LEAD)return false;
      const dot=V[o]*n.x+V[o+1]*n.y+V[o+2]*n.z;
      // Faster, heavier impacts make broader stains. Grazing hits elongate
      // along the dominant tangent, and the long runs always point downhill.
      const size=S[i]*(primary?36:20)*(.68+Math.min(.5,-dot*.047))*(1-.38*Math.min(1,A[i]));
      const vertical=Math.abs(n.y)<.2;
      const aspect=vertical?Math.max(.5,Math.min(1.6,1+(.53-Math.abs(direction.y))*(1+direction.dot(n))*1.6)):1;
      if(!world.bloodMark?.(hit,size,aspect)||!primary||dot>=-1.2)return false;
      if(vertical&&size>.87)world.bloodStreak?.(hit,size*.28,size*.76);
      // A low-energy satellite peels off the splash and may land once more.
      P[o]=p.x+n.x*.006;P[o+1]=p.y+n.y*.006;P[o+2]=p.z+n.z*.006;
      V[o]=(V[o]-1.6*dot*n.x)*.22;V[o+1]=(V[o+1]-1.6*dot*n.y)*.22+.24;V[o+2]=(V[o+2]-1.6*dot*n.z)*.22;
      G[i]=LEAD;S[i]*=.31;A[i]=0;L[i]=.86;
      return true;
    }
    function step(dt){
      if(!n&&!dirty)return;
      const steps=Math.max(1,Math.ceil(dt/.05)),h=dt/steps;
      for(let i=n-1;i>=0;i--){
        A[i]+=dt;
        if(A[i]>=L[i]){kill(i);continue}
        if(G[i]===WET||dt<=0)continue;
        const o=i*3;
        // Sweep short chords of the ballistic arc, including on slow frames.
        // Consume bloodProbe's shared record now, before the next grid query.
        let stopped=false;
        for(let j=0;j<steps;j++){
          from.fromArray(P,o);
          direction.set(V[o],V[o+1]-4.905*h,V[o+2]);
          const speed=direction.length();
          V[o+1]-=9.81*h;
          const hit=speed>0&&world?.bloodProbe?.(from,direction.multiplyScalar(1/speed),speed*h);
          if(hit){
            if(!land(i,hit))kill(i);
            stopped=true;break;
          }
          P[o]+=V[o]*h;P[o+1]+=(V[o+1]+4.905*h)*h;P[o+2]+=V[o+2]*h;
          // Through the surface: a ring, and the drop opens in the water.
          if(P[o+1]<-.06&&world?.bleed?.(P[o],P[o+2],P[o+1],G[i]===JET?.34:G[i]===LEAD?.16:.05)){
            if(G[i]===JET)world.splash(P[o],P[o+2],.22);
            kill(i);stopped=true;break;
          }
        }
        if(stopped||world?.bloodProbe)continue;
        // The isolated FX preview supplies a floor but no world grid.
        if(P[o+1]<=F[i]+.006){
          P[o+1]=F[i]+.006;L[i]=A[i]+.45+random()*.3;
          if(G[i]===LEAD)world?.bloodStain?.(mark.set(P[o],F[i],P[o+2]),.036+S[i]*3);
          G[i]=WET;
        }
      }
      for(let i=0;i<n;i++){
        const o=i*3,b=i*16,s=S[i];
        if(G[i]===WET){
          // Flattened on the floor: a short-lived wet dot.
          const fade=Math.min(1,(L[i]-A[i])/.2);
          m[b]=s*1.9*fade;m[b+1]=0;m[b+2]=0;m[b+3]=0;m[b+4]=0;m[b+5]=.0015;m[b+6]=0;m[b+7]=0;m[b+8]=0;m[b+9]=0;m[b+10]=s*1.9*fade;m[b+11]=0;
        }else{
          let vx=V[o],vy=V[o+1],vz=V[o+2];const sp=Math.hypot(vx,vy,vz);
          if(sp<1e-4){vx=0;vy=1;vz=0}else{vx/=sp;vy/=sp;vz/=sp}
          // Basis: y along the velocity (stretched), x/z perpendicular.
          let ax=vy*0-vz*1,az=vx*1-vy*0,ay=0;
          if(Math.abs(vy)>.98){ax=1;ay=0;az=0}
          let al=Math.hypot(ax,ay,az)||1;ax/=al;ay/=al;az/=al;
          const cx=ay*vz-az*vy,cy=az*vx-ax*vz,cz=ax*vy-ay*vx,st=s*(1.1+Math.min(6,sp*(G[i]===LEAD?1.4:.69)));
          m[b]=ax*s;m[b+1]=ay*s;m[b+2]=az*s;m[b+3]=0;
          m[b+4]=vx*st;m[b+5]=vy*st;m[b+6]=vz*st;m[b+7]=0;
          m[b+8]=cx*s;m[b+9]=cy*s;m[b+10]=cz*s;m[b+11]=0;
        }
        m[b+12]=P[o];m[b+13]=P[o+1];m[b+14]=P[o+2];m[b+15]=1;
      }
      mesh.count=n;mesh.visible=n>0;mesh.instanceMatrix.needsUpdate=n>0||dirty;dirty=false;
    }
    return {spray,slash,impact,step,get count(){return n},dispose(){mesh.dispose();geo.dispose()}};
  }
  // A local sequence keeps cosmetic variation out of the encounter RNG.
  function fxRandom(seed){
    return function(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296};
  }
  function repeatMap(bytes,size){
    const t=new T.DataTexture(bytes,size,size,T.RGBAFormat);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
    t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
  }
  function fibreNormals(){
    const N=128,bytes=new Uint8Array(N*N*4),random=fxRandom(381);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const u=x*6.2831853/N,v=y*6.2831853/N,i=4*(y*N+x);
      const fibre=u*19+1.7*Math.sin(v+2*u)+.5*Math.sin(4*v-3*u);
      const a=.32*Math.cos(fibre)+.15*Math.cos(2*fibre)+.10*(random()-.5);
      const b=.13*Math.sin(v*8+u*3)+.08*Math.sin(fibre-3*v)+.12*(random()-.5);
      const s=127/Math.hypot(a,b,1);
      bytes[i]=128+a*s;bytes[i+1]=128+b*s;bytes[i+2]=128+s;bytes[i+3]=255;
    }
    return repeatMap(bytes,N);
  }
  function tornGeometry(kind){
    const geo=new T.IcosahedronGeometry(1,2),p=geo.attributes.position;
    const colors=new T.BufferAttribute(new Float32Array(p.count*3),3);
    const red=new T.Color(0xa80c0c),dark=new T.Color(0x3d0303),ivory=new T.Color(0xd4c5a9),tone=new T.Color();
    // Non-indexed triangles share the same deformation at each seam. Keep the
    // original UVs for the fibres and average normals only at coincident vertices.
    const normals=new Map(),shared=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),t=.5+.5*y;
      const key=Math.round(x*10000)+','+Math.round(y*10000)+','+Math.round(z*10000);
      if(!normals.has(key))normals.set(key,new T.Vector3());
      shared.push(normals.get(key));
      const strand=Math.sin(11*x+4*z+kind*3+1.8*y),cut=Math.sin(17*z+7*x-3*y+kind);
      const r=1+.17*strand+.12*cut+.06*Math.sin(21*y+9*x);
      let X,Y,Z,bone=0;
      if(kind===0){ // torn muscle bundle
        X=.62*x*r*(1-.55*t)+.16*y*y;Y=1.35*y+.24*strand*t;Z=.55*z*r+.11*Math.sin(4*y);
        bone=Math.max(0,(t-.74)*2.4+.14*cut);
      }else if(kind===1){ // curled, scalloped sheet
        X=x*r*.92;Y=.91*y+.32*cut*x;Z=.17*z*r+.49*x*x-.28*y*y+.09*strand;
      }else if(kind===2){ // curved rib with a jagged end
        X=.24*x*r+.55*y*y-.15;Y=1.39*y+.14*cut;Z=.17*z*r+.13*x*y;
        bone=.84+.13*strand-.56*Math.max(0,-y);
      }else if(kind===3){ // lobed knot with a narrow connective tail
        X=.84*x*r*(1-.78*t*t);Y=.87*y+.7*t*t*t+.16*cut;Z=.74*z*r*(1-.8*t)+.17*y;
        bone=Math.max(0,(t-.68)*2.9);
      }else{ // split, tapered sliver
        X=.36*x*r*(1-.72*t)+.12*y;Y=1.12*y+.32*strand*(1-t);Z=.27*z*r+.21*Math.abs(x);
        bone=.52+.29*cut+.17*y;
      }
      p.setXYZ(i,X,Y,Z);
      tone.lerpColors(dark,red,.48+.26*strand+.19*cut).lerp(ivory,Math.min(1,Math.max(0,bone)));
      colors.setXYZ(i,tone.r,tone.g,tone.b);
    }
    geo.setAttribute('color',colors);geo.computeVertexNormals();
    const n=geo.attributes.normal,tmp=new T.Vector3();
    for(let i=0;i<n.count;i++)shared[i].add(tmp.fromBufferAttribute(n,i));
    for(let i=0;i<n.count;i++){
      tmp.fromBufferAttribute(n,i).lerp(shared[i].normalize(),kind===2||kind===4?.48:.88).normalize();
      n.setXYZ(i,tmp.x,tmp.y,tmp.z);
    }
    geo.computeBoundingSphere();return geo;
  }
  function OrganicGibsPool(group,world,random){
    const normalMap=fibreNormals();
    const material=new T.MeshStandardMaterial({roughness:.12,metalness:0,vertexColors:true,normalMap,normalScale:new T.Vector2(.72,.72)});
    const kinds=[50,50,20,50,20].map((cap,kind)=>{
      const geo=tornGeometry(kind),mesh=new T.InstancedMesh(geo,material,cap);
      mesh.name='OrganicGibsPool '+kind;mesh.count=0;mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(mesh);
      const items=Array.from({length:cap},(_,slot)=>({slot,p:new T.Vector3(),v:new T.Vector3(),q:new T.Quaternion(),
        s:new T.Vector3(),axis:new T.Vector3(),rest:true}));
      return {geo,mesh,items,cap,serial:0};
    });
    const obj=new T.Object3D(),spinQ=new T.Quaternion(),flat=new T.Vector3(),mark=new T.Vector3();
    let moving=0,total=0,revision=world?.floorRevision;
    function add(kind,at,v,size,floor){
      const k=kinds[kind],slot=k.serial++%k.cap,g=k.items[slot];
      if(g.rest)moving++;
      if(k.mesh.count<k.cap){k.mesh.count++;total++}
      g.p.copy(at);g.v.copy(v);
      g.s.set(size*(.72+random()*.4),size*(.78+random()*.55),size*(.66+random()*.42));
      g.q.set(random()-.5,random()-.5,random()-.5,random()-.5).normalize();
      g.axis.set(random()-.5,random()-.5,random()-.5).normalize();g.spin=5+random()*11;
      g.floor=Number.isFinite(floor)?floor:at.y-1.2;g.bounces=0;g.rest=false;g.age=0;
      const hs=Math.hypot(v.x,v.z);g.clear=Infinity;
      if(world?.bloodDistance&&hs>.01){
        flat.set(v.x/hs,0,v.z/hs);const r=hs*1.5,h=world.bloodDistance(at,flat,r);
        if(Number.isFinite(h)&&h<r-.01)g.clear=Math.max(0,h-.05);
      }
      write(k,g);
    }
    function write(k,g){
      obj.matrix.compose(g.p,g.q,g.s);
      if(g.age<.04)obj.matrix.scale(flat.setScalar(.42+.58*g.age/.04));
      if(g.rest){
        // Seat the actual lowest vertex on the tread after the last bounce.
        const m=obj.matrix.elements,p=k.geo.attributes.position;
        let low=Infinity;
        for(let j=0;j<p.count;j++)low=Math.min(low,m[1]*p.getX(j)+m[5]*p.getY(j)+m[9]*p.getZ(j));
        m[13]=g.floor-low;
      }
      k.mesh.setMatrixAt(g.slot,obj.matrix);k.mesh.instanceMatrix.needsUpdate=true;
    }
    function step(dt){
      const changed=revision!==world?.floorRevision;
      if(!moving&&!changed)return;
      revision=world?.floorRevision;
      for(const k of kinds){
        for(let i=k.mesh.count-1;i>=0;i--){
          const g=k.items[i];
          if(g.rest){
            if(!changed||!g.s.x||!world?.bloodFloor||world.bloodFloor(g.p.x,g.p.z,g.floor)>=g.floor-.025)continue;
            // A slab was breached below a previously settled fragment.
            g.rest=false;g.age=.1;g.bounces=0;moving++;
          }
          g.age+=dt;
          g.v.y-=9.6*dt;
          const hx=g.v.x*dt,hz=g.v.z*dt,h=Math.hypot(hx,hz);
          if(h>0){const f=Math.min(1,g.clear/h);g.p.x+=hx*f;g.p.z+=hz*f;g.clear=Math.max(0,g.clear-h);if(f<1){g.v.x*=-.3;g.v.z*=-.3;g.clear=.04}}
          g.p.y+=g.v.y*dt;
          spinQ.setFromAxisAngle(g.axis,g.spin*dt);g.q.premultiply(spinQ);
          const base=world?.bloodFloor?.(g.p.x,g.p.z,g.floor)??g.floor,ground=base+g.s.y*.55;
          if(g.p.y<=ground&&g.v.y<0){
            g.p.y=ground;g.bounces++;
            g.floor=ground-g.s.y*.55;
            if(g.bounces===1&&random()<.45)world?.bloodStain?.(mark.set(g.p.x,g.floor,g.p.z),.1+g.s.x*1.6);
            if(g.bounces>=4||Math.abs(g.v.y)<.7){g.rest=true;g.v.set(0,0,0)}
            else{g.v.y*=-.36;g.v.x*=.55;g.v.z*=.55;g.spin*=.5}
          }
          if(g.age>7){
            g.rest=true;
            if(!Number.isFinite(base)){g.floor=-100;g.s.set(0,0,0)}
          }
          write(k,g);
          if(g.rest)moving--;
        }
      }
    }
    function dispose(){
      for(const k of kinds){k.mesh.dispose();k.geo.dispose()}
      normalMap.dispose();material.dispose();
    }
    return {add,step,get count(){return total},dispose};
  }
  // Hats, toupees, glasses and earpieces knocked off a head: a few reused meshes
  // that tumble, bounce and stay on the floor until they are needed again.
  function flyingGadgets(group,world,random){
    const COUNT=8,LIFE=9,items=[];
    const spin=new T.Quaternion(),flat=new T.Vector3();
    const blank=new T.BufferGeometry(),idle=new T.MeshBasicMaterial();
    for(let i=0;i<COUNT;i++){
      const mesh=new T.Mesh(blank,idle);mesh.name='accessorio in volo';mesh.visible=false;group.add(mesh);
      items.push({mesh,v:new T.Vector3(),axis:new T.Vector3(),age:LIFE,rest:true,spin:0,clear:0,floor:0,bounces:0});
    }
    let serial=0,live=0;
    function add(source,dir,floor){
      const g=items[serial];
      serial=(serial+1)%COUNT;
      if(g.age>=LIFE)live++;
      const m=g.mesh;
      m.geometry=source.geometry;m.material=source.material;
      source.updateWorldMatrix(true,false);source.matrixWorld.decompose(m.position,m.quaternion,m.scale);
      const h=Math.hypot(dir.x,dir.z)||1,speed=1.5+random()*1.1;
      g.v.set(dir.x/h*speed+(random()-.5)*.9,2.9+random()*1.1,dir.z/h*speed+(random()-.5)*.9);
      g.axis.set(random()-.5,random()-.5,random()-.5).normalize();g.spin=8+random()*8;
      g.age=0;g.rest=false;g.bounces=0;g.floor=Number.isFinite(floor)?floor:m.position.y-1.6;g.clear=Infinity;
      m.geometry.boundingBox||m.geometry.computeBoundingBox();
      // The origin is the neck joint, so the mesh lies on its own lowest point.
      const hs=Math.hypot(g.v.x,g.v.z);
      if(world?.bloodDistance&&hs>.01){
        flat.set(g.v.x/hs,0,g.v.z/hs);const r=hs*1.4,d=world.bloodDistance(m.position,flat,r);
        if(Number.isFinite(d)&&d<r-.01)g.clear=Math.max(0,d-.14);
      }
      m.visible=true;
    }
    // Lowest corner of the turned bounding box, relative to the mesh origin.
    function lowest(m){
      const b=m.geometry.boundingBox,q=m.quaternion,x=2*(q.x*q.y+q.w*q.z),y=1-2*(q.x*q.x+q.z*q.z),z=2*(q.y*q.z-q.w*q.x);
      return (Math.min(x*b.min.x,x*b.max.x)+Math.min(y*b.min.y,y*b.max.y)+Math.min(z*b.min.z,z*b.max.z))*m.scale.y;
    }
    function step(dt){
      if(!live)return;
      for(let i=0;i<items.length;i++){
        const g=items[i],m=g.mesh;
        if(g.age>=LIFE)continue;
        g.age+=dt;
        if(g.age>=LIFE){m.visible=false;live--;continue}
        if(g.rest)continue;
        g.v.y-=9.8*dt;
        const h=Math.hypot(g.v.x,g.v.z)*dt;
        if(h>0){const f=Math.min(1,g.clear/h);m.position.x+=g.v.x*dt*f;m.position.z+=g.v.z*dt*f;g.clear=Math.max(0,g.clear-h);if(f<1){g.v.x*=-.25;g.v.z*=-.25;g.clear=.06}}
        m.position.y+=g.v.y*dt;
        spin.setFromAxisAngle(g.axis,g.spin*dt);m.quaternion.premultiply(spin);
        const base=world?.bloodFloor?.(m.position.x,m.position.z,g.floor)??g.floor,ground=(Number.isFinite(base)?base:g.floor)-lowest(m);
        if(m.position.y<=ground&&g.v.y<0){
          m.position.y=ground;g.bounces++;
          if(g.bounces>=4||Math.abs(g.v.y)<.8){g.rest=true;m.position.y=ground+.004}
          else{g.v.y*=-.38;g.v.x*=.55;g.v.z*=.55;g.spin*=.45}
        }
      }
    }
    function dispose(){for(const g of items)g.mesh.removeFromParent();blank.dispose();idle.dispose();live=0}
    return {add,step,dispose,get count(){return live}};
  }
  // The effects' flash light (shots, impacts, blasts) lives in the scene for the whole
  // session: created with the atmosphere at startup and shared by every level, so the
  // light count, and with it every lit shader program, never changes between levels.
  const flashLights=new WeakMap(),muzzlePools=new WeakMap();
  const MUZZLE_POOL_SIZE=4,MUZZLE_FADE_TIME=.075;
  function sharedFlash(scene){
    let l=flashLights.get(scene);
    if(!l){l=new T.PointLight(0xffc984,0,3.8,2);l.name='Lampo effetti';scene.add(l);flashLights.set(scene,l)}
    l.intensity=0;l.distance=3.8;
    return l;
  }
  function sharedMuzzlePool(scene){
    let pool=muzzlePools.get(scene);
    if(!pool){
      pool={slots:[],cursor:0,limit:MUZZLE_POOL_SIZE};
      for(let i=0;i<MUZZLE_POOL_SIZE;i++){
        const l=new T.PointLight(0xffa448,0,6.5,2);
        l.name='Vampa volata '+(i+1);
        scene.add(l);
        pool.slots.push({light:l,age:0,peak:0,active:false});
      }
      muzzlePools.set(scene,pool);
    }
    return pool;
  }
  // Background debris can share an impact frame with the foreground effects.
  function fracturedChip(){
    const geo=new T.IcosahedronGeometry(.59,0),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      p.setXYZ(i,x*(1+.42*z)+.18*y,y*(.76+.53*x),z+.31*x*y);
    }
    geo.computeVertexNormals();return geo;
  }
  // Broken props use a few shared silhouettes. The top, raw fracture edge and
  // underside get separate face normals so even thin chips catch the torch.
  function shardGeometry(outline,bow=0){
    const positions=[],colors=[],uv=[],vertices=[];
    const upper=[],lower=[];
    const point=(x,z,h)=>{
      const p=[x,h+bow*x*x,z];vertices.push(p);return p;
    };
    for(const [x,z] of outline){upper.push(point(x,z,.5));lower.push(point(x,z,-.5))}
    const top=point(0,0,.5),bottom=point(0,0,-.5);
    function tri(a,b,c,shade){
      for(const p of [a,b,c]){
        positions.push(...p);colors.push(shade,shade,shade);
        uv.push(p[0]+.5,p[2]+.5);
      }
    }
    for(let i=0;i<outline.length;i++){
      const j=(i+1)%outline.length;
      tri(top,upper[j],upper[i],.94+(i%3)*.035);
      tri(bottom,lower[i],lower[j],.78);
      tri(lower[i],upper[i],upper[j],1.38);
      tri(lower[i],upper[j],lower[j],1.27);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();geo.computeBoundingSphere();
    return {geo,vertices};
  }
  function brokenGrain(){
    const n=64,bytes=new Uint8Array(n*n*4),noise=fxRandom(10031);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const k=(y*n+x)*4,u=x*6.283/n,v=y*6.283/n;
      const line=v*11+1.6*Math.sin(v+u)+.37*Math.sin(2*u);
      const c=203+23*Math.sin(line)+12*Math.cos(line*2)+18*noise();
      bytes[k]=c;bytes[k+1]=c;bytes[k+2]=c;bytes[k+3]=255;
    }
    return repeatMap(bytes,n);
  }
  function createPropFragmentPool(group,world,glints){
    const random=fxRandom(2384),grain=brokenGrain();
    const matte=new T.MeshStandardMaterial({roughness:.81,vertexColors:true});
    const timber=new T.MeshStandardMaterial({map:grain,roughness:.72,vertexColors:true});
    const glaze=new T.MeshStandardMaterial({roughness:.39,vertexColors:true});
    const crystal=new T.MeshStandardMaterial({roughness:.13,metalness:.22,vertexColors:true,
      emissive:0x10232b,transparent:true,opacity:.77,depthWrite:false});
    const color=new T.Color(),matrix=new T.Matrix4(),euler=new T.Euler(),spinQ=new T.Quaternion(),dir=new T.Vector3();
    const batches=[];
    // Separate rings keep tiny splinters from recycling the large, identifiable parts.
    function pool(name,cap,material,shape){
      const mesh=new T.InstancedMesh(shape.geo,material,cap);
      mesh.name='Frammenti '+name;mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.setColorAt(0,color);
      mesh.onAfterRender=()=>{if(!mesh.count)mesh.visible=false};
      group.add(mesh);
      const items=Array.from({length:cap},(_,slot)=>({slot,p:new T.Vector3(),v:new T.Vector3(),
        q:new T.Quaternion(),settled:new T.Quaternion(),s:new T.Vector3(),axis:new T.Vector3(),rest:true}));
      const batch={mesh,items,cap,serial:0,vertices:shape.vertices};
      batches.push(batch);return batch;
    }
    const board=pool('legno',140,timber,shardGeometry([
      [-.50,-.49],[.47,-.5],[.38,-.34],[.51,-.22],[.36,-.03],[.46,.22],[.38,.49],
      [-.49,.5],[-.42,.26],[-.51,.18],[-.34,-.07],[-.48,-.25]]));
    const clay=pool('ceramica',146,glaze,shardGeometry([
      [-.5,-.4],[.23,-.5],[.51,-.17],[.4,.31],[-.15,.5],[-.46,.16]],3.8));
    const leaf=pool('foglie',60,matte,shardGeometry([
      [-.5,0],[-.2,-.37],[.1,-.5],[.45,-.08],[.57,.14],[.04,.43],[-.25,.25]],-2.5));
    const pane=pool('vetro',196,crystal,shardGeometry([
      [-.5,-.46],[.55,-.15],[.19,.06],[-.23,.52]],.15));
    const chip=pool('schegge',182,matte,shardGeometry([
      [-.5,-.29],[.46,-.49],[.35,.23],[-.23,.51],[-.41,.2]],.68));
    // Libri, faldoni, scatoloni, server e cassette: cadono interi e restano a terra.
    const loose={};
    if(host.UTKit?.material)for(const [name,cap] of [['tome',96],['carton',22],['blade',34],['tray',30]]){
      const geo=host.UTKit.geometry(T,name),m=geo&&host.UTKit.size(name),v=[];if(!m)continue;
      for(let i=0;i<8;i++)v.push([m.lo[0]+(i&1)*m.span[0],m.lo[1]+(i>>1&1)*m.span[1],m.lo[2]+(i>>2)*m.span[2]]);
      loose[name]=pool(name,cap,host.UTKit.material(T),{geo,vertices:v});
    }
    const cloths=[0x7d2a2c,0x2b4a35,0x23365e,0x6b4a2c,0x8a8378,0x3a3f45];
    const tones={wood:0xb08861,metal:0x708287,ceramic_foliage:0xbf7954,
      glass:0x9ecfd6,glass_tech:0x486873,fabric:0x667c79};
    let total=0,moving=0,revision=world?.floorRevision;
    function supportHeight(batch){
      const m=matrix.elements;
      let low=Infinity;
      for(const v of batch.vertices)low=Math.min(low,m[1]*v[0]+m[5]*v[1]+m[9]*v[2]);
      return .002-low;
    }
    function write(batch,f){
      matrix.compose(f.p,f.q,f.s);
      if(f.rest&&f.s.x){
        // Keep the true support point in the simulation. A later floor
        // breach can then restart the fall without a one-frame position jump.
        f.p.y=matrix.elements[13]=f.floor+supportHeight(batch);
      }
      batch.mesh.setMatrixAt(f.slot,matrix);
    }
    function reserve(batch){
      const f=batch.items[batch.serial++%batch.cap],mesh=batch.mesh;
      if(f.rest)moving++;
      if(mesh.count<batch.cap){mesh.count++;total++}
      f.rest=false;f.bounces=0;f.age=0;mesh.visible=true;
      return f;
    }
    function spawn(center,materialType='wood',count=6,origin=null,part=null){
      if(!center||!Number.isFinite(center.x+center.y+center.z))return;
      const kind=part?.kind,low=!!host.UTQuality?.low;
      const nick=kind==='chip',vase=kind==='vase'||materialType==='ceramic_foliage';
      const glass=kind==='glass'||kind==='pane'||materialType==='glass',table=kind==='table';
      const min=nick?2:glass?36:vase?34:table?25:16;
      const heap=kind==='module'&&loose[part.loose],whole=!heap?0:part.loose==='tome'?6:part.loose==='tray'?4:2;
      const n=Math.round((heap?whole+5:Math.min(nick?3:56,Math.max(min,count||0)))*(low ? .64 : host.UTQuality?.medium ? .82 : 1));
      const w=part?.width||(glass?1.8:table?1.7:.54),d=part?.depth||(glass?.03:table?.94:.54);
      const h=part?.height||(vase?1.08:glass?1.8:.86),base=center.y-h*.5;
      const tint=part?.tint??tones[materialType]??tones.wood;
      const span=Math.max(w,d),cols=Math.max(1,Math.min(n,Math.round(Math.sqrt(n*span/h)))),rows=Math.ceil(n/cols);
      const fallback=world?.footHeight?.(center.x,center.z,center.y)??base;
      for(let i=0;i<n;i++){
        const a=i*2.39996+random()*.42,cs=Math.cos(a),sn=Math.sin(a);
        let batch=chip,shade=tint;
        let x=0,y=0,z=0,sx=.07+random()*.11,sy=.014+random()*.023,sz=.015+random()*.04;
        let pitch=random()*2.9,yaw=a,roll=(random()-.5)*2.5;
        if(heap&&i<whole){
          batch=heap;sx=sy=sz=.85+random()*.25;pitch=(random()-.5)*.6;roll=(random()-.5)*.6;
          yaw=(part.facing||0)+(random()-.5)*.9;shade=part.loose==='tome'?cloths[Math.floor(random()*6)]:0xffffff;
          x=(random()-.5)*w*.7;y=(random()-.3)*h*.5;z=(random()-.5)*d*.7;
        }else if(nick){
          sx*=.67;sy*=.52;sz*=.61;
        }else if(table&&i<10){
          batch=board;
          if(i<4){
            // Legs start upright at the four corners, then tumble broadside.
            x=w*(i&1?.41:-.41);z=d*(i&2?.39:-.39);y=-h*.07;
            sx=h*.84;sy=sz=Math.min(.09,.09*Math.min(w,d)+.022);
            pitch=0;roll=1.53;shade=0x785337;
          }else{
            // Half-length sections of three boards retain the tabletop footprint.
            x=w*(i&1?.25:-.25);z=d*(Math.floor((i-4)/2)-1)/3;y=h*.44;
            sx=w*.51;sy=Math.min(.085,h*.105);sz=d*.33;
            pitch=0;yaw=i&1?Math.PI:0;roll=0;
          }
        }else if(vase){
          const radius=Math.min(.27,w*.49,d*.49);
          x=cs*radius*.82;z=sn*radius*.82;
          if(i<n*.64){
            batch=clay;pitch=1.49;yaw=-a+Math.PI*.5;roll=(random()-.5)*.8;
            sx=radius*(.29+random()*.54);sy=.015+random()*.01;sz=sx*(.58+random()*.56);
            y=h*(.055+random()*.33-.5);
          }else if(i<n*.84){
            batch=leaf;shade=i%2?0x54745f:0x79976a;
            y=h*(.08+random()*.26);sx=.32+random()*.28;sy=.012;sz=.06+random()*.08;
          }else{
            shade=0x513728;sx*=.53;sy*=1.6;y=-h*.11;
          }
        }else if(glass){
          batch=pane;
          const along=((i%cols+.18+random()*.64)/cols-.5)*span;
          x=w>=d?along:0;z=w>=d?0:along;
          y=((Math.floor(i/cols)+.19+random()*.62)/rows-.5)*h;
          sx=Math.min(.49,span/cols)*(.34+random()*.92);
          sz=Math.min(.55,h/rows)*(.48+random()*.85);sy=.006+random()*.008;
          pitch=1.57;yaw=w>=d?0:1.57;roll=(random()-.5)*2.8;
          shade=i%3?tint:0xd9fbff;
        }else{
          x=(random()-.5)*w*.85;y=table?h*.42:(random()-.5)*h*.86;z=(random()-.5)*d*.85;
          if(materialType==='wood'){
            sx*=1.8;sz*=.52;shade=i%3?tint:0xdeb27d;
            if(!table&&i<4){
              batch=board;sx=Math.min(1,span*.7);sz=.13+random()*.18;sy=.06;
            }
          }else if(materialType==='glass_tech'&&i%2){
            batch=pane;sy=.008;sz*=2;shade=0x93d1d9;
          }else if(materialType==='fabric'){sx*=1.6;sz*=2;sy*=2}
        }
        const f=reserve(batch),heavy=batch===board||batch===heap;
        f.p.set(center.x+x,center.y+y,center.z+z);f.s.set(sx,sy,sz);
        f.q.setFromEuler(euler.set(pitch,yaw,roll,'YXZ'));
        f.settled.setFromEuler(euler.set((random()-.5)*.1,yaw+random()*1.7,(random()-.5)*.1,'YXZ'));
        f.axis.set(random()-.5,random()-.5,random()-.5).normalize();
        f.spin=(heavy?3:7)*(1+random()*1.6);
        color.set(shade).multiplyScalar(.76+random()*.44);
        batch.mesh.setColorAt(f.slot,color);
        const speed=(heavy?.46:1.25)+random()*(heavy?.73:2.9);
        if(origin)dir.subVectors(f.p,origin);else dir.set(0,0,0);
        dir.y=0;dir.normalize();
        f.v.set((dir.x*.56+cs*.68)*speed,(heavy?.15:.52)+random()*(heavy?.77:2.05),(dir.z*.56+sn*.68)*speed);
        if(batch===leaf)f.v.multiplyScalar(.63);
        f.floor=Number.isFinite(fallback)?fallback:base;
        const horizontal=Math.hypot(f.v.x,f.v.z);
        f.clear=Infinity;
        // One horizontal sweep through the world's spatial index at emission.
        if(horizontal>.01){
          dir.set(f.v.x/horizontal,0,f.v.z/horizontal);
          const range=horizontal*1.6;
          const hit=world?.bloodDistance?.(f.p,dir,range)??world?.rayDistance?.(f.p,dir,range);
          if(Number.isFinite(hit)&&hit<range-.001)f.clear=Math.max(0,hit-Math.min(.25,sx*.4));
        }
        if(batch===pane&&i%(low?6:host.UTQuality?.medium?4:3)===0)glints.push(f.p,f.v,.14,.026,.13,-.45,0xc0eaff,.88,2,-9.8);
        write(batch,f);
        batch.mesh.instanceMatrix.needsUpdate=batch.mesh.instanceColor.needsUpdate=true;
      }
    }
    function step(dt){
      const changed=revision!==world?.floorRevision;
      if(!moving&&!changed)return;
      revision=world?.floorRevision;
      for(const batch of batches){
        let dirty=false;
        for(let i=0;i<batch.mesh.count;i++){
          const f=batch.items[i];
          if(f.rest){
            if(!changed||!f.s.x||!world?.bloodFloor||world.bloodFloor(f.p.x,f.p.z,f.floor)>=f.floor-.025)continue;
            // Another impact opened the floor under these pieces.
            f.rest=false;f.age=0;f.bounces=0;moving++;
          }
          dirty=true;f.age+=dt;
          f.v.y-=(batch===leaf?5.4:9.81)*dt;
          const h=Math.hypot(f.v.x,f.v.z)*dt;
          if(h>0){
            const fraction=Math.min(1,f.clear/h);
            f.p.x+=f.v.x*dt*fraction;f.p.z+=f.v.z*dt*fraction;
            f.clear=Math.max(0,f.clear-h);
            if(fraction<1){f.v.x*=-.23;f.v.z*=-.23;f.clear=.16}
          }
          f.p.y+=f.v.y*dt;
          spinQ.setFromAxisAngle(f.axis,f.spin*dt);f.q.premultiply(spinQ);
          if(f.bounces)f.q.slerp(f.settled,1-Math.exp(-dt*15));
          const floor=world?.bloodFloor?.(f.p.x,f.p.z,f.p.y)??f.floor;
          // A rotating leg can touch the floor long before its centre does.
          // Evaluate the lowest vertex only within one piece length of a floor.
          if(f.p.y<=floor+Math.max(f.s.x,f.s.y,f.s.z)+.01){
            matrix.compose(f.p,f.q,f.s);
            const ground=floor+supportHeight(batch);
            if(f.p.y<=ground){
              f.floor=floor;f.p.y=ground;
              if(f.v.y<0){
                f.bounces++;
                if(f.bounces>=3||f.v.y>-.84||batch===leaf){
                  f.q.copy(f.settled);f.rest=true;moving--;
                  f.v.set(0,0,0);
                }else{
                  f.v.y*=batch===board?-.25:-.34;f.v.x*=.48;f.v.z*=.48;f.spin*=.48;
                }
              }
            }
          }
          if(!f.rest&&f.age>4){
            // Unbounded void outside a level. Reclaim on the next ring pass.
            f.s.setScalar(0);f.rest=true;moving--;
          }
          write(batch,f);
        }
        if(dirty)batch.mesh.instanceMatrix.needsUpdate=true;
      }
    }
    function dispose(){
      for(const b of batches){b.mesh.dispose();if(!b.mesh.geometry.userData.shared)b.mesh.geometry.dispose()}
      grain.dispose();matte.dispose();timber.dispose();glaze.dispose();crystal.dispose();
    }
    return {spawn,step,get count(){return total},dispose};
  }
  function createWorldFX(scene,world) {
    const cosmetic=fxRandom(0x47256);
    const group=new T.Group();group.name='Effetti arcade';scene.add(group);
    const glints=billboardBatch(group,190,true),haze=billboardBatch(group,150,false),flames=muzzleFlames(group);
    const random=fxRandom(0x47e1bd),mist=arterialMist(group,random);
    const puff=createImpactMist(haze,world);
    const liquid=liquidSplashes(group,world,haze,random);
    const drops=bloodDroplets(group,world,liquid.material,random);
    const gadgets=flyingGadgets(group,world,fxRandom(0x6a09e6));
    const gadgetAt=new T.Vector3();
    function gadget(mesh,dir,floor){
      gadgets.add(mesh,dir,floor);mesh.getWorldPosition(gadgetAt);gadgetAt.y+=.09;
      // A pale puff and a wink of light set the comic beat apart from the blood.
      velocity.set(dir.x*.7,.8,dir.z*.7);cloud(gadgetAt,velocity,.2,.34,0xf4ead2,.62,.5);
      light(gadgetAt,2.2,0xfff0cf,2.6,16);
    }
    function impactMist(at,incoming,normal){
      puff(at,incoming,normal);
      drops.impact(at,incoming,normal);
    }
    const gibs=OrganicGibsPool(group,world,random);
    const propFrags=createPropFragmentPool(group,world,glints);
    const papers=host.UTPaperFX?.create(T,group,world,fxRandom(0x51a7e)),paper=(kind,at,origin=null)=>papers?.spawn(kind,at,origin)||0;
    const traceGeo=new T.CylinderGeometry(1,1,1,5,1,true);
    const traceMat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.75,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
    const trail=new T.InstancedMesh(traceGeo,traceMat,40);trail.count=0;trail.frustumCulled=false;trail.renderOrder=4;
    trail.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(trail);
    const tracerPool=Array.from({length:40},()=>({start:new T.Vector3(),direction:new T.Vector3(),color:new T.Color()})),tracers=[];
    const flashLight=sharedFlash(scene);
    const muzzlePool=sharedMuzzlePool(scene);
    let flashDecay=30,flashBase=3.8;
    const tmp=new T.Vector3(),velocity=new T.Vector3(),origin=new T.Vector3(),up=new T.Vector3(0,1,0);
    const obj=new T.Object3D(),color=new T.Color(),direction=new T.Vector3();
    // One persistent close-up effect. View-space highlights keep the brass
    // legible even in unlit rooms, without adding a moving light to the scene.
    const cine=new T.Group(),cineAxis=new T.Vector3();
    cine.name='Bullet-Cam';cine.visible=false;group.add(cine);
    const brass=new T.Mesh(new T.SphereGeometry(1,28,24),new T.ShaderMaterial({
      vertexShader:`varying vec3 n;varying float along;
        void main(){
          n=normalMatrix*normal;along=position.y;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec3 n;varying float along;
        void main(){
          vec3 v=normalize(n);
          float stripe=dot(v,normalize(vec3(-.32,.88,.35)));
          float shine=pow(max(0.,1.-abs(stripe-.41)),16.);
          float rim=pow(1.-abs(v.z),2.);
          vec3 metal=mix(vec3(.22,.058,.009),vec3(1.,.63,.135),.5+.5*stripe);
          metal+=vec3(1.,.86,.54)*(shine+.66*rim);
          metal*=1.-.62*(1.-smoothstep(.035,.065,abs(along+.49)));
          gl_FragColor=vec4(metal,1.);
          #include <colorspace_fragment>
        }`
    }));
    brass.scale.set(.024,.075,.024);
    const wake=new T.Mesh(new T.CylinderGeometry(.029,.001,1,20,1,true).translate(0,-.5,0),new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{phase:{value:0}},
      vertexShader:`varying vec2 flow;
        void main(){flow=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float phase;varying vec2 flow;
        void main(){
          float stream=.5+.5*cos(18.84956*flow.x+5.*flow.y-12.*phase);
          float glow=flow.y*flow.y;
          vec3 tint=mix(vec3(.96,.28,.045),vec3(1.,.89,.52),glow);
          gl_FragColor=vec4(tint,glow*(.26+.72*pow(stream,7.)));
          #include <colorspace_fragment>
        }`
    }));
    wake.position.y=-.043;wake.renderOrder=5;cine.add(brass,wake);
    function bulletCamPose(start,end,alpha){
      const t=Math.min(1,Math.max(0,alpha));
      cineAxis.subVectors(end,start);
      const distance=cineAxis.length();
      if(distance<1e-6){hideBulletCam();return}
      cine.position.lerpVectors(start,end,t);
      cine.quaternion.setFromUnitVectors(up,cineAxis.multiplyScalar(1/distance));
      const length=Math.min(.78,distance*t+wake.position.y);
      wake.visible=length>0;
      wake.scale.y=Math.max(.001,length);wake.material.uniforms.phase.value=t;
      cine.visible=true;
    }
    function hideBulletCam(){cine.visible=false}
    const specs={
      pistol:{w:.22,l:.22,glow:1.55,smoke:1,tint:0xffae5f},
      ak:{w:.19,l:.25,glow:1.4,smoke:1,tint:0xffcc79},
      mp5:{w:.09,l:.10,glow:.45,smoke:1,tint:0xffd9a0},
      m870:{w:.40,l:.30,glow:2.9,smoke:3,tint:0xffa45f},
      python:{w:.33,l:.30,glow:2.4,smoke:2,tint:0xffb46a},
      scar:{w:.24,l:.30,glow:1.8,smoke:1,tint:0xffc070},
      barrett:{w:.55,l:.46,glow:3.6,smoke:3,tint:0xffa850},
      m249:{w:.21,l:.27,glow:1.5,smoke:1,tint:0xffc77a},
      uzi:{w:.17,l:.17,glow:1.3,smoke:1,tint:0xffbe72},
      sawn:{w:.56,l:.38,glow:3.5,smoke:3,tint:0xffa050},
      minigun:{w:.24,l:.33,glow:1.7,smoke:1,tint:0xffc77a},
      crossbow:{w:0,l:0,glow:0,smoke:0,tint:0x9fb4c0},
      flamer:{w:.10,l:.12,glow:1.6,smoke:0,tint:0xff8a3a},
      launcher:{w:.34,l:.20,glow:2.55,smoke:3,tint:0x9debd9},
      shotgun:{w:.43,l:.32,glow:3.10,smoke:3,tint:0xffa45f}
    };
    function cloud(at,dir,w,life,tint,opacity,rise){
      haze.push(at,dir,life,w,w*.86,1.3,tint,opacity,1,rise);
    }
    function light(at,amount,tint,range=3.8,decay=30){
      if(flashLight.intensity>amount&&flashDecay<30)return;
      flashLight.position.copy(at);flashLight.intensity=amount;flashLight.color.set(tint);flashLight.distance=range;flashDecay=decay;
    }
    function muzzleLight(at,amount){
      let chosen=null;
      for(let i=0;i<muzzlePool.limit;i++){
        const s=muzzlePool.slots[(muzzlePool.cursor+i)%muzzlePool.limit];
        if(!s.active){chosen=s;break}
      }
      if(!chosen){
        chosen=muzzlePool.slots[0];
        for(let i=1;i<muzzlePool.limit;i++)if(muzzlePool.slots[i].age>chosen.age)chosen=muzzlePool.slots[i];
      }
      muzzlePool.cursor=(muzzlePool.slots.indexOf(chosen)+1)%muzzlePool.limit;
      chosen.light.position.copy(at);
      chosen.light.color.setHex(0xffa448);
      chosen.light.distance=6.5;
      chosen.peak=Math.max(1.25,amount*1.55);
      chosen.light.intensity=chosen.peak;
      chosen.age=0;chosen.active=true;
    }
    function shot(id,start,forward){
      const s=specs[id]||specs.pistol;
      // A crossbow has no powder: no flash, no smoke.
      if(!(s.glow>0))return;
      direction.copy(forward).normalize();
      flames.add(start,direction,s);
      origin.copy(start).addScaledVector(direction,.026);
      velocity.set(0,0,0);glints.push(origin,velocity,.074,s.w*.48,s.w*.48,-.4,0xffdba8,.58,2);
      for(let i=0;i<s.smoke;i++){
        origin.copy(start).addScaledVector(direction,.07+i*.04);
        velocity.copy(direction).multiplyScalar(.46+i*.06);velocity.x+=(cosmetic()-.5)*.24;velocity.y+=.21;
        cloud(origin,velocity,.11+i*.045,.32+i*.08,0xa9aea8,.26,.23);
      }
      muzzleLight(start,s.glow);
    }
    // Flamethrower: fat burning puffs that slow down, climb and turn to soot.
    function jet(start,ray,reach){
      for(let i=0;i<5;i++){
        const speed=reach*(1.7+cosmetic()*.9),life=.30+cosmetic()*.16,side=.075*speed;
        // Spread over the way travelled between two bursts, so the jet has no gaps.
        origin.copy(start).addScaledVector(ray,.05+speed*.05*(i+cosmetic())/5);
        velocity.copy(ray).multiplyScalar(speed);
        velocity.x+=(cosmetic()-.5)*side;velocity.y+=(cosmetic()-.35)*side;velocity.z+=(cosmetic()-.5)*side;
        const w=.17+cosmetic()*.13;
        glints.push(origin,velocity,life,w,w*1.1,3.6,i?0xff6a1c:0xffc05a,i?.62:.8,0,1.1);
      }
      if(cosmetic()<.4){
        origin.copy(start).addScaledVector(ray,reach*(.55+cosmetic()*.35));
        velocity.copy(ray).multiplyScalar(.9);velocity.y+=.9;
        cloud(origin,velocity,.34,.75,0x2b2622,.30,.6);
      }
    }
    function trace(start,end,id){
      if(id==='launcher'||id==='flamer')return;
      tmp.copy(end).sub(start);const len=tmp.length();if(len<.12)return;
      const t=tracerPool.pop()||tracers.shift();
      t.start.copy(start);t.direction.copy(tmp).multiplyScalar(1/len);t.length=len;
      t.t=0;t.life=.082+cosmetic()*.022;t.radius=id==='shotgun'||id==='m870'||id==='sawn'?.006:id==='barrett'?.018:.010;
      t.color.set((specs[id]||specs.pistol).tint);tracers.push(t);
    }
    function impact(at,forward,kind='surface'){
      if(kind==='actor'||kind==='enemy'||kind==='player'){
        liquid.splash(at,forward,null,kind==='player'?'touch':'pistol');return;
      }
      const target=kind==='target';
      for(let i=0;i<6;i++){
        velocity.copy(forward).multiplyScalar(-(.5+cosmetic()*.75));
        velocity.x+=(cosmetic()-.5)*2.3;velocity.z+=(cosmetic()-.5)*2.3;velocity.y+=cosmetic()*1.8;
        glints.push(at,velocity,.095+cosmetic()*.13,.027,.048,-.55,target?0xa9f1d8:0xffd68e,.84,2,-3);
      }
      origin.copy(at).addScaledVector(forward,-.025);
      velocity.copy(forward).multiplyScalar(-.2);velocity.y+=.22;
      cloud(origin,velocity,.14,.32,0xbcb2a4,.32,.15);
    }
    // Rubble and splinters: short ballistic flight, then they stay where they land.
    const rubbleCap=300,rubbleGeo=fracturedChip(),rubbleMat=new T.MeshStandardMaterial({roughness:.9,metalness:0});
    const rubble=new T.InstancedMesh(rubbleGeo,rubbleMat,rubbleCap);rubble.count=0;rubble.frustumCulled=false;rubble.castShadow=false;
    rubble.instanceMatrix.setUsage(T.DynamicDrawUsage);rubble.setColorAt(0,color.set(1,1,1));group.add(rubble);
    const chunks=[],flatDir=new T.Vector3(),spinEuler=new T.Euler(),spinQ=new T.Quaternion();
    const spareChips=Array.from({length:rubbleCap},()=>({p:new T.Vector3(),v:new T.Vector3(),q:new T.Quaternion(),s:new T.Vector3(),axis:new T.Vector3(),color:new T.Color()}));
    let rubbleDirty=false;
    function debris(report,from,force=1){
      if(!report||!report.cells||!report.cells.length)return;
      const big=report.count>30;
      for(const cell of report.cells){
        let c=spareChips.pop();
        if(!c){const old=chunks.findIndex(x=>x.rest);c=old>=0?chunks.splice(old,1)[0]:chunks.shift()}
        c.p.set(cell.x+(cosmetic()-.5)*.06,cell.y+(cosmetic()-.5)*.06,cell.z+(cosmetic()-.5)*.06);
        velocity.set(cell.x-from.x,(cell.y-from.y)*.4,cell.z-from.z);
        const len=velocity.length()||1;velocity.multiplyScalar(1/len);
        const speed=force*(big?2.2+cosmetic()*3.6:1.1+cosmetic()*2.2)/(1+len*.35);
        c.v.copy(velocity).multiplyScalar(speed);c.v.x+=(cosmetic()-.5)*1.3;c.v.z+=(cosmetic()-.5)*1.3;c.v.y+=cosmetic()*1.9+.2;
        const size=Math.max(.035,Math.min(.19,cell.size*(.55+cosmetic()*.75)));
        if(cell.wood)c.s.set(size*.3,size*.24,size*(1.7+cosmetic()*1.7));
        else c.s.set(size*(.7+cosmetic()*.6),size*(.45+cosmetic()*.5),size*(.6+cosmetic()*.6));
        c.q.setFromEuler(spinEuler.set(cosmetic()*6,cosmetic()*6,cosmetic()*6));
        c.axis.set(cosmetic()-.5,cosmetic()-.5,cosmetic()-.5).normalize();c.spin=6+cosmetic()*12;
        c.color.copy(cell.color||color.set(0xb9b2a5)).multiplyScalar(.72+cosmetic()*.4);
        c.floor=Number.isFinite(cell.floor)?cell.floor:0;c.rest=false;c.age=0;c.bounces=0;
        // One obstruction query per chunk keeps it out of the next room.
        const hs=Math.hypot(c.v.x,c.v.z);c.clear=Infinity;
        if(world?.rayDistance&&hs>.01){flatDir.set(c.v.x/hs,0,c.v.z/hs);const range=hs*1.4,hit=world.rayDistance(c.p,flatDir,range);if(Number.isFinite(hit)&&hit<range-.01)c.clear=Math.max(0,hit-.04)}
        chunks.push(c);
      }
      rubbleDirty=true;
    }
    function stepRubble(dt){
      if(!chunks.length&&!rubbleDirty)return;
      let moving=false;
      for(const c of chunks){
        if(c.rest)continue;moving=true;c.age+=dt;
        c.v.y-=9.6*dt;
        const hx=c.v.x*dt,hz=c.v.z*dt,h=Math.hypot(hx,hz);
        if(h>0){const f=Math.min(1,c.clear/h);c.p.x+=hx*f;c.p.z+=hz*f;c.clear=Math.max(0,c.clear-h);if(f<1){c.v.x*=-.25;c.v.z*=-.25;c.clear=.05}}
        c.p.y+=c.v.y*dt;
        spinQ.setFromAxisAngle(c.axis,c.spin*dt);c.q.premultiply(spinQ);
        const ground=(world?.footHeight?world.footHeight(c.p.x,c.p.z,c.floor):c.floor)+c.s.y*.5;
        if(c.p.y<=ground&&c.v.y<0){
          c.p.y=ground;c.bounces++;
          if(c.bounces>2||Math.abs(c.v.y)<1.1){c.rest=true;c.v.set(0,0,0);c.q.setFromEuler(spinEuler.set(0,cosmetic()*6,0))}
          else{c.v.y*=-.28;c.v.x*=.45;c.v.z*=.45;c.spin*=.5}
        }
        if(c.age>6)c.rest=true;
      }
      if(!moving&&!rubbleDirty)return;
      rubbleDirty=false;
      for(let i=0;i<chunks.length;i++){const c=chunks[i];obj.position.copy(c.p);obj.quaternion.copy(c.q);obj.scale.copy(c.s);obj.updateMatrix();rubble.setMatrixAt(i,obj.matrix);rubble.setColorAt(i,c.color)}
      rubble.count=chunks.length;rubble.instanceMatrix.needsUpdate=true;if(rubble.instanceColor)rubble.instanceColor.needsUpdate=true;
    }
    function dust(at,amount,tintColor){
      const n=Math.max(2,Math.min(14,Math.round(amount)));
      for(let i=0;i<n;i++){
        origin.set(at.x+(cosmetic()-.5)*.7,at.y+(cosmetic()-.5)*.6,at.z+(cosmetic()-.5)*.7);
        velocity.set((cosmetic()-.5)*.9,.08+cosmetic()*.35,(cosmetic()-.5)*.9);
        cloud(origin,velocity,.35+cosmetic()*.45,1.4+cosmetic()*1.4,tintColor||0xb9ad9b,.42,.4);
      }
    }
    // 2.0: a building collapsing into rubble. Big slow clouds over the footprint, from the
    // same haze pool as dust() (no allocation): at most 18 puffs.
    function collapseDust(x,z,sx,sz){
      if(!Number.isFinite(x+z))return;
      const w=Math.max(2,Math.min(40,+sx||6)),d=Math.max(2,Math.min(40,+sz||6)),n=Math.min(18,6+Math.round((w+d)*.3));
      for(let i=0;i<n;i++){
        origin.set(x+(cosmetic()-.5)*w,.4+cosmetic()*2.2,z+(cosmetic()-.5)*d);
        velocity.set((cosmetic()-.5)*2.4,.3+cosmetic()*.9,(cosmetic()-.5)*2.4);
        cloud(origin,velocity,1.6+cosmetic()*1.8,3.2+cosmetic()*2.6,0xa89c8a,.5,.55);
      }
    }
    // Blood pools spread slowly beneath corpses and severed parts and stay for the level.
    const poolTextures=[],poolMats=[],poolGeo=new T.CircleGeometry(1,28),pools=[];
    const sparePools=[],floorRandom=fxRandom(32145);
    function poolMaterial(index){
      if(!poolMats.length){
        for(let k=0;k<3;k++){
          const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d');
          for(let i=0;i<(k===2?7:11);i++){
            const a=floorRandom()*Math.PI*2,r=i?20+floorRandom()*58:0,x=128+Math.cos(a)*r,y=128+Math.sin(a)*r*(k===1?.7:1),rad=i?26+floorRandom()*44:70;
            const grad=g.createRadialGradient(x,y,0,x,y,rad);
            grad.addColorStop(0,'rgba(82,4,8,.97)');grad.addColorStop(.72,'rgba(104,8,12,.9)');grad.addColorStop(1,'rgba(110,10,14,0)');
            g.fillStyle=grad;g.beginPath();g.arc(x,y,rad,0,Math.PI*2);g.fill();
          }
          for(let i=0;i<14;i++){const a=floorRandom()*Math.PI*2,r=80+floorRandom()*34;g.fillStyle='rgba(96,6,10,'+(.5+floorRandom()*.4)+')';g.beginPath();g.arc(128+Math.cos(a)*r,128+Math.sin(a)*r,3+floorRandom()*7,0,Math.PI*2);g.fill()}
          const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;poolTextures.push(tex);
          poolMats.push(new T.MeshStandardMaterial({map:tex,transparent:true,depthWrite:false,roughness:.48,metalness:0,
            polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
        }
      }
      return poolMats[index%poolMats.length];
    }
    if(typeof document!=='undefined')for(let i=0;i<48;i++){
      const mesh=new T.Mesh(poolGeo,poolMaterial(i));mesh.renderOrder=1;mesh.visible=false;group.add(mesh);
      sparePools.push({mesh,size:0,grow:0,t:0,stretch:1,floor:0,revision:0});
    }
    function pool(x,y,z,size=.85,grow=7){
      if(typeof document==='undefined'||!Number.isFinite(x+y+z))return null;
      // Under water there is no puddle: the blood rises and drifts as a cloud.
      if(world?.bleed?.(x,z,y,1.1+size))return null;
      const stretch=.78+floorRandom()*.44,r=Math.max(1,stretch);
      if(world?.bloodPoolRadius)size=world.bloodPoolRadius(x,y,z,size*r)/r;
      if(!(size>.025))return null;
      const p=sparePools.pop()||pools.shift(),mesh=p.mesh;
      mesh.visible=true;mesh.rotation.set(-Math.PI/2,0,floorRandom()*Math.PI*2);
      mesh.position.set(x,y+.011+(pools.length%7)*.0009,z);mesh.scale.setScalar(.001);
      p.size=size;p.grow=grow;p.t=0;p.stretch=stretch;p.floor=y;p.revision=world?.floorRevision;pools.push(p);return p;
    }
    function stepPools(dt){
      for(const p of pools){
        if(!p.mesh.visible)continue;
        if(p.revision!==world?.floorRevision){
          const pos=p.mesh.position,r=Math.max(1,p.stretch);
          p.size=world.bloodPoolRadius(pos.x,p.floor,pos.z,p.size*r)/r;
          p.revision=world.floorRevision;
          if(p.size<=.025){p.mesh.visible=false;continue}
        }else if(p.t>=p.grow)continue;
        p.t=Math.min(p.grow,p.t+dt);
        const u=p.t/p.grow,s=p.size*(1-Math.pow(1-u,2.4));
        p.mesh.scale.set(Math.max(.001,s),Math.max(.001,s*p.stretch),1);
      }
    }
    // Instant projection remains available for stationary environmental marks.
    const goreDir=new T.Vector3(),gorePoint=new T.Vector3(),goreV=new T.Vector3();
    function splatter(at,dir,size,range=5.5){
      if(!world?.bloodProbe||!world.bloodMark)return null;
      const hit=world.bloodProbe(at,dir,range);if(!hit)return null;
      // Farther surfaces catch a thinner spray.
      world.bloodMark(hit,size*(1-.35*Math.min(1,hit.distance/range)));return hit;
    }
    function gore(at,dir,intensity=1,floor){
      if(!at||!Number.isFinite(at.x+at.y+at.z))return;
      goreDir.set(dir?.x||0,dir?.y||0,dir?.z??1);if(goreDir.lengthSq()<1e-6)goreDir.set(0,0,1);goreDir.normalize();
      drops.spray(at,goreDir,Math.min(60,26*intensity),2.2+Math.min(3,intensity*.55),.42+Math.min(.5,intensity*.06),floor);
    }
    const fragments=[0,1,3,0,2,1,3,0,1,4,3,1,0,3,2];
    let fragmentCursor=0;
    function burst(at,dir,floor,count=22,partial=false){
      if(!at||!Number.isFinite(at.x+at.y+at.z))return;
      goreDir.set(dir?.x||0,dir?.y||0,dir?.z??1);
      if(goreDir.lengthSq()<1e-6)goreDir.set(0,0,1);
      goreDir.normalize();
      mist.release(at,partial);
      drops.spray(at,goreDir,partial?30:60,partial?2.85:4.2,1,floor,true);
      drops.step(0);
      liquid.splash(at,goreDir,null,partial?'ak':'launcher',floor,partial?'armR':'torso',true);
      goreDir.y=0;if(goreDir.lengthSq()<1e-6)goreDir.set(0,0,1);goreDir.normalize();
      const spread=partial?.10:.32;
      for(let i=0;i<count;i++){
        const kind=fragments[fragmentCursor++%fragments.length],a=random()*6.283;
        goreV.set(Math.cos(a),0,Math.sin(a)).multiplyScalar(.6+random()*1.9).addScaledVector(goreDir,.5+random()*1.6);
        goreV.y=1.3+random()*3.4;
        gorePoint.set(at.x+(random()-.5)*spread,at.y+(random()-.5)*spread,at.z+(random()-.5)*spread);
        gibs.add(kind,gorePoint,goreV,(partial?.51:1)*(.045+random()*.07),floor);
      }
      if(partial)return;
      if(Number.isFinite(floor))pool(at.x,floor,at.z,1.05+random()*.3,3.5);
    }
    // What a round carries out through the far side: a cone of blood behind the
    // body and, when the exit is wide, lumps of muscle and splinters of bone.
    // `width`: half width of the exit in metres (damage-look.js).
    function exit(at,dir,width,floor,bone=true){
      if(!at||!(width>0)||!Number.isFinite(at.x+at.y+at.z))return 0;
      goreDir.set(dir?.x||0,dir?.y||0,dir?.z??1);if(goreDir.lengthSq()<1e-6)goreDir.set(0,0,1);goreDir.normalize();
      gorePoint.copy(at).addScaledVector(goreDir,.03);
      drops.impact(gorePoint,goreDir,goreDir);
      drops.spray(gorePoint,goreDir,14+width*260,3.4,.34,floor);
      const lumps=width<.035?1:Math.min(7,2+Math.round(width*38));
      for(let i=0;i<lumps;i++){
        const big=i<lumps*.45,kind=big?[0,1,3][(fragmentCursor++)%3]:bone&&i===lumps-1?4:[3,0,1][(fragmentCursor++)%3];
        goreV.set(random()-.5,random()*.7-.1,random()-.5).multiplyScalar(1.7).addScaledVector(goreDir,1.5+random()*2.6);goreV.y+=.7+random()*1.2;
        gorePoint.set(at.x+(random()-.5)*width,at.y+(random()-.5)*width,at.z+(random()-.5)*width);
        gibs.add(kind,gorePoint,goreV,big?Math.min(.105,.045+width*.42)*(.8+random()*.4):.022+random()*.028,floor);
      }
      return lumps;
    }
    const blastNormal=new T.Vector3(),side1=new T.Vector3(),side2=new T.Vector3();
    // A layered detonation: white flash, rolling fireball, shock ring, sparks,
    // dark smoke column and a dust skirt. The light lingers and flickers out.
    function explode(at,normal){
      blastNormal.set(normal?.x||0,normal?normal.y:1,normal?.z||0);if(blastNormal.lengthSq()<.01)blastNormal.set(0,1,0);blastNormal.normalize();
      side1.set(Math.abs(blastNormal.y)>.9?1:0,Math.abs(blastNormal.y)>.9?0:1,0).cross(blastNormal).normalize();side2.crossVectors(blastNormal,side1);
      velocity.set(0,0,0);
      glints.push(at,velocity,.11,3.2,3.2,.5,0xfff6e0,1,2);
      glints.push(at,velocity,.2,1.7,1.7,1.8,0xffc46a,1,0);
      origin.copy(at).addScaledVector(blastNormal,.12);
      glints.push(origin,velocity,.34,.6,.6,10,0xffe4b8,.7,3);
      for(let i=0;i<11;i++){
        const a=cosmetic()*Math.PI*2,lift=.25+cosmetic()*.9;
        direction.copy(side1).multiplyScalar(Math.cos(a)).addScaledVector(side2,Math.sin(a)).multiplyScalar(1-lift*.5).addScaledVector(blastNormal,lift).normalize();
        origin.copy(at).addScaledVector(direction,.15+cosmetic()*.25);
        velocity.copy(direction).multiplyScalar(1.3+cosmetic()*2.1);velocity.y+=.55;
        glints.push(origin,velocity,.42+cosmetic()*.3,.55+cosmetic()*.45,.55+cosmetic()*.45,1.9,[0xff8a2a,0xffb347,0xff5a1f,0xffd27a][i%4],.92,0,-.9);
      }
      for(let i=0;i<34;i++){
        direction.set(cosmetic()-.5,cosmetic()-.25,cosmetic()-.5).normalize().addScaledVector(blastNormal,.7).normalize();
        velocity.copy(direction).multiplyScalar(4.5+cosmetic()*8);
        glints.push(at,velocity,.35+cosmetic()*.6,.025,.11,-.6,i%3?0xffc36a:0xfff1c2,1,2,-9.5);
      }
      for(let i=0;i<16;i++){
        origin.set(at.x+(cosmetic()-.5)*.8,at.y+cosmetic()*.5,at.z+(cosmetic()-.5)*.8);
        velocity.set((cosmetic()-.5)*1.4,.45+cosmetic()*1.1,(cosmetic()-.5)*1.4).addScaledVector(blastNormal,.5);
        cloud(origin,velocity,.6+cosmetic()*.55,2.4+cosmetic()*1.9,[0x2a2623,0x3b3631,0x524a42,0x1d1b19][i%4],.78,.32);
      }
      for(let i=0;i<10;i++){
        const a=i/10*Math.PI*2;
        velocity.set(Math.cos(a)*2.6,.12,Math.sin(a)*2.6);origin.set(at.x,at.y+.15,at.z);
        cloud(origin,velocity,.5,1.5+cosmetic()*.7,0x9b8d7a,.55,.6);
      }
      light(at,34,0xffa050,9,6.5);
    }
    function update(dt){
      glints.step(dt);haze.step(dt);flames.step(dt);liquid.step(dt);drops.step(dt);gibs.step(dt);mist.step(dt);propFrags.step(dt);papers?.step(dt);gadgets.step(dt);stepRubble(dt);stepPools(dt);
      flashLight.intensity*=Math.exp(-dt*flashDecay)*(flashDecay<30?.93+cosmetic()*.1:1);
      if(flashLight.intensity<.016){flashLight.intensity=0;flashDecay=30;flashLight.distance=3.8}
      for(const m of muzzlePool.slots){
        if(!m.active)continue;
        m.age+=dt;
        if(m.age>=MUZZLE_FADE_TIME){m.active=false;m.light.intensity=0}
        else m.light.intensity=m.peak*Math.exp(-m.age/.016);
      }
      let count=0;
      for(let i=tracers.length-1;i>=0;i--){
        const t=tracers[i];t.t+=dt;
        if(t.t>=t.life){tracerPool.push(t);tracers.splice(i,1);continue;}
        const phase=t.t/t.life,tip=t.length*Math.min(1,.10+phase*1.35);
        const bottom=Math.max(0,tip-Math.min(2.4,t.length*.63)*(1.02-phase*.55));
        obj.position.copy(t.start).addScaledVector(t.direction,(tip+bottom)/2);
        obj.quaternion.setFromUnitVectors(up,t.direction);
        obj.scale.set(t.radius,Math.max(.006,tip-bottom),t.radius);obj.updateMatrix();
        trail.setMatrixAt(count,obj.matrix);trail.setColorAt(count,color.copy(t.color).multiplyScalar(1.05-phase*.81));count++;
      }
      trail.count=count;trail.visible=count>0;
      if(count){trail.instanceMatrix.needsUpdate=true;trail.instanceColor.needsUpdate=true}
    }
    function dispose(){
      flashLight.intensity=0;for(const m of muzzlePool.slots){m.active=false;m.light.intensity=0}
      brass.geometry.dispose();brass.material.dispose();wake.geometry.dispose();wake.material.dispose();
      group.removeFromParent();glints.dispose();haze.dispose();flames.dispose();drops.dispose();gibs.dispose();mist.dispose();propFrags.dispose();papers?.dispose();gadgets.dispose();liquid.dispose();trail.dispose();traceGeo.dispose();traceMat.dispose();
      rubble.dispose();rubbleGeo.dispose();rubbleMat.dispose();poolGeo.dispose();for(const m of poolMats)m.dispose();for(const t of poolTextures)t.dispose();group.clear();
    }
    return {shot,jet,trace,impact,impactMist,gadget,paper,bulletCamPose,hideBulletCam,blood:liquid.splash,spray:drops.spray,slash:drops.slash,gore,burst,exit,splatter,explode,debris,propDebris:propFrags.spawn,dust,collapseDust,pool,light,update,dispose,
      get stats(){return {droplets:drops.count,gibs:gibs.count,mist:mist.count,pools:pools.length,gadgets:gadgets.count,papers:papers?.count||0,propFragments:propFrags.count,muzzleActive:muzzlePool.slots.filter(s=>s.active).length}}};
  }
  // Horror atmosphere. Every light it owns is created once, here, and stays in the
  // scene for the whole session: a warm flashlight and LAMPS ceiling lights that are
  // moved between the fixtures nearest the player. Only intensity, colour and position
  // change during play. Only a preset switch changes the light count. The fixture tubes of
  // each level are one instanced mesh; blackouts throw pooled sparks.
  function createAtmosphere(scene,opts={}){
    const LAMPS=Math.max(1,Math.min(6,opts.lamps||4)),SPARKS=40,TUBES=72;
    const LAMP_POWER=opts.lampPower||7.5,SPOT_POWER=opts.spotPower||34;
    sharedFlash(scene);
    const muzzle=sharedMuzzlePool(scene);
    let low=false,medium=false,activeLamps=LAMPS;
    const spot=new T.SpotLight(0xfff3dc,0,26,Math.PI/5.4,.48,1.45);spot.name='Torcia';
    const aimGoal=new T.Vector3(),aimNow=new T.Vector3(),holder=new T.Vector3();
    spot.castShadow=false;spot.shadow.mapSize.set(2048,2048);spot.shadow.camera.near=.22;spot.shadow.camera.far=26;
    spot.shadow.bias=-.0005;spot.shadow.normalBias=.02;scene.add(spot,spot.target);
    const coneGeo=new T.ConeGeometry(1.55,3.0,16,1,true);
    const coneVS=`varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
    const coneFS=`varying vec2 vUv;varying vec3 vN;varying vec3 vV;uniform vec3 uColor;uniform float uOpacity;void main(){float rim=pow(abs(dot(normalize(vN),normalize(vV))),1.35);float vert=pow(vUv.y,1.35)*smoothstep(1.,.80,vUv.y);float a=uOpacity*rim*vert;if(a<.003)discard;gl_FragColor=vec4(uColor,a);}`;
    const lamps=[];
    for(let i=0;i<LAMPS;i++){
      const l=new T.PointLight(0xffdcae,0,8.6,1.7);l.name='Plafoniera '+(i+1);scene.add(l);
      const coneMat=new T.ShaderMaterial({vertexShader:coneVS,fragmentShader:coneFS,
        uniforms:{uColor:{value:new T.Color(0xffe1b0)},uOpacity:{value:0}},
        transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,toneMapped:false});
      const cone=new T.Mesh(coneGeo,coneMat);cone.name='Cono luce '+(i+1);cone.visible=false;cone.renderOrder=4;scene.add(cone);
      lamps.push({light:l,cone,site:null,next:null,fade:0,pop:0});
    }
    // Fixture tubes: unlit, coloured per instance by the flicker.
    const tubeGeo=new T.BoxGeometry(.30,.023,1.13),tubeMat=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
    const tubeObj=new T.Object3D(),tubeColor=new T.Color(),warm=new T.Color(1.0,.88,.66),dead=new T.Color(.012,.011,.01);
    // A soft disc under every fixture. Far lamps have no real light: the pools draw the way ahead.
    const poolGeo=new T.CircleGeometry(1,20).rotateX(-Math.PI/2),poolMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:'varying vec2 v;varying vec3 c;void main(){v=position.xz;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;varying vec3 c;void main(){float f=max(0.,1.-dot(v,v));gl_FragColor=vec4(c*f*f,1.);}'});
    let tubes=null,pools=null,lampPower=1,sites=[],storeyH=3.6,horror=false,clock=0,assignClock=0,rngSeed=7;
    const rnd=()=>{rngSeed=(rngSeed*16807)%2147483647;return rngSeed/2147483647};
    // Sparks: a capped ring of tiny additive slivers falling from a dying tube.
    const sparkGeo=new T.BoxGeometry(.022,.022,.07),sparkMat=new T.MeshBasicMaterial({color:0xffffff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
    const sparkMesh=new T.InstancedMesh(sparkGeo,sparkMat,SPARKS);sparkMesh.count=0;sparkMesh.frustumCulled=false;sparkMesh.renderOrder=4;
    sparkMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);sparkMesh.setColorAt(0,tubeColor.setRGB(1,.6,.2));scene.add(sparkMesh);
    const sp=new Float32Array(SPARKS*3),sv=new Float32Array(SPARKS*3),sl=new Float32Array(SPARKS),sf=new Float32Array(SPARKS);
    let sparkSerial=0,sparksAlive=0,blackouts=0;
    const sparkVel=new T.Vector3(),sparkUp=new T.Vector3(0,0,1);
    function sparks(x,y,z,floor,n=5){
      if(low)return;
      for(let j=0;j<n;j++){
        const i=sparkSerial++%SPARKS,k=i*3;
        sp[k]=x+(rnd()-.5)*.5;sp[k+1]=y-.03;sp[k+2]=z+(rnd()-.5)*.9;
        sv[k]=(rnd()-.5)*1.5;sv[k+1]=-.2-rnd()*1.1;sv[k+2]=(rnd()-.5)*1.5;
        sl[i]=.75+rnd()*.6;sf[i]=floor;
      }
    }
    function stepSparks(dt){
      let n=0;
      for(let i=0;i<SPARKS;i++){
        if(sl[i]<=0)continue;
        const k=i*3;sl[i]-=dt;
        sv[k+1]-=9.8*dt;sp[k]+=sv[k]*dt;sp[k+1]+=sv[k+1]*dt;sp[k+2]+=sv[k+2]*dt;
        if(sp[k+1]<=sf[i]+.01){sp[k+1]=sf[i]+.01;sv[k]*=.3;sv[k+2]*=.3;sv[k+1]=Math.abs(sv[k+1])*.25;sl[i]=Math.min(sl[i],.18)}
        if(sl[i]<=0)continue;
        sparkVel.set(sv[k],sv[k+1],sv[k+2]);const speed=sparkVel.length();
        tubeObj.position.set(sp[k],sp[k+1],sp[k+2]);
        if(speed>1e-3)tubeObj.quaternion.setFromUnitVectors(sparkUp,sparkVel.multiplyScalar(1/speed));
        tubeObj.scale.set(1,1,Math.min(2.6,.6+speed*.5));tubeObj.updateMatrix();
        sparkMesh.setMatrixAt(n,tubeObj.matrix);
        const heat=Math.min(1,sl[i]*1.6);sparkMesh.setColorAt(n,tubeColor.setRGB(1.5*heat+.5,.5*heat+.08,.06*heat));n++;
      }
      sparksAlive=n;sparkMesh.count=n;sparkMesh.visible=n>0;
      if(n){sparkMesh.instanceMatrix.needsUpdate=true;sparkMesh.instanceColor.needsUpdate=true}
    }
    function setWorld(world){
      if(tubes){scene.remove(tubes);tubes.dispose();tubes=null}
      if(pools){scene.remove(pools);pools.dispose();pools=null}
      const mood=world?.journey?.light;lampPower=mood?.lamp||1;
      for(const l of lamps){l.light.distance=mood?.reach||8.6;l.light.color.setHex(mood?.tint||0xffdcae)}
      sites=[];storeyH=world?.storeyHeight||3.6;rngSeed=7+Math.round((world?.lightSites?.length||0)*13);
      for(const L of (world?.lightSites||[]).slice(0,TUBES)){
        // A third of the tubes are faulty: deeper, faster flicker.
        sites.push({x:L.x,y:L.y,z:L.z,k:L.k,room:L.room,ph:rnd()*40,faulty:rnd()<.34,next:3+rnd()*12,outUntil:0,level:1,popUntil:0});
      }
      if(sites.length){
        tubes=new T.InstancedMesh(tubeGeo,tubeMat,sites.length);tubes.name='Tubi al neon';
        for(let i=0;i<sites.length;i++){const s=sites[i];tubeObj.position.set(s.x,s.y,s.z);tubeObj.quaternion.identity();tubeObj.scale.set(1,1,1);tubeObj.updateMatrix();
          tubes.setMatrixAt(i,tubeObj.matrix);tubes.setColorAt(i,warm)}
        tubes.instanceMatrix.needsUpdate=true;tubes.instanceColor.needsUpdate=true;tubes.computeBoundingSphere();scene.add(tubes);
        if(world?.journey){
          pools=new T.InstancedMesh(poolGeo,poolMat,sites.length);pools.name='Pozze di luce';pools.renderOrder=3;
          for(let i=0;i<sites.length;i++){
            const s=sites[i],floor=s.k*storeyH,r=Math.min(3.4,(s.y-floor)*.95);
            tubeObj.position.set(s.x,floor+.035,s.z);tubeObj.quaternion.identity();tubeObj.scale.set(r,1,r);tubeObj.updateMatrix();
            pools.setMatrixAt(i,tubeObj.matrix);pools.setColorAt(i,dead);
          }
          pools.instanceMatrix.needsUpdate=true;pools.computeBoundingSphere();pools.visible=horror;scene.add(pools);
        }
      }
      for(const l of lamps){l.site=l.next=null;l.fade=0;l.light.intensity=0;l.cone.visible=false}
      sl.fill(0);sparkMesh.count=0;clock=0;assignClock=0;
    }
    function setLowQuality(on,profile=on?'low':'high'){
      if(low===!!on&&medium===(profile==='medium'))return;
      low=!!on;medium=profile==='medium';
      activeLamps=low?Math.min(2,LAMPS):medium?Math.min(3,LAMPS):LAMPS;
      spot.castShadow=horror&&!low&&!medium;
      if((low||medium)&&spot.shadow.map){spot.shadow.map.dispose();spot.shadow.map=null}
      assignClock=0;
      for(let i=0;i<LAMPS;i++){
        const l=lamps[i];l.light.visible=i<activeLamps;
        if(!l.light.visible){l.site=l.next=null;l.fade=l.light.intensity=0}
        if(low||!l.light.visible)l.cone.visible=false;
      }
      muzzle.limit=low?1:medium?2:MUZZLE_POOL_SIZE;muzzle.cursor=0;
      for(let i=0;i<muzzle.slots.length;i++){
        const m=muzzle.slots[i];m.light.visible=i<muzzle.limit;
        if(!m.light.visible){m.active=false;m.light.intensity=0}
      }
      if(low){sl.fill(0);sparkMesh.count=sparksAlive=0}
    }
    function setHorror(on){
      horror=!!on;if(pools)pools.visible=horror;spot.castShadow=horror&&!low&&!medium;
      if(!horror){spot.intensity=0;for(const l of lamps){l.light.intensity=0;l.site=l.next=null;l.fade=0;l.cone.visible=false}sl.fill(0);sparkMesh.count=0;
        if(tubes){for(let i=0;i<sites.length;i++)tubes.setColorAt(i,warm);tubes.instanceColor.needsUpdate=true}}
    }
    // Sum of sines: a hum, a waver and a fast buzz. Faulty tubes also stutter.
    function flicker(s,t){
      let f=.84+.07*Math.sin(t*7.3+s.ph)+.05*Math.sin(t*23.1+s.ph*2.1)+.04*Math.sin(t*51.7+s.ph*3.3);
      if(s.faulty){const stutter=Math.sin(t*1.9+s.ph)+Math.sin(t*3.7+s.ph*.7);if(stutter>1.35)f*=Math.sin(t*61+s.ph)>0?.18:.95;f-=.08}
      return Math.max(0,Math.min(1.1,f));
    }
    function setOutage(v,player){
      const was=outage;outage=Math.max(0,Math.min(1,+v||0));
      // The nearest tubes spit as the line goes.
      if(player&&was<1&&outage===1){const k=storeyOf(player.y);let n=0;for(const s of sites)if(s.k===k&&n<3&&(s.x-player.x)**2+(s.z-player.z)**2<90){sparks(s.x,s.y,s.z,s.k*storeyH,7);n++}}
    }
    function storeyOf(y){return Math.max(0,Math.floor((y+.03)/storeyH))}
    // 2.0: a street lamp knocked down in the open world goes dark for good.
    function killLight(i){
      const s=sites[i];if(!s)return false;
      s.level=0;s.outUntil=Infinity;s.next=Infinity;s.popUntil=0;
      if(tubes){tubes.setColorAt(i,dead);tubes.instanceColor.needsUpdate=true}
      return true;
    }
    // 0 normal, 1 every tube dead (blackout.js).
    let outage=0;
    const ranked=[],want=[],free=[],byRank=(a,b)=>a.rank-b.rank;
    // A few times a second: the LAMPS fixtures nearest the player (own storey first).
    function assign(player){
      const k=storeyOf(player.y);ranked.length=want.length=free.length=0;
      for(const s of sites){s.rank=(s.x-player.x)**2+(s.z-player.z)**2+(s.k===k?0:400)+(s.outUntil===Infinity?1e9:0);ranked.push(s)}
      ranked.sort(byRank);
      for(let i=0;i<activeLamps&&i<ranked.length;i++)want.push(ranked[i]);
      // Keep lamps whose fixture is still wanted; move the others to the missing ones.
      for(const l of lamps){if(!l.light.visible)continue;const target=l.next||l.site,i=target?want.indexOf(target):-1;if(i>=0)want.splice(i,1);else free.push(l)}
      for(const l of free){const s=want.length?want.shift():null;l.next=l.site!==s?s:null}
    }
    function update(dt,player,muzzle,aim){
      if(!horror||!(dt>0))return;
      clock+=dt;const t=clock;
      if((assignClock-=dt)<=0&&player){assignClock=.3;assign(player)}
      const k=player?storeyOf(player.y):0;
      for(let i=0;i<sites.length;i++){
        const s=sites[i];
        if(t>=s.next&&s.outUntil<=t){
          // Blackout: 0.8-2.8 s, with a shower of sparks from the tube when the player can see it.
          s.outUntil=t+.8+rnd()*2;s.next=s.outUntil+5+rnd()*15;blackouts++;
          if(player&&s.k===k&&(s.x-player.x)**2+(s.z-player.z)**2<18*18)sparks(s.x,s.y,s.z,s.k*storeyH,5);
          s.popUntil=t+.07;
        }
        s.level=(t<s.popUntil?1.5:t<s.outUntil?0:flicker(s,t))*(1-outage);
        if(tubes){
          if(s.level<=0)tubeColor.copy(dead);else tubeColor.copy(warm).multiplyScalar(.25+1.15*s.level);
          tubes.setColorAt(i,tubeColor);
          if(pools)pools.setColorAt(i,tubeColor.copy(warm).multiplyScalar(.13*lampPower*s.level));
        }
      }
      if(tubes)tubes.instanceColor.needsUpdate=true;
      if(pools)pools.instanceColor.needsUpdate=true;
      for(const l of lamps){
        if(!l.light.visible)continue;
        if(l.next!==null){l.fade-=dt*7;if(l.fade<=0){l.fade=0;l.site=l.next;l.next=null}}
        else if(l.site)l.fade=Math.min(1,l.fade+dt*5);
        const s=l.site;
        if(!s){l.light.intensity=0;l.cone.visible=false;continue}
        l.light.position.set(s.x,s.y-.12,s.z);
        l.light.intensity=LAMP_POWER*lampPower*s.level*l.fade;
        if(!low&&s.level>.03&&l.fade>.03){
          l.cone.position.set(s.x,s.y-1.54,s.z);
          l.cone.material.uniforms.uOpacity.value=.065*s.level*l.fade;
          l.cone.visible=true;
        }else l.cone.visible=false;
      }
      // The flashlight rides on the weapon and its beam eases toward the aim point.
      if(muzzle&&aim){
        holder.copy(muzzle);holder.y+=.05;spot.position.copy(holder);
        aimGoal.copy(aim);
        if(aimNow.distanceToSquared(aimGoal)>400||spot.intensity===0)aimNow.copy(aimGoal);
        else aimNow.lerp(aimGoal,1-Math.exp(-dt*14));
        spot.target.position.copy(aimNow);spot.target.updateMatrixWorld();
        spot.intensity=SPOT_POWER*(1+.35*outage);
      }else spot.intensity=0;
      if(!low)stepSparks(dt);
    }
    function dispose(){
      scene.remove(spot,spot.target,sparkMesh);for(const l of lamps){scene.remove(l.light,l.cone);l.cone.material.dispose()}
      coneGeo.dispose();
      if(tubes){scene.remove(tubes);tubes.dispose()}
      if(pools){scene.remove(pools);pools.dispose()}
      poolGeo.dispose();poolMat.dispose();
      tubeGeo.dispose();tubeMat.dispose();sparkGeo.dispose();sparkMat.dispose();sparkMesh.dispose();
    }
    return {spot,lamps:lamps.map(l=>l.light),setWorld,setHorror,setLowQuality,setOutage,update,dispose,sparks,killLight,
      get stats(){return {lamps:lamps.map(l=>l.site?{room:l.site.room,k:l.site.k,i:+l.light.intensity.toFixed(2)}:null),sites:sites.length,
        blackouts,sparks:sparksAlive,out:sites.filter(s=>s.outUntil>clock).length,spot:+spot.intensity.toFixed(2)}},
      _sites:()=>sites,_force(i){const s=sites[i];if(s){s.next=clock;s.outUntil=0}}};
  }
  // Short, original synthesized sounds. Cache two takes per voice. No asset decoding in combat.
  const audioContexts=new WeakMap();
  const sounds={
    pistol:{duration:.32,hit:1.04,body:.81,punch:185,thump:83,dust:.66,decay:.071},
    ak:{duration:.23,hit:1.13,body:.66,punch:230,thump:108,dust:.64,decay:.044},
    launcher:{duration:.41,hit:.77,body:.94,punch:152,thump:69,dust:.58,decay:.088},
    shotgun:{duration:.45,hit:1.11,body:.95,punch:179,thump:75,dust:.94,decay:.095},
    mp5:{duration:.16,hit:.42,body:.30,punch:260,thump:150,dust:.30,decay:.030},
    m870:{duration:.48,hit:1.15,body:1,punch:170,thump:70,dust:.98,decay:.10},
    python:{duration:.42,hit:1.18,body:.98,punch:160,thump:66,dust:.80,decay:.09},
    scar:{duration:.28,hit:1.16,body:.80,punch:205,thump:92,dust:.70,decay:.058},
    barrett:{duration:.70,hit:1.25,body:1.05,punch:120,thump:48,dust:1.05,decay:.16},
    m249:{duration:.22,hit:1.08,body:.66,punch:236,thump:104,dust:.62,decay:.042},
    uzi:{duration:.18,hit:1.0,body:.52,punch:262,thump:122,dust:.52,decay:.034},
    sawn:{duration:.52,hit:1.22,body:1.05,punch:166,thump:62,dust:1.04,decay:.112},
    crossbow:{duration:.20,hit:.30,body:.42,punch:318,thump:128,dust:.12,decay:.046},
    flamer:{duration:.26,hit:.03,body:.10,punch:92,thump:58,dust:.42,decay:.13},
    minigun:{duration:.15,hit:1.05,body:.60,punch:250,thump:98,dust:.50,decay:.036},
    burst:{duration:.77,hit:.83,body:1,punch:132,thump:53,dust:1.08,decay:.14},
    hurt:{duration:.26,hit:.38,body:.78,punch:116,thump:67,dust:.39,decay:.069},
    pickup:{duration:.33}
  };
  function renderSample(ctx,key,variant){
    const s=sounds[key],rate=ctx.sampleRate,n=Math.ceil(s.duration*rate),dry=new Float32Array(n);
    let seed=(key.charCodeAt(0)*3471+key.length*983+variant*17891)|0;
    function noise(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/2147483648-1;}
    let low=0,mid=0,air=0,phase=0,subPhase=.12;
    const twoPi=Math.PI*2;
    const lowAlpha=1-Math.exp(-twoPi*350/rate),midAlpha=1-Math.exp(-twoPi*2200/rate),airAlpha=1-Math.exp(-twoPi*6300/rate);
    const pitchScale=variant?1.034:.988;
    for(let i=0;i<n;i++){
      const t=i/rate;
      if(key==='pickup'){
        const bell=(delay,freq)=>{
          const at=t-delay;if(at<0)return 0;
          return Math.min(1,at*360)*Math.exp(-at*18)*(Math.sin(twoPi*freq*at)+.23*Math.sin(twoPi*freq*2.013*at));
        };
        dry[i]=.38*bell(0,585)+.33*bell(.056,880)+.17*bell(.105,1172);
        continue;
      }
      const white=noise();low+=(white-low)*lowAlpha;mid+=(white-mid)*midAlpha;air+=(white-air)*airAlpha;
      const bodyNoise=low*3.1+(mid-low)*1.13,edge=(air-mid)*1.9+(white-air)*.33;
      const pitch=(s.thump+(s.punch-s.thump)*Math.exp(-t*18))*pitchScale;
      phase+=twoPi*pitch/rate;subPhase+=twoPi*pitch*.59/rate;
      const attack=Math.min(1,t/.0015),fade=Math.min(1,(s.duration-t)/.016);
      let bodyTone=.50*Math.sin(phase)+.22*Math.sin(phase*1.94+.28)+.23*Math.sin(subPhase);
      if(key==='launcher')bodyTone+=.27*Math.sin(phase*2.5+.6*Math.sin(phase*.58));
      const body=s.body*bodyTone*Math.exp(-t/s.decay);
      const edgeMix=key==='hurt'?.09:.42;
      const snap=s.hit*(edge*edgeMix+bodyNoise*.79)*Math.exp(-t/.016);
      const texture=s.dust*bodyNoise*Math.exp(-t/s.decay);
      let flares=0;
      if(key==='shotgun'||key==='m870'||key==='sawn'||key==='burst'){
        const scale=key==='burst'?1.9:1;
        for(const [offset,strength] of [[.014,.40],[.029,.30],[.053,.17]]){
          const age=t-offset*scale;
          if(age>=0)flares+=(bodyNoise*.91+edge*.20)*strength*Math.exp(-age/(.023*scale));
        }
      }
      // The soft saturation gives the body harmonics that survive small loudspeakers.
      dry[i]=.82*Math.tanh((body+snap+texture+flares)*1.6)*attack*fade;
    }
    const buffer=ctx.createBuffer(2,n,rate),at=(index)=>index<0?0:dry[index];
    const room=key==='pickup'?.11:key==='hurt'?.10:.20;
    for(let channel=0;channel<2;channel++){
      const dst=buffer.getChannelData(channel),delay1=Math.round((channel?.034:.024)*rate),
        delay2=Math.round((channel?.069:.082)*rate),delay3=Math.round((channel?.121:.109)*rate);
      let reflected=0;
      for(let i=0;i<n;i++){
        const early=at(i-delay1)+.57*at(i-delay2)+.32*at(i-delay3);
        reflected+=.29*(early-reflected);
        dst[i]=.79*(dry[i]+room*reflected)*Math.min(1,(n-i)/(.012*rate));
      }
    }
    return buffer;
  }
  function audioBank(ctx){
    let bank=audioContexts.get(ctx);
    if(!bank){
      const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-7;limiter.knee.value=9;limiter.ratio.value=5;
      limiter.attack.value=.003;limiter.release.value=.11;limiter.connect(window.UTAccess?.bus(ctx,'effects')||ctx.destination);
      bank={limiter,buffers:new Map(),counts:new Map(),voices:[]};audioContexts.set(ctx,bank);
    }
    return bank;
  }
  function sample(ctx,bank,key,variant){
    const id=key+variant;
    if(!bank.buffers.has(id))bank.buffers.set(id,renderSample(ctx,key,variant));
    return bank.buffers.get(id);
  }
  function warmHurtAudio(ctx){
    if(!ctx||ctx.state==='closed')return;
    const bank=audioBank(ctx);
    sample(ctx,bank,'hurt',0);sample(ctx,bank,'hurt',1);
  }
  function playAudio(ctx,type,data={}){
    const key=type==='shot'?data.weapon:type;
    if(!ctx||!sounds[key])return false;
    const bank=audioBank(ctx),count=bank.counts.get(key)||0,variant=count%2;bank.counts.set(key,count+1);
    const voice=ctx.createBufferSource();voice.buffer=sample(ctx,bank,key,variant);
    voice.playbackRate.value=.965+((count*13+3)%11)*.007;
    if(bank.voices.length>=12){
      const old=bank.voices.shift();
      try{old.stop()}catch(_){}
    }
    bank.voices.push(voice);
    voice.onended=()=>{
      const i=bank.voices.indexOf(voice);if(i>=0)bank.voices.splice(i,1);
      voice.disconnect();
    };
    voice.connect(bank.limiter);voice.start();return true;
  }
  // Preallocated selective bloom pass (zero per-frame allocations, WebGL2 HalfFloat fallback).
  function createBloomPass(renderer){
    if(!renderer||typeof T.WebGLRenderTarget!=='function')return null;
    const gl=renderer.getContext();
    const useHalf=renderer.capabilities?.isWebGL2&&!!gl?.getExtension?.('EXT_color_buffer_half_float');
    const rtOpts={type:useHalf?T.HalfFloatType:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false};
    const sceneOpts={...rtOpts,depthBuffer:true};
    const sceneRT=new T.WebGLRenderTarget(16,16,sceneOpts);
    const brightRT=new T.WebGLRenderTarget(8,8,rtOpts);
    const blurRT1=new T.WebGLRenderTarget(8,8,rtOpts);
    const blurRT2=new T.WebGLRenderTarget(8,8,rtOpts);
    const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const quadGeo=new T.PlaneGeometry(2,2);
    const quadScene=new T.Scene();
    const quadVS=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
    // A non-finite HDR sample at a grazing normal must stay out of both
    // blur passes. Otherwise one bad texel becomes a large black tile.
    const finiteLight=`vec3 finiteLight(vec3 c){
      return mix(vec3(0.),min(c,vec3(65000.)),greaterThanEqual(c,vec3(0.)));
    }`;
    const brightMat=new T.ShaderMaterial({vertexShader:quadVS,depthTest:false,depthWrite:false,
      uniforms:{tDiffuse:{value:sceneRT.texture},uThreshold:{value:.86},uKnee:{value:.35}},
      fragmentShader:`varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uThreshold;uniform float uKnee;
        ${finiteLight}
        void main(){vec3 c=finiteLight(texture2D(tDiffuse,vUv).rgb);float br=max(c.r,max(c.g,c.b));
        float soft=clamp(br-uThreshold+uKnee,0.,2.*uKnee);soft=soft*soft/(4.*uKnee+.0001);
        float w=max(soft,br-uThreshold)/max(br,.0001);gl_FragColor=vec4(c.rgb*max(0.,w),1.);}`});
    const blurMat=new T.ShaderMaterial({vertexShader:quadVS,depthTest:false,depthWrite:false,
      uniforms:{tDiffuse:{value:null},uDir:{value:new T.Vector2(1,0)},uTexel:{value:new T.Vector2(1/256,1/256)}},
      fragmentShader:`varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 uDir;uniform vec2 uTexel;
        void main(){vec2 off=uDir*uTexel;
        vec3 s=texture2D(tDiffuse,vUv).rgb*.227027;
        s+=texture2D(tDiffuse,vUv+off*1.384615).rgb*.316216;
        s+=texture2D(tDiffuse,vUv-off*1.384615).rgb*.316216;
        s+=texture2D(tDiffuse,vUv+off*3.230769).rgb*.070270;
        s+=texture2D(tDiffuse,vUv-off*3.230769).rgb*.070270;
        gl_FragColor=vec4(s,1.);}`});
    const compositeMat=new T.ShaderMaterial({vertexShader:quadVS,depthTest:false,depthWrite:false,toneMapped:true,
      uniforms:{tDiffuse:{value:sceneRT.texture},tBloom:{value:blurRT2.texture},uStrength:{value:.48}},
      fragmentShader:`varying vec2 vUv;uniform sampler2D tDiffuse;uniform sampler2D tBloom;uniform float uStrength;
        ${finiteLight}
        void main(){vec3 base=finiteLight(texture2D(tDiffuse,vUv).rgb);vec3 bloom=texture2D(tBloom,vUv).rgb;
        gl_FragColor=vec4(base+bloom*uStrength,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>}`});
    const quad=new T.Mesh(quadGeo,brightMat);quad.frustumCulled=false;quadScene.add(quad);
    let rw=16,rh=16;
    function setSize(w,h){
      const bw=Math.max(8,Math.floor(w*.25)),bh=Math.max(8,Math.floor(h*.25));
      if(w===rw&&h===rh)return;
      rw=w;rh=h;sceneRT.setSize(w,h);brightRT.setSize(bw,bh);blurRT1.setSize(bw,bh);blurRT2.setSize(bw,bh);
      blurMat.uniforms.uTexel.value.set(1/bw,1/bh);
    }
    function render(scene,camera,strength=.48){
      const oldAutoClear=renderer.autoClear;renderer.autoClear=true;
      renderer.setRenderTarget(sceneRT);renderer.clear();renderer.render(scene,camera);
      quad.material=brightMat;renderer.setRenderTarget(brightRT);renderer.render(quadScene,ortho);
      quad.material=blurMat;blurMat.uniforms.tDiffuse.value=brightRT.texture;blurMat.uniforms.uDir.value.set(1,0);
      renderer.setRenderTarget(blurRT1);renderer.render(quadScene,ortho);
      blurMat.uniforms.tDiffuse.value=blurRT1.texture;blurMat.uniforms.uDir.value.set(0,1);
      renderer.setRenderTarget(blurRT2);renderer.render(quadScene,ortho);
      quad.material=compositeMat;compositeMat.uniforms.uStrength.value=strength;
      renderer.setRenderTarget(null);renderer.render(quadScene,ortho);
      renderer.autoClear=oldAutoClear;
    }
    function dispose(){
      sceneRT.dispose();brightRT.dispose();blurRT1.dispose();blurRT2.dispose();
      quadGeo.dispose();brightMat.dispose();blurMat.dispose();compositeMat.dispose();
    }
    return {setSize,render,dispose};
  }
  // Reserve the same scene lights before shader compilation and on level entry.
  function prepareLighting(scene){sharedFlash(scene);sharedMuzzlePool(scene)}
  host.ArcFX={createWeapon,hasWeapon,weaponForm:id=>weaponForm[id]||id,createWorldFX,createAtmosphere,createBloomPass,prepareLighting,playAudio,warmHurtAudio};
})(typeof window==='undefined'?globalThis:window);
