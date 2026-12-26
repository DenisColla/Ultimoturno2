/* node tests/journey_play.cjs <livello> [body|head|sword]
 * Gioca un livello intero a piedi: spara a ciò che vede, segue le indicazioni dell'HUD
 * (missioni, varchi, uscita) e pretende la vittoria. Senza argomenti prova i 13 livelli. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['stages','satire-props','paper-fx','roster','actor-data','worlds','parliament','damage-look','enemy-rigs','actors','ragdoll','boss-encounters','combat'])
  require('../build_apk/assets/'+name+'.js');
const actorFactory=ArcActors.create;
ArcActors.create=(...args)=>{
  global.document={createElement:()=>({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
  })})};
  try{return actorFactory(...args)}finally{delete global.document}
};
for(const n of ['sword-pose','sword-moves','sword-fx','sword-wave'])try{require('../build_apk/assets/'+n+'.js')}catch(e){}
if(!process.argv[2]){
  const {spawnSync}=require('node:child_process');let bad=0;
  for(let n=1;n<=13;n++){const r=spawnSync(process.execPath,[__filename,String(n),'body'],{encoding:'utf8'});process.stdout.write(r.stdout);if(r.status){bad=1;process.stdout.write(r.stderr.slice(-600))}}
  process.exit(bad);
}
const [,,L,style='body']=process.argv,level=+L,dt=1/30,sword=style==='sword',aim=style==='head'?1.55:1.05;
const kind=level<=3?'house':level<=6?'ship':level<=9?'office':'parliament';
const scene=new T.Scene(),world=ArcWorld.create(kind,scene,{level});
const player={...world.spawn,vy:0,vx:0,vz:0,speed:0,yaw:0,sword};
const seen={};let hurt=0,shots=0,hurtBoss=0,boss=false,done=null,hits=0;
const game=ArcCombat.create({scene,world,player,mode:'arcade',level,ambushSeed:18,effect(t,d){if(t==='special')seen[d.kind]=1;else if(t==='greed'||t==='papers')seen[t]=(seen[t]||0)+1;else if(t==='escape'&&d.phase!=='tick')seen['fuga '+d.phase]=1;if(t==='hurt'){hits++;boss?hurtBoss+=d.amount:hurt+=d.amount;}},onFinish(w,s){done=[w,s.score,s.stars,s.par]}});
world.prepareRoutes?.();game.prepareStage();
const from=new T.Vector3(),to=new T.Vector3(),dir=new T.Vector3(),input={x:0,y:0,fire:false,swordTap:false};
let t=0,tb=0,idle=0,target=null,react=0,near=0;
const start=Date.now();let path=[],lastGoal=null,pathAt=-9,lost=0;
while(!done&&t+tb<900&&Date.now()-start<85000){
 player.hp=player.maxHp;
 let ob=game.state();
 const goal=ob.destination;
 if(goal){
  if(goal!==lastGoal||t+tb-pathAt>.6){path=world.route(player,goal);lastGoal=goal;pathAt=t+tb;if(!path.length)lost+=.6}
  while(path.length&&Math.hypot(path[0].x-player.x,path[0].z-player.z)<.25)path.shift();
  const w=path[0]||goal,dx=w.x-player.x,dz=w.z-player.z,d=Math.hypot(dx,dz),st=Math.min(d,3.2*dt);
  if(d>.05){const n=world.move(player,dx*st/d,dz*st/d,.28,true);if(n){player.x=n.x;player.z=n.z;player.y=n.y}}
 }
 boss=!!game.liveBoss;
 from.set(player.x,player.y+1.28,player.z);
 let best=null,bd=1e9,clerk=null;
 const cover=e=>{const b=world._props.find(p=>p.id===e.sealId&&!p.destroyed)?.bounds;if(!b||!world.clearLine(from,to.set((b.x1+b.x2)/2,b.y2+.05,(b.z1+b.z2)/2)))return false;clerk=e;return true};
 for(const e of game._npcs)if(e.hp>0&&!e.falling&&!(e.shielded&&cover(e))){const d=Math.hypot(e.p.x-player.x,e.p.z-player.z)+Math.abs(e.p.y-player.y)*3;if(d<bd&&world.clearLine(from,to.set(e.p.x,e.p.y+1.1,e.p.z))){best=e;bd=d}}
 // Chi gioca vede il filo rosso: davanti al Burocrate spara alla timbratrice.
 if(clerk&&(!best||best.shielded||bd>6)&&game.canFire()&&!sword){const b=world._props.find(p=>p.id===clerk.sealId).bounds;to.set((b.x1+b.x2)/2,(b.y1+b.y2)/2,(b.z1+b.z2)/2);if(game.fire(from,dir.subVectors(to,from).normalize()))shots++}
 if(best!==target){target=best;react=.35}
 react-=dt;if(!best)idle+=dt;
 input.x=input.y=0;
 if(best){player.yaw=Math.atan2(best.p.x-player.x,best.p.z-player.z);
  if(sword&&bd>1.7)input.y=1;
  if(react<=0&&(sword?bd<2.3:true)&&game.canFire()){const h=aim*(best.isBoss?1.85:1);to.set(best.p.x,best.p.y+(best.isBoss&&style!=='head'?1.9:h),best.p.z);dir.subVectors(to,from).normalize();if(game.fire(from,dir))shots++}}
 const m=game.movePlayer(dt,input,player.yaw);
 if(sword){const n=world.move(player,m.vx*dt,m.vz*dt,.28,true);if(n){player.x=n.x;player.z=n.z;player.y=n.y}}
 world.update(dt,[player,...game.actors()]);game.update(dt);
 boss?tb+=dt:t+=dt;
}
console.log(JSON.stringify({level,style,done:!!done,kills:game.state().kills,t:Math.round(t),boss:Math.round(tb),idle:Math.round(100*idle/(t+tb)),hurt,hurtBoss,hits,score:done?.[1],par:done?.[3],lost:Math.round(lost),seen:Object.entries(seen).map(p=>p[1]>1?p.join(" "):p[0]).join(", "),at:done?0:[player.x,player.y,player.z,game.state().objective,game.state().sector,game.state().alive]}));
assert(done?.[0],'livello non completato');assert.equal(lost,0,'indicazione senza percorso');process.exit(0);
