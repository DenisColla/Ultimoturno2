/* Arcade and armory panels. The scene still belongs to the home screen.
   Only the selected stage's WebP is attached; no second 3D world is built. */
(function(host){
 'use strict';
 // Names, arrival and way out come from the journey itself (stages.js).
 const titles=host.UTStages.titles;
 const number=new Intl.NumberFormat('it-IT',{maximumFractionDigits:0});
 // A textured plan stays usable even in a developer checkout without WebP stills.
 // One local SVG per selection, no network requests or WebGL context.
 const plans=[
  ['M55 34H345V252H55Z M104 56H292V183H104Z M165 56V133M229 56V133M104 117H165M229 117H292M165 183V161H229V183M165 117V142M229 117V142 M78 210h28v18H78Z M300 195h18v27h-18Z',
   'M195 74V151H255V131M195 151V217',[[195,74],[255,131],[195,217]]],
  ['M135 234V103L148 69L178 37L200 24L222 37L252 69L265 103V234Z M151 220H249V105L227 62H173L151 105Z M162 173h30v32h-30Z M208 166h27v34h-27Z M158 117h25v38h-25Z M205 121h33v28h-33Z M184 86h32v10h-32Z',
   'M200 225V160L194 115V69',[[200,225],[200,160],[194,69]]],
  ['M68 113L200 50L332 113L200 176Z M68 113V137L200 200L332 137V113 M68 162L200 225L332 162M68 186L200 249L332 186 M103 130L235 67 M146 150L278 88 M103 97L235 159M148 76L280 138',
   'M103 203L221 148L270 125L200 92',[[103,203],[221,148],[200,92]]],
  ['M64 46H336V245H64Z M94 69H306V226H94Z M127 69V205H273V69 M94 115H127M94 175H127M273 115H306M273 175H306 M168 88H232V109H168Z M143 111A57 52 0 0 0 257 111M143 133A57 52 0 0 0 257 133M143 155A57 52 0 0 0 257 155',
   'M200 157L132 169H108V93L65 92H51V44H200V96',[[200,157],[108,93],[51,44],[200,96]]]
 ];
 function plan(index,stage){
  const [rooms,route,points]=plans[index],[x,y]=points[stage];
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 400 300');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('stagePlan');
  const shape=(tag,attrs)=>{
   const node=document.createElementNS(svg.namespaceURI,tag);
   for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
   svg.append(node);
  };
  shape('path',{d:rooms,fill:'none',stroke:'#c2deee','stroke-width':1.7});
  shape('path',{d:route,fill:'none',stroke:'#ffcc7c','stroke-dasharray':'4 4','stroke-width':2});
  for(const [cx,cy] of points)shape('circle',{cx,cy,r:3,fill:'#fff2d6'});
  shape('circle',{cx:x,cy:y,r:13,fill:'#ee3c4655',stroke:'#ff7076'});
  shape('circle',{cx:x,cy:y,r:6,fill:'#ef2835',stroke:'#fff'});
  return svg;
 }
 function close(){
  document.getElementById('stageView')?.remove();
  document.getElementById('panelView').classList.remove('campaign');
 }
 function preview({level,index,start,end,worldName,locked,quota,duel,record,stars=0,el,icon}){
  const panel=document.getElementById('panelView'),body=document.getElementById('panelBody');
  panel.classList.add('campaign');
  const boss=host.UTRoster.levelBosses[level-1];
  const target=duel?boss.displayName+' e '+host.UTRoster.finalRival.displayName:boss.hudName||boss.displayName;
  const goal=host.UTStages.get(level).goal;
  const info=el('div','stageBrief'),main=el('div','stageTargets');
  const total=el('div'),rival=el('div');
  total.append(el('small','','Zombie'),el('strong','',quota));
  rival.append(el('small','',duel?'Boss finali':'Boss'),el('strong','',target));
  main.append(total,rival);
  info.append(main,el('p','',goal));
  const threat=el('small','stageThreat','Danno '+Math.round(10*Math.pow(host.ArcCombat?.curve?.bite||1.076,level-1))+
   (level>1?'  ·  Velocità +'+Math.round((Math.pow(host.ArcCombat?.curve?.pace||1.05,level-1)-1)*100)+'%':'  ·  Velocità base')+
   (host.ArcCombat?.hasElite?.(level)?'  ·  Élite':''));
  info.append(threat);
  body.append(info);
  const scene=el('aside',''),img=el('img'),caption=el('div','stageCaption');
  scene.id='stageView';scene.setAttribute('aria-live','polite');
  const fallback=()=>img.replaceWith(plan(index,level-start));
  const position=el('div','stagePosition'),world=el('span','',worldName);
  position.append(world,el('span','','Tappa '+(level-start+1)+' di '+(end-start)));
  const stops=el('span','stageStops');
  stops.setAttribute('aria-hidden','true');
  for(let n=start;n<end;n++)stops.append(el('b',n===level?'current':n<level?'past':''));
  position.append(stops);
  caption.append(position,el('h2','',titles[level-1]));
  const tag=el('div','stageBest');
  tag.append(icon(locked?'lock':'flag'),el('strong','',locked?'Livello bloccato':
   'Record  '+(Number.isFinite(record)&&record>0?number.format(record)+' pt':'—')));
  if(!locked&&record>0)tag.append(starRow(stars,el));
  scene.append(img,tag,caption);
  if(host.UTCampaignStills?.includes(level)){
   img.alt='';img.onerror=fallback;img.decoding='async';img.src='ui-media/arcade-'+level+'.webp';
  }else fallback();
  document.getElementById('stageView')?.remove();
  panel.append(scene);
 }
 // One star for finishing, one for staying healthy, one for the time.
 function starRow(n,el){
  const row=el('span','stars','★'.repeat(n)+'☆'.repeat(3-n));
  row.setAttribute('role','img');row.setAttribute('aria-label',n+' stelle su 3');
  return row;
 }
 function summary(data,el){
  const wrap=el('div','stageSummary'),list=[
   ['Livello completato',true,data.time>0?Math.floor(data.time/60)+':'+String(Math.floor(data.time%60)).padStart(2,'0'):''],
   ['Vita mai sotto il 35%',data.healthy,Math.round(100*(data.lowest||0))+'% minimo'],
   ['Entro '+Math.floor(data.par/60)+':'+String(data.par%60).padStart(2,'0'),data.quick,data.headshots?data.headshots+' colpi alla testa':'']];
  wrap.append(starRow(data.stars||1,el));
  for(const [label,done,detail] of list){
   const line=el('p',done?'done':'',(done?'★ ':'☆ ')+label);
   if(detail)line.append(el('small','',detail));
   wrap.append(line);
  }
  const fmt=window.ArcEconomy?.format,side=window.UTTeam?.GOALS[data.level-1];
  if(fmt&&side)wrap.append(el('p',data.goalDone?'done':'',(data.goalDone?'✓ ':'· ')+side.label+' · '+fmt(window.UTTeam.GOAL_LEK)));
  if(fmt&&data.starLek>0)wrap.append(el('p','done','Premio stelle: +'+fmt(data.starLek)));
  return wrap;
 }
 function reference(el,name,data,home){
  const row=el('div','shopCompare');
  row.append(el('strong','',(home?'Base · ':'In uso · ')+name),
   el('span','','Danno '+data.damage+'  ·  '+data.rpm+' colpi/min  ·  Caricatore '+data.clip));
  return row;
 }
 function comparison(el,stats,baseline,name){
  const block=el('div','compareStats');
  block.setAttribute('role','group');block.setAttribute('aria-label','Confronto con '+name);
  for(const [key,label] of [['damage','Danno'],['rpm','Colpi/min'],['clip','Caricatore']]){
   const line=el('span'),delta=stats[key]-baseline[key];
   const diff=el('b',delta>0?'gain':delta<0?'loss':'same',delta>0?'+'+delta:delta<0?'−'+Math.abs(delta):'=');
   line.append(el('small','',label),el('strong','',stats[key]),diff);
   block.append(line);
  }
  return block;
 }
 function offer(el,button,st,price,points,fmt,id){
  const group=el('div','shopOffer');
  group.append(button);
  const reason=el('small','');reason.id='shopReason-'+id;
  if(st?.state==='match'){
   reason.textContent=fmt(price)+' · '+(id==='hollow'?'Solo nel livello in corso':'Solo a partita avviata');
  }else if(st?.state==='buy'){
   if(points<price){
    reason.classList.add('short');
    reason.append(el('span','','Mancano '),el('strong','',fmt(price-points)));
   }else if(st.can)reason.textContent='Restano '+fmt(points-price);
   else reason.textContent='Partita terminata';
  }
  if(reason.textContent){
   button.setAttribute('aria-describedby',reason.id);
   group.append(reason);
  }
  return group;
 }
 host.UTCampaign={preview,summary,close,reference,comparison,offer};
})(window);
