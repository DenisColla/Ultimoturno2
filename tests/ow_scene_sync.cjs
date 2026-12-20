/* node tests/ow_scene_sync.cjs · Mondo aperto 2.0: stato del mondo in co-op (docs/V2_0.md §5.5).
 * L'host distrugge (crolli, stadi di danno, prop, power-up), serializza sceneFrame() a 20 Hz in JSON,
 * metà dei pacchetti va persa; l'ospite applica applyScene() e deve convergere. Dimensione massima
 * del frame ≤ 1,2 KB, frame malformati rifiutati senza eccezioni. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['openworld','worlds'])require('../build_apk/assets/'+name+'.js');
const host=ArcWorld.create('openworld',new T.Scene(),{}),guest=ArcWorld.create('openworld',new T.Scene(),{});
const HS=host.open.structures,GS=guest.open.structures,HP=host._props,GP=guest._props;
let seed=12345;const rnd=()=>(seed=(Math.imul(seed,1103515245)+12345)>>>0)/4294967296;
const fx={dust:0,debris:0,lights:[],collapseDust(){this.dust++},propDebris(){this.debris++},killLight(i){this.lights.push(i)}};
const player={x:0,y:0,z:14};
let sent=0,lost=0,maxBytes=0,frames=0;
function net(loss=.5){
 const f=host.sceneFrame();
 assert(host.validScene(f),'frame dell\'host non valido');
 const json=JSON.stringify(f);maxBytes=Math.max(maxBytes,Buffer.byteLength(json));sent++;frames++;
 if(rnd()<loss){lost++;return}
 assert.equal(guest.applyScene(JSON.parse(json),fx),true);
}
function step(n=1,loss=.5){
 for(let i=0;i<n;i++){
  for(let k=0;k<3;k++){host.update(1/60,[player]);guest.update(1/60,[player])}
  net(loss);
 }
}
const onFace=(rec,y=1.5)=>({x:rec.x+(rec.sz/2+.02)*rec.s,y,z:rec.z+(rec.sz/2+.02)*rec.c});
// ---- 1. Frame a riposo: vuoto, valido, piccolo
{
 const f=host.sceneFrame();
 assert.equal(f.length,5);assert.deepEqual(f[0],[]);assert.deepEqual(f[1],[]);
 assert.equal(typeof f[3],'string','bitset nel primo frame');assert.equal(f[3].length,Math.ceil(HP.length/6));
 assert(guest.applyScene(JSON.parse(JSON.stringify(f)),fx));
 assert.deepEqual(host.sceneFrame()[2],null,'power-up ripetuti senza cambiamenti');
}
// ---- 2. Partita: l'host devasta, l'ospite riceve metà dei pacchetti
const near=HS.filter(s=>!s.landmark&&s.block>=0&&Math.hypot(s.x,s.z-14)<80).slice(0,6);
{
 const sites=host.open.powerSites;
 host.open.setPowers([0,1,5,2,9,7,14,0,22,9]);
 for(let round=0;round<30;round++){
  const rec=HS[(round*37+11)%HS.length];
  if(!rec.landmark&&!rec.collapsed)host.blast(onFace(rec),1,1.6);
  for(let b=0;b<4;b++){const p=HP[(round*131+b*397)%HP.length];if(!p.destroyed)host.open.hitProp(p,1e4,{propBreaks:[]})}
  if(round%5===2){const r=HS[(round*53+7)%HS.length];if(!r.landmark)host.open.collapseStructure(r.id)}
  if(round===10)host.open.takePower(5);
  if(round===20)host.open.setPowers([30,3,31,4,32,6]);
  step(1);
 }
 // Burst: 20 collapses in one frame (worst case for the C list), the queue drains one per frame.
 for(const r of HS.filter(s=>!s.landmark&&!s.collapsed).slice(40,60))host.open.collapseStructure(r.id);
 for(const r of near)host.open.collapseStructure(r.id);
 for(const r of HS.filter(s=>!s.landmark&&!s.collapsed&&s.stage===0).slice(0,20))host.blast(onFace(r),.8,1.6);
 step(1);
 // Quiet tail: the rotating windows and the 40-frame refresh fill the gaps.
 step(240);
 void sites;
}
// ---- 3. Convergenza
{
 const hc=HS.filter(s=>s.collapsed).map(s=>s.id),gc=GS.filter(s=>s.collapsed).map(s=>s.id);
 console.log('frame',frames,'persi',lost,'crolli host',hc.length,'ospite',gc.length,'byte massimi',maxBytes);
 assert.deepEqual(gc,hc,'crolli non allineati');
 for(let i=0;i<HS.length;i++)if(!HS[i].collapsed)assert.equal(GS[i].stage,HS[i].stage,'stadio '+i);
 const hb=HP.filter(p=>p.destroyed).map(p=>p.id),gb=GP.filter(p=>p.destroyed).map(p=>p.id);
 console.log('prop distrutte host',hb.length,'ospite',gb.length);
 assert.deepEqual(gb,hb,'prop non allineate');
 assert.deepEqual(guest.open.powerList().slice(),host.open.powerList().slice(),'power-up non allineati');
 assert.equal(guest.open.navRevision>0,true);
 // Guest nav agrees on the freed cells around the collapses.
 const hn=host.open._nav,gn=guest.open._nav;hn.relabel();gn.relabel();
 let diff=0;for(let i=0;i<hn.free.length;i++)if(hn.free[i]!==gn.free[i])diff++;
 assert.equal(diff,0,'navigazione diversa: '+diff+' celle');
 assert(fx.dust>0&&fx.dust<=near.length+4,'polvere dei crolli vicini '+fx.dust);
 assert(maxBytes<=1200,'frame troppo grande: '+maxBytes);
}
// ---- 4. Frame malformati
{
 const ok=host.sceneFrame(),B=Math.ceil(HP.length/6);
 const bad=[null,undefined,0,'x',{},[],[[],[],null,null],[[],[],null,null,0,0],
  [[-1],[],null,null,0],[[HS.length],[],null,null,0],[[1.5],[],null,null,0],[['3'],[],null,null,0],
  [[],[3],null,null,0],[[],[3,0],null,null,0],[[],[3,3],null,null,0],[[],[HS.length,1],null,null,0],
  [[],[],[1],null,0],[[],[],[1,10],null,0],[[],[],[host.open.powerSites.length,1],null,0],[[],[],'1,2',null,0],
  [[],[],null,'A'.repeat(B-1),0],[[],[],null,'A'.repeat(B-1)+'*',0],[[],[],null,7,0],
  [[],[],null,null,65536],[[],[],null,null,-1],[[],[],null,null,NaN],[[],[],null,null,'1'],
  [new Array(25).fill(1),[],null,null,0],[[],new Array(50).fill(1),null,null,0],[[],[],new Array(62).fill(1),null,0]];
 for(const f of bad){
  assert.equal(guest.validScene(f),false,'accettato: '+JSON.stringify(f));
  assert.equal(guest.applyScene(f,fx),false);
 }
 assert.equal(guest.validScene(JSON.parse(JSON.stringify(ok))),true);
 assert.equal(guest.validScene([[],[],null,'A'.repeat(B),0]),true);
}
// ---- 5. Nessun oggetto THREE nel tick di rete (sceneFrame + applyScene a regime)
{
 const names=['Vector3','Matrix4','Quaternion','Euler','Color','Object3D','Mesh','InstancedMesh','BufferGeometry'],orig={};let built=0;
 for(const k of names){const C=orig[k]=T[k];T[k]=class extends C{constructor(...a){super(...a);built++}}}
 let t=0;
 try{const t0=process.hrtime.bigint();for(let i=0;i<400;i++){const f=host.sceneFrame();guest.applyScene(f,null)}t=Number(process.hrtime.bigint()-t0)/1e6/400}
 finally{for(const k of names)T[k]=orig[k]}
 console.log('sceneFrame+applyScene',t.toFixed(4),'ms, oggetti THREE',built);
 assert.equal(built,0);assert(t<.2,'tick di rete '+t);
}
host.dispose();guest.dispose();
console.log('ow scene sync ok');
