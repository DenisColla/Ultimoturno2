/* Lente, scossa con direzione e micro fermo immagine (camera-feel.js). */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;require('../build_apk/assets/camera-feel.js');
const F=UTCameraFeel,STEP=1/60;
const idle={aiming:false,firing:false,running:false,cutting:false,wide:false};
const settle=(f,o,seconds=1.5)=>{for(let t=0;t<seconds;t+=STEP)f.step(STEP,{...idle,...o});return f.fov};
// Stringe in mira, allarga di corsa e ancora di più nei fendenti ampi; poi torna a riposo.
{
 const f=F.create();
 const rest=settle(f,{}),fire=settle(f,{firing:true}),aim=settle(f,{aiming:true,firing:true}),run=settle(f,{running:true}),cut=settle(f,{cutting:true}),wide=settle(f,{cutting:true,wide:true,running:true});
 assert(Math.abs(rest-F.BASE)<.01&&aim<fire&&fire<rest&&rest<cut&&cut<run&&run<wide,[aim,fire,rest,cut,run,wide].join());
 assert(rest-aim>6&&wide-rest>6&&wide-rest<9);assert(f.reach>1.1);
 // Nessuno scatto: al massimo un grado e mezzo per fotogramma, a 30 come a 120 fotogrammi.
 for(const hz of [30,60,120]){
  const g=F.create();let old=g.fov,max=0,t=0;
  for(;t<.5;t+=1/hz){g.step(1/hz,{...idle,cutting:true,wide:true});max=Math.max(max,Math.abs(g.fov-old));old=g.fov}
  assert(max<=8/hz*8.2,`${hz}: ${max}`);
  g.step(1/hz,idle);assert(Math.abs(old-F.BASE-7.5)<.35,`${hz}: ${old}`);
 }
}
// La scossa va dove spinge il colpo e si spegne da sola.
{
 const run=(dx,dz,yaw)=>{const f=F.create();f.force(dx,dz,yaw,1,0);f.step(STEP,idle);const r=[f.x,f.y,f.z];let peak=0;
  for(let i=0;i<40;i++){f.step(STEP,idle);peak=Math.max(peak,Math.abs(f.x)+Math.abs(f.y)+Math.abs(f.z))}
  assert.deepEqual([f.x,f.y,f.z],[0,0,0]);assert(peak<.09);return r};
 const left=run(1,0,0),right=run(-1,0,0),back=run(0,-1,0),ahead=run(0,1,0);
 assert(left[1]>0&&right[1]<0&&Math.abs(left[1]+right[1])<1e-9&&Math.abs(left[0])<1e-9);
 assert(back[0]>0&&ahead[0]<0&&Math.abs(back[1])<1e-9);
 // Lo stesso colpo visto girati di un quarto.
 const turned=run(0,-1,Math.PI/2);assert(Math.abs(turned[1]-left[1])<1e-9);
}
// Rinculo proporzionato all'arma e all'impostazione; spento con il movimento ridotto.
{
 const kick=(id,o)=>{const f=F.create(o);f.shot(id);let top=0;for(let i=0;i<20;i++){f.step(STEP,idle);top=Math.max(top,f.x)}return top};
 assert(kick('mp5')<kick('pistol')&&kick('pistol')<kick('m870')&&kick('m870')<kick('barrett'));assert(kick('barrett')<.04);
 for(const id of ['pistol','ak','mp5','scar','m249','shotgun','m870','python','barrett','launcher'])assert(kick(id)>0,id);
 assert(kick('m870',{strength:()=>.5})<kick('m870')*.6);assert.equal(kick('m870',{strength:()=>0}),0);assert.equal(kick('m870',{still:()=>true}),0);
}
// Fermo immagine: fra 35 e 50 ms veri a qualunque frequenza, mai due di fila.
for(const kind of ['critical','parry','delayed'])for(const hz of [30,60,90,120]){
 const f=F.create();assert(f.stop(kind));let lost=0;
 for(let i=0;i<hz;i++){const real=1/hz;lost+=real-f.freeze(real)}
 assert(lost>=.035-1e-9&&lost<=.050+1e-9,`${kind} ${hz}: ${lost}`);
}
{
 const f=F.create();assert(f.stop('critical')&&!f.stop('critical')&&!f.stop('parry'));
 for(let t=0;t<F.STOP_GAP+.02;t+=STEP){f.freeze(STEP);f.step(STEP,idle)}
 assert(f.stop('parry'));assert(!f.stop('altro'));
 assert(!F.create({still:()=>true}).stop('parry'));
}
// Nessuna allocazione nel passo di ogni fotogramma.
{
 const f=F.create(),o={...idle,running:true};for(let i=0;i<2e4;i++){f.push(.1,.1,.1);f.step(STEP,o)}
 const before=process.memoryUsage().heapUsed;for(let i=0;i<2e5;i++){if(i%50===0)f.push(.1,.1,.1);f.step(STEP,o);f.freeze(STEP)}
 assert(process.memoryUsage().heapUsed-before<6e6);
}
console.log(JSON.stringify({ok:true}));
