/* Ultimo Turno 1.9.0 · Mondo aperto: calendario delle ondate, tipi di zombie e missione «Sigilli gemelli».
 * Modulo di sole regole (nessun THREE, nessun DOM): combat.js lo legge in mode 'open'.
 * Contratto: docs/OPEN_WORLD.md §3-§4. */
(function(host){
 'use strict';
 const WAVES=6,INTERMISSION=12;
 // e.kindIndex: indice stabile per la replica co-op (non riordinare).
 const KINDS=['normal','runner','elite','armored','hound','brute','sentinel','boss','spin'];
 const KIND_INDEX=Object.freeze(Object.fromEntries(KINDS.map((k,i)=>[k,i])));
 // Composizione per ondata in singolo (docs §3). Le chiavi seguono KINDS.
 const TABLE=Object.freeze([
  {normal:16,runner:4},
  {normal:20,runner:6,elite:4},
  {normal:22,runner:8,elite:6,armored:3,sentinel:1},
  {normal:24,runner:8,elite:6,armored:4,hound:8},
  {normal:24,runner:8,elite:8,armored:6,hound:10,brute:3,sentinel:1},
  {normal:24,runner:8,elite:10,armored:8,hound:12,brute:6,sentinel:1,boss:2}
 ].map(Object.freeze));
 // Moltiplicatori per tipo. hp/speed/dmg si sommano alla crescita d'ondata.
 // heavy: la spada non uccide in un colpo (fendente 122, vedi docs §5).
 // L'élite parte normale e muta con la mutazione esistente (vita ×2,8, danno ×1,3).
 const TRAITS=Object.freeze({
  normal:{hp:1,speed:1,dmg:1,scale:1,anim:1},
  runner:{hp:1,speed:1.55,dmg:1,scale:1,anim:1.43},
  elite:{hp:1,speed:1,dmg:1,scale:1,anim:1,mutate:true},
  armored:{hp:5,speed:1,dmg:1.5,scale:1.15,anim:1,heavy:true},
  hound:{hp:.6,speed:2.4,dmg:1,scale:.85,anim:2.2,leap:4,crouch:1},
  brute:{hp:7,speed:.8,dmg:2.2,scale:1.5,anim:.86,heavy:true,push:true},
  sentinel:{hp:12,speed:1,dmg:1.2,scale:1.35,anim:.92,heavy:true,shield:true},
  boss:{hp:1,speed:1,dmg:1,scale:2,anim:1,heavy:true},
  // Solo nei 13 livelli (combat-politics.js): qui serve per l'indice stabile.
  spin:{hp:1.5,speed:.95,dmg:.9,scale:1.03,anim:1}
 });
 for(const k of KINDS)Object.freeze(TRAITS[k]);
 // Base del mondo aperto: equivale al livello 4 della campagna (tier 3),
 // poi ogni ondata cresce secondo docs §3.
 const BASE_TIER=3,COOP_FACTOR=1.2,COOP_WEAPONS=3,BOSS_FORTITUDE=110;
 function growth(w,out){
  const k=Math.max(0,Math.min(WAVES,Math.floor(w)||1)-1);
  out=out||{hp:1,speed:1,dmg:1};
  out.hp=1+.14*k;out.speed=1+.04*k;out.dmg=1+.10*k;return out;
 }
 // Co-op: ogni voce ×1,2 arrotondata, boss e Sentinella invariati.
 function count(w,kind,coop){
  const row=TABLE[Math.max(1,Math.min(WAVES,w|0))-1],n=row[kind]||0;
  return coop&&kind!=='boss'&&kind!=='sentinel'?Math.round(n*COOP_FACTOR):n;
 }
 function composition(w,coop){
  const out={};
  for(const k of KINDS){const n=count(w,k,coop);if(n)out[k]=n}
  return out;
 }
 // Nemici "di calendario" dell'ondata (i boss entrano a parte dal tetto).
 function waveTotal(w,coop){
  let n=0;for(const k of KINDS)if(k!=='boss')n+=count(w,k,coop);return n;
 }
 function total(coop){let n=0;for(let w=1;w<=WAVES;w++)n+=waveTotal(w,coop);return n}
 function bosses(w){return count(w,'boss',false)}
 // Vivi contemporanei: singolo 12, co-op 16; preset Bassa 10/14.
 function cap(coop,low){return coop?(low?14:16):(low?10:12)}
 // Mazzo mescolato dell'ondata. La Sentinella esce tra i primi tre ingressi
 // (la missione deve partire subito); il resto è un Fisher-Yates sul rng dato.
 function deck(w,coop,rng,out){
  out=out||[];out.length=0;
  for(const k of KINDS){
   if(k==='boss'||k==='sentinel')continue;
   for(let n=count(w,k,coop);n>0;n--)out.push(k);
  }
  for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1)),t=out[i];out[i]=out[j];out[j]=t}
  for(let n=count(w,'sentinel',coop);n>0;n--)out.splice(Math.min(out.length,1+Math.floor(rng()*3)),0,'sentinel');
  return out;
 }
 const bonus=w=>1500*Math.max(1,Math.min(WAVES,w|0));
 // ------------------------------------------------------------------ Sigilli gemelli (docs §4)
 const SEAL={radius:3.5,holdCoop:3,holdSolo:2,soloWindow:25,drain:.5,power:40};
 // La coppia più vicina al punto medio dei giocatori, mai la stessa due volte di fila.
 function pickPair(pairs,x,z,last){
  let best=-1,bestD=Infinity;
  for(let i=0;i<(pairs?pairs.length:0);i++){
   if(i===last&&pairs.length>1)continue;
   const [a,b]=pairs[i],mx=(a.x+b.x)/2-x,mz=(a.z+b.z)/2-z,d=mx*mx+mz*mz;
   if(d<bestD){bestD=d;best=i}
  }
  return best;
 }
 function createMission(id,pairs,index,solo){
  const [a,b]=pairs[index];
  return {id,pair:index,phase:'seek',a:{x:a.x,z:a.z,on:false,lit:false,who:-1},b:{x:b.x,z:b.z,on:false,lit:false,who:-1},
   hold:0,solo:!!solo,timer:0,step:0};
 }
 const within=(p,s,r)=>!!p&&p.hp>0&&(p.x-s.x)*(p.x-s.x)+(p.z-s.z)*(p.z-s.z)<=r*r;
 // Avanza la missione. players[0] = host, players[1] = compagno (o assente).
 // Restituisce 'power' (potere ottenuto), 'seal' (singolo: A acceso),
 // 'reset' (singolo: finestra scaduta) oppure null. Nessuna allocazione.
 function stepMission(m,dt,players){
  if(!m||m.phase==='done'||!(dt>0))return null;
  const r=SEAL.radius,p0=players[0],p1=players[1];
  if(m.solo){
   const target=m.step===0?m.a:m.b;
   target.on=within(p0,target,r);target.who=target.on?0:-1;
   if(m.step===0){m.b.on=false;m.b.who=-1}
   if(target.on)m.hold=Math.min(1,m.hold+dt/SEAL.holdSolo);
   else m.hold=Math.max(0,m.hold-SEAL.drain*dt/SEAL.holdSolo);
   if(m.step===1){
    m.timer=Math.max(0,m.timer-dt);
    if(m.hold>=1){m.b.lit=true;m.phase='done';m.timer=0;return 'power'}
    if(m.timer<=0){
     m.step=0;m.hold=0;m.a.lit=m.a.on=m.b.on=false;m.a.who=m.b.who=-1;m.phase='seek';return 'reset';
    }
   }else if(m.hold>=1){
    m.a.lit=true;m.step=1;m.hold=0;m.timer=SEAL.soloWindow;m.phase='seek';m.a.on=true;return 'seal';
   }
   if(m.step===1)m.a.on=true;
   m.phase=target.on||m.hold>0?'hold':'seek';
   return null;
  }
  // Co-op: un giocatore per sigillo, entrambi presenti nello stesso momento.
  const a0=within(p0,m.a,r),a1=within(p1,m.a,r),b0=within(p0,m.b,r),b1=within(p1,m.b,r);
  let who=-1;
  if(a0&&b1)who=0;else if(a1&&b0)who=1;
  m.a.on=a0||a1;m.b.on=b0||b1;
  m.a.who=who===0?0:who===1?1:a0?0:a1?1:-1;
  m.b.who=who===0?1:who===1?0:b0?0:b1?1:-1;
  if(who>=0)m.hold=Math.min(1,m.hold+dt/SEAL.holdCoop);
  else m.hold=Math.max(0,m.hold-SEAL.drain*dt/SEAL.holdCoop);
  // timer is the solo countdown only: the co-op mission has no window, and the
  // co-op status block accepts at most the solo window (coop-game validOpen).
  if(m.hold>=1){m.a.lit=m.b.lit=true;m.phase='done';return 'power'}
  m.phase=who>=0||m.hold>0?'hold':'seek';
  return null;
 }
 host.UTOpenWaves=Object.freeze({
  WAVES,INTERMISSION,KINDS:Object.freeze(KINDS.slice()),KIND_INDEX,TABLE,TRAITS,BASE_TIER,COOP_FACTOR,COOP_WEAPONS,BOSS_FORTITUDE,
  SPAWN:Object.freeze({min:24,max:45,safe:14,far:75,farTime:8,relocateMin:20,relocateMax:45}),
  SEAL:Object.freeze(SEAL),
  growth,count,composition,waveTotal,total,bosses,cap,deck,bonus,pickPair,createMission,stepMission
 });
})(typeof window==='undefined'?globalThis:window);
