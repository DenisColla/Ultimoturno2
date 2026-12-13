/* Exercise the real room UI without starting a server or requiring Android. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=name=>fs.readFileSync(path.resolve(__dirname,'../build_apk/assets',name),'utf8');
const html=load('index.html');
const order=['coop-link','coop-replica','coop-game','main'].map(n=>html.indexOf('src="'+n+'.js"'));
assert(order.every((x,i)=>x>=0&&(!i||x>order[i-1])));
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
function start(lan,online=false){
 const document=new EventTarget(),body=document.body=new Element('body');
 for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))body.append(new Element(id));
 const $=document.getElementById=id=>body.find(id);
 document.createElement=()=>new Element();
 document.querySelectorAll=()=>[];
 const window=Object.assign(new EventTarget(),{ArcEconomy:{format:String},matchMedia:()=>({matches:false})});
 if(lan)window.TurnoLAN={};
 window.UTRelay={available:()=>online};
 const events=[];
 vm.runInNewContext(load('ui.js'),{window,document,localStorage:{getItem:()=>null},clearTimeout,setTimeout});
 const ui=window.ArcUI;
 ui.init({coopHostOnline:()=>events.push('host-online'),coopJoinOnline:code=>events.push(['online',code]),
  coopHost:()=>events.push('host'),coopJoin:(ip,code)=>events.push([ip,code]),
  coopLeave(){events.push('leave');ui.openMenu()},pause:()=>events.push('pause'),resume:()=>events.push('resume'),
  equip:()=>events.push('equip'),adrenaline:()=>events.push('adrenaline'),reload:()=>events.push('reload')});
 ui.openMenu();
 const key=code=>window.dispatchEvent(Object.assign(new Event('keydown'),{code}));
 return {$,ui,events,key}
}
const solo=start(false);
assert(solo.$('homeCoop').hidden);
solo.ui.openCoop();assert.equal(solo.ui.screen,'home');
solo.ui.showGame();assert(!solo.$('storeBtn').hidden&&!solo.$('armsBtn').hidden&&solo.$('mateMeter').hidden);
solo.$('pauseBtn').click();assert.equal(solo.ui.screen,'pause');assert(solo.$('pauseHeroes'));
for(const lan of [false,true]){
 const {$,ui,events}=start(lan,true);
 assert(!$('homeCoop').hidden);assert.equal($('coopBadge').textContent,'Online');
 $('homeCoop').click();assert.equal($('coopInternet').attrs['aria-pressed'],'true');
 assert.equal($('coopLocal').disabled,!lan);assert(!$('coopNoInternet'));
 $('coopHost').click();assert.deepEqual(events,['host-online']);
 ui.coopStatus('waiting',{ip:'',online:true,code:'00000012'});
 assert.equal($('coopRoomCode').textContent,'00000012');assert(!$('coopRoomIP'));
 ui.back();$('coopJoin').click();assert(!$('coopIP'));
 $('coopCode').value='1234a678';$('coopConnect').click();assert.equal(ui.screen,'coopJoin');
 $('coopCode').value='00054876';$('coopConnect').click();
 assert.deepEqual(events,['host-online','leave',['online','00054876']]);
 ui.coopStatus('closed','Stanza piena');$('coopRetry').click();assert.equal(ui.screen,'coop');
 if(lan){
  $('coopLocal').click();$('coopJoin').click();assert($('coopIP'));
  ui.back();assert.equal($('coopLocal').attrs['aria-pressed'],'true');
  $('coopHost').click();assert.equal(events.pop(),'host');ui.back();
  $('coopInternet').click();
 }
 $('coopJoin').click();assert(!$('coopIP'));ui.back();ui.back();assert.equal(ui.screen,'home');
}
const {$,ui,events,key}=start(true);
assert(!$('homeCoop').hidden);
$('homeCoop').click();assert.equal(ui.screen,'coop');
assert($('coopInternet').disabled&&$('coopNoInternet'));
$('coopHost').click();assert.deepEqual(events,['host']);
ui.coopStatus('waiting',{ip:'192.168.123.111',code:'00021304'});
assert.equal($('coopRoomCode').textContent,'00021304');
assert.equal($('coopRoomIP').textContent,'192.168.123.111');
$('coopCancel').click();assert.equal(ui.screen,'coop');assert.equal(events.pop(),'leave');
$('coopJoin').click();ui.back();assert.equal(ui.screen,'coop');
$('coopJoin').click();const connect=$('coopConnect');
$('coopIP').value='192.256.0.5';connect.click();assert($('coopIP').focused);
$('coopIP').value='8.8.8.8';$('coopCode').value='00012345';connect.click();assert.equal(ui.screen,'coopJoin');
$('coopIP').value='192.168.0.5';$('coopCode').value='0123456';connect.click();assert($('coopCode').focused);
$('coopCode').value='01234567';connect.click();connect.click();
assert.deepEqual(events,['host',['192.168.0.5','01234567']]);
ui.coopStatus('joining');ui.coopStatus('closed','Codice errato');
assert.equal(ui.screen,'coopClosed');$('coopRetry').click();assert.equal(ui.screen,'coop');
$('coopHost').click();ui.coopStatus('connected','host');
ui.showLoading('house',1,3000);assert.match($('loadingLevel').textContent,/Co-op/);
ui.showGame();
ui.updateHUD({mode:'coop',mateName:'Salo Beriso',mateHp:65,adrenaline:1,akUnlocked:false});
assert($('storeBtn').hidden&&$('armsBtn').hidden&&$('adrenalineBtn').hidden&&$('akTracker').hidden);
assert.equal($('mateName').textContent,'Salo Beriso');assert.equal($('mateBar').style.transform,'scaleX(0.65)');
events.length=0;
for(const code of ['KeyB','KeyQ','KeyF','Digit1'])key(code);
for(const id of ['storeBtn','armsBtn','adrenalineBtn'])$(id).click();
assert.deepEqual(events,[]);assert.equal(ui.screen,'play');assert($('weaponPanel').hidden);
key('KeyR');assert.deepEqual(events,['reload']);
ui.updateHUD({mateDown:true,mateRevive:.3,mateHp:0});
assert.equal($('mateName').textContent,'Aiutalo');assert.match($('mateInfo').textContent,/30%/);
key('Space');assert(ui.input.fire);
ui.updateHUD({down:true,revive:.75,mateDown:false,mateHp:50});
assert.equal($('mateName').textContent,'Sei a terra');assert.match($('mateInfo').textContent,/75%/);
key('Space');key('KeyR');assert(!ui.input.fire);assert.deepEqual(events,['reload']);
ui.updateHUD({down:false,mateDown:false});
$('pauseBtn').click();assert.equal(ui.screen,'play');ui.openPause();
assert.equal(ui.screen,'pause');assert(!$('pauseHeroes')&&!$('pauseStore')&&!$('pauseSettings'));
ui.back();assert.deepEqual(events,['reload','pause','resume']);assert.equal(ui.screen,'pause');
ui.showGame();
ui.finish(true,{mode:'coop',kills:10,level:1});assert(!$('nextBtn')&&!$('retryBtn'));
$('coopRetry').click();assert.equal(ui.screen,'coop');assert.equal(events.pop(),'leave');
ui.coopStatus('connected','guest');ui.showGame();ui.openPause();$('leaveBtn').click();assert.equal(ui.screen,'coop');
ui.coopStatus('connected','guest');ui.showGame();ui.finish(false,{mode:'coop'});$('coopHome').click();
assert.equal(ui.screen,'home');ui.showGame();
assert(!$('storeBtn').hidden&&!$('armsBtn').hidden&&$('mateMeter').hidden);
console.log('OK · Internet and LAN visibility, 8-digit codes, lobby, controls, revive, shared pause, result and solo');
