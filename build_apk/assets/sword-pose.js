/* Blade transform in player space. The same trajectory drives the visible
 * rig and the fixed-step simulation. Coordinates are metres, facing +Z.
 * +X is the actor's left. The middle of the grip is between the hands. */
(function(host){
 'use strict';
 const duration=.82,waveStart=.50;
 const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 function pose(index,t,out){
  // Samurai moves 4-7 live in sword-moves.js; every consumer of UTSword.pose
  // (rig, blade trail, combat sampling) then plays them unchanged.
  if(index>=4&&host.UTSwordMoves)return host.UTSwordMoves.pose(index,t,out);
  const wave=index===3,level=index===2,sign=index===0?1:-1;
  const wind=smooth(t/.30),recover=smooth((t-.72)/.28);
  // The blade accelerates through the centre, not to the centre.
  const u=Math.max(0,Math.min(1,(t-.30)/.42));
  // Hold the fourth stroke overhead, then pass through the wave's launch
  // plane at full speed. Its angular and grip tangents are both diagonal.
  const slash=wave?smooth(.5+(t-waveStart)/.32):smooth(u+u*(1-u)*21/220);
  const motion=wind-recover,swing=slash*2-1;
  const extend=1-swing*swing;
  // Shape the drop with cubic Hermite segments. Each pair shares its
  // centre tangent so neither the hands nor the point stop on contact.
  const a=Math.abs(swing),h=a*a*(3-2*a);
  const high=swing<0?h:0,low=swing>0?h:0;
  // Sweeping the blade in angular space keeps its physical length constant.
  let x,y,reach,heading,elevation;
  if(wave){
   x=(.23+.085*low)*swing;
   y=1.14+.72*high-.18*low-.23*swing*(1-a)*(1-a);
   reach=.29+.27*extend+.115*low;
   heading=(1+.49*h)*swing;
   elevation=1.27*high-.64*low-swing*(1-a)*(1-a);
  }else{
   x=sign*swing*(level?.405:.174+.114*low+.039*high);
   y=1.14+(level?.24:.68)*high-(level?.065:.16)*low-(level?.11:.32)*swing*(1-a)*(1-a);
   reach=level?.36+.135*extend:.30+.195*extend+.066*low;
   // Flare only the outer arc. The centre tangent, reach along the
   // centreline and original contact clock are shared with collision.
   heading=sign*(level?1.24+.32*h:1.04+.36*h)*swing;
   elevation=level?-.08*swing:1.20*high-.59*low-.82*swing*(1-a)*(1-a);
  }
  // Bring the point back on a shorter, rising path outside the active
  // window. A straight rewind would look like a second unregistered hit.
  const recoil=4*recover*(1-recover);
  const az=-.77+(heading+.77)*motion,el=.62+(elevation-.62)*motion+.53*recoil;
  out.x=-.103+(x+.103)*motion;
  out.y=1.154+(y-1.154)*motion;
  out.z=.382+(reach-.382)*motion-.093*recoil;
  out.dx=Math.sin(az)*Math.cos(el);
  out.dy=Math.sin(el);
  out.dz=Math.cos(az)*Math.cos(el);
  return out;
 }
 host.UTSword={pose,duration,count:4,waveRange:15,waveSpeed:20,waveRadius:1.30,waveStart};
})(typeof window==='undefined'?globalThis:window);
