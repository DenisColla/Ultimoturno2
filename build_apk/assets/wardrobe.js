/* Wardrobe: clothes, colours, headwear and accessories per hero, some of
 * them bought with Lek earned in play. A look is an int[] with one index per
 * slot; index 0 of every slot reproduces the hero exactly as in HEROES.
 * Indices are append-only: they travel in the co-op hello.
 * Pure module (no DOM, no THREE); ArcEconomy is read at call time.
 * Storage: 'turno.wardrobe' {"edo":[0,0,0,0,0],...,"skanderbeg":[0,0,0,0]}
 *          'turno.wardrobeOwned' ["human.hat.3",...] */
(function(host){
 'use strict';
 const KEY='turno.wardrobe',OWNED_KEY='turno.wardrobeOwned',LEK=1000;
 const HUMANS=['edo','salo','aaron'],KNIGHT='skanderbeg',SAMURAI='samurai';
 const item=(name,price=0,extra)=>Object.freeze(Object.assign({name,price:price*LEK},extra));
 // Prices in thousands of Lek (×LEK): 1000 = 1.000.000 Lek.
 const CATALOG=Object.freeze({
  human:Object.freeze([
   {id:'shirt',name:'Maglia',items:[item('Originale'),item('Nero',0,{color:'#1d1d20'}),item('Bianco',0,{color:'#e8e6df'}),
    item('Verde militare',0,{color:'#4a5a32'}),item('Blu notte',0,{color:'#1f2f52'}),item('Grigio',0,{color:'#6b6f75'}),
    item('Sabbia',1000,{color:'#b59a6a'}),item('Oro',2000,{color:'#c9a227'})]},
   {id:'pants',name:'Pantaloni',items:[item('Originale'),item('Jeans',0,{color:'#2e4a78'}),
    item('Nero',0,{color:'#1b1b1e'}),item('Cachi',0,{color:'#8a7a55'}),item('Mimetico',1000,{color:'#47553a'})]},
   {id:'hat',name:'Copricapo',items:[item('Nessuno'),item('Berretto di lana',500),item('Cappellino',500),
    item('Plis albanese',2000),item('Elmetto militare',3000),item('Bandana rossa',1000)]},
   {id:'acc',name:'Accessorio',items:[item('Originale'),item('Nessuno'),item('Occhiali da sole',1000),
    item('Zaino tattico',2500),item('Bandoliera',2000)]},
   {id:'print',name:'Stampa',items:[item('Originale'),item('Nessuna')]}
  ].map(s=>Object.freeze({id:s.id,name:s.name,items:Object.freeze(s.items)}))),
  knight:Object.freeze([
   {id:'armor',name:'Armatura',items:[item('Ferro forgiato'),item('Acciaio brunito',3000),item('Argento',6000),
    item('Oro cerimoniale',12000)]},
   {id:'cloak',name:'Mantello',items:[item('Bordeaux',0,{color:'#b31627'}),item('Nero',1000,{color:'#1e1c20'}),
    item('Rosso albanese',1000,{color:'#d4111e'}),item('Bianco',2000,{color:'#e6e1d6'}),item('Blu notte',1000,{color:'#1f2f52'})]},
   {id:'helm',name:'Elmo',items:[item('Originale'),item('Senza elmo'),item('Elmo con pennacchio rosso',4000)]},
   {id:'tunic',name:'Tunica',items:[item('Originale',0,{color:'#421823'}),item('Nera',0,{color:'#1c1a1d'}),
    item('Verde bosco',500,{color:'#24371f'}),item('Grigio pietra',500,{color:'#55565a'})]},
   {id:'arma',name:'Arma da taglio',items:[item('Spada di Skanderbeg'),item('Coltello da caccia'),item('Coppia di coltelli',2000),item('Coppia di sai',4000)]}
  ].map(s=>Object.freeze({id:s.id,name:s.name,items:Object.freeze(s.items)}))),
  samurai:Object.freeze([
   {id:'armor',name:'Armatura',items:[item('Lacca originale'),item('Acciaio notturno',3000,{color:'#3d4a6b'}),item('Lacca rossa',6000,{color:'#a3241c'}),
    item('Avorio cerimoniale',12000,{color:'#d8c9a4'})]},
   {id:'blade',name:'Katana',items:[item('Acciaio'),item('Acciaio nero',2000,{color:'#4a4f5c'}),item('Lama cremisi',4000,{color:'#d4381f'}),
    item('Giada',4000,{color:'#5fd8ab'})]},
   {id:'arma',name:'Arma da taglio',items:[item('Katana'),item('Coltello da caccia'),item('Coppia di coltelli',2000),item('Coppia di sai',4000)]}
  ].map(s=>Object.freeze({id:s.id,name:s.name,items:Object.freeze(s.items)})))
 });
 const human=id=>HUMANS.includes(id);
 const group=id=>id===KNIGHT?'knight':id===SAMURAI?'samurai':'human';
 const known=id=>human(id)||id===KNIGHT||id===SAMURAI;
 const list=id=>CATALOG[group(id)];
 const store=()=>{try{return host.localStorage||null}catch(_){return null}};
 function slotIndex(id,slot){
  const s=list(id);
  if(Number.isInteger(slot))return slot>=0&&slot<s.length?slot:-1;
  return s.findIndex(x=>x.id===slot);
 }
 const itemId=(id,slot,i)=>group(id)+'.'+list(id)[slot].id+'.'+i;
 function readJSON(key,fallback){
  try{const s=store(),raw=s?.getItem(key);return raw?JSON.parse(raw):fallback}catch(_){return fallback}
 }
 function ownedList(){
  const raw=readJSON(OWNED_KEY,[]);
  return Array.isArray(raw)?raw.filter(x=>typeof x==='string'&&/^(human|knight|samurai)\.[a-z]+\.\d{1,2}$/.test(x)):[];
 }
 function slots(id){
  return list(id).map(s=>({id:s.id,name:s.name,items:s.items.map((it,i)=>{
   const o={id:group(id)+'.'+s.id+'.'+i,name:it.name,price:it.price};
   if(it.color)o.color=it.color;
   return o;
  })}));
 }
 function owns(id,slot,index){
  if(!known(id))return false;
  const k=slotIndex(id,slot);
  if(k<0)return false;
  const it=list(id)[k].items[index];
  if(!Number.isInteger(index)||!it)return false;
  return it.price===0||ownedList().includes(itemId(id,k,index));
 }
 function valid(id,arr){
  if(!known(id)||!Array.isArray(arr))return false;
  const s=list(id);
  return arr.length===s.length&&arr.every((v,i)=>Number.isInteger(v)&&v>=0&&v<s[i].items.length);
 }
 function readLooks(){
  const raw=readJSON(KEY,null);
  return raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 }
 // Validated copy: an item not owned or an invalid index falls back to 0.
 function look(id){
  if(!known(id))return [];
  const s=list(id),raw=readLooks()[id],owned=ownedList();
  return s.map((slot,i)=>{
   const v=Array.isArray(raw)?raw[i]:0,it=Number.isInteger(v)&&v>=0?slot.items[v]:null;
   return it&&(it.price===0||owned.includes(group(id)+'.'+slot.id+'.'+v))?v:0;
  });
 }
 function write(key,value){
  const s=store();
  if(!s)throw new Error('no storage');
  s.setItem(key,JSON.stringify(value));
 }
 function buy(id,slot,index){
  if(!known(id))return {ok:false,reason:'Personaggio sconosciuto.'};
  const k=slotIndex(id,slot),it=k>=0&&Number.isInteger(index)?list(id)[k].items[index]:null;
  if(!it)return {ok:false,reason:'Capo sconosciuto.'};
  if(owns(id,k,index))return {ok:false,reason:'Già posseduto.'};
  const eco=host.ArcEconomy;
  if(!eco)return {ok:false,reason:'Economia non disponibile.'};
  const price=it.price;
  if(!(eco.points>=price)||!eco.spend(price))return {ok:false,reason:'Lek insufficienti.'};
  const owned=ownedList();owned.push(itemId(id,k,index));
  try{write(OWNED_KEY,owned)}catch(_){
   eco.addPoints(price);
   return {ok:false,reason:'Salvataggio non riuscito. Nessun Lek addebitato.'};
  }
  return {ok:true,price};
 }
 function set(id,slot,index){
  if(!known(id))return {ok:false,reason:'Personaggio sconosciuto.'};
  const k=slotIndex(id,slot);
  if(k<0||!Number.isInteger(index)||!list(id)[k].items[index])return {ok:false,reason:'Capo sconosciuto.'};
  if(!owns(id,k,index))return {ok:false,reason:'Capo non posseduto.'};
  const now=look(id);now[k]=index;
  const out={};
  for(const h of [...HUMANS,KNIGHT,SAMURAI])out[h]=h===id?now:look(h);
  if(!out[SAMURAI].some(v=>v))delete out[SAMURAI];
  try{write(KEY,out)}catch(_){return {ok:false,reason:'Salvataggio non riuscito.'}}
  return {ok:true};
 }
 const KNIGHT_TUNICS=Object.freeze([
  Object.freeze(['#421823','#30272a','#2c1e19','#221c1b']),Object.freeze(['#1c1a1d','#151416','#1f1b19','#141213']),
  Object.freeze(['#24371f','#2a2f27','#2b2417','#1f1d17']),Object.freeze(['#55565a','#3c3b3e','#3a332c','#2a2725'])]);
 // Settings for ArcActors.create: a copy of the hero with the look applied.
 // The settings keep the look array and the Skanderbeg tier (if present).
 function compose(hero,arr){
  const out=Object.assign({},hero);
  const id=hero?.id;
  if(!known(id))return out;
  const a=valid(id,arr)?arr.slice():list(id).map(()=>0);
  out.wardrobe=a;
  if(id===KNIGHT){
   const cloak=CATALOG.knight[1].items[a[1]];
   out.armorFinish=a[0];
   out.cloakColor=a[1]?cloak.color:null;
   out.helm=a[2];
   out.tunic=a[3];out.arm=a[4];
   out.tunicColors=KNIGHT_TUNICS[a[3]].slice();
  }else if(id===SAMURAI){
   out.armorFinish=a[0];
   out.bladeColor=a[1];out.arm=a[2];
  }else{
   const shirt=CATALOG.human[0].items[a[0]],pants=CATALOG.human[1].items[a[1]];
   out.shirtColor=a[0]?shirt.color:hero.shirtColor;
   out.pantsColor=pants.color||hero.pantsColor||'#334554';
   // The photographed figure keeps its own cloth until a colour is chosen.
   out.shirtPick=shirt.color||null;out.pantsPick=pants.color||null;
   // L'abito di base resta finché la maglia è quella originale.
   if(a[0])out.kit=null;
   out.hat=a[2];
   out.accessory=a[3];
   out.goldChain=a[3]===0&&!!hero.goldChain;
   out.backEagle=a[4]===0&&!!hero.backEagle&&(!hero.kit||hero.kit==='edo'||a[0]>0);
  }
  if(Number.isInteger(hero.tier))out.tier=hero.tier;
  return out;
 }
 function key(id,arr,tier=0){
  const a=valid(id,arr)?arr:known(id)?list(id).map(()=>0):[];
  return id+':'+a.join('.')+':t'+(Number.isInteger(tier)&&tier>0?tier:0);
 }
 // Blade in the hands of a sword hero: 0 sword, 1 knife, 2 two knives, 3 sai.
 function arm(id,arr){
  const k=id===KNIGHT?4:id===SAMURAI?2:-1;
  return k<0?0:(valid(id,arr)?arr:look(id))[k]|0;
 }
 function reset(){try{const s=store();s?.removeItem(KEY);s?.removeItem(OWNED_KEY)}catch(_){}}
 host.UTWardrobe={KEY,OWNED_KEY,CATALOG,KNIGHT_TUNICS,group,slots,look,owns,buy,set,valid,compose,key,arm,reset};
})(typeof window==='undefined'?globalThis:window);
