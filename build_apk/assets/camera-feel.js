/* Sensazione della telecamera: campo visivo e distanza che seguono l'azione, scossa con una
   direzione vera e micro fermo immagine sui colpi che contano. Solo numeri, nessuna
   allocazione per fotogramma: main.js legge `fov`, `reach`, `x`, `y`, `z` e `freeze()`. */
(function(host){
  'use strict';
  const BASE=54;
  // Gradi di campo visivo e quota della distanza dalla spalla. `rate` è la velocità
  // con cui la lente ci arriva: stringe in fretta, si riapre con calma.
  const VIEW={rest:{fov:0,reach:1,rate:5},fire:{fov:-2.6,reach:.965,rate:9},aim:{fov:-9,reach:.84,rate:12},
    run:{fov:5,reach:1.05,rate:4.2},cut:{fov:2,reach:1.02,rate:10},wide:{fov:7.5,reach:1.12,rate:8}};
  // Fermo immagine in secondi reali (35-50 ms) e pausa minima tra due fermi.
  const STOP={critical:.038,parry:.05,delayed:.046},STOP_GAP=.28;
  // Rinculo della lente per arma: su, di lato, rotazione (radianti al secondo di spinta).
  const RECOIL={pistol:[.34,.05,.05],ak:[.27,.12,.09],mp5:[.16,.08,.05],scar:[.36,.1,.08],m249:[.26,.13,.1],
    shotgun:[.86,.1,.16],m870:[.9,.1,.16],python:[.72,.07,.14],barrett:[1.25,.14,.24],launcher:[1.0,.1,.2],
    uzi:[.19,.12,.08],sawn:[1.05,.14,.2],crossbow:[.3,.03,.04],flamer:[.035,.05,.02],minigun:[.17,.13,.08]};
  const clamp=(x,a,b)=>x<a?a:x>b?b:x;
  function create(options={}){
    const strength=options.strength||(()=>1),still=options.still||(()=>false);
    const s={fov:BASE,reach:1,x:0,y:0,z:0,view:'rest'};
    let vx=0,vy=0,vz=0,held=0,gap=0,shots=0;
    function reset(){s.fov=BASE;s.reach=1;s.x=s.y=s.z=vx=vy=vz=held=gap=0;s.view='rest'}
    // Una sola inquadratura alla volta, dalla più importante.
    function choose(o){
      if(o.cutting)return o.wide?'wide':'cut';
      if(o.aiming)return 'aim';
      if(o.firing)return 'fire';
      return o.running?'run':'rest';
    }
    function step(dt,o){
      s.view=choose(o);
      const v=VIEW[s.view],calm=still()?0:1,k=1-Math.exp(-dt*v.rate);
      s.fov+=(BASE+v.fov*(calm||s.view==='aim'?1:0)-s.fov)*k;
      s.reach+=((calm||s.view==='aim'?v.reach:1)-s.reach)*k;
      if(gap>0)gap-=dt;
      if(!s.x&&!s.y&&!s.z&&!vx&&!vy&&!vz)return;
      // Molla smorzata: la spinta parte secca e si riassorbe in circa un quarto di secondo.
      for(let left=Math.min(dt,.1);left>1e-6;){
        const h=Math.min(left,1/120);left-=h;
        vx+=(-620*s.x-31*vx)*h;vy+=(-620*s.y-31*vy)*h;vz+=(-620*s.z-31*vz)*h;
        s.x+=vx*h;s.y+=vy*h;s.z+=vz*h;
      }
      if(Math.abs(s.x)+Math.abs(s.y)+Math.abs(s.z)<2e-5&&Math.abs(vx)+Math.abs(vy)+Math.abs(vz)<2e-3)s.x=s.y=s.z=vx=vy=vz=0;
    }
    // Spinta della lente: x alza lo sguardo, y lo gira a sinistra, z lo inclina.
    function push(x,y,z){
      const k=still()?0:clamp(strength(),0,1);if(!k)return;
      vx=clamp(vx+x*k,-2.4,2.4);vy=clamp(vy+y*k,-2.4,2.4);vz=clamp(vz+z*k,-2.4,2.4);
    }
    function shot(weapon){
      const r=RECOIL[weapon];if(!r)return;
      shots=(shots*7+3)%16;const side=shots/7.5-1;
      push(r[0],r[1]*side,-r[2]*side);
    }
    // Una forza che arriva dal mondo: (dx,dz) è il verso in cui spinge, yaw lo sguardo.
    function force(dx,dz,yaw,power,lift=.25){
      const d=Math.hypot(dx,dz);
      if(d<1e-5){push(power*lift,0,0);return}
      const front=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d,side=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/d;
      push(power*(lift-front*.8),side*power*.75,-side*power*.95);
    }
    // Il fendente trascina la lente nel verso della lama.
    const cut=(side,down,power)=>push(-down*power,side*power,-side*power*.7);
    function stop(kind){
      const time=STOP[kind];
      if(!time||gap>0||still())return false;
      held=Math.max(held,time);gap=STOP_GAP;return true;
    }
    // Tempo reale entra, tempo che la simulazione può usare esce.
    function freeze(real){
      if(held<=0)return real;
      const used=Math.min(held,real);held-=used;return real-used;
    }
    return Object.assign(s,{reset,step,push,shot,force,cut,stop,freeze,get held(){return held}});
  }
  host.UTCameraFeel={BASE,VIEW,STOP,STOP_GAP,RECOIL,create};
})(typeof window==='undefined'?globalThis:window);
