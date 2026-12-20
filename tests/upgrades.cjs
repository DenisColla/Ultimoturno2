/* Hero upgrades bought with Lek earned in play: tables, formulas, atomic
 * purchase with refund, tolerant persistence, Skanderbeg tiers, co-op kit. */
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
global.window=globalThis;
// localStorage with an optional failing setItem.
const data=new Map();let failWrites=false;
global.localStorage={getItem:k=>data.has(k)?data.get(k):null,
 setItem(k,v){if(failWrites)throw new Error('quota');data.set(k,String(v))},removeItem:k=>data.delete(k)};
// Same contract as combat.js ArcEconomy (spend/addPoints/points/ownsHero).
let balance=0,knight=false;
global.ArcEconomy={get points(){return balance},spend(n){if(!Number.isSafeInteger(n)||n<=0||balance<n)return false;balance-=n;return true},
 addPoints(n){balance+=n;return balance},ownsHero:id=>id==='skanderbeg'&&knight,format:n=>n+' Lek'};
require(path.resolve(__dirname,'../build_apk/assets/upgrades.js'));
const U=UTUpgrades,LEK=1000,close=(a,b)=>Math.abs(a-b)<1e-12;

// ---- Tables (§2.2/§2.3).
assert.equal(U.KEY,'turno.heroUpgrades');assert.equal(U.MAX,5);assert.deepEqual(U.STATS,['dmg','hp','spd']);
assert.deepEqual(U.PRICES,[1000,2000,3500,5500,8000]);assert.deepEqual(U.TIER_PRICES,[8000,16000,30000]);
assert.deepEqual(U.TIER_NAMES,['Arte ninja','Doppia lama',"Furia dell'Aquila"]);
assert.deepEqual(U.STEP,{dmg:.08,hp:.10,spd:.03});assert.equal(U.SPEED_CAP,1.35);
assert.deepEqual(U.TIER_STATS.map(t=>[t.dmg,t.hp,t.spd]),[[1,1,1],[1.2,1.15,1.04],[1.5,1.3,1.08],[1.8,1.5,1.12]]);
for(let i=1;i<5;i++)assert.ok(U.PRICES[i]>U.PRICES[i-1]&&U.TIER_PRICES[Math.min(2,i)]>=U.TIER_PRICES[Math.min(2,i-1)],'rising costs');
assert.equal(U.PRICES.reduce((a,b)=>a+b)*LEK,20000000,'20.000.000 Lek per stat');
// Formulas with every level: dmg 1.00..1.40, hp 1.00..1.50 (100..150), spd 1.00..1.15.
for(let l=0;l<=5;l++){
 const s=U.stats('edo',0,{dmg:l,hp:l,spd:l});
 assert.ok(close(s.dmg,1+.08*l)&&close(s.hp,1+.1*l)&&close(s.spd,1+.03*l),'level '+l);
 assert.equal(s.maxHp,100+10*l);assert.equal(s.tier,0);
}
assert.ok(close(U.stats('aaron',.06,{dmg:5,hp:0,spd:5}).dmg,1.06*1.4));
assert.ok(close(U.stats('aaron',.06,{dmg:0,hp:0,spd:5}).spd,Math.min(1.35,1.06*1.15)));
assert.equal(U.stats('edo',.5,{dmg:0,hp:0,spd:5}).spd,1.35,'speed cap');
// Levels 0 reproduce heroFactor (bonus .03/.06 whitelist) for every hero.
for(const [id,b] of [['edo',0],['salo',.03],['aaron',.06]]){
 const s=U.stats(id,b);assert.ok(close(s.dmg,1+b)&&close(s.spd,1+b)&&s.hp===1&&s.maxHp===100,id);
}
for(let t=0;t<=3;t++){
 const s=U.stats('skanderbeg',0,{dmg:0,hp:0,spd:0,tier:t}),k=U.TIER_STATS[t];
 assert.ok(close(s.dmg,k.dmg)&&close(s.hp,k.hp)&&close(s.spd,k.spd)&&s.maxHp===Math.round(100*k.hp)&&s.tier===t);
}
assert.equal(U.stats('skanderbeg',0,{tier:3}).maxHp,150);

// ---- Defaults and tolerant reads.
assert.deepEqual(U.levels('edo'),{dmg:0,hp:0,spd:0,tier:0});
assert.deepEqual(U.levels('skanderbeg'),{dmg:0,hp:0,spd:0,tier:0});
for(const bad of ['{',JSON.stringify([1,2]),JSON.stringify({edo:{dmg:9,hp:-1,spd:2.5},salo:'x',skanderbeg:{tier:7}}),
 JSON.stringify({edo:{dmg:'3'},aaron:{dmg:true,hp:2,spd:null},skanderbeg:{tier:-2}})]){
 data.set(U.KEY,bad);
 for(const id of ['edo','salo','aaron','skanderbeg']){
  const l=U.levels(id);
  assert.ok(Object.values(l).every(v=>Number.isInteger(v)&&v>=0&&v<=5)&&l.tier<=3,'tolerant '+bad);
 }
}
data.set(U.KEY,JSON.stringify({edo:{dmg:9,hp:-1,spd:2.5},skanderbeg:{tier:7}}));
assert.deepEqual(U.levels('edo'),{dmg:5,hp:0,spd:0,tier:0},'clamp to 5, invalid to 0');
assert.equal(U.levels('skanderbeg').tier,3,'clamp to 3');
data.set(U.KEY,JSON.stringify({aaron:{dmg:true,hp:2,spd:null}}));
assert.deepEqual(U.levels('aaron'),{dmg:0,hp:2,spd:0,tier:0});
U.reset();assert.equal(data.has(U.KEY),false);

// ---- Purchases of the human stats.
assert.equal(U.cost('edo','dmg'),1000*LEK);assert.equal(U.cost('skanderbeg','dmg'),null);assert.equal(U.cost('edo','luck'),null);
balance=999999;
let r=U.buy('edo','dmg');assert.deepEqual(r,{ok:false,reason:'Lek insufficienti.'});assert.equal(balance,999999);
balance=50000000;
r=U.buy('edo','dmg');assert.deepEqual(r,{ok:true,level:1,price:1000000});assert.equal(balance,49000000);
assert.equal(JSON.parse(data.get(U.KEY)).edo.dmg,1,'saved');
assert.equal(U.cost('edo','dmg'),2000*LEK,'next level costs more');
// Atomic: a failing save refunds and keeps the level.
failWrites=true;
r=U.buy('edo','dmg');assert.equal(r.ok,false);assert.match(r.reason,/Nessun Lek addebitato/);
assert.equal(balance,49000000);assert.equal(U.levels('edo').dmg,1);
failWrites=false;
// Locked heroes: default checks turno.heroes (edo always), main.js overrides.
assert.equal(U.buy('salo','hp').ok,false);
data.set('turno.heroes',JSON.stringify(['edo','salo']));
assert.equal(U.buy('salo','hp').ok,true);
U.unlocked=id=>id!=='aaron';
assert.equal(U.buy('aaron','spd').ok,false);
U.unlocked=()=>true;
// Up to the maximum, then refused; total 20.000.000 Lek for one stat.
balance=20000000;
for(let l=1;l<=5;l++)assert.deepEqual(U.buy('aaron','spd'),{ok:true,level:l,price:U.PRICES[l-1]*LEK});
assert.equal(balance,0);assert.equal(U.cost('aaron','spd'),null);
balance=1e9;assert.equal(U.buy('aaron','spd').ok,false);assert.equal(balance,1e9);
assert.deepEqual(U.levels('aaron'),{dmg:0,hp:0,spd:5,tier:0});
assert.deepEqual(U.levels('salo'),{dmg:0,hp:1,spd:0,tier:0},'other heroes untouched');
assert.equal(U.buy('skanderbeg','dmg').ok,false,'Skanderbeg has tiers only');
assert.deepEqual(U.describe('aaron'),['Danno +0%','Vita 100','Velocità +15%']);
assert.deepEqual(U.describe('edo'),['Danno +8%','Vita 100','Velocità +0%']);

// ---- Skanderbeg tiers: owned hero, sequential, increasing prices.
assert.equal(U.tierCost(),8000*LEK);
r=U.buyTier();assert.equal(r.ok,false);assert.match(r.reason,/Skanderbeg/);
knight=true;balance=7999999;
assert.deepEqual(U.buyTier(),{ok:false,reason:'Lek insufficienti.'});
balance=54000000;
assert.deepEqual(U.buyTier(),{ok:true,tier:1,price:8000000});
assert.deepEqual(U.describe('skanderbeg'),['Arte ninja ✓','Doppia lama · disponibile',"Furia dell'Aquila · richiede il precedente"]);
failWrites=true;assert.equal(U.buyTier().ok,false);failWrites=false;
assert.equal(balance,46000000,'refunded');assert.equal(U.levels('skanderbeg').tier,1);
assert.deepEqual(U.buyTier(),{ok:true,tier:2,price:16000000});
assert.deepEqual(U.buyTier(),{ok:true,tier:3,price:30000000});
assert.equal(balance,0);assert.equal(U.tierCost(),null);
balance=1e9;assert.equal(U.buyTier().ok,false);
assert.deepEqual(U.levels('skanderbeg'),{dmg:0,hp:0,spd:0,tier:3});
const saved=JSON.parse(data.get(U.KEY));
assert.deepEqual(saved,{edo:{dmg:1,hp:0,spd:0},salo:{dmg:0,hp:1,spd:0},aaron:{dmg:0,hp:0,spd:5},skanderbeg:{tier:3}});

// ---- Co-op kit [tier, dmg, hp, spd].
assert.deepEqual(U.kit('aaron'),[0,0,0,5]);assert.deepEqual(U.kit('skanderbeg'),[3,0,0,0]);
for(const [id,k,ok] of [['edo',[0,5,5,5],true],['edo',[1,0,0,0],false],['edo',[0,6,0,0],false],['edo',[0,1.5,0,0],false],
 ['edo',[0,-1,0,0],false],['edo',[0,1,1],false],['edo','0,1,1,1',false],['skanderbeg',[3,0,0,0],true],['skanderbeg',[4,0,0,0],false],
 ['skanderbeg',[2,1,0,0],false],['mario',[0,0,0,0],false],['salo',[0,true,0,0],false],['salo',[0,null,0,0],false]]){
 assert.equal(U.validKit(id,k),ok,id+' '+JSON.stringify(k));
}
assert.deepEqual(U.fromKit('salo',[0,2,3,4]),{dmg:2,hp:3,spd:4,tier:0});
assert.deepEqual(U.fromKit('skanderbeg',[2,0,0,0]),{dmg:0,hp:0,spd:0,tier:2});
assert.deepEqual(U.fromKit('edo',[9,9,9,9]),{dmg:0,hp:0,spd:0,tier:0},'invalid kit -> defaults');
const partner=U.stats('salo',.03,U.fromKit('salo',[0,2,3,4]));
assert.ok(close(partner.dmg,1.03*1.16)&&partner.maxHp===130&&close(partner.spd,1.03*1.12));
assert.equal(JSON.stringify(['UT/2.0/5','skanderbeg',null,[2,...U.kit('skanderbeg'),[2,1,0,0]]]).length<=200,true);
U.reset();assert.deepEqual(U.levels('aaron'),{dmg:0,hp:0,spd:0,tier:0});
console.log('OK · upgrades: tables, formulas (= heroFactor at level 0), rising costs, atomic buy with refund, tolerant storage, sequential tiers, co-op kit');
