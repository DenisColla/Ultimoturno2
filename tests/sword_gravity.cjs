/* A single vertex grazing the floor does not imply the rest of a cut
 * actually lies down. Reproduce the level 4 claw pose on the real decks. */
'use strict';
const assert=require('node:assert/strict');
const root='../build_apk/assets/';
global.window=globalThis;
const T=global.THREE=require(root+'three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['roster','reload-rig','actor-data','worlds','parliament','arcade-fx','damage-look','enemy-rigs','actors','sword-fx']){
 require(root+name+'.js');
}
const v=new T.Vector3(),n=new T.Vector3(),d=new T.Vector3(),at=new T.Vector3();
function support(m,y,caption){
 const g=m.geometry,{position,layer}=g.attributes,ys=[];
 let min=Infinity;
 for(let j=0;j<g.drawRange.count;j++){
  const i=g.index.array[j];
  const h=v.fromBufferAttribute(position,i).applyQuaternion(m.quaternion).add(m.position).y-y;
  min=Math.min(min,h);
  if(layer.getW(i)!==4)ys.push(h);
 }
 ys.sort((a,b)=>a-b);
 const q=ys[Math.floor(ys.length*.25)],med=ys[Math.floor(ys.length*.5)];
 assert(m.visible&&Math.abs(min)<.01,caption+' contact '+min);
 assert(q<.255&&med<.34,caption+' body hovering '+q+' / '+med);
}
function exercise(kind,deck=0,stair=null){
 const scene=new T.Scene(),map=ArcWorld.create(kind,scene,{stage:4});
 const p=kind==='ship'?{x:0,y:deck*map.storeyHeight,z:-5}:{...map.spawn};
 if(stair!==null){
  map.openSectorGate(true);
  const {start,end}=map.stairs[0];
  p.x=start.x+(end.x-start.x)*stair;p.z=start.z;
  p.y=map.footHeight(p.x,p.z,start.y+stair*(end.y-start.y));
 }else if(kind==='ship'&&!deck)assert.equal(map.room(p),'Corridoi di servizio');
 assert.equal(map.bloodFloor(p.x,p.z,p.y),p.y);
 global.document={createElement:()=>({getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
 })})};
 const model=ArcActors.create(ARCADE_BODIES.zombies[0],true);
 model.damageLook.prepare();delete global.document;
 const e={p,id:1,scale:1,model,hp:0,yaw:Math.PI};
 const cuts=UTSwordFX.create(scene,map,{});
 const group=scene.getObjectByName('Tagli · spada');
 const pieces=group.children.filter(m=>m.name.startsWith('Sezione'));
 try{
  for(const [i,x] of [1,-1,0].entries()){
   const caption=kind+' deck '+deck+' stair '+stair+' cut '+i;
   for(let j=0;j<30;j++)model.update(1/60,{...p,yaw:e.yaw,speed:0,swing:.45,footHeight:map.footHeight});
   at.set(p.x,p.y+1.23,p.z);n.set(x,.55,0).normalize();d.set(x?-x:1,x?-1:0,.08).normalize();
   assert(cuts.hit(e,at,n,d,i!==1,true),caption);
   const upper=pieces[i*2],lower=pieces[i*2+1],start=upper.position.y;
   for(let j=0;j<6;j++)cuts.update(.05);
   assert(upper.position.y<start-.10,caption+' falls under gravity');
   for(let j=0;j<34;j++)cuts.update(.05);
   for(const m of [upper,lower]){
    const y=map.bloodFloor(m.position.x,m.position.z,p.y+(stair===null?0:1));
    support(m,y,caption+' '+m.name);
    const rest=m.position.clone();
    for(let j=0;j<20;j++)cuts.update(1/60);
    assert(rest.equals(m.position),caption+' remains stable');
   }
  }
 }finally{cuts.dispose();model.dispose();map.dispose()}
 console.log('PASS sword gravity',kind,deck,stair??'flat');
}
exercise('ship');exercise('ship',1);
for(const f of [.12,.4,.5,.75,.9])exercise('ship',0,f);
for(const kind of ['house','office','parliament','empty'])exercise(kind);
