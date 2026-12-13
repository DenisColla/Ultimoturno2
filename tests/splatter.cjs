/* Exercise the active drop pool and actual level geometry, without a WebGL context. */
'use strict';
const assert=require('node:assert/strict');
const T=global.THREE=require('../build_apk/assets/three.js');
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),forward=v(0,0,1),back=v(0,0,-1),down=v(0,-1,0);
const center=b=>v((b.x1+b.x2)*.5,(b.y1+b.y2)*.5,(b.z1+b.z2)*.5);
const close=(a,b,tol=.0001)=>assert(Math.abs(a-b)<tol,`${a} vs ${b}`);
const matrix=(mesh,i)=>{const m=new T.Matrix4();mesh.getMatrixAt(i,m);return m};
const pos=(mesh,i)=>v().setFromMatrixPosition(matrix(mesh,i));
for(const file of ['worlds','arcade-fx','parliament'])require('../build_apk/assets/'+file+'.js');

// The first drop follows the incoming vector, with no stamp before contact.
// Two panes only 2 cm apart: even a long frame must hit the near face first.
function trial(low,dt,medium=false){
  global.UTQuality={low,medium};
  const scene=new T.Scene(),at=v(0,1.3,0),marks=[],runs=[];
  const surface={point:v(),normal:back,kind:'solid'};
  const world={
    bloodProbe(start,dir,range){
      if(dir.z<=0)return null;
      for(const z of [1.50,1.52]){
        const d=(z-start.z)/dir.z;
        if(d>0&&d<=range){
          surface.point.copy(start).addScaledVector(dir,d);
          return surface;
        }
      }
      return null;
    },
    bloodMark(hit,size,aspect){marks.push({p:hit.point.clone(),size,aspect});return true},
    bloodStreak(hit,width,height){runs.push({width,height})}
  };
  const fx=ArcFX.createWorldFX(scene,world),mesh=scene.getObjectByName('Gocce');
  const storage=mesh.instanceMatrix,objects=mesh.parent.children.length;
  fx.impactMist(at,forward,back);
  const count=fx.stats.droplets;
  assert(count>=10&&!marks.length);
  fx.update(.025);
  const a=pos(mesh,0);
  fx.update(.025);
  const b=pos(mesh,0);
  assert(!marks.length&&a.z>.2);
  close((b.y-2*a.y+at.y)/(.025*.025),-9.81,.003);
  const offsets=Array.from({length:mesh.count},(_,i)=>pos(mesh,i));
  for(const d of [forward,back,v(-1),v(1)])assert(offsets.some(p=>p.dot(d)>.17));
  for(let t=.05;t<.55;t+=dt)fx.update(dt);
  assert(marks.length>=5&&runs.length>0&&marks.some(m=>m.size>1));
  assert(marks.some(m=>m.aspect!==1));
  for(const m of marks)close(m.p.z,1.5);
  const contact=marks.find(m=>Math.abs(m.p.x)<.00001);
  const time=.025*1.5/a.z;
  close(contact.p.y,at.y+.8*time-4.905*time*time,.004);
  for(let j=0;j<90;j++)fx.impactMist(at,forward,back);
  fx.update(.01);
  assert.equal(mesh.count,600);
  assert.equal(mesh.instanceMatrix,storage);
  assert.equal(mesh.parent.children.length,objects);
  for(let i=0;i<30;i++)fx.update(.1);
  assert(!mesh.visible&&!fx.stats.droplets);
  fx.dispose();assert(!scene.getObjectByName('Gocce'));
  return count;
}
assert.deepEqual([trial(true,.16),trial(false,1/60,true),trial(false,1/60)],[11,16,22]);
global.UTQuality.low=false;

// Let the actual builders generate the 600-slot rings. Skip only asset loading.
T.TextureLoader.prototype.load=()=>new T.Texture();
const context=new Proxy({}, {get:()=>()=>({addColorStop(){}})});
global.document={createElement:()=>({getContext:()=>context}),head:{appendChild(){}}};
function propStamp(w,origin,dir,prop){
  const hit=w.bloodProbe(origin,dir,2);
  assert.equal(hit?.solid?.prop?.id,prop.id);
  assert(w.bloodMark(hit,.85));
  const {set,i}=prop.decals.at(-1),m=matrix(set.mesh,i);
  close(v().setFromMatrixColumn(m,2).dot(hit.normal),1);
  if(!hit.normal.y)assert(m.elements[5]>.03,'wall texture up must be world up');
  w.breakProp(prop.id);
  assert.equal(prop.decals.length,0);
  assert.equal(matrix(set.mesh,i).determinant(),0,'removed prop kept a floating stain');
  assert.notEqual(w.bloodProbe(origin,dir,2)?.solid?.prop?.id,prop.id);
}
for(const kind of ['house','ship','office','parliament']){
  const scene=new T.Scene(),w=ArcWorld.create(kind,scene),fx=ArcFX.createWorldFX(scene,w);
  const stains=scene.getObjectByName('Sangue sulle superfici');
  const spawn=v().copy(w.spawn);spawn.y+=1.52;
  fx.impactMist(spawn,forward,back);
  assert(!stains.count);
  for(let i=0;i<100;i++)fx.update(1/60);
  assert(stains.count>=5,kind);
  const count=stains.count;
  for(let i=0;i<30;i++)fx.update(.1);
  assert.equal(stains.count,count);
  if(kind==='house'){
    const a=v(2.4,1.55,0);
    propStamp(w,a,forward,w.probe(a,forward,4).prop);
    const vase=w._props.find(p=>p.kind==='vase'),c=center(vase.bounds);
    propStamp(w,v(c.x+.07,.25,c.z-.55),forward,vase);
    const table=w._props.find(p=>p.kind==='table'),t=center(table.bounds);
    const under=w.bloodProbe(v(t.x,.25,table.bounds.z1-.1),forward,.8);
    assert.notEqual(under?.solid?.prop?.id,table.id);
    propStamp(w,v(t.x,1.3,t.z),down,table);
    const wall=w.bloodProbe(v(0,1.3,-8),v(1),6);
    assert.equal(wall.kind,'panel');
    assert(!w.bloodMark({...wall,kind:'door'},1));
    for(let i=0;i<700;i++)assert(w.bloodMark(wall,.91));
    assert.equal(stains.count,600);
    assert.equal(wall.solid.panel.decals.filter(o=>o.set.mesh===stains).length,600);
  }else if(kind==='parliament'){
    const seat=w._props.find(p=>p.kind==='table'),c=center(seat.bounds),a=v(c.x,.87,c.z-1);
    const h=w.bloodProbe(a,forward,2);
    assert(Math.abs(h.normal.x)>.1&&Math.abs(h.normal.z)>.1,'rotated seat lost its normal');
    propStamp(w,a,forward,seat);
  }
  fx.dispose();w.dispose();
}
console.log('Splatter OK · gravity, delayed collision, nearest surface, rebounds, high/medium/low, four worlds, props, cap and removal');
