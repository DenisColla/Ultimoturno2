/* Satira giocabile (docs/SATIRA.md): avidità, lampadari, cinque figure del potere, tattiche di
 * gruppo, carico in movimento, fuga a tempo e la loro copia sul telefono dell'ospite. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const n of ['stages','satire-props','paper-fx','roster','reload-rig','arcade-fx','actor-data','worlds','parliament','damage-look','enemy-rigs',
 'sword-pose','sword-moves','skanderbeg','actors','loose-hand','ragdoll','boss-encounters','sword-fx','sword-wave','combat','coop-replica'])
 require('../build_apk/assets/'+n+'.js');
const createActor=ArcActors.create;
ArcActors.create=(...args)=>{
 global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})})};
 try{return createActor(...args)}finally{delete global.document}
};
const P=UTPolitics,kindOf=l=>l<=3?'house':l<=6?'ship':l<=9?'office':'parliament',ok=s=>console.log('OK · '+s);

// ---- Regole pure
{
 const met=new Set(),first=[];
 for(let l=1;l<=13;l++){
  const here=new Set();
  for(let s=1;s<=ArcCombat.levels[l-1];s++){const k=P.kindFor(l,s);if(k){here.add(k);assert(s%10,'le decine restano dei mutanti');assert(P.TRAITS[k])}}
  assert.equal(here.size>0,l>1,'livello '+l);
  for(const k of here)if(!met.has(k)){met.add(k);first.push(l+':'+k)}
  if(l>1)assert(P.vitality(l)>=P.vitality(l-1));
 }
 assert.deepEqual(first.map(x=>x.split(':')[1]).sort(),['armored','brute','hound','sentinel','spin']);
 assert(P.vitality(13)<44+12*7,'la curva dei comuni deve essere più bassa di prima');
 assert.equal(P.vitality(6),44+35);
 for(const k of met)assert(UTRoster.arcadeSpecials.find(s=>s.kind===k)?.name,k);
 assert(UTRoster.arcadeSpecials.find(s=>s.kind==='spin').slogans.length>=6);
 ok('figure per livello '+first.join(' ')+' · vita dei comuni '+[1,6,9,13].map(P.vitality).join('/'));
}

function scenario(level,run,{sword=false,coop=false}={}){
 const scene=new T.Scene(),world=ArcWorld.create(kindOf(level),scene,{level});
 const player={...world.spawn,vy:0,vx:0,vz:0,speed:0,sword,hp:100,maxHp:100},partner=coop?{...player,x:player.x+.6}:null,events=[];
 let game;
 const watch=[];
 game=ArcCombat.create({scene,world,mode:coop?'coop':'arcade',player,partner,level,ambushSeed:18,
  effect(type,d){events.push({type,...d});for(const w of watch)w(type,d)}});
 const step=(n=1,dt=1/60)=>{for(let i=0;i<n;i++){world.update(dt,[player,...(partner?[partner]:[]),...game.actors()]);game.update(dt)}};
 try{
  world.prepareRoutes?.();assert(game.prepareStage());player.invulnerable=true;if(partner)partner.invulnerable=true;
  // Solo i corpi che la prova chiama: gli ingressi normali restano fermi lontano.
  const call=(kind,x,z)=>{let e=null;for(let i=0;i<40&&!(e=game._spawnExtra(kind));i++)step(6);assert(e,'nessun corpo per '+kind);
   Object.assign(e.p,{x,y:player.y,z});e.falling=null;e.rising=0;e.attackTimer=9;e.path.length=0;return e};
  const free=(dx,dz)=>({x:player.x+dx,z:player.z+dz});
  const find=t=>events.filter(e=>e.type===t);
  run({scene,world,player,partner,game,step,call,free,find,events,watch});
 }finally{game.dispose();world.dispose()}
}
const contact=(e,zone='torso',from)=>{const d=new T.Vector3(e.p.x-from.x,0,e.p.z-from.z).normalize();
 return {at:new T.Vector3(e.p.x,e.p.y+1.1,e.p.z),direction:d,normal:d.clone().negate(),zone,capsuleT:.5}};
const face=(e,p)=>{e.yaw=Math.atan2(p.x-e.p.x,p.z-e.p.z)};

// ---- Mazzette e avidità
scenario(5,({world,player,game,step,call,find})=>{
 const prop=world._props.find(p=>UTSatire.RULES[p.satire]?.greed&&world.sectorAt({x:(p.bounds.x1+p.bounds.x2)/2,y:p.bounds.y1,z:(p.bounds.z1+p.bounds.z2)/2})===world.sectorAt(player));
 assert(prop);const b=prop.bounds,cx=(b.x1+b.x2)/2,cz=(b.z1+b.z2)/2,crowd=[];
 for(let i=0;i<24&&crowd.length<3;i++){const a=i*.7,x=cx+Math.sin(a)*2.4,z=cz+Math.cos(a)*2.4;
  if(world.canSpawnAt({x,y:b.y1,z})){const e=call('',x,z);e.p.y=b.y1;crowd.push(e)}}
 assert(crowd.length>=2);
 const heavy=call('armored',crowd[0].p.x,crowd[0].p.z+.1);heavy.p.y=b.y1;
 const far=call('',player.x,player.z);far.p.x=cx+30;
 world.hitProp(prop.id,999,{x:cx,y:b.y1+1,z:cz+3});step();
 const greed=find('greed');assert.equal(greed.length,1);assert(greed[0].count>=crowd.length);
 assert(!(heavy.greed>0)&&!(far.greed>0),'solo i comuni entro 8 m');
 for(const e of crowd)assert(e.greed>=2.45&&e.greed<=3,'durata '+e.greed);
 let bent=0,swings=0;const start=crowd.map(e=>Math.hypot(e.p.x-e.lootX,e.p.z-e.lootZ));
 for(let i=0;i<140;i++){step();for(const e of crowd){bent=Math.max(bent,e.grab);if(e.greed>0&&e.swing>0)swings++}}
 assert(bent>.9,'devono piegarsi sul mucchio');assert.equal(swings,0);
 assert(crowd.some((e,i)=>e.hp>0&&Math.hypot(e.p.x-e.lootX,e.p.z-e.lootZ)<start[i]-.8),'devono correre verso i soldi');
 step(60);for(const e of crowd)assert(!(e.greed>0)&&e.grab<.05);
 ok('tangenti: '+greed[0].count+' distratti per 2,5-3 s, poi riprendono la caccia');
});

// ---- Lampadario
scenario(11,({world,player,game,step,call,find})=>{
 const prop=world._props.find(p=>p.satire==='chandelier');assert(prop);const b=prop.bounds,cx=(b.x1+b.x2)/2,cz=(b.z1+b.z2)/2;
 const e=call('',cx,cz),away=call('',cx+5,cz);
 assert(world.breakProp(prop.id));step(2);assert(e.hp>0,'il lampadario deve cadere, non teletrasportarsi');
 for(let i=0;i<90&&e.hp>0;i++){e.p.x=cx;e.p.z=cz;away.p.x=cx+5;away.p.z=cz;step()}
 assert.equal(e.hp,0);assert(away.hp>0);assert(find('crumble').some(c=>c.blast));
 ok('lampadario: schiaccia chi sta sotto e nessun altro');
});

// ---- Portaborse, Segugio e lama vera
scenario(4,({player,game,step,call})=>{
 player.x+=0;
 const hit=(e,power,source,opts,zone)=>{e.hp=e.maxHp;const hp=e.hp;game._damage(e,power,contact(e,zone,player),source,opts);return hp-e.hp};
 let e=call('armored',player.x,player.z+1.4);face(e,player);step();face(e,player);
 const plane=new T.Vector3(0,1,0);
 assert.equal(hit(e,122,'sword',{planeNormal:plane}),0,'la valigetta para il primo fendente');
 assert(e.guard===0&&hit(e,30,'sword',{planeNormal:plane})>0,'il secondo passa');
 let t=0;while(e.guard===0&&t++<600){face(e,player);step()}assert(t>300&&t<500,'la guardia torna dopo circa 7 s');
 face(e,player);assert(hit(e,30,'sword',{planeNormal:plane,charged:true})>0,'il colpo caricato sfonda');
 e.guard=1;e.yaw+=Math.PI;assert(hit(e,30,'sword',{planeNormal:plane})>0&&e.guard===1,'alle spalle la valigetta non serve');
 face(e,player);const body=hit(e,20,'pistol'),head=hit(e,2,'pistol',undefined,'head');
 assert(Math.abs(body-9)<1.01,'proiettile sul giubbotto '+body);assert(head>=2);
 ok('Portaborse: primo fendente parato, caricato e spalle no, giubbotto al 45%');
},{sword:true});
for(let stroke=0;stroke<4;stroke++)scenario(2,({player,game,step,call})=>{
 const e=call('hound',player.x,player.z+1.25);e.leapRange=0;assert.equal(e.kind,'hound');assert.equal(e.leapCool,1.2);
 const input={x:0,y:0,fire:false};
 for(let k=0;k<=stroke;k++){
  if(k<stroke)e.p.z=player.z+9;else{e.p.x=player.x;e.p.z=player.z+1.25;e.hp=e.maxHp}
  game.fire(player,new T.Vector3(0,0,1));
  for(let i=0;i<70;i++){if(e.hp>0)Object.assign(e.p,{x:player.x,z:k<stroke?player.z+9:player.z+1.25});step()}
 }
 assert.equal(e.hp,0,'il fendente '+stroke+' passa sopra il Segugio');
},{sword:true});
ok('Segugio: ogni fendente della combo lo raggiunge anche a quattro zampe');

// ---- Capocorrente
scenario(7,({player,game,step,call,find})=>{
 const s=call('spin',player.x,player.z+4),c=call('',player.x+1,player.z+5);assert(s.mega&&s.model.megaphone,'manca il megafono');
 step(110);assert(c.fired>0,'il corteo deve caricarsi');assert(P.AURA_SPEED>1.1&&game._politics.pace(c)===P.AURA_SPEED);
 assert(find('slogan').length>=1&&find('slogan')[0].text);
 assert.equal(find('special').filter(e=>e.kind==='spin').length,1);
 game._damage(s,1,contact(s,'head',player),'pistol');assert(!s.mega&&s.hp>0);assert(find('gadget').some(g=>g.kind===5));
 step(40);assert.equal(game._politics.pace(c),1,'senza megafono il corteo si calma');
 const again=call('spin',player.x-1,player.z+4);step(12);assert(game._politics.pace(c)>1);game._damage(again,9999,contact(again,'torso',player),'pistol');
 for(let i=0;i<400&&again.hp>0;i++)step();for(let i=0;i<50;i++){for(const o of game._npcs)o.mega=false;step()}assert.equal(again.hp,0);assert.equal(game._politics.pace(c),1);
 ok('Capocorrente: slogan "'+find('slogan')[0].text+'", megafono abbattuto o morte fermano l’effetto');
});

// ---- Burocrate Sentinella
scenario(13,({world,player,partner,game,step,call})=>{
 const place=()=>{const e=call('sentinel',player.x,player.z+3);step(13);return e};
 const hit=(e,p,src,opts,guest)=>{const hp=e.hp;game._damage(e,p,contact(e,'torso',player),src,opts);return hp-e.hp};
 let e=place();assert(e.shielded&&e.sealId,'serve una timbratrice accesa');
 assert.equal(hit(e,300,'pistol'),0);
 assert(world.hitProp(e.sealId,999));step();assert(!e.shielded);assert(hit(e,10,'pistol')>0);
 game._damage(e,9999,contact(e,'torso',player),'pistol');step(2);
 e=place();assert(e.shielded);assert.equal(hit(e,50,'launcher'),0);step(40);assert(hit(e,50,'launcher')>0&&!e.shielded,'due colpi pesanti');
 game._damage(e,9999,contact(e,'torso',player),'pistol');step(2);
 e=place();assert(e.shielded);e.guestHit=-9;e.hostHit=-9;
 const now=e.model&&game._politics;assert.equal(now.defend(e,20,'pistol',contact(e,'torso',player),undefined,false),0);step(30);
 assert.equal(now.defend(e,20,'pistol',contact(e,'torso',player),undefined,true),1);assert(!e.shielded,'due giocatori insieme');
 for(const p of world._props)if(p.satire==='stamp'&&!p.destroyed)world.breakProp(p.id);
 const last=game._spawnExtra('sentinel');assert.equal(last.kind,'armored','senza timbratrici arriva un Portaborse');
 ok('Burocrate: timbratrice, due colpi pesanti o due giocatori; mai uno scudo eterno');
},{coop:true});

// ---- Guardia del corpo e gruppi
scenario(10,({world,player,game,step,call,find})=>{
 const e=call('brute',player.x,player.z+5);face(e,player);e.rushCool=0;e.attackTimer=0;let far=0,top=0;
 const x0=e.p.x,z0=e.p.z;
 for(let i=0;i<150;i++){const a=e.p.x,b=e.p.z;step();top=Math.max(top,Math.hypot(e.p.x-a,e.p.z-b)*60);far=Math.max(far,Math.hypot(e.p.x-x0,e.p.z-z0))}
 assert(top>5.5&&far>2,'carica '+top.toFixed(1)+' m/s per '+far.toFixed(1)+' m');
 // Un riparo leggero sulla traiettoria.
 const prop=world._props.find(p=>!p.destroyed&&p.maxHp<=P.RUSH.cover&&p.bounds.y1<.6&&['desk','bench','folders','urn'].includes(p.satire)&&world.canSpawnAt({x:(p.bounds.x1+p.bounds.x2)/2,y:0,z:p.bounds.z2+1.3}));
 if(prop){const b=prop.bounds;Object.assign(e.p,{x:(b.x1+b.x2)/2,y:b.y1<.2?b.y1:0,z:b.z2+1.3});e.rushTime=1;e.rushWind=0;e.rushX=0;e.rushZ=-1;
  for(let i=0;i<30&&!prop.destroyed;i++)step();assert(prop.destroyed,'il riparo '+prop.satire+' deve cedere')}
 ok('Guardia del corpo: carica a '+top.toFixed(1)+' m/s e sfonda '+(prop?.satire||'nulla'));
 const out={x:0,y:0,z:0},common=[0,1,2,3,4,5].map(i=>({id:i,p:{x:player.x,y:player.y,z:player.z+6},flank:[0,1,-1][i%3]}));
 const sides=common.map(c=>game._politics.aim(c,player,6,out)?Math.sign(out.x-player.x):0);
 assert(sides.includes(0)&&(sides.includes(1)||sides.includes(-1)),'accerchiamento '+sides);
 const boss={isBoss:true,hp:1,p:{x:player.x,y:player.y,z:player.z+7},radius:.6},guard={kind:'armored',guard:1,id:1,ward:boss,p:{x:player.x+3,y:player.y,z:player.z+7}};
 const w=game._politics.aim(guard,player,7,out);assert(w&&out.z<boss.p.z&&out.z>player.z,'il Portaborse sta tra il giocatore e il boss');
 ok('gruppo: accerchiamento laterale e scorta davanti a chi va protetto');
});

// ---- Carico in movimento, fuga a tempo
scenario(4,({world,player,game,step,find})=>{
 const c=world.convoy;assert(c&&c.length>20);const a={x:c.x,z:c.z};world.setConvoy(8);assert(Math.hypot(c.x-a.x,c.z-a.z)>1);
 assert(Math.abs(c.prop.bounds.x1+c.prop.bounds.x2-2*c.x)<.05,'il riparo segue il carico');
 assert(world.hitProp(c.prop.id,1e4).propBreaks.length);assert(c.prop.destroyed);
 ok('carico dei Sigilli: '+c.length.toFixed(0)+' m di corsa, distruttibile');
});

// ---- Copia sull'ospite: tipi, scudo, megafono, avidità, carico e rinforzi
scenario(9,({scene,world,player,partner,game,step,call,watch})=>{
 const guest=new T.Scene(),mirror=ArcWorld.create('office',guest,{level:9}),seen=[];
 const replica=UTReplica.create({level:9,scene:guest,world:mirror,player:{...partner},effect(type,d){seen.push({type,...d})}});
 watch.push((t,d)=>UTReplica.capture(game,t,d));
 let bytes=0;
 const send=()=>{const s=JSON.stringify(UTReplica.snapshot(game,world));bytes=Math.max(bytes,s.length);assert(replica.apply(JSON.parse(s)),'fotogramma rifiutato');replica.update(1/20)};
 try{
  assert(replica.prepareStage());
  const list=['spin','sentinel','armored','hound','brute',''].map((k,i)=>call(k,player.x-2.5+i,player.z+4));
  for(let i=0;i<12;i++){step(3);send()}
  const at=id=>replica._npcs.find(e=>e.id===id&&e.hp>0);
  const index=UTCombatEconomy.KIND_INDEX;
  for(const e of list){const q=at(e.id);if(e.hp<=0)continue;assert(q,'rinforzo '+e.id+' assente');assert.equal(q.kind,e.kind==='runner'?1:index[e.kind],e.kind);assert(Math.abs(q.scale-(P.TRAITS[e.kind]?.scale||1))<1e-6)}
  const [spin,clerk,,,,plain]=list;
  assert.equal(at(spin.id).shield,true);assert.equal(at(clerk.id).shield,!!clerk.shielded);
  assert(seen.some(e=>e.type==='banner'&&/Capocorrente/.test(e.text)));
  for(let i=0;i<30&&!seen.some(e=>e.type==='slogan');i++){step(6);send()}
  assert(seen.some(e=>e.type==='slogan'&&e.text));
  game._damage(spin,1,contact(spin,'head',player),'pistol');step();send();assert.equal(at(spin.id).shield,false);
  assert(seen.some(e=>e.type==='gadget'&&e.kind===5),'il megafono vola anche dall’ospite');
  const cash=world._props.find(p=>!p.destroyed&&UTSatire.RULES[p.satire]?.greed),b=cash.bounds;cash.locked=false; // In co-op è un caveau a due chiavi (tests/team.cjs).
  if(plain.hp>0){Object.assign(plain.p,{x:(b.x1+b.x2)/2,y:b.y1,z:(b.z1+b.z2)/2+1.6});plain.isRunner=false}
  world.hitProp(cash.id,999);let grab=0;
  for(let i=0;i<30;i++){step(3);send();const q=at(plain.id);if(q)grab=Math.max(grab,q.pose.grab)}
  assert(seen.some(e=>e.type==='greed'));if(plain.hp>0)assert(grab>=.6,'posa '+grab);
  for(const bad of [f=>f.a[0][18]=9,f=>f.a[0][18]=128,f=>f.m=-1,f=>f.v=4]){const f=JSON.parse(JSON.stringify(UTReplica.snapshot(game,world)));bad(f);assert(!replica.apply(f))}
  ok('ospite: cinque figure, scudo, megafono, slogan, avidità · al massimo '+bytes+' byte');
 }finally{replica.dispose?.();mirror.dispose()}
},{coop:true});
