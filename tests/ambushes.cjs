/* Real maps, skeletons and ragdolls. Skip only texture loading and canvas painting. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
global.THREE=require('../build_apk/assets/three.js');
THREE.TextureLoader.prototype.load=()=>new THREE.Texture();
for(const name of ['roster','actor-data','worlds','damage-look','enemy-rigs','actors','ragdoll','boss-encounters','combat'])
  require('../build_apk/assets/'+name+'.js');
const createActor=ArcActors.create;
ArcActors.create=(...args)=>{
  // Real buzz cuts bake a texture to a canvas. Keep worlds in their headless mode.
  global.document={createElement:()=>({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
  })})};
  try{return createActor(...args)}finally{delete global.document}
};

function fixture(kind,level,ambushSeed,mode='arcade'){
  const scene=new THREE.Scene(),world=ArcWorld.create(kind,scene);
  const player={...world.spawn},events=[];
  const game=ArcCombat.create({scene,world,player,mode,level,ambushSeed,
    effect(type,data){if(['ambush','spawn','bossEnter','taunt','eliteMutation'].includes(type))events.push({type,data})}
  });
  assert(game.prepareStage());
  const tick=(n=1)=>{
    for(let i=0;i<n;i++){
      world.update(1/60,[player,...game.actors()]);
      game.update(1/60);
    }
  };
  const dispose=()=>{game.dispose();world.dispose()};
  return {game,player,world,events,tick,dispose};
}

const maps=['house','ship','office'];
const counters=game=>{
  const {kills,total,remaining,alive,akKills,wave}=game.state();
  return {kills,total,remaining,alive,akKills,wave};
};
const contact=e=>({
  at:new THREE.Vector3(e.p.x,e.p.y+1,e.p.z),
  normal:new THREE.Vector3(0,0,-1),direction:new THREE.Vector3(0,0,1),zone:'torso'
});
function removeEnemy(game,e){
  game._damage(e,e.hp,contact(e),'pistol');
  assert.equal(e.hp,0);
}

function checkLayout({game,world}){
  const props=game._propsList,{count,ambush,woken}=game._props();
  assert.equal(count,8,world.kind);
  assert.equal(ambush*2,count);
  assert.equal(woken,0);
  assert.equal(game._ragdolls().sleeping,count);
  assert.equal(game._ragdolls().nan,0);
  const sectors=new Set();
  for(const p of props){
    assert(world.canSpawnAt(p.place),'missing clear ground to rise on');
    assert.equal(p.hp,0);
    assert(!p.ambush||!p.model.damageLook.missing('head'));
    sectors.add(world.sectorAt(p.place));
  }
  assert.deepEqual([...sectors].sort(),world.lift?['A','B','C']:['A','B']);
  for(const key of sectors){
    const group=props.filter(e=>world.sectorAt(e.place)===key);
    assert.equal(group.filter(e=>e.ambush).length*2,group.length,world.kind+' sector '+key);
  }
  return props.map(e=>[e.place.x,e.place.y,e.place.z,!!e.pinned,!!e.ambush]);
}

// Preloading leaves exactly half dormant even across different floors and sectors.
let first;
for(let level=1;level<=9;level++){
  const f=fixture(maps[Math.floor((level-1)/3)],level,42);
  try{
    const layout=checkLayout(f);
    if(level===1)first=layout;
    assert.equal(f.game.state().total,ArcCombat.levels[level-1]);
    f.tick();
    assert.equal(f.game._props().woken,0,'wake on level start');
  }finally{f.dispose()}
}
for(const seed of [42,73]){
  const f=fixture('house',1,seed);
  try{
    const layout=checkLayout(f);
    if(seed===42)assert.deepEqual(layout,first);
    else assert.notDeepEqual(layout,first);
    const {game,world}=f;
    const target=game._propsList.find(e=>e.ambush&&world.sectorAt(e.place)==='A');
    assert(target);
    const before=counters(game);
    game._hitCorpse(target,1,contact(target),'pistol');
    assert(target.isExtra&&target.hp>0);
    assert(f.events.some(e=>e.type==='ambush'&&e.data.shot));
    removeEnemy(game,target);
    assert.deepEqual(counters(game),before);
  }finally{f.dispose()}
}

// Training has no scheduled spawns. Visit every body and use the real proximity trigger.
const kindsOfWake=new Set();
for(const kind of [...maps,'empty']){
  const f=fixture(kind,1,55,'training');
  const {game,player,world,events,tick}=f;
  try{
    checkLayout(f);
    const start=counters(game),bodies=game._propsList.slice();
    const sleepers=bodies.filter(e=>e.ambush),dead=bodies.filter(e=>!e.ambush);
    for(const e of sleepers)kindsOfWake.add(e.pinned?'wall':'floor');
    const first=sleepers[0];
    Object.assign(player,first.place,{y:first.place.y+world.storeyHeight});
    tick(2);
    assert(first.ambush,'different storey');
    const clear=world.clearLine;
    world.clearLine=()=>false;
    Object.assign(player,first.place);
    tick(2);
    assert(first.ambush,'blocked sight line');
    world.clearLine=clear;
    player.invulnerable=true;
    for(const e of bodies){
      const slept=e.ambush,wall=!!e.pinned;
      Object.assign(player,e.place);
      tick(4);
      if(slept){
        assert(game._npcs.includes(e)&&e.rising>0,'no rise on approach in '+kind);
        assert.equal(e.riseDuration,wall ? .36 : .45);
        assert(!e.rag&&!e.rebars&&!e.pinned&&!e.model.ragdollActive);
      }
    }
    tick(34);
    assert.equal(game._props().woken,sleepers.length);
    assert.equal(events.filter(x=>x.type==='ambush'&&!x.data.shot).length,sleepers.length);
    assert.deepEqual(counters(game),start);
    for(const e of dead)assert(game._propsList.includes(e)&&e.hp===0);
    for(const e of sleepers){
      assert(e.isExtra&&e.hp>0&&!e.rising);
      assert(!e.elite&&!e.isElite);
      assert(e.model.root.visible);
      removeEnemy(game,e);
    }
    tick(65);
    assert.deepEqual(counters(game),start);
    assert.equal(game._props().count,dead.length);
    assert(!events.some(x=>x.type==='taunt'));
  }finally{f.dispose()}
}
assert.deepEqual([...kindsOfWake].sort(),['floor','wall']);

// A surviving extra must not block a wave, gate or boss.
{
  const f=fixture('house',1,42);
  const {world,player,game,tick,events}=f;
  try{
    const sleeper=game._propsList.find(e=>e.ambush&&world.sectorAt(e.place)==='A');
    assert(sleeper);
    player.invulnerable=true;
    Object.assign(player,sleeper.place);
    tick(4);
    assert(sleeper.isExtra&&sleeper.rising>0);
    Object.assign(player,world.spawn);
    tick(170);
    assert.equal(game.state().alive,3,'extra occupied a scheduled slot');
    let crossed=false;
    for(let i=0;i<1200&&!game.state().bossHp;i++){
      tick();
      for(const e of game._npcs)if(e.hp>0&&!e.isExtra&&!e.isBoss)removeEnemy(game,e);
      if(!crossed&&world.sectorGate.open){
        assert.equal(game.state().kills,6);
        Object.assign(player,world.sectorGate.targets[0]);
        crossed=true;
      }
    }
    assert(crossed&&sleeper.hp>0);
    assert(game.liveBoss?.isBoss);
    assert.equal(game.state().bossName,'Il Collettore di Mazzette');
    assert.equal(game.state().kills,12);
    assert(!events.some(e=>e.type==='spawn'&&e.data.elite),'no elite on first Villa stage');
    assert.equal(events.filter(e=>e.type==='spawn').length,12);
    assert.equal(events.filter(e=>e.type==='bossEnter').length,1);
    assert.equal(game.state().wave,2);
    assert.deepEqual(events.filter(e=>e.type==='taunt').map(e=>e.data.kills),[3,6,9,12]);
  }finally{f.dispose()}
}

// The tenth scheduled actor stays rooted, keeps its face and can still be killed.
for(const interrupted of [false,true]){
  const {game,player,tick,events,dispose}=fixture('empty',2,918,'training');
  try{
    player.invulnerable=true;
    for(let i=0;i<4;i++)assert(game.addEnemies());
    let z;
    for(let i=0;i<900&&!z;i++){
      tick();
      for(const e of game._npcs)if(e.hp>0&&!e.isExtra){
        if(e.id===9)z=e;
        else {assert(!e.elite);removeEnemy(game,e)}
      }
    }
    assert(z&&z.elite&&!z.isElite&&z.mutation===0);
    const origin={...z.p},normalHP=z.hp,normalDamage=z.meleeDamage;
    const get=name=>z.model.root.getObjectByName(name);
    const normalFace=get('body').material[1],foot=get('footR').getWorldPosition(new THREE.Vector3());
    const parts=['elite-deltoid','elite-forearm','elite-spines','elite-claws'].map(get);
    assert(parts.every(g=>!g.visible));
    player.yaw=Math.atan2(origin.x-player.x,origin.z-player.z);
    const near=(a,b)=>Math.abs(a-b)<1e-5;
    let frames=0;
    for(let i=0;i<210&&!z.isElite;i++){
      tick();
      assert.deepEqual(z.p,origin);
      assert(get('footR').getWorldPosition(new THREE.Vector3()).distanceTo(foot)<.001);
      assert.equal(get('body').material[1],normalFace);
      if(z.mutation===0)continue;
      frames++;
      if(frames===25){
        assert(parts[0].visible&&!parts[1].visible&&!parts[3].visible);
        if(interrupted){
          removeEnemy(game,z);
          tick(110);
          assert.equal(z.hp,0);
          assert(!z.isElite&&z.mutation<1);
          break;
        }
        game._damage(z,7,contact(z),'pistol');
      }
    }
    assert.equal(events.filter(x=>x.type==='eliteMutation').length,1);
    if(interrupted)continue;
    assert(z.isElite&&z.mutation===1&&parts.every(g=>g.visible));
    assert(Math.abs(frames-81)<=1);
    assert(near(z.maxHp,normalHP*2.8)&&near(z.hp,z.maxHp-7));
    assert(near(z.meleeDamage,normalDamage*1.3));
    tick(25);
    assert(Math.hypot(z.p.x-origin.x,z.p.z-origin.z)>.1,'no pursuit after change');
    game.endTrainingEnemies();
    assert(parts.every(g=>!g.visible),'elite graphics leaked into the next wave');
  }finally{dispose()}
}
console.log('OK · 9 levels, 4 training maps, 50% sleepers, rises, quotas, waves, boss entry, elite mutation and interruption');
