/* Dati e regole senza partita in corso: armi, danni per livello, portafoglio in Lek, negozio,
 * cibo e munizioni a terra, record del mondo aperto. Si carica prima degli altri moduli combat-*. */
(function(host){
'use strict';
  const MAX_PROPS=8, AMBUSH_RANGE=3.4, RISE=.45, WALL_RISE=.36, MUTATION=1.35;
  const levels = [12, 18, 22, 26, 28, 30, 32, 34, 36, 38, 40, 42, 45];
  const coopQuota=level=>Math.round(levels[level-1]*1.2);
  const hasElite=level=>[2,3,5,6,8,9,11,12].includes(level);
  function seeded(seed){let x=(Math.abs(Math.floor(seed))%2147483646)+1;return ()=>{x=x*16807%2147483647;return (x-1)/2147483646}}
  const rounded=n=>Math.round(n*100)/100;
  const pickupSeed=(world,level,training=false)=>level*29389+(training?401:0)+String(world.kind||'').length*213+19*(world.rooms?.length||1);
  const MAX_BOSSES=2,MAX_DROPS=coopQuota(levels.length)+MAX_BOSSES+MAX_PROPS/2;
  // Stable numeric kind for replication (same order as UTOpenWaves.KINDS).
  const KIND_INDEX={normal:0,runner:1,elite:2,armored:3,hound:4,brute:5,sentinel:6,boss:7,spin:8};
  // Open-world save: turno.openworld = {best:{wave,kills,seconds}, clears}.
  function openRecord(){
    try{
      const r=JSON.parse(localStorage.getItem('turno.openworld')||'null'),b=r?.best;
      const n=v=>Number.isFinite(+v)&&+v>=0?Math.floor(+v):0;
      return {best:b?{wave:Math.min(6,n(b.wave)),kills:n(b.kills),seconds:n(b.seconds)}:null,clears:n(r?.clears)};
    }catch(e){return {best:null,clears:0}}
  }
  function saveOpenRecord(won,wave,kills,seconds){
    const r=openRecord(),b=r.best;
    // A higher wave wins; then more kills; a clear also prefers the faster time.
    const better=!b||wave>b.wave||wave===b.wave&&(kills>b.kills||won&&kills===b.kills&&seconds<b.seconds);
    if(better)r.best={wave,kills,seconds};
    if(won)r.clears++;
    try{localStorage.setItem('turno.openworld',JSON.stringify(r))}catch(e){}
    return r;
  }
  // Base guns keep an endless reserve. Purchased guns (price>0) carry a finite
  // reserve; pen = how many zombies one round can pass through and still hurt.
  const kit = {
    pistol: {capacity: 12, wait: .28, reload: 1.05, power: 34, color: 0xffdfa0},
    ak: {name:'AK-47',capacity: 25, wait: .115, reload: 1.35, power: 24, reserve: 25, maxReserve: 100, color: 0xffb686},
    launcher: {capacity: 3, wait: .75, reload: 1.8, power: 122, color: 0x7cead4},
    shotgun: {capacity:6, wait:.66, power:210, color:0xffe6a3},
    mp5: {name:'MP5-SD',capacity:30,wait:60/800,reload:1.65,power:22,spread:.015,pen:1,auto:true,reserve:120,maxReserve:240,price:1200,wall:'ak'},
    m870: {name:'Remington M870',capacity:8,wait:60/72,reload:2.6,power:14,pellets:8,spread:.075,close:5,pen:1,reserve:32,maxReserve:64,price:1800,heavy:true,wall:'shotgun'},
    python: {name:'Colt Python .44',capacity:6,wait:60/140,reload:2.2,power:110,pen:2,reserve:24,maxReserve:60,price:2400,heavy:true,wall:'pistol'},
    scar: {name:'FN SCAR-H',capacity:20,wait:60/580,reload:2.0,power:48,pen:2,auto:true,reserve:80,maxReserve:180,price:3200,wall:'pistol'},
    barrett: {name:'Barrett M82 .50',capacity:5,wait:60/48,reload:3.1,power:285,pen:3,reserve:15,maxReserve:40,price:4500,heavy:true,obliterate:true,wall:'pistol'},
    m249: {name:'M249 SAW',capacity:100,wait:60/850,reload:3.9,power:42,pen:2,auto:true,reserve:200,maxReserve:400,price:6000,walk:.8,wall:'ak'},
    uzi: {name:'Mini Uzi',capacity:32,wait:60/1100,reload:1.45,power:17,spread:.032,pen:1,auto:true,reserve:160,maxReserve:320,price:1500,wall:'pistol'},
    sawn: {name:'Lupara',capacity:2,wait:.24,reload:1.75,power:19,pellets:12,spread:.135,close:4.5,pen:1,reserve:24,maxReserve:48,price:2000,heavy:true,wall:'shotgun'},
    crossbow: {name:'Balestra tattica',capacity:1,wait:.34,reload:1.15,power:230,pen:4,reserve:24,maxReserve:48,price:2800,heavy:true,silent:true,wall:'pistol'},
    flamer: {name:'Lanciafiamme',capacity:120,wait:.05,reload:3.2,power:7.5,flame:6.2,auto:true,reserve:240,maxReserve:360,price:5200,walk:.88,wall:'pistol'},
    minigun: {name:'Minigun',capacity:200,wait:60/1500,reload:4.6,power:27,spread:.036,pen:2,auto:true,reserve:400,maxReserve:600,price:8500,walk:.68,wall:'ak'}
  };
  const SHOP_WEAPONS=['mp5','m870','python','scar','barrett','m249','uzi','sawn','crossbow','flamer','minigun'];
  // Gore: how much a weapon tears (droplets, splatter size, zone damage) and the wound tier it leaves.
  const GORE={pistol:1,mp5:1.15,ak:1.55,m870:2.4,python:2.1,scar:1.85,barrett:3.8,m249:1.75,uzi:1.1,sawn:2.6,crossbow:2.2,flamer:.5,minigun:1.7,launcher:6,shotgun:2.4,sword:4.5};
  // Campaign curve per level (pursuit speed, claw damage) and head multiplier.
  const PACE=1.05,BITE=1.076,HEADSHOT=2.5;
  const WOUND_TIER={pistol:1,mp5:1,ak:2,m870:2,scar:2,m249:2,uzi:1,sawn:2,crossbow:3,flamer:1,minigun:2,shotgun:2,python:3,barrett:3,launcher:3,sword:3};
  // Accumulated (gore-weighted) damage at which a zone gives way.
  const ZONE_LIMIT={head:95,arm:70,thigh:85,torso:260};
  function zoneGroup(zone){
    if(zone==='head')return 'head';
    const m=/^(arm|fore|hand|thigh|shin|foot)([LR])$/.exec(zone||'');
    return m?(/^(arm|fore|hand)$/.test(m[1])?'arm':'thigh')+m[2]:'torso';
  }
  const pistolBaseDamage=kit.pistol.power;
  const BOSS_SCALE=2,BOSS_SPEED_FACTOR=.90;
  const ORDER=['pistol','ak','launcher','shotgun',...SHOP_WEAPONS,'sword'];
  const finiteGun=id=>id==='ak'||!!kit[id]?.price;
  // Accessories. scope: 'match' lasts the current game, 'level' the current
  // level, 'perm' forever, 'stack' is a stored consumable.
  const ACCESSORIES={
    kevlar:{name:'Giubbotto Kevlar',price:1000,scope:'match',text:'+100 armatura. Assorbe l\'80% dei danni degli artigli. Vale per la partita in corso.'},
    speed:{name:'Super Velocità',price:1500,scope:'perm',text:'Movimento +30% e ricarica più rapida del 25%. Permanente.'},
    laser:{name:'Mira Laser',price:1600,scope:'perm',text:'Laser rosso visibile, dispersione dimezzata e bonus colpo alla testa. Permanente.'},
    belt:{name:'Cinturone Sciacallo',price:1400,scope:'perm',text:'+20% probabilità di munizioni dagli zombie e riserva massima +50%. Permanente.'},
    hollow:{name:'Munizioni Hollow-Point',price:900,scope:'level',text:'+35% spinta e +40% danni da smembramento. Solo per il livello in corso.'},
    adrenaline:{name:'Iniettore Adrenalina',price:800,scope:'stack',max:2,text:'Consumabile (max 2). Rallenta i nemici per 8 s, senza curare le ferite.'}
  };
  // Monetary fields (including the legacy public name "points") are integer Lek.
  // Arcade score and records are separate and do not purchase items.
  const LEK=1000,SUPPLY_LEK=500*1000,lekDigits=new Intl.NumberFormat('it-IT',{maximumFractionDigits:0});
  const amount=n=>Number.isFinite(+n)?Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,Math.floor(+n))):0;
  for(const id of SHOP_WEAPONS)kit[id].price*=LEK;
  for(const accessory of Object.values(ACCESSORIES))accessory.price*=LEK;
  const economy=(()=>{
    const load=(k,f)=>{try{const raw=localStorage.getItem('turno.'+k);return raw?JSON.parse(raw):f}catch(e){return f}};
    const save=(k,v)=>{try{localStorage.setItem('turno.'+k,JSON.stringify(v))}catch(e){}};
    const ownedRaw=load('owned',[]),upRaw=load('upgrades',[]);
    try{localStorage.removeItem('turno.akUnlocked');localStorage.removeItem('turno.pistolKills')}catch(e){}
    // A separate storage key avoids ever multiplying a migrated balance twice.
    // Keep legacy numeric balances. Once purchased, write the hero and
    // balance in the same storage operation so a failed save costs nothing.
    const wallet=load('lek',null),paid=wallet?.hero==='skanderbeg';
    // 'samurai' alone in the wallet means that only the second sword hero is owned.
    const paidSamurai=wallet?.hero==='samurai'||paid&&wallet.samurai===true,wrapped=paid||paidSamurai;
    const savedLek=wrapped?wallet.balance:wallet;
    const data={
      skanderbeg:paid,samurai:paidSamurai,points:amount(savedLek??(amount(load('points',0))*LEK)),
      owned:Array.isArray(ownedRaw)?ownedRaw.filter(id=>SHOP_WEAPONS.includes(id)):[],
      upgrades:Array.isArray(upRaw)?upRaw.filter(id=>ACCESSORIES[id]?.scope==='perm'):[],
      adrenaline:Math.max(0,Math.min(2,Math.floor(Number(load('adrenaline',0))||0)))
    };
    if(savedLek===null)save('lek',data.points);
    const record=(balance,knight=data.skanderbeg,samurai=data.samurai)=>!knight&&!samurai?balance:
      knight&&samurai?{hero:'skanderbeg',samurai:true,balance}:{hero:knight?'skanderbeg':'samurai',balance};
    const SWORD_HEROES=['skanderbeg','samurai'];
    const setBalance=n=>{data.points=amount(n);save('lek',record(data.points));return data.points};
    return {
      format:n=>lekDigits.format(amount(n))+' Lek',
      get points(){return data.points},get owned(){return data.owned.slice()},get adrenaline(){return data.adrenaline},
      get akUnlocked(){return false},get pistolKills(){return 0},
      ownsHero:id=>SWORD_HEROES.includes(id)&&data[id]===true,
      buyHero(id,price){
        if(!SWORD_HEROES.includes(id)||price!==7000*LEK)return {ok:false,message:'Personaggio non disponibile.'};
        if(data[id])return {ok:true};
        if(data.points<price)return {ok:false,message:'Lek insufficienti.'};
        const balance=data.points-price;
        try{localStorage.setItem('turno.lek',JSON.stringify(record(balance,data.skanderbeg||id==='skanderbeg',data.samurai||id==='samurai')))}
        catch(_){return {ok:false,message:'Salvataggio non riuscito. Nessun addebito.'}}
        data.points=balance;data[id]=true;
        return {ok:true};
      },
      owns:id=>data.owned.includes(id),has:id=>data.upgrades.includes(id),
      addPoints(n){return setBalance(data.points+amount(n))},
      setPoints:setBalance,
      spend(n){if(!Number.isSafeInteger(n)||n<=0||data.points<n)return false;setBalance(data.points-n);return true},
      grantWeapon(id){if(SHOP_WEAPONS.includes(id)&&!data.owned.includes(id)){data.owned.push(id);save('owned',data.owned)}},
      grantUpgrade(id){if(ACCESSORIES[id]?.scope==='perm'&&!data.upgrades.includes(id)){data.upgrades.push(id);save('upgrades',data.upgrades)}},
      setAdrenaline(n){data.adrenaline=Math.max(0,Math.min(2,n|0));save('adrenaline',data.adrenaline)},
      reset(){for(const k of ['points','lek','owned','upgrades','adrenaline','akUnlocked','pistolKills','heroUpgrades','armsUpgrades','wardrobe','wardrobeOwned'])try{localStorage.removeItem('turno.'+k)}catch(e){}window.UTUpgrades?.refreshArms?.();
        Object.assign(data,{points:0,skanderbeg:false,samurai:false,owned:[],upgrades:[],adrenaline:0})}
    };
  })();
  // Catalogue for the store UI. Prices and texts are read-only copies.
  const shopStats=id=>({damage:kit[id].power*(kit[id].pellets||1),rpm:Math.round(60/kit[id].wait),
    clip:kit[id].capacity,reserve:kit[id].reserve,pen:kit[id].pen||1});
  const catalog={
    stats:Object.fromEntries(ORDER.filter(id=>kit[id]).map(id=>[id,shopStats(id)])),
    weapons:SHOP_WEAPONS.map(id=>({id,name:kit[id].name,price:kit[id].price,stats:shopStats(id)})),
    accessories:Object.entries(ACCESSORIES).map(([id,a])=>({id,...a}))
  };
  // The menu shares the saved inventory. Round-only items need a live match.
  function storeStatus(match){
    const pts=economy.points,list=Object.create(null);
    for(const id of SHOP_WEAPONS){
      const owned=economy.owns(id),price=kit[id].price;
      list[id]={price,state:owned?'owned':'buy',can:!owned&&pts>=price&&!match?.finished};
    }
    for(const [id,a] of Object.entries(ACCESSORIES)){
      let state='buy';
      if(!match&&(a.scope==='match'||a.scope==='level'))state='match';
      else if(a.scope==='perm'&&economy.has(id))state='owned';
      else if(id==='kevlar'&&match?.armor>=100)state='active';
      else if(id==='hollow'&&match?.hollow)state='active';
      else if(id==='adrenaline'&&economy.adrenaline>=a.max)state='max';
      list[id]={price:a.price,state,can:state==='buy'&&pts>=a.price&&!match?.finished,count:id==='adrenaline'?economy.adrenaline:undefined};
    }
    return list;
  }
  function purchase(id,match){
    const status=storeStatus(match)[id];
    if(!status)return {ok:false,msg:'Articolo sconosciuto'};
    if(match?.finished)return {ok:false,msg:'Partita terminata'};
    if(status.state==='match')return {ok:false,msg:'Disponibile in partita'};
    if(status.state!=='buy')return {ok:false,msg:status.state==='owned'?'Già posseduto':status.state==='max'?'Hai già il massimo':'Già attivo'};
    if(!economy.spend(status.price))return {ok:false,msg:'Lek insufficienti'};
    if(kit[id])economy.grantWeapon(id);
    else if(id==='adrenaline')economy.setAdrenaline(economy.adrenaline+1);
    else if(ACCESSORIES[id].scope==='perm')economy.grantUpgrade(id);
    return {ok:true};
  }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const flat = (a, b) => Math.hypot(a.x-b.x, a.z-b.z);
  const validPoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

  const foods=[
    {id:'sarma',label:'Pezzetto di Sarma',tierPct:.010},
    {id:'djathe',label:'Cubetto di formaggio bianco di capra',tierPct:.020},
    {id:'qengji',label:'Pezzetto di carne d’agnello',tierPct:.025},
    {id:'byrek',label:'Boccone di Byrek',tierPct:.035}
  ];
  // Special rounds dropped by special enemies: 40 seconds of piercing or
  // explosive bullets (powerups.js). They share the food slots, so a guest
  // already receives them with the pickup frame.
  const BITES=foods.length,ROUND_SECONDS=40;
  foods.push({id:'pierce',label:'Proiettili perforanti',power:'pierce',seconds:ROUND_SECONDS},
    {id:'boom',label:'Proiettili esplosivi',power:'boom',seconds:ROUND_SECONDS});
  // Bake one bite per type and one bound stack of banknotes at level load.
  // The atlas has a neutral texel for folds, bands and other unpainted detail.
  function foodGeometry(tile){
    const positions=[],normals=[],colors=[],uv=[],indices=[];
    function part(g,x,y,z,color,paint=false){
      const {position:p,normal:n,uv:t}=g.attributes,base=positions.length/3,c=new THREE.Color(color);
      for(let i=0;i<p.count;i++){
        positions.push(x+p.getX(i),y+p.getY(i),z+p.getZ(i));
        normals.push(n.getX(i),n.getY(i),n.getZ(i));colors.push(c.r,c.g,c.b);
        if(paint)uv.push((tile%2+.07+.86*t.getX(i))*.5,1-((tile>>1)+.93-.86*t.getY(i))*.5);
        else uv.push(8/512,1-8/512);
      }
      for(const index of g.index.array)indices.push(base+index);
      g.dispose();
    }
    const disc=(r,h,n=16)=>new THREE.CylinderGeometry(r,r,h,n);
    const oval=(a,b,c)=>new THREE.SphereGeometry(1,12,7).scale(a,b,c);
    if(tile===0){
      part(disc(.069,.247,12).rotateZ(Math.PI/2),0,0,0,0xffffff,true);
      for(const s of [-1,1]){
        part(disc(.052,.01,10).rotateZ(Math.PI/2),s*.123,0,0,0xe9d7a0);
        part(disc(.071,.018,12).rotateZ(Math.PI/2),s*.086,0,0,0x526024);
        part(oval(.009,.013,.012),s*.128,.008,.016,0xfff4ce);
      }
    }else if(tile===1){
      part(new THREE.BoxGeometry(.16,.138,.17).rotateY(.12),0,0,0,0xfff9ee,true);
      for(let j=0;j<3;j++)part(oval(.012,.006,.009),-.042+j*.04,.068,.015*(j-1),0xfff4d6);
    }else if(tile===2){
      part(disc(.019,.12,9).rotateZ(-1.08),.08,0,0,0xe8ca97);
      for(const z of [-.015,.015])part(oval(.024,.022,.018),.132,.025,z,0xffedbd);
      part(oval(.108,.047,.09),-.024,0,0,0xf1b171);
      part(oval(.103,.043,.084),-.024,.012,0,0xffffff,true);
      for(let i=0;i<3;i++)part(oval(.025,.003,.006).rotateY(i*.53),-.052+i*.023,.054,.008,0x647537);
    }else if(tile===3){
      for(let i=0;i<4;i++){
        part(disc(.149-i*.002,.016,3),0,-.035+i*.023,0,0xffffff,true);
        if(i<3)part(disc(.145,.009,3),0,-.023+i*.023,0,i===1?0x9a692f:0xffdf91);
      }
      for(let i=-2;i<=2;i++)part(oval(.006,.003,.011),i*.027,.044,Math.cos(i*2)*.035,0xffe6a9);
    }else if(tile===4||tile===5){
      // An open steel box with three big cartridges standing in it.
      const tip=tile===4?0x9fe8ff:0xff7a1a,shell=0xd9a441;
      part(new THREE.BoxGeometry(.25,.10,.15),0,-.05,0,tile===4?0x2f4a5c:0x5c3323);
      part(new THREE.BoxGeometry(.262,.018,.162),0,.004,0,0x9aa3a6);
      for(let i=-1;i<=1;i++){
        part(disc(.028,.13,12),i*.075,.06,0,shell);part(disc(.030,.012,12),i*.075,.115,0,0x7a5a22);
        part(new THREE.ConeGeometry(.026,.085,12),i*.075,.163,0,tip);
      }
    }else{
      for(let i=0;i<4;i++)part(new THREE.BoxGeometry(.295,.014,.143).rotateY((i-2)*.024),
        0,-.022+i*.016,0,i===3?0x588775:i%2?0xcbd1ae:0xf2e5b3);
      part(new THREE.BoxGeometry(.273,.002,.121),0,.034,0,0xdeddb2);
      part(new THREE.BoxGeometry(.252,.002,.101),0,.036,0,0x698376);
      part(disc(.036,.004,12),-.072,.039,0,0xe7d28d);
      part(new THREE.BoxGeometry(.054,.084,.162),.012,.003,0,0xf2bc4d);
      part(new THREE.BoxGeometry(.026,.086,.164),.012,.003,0,0xe98e35);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);
    return g;
  }
  function createPickups(world,group,start,level,collect,siteRandom,lootRandom,groundFoot) {
    const geometries={box:new THREE.BoxGeometry(1,1,1),ring:new THREE.RingGeometry(.24,.29,32)};
    const materials={},items=[];
    const atlas=typeof document==='undefined'?null:new THREE.TextureLoader().load('world-media/food.webp');
    if(atlas){atlas.colorSpace=THREE.SRGBColorSpace;atlas.anisotropy=4}
    materials.food=new THREE.MeshStandardMaterial({map:atlas,vertexColors:true,roughness:.76});
    materials.food.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(.32,.28,.22);');
    };
    const from=new THREE.Vector3(),to=new THREE.Vector3();
    const accessible=(p,player)=>world.clearLine(from.set(player.x,player.y+.72,player.z),to.set(p.x,p.y+.28,p.z));
    const cap=MAX_DROPS,slots=Array.from({length:cap},()=>({x:0,y:0,z:0,value:0,food:null,phase:0})),stamp=new THREE.Object3D();
    const batches=foods.concat({id:'lek',label:'Mazzette di Lek'}).map((type,i)=>{
      const geo=geometries[type.id]=foodGeometry(i);
      const batch=new THREE.InstancedMesh(geo,materials.food,cap);
      batch.name=type.label;batch.count=0;batch.frustumCulled=false;
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(batch);return batch;
    });
    let cursor=0;
    function drop(enemy,value){
      // One slot per defeated foe, including both items. A normal stage never
      // wraps (at most 96 regular enemies, four ambushes and two bosses).
      const slot=slots[cursor],p=enemy.p;
      if(slot.value)economy.addPoints(slot.value);
      cursor=(cursor+1)%cap;
      const floor=groundFoot(p.x,p.z,p.y),roll=lootRandom(),kind=Math.floor(lootRandom()*BITES);
      slot.x=p.x;slot.z=p.z;slot.y=Number.isFinite(floor)&&Math.abs(floor-p.y)<.8?floor:p.y;
      slot.value=value;slot.food=enemy.isElite||roll<.38?foods[kind]:null;
      slot.phase=lootRandom()*Math.PI*2;
    }
    // A special enemy leaves its rounds beside the banknotes, in a slot of their own.
    function dropRounds(p,kind){
      const food=foods.find(f=>f.power===kind);if(!food)return false;
      const slot=slots[cursor];if(slot.value)economy.addPoints(slot.value);
      cursor=(cursor+1)%cap;
      const floor=groundFoot(p.x,p.z,p.y);
      slot.x=p.x;slot.z=p.z;slot.y=Number.isFinite(floor)&&Math.abs(floor-p.y)<.8?floor:p.y;
      slot.value=0;slot.food=food;slot.phase=cursor;return true;
    }
    function present(batch,slot,age,medical){
      const a=age*2.7+slot.phase,offset=medical?.18:-.14;
      stamp.position.set(slot.x+Math.cos(slot.phase)*offset,slot.y+(medical?.31:.18)+.035*Math.sin(a),slot.z+Math.sin(slot.phase)*offset);
      stamp.rotation.set(.22,age*.81+slot.phase,medical?.12:.35);stamp.updateMatrix();
      batch.setMatrixAt(batch.count++,stamp.matrix);
    }
    function sweep(){
      let n=0;for(const slot of slots){n+=slot.value;slot.value=0}
      if(n)economy.addPoints(n);
    }
    function takeDrop(slot,who){
      if(!who||who.hp<=0||Math.abs(who.y-slot.y)>.85||flat(slot,who)>1.36||!accessible(slot,who))return;
      if(slot.value&&collect('lek',slot,null,slot.value,who))slot.value=0;
      if(slot.food&&collect(slot.food.power?'rounds':'health',slot,slot.food,0,who))slot.food=null;
    }
    function updateDrops(age,player,partner){
      for(const batch of batches)batch.count=0;
      for(const slot of slots){
        if(!slot.value&&!slot.food)continue;
        takeDrop(slot,player);
        if(partner&&slot.food)takeDrop(slot,partner);
        if(slot.value)present(batches[foods.length],slot,age,false);
        if(slot.food)present(batches[foods.indexOf(slot.food)],slot,age,true);
      }
      for(const batch of batches)if(batch.count)batch.instanceMatrix.needsUpdate=true;
    }
    const mat=(color)=>{
      if(!materials[color])materials[color]=new THREE.MeshStandardMaterial({color,roughness:.65,emissive:color,emissiveIntensity:.31,side:THREE.DoubleSide});
      return materials[color];
    };
    function block(parent,x,y,z,w,h,d,color){
      const mesh=new THREE.Mesh(geometries.box,mat(color));mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);
    }
    function add(p,kind,food=null){
      const root=new THREE.Group(),icon=new THREE.Group(),tint=food?0xffb450:kind==='akAmmo'?0x98cae4:kind==='supply'?0x7cf08a:0xf7ba4e;
      root.name=food?food.label:kind==='akAmmo'?'Munizioni AK-47':kind==='supply'?'Cassa di rifornimento':'Shotgun bonus';root.position.set(p.x,p.y,p.z);
      const ring=new THREE.Mesh(geometries.ring,mat(tint));ring.rotation.x=-Math.PI*.5;ring.position.y=.045;
      root.add(ring,icon);group.add(root);
      if(food){
        ring.scale.setScalar(.68);
        icon.add(new THREE.Mesh(geometries[food.id],materials.food));
        icon.position.y=.14;
      } else if(kind==='supply'){
        // Open world: a military crate with a red cross, larger ring, no float.
        ring.scale.setScalar(1.35);
        block(icon,0,0,0,.62,.4,.44,0x4d5a35);
        block(icon,0,.205,0,.64,.03,.46,0x2f3622);
        block(icon,0,0,0,.66,.07,.47,0x8d7a3e);
        block(icon,0,.225,0,.24,.012,.07,0xd83a30);
        block(icon,0,.225,0,.07,.012,.24,0xd83a30);
      } else if(kind==='akAmmo'){
        block(icon,0,0,0,.38,.22,.24,0x355266);
        block(icon,0,.04,0,.40,.06,.26,0x98cae4);
        block(icon,0,.14,0,.22,.05,.12,0xd8c36c);
      } else {
        const display=window.ArcFX?.createWeapon?.('shotgun');
        if(display){display.rotation.y=Math.PI/2;display.scale.setScalar(1.05);icon.add(display)}
        else {
          block(icon,0,0,0,.66,.095,.13,0xecc56d);
          block(icon,-.18,-.07,0,.14,.12,.10,0x544842);
        }
        block(icon,0,-.19,0,.65,.035,.18,0xed9b33);
      }
      items.push({index:items.length,kind,food,p,root,icon,phase:siteRandom()*Math.PI*2});
    }
    const candidates=(world.allSpawns||world.spawns||[]).filter(p=>validPoint(p)&&flat(p,start)>3.4)
      .map(p=>({p,rank:siteRandom()})).sort((a,b)=>a.rank-b.rank).map(o=>o.p);
    const akCandidates=(world.akAmmoSpawns||[]).filter(p=>validPoint(p)&&flat(p,start)>2.8);
    function place(kind,count,pool,menu=null){
      for(let i=0;i<count&&pool.length;i++){
        let best=-1,highest=-Infinity;
        for(let j=0;j<pool.length;j++){
          const p=pool[j];
          const spacing=items.length?Math.min(...items.map(x=>Math.hypot(x.p.x-p.x,(x.p.y-p.y)*2,x.p.z-p.z))):30;
          if(spacing<1.8)continue;
          const distance=Math.hypot(start.x-p.x,(start.y-p.y)*2,start.z-p.z);
          // Keep the pickups distributed across rooms and floors.
          const rank=Math.min(spacing,13)*.32+(kind==='shotgun'?Math.min(distance,25)*.24:0)+siteRandom()*3;
          if(rank>highest){best=j;highest=rank}
        }
        if(best<0)break;
        const p=pool.splice(best,1)[0];add(p,kind,menu?foods[menu[i]]:null);
      }
    }
    place('shotgun',level>=6?3:2,candidates);
    place('akAmmo',level>=5?3:2,akCandidates.length?akCandidates:candidates);
    // The open world replaces the food portions with restockable supply crates.
    const openMap=!!world.open;
    if(openMap)for(const p of world.open.supplySites||[])if(validPoint(p))add(p,'supply');
    // Keep the same ten portions, distributed across the playable stages.
    // Ten portions, split over as many sectors as the level has.
    const JOURNEY_MENUS={1:[[0,1,2,0,1,0,1,2,0,3]],2:[[0,1,2,0,1],[0,1,2,0,3]],3:[[0,1,2,0],[0,1,2],[0,1,3]]};
    const menus=world.journey?JOURNEY_MENUS[world.journey.share.length]:world.kind==='parliament'?[[0,1,2,0,1,0,1,2,0,3]]:world.lift?[[0,1,2,0],[0,1,2],[0,1,3]]:[[0,1,2,0,1],[0,1,2,0,3]];
    for(const [sector,bank] of (openMap?[]:world.foodSites||[]).entries()){
      if(!menus[sector])continue;
      const sites=bank.filter(p=>flat(p,start)>3.4&&world.canSpawnAt(p));
      place('health',menus[sector].length,sites,menus[sector]);
    }
    // Only the authority collects. The guest rebuilds the same static sites
    // from the level seed and reads the remaining indices plus pooled drops.
    const sites=items.slice();
    function take(item,who){
      const p=item.p;
      return who&&who.hp>0&&Math.abs(p.y-who.y)<=.75&&flat(p,who)<=.84&&accessible(p,who)&&collect(item.kind,p,item.food,0,who);
    }
    return {
      drop,dropRounds,sweep,siteCount:sites.length,
      frame(){
        const food=[];
        for(const s of slots)if(s.food)food.push([rounded(s.x),rounded(s.y),rounded(s.z),foods.indexOf(s.food),rounded(s.phase)]);
        return [items.map(i=>i.index),food];
      },
      sync(indices,food){
        for(const item of items)item.root.visible=false;
        items.length=0;
        for(const i of indices){const item=sites[i];item.root.visible=true;items.push(item)}
        for(const slot of slots)slot.food=null;
        for(let i=0;i<food.length;i++){
          const s=slots[i],r=food[i];s.x=r[0];s.y=r[1];s.z=r[2];s.food=foods[r[3]];s.phase=r[4];
        }
      },
      // «Calamita Lek» (2.0): banknotes and food within `radius` drift to `who` at `speed` m/s.
      magnet(who,radius,speed,dt){
        if(!who||who.hp<=0||!(dt>0))return 0;
        let n=0;
        for(const s of slots){
          if(!s.value&&!s.food)continue;
          const dx=who.x-s.x,dz=who.z-s.z,d=Math.hypot(dx,dz);
          if(d>radius||d<.05||Math.abs(who.y-s.y)>2.5)continue;
          const step=Math.min(d,speed*dt);s.x+=dx/d*step;s.z+=dz/d*step;s.y+=(who.y-s.y)*Math.min(1,dt*4);n++;
        }
        return n;
      },
      // Bring back every taken crate of a kind (open-world intermission).
      // Indices stay ascending for the co-op pickup frame.
      restock(kind){
        let n=0;
        for(const item of sites)if(item.kind===kind&&!items.includes(item)){item.root.visible=true;group.add(item.root);items.push(item);n++}
        if(n)items.sort((a,b)=>a.index-b.index);
        return n;
      },
      update(dt,age,player,partner,viewer=player){
        updateDrops(age,player,partner);
        for(let i=items.length-1;i>=0;i--){
          const item=items[i];
          // Far crates of the open world cost draw calls behind the fog.
          if(openMap&&viewer){const dx=item.p.x-viewer.x,dz=item.p.z-viewer.z;item.root.visible=dx*dx+dz*dz<75*75}
          item.icon.position.y=(item.food?.14:.55)+Math.sin(age*2.7+item.phase)*(item.food?.023:.055);
          item.icon.rotation.y=age*(item.food?.44:.78)+item.phase;
          if(take(item,player)||take(item,partner)){group.remove(item.root);items.splice(i,1)}
        }
      },
      list(){
        const out=items.map(i=>({kind:i.kind,...i.p,foodId:i.food?.id,tierPct:i.food?.tierPct}));
        for(const {x,y,z,value,food} of slots){
          if(value)out.push({kind:'lek',x,y,z,value});
          if(food?.power)out.push({kind:'rounds',x,y,z,power:food.power});
          else if(food)out.push({kind:'health',x,y,z,foodId:food.id,tierPct:food.tierPct});
        }
        return out;
      },
      count(kind){
        let n=0;
        for(const item of items)if(item.kind===kind)n++;
        if(kind==='health'||kind==='lek')for(const s of slots)if(kind==='lek'?s.value:s.food)n++;
        return n;
      },
      dispose(){for(const i of sites)group.remove(i.root);items.length=sites.length=0;
        for(const mesh of batches){group.remove(mesh);mesh.dispose()}
        atlas?.dispose();
        Object.values(geometries).forEach(g=>g.dispose());Object.values(materials).forEach(m=>m.dispose())}
    };
  }

  // Ammo boxes dropped by the fallen: two instanced batches (case + band), a
  // hard cap of 12 and a 35 s lifetime. Emissive only: no scene lights.
  function createAmmoDrops(group,groundFoot,random) {
    const CAP=12,TTL=35,REACH=1.75;
    const caseGeo=new THREE.BoxGeometry(.34,.19,.22),bandGeo=new THREE.BoxGeometry(.355,.05,.235);
    const caseMat=new THREE.MeshStandardMaterial({color:0x355266,emissive:0x539dbe,emissiveIntensity:.34,roughness:.55,metalness:.1});
    const bandMat=new THREE.MeshStandardMaterial({color:0x8a7a32,emissive:0xffd85a,emissiveIntensity:.22,roughness:.45,metalness:.3});
    const meshes=[new THREE.InstancedMesh(caseGeo,caseMat,CAP),new THREE.InstancedMesh(bandGeo,bandMat,CAP)];
    let ready=false;
    for(const m of meshes){m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.name='Munizioni';group.add(m)}
    // Compile the instanced program on the first frame (zero instances drawn).
    meshes[0].onAfterRender=()=>{ready=true};
    const items=[],spare=[],obj=new THREE.Object3D();
    for(let i=0;i<CAP;i++)spare.push({x:0,y:0,z:0,t:0,phase:0});
    function add(p){
      const item=items.length>=CAP?items.shift():spare.pop();
      const floor=groundFoot(p.x,p.z,p.y);
      item.x=p.x;item.z=p.z;item.y=Number.isFinite(floor)&&Math.abs(floor-p.y)<.8?floor:p.y;item.t=0;item.phase=random()*Math.PI*2;
      items.push(item);return item;
    }
    function take(it,who,collect){
      return who&&who.hp>0&&Math.abs(it.y-who.y)<1.2&&flat(it,who)<REACH&&collect(who);
    }
    function update(dt,age,player,collect,partner){
      for(let i=items.length-1;i>=0;i--){
        const it=items[i];it.t+=dt;
        let gone=it.t>=TTL;
        if(!gone&&player)gone=take(it,player,collect)||take(it,partner,collect);
        if(gone){spare.push(it);items.splice(i,1)}
      }
      let n=0;
      for(const it of items){
        // Blink during the last five seconds before the box expires.
        const fading=it.t>TTL-5&&Math.sin(it.t*14)>.3;
        obj.position.set(it.x,it.y+.3+Math.sin(age*2.9+it.phase)*.07,it.z);
        obj.rotation.set(0,age*1.4+it.phase,0);obj.scale.setScalar(fading?.001:1);obj.updateMatrix();
        meshes[0].setMatrixAt(n,obj.matrix);
        meshes[1].setMatrixAt(n,obj.matrix);n++;
      }
      for(const m of meshes){m.count=n;m.visible=n>0||!ready;if(n)m.instanceMatrix.needsUpdate=true}
    }
    return {add,update,get count(){return items.length},list:()=>items.map(i=>({x:i.x,y:i.y,z:i.z,t:i.t})),
      frame:()=>items.map(s=>[rounded(s.x),rounded(s.y),rounded(s.z),rounded(s.t),rounded(s.phase)]),
      sync(boxes){
        while(items.length>boxes.length)spare.push(items.pop());
        while(items.length<boxes.length)items.push(spare.pop());
        for(let i=0;i<boxes.length;i++){
          const s=items[i],r=boxes[i];s.x=r[0];s.y=r[1];s.z=r[2];s.t=r[3];s.phase=r[4];
        }
      },
      clear(){spare.push(...items);items.length=0},
      dispose(){for(const m of meshes){group.remove(m);m.dispose()}caseGeo.dispose();bandGeo.dispose();caseMat.dispose();bandMat.dispose()}};
  }

  function createPickupReplica(world,group,level){
    const seed=pickupSeed(world,level);
    const loot=createPickups(world,group,world.spawn,level,null,seeded(seed+107),seeded(seed+589));
    const boxes=createAmmoDrops(group);
    // Drops can lie anywhere in the 400 m city: widen the bound only there.
    let age=0;const reach=world.open?world.open.radius+10:128;
    function validRow(r){
      return Array.isArray(r)&&r.length===5&&r.every(Number.isFinite)&&Math.max(Math.abs(r[0]),Math.abs(r[1]),Math.abs(r[2]))<reach&&
        r[3]>=0&&r[4]>=0&&r[4]<=7;
    }
    function apply(frame){
      if(!Array.isArray(frame)||frame.length!==3)return false;
      const [indices,food,ammo]=frame;
      if(!Array.isArray(indices)||indices.length>loot.siteCount||
         !indices.every((n,i)=>Number.isInteger(n)&&n>=0&&n<loot.siteCount&&(!i||n>indices[i-1]))||
         !Array.isArray(food)||food.length>MAX_DROPS||!food.every(r=>validRow(r)&&Number.isInteger(r[3])&&r[3]<foods.length)||
         !Array.isArray(ammo)||ammo.length>12||!ammo.every(r=>validRow(r)&&r[3]<=35))return false;
      loot.sync(indices,food);boxes.sync(ammo);return true;
    }
    return {apply,update(dt,viewer){age+=dt;loot.update(dt,age,null,null,viewer);boxes.update(dt,age)},
      list:loot.list,ammo:boxes.list,dispose(){loot.dispose();boxes.dispose()}};
  }

  host.UTCombatEconomy={MAX_PROPS,levels,coopQuota,hasElite,seeded,pickupSeed,MAX_BOSSES,openRecord,saveOpenRecord,kit,SHOP_WEAPONS,GORE,
    PACE,BITE,HEADSHOT,WOUND_TIER,ZONE_LIMIT,zoneGroup,ORDER,finiteGun,ACCESSORIES,LEK,SUPPLY_LEK,economy,catalog,
    storeStatus,purchase,clamp,flat,validPoint,createPickups,createAmmoDrops,createPickupReplica,
    AMBUSH_RANGE,RISE,WALL_RISE,MUTATION,KIND_INDEX,pistolBaseDamage,BOSS_SCALE,BOSS_SPEED_FACTOR};
})(typeof window==='undefined'?globalThis:window);
