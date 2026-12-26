/* Cinematic sets for the second through fourth chapters.
   All coordinates in metres. The three sets share a small staging toolkit.
   Opaque architecture is merged once by finish, including valves, bezels,
   railings and all the seating. Only the active chapter is constructed. */
(function(host){
 'use strict';
 const TAU=Math.PI*2,PI=Math.PI;
 const unit=n=>Math.max(0,Math.min(1,n));
 function smooth(a,b,t){const p=unit((t-a)/(b-a));return p*p*(3-2*p)}
 function linear(a,b,t){return unit((t-a)/(b-a))}
 function kit(T,scene,low){
  let seed=47011;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const colors=new Map(),layers=new Map(),base=new Map();
  const pivot=new T.Object3D(),v=new T.Vector3(),n=new T.Vector3(),normal=new T.Matrix3();
  function color(rgb){if(!colors.has(rgb))colors.set(rgb,new T.Color(rgb));return colors.get(rgb)}
  function part(type,layer,rgb,x,y,z,w,h,d,yaw=0,pitch=0,roll=0){
   if(!base.has(type))base.set(type,type==='block'?new T.BoxGeometry():
    type==='tube'?new T.CylinderGeometry(.5,.5,1,low?10:16):
    type==='hoop'?new T.TorusGeometry(.48,.02,6,36):new T.PlaneGeometry());
   if(!layers.has(layer))layers.set(layer,{p:[],n:[],c:[],idx:[]});
   const batch=layers.get(layer),shape=base.get(type),offset=batch.p.length/3,attr=shape.attributes;
   pivot.position.set(x,y,z);pivot.scale.set(w,h,d);
   pivot.rotation.set(pitch,yaw,roll,'YXZ');pivot.updateMatrix();
   normal.getNormalMatrix(pivot.matrix);
   const tint=color(rgb);
   for(let i=0;i<attr.position.count;i++){
    v.fromBufferAttribute(attr.position,i).applyMatrix4(pivot.matrix);
    n.fromBufferAttribute(attr.normal,i).applyNormalMatrix(normal);
    batch.p.push(v.x,v.y,v.z);batch.n.push(n.x,n.y,n.z);
    batch.c.push(tint.r,tint.g,tint.b);
   }
   for(let i=0;i<shape.index.count;i++)batch.idx.push(offset+shape.index.getX(i));
  }
  const box=(rgb,...a)=>part('block','body',rgb,...a);
  const metal=(rgb,...a)=>part('block','alloy',rgb,...a);
  const pipe=(rgb,...a)=>part('tube','alloy',rgb,...a);
  const hoop=(rgb,...a)=>part('hoop','alloy',rgb,...a);
  const bar=(rgb,...a)=>part('block','lit',rgb,...a);
  const bulb=(rgb,...a)=>part('tube','lit',rgb,...a);
  function seal(){
   for(const [key,b] of layers){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
    g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
    g.setIndex(b.idx);
    const mat=key==='lit'?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):
     new T.MeshStandardMaterial({vertexColors:true,metalness:key==='alloy'?.37:.04,roughness:key==='alloy'?.34:.78});
    const mesh=new T.Mesh(g,mat);mesh.name='Chapter · '+key;scene.add(mesh);
   }
   for(const g of base.values())g.dispose();
   base.clear();layers.clear();colors.clear()
  }
  function place(geometry,material,x,y,z,yaw=0,pitch=0,roll=0){
   const mesh=new T.Mesh(geometry,material);
   mesh.position.set(x,y,z);mesh.rotation.set(pitch,yaw,roll,'YXZ');scene.add(mesh);return mesh
  }
  function sheet(mat,x,y,z,w,h,yaw=0,pitch=0,roll=0){
   return place(new T.PlaneGeometry(w,h),mat,x,y,z,yaw,pitch,roll)
  }
  function canvas(w,h,paint){
   const el=document.createElement('canvas');el.width=w;el.height=h;
   paint(el.getContext('2d'),w,h);
   const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;return tex
  }
  function plate(text,ink,base,x,y,z,w,h,yaw=0){
   const width=low?384:640,height=Math.round(width*h/w);
   const map=canvas(width,height,(c,W,H)=>{
    c.fillStyle=base;c.fillRect(0,0,W,H);c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(4,4,W-8,H-8);
    c.textAlign='center';c.textBaseline='middle';c.font='bold '+(H*.72)+'px Arial,sans-serif';
    c.fillStyle=ink;c.fillText(text,W*.50,H*.55,W*.91)
   });
   return sheet(new T.MeshBasicMaterial({map,toneMapped:false}),x,y,z,w,h,yaw)
  }
  // Procedural scuffs and occluded frame edges keep the floor from reading as a flat colour.
  function floor(rgb,width,length,size,wear,grain=false){
   const N=low?192:384;
   const map=canvas(N,N,(c,w,h)=>{
    c.fillStyle=rgb;c.fillRect(0,0,w,h);
    for(let i=0;i<3500;i++){
     c.fillStyle=rand()<.52?'rgba(4,9,20,.14)':'rgba(220,228,220,.065)';
     c.fillRect(rand()*w,rand()*h,grain?1:1+5*rand(),grain?4+rand()*125:1+rand()*3)
    }
    const a=grain?5:1;
    for(let j=0;j<a;j++){
     c.fillStyle='#070c168a';c.fillRect(j*w/a,0,2,h);
     c.fillStyle='#eef4ff55';c.fillRect(j*w/a+2,0,1,h)
    }
    c.fillStyle='#05090d99';c.fillRect(0,0,w,3);
    if(wear){
     for(let i=0;i<8;i++){
      const m=(i%2)*18;
      for(let j=0;j<10;j++){
       c.save();c.translate((i+.5)*w/8,(j+.44)*h/10+m);
       c.rotate((j+i)%2?.68:-.68);c.fillStyle='#11151c90';c.fillRect(-8,0,18,4);
       c.fillStyle='#cbd0d533';c.fillRect(-8,0,17,1);c.restore();
      }
     }
    }
   });
   map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(width/size,length/size);
   sheet(new T.MeshStandardMaterial({map,metalness:grain?.06:.32,roughness:.43}),0,0,0,width,length,0,-PI/2)
  }
  const lightMap=canvas(128,128,c=>{
   const g=c.createRadialGradient(64,64,0,64,64,64);
   g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.24,'rgba(255,255,255,.52)');
   g.addColorStop(.59,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(255,255,255,0)');
   c.fillStyle=g;c.fillRect(0,0,128,128)
  });
  const soft=(rgb,strength)=>new T.MeshBasicMaterial({map:lightMap,color:rgb,transparent:true,opacity:strength,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false});
  function halo(rgb,x,y,z,w,h,opacity=.38,yaw=0){return sheet(soft(rgb,opacity),x,y,z,w,h,yaw)}
  function pool(rgb,x,z,w,d,opacity=.46,level=.008){return sheet(soft(rgb,opacity),x,level,z,w,d,0,-PI/2)}
  function point(rgb,amount,range,x,y,z){
   const p=new T.PointLight(rgb,amount,range,2);p.position.set(x,y,z);scene.add(p);return p
  }
  function light(rgb,amount,x,y,z){
   const p=new T.DirectionalLight(rgb,amount);p.position.set(x,y,z);scene.add(p);return p
  }
  function room(back,sky,ground,density){
   scene.background=new T.Color(back);scene.fog=new T.FogExp2(back,density);
   scene.add(new T.HemisphereLight(sky,ground,1.08));
  }
  let specks=null;
  function dust(rgb,h){
   if(low)return;
   const p=[];
   for(let i=0;i<220;i++)p.push(rand()*8-4,.3+h*rand(),rand()*10-5);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
   specks=new T.Points(g,new T.PointsMaterial({color:rgb,size:.014,map:lightMap,blending:T.AdditiveBlending,
     transparent:true,opacity:.36,depthWrite:false,toneMapped:false}));scene.add(specks)
  }
  function drift(t){if(specks){specks.position.y=Math.sin(t*.24)*.22;specks.position.x=Math.sin(t*.4)*.36}}
  return {box,bar,metal,pipe,bulb,hoop,seal,place,sheet,canvas,plate,floor,halo,pool,point,light,room,dust,drift,rand};
 }
 // The hold puts the speaker physically above the listener. All angles
 // stay on the same side of the line between the two until the last look.
 function ship(T,k,o){
  const {box,metal,pipe,hoop,bar,bulb,plate,light,point,room,dust,floor,halo,pool}=k;
  const steel=0x536e76,rib=0x233440,iron=0x121e26,brass=0xb48f52,oxide=0x99392a;
  room(0x10232e,0x899ca1,0x293f4c,.055);floor('#42575c',14,20,1.55,true);
  box(iron,0,6.6,0,13,.4,19);
  for(const z of [-6.25,8.35]){
   box(steel,0,3.15,z,12,6.4,.22);
   for(let j=-5;j<=5;j++)metal(rib,j,3.15,z+Math.sign(-z)*.16,.085,6.4,.18);
   metal(rib,0,5.75,z+Math.sign(-z)*.19,12,.24,.14)
  }
  for(const s of [-1,1]){
   const x=5.1*s;
   box(rib,x,3,0,.2,6.4,18);
   for(let j=0;j<5;j++){
    const z=5.2-j*2.35;
    metal(steel,x-.18*s,3,z,.32,6.3,.24);
    metal(rib,0,6,z,10.15,.42,.26);
    metal(steel,x-1*s,5.37,z,.23,2.3,.16,0,0,-s*.85);
    for(let i=0;i<3;i++)pipe(i===1?oxide:steel,x-s*(1.3+i*.31),5.65,z,.19,2.38,.19,0,PI/2);
    pipe(brass,x-s*1.61,5.65,z+.9,.25,.12,.25,0,PI/2);
    if(!(j%2)){
     bulb(0xff784d,x-.52*s,2.3,z,.16,.3,.16);
     metal(iron,x-.52*s,2.53,z,.28,.16,.28)
    }
   }
   for(const z of [1.2,5.3]){
    // Cast-iron cylinders, coupling bands and valve wheels.
    const side=s*2.92;
    metal(iron,side,.14,z,1.7,.28,3.85);
    pipe(steel,side,1,z,1.54,3.73,1.54,0,PI/2);
    for(const offset of [-1.84,-1.2,1.2,1.84])
     pipe(Math.abs(offset)<1.5?brass:rib,side,1,z+offset,1.6,.18,1.6,0,PI/2);
    for(const end of [-1,1]){
     const dz=z+end*1.98;
     pipe(iron,side,1,dz,1.27,.14,1.27,0,PI/2);
     pipe(steel,side,1,dz,.4,.32,.4,0,PI/2);
     hoop(oxide,side,1,dz+end*.18,.67,.67,.67);
     for(let i=0;i<3;i++)metal(oxide,side,1,dz+end*.175,.62,.034,.035,0,0,i*PI/3);
    }
    for(const offset of [-.57,.57]){
     pipe(oxide,side,3.1,z+offset,.23,3.02,.23);
     pipe(brass,side,1.81,z+offset,.34,.22,.34);
     pipe(steel,side,4.49,z+offset,.32,.13,.32)
    }
   }
   // Marking and low reflected spill in the walkway.
   box(brass,s*1.82,.006,0,.048,.009,14);
   pool(0x80eaff,s*1.33,1,.6,9,.16);
   bar(0x98f1ff,s*1.3,5.88,2.8,.11,.08,4.5);
   bar(0x98f1ff,s*1.3,5.88,-2.6,.11,.08,4.5);
  }
  // Rounded pressure door and barred portholes in the transverse bulkhead.
  metal(rib,0,1.2,-5.7,2.62,2.46,.31);
  metal(iron,0,1.17,-5.5,2.15,2.28,.19);
  metal(steel,0,1.13,-5.33,1.92,2.17,.19);
  hoop(iron,0,1.18,-5.19,.74,.74,.74);
  pipe(oxide,0,1.18,-5.16,.15,.13,.15,0,PI/2);
  for(let i=0;i<4;i++)metal(oxide,0,1.18,-5.16,.68,.045,.055,0,0,i*PI/4);
  plate('STIVA  /  04','#d9e8e4','#1d3841',0,2.01,-5.223,1.35,.27);
  for(const y of [.89,4.54])for(const x of [-3.6,-1.72,2.52,4.16]){
   const d=y>3?.86:.56;
   pipe(iron,x,y,-5.82,d+.2,.21,d+.2,0,PI/2);
   bulb(0xd0f3ff,x,y,-5.66,d,.06,d,0,PI/2);
   hoop(brass,x,y,-5.57,d+.14,d+.14,d+.14);
   for(let j=-1;j<2;j++)metal(rib,x+j*d*.25,y,-5.55,.032,d,.025);
   halo(0x9eeaff,x,y,-5.51,d*3.1,d*3.1,.38)
  }
  // Suspended deck with a lip, safety strips, rails and ladder.
  metal(iron,0,2.61,-4.43,10,.26,2.67);
  metal(0x718992,0,2.72,-3.09,10,.1,.11);
  for(let i=-16;i<=16;i++)box(brass,i*.31,2.57,-3.081,.134,.15,.02,0,0,.57);
  for(const x of [-4.3,-2.35,-.64,1.91,3.62,4.65])pipe(brass,x,3.25,-3.18,.063,1.11,.063);
  for(const y of [3.26,3.79])pipe(brass,0,y,-3.18,.07,9.85,.07,0,0,PI/2);
  for(const x of [-2.38,2.38]){
   metal(rib,x,1.21,-3.42,.19,2.51,.19);
   bar(0xfc8550,x,2.44,-3.01,.74,.065,.09);
   halo(0xff6632,x,2.46,-2.94,1.89,1.44,.45);
   pool(0xff4c1a,x,-2.2,1.45,3.87,.26)
  }
  for(const x of [-3.84,-3.22])pipe(brass,x,1.84,-2.82,.068,3.68,.068);
  for(let i=0;i<8;i++)pipe(steel,-3.53,.2+.31*i,-2.82,.045,.61,.045,0,0,PI/2);
  plate('PONTE   ↑','#e5ebd7','#1f3a3b',-2.67,3.54,-5.83,1.49,.33);
  plate('04','#cfb98e','#2a434e',2.82,2.94,8.09,1.64,.96,PI);
  light(0xffddbe,1.6,3,4,-2);light(0x7acce9,1.83,-4,2,2);
  point(0xa6ecff,8,7.1,1.2,3.4,.17);
  point(0xff6d3e,9.7,6,-1.53,2.18,2.75);
  const flash=point(0xf89155,4,4.85,2.3,5.11,-2.41);
  dust(0xbde9ef,5.6);
  const end=o.a.end,reply=o.b.start,by=2.74+o.ve;
  return (t,dt)=>{
   const walk=1-smooth(o.a.start-.57,o.a.start+.42,t);
   const p=linear(0,o.a.start+.43,t),z=1.14+2.18*(1-p)*(1-.22*p);
   const look=smooth(end-.21,reply+.53,t),taunt=smooth(reply-.32,reply+.94,t);
   const under=smooth(reply+1.4,o.b.end,t);
   flash.intensity=3.45+5.25*taunt+3.1*(1-smooth(.02,.19,Math.abs(t-end-.12)));
   o.hero(-.36,0,z,PI-.18,walk,-.1*(1-look),-.08+look*.53,0);
   o.bad(.83,2.74,-4.05+.43*taunt,-.23,0,.07*Math.sin(t*1.24),-.31-.08*under,
     taunt*(.24+.54*smooth(.3,.88,under)+o.vm*.23));
   if(t<o.a.start+.07){
    const u=smooth(-.36,o.a.start+.48,t);
    o.shot(1.34-u*.51,.8+.4*u,7.11-u*1.33,-.18,1.49+.15*u,.28,42)
   }else if(t<end+.16){
    const u=smooth(o.a.start-.5,end+.82,t);
    o.shot(1.04-.5*u,o.he-.14-u*.22,-1.09+.82*u,-.67,o.he-.23+.082*u+look*.19+o.crown,z-.14,34-3*u)
   }else if(t<reply+1.66){
    const u=smooth(end+.07,reply+1.95,t);
    o.shot(.58+.54*u,1.13+.47*u,3.3-.48*u,.19+.39*u,2.66+u*.88,-2.91,44-10*u)
   }else if(t<o.b.end+.09){
    const u=under;
    o.shot(1.77-.92*u,3.91+.26*u,-1.13-.96*u,.99,by-.24+.13*u,-3.62,32-8*u)
   }else{
    const u=smooth(o.b.end,o.duration+.25,t);
    o.shot(.84+u*.3,4.58,-2.86,-.38,o.he*.59,1.31,36-u*4);
   }
  }
 }
 function office(T,k,o){
  const {box,bar,metal,pipe,bulb,light,point,room,dust,floor,halo,pool,plate,place,sheet,canvas,rand}=k;
  const frame=0x293848,glass=0x0c1721,sky=0x78e5ff,gold=0xf5b164;
  room(0x0a1a2a,0x93bed5,0x344055,.069);
  floor('#475868',8,20,1.35,false);
  box(0x102032,0,3.54,0,8,.2,20);
  box(0x1e2a35,0,1.72,8.35,8,3.44,.32);
  // A pair of status textures give every server bay its own blink pattern.
  const ledMaps=[];
  for(let phase=0;phase<2;phase++){
   const map=canvas(128,384,(c,w,h)=>{
    for(let i=0;i<16;i++){
     if(phase===0){
      c.fillStyle='#06121d';c.fillRect(0,i*24,w,23);
      c.fillStyle='#294255';c.fillRect(1,i*24,w-2,2);
      c.fillStyle='#183345';for(let j=0;j<20;j++)c.fillRect(8+j*4,5+24*i,2,12)
     }
     for(let j=0;j<4;j++)if(rand()>.36){
      c.fillStyle=phase===0?(rand()>.86?'#ffa329':'#177da3'):rand()>.21?'#67f6ed':'#eb6a58';
      c.fillRect(j%2*9+101,24*i+6+Math.floor(j/2)*8,6,3)
     }
    }
   });
   ledMaps.push(map);
  }
  const blink=[];
  const fronts=new T.MeshBasicMaterial({map:ledMaps[0],toneMapped:false});
  for(let i=0;i<3;i++)blink.push(new T.MeshBasicMaterial({map:ledMaps[1],transparent:true,
     blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  for(const s of [-1,1]){
   const x=s*2.35;
   for(let j=0;j<10;j++){
    const z=7.21-j*1.03;
    box(glass,x,1.41,z,1.01,2.77,.99);
    for(const a of [-1,1])metal(frame,x-s*.51,1.41,z+.466*a,.08,2.76,.043);
    sheet(fronts,x-s*.514,1.44,z,.84,2.34,-s*PI/2);
    sheet(blink[(j+(s>0?1:0))%3],x-s*.518,1.44,z,.84,2.34,-s*PI/2);
    metal(frame,x-s*.53,2.64,z,.06,.12,.89);
    metal(frame,x-s*.53,.18,z,.06,.13,.89);
    metal(frame,0,3.33,z,6,.17,.08);
    if(!(j%3)){
     metal(frame,x-s*.22,1.58,z-.49,.68,3.17,.071);
     bar(sky,s*1.77,1.68,z-.49,.08,2.92,.025);
     halo(0x45baff,s*1.74,1.62,z-.49,.42,3.47,.31,-s*PI/2);
     pool(0x218eff,1.43*s,z-.49,1.01,1.4,.28)
    }
   }
   for(let j=0;j<6;j++){
    metal(frame,.97*s,3.24,6.45-j*1.76,.17,.16,1.64);
    bar(0xbeebff,.97*s,3.15,6.45-j*1.76,.077,.034,1.51);
   }
   bar(sky,s*1.66,.08,2.48,.03,.068,10.72);
   // No surface in the opening, just a tarnished metal arch and two door leaves.
   box(0x304352,s*2.31,1.67,-3.52,2.46,3.46,.53);
   metal(0x52667a,s*1.16,1.38,-3.16,.19,2.76,.27);
   bar(gold,s*1.092,1.35,-3.008,.026,2.57,.026);
   metal(0x394251,s*1.29,1.44,-4.76,.17,2.88,2.81);
   pipe(0xa6a19a,s*1.07,.88,-4.64,.041,2.41,.041,0,PI/2);
   bar(gold,s*1.08,1.29,-5.84,.052,2.47,.055);
   halo(0xff982f,s*1.08,1.32,-5.81,.72,3.23,.51);
   pool(0x1e86ba,s*.97,.82,.39,11,.16)
  }
  box(0x344553,0,3.05,-3.41,2.5,.74,.43);
  metal(frame,0,2.69,-3.15,2.5,.16,.28);
  metal(0x535f68,0,.05,-3.18,2.36,.1,.4);
  metal(0x49403b,0,1.33,-5.99,2.6,2.86,.24);
  metal(0x352825,0,2.79,-4.42,2.65,.18,2.89);
  bar(0xffde9d,0,2.68,-4.35,1.86,.07,1.29);
  for(let i=-5;i<=5;i++)metal(0x6a4532,i*.17,1.4,-5.82,.042,2.66,.06);
  metal(0x385166,1.53,1.28,-3.219,.23,.5,.13);
  for(const y of [1.22,1.37])bulb(gold,1.53,y,-3.139,.06,.028,.06,0,PI/2);
  plate('SERVER  /  02','#b4dce9','#123d47',-1.72,2.23,-3.18,.81,.19);
  plate('KOMPANIA','#b7edff','#162630',0,2.23,8.13,3.1,.53,PI);
  const number=plate('▼  03','#ffba6f','#150a04',0,3.019,-2.962,.94,.33);
  const counter=number.material.map,display=counter.image,c=display.getContext('2d');
  let shown=3;
  const doors=[];
  const steel=new T.MeshStandardMaterial({color:0x7891a0,metalness:.55,roughness:.36});
  for(const s of [-1,1]){
   const leaf=place(new T.BoxGeometry(1.122,2.58,.12),steel,s*.563,1.336,-3.344);
   doors.push(leaf);
  }
  const warm=point(0xff9f58,3.95,4.52,.47,2.32,-3.85);
  const spill=pool(0xff8234,0,-1.92,1.79,4.6,.01,.012);
  const glow=halo(0xff892b,0,1.72,-5.61,3.6,3.91,.54);
  light(0xffc7b1,1.38,1.5,2,-3);light(0x93ccff,1.54,-2,3,1);
  point(0x5bcfff,6.2,5,-1.09,2.25,2.1);
  point(0xf6d8ae,4.1,4,1.3,1.86,-.4);
  dust(0x68b2dc,2.8);
  const end=o.a.end,reply=o.b.start;
  return (t,dt)=>{
   const p=smooth(0,o.a.start+1.55,t),z=3.12-2.85*p;
   const reveal=smooth(end-.03,reply+.29,t),threat=smooth(reply,o.b.end,t);
   const count=3-Number(t>o.a.start+.35)-Number(t>end-.12);
   if(shown!==count){
    shown=count;
    c.fillStyle='#150a04';c.fillRect(6,6,display.width-12,display.height-12);
    c.fillStyle='#ffba6f';c.fillText(shown===1?'—  01':'▼  02',display.width*.5,display.height*.55,display.width*.91);
    counter.needsUpdate=true;
   }
   doors[0].position.x=-(.563+1.06*reveal);doors[1].position.x=-doors[0].position.x;
   warm.intensity=.47+5.25*reveal;
   glow.material.opacity=.52+.19*o.vm;
   spill.material.opacity=.53*reveal;
   for(let j=0;j<3;j++)blink[j].opacity=.31+.55*(Math.sin(t*7+j*3)+Math.sin(t*4.79+j*5)>.24?1:.13);
   o.hero(-.36,0,z,PI-.1,Math.sin(p*PI),.19*Math.sin(t*2)*(1-p),.22*smooth(end-.6,end-.18,t)-.21*reveal,0);
   o.bad(.035,0,-4.73+threat*.58,-.095,threat<1?Math.sin(threat*PI)*.21:0,-.12*Math.sin(threat*TAU),-.065+.18*o.vm,.22+.38*o.vm);
   if(t<o.a.start+.21){
    o.shot(.82-.62*p,1.22+.3*p,5.32-1.67*p,.22,1.34,-1.1,39)
   }else if(t<end-.71){
    const u=smooth(o.a.start,end-.33,t);
    o.shot(.89-.74*u,o.he-.17,-.41-1.41*u,-.67+.12*u,o.he-.152+o.crown,z,31-5*u)
   }else if(t<reply+.42){
    const u=smooth(end-.27,reply+.31,t);
    o.shot(.35-.32*u,1.69,-.38-.87*u,0,2.82-1.51*u,-3.78,39)
   }else if(t<o.b.end){
    o.shot(-.72+.83*threat,o.ve-.06-.21*threat,-1.89-.75*threat,.09,o.ve-.13+.07*threat,-4.44+threat*.32,26-3*threat)
   }else{
    const u=smooth(o.b.end,o.duration,t);
    o.shot(.5,1.38,1.95+u*.36,-.03,1.48,-3.91,31);
   }
  }
 }
 function parliament(T,k,o){
  const {box,bar,metal,pipe,bulb,light,point,room,dust,floor,halo,pool,plate,sheet,place,rand}=k;
  const wood=0x5d3024,dark=0x291e22,brass=0xc18a43,back=0x421420,red=0x841d2b;
  room(0x26171e,0xb6b0bd,0x563339,.038);
  floor('#4b2824',23,25,2.4,false,true);
  box(red,0,.013,3.98,3.24,.023,13.4);
  for(const s of [-1,1]){
   box(brass,1.52*s,.027,3.98,.034,.01,13.4);
   box(brass,1.44*s,.027,3.98,.009,.01,13.4)
  }
  box(dark,0,3.92,-8.56,22,8,.28);
  box(0x241924,0,3.92,10.36,22,8,.26);
  for(const s of [-1,1])box(dark,s*10.79,3.92,0,.29,8,21);
  box(0x33161b,0,7.88,0,23,.5,21);
  for(let i=0;i<4;i++){
   const h=.14*(i+1),z=-2.73-.32*i;
   box(wood,0,h*.5,z-2.27,8.52-i*.08,h,5.08);
   metal(brass,0,h-.032,z+.27,8.49-i*.08,.042,.08)
  }
  // Velvet folds and pilasters behind the speaker's dais.
  for(let j=-19;j<=19;j++){
   const v=rand();
   box(v<.5?0x5a1221:0x741222,j*.302,3.79,-7.94+v*.083,.33,7.67,.19,.15+v*.19);
   pipe(0x65101f,j*.302,3.79,-7.82,.16,7.6,.24)
  }
  for(const s of [-1,1]){
   for(const x of [4.27,5.37,7.93,9.33]){
    pipe(0x957666,s*x,3.86,-7.21,.53,7.72,.53);
    for(const y of [.23,.64,6.99,7.33])pipe(brass,s*x,y,-7.21,.62,.19,.62)
   }
   for(let j=0;j<7;j++){
    const z=-5.15+j*2.35;
    box(0x4a2d2b,s*10.31,3.9,z,1.02,7.8,2.3);
    pipe(brass,s*9.67,3.9,z,.29,7.8,.29);
    bar(0xffc475,s*9.43,4.1,z,.21,1.09,.21);
   }
   for(const x of [2.67,3.81,5.34,6.69,8.15]){
    metal(wood,x*s,4.1,10.05,.17,8.2,.26);
    bar(0xffcc79,x*s,4.67,9.88,.059,3.99,.062);
    halo(0xffad43,x*s,4.53,9.81,1.3,4,.34,PI)
   }
   for(let i=0;i<4;i++)metal(brass,s*(.29+i*.53),1.49,9.51,.028,2.69,.035);
  }
  for(const y of [5.93,6.37,6.51])metal(brass,0,y,9.68,19,.085,.12);
  for(const y of [.97,6.72,7.22])metal(brass,0,y,-7.47,20,.084,.11);
  for(const s of [-1,1])box(wood,s*1.022,1.5,9.58,2,3,.12);
  plate('KUVENDI','#f4e3ba','#14413f',0,3.31,9.68,2.95,.49,PI);
  // The actual in-game national flag, on a shallow folded textile.
  const cloth=new T.PlaneGeometry(5.9,3.61,52,4),p=cloth.attributes.position;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i);
   p.setZ(i,.065*Math.sin(x*5.45+y*.52)+.051*Math.sin(x*2.1-.48*y))
  }
  cloth.computeVertexNormals();
  const flag=new T.TextureLoader().load('ui-media/flag_albania_pbr.webp');
  flag.colorSpace=T.SRGBColorSpace;
  place(cloth,new T.MeshStandardMaterial({map:flag,color:0xffe6e5,roughness:.92}),0,4.72,-7.38);
  for(const s of [-1,1])metal(brass,2.87*s,2.04,-7.42,.033,1.55,.026);
  for(const s of [-1,1]){
   box(wood,2.32*s,.97,-5.76,2.89,.81,1.14);
   metal(brass,2.32*s,1.38,-5.76,2.97,.074,1.21);
   for(let i=0;i<3;i++)box(red,(1.39+i*.96)*s,1.56,-6.49,.78,.96,.16)
  }
  // Twin brass microphones, angled stems and a narrow illuminated rim.
  box(wood,0,1.13,-4.47,1.32,1.16,.54);
  box(0x3c2021,0,1.1,-4.193,1.17,.97,.033);
  metal(brass,0,1.69,-4.47,1.5,.07,.69);
  for(const s of [-1,1]){
   metal(brass,s*.61,1.1,-4.16,.025,.97,.017);
   if(o.loose&&s>0)continue; // Nell'epilogo questo microfono si strappa.
   pipe(0x14141b,s*.47,1.77,-4.41,.03,.13,.03);
   pipe(0x242125,s*.4,1.94,-4.49,.021,.34,.021,0,-.55,.46*s);
   pipe(0x13181c,s*.33,2.09,-4.6,.052,.118,.052,0,-1.05,.37*s);
   bulb(0xff3820,s*.33,2.08,-4.58,.055,.019,.055,0,-1.05,.37*s)
  }
  plate('SHQIPËRIA','#f3d09b','#39221b',0,1.23,-4.164,.85,.21);
  // Curvilinear seating: each seat and writing desk is tangent to the tier.
  for(let j=0;j<5;j++){
   const r=5.1+j*1.28,h=.13*j;
   for(const s of [-1,1])for(let i=0;i<5+j;i++){
    const a=s*Math.asin(2.33/r)+s*(i*.95/r);
    const sn=Math.sin(a),cs=Math.cos(a);
    function b(rgb,offset,y,w,d,e,mat=box){
     mat(rgb,sn*(r+offset),y+h,-3.15+cs*(r+offset),w,d,e,a)
    }
    b(wood,0,-.17-h*.5,1.14,.36+h,1.41);
    b(0x42241c,-.37,.46,.91,.85,.31);
    b(wood,-.32,.93,.95,.1,.49);
    b(brass,-.52,.962,.95,.046,.048,metal);
    b(0xb7d2cb,-.28,.987,.32,.01,.186);
    b(back,.24,.43,.69,.22,.46);
    b(red,.42,.869,.67,.95,.19);
    b(brass,.42,1.33,.68,.05,.22,metal)
   }
  }
  for(const radius of [3.95,6.34]){
   for(let i=0;i<48;i++){
    const a=i/48*TAU,x=radius*Math.sin(a),z=radius*Math.cos(a);
    metal(brass,x,6.26,z,radius*.14,.16,.12,a);
    bar(0xf8c17c,x,6.13,z,radius*.14,.048,.077,a);
    if(i%4||Math.abs(x)<.8)continue;
    const h=4.09+rand()*1.32;
    pipe(brass,x,(h+6.26)*.5,z,.026,6.26-h,.026);
    pipe(brass,x,h,z,.266,1.04,.266);
    bulb(0xffe8be,x,h,z,.284,.89,.284)
   }
  }
  light(0xffdeba,1.43,-3,3,2);light(0xacc6fa,1.09,2,2,-3);
  point(0xffc171,12,6,-1.46,3.5,-4.19);
  point(0xffce95,10,6,1.16,3.01,.22);
  point(0xff8660,9,6.3,-1.19,3.21,4.36);
  for(const x of [-3.61,3.61])halo(0xffba57,x,3.9,-7.04,1.72,5.32,.26);
  pool(0xe15529,0,.53,4.6,4.21,.28,.036);dust(0xffd49d,6);
  const end=o.a.end,reply=o.b.start,by=o.ve+.56;
  return (t,dt)=>{
   const p=linear(0,o.a.start+1.23,t),z=4.13-3.72*p*(1.35-.35*p);
   const shift=smooth(end-.36,reply+.2,t),threat=smooth(reply,o.b.end,t);
   o.hero(-.36,.025,z,PI-.065,(1-.24*p)*(1-smooth(.86,1,p)),0,.059+shift*.036,0);
   o.bad(0,.56,-4.98,-.066,0,.13*Math.sin(threat*7.4),-.101+.068*Math.sin(t*2.7),
    .08+.24*shift+.36*Math.sin(threat*PI)+.17*o.vm);
   if(t<o.a.start-.13){
    const u=smooth(-.41,o.a.start+.27,t);
    o.shot(1.59-.71*u,2.78-.38*u,-6.43+.4*u,-.24,2.36-u*.86,1.21,43-11*u)
   }else if(t<o.a.start+2.67){
    const u=smooth(o.a.start-.17,o.a.start+2.77,t);
    o.shot(o.crown?-.96+.42*u:1.48-.55*u,o.he-.29,-1.12,-.17,o.he-.3+1.94*o.crown,z,32-2*u+18*o.crown)
   }else if(t<end-.19){
    const u=smooth(o.a.start+2.18,end+.04,t);
    o.shot(.78-.87*u,o.he-.14-u*.12,-1.08+u*.19,-.46,o.he-.092+.066*u+o.crown,z,28-2*u+31*o.crown)
   }else if(t<reply+2.3){
    const u=smooth(end-.18,reply+2.5,t);
    o.shot(-1.26+.52*u,1.43+.3*u,2.43-.29*u,.25,2.53,-3.74,46-6*u)
   }else if(t<reply+5.33){
    const u=smooth(reply+2.21,reply+5.51,t);
    o.shot(1.04-u*.6,1.77+.17*u,-2.14-.52*u,.13,by-.27,-5.14,31-3*u)
   }else if(t<o.b.end-2.22){
    const u=smooth(reply+5.1,o.b.end-2.12,t);
    o.shot(.26+.56*u,o.he-.14,-1.13-.19*u,-.54,o.he-.086+o.crown,z,26-2*u+21*o.crown)
   }else if(t<o.b.end+.09){
    const u=smooth(o.b.end-2.22,o.b.end+.24,t);
    o.shot(-.76+.48*u,2.09,-3.26-.29*u,.035,by-.089,-5,24-3*u)
   }else{
    const u=smooth(o.b.end,o.duration+.41,t);
    o.shot(-1.12-.49*u,1.1+u*1.78,2.76+u*2.3,.24,2.32-u*.52,-3.08,47+6*u)
   }
  }
 }
 function create(ctx){
  const T=host.THREE,{scene,camera,hero,villain,low,world,lines,duration}=ctx;
  const k=kit(T,scene,low),shipboard=world==='ship';
  const baseFov=camera.fov,near=camera.near,far=camera.far;
  camera.near=.042;camera.far=54;
  const hp={time:0,dt:0,mouth:0,seat:0,turn:0,zap:0,lift:0,walk:0,yaw:0,pitch:0,gesture:0};
  const vp={...hp};
  let time=0;
  function actor(model,state,x,y,z,heading,walk,yaw,pitch,gesture){
   state.walk=walk;state.yaw=yaw;state.pitch=pitch;state.gesture=gesture;
   model.root.position.set(x,y,z);model.root.rotation.y=heading;model.pose(state)
  }
  const framing={
   // Extra headroom and an offset side angle for the knight's raised crest.
   crown:/^(skanderbeg|samurai)$/i.test(hero.root.name)?.123:0,
   a:lines[0],b:lines[1],duration,he:hero.eyeHeight||1.72,ve:villain.eyeHeight||1.76,vm:0,
   hero:(x,y,z,heading,walk,yaw,pitch,gesture)=>actor(hero,hp,x,y,z,heading,walk,yaw,pitch,gesture),
   bad:(x,y,z,heading,walk,yaw,pitch,gesture)=>actor(villain,vp,x,y,z,heading,walk,yaw,pitch,gesture),
   shot(x,y,z,tx,ty,tz,fov){
    // Widen a little on square tablets without enlarging the portrait crop
    // on panoramic screens. The ship camera rolls with the waterline.
    const extra=Math.min(1.34,Math.max(1,1.66/camera.aspect));
    const target=fov*extra;
    if(camera.fov!==target){camera.fov=target;camera.updateProjectionMatrix()}
    camera.position.set(x,y,z);
    camera.lookAt(tx,ty,tz);
    if(shipboard)camera.rotateZ(Math.sin(time*1.11)*.016);
   }
  };
  let act;
  if(world==='epilogue'){
   Object.assign(framing,{loose:true,lines,heroRoot:hero.root,badRoot:villain.root});
   parliament(T,k,framing);act=host.UTStoryEpilogue.act(T,{...k,scene},framing);
  }else act=(shipboard?ship:world==='office'?office:parliament)(T,k,framing);
  k.seal();scene.add(hero.root,villain.root);
  camera.updateProjectionMatrix();
  function update(t,dt,heroMouth=0,villainMouth=0){
   time=hp.time=vp.time=t;hp.dt=vp.dt=dt;
   hp.mouth=heroMouth;framing.vm=vp.mouth=villainMouth;
   act(t,dt);k.drift(t)
  }
  function dispose(){
   hero.root.removeFromParent();villain.root.removeFromParent();
   camera.near=near;camera.far=far;camera.fov=baseFov;camera.updateProjectionMatrix();
   // Only the two actor handles are shared. The story host walks the set
   // once after this detachment and frees the chapter's local resources.
  }
  return {update,dispose}
 }
 host.UTStoryChapters={create};
})(window);
