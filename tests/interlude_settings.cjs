/* Run the shipped UI with a minimal DOM and controllable animation clocks. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'../build_apk/assets',file),'utf8');
const html=read('index.html'),script=read('ui.js');
const words=[...html.match(/<div id="levelInterlude"[^>]*>([\s\S]*?)<\/div>/)[1]
  .matchAll(/<strong[^>]*>(.*?)<\/strong>/g)].map(m=>m[1]);
assert.deepEqual(words,['BRAVO SHQIPE']);

class Element extends EventTarget {
  constructor(id){
    super();this.id=id;this.children=[];this.attrs={};this.dataset={};this.style={};
    this.classList={add(){},toggle(){}};
  }
  replaceChildren(...items){this.children=items}
  append(...items){this.children.push(...items)}
  prepend(...items){this.children.unshift(...items)}
  get lastElementChild(){return this.children.at(-1)}
  setAttribute(name,value){this.attrs[name]=String(value)}
  find(id){
    if(this.id===id)return this;
    for(const node of this.children){const found=node.find?.(id);if(found)return found}
  }
  click(){this.onclick?.();this.dispatchEvent(new Event('click'))}
}
function boot(storage){
  const document=new EventTarget(),body=document.body=new Element('body');
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g))body.append(new Element(id));
  const $=document.getElementById=id=>body.find(id);
  for(const word of words)$('levelInterlude').append(new Element(word));
  document.createElement=()=>new Element();
  document.querySelectorAll=()=>[];
  const window=Object.assign(new EventTarget(),{ArcEconomy:{format:String},matchMedia:()=>({matches:false})});
  const timers=new Set(),changes=[];
  vm.runInNewContext(script,{window,document,
    localStorage:{getItem:key=>storage.get(key),setItem:(key,val)=>storage.set(key,val)},
    setTimeout(fn){timers.add(fn);return fn},clearTimeout(fn){timers.delete(fn)}
  });
  const ui=window.ArcUI;
  const before=ui.settings.quality;
  ui.init({settings:config=>changes.push(config.quality),next:()=>ui.showInterlude()});
  assert.equal(changes[0],before);
  ui.openMenu();
  return {$,ui,timers,changes};
}

(async()=>{
  const storage=new Map([['turno.settings','{"leftHanded":true,"sensitivity":1.55}']]);
  const first=boot(storage);
  for(const [saved,choice] of [[{},'auto'],[{quality:'low'},'low'],[{quality:'high'},'auto'],
    [{quality:'medium'},'medium'],[{quality:'bad'},'auto'],[{quality:'high',qualityVersion:2},'high']]){
    const migrated=boot(new Map([['turno.settings',JSON.stringify(saved)]]));
    assert.deepEqual(migrated.changes,[choice]);
  }
  first.ui.setAutoQuality('medium');
  first.$('homeSettings').click();
  first.$('privacyBtn').click();
  assert.equal(first.ui.screen,'privacy');
  const policy=fs.readFileSync(path.join(__dirname,'../docs/PRIVACY.txt'),'utf8');
  const rows=first.$('panelBody').children;
  assert.ok(rows.length>=8);
  for(const row of rows)assert.ok(policy.includes(row.lastElementChild.textContent));
  assert.ok(policy.includes('collaku.denis95@gmail.com'));
  first.$('privacyDone').click();assert.equal(first.ui.screen,'settings');
  assert.equal(first.$('qualityAuto').attrs['aria-pressed'],'true');
  assert.match(first.$('qualityAutoDetail').textContent,/Media/);
  first.ui.setAutoQuality('low');
  assert.match(first.$('qualityAutoDetail').textContent,/Bassa/);
  first.ui.setAutoQuality('bad');
  assert.match(first.$('qualityAutoDetail').textContent,/Bassa/);
  first.$('qualityMedium').click();first.$('qualityMedium').click();
  assert.equal(first.$('qualityMedium').attrs['aria-pressed'],'true');
  assert.equal(first.$('qualityAuto').attrs['aria-pressed'],'false');
  assert.deepEqual(boot(storage).changes,['medium']);
  first.ui.setAutoQuality('high');
  assert.equal(first.ui.settings.quality,'medium');
  first.$('qualityLow').click();first.$('qualityLow').click();
  assert.deepEqual(first.changes,['auto','medium','low']);
  assert.equal(first.$('qualityHigh').attrs['aria-pressed'],'false');
  assert.equal(first.$('qualityLow').attrs['aria-pressed'],'true');
  first.ui.back();assert.equal(first.ui.screen,'home');
  const {$,ui,timers,changes}=boot(storage);
  assert.deepEqual({...ui.settings},{quality:'low',frames:'cool',leftHanded:true,sensitivity:1.55});
  ui.openPause();$('pauseSettings').click();$('qualityHigh').click();
  assert.deepEqual(changes,['low','high']);
  $('privacyBtn').click();assert.equal(ui.screen,'privacy');
  ui.back();assert.equal(ui.screen,'settings');
  ui.back();assert.equal(ui.screen,'pause');
  assert.equal(JSON.parse(storage.get('turno.settings')).quality,'high');
  const manual=boot(storage);assert.deepEqual(manual.changes,['high']);
  manual.$('homeSettings').click();
  manual.$('qualityAuto').click();
  assert.deepEqual(manual.changes,['high','auto']);
  assert.deepEqual(boot(storage).changes,['auto']);
  ui.updateHUD({mode:'arcade'});
  for(const level of [1,8,9,12]){
    ui.finish(true,{level});
    $('nextBtn').click();$('nextBtn').click();
    const done=ui.showInterlude();
    assert.equal(ui.screen,'interlude');assert(ui.back());
    assert.equal(ui.screen,'interlude');assert.equal(timers.size,1);
    assert(!$('levelInterlude').hidden&&$('hud').hidden&&$('menuRoot').hidden);
    if(level===1)$('levelInterlude').lastElementChild.dispatchEvent(new Event('animationend'));
    else [...timers][0](); // The WebView did not emit animationend.
    await done;assert.equal(timers.size,0);
    ui.showLoading('house',level+1,3000);
    assert($('levelInterlude').hidden&&!$('levelLoading').hidden);
  }
  for(const [won,level] of [[true,13],[false,1]]){
    ui.finish(won,{level});assert(!$('nextBtn')&&$('retryBtn'));
  }
  console.log('OK · graphics preferences, pause, transition, fallback, defeat and finale');
})().catch(err=>{console.error(err);process.exitCode=1});
