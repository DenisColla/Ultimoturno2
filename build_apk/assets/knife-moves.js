/* Short blades of the two sword heroes: a hunting knife, a pair of them or a
 * pair of sai (wardrobe slot «arma»). Moves 24..27 of UTSwordMoves, written
 * after the drills of kali and ninjutsu (docs/PERSONAGGI.md): the feet close
 * the distance, one hand opens the way and the other works at the throat, in
 * the belly and on the thigh. Everything else (dash, parry, Iai, lunges,
 * storm) is shared with the Samurai's body mechanics.
 * Loaded between samurai-moves.js and sword-moves.js: it appends its rows to
 * the same tables, so rig, combat and replica read them with the same clock. */
(function(host){
 'use strict';
 const SAM=host.UTSamuraiMoves;
 if(!SAM)return;
 const FIRST=SAM.END,THROAT=FIRST,BELLY=FIRST+1,THIGH=FIRST+2,NECK=FIRST+3,END=FIRST+4;
 const F=Object.freeze,deg=Math.PI/180;
 const SECONDS=F([.70,.98,.78,1.06]);
 // Both fists at the height of the breastbone, points up and forward.
 const GUARD=F([-.17,1.23,.36,-.12,.62]);
 // Reach factor of the shared moves, length of the cutting edge (metres).
 const REACH=F([1,.70,.70,.76]),EDGE=F([0,.62,.62,.72]);
 const build=SAM.build,stance=SAM.stance,specs=SAM.specs,duration=SAM.duration;
 SAM.duration=(index,tier)=>index<FIRST?duration(index,tier):SECONDS[index-FIRST]*SAM.PACE[Math.max(0,Math.min(3,tier|0))];
 SAM.build=frames=>{
  const out=build(frames),G=GUARD;
  out.right.push(
   // Backhand from the left shoulder across the throat.
   [[0,...G],[.15,.13,1.40,.22,1.45,.10],[.23,.15,1.43,.22,1.60,.08],[.32,0,1.47,.56,.40,.02],[.39,-.22,1.46,.48,-.80,0],[.46,-.34,1.43,.30,-1.45,-.04],
    [.62,-.33,1.41,.29,-1.35,.05],[1,...G]],
   // Low into the belly, the wrist turns, the hips drag it across.
   [[0,...G],[.13,-.26,1.02,.04,-.05,.02],[.18,-.27,1.01,.01,-.03,.04],[.25,-.03,1.07,.61,0,.10],[.31,-.03,1.06,.60,0,.08],[.42,-.03,1.09,.61,.06,.14],
    [.47,-.05,1.08,.60,.10,.10],[.53,-.28,1.10,.47,-1.05,.02],[.58,-.36,1.13,.33,-1.45,0],[.74,-.35,1.13,.33,-1.38,.02],[1,...G]],
   // From a deep crouch, a reaping cut through both thighs.
   [[0,...G],[.15,-.40,.96,.06,-1.75,-.15],[.23,-.41,.90,.08,-1.70,-.18],[.32,-.14,.79,.55,-.20,-.14],[.39,.08,.79,.45,.80,-.12],[.44,.09,.79,.36,1.05,-.10],
    [.53,.02,.79,.30,.95,-.10],[.66,-.16,.88,.28,.10,.10],[.78,-.19,1.06,.33,-.10,.50],[1,...G]],
   // Both points come down behind the collarbones and tear outwards.
   [[0,...G],[.17,-.30,1.60,.10,-.25,.75],[.28,-.29,1.68,.10,-.10,.42],[.36,-.12,1.50,.57,.14,-.30],[.42,-.12,1.48,.56,.14,-.30],[.54,-.12,1.44,.56,.12,-.24],
    [.61,-.40,1.40,.36,-1.20,.02],[.67,-.47,1.36,.22,-1.55,.05],[.82,-.45,1.34,.23,-1.45,.06],[1,...G]]);
  out.left.push(
   // The other hand crosses the same throat the opposite way.
   [[0,...G],[.09,-.27,1.10,.26,-.75,.15],[.21,-.35,1.26,.13,-1.45,.05],[.34,-.36,1.42,.14,-1.65,.08],[.42,-.33,1.45,.22,-1.25,.03],[.50,-.10,1.46,.56,-.05,0],[.57,.05,1.41,.43,.75,-.08],
    [.62,.06,1.38,.36,.95,-.10],[.76,-.10,1.28,.34,.20,.40],[1,...G]],
   // Hand on the shoulder: the body cannot step off the steel.
   [[0,...G],[.16,-.20,1.36,.30,-.05,.95],[.26,-.17,1.42,.47,.05,1.15],[.46,-.17,1.41,.48,.05,1.15],[.55,-.28,1.36,.34,-.45,.75],[.74,-.22,1.28,.34,-.25,.65],[1,...G]],
   [[0,...G],[.20,-.38,1.06,.08,-1.60,-.10],[.36,-.41,1.00,.10,-1.70,-.10],[.43,-.38,.97,.22,-1.30,-.12],[.51,-.16,.93,.55,-.20,-.10],[.58,-.05,.93,.47,.55,-.08],
    [.63,-.05,.95,.40,.70,-.02],[.76,-.14,1.08,.34,.10,.40],[1,...G]],
   [[0,...G],[.17,-.30,1.60,.10,-.25,.75],[.29,-.29,1.68,.10,-.10,.42],[.37,-.12,1.47,.56,.14,-.30],[.43,-.12,1.45,.55,.14,-.30],[.54,-.12,1.41,.55,.12,-.24],
    [.61,-.40,1.37,.35,-1.20,.02],[.67,-.47,1.33,.21,-1.55,.05],[.82,-.45,1.31,.22,-1.45,.06],[1,...G]]);
  return out;
 };
 // Same format as samurai-moves.js: pelvis, chest, foot steps.
 SAM.stance=()=>{
  const out=stance(),home=(l,r)=>({L:[l,l+.14,.10,.02,.12,.04,0],R:[r,Math.min(1,r+.14),-.10,-.02,-.12,.04,0]}),h=home(.85,.76);
  out.push(
   {pelvis:[[0,0,0,0,0],[.17,.22,.01,-.09,-.02],[.34,-.10,0,-.12,.10],[.42,-.24,-.01,-.13,.13],[.54,.16,0,-.14,.15],[.62,.20,.01,-.13,.14],[.76,.10,0,-.08,.08],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.20,.42,.05,.10],[.37,-.30,-.05,.14],[.45,-.42,-.06,.14],[.55,.24,.05,.16],[.62,.34,.06,.16],[.76,.16,.02,.10],[1,0,0,0]],
    L:[[.30,.46,.13,-.18,.35,.03,.30],h.L],R:[[.12,.32,-.09,.40,0,.07,0],h.R]},
   {pelvis:[[0,0,0,0,0],[.14,-.28,-.02,-.15,-.06],[.24,.24,.01,-.21,.20],[.42,.28,.01,-.17,.21],[.50,-.16,-.01,-.17,.15],[.57,-.38,-.03,-.18,.10],[.74,-.34,-.02,-.15,.08],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.16,-.36,-.04,.18],[.26,.34,.04,.27],[.42,.36,.04,.20],[.53,-.34,-.08,.16],[.59,-.52,-.10,.12],[.74,-.44,-.08,.10],[1,0,0,0]],
    L:[[.20,.34,.13,-.30,.45,.03,.36],h.L],R:[[.12,.26,-.09,.46,0,.07,0],[.44,.56,-.15,.34,-.50,.03,0],h.R]},
   {pelvis:[[0,0,0,0,0],[.18,-.24,-.02,-.26,-.02],[.30,.10,.01,-.36,.10],[.42,.30,.02,-.37,.13],[.50,.02,.01,-.36,.14],[.60,-.22,-.01,-.32,.13],[.76,-.08,0,-.17,.07],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.20,-.34,-.04,.30],[.35,.22,.04,.40],[.43,.34,.05,.40],[.53,-.16,-.03,.38],[.61,-.30,-.05,.34],[.76,-.08,0,.18],[1,0,0,0]],
    L:[[.22,.38,.16,-.30,.55,.04,.55],h.L],R:[[.10,.28,-.12,.40,-.10,.06,0],h.R]},
   {pelvis:[[0,0,0,0,0],[.14,0,0,-.13,-.05],[.25,0,0,.02,0],[.35,0,0,-.10,.16],[.44,0,0,-.17,.20],[.55,0,0,-.18,.19],[.64,0,0,-.13,.10],[.82,0,0,-.10,.06],[1,0,0,0,0]],
    chest:[[0,0,0,0],[.15,0,0,.08],[.27,0,0,-.16],[.37,0,0,.22],[.45,0,0,.32],[.55,0,0,.28],[.64,0,0,-.12],[.82,0,0,-.08],[1,0,0,0]],
    L:[[.24,.38,.14,-.26,.40,.05,.40],h.L],R:[[.16,.33,-.11,.44,0,.12,0],h.R]});
  return out;
 };
 const dash=(d,start,end)=>F({min:d,max:d,start,end});
 // knife: where the cut is meant to land («gola», «ventre», «coscia»).
 SAM.specs=move=>[...specs(move),
  move('Taglio alla gola',SECONDS[0],[.25,.64],.66,{reach:1.55,span:.06,damage:.85,trail:F([.24,.66]),offShift:0,stop:true,dash:dash(1.1,.10,.34),knife:'gola'}),
  move('Infilzata e squarto',SECONDS[1],[.24,.58],.68,{reach:1.6,span:.05,damage:1.15,trail:F([.46,.62]),stop:true,dash:dash(1.35,.10,.26),cone:50*deg,knife:'ventre',
   impale:F({in:.24,out:.50,reach:1.65,half:.45,max:1,raise:0,at:1.06}),arc:F([.49,.58])}),
  move('Taglio alle cosce',SECONDS[2],[.24,.62],.68,{reach:1.6,span:.06,damage:.95,trail:F([.23,.64]),stop:true,dash:dash(1.1,.12,.36),knife:'coscia'}),
  move('Doppia infilzata alla gola',SECONDS[3],[.34,.67],.76,{reach:1.65,charged:true,damage:2.1,span:.05,trail:F([.56,.70]),stop:true,dash:dash(1.5,.14,.36),cone:60*deg,knife:'gola',
   impale:F({in:.355,out:.585,reach:1.7,half:.60,max:2,raise:.10,at:1.46}),arc:F([.575,.66])})];
 SAM.END=END;
 host.UTKnifeMoves=F({FIRST,END,THROAT,BELLY,THIGH,NECK,GUARD,REACH,EDGE,SECONDS,names:F(['Lama','Coltello da caccia','Coppia di coltelli','Coppia di sai'])});
})(typeof window==='undefined'?globalThis:window);
