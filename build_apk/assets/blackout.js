/* Sudden blackout of a covered level: a buzz while the tubes stutter, five
 * seconds with nothing but the torch, then the relay closes and the light
 * limps back. Pure clock: main.js reads `dark` (0 normal, 1 pitch black) and
 * plays the cues. */
(function(host){
 'use strict';
 const STUTTER=.62,DARK=5,RETURN=.9,FIRST=Object.freeze([38,85]),AGAIN=Object.freeze([80,160]),MOST=3;
 /** `random` in 0..1; `cue(name)` with 'buzz', 'dead' and 'back'. */
 function create({random=Math.random,cue}={}){
  let wait=0,count=0,phase='',clock=0,dark=0,total=0;
  const pick=([a,b])=>a+(b-a)*random();
  function reset(){wait=pick(FIRST);count=0;phase='';clock=dark=0}
  // Irregular on/off of a dying tube: no pattern the eye can follow.
  const stutter=u=>Math.sin(u*61)+Math.sin(u*97+1.3)>.9-2.2*u?1:0;
  /** `open`: the player is under a lit ceiling and nothing else owns the screen. */
  function step(dt,open){
   if(!(dt>0))return dark;
   if(!phase){
    if(!open||count>=MOST)return dark=0;
    if((wait-=dt)>0)return dark=0;
    phase='buzz';clock=0;cue?.('buzz');
   }else clock+=dt;
   if(phase==='buzz'&&clock>=STUTTER){phase='dead';clock-=STUTTER;cue?.('dead')}
   if(phase==='dead'&&clock>=DARK){phase='back';clock-=DARK;cue?.('back')}
   if(phase==='back'&&clock>=RETURN){phase='';count++;total++;wait=pick(AGAIN);return dark=0}
   if(phase==='buzz')dark=.15+.85*stutter(clock/STUTTER);
   else if(phase==='dead')dark=1;
   else dark=(1-clock/RETURN)*(.35+.65*stutter(1-clock/RETURN));
   return dark;
  }
  reset();
  return {step,reset,force(){if(!phase)wait=0},get dark(){return dark},get phase(){return phase},get total(){return total}};
 }
 host.UTBlackout=Object.freeze({create,STUTTER,DARK,RETURN,FIRST,AGAIN,MOST});
})(typeof window==='undefined'?globalThis:window);
