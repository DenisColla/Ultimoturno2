/* Exercise all four shipped worlds. Skip only canvas painting and GPU uploads.
 * Jump to each objective to isolate wave progression, floor changes and exits. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['roster','actor-data','worlds','parliament','damage-look','enemy-rigs','actors','ragdoll','boss-encounters','combat'])
  require('../build_apk/assets/'+name+'.js');
const actorFactory=ArcActors.create;
ArcActors.create=(...args)=>{
  global.document={createElement:()=>({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
  })})};
  try{return actorFactory(...args)}finally{delete global.document}
};
const contact={at:new T.Vector3(),normal:new T.Vector3(0,0,-1),direction:new T.Vector3(0,0,1),zone:'torso'};
function hit(game,e){
  contact.at.set(e.p.x,e.p.y+1,e.p.z);
  game._damage(e,e.maxHp,contact,'pistol');
}
const totals=[12,24,36,42,48,54,60,66,72,78,84,90,96];
const elites=[2,3,5,6,8,9,11,12];
const gear=['mp5','m870','python','scar','barrett','m249'];
function exercise(level,mode){
  const coop=mode==='coop',duel=level===13,final=[3,6,9,13].includes(level);
  const number=coop?totals[level-1]:ArcCombat.levels[level-1];
  const kind=level<=3?'house':level<=6?'ship':level<=9?'office':'parliament';
  const scene=new T.Scene(),world=ArcWorld.create(kind,scene,{stage:level-9});
  const player={...world.spawn,vy:0},partner=coop?{...player,x:player.x+.7}:null;
  const results=[],waves=[],bosses=[];
  const game=ArcCombat.create({scene,world,player,partner,mode,level,ambushSeed:18,
    effect(type,data){
      if(type==='spawn')waves.push(data.elite);
      if(type==='bossEnter')bosses.push(data.maxHp);
    },onFinish(won,s){results.push([won,s.level,s.kills])}});
  const people=partner?[player,partner]:[player];
  function step(n=1){
    for(let i=0;i<n;i++){
      world.update(.1,[...people,...game.actors()]);
      game.update(.1);
    }
  }
  try{
    world.prepareRoutes?.();assert(game.prepareStage());
    for(const p of people)p.invulnerable=true;
    assert.equal(game.total,number);
    assert.equal(game.level,level);
    assert.equal(ArcCombat.coopQuota(level),totals[level-1]);
    assert.equal(ArcCombat.hasElite(level),elites.includes(level));
    assert(!game.state().akUnlocked);
    if(coop){
      const ids=['pistol',...gear.slice(0,Math.floor(level/2))];
      assert.deepEqual(game.partnerState().weapons,ids);assert.deepEqual(game.state().weapons,ids);
      for(const id of ids){assert(game.equipPartner(id));assert.equal(game.mateWeapon,id);assert.equal(game.weapon,'pistol')}
      assert(game.equipPartner('pistol'));
    }
    const {lift,sectorGate}=world;
    let gates=0;
    for(let i=0;i<2000&&!game.liveBoss;i++){
      step();
      for(const e of game._npcs)if(e.hp>0&&!e.isBoss&&!e.isExtra)hit(game,e);
      if(lift&&lift.phase==='open'&&!lift.riding){
        const {call,entry}=lift.stops[lift.floor];
        if(lift.floor<lift.top){
          assert(game.state().crossing);
          if(coop){
            Object.assign(partner,entry);step(3);
            assert(game.partnerState().waitingMate);assert(!lift.riding);
            assert.equal(game.state().kills,Math.ceil(number*(gates+1)*33/100));
          }
          Object.assign(player,entry);step();
          assert(lift.riding);gates++;
          if(coop){
            assert.equal(game.movePlayer(.1,{y:1},0).vz,0);
            assert.equal(game.movePartner(.1,{y:1},0).vz,0);
            player.invulnerable=partner.invulnerable=true;
          }
        }else for(const p of people)Object.assign(p,call);
      }else if(!lift&&kind!=='parliament'&&!gates&&sectorGate.open){
        assert.equal(game.state().kills,Math.ceil(number/2));assert(game.state().crossing);
        for(const p of people)Object.assign(p,sectorGate.targets[0]);
        gates++;
      }
    }
    assert.equal(gates,lift?2:kind==='parliament'?0:1);
    assert.equal(waves.length,number,mode+' '+level+' '+JSON.stringify(game.state()));
    assert.equal(game.state().kills,number);assert(game.state().akUnlocked);
    for(let i=0;i<number;i++)assert.equal(waves[i],elites.includes(level)&&(i+1)%10===0);
    const base=34*(duel?125:level>=10?85+10*(level-10):final?110:65);
    const hp=coop?base*1.2:base;
    assert.deepEqual(bosses,duel?[hp,hp]:[hp]);
    step(24);
    const a=game.liveBoss,b=game.liveRival;
    assert(!a.falling);
    if(duel){assert(b&&!b.falling);hit(game,b);step();assert.equal(game.liveBoss,a);assert(!game.liveRival)}
    hit(game,a);
    if(level===6){
      assert.equal(a.phase,2);assert.equal(a.hp,hp/2);assert.equal(a.maxHp,hp);
      assert.equal(game.state().bossPhase,2);hit(game,a);
    }
    step(18);
    if(final){
      assert.equal(results.length,0);assert(game.state().exitRequired);
      if(coop){
        Object.assign(partner,world.exit);step(4);
        assert.equal(results.length,0);assert(game.partnerState().waitingMate);assert(!game.state().waitingMate);
        assert.match(game.partnerState().objective,/compagno/);
      }
      Object.assign(player,world.exit);step(2);
    }
    assert.deepEqual(results,[[true,level,number]]);
    console.log('OK',mode,level,kind,number,'regulars,',waves.filter(Boolean).length,'elites,',bosses.join(' + '),'boss HP');
  }finally{game.dispose();world.dispose()}
}
for(let level=1;level<=13;level++){
  exercise(level,'coop');
  if(process.argv.includes('--solo'))exercise(level,'arcade');
}
