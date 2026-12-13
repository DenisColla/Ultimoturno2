(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const icons = {
  sprint:'<circle cx="15" cy="4" r="2"/><path d="m3 11 4-4 5 1 4 5 5-1M12 8l-3 6 6 2 2 5M9 14l-3 5H2"/>',
  roll:'<path d="M5 10a8 8 0 1 1 1.4 7M2 6l3 5 5-3M8 16l2-3 3 2 3-4"/><circle cx="11" cy="9" r="1.6"/>',
  arcade:'<path d="M5 8h14l2 11-2 1-4-4H9l-4 4-2-1 2-11Z"/><path d="M7 11v4m-2-2h4"/><circle cx="15" cy="12" r="1"/><circle cx="18" cy="15" r="1"/>',
  training:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="m12 12 7-7"/>',
  figure:'<circle cx="12" cy="8" r="3.4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2M3 8V4h4m10 0h4v4"/>',
  figures:'<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0m0-14a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5"/>',
  heading:'<path d="m12 2 7.5 18-7.5-4-7.5 4Z"/>',
  arrow:'<path d="M4 12h15m-5-5 5 5-5 5"/>',back:'<path d="m10 5-7 7 7 7M4 12h17"/>',
  settings:'<path d="M4 7h8m5 0h3M4 17h3m5 0h8"/><circle cx="14.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>',
  house:'<path d="m3 11 9-8 9 8M5 10v10h14V10m-9 10v-6h4v6"/>',
  ship:'<path d="M3 13 12 9l9 4-3 6M6 19l-3-6m4-2V6h10v5M10 6V3h4v3M2 20q3 2 5 0 2 2 5 0 3 2 5 0 3 2 5 0"/>',
  office:'<path d="M5 21V4h12v17m0-11h3v11M3 21h19M8 8h1m3 0h1m-5 4h1m3 0h1m-5 4h1m3 0h1"/>',
  empty:'<path d="m12 3 9 5-9 5-9-5 9-5ZM3 8v9l9 5 9-5V8m-9 5v9"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="3"/>',play:'<path d="m7 4 13 8-13 8Z"/>',
  loadout:'<path d="M3 9h18v11H3zM8 9V6h8v3M3 13h18m-11 0v2h4v-2"/>',
  aim:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/>',
  life:'<path d="M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6Z"/>',
  ammo:'<path d="M6 18V8l2-4 2 4v10Zm8 0V8l2-4 2 4v10ZM5 20h14"/>',
  close:'<path d="m6 6 12 12m0-12L6 18"/>',lock:'<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  check:'<path d="m4 12 5 5L20 6"/>',exit:'<path d="M12 4H4v16h8m-1-8h10m-4-4 4 4-4 4"/>',
  retry:'<path d="M4 12a8 8 0 1 1 2 6m-2-6 0-7m0 7h7"/>',
  trail:'<path d="M3 18c6 0 3-12 9-12s2 12 9 12"/><circle cx="3" cy="18" r="1.5"/><circle cx="21" cy="18" r="1.5"/>',
  plus:'<path d="M12 4v16M4 12h16"/>',
  food:'<path d="M2 17h20M4 15a8 8 0 0 1 16 0M12 7V4m-2 0h4M5 20h14"/>',
  cart:'<path d="M3 4h3l2.5 11h10L21 8H7.2"/><circle cx="10" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  coin:'<circle cx="12" cy="12" r="8"/><path d="M14.5 9.2c-.6-.8-1.5-1.2-2.6-1.2-1.6 0-2.6.8-2.6 2s1 1.6 2.6 2c1.7.4 2.7.9 2.7 2.1s-1.1 2-2.7 2c-1.2 0-2.2-.5-2.8-1.3M12 6.5v11"/>',
  shield:'<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6Z"/>',flag:'<path d="M5 21V4m1 1c6-4 7 4 14 0v9c-7 4-8-4-14 0"/>'
 };
 const datasets = {
  house:['Casa','Dalle stanze della villa al giardino recintato.','house'],
  ship:['Nave','Dalla stiva al ponte scoperto, fino a prua.','ship'],
  office:['Compagnia','Sala macchine, server farm e laboratorio attico.','office'],
  empty:['Spazio vuoto','Piano libero con passaggio alla seconda zona.','empty']
 };
 const maps=['house','ship','office'], totals=[10,20,30,35,40,45,50,55,60];
 const gunNames={pistol:'Pistola',ak:'AK-47',launcher:'Lanciagranate',shotgun:'Shotgun',
  mp5:'MP5-SD',m870:'M870',python:'Python .44',scar:'SCAR-H',barrett:'Barrett M82',m249:'M249 SAW'};
 const gunOrder=window.ArcCombat?.order||Object.keys(gunNames);
 const fmt=n=>window.ArcEconomy.format(Number(n)||0);
 const copy = o => ({...o});
 const limit = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
 function read(key,fallback){try{const raw=localStorage.getItem('turno.'+key);return raw?JSON.parse(raw):fallback}catch(e){return fallback}}
 function write(key,val){try{localStorage.setItem('turno.'+key,JSON.stringify(val));return true}catch(e){return false}}
 const rawSettings=read('settings',{})||{};
 const config={sensitivity:limit(Number(rawSettings.sensitivity)||1,.45,1.9),leftHanded:!!rawSettings.leftHanded,
  quality:rawSettings.quality==='low'?'low':'high'};
 let cb={},screen='boot',setupMode='arcade',world='house',level=1,maxLevel=1,settingsFrom='home',noticeTimer=0;
 let game={mode:'training',level:1,room:'',hp:100,weapon:'pistol',weapons:['pistol'],ammo:Infinity};
 let shownHp=100,seenPickup=0,pickupTimer=0,weaponSignature='';
 let heroRoster=[
  {id:'edo',name:'Edo Ramo',world:1,unlocked:true,active:true,lockText:'Sbloccato'},
  {id:'salo',name:'Salo Beriso',world:2,unlocked:false,active:false,lockText:'Sblocca al Mondo 2'},
  {id:'aaron',name:'Aaron Velai',world:3,unlocked:false,active:false,lockText:'Sblocca al Mondo 3'}
 ];
 const input={x:0,y:0,lookX:0,lookY:0,fire:false,sprint:false,joystickEdge:false,roll:false}, keys=new Set();
 const sprintTouch={id:null},rollTouch={id:null};
 const joyState={id:null,x:0,y:0}, drag={id:null,x:0,y:0}, fireTouch={id:null,x:0,y:0};
 let fireKey=false,armed=false,persistControls=false,bulletCam=false;
 let storeFrom='pause',storeTab='ARMI',bannerTimer=0;const bannerQueue=[];
 function icon(name){
  const i=document.createElement('i');i.dataset.icon=name;i.setAttribute('aria-hidden','true');
  makeIcon(i);return i
 }
 function makeIcon(el){
  const path=icons[el.dataset.icon];if(path)el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>'
 }
 document.querySelectorAll('i[data-icon]').forEach(makeIcon);
 function el(tag,cl,txt){
  const n=document.createElement(tag);if(cl)n.className=cl;if(txt!==undefined)n.textContent=txt;return n
 }
 function button(txt,cls,fn,id){
  const b=el('button',cls,txt);b.type='button';if(id)b.id=id;b.addEventListener('click',fn);return b
 }
 function withIcon(b,id){b.prepend(icon(id));return b}
 function notice(text){
  const n=$('notice');clearTimeout(noticeTimer);n.textContent=text;n.hidden=false;noticeTimer=setTimeout(()=>{n.hidden=true},2600)
 }
 // Short toasts at the top centre for unlocks, ammo and overdrive. Kept in a
 // small queue so bursts of events do not hide each other.
 function banner(text){
  if(!text)return;
  if(bannerQueue.length>=4)bannerQueue.shift();
  bannerQueue.push(String(text));if(!bannerTimer)nextBanner()
 }
 function nextBanner(){
  const n=$('banner'),text=bannerQueue.shift();
  if(!text||screen!=='play'&&screen!=='store'&&screen!=='pause'){n.hidden=true;bannerTimer=0;bannerQueue.length=0;return}
  n.textContent=text;n.hidden=false;pulse(n,[{transform:'scale(1.12)',opacity:.4},{transform:'scale(1)',opacity:1}],220);
  bannerTimer=setTimeout(()=>{bannerTimer=0;if(bannerQueue.length)nextBanner();else n.hidden=true},bannerQueue.length?1300:1900)
 }
 function movement(){
  const right=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  const fwd=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
  const x=right+joyState.x,y=fwd+joyState.y,m=Math.max(1,Math.hypot(x,y));
  input.x=x/m;input.y=y/m;input.fire=fireKey||fireTouch.id!==null;
  input.joystickEdge=Math.hypot(joyState.x,joyState.y)>=.9;
  input.sprint=sprintTouch.id!==null||keys.has('ShiftLeft')||keys.has('ShiftRight');
  $('sprintBtn').setAttribute('aria-pressed',String(input.sprint));
  $('fire').classList.toggle('held',input.fire)
 }
 function clearInput(){
  sprintTouch.id=rollTouch.id=null;input.roll=false;
  keys.clear();joyState.id=drag.id=fireTouch.id=null;joyState.x=joyState.y=input.lookX=input.lookY=0;fireKey=false;
  $('knob').style.transform='';movement()
 }
 function closeArms(){armed=false;$('weaponPanel').hidden=true;$('armsBtn').setAttribute('aria-expanded','false')}
 function setBulletCam(active){
  if(bulletCam===active)return;
  bulletCam=active;
  if(active){closeArms();clearInput()}
  $('hud').classList.toggle('bulletCam',active);
 }
 function setScreen(s){
  if(screen!==s)clearInput();
  // The HUD itself is hidden during pause. Preserve the scene across its submenus.
  if(bulletCam&&s!=='play'&&s!=='pause'&&s!=='store'&&s!=='settings')setBulletCam(false);
  if(s==='play'&&(screen==='setup'||screen==='result'||screen==='loading')){
   shownHp=100;seenPickup=0;
   game.bossHp=0;$('bossMeter').hidden=true;
   Object.assign(game,{hp:100,maxHp:100,overdrive:0,lastPickup:null,pickupFood:null,pickupSerial:0,specialAmmo:0,weapons:['pistol'],weapon:'pistol',akUnlocked:false,akKills:0});
   const meter=$('healthMeter');meter.removeAttribute('data-condition');meter.setAttribute('aria-valuenow','100');
   $('hpBar').style.transform='scaleX(1)';$('hpTrail').style.transform='scaleX(1)';
  }
  if(s!=='play'){
   clearTimeout(pickupTimer);$('pickupMessage').hidden=true
  }
  if(s!=='play'&&s!=='pause'&&s!=='store'){clearTimeout(bannerTimer);bannerTimer=0;bannerQueue.length=0;$('banner').hidden=true}
  screen=s;document.body.dataset.screen=s;
  const hideMenu=s==='play'||s==='loading'||s==='interlude'||s==='boot';
  $('homeView').hidden=s!=='home';$('menuRoot').hidden=hideMenu;$('panelView').hidden=s==='home'||hideMenu;$('hud').hidden=s!=='play';
  $('levelLoading').hidden=s!=='loading';
  $('levelInterlude').hidden=s!=='interlude';
  if(s!=='play')closeArms();
  if(s==='play')$('notice').hidden=true
 }
 const body=()=>$('panelBody'),foot=()=>$('panelFoot');
 function panel(s,title,keepScroll=false){
  const prior=screen;
  setScreen(s);$('pageTitle').textContent=title;
  $('backBtn').setAttribute('aria-label',s==='pause'?'Riprendi':'Indietro');
  body().replaceChildren();foot().replaceChildren();foot().hidden=true;if(!keepScroll||prior!==s)body().scrollTop=0
 }
 function footer(txt,fn,id){const b=button(txt,'primary',fn,id);foot().hidden=false;foot().append(b);return b}
 function section(label,parent=body()){const box=el('div');box.append(el('div','metaLbl',label));parent.append(box);return box}
 function selected(b,yes){b.classList.toggle('chosen',yes);b.setAttribute('aria-pressed',String(yes))}
 function optsRow(txt,ic,fn,id){
  const b=button('','optionRow',fn,id);b.append(icon(ic),el('span','',txt),icon('arrow'));return b
 }
 function openMenu(){
  setScreen('home')
 }
 async function fadeBoot(black){
  const curtain=$('boot-curtain');
  curtain.classList.toggle('revealed',!black);
  // Wait for the compositor, including when the WebView resumes mid-fade.
  if(curtain.getAnimations){
   await Promise.all(curtain.getAnimations().map(a=>a.finished.catch(()=>{})))
  }else await new Promise(resolve=>setTimeout(resolve,900))
 }
 async function revealMenu(){
  await fadeBoot(false);
  $('boot-curtain').remove();
  $('interface').removeAttribute('inert')
 }
 function exitToMenu(){
  cb.menu?.();openMenu()
 }
 function enterSetup(mode){
  setupMode=mode;level=mode==='arcade'?maxLevel:1;
  world=mode==='arcade'?maps[Math.floor((level-1)/3)]:'house';
  setupPanel()
 }
 function setupPanel(){
  panel('setup',setupMode==='arcade'?'Arcade':'Training');
  const box=section('Ambiente'),choices=el('div',setupMode==='arcade'?'choiceGrid arcadeChoices':'choiceGrid');
  box.append(choices);
  for(const id of (setupMode==='training'?[...maps,'empty']:maps)){
   const [label,,ic]=datasets[id],b=button('','choice',()=>{
    world=id;if(setupMode==='arcade')level=maps.indexOf(id)*3+1;
    setupPanel()
   });
   b.dataset.world=id;b.append(icon(ic),el('span','',label));selected(b,id===world);choices.append(b)
  }
  if(setupMode==='arcade'){
   const sub=section('Livello'),grid=el('div','levels');sub.append(grid);
   const start=maps.indexOf(world)*3+1;
   for(let i=start;i<start+3;i++){
    const b=button('Liv. '+i,'level',()=>{level=i;setupPanel()});b.dataset.level=String(i);
    if(i>maxLevel){b.prepend(icon('lock'));b.disabled=true}
    selected(b,i===level);grid.append(b)
   }
  }
  const note=el('div','stageCard sceneNote');
  note.append(el('strong','',datasets[world][0]),el('br'));
  const locked=setupMode==='arcade'&&level>maxLevel;
  const boss=window.UTRoster.levelBosses[level-1];
  const fury=level>1?' Zombie più rapidi del '+Math.round((Math.pow(1.09,level-1)-1)*100)+'% e colpi da '+Math.round(10*Math.pow(1.12,level-1))+' danni.':' Colpi degli zombie da 10 danni.';
  note.append(document.createTextNode(locked?'Completa il livello precedente per entrare.':setupMode==='arcade'?totals[level-1]+' zombie e un boss. '+(boss.hudName||boss.displayName)+'.'+fury+' '+datasets[world][1]:datasets[world][1]+' AK-47 dopo 5 eliminazioni con la pistola. Lanciagranate automatico per 15 s ogni minuto.'));
  body().append(note);
  const launch=footer(setupMode==='training'?'Entra nel Training':'Gioca il livello '+level,()=>{
   const p={mode:setupMode,world,level};game={...game,...p,weapon:'pistol',remaining:0,room:datasets[world][0],hp:100};
   cb.start?.(p)
  },'startBtn');launch.disabled=locked;launch.append(icon('arrow'))
 }
 function syncSettings(){document.body.classList.toggle('lefty',config.leftHanded);cb.settings?.(copy(config))}
 function settingsPanel(from){
  settingsFrom=from;panel('settings','Impostazioni');
  const quality=section('Qualità grafica'),choices=el('div','choiceGrid qualityChoices');
  choices.setAttribute('role','group');choices.setAttribute('aria-label','Qualità grafica');
  quality.append(choices);
  for(const [key,title,detail] of [['high','Alta','Tutti i dettagli'],['low','Bassa','Più fluidità']]){
   const b=button('','choice',()=>{
    if(config.quality===key)return;
    config.quality=key;
    for(const option of choices.children)selected(option,option===b);
    write('settings',config);syncSettings()
   },key==='high'?'qualityHigh':'qualityLow');
   b.dataset.quality=key;
   const text=el('span');text.append(el('strong','',title),el('small','',detail));
   b.append(text,icon('check'));selected(b,config.quality===key);choices.append(b)
  }
  const aim=section('Sensibilità della visuale'),ln=el('div','range-line'),slide=el('input'),out=el('output');
  slide.id='sensitivity';slide.setAttribute('aria-label','Sensibilità della visuale');slide.type='range';slide.min='.45';slide.max='1.9';slide.step='.05';slide.value=String(config.sensitivity);
  const pct=()=>Math.round(config.sensitivity*100)+'%';out.textContent=pct();
  slide.oninput=()=>{config.sensitivity=Number(slide.value);out.textContent=pct();syncSettings()};slide.onchange=()=>write('settings',config);
  ln.append(slide,out);aim.append(ln);
  const label=el('label','checkRow');label.append(el('span','','Comandi per mancini'));const ck=el('input');ck.id='southpaw';ck.type='checkbox';ck.checked=config.leftHanded;ck.onchange=()=>{config.leftHanded=ck.checked;write('settings',config);syncSettings()};label.append(ck);body().append(label);
  const help=section('Comandi');help.append(el('p','hint','Spingi il joypad fino al bordo o tieni premuto CORRI per scattare fino a 6 s. ROTOLA schiva nella direzione del movimento. Trascina per mirare anche durante il fuoco.'));
  help.append(el('p','hint','I bocconi ripristinano una parte della vita massima. Sarma +1%, formaggio di capra +2%, agnello +2,5%, Byrek +3,5%. Gli élite lasciano sempre cibo.'));
  help.append(el('p','hint','Cerca lo shotgun contrassegnato in ambra per raccogliere le sue cariche.'));
  help.append(el('p','hint','Raccogli le mazzette di Lek e spendile nell’Armeria. In ogni livello 5 eliminazioni con la pistola sbloccano l’AK-47 con 50 colpi. Il lanciagranate si attiva automaticamente per 15 s ogni minuto.'));
  if(window.matchMedia('(pointer:fine)').matches){help.append(el('p','hint','WASD o frecce per muoverti, Maiusc per correre, C per rotolare, spazio per sparare, 1–0 per cambiare arma, R per ricaricare, B per l’Armeria e F per l’adrenalina.'))}
  footer('Fatto',back)
 }
 let interlude=null;
 function showInterlude(){
  if(interlude)return interlude;
  setScreen('interlude');
  const last=$('levelInterlude').lastElementChild;
  interlude=new Promise(resolve=>{
   // A disabled or interrupted CSS animation must never stall level loading.
   const done=()=>{
    clearTimeout(timer);last.removeEventListener('animationend',done);
    interlude=null;resolve()
   };
   const timer=setTimeout(done,2900);
   last.addEventListener('animationend',done)
  });
  return interlude
 }
 function showLoading(kind,number,duration){
  $('loadingLevel').textContent='Arcade  /  Livello '+String(number).padStart(2,'0');
  $('loadingWorld').textContent=datasets[kind][0];
  $('loadBar').style.animationDuration=duration+'ms';
  setScreen('loading')
 }
 function showGame(){setScreen('play');closeArms();updateHUD(game)}
 function renderHeroGrid(container){
  if(!container)return;
  const grid=el('div','heroGrid');
  for(const h of heroRoster){
   const stateText=h.unlocked?'Sbloccato':(h.lockText||'Sblocca al Mondo '+h.world);
   const b=button('','heroCard',()=>{if(!h.unlocked){notice(stateText);return}cb.selectHero?.(h.id)});
   b.dataset.hero=h.id;
   if(!h.unlocked){b.disabled=true;b.classList.add('locked')}
   selected(b,h.unlocked&&!!h.active);
   const head=el('div','heroHead');
   head.append(icon(h.unlocked?(h.active?'check':'figure'):'lock'),el('strong','',h.name));
   b.append(head,el('span','heroStatus',stateText));
   b.setAttribute('aria-label',h.name+', '+stateText+(h.active?' (attivo)':''));
   grid.append(b)
  }
  container.replaceChildren(grid)
 }
 function heroPanel(){
  panel('heroes','Personaggio');
  const roster=el('div');roster.id='heroChoices';body().append(roster);
  renderHeroGrid(roster);
  footer('Indietro',back,'heroesDone').prepend(icon('back'))
 }
 function renderHeroes(){
  $('heroName').textContent=heroRoster.find(h=>h.active)?.name||'';
  renderHeroGrid($('heroChoices'));
  renderHeroGrid($('pauseHeroes'))
 }
 function setHeroes(list){
  if(!Array.isArray(list)||!list.length)return;
  heroRoster=list.map(copy);
  renderHeroes()
 }
 function openPause(){
  panel('pause','In pausa');
  const wallet=el('div','stageCard walletCard');
  wallet.append(icon('coin'),el('strong','',fmt(window.ArcEconomy?.points??game.points)));
  body().append(wallet,optsRow('Armeria','cart',()=>storePanel('pause'),'pauseStore'));
  const heroBox=section('Personaggio'),heroSlot=el('div','','');heroSlot.id='pauseHeroes';
  heroBox.append(heroSlot);renderHeroGrid(heroSlot);
  if(game.mode==='training'){
   const box=section('Training');
   if(cb.addEnemies){const b=optsRow('Aggiungi zombie','figures',()=>{resume();cb.addEnemies()},'addEnemies');box.append(b)}
   if(cb.toggleTargets){box.append(optsRow(game.targetsOn?'Disattiva bersagli fissi':'Attiva bersagli fissi','training',()=>{resume();cb.toggleTargets()},'toggleTargets'))}
   if(cb.endTrainingEnemies){box.append(optsRow('Libera la scena','empty',()=>{resume();cb.endTrainingEnemies()},'clearEnemies'))}
  }
  body().append(optsRow('Impostazioni','settings',()=>settingsPanel('pause'),'pauseSettings'),optsRow('Menu principale','exit',exitToMenu,'leaveBtn'));
  footer('Riprendi',resume,'resumeBtn').append(icon('play'))
 }
 function pause(){if(screen!=='play')return;openPause();cb.pause?.()}
 // ARMERIA: buying pauses the game. From the HUD, closing resumes play directly.
 function openStore(){if(screen!=='play')return;closeArms();cb.pause?.();storePanel('hud')}
 function storePanel(from){
  if(from)storeFrom=from;
  panel('store','Armeria',true);
  const status=cb.shopStatus?.()||{},eco=window.ArcEconomy,cat=window.ArcCombat?.catalog||{weapons:[],accessories:[]};
  const head=el('div','shopHead');head.append(icon('coin'),el('strong','',fmt(eco?.points)));
  if(storeFrom!=='home'&&game.armor>0)head.append(el('span','shopNote','Armatura '+Math.round(game.armor)));
  body().append(head);
  const tabs=el('div','tabs');
  for(const t of ['ARMI','ACCESSORI']){const b=button(t,'tabBtn',()=>{storeTab=t;storePanel()});b.dataset.storeTab=t;selected(b,t===storeTab);tabs.append(b)}
  body().append(tabs);
  const list=el('div','shopList');body().append(list);
  const labels={owned:'Posseduto',active:'Attivo',max:'Massimo',match:'In partita'};
  const row=(id,name,desc,price,st)=>{
   const r=el('div','shopRow');r.dataset.item=id;
   const info=el('div','shopInfo');info.append(el('strong','',name),el('small','',desc));
   const state=st?.state||'buy';
   const b=button(state==='buy'?fmt(price):labels[state]||'—','shopBuy',()=>{
    const res=cb.buy?.(id)||{ok:false,msg:'Non disponibile'};
    if(!res.ok)notice(res.msg||'Acquisto non riuscito');
    storePanel()
   });
   b.dataset.buy=id;b.disabled=!st?.can;if(state!=='buy')b.classList.add('owned');
   r.append(info,b);list.append(r)
  };
  if(storeTab==='ARMI'){
   for(const w of cat.weapons){
    const x=w.stats,desc='Danno '+x.damage+' · '+x.rpm+' colpi/min · Caricatore '+x.clip+' · Riserva '+x.reserve+(x.pen>1?' · Perforazione '+x.pen:'');
    row(w.id,w.name,desc,w.price,status[w.id])
   }
  }else{
   for(const a of cat.accessories){
    const st=status[a.id];
    row(a.id,a.name+(a.id==='adrenaline'?' ('+(st?.count??eco?.adrenaline??0)+'/'+a.max+')':''),a.text,a.price,st)
   }
  }
  footer(storeFrom==='hud'?'Riprendi':'Indietro',back,'storeDone').append(icon(storeFrom==='hud'?'play':'back'))
 }
 function resume(){showGame();cb.resume?.()}
 function finish(won,data={}){
  panel('result',won?'Livello superato':'Partita terminata');
  const box=section('Punteggio');box.append(el('span','metricBig',String(data.score??game.score??0)));
  body().append(el('p','sceneNote',(data.kills??game.kills??0)+' zombie eliminati'));
  const completed=(data.level??game.level??1);
  if(won&&completed>=9)body().append(el('p','sceneNote','Hai completato tutti e tre i mondi.'));
  if(won&&completed<9&&game.mode==='arcade'){
   body().append(optsRow('Rigioca il livello','retry',()=>cb.retry?.()));
   footer('Livello successivo',()=>{if(screen==='result')cb.next?.()},'nextBtn').append(icon('arrow'))
  }else{footer('Riprova',()=>cb.retry?.(),'retryBtn').append(icon('retry'))}
  body().append(optsRow('Menu principale','exit',exitToMenu))
 }
 function back(){
  if(screen==='boot'||screen==='loading'||screen==='interlude')return true;
  if(screen==='play'){
   if(armed)closeArms();else pause();return true
  }
  if(screen==='pause'){resume();return true}
  if(screen==='store'){if(storeFrom==='hud')resume();else if(storeFrom==='home')openMenu();else openPause();return true}
  if(screen==='settings'){if(settingsFrom==='pause')openPause();else openMenu();return true}
  if(screen==='result'){exitToMenu();return true}
  if(screen==='setup'||screen==='heroes'){openMenu();return true}
  return false
 }
 function textIf(id,value){const n=$(id),s=String(value);if(n.textContent!==s)n.textContent=s}
 function pulse(node,frames,ms){
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||!node.animate)return;
  for(const old of node.getAnimations())old.cancel();
  node.animate(frames,{duration:ms,easing:'ease-out'})
 }
 // Blood on the lens: a red vignette that jumps to the hit's strength and fades in about a second.
 let lensLevel=0,lensAt=0;
 function lens(amount){
  const a=Math.max(0,Math.min(.85,Number(amount)||0));if(!a||screen!=='play')return;
  const now=performance.now(),left=lensLevel*Math.max(0,1-(now-lensAt)/1000),level=Math.max(a,left);
  lensLevel=level;lensAt=now;
  const n=$('bloodLens');if(!n)return;
  if(n.getAnimations)for(const old of n.getAnimations())old.cancel();
  if(!n.animate){n.style.opacity='0';return}
  n.animate([{opacity:level},{opacity:level*.85,offset:.15},{opacity:0}],{duration:1000,easing:'ease-out'});
 }
 function feedback(type,data={}){
  if(screen!=='play')return;
  if(type==='hurt'){
   pulse($('damageEdge'),[{opacity:.64},{opacity:0}],270);
   return
  }
  if(type!=='pickup')return;
  const kind=data.lastPickup,medical=kind==='health',akAmmo=kind==='akAmmo';
  if(!medical&&kind!=='shotgun'&&!akAmmo&&kind!=='lek'&&kind!=='ammo')return;
  const note=$('pickupMessage');note.dataset.kind=akAmmo?'shotgun':kind;
  $('pickupHealthIcon').hidden=!medical;$('pickupWeaponIcon').hidden=medical||kind==='lek';
  $('pickupCoinIcon').hidden=kind!=='lek';
  if(medical){
   const pct=Math.round(1000*data.pickupGain/data.maxHp)/10;
   textIf('pickupText',(data.pickupFood?.label||'Cibo').toUpperCase()+' +'+pct.toLocaleString('it-IT')+'% VITA');
  }else if(kind==='lek')textIf('pickupText','+'+fmt(data.pickupGain));
  else if(kind==='ammo'||akAmmo)textIf('pickupText',(akAmmo?'AK-47':'Munizioni')+' · +'+(data.pickupGain||0)+' colpi');
  else textIf('pickupText','Shotgun raccolto · '+data.specialAmmo+(data.specialAmmo===1?' carica':' cariche'));
  note.hidden=false;clearTimeout(pickupTimer);
  pickupTimer=setTimeout(()=>{note.hidden=true},2300);
  if(medical)pulse($('healthMeter'),[{filter:'brightness(1.7)'},{filter:'brightness(1)'}],400)
 }
 function updateHUD(state){
  game=Object.assign(game,state);
  if(screen!=='play')return;
  const bossMeter=$('bossMeter'),bossActive=game.bossHp>0&&game.bossMaxHp>0;
  if(bossActive&&bossMeter.hidden){
   // Do not carry a previous objective over the arrival animation.
   clearTimeout(bannerTimer);bannerTimer=0;bannerQueue.length=0;$('banner').hidden=true;
  }
  bossMeter.hidden=!bossActive;
  if(bossActive){
   const current=Math.ceil(game.bossHp),max=game.bossMaxHp;
   const newMax=bossMeter.getAttribute('aria-valuemax')!==String(max);
   if(newMax)bossMeter.setAttribute('aria-valuemax',String(max));
   if(newMax||bossMeter.getAttribute('aria-valuenow')!==String(current)){
    bossMeter.setAttribute('aria-valuenow',String(current));
    $('bossBar').style.transform='scaleX('+limit(current/max,0,1)+')';
   }
   textIf('bossValue',current+' / '+max);
   textIf('bossName',game.bossName||'Boss');
   textIf('bossPhase',game.bossFalling?'IN ARRIVO':game.bossCharging?'CARICA':game.bossPhase===2?'FASE II':'');
   bossMeter.classList.toggle('charging',game.bossCharging);
  }
  const hp=limit(Math.round(100*(Number(game.hp)||0)/(game.maxHp||100)),0,100);
  if(hp!==shownHp){
   if(hp<shownHp)feedback('hurt');
   const meter=$('healthMeter');meter.setAttribute('aria-valuenow',String(hp));
   meter.dataset.condition=hp<=30?'critico':hp<=60?'basso':'buono';
   const scale='scaleX('+hp/100+')';
   $('hpBar').style.transform=scale;$('hpTrail').style.transform=scale;shownHp=hp
  }
  const serial=Number(game.pickupSerial)||0;
  if(serial!==seenPickup){if(serial>seenPickup)feedback('pickup',game);seenPickup=serial}
  const ammo=game.weapon==='shotgun'?game.specialAmmo:game.ammo;
  const reserve=game.weapon==='shotgun'||ammo===Infinity?'':' / '+(game.reserve===Infinity||game.reserve===undefined?'∞':game.reserve);
  textIf('ammoValue',game.reloading?'…':ammo===Infinity?'∞':(ammo??'–')+reserve);
  textIf('pointsValue',fmt(game.points));
  const armor=limit(Math.round(Number(game.armor)||0),0,100),armorMeter=$('armorMeter');
  armorMeter.hidden=armor<=0;
  if(!armorMeter.hidden){const sc='scaleX('+armor/100+')';if($('armorBar').style.transform!==sc){$('armorBar').style.transform=sc;armorMeter.setAttribute('aria-valuenow',String(armor))}}
  const canReload=!game.rolling&&game.weapon!=='shotgun'&&ammo!==Infinity&&!game.reloading&&game.reserve!==0&&game.ammo<(game.capacity||0);
  const fill=(id,ratio)=>{const a=$(id),s='scaleX('+limit(ratio,0,1).toFixed(3)+')';if(a.style.transform!==s)a.style.transform=s};
  fill('staminaBar',(game.stamina??6)/6);fill('rollBar',1-(game.rollCooldown||0)/1.15);
  $('sprintBtn').classList.toggle('running',!!game.sprinting);
  $('rollBtn').classList.toggle('cooling',game.rollCooldown>0);
  $('rollBtn').setAttribute('aria-disabled',String(game.rollCooldown>0));
  $('reloadBar').parentElement.hidden=!game.reloading;
  if(game.reloading)fill('reloadBar',game.reloadProgress||0);
  $('reloadBtn').classList.toggle('dim',!canReload);
  const shots=Number(game.adrenaline)||0;$('adrenalineBtn').hidden=shots<=0;
  if(shots>0)textIf('adrenalineText','Adrenalina ('+shots+')');
  const od=Number(game.overdrive)||0,odNode=$('overdrive');odNode.hidden=!(od>0);
  if(od>0){textIf('overdriveText','LANCIAGRANATE  '+od.toFixed(1)+' / 15.0 s');fill('overdriveBar',od/15)}
  // AK-47 unlocks per stage after 5 pistol kills in the current level.
  const tracker=$('akTracker');tracker.hidden=game.akUnlocked!==false||(game.weapons||[]).includes('ak');
  if(!tracker.hidden)textIf('akTracker','AK-47: '+Math.min(5,Number(game.akKills)||0)+'/5 kill pistola');
  document.body.classList.toggle('slowmo',(Number(game.bulletTime)||0)>0);
  textIf('weaponName',gunNames[game.weapon]||'Pistola');
  const ammoRead=$('weaponName').parentElement,special=String(game.weapon==='shotgun');
  if(ammoRead.dataset.special!==special)ammoRead.dataset.special=special;
  if(armed)renderWeaponOptions();
  textIf('roomText',game.room||datasets[game.world]?.[0]||'Training');
  const zone=game.zoneName||game.room||'';
  textIf('levelTag',game.mode==='training'?(game.targetsOn?'Training  /  Bersagli colpiti '+(game.targetHits||0):'Training'):'Liv. '+(game.level||1)+'  /  '+zone+(game.wave?'  /  Ondata '+game.wave:''));
  const score=$('hudScore');score.hidden=game.mode!=='arcade';if(!score.hidden)textIf('hudScore',(game.score||0)+' pt');
  const guiding=game.exitRequired||game.crossing||bossActive;
  const locked=game.mode==='arcade'&&game.sectorHalf&&game.kills<game.sectorHalf;
  textIf('countLabel',game.exitRequired?'Raggiungi l’uscita':game.crossing?'Obiettivo':bossActive?'Sconfiggi il boss':locked?'Quota da raggiungere':game.mode==='training'?'In scena':'Rimasti');
  textIf('countValue',game.exitRequired?(Number.isFinite(game.exitDistance)?Math.ceil(game.exitDistance)+' m':''):bossActive?'':game.remaining??0);
  const arrow=$('exitArrow'),floor=$('exitFloor');
  $('countIcon').hidden=!!guiding;
  arrow.hidden=!guiding||!Number.isFinite(game.exitBearing);
  if(!arrow.hidden){
   const rotation='rotate('+Math.round(game.exitBearing*180/Math.PI)+'deg)';
   if(arrow.style.transform!==rotation)arrow.style.transform=rotation
  }
  if('exitRequired' in state && !('exitFloorHint' in state))game.exitFloorHint='';
  const hint=game.crossing?game.objective:locked?game.kills+' / '+game.sectorHalf+' eliminati':
   game.exitRequired&&['Sali','Scendi'].includes(game.exitFloorHint)?game.exitFloorHint:'';
  floor.hidden=!hint;
  if(hint)textIf('exitFloor',hint)
 }
 function equip(id){
  if(id==='launcher'){
   if(game.overdrive>0&&game.weapon==='launcher'){closeArms();return}
   notice('Lanciagranate disponibile solo durante il power-up (15s/60s)');
   return
  }
  if((game.weapons||[]).includes(id)){
   if(cb.equip?.(id)===false&&game.overdrive>0)notice('Lanciagranate illimitato attivo');
   closeArms()
  }
 }
 function renderWeaponOptions(){
  // The timer is the only way to equip the launcher.
  const od=game.overdrive>0&&game.weapon==='launcher';
  const available=(game.weapons||[]).filter(id=>id!=='launcher'),table=game.ammoTable||{};
  const finite=available.filter(id=>table[id]&&table[id][1]!==Infinity);
  const signature=[available.join(','),od,game.weapon,game.specialAmmo,finite.map(id=>table[id].join('/')).join(',')].join('|');
  if(signature===weaponSignature)return;
  weaponSignature=signature;
  const wrap=$('weaponOptions');wrap.replaceChildren();
  for(const id of gunOrder){
   const title=gunNames[id]||id,can=available.includes(id);
   // Store guns appear once bought; the base set shows its locks.
   if((id==='shotgun'||!['pistol','ak','launcher'].includes(id))&&!can)continue;
   const b=button('','choice',()=>equip(id));b.dataset.equip=id;b.disabled=!can;b.append(icon(can?(game.weapon===id?'check':'ammo'):'lock'),el('span','',title));
   if(id==='launcher')b.append(el('small','specialCharges',od?'Attivo':'15 s / 60 s'));
   else if(id==='shotgun')b.append(el('small','specialCharges',game.specialAmmo+' '+(game.specialAmmo===1?'carica':'cariche')));
   else if(finite.includes(id))b.append(el('small','specialCharges',table[id][0]+'/'+table[id][1]));
   if(!can)b.setAttribute('aria-label',title+' bloccata');selected(b,id===game.weapon);wrap.append(b)
  }
 }
 function openArms(){
  if(armed){closeArms();return}
  clearInput();armed=true;$('armsBtn').setAttribute('aria-expanded','true');$('weaponPanel').hidden=false;renderWeaponOptions()
 }
 function bindControls(){
  function dragControl(node,state,start,move,stop){
   node.addEventListener('pointerdown',e=>{
    if(screen!=='play'||bulletCam||state.id!==null||(e.pointerType==='mouse'&&e.button!==0))return;
    if(armed){closeArms();e.preventDefault();return}
    state.id=e.pointerId;state.x=e.clientX;state.y=e.clientY;
    try{node.setPointerCapture(e.pointerId)}catch(_){}
    start?.(e);e.preventDefault()
   });
   node.addEventListener('pointermove',e=>{
    if(state.id!==e.pointerId||screen!=='play')return;
    move(e,e.clientX-state.x,e.clientY-state.y);
    if(state!==joyState){state.x=e.clientX;state.y=e.clientY}
    e.preventDefault()
   });
   const release=e=>{
    if(state.id!==e.pointerId)return;state.id=null;stop?.(e)
   };
   for(const event of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(event,release)
  }
  function positionJoy(e){
   const b=$('joy').getBoundingClientRect(),r=Math.max(28,b.width*.37);
   const dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2;
   const length=Math.hypot(dx,dy),capped=Math.min(1,length/r);
   const mapped=Math.max(0,(capped-.09)/.91),nx=length?dx/length:0,ny=length?dy/length:0;
   joyState.x=nx*mapped;joyState.y=-ny*mapped;
   $('knob').style.transform='translate('+(nx*capped*r*.68).toFixed(1)+'px,'+(ny*capped*r*.68).toFixed(1)+'px)';
   movement()
  }
  const addLook=(e,dx,dy)=>{input.lookX+=dx;input.lookY+=dy};
  dragControl($('joy'),joyState,positionJoy,positionJoy,()=>{joyState.x=joyState.y=0;$('knob').style.transform='';movement()});
  dragControl($('lookzone'),drag,null,addLook,null);
  dragControl($('fire'),fireTouch,movement,addLook,movement);
  const startRoll=()=>{if(screen==='play'&&!bulletCam&&!armed)input.roll=true};
  dragControl($('sprintBtn'),sprintTouch,movement,()=>{},movement);
  dragControl($('rollBtn'),rollTouch,startRoll,()=>{},null);
  $('rollBtn').addEventListener('click',e=>{if(e.detail===0)startRoll()});
  const moveCodes=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'];
  window.addEventListener('keydown',e=>{
   if(e.key==='Escape'){if(!e.repeat&&back())e.preventDefault();return}
   if(screen!=='play'||bulletCam||e.ctrlKey||e.altKey||e.metaKey)return;
   if(moveCodes.includes(e.code)){
    keys.add(e.code);movement();e.preventDefault()
   }else if(e.code==='Space'){fireKey=true;movement();e.preventDefault()}
   else if(/^Digit[0-9]$/.test(e.code)){if(!e.repeat){const n=Number(e.code[5]);equip(gunOrder[(n+9)%10])}e.preventDefault()}
   else if(e.code==='KeyC'&&!e.repeat){startRoll();e.preventDefault()}
   else if(e.code==='KeyR'&&!e.repeat){cb.reload?.();e.preventDefault()}
   else if(e.code==='KeyB'&&!e.repeat){openStore();e.preventDefault()}
   else if(e.code==='KeyF'&&!e.repeat){cb.adrenaline?.();e.preventDefault()}
   else if(e.code==='KeyQ'&&!e.repeat){openArms();e.preventDefault()}
  });
  window.addEventListener('keyup',e=>{
   if(moveCodes.includes(e.code)){keys.delete(e.code);movement()}
   else if(e.code==='Space'){fireKey=false;movement()}
  });
  window.addEventListener('blur',()=>{clearInput();if(screen==='play')pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();if(screen==='play')pause()}});
  $('hud').addEventListener('contextmenu',e=>e.preventDefault());
  $('backBtn').onclick=back;$('pauseBtn').onclick=pause;$('armsBtn').onclick=openArms;$('closeArms').onclick=closeArms;
  $('storeBtn').onclick=openStore;$('reloadBtn').onclick=()=>{closeArms();cb.reload?.()};$('adrenalineBtn').onclick=()=>{closeArms();cb.adrenaline?.()};
  $('homeTraining').onclick=()=>enterSetup('training');$('homeArcade').onclick=()=>enterSetup('arcade');
  $('homeHeroes').onclick=heroPanel;$('homeStore').onclick=()=>storePanel('home');
  $('homeSettings').onclick=()=>settingsPanel('home')
 }
 function init(callbacks){cb=callbacks||{};if(!persistControls){bindControls();persistControls=true}renderHeroes();syncSettings();setScreen('boot')}
 function setProgress(value){
  const n=Number(value);if(!Number.isFinite(n))return;
  maxLevel=limit(Math.floor(n),1,9);if(screen==='setup'&&setupMode==='arcade')setupPanel()
 }
 window.ArcUI={init,setProgress,setHeroes,input,resetInput:clearInput,setBulletCam,updateHUD,feedback,lens,finish,openPause,openMenu,fadeBoot,revealMenu,showInterlude,showLoading,showGame,back,notice,banner,openStore,
  get settings(){return copy(config)},get screen(){return screen}}
})();
