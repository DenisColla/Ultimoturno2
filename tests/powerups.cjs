/* node tests/powerups.cjs · Power-up del mondo aperto 2.0 (docs/V2_0.md §3.4): catalogo e ordine,
 * scelta dei siti per ondata, accumulo, ammo→blade, mask/top/numbers, nessuna allocazione in tick. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
require('../build_apk/assets/powerups.js');
const P=window.UTPowerUps;

// ---- 1. Catalogo: ordine append-only, valori della tabella
assert.deepEqual(P.KINDS,['boom','speed','double','shield','ammo','frost','magnet','heal','star','blade','pierce']);
assert.equal(P.catalog.length,11);
const table={boom:[15,12,'pwBoom','#ff7a1a'],speed:[12,14,'pwSpeed','#3ad1ff'],double:[15,12,'pwDouble','#ff3b3b'],shield:[20,12,'pwShield','#6aa8ff'],
 ammo:[15,12,'pwAmmo','#ffd23a'],frost:[12,10,'pwFrost','#9be8ff'],magnet:[30,8,'pwMagnet','#c06bff'],heal:[0,14,'pwHeal','#46e07a'],star:[8,4,'pwStar','#fff27a'],blade:[15,0,'pwBlade','#ff9a2a'],pierce:[40,0,'pwPierce','#9fe8ff']};
P.catalog.forEach((c,i)=>{
 assert.equal(c.index,i);assert.equal(c.id,P.KINDS[i]);
 const [sec,w,icon,col]=table[c.id];
 assert.equal(c.seconds,sec,c.id);assert.equal(c.weight,w,c.id);assert.equal(c.icon,icon);assert.equal(c.color,col);
 assert(typeof c.name==='string'&&c.name.length>2&&c.values&&typeof c.values==='object');
});
assert.equal(P.catalog[6].solo,true);assert.equal(P.catalog.filter(c=>c.solo).length,1);
assert.equal(P.catalog[8].rarity,'rara');
assert.equal(P.catalog[1].name,'Super velocità');
assert.deepEqual(P.SITES_PER_WAVE,{solo:24,coop:30});assert.equal(P.PICKUP_RADIUS,1.3);

// ---- 2. pickSites: deterministico, 24/30 siti, niente magnet in co-op, niente case crollate
const districts=['bazar','residenze','porto','parco','fortezza'];
const sites=[];for(let i=0;i<189;i++)sites.push({id:i,house:i,district:districts[(i*7)%5],x:i,y:.5,z:0});
const out=[],again=[];
let n=P.pickSites(sites,1,1234,false,null,out);
assert.equal(n,24);assert.equal(out.length,48);
assert.equal(P.pickSites(sites,1,1234,false,null,again),24);assert.deepEqual(again,out,'pickSites non deterministico');
const ids=out.filter((v,i)=>i%2===0);assert.equal(new Set(ids).size,24,'sito ripetuto');
// Turni tra i distretti: ognuno ne ha almeno 4.
const per={};for(const id of ids)per[sites[id].district]=(per[sites[id].district]||0)+1;
for(const d of districts)assert(per[d]>=4,'distretto '+d+' con '+per[d]);
assert.notDeepEqual((P.pickSites(sites,2,1234,false,null,again),again),out,'ondata successiva identica');
let magnetSolo=0,blade=0;
for(let wave=1;wave<=60;wave++){
 const c=[];assert.equal(P.pickSites(sites,wave,99,true,null,c),30);
 for(let i=1;i<c.length;i+=2){assert.notEqual(c[i],P.MAGNET,'calamita in co-op');assert.notEqual(c[i],P.BLADE);assert(c[i]>=0&&c[i]<=8)}
 const s=[];P.pickSites(sites,wave,99,false,null,s);for(let i=1;i<s.length;i+=2){if(s[i]===P.MAGNET)magnetSolo++;if(s[i]===P.BLADE)blade++}
}
assert(magnetSolo>0,'la calamita non esce mai in singolo');assert.equal(blade,0);
const collapsed=h=>h%2===0;
n=P.pickSites(sites,3,1234,false,collapsed,out);
assert.equal(n,24);for(let i=0;i<out.length;i+=2)assert(out[i]%2===1,'sito di una casa crollata');
// Pochi siti: tutti, una volta sola.
assert.equal(P.pickSites(sites.slice(0,5),1,1,true,null,out),5);
assert.equal(P.pickSites([],1,1,false,null,out),0);assert.equal(out.length,0);
// Frequenze vicine ai pesi (la stella è rara).
const freq=new Array(10).fill(0);
for(let w=1;w<=400;w++){P.pickSites(sites,w,7,false,null,out);for(let i=1;i<out.length;i+=2)freq[out[i]]++}
const total=freq.reduce((a,b)=>a+b,0);
assert(freq[P.STAR]/total<.07&&freq[P.STAR]>0,'stella '+freq[P.STAR]/total);
assert(freq[P.SPEED]/total>.1&&freq[P.HEAL]/total>.1);

// ---- 3. Stato: give, accumulo con limite 2×base, ammo→blade, heal istantaneo
const st=P.createState();
assert(st.left instanceof Float32Array&&st.left.length===11);
assert.equal(P.give(st,'speed',false),P.SPEED);assert.equal(P.left(st,'speed'),12);
P.tick(st,5);assert(Math.abs(P.left(st,P.SPEED)-7)<1e-5);
P.give(st,P.SPEED);assert(Math.abs(P.left(st,P.SPEED)-19)<1e-5,'accumulo');
P.give(st,P.SPEED);assert.equal(P.left(st,P.SPEED),24,'limite 2×base');
assert.equal(P.give(st,'ammo',true),P.BLADE,'ammo→blade con la spada');assert.equal(P.left(st,'blade'),15);assert.equal(P.left(st,'ammo'),0);
assert.equal(P.give(st,'ammo',false),P.AMMO);assert.equal(P.left(st,'ammo'),15);
assert.equal(P.give(st,'heal'),P.HEAL);assert.equal(P.left(st,'heal'),0,'la cura non ha timer');
assert.equal(P.give(st,'nulla'),-1);assert.equal(P.give(st,12),-1);
assert.equal(P.speed(st),1.6);assert.equal(P.damage(st),1);assert.equal(P.taken(st),1);assert.equal(P.infinite(st),true);
P.give(st,'double');P.give(st,'shield');assert.equal(P.damage(st),2);assert(Math.abs(P.taken(st)-.3)<1e-9);
P.give(st,'star');assert.equal(P.taken(st),0);assert.equal(P.invulnerable(st),true);
P.give(st,'boom');P.give(st,'frost');P.give(st,'magnet');
assert(P.explosive(st)&&P.frost(st)&&P.magnet(st)&&P.blade(st));

// ---- 4. mask, top (≤5, per tempo rimanente), numbers, scadenze
const m=P.mask(st);
for(const k of ['speed','blade','ammo','double','shield','star','boom','frost','magnet'])assert(m&(1<<P.kindOf(k)),k);
assert.equal(m&(1<<P.HEAL),0);assert(m>=0&&m<=1023);
const topOut=new Float32Array(10),cnt=P.top(st,topOut);
assert.equal(cnt,5);
const secs=[...st.left].filter(s=>s>0).sort((a,b)=>b-a).slice(0,5);
for(let i=0;i<5;i++)assert(Math.abs(topOut[2*i+1]-secs[i])<1e-5,'top '+i);
for(let i=1;i<5;i++)assert(topOut[2*i+1]<=topOut[2*i-1]);
assert.equal(topOut[0],P.MAGNET);   // 30 s, the longest
const nums=new Float32Array(10);P.numbers(st,nums);for(let i=0;i<10;i++)assert.equal(nums[i],st.left[i]);
const gone=P.tick(st,8.0001);
assert(gone&(1<<P.STAR),'stella scaduta');assert.equal(P.invulnerable(st),false);
const gone2=P.tick(st,100);assert.equal(P.mask(st),0);assert(gone2&(1<<P.MAGNET));
assert.equal(P.top(st,topOut),0);assert.equal(P.tick(st,1),0);
assert.equal(P.speed(st),1);assert.equal(P.damage(st),1);assert.equal(P.taken(st),1);

// ---- 5. Nessuna allocazione in tick/mask/top (heap stabile su un milione di chiamate)
const s2=P.createState();for(const k of [0,1,2,3,5,6,8])P.give(s2,k);
for(let i=0;i<20000;i++){P.tick(s2,1e-6);P.mask(s2);P.top(s2,topOut)}
global.gc?.();
const before=process.memoryUsage().heapUsed;
for(let i=0;i<1000000;i++){P.tick(s2,1e-9);P.mask(s2);P.top(s2,topOut);P.speed(s2);P.taken(s2)}
const grew=process.memoryUsage().heapUsed-before;
console.log('heap dopo 1e6 tick: '+(grew/1024).toFixed(0)+' KB');
assert(grew<2*1024*1024,'tick alloca: '+grew+' byte');
// Modulo puro: niente THREE, niente DOM.
const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../build_apk/assets/powerups.js'),'utf8');
assert(!/THREE\.|document\.|Math\.random/.test(src),'powerups.js deve restare puro');
console.log('powerups ok');
