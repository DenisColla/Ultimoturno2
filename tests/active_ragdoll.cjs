/* Corpi in caduta: tono muscolare che si spegne, arto colpito che cede, mani sulla ferita. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;global.THREE=require('../build_apk/assets/three.js');
require('../build_apk/assets/ragdoll.js');
const N=ArcRagdoll.NODES;
// In piedi, braccia lungo i fianchi, sinistra a x positiva.
const REST=[0,.95,0, 0,1.45,0, 0,1.62,.02, .19,1.40,0, .24,1.12,-.02, .26,.86,.03, -.19,1.40,0, -.24,1.12,-.02, -.26,.86,.03,
 .10,.52,.02, .11,.09,0, -.10,.52,.02, -.11,.09,0];
function fall(tone,frames,hit){
 const actor={ragdollCapture:o=>o.set(REST),ragdollPose(){},ragdollRest:Float32Array.from(REST)};
 const sys=ArcRagdoll.createSystem({storeyHeight:3.5},()=>0),r=sys.add(actor,{floor:0,tone});
 if(hit)r.impulseAt(hit[0],hit[1],22);
 for(let i=0;i<frames;i++)sys.update(1/60);
 return {r,sys,at:n=>({x:r.pos[n*3],y:r.pos[n*3+1],z:r.pos[n*3+2]})};
}
const T=(limp,clutch=NaN)=>({limp,clutch}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
// Il corpo con il tono cade più tardi di un peso morto, ma cade comunque e si ferma.
const chest=[{x:0,y:1.25,z:.1},{x:0,y:0,z:-1}];
const loose=fall(null,22,chest),alive=fall(T(-1),22,chest);
assert(alive.at(N.pelvis).y>loose.at(N.pelvis).y+.03,`tono assente: ${alive.at(N.pelvis).y} ${loose.at(N.pelvis).y}`);
for(const tone of [null,T(-1),T(-1,.6),T(0),T(2,.3),T(4)]){
 const end=fall(tone,600,chest);
 assert(end.r.sleeping);assert(end.at(N.pelvis).y<.4&&end.at(N.head).y<.5);assert.equal(end.sys.stats().nan+end.sys.stats().recovered,0);
 assert.equal(end.r.held,null);
}
// La gamba colpita cede per prima: il bacino scende dal suo lato.
const lean=side=>{let bend=0;for(const n of [8,12,16]){const f=fall(T(side),n,null),p=f.at(N.pelvis);bend+=dist(p,f.at(N.footL))-dist(p,f.at(N.footR))}return bend};
assert(lean(2)<lean(-1)-.01&&lean(3)>lean(-1)+.01,`cedimento: ${lean(2)} ${lean(3)}`);
// Un colpo al ventre porta le mani alla ferita.
const reach=t=>{const f=fall(t,24,chest),p=f.at(N.pelvis),n=f.at(N.neck),w={x:p.x+(n.x-p.x)*.5,y:p.y+(n.y-p.y)*.5,z:p.z+(n.z-p.z)*.5};return dist(f.at(N.handL),w)+dist(f.at(N.handR),w)};
assert(reach(T(-1,.5))<reach(T(-1))-.12,`mani: ${reach(T(-1,.5))} ${reach(T(-1))}`);
console.log(JSON.stringify({ok:true}));
