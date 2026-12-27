/* Exercise all four shipped worlds. Skip only canvas painting and GPU uploads.
 * Jump to each objective to isolate wave progression, floor changes and exits. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
for(const name of ['stages','satire-props','paper-fx','roster','actor-data','worlds','parliament','damage-look','enemy-rigs','actors','ragdoll','boss-encounters','combat'])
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
  // Il Burocrate è protetto finché la timbratrice collegata è intera.
  if(e.shielded)return e.sealId&&game._world.hitProp(e.sealId,999);
  contact.at.set(e.p.x,e.p.y+1,e.p.z);
  game._damage(e,e.maxHp,contact,'pistol');
}
// I boss cambiano atto a due soglie: un colpo non può saltarne una.
function fell(game,e){for(let i=0;i<3&&e.hp>0;i++){for(const q of game._world._props)if(q.satire==='terminal'&&!q.destroyed)game._world.hitProp(q.id,999);game._world.update?.(1/60,[]);e.encounter.update(1/60,{...e.p,z:e.p.z+6,hp:100});hit(game,e)}}
const totals=[14,22,26,31,34,36,38,41,43,46,48,50,54];
const elites=[2,3,5,6,8,9,11,12];
const gear=['mp5','m870','python','scar','barrett','m249','uzi','sawn','crossbow','flamer','minigun'];
function exercise(level,mode){
  const coop=mode==='coop',duel=level===13;
  const number=coop?totals[level-1]:ArcCombat.levels[level-1];
  const kind=level<=3?'house':level<=6?'ship':level<=9?'office':'parliament';
  const scene=new T.Scene(),world=ArcWorld.create(kind,scene,{level});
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
      const ids=['pistol',...gear.slice(0,Math.floor(level*.85))];
      assert.deepEqual(game.partnerState().weapons,ids);assert.deepEqual(game.state().weapons,ids);
      for(const id of ids){assert(game.equipPartner(id));assert.equal(game.mateWeapon,id);assert.equal(game.weapon,'pistol')}
      assert(game.equipPartner('pistol'));
    }
    // Every level is a journey: missions, then the gate of the next sector.
    const {share,gates:names}=world.journey;
    let gates=0;
    for(let i=0;i<3000&&!game.liveBoss;i++){
      step();
      for(const e of game._npcs)if(e.hp>0&&!e.isBoss&&!e.isExtra)hit(game,e);
      const s=game.state();
      if(s.tasking){assert(s.destination&&s.objective);const q=s.destination;for(const p of people)Object.assign(p,{x:q.x,y:q.y,z:q.z})}
      if(s.crossing){
        assert.equal(world.gatesOpen,gates+1);
        assert(s.kills<=Math.ceil(number*share[gates]-1e-9));
        assert(world.tasks[gates].every(q=>q.done));
        assert.equal(s.objective,'Vai: '+names[gates]);
        for(const p of people)Object.assign(p,{x:s.destination.x,y:s.destination.y,z:s.destination.z});
        gates++;step();
      }
    }
    assert.equal(gates,share.length-1);
    assert.equal(waves.length,number,mode+' '+level+' '+JSON.stringify(game.state()));
    assert.equal(game.state().kills,number);assert(game.state().akUnlocked);
    for(let i=0;i<number;i++)assert.equal(waves[i],elites.includes(level)&&(i+1)%10===0);
    const base=34*(duel?116:60+(level-1)*6);
    const hp=coop?Math.round(base*1.2):base;
    assert.deepEqual(bosses,duel?[hp,hp]:[hp]);
    step(24);
    const a=game.liveBoss,b=game.liveRival;
    assert(!a.falling);
    if(duel){assert(b&&!b.falling);fell(game,b);step();assert.equal(game.liveBoss,a);assert(!game.liveRival)}
    if(level!==6)fell(game,a);
    else{
      hit(game,a);
      assert.equal(a.phase,2);assert.equal(a.hp,hp/2);assert.equal(a.maxHp,hp);
      assert.equal(game.state().bossPhase,2);fell(game,a);
    }
    step(18);
    {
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
