/* Scaffali e server che cedono a pezzi, acqua delle fogne, volanti e tastiere, modelli fotografici. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const f of ['prop-kit','stages','satire-props','parliament','worlds','hands'])require('../build_apk/assets/'+f+'.js');
const kinds=['house','house','house','ship','ship','ship','office','office','office','parliament','parliament','parliament','parliament'];
// Il Parlamento completo, con le librerie delle ali alte, è quello delle altre modalità: qui è il numero 0.
const make=level=>level?ArcWorld.create(kinds[level-1],new T.Scene(),{level}):ArcWorld.create('parliament',new T.Scene(),{});
const blank=()=>({propBreaks:[],cells:[]});
const settle=(world,seconds=3)=>{const out=blank();for(let t=0;t<seconds;t+=1/60)world.stepFalls(1/60,out);return out.propBreaks};
const alive=st=>st.cells.filter(p=>!p.destroyed).length;

// Gli stessi mobili, con gli stessi numeri, su ogni telefono.
for(const level of [7,8,12,0]){
 const a=make(level),b=make(level),ids=w=>w._stacks.map(s=>s.cells.map(p=>[p.id,p.row,p.col,p.side,p.loose]));
 assert(a._stacks.length>1,'scaffali mancanti nel livello '+level);
 assert.deepEqual(ids(a),ids(b));

 // Il pezzo colpito si rompe da solo, il resto resta in piedi.
 const st=a._stacks.find(s=>s.rows>=4&&s.cols>=3)||a._stacks[0],top=st.cells.find(p=>p.row===st.rows-1),n=alive(st);
 const hit=a.hitProp(top.id,top.hp+1);
 assert.equal(hit.propBreaks.length,1);assert(top.destroyed);assert.equal(hit.propBreaks[0].loose,top.loose);
 assert.equal(settle(a).length,0);assert.equal(alive(st),n-1);
 // Un colpo leggero scheggia e basta.
 const other=st.cells.find(p=>!p.destroyed&&p.row===1);
 assert.equal(a.hitProp(other.id,1).propBreaks[0].kind,'chip');assert(!other.destroyed);

 // Senza base la colonna viene giù, non le vicine.
 const foot=st.cells.find(p=>p.row===0&&p.col!==top.col)||st.cells.find(p=>p.row===0),column=st.cells.filter(p=>p.col===foot.col&&p.side===foot.side);
 a.breakProp(foot.id);
 const first=blank();a.stepFalls(1/60,first);assert.equal(first.propBreaks.length,0,'il crollo deve cominciare dopo un attimo');
 settle(a);assert(column.every(p=>p.destroyed));

 // Persa quasi metà del mobile, crolla tutto e si passa.
 const whole=b._stacks.find(s=>s.rows>=4&&s.cols>=3)||b._stacks[0],need=Math.ceil(whole.cells.length*.42);
 const order=[...whole.cells].sort((p,q)=>q.row-p.row||p.id-q.id);
 for(const p of order.slice(0,need))b.breakProp(p.id);
 settle(b);assert.equal(alive(whole),0);assert(whole.solid.destroyed);

 // Al compagno arrivano solo i pezzi dell'ospite: nessun crollo calcolato in casa.
 const c=make(level);c.bindReplica(true);
 const mirror=c._stacks[a._stacks.indexOf(st)];
 for(const p of mirror.cells.filter(p=>p.row===0))c.breakProp(p.id);
 assert.equal(settle(c).length,0);assert.equal(alive(mirror),mirror.cells.length-mirror.cells.filter(p=>p.row===0).length);
}

// Acqua delle fogne: si scende di un gradino, i piedi restano sotto il pelo.
{
 const w=make(1);assert(w.basins.length>=2);
 for(const b of w.basins){
  const x=(b.x1+b.x2)/2;let wet=0;
  for(let z=b.z1+.4;z<b.z2;z+=.5){const y=w.support?.(x,z,0)??b.level-.2,l=w.waterAt(x,z,y);if(l!==null){wet++;assert(l<0&&l>-.2)}}
  assert(wet>0,'vasca senza acqua');
 }
 assert.equal(w.waterAt(999,999,0),null);assert.equal(w.waterAt((w.basins[0].x1+w.basins[0].x2)/2,(w.basins[0].z1+w.basins[0].z2)/2,2),null);
 for(let i=0;i<60;i++)w.splash(w.basins[0].x1+1,w.basins[0].z1+1,1);
 for(const level of [2,5,9,13])assert.equal(make(level).basins.length,0);
}

// Valvole e tastiere: si lavora fermi, con le mani libere, e l'oggetto risponde.
const kindsSeen=new Set();
for(let level=1;level<=13;level++){
 const w=make(level);
 w.tasks.forEach((list,sector)=>{
  list.filter(q=>q.hand).forEach(q=>{
   kindsSeen.add(q.kind);assert(['turn','type'].includes(q.kind));
   assert(!q.prop,'una valvola non si spacca');assert(Math.hypot(q.hand.x-q.x,q.hand.z-q.z)<1.1,'mani troppo lontane '+q.label);
   assert(Math.abs(q.hand.y-q.y)<1.5);
   if(sector===0){
    const p={x:q.x,y:q.y,z:q.z,hp:100,speed:0};
    assert.equal(w.workAt(p),q);assert.equal(w.workAt({...p,speed:3}),null);assert.equal(w.workAt({...p,hp:0}),null);
    for(let i=0;i<40;i++){w.workAt(p);w.update(1/60,[p])}
    assert(q.turned>.1&&q.turned<1,'il lavoro non avanza: '+q.label);
    w.takeHands(p);assert.equal(w.workAt(p),null);
   }
  });
 });
}
assert.deepEqual([...kindsSeen].sort(),['turn','type']);

// Mani: sul volante una regge sempre, sui tasti restano sulla tastiera.
{
 const {grip,keys}=UTHands;let last=[0,0];
 for(let i=0;i<=800;i++){
  const r=grip('R',i/800,{}),l=grip('L',i/800,{});
  assert(Math.max(r.closed,l.closed)>.99,'volante lasciato');
  for(const h of [r,l])assert(Number.isFinite(h.angle)&&h.lift>=-1e-9&&h.lift<.09);
  for(const s of ['L','R']){const k=keys(s,i/800,{});assert(Math.abs(k.x)<.16&&Math.abs(k.z)<.03&&k.press>=-1e-9&&k.press<.03);assert(s==='L'?k.x>0:k.x<0)}
  last=[r.angle,l.angle];
 }
}

// Modelli: dentro i limiti di un telefono, senza facce o coordinate rotte.
{
 const names=UTKit.names;assert(names.length>=66);
 for(const name of names){
  const g=UTKit.geometry(T,name);assert(g,'manca '+name);
  const p=g.attributes.position,ix=g.index.array;assert(g.index.count/3<9000,name+' troppo pesante: '+g.index.count/3);
  for(let i=0;i<ix.length;i+=97)assert(ix[i]<p.count);
  g.computeBoundingBox();assert(Number.isFinite(g.boundingBox.min.x+g.boundingBox.max.y));
 }
 assert.equal(UTKit.geometry(T,'car'),UTKit.geometry(T,'car'),'la geometria va condivisa');
}
console.log('realismo: ok');
