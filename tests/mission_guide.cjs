/* Guida agli obiettivi: cerchi, frecce e ripresa; mani libere anche dopo una partita precedente. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const f of ['prop-kit','stages','satire-props','parliament','worlds','hands','mission-guide'])require('../build_apk/assets/'+f+'.js');
const kinds=['house','house','house','ship','ship','ship','office','office','office','parliament','parliament','parliament','parliament'];
const make=level=>{const scene=new T.Scene();return {scene,world:ArcWorld.create(kinds[level-1],scene,{level})}};
const camera=()=>{const c=new T.PerspectiveCamera(60,2,.1,80);c.position.set(1,2,3);c.quaternion.setFromEuler(new T.Euler(.1,.7,0));return c};
const playing=over=>({tasking:true,kills:0,sectorHalf:5,...over});

let shown=0;
for(let level=1;level<=13;level++){
 const made=make(level),scene=made.scene;
 made.world.tasks.forEach((tasks,sector)=>{
 // Lo stesso luogo con i cancelli aperti fino a questo settore.
 const world=Object.create(made.world,{gatesOpen:{value:sector}}),guide=UTGuide.create({scene,world}),c=camera();
 const now=tasks.filter(q=>!q.done);
 if(!now.length){guide.draw(1/60,c);assert.equal(guide.begin(c),false);guide.dispose();return}
 shown++;
 guide.draw(1/60,c);assert.equal(guide.tasks.length,now.length);
 const group=scene.getObjectByName('Guida agli obiettivi');
 for(const m of group.children){assert.equal(m.count,now.length);assert([...m.instanceMatrix.array.slice(0,16*m.count)].every(Number.isFinite))}

 // La ripresa parte una volta all'ingresso, inquadra tutto ciò che promette e restituisce la camera com'era.
 const p=c.position.clone(),q=c.quaternion.clone();
 assert.equal(guide.due(playing({tasking:false})),false);assert(guide.due(playing()));assert(guide.begin(c));
 let t=0;const seen=new Set();
 while(guide.film(1/30,c)){t+=1/30;seen.add(guide.place);assert(guide.caption);assert(c.position.toArray().every(Number.isFinite));assert(t<8,'ripresa troppo lunga')}
 assert.equal(seen.size,Math.min(3,now.length));assert(c.position.equals(p)&&c.quaternion.equals(q));assert(!guide.touring);
 assert.equal(guide.due(playing()),false);
 // Finiti gli zombi del settore, si mostra ciò che resta, una volta sola.
 assert(guide.due(playing({kills:5})));assert.equal(guide.due(playing({kills:6})),false);
 // Un tocco la salta.
 guide.begin(c);guide.film(1/60,c);guide.skip(c);assert(!guide.touring&&c.position.equals(p));
 guide.dispose();assert(!scene.getObjectByName('Guida agli obiettivi'));
 // In due la partita non si ferma.
 const online=UTGuide.create({scene,world,quiet:true});assert.equal(online.due(playing()),false);assert.equal(online.begin(c),false);online.dispose();
 });
}
assert(shown>=13,'troppo pochi settori con obiettivi: '+shown);

// Il giocatore resta lo stesso da una partita all'altra, l'orologio del mondo riparte da zero:
// aver sparato per ultimo in una partita lunga non deve bloccare le mani nella successiva.
{
 const near=w=>w.tasks.flat().find(q=>q.kind==='turn'||q.kind==='type');
 const old=make(3).world,fresh=make(3).world,q=near(old),r=near(fresh);
 const p={x:q.x,z:q.z,y:q.y,hp:100,speed:0};
 for(let i=0;i<60*40;i++)old.update(1/60,[p]);
 old.takeHands(p);assert.equal(old.workAt(p),null);
 assert.equal(fresh.workAt(p),r,'mani occupate dalla partita precedente');
 // Vale anche a un passo e mezzo dal volante, non solo sul punto esatto.
 for(let a=0;a<6.28;a+=.5)assert.equal(fresh.workAt({...p,x:r.x+Math.sin(a)*1.45,z:r.z+Math.cos(a)*1.45}),r);
}
console.log('mission_guide: ok');
