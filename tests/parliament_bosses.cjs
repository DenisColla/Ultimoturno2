/* Advance actual waves with real actor rigs. The flat fixture isolates both kill
 * orders and a rejected landing. --maps runs all four shipped parliament maps. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
const T=global.THREE=require('../build_apk/assets/three.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
const useMaps=process.argv.includes('--maps');
if(useMaps){
  require('../build_apk/assets/parliament.js');
  require('../build_apk/assets/ragdoll.js');
}
for(const name of ['roster','actor-data','worlds','damage-look','enemy-rigs','actors','boss-encounters','combat'])
  require('../build_apk/assets/'+name+'.js');
const actorFactory=ArcActors.create;
ArcActors.create=(...args)=>{
  global.document={createElement:()=>({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}
  })})};
  try{return actorFactory(...args)}finally{delete global.document}
};

function flatWorld(rejectFirst){
  const spawns=Array.from({length:16},(_,i)=>({x:16*Math.sin(i),y:0,z:16*Math.cos(i)}));
  return {
    kind:'parliament',spawns,spawn:{x:0,y:0,z:0,yaw:0},exit:{x:0,y:0,z:14},storeys:1,storeyHeight:9,
    foodSites:[spawns,[]],canSpawnAt:()=>true,sectorAt:()=>'A',support:()=>0,move:p=>({...p}),
    route:(_,b)=>[b],clearLine:()=>true,cameraCast:()=>1,
    planBossDrop(a,r,h,avoid){
      if(avoid&&rejectFirst){rejectFirst=false;this.retry=true;return null}
      return {x:avoid?5:-5,z:7,y:0,targetY:0,targetFloor:0,roofTopY:8};
    }
  };
}
const labels=['Il Cancelliere','La Guardia dei Sigilli','Il Maresciallo','Idramo'];
const contact={at:new T.Vector3(),normal:new T.Vector3(0,0,-1),direction:new T.Vector3(0,0,1),zone:'torso'};
function hit(game,e,power=e.kind==="armored"?e.maxHp*3:e.hp){
  if(e.shielded)return e.sealId&&game._world.hitProp(e.sealId,999);
  contact.at.set(e.p.x,e.p.y+1,e.p.z);
  game._damage(e,power,contact,'pistol');
}
function scenario(level,rivalFirst){
  const scene=new T.Scene(),final=level===13;
  const world=useMaps?ArcWorld.create('parliament',scene,{stage:level-9}):flatWorld(final&&!rivalFirst);
  const player={...world.spawn,yaw:0},events=[],results=[];
  let frame=0;
  const game=ArcCombat.create({scene,world,player,mode:'arcade',level,ambushSeed:18,
    effect(type,data){
      if(type.startsWith('boss')||type==='exit'||type==='spawn'||type==='banner')events.push({type,data,frame});
    },
    onFinish(won,s){results.push({won,level:s.level,kills:s.kills})}});
  const find=name=>events.filter(e=>e.type===name);
  function step(n=1){
    for(let i=0;i<n;i++){
      frame++;
      world.update?.(1/60,[player,...game.actors()]);
      game.update(1/60);
    }
  }
  try{
    assert.equal(world.kind,'parliament');
    world.prepareRoutes?.();
    assert(game.prepareStage());
    if(useMaps){
      const {count,ambush,woken}=game._props();
      assert.equal(count,8);assert.equal(ambush,4);assert.equal(woken,0);
    }
    const total=ArcCombat.levels[level-1];
    player.invulnerable=true;
    assert.equal(game.state().total,total);
    assert.equal(game.state().sectorHalf,null);
    assert.equal(game.liveBoss,null);
    assert.equal(game.liveRival,null);
    assert.equal(game.state().hpPacks,10);
    for(let i=0;i<6400&&!game.liveBoss;i++){
      step();
      for(const e of game._npcs)if(e.hp>0&&!e.isBoss&&!e.isExtra)hit(game,e);
      if(world.retry&&!game.liveBoss)assert.equal(find('bossEnter').length,0);
    }
    const entrants=find('bossEnter'),state=game.state();
    assert.equal(find('spawn').length,total);
    assert.equal(state.kills,total);
    assert.equal(state.wave,4);assert(!state.crossing&&!state.exitRequired);
    assert.equal(entrants.length,final?2:1);
    assert.equal(state.remaining,entrants.length);
    assert.equal(state.bossName,labels[level-10]);
    assert(state.bossFalling);
    assert.equal(game.liveBoss.model.root.name,state.bossName);
    assert.equal(state.bossHp,(final?116:60+(level-1)*6)*34);
    if(final){
      assert.equal(entrants[0].frame,entrants[1].frame);
      assert.equal(state.rivalName,'Saliveriscia');
      assert(state.rivalFalling);
      assert.equal(state.rivalHp,state.bossHp);
      assert.notEqual(game.liveBoss.id,game.liveRival.id);
      assert(game.liveBoss.target.distanceTo(game.liveRival.target)>=4);
      if(!useMaps&&!rivalFirst)assert(world.retry);
      for(const b of [game.liveBoss,game.liveRival]){
        assert(b.model.root.getObjectByName('diadem-'+b.recipe.id));
        hit(game,b,1);assert.equal(b.hp,b.maxHp,'damage during arrival');
      }
    }
    step(3*60);assert(!game.state().bossFalling);
    assert.equal(find('bossLand').length,entrants.length);
    assert.equal(find('bossSpeech')[0].data.voiceId,game.liveBoss.recipe.voiceId);
    if(final){
      step(10*60);
      const voices=find('bossSpeech');
      assert(voices.length>=3);
      for(let i=1;i<voices.length;i++){
        assert.notEqual(voices[i].data.actor,voices[i-1].data.actor);
        assert(voices[i].frame-voices[i-1].frame>=290);
      }
      const patterns=find('bossCast').map(e=>[e.data.bossId,e.data.attack]);
      assert(patterns.some(([id,name])=>id===state.bossId&&name==='barrage'));
      assert(patterns.some(([id,name])=>id===state.rivalId&&name==='dash'));
      const first=rivalFirst?game.liveRival:game.liveBoss,second=rivalFirst?game.liveBoss:game.liveRival;
      // A cinematic delays the first death. Neither its onset nor its
      // resolution may count as defeating both combatants.
      hit(game,first,first.hp-1);
      game._setOverdrive(.001);step(2);game.equip('pistol');
      const torso=first.model.contactBody().find(c=>c.zone==='torso');
      const origin=new T.Vector3(player.x,player.y+1.23,player.z);
      const direction=new T.Vector3().lerpVectors(torso.a,torso.b,.5).sub(origin).normalize();
      assert(game.fire(origin,direction));assert(game.bulletCam.active);
      assert.equal(game.bulletCam.targetId,first.id);assert.equal(first.hp,1);
      step(100);assert(!game.bulletCam.active);player.invulnerable=true;
      assert.equal(first.hp,0);
      assert.equal(game.liveBoss,second);assert.equal(game.liveRival,null);
      assert.equal(game.state().bossName,second.recipe.displayName);
      assert.equal(game.state().rivalHp,0);
      assert.equal(game.state().remaining,1);
      assert.equal(find('bossSilence').at(-1).data.actor,first.model);
      assert(find('banner').some(e=>e.data.text.includes(second.recipe.displayName)));
      step(90);assert.equal(results.length,0);assert(!game.state().exitRequired);
      assert.equal(find('exit').length,0);
    }
    for(const {data:{voiceId,line}} of find('bossSpeech')){
      assert(UTRoster.speechSeconds['audio-boss/'+voiceId+'_'+line+'.ogg']>0);
    }
    hit(game,game.liveBoss);step(90);
    assert.equal(game.liveBoss,null);assert.equal(game.liveRival,null);
    if(final){
      assert(game.state().exitRequired);assert.equal(find('exit').length,1);assert.equal(results.length,0);
      Object.assign(player,world.exit);step(5);
    }
    assert.deepEqual(results,[{won:true,level,kills:total}]);
    console.log('OK · level',level,'enemies',total,'bosses',entrants.length,final?(rivalFirst?'rival first':'primary first'):'');
  }finally{
    game.dispose();assert(!scene.getObjectByName('Arcade'));world.dispose?.();
  }
}
for(const level of [10,11,12,13])scenario(level,false);
scenario(13,true);
