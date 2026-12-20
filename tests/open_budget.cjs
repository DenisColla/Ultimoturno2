/* node tests/open_budget.cjs · Mondo aperto 1.9.0, costi per fotogramma (docs/OPEN_WORLD.md §2):
 * componenti della griglia di navigazione unite localmente quando si rompe una prop,
 * matrici statiche della città calcolate una sola volta, equipaggiamento del Corazzato
 * raggruppato in meno draw call. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['roster','reload-rig','actor-data','openworld','worlds','arcade-fx','damage-look','enemy-rigs','sword-pose','actors'])
 require('../build_apk/assets/'+name+'.js');
const ms=f=>{const t=process.hrtime.bigint();f();return Number(process.hrtime.bigint()-t)/1e6};

// ---- 1. Navigation components: local merge == full relabel after every break
{
 const scene=new T.Scene(),world=ArcWorld.create('openworld',scene),nav=world.open._nav;
 // Same partition: a bijection between the local labels and a fresh pass.
 function samePartition(){
  const local=Int32Array.from(nav.comp),main=nav.main;
  nav.relabel();
  const fresh=nav.comp,ab=new Map(),ba=new Map();
  for(let i=0;i<local.length;i++){
   const a=local[i],b=fresh[i];
   if(!a||!b){assert.equal(a,b,'cella '+i+' libera solo in un etichettamento');continue}
   if(ab.has(a))assert.equal(ab.get(a),b,'componente divisa');else ab.set(a,b);
   if(ba.has(b))assert.equal(ba.get(b),a,'componenti non unite');else ba.set(b,a);
  }
  assert.equal(ab.get(main),nav.main,'componente principale diversa');
 }
 let state=7;const rnd=()=>(state=(state*1103515245+12345)>>>0)/4294967296;
 const props=world._props.slice().sort(()=>rnd()-.5).slice(0,90);
 let local=0,costLocal=0;const ring=[];
 for(const p of props){
  costLocal+=ms(()=>world.breakProp(p.id));
  if(!nav.dirty)local++;
  // The next query must not pay a full pass.
  costLocal+=ms(()=>world.open.spawnRing(p.bounds.x1,p.bounds.z1,24,45,ring,4));
  if(local%15===0)samePartition();
 }
 samePartition();
 assert(local>=props.length*.9,'unione locale usata solo '+local+' volte su '+props.length);
 const full=ms(()=>nav.relabel());
 console.log('rotture di prop: '+local+'/'+props.length+' unite localmente, '+(costLocal/props.length).toFixed(2)+
  ' ms per rottura + spawnRing, rietichettatura completa '+full.toFixed(2)+' ms');
 world.dispose();
}

// ---- 2. Static city: matrices composed once, still correct
{
 const scene=new T.Scene();scene.matrixAutoUpdate=false;   // as main.js
 const world=ArcWorld.create('openworld',scene);
 const root=scene.getObjectByName('openworld');
 let total=0,auto=[];
 root.traverse(o=>{total++;if(o.matrixAutoUpdate)auto.push(o.name)});
 assert.deepEqual(auto,['Cielo della città'],'oggetti ancora aggiornati a ogni fotogramma');
 scene.updateMatrixWorld();
 const check=new T.Matrix4();let checked=0;
 root.traverse(o=>{
  if(o===root||!o.isMesh||checked>200)return;
  check.compose(o.position,o.quaternion,o.scale).premultiply(o.parent.matrixWorld);
  for(let i=0;i<16;i++)assert(Math.abs(check.elements[i]-o.matrixWorld.elements[i])<1e-6,'matrice errata: '+o.name);
  checked++;
 });
 // Objects added later (decals) keep their own updates.
 const extra=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());extra.position.set(3,4,5);root.add(extra);
 scene.updateMatrixWorld();assert.equal(extra.matrixWorld.elements[13],4);root.remove(extra);
 for(let i=0;i<30;i++)scene.updateMatrixWorld();
 const each=ms(()=>{for(let i=0;i<300;i++)scene.updateMatrixWorld()})/300;
 console.log('matrici: '+total+' oggetti, '+checked+' controllati, updateMatrixWorld '+each.toFixed(3)+' ms');
 assert(each<.25,'updateMatrixWorld troppo lento: '+each.toFixed(3)+' ms');
 world.dispose();
}

// ---- 3. Armoured gear: plain plates share one draw per bone group
{
 global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})})};
 const m=ArcActors.create(ARCADE_BODIES.zombies[0],true,1,{kinds:true});
 delete global.document;
 const calls=()=>{let n=0;m.root.traverseVisible(o=>{if(o.isMesh)n++});return n};
 const counts={};
 for(const k of ['normal','armored','brute','hound','sentinel']){m.setKind(k,1);m.setShield?.(k==='sentinel');counts[k]=calls()}
 assert(counts.armored-counts.normal<=8,'Corazzato: '+(counts.armored-counts.normal)+' draw call di equipaggiamento');
 const cuirass=m.root.getObjectByName('armored-cuirass');
 assert.equal(cuirass.children.length,1,'corazza non unita');
 const mesh=cuirass.children[0];
 assert(mesh.material.vertexColors&&mesh.geometry.attributes.color,'colori per vertice assenti');
 // Iron and rust keep their own tints inside the merged plate.
 const c=mesh.geometry.attributes.color,tints=new Set();
 for(let i=0;i<c.count;i++)tints.add(c.getX(i).toFixed(3)+c.getY(i).toFixed(3));
 assert(tints.size>=3,'tinte perse nella corazza');
 console.log('draw call per corpo: '+JSON.stringify(counts));
 m.dispose?.();
}

// ---- 4. 2.0 (docs/V2_0.md §3.5): world.update with interiors, beacons, collapse queue; limits
{
 const scene=new T.Scene();scene.matrixAutoUpdate=false;
 const world=ArcWorld.create('openworld',scene),open=world.open,H=open.houses;
 assert(world._props.length<=1800,'prop '+world._props.length);
 assert(open.structures.length<=480,'strutture '+open.structures.length);
 const flat=[];for(let i=0;i<30;i++)flat.push(H[(i*5)%H.length].site,i%10);open.setPowers(flat);
 const a={x:0,y:0,z:0},b={x:0,y:0,z:0},actors=[a,b];
 const place=f=>{const h=H[(f>>7)%H.length],t=f/40;a.x=h.door.x+Math.sin(t)*9;a.z=h.door.z+Math.cos(t)*9;b.x=a.x+4;b.z=a.z-3};
 for(let f=0;f<600;f++){place(f);world.update(1/60,actors)}
 const names=['Vector3','Vector2','Matrix4','Quaternion','Euler','Color','Object3D','Mesh','InstancedMesh','BufferGeometry','Box3','Sphere'],orig={};let built=0;
 for(const k of names){const C=orig[k]=T[k];T[k]=class extends C{constructor(...q){super(...q);built++}}}
 let each=0;
 try{
  const t=process.hrtime.bigint();
  for(let f=600;f<6600;f++){place(f);world.update(1/60,actors)}
  each=Number(process.hrtime.bigint()-t)/1e6/6000;
 }finally{for(const k of names)T[k]=orig[k]}
 console.log('update 2.0: '+each.toFixed(4)+' ms per fotogramma (2 giocatori, interni e power-up), oggetti THREE '+built+', stanze attive '+open._interiors.active);
 assert.equal(built,0,'world.update crea oggetti THREE');
 assert(each<=.3,'world.update troppo lento: '+each.toFixed(3)+' ms');
 world.dispose();
}
console.log('open budget ok');
