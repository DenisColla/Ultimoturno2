/* Archivio: un documento raggiungibile in ognuno dei 13 livelli, lontano dall'indizio dell'eroe, trovato una volta sola. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=global.THREE=require('../build_apk/assets/three.js');T.TextureLoader.prototype.load=()=>new T.Texture();
const store={};globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}};
for(const f of new Set(fs.readFileSync(path.join(__dirname,'stages.cjs'),'utf8').match(/\.\.\/build_apk\/assets\/[\w-]+\.js/g)))require(f);
require('../build_apk/assets/hero-stories.js');require('../build_apk/assets/dossier.js');
const kinds=['house','house','house','ship','ship','ship','office','office','office','parliament','parliament','parliament','parliament'];
assert.equal(UTDossier.ITEMS.length,13);
const before=UTDossier.ITEMS.slice(0,12).map(d=>d.text+d.title).join(' ');
for(const word of ['Saliveriscia','Sigill','Skanderbeg','Samurai'])assert(before.toLowerCase().includes(word.toLowerCase()),word+' va presentato prima del livello 13');
for(let level=1;level<=13;level++){
 const scene=new T.Scene(),world=ArcWorld.create(kinds[level-1],scene,{level}),player={...world.spawn,hp:100},told=[];
 for(const hero of ['edo','salo','aaron']){
  const avoid=UTStories.place(world,hero,level),at=UTDossier.place(world,level,avoid);
  assert(world.canSpawnAt(at),level+': punto occupato');
  assert(Math.hypot(at.x-avoid.x,at.z-avoid.z)+4*Math.abs(at.y-avoid.y)>=5,level+' '+hero+': troppo vicino all’indizio');
 }
 // Si raggiunge appena si apre il suo settore, prima dell'uscita: si riparte da ogni varco.
 const at=UTDossier.place(world,level,null),spots=['edo','salo','aaron'].map(h=>UTDossier.place(world,level,UTStories.place(world,h,level)));
 const left=new Set([at,...spots]);let from={...world.spawn};
 for(let s=0;s<world.journey.share.length&&left.size;s++){
  for(const q of [...left])if(world.route(from,q).length||Math.hypot(from.x-q.x,from.z-q.z)<1&&from.y===q.y)left.delete(q);
  if(s<world.journey.share.length-1){const old=from;world.openSectorGate();from=world.spawns.find(c=>world.route(old,c).length)||old}
 }
 assert.equal(left.size,0,level+': irraggiungibile '+JSON.stringify([...left]));
 const d=UTDossier.create({scene,world,player,level,avoid:null,tell:(e,t)=>told.push([e,t])}),kids=scene.children.length;
 d.update(.1);assert(!told.length||Math.hypot(player.x-d.at.x,player.z-d.at.z)<UTDossier.RADIUS);
 Object.assign(player,d.at);d.update(.1);d.update(.1);
 assert.equal(told.length,1);assert(told[0][1].startsWith('Archivio '+level+' / 13'),told[0][1]);
 d.dispose();assert.equal(scene.children.length,kids-1);
 const file=UTDossier.audio(level);
 if(file)assert(fs.statSync(path.join(__dirname,'../build_apk/assets',file)).size>4000&&told[0][0].original,file);
}
assert.deepEqual(UTDossier.found(),[...Array(13)].map((_,i)=>i+1));
UTDossier.keep(3);assert.equal(UTDossier.found().length,13);
store['turno.archivio']='rotto';assert.deepEqual(UTDossier.found(),[]);
console.log('Archivio: 13 documenti raggiungibili, voci e salvataggio, ok');
