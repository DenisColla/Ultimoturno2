/* Oggetti politici: posti liberi, appoggiati al pavimento, eventi di rottura, carrello in movimento. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const n of ['stages','satire-props','paper-fx','parliament','worlds'])require('../build_apk/assets/'+n+'.js');
const S=globalThis.UTSatire,kinds=['house','house','house','ship','ship','ship','office','office','office','parliament','parliament','parliament','parliament'];
const seen=new Set();let bad=0;
for(let level=1;level<=13;level++){
 const world=ArcWorld.create(kinds[level-1],new T.Scene(),{level}),list=world._props.filter(p=>p.satire),errors=[];
 const own=new Set(['safe','atm','briefcase','urn','folders','speaker','stamp','podium','propaganda','terminal']);
 const solids=world._solids||[];
 for(const p of list){
  seen.add(p.satire);assert(S.RULES[p.satire]||p.satire==='panel',p.satire);
  if(!own.has(p.satire))continue;
  const b=p.bounds,cx=(b.x1+b.x2)/2,cz=(b.z1+b.z2)/2,name=p.satire+' ['+cx.toFixed(1)+','+cz.toFixed(1)+']';
  for(const [x,z] of [[b.x1,b.z1],[b.x2,b.z1],[b.x1,b.z2],[b.x2,b.z2]])
   if(Math.abs(world.support(x,z,b.y1+.05)-b.y1)>.03||world.bloodFloor(x,z,b.y1+.05)<b.y1-.05)errors.push(name+' fuori dal pavimento');
  for(const o of solids)if(o.prop!==p&&!o.propOnlyRay&&o.x1<b.x2-.02&&o.x2>b.x1+.02&&o.z1<b.z2-.02&&o.z2>b.z1+.02&&o.y1<b.y2-.05&&o.y2>b.y1+.05)
   errors.push(name+' dentro un ostacolo ['+[o.x1,o.x2,o.z1,o.z2].map(v=>v.toFixed(1))+']');
  // Raggiungibile a piedi: almeno un lato libero.
  if(!Array.from({length:8},(_,i)=>i*Math.PI/4).some(a=>world.canSpawnAt({x:cx+Math.sin(a)*1.15,y:b.y1,z:cz+Math.cos(a)*1.15})))errors.push(name+' chiuso');
 }
 const broken=[];world.onSatire=b=>broken.push(b.satire);
 const money=list.find(p=>S.RULES[p.satire]?.greed);
 assert(money,'nessun oggetto pieno di soldi al livello '+level);
 const out=world.hitProp(money.id,5);assert.equal(out.propBreaks[0].kind,'chip');assert.equal(broken.length,0);
 world.hitProp(money.id,500);assert.deepEqual(broken,[money.satire]);assert.equal(world.breakProp(money.id),null);
 const c=world.convoy;
 if(c){
  for(let s=0;s<=c.length;s+=.5){
   world.setConvoy(s);
   if(!world.canSpawnAt({x:c.x,y:c.k*world.storeyHeight,z:c.z}))errors.push('carrello contro un ostacolo ['+c.x.toFixed(1)+','+c.z.toFixed(1)+']');
  }
  world.setConvoy(c.length/2);
  const hit=world.probe({x:c.x,y:1,z:c.z+3},{x:0,y:0,z:-1},6);assert.equal(hit.prop,c.prop,'il carrello mobile riceve i colpi dove si trova');
  world.breakProp(c.prop.id);assert.equal(c.group.parent,null);
 }
 console.log(level,list.length,errors.length?'\n  '+errors.join('\n  '):'ok');bad+=errors.length;
 world.dispose();
}
for(const k of Object.keys(S.RULES))assert(seen.has(k),'mai usato: '+k);
// Carta: riserva fissa, si posa, svanisce, stesso risultato con lo stesso seme.
{
 const run=()=>{let s=7;const r=()=>(s=s*16807%2147483647)/2147483647,g=new T.Group();
  const fx=UTPaperFX.create(T,g,{bloodFloor:()=>0,bloodDistance:(p,d,m)=>m},r);
  const n=fx.spawn('money',{x:0,y:1,z:0},{x:0,y:1,z:-3});assert(n>40);assert.equal(fx.count,n);
  let sum=0;for(let i=0;i<240;i++)fx.step(1/60);
  const o=fx._pools[0];for(let i=0;i<n;i++){assert.equal(o.rest[i],1,'una mazzetta non si è posata');assert(Math.hypot(o.p[i*3],o.p[i*3+2])<8);sum+=o.p[i*3]}
  for(let i=0;i<20;i++)fx.spawn('ballots',{x:0,y:1,z:0});assert(fx.count<=290);
  for(let i=0;i<1300;i++)fx.step(1/60);assert.equal(fx.count,0);assert(o.mesh.visible===false);fx.dispose();return sum};
 assert.equal(run(),run());
}
assert.equal(bad,0);console.log('satire_props ok');
