/* Moves of the Samurai hero, indices 12..23 of UTSwordMoves (design notes
 * and sources in docs/SAMURAI.md). Loaded before sword-moves.js, which adds
 * the shared poses (guard, sheathed blade) through build(). Pure and
 * allocation-free after load: rig, fixed-step combat and network replica
 * sample the same clock.
 * Every move follows the timing measured on recorded swordplay: a slow
 * coil, a cut of about .15 s, a dead stop, a held zanshin and a slow return.
 * Pelvis keys lead the chest by ~.05 s and the blade by ~.10 s; the feet
 * step on the ground and stay where they land. No somersaults. */
(function(host){
 'use strict';
 const TAU=Math.PI*2,FIRST=12;
 const KESA=12,GYAKU=13,TSUKI=14,OTOSHI=15,IAI=16,HIKINUKI=17,FUTATSU=18,HAYABUSA=19,RENGEKI=20,ARASHI=21,HIKIGIRI=22,KAITEN=23,END=24;
 const clamp01=v=>v<=0?0:v>=1?1:v;
 const deg=Math.PI/180;
 // Seconds at tier 0 and the pace of each tier: T1 keeps the weight of two
 // swords, T2 «Passo del vento» is a third faster, T3 a little more.
 const SECONDS=[.96,.94,1.10,1.16,1.10,1.16,1.36,1.20,1.50,.72,1.00,1.26];
 const PACE=[1,.96,.78,.73];
 // A full turn costs a body at least .6 s: the turning cut speeds up less.
 const TURN_PACE=[1,.98,.90,.86];
 // One stepped turn to the right (negative yaw), nearly constant in speed.
 const TURN=[.13,.60],RAMP=.27;
 function wheel(u){
  if(u<=0)return 0;if(u>=1)return 1;
  const k=1/(1-RAMP);
  return u<RAMP?k*u*u/(2*RAMP):u>1-RAMP?1-k*(1-u)*(1-u)/(2*RAMP):k*(u-RAMP/2);
 }
 function spin(index,t){
  if(!(t>0&&t<1))return 0;
  if(index===ARASHI)return -TAU*t;
  return index===KAITEN?-TAU*wheel((t-TURN[0])/(TURN[1]-TURN[0])):0;
 }
 const LEAP={[OTOSHI]:[.20,.45,.26],[HAYABUSA]:[.15,.45,.62]};
 function lift(index,t){
  const l=LEAP[index];
  if(!l||!(t>l[0]&&t<l[1]))return 0;
  const u=(t-l[0])/(l[1]-l[0]);
  return 4*l[2]*u*(1-u);
 }
 function duration(index,tier){
  tier=Math.max(0,Math.min(3,tier|0));
  return SECONDS[index-FIRST]*(index===ARASHI?1:(index===KAITEN?TURN_PACE:PACE)[tier]);
 }
 const BEATS=Object.freeze([.14,.23,.32,.41,.50,.59,.68,.77]),BEATS_OFF=Object.freeze([.185,.275,.365,.455,.545,.635,.725,.815]);
 /* Keyframes [t,x,y,z,heading,elevation] in the frame of the turning body
  * (+Z ahead, +X left, heading positive to the left). The left hand uses the
  * same convention and is mirrored by sword-moves.js. */
 function build({rest:R,sheathed,slid}){
  const right=[
   // Kesagiri: hasso guard by the right ear, a still beat, the diagonal cut.
   [[0,...R],[.17,-.21,1.44,.15,-.52,1.05],[.29,-.235,1.555,.06,-.68,1.43],[.345,-.24,1.565,.05,-.70,1.46],[.40,-.10,1.45,.42,-.34,.66],
    [.435,.04,1.22,.55,.14,0],[.47,.17,1.02,.45,.66,-.52],[.51,.215,.965,.36,.96,-.76],[.555,.205,.985,.36,.92,-.66],[.74,.205,.99,.355,.91,-.64],[1,...R]],
   // Kiri-age: from the low left the edge climbs back up to the right.
   [[0,...R],[.17,.20,1.02,.30,1.15,-.55],[.28,.235,.955,.24,1.42,-.84],[.33,.235,.95,.24,1.45,-.86],[.385,.12,1.06,.48,.60,-.34],
    [.42,-.02,1.22,.56,0,.10],[.46,-.18,1.42,.42,-.70,.66],[.50,-.23,1.53,.31,-1.02,.95],[.55,-.225,1.51,.32,-.98,.90],[.74,-.225,1.50,.32,-.96,.88],[1,...R]],
   // Tsuki: chambered at the hip, lunge, blade held through the body,
   // twisted, drawn out, blood flicked aside (chiburi).
   [[0,...R],[.15,-.21,1.14,.07,-.07,.04],[.235,-.225,1.15,0,-.03,.03],[.265,-.225,1.15,-.01,-.03,.03],[.35,-.03,1.25,.60,0,.03],[.385,-.03,1.25,.59,0,.03],[.54,-.03,1.27,.60,0,.06],
    [.605,-.05,1.25,.57,.03,.11],[.67,-.23,1.18,.14,-.14,.03],[.73,-.26,1.16,.16,-.30,-.02],[.79,-.35,1.07,.28,-1.18,-.56],[.86,-.34,1.05,.30,-1.12,-.58],[1,...R]],
   // Otoshi: the blade rises overhead, a short hop in, one vertical cut.
   [[0,...R],[.15,-.09,1.38,.24,-.18,1.0],[.28,-.02,1.62,.13,0,1.72],[.335,-.01,1.64,.12,0,1.80],[.385,0,1.52,.36,0,.82],
    [.42,0,1.26,.55,0,-.06],[.455,0,.99,.50,0,-.72],[.485,0,.94,.46,0,-.92],[.53,0,.965,.47,0,-.84],[.74,0,.97,.47,0,-.82],[1,...R]],
   // Iai: the draw crosses the run, then the blade stays out, perfectly
   // still, long after the bodies are behind. Slow chiburi.
   [[0,...sheathed],[.05,...slid],[.11,.16,1.13,.47,1.90,-.06],[.16,.06,1.15,.54,.90,-.04],[.21,-.06,1.17,.58,.05,-.03],
    [.27,-.28,1.18,.50,-1.0,-.04],[.32,-.345,1.19,.36,-1.42,.03],[.37,-.34,1.19,.37,-1.36,.02],[.64,-.34,1.19,.37,-1.35,.01],
    [.75,-.32,1.36,.30,-1.20,.50],[.82,-.35,1.05,.38,-.92,-.68],[.88,-.35,1.05,.38,-.90,-.66],[1,...R]],
   // Hikinuki: thrust, a held breath, then the hips turn and tear it out.
   [[0,...R],[.09,-.21,1.17,.05,0,.03],[.12,-.215,1.17,.03,0,.03],[.19,-.03,1.24,.60,0,.03],[.40,-.03,1.26,.60,0,.08],[.45,-.01,1.25,.58,.08,.04],
    [.50,-.18,1.19,.52,-.75,0],[.545,-.30,1.17,.42,-1.42,-.02],[.58,-.295,1.17,.42,-1.36,-.02],[.73,-.295,1.165,.42,-1.34,-.04],[.83,-.34,1.05,.38,-1.10,-.62],[1,...R]],
   // Futatsu-zuki: both swords through the chest, the lift, the held
   // weight, then the arms are thrown open.
   [[0,...R],[.13,-.26,1.20,.07,.05,0],[.185,-.27,1.20,.03,.06,0],[.25,-.12,1.22,.55,.17,.04],[.35,-.12,1.24,.55,.17,.07],
    [.48,-.12,1.45,.48,.17,.26],[.585,-.115,1.46,.48,.19,.27],[.625,-.24,1.38,.42,-.55,.16],[.665,-.43,1.27,.22,-1.52,.04],[.70,-.42,1.27,.23,-1.45,.03],[.82,-.42,1.24,.22,-1.44,-.02],
    [.90,-.37,1.06,.30,-1.18,-.52],[1,...R]],
   // Hayabusa: low run, a leap, both points driven down into the body.
   [[0,...R],[.12,-.26,1.08,.10,-.55,-.30],[.24,-.15,1.52,.24,-.05,.55],[.33,-.10,1.66,.26,0,-.10],[.38,-.10,1.62,.30,0,-.55],
    [.45,-.10,1.12,.44,0,-1.16],[.49,-.10,1.09,.44,0,-1.18],[.66,-.10,1.10,.44,0,-1.17],[.74,-.16,1.40,.30,-.14,-.80],[.82,-.35,1.13,.30,-1.22,-.40],
    [.89,-.35,1.05,.34,-1.0,-.62],[1,...R]],
   null,
   // Arashi loop: one turn per cycle, the edge rising and falling.
   [[0,-.30,1.16,.40,-1.25,-.06],[.25,-.29,1.30,.40,-1.20,.22],[.50,-.30,1.16,.40,-1.25,-.02],[.75,-.30,1.04,.40,-1.25,-.26],[1,-.30,1.16,.40,-1.25,-.06]],
   // Hiki-giri: the level cut that covers a leap backwards.
   [[0,...R],[.11,-.33,1.18,.20,-1.55,.02],[.17,-.345,1.19,.13,-1.88,.04],[.23,-.16,1.20,.50,-.70,0],[.265,.02,1.19,.56,.10,-.03],[.31,.17,1.14,.42,1.05,-.10],
    [.35,.20,1.12,.34,1.38,-.14],[.40,.195,1.12,.35,1.32,-.13],[.68,.19,1.12,.36,1.28,-.10],[1,...R]],
   // Kaiten: the hips turn away first, the blade trails low on the left and
   // is released only as the chest comes back to face the enemy.
   [[0,...R],[.13,.20,1.06,.28,1.30,-.35],[.20,.215,1.04,.27,1.42,-.38],[.42,.19,1.06,.34,1.22,-.26],[.475,.08,1.14,.51,.50,-.10],[.515,-.05,1.24,.56,-.05,.10],
    [.56,-.23,1.38,.42,-.95,.36],[.60,-.29,1.43,.34,-1.30,.44],[.64,-.285,1.42,.35,-1.24,.42],[.78,-.285,1.41,.35,-1.22,.40],[1,...R]]
  ];
  const wing=[-.30,1.10,.34,-1.15,-.18];
  const left=[
   // The second kesa follows and closes an X on the same body.
   [[0,...R],[.18,-.20,1.40,.18,-.50,1.0],[.36,-.225,1.53,.09,-.66,1.32],[.425,-.23,1.54,.08,-.68,1.35],[.475,-.10,1.43,.42,-.34,.66],[.51,.04,1.20,.55,.14,0],
    [.55,.17,1.02,.45,.66,-.52],[.59,.20,.985,.37,.92,-.68],[.63,.195,1.0,.37,.89,-.62],[.76,.195,1.0,.37,.88,-.60],[1,...R]],
   [[0,...R],[.17,-.22,1.02,.24,-1.0,-.50],[.38,-.24,.96,.20,-1.28,-.78],[.43,-.22,.97,.24,-1.20,-.74],[.49,-.02,1.20,.55,-.10,.06],[.53,.14,1.38,.42,.55,.60],
    [.57,.17,1.46,.33,.80,.84],[.62,.165,1.45,.34,.76,.80],[.76,.165,1.44,.34,.75,.78],[1,...R]],
   // Niten: the left sword guards high, then stabs over the first.
   [[0,...R],[.16,-.16,1.50,.24,.55,.25],[.36,-.16,1.46,.18,.10,.02],[.40,-.16,1.46,.17,.09,.02],[.47,-.08,1.36,.56,.06,-.08],[.56,-.08,1.35,.56,.06,-.08],
    [.67,-.22,1.22,.14,-.14,.02],[.79,-.35,1.07,.28,-1.18,-.54],[.86,-.34,1.05,.30,-1.12,-.56],[1,...R]],
   [[0,...R],[.15,-.14,1.38,.24,-.20,.98],[.28,-.08,1.60,.14,0,1.66],[.345,-.08,1.62,.13,0,1.74],[.395,-.08,1.50,.36,0,.80],
    [.43,-.08,1.26,.54,0,-.06],[.465,-.08,.99,.49,0,-.70],[.495,-.08,.95,.45,0,-.88],[.54,-.08,.97,.46,0,-.80],[.74,-.08,.975,.46,0,-.78],[1,...R]],
   [[0,...sheathed],[.05,...slid],[.13,.12,1.10,.47,1.60,-.10],[.22,-.10,1.12,.55,-.15,-.05],[.30,...wing],[.70,...wing],[.84,-.35,1.05,.36,-.95,-.60],[1,...R]],
   [[0,...R],[.12,-.20,1.42,.22,.35,.20],[.40,-.20,1.42,.22,.30,.15],[.47,-.12,1.32,.46,.35,.05],[.54,-.32,1.22,.40,-1.05,0],[.72,-.32,1.21,.40,-1.0,-.03],[.84,-.35,1.05,.36,-.95,-.55],[1,...R]],
   null,null,null,null,
   // The left blade stays forward between the samurai and the enemy.
   [[0,...R],[.14,-.18,1.16,.32,.30,.35],[.40,-.16,1.18,.40,.22,.22],[.68,-.16,1.18,.40,.22,.22],[1,...R]],
   [[0,...R],[.15,...wing],[.46,-.28,1.12,.38,-1.0,-.16],[.52,-.10,1.20,.54,-.20,0],[.58,.13,1.30,.44,.66,.22],[.63,.16,1.32,.40,.80,.26],[.78,.155,1.32,.40,.78,.25],[1,...R]]];
  // Rengeki: eight alternating kesa per hand, shoulders and hips driving.
  const rush=[[0,...R]],high=[-.20,1.42,.32,-.88,.70],low=[.16,1.03,.38,.86,-.46];
  rush.push([.08,...high]);
  BEATS.forEach((c,i)=>{
   rush.push([c,0,1.22,.56,0,0],[c+.036,...(i%2?high:low)]);
  });
  rush.push([.90,-.21,1.44,.31,-.90,.74],[1,...R]);
  right[RENGEKI-FIRST]=rush;left[RENGEKI-FIRST]=rush;
  return {right,left};
 }
 /* The body under the blade, one entry per move.
  * pelvis [t,yaw,x,y,z] and chest [t,twist,bank,bend] in radians and metres;
  * L and R: steps [from,to,x,z,yaw,height,heel]. A foot swings between `from`
  * and `to` and lands at x,z from the body, turned by yaw; then it is locked
  * to the ground until its next step. x=null turns it on the spot. */
 // A landing seen from a body that has already turned by `a`.
 const at=(from,to,x,z,a,h,heel=0,yaw=0)=>[from,to,x*Math.cos(a)+z*Math.sin(a),z*Math.cos(a)-x*Math.sin(a),a+yaw,h,heel];
 const home=(l,r)=>({L:[l,l+.14,.10,.02,.12,.04,0],R:[r,Math.min(1,r+.14),-.10,-.02,-.12,.04,0]});
 function stance(){
  const h=home(.86,.76);
  return [
   // Weight to the rear leg, then the right foot steps in with the cut.
   {pelvis:[[0,0,0,0,0],[.23,-.30,-.03,-.045,-.07],[.40,.24,.02,-.13,.10],[.49,.33,.03,-.175,.13],[.56,.30,.03,-.165,.125],[.74,.28,.03,-.155,.12],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.28,-.46,-.10,-.11],[.33,-.47,-.10,-.11],[.45,.34,.10,.20],[.505,.46,.12,.27],[.56,.42,.11,.24],[.74,.40,.10,.23],[1,0,0,0]],
    L:[[.30,.46,null,0,.40,0,.42],h.L],R:[[.24,.42,-.11,.40,0,.07,0],h.R]},
   // Sinks over the left foot and unwinds upwards.
   {pelvis:[[0,0,0,0,0],[.21,.30,.03,-.15,-.03],[.29,.31,.03,-.165,-.03],[.40,-.18,-.02,-.09,.08],[.48,-.30,-.03,-.05,.10],[.55,-.27,-.03,-.06,.095],[.74,-.25,-.03,-.06,.09],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.26,.46,.10,.20],[.32,.47,.10,.21],[.435,-.32,-.08,.02],[.495,-.46,-.11,-.07],[.55,-.42,-.10,-.05],[.74,-.40,-.10,-.04],[1,0,0,0]],
    L:[[.22,.40,.12,.38,.05,.07,0],h.L],R:[[.28,.44,null,0,-.42,0,.40],h.R]},
   // Chambered, everything behind the point; draws out leaning back.
   {pelvis:[[0,0,0,0,0],[.20,-.34,-.02,-.10,-.11],[.31,.30,.02,-.19,.20],[.38,.34,.02,-.215,.235],[.55,.33,.02,-.21,.23],[.64,-.10,0,-.17,.02],[.74,-.16,-.01,-.13,-.02],[.84,-.12,0,-.10,0],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.24,-.40,-.03,.05],[.34,.36,.05,.28],[.39,.40,.05,.31],[.56,.40,.05,.30],[.67,-.24,-.05,.06],[.78,-.30,-.06,.05],[.86,-.26,-.05,.05],[1,0,0,0]],
    L:[[.27,.42,.13,-.36,.55,.03,.38],h.L],R:[[.24,.355,-.09,.52,0,.08,0],[.60,.74,-.10,.26,-.05,.03,0],h.R]},
   // Rises onto the toes under the blade, drops with it, stays low.
   {pelvis:[[0,0,0,0,0],[.13,0,0,-.15,-.05],[.20,0,0,-.10,0],[.30,0,0,.02,0],[.40,0,0,-.10,.06],[.48,0,0,-.34,.09],[.54,0,0,-.315,.085],[.74,0,0,-.29,.08],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.15,-.12,0,.10],[.30,0,0,-.20],[.34,0,0,-.21],[.44,0,0,.26],[.49,0,0,.42],[.54,0,0,.37],[.74,0,0,.34],[1,0,0,0]],
    L:[[.19,.45,.13,-.26,.45,.10,.62],h.L],R:[[.17,.43,-.10,.40,-.05,.14,0],h.R]},
   // One long sliding step through the enemy, then absolute stillness.
   {pelvis:[[0,0,0,0,0],[.06,.16,0,-.12,.02],[.18,-.10,0,-.23,.16],[.29,-.26,.02,-.25,.19],[.36,-.24,.02,-.245,.17],[.64,-.23,.02,-.235,.16],[.82,-.14,0,-.13,.05],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.09,.34,.02,.26],[.24,-.34,-.06,.34],[.31,-.48,-.08,.30],[.37,-.45,-.08,.28],[.64,-.44,-.07,.26],[.82,-.26,-.03,.10],[1,0,0,0]],
    L:[[.04,.16,.12,.40,0,.08,0],[.27,.37,.14,-.40,.50,.03,.45],h.L],R:[[0,.05,null,0,-.2,0,.5],[.15,.32,-.09,.50,0,.09,0],h.R]},
   // Short lunge, a still beat on the steel, the hips tear it out.
   {pelvis:[[0,0,0,0,0],[.08,-.24,-.02,-.08,-.07],[.17,.28,.02,-.18,.19],[.22,.31,.02,-.20,.21],[.38,.33,.02,-.21,.20],[.49,-.30,-.02,-.17,.06],[.56,-.42,-.03,-.16,.03],[.74,-.40,-.03,-.15,.03],[.86,-.16,0,-.08,0],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.10,-.30,-.03,.04],[.18,.34,.05,.27],[.40,.40,.06,.29],[.52,-.36,-.08,.10],[.57,-.52,-.11,.05],[.74,-.48,-.10,.05],[.86,-.24,-.04,.05],[1,0,0,0]],
    L:[[.16,.30,.13,-.32,.5,.03,.36],[.42,.55,null,0,-.10,0,.30],h.L],R:[[.08,.19,-.09,.46,0,.07,0],[.40,.54,-.16,.24,-.75,.05,0],h.R]},
   // Sinks, drives in square, straightens the legs under the weight and
   // opens the chest as the arms are thrown apart.
   {pelvis:[[0,0,0,0,0],[.15,0,0,-.15,-.10],[.23,0,0,-.21,.20],[.30,0,0,-.23,.22],[.36,0,0,-.22,.20],[.48,0,0,-.05,.11],[.57,0,0,-.045,.10],[.62,0,0,-.10,.08],[.69,0,0,-.17,.08],[.82,0,0,-.15,.07],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.17,0,0,.20],[.25,0,0,.32],[.36,0,0,.28],[.49,0,0,-.08],[.58,0,0,-.05],[.665,0,0,-.28],[.72,0,0,-.24],[.82,0,0,-.20],[1,0,0,0]],
    L:[[.24,.38,.14,-.32,.45,.03,.40],[.44,.54,null,0,.35,0,.08],h.L],R:[[.17,.27,-.11,.44,0,.08,0],h.R]},
   // Low strides, the leap, both knees fold over the pinned body.
   {pelvis:[[0,0,0,0,0],[.12,0,0,-.21,.05],[.22,0,0,-.03,.06],[.36,0,0,-.02,.02],[.47,0,0,-.38,.07],[.54,0,0,-.36,.07],[.66,0,0,-.35,.07],[.82,-.12,0,-.12,.02],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.11,0,0,.34],[.24,0,0,-.12],[.32,0,0,-.10],[.45,0,0,.46],[.50,0,0,.52],[.66,0,0,.49],[.82,-.22,-.03,.08],[1,0,0,0]],
    L:[[.02,.13,.11,.34,0,.10,0],[.20,.45,.15,-.16,.35,.24,.66],h.L],R:[[.13,.43,-.12,.32,-.1,.30,0],h.R]},
   // Eight shoulder turns, small sliding steps forward.
   {pelvis:swing(.20,-.15,.10,-.016),chest:swing(.40,.05,.19,.006,true),
    L:[[.10,.20,.12,-.16,.35,.02,.25],[.30,.40,.12,-.16,.35,.02,.25],[.48,.58,.12,-.16,.35,.02,.25],[.66,.76,.12,-.16,.35,.02,.25],h.L],
    R:[[.06,.16,-.11,.32,0,.05,0],[.25,.34,-.11,.32,0,.04,0],[.43,.52,-.11,.32,0,.04,0],[.61,.70,-.11,.32,0,.04,0],[.82,.94,-.10,-.02,-.12,.04,0]]},
   // Storm: low and wide, each foot stepping round in turn, half a turn each.
   {pelvis:[[0,0,0,-.14,.02],[.25,0,.02,-.11,.02],[.50,0,0,-.14,.02],[.75,0,-.02,-.11,.02],[1,0,0,-.14,.02]],
    chest:[[0,-.16,-.08,.13],[.5,-.20,-.06,.11],[1,-.16,-.08,.13]],
    L:[at(.02,.24,.17,.06,-TAU*.32,.08,.12),at(.52,.74,.17,.06,-TAU*.82,.08,.12)],
    R:[at(.27,.49,-.17,.06,-TAU*.57,.08,.12),at(.77,.98,-.17,.06,-TAU*1.06,.08,.12)]},
   // Backwards off the front foot, the cut leaves with the hips.
   {pelvis:[[0,0,0,0,0],[.10,-.30,0,-.13,.04],[.21,.14,0,-.06,.02],[.30,.36,0,-.09,-.04],[.44,.34,0,-.20,-.06],[.52,.30,0,-.19,-.05],[.70,.28,0,-.17,-.04],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.14,-.50,-.05,.12],[.18,-.52,-.05,.12],[.28,.30,.05,.16],[.345,.50,.08,.18],[.40,.46,.07,.17],[.70,.42,.06,.15],[1,0,0,0]],
    L:[[.20,.45,.14,-.36,.45,.12,.10],h.L],R:[[.26,.52,-.11,.24,0,.10,0],h.R]},
   // Turning cut: three real steps carry the turn; the pelvis sinks.
   {pelvis:[[0,0,0,0,0],[.11,.26,.02,-.08,-.03],[.20,.05,.02,-.13,0],[.40,0,0,-.13,0],[.50,-.10,0,-.11,.05],[.58,-.26,0,-.10,.09],[.64,-.24,0,-.10,.085],[.78,-.22,0,-.10,.08],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.13,.42,.05,.14],[.22,.34,.03,.12],[.42,.44,.03,.12],[.54,-.24,-.06,.04],[.59,-.44,-.10,0],[.64,-.40,-.09,.01],[.78,-.38,-.08,.02],[1,0,0,0]],
    L:[at(.15,.31,.16,.10,-TAU*.44,.09),at(.42,.58,.13,-.28,-TAU,.06,.36,.4),[.86,1,.10,.02,.12-TAU,.04,0]],
    R:[at(.30,.45,-.15,.10,-TAU*.80,.09),at(.46,.56,-.11,.36,-TAU,.05),[.76,.90,-.10,-.02,-.12-TAU,.04,0]]}
  ];
  // Shoulder rhythm of the flurry: the pelvis (lead<0) moves first.
  function swing(size,a,b,lead,chest){
   const row=(t,w,k)=>chest?[t,w*size,w*a,k*b]:[t,w*size,0,k*a,k*b],rows=[row(0,0,0),row(.07,-1,1)];
   BEATS.forEach((c,i)=>rows.push(row(c+.036+lead,i%2?-1:1,1)));
   rows.push(row(.88,-.6,.8),row(1,0,0));
   return rows;
  }
 }
 const F=Object.freeze,dash=(d,start,end,max=d)=>F({min:d,max,start,end});
 /* Extra fields read by combat.js:
  *  impale {in,out,reach,half,max,raise}: bodies in front are run through at
  *  `in`, held on the steel and torn open when it leaves them at `out`.
  *  arc: [from,to] window of the free blade besides the impalement.
  *  still: chance factor of the delayed cut (docs/SAMURAI.md). */
 function specs(move){
  return [
   move('Kesagiri',SECONDS[0],[.35,.56],.58,{reach:1.9,span:.06,damage:1.15,trail:F([.345,.60]),offShift:.08,stop:true,dash:dash(.42,.24,.43),still:1}),
   move('Kiri-age, taglio che risale',SECONDS[1],[.34,.56],.58,{reach:1.95,span:.06,damage:1.2,trail:F([.33,.60]),offShift:.06,stop:true,dash:dash(.46,.24,.42),still:1}),
   move('Tsuki, affondo che trapassa',SECONDS[2],[.28,.66],.78,{reach:2.2,span:.05,damage:1.4,trail:F([.265,.42]),dash:dash(1.15,.255,.37),cone:20*deg,
    impale:F({in:.325,out:.62,reach:2.2,half:.42,max:2,raise:0})}),
   move('Otoshi, fendente dal cielo',SECONDS[3],[.345,.50],.66,{reach:2.2,charged:true,damage:2.4,span:.06,lift:LEAP[OTOSHI][2],trail:F([.335,.54]),stop:true,dash:dash(1.3,.18,.45),
    cone:70*deg,land:.45,shock:2.4,stagger:.7,still:1}),
   move('Iai, passo dell\'ombra',SECONDS[4],[.11,.36],.72,{reach:2.6,charged:true,damage:3.2,span:.08,trail:F([.11,.42]),dash:dash(3,0,.32,7),iframes:F([0,.36]),still:3}),
   move('Hikinuki, contrattacco',SECONDS[5],[.14,.58],.68,{reach:2.4,charged:true,damage:2.5,span:.06,trail:F([.42,.64]),cone:Math.PI*.6,dash:dash(1.1,.10,.20),iframes:F([0,.45]),
    impale:F({in:.165,out:.46,reach:2.3,half:.60,max:1,raise:0}),arc:F([.455,.56])}),
   move('Futatsu-zuki, doppia infilzata',SECONDS[6],[.20,.68],.76,{tier:1,reach:2.3,charged:true,damage:3,span:.06,trail:F([.585,.74]),cone:Math.PI*.6,dash:dash(2.4,.175,.27),iframes:F([.10,.66]),
    impale:F({in:.235,out:.61,reach:2.4,half:.75,max:3,raise:.42}),arc:F([.605,.67]),cooldown:4}),
   move('Hayabusa, picchiata del falco',SECONDS[7],[.36,.66],.80,{tier:2,reach:2.3,charged:true,damage:3.4,span:.05,lift:LEAP[HAYABUSA][2],trail:F([.33,.52]),cone:60*deg,dash:dash(3.6,.05,.45),iframes:F([.02,.50]),
    impale:F({in:.45,out:.68,reach:2.0,half:.75,max:3,raise:0,hold:false}),land:.45,shock:2.8,stagger:.9}),
   move('Rengeki, sedici tagli',SECONDS[8],[.10,.85],.88,{tier:2,reach:2.5,cone:62*deg,damage:.75,span:.05,trail:F([.07,.88]),stabs:BEATS,stabsOff:BEATS_OFF,stabHalf:.02,stop:true,dash:dash(1.6,.08,.82)}),
   move('Arashi, tempesta di lame',SECONDS[9],[0,1],1,{tier:3,reach:3.7,area:3.7,spin:true,charged:true,damage:.6,span:.13,trail:F([0,1])}),
   move('Hiki-giri, taglio in ritirata',SECONDS[10],[.18,.36],.62,{reach:2.8,charged:false,damage:1.6,span:.07,trail:F([.17,.42]),cone:80*deg,dash:dash(-3.4,.245,.52),iframes:F([.10,.54]),still:1.5}),
   move('Kaiten, taglio con rotazione',SECONDS[11],[.42,.61],.72,{reach:2.4,spin:true,charged:true,damage:2.6,span:.07,trail:F([.40,.68]),cone:Math.PI,stop:true,dash:dash(.9,.14,.54),iframes:F([.16,.46]),still:1.5})
  ];
 }
 // Second blade in the hand from T1 (Skanderbeg gets his at T2).
 host.UTSamuraiMoves={FIRST,END,KESA,GYAKU,TSUKI,OTOSHI,IAI,HIKINUKI,FUTATSU,HAYABUSA,RENGEKI,ARASHI,HIKIGIRI,KAITEN,
  SECONDS:F(SECONDS),PACE:F(PACE),DUAL_TIER:1,spin,lift,duration,build,stance,specs};
})(typeof window==='undefined'?globalThis:window);
