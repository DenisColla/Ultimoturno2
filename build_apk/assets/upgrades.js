/* Hero upgrades bought with Lek earned in play (no real money). Pure module:
 * no DOM, no THREE. ArcEconomy is looked up at call time, so the module can
 * load before combat.js and the tests can stub it.
 *  - Edo, Salo, Aaron: damage, health and speed, 5 levels each.
 *  - Skanderbeg and the Samurai: 3 sequential tiers each (ninja arts, twin
 *    blades, eagle fury; second sword, step of the wind, storm of blades),
 *    each also raising the hero's own statistics.
 * Storage: localStorage 'turno.heroUpgrades' as
 *  {"edo":{"dmg":0,"hp":0,"spd":0},...,"skanderbeg":{"tier":0}} */
(function(host){
 'use strict';
 const KEY='turno.heroUpgrades',LEK=1000,MAX=5,TIER_MAX=3;
 const HUMANS=Object.freeze(['edo','salo','aaron']),KNIGHT='skanderbeg',SAMURAI='samurai',SWORDS=Object.freeze([KNIGHT,SAMURAI]);
 const STATS=Object.freeze(['dmg','hp','spd']);
 const PRICES=Object.freeze([400,800,1300,2100,3000]);
 const TIER_PRICES=Object.freeze([3000,6000,11500]);
 const TIER_NAMES=Object.freeze(['Arte ninja','Doppia lama',"Furia dell'Aquila"]);
 const SAMURAI_TIERS=Object.freeze(['Niten, doppia katana','Passo del vento','Tempesta di lame']);
 const SWORD_NAMES=Object.freeze({skanderbeg:'Skanderbeg',samurai:'il Samurai'});
 const sword=id=>SWORDS.includes(id),tierNames=id=>id===SAMURAI?SAMURAI_TIERS:TIER_NAMES;
 const STEP=Object.freeze({dmg:.08,hp:.10,spd:.03}),SPEED_CAP=1.35;
 const TIER_STATS=Object.freeze([
  Object.freeze({dmg:1,hp:1,spd:1}),Object.freeze({dmg:1.2,hp:1.15,spd:1.04}),
  Object.freeze({dmg:1.5,hp:1.3,spd:1.08}),Object.freeze({dmg:1.8,hp:1.5,spd:1.12})]);
 const STAT_NAMES=Object.freeze({dmg:'Danno',hp:'Vita',spd:'Velocità'});
 const human=id=>HUMANS.includes(id);
 const known=id=>human(id)||sword(id);
 const level=(v,hi)=>Number.isInteger(v)&&v>=0?Math.min(hi,v):0;
 const store=()=>{try{return host.localStorage||null}catch(_){return null}};
 // Tolerant read: anything missing, malformed or out of range becomes 0.
 function read(){
  const out={};
  for(const id of HUMANS)out[id]={dmg:0,hp:0,spd:0};
  for(const id of SWORDS)out[id]={tier:0};
  let raw=null;
  try{const s=store();raw=s?JSON.parse(s.getItem(KEY)||'null'):null}catch(_){raw=null}
  if(raw&&typeof raw==='object'&&!Array.isArray(raw)){
   for(const id of HUMANS){
    const r=raw[id];
    if(r&&typeof r==='object')for(const k of STATS)out[id][k]=level(r[k],MAX);
   }
   for(const id of SWORDS){
    const k=raw[id];
    if(k&&typeof k==='object')out[id].tier=level(k.tier,TIER_MAX);
   }
  }
  return out;
 }
 function levels(id){
  const r=read();
  if(human(id))return {dmg:r[id].dmg,hp:r[id].hp,spd:r[id].spd,tier:0};
  if(sword(id))return {dmg:0,hp:0,spd:0,tier:r[id].tier};
  return {dmg:0,hp:0,spd:0,tier:0};
 }
 function cost(id,stat){
  if(!human(id)||!STATS.includes(stat))return null;
  const l=levels(id)[stat];
  return l>=MAX?null:PRICES[l]*LEK;
 }
 function tierCost(id=KNIGHT){
  if(!sword(id))return null;
  const t=levels(id).tier;
  return t>=TIER_MAX?null:TIER_PRICES[t]*LEK;
 }
 const economy=()=>host.ArcEconomy||null;
 function unlockedDefault(id){
  if(id==='edo')return true;
  try{
   const list=JSON.parse(store()?.getItem('turno.heroes')||'[]');
   return Array.isArray(list)&&list.includes(id);
  }catch(_){return false}
 }
 // Atomic purchase: spend, then save; a failed save refunds the Lek.
 function charge(price,write){
  const eco=economy();
  if(!eco)return {ok:false,reason:'Economia non disponibile.'};
  if(!(eco.points>=price))return {ok:false,reason:'Lek insufficienti.'};
  if(!eco.spend(price))return {ok:false,reason:'Lek insufficienti.'};
  try{write()}catch(_){
   eco.addPoints(price);
   return {ok:false,reason:'Salvataggio non riuscito. Nessun Lek addebitato.'};
  }
  return {ok:true};
 }
 function save(record){
  const s=store();
  if(!s)throw new Error('no storage');
  // The Samurai enters the save with his first tier.
  const out=record[SAMURAI]?.tier?record:Object.assign({},record,{[SAMURAI]:undefined});
  s.setItem(KEY,JSON.stringify(out));
 }
 function buy(id,stat){
  if(!human(id))return {ok:false,reason:sword(id)?(id===KNIGHT?'Skanderbeg':'Il Samurai')+' usa i potenziamenti specifici.':'Personaggio sconosciuto.'};
  if(!STATS.includes(stat))return {ok:false,reason:'Statistica sconosciuta.'};
  const check=typeof api.unlocked==='function'?api.unlocked:unlockedDefault;
  if(!check(id))return {ok:false,reason:'Personaggio non ancora sbloccato.'};
  const record=read(),now=record[id][stat];
  if(now>=MAX)return {ok:false,reason:'Livello massimo raggiunto.'};
  const price=PRICES[now]*LEK;
  record[id][stat]=now+1;
  const r=charge(price,()=>save(record));
  return r.ok?{ok:true,level:now+1,price}:r;
 }
 function buyTier(id=KNIGHT){
  const eco=economy();
  if(!sword(id))return {ok:false,reason:'Personaggio sconosciuto.'};
  if(!eco?.ownsHero?.(id))return {ok:false,reason:'Acquista prima '+SWORD_NAMES[id]+'.'};
  const record=read(),now=record[id].tier;
  if(now>=TIER_MAX)return {ok:false,reason:'Potenziamenti completati.'};
  const price=TIER_PRICES[now]*LEK;
  record[id].tier=now+1;
  const r=charge(price,()=>save(record));
  return r.ok?{ok:true,tier:now+1,price}:r;
 }
 // §2.2 / §2.3. With every level at 0 the factors equal heroFactor today.
 function stats(id,bonus=0,lv){
  const b=Number.isFinite(+bonus)?+bonus:0,l=lv||levels(id);
  if(sword(id)){
   const t=level(l.tier,TIER_MAX),k=TIER_STATS[t];
   return {dmg:(1+b)*k.dmg,hp:k.hp,spd:Math.min(SPEED_CAP,(1+b)*k.spd),maxHp:Math.round(100*k.hp),tier:t};
  }
  const d=human(id)?level(l.dmg,MAX):0,h=human(id)?level(l.hp,MAX):0,s=human(id)?level(l.spd,MAX):0;
  const hp=1+STEP.hp*h;
  return {dmg:(1+b)*(1+STEP.dmg*d),hp,spd:Math.min(SPEED_CAP,(1+b)*(1+STEP.spd*s)),maxHp:Math.round(100*hp),tier:0};
 }
 // Kit for the co-op hello: [tier, dmg, hp, spd].
 function kit(id){
  const l=levels(id);
  return [l.tier,l.dmg,l.hp,l.spd];
 }
 // Ranges and rules only: the guest's Lek balance cannot be verified.
 function validKit(id,k){
  if(!known(id)||!Array.isArray(k)||k.length!==4)return false;
  if(!k.every(v=>Number.isInteger(v)&&v>=0))return false;
  if(sword(id))return k[0]<=TIER_MAX&&k[1]===0&&k[2]===0&&k[3]===0;
  return k[0]===0&&k[1]<=MAX&&k[2]<=MAX&&k[3]<=MAX;
 }
 function fromKit(id,k){
  if(!validKit(id,k))return {dmg:0,hp:0,spd:0,tier:0};
  return {dmg:k[1],hp:k[2],spd:k[3],tier:k[0]};
 }
 const pct=v=>Math.round(v*100);
 function describe(id){
  const l=levels(id);
  if(sword(id))return tierNames(id).map((name,i)=>name+(i<l.tier?' ✓':i===l.tier?' · disponibile':' · richiede il precedente'));
  if(!human(id))return [];
  return [STAT_NAMES.dmg+' +'+pct(STEP.dmg*l.dmg)+'%',STAT_NAMES.hp+' '+Math.round(100*(1+STEP.hp*l.hp)),
   STAT_NAMES.spd+' +'+pct(STEP.spd*l.spd)+'%'];
 }
 // Weapon workshop: damage, fire rate and reload of each gun, three levels each.
 // Saved apart from the heroes; combat.js reads armStats every shot, so the
 // parsed record is kept until the stored text changes through buyArm.
 const ARMS_KEY='turno.armsUpgrades',ARM_MAX=3,ARM_STATS=Object.freeze(['dmg','rate','reload']);
 const ARM_NAMES=Object.freeze({dmg:'Danno',rate:'Cadenza',reload:'Ricarica'});
 const ARM_STEP=Object.freeze({dmg:.10,rate:.08,reload:.12}),ARM_GROWTH=Object.freeze([1,1.7,2.8]),ARM_FLOOR=600;
 let arms=null;const armFactors=new Map();
 function armRecord(){
  if(arms)return arms;
  arms={};armFactors.clear();
  try{
   const raw=JSON.parse(store()?.getItem(ARMS_KEY)||'null');
   if(raw&&typeof raw==='object'&&!Array.isArray(raw))for(const id of Object.keys(raw)){
    const r=raw[id];if(!Array.isArray(r))continue;
    arms[id]=ARM_STATS.map((_,i)=>level(r[i],ARM_MAX));
   }
  }catch(_){}
  return arms;
 }
 const armLevels=id=>{const r=armRecord()[id];return {dmg:r?r[0]:0,rate:r?r[1]:0,reload:r?r[2]:0}};
 function armStats(id){
  const r=armRecord()[id];if(!r)return null;
  let f=armFactors.get(id);
  if(!f)armFactors.set(id,f=Object.freeze({dmg:1+ARM_STEP.dmg*r[0],rate:1/(1+ARM_STEP.rate*r[1]),reload:1-ARM_STEP.reload*r[2]}));
  return f;
 }
 const armPrice=id=>{const w=host.ArcCombat?.catalog?.weapons?.find(w=>w.id===id);return w?w.price:0};
 function armCost(id,stat){
  if(!ARM_STATS.includes(stat))return null;
  const l=armLevels(id)[stat];
  return l>=ARM_MAX?null:Math.round(Math.max(ARM_FLOOR*LEK,armPrice(id)*.3)*ARM_GROWTH[l]/10000)*10000;
 }
 function buyArm(id,stat){
  if(!host.ArcCombat?.order?.includes(id)||id==='sword')return {ok:false,reason:'Arma sconosciuta.'};
  if(!ARM_STATS.includes(stat))return {ok:false,reason:'Statistica sconosciuta.'};
  const price=armCost(id,stat);if(price===null)return {ok:false,reason:'Livello massimo raggiunto.'};
  const next={...armRecord()},l=armLevels(id);l[stat]++;next[id]=ARM_STATS.map(k=>l[k]);
  const r=charge(price,()=>{const s=store();if(!s)throw new Error('no storage');s.setItem(ARMS_KEY,JSON.stringify(next))});
  if(!r.ok)return r;
  arms=next;armFactors.clear();return {ok:true,level:l[stat],price};
 }
 function reset(){arms=null;armFactors.clear();try{store()?.removeItem(KEY);store()?.removeItem(ARMS_KEY)}catch(_){}}
 const api={KEY,MAX,TIER_MAX,LEK,HUMANS,KNIGHT,SAMURAI,SWORDS,SWORD_NAMES,tierNames,STATS,PRICES,TIER_PRICES,TIER_NAMES,STEP,SPEED_CAP,TIER_STATS,STAT_NAMES,
  levels,cost,tierCost,buy,buyTier,stats,kit,validKit,fromKit,describe,reset,
  ARMS_KEY,ARM_MAX,ARM_STATS,ARM_NAMES,ARM_STEP,armLevels,armStats,armCost,buyArm,refreshArms(){arms=null;armFactors.clear()},unlocked:unlockedDefault};
 host.UTUpgrades=api;
})(typeof window==='undefined'?globalThis:window);
