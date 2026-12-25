/* Geometry in CSS pixels. Observers follow safe-area and content changes,
   including the width of the vitals strip, without polling during gameplay. */
(() => {
 'use strict';
 const key='turno.touchLayout',defaults={large:false,moveX:0,moveY:0,actX:0,actY:0};
 const prefs={...defaults};
 try{
  const saved=JSON.parse(localStorage.getItem(key));
  if(saved){
   prefs.large=saved.large===true;
   for(const k of ['moveX','moveY','actX','actY'])
    if(Number.isFinite(saved[k]))prefs[k]=Math.max(-2,Math.min(3,Math.round(saved[k])));
  }
 }catch(_){}
 const $=id=>document.getElementById(id);
 const hud=$('hud'),joy=$('joy'),roll=$('moveActions'),actions=hud.querySelector('.gunControls');
 const side=actions.querySelector('.gunSide'),fire=$('fire'),vitals=$('vitals');
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const px=(node,prop,value)=>{
  const v=Math.round(value)+'px';
  if(node.style[prop]!==v)node.style[prop]=v;
 };
 function position(node,left,inset,bottom){
  const free=left?'right':'left';
  if(node.style[free]!=='auto')node.style[free]='auto';
  px(node,left?'left':'right',inset);
  px(node,'bottom',bottom);
 }
 function arrange(){
  const w=hud.clientWidth,h=hud.clientHeight;
  if(!w||!h)return;
  const lefty=document.body.classList.contains('lefty');
  const stacked=h>w,short=h<=330,large=prefs.large;
  const stepX=clamp(w*.013,6,18),stepY=clamp(h*.035,8,24);
  const reach=w/2-(stacked?8:w<490?12:28);
  const base=short?97:clamp(h*.23,112,165);
  const stick=Math.min(base*(large?1.16:1),reach-(stacked?12:84));
  const hit=Math.min(clamp(h*.16,70,108)*(large?1.21:1),reach-(stacked?10:84));
  const edge=short?12:clamp(h*.054,17,62);
  const low=Math.max(42,h-vitals.offsetTop+6);
  const gutter=Math.max(0,(w-vitals.offsetWidth)/2-8);
  hud.classList.toggle('touchStacked',stacked);
  hud.classList.toggle('touchCompact',!stacked&&w<620);
  hud.classList.toggle('touchLarge',large);
  px(joy,'width',stick);px(joy,'height',stick);
  px(fire,'width',hit);px(fire,'height',hit);
  // Landscape: the movement buttons follow the rim of the joystick, from its
  // outer side over the top, so that nothing stands in front of the hero.
  hud.classList.toggle('touchArc',!stacked);
  const rollH=roll.offsetHeight,size=large?56:short?44:48;
  const pad=clamp(clamp(w*.043,17,84)+stepX*prefs.moveX,stacked?9:Math.min(size+12,reach-stick-size),reach-stick-(stacked?0:size));
  const right=clamp(clamp(w*.037,15,80)+stepX*prefs.actX,9,reach-actions.offsetWidth);
  const maxHeight=h-Math.min(95,h*.30);
  const moveFloor=pad+stick>gutter||stacked?low:9;
  const jy=clamp(edge+stepY*prefs.moveY,moveFloor,maxHeight-stick-(stacked?rollH+12:size*.8));
  const ay=clamp(edge+stepY*prefs.actY,right+hit>gutter||stacked?low:9,maxHeight-(stacked?actions.offsetHeight:Math.max(hit,side.offsetHeight)));
  position(joy,!lefty,pad,jy);
  position(roll,!lefty,pad,stacked?jy+stick+12:jy);
  if(stacked){if(roll.style.width)roll.style.width=roll.style.height=''}
  else{px(roll,'width',stick);px(roll,'height',stick);arc(stick,size,pad,lefty)}
  // Auxiliary buttons always clear the health strip, even when fire is lower.
  px(side,'marginBottom',stacked?0:Math.max(3,low-ay));
  position(actions,lefty,right,ay);
 }
 // Buttons on an arc around the stick, first one on the outer side.
 function arc(stick,size,pad,lefty){
  const r=stick/2+size/2+6,c=stick/2,room=Math.min(1,(c+pad-4-size/2)/r);
  const step=2*Math.asin(Math.min(1,(size+4)/2/r));
  let a=Math.PI-Math.acos(room);
  for(const node of roll.children){
   if(node.hidden)continue;
   const x=c+r*Math.cos(a)*(lefty?-1:1)-size/2,y=c+r*Math.sin(a)-size/2;
   px(node,'width',size);px(node,'height',size);px(node,'left',x);px(node,'bottom',y);
   a-=step;
  }
 }
 let pending=0;
 function schedule(){
  if(!pending)pending=requestAnimationFrame(()=>{pending=0;arrange()});
 }
 const observe=new ResizeObserver(schedule);
 for(const node of [hud,vitals,side,roll])observe.observe(node);
 const changes=new MutationObserver(arrange);
 changes.observe(document.body,{attributes:true,attributeFilter:['class']});
 changes.observe(hud,{attributes:true,attributeFilter:['hidden']});
 for(const node of roll.children)changes.observe(node,{attributes:true,attributeFilter:['hidden']});
 function edit(parent,{el,button,selected,section,icon},left,setLeft){
  const summary=el('div','touchSummary');
  const reset=button('Ripristina','soft',()=>{
   Object.assign(prefs,defaults);
   if(left){left=false;setLeft(left)}
   update();
  },'touchReset');
  summary.append(el('div','metaLbl','Dimensioni'),reset);parent.append(summary);
  const sizes=el('div','choiceGrid touchSizes');
  const normal=button('Standard','choice',()=>{prefs.large=false;update()},'touchStandard');
  const big=button('Grandi','choice',()=>{prefs.large=true;update()},'touchLarge');
  sizes.append(normal,big);parent.append(sizes);
  const mirror=button('','soft',()=>{left=!left;setLeft(left);update()},'touchMirror');
  const preview=el('div','touchPreview');
  preview.setAttribute('aria-hidden','true');
  const stick=el('div','touchStick'),action=el('div','touchAction');
  stick.append(icon('roll'));action.append(icon('aim'));
  preview.append(stick,action,el('div','touchHealth'),el('div','touchAim'));
  const specimen=el('div','touchSpecimen');
  specimen.append(el('div','metaLbl','Anteprima'),preview,mirror);
  parent.append(specimen);
  const sliders=[];
  for(const [group,title] of [['move','Movimento'],['act','Azioni']]){
   const box=section(title);
   for(const [suffix,caption] of [['X','Dal bordo'],['Y','Altezza']]){
    const label=el('label','touchRange'),out=el('output'),input=el('input');
    const k=group+suffix;
    input.type='range';input.min='-2';input.max='3';input.step='1';input.id='touch'+k;
    input.setAttribute('aria-label',title+' · '+caption);
    input.oninput=()=>{prefs[k]=Number(input.value);update()};
    label.append(el('span','',caption),input,out);box.append(label);
    sliders.push({k,input,out});
   }
  }
  parent.append(el('p','hint','I comandi si fermano ai limiti dello spazio disponibile. La barra della vita resta libera.'));
  function update(save=true){
   selected(normal,!prefs.large);selected(big,prefs.large);
   mirror.textContent='Joypad a '+(left?'destra':'sinistra')+'  ⇄';
   mirror.setAttribute('aria-pressed',String(left));
   preview.classList.toggle('large',prefs.large);
   for(const {k,input,out} of sliders){
    const val=prefs[k];
    input.value=val;
    out.textContent=val>0?'+'+val:String(val);
    preview.style.setProperty('--'+k,val);
   }
   if(save){
    try{localStorage.setItem(key,JSON.stringify(prefs))}catch(_){}
    arrange();
   }
  }
  update(false);
 }
 window.UTTouchLayout={edit};
})();
