/* Luce e leggibilità: scene schiarite, acqua solo dove serve, codice dei colori, manifesti sui muri. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const n of ['stages','satire-props','paper-fx','parliament','worlds'])require('../build_apk/assets/'+n+'.js');
const kinds=['house','house','house','ship','ship','ship','office','office','office','parliament','parliament','parliament','parliament'];
const wet=[1,4,6,10],hsl={};let seen=0;
for(let level=1;level<=13;level++){
 const scene=new T.Scene(),world=ArcWorld.create(kinds[level-1],scene,{level}),light=world.journey.light;
 assert(light&&light.sky>=1.5&&light.lamp>=1&&light.reach>=9.5,'luce del livello '+level);
 assert.equal(world.wet,wet.includes(level),'pavimento bagnato al livello '+level);
 // Red and orange lights are reserved to threats: no glowing part of the place uses them.
 const reds=[];
 scene.traverse(o=>{
  for(const m of [].concat(o.material||[])){
   const lit=m.isMeshBasicMaterial||m.emissive&&m.emissiveIntensity*m.emissive.getHex()>0;
   if(!lit||!o.isInstancedMesh||!o.instanceColor)continue;
   const c=new T.Color();seen+=o.count;
   for(let i=0;i<o.count;i++){o.getColorAt(i,c);c.getHSL(hsl);if(hsl.s>.75&&hsl.l>.3&&(hsl.h<.035||hsl.h>.97))reds.push((o.name||m.name||'?')+' #'+c.getHexString())}
  }
 });
 assert.deepEqual([...new Set(reds)],[],'luci rosse al livello '+level);
 world.dispose?.();
}
assert(seen>300,'luci controllate: '+seen);
console.log('OK luce · 13 livelli schiariti, acqua solo in 1, 4, 6 e 10, rosso riservato alle minacce');
