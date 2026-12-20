/* Distribution and actual pursuit in the shipping world geometry. */
'use strict';
const assert=require('node:assert/strict');
global.window=globalThis;
global.THREE=require('../build_apk/assets/three.js');
// combat.js legge roster, dati degli attori e incontri boss al caricamento.
for(const name of ['roster','actor-data','boss-encounters'])require('../build_apk/assets/'+name+'.js');
require('../build_apk/assets/worlds.js');
require('../build_apk/assets/combat.js');
global.ArcActors={create(){
  return {root:new THREE.Group(),update(){},dispose(){}};
}};
const random=Math.random;
function seed(value){
  return ()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296};
}
const compass=(x,z)=>Math.round(Math.atan2(x,z)*4/Math.PI+8)%8;
const point=(p,h)=>new THREE.Vector3(p.x,p.y+h,p.z);
try {
  for(const kind of ['house','ship','office','empty']){
    const openingRooms=new Set(),origins=new Set(),firstThree=new Set(),approaches=new Set();
    let elevated=0,stairStarts=0,checks=0,offscreen=0;
    for(let i=1;i<=12;i++){
      Math.random=seed(i*1013);
      const scene=new THREE.Scene(),world=ArcWorld.create(kind,scene);
      const player={...world.spawn,yaw:(i%4)*Math.PI/2};
      const started=[],arrived=new Set();
      // Più ingressi condividono l'etichetta della stanza: l'ingresso è il sito
      // di world.spawnSites a cui appartiene il pad usato.
      const siteOf=p=>{
        const s=world.spawnSites(world.spawns).find(s=>s.pads.some(q=>Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)<.01));
        return s?s.anchor.x.toFixed(2)+','+s.anchor.y.toFixed(2)+','+s.anchor.z.toFixed(2):null;
      };
      const mode=i%2?'training':'arcade',level=i%2?1:9;
      const fight=ArcCombat.create({scene,world,player,mode,level,getPlayerBody:()=>[],effect(type,data){
        if(type!=='spawn')return;
        const p=data.at,dx=p.x-player.x,dz=p.z-player.z,d=Math.hypot(dx,dz);
        const visible=world.clearLine(point(player,1.35),point(p,1.12));
        const front=dx*Math.sin(player.yaw)+dz*Math.cos(player.yaw)>d*.25;
        assert.ok(world.canSpawnAt(p),'spawn in occupied or unsupported space');
        assert.ok(!visible||d>=(front?12:6.5),'visible spawn within safe radius in '+kind);
        assert.ok(Math.abs(p.y-player.y)>1.8||d>=3.4);
        const route=world.route(p,player);
        assert.ok(route.length,kind+' unreachable origin '+data.room);
        assert.ok(new THREE.Vector3(route.at(-1).x,route.at(-1).y,route.at(-1).z).distanceTo(point(player,0))<.01);
        checks++;offscreen+=Number(!visible);started.push({...data,site:siteOf(p)});origins.add(siteOf(p));
      }});
      if(mode==='training'){fight.addEnemies();fight.addEnemies()}
      try{
        for(let t=0;t<45*20;t++){
          world.update(.05,[player,...fight.actors()]);fight.update(.05);
          const actors=fight.actors();
          actors.forEach((p,index)=>{
            const dx=p.x-player.x,dz=p.z-player.z;
            if(arrived.has(index)||Math.abs(p.y-player.y)>.48||Math.hypot(dx,dz)>2.0)return;
            arrived.add(index);approaches.add(compass(dx,dz));
          });
          if(started.length>=6&&arrived.size>=2)break;
        }
        assert.ok(started.length>=6);
        const first=started.slice(0,3);
        assert.ok(first.every(s=>s.site),kind+' spawn outside the spawn sites');
        assert.equal(new Set(first.map(s=>s.site)).size,3);
        openingRooms.add(first[0].site);firstThree.add(first.map(s=>s.site).join('/'));
        if(kind!=='empty'){
          // Le mappe a settori attivano solo gli ingressi del settore corrente
          // (piano terra all'avvio): il gruppo «al piano di sopra» non esiste più.
          elevated+=Number(first.some(s=>s.floor>0));stairStarts+=Number(first.some(s=>s.landing));
          const sizes=new Map();
          for(const s of started.slice(0,6))sizes.set(s.site,(sizes.get(s.site)||0)+1);
          assert.ok([...sizes.values()].some(n=>n>=2),kind+' missing grouped entrances');
        }
        assert.ok(arrived.size>=2,kind+' arrivals '+arrived.size);
      }finally{fight.dispose();world.dispose()}
    }
    // entryDraw è seminato dal livello (stesso calendario per host e ospite):
    // Math.random non cambia più l'apertura, solo modalità, livello e sguardo.
    assert.ok(firstThree.size>=2,kind+' repeats same opening');
    assert.ok(approaches.size>=2,kind+' arrived from one bearing');
    if(kind!=='empty')assert.ok(offscreen>0);
    console.log(JSON.stringify({kind,seeds:12,origins:origins.size,openingRooms:openingRooms.size,openings:firstThree.size,
      arrivalSectors:approaches.size,elevated,stairOpenings:stairStarts,routeAndSafetyChecks:checks}));
  }
} finally {Math.random=random}
