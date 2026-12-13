/* Immediate and delayed asset loading, physical collision removal and remote replay. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
require('../build_apk/assets/worlds.js');
const pos=(x,y,z)=>({x,y,z}),forward=pos(0,0,1),down=pos(0,-1,0);
const center=b=>pos((b.x1+b.x2)*.5,(b.y1+b.y2)*.5,(b.z1+b.z2)*.5);
const make=kind=>ArcWorld.create(kind,new T.Scene());
function verifyRemoved(world,hit,packet){
  const prop=hit.prop;
  assert.equal(packet.id,prop.id);assert.equal(packet.kind,prop.kind);
  assert(prop.destroyed&&prop.solidRefs.every(s=>s.destroyed));
  assert(packet.width>0&&packet.height>0&&packet.depth>0);
  assert.deepEqual(packet.center,center(prop.bounds));
  assert.equal(world.breakProp(prop.id),null);
}
{
  const w=make('house'),peer=make('house');
  peer.setLowQuality(true);
  for(const id of [null,'1',NaN,Infinity,-1,0,.4,99999])assert.equal(peer.breakProp(id),null);
  const a=pos(2.4,1.55,0),b=pos(a.x,a.y,3.8);
  const hit=w.probe(a,forward,4),p=hit.prop,frame=p.sill.edges;
  assert.equal(p.kind,'glass');assert(!frame.visible);
  assert(!w.clearLine(a,b));assert(!peer.clearLine(a,b));
  const packet=w.shoot(hit,'pistol').propBreaks[0];
  assert(packet.count>=30);verifyRemoved(w,hit,packet);
  assert(w.clearLine(a,b));assert.equal(w.rayDistance(a,forward,4),4);
  assert.equal(w.probe(a,forward,4),null);
  assert(frame.visible&&frame.count===1);
  assert(!w.clearLine(pos(0,1.5,0),pos(0,1.5,4)),'closed gate survives');
  assert(!w.clearLine(pos(4.3,1.5,0),pos(4.3,1.5,4)),'adjacent pane survives');
  const replay=peer.breakProp(packet.id);
  for(const k of ['id','kind','materialType','count','bounds','width','height','depth','center'])assert.deepEqual(replay[k],packet[k]);
  assert(peer.clearLine(a,b));assert.equal(peer.breakProp(packet.id),null);
  assert(!w.clearLine(pos(a.x,.65,0),pos(a.x,.65,4)),'sill survives');
  assert(w.move(a,0,3.2,.3).z<2,'broken pane does not bypass the garden gate');
  let disposed=0;
  for(const x of [frame,frame.geometry,frame.material])x.addEventListener('dispose',()=>disposed++);
  w.dispose();peer.dispose();assert.equal(disposed,3);assert.equal(w.breakProp(packet.id+1),null);
}
for(const [kind,x,y,z,sign] of [
  ['house',2.4,1.55,0,1],['house',9.7,1.5,10,-1],
  ['office',6,1.5,4,1],['ship',1,5.7,-18,-1]
]){
  const w=make(kind),origin=pos(x,y,z),dir=pos(0,0,sign);
  const hit=w.probe(origin,dir,4);
  assert.equal(hit?.prop?.kind,'glass',kind);
  const out=w.blast(hit.point),panes=out.propBreaks.filter(p=>p.kind==='glass');
  assert(panes.length>=2,kind);
  verifyRemoved(w,hit,panes.find(p=>p.id===hit.prop.id));
  assert.equal(w.blast(hit.point).propBreaks.filter(p=>p.kind==='glass').length,0);
  w.dispose();
}
// Replay the villa impact from the recording through the live event and FX paths.
{
  global.window=globalThis;
  for(const name of ['roster','actor-data','boss-encounters','combat','arcade-fx'])
    require('../build_apk/assets/'+name+'.js');
  global.ArcActors={create(){return {root:new T.Group(),update(){},dispose(){}}}};
  const scene=new T.Scene(),world=ArcWorld.create('house',scene);
  const player={x:2.4,y:0,z:0,yaw:0,vx:0,vz:0};
  const game=ArcCombat.create({scene,player,world,mode:'training',level:1});
  assert(game.prepareStage());game._setPlayTime(60);game.update(1/60);
  assert.equal(game.state().weapon,'launcher');
  const o=new T.Vector3(2.4,1.52,0),d=new T.Vector3(0,0,1);
  const pane=world.probe(o,d,3).prop;
  assert(game.fire(o,d));assert(!pane.destroyed);
  for(let i=0;i<20;i++)game.update(1/60);
  assert(pane.destroyed&&game._gore().fx.propFragments>=36);
  game.dispose();world.dispose();
}
require('../build_apk/assets/parliament.js');
for(let stage=1;stage<=4;stage++){
  const world=ArcWorld.create('parliament',new T.Scene(),{stage});
  const tables=world._props.filter(p=>p.kind==='table');
  assert(tables.length>0&&tables.every(p=>p.bounds));
  assert.equal(world.breakProp(tables[0].id).kind,'table');
  if(stage>1){
    const glass=world._props.find(p=>p.kind==='glass');
    assert(glass);
    assert.equal(world.breakProp(glass.id).kind,'glass');
  }
  world.dispose();
}
// Inspect the model overhang, then verify both surfaces and contact proxies retire.
const mockCtx=new Proxy({}, {get:()=>()=>({addColorStop(){}})});
T.TextureLoader.prototype.load=()=>new T.Texture();
global.document={createElement:()=>({getContext:()=>mockCtx}),head:{appendChild(node){
  if(/m\d{3}\.js$/.test(node.src))ArcWorld.receiveAsset(node.src.slice(-7,-3),'AA==');
  node.onload();
}}};
global.AtelierGLTFLoader=class{
  setMeshoptDecoder(){return this}
  parse(bytes,path,ok){ok({scene:new T.Group()})}
};
(async()=>{
  const w=make('house'),tables=w._props.filter(p=>p.kind==='table');
  assert.equal(tables.length,2);
  const [kitchen,dining]=tables;
  const vase=w._props.find(p=>p.kind==='vase');
  const c=center(vase.bounds),v=w.probe(pos(c.x,c.y+1,c.z),down,2);
  assert.equal(v.prop,vase);const debris=w.shoot(v,'pistol').propBreaks[0];
  assert.equal(debris.kind,'vase');assert(debris.count>=30);verifyRemoved(w,v,debris);
  for(const p of [kitchen,dining]){
    if(p===dining){
      await new Promise(resolve=>setImmediate(resolve));
      assert(!kitchen.meshRoot,'late model must not restore removed kitchen table');
      assert(p.meshRoot?.parent,'dining table mounted');
    }
    const c=center(p.bounds),o=pos(p.bounds.x1+.09,p.bounds.y2+1,c.z);
    const hit=w.probe(o,down,1.22);assert.equal(hit?.prop,p);
    for(let i=0;i<2;i++){
      const chip=w.shoot(hit,'pistol').propBreaks[0];
      assert.equal(chip.kind,'chip');assert(!p.destroyed);assert.equal(chip.count,3);
    }
    const packet=w.shoot(hit,'pistol').propBreaks[0];
    assert(packet.count>=24);verifyRemoved(w,hit,packet);
    assert.equal(w.probe(o,down,1.22),null);w.update(.2,[w.spawn]);
    if(p===dining)assert(!p.meshRoot.visible&&!p.meshRoot.parent);
  }
  w.dispose();
  const office=make('office'),desk=office._props.find(p=>p.kind==='table');
  const b=desk.bounds,o=pos(b.x1+.15,b.y2+.5,center(b).z),hit=office.probe(o,down,1);
  assert.equal(hit.prop,desk);office.shoot(hit,'pistol');assert(desk.decals.length);
  const deskParts=office.shoot(hit,'shotgun').propBreaks;
  assert.equal(deskParts.length,2);assert(desk.display.destroyed);assert.equal(desk.decals.length,0);
  verifyRemoved(office,hit,deskParts[0]);office.dispose();
  console.log('OK · single panes, villa and garden blasts, office and ship glass, loaded and delayed tables, pots, desk, decals and peer replay');
})().catch(err=>{console.error(err);process.exitCode=1});
