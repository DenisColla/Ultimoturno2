/* Reazioni localizzate ai colpi d'arma da fuoco: gamba, spalla o braccio, testa.
   Solo numeri sul nemico (nessuna allocazione): combat.js le accende, combat-ai.js le consuma
   e actors.js le disegna. In co-op viaggiano nella riga del nemico (coop-replica.js). */
(function(host){
  'use strict';
  // Durata dell'inciampo e quota di velocità che resta nel momento peggiore.
  const TRIP={common:{time:.62,keep:.42},runner:{time:.95,keep:.18},heavy:{time:.4,keep:.72}};
  // Un'arma automatica non deve tenere fermo il nemico: un nuovo inciampo parte
  // solo quando il precedente è quasi finito.
  const TRIP_AGAIN=.3;
  const TWIST_FADE=5.2,SNAP_FADE=4.4,ATTACK_DELAY=.55,SHOULDER=.085;
  // Accessori satirici che saltano via con un colpo alla testa.
  const GADGETS=['','occhiali','parrucchino','cappello','auricolare','megafono'];
  const clamp=(x,a,b)=>x<a?a:x>b?b:x;
  const heavy=e=>!!(e.isBoss||e.heavy||e.isElite);

  // Stessa scelta per lo stesso corpo e lo stesso ordine di comparsa: sei nemici
  // su dieci portano qualcosa. I tipi con elmo o mutazione restano come sono.
  function gadgetFor(look,serial,kind){
    if(kind&&kind!=='normal'&&kind!=='runner')return 0;
    const n=(Math.imul((look|0)+11,7919)^Math.imul((serial|0)+3,104729))>>>0;
    return n%10<6?1+(n>>>5)%4:0;
  }
  function clear(e){
    e.trip=0;e.tripSpan=1;e.tripSide=1;e.twist=0;e.snap=0;
    return e;
  }
  // `kind` e `side` vengono dalla zona colpita, `at` e `direction` dal contatto.
  // Ritorna la reazione accesa, per gli effetti e le prove.
  function strike(e,kind,side,at,direction){
    if(e.hp<=0||e.isBoss&&kind==='thigh')return '';
    if(kind==='thigh'){
      if(e.hop>0||e.falling||e.rising>0||e.trip>e.tripSpan*TRIP_AGAIN)return '';
      e.tripSpan=(e.isRunner?TRIP.runner:heavy(e)?TRIP.heavy:TRIP.common).time;
      e.trip=e.tripSpan;e.tripSide=side==='R'?-1:1;
      return 'trip';
    }
    if(kind==='head'){e.snap=heavy(e)?.45:1;return 'snap'}
    const s=Math.sin(e.yaw),c=Math.cos(e.yaw),x=at.x-e.p.x,z=at.z-e.p.z;
    const lx=c*x-s*z,lz=s*x+c*z,fx=c*direction.x-s*direction.z,fz=s*direction.x+c*direction.z;
    if(kind!=='arm'&&Math.abs(lx)<SHOULDER*(e.scale||1))return '';
    // Momento del colpo attorno alla schiena: una spalla presa di fronte va indietro.
    const arm=clamp((lz*fx-lx*fz)/.17,-1,1),size=heavy(e)?.4:1;
    e.twist=(Math.abs(arm)<.35?(lx>0?.35:-.35):arm)*size;
    if(!e.isBoss)e.attackTimer=Math.max(e.attackTimer,ATTACK_DELAY);
    return 'twist';
  }
  function step(e,dt){
    if(e.trip>0)e.trip=Math.max(0,e.trip-dt);
    if(e.twist!==0){e.twist*=Math.exp(-dt*TWIST_FADE);if(Math.abs(e.twist)<.01)e.twist=0}
    if(e.snap>0){e.snap*=Math.exp(-dt*SNAP_FADE);if(e.snap<.01)e.snap=0}
  }
  // Quota della velocità normale: crolla subito e torna mentre il nemico si rialza.
  function pace(e){
    if(!(e.trip>0))return 1;
    const keep=(e.isRunner?TRIP.runner:heavy(e)?TRIP.heavy:TRIP.common).keep;
    return 1-(1-keep)*Math.min(1,e.trip/e.tripSpan*1.5);
  }
  // Avanzamento dell'inciampo per la posa: 0 fermo, altrimenti (0..1] con il segno del lato.
  const tripPose=e=>e.trip>0?(1-e.trip/e.tripSpan*.99)*e.tripSide:0;
  host.UTReactions={TRIP,GADGETS,ATTACK_DELAY,gadgetFor,clear,strike,step,pace,tripPose};
})(typeof window==='undefined'?globalThis:window);
