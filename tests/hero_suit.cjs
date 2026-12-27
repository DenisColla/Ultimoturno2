/* node tests/hero_suit.cjs · Figure fotografiche di Edo, Salo, Aaron e Skanderbeg: dati validi, pesi, mandibola,
 * pieghe che seguono le articolazioni, tinte del guardaroba, giubbotto chiuso e senza bordi sul braccio. */
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const assets=path.resolve(__dirname,'../build_apk/assets');
global.window=globalThis;
const store=new Map();global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const T=global.THREE=require(path.join(assets,'three.js'));
T.TextureLoader.prototype.load=file=>{assert(fs.existsSync(path.join(assets,file)),file);return new T.Texture()};
for(const name of ['actor-data','hero-edo-data','hero-salo-data','hero-aaron-data','hero-skan-data','hero-suit','roster','arcade-fx','reload-rig','damage-look','enemy-rigs','wardrobe','upgrades',
 'sword-pose','sword-moves','skanderbeg','actors'])require(path.join(assets,name+'.js'));
const main=fs.readFileSync(path.join(assets,'main.js'),'utf8'),HEROES=eval(main.split('const HEROES = ')[1].split('];')[0]+']');
let bytes=0;
for(const id of Object.keys(UTHeroSuit.IDS)){
 assert(UTHeroSuit.has(id),id+' senza figura');
 const base=HEROES.find(h=>h.id===id),look=pick=>UTWardrobe.compose(base,pick||(base.sword?[0,0,0,0,0]:[0,0,0,0,0]));
 const actor=ArcActors.create(look(),false),mesh=actor.root.getObjectByName('Figura di '+id);
 assert(mesh?.isSkinnedMesh,id);const g=mesh.geometry,at=g.attributes,n=at.position.count;
 const tris=g.index.count/3;assert(tris>12000&&tris<20000,id+' '+tris);bytes+=fs.statSync(path.join(assets,'hero-'+UTHeroSuit.IDS[id]+'-data.js')).size;
 g.computeBoundingBox();const b=g.boundingBox;
 assert(b.min.y>-.08&&b.min.y<.04,id+' piedi '+b.min.y);assert(b.max.y>1.65&&b.max.y<2.05,id+' testa '+b.max.y);
 for(let i=0;i<n;i++){let w=0;for(let k=0;k<4;k++){w+=at.skinWeight.getComponent(i,k);assert(at.skinIndex.getComponent(i,k)<mesh.skeleton.bones.length)}assert(Math.abs(w-1)<.01,id+' peso '+i)}
 for(let i=0;i<g.index.count;i++)assert(g.index.getX(i)<n);
 // Mandibola: scende solo una parte del volto, sotto la bocca.
 const jaw=g.morphAttributes.position[0];let moved=0;
 for(let i=0;i<n;i++)if(jaw.getY(i)<-.001){moved++;assert(at.position.getY(i)<b.max.y&&at.position.getY(i)>b.max.y-.42,id+' mandibola')}
 assert(moved>40&&moved<n*.2,id+' mandibola '+moved);
 // Solo mani del corpo comune, vestito disegnato spento.
 const body=actor.root.getObjectByName('body');assert(body.geometry.index.count/3<6000);assert.equal(actor.root.getObjectByName('cloth').visible,false);
 // Pieghe: crescono quando il ginocchio si chiude.
 const st={x:0,y:0,z:0,vx:0,vz:0,yaw:0,speed:0};for(let i=0;i<20;i++)actor.update(1/60,st);
 mesh.onBeforeRender();const f=mesh.material.userData.folds.foldAmount.value,still=Math.max(f[2],f[3]);let most=0;
 st.speed=st.vz=4;for(let i=0;i<60;i++){st.z+=4/60;actor.update(1/60,st);mesh.onBeforeRender();most=Math.max(most,f[2],f[3])}
 assert(most>still+.2,id+' pieghe '+still+' '+most);
 // Giubbotto: nasce alla prima richiesta, si toglie, resta sul tronco.
 assert(!actor.root.getObjectByName('Giubbotto in Kevlar'));actor.setVest(false);assert(!actor.root.getObjectByName('Giubbotto in Kevlar'));
 actor.setVest(true);const vest=actor.root.getObjectByName('Giubbotto in Kevlar');assert(vest.visible);
 const v=vest.geometry.attributes,bones=mesh.skeleton.bones;
 for(let i=0;i<v.position.count;i++){assert(Number.isFinite(v.position.getX(i)+v.position.getY(i)+v.position.getZ(i)));let w=0;
  for(let k=0;k<4;k++){const q=v.skinWeight.getComponent(i,k);w+=q;if(q)assert(['spine','hips','neck'].includes(bones[v.skinIndex.getComponent(i,k)].name),id+' giubbotto sul braccio')}
  assert(Math.abs(w-1)<1e-3);assert(Math.abs(v.position.getX(i))<.27&&Math.abs(v.position.getZ(i))<.30,id+' giubbotto largo')}
 actor.setVest(false);assert.equal(vest.visible,false);
 // Schiena: la maglia fino a quasi metà spalla non segue le braccia, e in mira il busto resta in piedi.
 {
  const J=bones.map(q=>q.name),shoulder=mesh.skeleton.boneInverses[J.indexOf('armL')].clone().invert().elements,reach=Math.abs(shoulder[12]),pit=shoulder[13]-.13;let cloth=0;
  for(let i=0;i<n;i++)if(Math.abs(at.position.getX(i))<reach*.45&&at.position.getY(i)>pit+.04){cloth++;for(let k=0;k<4;k++)if(/^(arm|fore)/.test(J[at.skinIndex.getComponent(i,k)]))assert.equal(at.skinWeight.getComponent(i,k),0,id+' schiena agganciata al braccio')}
  assert(cloth>300,id+' '+cloth);
 }
 if(!base.sword){
  const aim=ArcActors.create(look(),false),p=k=>aim.root.getObjectByName(k).getWorldPosition(new T.Vector3());aim.equip('pistol');
  for(const [speed,limit] of [[0,5],[2.4,12]])for(const side of [-1.5,0,1.5]){
   const go={x:0,y:0,z:0,vx:0,vz:speed,yaw:0,speed,aimYaw:0,aimPitch:0,aiming:true,aimTarget:{x:side,y:1.4,z:4}};
   for(let i=0;i<90;i++){go.z+=speed/60;go.aimTarget.z=go.z+4;aim.update(1/60,go)}
   aim.root.updateMatrixWorld(true);const up=p('neck').sub(p('spine')),lean=Math.atan2(Math.hypot(up.x,up.z),up.y)*180/Math.PI;
   assert(lean<limit,id+' busto inclinato '+lean.toFixed(1)+' a '+speed);
  }
  aim.dispose();
  const tinted=ArcActors.create(look([1,1,0,0,0]),false).root.getObjectByName('Figura di '+id).material.userData.folds;
  assert.equal(mesh.material.userData.folds.shirtTone.value.w,0);assert.equal(tinted.shirtTone.value.w,1);assert.equal(tinted.pantsTone.value.w,1);
 }
 actor.dispose();
}
assert(bytes<4.2e6,'peso dei dati '+bytes);
console.log('Figure degli eroi: 4 mesh, pesi, mandibola, pieghe, tinte e giubbotto OK ·',(bytes/1e6).toFixed(2),'MB');
