/* Nuove armi, officina e proiettili speciali: Mini Uzi, doppietta, balestra,
 * lanciafiamme e minigun in combat.js; livelli di danno, cadenza e ricarica
 * (upgrades.js); 40 secondi di colpi perforanti o esplosivi (powerups.js). */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
const saved=new Map();
global.localStorage={getItem:k=>saved.get(k)??null,setItem(k,v){saved.set(k,String(v))},removeItem(k){saved.delete(k)}};
for(const name of ['roster','actor-data','boss-encounters','combat','upgrades','powerups'])require('../build_apk/assets/'+name+'.js');
const U=window.UTUpgrades,PW=window.UTPowerUps,vec=(x,y,z)=>new T.Vector3(x,y,z),dt=1/60;
global.ArcActors={create(){
  const root=new T.Group(),a=vec(0,0,0),body=[{zone:'torso',a,b:a,r:.25}];
  return {root,update(_,p){root.position.copy(p);a.set(p.x,p.y+1,p.z)},dispose(){},contactBody:()=>body};
}};
const NEW=['uzi','sawn','crossbow','flamer','minigun'];
assert.deepEqual(ArcCombat.order.filter(id=>NEW.includes(id)),NEW);
function fixture(){
  ArcEconomy.addPoints(5e7);
  const player={x:0,y:0,z:0,yaw:0,vx:0,vz:0,hero:'edo'},events=[];
  const world={kind:'house',spawn:{x:0,y:0,z:0,yaw:0},foodSites:[],canSpawnAt:()=>true,
    spawns:[{x:0,y:0,z:4}],sectorAt:()=>'A',support:()=>0,move:p=>({...p}),route:(_,b)=>[{...b}],clearLine:()=>true};
  const game=ArcCombat.create({scene:new T.Scene(),player,world,mode:'training',level:1,effect:(type,data)=>events.push([type,data])});
  assert(game.prepareStage());const tick=n=>{for(let i=0;i<n;i++){player.hp=100;game.update(dt)}};
  assert(game.addEnemies());tick(40);
  for(const e of game._npcs){e.hp=e.maxHp=5000;e.zones={}}
  return {game,player,events,tick,npc:game._npcs[0]};
}
const reach=(f,z)=>{f.npc.p.x=0;f.npc.p.y=0;f.npc.p.z=z;f.npc.model.root.position.copy(f.npc.p);f.npc.model.update(0,f.npc.p)};
const shoot=f=>f.game.fire(vec(0,1,0),vec(0,0,1));

// ---- 1. Ogni arma nuova si compra, si impugna e colpisce.
for(const id of NEW){
  const f=fixture();
  f.game.buy(id);f.game.equip(id);f.tick(60);assert.equal(f.game.state().weapon,id,id);
  reach(f,3);const hp=f.npc.hp;assert(shoot(f)!==false,id);
  assert(f.npc.hp<hp,id+' non colpisce');
  if(id==='flamer'){
    assert(f.npc.burning>0);const after=f.npc.hp;f.tick(60);assert(f.npc.hp<after,'chi prende fuoco continua a bruciare');
    f.tick(200);assert(!(f.npc.burning>0));
    reach(f,9);const far=f.npc.hp;shoot(f);assert.equal(f.npc.hp,far,'la fiamma arriva a poco più di sei metri');
  }
  f.game.dispose();
}

// ---- 2. Officina: prezzi crescenti, tre livelli, effetto su danno, cadenza e ricarica.
{
  saved.delete(U.ARMS_KEY);U.refreshArms();ArcEconomy.addPoints(1e8);
  assert.equal(U.armStats('ak'),null);
  let last=0;
  for(let l=1;l<=3;l++){const c=U.armCost('ak','dmg');assert(c>last);last=c;const before=ArcEconomy.points;assert(U.buyArm('ak','dmg').ok);assert.equal(ArcEconomy.points,before-c)}
  assert.equal(U.armCost('ak','dmg'),null);assert(!U.buyArm('ak','dmg').ok);assert(!U.buyArm('sword','dmg').ok);
  assert(Math.abs(U.armStats('ak').dmg-1.3)<1e-9);assert.equal(U.armStats('ak').rate,1);
  assert(U.buyArm('pistol','reload').ok);assert(U.buyArm('pistol','dmg').ok);
  const f=fixture(),contact={at:vec(0,1,4),normal:vec(0,0,-1),direction:vec(0,0,1),zone:'torso'};
  const hp=f.npc.hp;f.game._damage(f.npc,10,contact,'pistol');assert(Math.abs(hp-f.npc.hp-11)<1e-6);
  shoot(f);f.events.length=0;f.game.reload();
  const r=f.events.find(e=>e[0]==='reload');assert(r);assert(Math.abs(r[1].duration-1.05*.88)<.02);
  f.game.dispose();
  const kept=saved.get(U.ARMS_KEY);U.refreshArms();assert.equal(U.armLevels('ak').dmg,3);
  saved.set(U.ARMS_KEY,'{"ak":[9,-1,"x"],"m249":7}');U.refreshArms();assert.deepEqual(U.armLevels('ak'),{dmg:3,rate:0,reload:0});assert.equal(U.armStats('m249'),null);
  saved.set(U.ARMS_KEY,kept);ArcEconomy.reset();assert.equal(U.armStats('ak'),null);
}

// ---- 3. Colpi speciali: 40 secondi esatti, perforanti attraverso più corpi.
{
  const state=PW.createState();assert(PW.give(state,'pierce',false,40)>=0);assert(PW.piercing(state));assert.equal(state.left[PW.PIERCE],40);
  assert(PW.give(state,'boom',false,40)>=0);assert.equal(state.left[PW.BOOM],40);assert(PW.mask(state)<2048);
  assert.equal(PW.catalog[PW.PIERCE].weight,0,'in città non si estrae');
}
console.log('arms ok');
