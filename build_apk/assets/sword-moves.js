/* Samurai moves of Skanderbeg, indices 4..11. Strokes 0-3 stay in
 * sword-pose.js; these use the same player-space blade transform (+Z ahead,
 * +X the actor's left, grip centre between the hands). Everything here is
 * pure and allocation-free after load, so the rig, the fixed-step combat
 * and the network replica can sample the same clock.
 * 2.0: tier 1 adds the ninja moves 8-10 (flying kick, blade fan, flurry),
 * tier 2 the second blade (offhand pose, faster strokes), tier 3 the
 * eagle fury (move 11, a looping whirlwind with area ticks).
 * Moves 12-23 belong to the Samurai (samurai-moves.js, optional). */
(function(host){
 'use strict';
 const TAU=Math.PI*2;
 const SLASHES=4,IAIDO=4,DASH=5,PARRY=6,COUNTER=7,FLYKICK=8,KUNAI=9,FLURRY=10,TURBINE=11,COUNT=12;
 const clamp01=v=>v<=0?0:v>=1?1:v;
 const smooth=v=>{v=clamp01(v);return v*v*(3-2*v)};
 const smoother=v=>{v=clamp01(v);return v*v*v*(v*(6*v-15)+10)};
 // Combo, charge, dash and parry timings (seconds unless stated).
 const CHAIN_OPEN=.72,BUFFER=.25,CHARGE_START=.4,CHARGE_FULL=1.2,DASH_COOLDOWN=1.6;
 const PARRY_PERFECT=.22,PARRY_SIMPLE=.6,PARRY_FACTOR=.25,COUNTER_WINDOW=.8,CHARGE_WALK=.35;
 const HEAVY=122;
 // Tier moves (seconds, metres). Fury: 8 s of whirlwind, then a 12 s lock.
 const KUNAI_COOLDOWN=4,KUNAI_SPEED=32,KUNAI_RANGE=16,KUNAI_HEIGHT=1.25,FLYKICK_WINDOW=.25;
 const FURY_SECONDS=8,FURY_LOCK=12,FURY_TICK=.125,FURY_RADIUS=3.5,FURY_DY=1.6,FURY_SPEED=1.15,FURY_TAKEN=.5,
  FURY_KILLS=8,FURY_PASSIVE=.01,GAIN_COMMON=.06,GAIN_HEAVY=.20;
 const KUNAI_FAN=Object.freeze([Object.freeze({count:5,spread:50*Math.PI/180}),Object.freeze({count:8,spread:70*Math.PI/180})]);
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
 // Flying kick: chamber the blade overhead on the take-off, hold it at the
 // apex, then a descending cut that ends low in front on the landing.
 const flykickKeys=[[0,...REST],[.10,-.06,1.46,.14,-.20,1.22],[.30,-.02,1.62,.18,0,1.48],[.36,0,1.62,.20,0,1.50],
  [.40,0,1.58,.30,0,1.12],[.52,0,1.30,.52,0,0],[.64,0,.98,.50,0,-.85],[.76,-.02,.97,.46,-.10,-.90],[1,...REST]];
 // Blade fan: the sword is drawn back low on the right while the torso
 // turns and the free hand throws at t=.30.
 const kunaiKeys=[[0,...REST],[.15,-.30,1.05,.10,-2.20,-.35],[.30,-.32,1.04,.08,-2.30,-.38],
  [.45,-.28,1.06,.12,-2.10,-.30],[1,...REST]];
 // Flurry: six level thrusts, extended on each centre, retracted between.
 const STABS=Object.freeze([.12,.24,.36,.48,.60,.72]),STABS_OFF=Object.freeze([.18,.30,.42,.54,.66,.78]);
 const flurryKeys=(()=>{
  const k=[[0,...REST],[.06,-.12,1.22,.18,0,.02]];
  STABS.forEach((c,i)=>{
   k.push([c,i%2?-.02:-.10,i%2?1.30:1.20,.62,i%2?.10:-.08,0]);
   k.push([c+.06,-.12,1.22,.18,0,.02]);
  });
  k.push([.88,-.12,1.20,.20,-.20,.02],[1,...REST]);
  return k;
 })();
 // Whirlwind loop (one turn per cycle): blade level at arm's length on the
 // right, rising and dipping twice. Cyclic, so it joins itself every turn;
 // entering and leaving the loop goes through the rig's carry.
 const turbineKeys=[[0,-.30,1.16,.40,-1.25,-.04],[.25,-.30,1.22,.40,-1.25,.10],[.50,-.30,1.12,.40,-1.25,-.12],
  [.75,-.30,1.20,.40,-1.25,.06],[1,-.30,1.16,.40,-1.25,-.04]];
 // Twin blades of Skanderbeg (T2), strokes 0-3. Both hands are written in the
 // coordinates of the right one (x<0: own side, heading<0: outwards); the left
 // is mirrored. Neither hand ever crosses the midline: the arms alternate,
 // open together or close at two heights, so blades and forearms never meet.
 // WINGS is their guard: hands at the width of the shoulders, points apart.
 const WINGS=[-.20,1.09,.33,-.30,.62];
 const same=(rows,dz)=>rows.map((r,i)=>i&&i<rows.length-1?[r[0],r[1],r[2],r[3]+dz,r[4],r[5]]:r);
 const crossGuard=[[0,...WINGS],[.07,-.25,1.27,.42,.58,.86],[.20,-.25,1.29,.45,.62,.84],[.74,-.25,1.28,.45,.60,.84],[1,...WINGS]];
 const wingDash=[[0,...WINGS],[.09,-.33,.98,.02,-2.55,-.42],[.40,-.34,.97,0,-2.60,-.45],[.49,-.30,1.00,.22,-1.60,-.30],[.57,-.19,1.16,.55,-.20,.05],[.65,-.34,1.46,.38,-1.00,.80],[.76,-.36,1.52,.28,-1.20,.98],[1,...WINGS]];
 const twinKeys=[
  // Right forehand down, backhand out; the left comes down as it clears.
  {R:[[0,...WINGS],[.14,-.35,1.58,.06,-1.75,1.05],[.27,-.35,1.48,.20,-1.25,.50],[.39,-.18,1.24,.54,-.05,-.02],[.48,-.12,.98,.43,.80,-.52],[.60,-.26,.95,.34,-.45,-.40],[.76,-.34,1.02,.20,-1.35,-.05],[1,...WINGS]],
   L:[[0,...WINGS],[.18,-.32,1.20,.08,-1.80,.35],[.38,-.35,1.58,.08,-1.60,1.00],[.49,-.33,1.40,.28,-1.18,.34],[.59,-.18,1.21,.54,0,-.04],[.69,-.12,.97,.43,.80,-.50],[.84,-.20,1.04,.37,-.25,.10],[1,...WINGS]],
   right:[.27,.50],left:[.47,.71]},
  // From a deep crouch both edges rise and open like wings.
  {R:[[0,...WINGS],[.15,-.15,1.00,.14,-.15,-1.05],[.26,-.14,.95,.28,-.08,-.90],[.39,-.19,1.20,.54,-.30,.02],[.50,-.34,1.54,.36,-1.00,.82],[.70,-.37,1.57,.24,-1.25,1.00],[1,...WINGS]],
   L:[[0,...WINGS],[.20,-.15,1.00,.12,-.15,-1.05],[.33,-.14,.95,.28,-.08,-.90],[.46,-.19,1.20,.54,-.30,.02],[.57,-.34,1.50,.36,-1.00,.78],[.74,-.36,1.52,.26,-1.20,.92],[1,...WINGS]],
   right:[.26,.54],left:[.33,.61]},
  // Scissors: the right closes at the neck, the left at the waist.
  {R:[[0,...WINGS],[.15,-.44,1.40,.10,-1.85,.06],[.27,-.42,1.42,.25,-1.45,.02],[.40,-.23,1.43,.55,-.12,0],[.50,-.14,1.41,.46,.86,.02],[.66,-.24,1.34,.42,-.25,.22],[1,...WINGS]],
   L:[[0,...WINGS],[.20,-.42,1.00,.06,-1.85,-.14],[.32,-.40,.98,.23,-1.45,-.10],[.46,-.23,.97,.53,-.12,-.08],[.57,-.15,.98,.43,.80,-.08],[.73,-.25,1.04,.38,-.30,.12],[1,...WINGS]],
   right:[.27,.52],left:[.32,.60]},
  // Both blades overhead, parallel, then down together: the wave.
  {R:[[0,...WINGS],[.18,-.21,1.60,.16,-.10,1.62],[.34,-.18,1.70,.10,0,2.05],[.42,-.17,1.62,.28,0,1.15],[.50,-.16,1.32,.52,0,.02],[.59,-.16,1.00,.47,0,-.78],[.76,-.18,.99,.42,-.10,-.66],[1,...WINGS]],
   L:[[0,...WINGS],[.20,-.21,1.60,.16,-.10,1.62],[.36,-.18,1.70,.10,0,2.05],[.44,-.17,1.62,.28,0,1.15],[.52,-.16,1.32,.52,0,.02],[.61,-.16,1.00,.47,0,-.78],[.78,-.18,.99,.42,-.10,-.66],[1,...WINGS]],
   right:[.34,.63],left:[.36,.65]}
  // Iaido (4) keeps the crossed draw; the dash ends with both wings open;
  // the parry crosses the swords in front, one behind the other.
  ,null,{R:wingDash,L:wingDash,right:[.46,.68],left:[.46,.68]},
  {R:crossGuard,L:same(crossGuard,.075),right:[0,0],left:[0,0]}
 ];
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
 const twinTracks=twinKeys.map(k=>k&&({R:track(k.R),L:track(k.L),right:Object.freeze(k.right),left:Object.freeze(k.left)}));
 function twinSample(tr,t,out){
  if(!(t>=0&&t<1)){out.x=WINGS[0];out.y=WINGS[1];out.z=WINGS[2];frame[3]=WINGS[3];frame[4]=WINGS[4]}
  else{sample(tr,t);out.x=frame[0];out.y=frame[1];out.z=frame[2]}
  const az=frame[3],el=frame[4],ce=Math.cos(el);
  out.dx=Math.sin(az)*ce;out.dy=Math.sin(el);out.dz=Math.cos(az)*ce;
  return out;
 }
 const SAM=host.UTSamuraiMoves||null,TOTAL=SAM?SAM.END:COUNT;
 const samKeys=SAM?SAM.build({rest:REST,sheathed:SHEATHED,slid:SLID}):null;
 const leftTracks=SAM?samKeys.left.map(k=>k&&track(k)):null;
 const tracks=[null,null,null,null,track(iaidoKeys),track(dashKeys),track(parryKeys),track(counterKeys),
  track(flykickKeys),track(kunaiKeys),track(flurryKeys),track(turbineKeys)];
 if(SAM)for(const keys of samKeys.right)tracks.push(track(keys));
 // Body of the Samurai under the blade: pelvis, chest and foot steps.
 const samBody=SAM?SAM.stance().map(m=>({pelvis:track(m.pelvis),chest:track(m.chest.map(k=>[...k,0])),
  L:Object.freeze(m.L),R:Object.freeze(m.R)})):null;
 // out: 0-3 pelvis yaw, x, y, z; 4-6 chest twist, bank, bend.
 function body(index,t,out){
  const m=samBody?.[index-COUNT];
  if(!m||!(t>=0&&t<1))return out.fill(0,0,7);
  let f=sample(m.pelvis,t);for(let k=0;k<4;k++)out[k]=f[k];
  f=sample(m.chest,t);for(let k=0;k<3;k++)out[4+k]=f[k];
  return out;
 }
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
  if(index>=COUNT)return SAM&&index<TOTAL?SAM.spin(index,t):0;
  if(index===TURBINE)return t>0&&t<1?-TAU*t:0;
  if(index!==COUNTER||!(t>0&&t<1))return 0;
  const wind=.38*smooth(t/.12)*(1-smooth((t-.12)/.18));
  return wind-TAU*smoother((t-.16)/.52);
 }
 // Set by offhand() around a call: sample the Samurai's left-hand keys,
 // before the turn of the body (no extra calls, so nothing is boxed).
 let leftHand=false;
 function pose(index,t,out){
  if(index<SLASHES)return host.UTSword.pose(index,t,out);
  // Unknown indices hold the guard (sword-pose delegates them here).
  const tr=index<TOTAL?leftHand&&leftTracks[index-COUNT]||tracks[index|0]:null;
  let x,y,z,az,el;
  if(!tr||!(t>=0&&t<1)){x=REST[0];y=REST[1];z=REST[2];az=REST[3];el=REST[4]}
  else{
   const f=sample(tr,t);
   x=f[0];y=f[1];z=f[2];az=f[3];el=f[4];
   const yaw=leftHand?0:spinYaw(index,t);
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
   trail:Object.freeze(active),span:.096,damage:1,tier:0,lift:0,throwAt:-1,stabs:null,stabHalf:.04,area:0,cone:0},extra));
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
  move('Contrattacco rotante',.80,[.14,.70],.82,{reach:2.4,spin:true,charged:true,damage:2.5,span:.16}),
  // T1. Leap 3.2 m with a 1.2 m peak, cut down a 120° cone on the descent;
  // the landing (t=.62) staggers everything within 2.2 m for 0.6 s.
  move('Calcio volante',.78,[.40,.64],.85,{tier:1,reach:2.2,cone:Math.PI/3,damage:2,charged:true,span:.12,lift:1.2,
   iframes:Object.freeze([.10,.45]),dash:Object.freeze({min:3.2,max:3.2,start:.05,end:.50}),
   land:.62,shock:2.2,stagger:.6}),
  // T1. Fan of 5 blades over 50° (T2: 8 over 70°), thrown at t=.30.
  move('Ventaglio di lame',.52,[0,0],.80,{tier:1,reach:KUNAI_RANGE,damage:.6,throwAt:.30,
   trail:Object.freeze([.25,.40]),cooldown:KUNAI_COOLDOWN}),
  // T1. Six thrusts (T2: twelve, the second blade in between), each may hit
  // again; 2.5 m inside ±14°.
  move('Affondo multiplo',1,[.08,.82],.86,{tier:1,reach:2.5,cone:14*Math.PI/180,damage:.7,span:.05,
   stabs:STABS,stabsOff:STABS_OFF,dash:Object.freeze({min:1.2,max:1.2,start:.10,end:.80})}),
  // T3. Whirlwind of the fury, looped while it lasts; area ticks, no arc.
  move('Turbine',.45,[0,1],1,{tier:3,reach:FURY_RADIUS,area:FURY_RADIUS,spin:true,charged:true,damage:.5,span:.14,
   trail:Object.freeze([0,1])}),
  ...(SAM?SAM.specs(move):[])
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
 // ---- 2.0 tier helpers (pure, allocation-free).
 // Vertical offset of the body (m): the leap of the flying kick.
 function lift(index,t){
  if(index>=COUNT)return SAM&&index<TOTAL?SAM.lift(index,t):0;
  if(index!==FLYKICK||!(t>0&&t<.62))return 0;
  return 1.2*Math.sin(Math.PI*clamp01((t-.05)/.57));
 }
 // Seconds of a move for a tier: twin blades cut strokes 0-3 by 10%.
 function duration(index,tier){
  const m=moves[index];
  if(m&&index>=COUNT)return SAM.duration(index,tier);
  return m?m.duration*(tier>=2&&index<SLASHES?.9:1):0;
 }
 // Whether the second blade cuts too: from T2, for the Samurai from T1.
 function twin(index,tier){
  return tier>=(index>=COUNT&&SAM?SAM.DUAL_TIER:2);
 }
 // Index of the thrust in contact (0-5 sword, 6-11 second blade) or -1.
 function stabActive(index,t,tier){
  const m=moves[index];
  if(!m?.stabs||!(t>=0&&t<1))return -1;
  for(let k=0;k<m.stabs.length;k++)if(Math.abs(t-m.stabs[k])<=m.stabHalf)return k;
  if(twin(index,tier))for(let k=0;k<m.stabsOff.length;k++)if(Math.abs(t-m.stabsOff[k])<=m.stabHalf)return m.stabs.length+k;
  return -1;
 }
 // How far the hands part in the moves that were written for a single grip:
 // the leap holds the swords side by side, the draw passes one over the other.
 const twinGap=t=>smooth(t/.10)*(1-smooth((t-.76)/.24));
 // Main blade of Skanderbeg's pair; pose() stays the single-sword stroke.
 function twinMain(index,t,out){
  if(twinTracks[index])return twinSample(twinTracks[index].R,t,out);
  if(!(t>=0&&t<1)||!(index>=0&&index<COUNT))return twinSample(null,-1,out);
  pose(index,t,out);
  if(index===FLYKICK){out.x-=.15*twinGap(t);out.z+=.12*smooth(t/.10)*(1-smooth((t-.22)/.12))}
  else if(index===FLURRY){const w=twinGap(t);out.x-=.09*w;out.y-=.10*w;out.z+=.14*w*clamp01((.62-out.z)/.44)}
  else if(index===IAIDO)out.y+=.08*smooth((t-.06)/.08)*(1-smooth((t-.30)/.16));
  return index===TURBINE?out:toWings(index,t,out);
 }
 // Moves written around the single guard open into the wider one at the ends.
 function toWings(index,t,out){
  const w=(index===IAIDO?0:1-smooth(t/.10))+smooth((t-.84)/.16);
  if(!(w>0))return out;
  out.x+=(WINGS[0]-REST[0])*w;out.y+=(WINGS[1]-REST[1])*w;out.z+=(WINGS[2]-REST[2])*w;
  const ce=Math.cos(WINGS[4]),dx=out.dx+(Math.sin(WINGS[3])*ce-out.dx)*w,dy=out.dy+(Math.sin(WINGS[4])-out.dy)*w,dz=out.dz+(Math.cos(WINGS[3])*ce-out.dz)*w,n=Math.hypot(dx,dy,dz)||1;
  out.dx=dx/n;out.dy=dy/n;out.dz=dz/n;
  return out;
 }
 // Contact window of a stroke for one of the two blades.
 function twinWindow(index,second){const w=twinTracks[index];return w?second?w.left:w.right:(moves[index]||moves[TURBINE]).trail}
 // Second blade (T2) in player space, same format as pose(). Mirror means
 // x -> -x and heading -> -heading (dx -> -dx).
 function mirror(out){out.x=-out.x;out.dx=-out.dx;return out}
 function offhand(index,t,out){
  index=index|0;
  const live=t>=0&&t<1;
  if(live&&index>=COUNT&&index<TOTAL){
   if(index===SAM.ARASHI){
    pose(index,t,out);out.x=-out.x;out.z=-out.z;out.dx=-out.dx;out.dz=-out.dz;return out;
   }
   // The left hand has its own keys, mirrored inside the turning body.
   const yaw=SAM.spin(index,t);
   leftHand=true;pose(index,t,out);leftHand=false;mirror(out);
   if(yaw){
    const c=Math.cos(yaw),s=Math.sin(yaw),x=out.x*c+out.z*s,dx=out.dx*c+out.dz*s;
    out.z=-out.x*s+out.z*c;out.x=x;out.dz=-out.dx*s+out.dz*c;out.dx=dx;
   }
   return out;
  }
  if(!live||index<0||index>=COUNT)return mirror(twinSample(null,-1,out));
  if(twinTracks[index])return mirror(twinSample(twinTracks[index].L,t,out));
  if(index===IAIDO){
   mirror(toWings(IAIDO,t,pose(IAIDO,t,out)));
   const under=smooth((t-.06)/.08)*(1-smooth((t-.30)/.16));out.y-=.09*under;out.z-=.07*under;return out;
  }
  if(index===COUNTER||index===TURBINE){
   pose(index,t,out);
   // Opposite side of the turn; the counter blends in and out of the guard.
   const w=index===COUNTER?smooth(t/.14)*(1-smooth((t-.70)/.28)):1;
   const rx=-out.x,rz=-out.z,rdx=-out.dx,rdz=-out.dz;
   if(w>=1){out.x=rx;out.z=rz;out.dx=rdx;out.dz=rdz;return out}
   const mx=-WINGS[0],my=WINGS[1],mz=WINGS[2],ce=Math.cos(WINGS[4]),mdx=-Math.sin(WINGS[3])*ce,mdy=Math.sin(WINGS[4]),mdz=Math.cos(WINGS[3])*ce;
   out.x=mx+(rx-mx)*w;out.y=my+(out.y-my)*w;out.z=mz+(rz-mz)*w;
   const dx=mdx+(rdx-mdx)*w,dy=mdy+(out.dy-mdy)*w,dz=mdz+(rdz-mdz)*w,n=Math.hypot(dx,dy,dz)||1;
   out.dx=dx/n;out.dy=dy/n;out.dz=dz/n;
   return out;
  }
  if(index===FLURRY)return mirror(twinMain(FLURRY,Math.min(.9999,t+.06),out));
  return mirror(twinMain(index,t,out));
 }
 // The Samurai shares dash and parry but keeps his single guard, mirrored.
 function mirrored(index,t,out){
  if(index>=COUNT&&t>=0&&t<1)return offhand(index,t,out);
  mirror(pose(t>=0&&t<1?index:SLASHES,t,out));
  if(index===PARRY&&t>=0&&t<1){
   const d=-.35*smooth(t/.07)*(1-smooth((t-.74)/.26)),ce=Math.hypot(out.dx,out.dz),az=Math.atan2(out.dx,out.dz)+d;
   out.dx=Math.sin(az)*ce;out.dz=Math.cos(az)*ce;
  }
  return out;
 }
 // Short blades: the shared moves open and close in the knife guard.
 function toGuard(index,t,out,side){
  const live=t>=0&&t<1,w=!live?1:index>=KNIFE.FIRST||index===SAM.ARASHI?0:(index===IAIDO||index===SAM.IAI?0:1-smooth(t/.10))+smooth((t-.84)/.16);
  if(!(w>0))return out;
  const G=KNIFE.GUARD,ce=Math.cos(G[4]);
  out.x+=side*(G[0]-REST[0])*w;out.y+=(G[1]-REST[1])*w;out.z+=(G[2]-REST[2])*w;
  const rx=side*Math.sin(REST[3])*Math.cos(REST[4]),ry=Math.sin(REST[4]),rz=Math.cos(REST[3])*Math.cos(REST[4]);
  if(!live){out.dx=side*Math.sin(G[3])*ce;out.dy=Math.sin(G[4]);out.dz=Math.cos(G[3])*ce;return out}
  const dx=out.dx+(side*Math.sin(G[3])*ce-rx)*w,dy=out.dy+(Math.sin(G[4])-ry)*w,dz=out.dz+(Math.cos(G[3])*ce-rz)*w,n=Math.hypot(dx,dy,dz)||1;
  out.dx=dx/n;out.dy=dy/n;out.dz=dz/n;
  return out;
 }
 const knifeMain=(index,t,out)=>toGuard(index,t,pose(index<SLASHES?-1:index,index<SLASHES?-1:t,out),1);
 const knifeOff=(index,t,out)=>toGuard(index,t,mirrored(index<SLASHES?SLASHES:index,index<SLASHES?-1:t,out),-1);
 function kunaiFan(tier){return KUNAI_FAN[tier>=2?1:0]}
 // ---- Input state machine. One state per swordsman, owned by combat.
 const ACT=Object.freeze({NONE:0,SLASH:1,IAIDO:2,DASH:3,PARRY:4,COUNTER:5,CHARGE:6,END:7,CANCEL:8,
  FLYKICK:9,KUNAI:10,FLURRY:11,FURY:12,FURY_END:13,FURY_TICK:14});
 // tier (0..3) is set by combat from the owner's upgrades, style from the
 // hero: 0 Skanderbeg, 1 Samurai. Each style maps the inputs to its moves.
 const KIT=[{SLASH:0,IAIDO,COUNTER,KUNAI,FLYKICK,FLURRY,TURBINE,leapTier:1}];
 KIT.push(SAM?{SLASH:SAM.KESA,IAIDO:SAM.IAI,COUNTER:SAM.HIKINUKI,KUNAI:SAM.FUTATSU,FLYKICK:SAM.HAYABUSA,FLURRY:SAM.RENGEKI,TURBINE:SAM.ARASHI,leapTier:2}:KIT[0]);
 // Short blades (s.arm 1..3, see knife-moves.js): four strokes of their own,
 // the rest of the Samurai's repertoire for both heroes.
 const KNIFE=host.UTKnifeMoves||null;
 if(KNIFE)KIT.push(Object.assign({},KIT[1],{SLASH:KNIFE.FIRST}));
 const kitFor=(style,arm)=>arm>0&&KNIFE?KIT[2]:KIT[style===1?1:0],kitOf=s=>kitFor(s.style,s.arm);
 function createState(){
  return {move:-1,t:-1,elapsed:0,combo:0,charge:-1,used:0,held:false,hold:0,
   pending:false,swallow:false,buffer:0,cooldown:0,counter:0,
   tier:0,style:0,arm:0,idle:0,kunaiCooldown:0,fury:0,furyGauge:0,furyLock:0,tick:0,dashEnded:9};
 }
 function start(s,index){
  s.move=index;s.t=0;s.elapsed=0;s.buffer=0;s.pending=false;
  if(index!==kitOf(s).IAIDO)s.used=0;
 }
 // Where the stick points when a stroke starts. The Samurai's third stroke
 // of a combo follows it: back retreats with a cut, left runs through, right
 // turns (T2: sixteen cuts); forward or idle keeps the classic combo, which
 // T2 closes with the falcon dive when the stick is pushed ahead.
 const DIR=Object.freeze({NONE:0,AHEAD:1,LEFT:2,RIGHT:3,BACK:4}),COMBO_IDLE=.9;
 function startSlash(s,dir){
  const k=kitOf(s);
  let index=k.SLASH+s.combo,last=s.combo===SLASHES-1;
  if(k.SLASH&&s.combo===2&&dir>DIR.AHEAD){
   last=true;
   if(dir===DIR.BACK)index=SAM.HIKIGIRI;
   else if(dir===DIR.RIGHT)index=s.tier>=2?k.FLURRY:SAM.KAITEN;
   else if(s.tier>=1&&s.kunaiCooldown<=0){index=k.KUNAI;s.kunaiCooldown=KUNAI_COOLDOWN}
   else index=k.COUNTER;
  }else if(k.SLASH&&last&&dir===DIR.AHEAD&&s.tier>=k.leapTier)index=k.FLYKICK;
  start(s,index);s.combo=last?0:s.combo+1;s.idle=0;
 }
 function chainOpen(s){
  return s.move<0||s.t>=moves[s.move].chain;
 }
 // Moves can be cancelled defensively outside their contact window.
 function guardable(s){
  if(s.move<0)return true;
  const k=kitOf(s);
  if(s.move===DASH||s.move===k.COUNTER||s.move===k.FLYKICK||s.move===k.TURBINE)return false;
  // An impalement is never dropped half way.
  if(moves[s.move].impale)return s.t>=moves[s.move].chain;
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
  * without a hold signal), dash and parry (press edges), dir (stick, see DIR), locked (roll,
  * fall, no sword: cancels and ignores). From idle a held press waits:
  * release before 0.4 s slashes, longer holds charge (s.charge 0..1) and
  * the release unleashes the iaido with s.used. During a move a press is
  * buffered for 0.25 s and fires once the chain window opens (t>=chain).
  * Tiers (s.tier): kunai and fury are press edges. T1 adds the flying
  * kick (attack during a dash, t<.9, or within 0.25 s of its end), the
  * blade fan (kunai, 4 s cooldown) and the flurry (attack during a parry
  * after its perfect window, with no counter ready). T3: a full gauge and
  * the fury press start 8 s of whirlwind (only dash allowed, FURY_TICK
  * every 0.125 s), then the gauge empties and stays locked for 12 s. */
 function chain(s,dt,input){
  dt=dt>0&&dt<1?dt:0;
  const held=!!input?.held,tap=!!input?.tap&&!held;
  const pressed=(held&&!s.held)||tap,released=!held&&s.held;
  const tier=s.tier|0,K=kitOf(s);
  s.held=held;
  s.cooldown=Math.max(0,s.cooldown-dt);s.counter=Math.max(0,s.counter-dt);s.buffer=Math.max(0,s.buffer-dt);
  s.kunaiCooldown=Math.max(0,s.kunaiCooldown-dt);s.furyLock=Math.max(0,s.furyLock-dt);
  s.dashEnded=Math.min(9,s.dashEnded+dt);
  // A pause starts the Samurai's combo again from the first cut.
  if(K.SLASH&&s.combo&&s.move<0&&s.charge<0&&!s.pending&&(s.idle+=dt)>COMBO_IDLE){s.combo=0;s.idle=0}
  if(tier>=3&&s.fury<=0&&s.furyLock<=0)s.furyGauge=Math.min(1,s.furyGauge+FURY_PASSIVE*dt);
  // The fury clock runs even while locked (roll, fall); ticks pause.
  let ended=false;
  if(s.fury>0){
   s.fury-=dt;
   if(s.fury<=0){s.fury=0;s.furyGauge=0;s.furyLock=FURY_LOCK;s.tick=0;ended=true}
  }
  if(input?.locked){
   const busy=cancel(s);s.counter=0;s.swallow=held;
   return ended?ACT.FURY_END:busy?ACT.CANCEL:ACT.NONE;
  }
  let act=ACT.NONE;
  if(s.move>=0){
   const d=duration(s.move,tier);
   s.elapsed+=dt;s.t=s.elapsed/d;
   if(s.t>=1){
    if(s.move===K.TURBINE&&s.fury>0){s.elapsed%=d;s.t=s.elapsed/d}
    else{
     if(s.move===DASH)s.dashEnded=0;
     s.move=-1;s.t=-1;s.elapsed=0;s.used=0;act=ACT.END;
    }
   }
  }
  if(ended){
   if(s.move===K.TURBINE){s.move=-1;s.t=-1;s.elapsed=0}
   s.charge=-1;s.pending=false;s.buffer=0;s.swallow=held;
   return ACT.FURY_END;
  }
  if(s.fury>0){
   // Only the dash breaks the whirlwind, which resumes afterwards.
   if(input?.dash&&s.cooldown<=0&&s.move!==DASH){
    start(s,DASH);s.cooldown=DASH_COOLDOWN;s.swallow=held;
    return ACT.DASH;
   }
   if(s.move!==DASH&&s.move!==K.TURBINE)start(s,K.TURBINE);
   s.tick=Math.min(2*FURY_TICK,s.tick+dt);
   if(s.tick>=FURY_TICK){s.tick-=FURY_TICK;return ACT.FURY_TICK}
   return act;
  }
  if(input?.fury&&tier>=3&&s.furyGauge>=1&&s.furyLock<=0){
   s.charge=-1;s.pending=false;s.buffer=0;s.counter=0;s.hold=0;s.used=0;
   s.fury=FURY_SECONDS;s.tick=0;start(s,K.TURBINE);s.swallow=held;
   return ACT.FURY;
  }
  if(input?.dash&&s.cooldown<=0&&s.move!==DASH){
   s.charge=-1;start(s,DASH);s.cooldown=DASH_COOLDOWN;s.swallow=held;
   return ACT.DASH;
  }
  if(input?.parry&&guardable(s)){
   s.charge=-1;start(s,PARRY);s.swallow=held;
   return ACT.PARRY;
  }
  if(input?.kunai&&tier>=1&&s.kunaiCooldown<=0&&guardable(s)){
   s.charge=-1;s.pending=false;start(s,K.KUNAI);s.kunaiCooldown=KUNAI_COOLDOWN;s.swallow=held;
   return ACT.KUNAI;
  }
  if(pressed){
   if(s.counter>0&&(s.move<0||s.move===PARRY||chainOpen(s))){
    s.counter=0;s.charge=-1;start(s,K.COUNTER);s.swallow=held;
    return ACT.COUNTER;
   }
   if(tier>=K.leapTier){
    if((s.move===DASH&&s.t<.9)||(s.move<0&&s.dashEnded<FLYKICK_WINDOW)){
     s.charge=-1;s.pending=false;s.dashEnded=9;start(s,K.FLYKICK);s.swallow=held;
     return ACT.FLYKICK;
    }
    if(s.move===PARRY&&s.t>=PARRY_PERFECT/moves[PARRY].duration&&s.counter<=0){
     s.charge=-1;s.pending=false;start(s,K.FLURRY);s.swallow=held;
     return ACT.FLURRY;
    }
   }
   if(s.move<0&&s.charge<0){
    if(tap){startSlash(s,input?.dir|0);return ACT.SLASH}
    s.pending=true;s.hold=0;s.swallow=false;
   }else if(s.move>=0)s.buffer=BUFFER;
  }
  if(s.charge>=0){
   if(held){s.hold+=dt;s.charge=chargeFraction(s.hold);return act}
   s.used=s.charge;s.charge=-1;start(s,K.IAIDO);s.used=Math.max(0,s.used);
   return ACT.IAIDO;
  }
  if(s.pending){
   if(released){startSlash(s,input?.dir|0);return ACT.SLASH}
   if(held){
    s.hold+=dt;
    if(s.hold>=CHARGE_START){s.pending=false;s.charge=chargeFraction(s.hold);return ACT.CHARGE}
   }
  }
  if(s.buffer>0&&chainOpen(s)){
   startSlash(s,input?.dir|0);s.swallow=held;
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
 // Fury gauge from kills (T3 only, never during the fury or its lock).
 function gain(s,heavy){
  if((s.tier|0)<3||s.fury>0||s.furyLock>0)return s.furyGauge;
  s.furyGauge=Math.min(1,s.furyGauge+(heavy?GAIN_HEAVY:GAIN_COMMON));
  return s.furyGauge;
 }
 // ---- Thrown blades: a pure pool, rendered by sword-fx (kunai.sync).
 function createKunai(capacity=16){
  const n=Math.max(1,capacity|0);
  return {n,x:new Float32Array(n),y:new Float32Array(n),z:new Float32Array(n),vx:new Float32Array(n),vz:new Float32Array(n),
   life:new Float32Array(n),owner:new Uint8Array(n),alive:new Uint8Array(n)};
 }
 // Fan of `count` blades over `spread` radians centred on yaw (+Z at yaw 0,
 // forward = (sin yaw, cos yaw)). y is the thrower's feet: the blades leave
 // at y+1.25 m. A full pool recycles the blades closest to expiry.
 function throwKunai(pool,x,y,z,yaw,count,spread,owner){
  if(!pool||!Number.isFinite(x+y+z+yaw))return 0;
  const n=Math.max(0,Math.min(pool.n,count|0)),life=KUNAI_RANGE/KUNAI_SPEED;
  for(let i=0;i<n;i++){
   let slot=-1,least=Infinity;
   for(let k=0;k<pool.n;k++){
    if(!pool.alive[k]){slot=k;break}
    if(pool.life[k]<least){least=pool.life[k];slot=k}
   }
   const a=yaw+(n>1?spread*(i/(n-1)-.5):0);
   pool.x[slot]=x;pool.y[slot]=y+KUNAI_HEIGHT;pool.z[slot]=z;
   pool.vx[slot]=Math.sin(a)*KUNAI_SPEED;pool.vz[slot]=Math.cos(a)*KUNAI_SPEED;
   pool.life[slot]=life;pool.owner[slot]=owner|0;pool.alive[slot]=1;
  }
  return n;
 }
 // Advance every live blade; hit(i,x0,y0,z0,x1,y1,z1) -> true stops it
 // (enemy or wall). Returns the blades still flying.
 function stepKunai(pool,dt,hit){
  if(!pool||!(dt>0))return 0;
  let live=0;
  for(let i=0;i<pool.n;i++){
   if(!pool.alive[i])continue;
   const step=Math.min(dt,pool.life[i]);
   const x0=pool.x[i],y0=pool.y[i],z0=pool.z[i],x1=x0+pool.vx[i]*step,z1=z0+pool.vz[i]*step;
   pool.life[i]-=dt;
   if(hit&&hit(i,x0,y0,z0,x1,y0,z1)){pool.alive[i]=0;continue}
   pool.x[i]=x1;pool.z[i]=z1;
   if(pool.life[i]<=0){pool.alive[i]=0;continue}
   live++;
  }
  return live;
 }
 host.UTSwordMoves={twinMain,twinWindow,mirrored,moves,pose,active,invulnerable,spinYaw,dashDistance,dashOffset,dashStep,
  chargeFraction,parryResult,heavyDamage,createState,chain,block,cancel,ACT,
  lift,duration,offhand,stabActive,gain,kunaiFan,createKunai,throwKunai,stepKunai,
  twin,knife:KNIFE,knifeMain,knifeOff,kit:kitFor,total:TOTAL,samurai:SAM,body,steps:i=>samBody?.[i-COUNT]||null,DIR,
  SLASHES,IAIDO,DASH,PARRY,COUNTER,FLYKICK,KUNAI,FLURRY,TURBINE,COUNT,first:SLASHES,count:COUNT,
  kunaiCooldown:KUNAI_COOLDOWN,kunaiSpeed:KUNAI_SPEED,kunaiRange:KUNAI_RANGE,kunaiHeight:KUNAI_HEIGHT,
  flykickWindow:FLYKICK_WINDOW,furySeconds:FURY_SECONDS,furyLock:FURY_LOCK,furyTick:FURY_TICK,furyRadius:FURY_RADIUS,
  furyDy:FURY_DY,furySpeed:FURY_SPEED,furyTaken:FURY_TAKEN,furyKills:FURY_KILLS,furyPassive:FURY_PASSIVE,
  gainCommon:GAIN_COMMON,gainHeavy:GAIN_HEAVY,
  KUNAI_COOLDOWN,KUNAI_SPEED,KUNAI_RANGE,KUNAI_HEIGHT,FLYKICK_WINDOW,FURY_SECONDS,FURY_LOCK,FURY_TICK,FURY_RADIUS,
  FURY_DY,FURY_SPEED,FURY_TAKEN,FURY_KILLS,FURY_PASSIVE,GAIN_COMMON,GAIN_HEAVY,KUNAI_FAN,sheath,stance,rest:Object.freeze(REST.slice()),
  chainOpen:CHAIN_OPEN,buffer:BUFFER,chargeStart:CHARGE_START,chargeFull:CHARGE_FULL,
  dashCooldown:DASH_COOLDOWN,parryPerfect:PARRY_PERFECT,parrySimple:PARRY_SIMPLE,
  parryFactor:PARRY_FACTOR,counterWindow:COUNTER_WINDOW,chargeWalk:CHARGE_WALK,heavy:HEAVY};
})(typeof window==='undefined'?globalThis:window);
