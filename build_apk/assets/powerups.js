/* Power-up del mondo aperto (2.0.0, docs/V2_0.md §3.4). Modulo puro: niente THREE e niente DOM.
   Definizioni, durate, accumulo, scelta dei siti per ondata (host) e stato a tempo di un giocatore.
   L'indice di ogni tipo viaggia in rete e nella bitmask della posa: l'ordine è append-only. */
(function(host){
'use strict';
const KINDS=['boom','speed','double','shield','ammo','frost','magnet','heal','star','blade','pierce'];
const BOOM=0,SPEED=1,DOUBLE=2,SHIELD=3,AMMO=4,FROST=5,MAGNET=6,HEAL=7,STAR=8,BLADE=9,PIERCE=10,N=KINDS.length;
const catalog=[
 {id:'boom',index:0,name:'Proiettili esplosivi',icon:'pwBoom',color:'#ff7a1a',seconds:15,weight:12,rarity:'comune',solo:false,
  values:{power:.45,structK:.4,cooldown:.12,swordCooldown:.2}},
 {id:'speed',index:1,name:'Super velocità',icon:'pwSpeed',color:'#3ad1ff',seconds:12,weight:14,rarity:'comune',solo:false,
  values:{speed:1.6,maxSpeed:2,freeSprint:true}},
 {id:'double',index:2,name:'Danno doppio',icon:'pwDouble',color:'#ff3b3b',seconds:15,weight:12,rarity:'comune',solo:false,
  values:{damage:2}},
 {id:'shield',index:3,name:'Scudo',icon:'pwShield',color:'#6aa8ff',seconds:20,weight:12,rarity:'comune',solo:false,
  values:{taken:.3}},
 {id:'ammo',index:4,name:'Munizioni infinite',icon:'pwAmmo',color:'#ffd23a',seconds:15,weight:12,rarity:'comune',solo:false,
  values:{infinite:true,instantReload:true,swordSwap:'blade'}},
 {id:'frost',index:5,name:'Colpi congelanti',icon:'pwFrost',color:'#9be8ff',seconds:12,weight:10,rarity:'non comune',solo:false,
  values:{novaRadius:8,novaFreeze:2.5,slow:.3,slowSeconds:3}},
 {id:'magnet',index:6,name:'Calamita Lek',icon:'pwMagnet',color:'#c06bff',seconds:30,weight:8,rarity:'non comune',solo:true,
  values:{radius:12,pull:8}},
 {id:'heal',index:7,name:'Cura',icon:'pwHeal',color:'#46e07a',seconds:0,weight:14,rarity:'comune',solo:false,
  values:{heal:.5}},
 {id:'star',index:8,name:'Invincibile',icon:'pwStar',color:'#fff27a',seconds:8,weight:4,rarity:'rara',solo:false,
  values:{contactRadius:1,contactDps:200}},
 {id:'blade',index:9,name:'Lama ardente',icon:'pwBlade',color:'#ff9a2a',seconds:15,weight:0,rarity:'—',solo:false,
  values:{flaming:true}},
 // Only from special enemies in the arcade levels (combat-economy.js dropRounds): never drawn for a site.
 {id:'pierce',index:10,name:'Proiettili perforanti',icon:'pwPierce',color:'#9fe8ff',seconds:40,weight:0,rarity:'—',solo:false,
  values:{pen:5,damage:1.25,keep:.95}}];
const SITES_PER_WAVE={solo:24,coop:30},PICKUP_RADIUS=1.3,HUD_MAX=5;
const BASE=new Float32Array(N);for(let i=0;i<N;i++)BASE[i]=catalog[i].seconds;
// Same generator as openworld.js: identical on both co-op phones.
function rng(seed){let s=seed>>>0||1;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const kindOf=k=>typeof k==='string'?KINDS.indexOf(k):Number.isInteger(k)&&k>=0&&k<N?k:-1;
// Weighted draw of one kind (blade never; magnet only in single player).
function drawKind(R,coop){
 let total=0;for(let i=0;i<N;i++)if(!(coop&&catalog[i].solo))total+=catalog[i].weight;
 let x=R()*total;
 for(let i=0;i<N;i++){const w=coop&&catalog[i].solo?0:catalog[i].weight;if(w<=0)continue;if(x<w)return i;x-=w}
 return SPEED;
}
// Active set for one wave (host only; called once per wave). `sites` are open.powerSites,
// `collapsedHouse(houseId)` tells whether the house of a site has collapsed. Districts take
// turns, in order of first appearance; inside a district the site is drawn at random.
// Writes [siteId, kind, ...] into `out` (reused) and returns the number of sites.
const groupKey=[],groupList=[];
function pickSites(sites,wave,seed,coop,collapsedHouse,out){
 out=out||[];out.length=0;
 if(!Array.isArray(sites)||!sites.length)return 0;
 const R=rng(((seed>>>0)^0x9E3779B9)+(wave|0)*7919);
 let groups=0;
 for(let i=0;i<sites.length;i++){
  const s=sites[i];if(!s)continue;
  if(collapsedHouse&&s.house>=0&&collapsedHouse(s.house))continue;
  let g=0;while(g<groups&&groupKey[g]!==s.district)g++;
  if(g===groups){groupKey[g]=s.district;(groupList[g]||(groupList[g]=[])).length=0;groups++}
  groupList[g].push(s.id);
 }
 const want=coop?SITES_PER_WAVE.coop:SITES_PER_WAVE.solo;
 let n=0,empty=0;
 for(let turn=0;n<want&&empty<groups;turn++){
  const list=groupList[turn%groups];
  if(!list.length){empty++;continue}
  empty=0;
  const k=Math.floor(R()*list.length),id=list[k];list[k]=list[list.length-1];list.length--;
  out.push(id,drawKind(R,coop));n++;
 }
 for(let g=0;g<groups;g++){groupKey[g]=null;groupList[g].length=0}
 return n;
}
// ---------------------------------------------------------------- per-player timed state
function createState(){return {left:new Float32Array(N)}}
// Starts or stacks a power-up: remaining = min(2·base, remaining + base). `heal` has no
// timer (the caller heals). `ammo` becomes `blade` for a sword user. Returns the effective kind.
// `seconds` replaces the usual length: the rounds of a special enemy last 40 s.
function give(state,kind,sword,seconds){
 let k=kindOf(kind);if(k<0||!state)return -1;
 if(k===AMMO&&sword)k=BLADE;
 if(k===HEAL)return k;
 const b=seconds>0?seconds:BASE[k],l=state.left;l[k]=Math.min(2*b,l[k]+b);
 return k;
}
// Advances the timers; returns the bitmask of the kinds that have just expired.
function tick(state,dt){
 if(!state||!(dt>0))return 0;
 const l=state.left;let gone=0;
 for(let i=0;i<N;i++){if(l[i]>0){l[i]-=dt;if(l[i]<=0){l[i]=0;gone|=1<<i}}}
 return gone;
}
const left=(state,kind)=>{const k=kindOf(kind);return state&&k>=0?state.left[k]:0};
function mask(state){let m=0;if(state)for(let i=0;i<N;i++)if(state.left[i]>0)m|=1<<i;return m}
const on=(state,k)=>!!state&&state.left[k]>0;
const speed=state=>on(state,SPEED)?1.6:1;
const damage=state=>on(state,DOUBLE)?2:1;
const taken=state=>on(state,STAR)?0:on(state,SHIELD)?.3:1;
const infinite=state=>on(state,AMMO);
const explosive=state=>on(state,BOOM);
const frost=state=>on(state,FROST);
const magnet=state=>on(state,MAGNET);
const invulnerable=state=>on(state,STAR);
const blade=state=>on(state,BLADE);
const piercing=state=>on(state,PIERCE);
// Up to 5 active kinds, longest first: out = [kind, seconds, kind, seconds, ...] (Float32Array(10)).
function top(state,out){
 if(!out||!state)return 0;
 const l=state.left;let n=0;
 for(let i=0;i<N;i++){
  const s=l[i];if(!(s>0))continue;
  let p=n<HUD_MAX?n:HUD_MAX;
  if(p===HUD_MAX&&s<=out[2*HUD_MAX-1])continue;
  if(p===HUD_MAX)p=HUD_MAX-1;
  while(p>0&&out[2*p-1]<s){out[2*p]=out[2*p-2];out[2*p+1]=out[2*p-1];p--}
  out[2*p]=i;out[2*p+1]=s;if(n<HUD_MAX)n++;
 }
 return n;
}
// Seconds left for every kind (co-op HUD numbers pw0..pw9).
function numbers(state,out){
 if(!out)return out;
 for(let i=0;i<N;i++)out[i]=state?Math.max(0,state.left[i]):0;
 return out;
}
function clear(state){if(state)state.left.fill(0)}
host.UTPowerUps={KINDS,catalog,SITES_PER_WAVE,PICKUP_RADIUS,HUD_MAX,
 BOOM,SPEED,DOUBLE,SHIELD,AMMO,FROST,MAGNET,HEAL,STAR,BLADE,PIERCE,
 kindOf,pickSites,createState,give,tick,left,mask,speed,damage,taken,infinite,explosive,frost,magnet,invulnerable,blade,piercing,top,numbers,clear};
})(typeof window==='undefined'?globalThis:window);
