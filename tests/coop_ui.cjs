/* Exercise the real room UI without starting a server or requiring Android. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=name=>fs.readFileSync(path.resolve(__dirname,'../build_apk/assets',name),'utf8');
const html=load('index.html');
assert(html.includes('id="reviveLabel">offrendo RAKI</strong>'));
const order=['coop-link','coop-replica','coop-game','main'].map(n=>html.indexOf('src="'+n+'.js"'));
assert(order.every((x,i)=>x>=0&&(!i||x>order[i-1])));
// 1.9.0: the city before worlds.js, the samurai moves after the sword pose,
// the wave rules before combat.js (docs/OPEN_WORLD.md §1).
// 2.0.0: upgrades and wardrobe after the enemy rigs, the power-ups after the wave rules (docs/V2_0.md §7).
for(const chain of [['sword-pose','sword-moves','skanderbeg'],['openworld','stages','satire-props','worlds'],['stages','campaign'],['ow-waves','combat','coop-replica'],
 ['enemy-rigs','upgrades','wardrobe','sword-pose'],['ow-waves','powerups','combat']]){
 const at=chain.map(n=>html.indexOf('src="'+n+'.js"'));
 assert(at.every((x,i)=>x>=0&&(!i||x>at[i-1])),'ordine degli script: '+chain.join(' < '));
}
class Element extends EventTarget{
 constructor(id){
  super();this.id=id;this.children=[];this.attrs={};this.dataset={};this.style={};
  this.hidden=id==='mateMeter'||id==='homeCoop';this.value=this.textContent='';this.parentElement={dataset:{}};
  const classes=new Set();classes.toggle=(key,on)=>on?classes.add(key):classes.delete(key);
  this.classList=classes;
 }
 replaceChildren(...items){this.children=items}
 append(...items){this.children.push(...items)}
 prepend(...items){this.children.unshift(...items)}
 focus(){this.focused=true}
 setAttribute(name,value){this.attrs[name]=String(value)}
 getAttribute(name){return this.attrs[name]}
 removeAttribute(name){delete this.attrs[name]}
 find(id){
  if(this.id===id)return this;
  for(const node of this.children){const found=node.find?.(id);if(found)return found}
 }
 click(){this.onclick?.();this.dispatchEvent(new Event('click'))}
}
function start(lan,online=false,heroes={},globals={}){
 const document=new EventTarget(),body=document.body=new Element('body');
 for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))body.append(new Element(id));
 const $=document.getElementById=id=>body.find(id);
 document.createElement=()=>new Element();
 document.querySelectorAll=()=>[];
 const stages={};vm.runInNewContext(load('stages.js'),{window:stages});
 const window=Object.assign(new EventTarget(),{UTStages:stages.UTStages,ArcEconomy:{format:String},matchMedia:()=>({matches:false})},globals);
 if(lan)window.TurnoLAN={};
 window.UTRelay={available:()=>online};
 const events=[];
 vm.runInNewContext(load('ui.js'),{window,document,localStorage:{getItem:()=>null},clearTimeout,setTimeout});
 const ui=window.ArcUI;
 ui.init({coopHostOnline:level=>events.push(['host-online',level]),coopJoinOnline:code=>events.push(['online',code]),
  coopHost:level=>events.push(['host',level]),coopNext:()=>events.push('next'),coopJoin:(ip,code)=>events.push([ip,code]),
  coopLeave(){events.push('leave');ui.openMenu()},pause:()=>events.push('pause'),resume:()=>events.push('resume'),
  equip:id=>events.push(['equip',id]),adrenaline:()=>events.push('adrenaline'),reload:()=>events.push('reload'),...heroes});
 ui.openMenu();
 const key=(code,type='keydown')=>window.dispatchEvent(Object.assign(new Event(type),{code}));
 return {$,ui,events,key,eco:window.ArcEconomy,bridge:window.TurnoLAN,win:window}
}
for(const online of [true,false]){
 const {$,ui,events}=start(true,online);
 const play=()=>{
  ui.openCoop(online);ui.coopStatus('connected',{level:1,host:false});ui.showGame();
  ui.updateHUD({mode:'coop',hp:0,down:true,mateHp:20,mateName:'Edo'});
 };
 play();$('pauseBtn').click();assert.equal(events.pop(),'pause');
 ui.openPause(true);
 assert($('resumeBtn').disabled&&!$('leaveBtn').disabled);
 assert.match($('pageTitle').textContent,/richiesta/);
 $('leaveBtn').click();assert.equal(ui.screen,'coop');assert.equal(events.pop(),'leave');
 play();ui.openPause(true);
 const leave=$('leaveBtn');ui.confirmPause();
 assert(!$('resumeBtn').disabled&&$('leaveBtn')===leave);
 assert.match($('pageTitle').textContent,/condivisa/);
 ui.coopStatus('closed','Rete persa');assert.equal(ui.screen,'coopClosed');
 $('coopHome').click();assert.equal(ui.screen,'home');
 play();ui.openPause(true);ui.finish(false,{mode:'coop',level:1,kills:5});
 assert.equal(ui.screen,'coopResult');assert.match($('pageTitle').textContent,/sconfitta/);
 $('coopNext').click();assert($('coopNext').disabled);
 ui.coopStatus('closed','Rete persa');
 assert.equal(ui.screen,'coopResult');assert.match($('pageTitle').textContent,/sconfitta/);
 assert(!$('coopNext')&&$('coopNextPrompt').hidden);
 assert.match($('coopReadyNote').textContent,/Stanza chiusa/);
 $('coopRetry').click();assert.equal(ui.screen,'coop');
}
const solo=start(false);
assert(solo.$('homeCoop').hidden);
solo.ui.openCoop();assert.equal(solo.ui.screen,'home');
solo.ui.showGame();assert(!solo.$('storeBtn').hidden&&!solo.$('armsBtn').hidden&&solo.$('mateMeter').hidden);
solo.$('pauseBtn').click();assert.equal(solo.ui.screen,'pause');assert(solo.$('pauseHeroes'));
for(const lan of [false,true]){
 const {$,ui,events,win}=start(lan,true);
 assert(!$('homeCoop').hidden);assert.equal($('coopBadge').textContent,'Online');
 $('homeCoop').click();assert.equal($('coopInternet').attrs['aria-pressed'],'true');
 assert.equal($('coopLocal').disabled,!lan);assert(!$('coopNoInternet'));
 $('coopHost').click();assert.deepEqual(events,[['host-online',1]]);
 // The joining hint: Render's cold start, none on Cloudflare (review 2.0).
 const note=()=>$('panelBody').children.find(c=>c.className==='sceneNote')?.textContent;
 ui.coopStatus('joining',{hosting:true,online:true});assert.match(note(),/circa un minuto/);
 win.UTRelay.coldStart=()=>false;
 ui.coopStatus('joining',{hosting:true,online:true});
 assert.equal(note(),'Collegamento al server in corso. Il gioco riprova automaticamente.');
 delete win.UTRelay.coldStart;
 ui.coopStatus('waiting',{ip:'',online:true,code:'00000012'});
 assert.equal($('coopRoomCode').textContent,'0000 0012');assert(!$('coopRoomIP'));
 ui.back();$('coopJoin').click();assert(!$('coopIP'));
 $('coopCode').value='1234a678';$('coopConnect').click();assert.equal(ui.screen,'coopJoin');
 $('coopCode').value='0005 4876';$('coopConnect').click();
 assert.deepEqual(events,[['host-online',1],'leave',['online','00054876']]);
 ui.coopStatus('closed','Stanza piena');$('coopRetry').click();assert.equal(ui.screen,'coop');
 if(lan){
  $('coopLocal').click();$('coopJoin').click();assert($('coopIP'));
  ui.back();assert.equal($('coopLocal').attrs['aria-pressed'],'true');
  $('coopHost').click();assert.deepEqual(events.pop(),['host',1]);ui.back();
  $('coopInternet').click();
 }
 $('coopJoin').click();assert(!$('coopIP'));ui.back();ui.back();assert.equal(ui.screen,'home');
}
const {$,ui,events,key}=start(true);
assert(!$('homeCoop').hidden);
$('homeCoop').click();assert.equal(ui.screen,'coop');
assert($('coopInternet').disabled&&$('coopNoInternet'));
$('coopHost').click();assert.deepEqual(events,[['host',1]]);
ui.coopStatus('waiting',{ip:'192.168.123.111',code:'00021304'});
assert.equal($('coopRoomCode').textContent,'0002 1304');
assert.equal($('coopRoomIP').textContent,'192.168.123.111');
$('coopCancel').click();assert.equal(ui.screen,'coop');assert.equal(events.pop(),'leave');
$('coopJoin').click();ui.back();assert.equal(ui.screen,'coop');
$('coopJoin').click();const connect=$('coopConnect');
$('coopIP').value='192.256.0.5';connect.click();assert($('coopIP').focused);
$('coopIP').value='8.8.8.8';$('coopCode').value='00012345';connect.click();assert.equal(ui.screen,'coopJoin');
$('coopIP').value='192.168.0.5';$('coopCode').value='0123456';connect.click();assert($('coopCode').focused);
$('coopCode').value='01234567';connect.click();connect.click();
assert.deepEqual(events,[['host',1],['192.168.0.5','01234567']]);
ui.coopStatus('joining');ui.coopStatus('closed','Codice errato');
assert.equal(ui.screen,'coopClosed');$('coopRetry').click();assert.equal(ui.screen,'coop');
$('coopHost').click();ui.coopStatus('connected','host');
ui.showLoading('house',1,3000);assert.match($('loadingLevel').textContent,/Co-op/);
assert(!$('coopLoading').hidden);
assert.match($('coopPeerState').textContent,/Preparazione/);
ui.coopStatus('loading',{local:true,peer:false});
assert.match($('coopSelfState').textContent,/✓ Pronto/);
assert.match($('coopLoadNote').textContent,/In attesa/);
ui.coopStatus('loading',{local:true,peer:true});
assert.match($('coopLoadNote').textContent,/Squadra pronta/);
ui.showGame();
ui.updateHUD({mode:'coop',mateName:'Salo Beriso',mateHp:65,adrenaline:1,akUnlocked:false});
assert($('storeBtn').hidden&&$('armsBtn').hidden&&$('adrenalineBtn').hidden&&!$('akTracker').hidden);
assert.equal($('mateName').textContent,'Salo Beriso');assert.equal($('mateBar').style.transform,'scaleX(0.65)');
events.length=0;
for(const code of ['KeyB','KeyQ','KeyF','Digit1'])key(code);
for(const id of ['storeBtn','armsBtn','adrenalineBtn'])$(id).click();
assert.deepEqual(events,[]);assert.equal(ui.screen,'play');assert($('weaponPanel').hidden);
key('KeyR');assert.deepEqual(events,['reload']);
const checkRaki=(v=0)=>{
 assert.equal($('reviveMeter').hidden,v===0);
 assert.equal($('mateMeter').classList.has('offering'),v>0);
 assert.equal($('reviveMeter').attrs['aria-valuenow'],String(Math.round(v*100)));
 assert.equal($('reviveBar').style.transform,'scaleX('+v+')');
};
ui.updateHUD({mateDown:true,mateRevive:0,mateHp:0,aidDistance:8.2,aidStatus:'up',aidBearing:Math.PI/2});
assert(!$('rescueGuide').hidden);assert.match($('rescueRange').textContent,/8,2 m/);
assert.equal($('rescueArrow').style.transform,'rotate(90deg)');
assert.match($('rescueHint').textContent,/Sali/);
ui.updateHUD({aidStatus:'blocked',aidDistance:1.8});
assert.match($('rescueHint').textContent,/altro lato/);
ui.updateHUD({mateDown:true,mateRevive:.3,mateHp:0});checkRaki(.3);
assert($('rescueGuide').hidden);
assert.equal($('mateName').textContent,'Aiutalo');assert.match($('mateInfo').textContent,/30%/);
ui.updateHUD({mateRevive:.8});checkRaki(.8);
ui.updateHUD({mateRevive:0});checkRaki();
ui.updateHUD({mateRevive:.04});checkRaki(.04);
ui.openPause();checkRaki();ui.showGame();checkRaki(.04);
ui.updateHUD({mateDown:false,mateHp:50});checkRaki();
key('Space');assert(ui.input.fire);
ui.updateHUD({down:true,revive:.75,mateDown:false,mateHp:50});checkRaki();
assert.equal($('mateName').textContent,'Sei a terra');assert.match($('mateInfo').textContent,/75%/);
key('Space');key('KeyR');assert(!ui.input.fire);assert.deepEqual(events,['reload']);
ui.updateHUD({down:false,mateDown:false});
$('pauseBtn').click();assert.equal(ui.screen,'play');ui.openPause();
assert.equal(ui.screen,'pause');assert(!$('pauseHeroes')&&!$('pauseStore')&&!$('pauseSettings'));
ui.back();assert.deepEqual(events,['reload','pause','resume']);assert.equal(ui.screen,'pause');
ui.showGame();
ui.updateHUD({mateDown:true,mateRevive:.6});checkRaki(.6);
ui.finish(true,{mode:'coop',kills:12,level:1});checkRaki();assert(!$('nextBtn')&&!$('retryBtn'));
assert.match($('coopNext').textContent,/Livello 2/);
ui.coopStatus('ready',{local:false,peer:true});assert.match($('coopReadyNote').textContent,/compagno è pronto/);
$('coopNext').click();$('coopNext').click();assert.equal(events.pop(),'next');assert.equal(events.pop(),'resume');
ui.coopStatus('ready',{local:true,peer:true});assert($('coopNext').disabled);
ui.coopStatus('closed','Disconnesso');
$('coopRetry').click();assert.equal(ui.screen,'coop');assert.equal(events.pop(),'leave');
ui.coopStatus('connected','guest');ui.showGame();ui.openPause();$('leaveBtn').click();assert.equal(ui.screen,'coop');
ui.coopStatus('connected','guest');ui.showGame();ui.finish(false,{mode:'coop'});$('coopHome').click();
assert.equal(ui.screen,'home');ui.showGame();
assert(!$('storeBtn').hidden&&!$('armsBtn').hidden&&$('mateMeter').hidden);
const text=node=>node.textContent+node.children.map(text).join(' ');
for(const online of [true,false]){
 const {$,ui,events,bridge}=start(true,online),ip=online?'':'192.168.1.11';
 bridge.invite=(...args)=>{events.push(args);return true};
 ui.openCoop(online);
 $('coopHost').click();
 ui.coopStatus('waiting',{ip,online,code:'01234567'});
 $('coopCopy').click();assert.deepEqual(events.pop(),['01234567',ip,false]);
 $('coopShare').click();assert.deepEqual(events.pop(),['01234567',ip,true]);
 ui.back();$('coopJoin').click();
 const code=$('coopCode');
 code.value=online?'Ultimo Turno · Internet\nCodice 0123 4567':'Ultimo Turno · Wi-Fi\nCodice 0123 4567\nIP '+ip;
 code.dispatchEvent(new Event('input'));
 assert.equal(code.value,'01234567');
 if(ip)assert.equal($('coopIP').value,ip);
 $('coopConnect').click();assert.deepEqual(events.pop(),[online?'online':ip,'01234567']);
 ui.coopStatus('connected',{level:1,host:false});ui.showLoading('house',1,3000);
 ui.coopStatus('loading',{local:false,peer:true});
 assert.match($('coopPeerState').textContent,/✓ Pronto/);
 assert.match($('coopSelfState').textContent,/Preparazione/);
 if(online)$('cancelCoopLoad').click();else ui.back();
 assert.equal(ui.screen,'coop');assert.equal(events.pop(),'leave');
}
const stages=[14,22,26,31,34,36,38,41,43,46,48,50,54];
for(const online of [true,false]){
 const {$,ui,events,key}=start(true,online);
 ui.setProgress(13);ui.openCoop();$('coopStage').click();
 assert($('coopLevel2').disabled&&$('coopWorld1').disabled);
 $('coopWorld1').click();$('coopLevel2').click();assert.match(text($('coopSelect')),/Livello 1/);
 ui.back();ui.back();assert.equal(events.pop(),'leave');
 ui.setCoopProgress(13);ui.openCoop();
 assert.match(text($('coopStage')),/Parlamento · Livello 13/);
 $('coopStage').click();$('coopWorld0').click();ui.back();assert.match(text($('coopStage')),/Livello 13/);
 for(let n=1;n<=13;n++){
  const world=Math.min(3,Math.floor((n-1)/3));
  $('coopStage').click();$('coopWorld'+world).click();$('coopLevel'+n).click();
  assert.equal($('coopLevel'+n).attrs['aria-pressed'],'true');
  $('coopSelect').click();
  assert.match(text($('coopStage')),new RegExp('Livello '+n+'\\b'));
  assert(text($('coopRules')).includes(stages[n-1]+' zombie (+20%)'));
  assert(text($('coopRules')).includes('Vita boss +20%'));
  assert.equal(text($('coopRules')).includes('Élite'),[2,3,5,6,8,9,11,12].includes(n));
  if(online){$('coopLocal').click();$('coopInternet').click()}
  $('coopHost').click();assert.deepEqual(events.pop(),[online?'host-online':'host',n]);
  ui.coopStatus('connected',{level:n,host:true});
  ui.showLoading(['house','ship','office','parliament'][world],n,3000);
  assert.match($('loadingLevel').textContent,new RegExp('Livello '+String(n).padStart(2,'0')));
  ui.showGame();
  assert.equal($('countValue').textContent,String(stages[n-1]));
  assert($('armsBtn').hidden&&!$('akTracker').hidden);
  assert($('exitArrow').hidden&&$('bossMeter').hidden&&$('rivalMeter').hidden);
  ui.updateHUD({akKills:2,akUnlocked:false,exitRequired:true,exitBearing:Math.PI/2,exitFloorHint:'Sali',exitDistance:4.2});
  assert.equal($('exitFloor').textContent,'Sali');assert.equal($('countValue').textContent,'5 m');
  assert.match($('akTracker').textContent,/2\/5/);assert.equal($('exitArrow').style.transform,'rotate(90deg)');
  ui.updateHUD({waitingMate:true});assert.match($('countLabel').textContent,/Attendi/);assert($('exitArrow').hidden);
  ui.updateHUD({waitingMate:true,exitRequired:false,crossing:true,objective:'Entrate entrambi in ascensore',destination:{x:1,y:0,z:7}});
  assert.match($('exitFloor').textContent,/ascensore/);assert(!$('exitArrow').hidden);
  ui.updateHUD({waitingMate:false,objective:'In salita',destination:null});assert($('exitArrow').hidden);
  ui.updateHUD({crossing:false,akUnlocked:true,weapons:['pistol','ak'],ammoTable:{ak:[30,20]}});
  assert(!$('armsBtn').hidden&&$('akTracker').hidden);
  $('armsBtn').click();assert(!$('weaponPanel').hidden);
  const option=$('weaponOptions').children.find(b=>b.dataset.equip==='ak');
  assert(!option.disabled);option.click();assert.deepEqual(events.pop(),['equip','ak']);
  assert($('weaponPanel').hidden);key('KeyQ');assert(!$('weaponPanel').hidden);
  ui.updateHUD({weapon:'launcher',overdrive:9});
  assert($('weaponPanel').hidden&&$('armsBtn').hidden);
  key('Digit1');ui.updateHUD({weapon:'ak',overdrive:0});key('KeyQ');
  assert(!$('weaponPanel').hidden);
  ui.updateHUD({down:true});assert($('weaponPanel').hidden&&$('armsBtn').hidden);
  ui.updateHUD({down:false});
  assert(!$('armsBtn').hidden);assert.deepEqual(events,[]);
  ui.updateHUD({mateDown:true,mateRevive:.64,mateHp:0});
  assert(!$('reviveMeter').hidden);
  assert.equal($('reviveBar').style.transform,'scaleX(0.64)');
  ui.finish(false,{mode:'coop',level:n});assert($('reviveMeter').hidden);assert.match($('coopNext').textContent,new RegExp('Riprova · Livello '+n));
  $('coopNext').click();ui.coopStatus('ready',{local:true,peer:false});assert($('coopNext').disabled);
  assert.match($('coopReadyNote').textContent,/attesa/);assert.deepEqual(events,['next']);events.length=0;
  ui.coopStatus('connected',{level:n,host:false});ui.showLoading(['house','ship','office','parliament'][world],n,3000);ui.showGame();
  assert($('armsBtn').hidden&&!$('akTracker').hidden);
  assert($('reviveMeter').hidden);
  ui.updateHUD({mateDown:true,mateRevive:.2,mateHp:0});
  assert(!$('reviveMeter').hidden);assert.equal($('reviveBar').style.transform,'scaleX(0.2)');
  ui.updateHUD({mateDown:false,mateRevive:0,mateHp:50});assert($('reviveMeter').hidden);
  if(n===13){
   ui.updateHUD({bossHp:1200,bossMaxHp:2040,bossName:'Idramo',rivalHp:650,rivalMaxHp:960,rivalName:'Saliveriscia'});
   assert(!$('rivalMeter').hidden&&!$('bossMeter').hidden);
   assert.equal($('rivalValue').textContent,'650 / 960');assert.equal($('bossValue').textContent,'1200 / 2040');
  }
  ui.finish(true,{mode:'coop',level:n,kills:stages[n-1]});
  if(n===13){
   assert(!$('coopNext'));assert.match($('pageTitle').textContent,/Campagna completata/);
   assert.match(text($('panelBody')),/Saliveriscia/);$('coopRetry').click();
  }else{
   assert.match($('coopNext').textContent,new RegExp('Continua · Livello '+(n+1)));
   ui.back();
  }
  assert.equal(events.pop(),'leave');assert.equal(ui.screen,'coop');
 }
 ui.back();ui.setCoopProgress(2);ui.openCoop();
 $('coopJoin').click();ui.coopStatus('connected',{level:13,host:false});ui.showLoading('parliament',13,1500);ui.showGame();
 assert.equal($('countValue').textContent,'54');
 ui.finish(true,{mode:'coop',level:13,kills:96});$('coopRetry').click();
 assert.match(text($('coopStage')),/Livello 2/);
 ui.coopStatus('connected',{level:2,host:true});ui.showLoading('house',2,1500);ui.showGame();
 ui.setCoopProgress(3);ui.finish(true,{mode:'coop',level:2,kills:22});$('coopNext').click();
 ui.coopStatus('ready',{local:true,peer:true});
 ui.coopStatus('connected',{level:3,host:true});ui.showLoading('house',3,1500);ui.showGame();
 assert.equal($('countValue').textContent,'26');
 ui.updateHUD({mateName:'Aaron Velai',mateWeapon:'mp5'});ui.openPause();
 assert.match(text($('panelBody')),/Aaron Velai · MP5-SD/);$('leaveBtn').click();
 assert.match(text($('coopStage')),/Livello 3/);
}
// Paid hero. A card tap only opens an offer, regardless of available funds.
// The game owns the transaction and returns the authoritative roster.
for(const inPause of [false,true]){
 const roster=[
  {id:'edo',active:true,name:'Edo Ramo',unlocked:true},
  {id:'salo',name:'Salo Beriso',unlocked:false,world:2,bonus:.03},
  {id:'aaron',name:'Aaron Velai',unlocked:false,world:3,bonus:.06},
  {id:'skanderbeg',name:'Skanderbeg',price:7000000,sword:true,unlocked:false}
 ];
 let count=0;
 const {ui,$,eco,events,key}=start(true,true,{
  buyHero(id){
   assert.equal(id,'skanderbeg');count++;
   if(count===1)return {ok:false,message:'Saldo non disponibile'};
   eco.points-=roster[3].price;roster[3].unlocked=true;
   this.selectHero(id);return {ok:true};
  },
  selectHero(id){
   for(const h of roster)h.active=h.id===id;
   ui.setHeroes(roster);
  }
 });
 eco.format=n=>n.toLocaleString('it-IT')+' Lek';
 eco.points=6750000;
 const panel=inPause?'pauseHeroes':'heroChoices',grid=()=>$(panel).children[0].children;
 const card=()=>grid().find(c=>c.dataset.hero==='skanderbeg');
 ui.setHeroes(roster);
 if(inPause){ui.showGame();ui.openPause()}else $('homeHeroes').click();
 assert.equal(grid().length,4);assert(!card().disabled&&grid()[1].disabled);
 assert.match(text(card()),/7\.000\.000 Lek/);
 card().click();assert.equal(ui.screen,'heroOffer');assert($('buyHero').disabled);
 assert.match(text($('panelBody')),/quarto colpo.*fendente diagonale.*onda d’urto fino a 15 m.*boss.*366/);
 assert.match(text($('panelBody')),/Ti mancano 250\.000 Lek/);
 $('buyHero').click();assert.equal(count,0);
 ui.back();assert.equal(ui.screen,inPause?'pause':'heroes');
 eco.points=8100000;card().click();
 assert.match(text($('panelBody')),/Saldo residuo 1\.100\.000 Lek/);
 $('cancelHero').click();assert.equal(count,0);
 card().click();const confirm=$('buyHero');
 confirm.click();assert.equal(count,1);assert.equal(ui.screen,'heroOffer');
 assert(!confirm.disabled);assert.equal($('notice').textContent,'Saldo non disponibile');
 confirm.click();confirm.click();assert.equal(count,2);assert.equal(eco.points,1100000);
 assert.equal(ui.screen,inPause?'pause':'heroes');assert.match(text(card()),/In uso/);
 assert.equal($('heroName').textContent,'Skanderbeg');assert($('homeStore').hidden);
 if(inPause)assert($('pauseStore').hidden);
 grid()[0].click();assert(!$('homeStore').hidden);if(inPause)assert(!$('pauseStore').hidden);
 card().click();assert.equal(count,2);assert.equal($('heroName').textContent,'Skanderbeg');

 for(const mode of ['training','arcade','coop']){
  ui.openMenu();
  if(mode==='coop')ui.coopStatus('connected',{level:1,host:false});
  ui.showLoading('house',1,500);ui.showGame();
  ui.updateHUD({mode,weapon:'sword',weapons:['sword'],ammo:0,capacity:0,reserve:0,
   overdrive:0,overdriveIn:41.5,flaming:false,slash:3,slashProgress:-1,akUnlocked:false});
  assert.equal($('fireLabel').textContent,'Attacca');
  assert.equal($('weaponName').textContent,'Spada');
  assert.equal($('swordTimer').textContent,'42 s');
  assert.equal($('fire').dataset.strike,'0');
  for(const id of ['reloadBtn','ammoValue','armsBtn','storeBtn','weaponPanel','akTracker'])assert($(id).hidden,id);
  events.length=0;
  for(const k of ['Digit1','Digit3','Digit0','KeyQ','KeyR','KeyB'])key(k);
  for(const id of ['armsBtn','reloadBtn','storeBtn'])$(id).click();
  assert.equal(ui.screen,'play');assert($('weaponPanel').hidden);assert.deepEqual(events,[]);
  key('Space');assert(ui.input.fire);
  key('Space','keyup');
  assert(!ui.input.fire&&ui.input.swordTap);
  ui.resetInput();assert(!ui.input.fire&&!ui.input.swordTap);
  assert.equal($('waveTag').hidden,true);assert.equal($('hud').dataset.flame,'0');
  for(const slash of [0,1,2,3,0]){
   ui.updateHUD({slash,slashProgress:.5});
   assert.equal($('fire').dataset.strike,String(slash));
   assert.equal($('waveTag').hidden,slash!==3);
   assert.equal($('attackIcon').dataset.icon,slash===3?'wave':'sword');
   ui.updateHUD({slash,slashProgress:.8}); // recovery while holding Attacca
   assert.equal($('fire').dataset.strike,String((slash+1)%4));
   assert.equal($('waveTag').hidden,slash!==2);
   ui.updateHUD({slash,slashProgress:-1});
   assert.equal($('fire').dataset.strike,String((slash+1)%4));
   assert.equal($('waveTag').hidden,slash!==2);
   if(slash===2){
    assert.equal($('waveTag').textContent,'ONDA · 15 m');
    assert.match($('fire').getAttribute('aria-label'),/onda d’urto fino a 15 m/);
   }
  }
  ui.updateHUD({overdrive:7.5,flaming:true,slash:2,slashProgress:-1});
  assert(!$('waveTag').hidden);
  assert.equal($('hud').dataset.flame,'1');
  assert.equal($('overdriveBar').style.transform,'scaleX(0.500)');
  assert.match($('overdriveText').textContent,/SPADA INFUOCATA/);
  ui.updateHUD({overdrive:0,flaming:false,overdriveIn:45});
  assert($('overdrive').hidden);assert.equal($('hud').dataset.flame,'0');
  if(mode==='coop'){
   ui.updateHUD({mateWeapon:'sword',mateName:'Skanderbeg',mateDown:true,mateRevive:.4});
   assert(!$('reviveMeter').hidden);
   ui.openPause();assert.match(text($('panelBody')),/Skanderbeg · Spada/);
   assert(!$('pauseHeroes'));ui.showGame()
  }
  ui.updateHUD({weapon:'pistol',weapons:['pistol','ak'],mateDown:false});
  assert.equal($('fireLabel').textContent,'Fuoco');assert($('swordCharge').hidden);
  assert($('waveTag').hidden&&$('slashOrder').hidden);assert.equal($('attackIcon').dataset.icon,'aim');
  assert(!$('reloadBtn').hidden&&!$('armsBtn').hidden&&!$('ammoValue').hidden);
  assert.equal($('storeBtn').hidden,mode==='coop')
 }
}
// Mondo aperto 1.9.0: home button, setup, HUD, Parata/Scatto, co-op selector,
// reconnection overlay and both result screens (docs §6-§7).
{
 const rules={WAVES:6,SEAL:{power:40},total:coop=>coop?325:269};
 const {$,ui,events}=start(true,true,{
  openRecord:()=>({best:{wave:3,kills:40,seconds:125},clears:1}),
  start:p=>events.push(['start',p.mode,p.world,p.level]),
  coopHostOnline:(level,mode)=>events.push(['host-online',level,mode]),
  coopHost:(level,mode)=>events.push(['host',level,mode])
 },{UTOpenWaves:rules,UTSwordMoves:{}});
 assert(!$('homeOpenWorld').hidden);
 $('homeOpenWorld').click();assert.equal(ui.screen,'openSetup');
 assert.equal($('openRecord').textContent,'Ondata 3/6 · 40 zombie · 2:05');
 assert($('openHeroes').children.length&&$('openQualityLow'));
 $('openQualityLow').click();assert.equal($('openQualityLow').attrs['aria-pressed'],'true');
 $('openStart').click();assert.deepEqual(events.pop(),['start','open','openworld',1]);
 ui.showLoading('openworld',1,3000);
 assert.match($('loadingLevel').textContent,/Mondo aperto/);assert.equal($('loadingWorld').textContent,'Città');
 const drawn=[];
 ui.setOpenWorld({minimap:{draw:(...args)=>drawn.push(args)}},{player:{x:0,z:0},yaw:()=>0,partner:()=>null,actors:()=>[]});
 ui.showGame();
 const open={wave:2,waves:6,waveLeft:7,waveTotal:30,intermission:0,power:0,kinds:{},mission:null,nearest:{bearing:0,distance:12},supplyCrates:0};
 ui.updateHUD({mode:'open',zoneName:'Bazar',open,nearestBearing:Math.PI/2,remaining:7});
 assert(!$('openMap').hidden);assert.equal($('mapZone').textContent,'Bazar');
 assert.equal($('levelTag').textContent,'Mondo aperto  /  Ondata 2/6');assert.equal($('countValue').textContent,'7');
 assert(!$('nearestCue').hidden&&$('twinPower').hidden&&$('waveBanner').hidden&&$('openMission').hidden);
 assert.equal($('nearestText').textContent,'12 m');assert.equal($('nearestArrow').style.transform,'rotate(90deg)');
 ui.updateHUD({open:{...open,power:30,nearest:null}});
 assert(!$('twinPower').hidden&&$('nearestCue').hidden);
 assert.equal($('twinText').textContent,'POTERE GEMELLO · 30 s');assert.equal($('twinBar').style.transform,'scaleX(0.750)');
 ui.updateHUD({open:{...open,intermission:8.2,nearest:null}});
 assert(!$('waveBanner').hidden);assert.equal($('waveTitle').textContent,'Ondata 2 superata');
 assert.match($('countLabel').textContent,/Prossima ondata/);assert.equal($('countValue').textContent,'9 s');
 const mission={id:1,phase:'seek',a:{x:0,z:0,on:false},b:{x:5,z:5,on:true},hold:.5,solo:false,timer:0};
 ui.updateHUD({open:{...open,mission},destination:{x:0,y:0,z:20},objective:'Raggiungi il Sigillo A',sealDistance:23.4,exitBearing:Math.PI});
 assert(!$('openMission').hidden);assert.equal($('missionLabel').textContent,'Raggiungi il Sigillo A');
 assert.equal($('missionInfo').textContent,'23 m · Compagno sul sigillo');
 assert.equal($('sealBar').style.transform,'scaleX(0.500)');assert.equal($('missionArrow').style.transform,'rotate(180deg)');
 assert($('exitArrow').hidden,'la rotta del sigillo usa il suo indicatore');
 // Samurai buttons only with the sword; the dash track follows the 1.6 s cooldown.
 assert($('parryBtn').hidden&&$('dashBtn').hidden);
 ui.updateHUD({weapon:'sword',weapons:['sword'],dashCooldown:.8,swordCharge:.5,counterReady:true});
 assert(!$('parryBtn').hidden&&!$('dashBtn').hidden);
 assert.equal($('dashBar').style.transform,'scaleX(0.500)');
 assert($('fire').classList.has('charging')&&$('fire').classList.has('counterReady'));
 $('parryBtn').dispatchEvent(Object.assign(new Event('click'),{detail:0}));assert.equal(ui.input.parry,true);
 $('dashBtn').dispatchEvent(Object.assign(new Event('click'),{detail:0}));assert.equal(ui.input.dash,true);
 ui.finish(false,{mode:'open',wave:3,kills:41,seconds:130,record:{best:{wave:3,kills:41,seconds:130},clears:1}});
 assert.equal(ui.screen,'result');assert.match($('openRecordLine').textContent,/^Nuovo record · Ondata 3\/6/);
 assert.match(text($('openSummary')),/41 zombie eliminati · 2:10/);assert($('retryBtn'));
 // The next session without an open block hides the city HUD.
 ui.setOpenWorld(null);ui.showGame();ui.updateHUD({mode:'arcade',level:2,weapon:'pistol',weapons:['pistol']});
 assert($('openMap').hidden&&$('openMission').hidden);assert.match($('levelTag').textContent,/^Liv\. 2/);
 // Co-op: Campagna / Mondo aperto. The host passes the mode, the guest reads it from the hello.
 ui.openMenu();ui.openCoop(true);
 assert.equal($('coopCampaign').attrs['aria-pressed'],'true');
 $('coopOpenWorld').click();assert.equal($('coopOpenWorld').attrs['aria-pressed'],'true');
 assert(text($('coopRules')).includes('325 zombie in squadra')&&!$('coopStage'));
 $('coopHost').click();assert.deepEqual(events.pop(),['host-online',1,'open']);
 ui.coopStatus('waiting',{ip:'',online:true,code:'00000012'});assert.match(text($('panelBody')),/Mondo aperto/);
 ui.back();$('coopCampaign').click();$('coopHost').click();assert.deepEqual(events.pop(),['host-online',1,undefined]);
 ui.back();
 ui.coopStatus('connected',{level:1,host:false,mode:'open'});
 assert.match(text($('panelBody')),/Mondo aperto · Città/);
 ui.showLoading('openworld',1,3000);assert.match($('loadingLevel').textContent,/Co-op  \/  Mondo aperto/);
 ui.showGame();
 ui.updateHUD({mode:'coop',open:{...open},netState:'slow'});
 assert(!$('netStatus').hidden);assert.equal($('netText').textContent,'Rete lenta');
 ui.coopStatus('reconnecting',{seconds:27});
 assert(!$('netOverlay').hidden);assert.equal($('netSeconds').textContent,'27 s');
 ui.coopStatus('reconnecting',{seconds:26});assert.equal($('netSeconds').textContent,'26 s');
 ui.coopStatus('resumed',{seconds:4});assert($('netOverlay').hidden);assert.equal($('notice').textContent,'Connessione ripristinata');
 ui.updateHUD({netState:'ok'});assert($('netStatus').hidden);
 ui.openPause();assert.match(text($('panelBody')),/Mondo aperto · Ondata 2\/6/);ui.showGame();
 ui.finish(false,{mode:'open',coop:true,wave:4,kills:60,seconds:300,record:null});
 assert.equal(ui.screen,'coopResult');assert.match($('coopNext').textContent,/Riprova · Mondo aperto/);
 $('coopNext').click();assert.equal(events.pop(),'next');assert($('coopNext').disabled);
 ui.coopStatus('connected',{level:1,host:true,mode:'open'});ui.showGame();
 ui.finish(true,{mode:'open',coop:true,wave:6,kills:325,seconds:900,record:null});
 assert.equal($('pageTitle').textContent,'Città liberata');assert(!$('coopNext')&&$('coopRetry'));
 // The open-world menu opens co-op on its tab; the home button always means the campaign.
 ui.openMenu();$('homeOpenWorld').click();$('openCoop').click();
 assert.equal($('coopOpenWorld').attrs['aria-pressed'],'true');
 ui.openMenu();$('homeCoop').click();
 assert.equal($('coopCampaign').attrs['aria-pressed'],'true');
 $('coopHost').click();assert.deepEqual(events.pop(),['host-online',1,undefined]);
}
// 2.0: Potenziamenti, Guardaroba, LAME / FURIA and the power-up HUD (docs/V2_0.md §6).
{
 const fresh=['homeUpgrades','homeWardrobe','powerBanner','powerBannerIcon','powerBannerText','kunaiBtn','kunaiBar','furyBtn','furyRing','furyLabel','powerHUD',
  'powerChip0','powerChip1','powerChip2','powerChip3','powerChip4'];
 const uiSource=load('ui.js');
 for(const id of fresh){
  assert(html.includes('id="'+id+'"'),'id mancante in index.html: '+id);
  assert(uiSource.includes("'"+id+"'")||/powerChip\d/.test(id),'id non usato da ui.js: '+id);
 }
 const saved=new Map(),store={getItem:k=>saved.get(k)??null,setItem(k,v){saved.set(k,String(v))},removeItem(k){saved.delete(k)}};
 const eco={points:20000000,format:n=>Math.round(n)+' Lek',spend(n){if(!(n<=this.points))return false;this.points-=n;return true},addPoints(n){this.points+=n},ownsHero:id=>id==='skanderbeg'};
 const host={localStorage:store,ArcEconomy:eco};
 vm.runInNewContext(load('upgrades.js'),{window:host});vm.runInNewContext(load('wardrobe.js'),{window:host});
 const U=host.UTUpgrades,W=host.UTWardrobe,looks=[];
 const {$,ui,key}=start(false,false,{lookFor(id,look){looks.push([id,look.slice()]);return {id,wardrobe:look}}},{UTUpgrades:U,UTWardrobe:W,ArcEconomy:eco,UTSwordMoves:{KUNAI_COOLDOWN:4,FURY_SECONDS:8}});
 const all=(n,out=[])=>{out.push(n);for(const c of n.children||[])all(c,out);return out};
 const pick=(root,test)=>all(root).find(test);
 ui.setHeroes([{id:'edo',name:'Edo Ramo',unlocked:true,active:true,lockText:'Sbloccato'},{id:'salo',name:'Salo Beriso',unlocked:false,lockText:'Sblocca al Mondo 2'},
  {id:'aaron',name:'Aaron Velai',unlocked:false,lockText:'Sblocca al Mondo 3'},{id:'skanderbeg',name:'Skanderbeg',unlocked:true,sword:true,lockText:'7000000 Lek'}]);
 assert(!$('homeUpgrades').hidden&&!$('homeWardrobe').hidden);
 $('homeUpgrades').click();assert.equal(ui.screen,'upgrades');assert.equal($('pageTitle').textContent,'Potenziamenti');
 let buy=pick($('upgradeList'),n=>n.dataset?.upgrade==='dmg');
 assert.equal(buy.textContent,'Potenzia · 1000000 Lek');assert(!buy.disabled);
 buy.click();assert.equal(U.levels('edo').dmg,1);assert.equal(eco.points,19000000);
 buy=pick($('upgradeList'),n=>n.dataset?.upgrade==='dmg');assert.equal(buy.textContent,'Potenzia · 2000000 Lek');
 eco.points=500;ui.upgradesPanel('edo');
 buy=pick($('upgradeList'),n=>n.dataset?.upgrade==='hp');assert.equal(buy.textContent,'Ti mancano 999500 Lek');assert(buy.disabled);
 eco.points=40000000;ui.upgradesPanel('skanderbeg');
 assert.equal($('tierList').children.length,3);
 const tier=pick($('tierList'),n=>n.dataset?.tierBuy==='1');assert.equal(tier.textContent,'Sblocca · 8000000 Lek');
 tier.click();assert.equal(U.levels('skanderbeg').tier,1);assert.equal(eco.points,32000000);
 assert.match(all($('tierList').children[0]).map(n=>n.textContent).join(' '),/Acquistato/);
 assert.match(all($('tierList').children[1]).map(n=>n.textContent).join(' '),/Disponibile/);
 assert.match(all($('tierList').children[2]).map(n=>n.textContent).join(' '),/Richiede il potenziamento precedente/);
 ui.back();assert.equal(ui.screen,'home');
 $('homeWardrobe').click();assert.equal(ui.screen,'wardrobe');assert.equal(looks.at(-1)[0],'edo');
 const chips=$('wardrobeChips');assert.equal(chips.children.length,W.slots('edo')[0].items.length);
 chips.children[6].click();
 assert.equal(JSON.stringify(looks.at(-1)),'["edo",[6,0,0,0,0]]','anteprima del capo provato');
 assert.equal($('wardrobeAction').textContent,'Compra · 1000000 Lek');
 $('wardrobeAction').click();assert.equal(W.look('edo')[0],6);assert.equal(eco.points,31000000);
 assert.equal($('wardrobeAction').textContent,'Indossato');assert($('wardrobeAction').disabled);
 ui.back();assert.equal(ui.screen,'home');
 // LAME with tier ≥ 1, FURIA with tier 3; E and G as on the touch buttons.
 ui.showGame();
 ui.updateHUD({mode:'training',weapon:'sword',weapons:['sword'],swordTier:1,kunaiCooldown:2});
 assert(!$('kunaiBtn').hidden&&$('furyBtn').hidden);assert.equal($('kunaiBar').style.transform,'scaleX(0.500)');
 key('KeyG');assert.equal(ui.input.fury,false,'Furia senza il terzo potenziamento');
 key('KeyE');assert.equal(ui.input.kunai,true);
 ui.updateHUD({swordTier:3,kunaiCooldown:0,furyGauge:1,furyLeft:0,furyLock:0,fury:false});
 assert(!$('furyBtn').hidden&&$('furyBtn').classList.has('ready'));assert.equal($('furyLabel').textContent,'FURIA');
 key('KeyG');assert.equal(ui.input.fury,true);
 ui.updateHUD({furyGauge:0,furyLeft:5.2,fury:true});
 assert($('furyBtn').classList.has('active')&&!$('furyBtn').classList.has('ready'));assert.equal($('furyLabel').textContent,'6 s');
 ui.updateHUD({furyLeft:0,fury:false,furyLock:11.5});
 assert($('furyBtn').classList.has('locked'));assert.equal($('furyLabel').textContent,'12 s');
 $('kunaiBtn').dispatchEvent(Object.assign(new Event('click'),{detail:0}));assert.equal(ui.input.kunai,true);
 // Power-up chips (≤ 5) and the pickup banner.
 ui.updateHUD({powers:[{kind:1,id:'speed',name:'Super velocità',icon:'pwSpeed',color:'#3ad1ff',seconds:6,base:12}]});
 assert(!$('powerHUD').hidden&&!$('powerChip0').hidden&&$('powerChip1').hidden);assert.equal($('powerChip0').dataset.kind,'1');
 ui.powerBanner({name:'Super velocità',seconds:12,icon:'pwSpeed',color:'#3ad1ff'});
 assert(!$('powerBanner').hidden);assert.equal($('powerBannerText').textContent,'Super velocità! 12 s');
 ui.updateHUD({powers:[]});assert($('powerHUD').hidden);
 ui.updateHUD({weapon:'pistol',weapons:['pistol'],swordTier:0});assert($('kunaiBtn').hidden&&$('furyBtn').hidden);
 ui.openMenu();assert($('powerBanner').hidden);
}
console.log('OK · 2.0: Potenziamenti, Guardaroba, LAME/FURIA, chip dei power-up e banner');
console.log('OK · Mondo aperto: home, setup, HUD, Parata/Scatto, selettore co-op, riconnessione, risultati');
console.log('OK · Skanderbeg offer, wallet, sword-only HUD, four swings, shockwave and bonus in all modes');
console.log('OK · Both transports, 13 levels, independent co-op progress, guest, ready, exit, revive, arms, duo and finale');
