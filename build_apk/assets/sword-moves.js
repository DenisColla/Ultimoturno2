/* Samurai moves of Skanderbeg, indices 4..7. Strokes 0-3 stay in
 * sword-pose.js; these use the same player-space blade transform (+Z ahead,
 * +X the actor's left, grip centre between the hands). Everything here is
 * pure and allocation-free after load, so the rig, the fixed-step combat
 * and the network replica can sample the same clock. */
(function(host){
 'use strict';
 const TAU=Math.PI*2;
 const SLASHES=4,IAIDO=4,DASH=5,PARRY=6,COUNTER=7,COUNT=8;
 const clamp01=v=>v<=0?0:v>=1?1:v;
 const smooth=v=>{v=clamp01(v);return v*v*(3-2*v)};
 const smoother=v=>{v=clamp01(v);return v*v*v*(v*(6*v-15)+10)};
 // Combo, charge, dash and parry timings (seconds unless stated).
 const CHAIN_OPEN=.72,BUFFER=.25,CHARGE_START=.4,CHARGE_FULL=1.2,DASH_COOLDOWN=1.6;
 const PARRY_PERFECT=.22,PARRY_SIMPLE=.6,PARRY_FACTOR=.25,COUNTER_WINDOW=.8,CHARGE_WALK=.35;
 const HEAVY=122;
 // Guard of UTSword at rest (motion 0): the first and last key of every move.
 const REST=[-.103,1.154,.382,-.77,.62];
 // Scabbard on the left hip, in hips space: mouth and hilt-to-tip axis.
 // The rig mounts the same frame, so a sheathed blade lies inside it.
 const sheath={x:.21,y:.02,z:.17,dx:.299,dy:-.3986,dz:-.867,mouth:.24,length:1.18};
 // Low charging stance relative to the hips at rest: drop, weight back and a
 // mild half-turn (right hip forward). Depth grows with the charge.
 const stance={drop:.075,deep:.05,back:.05,yaw:.18,step:-.19};
 const HIPS=[-.001,.985,-.074];
 // Nominal sheathed grip in player space at half charge; the rig blends to
 // the exact frame of its own scabbard, so small gait sway never clips.
 const SHEATHED=(()=>{
  const c=Math.cos(stance.yaw),s=Math.sin(stance.yaw),drop=stance.drop+.5*stance.deep;
  const mx=sheath.x*c+sheath.z*s,mz=-sheath.x*s+sheath.z*c;
  const dx=sheath.dx*c+sheath.dz*s,dz=-sheath.dx*s+sheath.dz*c,dy=sheath.dy;
  const x=HIPS[0]+mx-dx*sheath.mouth,y=HIPS[1]-drop+sheath.y-dy*sheath.mouth,z=HIPS[2]-stance.back+mz-dz*sheath.mouth;
  return [x,y,z,Math.atan2(dx,dz),Math.asin(dy)];
 })();
 // Slid a hand's breadth out along the scabbard before the tip clears it.
 const SLID=(()=>{
  const az=SHEATHED[3],el=SHEATHED[4],c=Math.cos(el),k=.22;
  return [SHEATHED[0]-k*Math.sin(az)*c,SHEATHED[1]-k*Math.sin(el),SHEATHED[2]-k*Math.cos(az)*c,az,el];
 })();
 // Keyframes: [t, x, y, z, heading, elevation]. Heading 0 points ahead,
 // positive towards the actor's left; elevation is above the horizon.
 // Iaido: draw forward out of the scabbard, one-handed horizontal cut from
 // left to right, held zanshin, blood flick (chiburi), back to guard.
 const iaidoKeys=[[0,...SHEATHED],[.06,...SLID],[.13,.16,1.13,.47,1.90,-.06],[.19,.06,1.15,.54,.90,-.04],
  [.26,-.06,1.17,.58,.05,-.03],[.36,-.30,1.18,.50,-1.0,-.04],[.50,-.44,1.20,.28,-1.75,0],
  [.62,-.46,1.22,.22,-1.95,.06],[.76,-.30,1.42,.30,-1.30,.55],[.86,-.36,1.05,.40,-.85,-.70],[1,...REST]];
 // Dash: blade low and trailing on the right while running, then a rising
 // diagonal cut forward to high left at the end of the run.
 const dashKeys=[[0,...REST],[.09,-.30,.98,.02,-2.55,-.42],[.40,-.31,.97,0,-2.60,-.45],
  [.50,-.24,1.00,.22,-1.60,-.30],[.57,-.02,1.14,.52,-.15,.05],[.64,.20,1.40,.40,.95,.75],
  [.74,.20,1.46,.32,1.10,.95],[1,...REST]];
 // Parry: hilt on the left, blade horizontal above the brow, edge up.
 const parryKeys=[[0,...REST],[.07,.20,1.60,.33,-1.38,.07],[.20,.19,1.62,.35,-1.40,.05],
  [.74,.18,1.61,.36,-1.36,.06],[1,...REST]];
 // Counter: in the turning body frame. Backhand cock to the left, the arms
 // extend to the right and stay out while the body spins; flick, guard.
 const counterKeys=[[0,...REST],[.12,.24,1.20,.26,1.95,.06],[.24,-.20,1.17,.50,-1.0,-.04],
  [.34,-.28,1.16,.44,-1.20,-.05],[.62,-.28,1.16,.44,-1.20,-.05],[.74,-.20,1.12,.44,-.80,-.20],
  [.86,-.34,1.02,.38,-1.15,-.70],[1,...REST]];
 // Monotone cubic Hermite (Fritsch-Butland): C1, never overshoots a key, so
 // holds stay still and the arms never reach past a planned grip.
 function track(rows){
  const n=rows.length,key=new Float64Array(n*6),tan=new Float64Array(n*5);
  rows.forEach((r,i)=>key.set(r,i*6));
  for(let i=1;i<n-1;i++)for(let c=0;c<5;c++){
   const h0=key[i*6]-key[i*6-6],h1=key[i*6+6]-key[i*6];
   const d0=(key[i*6+1+c]-key[i*6-5+c])/h0,d1=(key[i*6+7+c]-key[i*6+1+c])/h1;
   if(d0*d1<=0){tan[i*5+c]=0;continue}
   const w1=2*h1+h0,w2=h1+2*h0;
   tan[i*5+c]=(w1+w2)/(w1/d0+w2/d1);
  }
  return {n,key,tan};
 }
 const tracks=[null,null,null,null,track(iaidoKeys),track(dashKeys),track(parryKeys),track(counterKeys)];
 const frame=new Float64Array(5);
 function sample(tr,t){
  const {n,key,tan}=tr;
  let i=0;
  while(i<n-2&&t>=key[i*6+6])i++;
  const t0=key[i*6],h=key[i*6+6]-t0,s=clamp01((t-t0)/h),s2=s*s,s3=s2*s;
  const a=2*s3-3*s2+1,b=s3-2*s2+s,c=-2*s3+3*s2,d=s3-s2;
  for(let k=0;k<5;k++)frame[k]=a*key[i*6+1+k]+b*h*tan[i*5+k]+c*key[i*6+7+k]+d*h*tan[i*5+5+k];
  return frame;
 }
 // Body rotation of the counter: a short wind to the left, then a full turn
 // to the right. It ends at exactly -2π, the same facing as it started.
 function spinYaw(index,t){
  if(index!==COUNTER||!(t>0&&t<1))return 0;
  const wind=.38*smooth(t/.12)*(1-smooth((t-.12)/.18));
  return wind-TAU*smoother((t-.16)/.52);
 }
 function pose(index,t,out){
  if(index<SLASHES)return host.UTSword.pose(index,t,out);
  // Unknown indices hold the guard (sword-pose delegates them here).
  const tr=index<COUNT?tracks[index|0]:null;
  let x,y,z,az,el;
  if(!tr||!(t>=0&&t<1)){x=REST[0];y=REST[1];z=REST[2];az=REST[3];el=REST[4]}
  else{
   const f=sample(tr,t);
   x=f[0];y=f[1];z=f[2];az=f[3];el=f[4];
   const yaw=spinYaw(index,t);
   if(yaw){
    const c=Math.cos(yaw),s=Math.sin(yaw),rx=x*c+z*s;
    z=-x*s+z*c;x=rx;az+=yaw;
   }
  }
  const ce=Math.cos(el);
  out.x=x;out.y=y;out.z=z;
  out.dx=Math.sin(az)*ce;out.dy=Math.sin(el);out.dz=Math.cos(az)*ce;
  return out;
 }
 function move(name,duration,active,chain,extra){
  return Object.freeze(Object.assign({name,duration,active:Object.freeze(active),chain,reach:1.4,
   dash:null,guard:null,spin:false,charged:false,wave:false,iframes:Object.freeze([0,0]),
   trail:Object.freeze(active),span:.096,damage:1},extra));
 }
 const D=host.UTSword?.duration||.82;
 const moves=Object.freeze([
  move('Fendente sinistro',D,[.30,.72],CHAIN_OPEN),
  move('Fendente destro',D,[.30,.72],CHAIN_OPEN),
  move('Fendente orizzontale',D,[.30,.72],CHAIN_OPEN),
  move("Onda d'urto",D,[.30,.72],CHAIN_OPEN,{wave:true,span:.083,damage:3}),
  // Release dash of 2.5-6 m with a wide horizontal draw cut.
  // Contact starts once the tip has left the scabbard (t=.13).
  move('Iaido caricato',.72,[.13,.52],.80,{reach:2.6,charged:true,damage:3,span:.13,
   trail:Object.freeze([.13,.54]),dash:Object.freeze({min:2.5,max:6,start:0,end:.42})}),
  // 6 m in 0.22 s, invulnerable; collisions follow the swept path.
  move('Scatto fulmineo',.46,[.02,.66],.70,{reach:1.5,span:.10,trail:Object.freeze([.46,.68]),
   iframes:Object.freeze([0,.52]),cooldown:DASH_COOLDOWN,dash:Object.freeze({min:6,max:6,start:0,end:.22/.46})}),
  move('Parata',.80,[0,0],PARRY_SIMPLE/.80,{trail:Object.freeze([0,0]),
   guard:Object.freeze({perfect:PARRY_PERFECT,simple:PARRY_SIMPLE,factor:PARRY_FACTOR,counter:COUNTER_WINDOW})}),
  // Full turn at arm's length: every direction inside 2.4 m.
  move('Contrattacco rotante',.80,[.14,.70],.82,{reach:2.4,spin:true,charged:true,damage:2.5,span:.16})
 ]);
 function active(index,t){
  const m=moves[index];
  return !!m&&t>m.active[0]&&t<m.active[1];
 }
 function invulnerable(index,t){
  const m=moves[index];
  return !!m&&t>=m.iframes[0]&&t<m.iframes[1];
 }
 // Explosive start, no stop on arrival: the blend of an ease-out cubic and a
 // smoothstep has 1.8x the mean speed at the start and zero at the end.
 function dashDistance(index,charge){
  const d=moves[index]?.dash;
  return d?d.min+(d.max-d.min)*clamp01(Number(charge)||0):0;
 }
 function dashOffset(index,t,charge){
  const d=moves[index]?.dash;
  if(!d||!(t>0))return 0;
  const u=clamp01((t-d.start)/(d.end-d.start)),out=1-u;
  return dashDistance(index,charge)*(.6*(1-out*out*out)+.4*u*u*(3-2*u));
 }
 // Metres to move this step; combat adds them along the move's yaw.
 function dashStep(index,from,to,charge){
  return dashOffset(index,to,charge)-dashOffset(index,Math.max(0,from),charge);
 }
 function chargeFraction(held){
  return clamp01((held-CHARGE_START)/(CHARGE_FULL-CHARGE_START));
 }
 function parryResult(seconds){
  return seconds>=0&&seconds<=PARRY_PERFECT?'perfect':seconds>=0&&seconds<=PARRY_SIMPLE?'simple':'none';
 }
 // Damage to the heavy kinds (armoured, brutes, sentinel, bosses); the
 // others die to any sword stroke.
 function heavyDamage(index,power){
  return HEAVY*(moves[index]?.damage||1)*(power?3:1);
 }
 // ---- Input state machine. One state per swordsman, owned by combat.
 const ACT=Object.freeze({NONE:0,SLASH:1,IAIDO:2,DASH:3,PARRY:4,COUNTER:5,CHARGE:6,END:7,CANCEL:8});
 function createState(){
  return {move:-1,t:-1,elapsed:0,combo:0,charge:-1,used:0,held:false,hold:0,
   pending:false,swallow:false,buffer:0,cooldown:0,counter:0};
 }
 function start(s,index){
  s.move=index;s.t=0;s.elapsed=0;s.buffer=0;s.pending=false;
  if(index!==IAIDO)s.used=0;
 }
 function startSlash(s){
  start(s,s.combo);s.combo=(s.combo+1)%SLASHES;
 }
 function chainOpen(s){
  return s.move<0||s.t>=moves[s.move].chain;
 }
 // Moves can be cancelled defensively outside their contact window.
 function guardable(s){
  if(s.move<0)return true;
  if(s.move===DASH||s.move===COUNTER)return false;
  if(s.move===PARRY)return s.t>=moves[PARRY].chain;
  return !active(s.move,s.t);
 }
 function cancel(s){
  const busy=s.move>=0||s.charge>=0;
  s.move=-1;s.t=-1;s.elapsed=0;s.charge=-1;s.used=0;s.pending=false;s.buffer=0;s.hold=0;
  return busy;
 }
 /* chain(s, dt, input) -> ACT code; s.move/s.t give the stroke to play.
  * input: held (attack down now), tap (instant press+release, e.g. keys
  * without a hold signal), dash and parry (press edges), locked (roll,
  * fall, no sword: cancels and ignores). From idle a held press waits:
  * release before 0.4 s slashes, longer holds charge (s.charge 0..1) and
  * the release unleashes the iaido with s.used. During a move a press is
  * buffered for 0.25 s and fires once the chain window opens (t>=chain). */
 function chain(s,dt,input){
  dt=dt>0&&dt<1?dt:0;
  const held=!!input?.held,tap=!!input?.tap&&!held;
  const pressed=(held&&!s.held)||tap,released=!held&&s.held;
  s.held=held;
  s.cooldown=Math.max(0,s.cooldown-dt);s.counter=Math.max(0,s.counter-dt);s.buffer=Math.max(0,s.buffer-dt);
  if(input?.locked){
   const busy=cancel(s);s.counter=0;s.swallow=held;
   return busy?ACT.CANCEL:ACT.NONE;
  }
  let act=ACT.NONE;
  if(s.move>=0){
   s.elapsed+=dt;s.t=s.elapsed/moves[s.move].duration;
   if(s.t>=1){s.move=-1;s.t=-1;s.elapsed=0;s.used=0;act=ACT.END}
  }
  if(input?.dash&&s.cooldown<=0&&s.move!==DASH){
   s.charge=-1;start(s,DASH);s.cooldown=DASH_COOLDOWN;s.swallow=held;
   return ACT.DASH;
  }
  if(input?.parry&&guardable(s)){
   s.charge=-1;start(s,PARRY);s.swallow=held;
   return ACT.PARRY;
  }
  if(pressed){
   if(s.counter>0&&(s.move<0||s.move===PARRY||chainOpen(s))){
    s.counter=0;s.charge=-1;start(s,COUNTER);s.swallow=held;
    return ACT.COUNTER;
   }
   if(s.move<0&&s.charge<0){
    if(tap){startSlash(s);return ACT.SLASH}
    s.pending=true;s.hold=0;s.swallow=false;
   }else if(s.move>=0)s.buffer=BUFFER;
  }
  if(s.charge>=0){
   if(held){s.hold+=dt;s.charge=chargeFraction(s.hold);return act}
   s.used=s.charge;s.charge=-1;start(s,IAIDO);s.used=Math.max(0,s.used);
   return ACT.IAIDO;
  }
  if(s.pending){
   if(released){startSlash(s);return ACT.SLASH}
   if(held){
    s.hold+=dt;
    if(s.hold>=CHARGE_START){s.pending=false;s.charge=chargeFraction(s.hold);return ACT.CHARGE}
   }
  }
  if(s.buffer>0&&chainOpen(s)){
   startSlash(s);s.swallow=held;
   return ACT.SLASH;
  }
  // A press that came too early for the buffer still counts as a hold
  // once the stroke is over, so the charge can follow a combo.
  if(held&&s.move<0&&!s.pending&&!s.swallow){s.pending=true;s.hold=0}
  if(!held)s.swallow=false;
  return act;
 }
 // Claw contact on a swordsman: outcome of the current parry. A perfect
 // parry opens the counter window.
 function block(s){
  if(s.move!==PARRY)return 'none';
  const r=parryResult(s.elapsed);
  if(r==='perfect')s.counter=COUNTER_WINDOW;
  return r;
 }
 host.UTSwordMoves={moves,pose,active,invulnerable,spinYaw,dashDistance,dashOffset,dashStep,
  chargeFraction,parryResult,heavyDamage,createState,chain,block,cancel,ACT,
  IAIDO,DASH,PARRY,COUNTER,first:SLASHES,count:COUNT,sheath,stance,rest:Object.freeze(REST.slice()),
  chainOpen:CHAIN_OPEN,buffer:BUFFER,chargeStart:CHARGE_START,chargeFull:CHARGE_FULL,
  dashCooldown:DASH_COOLDOWN,parryPerfect:PARRY_PERFECT,parrySimple:PARRY_SIMPLE,
  parryFactor:PARRY_FACTOR,counterWindow:COUNTER_WINDOW,chargeWalk:CHARGE_WALK,heavy:HEAVY};
})(typeof window==='undefined'?globalThis:window);
