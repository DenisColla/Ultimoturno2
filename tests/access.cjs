'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../build_apk/assets/access.js'),'utf8');
const read=name=>fs.readFileSync(path.join(__dirname,'../build_apk/assets',name),'utf8');

function test(saved={}){
 const nodes={},store={'turno.access.1':JSON.stringify(saved)};
 function el(tag,cl,txt){
  return {textContent:txt,classList:{toggle(){}},dataset:{},children:[],
   append(...children){this.children.push(...children)},
   setAttribute(key,v){this[key]=v},set id(v){nodes[v]=this}};
 }
 const doc={getElementById(id){return nodes[id]??=el('div')}};
 const host={document:doc,localStorage:{getItem:k=>store[k],setItem:(k,v)=>store[k]=v}};
 vm.runInNewContext(source,{window:host});
 const access=host.UTAccess;
 const sources=[];
 const node=props=>({...props,connect(target){this.target=target},disconnect(){this.target=null}});
 const ctx={state:'running',currentTime:0,destination:{},
  createGain:()=>node({gain:{cancelScheduledValues(){},setTargetAtTime(v){this.value=v},
    setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v}}}),
  createBufferSource:()=>node({stop(){this.stopped=true},start(){sources.push(this)}})};
 access.samples(ctx,Object.fromEntries(['music','effects','voices','ambient'].map(k=>[k,()=>({duration:2})])));
 access.controls(el('div'),{el,button(title,style,fn,id){const b=el('button');b.id=id;b.click=fn;return b},
  selected(b,v){b.selected=v},section(name,parent){const d=el('div');parent.append(d);return d}});
 return {nodes,access,sources,ctx,get:k=>access.bus(ctx,k).gain.value,stored:()=>JSON.parse(store['turno.access.1'])};
}
const {nodes,access,ctx,get,sources,stored}=test({voices:145,ambient:-33,music:'bad',shake:99,bulletCam:'false',captions:'all',direction:true});
assert.equal(get('music'),1);assert.equal(get('ambient'),0);assert.equal(get('voices'),1);
assert.equal(access.bulletCam,true);assert.equal(access.shake,1);
for(const [i,k] of ['music','voices','effects','ambient'].entries()){
 const input=nodes['volume-'+k];input.value=(i+1)*20;input.oninput();assert.equal(sources.length,i);
 input.onchange();assert.equal(sources[i].target.target,access.bus(ctx,k));
 if(i)assert(sources[i-1].stopped);
}
assert.deepEqual(['music','voices','effects','ambient'].map(get),[.2,.4,.6,.8]);
nodes.muteAll.click();assert(sources.at(-1).stopped);
assert.deepEqual(['music','voices','effects','ambient'].map(get),[0,0,0,0]);
nodes['volume-effects'].value=12;nodes['volume-effects'].onchange();assert.equal(sources.length,4);
nodes.muteAll.click();assert.equal(get('effects'),.12);
nodes['shake-1'].click();nodes.bulletCam.checked=false;nodes.bulletCam.onchange();
const reload=test(stored());assert.equal(reload.get('effects'),.12);
assert.equal(reload.access.shake,.38);assert.equal(reload.access.bulletCam,false);
nodes.resetAudio.click();assert.equal(get('effects'),1);
nodes['shake-0'].click();assert.equal(access.shake,0);
const p={x:0,y:0,z:0},z={x:-10,y:1.6,z:0},hero={},world={};
nodes.muteAll.click();access.speak(z,'zombie',1,'Zombie 1',z,5.4);access.update(p,0);
assert.equal(nodes.speechName.textContent,'Zombie 1');assert.equal(nodes.speechDirection.textContent,'→');
ctx.currentTime=1.33;access.update(p,Math.PI);
assert.match(nodes.speechText.textContent,/soldi/);assert.equal(nodes.speechDirection.textContent,'←');
access.speak(hero,'hero',1,'Edo Ramo',null,2,.15);access.update(p,0);
assert.equal(nodes.speechName.textContent,'Zombie 1');
ctx.currentTime=1.56;access.update(p,0);assert.equal(nodes.speechName.textContent,'Edo Ramo');
assert(nodes.speechDirection.hidden);
access.speak(world,'world','audio-boss/world_1.wav','Boss',z,7);
ctx.currentTime=4;access.update(p,0);assert.match(nodes.speechText.textContent,/artist/);
access.finish(world);access.update(p,0);assert.equal(nodes.speechName.textContent,'Zombie 1');
z.x=42;access.update(p,0);assert(nodes.bossSpeech.hidden);
access.clear();nodes['captions-off'].click();access.speak(world,'boss','Line','Boss',null,2);
access.update(p,0);assert(nodes.bossSpeech.hidden);
nodes['captions-all'].click();
for(const [kind,count,pattern] of [['hero',8,'audio-player/taunt_'],['zombie',5,'audio-zombie/zombie_'],['world',3,'audio-boss/world_']]){
 for(let i=1;i<=count;i++){
  const id=kind==='world'?pattern+i+'.wav':i;
  access.speak(hero,kind,id,'Speaker',null,1);access.update(p,0);
  assert(!nodes.bossSpeech.hidden&&nodes.speechText.textContent,kind+' '+i);access.finish(hero);
 }
}
assert(read('combat.js').includes('window.UTAccess?.bulletCam!==false'));
assert(!read('main.js').includes('audio.destination'));
console.log('OK · independent gains, exclusive previews, restore, mute, shake, bullet camera and timed captions for all recordings');
