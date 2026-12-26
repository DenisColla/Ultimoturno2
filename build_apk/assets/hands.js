/* Lavori a mano: girare un volante o digitare su una tastiera (missioni 'turn' e 'type').
   worlds.js dice chi sta lavorando e a che punto è; qui si decide dove sono le due mani,
   fotogramma per fotogramma, e quando scattano i suoni. actors.js piega braccia e dita. */
(function(host){
'use strict';
const PI=Math.PI,TURNS=3,ARC=1.9,GRIP=.6,CYCLE=ARC/GRIP,RIM=.29;
const smooth=u=>u*u*(3-2*u);
// Mano destra dall'alto verso il basso, sinistra dal basso verso l'alto: una tiene mentre l'altra torna.
const FROM={R:.3,L:-2.5};
function grip(side,turned,out){
 const t=turned*TURNS*2*PI/CYCLE+(side==='L'?.5:0),u=t-Math.floor(t);
 const back=u<GRIP?0:(u-GRIP)/(1-GRIP);
 out.angle=FROM[side]+ARC*(u<GRIP?u/GRIP:1-smooth(back));out.lift=.085*Math.sin(PI*back);out.closed=u<GRIP?1:1-Math.sin(PI*back);
 return out;
}
// Le mani corrono sui tasti con due ritmi diversi, come chi scrive in fretta.
function keys(side,turned,out){
 const t=turned*2.6*(side==='L'?7.3:8.1)+(side==='L'?0:.37),n=Math.floor(t),u=t-n,s=side==='L'?1:-1;
 const at=k=>{const v=Math.sin((k+1)*12.9898*s)*43758.5453;return v-Math.floor(v)};
 const e=smooth(Math.min(1,u*2.2));
 out.x=s*.105+.085*(at(n-1)*(1-e)+at(n)*e-.5);out.z=.05*(at(n+40)-.5);out.press=Math.sin(PI*Math.min(1,u*1.6))*.026;
 return out;
}
function create(){
 const work={kind:'',weight:0,turned:0,yaw:0,x:0,y:0,z:0,sound:''};
 let q=null,beat=0;
 return {work,
  // `busy`: chi spara, rotola o fende tiene le mani per sé.
  step(dt,world,p,busy=false){
   const now=!busy&&p?.hp>0&&world?.workAt?.(p)||null;
   if(now)q=now;
   work.weight=Math.max(0,Math.min(1,work.weight+(now?dt/.22:-dt/.18)));work.sound='';
   if(!q||work.weight<=0){q=now;if(!q)return null}
   work.kind=q.kind;work.turned=q.turned||0;work.yaw=q.yaw;work.x=q.hand.x;work.y=q.hand.y;work.z=q.hand.z;
   if(now&&work.weight>.8){
    const n=Math.floor(work.turned*(q.kind==='turn'?TURNS*2*PI/CYCLE*2:20));
    if(n!==beat){beat=n;work.sound=q.kind}
   }
   return work;
  }};
}
host.UTHands={create,grip,keys,RIM,TURNS};
})(typeof window==='undefined'?globalThis:window);
