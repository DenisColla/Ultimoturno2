/* Moves of the Samurai hero, indices 12..21 of UTSwordMoves (design notes
 * and sources in docs/SAMURAI.md). Loaded before sword-moves.js, which adds
 * the shared poses (guard, sheathed blade) through build(). Pure and
 * allocation-free after load: rig, fixed-step combat and network replica
 * sample the same clock.
 * Every move follows jo-ha-kyu: a still, coiled wind-up, an explosive cut
 * led by the hips, then a held zanshin. Impalements enter, hold, tear out. */
(function(host){
 'use strict';
 const TAU=Math.PI*2,FIRST=12;
 const KESA=12,GYAKU=13,TSUKI=14,OTOSHI=15,IAI=16,HIKINUKI=17,FUTATSU=18,HAYABUSA=19,RENGEKI=20,ARASHI=21,END=22;
 const clamp01=v=>v<=0?0:v>=1?1:v;
 const smooth=v=>{v=clamp01(v);return v*v*(3-2*v)};
 const smoother=v=>{v=clamp01(v);return v*v*v*(v*(6*v-15)+10)};
 const deg=Math.PI/180;
 // Seconds at tier 0 and the pace of each tier: T1 keeps the weight of two
 // swords, T2 «Passo del vento» is a third faster, T3 a little more.
 const SECONDS=[.66,.74,.98,1.02,.98,1.02,1.16,1.06,1.30,.42];
 const PACE=[1,.96,.74,.70];
 // Full turns to the right (negative yaw), always ending where they began.
 const TURNS=[null,[.12,.60],null,[.16,.46],[.40,.72],[.40,.76],[.60,.80],null,[.38,.62],null];
 const FLIP=[.07,.40];
 function spin(index,t){
  if(!(t>0&&t<1))return 0;
  if(index===ARASHI)return -TAU*t;
  const w=TURNS[index-FIRST];
  return w?-TAU*smoother((t-w[0])/(w[1]-w[0])):0;
 }
 // Forward somersault of the falcon dive (radians, visual only).
 function flip(index,t){return index===HAYABUSA&&t>FLIP[0]&&t<FLIP[1]?TAU*smooth((t-FLIP[0])/(FLIP[1]-FLIP[0])):0}
 const LEAP={[OTOSHI]:[.12,.57,.62],[HAYABUSA]:[.04,.45,1.45]};
 function lift(index,t){
  const l=LEAP[index];
  return l&&t>l[0]&&t<l[1]?l[2]*Math.sin(Math.PI*(t-l[0])/(l[1]-l[0])):0;
 }
 function duration(index,tier){
  return SECONDS[index-FIRST]*(index===ARASHI?1:PACE[Math.max(0,Math.min(3,tier|0))]);
 }
 /* Keyframes [t,x,y,z,heading,elevation] in the frame of the turning body
  * (+Z ahead, +X left, heading positive to the left). The left hand uses the
  * same convention and is mirrored by sword-moves.js. */
 function build({rest:R,sheathed,slid}){
  const right=[
   // Kesagiri: hasso guard by the right ear, a still beat, the diagonal cut.
   [[0,...R],[.18,-.20,1.50,.14,-.50,1.12],[.32,-.22,1.55,.10,-.62,1.32],[.39,-.10,1.44,.42,-.34,.66],[.46,.04,1.22,.55,.14,0],
    [.53,.17,1.02,.45,.66,-.52],[.61,.22,.97,.35,.98,-.72],[.78,.21,.99,.33,1.0,-.62],[1,...R]],
   // Gyaku-kesa: the body whirls and drags the edge from low left to high right.
   [[0,...R],[.14,.20,1.02,.28,1.30,-.50],[.32,.15,1.04,.42,.85,-.36],[.44,-.02,1.20,.55,0,.08],[.55,-.19,1.40,.42,-.78,.62],
    [.66,-.23,1.48,.32,-1.05,.86],[.80,-.22,1.46,.31,-1.0,.84],[1,...R]],
   // Tsuki: chambered at the hip, lunge, blade held through the body,
   // twisted, torn out, blood flicked aside (chiburi).
   [[0,...R],[.13,-.21,1.14,.05,-.06,.03],[.24,-.22,1.15,.01,-.03,.03],[.31,-.04,1.25,.60,0,.03],[.46,-.03,1.27,.61,0,.07],
    [.57,-.04,1.25,.58,.03,.12],[.66,-.17,1.20,.12,-.10,.05],[.76,-.35,1.12,.26,-1.30,-.35],[.86,-.34,1.05,.30,-1.15,-.62],[1,...R]],
   // Otoshi: whirling level cut in the air, blade gathered overhead, split.
   [[0,...R],[.12,-.28,1.12,.14,-1.80,-.12],[.20,.16,1.18,.36,1.30,0],[.33,-.20,1.20,.48,-1.0,0],[.42,-.03,1.56,.18,0,1.38],
    [.48,0,1.60,.20,0,1.42],[.545,0,1.30,.54,0,0],[.60,0,1.0,.50,0,-.76],[.76,0,.98,.46,0,-.82],[1,...R]],
   // Iai: lightning draw while running, second cut on the turn, chiburi.
   [[0,...sheathed],[.05,...slid],[.11,.16,1.13,.47,1.90,-.06],[.17,.06,1.15,.54,.90,-.04],[.23,-.06,1.17,.58,.05,-.03],
    [.31,-.28,1.18,.50,-1.0,-.04],[.40,-.34,1.20,.34,-1.45,.05],[.50,.04,1.30,.50,.45,.35],[.60,-.04,1.18,.57,0,-.05],
    [.70,-.26,1.12,.44,-1.0,-.20],[.80,-.32,1.36,.30,-1.25,.50],[.88,-.35,1.05,.38,-.88,-.70],[1,...R]],
   // Hikinuki (counter): thrust into the attacker, whirl while tearing out.
   [[0,...R],[.07,-.20,1.18,.06,0,.03],[.14,-.04,1.24,.60,0,.03],[.32,-.03,1.27,.60,0,.10],[.42,-.22,1.17,.46,-1.05,0],
    [.52,-.28,1.16,.44,-1.20,0],[.74,-.28,1.16,.44,-1.20,-.02],[.86,-.34,1.04,.38,-1.10,-.68],[1,...R]],
   // Futatsu-zuki: both swords through the chest, lift, tear apart, whirl.
   [[0,...R],[.11,-.26,1.20,.06,.05,0],[.18,-.27,1.20,.03,.06,0],[.25,-.12,1.22,.55,.17,.04],[.36,-.12,1.26,.55,.17,.10],
    [.48,-.12,1.44,.48,.17,.26],[.56,-.12,1.43,.48,.14,.24],[.64,-.40,1.30,.24,-1.40,.08],[.80,-.42,1.18,.20,-1.55,-.12],
    [.88,-.38,1.05,.28,-1.30,-.55],[1,...R]],
   // Hayabusa: somersault, both points straight down, pinned to the ground.
   [[0,...R],[.08,-.14,1.30,.22,-.10,.80],[.24,-.13,1.20,.34,0,.50],[.36,-.10,1.60,.30,0,-.45],[.43,-.10,1.44,.42,0,-.95],
    [.48,-.10,1.13,.44,0,-1.18],[.64,-.10,1.12,.44,0,-1.18],[.72,-.14,1.42,.30,-.10,-.85],[.81,-.36,1.16,.28,-1.30,-.30],
    [.89,-.35,1.05,.34,-1.0,-.66],[1,...R]],
   null,
   // Arashi loop: one turn per cycle, the edge rising and falling.
   [[0,-.30,1.16,.40,-1.25,-.06],[.25,-.29,1.30,.40,-1.20,.22],[.50,-.30,1.16,.40,-1.25,-.02],[.75,-.30,1.04,.40,-1.25,-.26],[1,-.30,1.16,.40,-1.25,-.06]]
  ];
  const wing=[-.28,1.16,.42,-1.20,0],wingLow=[-.28,1.10,.40,-1.25,-.12];
  const left=[
   // The second kesa follows and closes an X on the same body.
   [[0,...R],[.20,-.20,1.48,.16,-.50,1.05],[.42,-.22,1.52,.12,-.62,1.24],[.49,-.10,1.42,.42,-.34,.66],[.56,.04,1.20,.55,.14,0],
    [.63,.17,1.02,.45,.66,-.52],[.74,.21,.99,.36,.95,-.66],[1,...R]],
   [[0,...R],[.16,...wingLow],[.58,...wing],[.74,-.24,1.30,.36,-1.0,.40],[1,...R]],
   // Niten: the left sword guards high, then stabs over the first.
   [[0,...R],[.16,-.16,1.50,.24,.55,.25],[.33,-.16,1.46,.18,.10,.02],[.40,-.08,1.36,.56,.06,-.08],[.56,-.08,1.35,.56,.06,-.08],
    [.66,-.20,1.24,.12,-.10,.05],[.76,-.36,1.14,.24,-1.30,-.35],[1,...R]],
   [[0,...R],[.12,-.24,1.16,.20,-1.30,-.1],[.36,-.28,1.18,.42,-1.15,.05],[.43,-.08,1.55,.20,0,1.30],[.49,-.07,1.58,.21,0,1.36],
    [.565,-.07,1.30,.53,0,0],[.62,-.08,1.0,.49,0,-.74],[.76,-.08,.98,.45,0,-.80],[1,...R]],
   [[0,...sheathed],[.05,...slid],[.13,.12,1.10,.47,1.60,-.10],[.24,-.10,1.12,.55,-.15,-.05],[.34,...wing],[.74,...wing],[.88,-.35,1.05,.36,-.95,-.60],[1,...R]],
   [[0,...R],[.12,-.20,1.45,.22,.35,.20],[.30,-.20,1.44,.22,.30,.15],[.42,...wing],[.76,...wing],[1,...R]],
   null,null,null,null];
  // Rengeki: eight alternating kesa, the body whirls through the middle ones.
  const beats=[.12,.22,.32,.42,.52,.62,.72,.82],rush=[[0,...R]];
  const high=[-.20,1.42,.34,-.85,.62],low=[.16,1.04,.40,.85,-.42];
  rush.push([.07,...high]);
  beats.forEach((c,i)=>{
   const end=i%2?high:low;
   rush.push([c,0,1.22,.56,0,0],[c+.045,...end]);
  });
  rush.push([1,...R]);
  right[RENGEKI-FIRST]=rush;left[RENGEKI-FIRST]=rush;
  return {right,left};
 }
 const BEATS=Object.freeze([.12,.22,.32,.42,.52,.62,.72,.82]),BEATS_OFF=Object.freeze([.17,.27,.37,.47,.57,.67,.77,.87]);
 const F=Object.freeze,dash=(d,start,end,max=d)=>F({min:d,max,start,end});
 /* Extra fields read by combat.js:
  *  impale {in,out,reach,half,max,raise}: bodies in front are run through at
  *  `in`, held on the steel and killed when it is torn out at `out`.
  *  arcs: [from,to] windows of the free blade besides the impalement. */
 function specs(move){
  return [
   move('Kesagiri',SECONDS[0],[.33,.60],.70,{reach:1.75,span:.085,damage:1.15,trail:F([.33,.62]),offShift:.10}),
   move('Gyaku-kesa rotante',SECONDS[1],[.16,.62],.74,{reach:2.1,spin:true,charged:true,damage:1.3,span:.12,trail:F([.16,.64]),dash:dash(.7,.16,.5),cone:Math.PI}),
   move('Tsuki, affondo che trapassa',SECONDS[2],[.26,.62],.84,{reach:2.2,span:.05,damage:1.4,trail:F([.24,.40]),dash:dash(1.15,.24,.33),cone:20*deg,
    impale:F({in:.29,out:.61,reach:2.2,half:.42,max:2,raise:0})}),
   move('Otoshi, fendente dal cielo',SECONDS[3],[.17,.63],.84,{reach:2.2,spin:true,charged:true,damage:2.4,span:.10,lift:LEAP[OTOSHI][2],trail:F([.17,.64]),dash:dash(1.5,.12,.56),
    cone:Math.PI,land:.57,shock:2.4,stagger:.7}),
   move('Iai, passo dell\'ombra',SECONDS[4],[.11,.70],.86,{reach:2.6,charged:true,damage:3.2,span:.10,trail:F([.11,.72]),dash:dash(3,0,.34,7),iframes:F([0,.34])}),
   move('Hikinuki, contrattacco',SECONDS[5],[.11,.76],.86,{reach:2.4,spin:true,charged:true,damage:2.5,span:.12,trail:F([.40,.76]),cone:Math.PI,dash:dash(.5,.08,.16),iframes:F([0,.45]),
    impale:F({in:.13,out:.40,reach:2.3,half:.60,max:1,raise:0}),arc:F([.42,.76])}),
   move('Futatsu-zuki, doppia infilzata',SECONDS[6],[.22,.78],.88,{tier:1,reach:2.3,charged:true,damage:3,span:.09,trail:F([.56,.80]),cone:Math.PI,dash:dash(2.6,.17,.26),iframes:F([.10,.66]),
    impale:F({in:.24,out:.58,reach:2.4,half:.75,max:3,raise:.42}),arc:F([.60,.78]),cooldown:4}),
   move('Hayabusa, picchiata del falco',SECONDS[7],[.36,.70],.88,{tier:2,reach:2.3,charged:true,damage:3.4,span:.07,lift:LEAP[HAYABUSA][2],trail:F([.34,.52]),cone:60*deg,dash:dash(4.2,.04,.45),iframes:F([.02,.50]),
    impale:F({in:.46,out:.68,reach:2.0,half:.75,max:3,raise:0,hold:false}),land:.46,shock:2.8,stagger:.9}),
   move('Rengeki, sedici tagli',SECONDS[8],[.08,.90],.90,{tier:2,reach:2.5,cone:62*deg,damage:.75,span:.06,trail:F([.05,.93]),stabs:BEATS,stabsOff:BEATS_OFF,stabHalf:.022,dash:dash(1.6,.08,.85)}),
   move('Arashi, tempesta di lame',SECONDS[9],[0,1],1,{tier:3,reach:3.7,area:3.7,spin:true,charged:true,damage:.6,span:.15,trail:F([0,1])})
  ];
 }
 // Second blade in the hand from T1 (Skanderbeg gets his at T2).
 host.UTSamuraiMoves={FIRST,END,KESA,GYAKU,TSUKI,OTOSHI,IAI,HIKINUKI,FUTATSU,HAYABUSA,RENGEKI,ARASHI,
  SECONDS:F(SECONDS),PACE:F(PACE),DUAL_TIER:1,spin,flip,lift,duration,build,specs};
})(typeof window==='undefined'?globalThis:window);
