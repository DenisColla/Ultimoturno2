/* One turntable on the menu's existing WebGL canvas. No world, player, combat or economy state. */
(function(host){
 'use strict';
 // Set by tools/render_hero_stills.py when the four WebP files are packaged.
 const preRendered=true;
 let current=null;
 function studio(T){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,18);
  const pivot=new T.Group();
  scene.add(pivot,new T.HemisphereLight(0xfff0e2,0xa5adcf,1.42));
  function light(rgb,power,x,y,z){
   const key=new T.DirectionalLight(rgb,power);
   key.position.set(x,y,z);scene.add(key);
  }
  light(0xffe6c6,2.38,-3,4,4);
  light(0xa6cfff,1.07,3,.6,3);
  light(0xffbf84,4.35,2.5,2,-3);
  const pose={slash:3,slashProgress:-1,flaming:false};
  let actor=null,id='',baseHeight=2,knight=false;
  function release(){
   actor?.dispose();actor=null;id='';
   pose.slashProgress=-1;
  }
  // Cache key: hero, wardrobe look and sword tier (2.0), not just the id.
  function select(look){
   const key=lookKey(look);
   if(id===key)return;
   release();
   knight=!!look.sword;
   actor=host.ArcActors.create(look,false);
   id=key;
   pivot.add(actor.root);
   baseHeight=actor.eyeHeight+(knight?.53:.21);
   pivot.rotation.y=knight?-.19:-.37;
   actor.update(0,pose);
  }
  function frame(dt,aspect,progress,flame=false){
   pose.slashProgress=progress;
   pose.flaming=flame;
   actor.update(dt,pose);
   const p=progress<0?0:Math.min(1,progress/.26,(1-progress)/.23);
   const zoom=p*p*(3-2*p);
   const span=Math.max(baseHeight*1.07,(knight?(aspect===1?2.16:2.78):1.04)/aspect);
   const full=Math.max(span,3.55,3.8/aspect);
   const half=(span+(full-span)*zoom)/2;
   const centre=baseHeight*.5+(1.54-baseHeight*.5)*zoom;
   if(half!==camera.top||half*aspect!==camera.right){
    camera.left=-half*aspect;camera.right=half*aspect;
    camera.top=half;camera.bottom=-half;
    camera.updateProjectionMatrix();
   }
   camera.position.set(0,centre+.65,7);camera.lookAt(0,centre,0);
  }
  return {scene,camera,pivot,select,release,frame};
 }
 // A fresh source checkout can run without baked portraits. In Low, render
 // the selected hero once to a small texture, then draw only one quad.
 function freeze(T,renderer,live){
  const n=384,rt=new T.WebGLRenderTarget(n,n);
  rt.texture.colorSpace=T.SRGBColorSpace;
  const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),rgb=renderer.getClearColor(new T.Color());
  try{
   renderer.setRenderTarget(rt);renderer.setClearColor(0,0);
   live.frame(0,1,-1);
   renderer.clear();renderer.render(live.scene,live.camera);
  }finally{
   renderer.setRenderTarget(target);renderer.setClearColor(rgb,alpha);
  }
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,3);
  const card=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:rt.texture,transparent:true,toneMapped:false,depthTest:false}));
  camera.position.z=1;scene.add(card);live.release();
  return {scene,camera,release(){rt.dispose();card.material.dispose();card.geometry.dispose()}};
 }
 function lookKey(look){
  const w=host.UTWardrobe;
  return w&&look?.id?w.key(look.id,look.wardrobe,look.tier|0):String(look?.id||'');
 }
 // The hero as currently dressed: saved wardrobe and Skanderbeg's tier.
 function dressed(base){
  const w=host.UTWardrobe,u=host.UTUpgrades;
  if(!w||!base)return base;
  const tier=base.sword&&u?u.levels(base.id).tier:0;
  return w.compose(tier?Object.assign({},base,{tier}):base,w.look(base.id));
 }
 // Default outfit and a single blade: the pre-rendered still still matches.
 const plain=look=>!(look?.tier>=2)&&!(Array.isArray(look?.wardrobe)&&look.wardrobe.some(v=>v));
 function create(looks,quality){
  const $=id=>document.getElementById(id);
  const box=$('heroPreview'),turn=$('heroTurn'),photo=$('heroStill'),demo=$('heroDemo');
  const panel=$('panelView'),name=$('previewName'),hint=$('previewHint');
  const T=host.THREE,viewport=new T.Vector4();
  const r={x:0,y:0,w:0,h:0};
  let live=null,still=null,pending=[],stillUntil=0,selected=null,selectedKey='',forced=false,previous=0,elapsed=-1,origin=null;
  // Low quality draws a still unless the wardrobe screen forces the turntable.
  const lowNow=()=>quality.low&&!forced;
  function layout(){
   const rect=turn.getBoundingClientRect();
   r.x=rect.left;r.y=host.innerHeight-rect.bottom;r.w=rect.width;r.h=rect.height;
  }
  function rotate(angle){
   live.pivot.rotation.y=angle;
   const deg=(Math.round(angle*180/Math.PI)%360+360)%360;
   turn.setAttribute('aria-valuenow',String(deg));
   turn.setAttribute('aria-valuetext',deg+' gradi');
  }
  function finishDemo(){
   elapsed=-1;demo.disabled=false;
  }
  function freezeSoon(look){
   live=studio(T);live.select(look);
   pending=[];
   live.scene.traverse(node=>{
    const m=node.material;
    if(m)for(const key of ['map','normalMap','roughnessMap','aoMap']){
     if(m[key]?.isTexture&&!m[key].image)pending.push(m[key]);
    }
   });
   stillUntil=performance.now()+1200;layout();
  }
  /* show(h, opts): h.look (optional) is a composed look; otherwise the hero
   * is dressed from the saved wardrobe. opts.live keeps the 3D turntable on
   * Low too (wardrobe screen). */
  function show(h,opts){
   const base=h&&looks.find(v=>v.id===h.id);
   if(!base)return;
   const look=h.look&&h.look.id===h.id?h.look:dressed(base),key=lookKey(look),liveWanted=!!opts?.live;
   const changed=key!==selectedKey||liveWanted!==forced;
   forced=liveWanted;
   const low=lowNow(),photoOk=preRendered&&plain(look);
   panel.classList.add('showingHero');
   box.hidden=false;box.dataset.hero=h.id;
   if(selected!==h.id)delete box.dataset.frozen;
   box.classList.toggle('still',low);
   name.textContent=h.name;
   hint.textContent=low?(h.unlocked?'In uso':h.lockText):'Trascina per ruotare';
   demo.hidden=low||!look.sword;
   photo.hidden=!low||!photoOk;
   turn.tabIndex=low?-1:0;
   turn.setAttribute('role',low?'img':'slider');
   turn.setAttribute('aria-label',low?h.name:'Ruota '+h.name);
   for(const b of document.querySelectorAll('#heroChoices .heroCard')){
    b.classList.toggle('inspected',b.dataset.hero===h.id&&!h.unlocked);
   }
   if(selected===h.id&&!changed)return;
   still?.release();still=null;pending=[];delete box.dataset.frozen;
   finishDemo();origin=null;selected=h.id;selectedKey=key;previous=0;
   if(low){
    live?.release();live=null;
    if(photoOk){
     photo.onerror=()=>{
      if(selected===h.id&&lowNow()&&!live&&!still){photo.hidden=true;freezeSoon(look)}
     };
     photo.src='ui-media/hero-'+h.id+'.webp';
    }else freezeSoon(look);
   }else{
    if(!live)live=studio(T);
    live.select(look);rotate(live.pivot.rotation.y);layout();
   }
  }
  function hide(){
   if(!selected)return;
   box.hidden=true;panel.classList.remove('showingHero');
   selected=null;selectedKey='';forced=false;origin=null;finishDemo();
   live?.release();live=null;
   still?.release();still=null;pending=[];photo.onerror=null;
   photo.removeAttribute('src');delete box.dataset.hero;delete box.dataset.frozen;
  }
  function draw(renderer,time){
   if((!live&&!still)||r.w<1||r.h<1)return;
   if(lowNow()){
    if(!still){
     if(time<stillUntil&&pending.some(texture=>!texture.image))return;
     still=freeze(T,renderer,live);live=null;pending=[];
     box.dataset.frozen=selected;
    }
    const size=Math.min(r.w,r.h),clear=renderer.autoClear;
    renderer.getViewport(viewport);
    try{
     renderer.autoClear=false;
     renderer.setViewport(r.x+(r.w-size)/2,r.y+(r.h-size)/2,size,size);
     renderer.render(still.scene,still.camera);
    }finally{
     renderer.setViewport(viewport);renderer.autoClear=clear;
    }
    return;
   }
   const dt=previous?Math.min(.06,(time-previous)/1000):0;previous=time;
   const duration=host.UTSword.duration;
   if(elapsed>=0){
    elapsed+=dt;
    if(elapsed>=duration)finishDemo();
   }
   live.frame(dt,r.w/r.h,elapsed<0?-1:elapsed/duration,elapsed>=0);
   const clear=renderer.autoClear,exposure=renderer.toneMappingExposure;
   renderer.getViewport(viewport);
   try{
    renderer.autoClear=false;
    renderer.toneMappingExposure=1.03;
    renderer.setViewport(r.x,r.y,r.w,r.h);renderer.clearDepth();
    renderer.render(live.scene,live.camera);
   }finally{
    renderer.setViewport(viewport);
    renderer.toneMappingExposure=exposure;renderer.autoClear=clear;
   }
  }
  turn.addEventListener('pointerdown',e=>{
   if(lowNow()||!live||!e.isPrimary||elapsed>=0)return;
   turn.setPointerCapture(e.pointerId);
   origin={x:e.clientX,angle:live.pivot.rotation.y,id:e.pointerId};
  });
  turn.addEventListener('pointermove',e=>{
   if(live&&origin?.id===e.pointerId)rotate(origin.angle+(e.clientX-origin.x)*5/r.w);
  });
  turn.addEventListener('lostpointercapture',()=>{origin=null});
  turn.addEventListener('keydown',e=>{
   if(lowNow()||!live||elapsed>=0)return;
   if(e.key==='Home')rotate(0);
   else if(e.key==='ArrowRight'||e.key==='ArrowLeft')rotate(live.pivot.rotation.y+(e.key==='ArrowRight'?1:-1)*Math.PI/12);
   else return;
   e.preventDefault();
  });
  demo.addEventListener('click',()=>{
   if(!live||demo.hidden||elapsed>=0)return;
   origin=null;rotate(-.47);elapsed=0;demo.disabled=true;
  });
  if(host.ResizeObserver)new host.ResizeObserver(layout).observe(turn);
  host.addEventListener('resize',layout);
  current={show,hide,draw,get visible(){return !!selected}};
  return current;
 }
 host.UTHeroPreview={create,studio,lookKey,dressed,show:(h,o)=>current?.show(h,o),hide:()=>current?.hide()};
})(window);
