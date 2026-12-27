(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const icons = {
  sword:'<path d="M7.3 13.7 17.8 3.2l3.7-.7-.7 3.7L10.3 16.7m-5-5 7 7M8.8 15.2 4.5 19.5M2.8 18.5l2.7 2.7"/>',
  wave:'<path d="m6 11 7 7M9.5 14.5l-6 6M2 19l3 3m2.5-9.5 10-10 3.75-.55-.55 3.75-10 10M2 12a12 12 0 0 1 10-10M12 22a12 12 0 0 0 10-10"/>',
  helm:'<path d="M5 14c0-4.4 3.1-7 7-7s7 2.6 7 7v5l-3.5 2-1.6-5.8M5 19l3.5 2 1.6-5.8M4 13h16M8 3l2.8 1.2L12 7l1.2-2.8L16 3M5 14l5 1 2-1 2 1 5-1M12 14v4"/>',
  flame:'<path d="M12 22c-4 0-7.5-2.9-7.5-7.3 0-3.1 1.8-6.1 3.7-7.8-.2 2.2.6 3.2 1.8 3.7 2.5-2.2 3.1-5.9 1.1-9.1C17 4.3 20 9.6 19.5 15c-.4 3.8-3.4 7-7.5 7Z"/><path d="M10 21c-1.5-3.2 1.3-4.8 2.2-7.2 2 2.2 3.1 4.6 1.8 7.2"/>',
  roll:'<path d="M5 10a8 8 0 1 1 1.4 7M2 6l3 5 5-3M8 16l2-3 3 2 3-4"/><circle cx="11" cy="9" r="1.6"/>',
  arcade:'<path d="M5 8h14l2 11-2 1-4-4H9l-4 4-2-1 2-11Z"/><path d="M7 11v4m-2-2h4"/><circle cx="15" cy="12" r="1"/><circle cx="18" cy="15" r="1"/>',
  training:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="m12 12 7-7"/>',
  figure:'<circle cx="12" cy="8" r="3.4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2M3 8V4h4m10 0h4v4"/>',
  figures:'<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0m0-14a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5"/>',
  gamepad:'<path d="M7.5 7h9a5 5 0 0 1 4.9 4l1 5.2a2.4 2.4 0 0 1-4.3 1.9L16 15H8l-2.1 3.1a2.4 2.4 0 0 1-4.3-1.9l1-5.2A5 5 0 0 1 7.5 7Z"/><path d="M8 9.5v3M6.5 11h3M15.5 10v.1M17.5 12v.1"/>',
  heading:'<path d="m12 2 7.5 18-7.5-4-7.5 4Z"/>',
  arrow:'<path d="M4 12h15m-5-5 5 5-5 5"/>',back:'<path d="m10 5-7 7 7 7M4 12h17"/>',
  settings:'<path d="M4 7h8m5 0h3M4 17h3m5 0h8"/><circle cx="14.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>',
  house:'<path d="m3 11 9-8 9 8M5 10v10h14V10m-9 10v-6h4v6"/>',
  ship:'<path d="M3 13 12 9l9 4-3 6M6 19l-3-6m4-2V6h10v5M10 6V3h4v3M2 20q3 2 5 0 2 2 5 0 3 2 5 0 3 2 5 0"/>',
  parliament:'<path d="M2 9h20L12 3 2 9Zm3 3v6m5-6v6m4-6v6m5-6v6M3 21h18"/>',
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
  shield:'<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6Z"/>',
  city:'<path d="M2 21h20M4 21V9l5-3v15m0-9h6V3l5 3v15M12 8h1m-1 4h1m-1 4h1M6 12h1m-1 4h1m10-6h1m-1 4h1m-1 4h1"/>',flag:'<path d="M5 21V4m1 1c6-4 7 4 14 0v9c-7 4-8-4-14 0"/>'
 };
 Object.assign(icons,{
  up:'<path d="M12 20V6m-6 6 6-6 6 6M5 3h14"/>',
  shirt:'<path d="M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3c-.6 1.8-2.1 3-4 3S8.6 4.8 8 3Z"/>',
  kunai:'<path d="M20 4 9 11l4 4 7-11ZM11 13l-7 7M3 17l4 4"/>',
  shout:'<path d="M4 10v4h3l6 4V6L7 10ZM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  parcel:'<path d="M4 8l8-4 8 4v9l-8 4-8-4ZM4 8l8 4 8-4M12 12v9M8 6l8 4"/>',
  focus:'<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  folder:'<path d="M3 6h6l2 3h10v10H3ZM7 13h10m-10 3h6"/>',radio:'<path d="M4 9h16v11H4ZM7 9l10-6M14 13h3m-3 3h3"/><circle cx="9" cy="14.5" r="2.6"/>',
  fury:'<path d="M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12h9M17 3l4 4-4 4"/>',
  pwBoom:'<circle cx="11" cy="14" r="6"/><path d="m15.5 9.5 3-3M18.5 6.5l2 .5m-2-.5-.5-2"/>',
  pwSpeed:'<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',
  pwDouble:'<path d="m4 8 6 8m0-8-6 8M14 9.5a2.5 2.5 0 1 1 4.6 1.4L14 16h6"/>',
  pwShield:'<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6Z"/><path d="m9 12 2 2 4-4"/>',
  pwAmmo:'<path d="M6 18V8l2-4 2 4v10Zm8 0V8l2-4 2 4v10ZM5 20h14"/>',
  pwFrost:'<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3"/>',
  pwMagnet:'<path d="M6 3v9a6 6 0 0 0 12 0V3h-4v9a2 2 0 0 1-4 0V3ZM6 7h4m4 0h4"/>',
  pwHeal:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z"/>',
  pwStar:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
  pwPierce:'<path d="M3 12h11M14 7l7 5-7 5V7ZM8 4v4M8 16v4"/>',
  pwBlade:'<path d="M12 22c-4 0-7.5-2.9-7.5-7.3 0-3.1 1.8-6.1 3.7-7.8-.2 2.2.6 3.2 1.8 3.7 2.5-2.2 3.1-5.9 1.1-9.1C17 4.3 20 9.6 19.5 15c-.4 3.8-3.4 7-7.5 7Z"/><path d="m9 18 6-8"/>'
 });
 const datasets = {
  house:['Casa','Dalle fogne alla villa, poi fuori in giardino.','house'],
  ship:['Nave','Dal porto alla stiva, poi in coperta fino a prua.','ship'],
  office:['Compagnia','Dal garage alla server farm, fino al laboratorio attico.','office'],
  parliament:['Parlamento','Dal viale all’atrio, dagli archivi all’emiciclo.','parliament'],
  empty:['Spazio vuoto','Piano libero con passaggio alla seconda zona.','empty'],
  openworld:['Città','Otto quartieri su un disco di 400 m: sei ondate, i Sigilli gemelli e due boss finali.','city']
 };
 // Mondo aperto (1.9.0): rules module, wave count and the Twin Power length.
 const OW=window.UTOpenWaves,OPEN_WAVES=OW?.WAVES||6,POWER=OW?.SEAL?.power||40;
 const openTotal=coop=>OW?.total?.(coop)??0;
 const clockText=sec=>{const n=Math.max(0,Math.round(Number(sec)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
 const maps=['house','ship','office','parliament'],firstLevel=[1,4,7,10];
 const totals=window.ArcCombat?.levels||[12,18,22,26,28,30,32,34,36,38,40,42,45];
 const gunNames={sword:'Spada',pistol:'Pistola',ak:'AK-47',launcher:'Lanciagranate',shotgun:'Shotgun',
  mp5:'MP5-SD',m870:'M870',python:'Python .44',scar:'SCAR-H',barrett:'Barrett M82',m249:'M249 SAW',
  uzi:'Mini Uzi',sawn:'Lupara',crossbow:'Balestra tattica',flamer:'Lanciafiamme',minigun:'Minigun'};
 const gunOrder=(window.ArcCombat?.order||Object.keys(gunNames)).filter(id=>id!=='sword');
 const fmt=n=>window.ArcEconomy.format(Number(n)||0);
 const copy = o => ({...o});
 const limit = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
 function read(key,fallback){try{const raw=localStorage.getItem('turno.'+key);return raw?JSON.parse(raw):fallback}catch(e){return fallback}}
 function write(key,val){try{localStorage.setItem('turno.'+key,JSON.stringify(val));return true}catch(e){return false}}
 const rawSettings=read('settings',{})||{};
 // Previous builds also saved 'high' after an unrelated sensitivity change.
 // Keep explicit low power choices. The new marker distinguishes manual high.
 const labels={low:'Bassa',medium:'Media',high:'Alta'};
 const preference=rawSettings.quality;
 const config={sensitivity:limit(Number(rawSettings.sensitivity)||1,.45,1.9),leftHanded:!!rawSettings.leftHanded,
  frames:rawSettings.frames==='max'?'max':'cool',
  quality:preference==='low'||preference==='medium'||preference==='high'&&rawSettings.qualityVersion===2?preference:'auto'};
 let autoQuality='';
 function saveSettings(){write('settings',{...config,qualityVersion:2})}
 let cb={},screen='boot',setupMode='arcade',world='house',level=1,maxLevel=1,settingsFrom='home',noticeTimer=0;
 let game={mode:'training',level:1,room:'',hp:100,weapon:'pistol',weapons:['pistol'],ammo:Infinity};
 let shownHp=100,seenPickup=0,pickupTimer=0,weaponSignature='';
 let heroRoster=[
  {id:'edo',name:'Edo Ramo',world:1,unlocked:true,active:true,lockText:'Sbloccato'},
  {id:'salo',name:'Salo Beriso',world:2,unlocked:false,active:false,lockText:'Sblocca al Mondo 2'},
  {id:'aaron',name:'Aaron Velai',world:3,unlocked:false,active:false,lockText:'Sblocca al Mondo 3'}
 ];
 const selectedHero=()=>heroRoster.find(h=>h.active);
 const swordSelected=()=>!!selectedHero()?.sword;
 const swordReady=()=>game.weapon==='sword';
 const strikeCount=window.UTSword?.count??4,waveRange=(window.UTSword?.waveRange??15)+' m';
 const waveTip='Al quarto colpo, un fendente diagonale lancia un’onda d’urto fino a '+waveRange+'.';
 let buyFrom='heroes';
 // parry/dash: Skanderbeg's press edges, consumed by the simulation. Holding
 // fire (button or Space) charges the Iaido; swordTap keeps sub-tick taps.
 const input={x:0,y:0,lookX:0,lookY:0,fire:false,aim:false,swordTap:false,sprint:false,joystickEdge:false,roll:false,parry:false,dash:false,kunai:false,fury:false}, keys=new Set();
 // Held state of the controller (gamepad.js), merged with touch and keyboard.
 const padState={x:0,y:0,fire:false,aim:false,sprint:false};
 const padNeutral=()=>{padState.x=padState.y=0;padState.fire=padState.aim=padState.sprint=false};
 const rollTouch={id:null};
 const joyState={id:null,x:0,y:0}, drag={id:null,x:0,y:0}, fireTouch={id:null,x:0,y:0};
 let fireKey=false,armed=false,persistControls=false,bulletCam=false;
 let storeFrom='pause',storeTab='ARMI',storeArm='pistol',bannerTimer=0;const bannerQueue=[];
 // coopKind: what the host offers in the co-op panel ('levels' or 'open').
 let coopKind='levels';
 const parryTouch={id:null},dashTouch={id:null},kunaiTouch={id:null},furyTouch={id:null};
 // 2.0 screens: hero chosen in Potenziamenti / Guardaroba and where they were opened from.
 let upgradeHero='',upgradeFrom='home',wardrobeHero='',wardrobeFrom='home',wardrobeSlot=0,wardrobeTry=null,wardrobePick=-1;
 let powerAt=0,powerBannerTimer=0;
 // Minimap: the city (world.open) and a live source from main.js
 // {player, yaw(), partner(), actors()}; redrawn at about 6 Hz.
 const mapView={open:null,source:null,ctx:null,at:0,scale:80/60};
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
  const x=right+joyState.x+padState.x,y=fwd+joyState.y+padState.y,m=Math.max(1,Math.hypot(x,y));
  input.x=x/m;input.y=y/m;input.fire=fireKey||fireTouch.id!==null||padState.fire;input.aim=padState.aim;
  // A little hysteresis prevents repeated toggles near the rim.
  input.joystickEdge=Math.max(Math.hypot(joyState.x,joyState.y),Math.hypot(padState.x,padState.y))>=(input.joystickEdge ? .84 : .9);
  input.sprint=keys.has('ShiftLeft')||keys.has('ShiftRight')||padState.sprint;
  $('fire').classList.toggle('held',input.fire)
 }
 function clearInput(){
  padNeutral();rollTouch.id=null;input.roll=input.swordTap=input.parry=input.dash=input.kunai=input.fury=false;
  keys.clear();joyState.id=drag.id=fireTouch.id=null;joyState.x=joyState.y=input.lookX=input.lookY=0;fireKey=false;
  $('knob').style.transform='';movement()
 }
 function closeArms(){armed=false;$('weaponPanel').hidden=true;$('armsBtn').setAttribute('aria-expanded','false')}
 // Slow motion: the picture narrows, the controls step back but keep working.
 let film=false;
 function setFilm(active){
  if(film===active)return;
  film=active;$('hud').classList.toggle('film',active);
 }
 // Ripresa degli obiettivi: bande nere, nome di ciò che si vede e invito a saltare.
 function setTour(text,place=''){
  const n=$('tour');if(!text){if(!n.hidden){n.hidden=true;$('hud').classList.remove('tour')}return}
  if(n.hidden){n.hidden=false;$('hud').classList.add('tour')}
  if($('tourText').textContent!==text)$('tourText').textContent=text;
  if($('tourPlace').textContent!==place)$('tourPlace').textContent=place;
 }
 function setBulletCam(active){
  if(bulletCam===active)return;
  bulletCam=active;
  if(active){closeArms();clearInput()}
  $('hud').classList.toggle('bulletCam',active);
 }
 function setScreen(s){
  if(s!=='heroes'&&s!=='wardrobe'&&s!=='upgrades'&&!(s==='heroOffer'&&buyFrom==='heroes'))window.UTHeroPreview?.hide();
  if(screen==='setup'&&s!=='setup')window.UTCampaign?.close();
  if(screen==='settings'&&s!=='settings')window.UTAccess?.stopPreview();
  if(screen!==s)clearInput();
  // The HUD itself is hidden during pause. Preserve the scene across its submenus.
  if(bulletCam&&s!=='play'&&s!=='pause'&&s!=='store'&&s!=='settings'&&s!=='privacy'&&s!=='touchLayout'&&s!=='save'&&s!=='diagnostics'&&s!=='controls')setBulletCam(false);
  if(s==='play'&&(screen==='home'||screen==='setup'||screen==='result'||screen==='loading')){
   shownHp=100;seenPickup=0;
   game.revive=game.mateRevive=0;game.down=game.mateDown=false;
   game.bossHp=game.rivalHp=0;$('bossMeter').hidden=$('rivalMeter').hidden=true;
   $('duelGold').hidden=$('duelSilver').hidden=true;
   // A finished open match must not leave its block on the next session.
   Object.assign(game,{open:null,hp:100,maxHp:100,stamina:6,sprinting:false,rollCooldown:0,kills:0,overdrive:0,lastPickup:null,pickupFood:null,pickupSerial:0,specialAmmo:0,akUnlocked:false,akKills:0,
    weapons:[swordSelected()?'sword':'pistol'],weapon:swordSelected()?'sword':'pistol',flaming:false,overdriveIn:60,slash:strikeCount-1,slashProgress:-1});
   const meter=$('healthMeter');meter.removeAttribute('data-condition');meter.setAttribute('aria-valuenow','100');
   $('hpBar').style.transform='scaleX(1)';$('hpTrail').style.transform='scaleX(1)';
  }
  if(s!=='play'){
   showRevive(0);
   clearTimeout(powerBannerTimer);powerBannerTimer=0;$('powerBanner').hidden=true;
   clearTimeout(pickupTimer);$('pickupMessage').hidden=true
  }
  if(s!=='play'&&s!=='pause'&&s!=='store'){clearTimeout(bannerTimer);bannerTimer=0;bannerQueue.length=0;$('banner').hidden=true}
  if(s!=='play'&&s!=='pause'&&s!=='loading')$('netOverlay').hidden=true;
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
 // The optional relay and LAN bridge are independent. Never ask for a
 // local address or fall back to another transport on a failed online join.
 let onlineRoom=false,coopUnlocked=1,coopLevel=1;
 const internetAvailable=()=>!!window.UTRelay?.available?.();
 const worldIndex=n=>firstLevel.filter(start=>start<=n).length-1;
 const coopTitle=n=>datasets[maps[worldIndex(n)]][0]+' · Livello '+n;
 function setCoopProgress(value){
  if(!Number.isFinite(Number(value)))return;
  coopUnlocked=limit(Math.floor(Number(value)),1,totals.length);
  if(screen==='coop'){coopLevel=coopUnlocked;openCoop(onlineRoom)}
 }
 function coopSetup(pick=coopLevel){
  panel('coopSetup','Scegli livello',true);
  const index=worldIndex(pick),start=firstLevel[index],end=firstLevel[index+1]||totals.length+1;
  const worlds=el('div','choiceGrid arcadeChoices coopWorlds');
  worlds.setAttribute('role','group');worlds.setAttribute('aria-label','Mondo');
  maps.forEach((id,i)=>{
   const b=button('','choice',()=>{if(!b.disabled&&index!==i)coopSetup(firstLevel[i])},'coopWorld'+i);
   b.disabled=firstLevel[i]>coopUnlocked;
   b.append(icon(b.disabled?'lock':id),el('span','',datasets[id][0]));
   selected(b,index===i);worlds.append(b)
  });
  const levels=el('div','levels');
  levels.setAttribute('role','group');levels.setAttribute('aria-label','Livello');
  levels.classList.toggle('four',end-start===4);
  for(let n=start;n<end;n++){
   const b=button('Liv. '+n,'level',()=>{if(!b.disabled&&pick!==n)coopSetup(n)},'coopLevel'+n);
   b.disabled=n>coopUnlocked;
   if(b.disabled)b.prepend(icon('lock'));
   selected(b,pick===n);levels.append(b)
  }
  const info=el('div','stageCard sceneNote'),boss=window.UTRoster?.levelBosses?.[pick-1];
  const bossName=boss?.hudName||boss?.displayName;
  const title=pick===totals.length?'Idramo e Saliveriscia':bossName?'Boss · '+bossName:coopTitle(pick);
  const note=el('p','sceneNote','Gli Élite compaiono solo nei livelli 2 e 3 di ogni mondo. Completa i livelli in co-op per sbloccare i successivi.');
  info.append(el('strong','',title),el('p','sceneNote',window.UTStages.get(pick).title+'. '+window.UTStages.get(pick).goal));
  body().append(worlds,levels,coopRules(pick),info,note);
  const apply=footer('Conferma · Livello '+pick,()=>{
   if(screen!=='coopSetup'||pick>coopUnlocked)return;
   coopLevel=pick;openCoop(onlineRoom)
  },'coopSelect');
  apply.append(icon('check'))
 }
 const coopQuota=n=>window.ArcCombat?.coopQuota?.(n)??Math.round(totals[n-1]*1.2);
 function coopRules(n){
  const rules=el('div','coopRules'),part=n-firstLevel[worldIndex(n)]+1;
  const elite=window.ArcCombat?.hasElite?.(n)??(part===2||part===3);
  rules.id='coopRules';
  rules.append(el('strong','',coopQuota(n)+' zombie (+20%)'),el('span','','Vita boss +20%'));
  if(elite)rules.append(el('b','','Élite'));
  return rules
 }
 function openCoop(online=internetAvailable()){
  const canUseInternet=internetAvailable(),canUseLAN=!!window.TurnoLAN;
  if(!canUseInternet&&!canUseLAN){openMenu();return}
  onlineRoom=canUseInternet&&(online||!canUseLAN);
  if(!['coop','coopSetup','coopJoin'].includes(screen))coopLevel=coopUnlocked;
  game.mode='coop';
  panel('coop',coopKind==='open'?'Mondo aperto co-op':'Campagna co-op');
  // Campagna or Mondo aperto: the host decides, the guest loads the same world.
  const kinds=el('div','tabs coopKinds');
  kinds.setAttribute('role','group');kinds.setAttribute('aria-label','Modalità');
  for(const [id,title,kind] of [['coopCampaign','Campagna','levels'],['coopOpenWorld','Mondo aperto','open']]){
   const b=button(title,'tabBtn',()=>{if(coopKind!==kind&&(kind!=='open'||OW)){coopKind=kind;openCoop(onlineRoom)}},id);
   b.disabled=kind==='open'&&!OW;selected(b,coopKind===kind);kinds.append(b)
  }
  body().append(kinds);
  const tabs=el('div','tabs coopModes');
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Connessione');
  for(const [id,title,enabled] of [['coopInternet','Internet',canUseInternet],['coopLocal','Wi-Fi locale',canUseLAN]]){
   const internet=id==='coopInternet';
   const b=button(title,'tabBtn',()=>{if(enabled&&internet!==onlineRoom)openCoop(internet)},id);
   b.disabled=!enabled;selected(b,internet===onlineRoom);tabs.append(b)
  }
  const detail=onlineRoom?'Anche da reti diverse. Condividi il codice di 8 cifre.':
   'Sullo stesso Wi-Fi, condividi indirizzo IP e codice.';
  if(coopKind==='open'){
   const card=el('div','stageCard sceneNote');card.id='coopOpenBrief';
   card.append(el('strong','','Città · '+OPEN_WAVES+' ondate'),el('p','sceneNote',datasets.openworld[1]));
   const rules=el('div','coopRules');rules.id='coopRules';
   rules.append(el('strong','',openTotal(true)+' zombie in squadra'),el('span','','Un sigillo a testa'),el('b','','Potere Gemello'));
   body().append(tabs,card,rules,el('p','sceneNote',detail+' Chi crea la stanza sceglie la modalità.'))
  }else{
   const stage=button('','coopBrief',()=>coopSetup(),'coopStage');
   stage.append(icon(maps[worldIndex(coopLevel)]),el('strong','',coopTitle(coopLevel)),el('span','','Cambia'),icon('arrow'));
   body().append(tabs,stage,coopRules(coopLevel),el('p','sceneNote',detail+' Chi crea la stanza sceglie il livello.'))
  }
  if(!canUseInternet){
   const note=el('p','sceneNote','Stanze Internet non configurate per questa versione.');
   note.id='coopNoInternet';body().append(note)
  }
  const hero=selectedHero();
  if(hero)body().append(el('p','sceneNote','Giochi come '+hero.name+(hero.sword?' con la sola spada':'')+'. Puoi cambiare personaggio dal menu principale.'));
  footer('Crea stanza',()=>{
   if(screen!=='coop')return;
   coopStatus('joining',{hosting:true});
   // The campaign keeps the one-argument call; the open world adds its mode.
   if(coopKind==='open'){if(onlineRoom)cb.coopHostOnline?.(1,'open');else cb.coopHost?.(1,'open')}
   else if(onlineRoom)cb.coopHostOnline?.(coopLevel);else cb.coopHost?.(coopLevel)
  },'coopHost');
  foot().prepend(button('Entra con codice','soft',coopForm,'coopJoin'))
 }
 function coopForm(){
  panel('coopJoin',onlineRoom?'Stanza Internet':'Stanza Wi-Fi');
  function field(id,title,hint,max,mode){
   const label=el('label','coopField',title),node=el('input');
   node.type='text';node.inputMode=mode;node.id=id;node.maxLength=max;
   node.placeholder=hint;node.autocomplete='off';node.spellcheck=false;
   label.append(node);body().append(label);
   return node
  }
  const ip=onlineRoom?null:field('coopIP','Indirizzo IP del compagno','192.168.1.20',96,'text');
  const code=field('coopCode','Codice di 8 cifre','0000 0000',96,'numeric');
  const error=el('p','coopError');error.id='coopError';error.setAttribute('role','alert');body().append(error);
  body().append(el('p','sceneNote','Puoi incollare anche l’invito completo. Entrerai nel livello scelto dal compagno.'));
  // Accept our copied ticket and shared text in either field. Check the
  // complete input. Stripping every non-digit could join the IP to the PIN.
  function parseTicket(node){
   // A single-line input can discard line breaks instead of replacing them.
   const match=node.value.trim().match(/^(?:Ultimo Turno · (Internet|Wi-Fi)\s*)?(?:Codice\s+)?(\d(?:[\s-]*\d){7})(?:\s*IP\s+([\d.]{7,15}))?$/i);
   if(!match||node===ip&&!match[3])return;
   if(match[1]&&(match[1].toLowerCase()==='internet')!==onlineRoom||onlineRoom&&match[3]){
    error.textContent='Scegli '+(onlineRoom?'Wi-Fi locale':'Internet')+' per questo invito.';return
   }
   if(ip&&match[3])ip.value=match[3];
   code.value=match[2].replace(/[\s-]/g,'');
  }
  for(const node of [ip,code])node?.addEventListener('input',()=>{
   error.textContent='';parseTicket(node)
  });
  const connect=()=>{
   if(screen!=='coopJoin')return;
   error.textContent='';
   if(ip)parseTicket(ip);
   parseTicket(code);
   if(error.textContent)return;
   let address='';
   if(ip){
    address=ip.value.trim().replace(/,/g,'.');
    const parts=address.split('.');
    if(parts.length!==4||parts.some(n=>!/^(0|[1-9]\d{0,2})$/.test(n)||Number(n)>255)){
     error.textContent='Controlla l’indirizzo IP mostrato sull’altro telefono.';ip.focus();return
    }
    const a=Number(parts[0]),b=Number(parts[1]);
    if(a!==10&&!(a===172&&b>=16&&b<=31)&&!(a===192&&b===168)){
     error.textContent='Usa l’indirizzo IP locale mostrato nella stanza Wi-Fi.';ip.focus();return
    }
   }
   const digits=code.value.trim();
   if(!/^\d{8}$/.test(digits)){error.textContent='Inserisci tutte le 8 cifre del codice.';code.focus();return}
   coopStatus('joining');
   if(onlineRoom)cb.coopJoinOnline?.(digits);else cb.coopJoin?.(address,digits)
  };
  code.enterKeyHint='go';
  if(ip)ip.enterKeyHint='next';
  ip?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();code.focus()}});
  code.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();connect()}});
  footer('Collegati',connect,'coopConnect').append(icon('arrow'))
 }
 function leaveCoop(home=false){
  clearInput();
  cb.coopLeave?.();
  if(home)openMenu();else openCoop(onlineRoom)
 }
 function invitationActions(card,code,ip){
  const native=window.TurnoLAN,nav=window.navigator;
  const ticket=code.slice(0,4)+' '+code.slice(4)+(ip?'\nIP '+ip:'');
  async function send(share){
   if(screen!=='coopLink'||$('coopRoomCode')!==room)return;
   try{
    if(native?.invite){
     if(!native.invite(code,ip,share))throw Error();
    }else if(share){
     await nav.share({text:'Ultimo Turno · '+(ip?'Wi-Fi':'Internet')+'\nCodice '+ticket});
    }else{
     await nav.clipboard.writeText(ticket);
     if($('coopRoomCode')===room)notice(ip?'Codice e IP copiati':'Codice copiato');
    }
   }catch(error){
    if(error.name!=='AbortError'&&$('coopRoomCode')===room)
     notice(share?'Condivisione non disponibile':'Copia non disponibile. Trascrivi il codice.');
   }
  }
  const room=$('coopRoomCode'),actions=el('div','inviteActions');
  if(native?.invite||nav?.clipboard?.writeText)
   actions.append(button(ip?'Copia codice e IP':'Copia','soft',()=>send(false),'coopCopy'));
  if(native?.invite||nav?.share)
   actions.append(button('Condividi','soft',()=>send(true),'coopShare'));
  if(actions.children.length)card.append(actions);
 }
 let localMapReady=false,peerMapReady=false;
 function showCoopLoading(){
  for(const [id,ready] of [['coopSelf',localMapReady],['coopPeer',peerMapReady]]){
   $(id).classList.toggle('ready',ready);
   textIf(id+'State',ready?'✓ Pronto':'Preparazione della mappa');
  }
  textIf('coopLoadNote',!localMapReady?'Connessione stabilita':
   peerMapReady?'Squadra pronta':'In attesa del compagno');
 }
 function coopStatus(kind,data){
  if(game.mode!=='coop'&&!window.TurnoLAN&&!internetAvailable())return;
  if(kind==='loading'){
   localMapReady=data.local;peerMapReady=data.peer;
   if(screen==='loading')showCoopLoading();
   return
  }
  if(kind==='ready'){
   const next=$('coopNext');
   if(screen!=='coopResult'||!next)return;
   next.disabled=!!data.local;
   textIf('coopReadyNote',data.local?(data.peer?'Squadra pronta':'In attesa del compagno'):
    data.peer?'Il compagno è pronto':'Confermate entrambi per giocare.');
   return
  }
  // Resume window (coop-link): both phones are paused while the overlay shows.
  if(kind==='reconnecting'){
   const n=Math.max(0,Math.round(Number(data?.seconds)||0));
   if(screen==='play'||screen==='pause'||screen==='loading'){$('netOverlay').hidden=false;textIf('netSeconds',n+' s')}
   return
  }
  if(kind==='resumed'){
   if(!$('netOverlay').hidden){$('netOverlay').hidden=true;notice('Connessione ripristinata')}
   return
  }
  if(kind==='closed')$('netOverlay').hidden=true;
  if(kind==='closed'&&screen==='coopResult'){
   // An end packet followed by a socket close must not erase the outcome.
   const note=$('coopReadyNote');
   if(note)note.textContent='Stanza chiusa. Crea una nuova stanza per giocare ancora.';
   const prompt=$('coopNextPrompt');
   if(prompt)prompt.hidden=true;
   foot().replaceChildren();
   footer('Torna alla co-op',()=>leaveCoop(),'coopRetry').prepend(icon('retry'));
   return
  }
  if(kind==='closed'){
   panel('coopClosed','Partita interrotta');
   const message=el('p','coopError',typeof data==='string'?data:data?.message||'Collegamento perso. Controlla la rete e riprova.');
   message.setAttribute('role','alert');
   body().append(message,optsRow('Menu principale','exit',()=>leaveCoop(true),'coopHome'));
   footer('Torna alla co-op',()=>leaveCoop(),'coopRetry').prepend(icon('retry'));
   return
  }
  if(!['waiting','joining','connected'].includes(kind))return;
  const waiting=kind==='waiting',ready=kind==='connected';
  game.mode='coop';
  panel('coopLink',waiting?'Stanza creata':ready?'Connessione stabilita':data?.hosting?'Creo la stanza':'Collegamento');
  const stage=Number.isInteger(data?.level)?limit(data.level,1,totals.length):coopLevel;
  // The guest learns the mode from the host's hello; the host from its own choice.
  const open=ready?data?.mode==='open':coopKind==='open'&&!!data?.hosting||waiting&&coopKind==='open';
  const where=open?'Mondo aperto · Città':coopTitle(stage);
  const status=el('p','coopSignal',waiting?'In attesa del compagno':ready?where:'Connessione in corso…');
  status.setAttribute('role','status');
  if(waiting){
   const card=el('div','coopTicket');
   const code=String(data.code).padStart(8,'0');
   const room=el('strong','',code.slice(0,4)+' '+code.slice(4));room.id='coopRoomCode';
   const online=data.online??onlineRoom;
   card.append(el('small','',online?'Codice Internet':'Codice Wi-Fi'),room);
   if(!online){
    const addr=el('b','',data.ip);addr.id='coopRoomIP';
    card.append(el('small','','Indirizzo IP'),addr)
   }
   body().append(card,el('strong','',where));
   invitationActions(card,code,online?'':data.ip);
  }else if(ready){
   localMapReady=peerMapReady=false;
   const map=open?'openworld':maps[worldIndex(stage)];
   game={mode:'coop',coopMode:open?'open':'levels',world:map,level:open?1:stage,room:datasets[map][0],score:0,points:0,kills:0,
    remaining:open?openTotal(true):coopQuota(stage),armor:0,open:null,
    mateHp:100,down:false,mateDown:false,revive:0,mateRevive:0,mateName:'Compagno',bulletTime:0,
    hp:100,weapon:'pistol',weapons:['pistol'],ammo:12,reserve:Infinity,capacity:12};
  }
  const hint=waiting?'Condividi questi dati solo con chi gioca con te.':
   kind==='joining'&&data?.online?(window.UTRelay?.coldStart?.()===false?'Collegamento al server in corso. Il gioco riprova automaticamente.':
    'Il primo collegamento può richiedere circa un minuto. Il gioco riprova automaticamente.'):
   'Per rianimare il compagno, rimani entro due metri per due secondi.';
  body().append(status,el('p','sceneNote',hint));
  footer('Annulla',()=>leaveCoop(),'coopCancel')
 }
 // The host simulates the rescue. Only show its confirmed progress on the
 // helper's screen. No local timer can keep filling after the pair separates.
 function showRevive(fraction){
  const meter=$('reviveMeter'),active=fraction>0;
  if(!active&&meter.hidden)return;
  if(meter.hidden===active){
   $('mateMeter').classList.toggle('offering',active);
   meter.hidden=!active
  }
  meter.setAttribute('aria-valuenow',String(Math.round(fraction*100)));
  $('reviveBar').style.transform='scaleX('+fraction+')'
 }
 function coopHUD(){
  const coop=game.mode==='coop',meter=$('mateMeter');
  if(meter.hidden===coop){
   $('hud').classList.toggle('coop',coop);
   meter.hidden=!coop;
  }
  const down=coop&&!!game.down,help=down||game.mateDown;
  const sword=swordReady();
  const locked=sword||coop&&(down||game.weapons.length<2||game.overdrive>0);
  if($('storeBtn').hidden!==(coop||sword))$('storeBtn').hidden=coop||sword;
  if($('reloadBtn').hidden!==sword)$('reloadBtn').hidden=sword;
  if($('armsBtn').hidden!==locked)$('armsBtn').hidden=locked;
  if(armed&&locked)closeArms();
  const guide=coop&&!down&&game.mateDown&&!game.mateRevive&&Number.isFinite(game.aidDistance);
  $('rescueGuide').hidden=!guide;
  meter.classList.toggle('guiding',!!guide);
  if(guide){
   const status=game.aidStatus;
   textIf('rescueRange','Aiuto · '+game.aidDistance.toFixed(1).replace('.',',')+' m');
   textIf('rescueHint',status==='up'?'↑ Sali':status==='down'?'↓ Scendi':
    status==='blocked'?'Passa dall’altro lato':status==='near'?'Resta vicino':'Avvicinati');
   $('rescueArrow').style.transform='rotate('+Math.round(game.aidBearing*180/Math.PI)+'deg)';
  }
  if(!coop){showRevive(0);return}
  const hp=limit(Math.ceil(Number(game.mateHp)||0),0,100);
  const progress=limit(Number(down?game.revive:game.mateRevive)||0,0,1);
  showRevive(!down&&game.mateDown?progress:0);
  const value=help?Math.round(progress*100):hp;
  const title=down?'Sei a terra':game.mateDown?'Aiutalo':game.mateName||'Compagno';
  const detail=down?(progress?'Ti rianima':'Attendi aiuto'):game.mateDown?(progress?'Resta vicino':'Avvicinati'):'Vita';
  const hud=$('hud');
  if((hud.dataset.down==='1')!==down){
   if(down)clearInput();
   hud.dataset.down=down?'1':'0';hud.classList.toggle('down',down)
  }
  meter.classList.toggle('aid',!!help);
  textIf('mateName',title);textIf('mateInfo',detail+' · '+value+'%');
  $('mateBar').style.transform='scaleX('+value/100+')'
 }
 function campaignWorld(n){return maps[firstLevel.filter(start=>start<=n).length-1]}
 function campaignLabel(){
  const place=window.UTStages?.get(maxLevel)?.title||datasets[campaignWorld(maxLevel)][0];
  textIf('continueTitle',maxLevel===1?'Inizia la campagna':'Continua · Liv. '+maxLevel);
  textIf('continueWorld',maxLevel===1?place+' · Liv. 1':place);
  $('homeContinue').setAttribute('aria-label',(maxLevel===1?'Inizia la campagna':'Continua')+' · '+place+', dall’inizio del livello '+maxLevel)
 }
 function continueCampaign(){
  if(screen!=='home')return;
  setupMode='arcade';level=maxLevel;world=campaignWorld(level);
  startSession({mode:setupMode,world,level})
 }
 /** Alla prima partita restano in vista le modalità principali; il resto si apre con «Altro» o dopo il livello 1. */
 function homeMenu(){
  let open=maxLevel>1||coopUnlocked>1;
  try{open=open||localStorage.getItem('turno.menu')==='tutto'}catch(_){}
  $('homeLinks').classList.toggle('first',!open);$('homeMore').hidden=open;
  if(window.UTDossier)textIf('archiveCount',window.UTDossier.found().length+' / '+window.UTDossier.ITEMS.length);
  languageRow($('homeLang'));$('homeLang').hidden=open;
 }
 function languageRow(box){
  if(!window.UTLang)return;
  box.replaceChildren();
  for(const [code,name] of Object.entries(window.UTLang.LANGS)){
   const b=button(name,'choice',()=>{window.UTLang.set(code);for(const o of box.children)selected(o,o===b)},(box.id||'lang')+'-'+code);
   b.lang=code;selected(b,window.UTLang.lang===code);box.append(b);
  }
 }
 function archivePanel(){
  panel('archive','Archivio');window.UTDossier.panel(body(),{el,play:cb.playRadio});
  footer('Indietro',back,'archiveDone')
 }
 function openMenu(){
  campaignLabel();
  if(game.mode==='coop')game.mode='training';
  const online=internetAvailable();
  $('homeCoop').hidden=!window.TurnoLAN&&!online;
  textIf('coopBadge',online?'Online':'Wi-Fi');
  homeMenu();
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
  world=mode==='arcade'?campaignWorld(level):'house';
  setupPanel()
 }
 // Mondo aperto: record, hero and graphics preset before entering the city.
 function openWorldSetup(){
  panel('openSetup','Mondo aperto');
  const card=el('div','stageCard sceneNote');card.id='openBrief';
  card.append(el('strong','','Città · '+OPEN_WAVES+' ondate'),el('p','sceneNote',datasets.openworld[1]+
   ' Attiva i Sigilli A e B per il Potere Gemello: per 40 s ogni colpo spezza gli scudi.'));
  body().append(card);
  const rec=cb.openRecord?.(),best=rec?.best,box=section('Record');
  const line=el('p','sceneNote',best?'Ondata '+best.wave+'/'+OPEN_WAVES+' · '+best.kills+' zombie · '+clockText(best.seconds):'Nessuna partita ancora.');
  line.id='openRecord';box.append(line);
  if(rec?.clears)box.append(el('p','sceneNote','Città liberata '+rec.clears+(rec.clears===1?' volta':' volte')));
  const heroes=section('Personaggio'),grid=el('div');grid.id='openHeroes';heroes.append(grid);renderHeroGrid(grid);
  const quality=section('Qualità per la città'),choices=el('div','choiceGrid qualityChoices');
  choices.setAttribute('role','group');choices.setAttribute('aria-label','Qualità grafica');quality.append(choices);
  for(const [key,title] of [['auto','Automatica'],['low',labels.low],['medium',labels.medium],['high',labels.high]]){
   const b=button('','choice',()=>{
    if(config.quality===key)return;
    config.quality=key;for(const option of choices.children)selected(option,option===b);
    saveSettings();syncSettings()
   },'openQuality'+key[0].toUpperCase()+key.slice(1));
   b.dataset.quality=key;b.append(el('strong','',title),icon('check'));selected(b,config.quality===key);choices.append(b)
  }
  quality.append(el('p','hint','La città è grande: con «Bassa» gli zombie in scena sono meno e il visore resta fluido.'));
  if(window.TurnoLAN||internetAvailable())body().append(optsRow('Gioca in co-op','figures',()=>{coopKind='open';openCoop()},'openCoop'));
  footer('Entra in città',()=>{
   if(screen!=='openSetup')return;
   startSession({mode:'open',world:'openworld',level:1})
  },'openStart').append(icon('arrow'))
 }
 function startSession(p){
  game={...game,...p,weapon:swordSelected()?'sword':'pistol',remaining:0,room:datasets[p.world][0],hp:100};
  cb.start?.(p)
 }
 function setupPanel(){
  panel('setup',setupMode==='arcade'?'Arcade':'Training');
  const box=section(setupMode==='arcade'?'Mondo':'Ambiente'),choices=el('div',setupMode==='arcade'?'choiceGrid arcadeChoices':'choiceGrid');
  box.append(choices);
  for(const id of (setupMode==='training'?[...maps,'empty']:maps)){
   const [label,,ic]=datasets[id],b=button('','choice',()=>{
    world=id;if(setupMode==='arcade')level=firstLevel[maps.indexOf(id)];
    setupPanel()
   });
   b.dataset.world=id;b.append(icon(ic),el('span','',label));selected(b,id===world);choices.append(b)
  }
  const locked=setupMode==='arcade'&&level>maxLevel;
  if(setupMode==='arcade'){
   const sub=section('Livello'),grid=el('div','levels');sub.append(grid);
   const index=maps.indexOf(world),start=firstLevel[index],end=firstLevel[index+1]||totals.length+1;
   grid.classList.toggle('four',end-start===4);
   for(let i=start;i<end;i++){
    const b=button('Liv. '+i,'level',()=>{level=i;setupPanel()});b.dataset.level=String(i);
    if(i>maxLevel){b.prepend(icon('lock'));b.disabled=true}
    else if(i<maxLevel||cb.stageRecord?.(i)>0){b.prepend(icon('check'));b.setAttribute('aria-label','Livello '+i+' completato')}
    selected(b,i===level);grid.append(b)
   }
   window.UTCampaign.preview({level,start,end,index,locked,worldName:datasets[world][0],
    record:cb.stageRecord?.(level),stars:cb.stageStars?.(level)||0,quota:totals[level-1],duel:level===totals.length,el,icon});
  }else{
   const note=el('div','stageCard sceneNote');
   note.append(el('strong','',datasets[world][0]),el('br'),document.createTextNode(
    datasets[world][1]+(swordSelected()?' Solo spada. '+waveTip+' La lama si infiamma per 15 s ogni minuto.':
     ' AK-47 dopo 5 eliminazioni con la pistola. Lanciagranate automatico per 15 s ogni minuto.')));
   body().append(note)
  }
  const launch=footer(setupMode==='training'?'Entra nel Training':locked?'Completa il livello '+(level-1):'Gioca il livello '+level,()=>{
   startSession({mode:setupMode,world,level})
  },'startBtn');launch.disabled=locked;launch.append(icon(locked?'lock':'arrow'))
 }
 function editTouchLayout(){
  panel('touchLayout','Comandi touch');
  window.UTTouchLayout.edit(body(),{el,button,selected,section,icon},config.leftHanded,left=>{
   config.leftHanded=left;saveSettings();syncSettings()
  });
  if(settingsFrom==='home'){
   footer('Prova nel Training',()=>{
    if(screen!=='touchLayout')return;
    setupMode='training';level=1;world='house';
    startSession({mode:setupMode,world,level})
   },'tryTouch').prepend(icon('training'))
  }else if(game.mode==='training')footer('Riprendi il Training',resume,'tryTouch').prepend(icon('play'));
  else footer('Fatto',back)
 }
 function syncSettings(){document.body.classList.toggle('lefty',config.leftHanded);cb.settings?.(copy(config))}
 const autoDetail=()=>autoQuality?'Profilo · '+labels[autoQuality]:'All’avvio';
 function setAutoQuality(key){
  if(!['low','medium','high'].includes(key))return;
  autoQuality=key;
  if(screen==='settings')textIf('qualityAutoDetail',autoDetail())
 }
 function settingsPanel(from){
  settingsFrom=from;panel('settings','Impostazioni');
  const quality=section('Qualità grafica'),choices=el('div','choiceGrid qualityChoices');
  choices.setAttribute('role','group');choices.setAttribute('aria-label','Qualità grafica');
  quality.append(choices);
  for(const [key,title,detail] of [['auto','Automatica',autoDetail()],['low',labels.low,'Più fluidità'],
    ['medium',labels.medium,'Equilibrata'],['high',labels.high,'Tutti i dettagli']]){
   const b=button('','choice',()=>{
    if(config.quality===key)return;
    config.quality=key;
    for(const option of choices.children)selected(option,option===b);
    saveSettings();syncSettings()
   },'quality'+key[0].toUpperCase()+key.slice(1));
   b.dataset.quality=key;
   const text=el('span'),note=el('small','',detail);
   if(key==='auto')note.id='qualityAutoDetail';
   text.append(el('strong','',title),note);
   b.append(text,icon('check'));selected(b,config.quality===key);choices.append(b)
  }
  const pace=section('Fluidità'),paces=el('div','choiceGrid paceChoices');
  paces.setAttribute('role','group');paces.setAttribute('aria-label','Fotogrammi al secondo');pace.append(paces);
  for(const [key,title,detail] of [['cool','60 fotogrammi','Scalda e consuma meno'],['max','Massima','Segue lo schermo, scalda di più']]){
   const b=button('','choice',()=>{
    if(config.frames===key)return;
    config.frames=key;for(const option of paces.children)selected(option,option===b);
    saveSettings();syncSettings()
   },'frames'+key[0].toUpperCase()+key.slice(1));
   const text=el('span');text.append(el('strong','',title),el('small','',detail));
   b.append(text,icon('check'));selected(b,config.frames===key);paces.append(b)
  }
  if(window.UTLang){const row=el('div','choiceGrid langChoices');row.id='langChoices';row.dataset.raw='';row.setAttribute('role','group');section('Lingua').append(row);languageRow(row)}
  if(window.UTCoach){
   const line=el('label','checkRow'),ck=el('input');line.append(el('span','','Suggerimenti in partita'),ck);ck.id='coachToggle';ck.type='checkbox';ck.checked=window.UTCoach.enabled();
   ck.onchange=()=>{if(ck.checked)window.UTCoach.reset();else window.UTCoach.setEnabled(false)};body().append(line);
  }
  window.UTAccess?.controls(body(),{el,button,selected,section});
  const aim=section('Sensibilità della visuale'),ln=el('div','range-line'),slide=el('input'),out=el('output');
  slide.id='sensitivity';slide.setAttribute('aria-label','Sensibilità della visuale');slide.type='range';slide.min='.45';slide.max='1.9';slide.step='.05';slide.value=String(config.sensitivity);
  const pct=()=>Math.round(config.sensitivity*100)+'%';out.textContent=pct();
  slide.oninput=()=>{config.sensitivity=Number(slide.value);out.textContent=pct();syncSettings()};slide.onchange=saveSettings;
  ln.append(slide,out);aim.append(ln);
  window.UTWaveHUD?.settings(body());
  const label=el('label','checkRow');label.append(el('span','','Comandi per mancini'));const ck=el('input');ck.id='southpaw';ck.type='checkbox';ck.checked=config.leftHanded;ck.onchange=()=>{config.leftHanded=ck.checked;saveSettings();syncSettings()};label.append(ck);body().append(label);
  if(window.UTTouchLayout)body().append(optsRow('Dimensioni e posizione','settings',editTouchLayout,'editTouch'));
  if(window.UTHaptics)body().append(optsRow('Vibrazione, giroscopio e controller','gamepad',controlsPanel,'controlsBtn'));
  const help=section('Comandi');help.append(el('p','hint','Spingi il joypad fino al bordo per correre fino a 6 s. Rallenta o fermati per ricaricare la barra. Se si svuota, recupera almeno un quarto prima di ripartire. ROTOLA schiva nella direzione del movimento. '+
   (swordSelected()?'Trascina per orientare lo sguardo.':'Trascina per mirare anche durante il fuoco.')));
  help.append(el('p','hint','I bocconi ripristinano una parte della vita massima. Sarma +1%, formaggio di capra +2%, agnello +2,5%, Byrek +3,5%. Gli élite lasciano sempre cibo.'));
  if(swordSelected()){
   help.append(el('p','hint','Tocca ATTACCA per un colpo o tieni premuto per ripetere i quattro fendenti. La lama si infiamma per 15 s ogni minuto.'),
    el('p','hint','Dopo il terzo colpo il cerchio sul mirino si illumina e compaiono due frecce. '+waveTip+' Trancia gli zombie comuni e gli Élite e infligge 366 danni ai boss.'));
   if(window.matchMedia('(pointer:fine)').matches)help.append(el('p','hint','WASD o frecce per muoverti, Maiusc per correre, C per rotolare, spazio per attaccare.'))
  }else{
   help.append(el('p','hint','Cerca lo shotgun contrassegnato in ambra per raccogliere le sue cariche.'));
   help.append(el('p','hint','Raccogli le mazzette di Lek e spendile nell’Armeria. In ogni livello 5 eliminazioni con la pistola sbloccano l’AK-47 con 50 colpi. Il lanciagranate si attiva automaticamente per 15 s ogni minuto.'));
   if(window.matchMedia('(pointer:fine)').matches){help.append(el('p','hint','WASD o frecce per muoverti, Maiusc per correre, C per rotolare, spazio per sparare, 1–0 per cambiare arma, R per ricaricare, B per l’Armeria e F per l’adrenalina.'))}
  }
  if(window.UTSave)body().append(optsRow('Salvataggio','lock',savePanel,'saveBtn'));
  if(window.UTDiag)body().append(optsRow('Diagnostica','settings',diagnosticsPanel,'diagBtn'));
  body().append(optsRow('Informativa sulla privacy','lock',privacyPanel,'privacyBtn'));
  footer('Fatto',back)
 }
 const panelKit=()=>({el,button,section,playing:settingsFrom==='pause'});
 function controlsPanel(){
  panel('controls','Comandi');
  for(const part of [window.UTHaptics,window.UTGyro,window.UTPad])part?.panel(body(),panelKit());
  footer('Indietro',back,'controlsDone')
 }
 function savePanel(){
  panel('save','Salvataggio');window.UTSave.panel(body(),panelKit());
  footer('Indietro',back,'saveDone')
 }
 function diagnosticsPanel(){
  panel('diagnostics','Diagnostica');window.UTDiag.panel(body(),panelKit());
  footer('Indietro',back,'diagDone')
 }
 function privacyPanel(){
  panel('privacy','Informativa sulla privacy');
  const sections=[
   ["Titolare e contatti", "Ultimo Turno Online · 14 dicembre 2026. Il titolare del trattamento è Denis Collaku. Per assistenza, privacy e richieste sui dati puoi scrivere a collaku.denis95@gmail.com."],
   ["Cosa resta sul telefono", "Puoi giocare da solo senza account e senza connessione. Progressi, personaggi, Lek virtuali e preferenze restano sul dispositivo fino a quando cancelli i dati dell’app dalle impostazioni di Android o la disinstalli. Questa operazione elimina anche i progressi. Il gioco tiene anche una copia interna dei salvataggi, che segue la stessa sorte. In Impostazioni puoi esportarli in un file che conservi tu. Se attivi la mira con il giroscopio, i sensori di movimento servono solo a spostare la visuale in quel momento: i loro dati non vengono salvati né inviati. Il registro degli errori e le misure delle prestazioni restano sul telefono e non vengono inviati: li condividi solo se esporti il rapporto, che contiene anche il modello del dispositivo. Se premi Cerca una versione nuova, il telefono contatta il nostro sito ufficiale. "+
    "Non offriamo il recupero dei salvataggi da un server."],
   ["Partita a due", "Se scegli la co-op, i due dispositivi si scambiano i dati necessari per giocare insieme. Questi includono identificativi temporanei della stanza, personaggio, livello, comandi, posizione nel mondo virtuale, salute, punteggi ed eventi della partita. L’altro giocatore vede lo stato della partita. Comunica il codice solo alla persona con cui vuoi giocare."],
   ["Wi-Fi locale", "I telefoni comunicano direttamente usando indirizzi IP locali e un codice di accesso. I messaggi di gioco nella rete locale non sono cifrati. Usa una rete fidata. La partita locale non passa dal server Internet del gioco."],
   ["Co-op Internet", "Il servizio ospitato da Render inoltra i messaggi tra i due telefoni. La connessione fra ciascun telefono e il server è cifrata con TLS (WSS). La cifratura termina sul server. L’infrastruttura tratta indirizzi IP e informazioni tecniche sulla connessione per collegare i giocatori, limitare abusi e mantenere il servizio operativo."],
   ["Durata delle sessioni", "Il programma che gestisce le stanze opera in memoria, senza archivio delle partite. L’attesa di un compagno dura al massimo 10 minuti. La stanza viene rimossa alla chiusura e la sessione scade dopo 100 secondi senza scambio di dati di gioco. Il limite ai tentativi usa una finestra di 60 secondi. Le voci IP scadute vengono rimosse durante le pulizie attivate dalle connessioni successive o al riavvio."],
   ["Fornitori e conservazione", "Render può conservare registri tecnici per gestione e sicurezza. Per i registri di servizio consultabili nella sua dashboard, Render indica da 7 a 30 giorni secondo il piano. I fornitori di hosting e posta possono trattare dati fuori dallo Spazio economico europeo. Per i trasferimenti si applicano, secondo il caso, decisioni di adeguatezza o garanzie come le clausole contrattuali standard. Puoi chiedere dettagli al titolare. Informazioni su Render su https://render.com/privacy e https://render.com/dpa."],
   ["Assistenza e finalità", "Se ci contatti tramite Gmail, usiamo il tuo indirizzo e il messaggio per risponderti, per il tempo necessario a gestire la richiesta e a tutelare eventuali diritti o adempiere agli obblighi di legge. In base al GDPR, la fornitura delle funzioni richieste e dell’assistenza si fonda sull’esecuzione del servizio. La sicurezza e la prevenzione degli abusi si fondano sul legittimo interesse del titolare."],
   ["Pubblico e riservatezza", "Il gioco è destinato a un pubblico adulto. Non offre chat, annunci pubblicitari o strumenti di tracciamento per marketing. Non richiede rubrica, posizione geografica, fotocamera o microfono. Non vendiamo dati personali. Se ritieni che un minore ci abbia fornito dati, contattaci."],
   ["I tuoi diritti", "Puoi scrivere a collaku.denis95@gmail.com per chiedere accesso, rettifica, cancellazione, limitazione, portabilità o per opporti al trattamento, nei casi previsti. Puoi presentare reclamo al Garante per la protezione dei dati personali o all’autorità competente. Le modifiche all’informativa sono indicate dalla data di aggiornamento."]
  ];
  for(const [title,copy] of sections)section(title).append(el('p','hint',copy));
  footer('Indietro',back,'privacyDone')
 }
 let interlude=null;
 function showInterlude(){
  if(interlude)return interlude;
  $('cancelCoopInterlude').hidden=game.mode!=='coop';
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
 // Promemoria tra un livello e l'altro (docs/VIAGGIO.md): personaggio quando cambia il luogo,
 // arma al secondo livello di ogni luogo e prima della battaglia finale. Mai durante la partita.
 function reminder(number){
  const world=worldIndex(number);
  if(number>1&&world!==worldIndex(number-1))return 'Luogo nuovo: puoi cambiare personaggio dal menu Pausa.';
  if(number!==totals.length&&(number<2||worldIndex(number-1)!==world||number>2&&worldIndex(number-2)===world))return '';
  return swordSelected()?'Prova un’altra lama: la scegli nel Guardaroba, dal menu principale.':
   'Prova un’altra arma: tocca ARMI in partita o comprane una nell’Armeria.'
 }
 function showLoading(kind,number,duration){
  const coop=game.mode==='coop';
  $('levelLoading').classList.toggle('inTeam',coop);
  $('coopLoading').hidden=!coop;
  if(coop)showCoopLoading();
  $('loadingLevel').textContent=kind==='openworld'?(coop?'Co-op  /  Mondo aperto':'Mondo aperto  /  '+OPEN_WAVES+' ondate'):
   (coop?'Co-op':'Arcade')+'  /  Livello '+String(number).padStart(2,'0');
  $('loadingWorld').textContent=(datasets[kind]||datasets.empty)[0];
  const tip=coop||kind==='openworld'?'':reminder(number);
  $('loadingTip').textContent=tip;$('loadingTip').hidden=!tip;
  $('loadBar').style.animationDuration=duration+'ms';
  setScreen('loading')
 }
 function showGame(){setScreen('play');closeArms();updateHUD(game)}
 function closeOffer(){if(buyFrom==='pause')openPause();else heroPanel()}
 function heroOffer(h){
  if(screen!=='heroes'&&!(screen==='pause'&&game.mode!=='coop'))return;
  buyFrom=screen;
  panel('heroOffer',h.name);
  if(buyFrom==='heroes')window.UTHeroPreview?.show(h);
  const balance=Number(window.ArcEconomy?.points)||0,can=balance>=h.price;
  const intro=el('div','swordOffer');
  intro.append(icon('helm'),el('strong','','Solo spada'),el('span','','Sblocco permanente in questo salvataggio'));
  const detail=el('p','sceneNote',h.id==='samurai'?
   'Un colpo elimina zombie comuni ed Élite. Premi Attacca a raffica: due fendenti, affondo che trapassa e fendente dal cielo. Al terzo colpo la levetta cambia mossa: indietro ti ritiri tagliando, a sinistra infilzi, a destra tagli ruotando. Tieni premuto Attacca per l’estrazione fulminea. La lama si infiamma per 15 s ogni minuto.':
   'Un colpo elimina zombie comuni ed Élite. '+waveTip+' Contro i boss infligge 366 danni. La lama si infiamma per 15 s ogni minuto.');
  const bill=el('div','heroBill');
  for(const [label,value] of [['Saldo',balance],['Costo',h.price],[can?'Saldo residuo':'Ti mancano',Math.abs(balance-h.price)]]){
   bill.append(el('span','',label),el('strong','',fmt(value)));
  }
  bill.classList.toggle('short',!can);
  body().append(intro,detail,bill);
  const confirm=footer('Sblocca · '+fmt(h.price),()=>{
   if(screen!=='heroOffer'||confirm.disabled||h.unlocked)return;
   confirm.disabled=true;
   const result=cb.buyHero?.(h.id);
   if(result?.ok)closeOffer();
   else confirm.disabled=false;
   notice(result?.message||(result?.ok?h.name+' sbloccato':'Acquisto non riuscito'))
  },'buyHero');
  confirm.disabled=!can;
  foot().prepend(button(can?'Annulla':'Indietro','soft',back,'cancelHero'))
 }
 function renderHeroGrid(container){
  if(!container)return;
  const preview=container.id==='heroChoices'&&window.UTHeroPreview;
  const grid=el('div','heroGrid');
  for(const h of heroRoster){
   const purchasable=!h.unlocked&&h.price>0;
   const stateText=h.unlocked?'Sbloccato':purchasable?fmt(h.price):(h.lockText||'Sblocca al Mondo '+h.world);
   const b=button('','heroCard',()=>{
    if(screen==='pause'&&bulletCam&&!!h.sword!==swordSelected()){notice('Riprova al termine della scena.');return}
    if(purchasable){heroOffer(h);return}
    if(!h.unlocked){
     if(preview)preview.show(h);
     else notice(stateText);
     return
    }
    if(cb.selectHero?.(h.id)===false)notice('Riprova al termine della scena.');
    else if(preview)preview.show(selectedHero())
   });
   b.dataset.hero=h.id;
   if(h.sword)b.classList.add('legend');
   if(purchasable)b.classList.add('forSale');
   else if(!h.unlocked){b.disabled=!preview;b.classList.add('locked')}
   if(!purchasable)selected(b,!!h.unlocked&&!!h.active);
   const head=el('div','heroHead');
   head.append(icon(h.active?'check':h.sword?'helm':h.unlocked?'figure':'lock'),el('strong','',h.name));
   const stats=h.sword?'Solo spada':h.bonus?'+'+Math.round(h.bonus*100)+'% velocità e danni':'Velocità e danni base';
   const details=el('span','heroDetails');
   details.append(el('span','heroStats',stats),el('span','heroStatus',h.active?'In uso':stateText));
   if(purchasable)details.append(icon('arrow'));
   b.append(head,details);
   const action=preview&&!h.unlocked?'Anteprima ':purchasable?'Acquista ':'';
   b.setAttribute('aria-label',action+h.name+', '+stats+', '+stateText+(h.active?' (attivo)':''));
   grid.append(b)
  }
  container.replaceChildren(grid)
 }
 function heroPanel(){
  panel('heroes','Personaggio');
  const roster=el('div');roster.id='heroChoices';body().append(roster);
  renderHeroGrid(roster);
  window.UTHeroPreview?.show(selectedHero());
  const links=el('div','heroLinks');
  if(window.UTUpgrades)links.append(optsRow('Potenziamenti','up',()=>upgradesPanel(selectedHero()?.id,'heroes'),'heroUpgrades'));
  if(window.UTWardrobe)links.append(optsRow('Guardaroba','shirt',()=>wardrobePanel(selectedHero()?.id,'heroes'),'heroWardrobe'));
  body().append(links);
  footer('Indietro',back,'heroesDone').prepend(icon('back'))
 }
 // ---- 2.0: Potenziamenti (docs/V2_0.md §6). Lek earned in play only; menu only.
 const TIER_TEXT=[
  'Calcio volante: Scatto + Attacca. Affondo multiplo: Parata + Attacca. Ventaglio di lame: pulsante LAME o E (5 lame, ricarica 4 s). Danno ×1,2, vita 115.',
  'Seconda spada nella mano sinistra: ogni colpo e ogni combo con due lame, mosse più rapide del 10%, Ventaglio a 8 lame. Danno ×1,5, vita 130.',
  'Pulsante FURIA o G a indicatore pieno: 8 s di fendenti continui che devastano gli zombie entro 3,5 m, poi 12 s di recupero. Danno ×1,8, vita 150.'];
 const SAMURAI_TEXT=[
  'Seconda katana: ogni colpo diventa doppio. Levetta a sinistra al terzo colpo: le due lame trapassano fino a 3 zombie, li sollevano e li squarciano (ricarica 4 s). Danno ×1,2, vita 115.',
  'Tutti gli attacchi sono più rapidi del 22%. Levetta a destra al terzo colpo: sedici tagli alternati. Levetta avanti al quarto colpo: salto e picchiata con le due lame. Danno ×1,5, vita 130.',
  'Pulsante TEMPESTA o G a indicatore pieno: 8 s di vortice con le due katane che falcia gli zombie entro 3,7 m, poi 12 s di recupero. Danno ×1,8, vita 150.'];
 const swordName=id=>id==='samurai'?'il Samurai':'Skanderbeg';
 const lekMissing=price=>Math.max(0,price-(Number(window.ArcEconomy?.points)||0));
 function walletCard(id){
  const wallet=el('div','stageCard walletCard');wallet.id=id;
  wallet.append(icon('coin'),el('strong','',fmt(window.ArcEconomy?.points)));
  return wallet
 }
 function heroTabs(current,pick){
  const tabs=el('div','tabs heroTabs');
  for(const h of heroRoster){
   const b=button('','tabBtn',()=>pick(h.id));b.dataset.hero=h.id;
   if(!h.unlocked)b.append(icon('lock'));
   b.append(el('span','',h.name.split(' ')[0]));
   b.setAttribute('aria-label',h.name+(h.unlocked?'':' · '+h.lockText));
   selected(b,h.id===current);tabs.append(b)
  }
  return tabs
 }
 function upgradeRow(id,stat,lv,locked){
  const U=window.UTUpgrades,l=lv[stat],r=el('div','shopRow upgradeRow');r.dataset.stat=stat;
  const info=el('div','shopInfo'),notches=el('span','notches');
  for(let i=0;i<U.MAX;i++)notches.append(el('b',i<l?'notch on':'notch'));
  const value=v=>stat==='hp'?String(Math.round(100*(1+U.STEP.hp*v))):'+'+Math.round(100*U.STEP[stat]*v)+'%';
  info.append(el('strong','',U.STAT_NAMES[stat]),notches,el('small','',l>=U.MAX?value(l):value(l)+' → '+value(l+1)));
  const price=U.cost(id,stat);let b;
  if(price===null){b=button('Massimo','shopBuy owned',()=>{});b.disabled=true}
  else{
   const miss=lekMissing(price);
   b=button(miss>0?'Ti mancano '+fmt(miss):'Potenzia · '+fmt(price),'shopBuy',()=>{
    const res=U.buy(id,stat);
    if(res.ok)banner(U.STAT_NAMES[stat]+' livello '+res.level);else notice(res.reason);
    upgradesPanel(id)
   });
   b.disabled=locked||miss>0
  }
  b.dataset.upgrade=stat;r.append(info,b);return r
 }
 function tierCard(i,tier,owned,id){
  const U=window.UTUpgrades,names=U.tierNames?.(id)||U.TIER_NAMES,card=el('div','stageCard tierCard');card.dataset.tier=String(i+1);
  const state=i<tier?'Acquistato':i===tier?'Disponibile':'Richiede il potenziamento precedente';
  card.classList.toggle('done',i<tier);card.classList.toggle('next',i===tier);
  card.append(el('strong','',(i+1)+' · '+names[i]),el('small','tierState',state),el('p','sceneNote',(id==='samurai'?SAMURAI_TEXT:TIER_TEXT)[i]));
  if(i===tier){
   const price=U.TIER_PRICES[i]*U.LEK,miss=lekMissing(price);
   const b=button(!owned?'Acquista prima '+swordName(id):miss>0?'Ti mancano '+fmt(miss):'Sblocca · '+fmt(price),'primary tierBuy',()=>{
    const res=U.buyTier(id);
    if(res.ok)banner(names[res.tier-1]+' sbloccato');else notice(res.reason);
    upgradesPanel(upgradeHero)
   });
   b.dataset.tierBuy=String(i+1);b.disabled=!owned||miss>0;card.append(b)
  }
  return card
 }
 function upgradesPanel(id,from){
  const U=window.UTUpgrades;if(!U)return;
  if(from)upgradeFrom=from;
  const hero=heroRoster.find(h=>h.id===(id||upgradeHero))||selectedHero()||heroRoster[0];
  upgradeHero=hero.id;
  panel('upgrades','Potenziamenti',true);
  body().append(heroTabs(hero.id,next=>upgradesPanel(next)),walletCard('upgradeWallet'));
  window.UTHeroPreview?.show(hero);
  const lv=U.levels(hero.id),locked=!hero.unlocked;
  if(locked)body().append(el('p','coopSignal',hero.sword?'Acquista '+swordName(hero.id)+' in Personaggio · '+hero.lockText:hero.lockText));
  if(hero.sword){
   const list=el('div','tierList');list.id='tierList';
   for(let i=0;i<U.TIER_MAX;i++)list.append(tierCard(i,lv.tier,!locked,hero.id));
   body().append(list)
  }else{
   const list=el('div','shopList upgradeList');list.id='upgradeList';
   for(const stat of U.STATS)list.append(upgradeRow(hero.id,stat,lv,locked));
   body().append(list)
  }
  body().append(el('p','hint','In co-op i potenziamenti valgono dalla partita successiva.'));
  footer('Indietro',back,'upgradesDone').prepend(icon('back'))
 }
 // ---- 2.0: Guardaroba. The preview shows the chip being tried; only owned items are worn.
 function wardrobeShow(hero){
  const look=cb.lookFor?.(hero.id,wardrobeTry);
  window.UTHeroPreview?.show(look?{...hero,look}:hero,{live:true})
 }
 function wardrobePanel(id,from){
  const W=window.UTWardrobe;if(!W)return;
  if(from)wardrobeFrom=from;
  const hero=heroRoster.find(h=>h.id===(id||wardrobeHero))||selectedHero()||heroRoster[0];
  if(hero.id!==wardrobeHero||from){wardrobeHero=hero.id;wardrobeSlot=0;wardrobeTry=W.look(hero.id);wardrobePick=-1}
  const slots=W.slots(hero.id),k=limit(wardrobeSlot,0,slots.length-1),slot=slots[k],worn=W.look(hero.id);
  if(!Array.isArray(wardrobeTry)||wardrobeTry.length!==slots.length)wardrobeTry=worn.slice();
  const pick=wardrobePick>=0&&wardrobePick<slot.items.length?wardrobePick:worn[k];
  panel('wardrobe','Guardaroba',true);
  body().append(heroTabs(hero.id,next=>wardrobePanel(next)),walletCard('wardrobeWallet'));
  wardrobeShow(hero);
  const tabs=el('div','tabs slotTabs');
  slots.forEach((s,i)=>{const b=button(s.name,'tabBtn',()=>{wardrobeSlot=i;wardrobePick=-1;wardrobeTry=worn.slice();wardrobePanel(hero.id)});b.dataset.slot=s.id;selected(b,i===k);tabs.append(b)});
  const chips=el('div','wardrobeChips');chips.id='wardrobeChips';
  slot.items.forEach((it,i)=>{
   const owned=W.owns(hero.id,k,i),b=button('','wardrobeChip',()=>{wardrobePick=i;wardrobeTry[k]=i;wardrobePanel(hero.id)});
   b.dataset.item=it.id;
   const sw=el('span','swatch');if(it.color)sw.style.background=it.color;else sw.classList.add('plain');
   b.append(sw,el('span','',it.name));
   if(!owned){b.classList.add('locked');b.append(icon('lock'),el('small','',fmt(it.price)))}
   if(worn[k]===i)b.classList.add('worn');
   selected(b,i===pick);
   b.setAttribute('aria-label',it.name+(worn[k]===i?' · indossato':owned?'':' · '+fmt(it.price)));
   chips.append(b)
  });
  body().append(tabs,chips);
  if(!hero.unlocked)body().append(el('p','coopSignal',hero.lockText));
  body().append(el('p','hint','In co-op il compagno vede il tuo aspetto dalla partita successiva.'));
  const it=slot.items[pick],owned=W.owns(hero.id,k,pick),miss=lekMissing(it.price);
  const label=worn[k]===pick?'Indossato':owned?'Indossa':miss>0?'Ti mancano '+fmt(miss):'Compra · '+fmt(it.price);
  const act=footer(label,()=>{
   if(worn[k]===pick)return;
   if(!W.owns(hero.id,k,pick)){const res=W.buy(hero.id,k,pick);if(!res.ok){notice(res.reason);wardrobePanel(hero.id);return}}
   const res=W.set(hero.id,k,pick);
   if(res.ok){cb.wardrobeChanged?.(hero.id);wardrobePick=-1;wardrobeTry=W.look(hero.id)}else notice(res.reason);
   wardrobePanel(hero.id)
  },'wardrobeAction');
  act.disabled=worn[k]===pick||!hero.unlocked||!owned&&miss>0;
  act.prepend(icon(worn[k]===pick?'check':owned?'shirt':'coin'));
  foot().append(button('Indietro','secondary',back,'wardrobeDone'))
 }
 function renderHeroes(){
  $('heroName').textContent=selectedHero()?.name||'';
  $('homeStore').hidden=swordSelected();
  if($('pauseStore'))$('pauseStore').hidden=swordSelected();
  if($('pauseHeroName'))textIf('pauseHeroName',selectedHero()?.name||'');
  renderHeroGrid($('heroChoices'));
  renderHeroGrid($('pauseHeroes'));
  renderHeroGrid($('openHeroes'))
 }
 function setHeroes(list){
  if(!Array.isArray(list)||!list.length)return;
  heroRoster=list.map(copy);
  renderHeroes()
 }
 function confirmPause(){
  if(screen!=='pause'||game.mode!=='coop')return;
  $('pageTitle').textContent='Pausa condivisa';
  $('pauseInfo').textContent='La partita è in pausa su entrambi i telefoni. Se esci, la stanza si chiude per tutti e due.';
  $('resumeBtn').disabled=false
 }
 function pauseFooter(coop,pending){
  const leave=button(coop?'Lascia la stanza':'Menu principale','soft',()=>{
   if(coop){leaveCoop();return}
   const open=game.mode==='open';
   if(game.mode!=='arcade'&&!open||!(game.kills>0)){exitToMenu();return}
   panel('confirmExit',open?'Lasciare la città?':'Lasciare il livello?');
   body().append(el('p','stageCard sceneNote',open?'La partita termina qui: il record conta solo le partite concluse.':
    'Perderai i progressi di questa partita. Potrai ricominciare il livello '+game.level+' dall’inizio.'));
   foot().append(button('Annulla','soft',()=>openPause(),'keepPlaying'));
   footer('Esci',exitToMenu,'confirmLeave')
  },'leaveBtn');
  foot().append(leave);
  const go=footer('Riprendi',resume,'resumeBtn');go.append(icon('play'));go.disabled=!!pending
 }
 function openPause(pending=false){
  if(game.mode==='coop'){
   panel('pause',pending?'Pausa richiesta':'Pausa condivisa');
   const team=el('div','stageCard sceneNote');
   const where=game.open?'Mondo aperto · Ondata '+(game.open.wave||1)+'/'+OPEN_WAVES:coopTitle(game.level);
   team.append(el('strong','',where),el('p','sceneNote',game.mateName+(gunNames[game.mateWeapon]?' · '+gunNames[game.mateWeapon]:'')));
   const note=el('p','sceneNote','In attesa di conferma dall’altro telefono. Puoi già lasciare la stanza.');
   note.id='pauseInfo';note.setAttribute('role','status');
   body().append(team,note);
   pauseFooter(true,pending);
   if(!pending)confirmPause();
   return
  }
  panel('pause','In pausa');
  if(game.mode==='open'&&game.open)body().append(el('p','stageCard sceneNote','Città · Ondata '+(game.open.wave||1)+'/'+OPEN_WAVES+' · '+(game.kills||0)+' zombie eliminati'));
  const wallet=el('div','stageCard walletCard');
  wallet.append(icon('coin'),el('strong','',fmt(window.ArcEconomy?.points??game.points)));
  const shop=optsRow('Armeria','cart',()=>storePanel('pause'),'pauseStore');
  shop.hidden=swordSelected();body().append(wallet,shop);
  const heroSlot=el('div'),name=el('small','',selectedHero()?.name||'');
  heroSlot.id='pauseHeroes';heroSlot.hidden=true;name.id='pauseHeroName';
  const toggle=button('','optionRow',()=>{
   heroSlot.hidden=!heroSlot.hidden;
   toggle.setAttribute('aria-expanded',String(!heroSlot.hidden));
   if(!heroSlot.hidden)toggle.scrollIntoView?.({block:'start'})
  },'pauseHeroToggle');
  toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',heroSlot.id);
  toggle.append(icon('figure'),el('span','','Personaggio'),name,icon('arrow'));
  body().append(toggle,heroSlot);renderHeroGrid(heroSlot);
  if(game.mode==='training'){
   const box=section('Training');
   if(cb.addEnemies){const b=optsRow('Aggiungi zombie','figures',()=>{resume();cb.addEnemies()},'addEnemies');box.append(b)}
   if(cb.toggleTargets){box.append(optsRow(game.targetsOn?'Disattiva bersagli fissi':'Attiva bersagli fissi','training',()=>{resume();cb.toggleTargets()},'toggleTargets'))}
   if(cb.endTrainingEnemies){box.append(optsRow('Libera la scena','empty',()=>{resume();cb.endTrainingEnemies()},'clearEnemies'))}
  }
  body().append(optsRow('Impostazioni','settings',()=>settingsPanel('pause'),'pauseSettings'));
  pauseFooter(false,false)
 }
 function pause(){if(screen!=='play')return;if(game.mode!=='coop')openPause();cb.pause?.()}
 // ARMERIA: buying pauses the game. From the HUD, closing resumes play directly.
 function openStore(){if(screen!=='play'||game.mode==='coop'||swordReady())return;closeArms();cb.pause?.();storePanel('hud')}
 function storePanel(from){
  if(swordSelected())return;
  const priorScroll=from?0:body().querySelector('.shopList')?.scrollTop||0;
  if(from)storeFrom=from;
  panel('store','Armeria',true);
  const status=cb.shopStatus?.()||{},eco=window.ArcEconomy,cat=window.ArcCombat?.catalog||{weapons:[],accessories:[]};
  const head=el('div','shopHead');head.append(icon('coin'),el('strong','',fmt(eco?.points)));
  if(storeFrom!=='home'&&game.armor>0)head.append(el('span','shopNote','Armatura '+Math.round(game.armor)));
  body().append(head);
  const tabs=el('div','tabs');
  for(const t of ['ARMI','OFFICINA','ACCESSORI']){const b=button(t,'tabBtn',()=>{storeTab=t;storePanel(storeFrom)});b.dataset.storeTab=t;selected(b,t===storeTab);tabs.append(b)}
  body().append(tabs);
  const active=storeFrom==='home'?'pistol':game.weapon,baseline=cat.stats?.[active];
  if(storeTab==='ARMI'&&baseline)body().append(window.UTCampaign.reference(el,gunNames[active],baseline,storeFrom==='home'));
  const list=el('div','shopList');body().append(list);
  const labels={owned:'Posseduto',active:'Attivo',max:'Massimo',match:'In partita'};
  const row=(id,name,desc,price,st,stats)=>{
   const r=el('div','shopRow');r.dataset.item=id;
   const info=el('div','shopInfo');info.append(el('strong','',name));
   if(stats&&baseline)info.append(window.UTCampaign.comparison(el,stats,baseline,gunNames[active]));
   info.append(el('small','',desc));
   const state=st?.state||'buy';
   const b=button(state==='buy'?fmt(price):labels[state]||'—','shopBuy',()=>{
    const res=cb.buy?.(id)||{ok:false,msg:'Non disponibile'};
    if(!res.ok)notice(res.msg||'Acquisto non riuscito');
    storePanel()
   });
   b.dataset.buy=id;b.disabled=!st?.can;if(state!=='buy')b.classList.add('owned');
   b.setAttribute('aria-label',name+' · '+b.textContent);
   const action=window.UTCampaign.offer(el,b,st,price,eco?.points||0,fmt,id);
   r.append(info,action);list.append(r)
  };
  if(storeTab==='ARMI'){
   for(const w of cat.weapons){
    const x=w.stats,desc='Riserva '+x.reserve+(x.pen>1?' · Perforazione '+x.pen:'');
    row(w.id,w.name,desc,w.price,status[w.id],x)
   }
  }else if(storeTab==='OFFICINA'){
   const U=window.UTUpgrades,pick=el('div','tabs armPick');pick.id='armPick';
   if(!gunOrder.includes(storeArm))storeArm=gunOrder.includes(game.weapon)?game.weapon:'pistol';
   const choose=d=>{storeArm=gunOrder[(gunOrder.indexOf(storeArm)+d+gunOrder.length)%gunOrder.length];storePanel()};
   const prev=button('‹','tabBtn',()=>choose(-1),'armPrev'),next=button('›','tabBtn',()=>choose(1),'armNext');
   prev.setAttribute('aria-label','Arma precedente');next.setAttribute('aria-label','Arma successiva');
   pick.append(prev,el('strong','',gunNames[storeArm]),next);list.append(pick);
   const levels=U.armLevels(storeArm),gain={dmg:'+10% a livello',rate:'+8% a livello',reload:'−12% di tempo a livello'};
   for(const k of U.ARM_STATS){
    const r=el('div','shopRow'),info=el('div','shopInfo'),price=U.armCost(storeArm,k);r.dataset.item='arm-'+k;
    info.append(el('strong','',U.ARM_NAMES[k]),el('small','','●'.repeat(levels[k])+'○'.repeat(U.ARM_MAX-levels[k])),el('small','',gain[k]));
    const b=button(price===null?'Massimo':fmt(price),'shopBuy',()=>{
     const res=U.buyArm(storeArm,k);
     if(!res.ok)notice(res.reason||'Acquisto non riuscito');
     storePanel()
    });
    b.dataset.arm=k;b.disabled=price===null||!((eco?.points||0)>=price);if(price===null)b.classList.add('owned');
    b.setAttribute('aria-label',U.ARM_NAMES[k]+' · '+b.textContent);
    r.append(info,b);list.append(r)
   }
  }else{
   for(const a of cat.accessories){
    const st=status[a.id];
    row(a.id,a.name+(a.id==='adrenaline'?' ('+(st?.count??eco?.adrenaline??0)+'/'+a.max+')':''),a.text,a.price,st)
   }
  }
  footer(storeFrom==='hud'?'Riprendi':'Indietro',back,'storeDone').append(icon(storeFrom==='hud'?'play':'back'))
  list.scrollTop=priorScroll
 }
 function resume(){if(game.mode!=='coop')showGame();cb.resume?.()}
 // Open world result: wave reached, kills, time and the saved record (docs §6).
 function openResult(won,data){
  const coop=!!data.coop,rec=data.record,best=rec?.best;
  const wave=limit(Math.floor(Number(data.wave)||1),1,OPEN_WAVES),kills=Number(data.kills)||0;
  panel(coop?'coopResult':'result',won?'Città liberata':coop?'Squadra sconfitta':'Partita terminata');
  const result=el('div','stageCard sceneNote');result.id='openSummary';
  result.append(el('strong','',won?'Tutte le '+OPEN_WAVES+' ondate superate':'Ondata '+wave+'/'+OPEN_WAVES),
   el('p','sceneNote',kills+(kills===1?' zombie eliminato':' zombie eliminati')+(coop?' in squadra':'')+' · '+clockText(data.seconds)));
  body().append(result);
  if(best){
   const fresh=best.wave===wave&&best.kills===kills&&best.seconds===Math.round(Number(data.seconds)||0);
   const line=el('p','sceneNote',(fresh?'Nuovo record · ':'Record · ')+'Ondata '+best.wave+'/'+OPEN_WAVES+' · '+best.kills+' zombie · '+clockText(best.seconds));
   line.id='openRecordLine';body().append(line)
  }
  if(coop){
   if(won){
    body().append(el('p','coopSignal','Il Potere Gemello ha salvato la città.'));
    footer('Torna alla co-op',()=>leaveCoop(),'coopRetry').prepend(icon('retry'))
   }else{
    const note=el('p','coopSignal','Confermate entrambi per giocare.');
    note.id='coopReadyNote';note.setAttribute('role','status');
    const prompt=el('strong','','Riprova in questa stanza');prompt.id='coopNextPrompt';body().append(prompt,note);
    const next=footer('Riprova · Mondo aperto',()=>{
     if(screen!=='coopResult'||next.disabled)return;
     next.disabled=true;note.textContent='In attesa del compagno';
     if(cb.coopNext?.()===false&&screen==='coopResult'){next.disabled=false;note.textContent='Conferma non inviata. Riprova.'}
    },'coopNext');
    next.append(icon('retry'))
   }
   body().append(optsRow('Menu principale','exit',()=>leaveCoop(true),'coopHome'));
   return
  }
  footer('Riprova',()=>cb.retry?.(),'retryBtn').append(icon('retry'));
  body().append(optsRow('Menu principale','exit',exitToMenu))
 }
 function finish(won,data={}){
  if((data.mode||game.mode)==='open'){openResult(won,data);return}
  if((data.mode||game.mode)==='coop'){
   const completed=data.level??game.level,finale=won&&completed===totals.length;
   panel('coopResult',finale?'Campagna completata':won?'Livello superato':'Squadra sconfitta');
   const result=el('div','stageCard sceneNote');
   const kills=data.kills??game.kills??0;
   result.append(el('strong','',coopTitle(completed)),el('p','sceneNote',kills+(kills===1?' zombie eliminato':' zombie eliminati')+' in squadra.'));
   body().append(result);
   if(finale){
    body().append(el('p','coopSignal','Quattro mondi · 13 livelli'),el('p','sceneNote','Avete sconfitto Idramo e Saliveriscia. Il Parlamento è libero!'));
    footer('Scegli livello',()=>leaveCoop(),'coopRetry').prepend(icon('retry'))
   }else{
    const target=won?completed+1:completed;
    const note=el('p','coopSignal','Confermate entrambi per giocare.');
    note.id='coopReadyNote';note.setAttribute('role','status');
    const prompt=el('strong','',won?'Prossima tappa · '+(window.UTStages?.get(target)?.title||coopTitle(target)):'Riprova in questa stanza');
    prompt.id='coopNextPrompt';body().append(prompt,note);
    const next=footer(won?'Continua · Livello '+target:'Riprova · Livello '+target,()=>{
     if(screen!=='coopResult'||next.disabled)return;
     next.disabled=true;note.textContent='In attesa del compagno';
     if(cb.coopNext?.()===false&&screen==='coopResult'){
      next.disabled=false;note.textContent='Conferma non inviata. Riprova.'
     }
    },'coopNext');
    next.append(icon(won?'arrow':'retry'))
   }
   body().append(optsRow('Menu principale','exit',()=>leaveCoop(true),'coopHome'));
   return
  }
  panel('result',won?'Livello superato':'Partita terminata');
  const box=section('Punteggio');box.append(el('span','metricBig',String(data.score??game.score??0)));
  body().append(el('p','sceneNote',(data.kills??game.kills??0)+' zombie eliminati'));
  const completed=(data.level??game.level??1);
  if(won&&data.stars&&window.UTCampaign)body().append(window.UTCampaign.summary(data,el));
  // The result says where the journey goes next, so it never reads as a replay.
  const nextStop=window.UTStages?.get(completed+1);
  if(won&&nextStop&&game.mode==='arcade')body().append(el('p','coopSignal','Prossima tappa · '+nextStop.title),el('p','sceneNote',nextStop.goal));
  const tip=won&&completed<totals.length&&game.mode==='arcade'?reminder(completed+1):'';
  if(tip){const line=el('p','sceneNote',tip);line.id='resultTip';body().append(line)}
  if(won&&completed>=totals.length)body().append(el('p','sceneNote','Hai sconfitto Idramo e Saliveriscia. Quattro mondi completati!'));
  if(won&&completed===9)body().append(el('p','sceneNote','Mondo 4 sbloccato · Parlamento'));
  if(won&&completed<totals.length&&game.mode==='arcade'){
   body().append(optsRow('Rigioca il livello','retry',()=>cb.retry?.()));
   footer('Livello successivo',()=>{if(screen==='result')cb.next?.()},'nextBtn').append(icon('arrow'))
  }else{footer('Riprova',()=>cb.retry?.(),'retryBtn').append(icon('retry'))}
  body().append(optsRow('Menu principale','exit',exitToMenu))
 }
 function back(){
  if(document.body.dataset.story){cb.skipStory?.();return true}
  if(screen==='confirmExit'){openPause();return true}
  if(screen==='heroOffer'){closeOffer();return true}
  if(screen==='coop'){leaveCoop(true);return true}
  if(screen==='coopJoin'||screen==='coopSetup'){openCoop(onlineRoom);return true}
  if(screen==='coopLink'||screen==='coopClosed'||screen==='coopResult'){leaveCoop();return true}
  if(game.mode==='coop'&&(screen==='loading'||screen==='interlude')){leaveCoop();return true}
  if(screen==='boot'||screen==='loading'||screen==='interlude')return true;
  if(screen==='play'){
   if(armed)closeArms();else pause();return true
  }
  if(screen==='pause'){resume();return true}
  if(screen==='store'){if(storeFrom==='hud')resume();else if(storeFrom==='home')openMenu();else openPause();return true}
  if(screen==='privacy'||screen==='touchLayout'||screen==='save'||screen==='diagnostics'||screen==='controls'){settingsPanel(settingsFrom);return true}
  if(screen==='settings'){if(settingsFrom==='pause')openPause();else openMenu();return true}
  if(screen==='result'){exitToMenu();return true}
  if(screen==='upgrades'||screen==='wardrobe'){if((screen==='upgrades'?upgradeFrom:wardrobeFrom)==='heroes')heroPanel();else openMenu();return true}
  if(screen==='archive')cb.playRadio?.(0);
  if(screen==='setup'||screen==='heroes'||screen==='openSetup'||screen==='archive'){openMenu();return true}
  return false
 }
 // Con un'altra lingua il nodo mostra la traduzione: si confronta il testo sorgente.
 function textIf(id,value){const n=$(id),s=String(value);if((window.UTLang?.source(n)??n.textContent)!==s)n.textContent=s}
 function coach(text){const n=$('coach');n.hidden=!text;if(text)n.textContent=text}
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
  if(swordReady()&&!medical&&kind!=='lek')return;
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
 function swordHUD(sword,flaming,seconds){
  const hud=$('hud'),action=$('fire');
  if((hud.dataset.sword==='1')!==sword){
   hud.dataset.sword=sword?'1':'0';
   textIf('fireLabel',sword?'Attacca':'Fuoco');
   if(sword)textIf('waveTag','ONDA · '+waveRange);
   delete action.dataset.strike;
   $('slashOrder').hidden=$('swordCharge').hidden=!sword;
   $('ammoIcon').hidden=$('ammoValue').hidden=sword;
   $('pickupMessage').hidden=true
  }
  if(hud.dataset.flame!==(flaming?'1':'0'))hud.dataset.flame=flaming?'1':'0';
  // Preview the next strike as soon as recovery begins. Holding Attacca
  // can skip every idle frame between two consecutive HUD updates.
  // The Samurai's combo is moves 12-15 and has no shock wave.
  const samurai=sword&&game.swordStyle===1,raw=Number.isInteger(game.slash)?game.slash:strikeCount-1;
  const strike=samurai?raw>=12&&raw<12+strikeCount?raw-12:strikeCount-1:raw;
  const swinging=game.slashProgress>=0&&game.slashProgress<.72;
  const index=sword?String(swinging?strike:(strike+1)%strikeCount):'';
  window.UTWaveHUD?.update(samurai?'':index,!game.down&&game.hp>0);
  if(action.dataset.strike!==index){
   action.dataset.strike=index;
   const wave=!samurai&&index===String(strikeCount-1),name=wave?'wave':sword?'sword':'aim',symbol=$('attackIcon');
   if(symbol.dataset.icon!==name){symbol.dataset.icon=name;makeIcon(symbol)}
   $('waveTag').hidden=!wave;
   action.setAttribute('aria-label',wave?'Attacca con onda d’urto fino a '+waveRange:sword?'Attacca con la spada':'Fuoco e mira')
  }
  if(!sword)return;
  const countdown=flaming?seconds:game.overdriveIn??60;
  textIf('swordTimeLabel',flaming?'Fuoco per':'Fuoco fra');
  textIf('swordTimer',Math.ceil(Math.max(0,countdown))+' s')
 }
 // Samurai buttons (Parata, Scatto): only with the sword and sword-moves.js.
 // The dash track refills over the 1.6 s cooldown; #fire shows the Iaido charge.
 const KUNAI_COOL=window.UTSwordMoves?.KUNAI_COOLDOWN||4,FURY_TIME=window.UTSwordMoves?.FURY_SECONDS||8;
 function setVar(node,name,v){if(node?.style?.setProperty&&node.style.getPropertyValue?.(name)!==v)node.style.setProperty(name,v)}
 function samuraiHUD(sword){
  const show=sword&&!!window.UTSwordMoves;
  // The Samurai dashes and runs through with the stick and the attack button
  // (third stroke of the combo): no SCATTO and INFILZA on the screen.
  const samurai=game.swordStyle===1,step=show&&!samurai;
  if($('parryBtn').hidden===show)$('parryBtn').hidden=!show;
  if($('dashBtn').hidden===step)$('dashBtn').hidden=!step;
  const action=$('fire'),charge=show&&game.swordCharge>=0?limit(game.swordCharge,0,1):-1;
  action.classList.toggle('charging',charge>=0);
  if(charge>=0){const v=charge.toFixed(2);if(action.style.getPropertyValue?.('--charge')!==v)action.style.setProperty?.('--charge',v)}
  action.classList.toggle('chargeFull',charge>=1);
  action.classList.toggle('counterReady',show&&!!game.counterReady);
  const tier=show?limit(Math.trunc(Number(game.swordTier)||0),0,3):0,kunai=$('kunaiBtn'),fury=$('furyBtn'),throws=tier>=1&&!samurai;
  if(kunai.hidden===throws)kunai.hidden=!throws;
  const spec=show?null:window.UTAbilities?.LIST[Math.trunc(Number(game.ability)||0)]||null,none=tier<3&&!spec;
  if(fury.hidden!==none)fury.hidden=none;
  skillHUD(fury,spec);
  if(!show)return;
  if(tier>=1){
   textIf('kunaiLabel','LAME');
   const kc=Math.max(0,Number(game.kunaiCooldown)||0),ks='scaleX('+limit(1-kc/KUNAI_COOL,0,1).toFixed(3)+')',kb=$('kunaiBar');
   if(kb.style.transform!==ks)kb.style.transform=ks;
   kunai.classList.toggle('cooling',kc>0);kunai.setAttribute('aria-disabled',String(kc>0))
  }
  if(tier>=3){
   const left=Math.max(0,Number(game.furyLeft)||0),lock=Math.max(0,Number(game.furyLock)||0),gauge=limit(Number(game.furyGauge)||0,0,1);
   const active=left>0||game.fury===true,ready=!active&&lock<=0&&gauge>=1;
   setVar($('furyRing'),'--fill',(active?limit(left/FURY_TIME,0,1):lock>0?0:gauge).toFixed(3));
   fury.classList.toggle('ready',ready);fury.classList.toggle('active',active);fury.classList.toggle('locked',!active&&lock>0);
   textIf('furyLabel',active?Math.ceil(left)+' s':lock>0?Math.ceil(lock)+' s':samurai?'TEMPESTA':'FURIA');
   fury.setAttribute('aria-disabled',String(!ready))
  }
  const cool=Math.max(0,Number(game.dashCooldown)||0),dash=$('dashBtn');
  const s='scaleX('+limit(1-cool/1.6,0,1).toFixed(3)+')',bar=$('dashBar');
  if(bar.style.transform!==s)bar.style.transform=s;
  dash.classList.toggle('cooling',cool>0);dash.setAttribute('aria-disabled',String(cool>0))
 }
 // Edo, Salo, Aaron: lo stesso pulsante della furia con nome, icona e ricarica dell'abilità.
 let skillShown='';
 function skillHUD(button,spec){
  const id=spec?spec.id:'';
  if(id!==skillShown){
   skillShown=id;const icon=button.querySelector?.('i');
   if(icon){icon.dataset.icon=spec?spec.icon:'fury';makeIcon(icon)}
   button.classList.toggle('skill',!!spec);
   button.setAttribute('aria-label',spec?spec.name+'. '+spec.hint:'Furia dell\'Aquila')
  }
  if(!spec)return;
  const left=Math.max(0,Number(game.furyLeft)||0),gauge=limit(Number(game.furyGauge)||0,0,1),active=left>0,ready=!active&&gauge>=1;
  setVar($('furyRing'),'--fill',(active?limit(left/spec.seconds,0,1):gauge).toFixed(3));
  button.classList.toggle('ready',ready);button.classList.toggle('active',active);button.classList.toggle('locked',!active&&!ready);
  textIf('furyLabel',active?Math.ceil(left)+' s':ready?spec.label:Math.ceil((1-gauge)*spec.cooldown)+' s');
  button.setAttribute('aria-disabled',String(!ready))
 }
 // Power-up chips under the health bar (≤ 10 Hz, nodes reused): icon, time ring --t, seconds.
 function powerHUD(now){
  const list=Array.isArray(game.powers)?game.powers:[],hud=$('powerHUD'),on=list.length>0;
  if(hud.hidden===on)hud.hidden=!on;
  if(!on||now-powerAt<100)return;
  powerAt=now;
  for(let i=0;i<5;i++){
   const chip=$('powerChip'+i),p=list[i];
   if(!p){if(!chip.hidden)chip.hidden=true;continue}
   if(chip.hidden)chip.hidden=false;
   const ic=chip.firstElementChild,kind=String(p.kind);
   if(ic&&ic.dataset.icon!==p.icon){ic.dataset.icon=p.icon;makeIcon(ic)}
   if(chip.dataset.kind!==kind){chip.dataset.kind=kind;setVar(chip,'--c',p.color||'#ffd36a');chip.setAttribute('aria-label',p.name||'')}
   const sec=Math.max(0,Number(p.seconds)||0),base=Number(p.base)||sec||1;
   setVar(chip,'--t',limit(sec/base,0,1).toFixed(2));
   const txt=chip.lastElementChild,s=String(Math.ceil(sec));if(txt&&txt.textContent!==s)txt.textContent=s
  }
 }
 // «Super velocità! 12 s» on pickup (main.js cue 'power').
 function powerBanner(p){
  if(!p||screen!=='play')return;
  const n=$('powerBanner'),ic=$('powerBannerIcon');
  if(p.icon&&ic.dataset.icon!==p.icon){ic.dataset.icon=p.icon;makeIcon(ic)}
  setVar(n,'--c',p.color||'#ffd36a');
  textIf('powerBannerText',p.text||((p.name||'Power-up')+'!'+(p.seconds>0?' '+Math.round(p.seconds)+' s':'')));
  n.hidden=false;pulse(n,[{transform:'scale(1.18)',opacity:.3},{transform:'scale(1)',opacity:1}],240);
  clearTimeout(powerBannerTimer);powerBannerTimer=setTimeout(()=>{powerBannerTimer=0;n.hidden=true},1900)
 }
 // Link quality from main.js: 'ok', 'slow' (late packets) or 'lost' (resume window).
 function netHUD(){
  const state=game.mode==='coop'?game.netState||'ok':'ok',pill=$('netStatus');
  if(pill.hidden!==(state==='ok'))pill.hidden=state==='ok';
  if(state!=='ok'){pill.dataset.state=state;textIf('netText',state==='lost'?'Connessione persa':'Rete lenta')}
 }
 function setOpenWorld(open,source){
  mapView.open=open||null;mapView.source=open?source||null:null;mapView.at=0;
  if(!open){$('openMap').hidden=true;$('openMission').hidden=$('twinPower').hidden=$('waveBanner').hidden=$('nearestCue').hidden=true}
  $('hud').classList.toggle('openWorld',!!open)
 }
 // Circular minimap, forward always up: the pre-rendered city is rotated
 // about the centre by yaw+π (map x = world x, map y = world z).
 // A seal off the map edge sticks to the rim, smaller, as a direction hint.
 function drawSeal(g,seal,p,c,k,R){
  const dx=seal.x-p.x,dz=seal.z-p.z,far=dx*dx+dz*dz>R*R*.81,f=far?R*.9/Math.hypot(dx,dz):1;
  g.fillStyle=seal.on?'#ffd36a':'#d9a640';g.strokeStyle='#2b1d05';g.lineWidth=1.5;
  g.beginPath();g.arc(c+dx*f*k,c+dz*f*k,far?3.5:5,0,Math.PI*2);g.fill();g.stroke()
 }
 // 2.0: house doors as short dashes along the wall, active power-ups as coloured dots (≤ 80 m).
 function drawHouses(g,open,p,c,k,R){
  const houses=open.houses,R2=R*R;
  if(Array.isArray(houses)&&houses.length){
   g.strokeStyle='#f2d9a0';g.lineWidth=2;g.beginPath();
   for(let i=0;i<houses.length;i++){
    const d=houses[i].door;if(!d)continue;
    const dx=d.x-p.x,dz=d.z-p.z;if(dx*dx+dz*dz>R2)continue;
    const hx=-d.nz*1.3,hz=d.nx*1.3;
    g.moveTo(c+(dx-hx)*k,c+(dz-hz)*k);g.lineTo(c+(dx+hx)*k,c+(dz+hz)*k)
   }
   g.stroke()
  }
  const flat=open.powerList?.(),sites=open.powerSites,cat=window.UTPowerUps?.catalog;
  if(!flat||!sites||!cat)return;
  for(let i=0;i+1<flat.length;i+=2){
   const s=sites[flat[i]],c2=cat[flat[i+1]];if(!s||!c2)continue;
   const dx=s.x-p.x,dz=s.z-p.z;if(dx*dx+dz*dz>R2)continue;
   g.fillStyle=c2.color;g.beginPath();g.arc(c+dx*k,c+dz*k,3,0,Math.PI*2);g.fill()
  }
 }
 function drawMinimap(){
  const view=mapView,src=view.source,canvas=$('minimap');
  if(!view.open?.minimap||!src||!canvas.getContext)return;
  if(!view.ctx)view.ctx=canvas.getContext('2d');
  const g=view.ctx;if(!g)return;
  const w=canvas.width,c=w/2,k=view.scale,p=src.player,R=c/k;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,w);
  g.save();g.beginPath();g.arc(c,c,c-1,0,Math.PI*2);g.clip();
  g.fillStyle='#1b1d21';g.fillRect(0,0,w,w);
  g.translate(c,c);g.rotate(src.yaw()+Math.PI);g.translate(-c,-c);
  view.open.minimap.draw(g,p.x,p.z,k);
  const m=game.open?.mission;
  if(m&&m.phase!=='done'){drawSeal(g,m.a,p,c,k,R);drawSeal(g,m.b,p,c,k,R)}
  drawHouses(g,view.open,p,c,k,Math.min(R,80));
  g.fillStyle='#e0473c';
  const list=src.actors();
  for(let i=0;i<list.length;i++){
   const e=list[i],dx=e.x-p.x,dz=e.z-p.z;
   if(dx*dx+dz*dz<R*R)g.fillRect(c+dx*k-1.5,c+dz*k-1.5,3,3)
  }
  const mate=src.partner();
  if(mate){
   let dx=mate.x-p.x,dz=mate.z-p.z;const d=Math.hypot(dx,dz);
   if(d>R*.9){dx*=R*.9/d;dz*=R*.9/d}
   g.fillStyle='#57b8ff';g.beginPath();g.arc(c+dx*k,c+dz*k,4,0,Math.PI*2);g.fill()
  }
  g.restore();
  g.fillStyle='#fff3dc';g.strokeStyle='#0b0c0e';g.lineWidth=1.5;
  g.beginPath();g.moveTo(c,c-7);g.lineTo(c+5,c+5);g.lineTo(c,c+2.5);g.lineTo(c-5,c+5);g.closePath();g.fill();g.stroke();
  g.strokeStyle='#ffffff55';g.lineWidth=2;g.beginPath();g.arc(c,c,c-1,0,Math.PI*2);g.stroke()
 }
 // HUD of the open world (docs §7): wave clock, mission, Twin Power,
 // nearest zombie and the minimap. Every node already exists in index.html.
 function openHUD(now){
  const o=game.open,on=!!o&&!!mapView.open;
  if($('openMap').hidden===on)$('openMap').hidden=!on;
  if(!on){$('openMission').hidden=$('twinPower').hidden=$('waveBanner').hidden=$('nearestCue').hidden=true;return}
  textIf('mapZone',game.zoneName||'');
  if(now-mapView.at>=160){mapView.at=now;drawMinimap()}
  // During the Twin Power the timer replaces the seal route.
  const m=o.mission,seek=!!m&&m.phase!=='done'&&!!game.destination&&!(o.power>0);
  $('openMission').hidden=!seek;
  if(seek){
   textIf('missionLabel',game.objective||'Sigilli gemelli');
   const d=Number.isFinite(game.sealDistance)?Math.round(game.sealDistance)+' m':'';
   const mate=m.solo?(m.timer>0?'Entro '+Math.ceil(m.timer)+' s':''):(game.guest?m.a.on:m.b.on)?'Compagno sul sigillo':'Compagno in arrivo';
   textIf('missionInfo',[d,mate].filter(Boolean).join(' · '));
   const bar=$('sealBar'),sc='scaleX('+limit(m.hold,0,1).toFixed(3)+')';if(bar.style.transform!==sc)bar.style.transform=sc;
   const arrow=$('missionArrow'),r=Number.isFinite(game.exitBearing)?'rotate('+Math.round(game.exitBearing*180/Math.PI)+'deg)':'';
   if(arrow.style.transform!==r)arrow.style.transform=r
  }
  const power=Number(o.power)||0;
  $('twinPower').hidden=!(power>0);
  if(power>0){textIf('twinText','POTERE GEMELLO · '+Math.ceil(power)+' s');const b=$('twinBar'),sc='scaleX('+limit(power/POWER,0,1).toFixed(3)+')';if(b.style.transform!==sc)b.style.transform=sc}
  const pause=Number(o.intermission)||0;
  $('waveBanner').hidden=!(pause>0);
  if(pause>0){textIf('waveTitle','Ondata '+o.wave+' superata');textIf('waveCountdown','Prossima tra '+Math.ceil(pause)+' s')}
  const near=o.nearest,cue=$('nearestCue'),show=!!near&&pause<=0&&Number.isFinite(game.nearestBearing);
  if(cue.hidden===show)cue.hidden=!show;
  if(show){
   textIf('nearestText',near.distance+' m');
   const r='rotate('+Math.round(game.nearestBearing*180/Math.PI)+'deg)',a=$('nearestArrow');if(a.style.transform!==r)a.style.transform=r
  }
 }
 function updateHUD(state){
  game=Object.assign(game,state);
  if(screen!=='play')return;
  coopHUD();netHUD();
  const bossMeter=$('bossMeter'),bossActive=game.bossHp>0&&game.bossMaxHp>0;
  if(bossActive&&bossMeter.hidden){
   // Do not carry a previous objective over the arrival animation.
   clearTimeout(bannerTimer);bannerTimer=0;bannerQueue.length=0;$('banner').hidden=true;
  }
  const rival=$('rivalMeter'),duel=bossActive&&game.rivalHp>0&&game.rivalMaxHp>0;
  bossMeter.hidden=!bossActive;rival.hidden=!duel;
  bossMeter.classList.toggle('duel',duel);
  if(duel){
   const hp=Math.ceil(game.rivalHp),max=game.rivalMaxHp;
   if(rival.getAttribute('aria-valuenow')!==String(hp)||rival.getAttribute('aria-valuemax')!==String(max)){
    rival.setAttribute('aria-valuenow',String(hp));rival.setAttribute('aria-valuemax',String(max));
    $('rivalBar').style.transform='scaleX('+limit(hp/max,0,1)+')';
    textIf('rivalValue',hp+' / '+max);
   }
   textIf('rivalName',game.rivalName);
   textIf('duelGold',game.bossName);textIf('duelSilver',game.rivalName);
   textIf('rivalPhase',game.rivalFalling?'IN ARRIVO':game.rivalCharging&&!game.rivalNote?'CARICA':game.rivalNote||'');
   rival.classList.toggle('charging',game.rivalCharging);
  }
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
   textIf('bossPhase',game.bossFalling?'IN ARRIVO':game.bossCharging&&!game.bossNote?'CARICA':game.bossNote||(game.bossPhase===2?'FASE II':''));
   bossMeter.classList.toggle('open',/SCOPERTO/.test(game.bossNote||''));bossMeter.classList.toggle('immune',/IMMUNE/.test(game.bossNote||''));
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
  const energy=Math.round(limit((game.stamina??6)/6,0,1)*100),track=$('staminaTrack');
  if(track.dataset.energy!==String(energy)){
   track.dataset.energy=String(energy);
   track.setAttribute('aria-valuenow',String(energy));
   track.classList.toggle('spent',energy===0);
   $('staminaBar').style.backgroundColor='hsl('+Math.max(0,Math.round((energy-8)*1.57))+'deg 77% 63%)';
   fill('staminaBar',energy/100)
  }
  fill('rollBar',1-(game.rollCooldown||0)/1.15);
  $('rollBtn').classList.toggle('cooling',game.rollCooldown>0);
  $('rollBtn').setAttribute('aria-disabled',String(game.rollCooldown>0));
  $('reloadBar').parentElement.hidden=!game.reloading;
  if(game.reloading)fill('reloadBar',game.reloadProgress||0);
  $('reloadBtn').classList.toggle('dim',!canReload);
  const shots=game.mode==='coop'?0:Number(game.adrenaline)||0;$('adrenalineBtn').hidden=shots<=0;
  if(shots>0)textIf('adrenalineText','Adrenalina ('+shots+')');
  const od=Number(game.overdrive)||0,odNode=$('overdrive'),sword=swordReady();
  const flaming=sword&&(game.flaming===true||od>0);
  swordHUD(sword,flaming,od);samuraiHUD(sword);powerHUD(Date.now());
  odNode.hidden=!(od>0||flaming);
  if(!odNode.hidden){
   textIf('overdriveText',flaming?'SPADA INFUOCATA · '+od.toFixed(1).replace('.',',')+' s':'LANCIAGRANATE  '+od.toFixed(1)+' / 15.0 s');
   fill('overdriveBar',od/15)
  }
  // AK-47 unlocks per stage after 5 pistol kills in the current level.
  const tracker=$('akTracker');tracker.hidden=sword||game.akUnlocked!==false||(game.weapons||[]).includes('ak');
  if(!tracker.hidden)textIf('akTracker','AK-47: '+Math.min(5,Number(game.akKills)||0)+'/5 kill pistola');
  document.body.classList.toggle('slowmo',(Number(game.bulletTime)||0)>0);
  textIf('weaponName',gunNames[game.weapon]||'Pistola');
  const ammoRead=$('weaponName').parentElement,special=String(game.weapon==='shotgun');
  if(ammoRead.dataset.special!==special)ammoRead.dataset.special=special;
  if(armed)renderWeaponOptions();
  textIf('roomText',game.room||datasets[game.world]?.[0]||'Training');
  const zone=game.zoneName||game.room||'';
  const open=game.open;
  if(open)openHUD(Date.now());else if(!$('openMap').hidden)openHUD(0);
  textIf('levelTag',open?'Mondo aperto  /  Ondata '+(open.wave||1)+'/'+OPEN_WAVES:game.mode==='training'?(game.targetsOn?'Training  /  Bersagli colpiti '+(game.targetHits||0):'Training'):'Liv. '+(game.level||1)+'  /  '+zone+(game.wave?'  /  Ondata '+game.wave:''));
  const score=$('hudScore');score.hidden=game.mode!=='arcade';if(!score.hidden)textIf('hudScore',(game.score||0)+' pt');
  // The elevator signal applies to both clients. Keep the route visible
  // for the player who still has to enter the cabin.
  const waiting=game.mode==='coop'&&game.waitingMate&&!game.crossing;
  const tasking=!!game.tasking&&!waiting&&!bossActive&&!game.crossing;
  const guiding=tasking||game.exitRequired||game.crossing||bossActive||waiting;
  const locked=game.mode!=='training'&&game.sectorHalf&&game.kills<game.sectorHalf;
  const pausing=open&&open.intermission>0;
  textIf('countLabel',pausing?'Prossima ondata':open&&!bossActive?'Rimasti nell’ondata':waiting?'Attendi il compagno':tasking?game.objective:game.exitRequired?'Raggiungi l’uscita':game.crossing?'Obiettivo':duel?'Sconfiggi entrambi':bossActive?'Sconfiggi il boss':game.mode==='training'?'In scena':'Zombie da eliminare');
  textIf('countValue',pausing?Math.ceil(open.intermission)+' s':open&&!bossActive?(open.waveLeft??0):waiting?'':game.exitRequired?(Number.isFinite(game.exitDistance)?Math.ceil(game.exitDistance)+' m':''):tasking||bossActive?'':locked?game.sectorHalf-game.kills:game.remaining??0);
  const arrow=$('exitArrow'),floor=$('exitFloor');
  $('countIcon').hidden=!!guiding;
  // In the city the seal route has its own indicator (#openMission).
  arrow.hidden=!guiding||!!open&&!bossActive||!!waiting||!Number.isFinite(game.exitBearing)||(game.crossing&&game.destination===null);
  if(!arrow.hidden){
   const rotation='rotate('+Math.round(game.exitBearing*180/Math.PI)+'deg)';
   if(arrow.style.transform!==rotation)arrow.style.transform=rotation
  }
  if('exitRequired' in state && !('exitFloorHint' in state))game.exitFloorHint='';
  // One goal at a time: mission first, with the zombies still due underneath.
  const due=locked?game.sectorHalf-game.kills:game.remaining||0;
  const hint=waiting?'':game.crossing?game.objective:tasking?(due?'Zombie da eliminare: '+due:''):
   game.exitRequired&&game.objective?game.objective:game.exitRequired&&['Sali','Scendi'].includes(game.exitFloorHint)?game.exitFloorHint:'';
  floor.hidden=!hint;
  if(hint)textIf('exitFloor',hint);
  const side=game.toast>0?'Brindisi di Rakia · '+Math.ceil(game.toast)+' s':game.sideNote&&!bossActive&&!open?game.sideNote:'';
  $('sideNote').hidden=!side;if(side)textIf('sideNote',side)
 }
 function equip(id){
  if(swordReady()||id==='sword'||game.mode==='coop'&&$('armsBtn').hidden)return;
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
  if(swordReady()||game.mode==='coop'&&$('armsBtn').hidden)return;
  if(armed){closeArms();return}
  clearInput();armed=true;$('armsBtn').setAttribute('aria-expanded','true');$('weaponPanel').hidden=false;renderWeaponOptions()
 }
 const startRoll=()=>{if(screen==='play'&&!bulletCam&&!armed&&!(game.mode==='coop'&&game.down))input.roll=true};
 const reloadGun=()=>{if(swordReady()||game.mode==='coop'&&game.down)return;closeArms();cb.reload?.()};
 const takeAdrenaline=()=>{if(game.mode==='coop')return;closeArms();cb.adrenaline?.()};
 // Next or previous gun among those in hand; the launcher comes only from its timer.
 function cycleGun(way){
  if(swordReady()||game.overdrive>0&&game.weapon==='launcher')return;
  const own=gunOrder.filter(id=>id!=='launcher'&&(game.weapons||[]).includes(id));if(own.length<2)return;
  equip(own[(Math.max(0,own.indexOf(game.weapon))+way+own.length)%own.length])
 }
 // Parata / Scatto (touch buttons and V/Q): same guards as the roll.
 function swordAction(kind){
  if(screen!=='play'||bulletCam||game.mode==='coop'&&game.down)return false;
  if(!swordReady()){if(kind!=='fury'||!game.ability)return false;input.fury=true;return true}
  const tier=Math.trunc(Number(game.swordTier)||0);
  if(kind==='parry')input.parry=true;else if(kind==='dash')input.dash=true;
  else if(kind==='kunai'){if(tier<1)return false;input.kunai=true}
  else if(kind==='fury'){if(tier<3)return false;input.fury=true}
  else return false;
  return true
 }
 function bindControls(){
  function dragControl(node,state,start,move,stop){
   node.addEventListener('pointerdown',e=>{
    if(screen!=='play'||bulletCam||game.mode==='coop'&&game.down||state.id!==null||(e.pointerType==='mouse'&&e.button!==0))return;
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
  // Keep quick taps even if touch down and up both fall between simulation ticks.
  const touchAttack=()=>{if(swordReady())input.swordTap=true;movement()};
  dragControl($('fire'),fireTouch,touchAttack,addLook,movement);
  dragControl($('rollBtn'),rollTouch,startRoll,()=>{},null);
  $('rollBtn').addEventListener('click',e=>{if(e.detail===0)startRoll()});
  // Parata / Scatto: press edges like ROTOLA; a keyboard click (detail 0) also works.
  for(const [id,state,kind] of [['parryBtn',parryTouch,'parry'],['dashBtn',dashTouch,'dash'],['kunaiBtn',kunaiTouch,'kunai'],['furyBtn',furyTouch,'fury']]){
   dragControl($(id),state,()=>{if(!armed)swordAction(kind)},()=>{},null);
   $(id).addEventListener('click',e=>{if(e.detail===0)swordAction(kind)})
  }
  const moveCodes=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'];
  window.addEventListener('keydown',e=>{
   if(e.key==='Escape'){if(!e.repeat&&back())e.preventDefault();return}
   if(screen!=='play'||bulletCam||game.mode==='coop'&&game.down||e.ctrlKey||e.altKey||e.metaKey)return;
   if(moveCodes.includes(e.code)){
    keys.add(e.code);movement();e.preventDefault()
   }else if(e.code==='Space'){if(!fireKey&&swordReady())input.swordTap=true;fireKey=true;movement();e.preventDefault()}
   else if(/^Digit[0-9]$/.test(e.code)){if(!e.repeat){const n=Number(e.code[5]);equip(gunOrder[(n+9)%10])}e.preventDefault()}
   else if(e.code==='KeyC'&&!e.repeat){startRoll();e.preventDefault()}
   else if(e.code==='KeyR'&&!e.repeat&&!swordReady()){cb.reload?.();e.preventDefault()}
   else if(e.code==='KeyB'&&!e.repeat){openStore();e.preventDefault()}
   else if(e.code==='KeyF'&&game.mode!=='coop'&&!e.repeat){cb.adrenaline?.();e.preventDefault()}
   // With the sword: V parries, Q dashes (Q opens the arms panel otherwise).
   else if(e.code==='KeyV'&&!e.repeat){swordAction('parry');e.preventDefault()}
   else if(e.code==='KeyQ'&&!e.repeat){if(swordReady())swordAction('dash');else openArms();e.preventDefault()}
   // 2.0: E throws the blade fan (tier ≥ 1), G starts the fury (tier 3).
   else if(e.code==='KeyE'&&!e.repeat){swordAction('kunai');e.preventDefault()}
   else if(e.code==='KeyG'&&!e.repeat){swordAction('fury');e.preventDefault()}
  });
  window.addEventListener('keyup',e=>{
   if(moveCodes.includes(e.code)){keys.delete(e.code);movement()}
   else if(e.code==='Space'){fireKey=false;movement()}
  });
  window.addEventListener('blur',()=>{clearInput();if(screen==='play')pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();if(screen==='play')pause()}});
  $('hud').addEventListener('contextmenu',e=>e.preventDefault());
  $('backBtn').onclick=back;$('pauseBtn').onclick=pause;$('armsBtn').onclick=openArms;$('closeArms').onclick=closeArms;
  $('storeBtn').onclick=openStore;$('reloadBtn').onclick=reloadGun;
  $('adrenalineBtn').onclick=takeAdrenaline;
  // The home entry is the campaign; only the open-world menu opens on its tab.
  $('homeCoop').onclick=()=>{coopKind='levels';openCoop()};
  $('cancelCoopLoad').onclick=$('cancelCoopInterlude').onclick=()=>{
   if(game.mode==='coop'&&(screen==='loading'||screen==='interlude'))leaveCoop();
  };
  $('homeContinue').onclick=continueCampaign;
  $('homeOpenWorld').onclick=()=>{if(screen==='home')openWorldSetup()};
  $('homeTraining').onclick=()=>enterSetup('training');$('homeArcade').onclick=()=>enterSetup('arcade');
  $('homeHeroes').onclick=heroPanel;$('homeStore').onclick=()=>storePanel('home');
  $('homeUpgrades').onclick=()=>{if(screen==='home')upgradesPanel(selectedHero()?.id,'home')};
  $('homeWardrobe').onclick=()=>{if(screen==='home')wardrobePanel(selectedHero()?.id,'home')};
  $('homeUpgrades').hidden=!window.UTUpgrades;$('homeWardrobe').hidden=!window.UTWardrobe;
  $('homeSettings').onclick=()=>settingsPanel('home');
  $('homeArchive').hidden=!window.UTDossier;$('homeArchive').onclick=()=>{if(screen==='home')archivePanel()};
  $('homeMore').onclick=()=>{try{localStorage.setItem('turno.menu','tutto')}catch(_){}homeMenu();$('homeOpenWorld').focus?.()};
 }
 function init(callbacks){cb=callbacks||{};if(!persistControls){bindControls();persistControls=true}renderHeroes();syncSettings();setScreen('boot')}
 function setProgress(value){
  const n=Number(value);if(!Number.isFinite(n))return;
  maxLevel=limit(Math.floor(n),1,totals.length);campaignLabel();
  if(screen==='setup'&&setupMode==='arcade')setupPanel()
 }
 const pad={state:padState,move:movement,neutral(){padNeutral();movement()},free:()=>!bulletCam&&!(game.mode==='coop'&&game.down),blade:swordReady,
  roll:startRoll,reload:reloadGun,store:openStore,adrenaline:takeAdrenaline,cycle:cycleGun};
 window.ArcUI={init,banner,setTour,coach,pad,back,notice,swordAction,powerBanner,upgradesPanel,wardrobePanel,setOpenWorld,openWorldSetup,setAutoQuality,openCoop,coopStatus,setCoopProgress,setProgress,setHeroes,input,resetInput:clearInput,setBulletCam,setFilm,updateHUD,feedback,lens,finish,openPause,confirmPause,openMenu,fadeBoot,revealMenu,showInterlude,showLoading,showGame,back,notice,banner,openStore,
  get settings(){return copy(config)},get screen(){return screen}}
})();
