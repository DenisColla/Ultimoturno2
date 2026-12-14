/* Casa. View the broadcast through a second, small camera inside the TV.
   The remote, the screen and the room light follow the same channel cuts. */
(function(host){
 'use strict';
 const sat=x=>Math.max(0,Math.min(1,x));
 function sm(a,b,t){const p=sat((t-a)/(b-a));return p*p*(3-2*p)}
 function create({scene,camera,renderer,hero,villain,low,lines,duration,releaseSet}){
  const T=host.THREE,PI=Math.PI;
  const [first,news,last]=lines;
  const tv=new T.Scene(),lens=new T.PerspectiveCamera(20,16/9,.05,12);
  const target=new T.WebGLRenderTarget(low?480:768,low?270:432,{depthBuffer:true});
  const tex=new T.TextureLoader();
  function texture(path){
   const map=tex.load(path);map.colorSpace=T.SRGBColorSpace;return map
  }
  function paint(w,h,draw){
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   const g=canvas.getContext('2d');draw(g,w,h);
   const img=new T.CanvasTexture(canvas);img.colorSpace=T.SRGBColorSpace;return img;
  }
  function mat(color,roughness=.74,metalness=0,map=null){return new T.MeshStandardMaterial({color,roughness,metalness,map})}
  const ink=new T.MeshBasicMaterial({color:0x040608});
  const lit=(color,opts)=>new T.MeshBasicMaterial({color,toneMapped:false,...opts});
  const wood=mat(0xc29d81,.45,.04,texture('world-media/walnut-albedo.webp'));
  const dark=mat(0x161b22,.46,.4),brass=mat(0xad7844,.33,.72),stone=mat(0x48515a,.98,0,texture('world-media/plaster-albedo.webp'));
  const cube=new T.BoxGeometry(),flat=new T.PlaneGeometry();
  function mesh(stage,shape,material,x,y,z,w=1,h=1,d=1){
   const m=new T.Mesh(shape,material);m.position.set(x,y,z);m.scale.set(w,h,d);stage.add(m);return m
  }
  function box(stage,m,x,y,z,w,h,d){return mesh(stage,cube,m,x,y,z,w,h,d)}
  function face(stage,m,x,y,z,w,h){
   const plane=mesh(stage,flat,m,x,y,z,w,h);plane.rotation.y=PI;return plane
  }
  function point(stage,color,power,range,x,y,z){
   const l=new T.PointLight(color,power,range);l.position.set(x,y,z);stage.add(l);return l
  }
  function sun(stage,color,power,x,y,z){
   const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);stage.add(l);return l
  }
  // Upholstered cushions with soft corners, piping and cloth grain.
  const clothMap=paint(192,192,(g,w,h)=>{
   const p=g.createImageData(w,h);
   let seed=127;
   for(let i=0;i<w*h;i++){
    seed=Math.imul(seed,48271)>>>0;
    const c=166+(seed%58)+((i+Math.floor(i/w))%3)*10;
    p.data[i*4]=p.data[i*4+1]=p.data[i*4+2]=c;p.data[i*4+3]=255;
   }
   g.putImageData(p,0,0)
  });
  clothMap.wrapS=clothMap.wrapT=T.RepeatWrapping;clothMap.repeat.set(3,2);
  const cloth=mat(0x37414a,.94,0,clothMap),edge=mat(0x53606b,.90,0,clothMap);
  function cushion(x,y,z,w,h,d,m,r){
   const shape=new T.BoxGeometry(w,h,d,10,6,6),p=shape.attributes.position;
   const half=new T.Vector3(w/2-r,h/2-r,d/2-r),neg=half.clone().negate(),q=new T.Vector3(),v=new T.Vector3();
   for(let i=0;i<p.count;i++){
    q.fromBufferAttribute(p,i);v.copy(q).clamp(neg,half);q.sub(v).setLength(r).add(v);
    p.setXYZ(i,q.x,q.y,q.z)
   }
   shape.computeVertexNormals();return mesh(scene,shape,m,x,y,z)
  }
  function pad(x,z){
   cushion(x,.326,z,.985,.224,.80,cloth,.069);
   cushion(x,.414,z,.96,.027,.79,edge,.013);
   cushion(x,.427,z,.955,.048,.777,cloth,.023);
   cushion(x,.586,z-.436,.99,.43,.207,cloth,.094).rotation.x=-.14
  }
  const shade=paint(128,128,(g,w,h)=>{
   const gradient=g.createRadialGradient(w/2,h/2,1,w/2,h/2,w/2);
   gradient.addColorStop(0,'rgba(0,0,0,.92)');gradient.addColorStop(.64,'rgba(0,0,0,.6)');gradient.addColorStop(1,'rgba(0,0,0,0)');
   g.fillStyle=gradient;g.fillRect(0,0,w,h)
  });
  const shadow=lit(0xffffff,{transparent:true,map:shade,depthWrite:false});
  function contact(x,y,z,w,d){mesh(scene,flat,shadow,x,y,z,w,d).rotation.x=-PI/2}
  scene.background=new T.Color(0x05070a);scene.fog=new T.FogExp2(0x060915,.09);
  scene.add(hero.root);hero.root.position.set(0,0,0);
  pad(-.495,0);pad(.495,0);
  cushion(0,.201,0,2.25,.25,.93,cloth,.063);
  for(const s of [-1,1])cushion(s*1.092,.47,0,.22,.46,.97,cloth,.085);
  // A low back keeps the eagle in view on the first dolly.
  box(scene,wood,0,-.045,1.35,9,.09,8);
  box(scene,stone,0,1.89,3.54,8.5,4,.09);
  box(scene,stone,0,1.89,-2.62,8.5,4,.09);
  for(const s of [-1,1]){
   box(scene,stone,s*3.1,1.7,.45,.08,4,6);
   box(scene,wood,0,.092,s>0?3.46:-2.55,7,.18,.062);
   for(let n=0;n<10;n++){
    const curtain=mat(n%2?0x25222c:0x1d1b25,.96);
    box(scene,curtain,s*(1.60+n*.111),1.69,3.29+.048*Math.sin(n*2),.135,3.55,.15).rotation.y=(n%2?1:-1)*.39;
   }
  }
  contact(0,.007,0,3.6,2.1);
  contact(.1,.009,3.1,3.5,1.16);
  const cx=.18,cz=2.92,cy=1.39;
  box(scene,wood,cx,.446,3.11,2.48,.478,.54);
  box(scene,dark,cx,.458,2.825,2.444,.418,.045);
  for(let i=-1;i<=1;i++){
   box(scene,wood,cx+i*.81,.459,2.799,.795,.392,.021);
   box(scene,brass,cx+i*.81,.602,2.78,.197,.012,.014)
  }
  box(scene,wood,cx,.717,3.09,2.55,.072,.63);
  for(const s of [-1,1]){
   box(scene,dark,cx+s*1.06,.107,2.97,.095,.21,.33);
   box(scene,dark,cx+s*.664,.794,cz,.047,.145,.207).rotation.z=s*.48;
  }
  // Low living-room table, tray, cup and folded newspaper.
  box(scene,wood,.21,.397,1.40,1.59,.061,.752);
  box(scene,brass,.21,.364,1.4,1.558,.008,.731);
  for(const s of [-1,1])box(scene,dark,.21+s*.667,.18,1.4,.046,.36,.594);
  contact(.21,.006,1.4,2.65,1.5);
  const cup=mat(0xb9c7bc,.24,.05),coffee=mat(0x211711,.28);
  mesh(scene,new T.CylinderGeometry(.059,.047,.117,22),cup,.42,.487,1.24);
  mesh(scene,new T.CylinderGeometry(.053,.054,.003,22),coffee,.42,.546,1.24);
  mesh(scene,new T.TorusGeometry(.031,.007,6,18),cup,.478,.49,1.24);
  contact(.42,.428,1.24,.215,.201);
  const paper=paint(256,320,(g,w,h)=>{
   g.fillStyle='#ded9cc';g.fillRect(0,0,w,h);g.fillStyle='#2d3136';g.font='bold 34px serif';g.fillText('TIRANA',15,45);
   g.fillRect(15,58,222,4);g.fillRect(15,77,115,94);
   for(let i=0;i<38;i++)for(let j=0;j<2;j++)if(j||i>16)g.fillRect(15+j*115,77+i*6,96-i%6*5,2)
  });
  const newspaper=mesh(scene,flat,mat(0xe4e2dc,.94,0,paper),-.15,.436,1.49,.33,.402);
  newspaper.rotation.set(-PI/2,0,PI-.18);
  // A dim amber practical in the hallway rim-lights Edo on the reverse angle.
  box(scene,ink,1.07,1.43,-2.56,1.43,2.86,.035);
  box(scene,lit(0x56372b),1.76,1.5,-2.526,.018,2.49,.036);
  box(scene,wood,1.20,.56,-1.23,.56,.052,.56);
  box(scene,dark,1.20,.28,-1.23,.29,.559,.29);
  box(scene,brass,1.20,.764,-1.23,.035,.373,.035);
  mesh(scene,new T.CylinderGeometry(.135,.216,.265,22),lit(0xb77546),1.20,1,-1.23);
  point(scene,0xff8844,.66,2.9,1.20,1.12,-1.10);
  scene.add(new T.HemisphereLight(0xbbd8ff,0x775061,.31));
  sun(scene,0xffcc9a,1.22,1.5,2,-3.3);
  const key=point(scene,0xb0deff,6.6,5.7,.22,1.51,2.33);
  const bounce=point(scene,0x8ec9ff,1.34,2.62,-.54,1.55,.87);
  point(scene,0xffb582,.96,2.54,.18,1.44,-.84);
  // TV broadcast. The address, studio logo and politician are all in-world.
  const H=1.006,W=H*16/9;
  box(scene,dark,cx,cy,cz+.03,W+.071,H+.077,.08);
  box(scene,ink,cx,cy,cz-.007,W+.022,H+.03,.02);
  const live=lit(0xffffff,{map:target.texture});
  const image=face(scene,live,cx,cy,cz-.02,W,H);
  face(scene,lit(0xff544d),cx-.808,.872,cz-.022,.022,.006);
  const stripeMap=paint(768,432,(g,w,h)=>{
   for(let i=0;i<h;i+=4){g.fillStyle='#02091636';g.fillRect(0,i,w,1)}
   g.fillStyle='#ca1322';g.fillRect(25,21,102,31);g.fillStyle='#fff';g.font='bold 19px sans-serif';g.fillText('● LIVE',39,43);
   g.fillStyle='#fff';g.font='bold 23px sans-serif';g.fillText('TV',675,45);g.fillStyle='#ee3046';g.fillRect(710,21,31,31);
   g.fillStyle='white';g.fillText('7',719,45);
   g.fillStyle='#09142ded';g.fillRect(25,334,718,66);g.fillStyle='#bd1a2e';g.fillRect(25,334,7,66);
   g.fillStyle='#fff';g.font='bold 25px sans-serif';g.fillText('IDRAMO',52,375);
   g.fillStyle='#aad1ee';g.font='bold 17px sans-serif';g.fillText('DIRETTA DAL PARLAMENTO',379,373);
   g.fillStyle='#e53442';g.fillRect(25,400,718,4)
  });
  const caption=face(scene,lit(0xffffff,{map:stripeMap,transparent:true,depthWrite:false}),cx,cy,cz-.021,W,H);
  caption.renderOrder=2;
  const feeds=['#102839','#193052','#382347','#043434'].map((col,i)=>lit(0xffffff,{map:paint(512,288,(g,w,h)=>{
   g.fillStyle=col;g.fillRect(0,0,w,h);
   for(let j=0;j<58;j++){g.fillStyle='rgba(200,218,253,'+((j*23%17)*.004)+')';g.fillRect(0,j*5,w,2)}
   g.font='bold 24px sans-serif';g.fillStyle='#c4e6f4';g.fillText('CH 0'+[2,3,5,6][i],28,45);
   if(i===1||i===3){
    g.fillStyle='#5281a0';
    for(let n=0;n<25;n++)g.fillRect(n*22,h-45-(n*71)%112,21,160);
    g.fillStyle='#0c243d';g.fillRect(0,h-50,w,50);g.fillStyle='#e5edf8';g.fillText(i===1?'MOTI     12°   TIRANË':'STUDIO  •  21:00',28,h-14)
   }else{
    for(let n=0;n<8;n++){g.fillStyle=['#bbc7c4','#d4b852','#53aaca','#4e9a76','#a45392','#bc4b40','#314a87','#121927'][n];g.fillRect(n*64,70,64,140)}
   }
  })}));
  const snow=lit(0xc2d7ee,{map:paint(256,144,(g,w,h)=>{
   let seed=103;const a=g.createImageData(w,h);
   for(let j=0;j<w*h;j++){seed=Math.imul(seed,16807)>>>0;const k=seed&255;a.data[4*j]=a.data[4*j+1]=a.data[4*j+2]=k;a.data[4*j+3]=255}
   g.putImageData(a,0,0)
  })});
  tv.background=new T.Color(0x0b1629);
  tv.add(villain.root,new T.HemisphereLight(0xd0e7ff,0x9996a3,1.32));
  sun(tv,0xffe6ce,2.45,-1.2,2.4,3);
  sun(tv,0xadd2ff,2.22,2,2,-2);
  const villainY=villain.eyeHeight;
  const studioBlue=mat(0x153552,.6),lineBlue=lit(0x56b6ce);
  box(tv,studioBlue,0,1.12,-.86,5,3,.14);
  for(let i=-7;i<8;i++){
   box(tv,mat(i%2?0x214f7a:0x1a3e62),i*.206,1.2,-.77,.16,3,.051);
   if(i%3===0)box(tv,lineBlue,i*.206,1.2,-.738,.007,3,.02)
  }
  const banner=texture('ui-media/albanian-flag.webp');
  const flag=mesh(tv,flat,lit(0xffffff,{map:banner}),-.50,villainY-.11,-.397,.56,.93);
  flag.rotation.y=.27;
  // Centre-crop the red field instead of stretching its emblem.
  banner.repeat.set(.55,1);banner.offset.x=.225;
  const chrome=mat(0x898787,.44,.75);
  for(const dx of [-.195,.195]){
   const stem=mesh(tv,new T.CylinderGeometry(.004,.006,.226,8),chrome,dx,villainY-.328,.214);
   stem.rotation.z=dx>0?.30:-.30;
   mesh(tv,new T.SphereGeometry(.022,12,8),dark,dx*.83,villainY-.215,.214)
  }
  box(tv,mat(0x322c34),0,villainY-.551,.10,1.1,.38,.40);
  lens.position.set(0,villainY-.035,1.85);
  lens.lookAt(0,villainY-.092,0);lens.updateProjectionMatrix();
  const hs={time:0,dt:0,seat:1,turn:0,lift:0,walk:0,gesture:0,mouth:0,yaw:0,pitch:0,zap:0};
  const vs={...hs,seat:0};
  let tvFrame=-1;
  function broadcast(t,dt,mouth){
   const f=Math.floor(t*(low?15:30));
   if(f===tvFrame)return;
   tvFrame=f;
   vs.time=t;vs.dt=dt;vs.mouth=mouth;
   vs.yaw=.13*Math.sin(t*1.72);vs.pitch=.06*Math.cos(t*2.35);
   vs.gesture=sm(news.start+.29,news.start+1,t)*(1-sm(news.end-.9,news.end,t))*(.64+.35*Math.cos(t*2.22));
   villain.pose(vs);
   const previous=renderer.getRenderTarget();
   try{renderer.setRenderTarget(target);renderer.render(tv,lens)}
   finally{renderer.setRenderTarget(previous)}
  }
  function shot(x,y,z,tx,ty,tz,fov){
   camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);
   camera.fov=fov*Math.max(1,Math.min(1.48,1.58/camera.aspect));
  }
  function update(t,dt,heroMouth,villainMouth){
   const u=sm(0,news.start+1.6,t),v=sm(news.start+.92,news.end-.31,t);
   const channel=t<.38?0:t<1.08?1:t<1.78?2:3;
   const since=t-(channel===0?0:channel===1?.38:channel===2?1.08:1.78);
   const tuning=channel>0&&since<.086;
   const on=t>1.92;
   if(on&&t<last.start+.2)broadcast(t,dt,villainMouth);
   image.material=on?live:tuning?snow:feeds[channel];
   caption.visible=on;
   const pulse=on?.96+.04*Math.cos(t*19)+villainMouth*.11:tuning?1.52:channel===2?.55:.90;
   key.intensity=6.6*pulse;bounce.intensity=1.34*pulse;
   key.color.setHex(channel===2?0xffbe99:0xb0deff);
   const beat=t-last.end;
   hs.time=t;hs.dt=dt;hs.mouth=heroMouth;
   hs.turn=sm(-.30,.90,beat);hs.lift=sm(.55,1.86,beat);
   hs.yaw=-.08*sm(last.start,last.start+1,t)-.15*sm(last.start+3.1,last.end-.4,t);
   hs.pitch=.035*Math.cos(2*t)-.12*sm(last.start+2.6,last.start+3.4,t);
   hs.zap=t<2.1?Math.max(0,1-Math.abs(t-.38)*6,1-Math.abs(t-1.08)*6,1-Math.abs(t-1.78)*6):0;
   hero.pose(hs);
   if(t<news.start+1.28){
    shot(.64+.12*u,1.35+.021*u,-1.57+.20*u,.49+.03*u,1.09+.02*u,1.25,37-1.6*u)
   }else if(t<news.end-.43){
    shot(.58-.22*v,1.54-.09*v,1.01+.30*v,cx,cy,cz,38-2*v)
   }else if(t<last.start+2.8){
    shot(.81+.09*v,1.34,-1.15,.41,1.16,1.32,34)
   }else if(beat<-.41){
    const p=sm(last.start+2.8,last.end,t);
    shot(-1.28+.09*p,1.205+.10*p,.83+.14*p,0,1.24,0,27-3*p)
   }else{
    const p=sm(-.41,1.45,beat);
    shot(-1.43+.20*p,1.17-.09*p,-.47+.19*p,0,1.20-.015*p,.035+.086*p,32.5-1.5*p)
   }
  }
  function dispose(){
   hero.root.removeFromParent();villain.root.removeFromParent();
   target.dispose();releaseSet(tv);
   for(const m of [...feeds,snow]){m.map.dispose();m.dispose()}
   live.dispose();image.material=ink
  }
  return {update,dispose}
 }
 host.UTStoryHouse={create};
})(window);
