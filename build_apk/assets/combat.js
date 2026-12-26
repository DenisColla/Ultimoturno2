/* Ultimo Turno. All timings, ranges, and effects below are arcade game rules. */
(function () {
  'use strict';
  const MAX_PROPS=8, AMBUSH_RANGE=3.4, RISE=.45, WALL_RISE=.36, MUTATION=1.35;
  const levels = [12, 18, 22, 26, 28, 30, 32, 34, 36, 38, 40, 42, 45];
  const coopQuota=level=>Math.round(levels[level-1]*1.2);
  // The guidance and the host's rescue timer must agree, including stairs
  // and solid objects. The caller supplies two reusable scratch points.
  function reviveStatus(world,a,b,from,to){
    if(Math.abs(a.y-b.y)>.8)return b.y>a.y?'up':'down';
    if(Math.hypot(a.x-b.x,a.z-b.z)>2)return 'far';
    return world.clearLine(from.set(a.x,a.y+.88,a.z),to.set(b.x,b.y+.88,b.z))?'near':'blocked';
  }
  const hasElite=level=>[2,3,5,6,8,9,11,12].includes(level);
  function seeded(seed){let x=(Math.abs(Math.floor(seed))%2147483646)+1;return ()=>{x=x*16807%2147483647;return (x-1)/2147483646}}
  const rounded=n=>Math.round(n*100)/100;
  const pickupSeed=(world,level,training=false)=>level*29389+(training?401:0)+String(world.kind||'').length*213+19*(world.rooms?.length||1);
  const MAX_BOSSES=2,MAX_DROPS=coopQuota(levels.length)+MAX_BOSSES+MAX_PROPS/2;
  // Stable numeric kind for replication (same order as UTOpenWaves.KINDS).
  const KIND_INDEX={normal:0,runner:1,elite:2,armored:3,hound:4,brute:5,sentinel:6,boss:7};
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
    m249: {name:'M249 SAW',capacity:100,wait:60/850,reload:3.9,power:42,pen:2,auto:true,reserve:200,maxReserve:400,price:6000,walk:.8,wall:'ak'}
  };
  const SHOP_WEAPONS=['mp5','m870','python','scar','barrett','m249'];
  // Gore: how much a weapon tears (droplets, splatter size, zone damage) and the wound tier it leaves.
  const GORE={pistol:1,mp5:1.15,ak:1.55,m870:2.4,python:2.1,scar:1.85,barrett:3.8,m249:1.75,launcher:6,shotgun:2.4,sword:4.5};
  // Campaign curve per level (pursuit speed, claw damage) and head multiplier.
  const PACE=1.05,BITE=1.076,HEADSHOT=2.5;
  const WOUND_TIER={pistol:1,mp5:1,ak:2,m870:2,scar:2,m249:2,shotgun:2,python:3,barrett:3,launcher:3,sword:3};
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
      reset(){for(const k of ['points','lek','owned','upgrades','adrenaline','akUnlocked','pistolKills','heroUpgrades','wardrobe','wardrobeOwned'])try{localStorage.removeItem('turno.'+k)}catch(e){}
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
  const library=window.ARCADE_BODIES.zombies;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const flat = (a, b) => Math.hypot(a.x-b.x, a.z-b.z);
  const validPoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);

  // Capsule endpoints are provided by the animated skeleton. Tests without a skinned model
  // use the same body envelope in a standing pose.
  // Keep the winning fallback capsule valid throughout a ray query, even
  // with the final co-op quota, two bosses, 30 resting bodies and eight props.
  const standingPool=Array.from({length:coopQuota(levels.length)+MAX_BOSSES+30+MAX_PROPS},()=>[
    {zone:'torso',a:new THREE.Vector3(),b:new THREE.Vector3(),r:.24},
    {zone:'head',a:new THREE.Vector3(),b:new THREE.Vector3(),r:.15}]);
  let standingIndex=0;
  function standingBody({x,y,z}) {
    const body=standingPool[standingIndex];
    standingIndex=(standingIndex+1)%standingPool.length;
    body[0].a.set(x,y+.16,z);body[0].b.set(x,y+1.33,z);
    body[1].a.set(x,y+1.45,z);body[1].b.set(x,y+1.64,z);
    return body;
  }
  const d1=new THREE.Vector3(),d2=new THREE.Vector3(),r=new THREE.Vector3();
  function bodyTouches(A,B) {
    for(const a of A)for(const b of B){
      d1.subVectors(a.b,a.a);d2.subVectors(b.b,b.a);r.subVectors(a.a,b.a);
      const u=d1.lengthSq(),v=d2.lengthSq(),w=d1.dot(d2),p=d1.dot(r),q=d2.dot(r);
      let s=0,t=0;
      if(u<1e-8)t=v>1e-8?clamp(q/v,0,1):0;
      else if(v<1e-8)s=clamp(-p/u,0,1);
      else {
        const det=u*v-w*w;
        s=det>1e-9?clamp((w*q-p*v)/det,0,1):0;
        t=(w*s+q)/v;
        if(t<0){t=0;s=clamp(-p/u,0,1)}
        else if(t>1){t=1;s=clamp((w-p)/u,0,1)}
      }
      r.addScaledVector(d1,s).addScaledVector(d2,-t);
      const distSq=r.lengthSq(),reach=a.r+b.r+.035;
      if(distSq<=reach*reach)return true;
    }
    return false;
  }
  const rayAxis=new THREE.Vector3(),rayOffset=new THREE.Vector3();
  function capsuleEntry(origin,dir,shape,margin=.018) {
    rayAxis.subVectors(shape.b,shape.a);rayOffset.subVectors(origin,shape.a);
    const lengthSq=rayAxis.lengthSq(),rd=rayAxis.dot(dir),od=rayAxis.dot(rayOffset);
    const along=dir.dot(rayOffset),oo=rayOffset.lengthSq(),radius=shape.r+margin;
    const projected=lengthSq?clamp(od/lengthSq,0,1):0;
    if(oo-2*projected*od+projected*projected*lengthSq<=radius*radius)return 0;
    const a=lengthSq-rd*rd,b=lengthSq*along-od*rd,c=lengthSq*(oo-radius*radius)-od*od;
    let best=Infinity,disc=b*b-a*c;
    if(a>1e-8&&disc>=0){
      const t=(-b-Math.sqrt(disc))/a,h=od+t*rd;
      if(t>=0&&h>=0&&h<=lengthSq)best=t;
    }
    for(let i=0;i<2;i++){
      rayOffset.subVectors(origin,i?shape.b:shape.a);const d=rayOffset.dot(dir);
      disc=d*d-rayOffset.lengthSq()+radius*radius;
      if(disc>=0){const t=-d-Math.sqrt(disc);if(t>=0)best=Math.min(best,t)}
    }
    return best;
  }

  // Project a hit onto the visible side of the animated capsule. Rays with the
  // forgiving silhouette tolerance still leave their mark on the actor surface.
  const makeContact=()=>({at:new THREE.Vector3(),normal:new THREE.Vector3(),direction:new THREE.Vector3(),zone:'torso',capsuleT:0});
  function copyContact(out,src){
    out.at.copy(src.at);out.direction.copy(src.direction);
    if(src.normal)out.normal.copy(src.normal);else out.normal.copy(src.direction).negate();
    out.zone=src.zone;out.capsuleT=src.capsuleT;
    return out;
  }
  const jointAxis=new THREE.Vector3(),jointOffset=new THREE.Vector3(),singleHit=makeContact();
  function surfaceContact(shape,point,direction,out=singleHit) {
    jointAxis.subVectors(shape.b,shape.a);jointOffset.subVectors(point,shape.a);
    const len=jointAxis.lengthSq(),t=len>1e-9?clamp(jointOffset.dot(jointAxis)/len,0,1):0;
    const axis=out.at.lerpVectors(shape.a,shape.b,t),normal=out.normal.subVectors(point,axis);
    if(normal.lengthSq()<1e-9)normal.copy(direction).negate();
    normal.normalize();
    axis.addScaledVector(normal,shape.r);out.direction.copy(direction);
    out.zone=shape.zone||'torso';out.capsuleT=t;return out;
  }
  const boneForZone={torso:'spine',shoulders:'spine',pelvis:'hips'};
  function npcBody(e){return e.model.contactBody?.()||standingBody(e.p)}

  const foods=[
    {id:'sarma',label:'Pezzetto di Sarma',tierPct:.010},
    {id:'djathe',label:'Cubetto di formaggio bianco di capra',tierPct:.020},
    {id:'qengji',label:'Pezzetto di carne d’agnello',tierPct:.025},
    {id:'byrek',label:'Boccone di Byrek',tierPct:.035}
  ];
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
      const floor=groundFoot(p.x,p.z,p.y),roll=lootRandom(),kind=Math.floor(lootRandom()*foods.length);
      slot.x=p.x;slot.z=p.z;slot.y=Number.isFinite(floor)&&Math.abs(floor-p.y)<.8?floor:p.y;
      slot.value=value;slot.food=enemy.isElite||roll<.38?foods[kind]:null;
      slot.phase=lootRandom()*Math.PI*2;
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
      if(slot.food&&collect('health',slot,slot.food,0,who))slot.food=null;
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
      drop,sweep,siteCount:sites.length,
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
          if(food)out.push({kind:'health',x,y,z,foodId:food.id,tierPct:food.tierPct});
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

  // Co-op Lek (docs/V2_0.md §2.6, D4): each phone credits its own at the end
  // of the match: personal kills × 50 Lek and, in the open world, 750·w Lek
  // for every wave w cleared. Returns internal units (×LEK).
  function coopLek(kills,wavesCleared,open){
    const k=Math.max(0,Math.floor(+kills||0)),w=open?clamp(Math.floor(+wavesCleared||0),0,6):0;
    return (k*50+375*w*(w+1))*LEK;
  }
  function create({scene, world, player, getPlayerBody, partner, getPartnerBody, mode, level=1, effect, playZombieVoice, onChange, onFinish, ambushSeed, openSettings}) {
    // Open world (docs/OPEN_WORLD.md §3): six waves on the 400 m city, alone
    // or with a partner. It never touches the level <-> map pairing.
    const open=mode==='open',OW=open?window.UTOpenWaves:null;
    // Without sword-moves.js the sword keeps the four-stroke cycle of 1.8.
    const MOVES=window.UTSwordMoves||null;
    // 2.0 power-ups exist only in the open world (docs/V2_0.md D5).
    const PW=open?window.UTPowerUps||null:null;
    if(open&&(!OW||!world.open))throw new Error('Il mondo aperto richiede ow-waves.js e la mappa openworld');
    level = open?1:clamp(Math.floor(level) || 1, 1, levels.length);
    const training=mode==='training',coop=mode==='coop'||open&&partner!=null;
    if(coop){
      const map=level<=3?'house':level<=6?'ship':level<=9?'office':'parliament';
      if((!open&&world.kind!==map)||partner===player||!validPoint(partner))
        throw new Error('Co-op richiede due giocatori e la mappa del livello selezionato');
      world.bindCoopPartner?.(partner);
    }else partner=null;
    const eliteStage=!open&&hasElite(level);
    const cosmetic=seeded(level*1867+41),dispersion=seeded(level*983+313);
    let ak47UnlockedInStage=false,stagePistolKills=0;
    const available = ['pistol'];
    // Both co-op inventories start equally, independent of either campaign.
    if(coop)available.push(...SHOP_WEAPONS.slice(0,open?OW.COOP_WEAPONS:Math.floor(level/2)));
    else for(const id of economy.owned)if(id!=='launcher'&&!available.includes(id))available.push(id);
    const runnerRng=seeded((training?313:level*4217)+String(world.kind||'').length*97+(world.rooms?.length||1)*53);
    const runnerBag=(()=>{
      let bag=[],idx=0,cycle=0;
      function refill(){
        const len=4+(cycle++%2);
        bag.length=len;bag[0]=true;for(let i=1;i<len;i++)bag[i]=false;
        for(let i=len-1;i>0;i--){const j=Math.floor(runnerRng()*(i+1));const t=bag[i];bag[i]=bag[j];bag[j]=t}
        idx=0;
      }
      refill();
      return {next(){if(idx>=bag.length)refill();return bag[idx++]}};
    })();
    // The appearance stream never consumes a Runner or level-layout draw.
    const appearanceRng=seeded(7919*level+(training?101:0)+String(world.kind).length*137);
    const bag=library.map(look=>look.archetypeId);
    let remaining=0;
    function nextArchetype(){
      if(!remaining){
        for(let i=bag.length-1;i>0;i--){
          const j=Math.floor(appearanceRng()*(i+1)),tmp=bag[i];bag[i]=bag[j];bag[j]=tmp;
        }
        remaining=bag.length;
      }
      return bag[--remaining];
    }
    // Open world: 12 alive alone, 16 in co-op (10/14 on the Low preset).
    const openLow=open&&(openSettings?.low??!!window.UTQuality?.low);
    const capacity = training ? 6 : open ? clamp(Math.floor(openSettings?.cap)||OW.cap(coop,openLow),1,24) : Math.min(7, 3 + Math.floor(level/2));
    // Level 1 keeps the original pace. Every further level compounds: +5% pursuit
    // speed and +7.6% claw damage, so a common zombie never outruns the player and
    // level 13 hits 2.4 times as hard. The open world keeps its own curve.
    const tier = training ? 0 : open ? OW.BASE_TIER : level-1;
    const pursuit = training ? 1.49 : 1.332*Math.pow(open?1.09:PACE,tier);
    const clawDamage = training ? 10 : Math.round(10*Math.pow(open?1.12:BITE,tier));
    const swingTime = .62/Math.pow(1.035,tier), swingRest = .78/Math.pow(1.04,tier), STRIKE = .55, CLAW_REACH = 1.22;
    // The open world draws far more bodies per frame (gear on the new kinds):
    // fewer resting corpses keep the zombie draw calls inside the §2 budget.
    const maxCorpses = open ? 14 : 30;
    let total=training?0:open?OW.total(coop):coop?coopQuota(level):levels[level-1];
    const waveSize=training?5:open?OW.waveTotal(1,coop):Math.ceil(total/(level<3?2:level<6?3:4));
    let waveEnd=Math.min(total,waveSize);
    const lift=world.lift;
    const riding=who=>!!(coop?(who===partner?lift?.partnerRiding:lift?.hostRiding):lift?.riding);
    // Parliament access is determined at load time. No mid-wave sector switch.
    // Campaign levels are separate places: ordered sectors, gates and missions.
    const journey=!training&&!open&&world.journey||null,tasks=journey?world.tasks:null;
    const parliament=world.kind==='parliament'&&!journey,duel=!training&&level===13;
    // Two bosses share the finale: level 13's duel and the open world's wave 6.
    const pairBosses=duel||open;
    const quotas=training?[Infinity]:journey?journey.share.map(f=>Math.ceil(total*f-1e-9)):parliament||open?[total]:lift?[Math.ceil(total*33/100),Math.ceil(total*66/100),total]:[Math.ceil(total/2),total];
    const sectors=['A','B','C','D','E'];
    let stage=0,passage=false;
    if(training)world.openSectorGate?.(true);
    // 2.0: the upgrades' maximum health (owner.stats from main.js, or from
    // the co-op kit in coop-game.js); without stats the 1.9 rules hold.
    const statHp=o=>Number.isFinite(o?.stats?.maxHp)&&o.stats.maxHp>0?Math.round(o.stats.maxHp):0;
    if(statHp(player))player.maxHp=statHp(player);
    else if(!Number.isFinite(player.maxHp)||player.maxHp<=0)player.maxHp=100;
    player.hp=player.maxHp;
    if(coop){
      player.hp=player.maxHp=statHp(player)||100;partner.hp=partner.maxHp=statHp(partner)||100;partner.invulnerable=false;
    }
    let reviveTime=0,mateGrace=0;
    // Result card: lowest health ratio and head hits of the local survivor.
    let lowest=1,headshots=0;
    let score=0, spawned=0, kills=0, tauntBatch=0, wave=1, waveStart=0, nextSpawn=.38;
    let previousAnchors=null,sites=[],squads=[],recentSites=[];
    let age=0, grace=0, finished=false, cleared=false, lastNotify=-1;
    // Open-world wave clock, Twin Power and the «Sigilli gemelli» mission (docs §3-§4).
    // twinPower also gates damage(), so it exists (at 0) in every mode.
    let twinPower=0,intermission=0,waveKillBase=0,bossCue=false,flowClock=0,flowTurn=1,missionSerial=0,lastPair=-1,mission=null;
    const openGrowth=open?OW.growth(1):null,openDeck=[];
    const openSeed=Number.isFinite(ambushSeed)?ambushSeed:Math.floor(Math.random()*2147483646);
    const deckRng=open?seeded(openSeed+(coop?7151:911)):null;
    if(open){OW.deck(1,coop,deckRng,openDeck);bossCue=OW.bosses(1)>0}
    const missionPlayers=[null,null],sealLevels=[-1,-1];
    // Brute shoves: one decaying push per survivor, moved through world.move.
    const knock=[{x:0,z:0,t:0},{x:0,z:0,t:0}];
    const magazine=id=>({rounds:kit[id].capacity,until:0,duration:0,reserve:finiteGun(id)?kit[id].reserve:Infinity});
    function inventory(owner,guest){
      const magazines=Object.fromEntries(available.map(id=>[id,magazine(id)]));
      magazines.launcher=magazine('launcher');
      return {owner,guest,magazines,activeWeapon:owner.sword?'sword':'pistol',lastStandard:'pistol',lastInfinite:'pistol',
        sword:!!owner.sword,slash:3,slashProgress:-1,slashYaw:0,struck:new Set(),sheathed:'pistol',
        // Samurai moves (docs §5): input state machine, Iaido charge, dash path.
        moves:MOVES?.createState()||null,charge:-1,chargeFull:false,used:0,sweepX:0,sweepZ:0,
        // 2.0: flurry thrust in contact, timed power-ups, explosive-round cooldown.
        stab:-1,pins:[null,null,null],pinCount:0,pinMove:-1,tearing:false,power:PW?PW.createState():null,boomAt:0,
        lastFinite:available.find(finiteGun)||null,odPrev:'pistol',specialAmmo:0,shotWait:0,
        pickupSerial:0,lastPickup:null,pickupFood:null,pickupGain:0,personalKills:0,tauntKills:0};
    }
    const host=inventory(player,false),mate=coop?inventory(partner,true):null;
    const inventories=coop?[host,mate]:[host];
    // Skanderbeg's tier (0..3, docs/V2_0.md §2.3): owner.stats.tier from the
    // local upgrades or, for the partner, from the co-op kit.
    function tierOf(owner){const t=owner?.stats?.tier;return Number.isInteger(t)?clamp(t,0,3):0}
    // Which sword hero: owner.swordStyle 0 Skanderbeg, 1 Samurai (moves 12-23).
    const styleOf=owner=>owner?.swordStyle===1?1:0,kitOf=gear=>MOVES.kit?MOVES.kit(gear.moves.style):MOVES;
    for(const gear of inventories)if(gear.moves){gear.moves.tier=gear.sword?tierOf(gear.owner):0;gear.moves.style=styleOf(gear.owner)}
    // Store effects. Armour and hollow points last for this game/level only.
    let armor=0,hollow=false,overdrive=0,odClock=0,bulletTime=0,pointsGain=0;
    const OVERDRIVE_EVERY=60,OVERDRIVE_TIME=15,pierced=[];
    // Arterial spurts from fresh stumps: a capped list, each pumps for 2.4 s.
    const spurts=[],spurtAt=new THREE.Vector3(),spurtFrom=new THREE.Vector3(),spurtDir=new THREE.Vector3(),gibCenter=new THREE.Vector3();
    let goreTime=0;
    const banner=(text,partner=false)=>emit('banner',{text,partner});
    // Stage caps are cumulative and independent of wave size. Nothing from
    // the next stage can enter the current one before the actual crossing.
    function spawnLimit(){
      if(training)return waveEnd;
      if(lift&&(lift.riding||world.sectorAt(waveAnchor())!==sectors[stage]))return spawned;
      return Math.min(waveEnd,quotas[stage]);
    }
    function objective(){
      if(journey)return 'Vai: '+(journey.gates[stage]||journey.leave);
      if(lift)return "Prendi l'Ascensore -> Piano "+(stage+2);
      if(world.kind==='house')return 'Esci in Giardino!';
      if(world.kind==='ship')return 'Sali sul Ponte Scoperto!';
      return 'Attraversa il passaggio';
    }
    // Missions: stay next to a point, hold an area or break an object. Any
    // living survivor can do it; progress on a point fades, an area pauses.
    const tasksLeft=n=>tasks?.[n]?tasks[n].reduce((sum,q)=>sum+(q.done?0:1),0):0;
    const onTask=(q,who)=>!!who&&who.hp>0&&Math.abs(who.y-q.y)<1.2&&flat(who,q)<=q.radius;
    function stepTasks(dt){
      if(!tasks||passage||cleared)return;
      const list=tasks[stage];if(!list)return;
      for(let i=0;i<list.length;i++){
        const q=list[i];if(q.done)continue;
        const near=onTask(q,player)||coop&&onTask(q,partner);
        const old=q.progress;
        if(q.prop?.destroyed)q.progress=1;
        else if(near)q.progress=Math.min(1,q.progress+dt/q.seconds);
        else if(q.kind!=='hold')q.progress=Math.max(0,q.progress-dt*.5);
        if(q.progress<1){if((old*20|0)!==(q.progress*20|0))notify();continue}
        if(q.prop&&!q.prop.destroyed){
          const debris=world.breakProp?.(q.prop.id);
          if(debris)fx?.propDebris?.(debris.center,debris.materialType,debris.count,debris.origin,debris);
        }
        world.completeTask(stage,i);
        emit('task',{at:{x:q.x,y:q.y,z:q.z},left:tasksLeft(stage)});
        const left=tasksLeft(stage);
        banner(left?q.label+': '+(list.length-left)+' / '+list.length:'Missione completata');
        notify();
      }
      tryPassage();
    }
    function tryPassage(){
      if(!passage&&stage<quotas.length-1&&kills>=quotas[stage]&&!tasksLeft(stage))openPassage();
    }
    function nextTask(who){
      const list=!passage&&!cleared&&tasks?.[stage];if(!list)return null;
      let best=null,range=Infinity;
      for(const q of list){if(q.done)continue;const d=flat(q,who);if(d<range){range=d;best=q}}
      return best;
    }
    function taskText(who){
      const q=nextTask(who);if(!q)return '';
      const list=tasks[stage],done=list.length-tasksLeft(stage);
      const pct=q.progress>0?' · '+Math.floor(q.progress*100)+'%':'';
      return q.label+(list.length>1?' '+done+'/'+list.length:'')+pct;
    }
    function openPassage(){
      passage=true;
      if(lift)world.unlockLift(stage+1);else world.openSectorGate();
      squads=[];recentSites=[];previousAnchors=null;nextSpawn=.1;
      banner(lift?objective():'Obiettivo: '+objective());
      notify();
    }
    // Read the active hero on demand so a switch in pause applies immediately.
    // Presets are relative to the starting hero, never to the last selection.
    function heroFactor(owner=player){
      const bonus=owner.heroBonus;
      return bonus===.03||bonus===.06?1+bonus:1;
    }
    // 2.0 (docs/V2_0.md §2.6): owner.stats from the upgrades when present
    // (damage, speed), otherwise the hero bonus above.
    function statFactor(owner=player,key='dmg'){
      const v=owner?.stats?.[key];
      return Number.isFinite(v)&&v>0?v:heroFactor(owner);
    }
    // Shots, blades, blades thrown and the fury: upgrades × «Danno doppio».
    function damageFactor(gear){return statFactor(gear.owner,'dmg')*(gear.power?PW.damage(gear.power):1)}
    // Walking: upgrades × «Super velocità» (×1.6, total capped at 2), × 1.15 in the fury.
    function moveFactor(gear,samurai){
      let f=statFactor(gear.owner,'spd');
      if(gear.power&&PW.speed(gear.power)>1)f=Math.min(2,f*PW.speed(gear.power));
      if(samurai&&gear.moves.fury>0)f*=MOVES.furySpeed;
      return f*(coop||gear.sword?1:kit[gear.activeWeapon]?.walk||1);
    }
    // The blade burns in the overdrive or with the «Lama ardente» power-up.
    const flameOn=gear=>overdrive>0||!!gear?.power&&PW.blade(gear.power);
    const reloadTime=id=>kit[id].reload*(!coop&&economy.has('speed')?.75:1);
    function reloadProgress(m){
      return m&&m.duration>0&&m.until>age?clamp(1-(m.until-age)/m.duration,0,1):-1;
    }
    const maxReserve=id=>Math.round((kit[id].maxReserve||0)*(!coop&&economy.has('belt')?1.5:1));
    const spreadFactor=()=>!coop&&economy.has('laser')?.5:1;
    const overdriving=gear=>overdrive>0&&gear.activeWeapon==='launcher';
    const npcs=[], targets=[], marker=new THREE.Group(), pools=new Map(), corpses=[];
    let targetHits=0,lastFallUntil=0;
    const group=new THREE.Group();
    group.name='Arcade';scene.add(group);
    const fx=window.ArcFX?.createWorldFX(scene,world);
    let cuts=host.sword||mate?.sword?window.UTSwordFX?.create(scene,world,fx):null;
    let waveFX=host.sword||mate?.sword?window.UTWaveFX?.create(scene,world,fx):null;
    function setSword(on,style=player.swordStyle){
      if(coop||finished)return false;
      const swap=on&&host.moves&&host.moves.style!==(style===1?1:0);
      if(host.sword===on&&!swap)return true;
      if(bulletCam.active)return false;
      if(host.sword===on){
        // From one sword hero to the other: same weapon, other moves.
        dropPins(host);host.slashProgress=-1;host.slash=3;host.struck.clear();MOVES.cancel(host.moves);host.charge=-1;host.moves.fury=0;
        player.swordStyle=style===1?1:0;syncMoves(host);notify();return true;
      }
      if(on)player.swordStyle=style===1?1:0;
      dropPins(host);
      host.sword=player.sword=on;
      host.slashProgress=-1;host.struck.clear();
      if(host.moves)MOVES.cancel(host.moves);
      host.charge=-1;
      if(on){
        cuts??=window.UTSwordFX?.create(scene,world,fx);
        waveFX??=window.UTWaveFX?.create(scene,world,fx);
        host.sheathed=overdrive>0?host.odPrev:host.activeWeapon;
        host.activeWeapon='sword';
      }else{
        host.odPrev=host.sheathed;
        host.activeWeapon=overdrive>0?'launcher':host.sheathed;
      }
      notify();return true;
    }
    const flightEnd=.75,closeEnd=flightEnd+.45,returnEnd=closeEnd+.25;
    const bulletCam={active:false,elapsed:0,phase:'off',simTimeScale:1,interval:total<50?10:15,
      start:new THREE.Vector3(),end:new THREE.Vector3(),direction:new THREE.Vector3(),position:new THREE.Vector3(),
      flight:0,back:0,targetId:null,impacted:false};
    // A single shot can hit several actors. Keep their original hit order
    // across the cut, including any impacts following the milestone kill.
    // Queued data outlives the ray, the pellet batch and the projectile slot.
    // Include independent ambushes in simultaneous contacts, never in the quota.
    // The open world never has more live actors than its cap: size by that, not by the 6-wave total.
    const pendingHits=Array.from({length:(open?capacity+4:total)+MAX_BOSSES+MAX_PROPS/2},()=>({contact:makeContact(),opts:{at:new THREE.Vector3()}}));
    const pendingBurst={active:false,at:new THREE.Vector3(),flight:new THREE.Vector3(),hasFlight:false};
    let pendingCount=0,advancingCam=false;
    player.invulnerable=false;
    // Per-session motion. Return one reusable velocity pair; world.move is the
    // sole collision resolver for walking, sprinting and the rolling arc.
    const STAMINA_MAX=6,SPRINT_FACTOR=1.42,ROLL_DURATION=.42,ROLL_DISTANCE=3.3,
      ROLL_GUARD=.34,ROLL_COOLDOWN=1.15;
    /* The Samurai's film moments (docs/SAMURAI.md). About one lethal cut in
     * four leaves the body standing before it slides apart; one kill in ten
     * and one impalement in five also slow the world down for a moment. Only
     * for bodies the camera is looking at, and never slowed in co-op. */
    const slow={active:false,time:0,span:0,scale:1,targetId:null,at:new THREE.Vector3(),glance:0};
    let stillness=.6,killsToSlow=5,pinsToSlow=2;
    function beginSlow(span,scale,e){
      if(coop||bulletCam.active||window.UTAccess?.bulletCam===false)return false;
      slow.active=true;slow.time=0;slow.span=span;slow.scale=scale;slow.targetId=e.id;slow.at.set(e.p.x,e.p.y,e.p.z);
      emit('slowMotion',slow);return true;
    }
    // Real seconds in, speed of the simulation out (1 = normal).
    function stepSlow(real){
      if(!slow.active)return 1;
      if(finished||player.hp<=0||bulletCam.active||(slow.time+=real)>=slow.span){slow.active=false;return 1}
      const u=Math.min(clamp(slow.time/.09,0,1),clamp((slow.span-slow.time)/.55,0,1));
      return 1-(1-slow.scale)*u*u*(3-2*u);
    }
    function onStage(gear,e){
      const dx=e.p.x-gear.owner.x,dz=e.p.z-gear.owner.z,d=Math.hypot(dx,dz);
      return d<6&&(d<.6||(dx*Math.sin(gear.slashYaw)+dz*Math.cos(gear.slashYaw))>.3*d);
    }
    // Seconds this body stays on its feet after a lethal cut (0: falls now).
    function standAfterCut(gear,e,weight){
      stillness+=.27*weight;killsToSlow--;
      if(!onStage(gear,e))return 0;
      if(killsToSlow<=0&&!gear.guest&&beginSlow(2.9,.28,e)){
        killsToSlow=8+Math.floor(cosmetic()*5);stillness=0;return .17;
      }
      if(stillness<1)return 0;
      stillness=.3*cosmetic();
      const wait=.7+.4*cosmetic();
      // At full speed the camera only leans out to see past the hero's back.
      if(!gear.guest&&!slow.active){slow.at.set(e.p.x,e.p.y,e.p.z);slow.glance=wait+1}
      return wait;
    }
    const newMotion=()=>({vx:0,vz:0,stamina:STAMINA_MAX,sprinting:false,exhausted:false,
      rolling:false,rollProgress:0,rollYaw:0,rollCooldown:0,iframe:false,
      rollTime:0,rollX:0,rollZ:0,regenDelay:0});
    const motion=newMotion(),mateMotion=coop?newMotion():null;
    // Integral of the velocity curve. Difference of endpoints keeps the
    // distance exact even when the last step spans just part of the roll.
    function rollTravel(t){return ROLL_DISTANCE*t*t*(3-2*t)}
    function movePlayer(dt,input,yaw){return advanceMotion(player,motion,dt,input,yaw)}
    function movePartner(dt,input,yaw){return coop?advanceMotion(partner,mateMotion,dt,input,yaw):null}
    // Metres a thrust may still run: it stops a blade short of the first body
    // ahead instead of passing through the victim.
    function thrustRoom(gear){
      const o=gear.owner,sn=Math.sin(gear.slashYaw),cs=Math.cos(gear.slashYaw);
      let room=Infinity;
      for(const e of npcs){
        if(e.hp<=0||e.falling||Math.abs(e.p.y-o.y)>1.2)continue;
        const tx=e.p.x-o.x,tz=e.p.z-o.z,u=tx*sn+tz*cs;
        if(u>0&&Math.abs(tx*cs-tz*sn)<.5)room=Math.min(room,Math.max(0,u-1.05));
      }
      return room;
    }
    function advanceMotion(owner,m,dt,input,yaw){
      const gear=owner===player?host:mate,samurai=!!(gear.moves&&gear.sword);
      if(coop&&owner.hp<=0){
        input.roll=false;m.sprinting=m.rolling=m.iframe=false;m.vx=m.vz=m.rollProgress=0;
        // A downed swordsman drops any charge, so a revive never unleashes it.
        if(samurai){MOVES.cancel(gear.moves);gear.charge=-1;input.swordTap=input.dash=input.parry=input.kunai=input.fury=false}
        return m;
      }
      if(!(dt>0)||finished){m.vx=m.vz=0;return m}
      const ix=input.x||0,iy=input.y||0,len=Math.hypot(ix,iy);
      const directed=len>.06,canMove=!bulletCam.active&&!riding(owner);
      const wantsRun=directed&&!!(input.sprint||(input.joystickEdge??(len>=.90)));
      // Undirected input never sprints, so an idle stick has zero magnitude.
      const magnitude=directed?Math.min(1,len):0;
      const side=directed?ix/len:0,forward=directed?iy/len:1;
      const sy=Math.sin(yaw),cy=Math.cos(yaw);
      const dx=sy*forward-cy*side,dz=cy*forward+sy*side;
      // Edge-triggered: a tap during cooldown never queues a later roll.
      if(input.roll){
        input.roll=false;
        if(canMove&&!m.rolling&&m.rollCooldown<=1e-8&&!owner.vy){
          m.rollX=dx;m.rollZ=dz;m.rollTime=0;m.rollYaw=Math.atan2(dx,dz);
          m.rolling=true;m.rollCooldown=ROLL_COOLDOWN;
        }
      }
      m.rollCooldown=Math.max(0,m.rollCooldown-dt);
      if(m.rollCooldown<1e-8)m.rollCooldown=0;
      // The sword reads the same controls after the roll edge, so a roll
      // started this tick cancels a charge or a stroke before it begins.
      if(samurai)swordControl(gear,m,dt,input,yaw,dx,dz,directed);
      // The fury's whirlwind is a free walk (×1.15), not a planted stroke.
      const whirl=samurai&&gear.slash===kitOf(gear).TURBINE&&gear.slashProgress>=0;
      const attacking=gear.slashProgress>=0&&!whirl||gear.charge>=0;
      const sprint=canMove&&!attacking&&wantsRun,freeRun=!!gear.power&&PW.speed(gear.power)>1;
      // The Samurai's slow return to the guard gives way to the stick.
      if(samurai&&gear.slash>=MOVES.count&&!whirl&&gear.slashProgress>=MOVES.moves[gear.slash].chain&&magnitude>.35&&canMove&&
         !gear.moves.buffer&&!input.fire){gear.slashProgress=-1;gear.struck.clear();syncMoves(gear)}
      const dashing=samurai&&gear.slashProgress>=0&&gear.slash>=MOVES.first&&!!MOVES.moves[gear.slash].dash;
      m.sprinting=false;
      if(m.rolling){
        const prev=m.rollTime/ROLL_DURATION;
        m.rollTime=Math.min(ROLL_DURATION,m.rollTime+dt);
        const t=m.rollTime/ROLL_DURATION;
        const velocity=(rollTravel(t)-rollTravel(prev))/dt;
        m.vx=m.rollX*velocity;m.vz=m.rollZ*velocity;
        m.iframe=m.rollTime+1e-9<ROLL_GUARD;
        m.rolling=m.rollTime+1e-9<ROLL_DURATION;
        m.rollProgress=m.rolling?t:0;
      }else if(dashing){
        // Iaido and dash: the move's own curve, along the stroke heading.
        // world.move (14 cm substeps) keeps the run out of walls.
        m.iframe=false;
        const from=gear.slashProgress,to=Math.min(1,from+dt/MOVES.duration(gear.slash,gear.moves.tier));
        let run=canMove?MOVES.dashStep(gear.slash,from,to,gear.used)/dt:0;
        if(run>0&&(MOVES.moves[gear.slash].impale||MOVES.moves[gear.slash].stop))run=Math.min(run,thrustRoom(gear)/dt);
        m.vx=Math.sin(gear.slashYaw)*run;m.vz=Math.cos(gear.slashYaw)*run;
        m.regenDelay=Math.max(m.regenDelay,.3);
      }else{
        m.iframe=false;
        if(sprint&&(freeRun||!m.exhausted&&m.stamina>0)){
          // «Super velocità»: the sprint costs no stamina.
          m.sprinting=true;
          if(!freeRun){m.stamina=Math.max(0,m.stamina-dt);m.regenDelay=.45}
          if(!freeRun&&m.stamina<1e-8){m.stamina=0;m.exhausted=true}
        }else{
          // Ease off or stop after exhaustion, avoiding automatic repeat sprints.
          const rest=m.exhausted&&wantsRun?0:Math.max(0,dt-m.regenDelay);
          m.regenDelay=Math.max(0,m.regenDelay-dt);
          m.stamina=Math.min(STAMINA_MAX,m.stamina+rest);
          if(m.stamina>=1.5)m.exhausted=false;
        }
        const factor=moveFactor(gear,samurai);
        // Charging the Iaido or holding a parry is a slow, planted walk.
        const guarded=gear.charge>=0||samurai&&gear.slashProgress>=0&&gear.slash===MOVES.PARRY;
        const maxSpeed=factor*(guarded ? (MOVES?.chargeWalk??.35) : attacking ? .52 : 1)*(2.10+.75*Math.max(0,forward)+.30*Math.min(0,forward))*
          (!coop&&economy.has('speed')?1.3:1)*(m.sprinting?SPRINT_FACTOR:1);
        const speed=!canMove||magnitude<=.06?0:maxSpeed*Math.pow((magnitude-.06)/.94,1.28);
        const dvx=dx*speed-owner.vx,dvz=dz*speed-owner.vz;
        const change=Math.min(1,dt*factor*(speed?8.8:12.5)/Math.max(.00001,Math.hypot(dvx,dvz)));
        m.vx=owner.vx+dvx*change;m.vz=owner.vz+dvz*change;
      }
      owner.invulnerable=bulletCam.active||m.iframe||!!gear.power&&PW.invulnerable(gear.power)||
        samurai&&gear.slashProgress>=0&&MOVES.invulnerable(gear.slash,gear.slashProgress);
      return m;
    }
    const bodyPieces=window.ArcLooseHands?.create(scene,world,p=>fx?.pool?.(p.x,p.y,p.z,.26+cosmetic()*.12,4));
    // The fallen are ragdolls: they drop with the blow, and later shots or blasts move them again.
    const rags=window.ArcRagdoll?.createSystem(world,(x,z,y)=>groundFoot(x,z,y));
    const RAG_FORCE=window.ArcRagdoll?.IMPULSE||{};
    const geometry = {
      orb:new THREE.IcosahedronGeometry(1,1),
      ring:new THREE.RingGeometry(.87,1,32), beacon:new THREE.ConeGeometry(.19,.42,5),
      board:new THREE.CircleGeometry(.49,32),post:new THREE.CylinderGeometry(.035,.045,1.08,8)
    };
    const effectMaterial = (color) => new THREE.MeshBasicMaterial({color,transparent:true,opacity:.85,depthWrite:false,side:THREE.DoubleSide});
    const markerMat=effectMaterial(0x61eed0);
    // At most six game projectiles can coexist at 45 / 16 s of travel and a
    // 0.55 s cooldown. Keep two additional slots and all vectors across reloads.
    const boltMat=effectMaterial(kit.launcher.color);
    const bolts=Array.from({length:coop?16:8},()=>{
      const mesh=new THREE.Mesh(geometry.orb,boltMat);
      mesh.scale.setScalar(.095);mesh.visible=false;group.add(mesh);
      return {mesh,dir:new THREE.Vector3(),start:new THREE.Vector3(),end:new THREE.Vector3(),
        impact:new THREE.Vector3(),distance:0,power:kit.launcher.power,factor:1,guest:false};
    });
    let nextBolt=0;
    const shotOrigin=new THREE.Vector3(),shotRay=new THREE.Vector3(),shotChest=new THREE.Vector3(),
      shotEnd=new THREE.Vector3(),shotInto=new THREE.Vector3(),shotBlock=new THREE.Vector3(),
      blastProbe=new THREE.Vector3(),blastCenter=new THREE.Vector3();
    const exitPoint=validPoint(world.exit) ? world.exit : null;
    if (exitPoint) {
      marker.position.set(exitPoint.x,exitPoint.y+.055,exitPoint.z);
      const ring=new THREE.Mesh(geometry.ring,markerMat);
      ring.rotation.x=-Math.PI*.5;ring.scale.setScalar(.87);
      const arrow=new THREE.Mesh(geometry.beacon,markerMat);arrow.rotation.z=Math.PI;arrow.position.y=1.65;
      marker.add(ring,arrow);marker.visible=false;group.add(marker);
    }
    const finalLevel=!training&&(level<=9?level%3===0:duel);
    const finishAtExit=(finalLevel||!!journey)&&!!exitPoint;
    const groundFoot=(x,z,y)=>typeof world.footHeight==='function' ? world.footHeight(x,z,y) : world.support(x,z,y);
    const canSee=(a,b)=>world.clearLine(a,b);
    // The HUD, wave size and spawn cap only consider scheduled enemies.
    const liveCount=()=>npcs.reduce((n,e)=>n+(e.hp>0&&!e.isExtra?1:0),0);
    const emit=(type,payload={})=>{ if(effect)effect(type,payload) };
    const enemyVoices=seeded(level*31103+37),entryDraw=seeded(level*13591+(training?11:53));
    const propOrigin=new THREE.Vector3(),propDir=new THREE.Vector3(),propEdge=new THREE.Vector3();
    const healthBars=window.UTEncounters.eliteBars(group,capacity+1);
    // Armoured, Brute and Sentinel bars reuse the elite sprites through fixed
    // proxies lifted to each body's scaled height (no allocation per frame).
    const heavyBars=open?window.UTEncounters.eliteBars(group,6):null;
    const heavyList=[],heavyProxies=open?Array.from({length:6},()=>({isElite:true,hp:0,maxHp:1,model:null,p:{x:0,y:0,z:0}})):null;
    function updateHeavyBars(){
      let n=0;
      for(const e of npcs){
        if(n===heavyProxies.length)break;
        if(!e.heavy||e.isBoss||e.hp<=0)continue;
        const q=heavyProxies[n];heavyList[n++]=q;
        q.hp=e.hp;q.maxHp=e.maxHp;q.model=e.model;
        q.p.x=e.p.x;q.p.z=e.p.z;q.p.y=e.p.y+1.66*(e.scale||1)+.42-2.06;
      }
      heavyList.length=n;heavyBars.update(heavyList);
    }
    const scratchA=new THREE.Vector3(),scratchB=new THREE.Vector3();
    const clawContact={direction:new THREE.Vector3(),normal:new THREE.Vector3(),at:new THREE.Vector3(),zone:'shoulders',capsuleT:.5};
    const bosses=[];
    if(open){
      // Wave 6: the level 13 parliamentarian and the final rival (docs §3).
      bosses.push(prepareBoss(window.UTRoster.levelBosses.find(b=>b.levelGlobalIndex===13),0));
      bosses.push(prepareBoss(window.UTRoster.finalRival,1));
    }else if(!training){
      bosses.push(prepareBoss(window.UTRoster.levelBosses.find(b=>b.levelGlobalIndex===level),0));
      if(duel)bosses.push(prepareBoss(window.UTRoster.finalRival,1));
    }
    let arrivalPending=!training,retryArrival=0;
    function focusedBoss(){
      if(arrivalPending)return null;
      if(bosses[0]?.hp>0)return bosses[0];
      return bosses[1]?.hp>0?bosses[1]:null;
    }
    function secondBoss(){
      return !arrivalPending&&pairBosses&&bosses[0].hp>0&&bosses[1].hp>0?bosses[1]:null;
    }
    function flushTaunt() {
      if(tauntBatch>0)return;
      for(const gear of inventories){
        const prev=gear.tauntKills,next=gear.personalKills;gear.tauntKills=next;
        for(let n=prev-prev%3+3;n<=next;n+=3)emit('taunt',{kills:n,partner:gear.guest});
      }
    }
    const lootSeed=pickupSeed(world,level,training);
    const ammoRandom=seeded(lootSeed+239),collectRandom=seeded(lootSeed+1429);
    const drops=createAmmoDrops(group,groundFoot,seeded(lootSeed+937));
    const loot=createPickups(world,group,coop?world.spawn:player,level,(kind,p,food,value,who)=>{
      const gear=who===partner?mate:host;
      if(gear.sword&&kind!=='health'&&kind!=='lek'&&kind!=='supply')return false;
      if(kind==='supply'){
        // Open-world crate: 40% health, two magazines per finite gun, Lek alone.
        let gained=false;gear.pickupGain=0;
        if(who.hp>0&&who.hp<who.maxHp){const before=who.hp;who.hp=Math.min(who.maxHp,who.hp+who.maxHp*.4);gear.pickupGain=Math.round(who.hp-before);gained=true}
        if(!gear.sword)for(const id of available){
          if(!finiteGun(id))continue;
          const m=gear.magazines[id],room=m?maxReserve(id)-m.reserve:0;
          if(room>0){m.reserve+=Math.min(room,kit[id].capacity*2);gained=true}
        }
        if(!coop){economy.addPoints(SUPPLY_LEK);gained=true}
        if(!gained)return false;
        banner('Cassa di rifornimento'+(coop?'':' · +'+economy.format(SUPPLY_LEK)),gear.guest);
      }else if(kind==='lek'){
        economy.addPoints(value);gear.pickupGain=value;
      }else if(kind==='health'){
        if(who.hp>=who.maxHp||who.hp<=0)return false;
        const before=who.hp;
        who.hp=Math.min(who.maxHp,who.hp+who.maxHp*food.tierPct);
        gear.pickupGain=who.hp-before;
      }else if(kind==='akAmmo'){
        if(!ak47UnlockedInStage)return false;
        const m=gear.magazines.ak;if(!m||m.reserve>=maxReserve('ak'))return false;
        gear.pickupGain=Math.min(25,maxReserve('ak')-m.reserve);
        if(gear.pickupGain<=0)return false;
        m.reserve+=gear.pickupGain;
      }else{
        if(gear.specialAmmo>=6)return false;
        gear.pickupGain=Math.min(3,6-gear.specialAmmo);gear.specialAmmo+=gear.pickupGain;
        if(overdrive>0)gear.odPrev='shotgun';
        else{if(gear.activeWeapon!=='shotgun')gear.lastStandard=gear.activeWeapon;gear.activeWeapon='shotgun'}
      }
      gear.pickupSerial++;gear.lastPickup=kind;gear.pickupFood=food;
      emit('pickup',{partner:gear.guest,kind,food,gain:gear.pickupGain,hp:who.hp,at:{x:p.x,y:p.y,z:p.z}});notify();return true;
    },seeded(lootSeed+107),seeded(lootSeed+589),groundFoot);
    function finiteTotal(gear) {
      let n=0;for(const id of available)if(finiteGun(id)){const m=gear.magazines[id];n+=m.rounds+m.reserve}return n;
    }
    function bossCaption(boss){
      return boss.phase===2?boss.bossName:(boss.recipe.hudName||boss.bossName);
    }
    function state(gear=host) {
      const other=gear===host?mate:host,player=gear.owner,partner=other?.owner,movement=gear.guest?mateMotion:motion;
      const {activeWeapon,magazines,specialAmmo,pickupSerial,lastPickup,pickupGain,pickupFood,personalKills}=gear;
      const mateMag=other?.magazines[other.activeWeapon];
      const sector=world.sectorAt(player),floor=sectors.indexOf(sector);
      const boss=focusedBoss(),rival=secondBoss(),bossActive=!!boss;
      const next=stage<quotas.length-1,unlocked=next&&(journey?passage:kills>=quotas[stage]);
      const bossHere=bossActive&&(boss.falling?boss.plan.targetFloor===floor:world.sectorAt(boss.p)===sector);
      const recall=!!lift&&!training&&floor<stage&&!bossHere;
      const aboard=riding(player),crossing=unlocked||recall||aboard;
      const target=!crossing||aboard?null:journey?world.crossing:lift?world.liftTarget(player):world.sectorGate.targets[0];
      const hint=aboard?'In salita · Piano '+(lift.to+1):
       recall?(lift.floor===floor&&lift.phase==='open'?"Prendi l'Ascensore -> Piano "+(lift.top+1):
        lift.phase==='open'||lift.phase==='locked'?'Richiama l’ascensore':'Ascensore in arrivo'):crossing?objective():'';
      const mission=crossing||bossActive?null:nextTask(player);
      const zoneName=journey?journey.names[floor]||journey.title:lift?'Piano '+(floor+1):world.kind==='ship'?(sector==='A'?'Stiva':sector==='B'?'Ponte scoperto':'Scala'):
       world.kind==='house'?(sector==='A'?'Villa':'Giardino'):parliament?'Parlamento':sector==='B'?'Zona 2':'Zona 1';
      const waitingMate=coop&&(cleared&&atExit(player)&&!atExit(partner)||!!lift?.waitingMate);
      const mag=magazines[activeWeapon],od=overdriving(gear),endless=od||!finiteGun(activeWeapon);
      const ammoTable={};if(!gear.sword)for(const id of available){const m=magazines[id];ammoTable[id]=[m.rounds,m.reserve]}
      const out={hp:player.hp,maxHp:player.maxHp,pickupFood,
        sword:gear.sword,slash:gear.slash,slashProgress:gear.slashProgress,flaming:gear.sword&&flameOn(gear),
        swordCharge:gear.sword?gear.charge:-1,counterReady:!!gear.moves&&gear.sword&&gear.moves.counter>0,
        dashCooldown:gear.moves&&gear.sword?gear.moves.cooldown:0,
        // Percentage, like the co-op pose (coop-game percent()): the HUD bar reads 0..100 (2.0 Vita upgrades).
        mateHp:partner?(partner.hp>0?Math.max(1,Math.min(100,Math.round(100*partner.hp/(partner.maxHp>0?partner.maxHp:100)))):0):0,down:coop&&player.hp<=0,mateDown:coop&&partner.hp<=0,
        revive:coop&&player.hp<=0?reviveTime/2:0,mateRevive:coop&&partner.hp<=0?reviveTime/2:0,
        personalKills,mateKills:other?.personalKills||0,mateWeapon:other?.activeWeapon,
        mateAmmo:other?.activeWeapon==='shotgun'?other.specialAmmo:mateMag?.rounds||0,mateReload:coop?reloadProgress(mateMag):-1,
        ammo:activeWeapon==='shotgun'?specialAmmo:mag?mag.rounds:0,
        reserve:gear.sword||activeWeapon==='shotgun'?0:endless?Infinity:mag.reserve,ammoTable,
        armor,points:coop?0:economy.points,pointsGain,akUnlocked:!gear.sword&&ak47UnlockedInStage,akKills:gear.sword?0:stagePistolKills,
        overdrive,overdriveIn:Math.max(0,OVERDRIVE_EVERY-odClock),adrenaline:coop?0:economy.adrenaline,bulletTime,
        laser:!gear.sword&&!coop&&economy.has('laser'),hollow:!gear.sword&&hollow,finiteAmmo:gear.sword?0:finiteTotal(gear),ammoBoxes:drops?.count||0,
        reloading:!!mag&&mag.until>age,reloadProgress:reloadProgress(mag),reloadDuration:mag?.duration||0,
        capacity:gear.sword?0:kit[activeWeapon].capacity,specialAmmo:gear.sword?0:specialAmmo,pickupSerial,lastPickup,pickupGain,hpPacks:loot?.count('health')||0,shotgunPacks:loot?.count('shotgun')||0,
        level,score,kills,alive:liveCount(),remaining:bossActive?(rival?2:1):Math.max(0,total-kills),total,wave,crossing,
        bulletCam:bulletCam.phase,simTimeScale:bulletCam.simTimeScale,
        stamina:movement.stamina,sprinting:movement.sprinting,rolling:movement.rolling,
        rollCooldown:movement.rollCooldown,rollProgress:movement.rollProgress,
        bossHp:bossActive?boss.hp:0,bossMaxHp:bossActive?boss.maxHp:0,bossFalling:bossActive&&boss.falling,
        bossCharging:bossActive&&boss.charge>0,bossPosition:bossActive?boss.p:null,
        bossName:bossActive?bossCaption(boss):'',bossId:bossActive?boss.recipe.id:null,bossPhase:bossActive?boss.phase:0,
        rivalName:rival?bossCaption(rival):'',rivalId:rival?.recipe.id||null,
        rivalHp:rival?.hp||0,rivalMaxHp:rival?.maxHp||0,rivalPosition:rival?.p||null,
        rivalFalling:!!rival?.falling,rivalCharging:!!rival&&rival.charge>0,
        sectorHalf:next?quotas[stage]:null,sector,zoneName,waitingMate,objective:waitingMate?(cleared?'Aspetta il compagno all’uscita':'Entrate entrambi in ascensore'):hint||(mission?taskText(player):cleared&&journey?journey.leave:''),
        tasking:!!mission,
        waves:training?1:Math.ceil(total/waveSize),weapon:activeWeapon,
        weapons:gear.sword?['sword']:specialAmmo>0?[...available,'shotgun']:available.slice(),mode,
        exitRequired:cleared&&!crossing, exitDistance:cleared ? Math.round(Math.hypot(player.x-exitPoint.x,player.y-exitPoint.y,player.z-exitPoint.z)) : 0,
        targetsOn:targets.length>0, targetHits, destination:crossing?target:cleared?exitPoint:mission?world.taskPoint(mission,player):null};
      heroStatus(out,gear);
      return open?openStatus(out,gear):out;
    }
    // 2.0 HUD fields (docs/V2_0.md §5.4, §6): Skanderbeg's tier moves and fury,
    // the timed power-ups (pw0..pw9 seconds, mask, up to 5 chips) and the
    // upgrade factors in use.
    const pwSeconds=new Float32Array(10),pwTop=new Float32Array(10);
    function heroStatus(out,gear){
      const mv=gear.sword?gear.moves:null;
      out.swordTier=mv?mv.tier:0;out.swordStyle=mv?mv.style|0:0;out.fury=!!mv&&mv.fury>0;
      out.furyGauge=mv?Math.round(mv.furyGauge*1000)/1000:0;out.furyLeft=mv?Math.round(mv.fury*100)/100:0;
      out.furyLock=mv?Math.round(mv.furyLock*100)/100:0;out.kunaiCooldown=mv?Math.round(mv.kunaiCooldown*100)/100:0;
      out.dmgFactor=damageFactor(gear);out.spdFactor=statFactor(gear.owner,'spd');
      const pw=gear.power;
      PW?.numbers(pw,pwSeconds);
      out.powerMask=pw?PW.mask(pw):0;
      out.pw0=PW?pwSeconds[0]:0;out.pw1=PW?pwSeconds[1]:0;out.pw2=PW?pwSeconds[2]:0;out.pw3=PW?pwSeconds[3]:0;out.pw4=PW?pwSeconds[4]:0;
      out.pw5=PW?pwSeconds[5]:0;out.pw6=PW?pwSeconds[6]:0;out.pw7=PW?pwSeconds[7]:0;out.pw8=PW?pwSeconds[8]:0;out.pw9=PW?pwSeconds[9]:0;
      const list=[];
      if(pw){
        const n=PW.top(pw,pwTop);
        for(let i=0;i<n;i++){
          const c=PW.catalog[pwTop[2*i]];
          list.push({kind:c.index,id:c.id,name:c.name,icon:c.icon,color:c.color,seconds:Math.round(pwTop[2*i+1]*10)/10,base:c.seconds});
        }
      }
      out.powers=list;
      return out;
    }
    // A listener that ignores the snapshot (main.js) is not handed a fresh one on every shot.
    function notify() { if(onChange)onChange(onChange.length?state():undefined);lastNotify=age; }
    function finish(won) {
      if(finished)return;
      if(won)loot?.sweep();
      finished=true;notify();
      const s=state();
      if(coop){
        // D4: the host credits its own co-op Lek here; the guest computes the
        // same from its last HUD (ArcCombat.coopLek). Never twice per match.
        s.coopLek=creditCoopLek(won);
        if(s.coopLek)banner('+'+economy.format(s.coopLek)+' guadagnati in co-op');
      }
      if(open){
        // The co-op result is exactly {won,kills,wave,seconds,mode:'open'} (docs §6).
        const seconds=Math.round(age);
        s.won=!!won;s.seconds=seconds;s.result={won:!!won,kills,wave,seconds,mode:'open'};
        s.record=saveOpenRecord(!!won,wave,kills,seconds);
      }
      else if(won&&!training&&!coop){
        // Stars: finished, health never under 35%, and inside the level's time.
        const par=90+Math.round(total*4.5/30)*30+(tasks?tasks.flat().length*10:0);
        s.time=age;s.par=par;s.lowest=lowest;s.headshots=headshots;s.healthy=lowest>=.35;s.quick=age<=par;
        s.stars=1+s.healthy+s.quick;
      }
      if(onFinish)onFinish(won,s);
    }
    let coopCredit=-1;
    // Host share of the co-op Lek (also called by main.js when leaving from the menu).
    function creditCoopLek(won=false){
      if(!coop)return 0;
      if(coopCredit>=0)return coopCredit;
      const cleared=open?(won?OW.WAVES:Math.max(0,wave-1)):0;
      coopCredit=coopLek(host.personalKills,cleared,open);
      if(coopCredit)economy.addPoints(coopCredit);
      return coopCredit;
    }
    const atExit=who=>who.hp>0&&flat(who,exitPoint)<=1.65&&Math.abs(who.y-exitPoint.y)<=.75;
    function checkEnd() {
      // The open world ends from its own wave clock (stepOpen).
      if(open)return;
      if(training || finished || bulletCam.active || kills<total || stage<quotas.length-1 || tasksLeft(stage))return;
      if(arrivalPending){
        if(!lift?.riding&&!waveAnchor().vy&&age>=retryArrival)enterBoss();
        return;
      }
      if(focusedBoss())return;
      if(finishAtExit) {
        if(!cleared){
          cleared=true;marker.visible=true;if(journey?.exitGate)world.openSectorGate();
          if(journey)banner(journey.leave);
          notify();emit('exit',exitPoint);
        }
        if(!atExit(player)||coop&&!atExit(partner))return;
      }
      if(!finishAtExit&&age<lastFallUntil)return;
      finish(true);
    }
    function equip(id,gear=host) {
      if(!gear||gear.sword||coop&&gear.owner.hp<=0)return false;
      if(id==='launcher'||finished||!(available.includes(id)||id==='shotgun'&&gear.specialAmmo>0))return false;
      // The free launcher is forced for the whole overdrive.
      if(overdrive>0)return false;
      if(finiteGun(id)){
        const m=gear.magazines[id];
        if(m.rounds<=0&&m.reserve<=0){banner('MUNIZIONI ESAURITE!',gear.guest);return false}
        gear.lastFinite=id;
      }else if(id!=='shotgun')gear.lastInfinite=id;
      if(id!=='shotgun')gear.lastStandard=id;gear.activeWeapon=id;notify();return true;
    }
    function addWeapon(id,gear=host) {
      if(!SHOP_WEAPONS.includes(id)||available.includes(id))return;
      available.push(id);gear.magazines[id]=magazine(id);if(finiteGun(id)&&!gear.lastFinite)gear.lastFinite=id;
    }
    function startReload(id,guest=false) {
      const gear=guest?mate:host,m=gear.magazines[id];
      if(gear.sword||!m||m.until>age||m.rounds>=kit[id].capacity)return false;
      if(id==='launcher'&&!overdriving(gear))return false;
      if(finiteGun(id)&&m.reserve<=0)return false;
      m.duration=reloadTime(id);m.until=age+m.duration;
      emit('reload',{weapon:id,duration:m.duration,partner:guest});notify();return true;
    }
    function outOfAmmo(id,gear) {
      banner('MUNIZIONI ESAURITE!',gear.guest);
      if(gear.activeWeapon===id&&overdrive<=0){gear.activeWeapon=available.includes(gear.lastInfinite)?gear.lastInfinite:'pistol';gear.lastStandard=gear.activeWeapon}
      notify();
    }
    function reloadPartner(){return coop&&reload(mate)}
    function reload(gear=host) {
      if(coop&&gear.owner.hp<=0)return false;
      if((gear.guest?mateMotion:motion).rolling||bulletCam.active)return false;
      const id=gear.activeWeapon,m=gear.magazines[id];
      if(finished||!m)return false;
      if(finiteGun(id)&&m.reserve<=0&&m.rounds<kit[id].capacity){banner('MUNIZIONI ESAURITE!',gear.guest);return false}
      return startReload(id,gear.guest);
    }
    function startOverdrive() {
      overdrive=OVERDRIVE_TIME-odClock;
      for(const gear of inventories){
        if(gear.sword)continue;
        const m=gear.magazines.launcher;m.rounds=kit.launcher.capacity;m.until=0;m.duration=0;
        gear.odPrev=gear.activeWeapon==='launcher'?gear.lastStandard:gear.activeWeapon;
        gear.activeWeapon='launcher';gear.shotWait=0;
      }
      banner(host.sword?'SPADA INFUOCATA · 15 s':'LANCIAGRANATE · 15 s');emit('overdrive',{on:true});notify();
    }
    function endOverdrive() {
      overdrive=0;
      for(const gear of inventories){
        if(gear.sword)continue;
        const {magazines,lastStandard,lastInfinite}=gear;
        magazines.launcher.until=0;gear.shotWait=0;
        let back=gear.odPrev;
        if(back==='launcher'||back==='shotgun'&&gear.specialAmmo<=0)back=lastStandard;
        if(!(back==='shotgun'||available.includes(back)))back='pistol';
        if(finiteGun(back)&&magazines[back].rounds<=0&&magazines[back].reserve<=0)back=available.includes(lastInfinite)?lastInfinite:'pistol';
        gear.activeWeapon=back;
      }
      banner(host.sword?'La fiamma si è spenta':'Lanciagranate disattivato');emit('overdrive',{on:false});notify();
    }
    function useAdrenaline() {
      if(coop)return false;
      if(motion.rolling)return false;
      if(finished||bulletCam.active||economy.adrenaline<=0)return false;
      economy.setAdrenaline(economy.adrenaline-1);bulletTime=8;
      banner('ADRENALINA · 8 s');emit('adrenaline',{hp:player.hp});notify();return true;
    }
    function shopStatus(){return storeStatus({armor,hollow,finished:finished||coop||host.sword})}
    function buy(id) {
      if(coop)return {ok:false,msg:'Armeria chiusa in co-op'};
      if(host.sword)return {ok:false,msg:'Skanderbeg usa solo la spada.'};
      const result=purchase(id,{armor,hollow,finished});
      if(!result.ok)return result;
      if(kit[id]){
        addWeapon(id);
        if(overdrive>0)host.odPrev=id;else{host.activeWeapon=id;host.lastFinite=id;host.lastStandard=id}
        banner(kit[id].name+' acquistato!');
      }else{
        const a=ACCESSORIES[id];
        if(id==='kevlar')armor=100;
        else if(id==='hollow')hollow=true;
        banner(a.name+(a.scope==='stack'?' aggiunto':' attivato'));
      }
      emit('purchase',{id});notify();return {ok:true};
    }
    function collectAmmo(who) {
      const gear=who===partner?mate:host;
      if(gear.sword)return false;
      const finite=available.filter(finiteGun);if(!finite.length)return false;
      let id=finiteGun(gear.activeWeapon)?gear.activeWeapon:(gear.lastFinite&&available.includes(gear.lastFinite)?gear.lastFinite:finite[0]);
      if(gear.magazines[id].reserve>=maxReserve(id))id=finite.find(w=>gear.magazines[w].reserve<maxReserve(w));
      if(!id)return false;
      const m=gear.magazines[id],gain=Math.min(maxReserve(id)-m.reserve,Math.round(kit[id].capacity*(.85+collectRandom()*.85)));
      if(gain<=0)return false;
      m.reserve+=gain;gear.pickupSerial++;gear.lastPickup='ammo';gear.pickupGain=gain;gear.pickupFood=null;
      banner('+'+gain+' MUNIZIONI ('+kit[id].name+')',gear.guest);
      emit('pickup',{partner:gear.guest,kind:'ammo',gain,weapon:id,hp:who.hp,at:{...who}});notify();return true;
    }
    function maybeDropAmmo(e) {
      if(!available.some(finiteGun)||host.sword&&(!mate||mate.sword))return false;
      let chance=inventories.some(gear=>!gear.sword&&finiteTotal(gear)<=10) ? .75 : .4;
      if(!coop&&economy.has('belt'))chance+=.2;
      if(ammoRandom()>=Math.min(.92,chance))return false;
      drops.add(e.p);return true;
    }
    function unlockAk() {
      if(ak47UnlockedInStage)return;
      ak47UnlockedInStage=true;
      available.splice(1,0,'ak');
      for(const gear of inventories){gear.magazines.ak=magazine('ak');if(!gear.lastFinite)gear.lastFinite='ak'}
      if(!host.sword){banner('AK-47 SBLOCCATO! (50 colpi)');emit('unlock',{weapon:'ak'})}
    }
    function recycle(e) {
      if(e.rag){rags?.remove(e.rag);e.rag=null}
      bodyPieces?.clearActor(e.model);
      e.model.root.visible=false;group.remove(e.model.root);
      if(e.isBoss){e.model.dispose();return}
      e.model.setElite?.(false);
      if(e.kind&&e.kind!=='normal'&&e.kind!=='runner')e.model.setKind?.('normal',1);
      for(let i=spurts.length-1;i>=0;i--)if(spurts[i].e===e)spurts.splice(i,1);
      if(!pools.has(e.lookIndex))pools.set(e.lookIndex,[]);
      pools.get(e.lookIndex).push(e.model);
    }
    // The fallen stay where they drop, frozen in their last pose, with a pool
    // spreading from the torso (and the neck when the head is gone).
    function lay(e) {
      e.corpse=true;
      corpses.push(e);
      while(corpses.length>maxCorpses){
        recycle(corpses.shift());
      }
      // A ragdoll still sliding lays its pool where it comes to rest.
      if(e.rag&&!e.rag.sleeping)e.poolPending=true;else layPools(e);
    }
    function layPools(e) {
      e.poolPending=false;
      const body=e.model.contactBody?.()||standingBody(e.p);
      const torso=body.find(s=>s.zone==='torso'),head=body.find(s=>s.zone==='head'||s.zone==='neck');
      const floor=y=>{const h=groundFoot(e.p.x,e.p.z,e.p.y);return Number.isFinite(h)?h:y};
      if(torso){
        const x=(torso.a.x+torso.b.x)/2,z=(torso.a.z+torso.b.z)/2;
        fx?.pool?.(x,floor(e.p.y),z,.78+cosmetic()*.32,7.5);
      }else fx?.pool?.(e.p.x,floor(e.p.y),e.p.z,.8,7.5);
      if(head||e.model.damageLook?.missing?.('head')){
        const s=head||torso;if(s)fx?.pool?.(s.b.x,floor(e.p.y),s.b.z,.42+cosmetic()*.18,5);
      }
    }
    // Death: the animated rig hands over to the ragdoll from its current pose. The round's
    // impulse strikes the nodes nearest the wound; the knees give way.
    function startRagdoll(e,source,contact,opts) {
      if(!rags||e.rag||e.gibbed)return null;
      const rag=rags.add(e.model,{floor:e.p.y,where:e.p,owner:e,onSleep:settled});
      if(!rag)return null;
      e.rag=rag;e.impulse=0;
      const force=(RAG_FORCE[source]||30)*(hollow&&source!=='sword'?1.35:1);
      const dir=contact.direction;
      if(source==='launcher'){
        const centre=opts?.at||spurtAt.copy(contact.at).addScaledVector(dir,-1.2);
        rag.blast(centre,force,Math.max(2.2,(opts?.blast||0)+1.6));
      }
      rag.impulseAt(contact.at,dir,force);
      // A slight buckle forward at the knees, so the legs fold instead of locking.
      const s=Math.sin(e.yaw),c=Math.cos(e.yaw);
      spurtDir.set(s*.9,-.2,c*.9);
      for(const i of [9,11]){const k=i*3;rag.prev[k]-=spurtDir.x/60;rag.prev[k+1]-=spurtDir.y/60;rag.prev[k+2]-=spurtDir.z/60}
      return rag;
    }
    function settled(rag) {
      const e=rag.owner;
      if(e&&e.corpse&&e.poolPending&&!e.gibbed)layPools(e);
    }
    // Every lying or falling body (not burst) that a shot or blast can still move.
    function ragBodies(out) {
      out.length=0;
      for(const e of npcs)if(e.hp<=0&&e.rag&&!e.gibbed)out.push(e);
      for(const e of corpses)if(e.rag&&!e.gibbed)out.push(e);
      for(const e of props)if(e.rag&&!e.gibbed)out.push(e);
      return out;
    }
    const bodyList=[],corpseEnd=new THREE.Vector3(),burstDir=new THREE.Vector3();
    // The nearest corpse capsule along a ray, within max metres.
    // `skip` lists bodies the same round has already struck (a penetrating
    // round must not hit the zombie it just killed a second time).
    function corpseOnRay(origin,direction,max,skip) {
      let best=max,hit=null,shape=null;
      for(const e of ragBodies(bodyList)){
        if(skip&&skip.includes(e))continue;
        coarse.set(e.p.x,e.p.y+.35,e.p.z).sub(origin);
        const along=coarse.dot(direction);
        if(along< -1.9||along>best+1.9||coarse.lengthSq()-along*along>3.6)continue;
        for(const cap of npcBody(e)){
          const t=capsuleEntry(origin,direction,cap,0);
          if(t<best){best=t;hit=e;shape=cap}
        }
      }
      if(!hit)return null;
      const end=corpseEnd.copy(origin).addScaledVector(direction,best);
      if(!canSee(origin,end))return null;
      return {e:hit,capsule:shape,distance:best,end};
    }
    // A round into a dead body: it jerks, bleeds, may lose a limb, and a trunk
    // torn often enough bursts.
    function hitCorpse(e,power,source,contact,muzzle,guest=false) {
      if(!e.rag||e.gibbed)return;
      if(e.ambush&&wake(e,true)){damage(e,power,source,contact,null,muzzle,damageFactor(guest?mate:host),guest);return}
      e.rag.impulseAt(contact.at,contact.direction,(RAG_FORCE[source]||30)*.8*(hollow?1.35:1));
      const gore=GORE[source]||1,key=zoneGroup(contact.zone);
      const zones=e.zones||(e.zones={}),after=(zones[key]||0)+power*gore*(hollow?1.4:1);zones[key]=after;
      const kind=key==='head'||key==='torso'?key:key.slice(0,-1);
      if(kind==='torso'&&after>=ZONE_LIMIT.torso*1.4&&source!=='launcher'){burstBody(e,contact.direction);return}
      const extra={gore,partner:guest,tier:WOUND_TIER[source]||1,heavy:false,corpse:true,sever:kind!=='torso'&&after>=(ZONE_LIMIT[kind]||999)};
      bodyImpact(e,source,contact,power,null,extra);
      emit('corpseHit',{at:{x:contact.at.x,y:contact.at.y,z:contact.at.z},zone:contact.zone,source});
    }
    // Blow a lying body apart (shared by blasts and repeated shots).
    function burstBody(c,dir) {
      const torso=npcBody(c).find(s=>s.zone==='torso');
      if(torso)gibCenter.lerpVectors(torso.a,torso.b,.5);else gibCenter.set(c.p.x,c.p.y+.3,c.p.z);
      c.gibbed=true;c.model.root.visible=false;c.ambush=false;
      const i=corpses.indexOf(c);if(i>=0)corpses.splice(i,1);
      const j=props.indexOf(c);if(j>=0){props.splice(j,1);hideRebar(c)}
      for(let j=spurts.length-1;j>=0;j--)if(spurts[j].e===c)spurts.splice(j,1);
      const floor=groundFoot(c.p.x,c.p.z,c.p.y);
      tearEffect(gibCenter,dir,Number.isFinite(floor)?floor:c.p.y,22);
      emit('gore',{at:{x:gibCenter.x,y:gibCenter.y,z:gibCenter.z},corpse:true});
      if(i>=0||j>=0)recycle(c);
    }
    // Shock wave on every body still lying within reach.
    function kickBodies(at,force,radius) {
      for(const e of ragBodies(bodyList)){
        if(e.rag.age<.02)continue;
        const d=Math.hypot(e.p.x-at.x,e.p.y+.3-at.y,e.p.z-at.z);
        if(d>radius+1)continue;
        if(!canSee(at,spurtAt.set(e.p.x,e.p.y+.4,e.p.z)))continue;
        e.rag.blast(at,force,radius);
      }
    }
    // Horror props: a body impaled on a wall. `at` is the wall point, `normal` points
    // out of the wall. pins: 'chest' (default), 'arms' (crucified) or 'both'.
    function pinCorpse(at,normal,opts={}) {
      if(!rags||!validPoint(at)||!validPoint(normal))return null;
      let nx=normal.x,nz=normal.z,nl=Math.hypot(nx,nz);if(nl<1e-4){nx=0;nz=1;nl=1}nx/=nl;nz/=nl;
      const i=Number.isInteger(opts.look)?Math.abs(opts.look)%library.length:Math.floor(cosmetic()*library.length);
      const saved=pools.get(i)?.pop(),model=saved||ArcActors.create(library[i],true);
      if(saved){model.damageLook?.reset();model.setElite?.(false)}
      const floor=groundFoot(at.x,at.z,at.y-1.3),standY=at.y-1.34;
      const yaw=Math.atan2(nx,nz);
      // Stand the figure against the wall with its chest on the anchor, then hand over.
      model.update(0,{x:at.x+nx*.16,y:standY,z:at.z+nz*.16,yaw,speed:0,footHeight:()=>standY});
      model.root.visible=true;group.add(model.root);
      const p={x:at.x+nx*.2,y:Number.isFinite(floor)?floor:at.y-1.4,z:at.z+nz*.2};
      if(opts.wounds)oldWounds(model,{x:at.x+nx*.16,y:standY,z:at.z+nz*.16},yaw,opts.wounds);
      const e={p,model,lookIndex:i,archetypeId:model.archetypeId,hp:0,deadTime:1,corpse:true,pinned:true,prop:!!opts.prop,anchor:{x:at.x,y:at.y,z:at.z,nx,nz},yaw,id:-1-corpses.length,zones:{},impactDir:{x:-nx,z:-nz},impactHeight:.7};
      const rag=rags.add(model,{floor:p.y,where:null,owner:e,onSleep:settled});
      if(!rag){model.root.removeFromParent();model.dispose();return null}
      e.rag=rag;
      const pins=opts.pins||'chest';
      const lx=nz,lz=-nx; // the body's left, seen from the wall
      if(pins!=='arms')rag.pin(1,{x:at.x+nx*.2,y:at.y,z:at.z+nz*.2});
      if(pins==='arms'||pins==='both'){
        rag.pin(5,{x:at.x+lx*.78+nx*.07,y:at.y+.32,z:at.z+lz*.78+nz*.07});
        rag.pin(8,{x:at.x-lx*.78+nx*.07,y:at.y+.32,z:at.z-lz*.78+nz*.07});
      }
      // The head drops onto the chest, the knees give a little.
      rag.prev[6]-=nx*1.6/60;rag.prev[8]-=nz*1.6/60;
      for(const k of [27,33]){rag.prev[k]-=nx*.5/60;rag.prev[k+2]-=nz*.5/60}
      if(opts.prop)props.push(e);
      else{
        corpses.push(e);
        while(corpses.length>maxCorpses)recycle(corpses.shift());
      }
      if(opts.blood!==false){
        spurtDir.set(-nx,0,-nz);fx?.splatter?.(spurtAt.set(at.x+nx*.4,at.y,at.z+nz*.4),spurtDir,1.25,1.5);
        if(Number.isFinite(floor))fx?.pool?.(at.x+nx*.35,floor,at.z+nz*.35,.6,6);
      }
      e.poolPending=false;
      emit('pinned',{at:{x:at.x,y:at.y,z:at.z}});
      return e;
    }
    // ---------------------------------------------------------------------------
    // Map bodies are separate from regular waves. Roll after placement so
    // failed wall probes cannot bias the true/dormant split.
    const props=[];
    let rebar=null,rebarCount=0,propClock=0,ambushWoken=0;
    const REBARS=12,rebarObj=new THREE.Object3D(),rebarAxis=new THREE.Vector3(0,1,0),rebarDir=new THREE.Vector3(),zeroMatrix=new THREE.Matrix4().makeScale(0,0,0);
    // Old wounds on a prop body: torn chest, sometimes the head or an arm.
    function oldWounds(model,p,yaw,rng){
      const look=model.damageLook;if(!look)return;
      model.root.updateWorldMatrix(true,true);
      const fx=Math.sin(yaw),fz=Math.cos(yaw);
      const hits=[[1.22,'torso','spine',.16],[1.02,'torso','spine',.15],[1.58,'head','head',.1]];
      for(let n=0;n<hits.length;n++){
        if(n===2&&rng()<.5)continue;
        const [h,zone,bone,d]=hits[n],side=(rng()-.5)*.2;
        const at={x:p.x+fx*d+fz*side,y:p.y+h,z:p.z+fz*d-fx*side},normal={x:fx,y:0,z:fz};
        look.hit({at,normal,direction:{x:-fx,y:0,z:-fz},zone,bone,tier:2+(rng()<.4?1:0),heavy:true,lethal:true});
      }
    }
    function hideRebar(e){
      if(!rebar||!e.rebars)return;
      for(const i of e.rebars)rebar.setMatrixAt(i,zeroMatrix);
      rebar.instanceMatrix.needsUpdate=true;e.rebars=null;
    }
    // A rusty bar from inside the wall out through the body, tipped slightly down.
    function addRebar(e,x,y,z,nx,nz,len=.68){
      if(!rebar){
        rebar=new THREE.InstancedMesh(new THREE.CylinderGeometry(.017,.019,1,6),new THREE.MeshStandardMaterial({color:0x5b2f19,roughness:.86,metalness:.38}),REBARS);
        rebar.count=0;rebar.name='Tondini';rebar.frustumCulled=false;group.add(rebar);
      }
      if(rebarCount>=REBARS)return;
      rebarDir.set(nx,-.12,nz).normalize();
      rebarObj.position.set(x+rebarDir.x*(len/2-.1),y+rebarDir.y*(len/2-.1),z+rebarDir.z*(len/2-.1));
      rebarObj.quaternion.setFromUnitVectors(rebarAxis,rebarDir);rebarObj.scale.set(1,len,1);rebarObj.updateMatrix();
      rebar.setMatrixAt(rebarCount,rebarObj.matrix);(e.rebars||(e.rebars=[])).push(rebarCount);
      rebarCount++;rebar.count=rebarCount;rebar.instanceMatrix.needsUpdate=true;
    }
    function lyingProp(p,yaw,look,rng){
      const i=Math.abs(look)%library.length,saved=pools.get(i)?.pop(),model=saved||ArcActors.create(library[i],true);
      if(saved){model.damageLook?.reset();model.setElite?.(false)}
      model.update(0,{x:p.x,y:p.y,z:p.z,yaw,speed:0,vx:0,vz:0,moving:false,dead:0,footHeight:()=>p.y});
      model.root.visible=true;group.add(model.root);
      // Identical wound treatment before the draw, so appearances give no hint.
      oldWounds(model,p,yaw,rng);
      const e={p:{x:p.x,y:p.y,z:p.z},model,lookIndex:i,archetypeId:model.archetypeId,hp:0,deadTime:1,corpse:true,prop:true,ambush:false,place:{x:p.x,y:p.y,z:p.z},
        yaw,id:-200-props.length,zones:{},impactDir:{x:Math.sin(yaw),z:Math.cos(yaw)},impactHeight:.5};
      const rag=rags.add(model,{floor:p.y,where:e.p,owner:e,onSleep:settled});
      if(!rag){model.root.removeFromParent();model.dispose();return null}
      e.rag=rag;
      // Topple forwards or backwards along the facing, knees giving way.
      const sign=rng()<.5?1:-1;spurtDir.set(Math.sin(yaw)*sign,0,Math.cos(yaw)*sign);
      spurtAt.set(p.x,p.y+1.25,p.z);rag.impulseAt(spurtAt,spurtDir,34+rng()*14);
      for(const k of [27,33]){rag.prev[k]-=spurtDir.x*.8/60;rag.prev[k+2]-=spurtDir.z*.8/60}
      rags.settle(rag);
      props.push(e);layPools(e);
      return e;
    }
    // Placed as a job, one body per frame, so a level start never freezes on them all at once.
    function* placePropsJob(){
      // The open world keeps its draw budget for the waves: no staged bodies.
      if(open)return;
      if(!rags||!Array.isArray(world.rooms)||!world.rooms.length||typeof world.probe!=='function')return;
      // Private stream per run. A supplied seed replays a layout in tests.
      const seed=Number.isFinite(ambushSeed)?ambushSeed:Math.floor(Math.random()*2147483646);
      const H=world.storeyHeight||3.6,rng=seeded(seed+level*7919+world.rooms.length*17);
      const rooms=world.rooms.filter(z=>z.sector!=='corridor'&&z.x2-z.x1>=3&&z.z2-z.z1>=3),doors=world.doors||[],pads=[],taken=[];
      if(!rooms.length)return;
      if(world.spawnSites){
        for(const site of world.spawnSites())pads.push(...site.pads);
        for(const bank of world.foodSites||[])for(const site of world.spawnSites(bank))pads.push(...site.pads);
      }
      const start=world.spawn,exit=world.exit;
      // Never on the start, the exit, a doorway, a spawn pad or another prop.
      function clearOf(p,gap){
        if(start&&Math.abs(start.y-p.y)<1.5&&flat(start,p)<5.2)return false;
        if(exit&&Math.abs(exit.y-p.y)<1.5&&flat(exit,p)<2.8)return false;
        for(const d of doors)if(Math.abs(d.y-p.y)<1&&Math.hypot(d.x-p.x,d.z-p.z)<2)return false;
        for(const q of pads)if(Math.abs(q.y-p.y)<1&&flat(q,p)<1.35)return false;
        for(const q of taken)if(Math.abs(q.y-p.y)<1&&flat(q,p)<gap)return false;
        return true;
      }
      const onFloor=(x,z,y)=>{const f=groundFoot(x,z,y);return Number.isFinite(f)&&Math.abs(f-y)<.03};
      const bySector=new Map(sectors.map(key=>[key,rooms.filter(z=>z.sector===key)]));
      const banks=sectors.filter(key=>bySector.get(key).length);
      if(!banks.length)return;
      function chooseRoom(key){
        const eligible=bySector.get(key);
        return eligible[Math.floor(rng()*eligible.length)];
      }
      // Keep the placement RNG in sync. A co-op guest reserves one extra
      // model per archetype for all sleeping and waking bodies together.
      function propLook(){
        const roll=Math.floor(rng()*library.length);
        return coop?(Math.floor(Math.abs(seed))%library.length+props.length)%library.length:roll;
      }
      function floorBody(key,tries){
        for(let i=0;i<tries;i++){
          const z=chooseRoom(key),y=z.y??z.k*H;
          const p={x:z.x1+1.1+rng()*(z.x2-z.x1-2.2),y,z:z.z1+1.1+rng()*(z.z2-z.z1-2.2)};
          const yaw=rng()*Math.PI*2,ax=Math.sin(yaw)*.9,az=Math.cos(yaw)*.9;
          if(world.sectorAt(p)!==key||!onFloor(p.x,p.z,y)||!clearOf(p,i<tries*.65?6:3))continue;
          if(!world.canSpawnAt(p)||!world.canSpawnAt({x:p.x+ax,y,z:p.z+az})||!world.canSpawnAt({x:p.x-ax,y,z:p.z-az}))continue;
          if(!onFloor(p.x+ax,p.z+az,y)||!onFloor(p.x-ax,p.z-az,y))continue;
          return lyingProp(p,yaw,propLook(),rng);
        }
        return null;
      }
      function wallBody(key){
        for(let i=0;i<48;i++){
          const z=chooseRoom(key),y=z.y??z.k*H;
          const o=propOrigin.set(z.x1+1+rng()*(z.x2-z.x1-2),y+1.78,z.z1+1+rng()*(z.z2-z.z1-2));
          const a=Math.floor(rng()*4)*Math.PI/2,dir=propDir.set(Math.round(Math.sin(a)),0,Math.round(Math.cos(a)));
          const hit=world.probe(o,dir,9);
          if(!hit||hit.kind!=='panel'||hit.distance<.9||Math.abs(hit.normal.y)>.1)continue;
          const panel=hit.solid?.panel;if(panel&&panel.y0+panel.h<o.y+.4)continue;
          const nx=hit.normal.x,nz=hit.normal.z,at={x:hit.point.x,y:o.y,z:hit.point.z};
          const feet={x:at.x+nx*.56,y,z:at.z+nz*.56};
          if(world.sectorAt(feet)!==key||!onFloor(feet.x,feet.z,y)||!world.canSpawnAt(feet)||!clearOf(feet,i<32?6:3))continue;
          let solid=true;
          for(const side of [-.85,.85]){
            const q=propEdge.set(o.x+nz*side,o.y+.3,o.z-nx*side),h=world.probe(q,dir,hit.distance+.3);
            if(!h||h.kind!=='panel'||Math.abs(h.distance-hit.distance)>.05){solid=false;break}
          }
          if(!solid)continue;
          const pins=['chest','chest','both','arms'][Math.floor(rng()*4)],look=propLook();
          const e=pinCorpse(at,{x:nx,y:0,z:nz},{pins,look,prop:true,wounds:rng});
          if(!e)return null;
          e.place=feet;e.p.y=y;
          rags.settle(e.rag);
          if(pins!=='arms')addRebar(e,at.x,at.y-.07,at.z,nx,nz);
          if(pins==='arms'||pins==='both')for(const s of [.78,-.78])addRebar(e,at.x+nz*s,at.y+.32,at.z-nx*s,nx,nz,.42);
          world.bloodStreak?.({...hit,point:{x:at.x,y:at.y-.12,z:at.z}},.52,Math.max(.6,at.y-.12-y));
          return e;
        }
        return null;
      }
      // Draw pairs across sectors, including locked decks. Both poses can
      // wake, and bare rooms simply receive more floor bodies.
      const groups=banks.map(()=>[]);
      for(let pair=0;pair<MAX_PROPS/2;pair++){
        const bank=pair%banks.length,key=banks[bank];
        for(let n=0;n<2;n++){
          const e=(n===0&&world.kind!=='empty'&&wallBody(key))||floorBody(key,100);
          if(!e)continue;
          e.id=-200-props.length;
          taken.push(e.place);groups[bank].push(e);yield;
        }
      }
      // On a very restricted layout keep only an even set of placed bodies.
      for(const group of groups)if(group.length%2){
        const e=group.pop();props.splice(props.indexOf(e),1);
        hideRebar(e);recycle(e);
      }
      const draw=seeded(seed*17+level*233+37);
      const candidates=[];
      for(const group of groups){
        for(let j=group.length-1;j>0;j--){
          const k=Math.floor(draw()*(j+1)),temp=group[k];group[k]=group[j];group[j]=temp;
        }
        candidates.push(...group);
      }
      for(let i=0;i<candidates.length;i++){
        const e=candidates[i];e.ambush=i%2===0;
        if(e.ambush)e.model.prepareRise?.();
      }
      // A few more old runs of blood on the walls.
      for(let n=0,tries=0;n<5&&tries<40;tries++){
        const z=rooms[Math.floor(rng()*rooms.length)],y=z.k*H;
        const o=propOrigin.set(z.x1+1+rng()*(z.x2-z.x1-2),y+1.5+rng()*.7,z.z1+1+rng()*(z.z2-z.z1-2));
        const a=Math.floor(rng()*4)*Math.PI/2,dir=propDir.set(Math.round(Math.sin(a)),0,Math.round(Math.cos(a)));
        const hit=world.probe(o,dir,9);
        if(!hit||hit.kind!=='panel'||Math.abs(hit.normal.y)>.1)continue;
        if(world.bloodStreak?.(hit,.3+rng()*.25,Math.min(o.y-y-.05,.9+rng()*.9)))n++;
      }
    }
    // Keep the fallen pose until the first frame of the rise. Wall bodies
    // land at the clear foothold in front of the panel, never inside it.
    function wake(e,shot){
      if(!e.ambush||finished||cleared||lift?.riding)return false;
      const r=e.rag,pos=r?.pos,wall=!!(e.pinned&&r?.pins.length);
      const p={...e.place};
      if(!wall&&pos){
        const feet={x:(pos[30]+pos[36])*.5,y:e.p.y,z:(pos[32]+pos[38])*.5};
        if(world.canSpawnAt(feet))Object.assign(p,feet);
        else if(world.canSpawnAt(e.p))Object.assign(p,e.p);
      }
      const hp=training?45:44+(level-1)*7;
      e.model.beginRise?.(wall);
      e.ambush=false;
      const i=props.indexOf(e);if(i>=0)props.splice(i,1);
      hideRebar(e);rags.remove(r);
      Object.assign(e,enemyRecord(e.model,e.lookIndex,p,[],hp,9000+ambushWoken++),{
        isExtra:true,corpse:false,prop:false,pinned:false,anchor:null,rag:null,charge:0,
        rising:wall?WALL_RISE:RISE,riseDuration:wall?WALL_RISE:RISE,
        attackTimer:.36,zones:{},limp:null,woke:age,navTimer:0
      });
      enemyTraits(e);
      e.model.root.visible=true;npcs.push(e);
      animate(e,0,0,0,0);
      emit('ambush',{at:{...p},shot:!!shot,wall,runner:false,elite:false});notify();
      return true;
    }
    // A settled body beyond the dense part of the fog can cost several draw
    // calls. Distance only affects drawing, never contact tests or recycling.
    let culledBodies=false;
    const OPEN_BODY_RANGE=38;
    function refreshBodies(){
      const low=!!window.UTQuality?.low;
      if(!low&&!culledBodies&&!open)return;
      const density=scene.fog?.density||0;
      // Under 5% transmission, allowing for the camera boom and body length.
      // The open world hides resting bodies beyond 38 m (about 30% fog there):
      // up to 20 meshes each would otherwise crowd the draw calls.
      const range=open?(low&&density>0?Math.min(OPEN_BODY_RANGE,1.74/density+4):OPEN_BODY_RANGE):low&&density>0?1.74/density+4:Infinity;
      for(const e of corpses){
        if(e.gibbed)continue;
        const dx=e.p.x-player.x,dz=e.p.z-player.z;
        // A body without a ragdoll is already at rest in its last pose.
        const resting=e.rag?e.rag.sleeping:open;
        e.model.root.visible=!resting||dx*dx+dz*dz<range*range;
      }
      culledBodies=low||open;
    }
    function ambushNear(e,p){
      return p.hp>0&&Math.abs(e.p.y-p.y)<.85&&flat(e.p,p)<AMBUSH_RANGE&&visibleAt(e.p,p,1.08);
    }
    function stepProps(dt){
      propClock-=dt;const check=propClock<=0;
      if(check){propClock=.25;refreshBodies()}
      if(!props.length)return;
      const H=world.storeyHeight||3.6;
      for(let i=props.length-1;i>=0;i--){
        const e=props[i];
        if(e.ambush&&!cleared&&!lift?.riding&&(ambushNear(e,player)||coop&&ambushNear(e,partner))&&wake(e,false))continue;
        if(!check)continue;
        // Only bodies on the player's storey and inside the fog's reach are drawn.
        const show=!e.gibbed&&Math.abs(e.p.y-player.y)<H*.8&&flat(e.p,player)<15;
        if(e.model.root.visible!==show)e.model.root.visible=show;
        // A pinned body whose wall has been blown away drops to the floor.
        if(e.pinned&&e.anchor&&e.rag&&e.rag.pins.length){
          const A=e.anchor;spurtAt.set(A.x+A.nx*.35,A.y,A.z+A.nz*.35);spurtDir.set(-A.nx,0,-A.nz);
          const h=world.probe(spurtAt,spurtDir,.6);
          if(!h||h.distance>.5){
            for(const pin of e.rag.pins.slice())e.rag.unpin(pin.i);
            hideRebar(e);e.pinned=false;e.rag.where=e.p;
          }
        }
      }
    }
    function pathBetween(a,b) {
      if(flat(a,b)<.5 && Math.abs(a.y-b.y)<.45)return [b];
      return world.route(a,b)||[];
    }
    // A stationary transformation needs a shorter sightline than a moving
    // wave in the fog. Sample a small arc once per tenth entrance. Prefer a
    // clear view of both the face and the shoulder, in the current sector.
    const revealAngles=[-.24,.26,-.46,.48,0,-.69,.67];
    const revealRanges=[10.4,8.5,12.25];
    function nearTeammate(anchor,p){
      if(!coop)return false;
      const other=anchor===player?partner:player;
      return other.hp>0&&Math.abs(other.y-p.y)<1.8&&flat(other,p)<3.4;
    }
    function mutationEntrance(player){
      if(!world.canSpawnAt||!world.room||!world.floorIndexAt||!world.storeyHeight||player.vy||lift?.riding)return null;
      const sector=world.sectorAt(player);
      if(!training&&sector!==sectors[stage])return null;
      const origin=scratchA.set(player.x,player.y+1.4,player.z);
      const floor=world.floorIndexAt(player.y),y=floor*world.storeyHeight;
      if(Math.abs(y-player.y)>.1)return null;
      const side=(spawned+1)%20===0?-1:1;
      for(const d of revealRanges)for(const angle of revealAngles){
        const yaw=player.yaw+angle*side;
        const p={x:player.x+d*Math.sin(yaw),y,z:player.z+d*Math.cos(yaw)};
        if(world.sectorAt(p)!==sector||!world.canSpawnAt(p)||nearTeammate(player,p))continue;
        if(npcs.some(e=>e.hp>0&&Math.abs(e.p.y-y)<1.70&&flat(e.p,p)<1.65))continue;
        if(props.some(e=>Math.abs(e.p.y-y)<1&&flat(e.p,p)<1.6))continue;
        if(world.doors?.some(door=>Math.abs(door.y-y)<1&&flat(p,door)<2.1))continue;
        if(!canSee(origin,scratchB.set(p.x,y+1.54,p.z))||!canSee(origin,scratchB.set(p.x,y+.94,p.z)))continue;
        const path=pathBetween(p,player);
        if(path.length)return {p,path,site:{label:world.room(p),floor,sector}};
      }
      return null;
    }
    // The host simulates one shared encounter. A downed participant cannot
    // pin the next wave, the mutation or the boss in the previous sector.
    function waveAnchor(){
      if(!coop||partner.hp<=0)return player;
      if(player.hp<=0||world.sectorAt(player)!==sectors[stage]&&world.sectorAt(partner)===sectors[stage])return partner;
      return player;
    }
    function pickSpawn(forRelocation) {
      const player=waveAnchor();
      const reveal=eliteStage&&!forRelocation&&(spawned+1)%10===0;
      if(reveal){
        const entry=mutationEntrance(player);
        if(entry)return entry;
      }
      if(previousAnchors!==world.spawns){
        previousAnchors=world.spawns;
        const anchors=(previousAnchors||[]).filter(validPoint);
        sites=world.spawnSites?world.spawnSites(anchors.length===previousAnchors?.length?previousAnchors:anchors):
          anchors.map((anchor,i)=>({anchor,pads:[anchor],floor:Math.round(anchor.y/3.5),label:'Ingresso '+(i+1)}));
        squads=[];recentSites=[];
      }
      const high=scratchA.set(player.x,player.y+1.35,player.z),ranked=[];
      // Establish three separated approaches before sending the rest of each
      // group. Further waves can reuse rooms after the party has moved on.
      const newGroup=squads.length<Math.min(3,sites.length),vertical=newGroup&&squads.length===2;
      const groupSize=level>=3?3:2;
      const occupied=squads.map(s=>s.site);
      const preferLanding=vertical&&entryDraw()<.54;
      for(const site of sites){
        const a=site.anchor,dx=a.x-player.x,dz=a.z-player.z;
        const planar=Math.max(.01,Math.hypot(dx,dz)),dy=Math.abs(a.y-player.y);
        const group=squads.find(s=>s.site===site);
        let score=entryDraw()*12-Math.min(32,Math.abs(planar-11))*.22;
        if(newGroup){
          if(group)score-=90;
          if(vertical){
            // Start the third group on another level when there is one. An
            // upstairs room and the stair landing lead to different journeys.
            if(dy>1.8)score+=50-Math.max(0,dy-4)*1.6;
            if(preferLanding===!!site.landing)score+=12;
          }else{
            if(dy>1.8)score-=35;
            if(site.landing)score-=10;
          }
          if(squads.length){
            let alignment=-1;
            for(const other of occupied){
              const x=other.anchor.x-player.x,z=other.anchor.z-player.z;
              alignment=Math.max(alignment,(x*dx+z*dz)/(Math.max(.01,Math.hypot(x,z))*planar));
            }
            score+=14*(1-alignment);
          }
          const last=recentSites.lastIndexOf(site);
          if(last>=0)score-=Math.max(0,8-(recentSites.length-1-last));
        }else if(group&&group.count<groupSize){
          score+=48-12*group.count;
        }else if(group)score-=30;
        const pads=[];
        for(const p of site.pads){
          const d=flat(p,player),otherFloor=Math.abs(player.y-p.y)>1.8;
          if((!otherFloor&&d<3.4)||nearTeammate(player,p))continue;
          if(npcs.some(e=>e.hp>0 && Math.abs(e.p.y-p.y)<1.70 && flat(e.p,p)<1.03))continue;
          const visible=canSee(high,scratchB.set(p.x,p.y+1.12,p.z));
          const inFront=(p.x-player.x)*Math.sin(player.yaw)+(p.z-player.z)*Math.cos(player.yaw)>d*.25;
          // A visible reinforcement needs room to approach. In the indoor
          // maps this usually means entering behind a real door or corner.
          if(world.spawnSites && visible&&d<(inFront?12:6.5))continue;
          if(forRelocation&&visible&&(inFront||d<12))continue;
          // Prefer a safe in-view entrance for a transformation.
          const show=reveal&&visible&&inFront&&Math.abs(p.y-player.y)<1.8&&d<19;
          pads.push({p,visible,show,order:entryDraw()+(show?2:visible?0:.45)});
        }
        if(pads.length){
          pads.sort((a,b)=>b.order-a.order);
          ranked.push({site,pads,score:score+(pads[0].show?160:pads[0].visible?0:3)});
        }
      }
      ranked.sort((a,b)=>b.score-a.score);
      for(const entry of ranked)for(const {p} of entry.pads) {
        // A swinging door may now occupy a pad which was clear at map load.
        if(world.canSpawnAt&&!world.canSpawnAt(p))continue;
        const path=pathBetween(p,player);
        if(!path.length)continue;
        if(!forRelocation){
          const group=squads.find(s=>s.site===entry.site);
          if(group)group.count++;else squads.push({site:entry.site,count:1});
          recentSites.push(entry.site);if(recentSites.length>9)recentSites.shift();
          if(squads.reduce((n,s)=>n+s.count,0)>=groupSize*Math.min(3,sites.length))squads=[];
        }
        return {p,path,site:entry.site};
      }
      return null;
    }
    // Only the scheduled deck advances the runner draw and the tenth slot.
    function enemyTraits(e){
      if(open&&!e.isExtra){openTraits(e);return}
      e.isRunner=!e.isExtra&&runnerBag.next();
      e.speedFactor=e.isRunner?1.55:1;e.animRate=e.isRunner?1.43:1;
      e.elite=eliteStage&&!e.isExtra&&(spawned+1)%10===0;
      e.isElite=false;e.mutation=0;e.waiting=0;e.sightCheck=0;
      e.meleeDamage=clawDamage;
      e.nextVoiceAt=e.archetypeId<=5?age:Infinity;
      e.model.setElite?.(false);
      e.kind=e.elite?'elite':e.isRunner?'runner':'normal';e.kindIndex=KIND_INDEX[e.kind];
    }
    // Open-world kinds: the wave's growth times the kind's traits (docs §3).
    // e.kind is assigned by the wave deck before this call.
    function openTraits(e){
      const t=OW.TRAITS[e.kind]||OW.TRAITS.normal,g=openGrowth;
      e.kindIndex=KIND_INDEX[e.kind];
      e.isRunner=e.kind==='runner';e.elite=!!t.mutate;
      e.isElite=false;e.mutation=0;e.waiting=0;e.sightCheck=0;
      e.speedFactor=t.speed*g.speed;e.animRate=Math.min(2.5,t.anim*(1+(g.speed-1)*.5));
      e.maxHp=e.hp=Math.round(e.hp*t.hp*g.hp);
      e.baseDamage=clawDamage*g.dmg;e.meleeDamage=Math.round(e.baseDamage*t.dmg);
      e.scale=t.scale;e.radius=.27*t.scale;e.height=1.66*t.scale;
      e.heavy=!!t.heavy;e.shielded=!!t.shield;e.leapRange=t.leap||0;e.pushes=!!t.push;
      e.leap=0;e.leapCool=1.2;e.hop=0;e.farTime=0;e.immuneAt=0;e.frozen=0;e.slowed=0;
      e.steer||(e.steer={x:0,y:0,z:0});
      e.nextVoiceAt=e.archetypeId<=5?age:Infinity;
      e.model.setElite?.(false);
      e.model.setKind?.(e.kind,t.scale);
      if(e.shielded)e.model.setShield?.(twinPower<=0);
    }
    function mutate(e,dt,player){
      if(!e.mutation){
        e.waiting+=dt;e.sightCheck-=dt;
        // A short, still silhouette before the convulsion. Give an offscreen
        // arrival time to come into view, but never stall a wave behind a wall.
        if(e.waiting<.50)return;
        if(e.waiting<1.95){
          if(e.sightCheck>0)return;
          e.sightCheck=.10;
          const dx=e.p.x-player.x,dz=e.p.z-player.z;
          if(dx*Math.sin(player.yaw)+dz*Math.cos(player.yaw)<.35*Math.hypot(dx,dz)||
             !visibleAt(e.p,player,1.28))return;
        }
      }
      const old=e.mutation,next=old+dt/MUTATION;
      const t=e.mutation=next>1-1e-8?1:next;
      e.model.setEliteProgress?.(t);
      if(old<.23&&t>=.23)emit('eliteMutation',{at:{...e.p},archetypeId:e.archetypeId});
      if(old<.51&&t>=.51){
        const p=propOrigin.set(e.p.x,e.p.y+1.28,e.p.z);
        fx?.light?.(p,2.1,0xe6462c,2.4,12);
        fx?.dust?.(p,2,0x6a2b28);
      }
      if(t<1)return;
      // Preserve every point of damage taken while changing. No resurrection.
      const lost=e.maxHp-e.hp;e.maxHp*=2.8;e.hp=e.maxHp-lost;
      e.isElite=true;e.meleeDamage=(e.baseDamage??clawDamage)*1.3;
      e.navTimer=0;e.attackTimer=.3;e.model.setElite?.(true);
    }
    function spawn() {
      const entry=open?openEntry(null):pickSpawn(false);if(!entry)return false;
      const archetypeId=nextArchetype(),i=archetypeId-1;
      const pool=pools.get(i);
      if(!pool?.length){
        // Reuse a matching old body if earlier gibs left the pool unbalanced.
        const old=corpses.findIndex(c=>c.lookIndex===i&&!c.isBoss);
        if(old<0){remaining++;return false}
        recycle(corpses.splice(old,1)[0]);
      }
      const model=pool.pop();
      model.damageLook?.reset();
      const p={x:entry.p.x,y:entry.p.y,z:entry.p.z};
      const vitality=training?45:44+(tier)*7;
      const e=enemyRecord(model,i,p,entry.path,vitality,spawned);
      if(open)e.kind=openDeck[spawned-waveStart]||'normal';
      enemyTraits(e);
      model.root.visible=true;group.add(model.root);npcs.push(e);animate(e,0,0,0,0);
      spawned++;emit('spawn',{at:{...p},room:entry.site.label,sector:entry.site.sector,floor:entry.site.floor,landing:!!entry.site.landing,runner:e.isRunner,elite:e.elite,archetypeId,kind:e.kind});
      if(open&&e.shielded)sentinelArrived(e);
      notify();return true;
    }
    function enemyRecord(model,i,p,path,hp,id){
      return {p,model,lookIndex:i,archetypeId:library[i].archetypeId,hp,maxHp:hp,id,
        yaw:Math.atan2(player.x-p.x,player.z-p.z),path,goal:{...player},navTimer:.7+(id%3)*.10,
        attackTimer:.9,swing:0,swingSide:id%2,hitTime:0,deadTime:0,nextTouch:0,contactUntil:0,impulse:0,
        impactDir:{x:0,z:1},impactHeight:.6,stuck:0,attempts:0,lastProgress:{...p},progressClock:0,
        speedFactor:1,isRunner:false,animRate:1,vy:0};
    }
    function animate(e,dt,vx,vz,speed) {
      e.model.update(dt,{...e.p,y:e.hop?e.p.y+e.hop:e.p.y,yaw:e.yaw,speed,vx,vz,moving:speed>.045,
        firing:0,dead:Math.min(1,e.deadTime/.69),swing:e.swing,swingSide:e.swingSide,
        hit:e.hitTime,impactDir:e.impactDir,impactHeight:e.impactHeight,footHeight:e.falling?null:groundFoot,
        airborne:e.falling||e.hop>.04,charge:e.charge,limp:e.limp||null,animRate:e.animRate||1,isBoss:e.isBoss,
        isElite:e.isElite,mutation:e.mutation,rise:e.rising>0?1-e.rising/e.riseDuration:undefined,bossPhase:e.phase||0});
    }
    // The global stage selects the encounter.
    function prepareBoss(recipe,slot){
      if(!recipe)throw new Error('Boss non configurato per il livello '+level);
      const base=recipe.visualRecipe.baseArchetype;
      const i=base?library.findIndex(s=>'z'+s.archetypeId===base):(level-1)%library.length;
      const settings={...library[i],sex:'Uomo',build:1,archetypeId:library[i].archetypeId};
      const model=ArcActors.create(settings,true,BOSS_SCALE,{boss:recipe});
      model.damageLook?.prepare?.();
      const fortitude=open?OW.BOSS_FORTITUDE:duel?116:60+(level-1)*6;
      const bossMaxHp=Math.round(pistolBaseDamage*fortitude*(coop?1.2:1));
      const e=enemyRecord(model,i,{x:0,y:0,z:0},[],bossMaxHp,total+slot);
      model.root.name=recipe.displayName;model.root.visible=false;group.add(model.root);
      Object.assign(e,{isBoss:true,kind:'boss',kindIndex:KIND_INDEX.boss,heavy:true,recipe,bossName:recipe.displayName,phase:1,scale:BOSS_SCALE,
        speedFactor:BOSS_SPEED_FACTOR,animRate:BOSS_SPEED_FACTOR,entered:false,falling:false,
        slot,duel:pairBosses,charge:0,nextVoiceAt:Infinity,meleeDamage:duel?Math.round(clawDamage*1.12):clawDamage,
        radius:.27*BOSS_SCALE,height:1.66*BOSS_SCALE,eyeHeight:model.eyeHeight,
        target:new THREE.Vector3(),origin:new THREE.Vector3(),eyes:new THREE.Vector3(),sightTarget:new THREE.Vector3()});
      e.encounter=window.UTEncounters.create(e,{world,player,partner,group,fx,emit,notify,capsuleEntry,
        speed:BOSS_SPEED_FACTOR,hit(contact,amount,at,victim){
          if(!finished&&!riding(victim)&&e.hp>0)hurtPlayer(e,contact,amount,at,false,victim);
        }});
      e.ring=e.encounter.ring;
      return e;
    }
    function enterBoss(){
      // Reserve both landing sites before adding either actor. A crowded
      // entrance must not split the finale into two one-on-one fights.
      for(let i=0;i<bosses.length;i++){
        const e=bosses[i],avoid=i?bosses[0].plan:null;
        const plan=world.planBossDrop(waveAnchor(),e.radius,e.height,avoid);
        if(!plan||(avoid&&flat(plan,avoid)<e.radius*2)){retryArrival=age+.35;return}
        e.plan=plan;
      }
      for(const e of bosses)startFall(e);
      arrivalPending=false;
      for(const e of bosses)emit('bossEnter',{at:e.target,targetFloor:e.plan.targetFloor,maxHp:e.maxHp,bossId:e.recipe.id});
      notify();
    }
    function startFall(e){
      const plan=e.plan;e.entered=e.falling=true;e.fallTime=0;
      e.nextFloor=world.storeys-1;
      e.p.x=plan.x;e.p.y=plan.roofTopY+14;e.p.z=plan.z;
      const target=waveAnchor();e.yaw=Math.atan2(target.x-plan.x,target.z-plan.z);
      e.ring.position.set(plan.x,plan.targetY+.04,plan.z);e.ring.visible=true;
      e.target.set(plan.x,plan.targetY,plan.z);
      e.model.root.visible=true;npcs.push(e);animate(e,0,0,0,0);
    }
    function stepBossFall(e,dt){
      const plan=e.plan;
      e.fallTime+=dt;
      const y=Math.max(plan.targetY,plan.roofTopY+14-12*e.fallTime*e.fallTime);
      // A long frame can cross several floors. Break each exactly once,
      // from the roof down, without passing the landing to the blast system.
      while(e.nextFloor>plan.targetFloor&&y<=e.nextFloor*world.storeyHeight){
        const k=e.nextFloor--,out=world.breachBossFloor(plan,k);
        if(!out?.count)continue;
        const at=e.origin.set(plan.x,k*world.storeyHeight,plan.z);
        applyWorldBreakFX(out,at);
        fx?.debris?.(out,at,1.55);fx?.dust?.(at,12);
        emit('crumble',{at,count:out.count,blast:true,floor:k});
      }
      e.p.y=y;
      e.ring.scale.setScalar(1.03+.22*Math.sin(e.fallTime*15));
      e.ring.material.opacity=.68+.27*Math.sin(e.fallTime*15);
      animate(e,dt,0,0,0);
      if(y>plan.targetY)return;
      e.falling=false;e.landedAt=age;
      e.navTimer=0;Object.assign(e.lastProgress,e.p);
      fx?.dust?.(e.target,14);
      emit('bossLand',{at:e.target,targetFloor:plan.targetFloor,bossId:e.recipe.id});e.encounter.land();notify();
    }
    function stepBoss(e,dt){
      if(e.falling){stepBossFall(e,dt);return}
      if(e.ring.visible){
        const t=clamp((age-e.landedAt)/.6,0,1);
        e.ring.scale.setScalar(.85+5.5*t);e.ring.material.opacity=1-t;e.ring.visible=t<1;
      }
      if(!finished)e.encounter.update(dt,prey(e));
    }
    function addEnemies() {
      if(!training||finished || total-kills>=capacity*2)return false;
      const n=Math.min(3,capacity*2-(total-kills));
      total+=n;waveEnd=total;nextSpawn=Math.min(nextSpawn,.12);notify();return true;
    }
    function endTrainingEnemies() {
      if(!training || finished)return;
      for(const w of waves)stopWave(w);
      for(const e of npcs)recycle(e);
      npcs.length=0;total=0;kills=host.personalKills=host.tauntKills=0;score=targetHits*25;spawned=0;waveEnd=0;squads=[];nextSpawn=.1;notify();
    }
    function removeTargets() {
      for(const t of targets){group.remove(t.root);for(const mat of t.materials)mat.dispose()}
      targets.length=0;
    }
    function toggleTargets() {
      if(!training||finished)return false;
      if(targets.length){removeTargets();notify();return false}
      const selected=[], options=[];
      for(const angle of [0,-.55,.55,-1,1,-1.7,1.7,Math.PI])
        for(const distance of [4.1,6.1,2.7,8.0]){
          const a=player.yaw+angle,x=player.x+Math.sin(a)*distance,z=player.z+Math.cos(a)*distance;
          const y=world.support(x,z,player.y);if(Number.isFinite(y)&&Math.abs(y-player.y)<.8)options.push({x,y,z});
        }
      options.push(...(world.spawns||[]).filter(validPoint).sort((a,b)=>flat(a,player)-flat(b,player)));
      const eye=targetEye.set(player.x,player.y+1.3,player.z);
      // First try visible spots on the current floor. Use a reachable entrance
      // if the artist enabled practice while facing a small enclosed room.
      for(const mustSee of [true,false]){
        for(const p of options){
          if(selected.length>=3)break;
          if(flat(p,player)<2.1||selected.some(q=>flat(q,p)<1.9))continue;
          if(mustSee&&!canSee(eye,targetCenter.set(p.x,p.y+1.28,p.z)))continue;
          const path=pathBetween(player,p);
          if(!path.length||flat(path[path.length-1],p)>.48||Math.abs(path[path.length-1].y-p.y)>.45)continue;
          selected.push(p);
        }
      }
      for(const p of selected){
        const root=new THREE.Group(),panel=new THREE.Group();
        root.position.set(p.x,p.y,p.z);panel.position.y=1.28;root.add(panel);
        const board=effectMaterial(0x243e46),rim=effectMaterial(0xf4c969),core=effectMaterial(0x88e9ce);
        const face=new THREE.Mesh(geometry.board,board),circle=new THREE.Mesh(geometry.ring,rim),bullseye=new THREE.Mesh(geometry.board,core);
        circle.scale.setScalar(.43);circle.position.z=.006;bullseye.scale.setScalar(.30);bullseye.position.z=.01;
        panel.add(face,circle,bullseye);
        const post=new THREE.Mesh(geometry.post,board);post.position.y=.54;root.add(post);
        root.rotation.y=Math.atan2(player.x-p.x,player.z-p.z);group.add(root);
        targets.push({root,core,p:{...p},cooldown:0,materials:[board,rim,core]});
      }
      notify();return !!targets.length;
    }
    function markTarget(t) {
      if(!t||t.cooldown>0)return;
      t.cooldown=.42;targetHits++;score+=25;t.core.color.setHex(0xffc258);
      emit('hit',{at:{...t.p}});notify();
    }
    function tearEffect(at,direction,floor,count,partial=false,cinematic=false){
      // The cinematic mix has already started at the exact flight boundary.
      if(!cinematic)emit('goreSplash',{at,cinematic:false});
      fx?.burst?.(at,direction,floor,count,partial);
    }
    const bladeOut=new THREE.Vector3();
    function bodyImpact(e,source,contact,amount,life,extra) {
      const victim=e?'zombie':'player',lethal=life===0;
      // Hollow points tear harder: bigger wounds and more severed limbs.
      const torn=!!e&&hollow&&source!=='sword';
      const data={...contact,source,victim,targetId:e?e.id:extra?.partner?'partner':'player',actor:e?e.model:null,
        bone:boneForZone[contact.zone]||contact.zone,damage:amount*(torn?1.4:1),hp:life,killed:lethal,lethal,
        heavy:source==='launcher'||source==='shotgun'||!!kit[source]?.heavy||torn&&cosmetic()<.4,...extra};
      if(e&&!data.split&&(!(e.isBoss||e.elite||e.heavy)||lethal)){
        if(!data.burst)e.model.damageLook?.hit(data);
        data.detached=!!bodyPieces?.detach(e.model,data,e.p.y);
        if(data.detachedParts)for(const part of data.detachedParts)addSpurt(e,part);
      }
      // Mist belongs to the contact, including the final hit of a cinematic.
      // A blade throws the blood along its own path instead.
      const carried=!!e&&source==='sword'&&!!fx?.slash;
      if(e&&life!==null&&amount>0&&!carried)fx?.impactMist?.(contact.at,contact.direction,contact.normal);
      // A full burst or cinematic knockout owns the other effects, even
      // when the same contact also detached one or more parts of the rig.
      data.cinematic=!!(e&&lethal&&bulletCam.phase==='impact'&&bulletCam.targetId===e.id);
      if(!data.burst&&!data.cinematic){
        if(e&&(data.detached||data.detachedParts?.length||(!bodyPieces&&data.sever))){
          tearEffect(data.at,data.direction,e.p.y,5,true);
        }else if(carried){
          const o=data.partner?partner:player;
          bladeOut.set(data.at.x-o.x,data.at.y-o.y-1.25,data.at.z-o.z);
          fx.slash(data.at,data.direction,bladeOut,lethal?1.15:.6,e.p.y);
        }else{
          fx?.blood?.(data.at,data.direction,data.normal,source,e?e.p.y:data.partner?partner.y:player.y,e?data.zone:undefined);
          if(e)fx?.gore?.(data.at,data.direction,data.gore||1,e.p.y);
        }
      }
      emit('bodyImpact',data);
      return data;
    }
    // The body bursts: the actor is hidden at once and recycled on the next tick.
    function gib(e,direction,cinematic) {
      e.gibbed=true;
      const torso=npcBody(e).find(s=>s.zone==='torso');
      if(torso)gibCenter.lerpVectors(torso.a,torso.b,.45);else gibCenter.set(e.p.x,e.p.y+1,e.p.z);
      e.model.root.visible=false;e.deadTime=Math.max(e.deadTime,.94);
      for(let i=spurts.length-1;i>=0;i--)if(spurts[i].e===e)spurts.splice(i,1);
      const floor=groundFoot(e.p.x,e.p.z,e.p.y);
      tearEffect(cinematic?bulletCam.end:gibCenter,direction,Number.isFinite(floor)?floor:e.p.y,22,false,cinematic);
      emit('gore',{at:{x:gibCenter.x,y:gibCenter.y,z:gibCenter.z},corpse:false});
    }
    // A blast that reaches a lying body blows it apart too (at most three per blast).
    function burstCorpses(at) {
      let n=0;
      for(let i=corpses.length+props.length-1;i>=0&&n<3;i--){
        const c=i<corpses.length?corpses[i]:props[i-corpses.length];if(!c||c.gibbed||!c.rag)continue;
        const torso=npcBody(c).find(s=>s.zone==='torso');
        if(torso)gibCenter.lerpVectors(torso.a,torso.b,.5);else gibCenter.set(c.p.x,c.p.y+.3,c.p.z);
        if(gibCenter.distanceTo(at)>2.6||!canSee(at,gibCenter))continue;
        n++;spurtDir.subVectors(gibCenter,at);spurtDir.y=0;if(spurtDir.lengthSq()<1e-4)spurtDir.set(0,0,1);
        burstBody(c,burstDir.copy(spurtDir).normalize());
      }
      return n;
    }
    function addSpurt(e,part) {
      const bone=e.model.root.getObjectByName('body')?.skeleton?.getBoneByName(part);
      if(!bone||!bone.parent)return;
      if(spurts.length>=10)spurts.shift();
      spurts.push({e,bone,until:goreTime+2.4,next:goreTime});
    }
    function stepSpurts(dt) {
      goreTime+=dt;
      for(let i=spurts.length-1;i>=0;i--){
        const s=spurts[i];
        if(goreTime>=s.until||!s.e.model.root.visible||!s.e.model.root.parent){spurts.splice(i,1);continue}
        if(goreTime<s.next)continue;
        s.next=goreTime+.14;
        // Pump outward from the joint, along the missing limb, weakening over time.
        s.bone.getWorldPosition(spurtAt);s.bone.parent.getWorldPosition(spurtFrom);
        spurtDir.subVectors(spurtAt,spurtFrom);if(spurtDir.lengthSq()<1e-6)spurtDir.set(0,1,0);
        spurtDir.normalize();spurtDir.y+=.35;
        const left=(s.until-goreTime)/2.4,floor=groundFoot(s.e.p.x,s.e.p.z,s.e.p.y);
        fx?.spray?.(spurtAt,spurtDir,4+Math.round(6*left),1.4+2.2*left,.22,Number.isFinite(floor)?floor:s.e.p.y);
      }
    }
    function queueImpact(e,power,source,contact,opts,factor){
      const item=pendingHits[pendingCount++];
      item.e=e;item.power=power;item.factor=factor;item.source=source;copyContact(item.contact,contact);
      item.hasOpts=!!opts;
      if(opts){
        item.opts.direct=opts.direct;item.opts.blast=opts.blast;
        if(opts.at)item.opts.at.copy(opts.at);else item.opts.at.copy(contact.at).addScaledVector(contact.direction,-1.2);
      }
      e.pendingImpact=true;
    }
    function beginBulletCam(e,muzzle,contact){
      const c=bulletCam;
      c.start.copy(muzzle);c.end.copy(contact.at);
      c.direction.subVectors(c.end,c.start).normalize();c.position.copy(c.start);
      c.active=true;c.impacted=false;c.elapsed=c.flight=c.back=0;c.targetId=e.id;
      c.phase='flight';c.simTimeScale=.10;player.invulnerable=true;
      fx?.bulletCamPose(c.start,c.end,0);emit('bulletCamStart',c);
    }
    function resolveBulletCam(){
      const c=bulletCam;
      c.impacted=true;c.phase='impact';c.simTimeScale=.10;
      c.position.copy(c.end);fx?.hideBulletCam();
      emit('goreSplash',{at:c.end,cinematic:true});
      tauntBatch++;
      try{
        if(pendingBurst.active){
          pendingBurst.active=false;
          blastEffects(pendingBurst.at,pendingBurst.hasFlight?pendingBurst.flight:null);
        }
        for(let i=0;i<pendingCount;i++){
          const hit=pendingHits[i];hit.e.pendingImpact=false;
          damage(hit.e,hit.power,hit.source,hit.contact,hit.hasOpts?hit.opts:null,null,hit.factor);
          hit.e=null;
        }
      }finally{pendingCount=0;tauntBatch--;flushTaunt()}
      notify();
    }
    function endBulletCam(){
      const c=bulletCam;if(!c.active)return;
      c.active=false;player.invulnerable=motion.iframe;c.phase='off';c.simTimeScale=1;
      fx?.hideBulletCam();emit('bulletCamEnd',c);
    }
    // Only this clock consumes unscaled seconds. Split at the exact impact
    // and return boundaries even on a dropped frame.
    function advanceBulletCam(realDelta,simulate){
      const c=bulletCam;
      let remaining=realDelta,simulated=0;
      advancingCam=true;
      try{
        while(c.active&&remaining>1e-9){
          const bound=c.phase==='flight'?flightEnd:c.phase==='impact'?closeEnd:returnEnd;
          const slice=Math.min(remaining,bound-c.elapsed,1/60);
          remaining-=slice;c.elapsed+=slice;
          if(c.elapsed+1e-9>=bound)c.elapsed=bound;
          if(c.phase==='return'){
            const u=clamp((c.elapsed-closeEnd)/(returnEnd-closeEnd),0,1);
            c.back=u*u*(3-2*u);
          }
          const dt=slice*c.simTimeScale;
          if(dt>0){simulate(dt);simulated+=dt}
          if(c.phase==='flight'){
            c.flight=c.elapsed/flightEnd;c.position.lerpVectors(c.start,c.end,c.flight);
            if(c.elapsed>=flightEnd)resolveBulletCam();
          }else if(c.phase==='impact'&&c.elapsed>=closeEnd)c.phase='return';
          else if(c.elapsed>=returnEnd)endBulletCam();
        }
        if(c.phase==='flight')fx?.bulletCamPose(c.start,c.end,c.flight);
      }finally{advancingCam=false}
      if(!c.active){checkEnd();notify()}
      return simulated;
    }
    // Head hits count two and a half times on common zombies. The .44 pierces
    // armoured bodies and the .50 is made for bosses.
    function weaponEdge(source,e,head){
      if(e.isBoss)return source==='barrett'?2:1;
      if(e.isElite||e.heavy)return source==='python'?1.5:1;
      return head?HEADSHOT:1;
    }
    function damage(e,power,source,contact,opts,muzzle,factor=damageFactor(host),guest=false) {
      if(e.hp<=0||e.falling||e.pendingImpact)return;
      // The Sentinel's golden shield cancels every hit until the Twin Power.
      if(e.shielded&&twinPower<=0){immune(e,contact,source,guest);return}
      if(bulletCam.active&&!bulletCam.impacted){
        queueImpact(e,power,source,contact,opts,factor);return;
      }
      // Store raw power and the shooter's multiplier separately through flight
      // and slow motion. Scale health loss just once, independently of wounds.
      const bladeHit=source==='sword'&&!!opts?.planeNormal;
      // Heavy bodies take a blade hit as raw power: callers pass the base
      // (122) and opts.mult (charged ×3, counter ×2.5); the Twin Power is ×3 on everyone.
      const swordMult=bladeHit&&heavyBody(e)?(Number.isFinite(opts.mult)?opts.mult:opts.charged?3:1):1;
      const headHit=!bladeHit&&source!=='launcher'&&zoneGroup(contact.zone)==='head';
      const hitPower=power*factor*swordMult*(twinPower>0?3:1)*weaponEdge(source,e,headHit);
      // Every zone accumulates gore-weighted damage (hollow points tear 40% more).
      // A limb that crosses its threshold comes off; the trunk bursts.
      const gore=GORE[source]||1,key=zoneGroup(contact.zone),kind=key==='head'||key==='torso'?key:key.slice(0,-1);
      const zones=e.zones||(e.zones={}),before=zones[key]||0,after=before+power*gore*(hollow&&!bladeHit?1.4:1);
      const phaseGate=e.isBoss&&e.phase===1&&e.recipe.phase2?e.maxHp*e.recipe.phase2.triggerHpRatio:0;
      const protectedBody=e.isBoss||e.elite||!!e.heavy;
      const limb=kind==='arm'||kind==='thigh',canFinish=!protectedBody||(!phaseGate&&hitPower>=e.hp);
      const sever=!bladeHit&&canFinish&&(key==='head'?hitPower>=e.hp:limb&&after>=ZONE_LIMIT[kind]);
      const torsoBurst=!bladeHit&&canFinish&&kind==='torso'&&after>=ZONE_LIMIT.torso&&source!=='launcher';
      // These arcade finishers end the enemy's pursuit on the same tick that
      // its head or a severed leg is removed from the animated rig.
      const knockout=!bladeHit&&!protectedBody&&(kind==='thigh'&&sever||torsoBurst);
      const lost=knockout?e.hp:Math.min(e.hp-phaseGate,hitPower);
      if(!e.isExtra&&lost===e.hp&&muzzle&&!training&&!coop&&!finished&&!bulletCam.active&&!bosses[0]?.falling&&!bosses[1]?.falling&&
         (e.isBoss||(kills+1)%bulletCam.interval===0)&&window.UTAccess?.bulletCam!==false){
        queueImpact(e,power,source,contact,opts,factor);beginBulletCam(e,muzzle,contact);return;
      }
      zones[key]=after;
      e.hp-=lost;e.hitTime=e.isBoss?.22:1;if(!e.isBoss&&e.swing<STRIKE)e.swing=0;
      // «Colpi congelanti»: every hit slows the target to ×0.3 for 3 s (not the shielded Sentinel).
      const shooter=guest?mate:host;
      if(shooter?.power&&PW.frost(shooter.power)&&!e.shielded&&e.hp>0)e.slowed=PW.catalog[PW.FROST].values.slowSeconds;
      if(phaseGate&&e.hp<=phaseGate){
        e.encounter.transform();
        // A change of deck before the transformation can leave a low slab above
        // the boss. Reuse the same selective breach as the entrance.
        const k=(world.floorIndexAt?.(e.p.y)??e.plan.targetFloor)+1;
        if(k<world.storeys&&e.p.y+e.height>k*world.storeyHeight){
          const out=world.breachBossFloor({x:e.p.x,z:e.p.z,targetFloor:k-1},k);
          if(out?.count){
            const at=e.origin.set(e.p.x,k*world.storeyHeight,e.p.z);
            applyWorldBreakFX(out,at);fx?.debris?.(out,at,1.15);fx?.dust?.(at,8);
            emit('crumble',{at,count:out.count,blast:true,floor:k});
          }
        }
      }
      const {at,direction}=contact,killed=e.hp===0;
      // A .50 round through the trunk leaves nothing standing.
      const obliterate=killed&&!!kit[source]?.obliterate&&['torso','pelvis','shoulders'].includes(contact.zone);
      if(obliterate)e.obliterate=true;
      const cinematicKill=bulletCam.phase==='impact'&&bulletCam.targetId===e.id;
      const burst=killed&&(cinematicKill||obliterate||torsoBurst||source==='launcher'&&(!!opts?.direct||opts?.blast<2.2));
      // A badly hurt leg that holds makes the zombie limp.
      if(!e.isBoss&&kind==='thigh'&&!sever&&!killed&&after>=ZONE_LIMIT.thigh*.5)e.limp=key.slice(-1);
      let split=false,still=0;
      if(bladeHit){
        const {planeNormal,flaming}=opts;
        // sword-fx keeps its legacy budget when no cut options are given.
        const cut=opts.charged!==undefined||opts.impulse!==undefined||opts.force?cutOptions(opts):undefined;
        if(cut&&killed&&opts.still&&!flaming&&!protectedBody)cut.still=standAfterCut(guest?mate:host,e,opts.still);
        split=(!opts.impale||!!opts.tear&&!protectedBody)&&!!cuts?.hit(e,at,planeNormal,direction,flaming,killed,cut);
        still=split?cut?.still||0:0;
        emit('swordHit',{targetId:e.id,lookIndex:e.lookIndex,elite:!!e.isElite,yaw:e.yaw,center:e.p,at,
          planeNormal,direction,flaming,killed,split,wave:!!opts.wave,partner:guest,charged:!!opts.charged&&!still&&!opts.tear,kind:e.kind,
          impulse:still?CUT_STILL:split&&opts.tear?CUT_TEAR:cut?cut.impulse:.6,still,fury:!!opts.fury,kunai:!!opts.kunai,impale:!!opts.impale});
        emit('goreSplash',{at,cinematic:false,partner:guest});
      }
      const extra={gore,partner:guest,tier:WOUND_TIER[source]||1,burst,split};
      if(limb||key==='head')extra.sever=sever;
      if(obliterate)extra.obliterate=true;
      const detail=bodyImpact(e,source,contact,lost,e.hp,extra);
      // Shooting a zombie at close range spatters the lens.
      if(Math.abs(e.p.y-player.y)<2&&flat(e.p,player)<3.4)emit('lens',{amount:Math.min(.78,.38*gore)});
      if(coop&&Math.abs(e.p.y-partner.y)<2&&flat(e.p,partner)<3.4)emit('lens',{amount:Math.min(.78,.38*gore),partner:true});
      let dx=direction.x,dz=direction.z,len=Math.hypot(dx,dz);
      if(len<.015){dx=e.p.x-player.x;dz=e.p.z-player.z;len=Math.hypot(dx,dz)||1}
      e.impactDir={x:dx/len,z:dz/len};e.impactHeight=clamp((at.y-e.p.y)/1.68,0,1);
      e.impulse=(e.hp===0?3.5:e.isBoss?0:1.55)*(hollow&&!bladeHit?1.35:1)*(obliterate?1.6:1);
      if(e.hp===0){
        e.deadTime=.001;
        e.hop=0;e.leap=0;
        if(!e.isExtra){
          lastFallUntil=Math.max(lastFallUntil,age+(detail.detached?1.12:.72));
          if(e.isBoss){
            e.encounter.stop();
            const survivor=focusedBoss();
            if(survivor)survivor.encounter.enrage();
          }else{kills++;(guest?mate:host).personalKills++}
          // Fury gauge (T3): +0.06 for a common kill, +0.20 for a heavy one.
          const killer=guest?mate:host;
          if(killer?.moves&&killer.sword)MOVES.gain(killer.moves,heavyBody(e));
          if(open&&e.shielded)sentinelDown(e);
          tryPassage();
        }
        // Points reward how a zombie falls, not how many rounds it took.
        if(!coop)score+=e.isBoss?2500:e.isElite?300+level*5:100+level*5+(contact.zone==='head'?50:0);
        // A banknote bundle is counted once, at pickup or when the level is won.
        const head=contact.zone==='head';if(head&&!e.isExtra&&!guest)headshots++;
        pointsGain=coop?0:((e.isBoss&&!open?1000:e.isElite&&!open?200:head?150:100)+(head&&!bladeHit&&economy.has('laser')?50:0))*LEK;
        loot?.drop(e,pointsGain);
        if(!e.isExtra&&!e.isBoss&&source==='pistol'&&!ak47UnlockedInStage){
          stagePistolKills++;
          if(stagePistolKills===5)unlockAk();
        }
        maybeDropAmmo(e);
        maybeBoom(e,source,at,guest,opts,true);
        emit('kill',{...detail,at:{...e.p},impactAt:at,points:pointsGain,headshot:head,ragdoll:!burst&&!split&&!!rags,boss:!!e.isBoss,extra:!!e.isExtra});
        flushTaunt();
        if(split){
          e.gibbed=true;e.deadTime=.94;e.model.root.visible=false;
          const floor=groundFoot(e.p.x,e.p.z,e.p.y);
          // A body still on its feet bleeds when it comes apart (sword-fx).
          if(!still)fx?.pool?.(e.p.x,Number.isFinite(floor)?floor:e.p.y,e.p.z,.82,5);
        }else if(burst)gib(e,direction,detail.cinematic);
        else{
          startRagdoll(e,source,contact,opts);
          if(detail.cinematic)tearEffect(at,direction,e.p.y,12,false,true);
        }
      }
      else {if(!coop)score+=2;maybeBoom(e,source,at,guest,opts,false);emit('hit',{...detail,at:{...e.p},impactAt:at})}
    }
    // Bodies pressing together stop the walk. Damage only comes from a landed claw.
    function touch(e,player) {
      const near=Math.abs(e.p.y-player.y)<1.9&&flat(e.p,player)<(e.isBoss?3.1:2.05);
      if(!near||!visibleAt(e.p,player,1.10))return false;
      if(!bodyTouches(npcBody(e),(player===partner?getPartnerBody:getPlayerBody)?.()||standingBody(player)))return false;
      e.contactUntil=age+.18;return true;
    }
    // The raised arm comes down from above the shoulder: the wound opens high on
    // the chest and the push carries down and through.
    function visibleAt(a,b,h){
      return canSee(scratchA.set(a.x,a.y+h,a.z),scratchB.set(b.x,b.y+h,b.z));
    }
    function strike(e,player) {
      let dx=player.x-e.p.x,dz=player.z-e.p.z,len=Math.hypot(dx,dz);
      if(len<1e-4){dx=Math.sin(e.yaw);dz=Math.cos(e.yaw);len=1}
      dx/=len;dz/=len;
      const across=e.swingSide?-1:1,sx=-dz*across*.35,sz=dx*across*.35;
      clawContact.direction.set(dx+sx,-.62,dz+sz).normalize();
      clawContact.at.set(player.x-dx*.19+sx*.3,player.y+1.30,player.z-dz*.19+sz*.3);
      clawContact.normal.set(-dx,.3,-dz).normalize();
      clawContact.attackerZone=e.swingSide?'handR':'handL';clawContact.attackerId=e.id;
      const before=player.hp;
      hurtPlayer(e,clawContact,e.meleeDamage??clawDamage,e.p,true,player);
      // The Brute's blow also throws the survivor back (applied in stepKnock).
      if(e.pushes&&player.hp>0&&player.hp<before){
        const k=player===partner?knock[1]:knock[0];k.x=dx*6.2;k.z=dz*6.2;k.t=.32;
        emit('shove',{at:{x:e.p.x,y:e.p.y,z:e.p.z},partner:player===partner});
      }
    }
    function hurtPlayer(e,contact,raw,origin,claw,victim){
      const guest=victim===partner;
      if(victim.hp<=0||victim.invulnerable||age+1e-8<(guest?mateGrace:grace)||finished)return;
      // Skanderbeg's parry: a perfect one costs nothing, a late one a quarter.
      const guard=MOVES?parried(victim,e,origin):1;
      if(guard===0){
        if(guest)mateGrace=age+.32;else grace=age+.32;
        notify();return;
      }
      if(guard<1)raw=Math.max(1,Math.round(raw*guard));
      // «Invincibile» takes nothing, «Scudo» ×0.3, the fury ×0.5 (docs/V2_0.md §3.4, §2b.4).
      const vg=guest?mate:host,taken=vg?.power?PW.taken(vg.power):1;
      if(taken<=0){if(guest)mateGrace=age+.32;else grace=age+.32;return}
      if(taken<1)raw=Math.max(1,Math.round(raw*taken));
      if(vg?.moves&&vg.sword&&vg.moves.fury>0)raw=Math.max(1,Math.round(raw*MOVES.furyTaken));
      if(!guest&&armor>0){const absorbed=Math.min(armor,Math.round(raw*.8));armor-=absorbed;raw-=absorbed}
      const lost=Math.min(raw,victim.hp);victim.hp-=lost;if(victim===player)lowest=Math.min(lowest,Math.max(0,victim.hp)/victim.maxHp);
      if(guest)mateGrace=age+(e.isBoss?.5:.32);else grace=age+(e.isBoss?.5:.32);
      const detail=bodyImpact(null,claw?'touch':'bossOrb',contact,lost,victim.hp,{partner:guest});
      emit('hurt',{...detail,at:{...origin},impactAt:detail.at,amount:lost,claw});
      emit('lens',{amount:.78,claw,partner:guest});
      if(coop&&victim.hp===0){
        reviveTime=0;victim.speed=victim.vx=victim.vz=0;
        emit('down',{partner:guest,hp:0});
      }
      notify();
      if(player.hp<=0&&(!coop||partner.hp<=0))finish(false);
    }
    function updateTeam(dt){
      if(player.hp<=0&&partner.hp<=0){finish(false);return}
      if(player.hp>0&&partner.hp>0){reviveTime=0;return}
      if(reviveStatus(world,player,partner,scratchA,scratchB)!=='near'){
        if(reviveTime>0){reviveTime=0;notify()}
        return;
      }
      const justStarted=reviveTime===0;
      reviveTime=Math.min(2,reviveTime+dt);
      if(justStarted)notify();
      if(reviveTime+1e-8<2)return;
      const guest=partner.hp<=0,down=guest?partner:player;
      down.hp=down.maxHp*.5;reviveTime=0;
      if(guest)mateGrace=age+2;else grace=age+2;
      emit('revive',{partner:guest,hp:down.hp});notify();
    }
    // ---------------------------------------------------------------------------
    // Open world (mode 'open'): spawn rings, flow-field pursuit, spatial
    // separation, kinds, the six-wave clock and the twin seals. Levels never
    // reach these functions.
    const heavyBody=e=>!!(e.isBoss||e.heavy);
    // Blade power before damage(): a heavy body takes the fixed stroke (122,
    // ×mult for the legacy fourth stroke and wave), every other body dies.
    function swordPower(e,mult=1){return heavyBody(e)?kit.launcher.power*mult:e.hp}
    // Marks in the impulse of a cut event: how the partner's phone plays it.
    const CUT_STILL=.01,CUT_TEAR=.02;
    const cutOpts={charged:false,impulse:.6,force:false,still:0,tear:false};
    function cutOptions(opts){
      cutOpts.charged=!!opts.charged;cutOpts.impulse=Number.isFinite(opts.impulse)?clamp(opts.impulse,0,1):.6;cutOpts.force=!!opts.force;
      cutOpts.still=0;cutOpts.tear=!!opts.tear;
      return cutOpts;
    }
    function immune(e,contact,source,guest){
      if(age<e.immuneAt)return;
      e.immuneAt=age+.15;e.model.flashShield?.();
      const at=contact?.at;
      if(at&&contact.direction)fx?.impact?.(at,contact.direction,'target');
      emit('immune',{targetId:e.id,kind:e.kind,source,partner:guest,
        at:at?{x:at.x,y:at.y,z:at.z}:{x:e.p.x,y:e.p.y+1.2*(e.scale||1),z:e.p.z}});
    }
    const ringPts=open?Array.from({length:8},()=>({x:0,y:0,z:0})):null;
    const relocPts=open?Array.from({length:4},()=>({x:0,y:0,z:0})):null;
    const openSite={label:'',sector:'A',floor:0,landing:false};
    let ringCount=0,ringNext=0,ringClock=0,ringSeed=1,ringAnchor=0;
    const alive=who=>!!who&&who.hp>0;
    function nearestSurvivor(p){
      if(!coop||!alive(partner))return alive(player)?player:null;
      if(!alive(player))return partner;
      return (p.x-player.x)**2+(p.z-player.z)**2<=(p.x-partner.x)**2+(p.z-partner.z)**2?player:partner;
    }
    // Never within 14 m of a survivor, never on top of another body.
    function safeSpot(q){
      const S=OW.SPAWN.safe*OW.SPAWN.safe;
      if(alive(player)&&(q.x-player.x)**2+(q.z-player.z)**2<S)return false;
      if(coop&&alive(partner)&&(q.x-partner.x)**2+(q.z-partner.z)**2<S)return false;
      for(const o of npcs)if(o.hp>0&&Math.abs(o.p.y-q.y)<1.7&&(o.p.x-q.x)**2+(o.p.z-q.z)**2<1.06)return false;
      return true;
    }
    function entryFor(q){
      openSite.label=world.open.districtAt?.(q.x,q.z)?.name||'Piazza Grande';
      return {p:{x:q.x,y:q.y,z:q.z},path:[],site:openSite};
    }
    // A new entry (e=null) comes from the ring of the anchor chosen in turn
    // (24-45 m, out of sight first). A relocation (e) lands 20-45 m from the
    // survivor nearest to it.
    function openEntry(e){
      const S=OW.SPAWN,O=world.open;
      if(e){
        const a=nearestSurvivor(e.p);if(!a)return null;
        const n=O.spawnRing(a.x,a.z,S.relocateMin,S.relocateMax,relocPts,relocPts.length,++ringSeed);
        for(let i=0;i<n;i++)if(safeSpot(relocPts[i]))return entryFor(relocPts[i]);
        return null;
      }
      if(ringNext>=ringCount||age>=ringClock){
        let a=alive(player)?player:partner;
        if(coop){ringAnchor=1-ringAnchor;if(ringAnchor&&alive(partner))a=partner}
        if(!a)return null;
        ringCount=O.spawnRing(a.x,a.z,S.min,S.max,ringPts,ringPts.length,++ringSeed);ringNext=0;ringClock=age+2.5;
      }
      while(ringNext<ringCount){const q=ringPts[ringNext++];if(safeSpot(q))return entryFor(q)}
      return null;
    }
    // Stragglers beyond 75 m of both survivors for 8 s come back closer, out of sight.
    function openFar(e,dt){
      const S=OW.SPAWN,limit=S.far*S.far;
      let near=Infinity;
      if(alive(player))near=(e.p.x-player.x)**2+(e.p.z-player.z)**2;
      if(coop&&alive(partner))near=Math.min(near,(e.p.x-partner.x)**2+(e.p.z-partner.z)**2);
      if(near<=limit){e.farTime=0;return}
      e.farTime+=dt;if(e.farTime<S.farTime)return;
      e.farTime=0;
      const alt=openEntry(e);if(!alt)return;
      e.p=alt.p;e.path.length=0;e.stuck=0;e.leap=0;e.hop=0;e.vy=0;
      Object.assign(e.lastProgress,e.p);
      emit('relocate',{targetId:e.id,at:{x:e.p.x,y:e.p.y,z:e.p.z}});
    }
    const flowDir={dx:0,dz:0};
    function openSteer(e,target,distance){
      if(distance<3.2&&Math.abs(e.p.y-target.y)<.6&&visibleAt(e.p,target,.72))return target;
      const dir=world.open.flow(target===partner?1:0,e.p.x,e.p.z,flowDir);
      if(!dir)return target;
      e.steer.x=e.p.x+dir.dx*2;e.steer.y=e.p.y;e.steer.z=e.p.z+dir.dz*2;
      return e.steer;
    }
    // Segugio: a 0.42 s pounce of up to 4 m once the prey is in clear view.
    const LEAP_TIME=.42;
    function stepLeap(e,dt,target,distance,sameFloor){
      e.leapCool-=dt;
      if(e.leap<=0){
        if(e.leapCool>0||e.swing>0||!sameFloor||distance>e.leapRange||distance<1.3||!visibleAt(e.p,target,.9))return false;
        const dx=target.x-e.p.x,dz=target.z-e.p.z,len=Math.hypot(dx,dz)||1;
        e.leapX=dx/len;e.leapZ=dz/len;e.leapSpeed=Math.min(e.leapRange,distance-.55)/LEAP_TIME;e.leap=LEAP_TIME;
        e.yaw=Math.atan2(dx,dz);
        emit('leap',{targetId:e.id,at:{x:e.p.x,y:e.p.y,z:e.p.z}});
      }
      e.leap=Math.max(0,e.leap-dt);
      const u=1-e.leap/LEAP_TIME,old=e.p,step=e.leapSpeed*dt;
      e.hop=e.leap>0?Math.sin(Math.PI*u)*.62:0;
      const moved=world.move(old,e.leapX*step,e.leapZ*step,e.radius||.27,true,e.height);
      if(validPoint(moved))e.p=moved;   // world.move returns a fresh point
      if(e.leap<=0){e.leapCool=2.4;e.attackTimer=Math.min(e.attackTimer,.05)}
      const vx=(e.p.x-old.x)/dt,vz=(e.p.z-old.z)/dt;
      animate(e,dt,vx,vz,Math.hypot(vx,vz));
      return true;
    }
    // Separation through a hashed 1.5 m grid, rebuilt once per tick: each
    // zombie reads its 3×3 neighbourhood instead of every other body.
    const SEP_CELL=1.5,SEP_N=256,SEP_MAX=64,sepHead=new Int16Array(SEP_N),sepNext=new Int16Array(SEP_MAX),
      sepItems=new Array(SEP_MAX).fill(null),sepOut={x:0,z:0};
    let sepCount=0,sepStamp=0;
    const sepKey=(i,j)=>(Math.imul(i,73856093)^Math.imul(j,19349663))&(SEP_N-1);
    function buildSeparationGrid(){
      sepHead.fill(-1);sepCount=0;
      for(const e of npcs){
        if(e.hp<=0||e.falling||sepCount===SEP_MAX)continue;
        const k=sepKey(Math.floor(e.p.x/SEP_CELL),Math.floor(e.p.z/SEP_CELL));
        sepItems[sepCount]=e;sepNext[sepCount]=sepHead[k];sepHead[k]=sepCount++;
      }
      for(let i=sepCount;i<SEP_MAX&&sepItems[i];i++)sepItems[i]=null;
    }
    function gridSeparation(e,old){
      let sx=0,sz=0;const ci=Math.floor(old.x/SEP_CELL),cj=Math.floor(old.z/SEP_CELL),stamp=++sepStamp;
      for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
        for(let n=sepHead[sepKey(ci+di,cj+dj)];n>=0;n=sepNext[n]){
          const other=sepItems[n];
          if(other===e||other.sepStamp===stamp)continue;
          other.sepStamp=stamp;
          if(other.hp<=0||Math.abs(other.p.y-old.y)>.8)continue;
          const x=old.x-other.p.x,z=old.z-other.p.z,d=Math.hypot(x,z);
          const spacing=e.duel&&other.duel?e.radius+other.radius+.32:Math.max(.58,(e.radius||.27)+(other.radius||.27)+.04);
          if(d<spacing&&d>.001){sx+=x/d*(spacing-d);sz+=z/d*(spacing-d)}
        }
      }
      sepOut.x=sx;sepOut.z=sz;return sepOut;
    }
    function stepKnock(dt){
      for(let i=0;i<2;i++){
        const k=knock[i],who=i?partner:player;
        if(k.t<=0)continue;
        if(!alive(who)){k.t=0;continue}
        k.t-=dt;
        const moved=world.move(who,k.x*dt,k.z*dt,.28,true);
        if(validPoint(moved)){who.x=moved.x;who.y=moved.y;who.z=moved.z}
        const f=Math.exp(-dt*6);k.x*=f;k.z*=f;
      }
    }
    // ---- Sigilli gemelli
    function paintSeals(){
      if(!mission)return;
      for(let side=0;side<2;side++){
        const s=side?mission.b:mission.a;
        const raw=s.lit||mission.phase==='done'?1:s.on?.45+.55*mission.hold:.3;
        const level=Math.round(raw*20)/20;
        if(level!==sealLevels[side]){sealLevels[side]=level;world.open.setSeal?.(mission.pair,side,level)}
      }
    }
    function startMission(){
      const pairs=world.open.sealPairs;if(!pairs?.length)return;
      const both=coop&&alive(partner)&&alive(player);
      const mx=both?(player.x+partner.x)/2:player.x,mz=both?(player.z+partner.z)/2:player.z;
      const i=OW.pickPair(pairs,mx,mz,lastPair);if(i<0)return;
      lastPair=i;mission=OW.createMission(++missionSerial,pairs,i,!coop);
      for(const s of [mission.a,mission.b]){const y=world.support(s.x,s.z,0);s.y=Number.isFinite(y)?y:0}
      sealLevels[0]=sealLevels[1]=-1;paintSeals();
      banner(coop?'Sigilli gemelli: un giocatore per sigillo!':'Sigilli gemelli: attiva il Sigillo A, poi il B');
      emit('mission',{phase:'start',id:mission.id,solo:mission.solo,a:{x:mission.a.x,z:mission.a.z},b:{x:mission.b.x,z:mission.b.z}});
      notify();
    }
    function endMission(){
      if(!mission)return;
      world.open.setSeal?.(mission.pair,0,0);world.open.setSeal?.(mission.pair,1,0);
      emit('mission',{phase:'end',id:mission.id});
      mission=null;sealLevels[0]=sealLevels[1]=-1;
    }
    function sentinelArrived(e){
      if(twinPower>0){e.model.setShield?.(false);return}
      if(!mission)startMission();
    }
    function sentinelDown(e){
      for(const o of npcs)if(o!==e&&o.shielded&&o.hp>0)return;
      endMission();
      banner(twinPower>0?'Sentinella abbattuta!':'Sentinella abbattuta · sigilli spenti');
    }
    function startPower(){
      twinPower=OW.SEAL.power;
      for(const e of npcs)if(e.shielded&&e.hp>0)e.model.setShield?.(false);
      paintSeals();
      banner('POTERE GEMELLO · '+OW.SEAL.power+' s');emit('twinPower',{on:true,seconds:twinPower});notify();
    }
    function stepPower(dt){
      if(twinPower<=0)return;
      twinPower=Math.max(0,twinPower-dt);
      if(twinPower>0)return;
      emit('twinPower',{on:false,seconds:0});
      let shielded=false;
      for(const e of npcs)if(e.shielded&&e.hp>0){shielded=true;e.model.setShield?.(true)}
      endMission();
      if(shielded){startMission();banner('Lo scudo è tornato: riaccendete i Sigilli!')}
      else banner('Il Potere Gemello si è esaurito');
      notify();
    }
    function stepMissionOpen(dt){
      if(!mission||mission.phase==='done')return;
      missionPlayers[0]=player;missionPlayers[1]=coop?partner:null;
      const event=OW.stepMission(mission,dt,missionPlayers);
      paintSeals();
      if(event==='power')startPower();
      else if(event==='seal'){
        banner('Sigillo A attivo · raggiungi il Sigillo B entro '+OW.SEAL.soloWindow+' s');
        emit('mission',{phase:'seal',id:mission.id});notify();
      }else if(event==='reset'){
        banner('Tempo scaduto · riattiva il Sigillo A');
        emit('mission',{phase:'reset',id:mission.id});notify();
      }
    }
    // ---- wave clock
    function beginWave(w){
      wave=w;waveStart=spawned;waveEnd=Math.min(total,spawned+OW.waveTotal(w,coop));
      waveKillBase=kills;OW.growth(w,openGrowth);OW.deck(w,coop,deckRng,openDeck);
      bossCue=OW.bosses(w)>0;intermission=0;nextSpawn=.6;ringNext=ringCount;
      refreshPowers(w);
      banner('Ondata '+w+'/'+OW.WAVES);
      emit('wave',{wave:w,waves:OW.WAVES,total:waveEnd-waveStart,bosses:OW.bosses(w)});notify();
    }
    function waveCleared(){
      if(wave>=OW.WAVES){if(age>=lastFallUntil)finish(true);return}
      const bonus=coop?0:OW.bonus(wave)*LEK;
      if(bonus)economy.addPoints(bonus);
      intermission=OW.INTERMISSION;
      const crates=loot.restock?.('supply')||0;
      banner('Ondata '+wave+' superata!'+(bonus?' +'+economy.format(bonus):''));
      emit('waveClear',{wave,next:wave+1,bonus,seconds:intermission,crates});notify();
    }
    function waveLeftCount(){
      if(intermission>0)return 0;
      return Math.max(0,waveEnd-spawned)+liveCount()+(bossCue&&arrivalPending?bosses.length:0);
    }
    function stepOpen(dt,wdt){
      // Each flow field is refreshed every 0.5 s. In co-op the two Dijkstra
      // passes alternate 0.25 s apart instead of landing on the same tick.
      flowClock-=dt;
      if(flowClock<=0){
        flowClock=coop?.25:.5;flowTurn=coop?1-flowTurn:0;
        if(flowTurn===0){if(alive(player))world.open.setFlowTarget(0,player.x,player.z)}
        else if(alive(partner))world.open.setFlowTarget(1,partner.x,partner.z);
      }
      buildSeparationGrid();stepKnock(dt);stepMissionOpen(dt);stepPower(dt);
      if(PW)stepPowers(dt);
      // Collapses queued by world.blast (at most one per frame) surface here.
      if(world.open.flushEvents?.(worldOut))flushWorldOut(null,false);
      if(intermission>0){
        intermission=Math.max(0,intermission-dt);
        if(intermission===0)beginWave(wave+1);
      }else{
        nextSpawn-=wdt;
        if(nextSpawn<=0&&spawned<waveEnd&&liveCount()<capacity){
          const ok=spawn();nextSpawn=ok?(spawned-waveStart<4?.3:.55):.45;
        }
        // Wave 6: both bosses drop from a nearby roof once 40% of the wave has fallen.
        if(bossCue&&arrivalPending&&kills-waveKillBase>=Math.ceil(.4*(waveEnd-waveStart))&&age>=retryArrival&&!waveAnchor().vy){
          enterBoss();if(!arrivalPending)bossCue=false;
        }
        if(spawned===waveEnd&&liveCount()===0&&!bossCue&&!focusedBoss())waveCleared();
      }
      if((mission||intermission>0||twinPower>0)&&age-lastNotify>.25)notify();
    }
    // ---- Power-ups (docs/V2_0.md §3.4): a new set of sites at the start of
    // every wave (host only; the guest gets it through world.sceneFrame),
    // pickup checks every 0.1 s for both survivors, timed effects per player.
    const powerFlat=[];let powerClock=0;
    const starOrigin=new THREE.Vector3(),starContact=makeContact();
    function refreshPowers(w){
      if(!PW||!world.open?.setPowers||!world.open.powerSites)return 0;
      const n=PW.pickSites(world.open.powerSites,w,openSeed,coop,world.open.houseCollapsed,powerFlat);
      world.open.setPowers(powerFlat);
      emit('powerSites',{wave:w,count:n});
      return n;
    }
    function givePower(gear,kind,site=-1){
      const o=gear.owner,k=PW.give(gear.power,kind,gear.sword);
      if(k<0)return -1;
      const c=PW.catalog[k];
      let gain=0;
      if(k===PW.HEAL){const before=o.hp;o.hp=Math.min(o.maxHp,o.hp+o.maxHp*c.values.heal);gain=Math.round(o.hp-before)}
      else if(k===PW.FROST)frostNova(o,c.values,gear.guest);
      const seconds=k===PW.HEAL?0:PW.left(gear.power,k);
      emit('power',{partner:gear.guest,kind:k,id:c.id,name:c.name,icon:c.icon,color:c.color,seconds,site,gain,
        text:k===PW.HEAL?c.name+'! +'+gain:c.name+'! '+Math.ceil(seconds)+' s',at:{x:o.x,y:o.y,z:o.z}});
      notify();
      return k;
    }
    // Frost nova at pickup: 8 m, frozen for 2.5 s (never the shielded Sentinel).
    function frostNova(o,values,guest){
      const r2=values.novaRadius*values.novaRadius;let n=0;
      for(const e of npcs){
        if(e.hp<=0||e.falling||e.shielded&&twinPower<=0)continue;
        if((e.p.x-o.x)**2+(e.p.z-o.z)**2>r2||Math.abs(e.p.y-o.y)>3)continue;
        e.frozen=Math.max(e.frozen||0,values.novaFreeze);e.swing=0;n++;
      }
      emit('frostNova',{at:{x:o.x,y:o.y,z:o.z},radius:values.novaRadius,count:n,partner:guest});
    }
    // «Invincibile»: 200 damage/s to bodies touching the player (within 1 m), in 0.1 s steps.
    function starTouch(gear,step){
      const o=gear.owner,v=PW.catalog[PW.STAR].values;
      starOrigin.set(o.x,o.y+1.1,o.z);
      tauntBatch++;
      try{
        for(const e of npcs){
          if(e.hp<=0||e.falling||e.pendingImpact||Math.abs(e.p.y-o.y)>1.6)continue;
          const reach=v.contactRadius+(e.radius||.27)+.28;
          if((e.p.x-o.x)**2+(e.p.z-o.z)**2>reach*reach)continue;
          if(e.shielded&&twinPower<=0)continue;
          starContact.at.set(e.p.x,e.p.y+1.1*(e.scale||1),e.p.z);
          starContact.direction.set(e.p.x-o.x,0,e.p.z-o.z);
          if(starContact.direction.lengthSq()<1e-8)starContact.direction.set(0,0,1);
          starContact.direction.normalize();starContact.normal.copy(starContact.direction).negate();
          starContact.zone='torso';starContact.capsuleT=.5;
          damage(e,v.contactDps*step,'pistol',starContact,null,null,1,gear.guest);
        }
      }finally{tauntBatch--;flushTaunt()}
    }
    function stepPowers(dt){
      for(const gear of inventories){
        const gone=PW.tick(gear.power,dt);
        if(gone){emit('powerEnd',{partner:gear.guest,mask:gone});notify()}
        // «Munizioni infinite»: nothing to reload, an emptied magazine refills at once.
        if(PW.infinite(gear.power)&&!gear.sword){
          const m=gear.magazines[gear.activeWeapon];
          if(m&&gear.activeWeapon!=='shotgun'){if(m.until>age){m.until=0;m.duration=0}if(m.rounds<=0)m.rounds=kit[gear.activeWeapon].capacity}
        }
      }
      if(!coop&&PW.magnet(host.power)){const v=PW.catalog[PW.MAGNET].values;loot.magnet?.(player,v.radius,v.pull,dt)}
      powerClock-=dt;
      if(powerClock>0)return;
      const step=.1-powerClock;powerClock=.1;
      for(const gear of inventories){
        const o=gear.owner;
        if(o.hp<=0)continue;
        if(PW.invulnerable(gear.power))starTouch(gear,Math.min(.2,step));
        const site=world.open.powerNear(o.x,o.y,o.z,PW.PICKUP_RADIUS);
        if(site<0)continue;
        const kind=world.open.takePower(site);
        if(kind>=0)givePower(gear,kind,site);
      }
    }
    // World events produced outside a blast: sword/fury/wave props and queued
    // collapses (world.open.flushEvents), drained into one reused record.
    const worldOut={cells:[],count:0,walls:0,doors:0,propBreaks:[],floorBroken:[],collapses:[],structureHits:[],windows:[]};
    function flushWorldOut(origin,guest){
      const o=worldOut;
      if(o.propBreaks.length||o.collapses.length||o.structureHits.length||o.windows.length)applyWorldBreakFX(o,origin,guest,0);
      o.propBreaks.length=o.collapses.length=o.structureHits.length=o.windows.length=o.floorBroken.length=o.cells.length=0;
    }
    function districtName(p){return world.open.districtAt?.(p.x,p.z)?.name||'Piazza Grande'}
    // state().open (docs §3) plus the HUD fields that change meaning in the open world.
    function openStatus(out,gear){
      const owner=gear.owner,left=waveLeftCount(),m=mission;
      out.remaining=left;out.waves=OW.WAVES;out.zoneName=districtName(owner);out.coop=coop;
      const kinds={elite:0,armored:0,hound:0,brute:0,sentinel:0,boss:0};
      let near=null,best=Infinity;
      for(const e of npcs){
        if(e.hp<=0||e.isExtra)continue;
        if(e.kind in kinds)kinds[e.kind]++;
        const d=(e.p.x-owner.x)**2+(e.p.z-owner.z)**2;
        if(d<best){best=d;near=e}
      }
      let seal=null;
      if(m&&m.phase!=='done')seal=m.solo?(m.step===0?m.a:m.b):gear.guest?m.b:m.a;
      // One object per seal: main.js recomputes the HUD route when the
      // destination reference changes, so a fresh copy per state() would
      // run world.route() at every HUD update.
      out.destination=seal?seal.dest||(seal.dest={x:seal.x,y:seal.y,z:seal.z}):null;
      const mine=seal?.on,mate=m&&!m.solo?(gear.guest?m.a:m.b):null;
      out.objective=intermission>0?'Prossima ondata tra '+Math.ceil(intermission)+' s':
        twinPower>0?'Potere Gemello · '+Math.ceil(twinPower)+' s':
        !seal?'':m.solo?(m.step===0?(mine?'Resta sul Sigillo A':'Attiva il Sigillo A'):(mine?'Resta sul Sigillo B':'Sigillo B entro '+Math.ceil(m.timer)+' s')):
        mine?(mate.on?'Resta sul sigillo!':'Aspetta il compagno sul suo sigillo'):'Raggiungi il Sigillo '+(gear.guest?'B':'A');
      out.open={wave,waves:OW.WAVES,waveLeft:left,waveTotal:waveEnd-waveStart+OW.bosses(wave),
        intermission:Math.round(intermission*100)/100,kinds,
        mission:m?{id:m.id,phase:m.phase,a:{x:m.a.x,z:m.a.z,on:m.a.on||m.a.lit},b:{x:m.b.x,z:m.b.z,on:m.b.on||m.b.lit},
          hold:Math.round(m.hold*1000)/1000,solo:m.solo,timer:Math.round(m.timer*100)/100}:null,
        power:Math.round(twinPower*100)/100,
        nearest:near&&left<=6&&intermission<=0?{bearing:Math.atan2(near.p.x-owner.x,near.p.z-owner.z),distance:Math.round(Math.sqrt(best))}:null,
        supplyCrates:loot?.count('supply')||0};
      return out;
    }
    function prey(e){
      if(!coop)return player;
      if(!e.prey||e.prey.hp<=0||age>=e.reconsider){
        const prev=e.prey;
        let next=player;
        if(player.hp<=0)next=partner;
        else if(partner.hp>0){
          const a=Math.hypot(e.p.x-player.x,e.p.y-player.y,e.p.z-player.z);
          const b=Math.hypot(e.p.x-partner.x,e.p.y-partner.y,e.p.z-partner.z);
          if(b<a)next=partner;
          // Office floors have no enemy route through the lift shaft.
          if(lift){
            const floor=world.sectorAt(e.p);
            if(world.sectorAt(player)===floor)next=player;
            if(world.sectorAt(partner)===floor&&(world.sectorAt(player)!==floor||b<a))next=partner;
          }
          // Prefer the other survivor when the nearer one is behind cover and
          // an unobstructed approach exists. Reconsider three times a second.
          const other=next===partner?player:partner;
          if((!lift||world.sectorAt(e.p)===world.sectorAt(other))&&
            !visibleAt(e.p,next,1.1)&&visibleAt(e.p,other,1.1))next=other;
        }
        e.prey=next;e.reconsider=age+.32;
        if(prev!==next){
          e.path.length=0;e.navTimer=0;
          if(prev){e.swing=0;e.attackTimer=Math.max(e.attackTimer,.16)}
        }
      }
      return e.prey;
    }
    function track(e,dt,player) {
      const radius=e.radius||.27;
      if(e.hp>0&&e.elite&&!e.isElite){
        e.impulse=0;e.hitTime=Math.max(0,e.hitTime-3*dt);
        mutate(e,dt,player);animate(e,dt,0,0,0);return;
      }
      if(e.impulse>.035&&!e.rag){
        const moved=world.move(e.p,e.impactDir.x*e.impulse*dt,e.impactDir.z*e.impulse*dt,radius,false,e.height);
        if(validPoint(moved))e.p=moved;
        e.impulse*=Math.exp(-dt*6.6);
      }
      if(e.hp<=0){e.deadTime+=dt;if(!e.rag)animate(e,dt,0,0,0);return}
      if(e.charge>0){animate(e,dt,0,0,0);return}
      if(e.rising>0){
        e.rising=e.rising<=dt+1e-8?0:e.rising-dt;
        e.hitTime=Math.max(0,e.hitTime-dt*3);animate(e,dt,0,0,0);return;
      }
      // Frost nova: frozen still (no claw), then slowed to ×0.3.
      if(e.frozen>0){
        e.frozen=Math.max(0,e.frozen-dt);e.swing=0;e.attackTimer=Math.max(e.attackTimer,.25);
        e.hitTime=Math.max(0,e.hitTime-dt*3);animate(e,dt,0,0,0);return;
      }
      if(e.slowed>0)e.slowed=Math.max(0,e.slowed-dt);
      if(!e.isBoss&&playZombieVoice&&age>=e.nextVoiceAt){
        const dx=e.p.x-player.x,dy=e.p.y-player.y,dz=e.p.z-player.z;
        const audible=dx*dx+dy*dy+dz*dz<40*40;
        e.nextVoiceAt=age+(audible&&playZombieVoice(e)?14+enemyVoices()*7:.27);
      }
      e.hitTime=Math.max(0,e.hitTime-dt*3);e.attackTimer-=dt;
      if(open&&!e.isBoss)openFar(e,dt);
      const distance=flat(e.p,player),sameFloor=Math.abs(e.p.y-player.y)<.85;
      const reach=CLAW_REACH*(e.scale||1);
      const inRange=distance<reach+.22&&sameFloor;
      const visible=inRange&&(e.isBoss?
        canSee(e.model.eyePosition(e.eyes),e.sightTarget.set(player.x,player.y+1.1,player.z)):
        visibleAt(e.p,player,1.1));
      const reaching=visible&&distance<reach;
      // Commit to a full overhead swing: raise, slash on STRIKE, recover. Backing
      // away during the raise makes it miss.
      if(e.swing>0){
        const before=e.swing;e.swing=Math.min(1,e.swing+dt/swingTime);
        if(before<STRIKE&&e.swing>=STRIKE){
          if(visible&&age+1e-8>=(player===partner?mateGrace:grace)&&!finished)strike(e,player);
          else emit('miss',{at:{...e.p}});
        }
        if(e.swing>=1){e.swing=0;e.attackTimer=swingRest}
      }else if(reaching&&e.attackTimer<=0){e.swing=.001;e.swingSide=1-e.swingSide;emit('swing',{at:{...e.p}})}
      if(touch(e,player)||reaching&&distance<(e.isBoss?1.25:.28)){
        // A Hound that reaches its prey mid-pounce lands there: stepLeap no
        // longer runs, so a pending leap would leave it hanging in the air.
        if(e.leap>0||e.hop>0){e.leap=0;e.hop=0;e.leapCool=2.4}
        e.stuck=0;e.progressClock=0;e.lastProgress={...e.p};
        e.yaw=Math.atan2(player.x-e.p.x,player.z-e.p.z);
        animate(e,dt,0,0,0);return;
      }
      if(e.leapRange&&stepLeap(e,dt,player,distance,sameFloor))return;
      let to;
      // Open world: the shared flow field replaces per-zombie routes (docs §2).
      if(open&&!e.isBoss)to=openSteer(e,player,distance);
      else{
      const close=flat(e.p,player)<1.50 && Math.abs(e.p.y-player.y)<.17 && visibleAt(e.p,player,.72);
      e.navTimer-=dt;
      // A route has approach waypoints at doors and switchbacks. Keep them
      // while pursuing a stationary target, or a mid-door replan cuts corners.
      const targetMoved=flat(player,e.goal)>1.15 || Math.abs(player.y-e.goal.y)>.48;
      if(!close && e.navTimer<=0 && (targetMoved || !e.path.length)) {
        e.path=e.isBoss?world.route(e.p,player,radius):pathBetween(e.p,player);e.goal={...player};e.navTimer=.70+(e.id%4)*.1;
      }
      while(e.path.length && flat(e.p,e.path[0])<.095 && Math.abs(e.p.y-e.path[0].y)<.44)e.path.shift();
      to=close?player:e.path[0];
      }
      // Shuffle while the arm goes up, lunge into the slash, then stagger.
      const lunge=e.swing<=0?1:e.swing<.38?.45:e.swing<.62?1.65:.3;
      // A limping zombie drags its bad leg: 72% speed, never below 0.75 m/s.
      const pace=pursuit*e.speedFactor*(e.slowed>0?.3:1),speed=(e.limp&&pace>0?Math.max(.75,pace*.72):pace)*lunge;
      const old=e.p;
      if(to) {
        let dx=to.x-old.x,dz=to.z-old.z,dist=Math.hypot(dx,dz);
        if(dist>.01) {
          dx/=dist;dz/=dist;
          let sx=0,sz=0;
          if(open){const push=gridSeparation(e,old);sx=push.x;sz=push.z}
          else for(const other of npcs) {
            if(other===e||other.hp<=0||Math.abs(other.p.y-old.y)>.8)continue;
            const x=old.x-other.p.x,z=old.z-other.p.z,d=Math.hypot(x,z);
            const spacing=e.duel&&other.duel?e.radius+other.radius+.32:.58;
            if(d<spacing&&d>.001){sx+=x/d*(spacing-d);sz+=z/d*(spacing-d)}
          }
          dx+=clamp(sx*2,-.48,.48);dz+=clamp(sz*2,-.48,.48);
          const advance=Math.min(dist,dt*speed)/Math.max(1,Math.hypot(dx,dz));
          const moved=world.move(old,dx*advance,dz*advance,radius,true,e.height);
          if(validPoint(moved))e.p={x:moved.x,y:moved.y,z:moved.z};
        }
      }
      if(e.vy<0||e.p.y>=.5){
        const floorY=world.support(e.p.x,e.p.z,e.p.y);
        if(Number.isFinite(floorY)&&(e.vy<0||e.p.y>floorY+.32)){
          e.vy=(e.vy||0)-18*dt;e.p.y+=e.vy*dt;
          if(e.p.y<=floorY){e.p.y=floorY;e.vy=0;e.path=[];e.navTimer=0}
        }else e.vy=0;
      }else e.vy=0;
      const vx=(e.p.x-old.x)/dt,vz=(e.p.z-old.z)/dt,v=Math.hypot(vx,vz);
      if(e.swing>0&&e.swing<.66){
        const a=Math.atan2(player.x-e.p.x,player.z-e.p.z)-e.yaw;
        e.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*10);
      }else if(v>.025) {
        const target=Math.atan2(vx,vz),a=target-e.yaw;
        e.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,dt*7);
      }
      e.progressClock+=dt;
      if(e.progressClock>=1) {
        const displaced=flat(e.lastProgress,e.p)+Math.abs(e.lastProgress.y-e.p.y);
        e.stuck=displaced>.24?0:e.stuck+e.progressClock;
        e.progressClock=0;e.lastProgress={...e.p};
        // A boss is wider than some doorways: pacing in front of one is not
        // progress. Ten seconds out of sight without getting any closer along
        // its route, and it finds another way in.
        if(e.isBoss){
          const seen=canSee(scratchA.set(player.x,player.y+1.4,player.z),scratchB.set(e.p.x,e.p.y+.9,e.p.z));
          let left=0,from=e.p;
          for(let i=0;i<=e.path.length;i++){const q=i<e.path.length?e.path[i]:player;left+=Math.hypot(q.x-from.x,q.y-from.y,q.z-from.z);from=q}
          if(seen||!(left>e.nearestYet-.4)){e.blind=0;e.nearestYet=left}else e.blind++;
          if(e.blind>=10){e.stuck=10;e.blind=0;e.nearestYet=Infinity}
        }
        if(e.stuck>3.5 && e.progressClock===0){e.path=[];e.navTimer=0;}
        const stranded=lift&&!training&&world.sectorAt(e.p)!==sectors[stage]&&world.sectorAt(player)===sectors[stage];
        if(!e.isExtra&&(stranded||e.stuck>9 && (!canSee(scratchA.set(player.x,player.y+1.4,player.z),
          scratchB.set(e.p.x,e.p.y+.9,e.p.z)) || flat(player,e.p)>13))) {
          const rival=e.duel?bosses[1-e.slot]:null;
          const landing=e.isBoss&&!lift?.riding?world.planBossDrop(player,radius,e.height,rival?.hp>0?rival.p:null):null;
          const alt=e.isBoss?(landing&&{p:landing,path:world.route(landing,player,radius)}):open?openEntry(e):pickSpawn(!stranded);
          if(alt){e.p={x:alt.p.x,y:alt.p.y,z:alt.p.z};e.path=alt.path;e.stuck=0;e.lastProgress={...e.p}}
        }
      }
      animate(e,dt,vx,vz,v);
    }

    const coverEnd=new THREE.Vector3(),coverDir=new THREE.Vector3(),blockedEnd=new THREE.Vector3();
    function coverDistance(start,dir,range) {
      if(typeof world.rayDistance==='function')return clamp(world.rayDistance(start,dir,range),0,range);
      const end=coverEnd.copy(start).addScaledVector(dir,range);
      if(canSee(start,end))return range;
      let low=0,high=range;
      for(let i=0;i<11;i++){
        const mid=(low+high)*.5;end.copy(start).addScaledVector(dir,mid);
        if(canSee(start,end))low=mid;else high=mid;
      }
      return low;
    }
    function lastClear(start,end){
      const d=coverDir.subVectors(end,start),len=d.length();
      blockedEnd.copy(start);
      return len>1e-8?blockedEnd.addScaledVector(d.multiplyScalar(1/len),coverDistance(start,d,len)):blockedEnd;
    }
    const coarse=new THREE.Vector3(),probe=new THREE.Vector3(),sightDir=new THREE.Vector3(),
      targetEye=new THREE.Vector3(),targetCenter=new THREE.Vector3(),targetDelta=new THREE.Vector3();
    function actorsOnRay(origin,direction,max,skip) {
      let npc=null,target=null,best=max,capsule=null;
      let nearNpc=null,nearShape=null,nearDistance=max;
      for(const e of npcs){
        if(e.hp<=0||e.falling||skip&&skip.includes(e))continue;
        const scale=e.scale||1;
        coarse.set(e.p.x,e.p.y+.91*scale,e.p.z).sub(origin);
        const along=coarse.dot(direction);
        // This enclosing sphere skips distant, unrelated skeletons on every reticle update.
        if(along < -1.35*scale || along > best+1.35*scale || coarse.lengthSq()-along*along>1.82*scale*scale)continue;
        const shapes=npcBody(e);
        for(const shape of shapes){
          const outer=capsuleEntry(origin,direction,shape);
          if(outer>=best)continue;
          const exact=capsuleEntry(origin,direction,shape,0);
          if(exact<best){
            best=exact;npc=e;capsule=shape;
          }else if(!Number.isFinite(exact)&&outer<nearDistance){
            nearDistance=outer;nearNpc=e;nearShape=shape;
          }
        }
      }
      for(const t of targets){
        if(t.cooldown>0)continue;
        coarse.set(t.p.x,t.p.y+1.28,t.p.z).sub(origin);
        const normalX=Math.sin(t.root.rotation.y),normalZ=Math.cos(t.root.rotation.y);
        const denom=direction.x*normalX+direction.z*normalZ;
        if(Math.abs(denom)<.00001)continue;
        const hit=(coarse.x*normalX+coarse.z*normalZ)/denom;
        if(hit<0||hit>=best)continue;
        probe.copy(coarse).addScaledVector(direction,-hit);
        if(probe.lengthSq()<=.49*.49){best=hit;npc=null;target=t;capsule=null}
      }
      // The touch-friendly silhouette can catch a near miss, but an adjacent
      // sleeve's tolerance must never claim a shot that really intersects the head.
      if(!npc&&!target&&nearNpc)return {npc:nearNpc,target:null,distance:nearDistance,capsule:nearShape};
      return {npc,target,distance:best,capsule};
    }
    function aimDistance(origin,direction,max=45) {
      if(!validPoint(origin)||!validPoint(direction)||!(max>0))return null;
      sightDir.copy(direction);if(sightDir.lengthSq()<1e-8)return null;
      sightDir.normalize();const hit=actorsOnRay(origin,sightDir,max);
      if(!(hit.npc||hit.target))return null;
      // The public query is also safe when called independently of the camera's world hit.
      probe.copy(origin).addScaledVector(sightDir,hit.distance);
      return canSee(origin,probe)?hit.distance:null;
    }
    function findAim(start,ray,range,out) {
      const wall=coverDistance(start,ray,range),h=actorsOnRay(start,ray,wall);
      h.end=out.copy(start).addScaledVector(ray,h.distance);h.surface=wall<range-.0005;return h;
    }
    const sample=new THREE.Vector3(),directionToSample=new THREE.Vector3(),axisSpan=new THREE.Vector3();
    const areaCandidate=makeContact(),areaBest=makeContact();
    function areaContact(e,origin,range,cone) {
      // Prefer the projected center of the cone, or the nearest exposed body
      // surface for a radial effect. Endpoints also cover partial concealment.
      let best=Infinity,contact=null;
      for(const shape of npcBody(e)){
        axisSpan.subVectors(shape.b,shape.a);
        directionToSample.subVectors(origin,shape.a);
        const length=axisSpan.lengthSq();
        const nearest=length>1e-8?clamp(directionToSample.dot(axisSpan)/length,0,1):0;
        for(const t of [nearest,.5,0,1]){
          sample.lerpVectors(shape.a,shape.b,t);
          directionToSample.subVectors(sample,origin);
          const centerDist=directionToSample.length();
          if(centerDist<1e-7)directionToSample.set(0,1,0);else directionToSample.multiplyScalar(1/centerDist);
          const alignment=cone?directionToSample.dot(cone):1;
          if(cone&&alignment<Math.cos(.52))continue;
          const entry=capsuleEntry(origin,directionToSample,shape,0);
          if(entry>range)continue;
          const score=cone?1-alignment+entry*.0005:entry;
          if(score>=best)continue;
          const point=sample.copy(origin).addScaledVector(directionToSample,entry);
          const hit=surfaceContact(shape,point,directionToSample,areaCandidate);
          if(!canSee(origin,hit.at))continue;
          best=score;contact=copyContact(areaBest,hit);
        }
      }
      return contact;
    }
    // Surfaces react to every round: marks, worn cells, open holes and rubble.
    const pale=new THREE.Color(1,1,1),dustColor=new THREE.Color(),debrisPush=new THREE.Vector3();
    function applyWorldBreakFX(out,origin,guest=false,depth=0){
      if(!out)return;
      if(out.propBreaks?.length)for(const b of out.propBreaks){
        fx?.propDebris?.(b.center,b.materialType,b.count,b.origin||origin,b);
        // Arcade chain (docs/V2_0.md §3.2): a car or barrel broken by a blast
        // goes off 0.25 s later, at most 3 links deep.
        if(b.explode>0&&depth<3)queueBlast(b.center.x,b.center.y,b.center.z,.25,BLAST_CHAIN,b.explode,guest,depth+1);
      }
      if(out.windows?.length)for(const w of out.windows)fx?.propDebris?.(glassAt.set(w.x,w.y,w.z),'glass',w.count||8,origin);
      if(out.structureHits?.length)for(const h of out.structureHits)emit('structureHit',{id:h.id,stage:h.stage,partner:guest});
      if(out.collapses?.length)for(const c of out.collapses)collapseHit(c,guest);
      if(out.floorBroken?.length){
        for(const b of out.floorBroken){
          for(const rBody of ragBodies(bodyList)){
            if(!rBody.rag)continue;
            if(Math.hypot(rBody.rag.pos[0]-b.x,rBody.rag.pos[2]-b.z)<2.8&&Math.abs(rBody.rag.floor[0]-b.y)<1.4){
              rBody.rag.fx.fill(1e9);rBody.rag.fz.fill(1e9);rBody.rag.wake();
            }
          }
        }
      }
    }
    function wreck(from,dir,weapon,range) {
      if(!world.probe||!world.shoot)return null;
      const hit=world.probe(from,dir,range+.06);if(!hit)return null;
      const out=world.shoot(hit,weapon,hit.distance);
      applyWorldBreakFX(out,hit.point);
      if(out.count){
        const push=hit.point?debrisPush.copy(hit.point).addScaledVector(dir,-.55):from;
        fx?.debris?.(out,push,weapon==='shotgun'?1.35:.75);
        fx?.dust?.(hit.point,2+out.count/5,out.color?dustColor.copy(out.color).lerp(pale,.45):undefined);
        emit('crumble',{at:{...hit.point},count:out.count,doors:out.doors,wood:!!out.wood});
      }
      return hit;
    }
    function blastEffects(at,flight,cfg) {
      let surface=null;
      if(world.probe&&flight){
        const back=blastProbe.copy(at).addScaledVector(flight,-.35);surface=world.probe(back,flight,.7);
      }
      const small=!!cfg?.small;
      // Explosive rounds fire up to 8 times a second: the full fireball at most every 0.35 s.
      if(!small||age>=smallFxAt){fx?.explode(at,surface?.normal);if(small)smallFxAt=age+.35}
      else fx?.dust?.(at,3);
      emit('burst',{at:{x:at.x,y:at.y,z:at.z},small,chain:!!cfg?.chain});
      // Open world (docs/V2_0.md §3.2): rocket 1 / 1.6, explosive rounds .45 / .4, chains .55-.7 / 1.
      const broken=cfg?world.blast?.(at,cfg.blast,cfg.structK):world.blast?.(at,1);
      applyWorldBreakFX(broken,at,!!cfg?.guest,cfg?.depth||0);
      if(small){kickBodies(at,(RAG_FORCE.launcher||165)*.4,3);return}
      if(broken?.count){fx?.debris?.(broken,at,1.75);fx?.dust?.(at,4+broken.count/12);emit('crumble',{at:{x:at.x,y:at.y,z:at.z},count:broken.count,doors:broken.doors,blast:true})}
      // Soot only where a surface still stands after the breach.
      const still=surface&&world.probe(blastProbe.copy(at).addScaledVector(flight,-.35),flight,.7);
      if(still&&still.distance<.6){
        // The flag owns its pierced cloth and hot rim, not a flat wall decal.
        if(still.kind!=='flag')world.scorch?.(still.point,still.normal,2.7+cosmetic()*.6);
      }
      else{const floor=groundFoot(at.x,at.z,at.y-1);if(Number.isFinite(floor)&&at.y-floor<1.4)world.scorch?.({x:at.x,y:floor,z:at.z},{x:0,y:1,z:0},2.2)}
      burstCorpses(at);
      kickBodies(at,RAG_FORCE.launcher||165,6);
      for(const t of targets){
        const center=blastCenter.set(t.p.x,t.p.y+1.28,t.p.z);
        if(center.distanceTo(at)<2.8&&canSee(at,center))markTarget(t);
      }
    }
    // cfg (2.0, optional): {radius scale, blast/structK for world.blast, small, chain, guest, depth}.
    function explosion(at,power,direct,flight,muzzle,factor=damageFactor(host),guest=false,cfg=null) {
      const k=cfg?.radius||1,reach=4.1*k,fall=2.8*k;
      tauntBatch++;
      try {
        for(const e of npcs) {
          if(e.hp<=0)continue;
          const center=blastCenter.set(e.p.x,e.p.y+.96*(e.scale||1),e.p.z),dist=center.distanceTo(at);
          if(dist>reach)continue;
          const directHit=direct?.npc===e;
          const contact=directHit?surfaceContact(direct.capsule,direct.end,flight):areaContact(e,at,fall,null);
          if(contact)damage(e,power*(1-.45*clamp(dist/fall,0,1)),'launcher',contact,{direct:directHit,blast:dist/k,at},muzzle,factor,guest);
        }
      } finally { tauntBatch--; flushTaunt(); }
      if(bulletCam.phase==='flight'&&!cfg){
        pendingBurst.active=true;pendingBurst.at.copy(at);pendingBurst.hasFlight=!!flight;
        if(flight)pendingBurst.flight.copy(flight);
      }
      else blastEffects(at,flight,cfg);
      checkEnd();notify();
    }
    // ---- Delayed blasts (docs/V2_0.md §3.2, §3.4): explosive rounds (next
    // tick, outside the hit loops) and arcade chains (0.25 s, ≤2 per frame).
    const BLAST_BOOM=1,BLAST_CHAIN=2,BLAST_Q=24;
    const blastQ=Array.from({length:BLAST_Q},()=>({on:false,t:0,x:0,y:0,z:0,kind:0,power:0,guest:false,depth:0}));
    const blastAts=Array.from({length:4},()=>new THREE.Vector3()),glassAt=new THREE.Vector3();
    const boomCfg={radius:.55,blast:.45,structK:.4,small:true,chain:false,guest:false,depth:0};
    const chainCfg={radius:1,blast:.7,structK:1,small:false,chain:true,guest:false,depth:0};
    let blastCursor=0,smallFxAt=0;
    function queueBlast(x,y,z,delay,kind,power,guest,depth){
      if(!Number.isFinite(x+y+z))return false;
      for(const q of blastQ){
        if(q.on)continue;
        q.on=true;q.t=delay;q.x=x;q.y=y;q.z=z;q.kind=kind;q.power=power;q.guest=!!guest;q.depth=depth|0;
        return true;
      }
      return false;
    }
    function stepBlasts(dt){
      let chains=0;
      for(const q of blastQ){
        if(!q.on)continue;
        q.t-=dt;if(q.t>0)continue;
        if(q.kind===BLAST_CHAIN&&chains>=2)continue;
        q.on=false;
        const at=blastAts[blastCursor++&3].set(q.x,q.y,q.z),gear=q.guest&&mate?mate:host;
        if(q.kind===BLAST_CHAIN){
          chains++;chainCfg.blast=q.power;chainCfg.guest=q.guest;chainCfg.depth=q.depth;
          explosion(at,kit.launcher.power*q.power,null,null,null,1,q.guest,chainCfg);
        }else{
          boomCfg.guest=q.guest;boomCfg.depth=0;
          explosion(at,BOOM_DAMAGE,null,null,null,damageFactor(gear),q.guest,boomCfg);
        }
      }
    }
    // «Proiettili esplosivi»: a hit that lands (a kill with the sword) bursts
    // there, at most every 0.12 s per player (0.2 s with the sword).
    const BOOM_DAMAGE=40;
    function maybeBoom(e,source,at,guest,opts,killed){
      const gear=guest?mate:host;
      if(!gear?.power||!PW.explosive(gear.power)||source==='launcher'||opts?.boom)return;
      const sword=source==='sword';
      if(sword&&!killed||age<gear.boomAt)return;
      const v=PW.catalog[PW.BOOM].values;
      gear.boomAt=age+(sword?v.swordCooldown:v.cooldown);
      if(sword)queueBlast(e.p.x,e.p.y+1,e.p.z,0,BLAST_BOOM,v.power,guest,0);
      else if(at)queueBlast(at.x,at.y,at.z,0,BLAST_BOOM,v.power,guest,0);
    }
    // ---- Collapse (docs/V2_0.md §3.2 point 4): dust, stone, a shake/sound
    // event, commons in the footprint die, heavies take 400, survivors are
    // pushed to the nearest free cell.
    const rubbleAt=new THREE.Vector3(),rubblePart={tint:0x8a8174,width:4,depth:4,height:2,kind:'rubble'},
      crushContact=makeContact(),crushAt=new THREE.Vector3(),crushOpts={direct:false,blast:0,at:crushAt},freeSpot={x:0,y:0,z:0};
    function collapseHit(c,guest){
      fx?.collapseDust?.(c.x,c.z,c.sx,c.sz);
      rubbleAt.set(c.x,Math.min(3,(c.h||4)*.4),c.z);
      rubblePart.width=Math.min(8,c.sx||4);rubblePart.depth=Math.min(8,c.sz||4);
      fx?.propDebris?.(rubbleAt,'wood',40,null,rubblePart);
      fx?.dust?.(rubbleAt,10);
      emit('collapse',{id:c.id,at:{x:c.x,y:0,z:c.z},sx:c.sx,sz:c.sz,yaw:c.yaw,h:c.h,kind:'building',partner:guest});
      const cs=Math.cos(c.yaw||0),sn=Math.sin(c.yaw||0),hx=c.sx*.5+.35,hz=c.sz*.5+.35;
      const inside=p=>{const dx=p.x-c.x,dz=p.z-c.z,lx=cs*dx-sn*dz,lz=sn*dx+cs*dz;return Math.abs(lx)<=hx&&Math.abs(lz)<=hz};
      tauntBatch++;
      try{
        for(const e of npcs){
          if(e.hp<=0||e.falling||e.pendingImpact||!inside(e.p))continue;
          crushAt.set(e.p.x,e.p.y+3,e.p.z);
          crushContact.at.set(e.p.x,e.p.y+1.1,e.p.z);crushContact.direction.set(0,-1,0);crushContact.normal.set(0,1,0);
          crushContact.zone='torso';crushContact.capsuleT=.5;
          damage(e,heavyBody(e)?400:e.hp,'launcher',crushContact,crushOpts,null,1,guest);
        }
      }finally{tauntBatch--;flushTaunt()}
      for(const who of inventories){
        const o=who.owner;
        if(o.hp<=0||!inside(o)||!world.open?.nearestFree)continue;
        const q=world.open.nearestFree(o.x,o.z,freeSpot);
        if(q){o.x=q.x;o.y=q.y;o.z=q.z;o.vx=o.vz=0;emit('shove',{at:{x:c.x,y:0,z:c.z},partner:who.guest,collapse:true})}
      }
    }
    // The blade is a finite segment. Sample the same curve as the two-hand
    // rig, including substeps on a delayed frame. Hit each victim once per swing,
    // with an independent hit set for the other player.
    const grip={},previousGrip={},edge=new THREE.Vector3(),blade=new THREE.Vector3(),
      point=new THREE.Vector3(),center=new THREE.Vector3(),sweep=new THREE.Vector3(),
      plane=new THREE.Vector3(),torso=new THREE.Vector3(),cutContact=makeContact();
    // One front per player. Its lifetime (0.75 s) extends past recovery.
    // Keep its contacts independent from the next stroke, even after a roll.
    const waves=Array.from({length:2},(_,slot)=>({
      slot,active:false,distance:0,firstStep:0,yaw:0,flaming:false,x:0,y:0,z:0,
      origin:new THREE.Vector3(),forward:new THREE.Vector3(),struck:new Set()
    }));
    const waveEndPoint=new THREE.Vector3(),waveSample=new THREE.Vector3(),wavePlane=new THREE.Vector3(),
      waveDir=new THREE.Vector3(),waveCut=makeContact();
    const wavePath=(a,b)=>world.wavePath?world.wavePath(a,b):canSee(a,b)?1:0;
    function launchWave(w,gear,remainder){
      const o=gear.owner;
      w.origin.set(o.x,o.y+1.14,o.z);
      w.yaw=gear.slashYaw;w.forward.set(Math.sin(w.yaw),0,Math.cos(w.yaw));
      w.active=true;w.distance=0;w.firstStep=remainder;w.flaming=flameOn(gear);
      emit('swordWave',{at:w.origin,partner:gear.guest,flaming:w.flaming});
    }
    function stopWave(w){
      w.active=false;waveFX?.hide(w.slot);
    }
    // Project the whole swept strip onto each breakable's bounds. A wall
    // between the release point and a lateral prop shields that prop.
    // Open world: hash query over the strip's box; each prop keeps its hp.
    const waveCtx={w:null,from:0,to:0,radius:0};
    function waveProp(prop){
      const {w,from,to,radius}=waveCtx,b=prop.bounds,{origin:o,forward:f}=w;
      if(b.y1>o.y+.9||b.y2<o.y-.92)return;
      const dx=(b.x1+b.x2)*.5-o.x,dz=(b.z1+b.z2)*.5-o.z;
      const u=dx*f.x+dz*f.z,v=dx*f.z-dz*f.x;
      const hx=(b.x2-b.x1)*.5,hz=(b.z2-b.z1)*.5;
      const depth=hx*Math.abs(f.x)+hz*Math.abs(f.z);
      if(u+depth<from||u-depth>to||Math.abs(v)>radius+hx*Math.abs(f.z)+hz*Math.abs(f.x))return;
      const t=clamp(u,from,to);
      waveSample.set(clamp(o.x+t*f.x,b.x1,b.x2),clamp(o.y,b.y1,b.y2),clamp(o.z+t*f.z,b.z1,b.z2));
      if(wavePath(o,waveSample)<1)return;
      world.open.hitProp(prop,WAVE_PROP_DAMAGE,worldOut,o);
    }
    const WAVE_PROP_DAMAGE=120;
    function waveProps(w,from,to,radius){
      if(open&&world.open?.propsInBox){
        const o=w.origin,f=w.forward,r=radius+1;
        const ax=o.x+f.x*from,az=o.z+f.z*from,bx=o.x+f.x*to,bz=o.z+f.z*to;
        waveCtx.w=w;waveCtx.from=from;waveCtx.to=to;waveCtx.radius=radius;
        world.open.propsInBox(Math.min(ax,bx)-r,Math.min(az,bz)-r,Math.max(ax,bx)+r,Math.max(az,bz)+r,waveProp);
        waveCtx.w=null;
        flushWorldOut(o,!!w.slot);
        return;
      }
      if(!world._props||!world.breakProp)return;
      const {origin:o,forward:f}=w;
      for(const prop of world._props){
        const b=prop.bounds;
        if(prop.destroyed||!b||b.y1>o.y+.9||b.y2<o.y-.92)continue;
        const dx=(b.x1+b.x2)*.5-o.x,dz=(b.z1+b.z2)*.5-o.z;
        const u=dx*f.x+dz*f.z,v=dx*f.z-dz*f.x;
        const hx=(b.x2-b.x1)*.5,hz=(b.z2-b.z1)*.5;
        const depth=hx*Math.abs(f.x)+hz*Math.abs(f.z);
        if(u+depth<from||u-depth>to||Math.abs(v)>radius+hx*Math.abs(f.z)+hz*Math.abs(f.x))continue;
        const t=clamp(u,from,to);
        waveSample.set(clamp(o.x+t*f.x,b.x1,b.x2),clamp(o.y,b.y1,b.y2),clamp(o.z+t*f.z,b.z1,b.z2));
        if(wavePath(o,waveSample)<1)continue;
        const part=world.breakProp(prop.id);
        if(part)fx?.propDebris?.(part.center,part.materialType,part.count,o,part);
      }
    }
    function inWave(w,p,from,to,radius){
      const dx=p.x-w.origin.x,dz=p.z-w.origin.z,f=w.forward;
      const along=dx*f.x+dz*f.z;
      return along>.04&&along>=from-.12&&along<=to+1e-7&&Math.abs(dx*f.z-dz*f.x)<=radius&&
        Math.abs(p.y+1.14-w.y)<1.50;
    }
    function stepWave(w,dt){
      const {waveSpeed,waveRange,waveRadius}=window.UTSword;
      const {origin:o,forward:f,struck}=w;
      const from=w.distance,until=Math.min(waveRange,from+waveSpeed*(w.firstStep>=0?w.firstStep:dt));
      w.firstStep=-1;
      waveEndPoint.copy(o).addScaledVector(f,until);
      const fraction=wavePath(o,waveEndPoint),to=until*fraction;
      w.distance=to;w.x=o.x+to*f.x;w.y=o.y;w.z=o.z+to*f.z;
      waveProps(w,from,to,waveRadius);
      // The visible arc runs down toward local +X. Match its angle, keeping
      // the section inside the animated torso even at either tip of the arc.
      wavePlane.set(.69*f.z,1,-.69*f.x).normalize();
      waveDir.set(f.x+.50*f.z,-.345,f.z-.50*f.x).normalize();
      const before=struck.size;
      tauntBatch++;
      try{
        for(const e of npcs){
          if(e.hp<=0||e.falling||e.pendingImpact||struck.has(e)||!inWave(w,e.p,from,to,waveRadius))continue;
          const side=(e.p.x-o.x)*f.z-(e.p.z-o.z)*f.x;
          const shapes=npcBody(e);
          let torsoPart=null;
          for(const part of shapes)if(part.zone==='torso'){torsoPart=part;break}
          if(!torsoPart)torsoPart=shapes[0];
          if(!torsoPart)continue;
          const {a,b}=torsoPart;
          const t=Math.abs(b.y-a.y)<.001?.5:clamp((w.y-.6*side-a.y)/(b.y-a.y),.08,.92);
          waveSample.lerpVectors(a,b,t);
          if(wavePath(o,waveSample)<1)continue;
          surfaceContact(torsoPart,waveSample,waveDir,waveCut);
          waveCut.at.copy(waveSample);struck.add(e);
          damage(e,swordPower(e,3),'sword',waveCut,
            {planeNormal:wavePlane,flaming:w.flaming,wave:true},null,damageFactor(w.slot&&mate?mate:host),!!w.slot);
        }
        for(const t of targets){
          if(t.cooldown>0||struck.has(t)||!inWave(w,t.p,from,to,waveRadius))continue;
          waveSample.set(t.p.x,t.p.y+1.28,t.p.z);
          if(wavePath(o,waveSample)===1){struck.add(t);markTarget(t)}
        }
      }finally{tauntBatch--;flushTaunt()}
      if(struck.size!==before)notify();
      if(fraction<1||to>=waveRange-1e-7)stopWave(w);
      else waveFX?.show(w.slot,w.x,w.y,w.z,w.yaw,to,w.flaming);
    }
    // fire() on a sword: a tap. With sword-moves.js it goes through the same
    // state machine as the held controls (combo cycle, counter after a parry).
    const tapPad={held:false,tap:true,dash:false,parry:false,locked:false,kunai:false,fury:false};
    function startSlash(gear,dir){
      if(!window.UTSword||Math.hypot(dir.x,dir.z)<1e-5)return false;
      const heading=Math.atan2(dir.x,dir.z);
      if(gear.moves){
        const s=syncMoves(gear),act=MOVES.chain(s,0,tapPad);
        if(act!==MOVES.ACT.SLASH&&act!==MOVES.ACT.COUNTER)return false;
        beginMove(gear,s.move,heading,0);return true;
      }
      gear.slash=(gear.slash+1)%window.UTSword.count;gear.slashProgress=0;
      if(gear.slash===3)waves[+gear.guest].struck.clear();
      gear.slashYaw=heading;gear.struck.clear();
      gear.shotWait=window.UTSword.duration;
      emit('swordSwing',{slash:gear.slash,flaming:flameOn(gear),partner:gear.guest});
      notify();return true;
    }
    // ---------------------------------------------------------------------------
    // Skanderbeg samurai (docs §5). UTSwordMoves owns combo, buffer, charge,
    // dash and parry timing; gear.slash/slashProgress (advanced only by
    // stepSlash) stay the one clock read by the rig, the network pose and the
    // collisions, so the state machine is re-synced from it on every read.
    // 2.0: UTSwordMoves.duration(i,tier) (twin blades: strokes 0-3 ×0.9).
    const strokeDuration=(i,tier=0)=>MOVES?MOVES.duration(i,tier):window.UTSword.duration;
    function syncMoves(gear){
      const s=gear.moves;
      s.tier=gear.sword?tierOf(gear.owner):0;s.style=styleOf(gear.owner);
      if(gear.slashProgress>=0){s.move=gear.slash;s.t=gear.slashProgress;s.elapsed=s.t*strokeDuration(gear.slash,s.tier)}
      else if(s.move>=0){s.move=-1;s.t=-1;s.elapsed=0}
      return s;
    }
    const pad={held:false,tap:false,dash:false,parry:false,locked:false,kunai:false,fury:false,dir:0};
    // Once per tick from advanceMotion: held attack (input.fire), a press and
    // release between ticks (swordTap) and the parry/dash edges, consumed here.
    function swordControl(gear,m,dt,input,yaw,dx,dz,directed){
      const s=syncMoves(gear),A=MOVES.ACT,K=kitOf(gear);
      // Co-op input lost or paused (coop-game.js): forget the hold and any
      // pending charge, so no release is seen and nothing is unleashed.
      if(input.drop){input.drop=false;s.held=false;s.pending=false;s.hold=0;s.charge=-1;s.swallow=false}
      // The Samurai's third stroke follows the stick (MOVES.DIR).
      const ax=input.x||0,ay=input.y||0;
      pad.dir=ax*ax+ay*ay<.09?0:ay>.5*Math.abs(ax)?1:ay<-Math.abs(ax)?4:ax<0?2:3;
      pad.held=!!input.fire;pad.tap=!!input.swordTap;pad.dash=!!input.dash;pad.parry=!!input.parry;
      // 2.0 edges: E/«Lame» throws the blade fan, G/«Furia» starts the fury.
      pad.kunai=!!input.kunai;pad.fury=!!input.fury;
      pad.locked=m.rolling||bulletCam.active||finished;
      input.swordTap=input.dash=input.parry=input.kunai=input.fury=false;
      const charging=gear.charge>=0,act=MOVES.chain(s,dt,pad);
      if(act===A.SLASH||act===A.IAIDO||act===A.PARRY||act===A.COUNTER||act===A.FLURRY||act===A.KUNAI)
        beginMove(gear,s.move,yaw,act===A.IAIDO?s.used:0);
      // The dash follows the stick, or the view when the stick is idle.
      else if(act===A.DASH)beginMove(gear,s.move,directed?Math.atan2(dx,dz):yaw,0);
      // The flying kick leaps on along the dash it comes from.
      else if(act===A.FLYKICK)beginMove(gear,s.move,gear.slashYaw,0);
      else if(act===A.FURY){
        beginMove(gear,K.TURBINE,yaw,0);
        banner((s.style?'TEMPESTA DI LAME · ':"FURIA DELL'AQUILA · ")+MOVES.furySeconds+' s',gear.guest);
        emit('swordFury',{phase:'start',seconds:s.fury,partner:gear.guest});
      }
      else if(act===A.FURY_TICK)furyTick(gear);
      else if(act===A.FURY_END){
        if(gear.slash===K.TURBINE&&gear.slashProgress>=0){gear.slashProgress=-1;gear.struck.clear()}
        emit('swordFury',{phase:'end',lock:s.furyLock,partner:gear.guest});notify();
      }
      else if(act===A.CANCEL&&gear.slashProgress>=0){gear.slashProgress=-1;gear.struck.clear()}
      // The whirlwind resumes after a dash in the fury (the machine restarts it silently).
      if(s.fury>0&&s.move===K.TURBINE&&!(gear.slash===K.TURBINE&&gear.slashProgress>=0))beginMove(gear,K.TURBINE,yaw,0);
      gear.charge=s.charge;
      if(act===A.CHARGE){gear.chargeFull=false;emit('swordCharge',{phase:'start',charge:0,partner:gear.guest})}
      else if(s.charge>=1&&!gear.chargeFull){gear.chargeFull=true;emit('swordCharge',{phase:'full',charge:1,partner:gear.guest})}
      else if(charging&&s.charge<0)emit('swordCharge',{phase:act===A.IAIDO?'release':'cancel',charge:gear.used,partner:gear.guest});
    }
    function beginMove(gear,index,heading,used){
      const spec=MOVES.moves[index],o=gear.owner;
      gear.slash=index;gear.slashProgress=0;gear.slashYaw=heading;gear.struck.clear();gear.stab=-1;
      if(index===3)waves[+gear.guest].struck.clear();
      // Strokes 0-3 keep the 1.8 rate limit; the new moves are timed by the clock.
      gear.shotWait=index<MOVES.first?MOVES.duration(index,gear.moves.tier):0;
      gear.used=used;gear.sweepX=o.x;gear.sweepZ=o.z;
      emit('swordSwing',{slash:index,move:spec.name,charged:spec.charged,power:used,flaming:flameOn(gear),partner:gear.guest,
        tier:gear.moves.tier,fury:gear.moves.fury>0});
      notify();
    }
    // Claw or boss blow on a parrying swordsman, from the front only.
    // Returns the damage factor: 0 perfect, .25 simple, 1 no parry.
    function parried(victim,e,origin){
      const gear=victim===player?host:victim===partner?mate:null;
      if(!gear?.moves||!gear.sword||gear.slash!==MOVES.PARRY||gear.slashProgress<0)return 1;
      const dx=origin.x-victim.x,dz=origin.z-victim.z,len=Math.hypot(dx,dz);
      if(len>.05&&(dx*Math.sin(gear.slashYaw)+dz*Math.cos(gear.slashYaw))<-.2*len)return 1;
      const result=MOVES.block(syncMoves(gear));
      if(result==='none')return 1;
      const perfect=result==='perfect';
      // The opening: the attacker's arm is thrown back and it reels a step.
      if(perfect&&e&&e.hp>0){
        e.hitTime=e.isBoss?.22:1;
        if(!e.isBoss){
          e.swing=0;e.attackTimer=Math.max(e.attackTimer,1.1);
          const ix=len>.05?dx/len:Math.sin(gear.slashYaw),iz=len>.05?dz/len:Math.cos(gear.slashYaw);
          if(e.impactDir){e.impactDir.x=ix;e.impactDir.z=iz}else e.impactDir={x:ix,z:iz};
          e.impulse=Math.max(e.impulse||0,1.4);
        }
      }
      emit('swordParry',{perfect,partner:gear.guest,targetId:e?.id??-1,
        at:{x:victim.x+Math.sin(gear.slashYaw)*.45,y:victim.y+1.6,z:victim.z+Math.cos(gear.slashYaw)*.45}});
      return perfect?0:MOVES.parryFactor;
    }
    const moveHit={planeNormal:null,flaming:false,charged:false,impulse:.6,mult:1,still:0};
    function moveOptions(gear,spec,plane){
      moveHit.planeNormal=plane;moveHit.flaming=flameOn(gear);moveHit.charged=spec.charged;moveHit.mult=spec.damage;moveHit.still=spec.still||0;
      // A full Iaido throws the halves hardest; the counter is a strong spin.
      moveHit.impulse=gear.slash===kitOf(gear).IAIDO?.35+.65*clamp(gear.used,0,1):spec.charged?.8:.6;
      return moveHit;
    }
    function stepMove(gear,from,to){
      const index=gear.slash,spec=MOVES.moves[index],o=gear.owner;
      // 2.0 tier moves (docs/V2_0.md §2b.2): the fan throws at t=.30, the
      // flying kick lands at t=.62, the flurry thrusts, the whirlwind ticks.
      if(spec.throwAt>=0){if(from<spec.throwAt&&to>=spec.throwAt)throwFan(gear);return}
      if(spec.land&&from<spec.land&&to>=spec.land)landShock(gear,spec);
      // World props: once per move, as the contact window passes its middle.
      const mid=(spec.active[0]+spec.active[1])*.5;
      if(!spec.area&&spec.active[1]>spec.active[0]&&from<mid&&to>=mid)swordProps(gear,spec.reach);
      if(spec.area)return;
      if(spec.stabs){stepStabs(gear,spec,from,to);return}
      // Samurai impalements: held on the steel, then torn out; `arc` is the
      // window in which the same move also cuts.
      if(spec.impale){stepImpale(gear,spec,from,to);if(!spec.arc)return}
      if(index>=MOVES.count)flick(gear,index,spec,from,to);
      const reach=spec.arc||spec.active,lo=Math.max(reach[0],from),hi=Math.min(reach[1],to);
      // The swept path starts where the move began, so the Iaido's first
      // contact tick also covers the run made while the blade left the scabbard.
      if(hi<=lo){if(from>=reach[0]){gear.sweepX=o.x;gear.sweepZ=o.z}return}
      const x0=gear.sweepX,z0=gear.sweepZ;gear.sweepX=o.x;gear.sweepZ=o.z;
      const before=gear.struck.size;
      tauntBatch++;
      try{
        if(spec.dash&&!spec.cone)pathCut(gear,spec,x0,z0);
        else bladeArc(gear,spec,lo,hi);
      }finally{tauntBatch--;flushTaunt()}
      if(gear.struck.size!==before)notify();
    }
    // The blade stops dead and the blood on it flies on, off the point.
    function flick(gear,index,spec,from,to){
      const stop=(spec.arc||spec.active)[1]-.035;
      if(from>=stop||to<stop||!gear.struck.size||!fx?.slash)return;
      const o=gear.owner,sn=Math.sin(gear.slashYaw),cs=Math.cos(gear.slashYaw);
      for(let b=MOVES.twin(index,gear.moves.tier)?1:0;b>=0;b--){
        if(b){MOVES.offhand(index,stop,grip);MOVES.offhand(index,stop-.012,previousGrip)}
        else{MOVES.pose(index,stop,grip);MOVES.pose(index,stop-.012,previousGrip)}
        const vx=grip.x-previousGrip.x+1.1*(grip.dx-previousGrip.dx),vy=grip.y-previousGrip.y+1.1*(grip.dy-previousGrip.dy),vz=grip.z-previousGrip.z+1.1*(grip.dz-previousGrip.dz);
        blade.set(cs*grip.dx+sn*grip.dz,grip.dy,cs*grip.dz-sn*grip.dx);
        edge.set(o.x+cs*grip.x+sn*grip.z,o.y+grip.y,o.z+cs*grip.z-sn*grip.x).addScaledVector(blade,1.1);
        sweep.set(cs*vx+sn*vz,vy,cs*vz-sn*vx);
        fx.slash(edge,sweep,blade,.38,o.y,.75);
      }
    }
    // Dash and Iaido cut while running: everything within the move's reach
    // (1.5 / 2.6 m) of the path covered this tick is cut at the waist; at the
    // two ends of the run only what is not behind it.
    function pathCut(gear,spec,x0,z0){
      const o=gear.owner,sn=Math.sin(gear.slashYaw),cs=Math.cos(gear.slashYaw),struck=gear.struck;
      const sx=o.x-x0,sz=o.z-z0,run=sx*sx+sz*sz;
      // The dash cuts along the run, the Iaido's draw sweeps left to right.
      if(gear.slash===kitOf(gear).IAIDO)sweep.set(-cs,0,sn);else sweep.set(sn,0,cs);
      plane.set(.24*cs,1,-.24*sn).normalize();
      const opts=moveOptions(gear,spec,plane);
      for(const e of npcs){
        if(e.hp<=0||e.falling||e.pendingImpact||struck.has(e)||Math.abs(e.p.y-o.y)>1.65)continue;
        const u=run>1e-8?clamp(((e.p.x-x0)*sx+(e.p.z-z0)*sz)/run,0,1):1;
        const px=x0+sx*u,pz=z0+sz*u,ex=e.p.x-px,ez=e.p.z-pz;
        if(ex*ex+ez*ez>(spec.reach+.3*(e.scale||1))**2)continue;
        if((u>=1-1e-6||u<=1e-6)&&ex*sn+ez*cs<-.2)continue;
        let shape=null;
        for(const part of npcBody(e))if(part.zone==='torso'){shape=part;break}
        if(!shape)continue;
        const {a,b}=shape,k=Math.abs(b.y-a.y)<.001?.5:clamp((o.y+1.02-a.y)/(b.y-a.y),.1,.9);
        point.lerpVectors(a,b,k);torso.set(px,o.y+1.1,pz);
        if(!canSee(torso,point))continue;
        surfaceContact(shape,point,sweep,cutContact);cutContact.at.copy(point);
        struck.add(e);
        damage(e,swordPower(e),'sword',cutContact,opts,null,damageFactor(gear),gear.guest);
      }
      for(const target of targets){
        if(target.cooldown>0||struck.has(target))continue;
        const u=run>1e-8?clamp(((target.p.x-x0)*sx+(target.p.z-z0)*sz)/run,0,1):1;
        const ex=target.p.x-x0-sx*u,ez=target.p.z-z0-sz*u;
        if(ex*ex+ez*ez>spec.reach*spec.reach)continue;
        center.set(target.p.x,target.p.y+1.28,target.p.z);torso.set(x0+sx*u,o.y+1.1,z0+sz*u);
        if(canSee(torso,center)){struck.add(target);markTarget(target)}
      }
    }
    // Counter: the blade of the shared pose, lengthened to the move's reach
    // (2.4 m) and swept with the same capsule test as the strokes. No
    // frontal cone: the spin goes all round. 2.0: the flying kick samples
    // the same way inside its 120° cone, its blade raised by the leap
    // (MOVES.lift; the player's own y never leaves the ground), and with
    // twin blades (T2) the second one (MOVES.offhand) cuts too, sharing the
    // stroke's single hit set.
    const grip2={},previousGrip2={};
    function bladeArc(gear,spec,lo,hi){
      const o=gear.owner,index=gear.slash,struck=gear.struck;
      const sn=Math.sin(gear.slashYaw),cs=Math.cos(gear.slashYaw),length=Math.max(1.21,spec.reach-.55);
      const blades=(MOVES.twin?MOVES.twin(index,gear.moves.tier):gear.moves.tier>=2)?2:1,cone=spec.cone>0?Math.cos(spec.cone):-2,factor=damageFactor(gear);
      torso.set(o.x,o.y+1.23,o.z);
      const samples=Math.ceil((hi-lo)/.004);
      for(let b=0;b<blades;b++){
        const g=b?grip2:grip,pg=b?previousGrip2:previousGrip;
        for(let i=1;i<=samples;i++){
          const u=lo+(hi-lo)*i/samples;
          if(b){MOVES.offhand(index,u,g);MOVES.offhand(index,u-.003,pg)}
          else{MOVES.pose(index,u,g);MOVES.pose(index,u-.003,pg)}
          const up=spec.lift?MOVES.lift(index,u):0,upPrev=spec.lift?MOVES.lift(index,u-.003):0;
          blade.set(cs*g.dx+sn*g.dz,g.dy,cs*g.dz-sn*g.dx);
          edge.set(o.x+cs*g.x+sn*g.z,o.y+g.y+up,o.z+cs*g.z-sn*g.x).addScaledVector(blade,.19);
          const vx=g.x-pg.x+(g.dx-pg.dx)*length*.5,
            vy=g.y-pg.y+up-upPrev+(g.dy-pg.dy)*length*.5,
            vz=g.z-pg.z+(g.dz-pg.dz)*length*.5;
          sweep.set(cs*vx+sn*vz,vy,cs*vz-sn*vx);
          if(sweep.lengthSq()<1e-12)continue;
          sweep.normalize();
          plane.crossVectors(blade,sweep);
          if(plane.lengthSq()<1e-8)continue;
          plane.normalize();
          if(plane.y<0)plane.negate();
          const opts=moveOptions(gear,spec,plane);
          for(const e of npcs){
            if(e.hp<=0||e.falling||e.pendingImpact||struck.has(e)||Math.abs(e.p.y-o.y)>1.65||
              flat(e.p,o)>spec.reach+.4+.55*(e.scale||1))continue;
            if(cone>-2){
              const tx=e.p.x-o.x,tz=e.p.z-o.z,d=Math.hypot(tx,tz);
              if(d>.35&&tx*sn+tz*cs<cone*d)continue;
            }
            let nearest=length,shape=null;
            for(const part of npcBody(e)){
              const distance=capsuleEntry(edge,blade,part,.05);
              if(distance<nearest){nearest=distance;shape=part}
            }
            if(!shape)continue;
            point.copy(edge).addScaledVector(blade,nearest);
            center.set(e.p.x,point.y,e.p.z);
            if(!canSee(torso,edge)||!canSee(edge,point)||!canSee(torso,center))continue;
            surfaceContact(shape,point,sweep,cutContact);
            cutContact.at.lerpVectors(shape.a,shape.b,cutContact.capsuleT);
            struck.add(e);
            damage(e,swordPower(e),'sword',cutContact,opts,null,factor,gear.guest);
          }
          for(const target of targets){
            if(target.cooldown>0||struck.has(target))continue;
            center.set(target.p.x,target.p.y+1.28,target.p.z);
            const distance=clamp(point.subVectors(center,edge).dot(blade),0,length);
            point.copy(edge).addScaledVector(blade,distance);
            if(point.distanceToSquared(center)<.24&&canSee(torso,center)){struck.add(target);markTarget(target)}
          }
        }
      }
    }
    // ---- Samurai impalements (docs/SAMURAI.md). Common bodies in front are
    // run through at `in`: they hang on the blade (frozen, reeling, up to
    // `raise` metres off the ground) and die when it is torn out at `out`, or
    // earlier if the move is broken off. Heavy bodies take the thrust and
    // keep standing; the Sentinel's shield still turns it.
    const pinPlane=new THREE.Vector3(),pinDir=new THREE.Vector3(),pinCut=makeContact(),
      pinOpts={planeNormal:pinPlane,flaming:false,charged:true,impulse:.8,mult:1,impale:true,tear:false};
    let tears=0;
    function pinContact(gear,e,out){
      const sn=Math.sin(gear.slashYaw),cs=Math.cos(gear.slashYaw),o=gear.owner,K=kitOf(gear);
      let shape=null;
      for(const part of npcBody(e))if(part.zone==='torso'){shape=part;break}
      if(!shape)return false;
      const {a,b}=shape,k=Math.abs(b.y-a.y)<.001?.5:clamp((o.y+1.2+(e.hop||0)-a.y)/(b.y-a.y),.1,.9);
      point.lerpVectors(a,b,k);
      // In: along the blade. Out: off the steel, sideways when the body turns.
      if(!out)pinDir.set(sn,gear.slash===K.FLYKICK?-1.4:.05,cs);
      else if(gear.slash===K.COUNTER)pinDir.set(sn*.4-cs,.25,cs*.4+sn);
      else pinDir.set(sn,.45,cs);
      pinDir.normalize();
      // How the body opens: apart on the two blades, slantwise on the twisted
      // thrust, across when the hips drag the edge out.
      if(gear.slash===K.COUNTER)pinPlane.set(-cs*.2,1,sn*.2);
      else if(gear.slash===K.KUNAI||gear.slash===K.FLYKICK)pinPlane.set(cs,.12,-sn);
      else pinPlane.set(cs*.8,.6,-sn*.8);
      pinPlane.normalize();
      const both=gear.slash===K.KUNAI,dive=gear.slash===K.FLYKICK;
      pinOpts.tear=dive||!!out&&(both||gear.tearing||(tears++&1)===0);
      surfaceContact(shape,point,pinDir,pinCut);pinCut.at.copy(point);
      pinOpts.flaming=flameOn(gear);pinOpts.mult=MOVES.moves[gear.slash].damage;
      return true;
    }
    function stepImpale(gear,spec,from,to){
      const im=spec.impale,o=gear.owner,sn=Math.sin(gear.slashYaw),cs=Math.cos(gear.slashYaw),struck=gear.struck,before=struck.size;
      if(from<im.in+.09&&to>=im.in){
        torso.set(o.x,o.y+1.23,o.z);
        tauntBatch++;
        try{
          for(const e of npcs){
            if(e.hp<=0||e.falling||e.pendingImpact||struck.has(e)||Math.abs(e.p.y-o.y)>1.2)continue;
            const tx=e.p.x-o.x,tz=e.p.z-o.z,u=tx*sn+tz*cs,v=Math.abs(tx*cs-tz*sn),r=.3*(e.scale||1);
            if(u<-r||u>im.reach+r||v>im.half+r)continue;
            const held=im.hold!==false&&!heavyBody(e)&&!(e.shielded&&twinPower<=0);
            if(held&&gear.pinCount>=im.max||!pinContact(gear,e,false)||!canSee(torso,point))continue;
            struck.add(e);
            damage(e,held?.5:swordPower(e),'sword',pinCut,pinOpts,null,held?1:damageFactor(gear),gear.guest);
            if(held&&e.hp>0){
              if(!gear.pinCount)gear.tearing=!gear.guest&&--pinsToSlow<=0;
              gear.pinMove=gear.slash;gear.pins[gear.pinCount++]=e;e.leap=0;e.swing=0}
            emit('swordImpale',{phase:'in',held,targetId:e.id,at:{x:point.x,y:point.y,z:point.z},partner:gear.guest});
          }
          for(const target of targets){
            if(target.cooldown>0||struck.has(target))continue;
            const tx=target.p.x-o.x,tz=target.p.z-o.z,u=tx*sn+tz*cs;
            if(u<0||u>im.reach||Math.abs(tx*cs-tz*sn)>im.half+.3)continue;
            center.set(target.p.x,target.p.y+1.28,target.p.z);
            if(canSee(torso,center)){struck.add(target);markTarget(target)}
          }
        }finally{tauntBatch--;flushTaunt()}
      }
      if(gear.pinCount){
        const cue=im.out-.055;
        if(gear.tearing&&from<cue&&to>=cue&&beginSlow(2.5,.22,gear.pins[0]))pinsToSlow=4+Math.floor(cosmetic()*3);
        if(to>=im.out)releasePins(gear);
        else{
          const dt=(to-from)*strokeDuration(gear.slash,gear.moves.tier),near=1-Math.exp(-dt*16),up=smoothStep((to-im.in)/(im.out-im.in)*1.6-.3)*im.raise;
          for(let i=0;i<gear.pinCount;i++){
            const e=gear.pins[i];
            if(e.hp<=0)continue;
            // Side by side on the points, an arm's length and a hilt away.
            const side=i?(i===1?.42:-.42):0,ahead=1.12+.10*i;
            const dx=o.x+sn*ahead+cs*side-e.p.x,dz=o.z+cs*ahead-sn*side-e.p.z;
            const moved=world.move(e.p,dx*near,dz*near,e.radius||.27,false,e.height);
            if(validPoint(moved))e.p=moved;
            e.yaw=Math.atan2(o.x-e.p.x,o.z-e.p.z);
            e.frozen=Math.max(e.frozen||0,.10);e.swing=0;e.hitTime=.85;e.impulse=0;e.hop=up;
            if(e.impactDir){e.impactDir.x=sn;e.impactDir.z=cs}
          }
        }
      }
      if(struck.size!==before)notify();
    }
    const smoothStep=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
    // The blade leaves the bodies: they die on it and fall whole.
    function releasePins(gear){
      const n=gear.pinCount;
      if(!n)return;
      gear.pinCount=0;
      if(gear.owner.hp<=0||finished){for(let i=0;i<n;i++)freePin(gear,i);return}
      tauntBatch++;
      try{
        for(let i=0;i<n;i++){
          const e=gear.pins[i];
          if(e.hp>0&&pinContact(gear,e,true)){
            damage(e,swordPower(e),'sword',pinCut,pinOpts,null,Math.max(1,damageFactor(gear)),gear.guest);
            emit('swordImpale',{phase:'out',held:true,targetId:e.id,at:{x:point.x,y:point.y,z:point.z},partner:gear.guest});
          }
          freePin(gear,i);
        }
      }finally{tauntBatch--;flushTaunt()}
      notify();
    }
    function freePin(gear,i){const e=gear.pins[i];gear.pins[i]=null;if(e){e.hop=0;e.frozen=Math.min(e.frozen||0,.02)}}
    function dropPins(gear){for(let i=0;i<gear.pinCount;i++)freePin(gear,i);gear.pinCount=0}
    // ---- 2.0 tier moves (docs/V2_0.md §2b.2-§2b.5)
    // Flurry: six thrusts (T2: twelve, the second blade in between), each a
    // fresh hit set; 2.5 m inside ±14° of the move's heading.
    function stepStabs(gear,spec,from,to){
      const o=gear.owner,tier=gear.moves.tier,struck=gear.struck,before=struck.size;
      const n=Math.max(1,Math.ceil((to-from)/.02));
      tauntBatch++;
      try{
        for(let i=1;i<=n;i++){
          const k=MOVES.stabActive(gear.slash,from+(to-from)*i/n,tier);
          if(k<0)continue;
          if(k!==gear.stab){gear.stab=k;struck.clear()}
          stabHits(gear,spec,o,k>=spec.stabs.length);
        }
      }finally{tauntBatch--;flushTaunt()}
      if(struck.size!==before)notify();
    }
    function stabHits(gear,spec,o,second){
      const sn=Math.sin(gear.slashYaw),cs=Math.cos(gear.slashYaw),slope=Math.tan(spec.cone),struck=gear.struck;
      sweep.set(sn,0,cs);plane.set((second?-.24:.24)*cs,1,(second?.24:-.24)*sn).normalize();
      torso.set(o.x,o.y+1.23,o.z);
      const opts=moveOptions(gear,spec,plane),factor=damageFactor(gear);
      for(const e of npcs){
        if(e.hp<=0||e.falling||e.pendingImpact||struck.has(e)||Math.abs(e.p.y-o.y)>1.65)continue;
        const tx=e.p.x-o.x,tz=e.p.z-o.z,u=tx*sn+tz*cs,v=Math.abs(tx*cs-tz*sn),r=.3*(e.scale||1);
        if(u<-r||u>spec.reach+r||v>Math.max(0,u)*slope+r)continue;
        let shape=null;
        for(const part of npcBody(e))if(part.zone==='torso'){shape=part;break}
        if(!shape)continue;
        const {a,b}=shape,k=Math.abs(b.y-a.y)<.001?.5:clamp((o.y+1.2-a.y)/(b.y-a.y),.1,.9);
        point.lerpVectors(a,b,k);
        if(!canSee(torso,point))continue;
        surfaceContact(shape,point,sweep,cutContact);cutContact.at.copy(point);
        struck.add(e);
        damage(e,swordPower(e),'sword',cutContact,opts,null,factor,gear.guest);
      }
      for(const target of targets){
        if(target.cooldown>0||struck.has(target))continue;
        const tx=target.p.x-o.x,tz=target.p.z-o.z,u=tx*sn+tz*cs,v=Math.abs(tx*cs-tz*sn);
        if(u<0||u>spec.reach||v>u*slope+.3)continue;
        center.set(target.p.x,target.p.y+1.28,target.p.z);
        if(canSee(torso,center)){struck.add(target);markTarget(target)}
      }
    }
    // Flying kick landing: everything within 2.2 m staggers for 0.6 s (no damage).
    function landShock(gear,spec){
      const o=gear.owner,r2=spec.shock*spec.shock;
      for(const e of npcs){
        if(e.hp<=0||e.isBoss||e.falling||e.pendingImpact||Math.abs(e.p.y-o.y)>1.2)continue;
        const dx=e.p.x-o.x,dz=e.p.z-o.z,d2=dx*dx+dz*dz;
        if(d2>r2)continue;
        const d=Math.sqrt(d2)||1;
        e.swing=0;e.attackTimer=Math.max(e.attackTimer,spec.stagger);e.hitTime=Math.max(e.hitTime,spec.stagger);
        if(e.impactDir){e.impactDir.x=dx/d;e.impactDir.z=dz/d}else e.impactDir={x:dx/d,z:dz/d};
        e.impulse=Math.max(e.impulse||0,1.2);
      }
      emit('swordLand',{at:{x:o.x,y:o.y,z:o.z},radius:spec.shock,partner:gear.guest});
      if(open&&world.open?.damagePropsNear){world.open.damagePropsNear(o.x,o.z,spec.shock,30,worldOut,o);flushWorldOut(o,gear.guest)}
    }
    // Sword on the open world's furniture: damagePropsNear around the blade,
    // once per stroke (docs/V2_0.md §3.1).
    const SWORD_PROP_DAMAGE=40;
    function swordProps(gear,reach){
      if(!open||!world.open?.damagePropsNear)return;
      const o=gear.owner,r=Math.max(1.2,reach);
      const x=o.x+Math.sin(gear.slashYaw)*r*.6,z=o.z+Math.cos(gear.slashYaw)*r*.6;
      if(world.open.damagePropsNear(x,z,r*.75,SWORD_PROP_DAMAGE,worldOut,o))flushWorldOut(o,gear.guest);
      else flushWorldOut(o,gear.guest);
    }
    // Blade fan (move 9): 5 blades over 50° (T2: 8 over 70°) from the free
    // hand, one pool shared by both swordsmen. The 'kunai' event lets the
    // co-op guest spawn the same blades as visuals only.
    const kunaiPool=(host.sword||mate?.sword)&&MOVES?.createKunai?MOVES.createKunai(16):null;
    function throwFan(gear){
      if(!kunaiPool)return;
      const o=gear.owner,fan=MOVES.kunaiFan(gear.moves.tier);
      const n=MOVES.throwKunai(kunaiPool,o.x,o.y,o.z,gear.slashYaw,fan.count,fan.spread,gear.guest?1:0);
      emit('kunai',{at:{x:o.x,y:o.y,z:o.z},yaw:gear.slashYaw,count:n,spread:fan.spread,partner:gear.guest});
    }
    // One stable callback for stepKunai (no closures per frame): the first
    // body along the step takes the blade, a wall stops it.
    const kunaiFrom=new THREE.Vector3(),kunaiTo=new THREE.Vector3(),kunaiDir=new THREE.Vector3(),kunaiPlane=new THREE.Vector3(0,1,0),
      kunaiCut=makeContact(),kunaiOpts={planeNormal:kunaiPlane,flaming:false,charged:false,impulse:.6,mult:.6,kunai:true};
    function kunaiHit(i,x0,y0,z0,x1,y1,z1){
      kunaiFrom.set(x0,y0,z0);kunaiTo.set(x1,y1,z1);
      const len=kunaiFrom.distanceTo(kunaiTo);if(len<1e-6)return false;
      kunaiDir.subVectors(kunaiTo,kunaiFrom).multiplyScalar(1/len);
      let best=len,hit=null,shape=null;
      for(const e of npcs){
        if(e.hp<=0||e.falling||e.pendingImpact)continue;
        const s=e.scale||1,mx=(x0+x1)*.5-e.p.x,mz=(z0+z1)*.5-e.p.z;
        if(mx*mx+mz*mz>(len*.5+.9*s)**2||y0<e.p.y-.2||y0>e.p.y+2*s)continue;
        for(const part of npcBody(e)){const d=capsuleEntry(kunaiFrom,kunaiDir,part,.04);if(d<best){best=d;hit=e;shape=part}}
      }
      let mark=null;
      for(const target of targets){
        if(target.cooldown>0)continue;
        const dx=target.p.x-x0,dz=target.p.z-z0,u=clamp(dx*kunaiDir.x+dz*kunaiDir.z,0,len);
        if(u<best&&Math.abs(y0-target.p.y-1.28)<.6&&(dx-u*kunaiDir.x)**2+(dz-u*kunaiDir.z)**2<.25){best=u;mark=target;hit=null}
      }
      kunaiTo.copy(kunaiFrom).addScaledVector(kunaiDir,best);
      if(!canSee(kunaiFrom,kunaiTo)){fx?.impact?.(lastClear(kunaiFrom,kunaiTo),kunaiDir,'surface');return true}
      if(mark){markTarget(mark);return true}
      if(!hit)return false;
      const owner=kunaiPool.owner[i],gear=owner&&mate?mate:host;
      surfaceContact(shape,kunaiTo,kunaiDir,kunaiCut);
      kunaiPlane.set(-kunaiDir.z*.3,1,kunaiDir.x*.3).normalize();
      kunaiOpts.flaming=flameOn(gear);
      damage(hit,swordPower(hit),'sword',kunaiCut,kunaiOpts,null,damageFactor(gear),!!owner);
      return true;
    }
    function stepKunaiPool(dt){
      if(!kunaiPool)return;
      tauntBatch++;
      try{MOVES.stepKunai(kunaiPool,dt,kunaiHit)}finally{tauntBatch--;flushTaunt()}
      cuts?.kunai?.sync?.(kunaiPool,dt);
    }
    // Eagle fury (move 11): a tick every 0.125 s cuts everything alive within
    // 3.5 m (|dy| ≤ 1.6, clear line): commons and elites in half (the
    // sword-fx budget of 3 new cuts per frame applies, the rest fall as
    // ragdolls), heavies 122·0.5·dmg; at most 8 kills per tick.
    const furyPlane=new THREE.Vector3(),furyDir=new THREE.Vector3(),furyCut=makeContact(),
      furyOpts={planeNormal:furyPlane,flaming:false,charged:true,impulse:.6,mult:.5,force:false,fury:true};
    function furyTick(gear){
      const o=gear.owner,R=MOVES.moves[kitOf(gear).TURBINE].area,factor=damageFactor(gear),struck=gear.struck,before=struck.size;
      torso.set(o.x,o.y+1.1,o.z);furyOpts.flaming=flameOn(gear);
      let killed=0;
      tauntBatch++;
      try{
        for(const e of npcs){
          if(killed>=MOVES.furyKills)break;
          if(e.hp<=0||e.falling||e.pendingImpact||Math.abs(e.p.y-o.y)>MOVES.furyDy)continue;
          const dx=e.p.x-o.x,dz=e.p.z-o.z,d2=dx*dx+dz*dz,reach=R+(e.radius||.27);
          if(d2>reach*reach)continue;
          let shape=null;
          for(const part of npcBody(e))if(part.zone==='torso'){shape=part;break}
          if(!shape)continue;
          const {a,b}=shape,k=Math.abs(b.y-a.y)<.001?.5:clamp((o.y+1.05-a.y)/(b.y-a.y),.1,.9);
          point.lerpVectors(a,b,k);
          if(!canSee(torso,point))continue;
          const d=Math.sqrt(d2)||1;
          // Tangent of the turn (the whirlwind spins to the right) and a cut plane level with it.
          furyDir.set(-dz/d,0,dx/d);furyPlane.set(dx/d*.18,1,dz/d*.18).normalize();
          surfaceContact(shape,point,furyDir,furyCut);furyCut.at.copy(point);
          const alive=e.hp>0;struck.add(e);
          damage(e,swordPower(e),'sword',furyCut,furyOpts,null,factor,gear.guest);
          if(alive&&e.hp<=0)killed++;
        }
        for(const target of targets){
          if(target.cooldown>0)continue;
          if((target.p.x-o.x)**2+(target.p.z-o.z)**2<=R*R){center.set(target.p.x,target.p.y+1.28,target.p.z);if(canSee(torso,center))markTarget(target)}
        }
      }finally{tauntBatch--;flushTaunt()}
      struck.clear();
      if(open&&world.open?.damagePropsNear){world.open.damagePropsNear(o.x,o.z,R,45,worldOut,o);flushWorldOut(o,gear.guest)}
      if(killed||struck.size!==before)notify();
      return killed;
    }
    function stepSlash(gear,dt){
      const owner=gear.owner;
      if(owner.hp<=0||(gear.guest?mateMotion:motion).rolling){
        gear.slashProgress=-1;gear.struck.clear();return;
      }
      const tier=gear.moves?.tier||0;
      const from=gear.slashProgress,to=from+dt/strokeDuration(gear.slash,tier);
      // The whirlwind loops while the fury lasts: one swing event per turn.
      if(MOVES&&gear.moves?.fury>0&&gear.slash===kitOf(gear).TURBINE&&to>=1-1e-8){
        gear.slashProgress=to%1;
        emit('swordSwing',{slash:gear.slash,move:MOVES.moves[gear.slash].name,charged:true,power:0,flaming:flameOn(gear),
          partner:gear.guest,tier,fury:true,loop:true});
        return;
      }
      gear.slashProgress=to>=1-1e-8?-1:to;
      if(gear.slash>=4){stepMove(gear,from,Math.min(1,to));return}
      const special=gear.slash===3,w=waves[+gear.guest],struck=special?w.struck:gear.struck;
      const release=window.UTSword.waveStart;
      if(special&&from<release&&to>=release)launchWave(w,gear,(to-release)*strokeDuration(gear.slash,tier));
      if(from<.51&&to>=.51)swordProps(gear,1.4);
      // T2: the second blade cuts in its own window, .12 later (MOVES.offhand).
      const twin=tier>=2&&!!MOVES;
      const lo=Math.max(.30,from),hi=Math.min(.72,to),lo2=twin?Math.max(.42,from):1,hi2=twin?Math.min(.84,to):0;
      if(hi<=lo&&hi2<=lo2)return;
      const sn=Math.sin(gear.slashYaw),cs=Math.cos(gear.slashYaw),factor=damageFactor(gear),flaming=flameOn(gear);
      torso.set(owner.x,owner.y+1.23,owner.z);
      const before=struck.size;
      tauntBatch++;
      try{
        for(let bladeIndex=0;bladeIndex<2;bladeIndex++){
          const a0=bladeIndex?lo2:lo,a1=bladeIndex?hi2:hi;
          if(a1<=a0)continue;
          const samples=Math.ceil((a1-a0)/.007);
          for(let i=1;i<=samples;i++){
          const u=a0+(a1-a0)*i/samples;
          if(bladeIndex){MOVES.offhand(gear.slash,u,grip);MOVES.offhand(gear.slash,u-.003,previousGrip)}
          else{window.UTSword.pose(gear.slash,u,grip);window.UTSword.pose(gear.slash,u-.003,previousGrip)}
          blade.set(cs*grip.dx+sn*grip.dz,grip.dy,cs*grip.dz-sn*grip.dx);
          edge.set(owner.x+cs*grip.x+sn*grip.z,owner.y+grip.y,owner.z+cs*grip.z-sn*grip.x).addScaledVector(blade,.19);
          const vx=grip.x-previousGrip.x+grip.dx-previousGrip.dx,
            vy=grip.y-previousGrip.y+grip.dy-previousGrip.dy,
            vz=grip.z-previousGrip.z+grip.dz-previousGrip.dz;
          sweep.set(cs*vx+sn*vz,vy,cs*vz-sn*vx).normalize();
          plane.crossVectors(blade,sweep);
          if(plane.lengthSq()<1e-8)continue;
          plane.normalize();
          if(plane.y<0)plane.negate();
          for(const e of npcs){
            if(e.hp<=0||e.falling||e.pendingImpact||struck.has(e)||flat(e.p,owner)>2.12+.55*(e.scale||1))continue;
            const tx=e.p.x-owner.x,tz=e.p.z-owner.z;
            if(tx*sn+tz*cs<.04||Math.abs(e.p.y-owner.y)>1.65)continue;
            let nearest=1.211,shape=null;
            for(const part of npcBody(e)){
              const distance=capsuleEntry(edge,blade,part,.036);
              if(distance<nearest){nearest=distance;shape=part}
            }
            if(!shape)continue;
            point.copy(edge).addScaledVector(blade,nearest);
            center.set(e.p.x,point.y,e.p.z);
            if(!canSee(torso,edge)||!canSee(edge,point)||!canSee(torso,center))continue;
            surfaceContact(shape,point,sweep,cutContact);
            // Put the section through the contacted capsule, not tangent to its skin.
            cutContact.at.lerpVectors(shape.a,shape.b,cutContact.capsuleT);
            struck.add(e);
            slashHit.planeNormal=plane;slashHit.flaming=flaming;
            damage(e,swordPower(e,special?3:1),'sword',cutContact,slashHit,null,factor,gear.guest);
          }
          for(const target of targets){
            if(target.cooldown>0||struck.has(target))continue;
            center.set(target.p.x,target.p.y+1.28,target.p.z);
            const distance=clamp(point.subVectors(center,edge).dot(blade),0,1.21);
            point.copy(edge).addScaledVector(blade,distance);
            if(point.distanceToSquared(center)<.24&&canSee(torso,center)){
              struck.add(target);markTarget(target);
            }
          }
          }
        }
      }finally{tauntBatch--;flushTaunt()}
      if(struck.size!==before)notify();
    }
    const slashHit={planeNormal:null,flaming:false};
    function canFirePartner(){return coop&&canFire(mate)}
    function canFire(gear=host) {
      if(coop&&gear.owner.hp<=0)return false;
      if((gear.guest?mateMotion:motion).rolling)return false;
      if(finished||bulletCam.active||gear.shotWait>0)return false;
      // A held attack belongs to the state machine (charge or release), never to fire().
      if(gear.sword)return gear.slashProgress<0&&gear.owner.hp>0&&
        (!gear.moves||!gear.moves.held&&!gear.moves.pending&&gear.charge<0);
      if(gear.activeWeapon==='launcher'&&!overdriving(gear))return false;
      if(gear.activeWeapon==='shotgun')return gear.specialAmmo>0;
      const mag=gear.magazines[gear.activeWeapon];
      return !!mag&&mag.rounds>0&&mag.until<=age;
    }
    // Random cone around the sight line (radians), reusing two basis vectors.
    const spreadU=new THREE.Vector3(),spreadV=new THREE.Vector3();
    function scatter(ray,amount) {
      if(!(amount>0))return ray;
      spreadU.set(0,1,0);if(Math.abs(ray.y)>.96)spreadU.set(1,0,0);
      spreadV.crossVectors(spreadU,ray).normalize();spreadU.crossVectors(ray,spreadV).normalize();
      const r=amount*Math.sqrt(dispersion()),a=dispersion()*Math.PI*2;
      return ray.addScaledVector(spreadV,Math.cos(a)*r).addScaledVector(spreadU,Math.sin(a)*r).normalize();
    }
    // One slot per ray keeps endpoints distinct until traces and the shot
    // callback finish. The first pellet per body owns its contact until damage.
    const pelletCount=Math.max(...Object.values(kit).map(w=>w.pellets||0));
    const pelletSlots=Array.from({length:pelletCount},()=>({end:new THREE.Vector3(),contact:makeContact(),power:0}));
    const pelletHits=new Map(),pelletDead=new Map(),pelletEnds=[],spreadRay=new THREE.Vector3();
    // Buckshot: every pellet is its own ray; one body sums the pellets it caught.
    function pellets(start,ray,id,weapon,factor,guest) {
      const reach=16,hits=pelletHits,ends=pelletEnds,spread=weapon.spread*spreadFactor(),dead=pelletDead;
      hits.clear();dead.clear();ends.length=0;
      let wrecked=0;
      for(let i=0;i<weapon.pellets;i++){
        const slot=pelletSlots[i],dir=scatter(spreadRay.copy(ray),i===0?spread*.3:spread);
        const aim=findAim(start,dir,reach,slot.end);
        const body=!aim.npc&&!aim.target?corpseOnRay(start,dir,aim.distance):null;
        if(body)slot.end.copy(body.end);
        ends.push(slot.end);
        if(body||aim.npc){
          const batch=body?dead:hits,actor=body?body.e:aim.npc,rec=batch.get(actor);
          // Buckshot is a close weapon: half as strong again inside its short range.
          const pellet=weapon.power*(weapon.close&&start.distanceTo(slot.end)<weapon.close?1.5:1);
          if(rec)rec.power+=pellet;
          else{
            slot.power=pellet;
            surfaceContact((body||aim).capsule,slot.end,dir,slot.contact);
            batch.set(actor,slot);
          }
        }else if(aim.target)markTarget(aim.target);
        else if(aim.surface){fx?.impact(aim.end,dir,'surface');if(wrecked<2)wreck(start,dir,wrecked++?'ak':weapon.wall||'shotgun',reach)}
      }
      tauntBatch++;
      try {
        for(const [e,rec] of hits)damage(e,rec.power,id,rec.contact,null,start,factor,guest);
      } finally { tauntBatch--; flushTaunt(); }
      for(const [e,rec] of dead)hitCorpse(e,rec.power,id,rec.contact,start,guest);
      hits.clear();dead.clear();
      if(!bulletCam.active)for(const end of ends)fx?.trace(start,end,id);
      return ends;
    }
    const fan=[[-.43,.08],[-.26,-.12],[-.11,.20],[.10,-.18],[.28,.15],[.45,-.04],[0,0]];
    const fanSlots=Array.from({length:fan.length+(open?capacity+4+MAX_BOSSES:Math.max(total+MAX_BOSSES,capacity*2))+MAX_PROPS/2},()=>new THREE.Vector3());
    const fanUp=new THREE.Vector3(),fanRight=new THREE.Vector3(),fanEnds=[],fanBodies=[];
    function shotgun(start,ray,factor,guest) {
      const reach=10,cos=Math.cos(.52);
      const ends=fanEnds,lying=ragBodies(fanBodies);ends.length=0;
      // A single arcade pulse can affect a whole visible group. Walls shield each figure separately.
      // Bodies are listed before the pulse, so a zombie it kills is not struck again as a corpse.
      tauntBatch++;
      try {
        for(const e of npcs){
          if(e.hp<=0)continue;
          if(flat(start,e.p)>reach+1.35*(e.scale||1))continue;
          const contact=areaContact(e,start,reach,ray);
          if(contact){
            if(ends.length<fanSlots.length-fan.length)ends.push(fanSlots[ends.length].copy(contact.at));
            damage(e,kit.shotgun.power,'shotgun',contact,null,start,factor,guest);
          }
        }
      } finally { tauntBatch--; flushTaunt(); }
      for(const e of lying){
        if(flat(start,e.p)>reach)continue;
        const contact=areaContact(e,start,reach,ray);
        if(contact)hitCorpse(e,kit.shotgun.power*.5,'shotgun',contact,start,guest);
      }
      for(const t of targets){
        const center=targetCenter.set(t.p.x,t.p.y+1.28,t.p.z),delta=targetDelta.subVectors(center,start),distance=delta.length();
        if(distance<reach&&delta.dot(ray)>=cos*distance&&canSee(start,center))markTarget(t);
      }
      lying.length=0;
      const up=fanUp.set(0,1,0);if(Math.abs(ray.y)>.96)up.set(1,0,0);
      const right=fanRight.crossVectors(up,ray).normalize();up.crossVectors(ray,right).normalize();
      for(const [x,y] of fan){
        const dir=spreadRay.copy(ray).addScaledVector(right,x).addScaledVector(up,y).normalize();
        const aim=findAim(start,dir,reach,fanSlots[ends.length]);
        ends.push(aim.end);
        if(aim.surface&&!aim.npc&&!aim.target){fx?.impact(aim.end,dir,'surface');wreck(start,dir,'shotgun',reach)}
      }
      if(!bulletCam.active)for(const end of ends)fx?.trace(start,end,'shotgun');
      return ends;
    }
    // A penetrating round keeps flying through up to `pen` bodies, losing a
    // quarter of its power at each one, then marks the wall behind them.
    function pierce(start,ray,id,weapon,first,factor,guest) {
      const wall=coverDistance(start,ray,45),pen=weapon.pen||1;
      let h=first,power=weapon.power,n=0,end=first.end;pierced.length=0;
      tauntBatch++;
      try {
        while(h.npc&&n<pen){
          end=shotEnd.copy(start).addScaledVector(ray,h.distance);
          damage(h.npc,power,id,surfaceContact(h.capsule,end,ray),null,start,factor,guest);
          pierced.push(h.npc);n++;power*=.75;
          if(n>=pen)break;
          h=actorsOnRay(start,ray,wall,pierced);
        }
      } finally { tauntBatch--; flushTaunt(); }
      if(n<pen){
        const body=corpseOnRay(start,ray,h.target?h.distance:wall,pierced);
        if(body)hitCorpse(body.e,power,id,surfaceContact(body.capsule,body.end,ray),start,guest);
        end=shotEnd.copy(start).addScaledVector(ray,h.target?h.distance:wall);
        if(h.target)markTarget(h.target);
        if(h.target||wall<45-.0005)fx?.impact(end,ray,h.target?'target':'surface');
        if(!h.target&&wall<45-.0005)wreck(start,ray,weapon.wall||id,45);
      }
      pierced.length=0;if(!bulletCam.active)fx?.trace(start,end,id);return end;
    }
    function fire(origin,direction){return shootAs(origin,direction,false)}
    function firePartner(origin,direction){return shootAs(origin,direction,true)}
    function shootAs(origin,direction,guest){
      if(!(guest?canFirePartner():canFire())||!validPoint(origin)||!validPoint(direction))return false;
      const gear=guest?mate:host,owner=gear.owner,factor=damageFactor(gear);
      if(gear.sword)return startSlash(gear,direction);
      const id=gear.activeWeapon,weapon=kit[id],ray=shotRay.copy(direction);
      if(ray.lengthSq()<.0001)return false;
      ray.normalize();
      const freeBlast=overdriving(gear);
      if(id==='launcher'&&!freeBlast)return false;
      gear.shotWait=freeBlast?.55:weapon.wait;
      // The AK climbs after eight rounds without a pause: fire in bursts.
      gear.burst=age-(gear.lastShot??-9)<.3?(gear.burst||0)+1:1;gear.lastShot=age;
      const climb=id==='ak'?Math.min(.05,Math.max(0,gear.burst-8)*.007):0;
      if(!weapon.pellets)scatter(ray,((weapon.spread||0)+climb)*spreadFactor());
      // «Munizioni infinite» (open world): no round is spent.
      const endless=!!gear.power&&PW.infinite(gear.power);
      if(id==='shotgun'){if(!endless)gear.specialAmmo--}
      else{
        const mag=gear.magazines[id];
        if(finiteGun(id))gear.lastFinite=id;
        if(!endless&&--mag.rounds===0){if(!startReload(id,guest)&&finiteGun(id)&&mag.reserve<=0)outOfAmmo(id,gear)}
      }
      const wallClass=weapon.wall||id;
      const start=shotOrigin.copy(origin),chest=shotChest.set(owner.x,owner.y+1.24,owner.z);
      let end=start,rays,body=null;
      // A muzzle overlapping scenery must not shoot through the other side.
      if(!canSee(chest,start)){
        end=lastClear(chest,start);fx?.impact(end,ray,'surface');
        // Point-blank against a wall: the muzzle is already inside the surface.
        const into=shotInto.subVectors(start,chest),reachIn=into.length();
        if(reachIn>1e-4&&id!=='launcher')wreck(chest,into.multiplyScalar(1/reachIn),wallClass,reachIn+.2);
        else if(id==='launcher')explosion(shotBlock.copy(end).addScaledVector(ray,-.05),weapon.power,null,ray,start,factor,guest);
      }else{
        fx?.shot(id,start,ray);
        const hit=findAim(start,ray,id==='shotgun'?10:45,shotEnd);end=hit.end;
        if(id==='launcher'){
          const bolt=bolts[nextBolt];nextBolt=(nextBolt+1)%bolts.length;
          bolt.dir.copy(ray);bolt.start.copy(start);bolt.distance=45;bolt.factor=factor;bolt.guest=guest;
          bolt.mesh.position.copy(start);bolt.mesh.visible=true;
        }else if(id==='shotgun')rays=shotgun(start,ray,factor,guest);
        else if(weapon.pellets)rays=pellets(start,ray,id,weapon,factor,guest);
        else if((weapon.pen||1)>1&&hit.npc)end=pierce(start,ray,id,weapon,hit,factor,guest);
        else if(!hit.npc&&!hit.target&&(body=corpseOnRay(start,ray,hit.distance))){
          end=body.end;hitCorpse(body.e,weapon.power,id,surfaceContact(body.capsule,end,ray),start,guest);
          if(!bulletCam.active)fx?.trace(start,end,id);
        }
        else{
          if(hit.npc)damage(hit.npc,weapon.power,id,surfaceContact(hit.capsule,end,ray),null,start,factor,guest);
          if(!bulletCam.active)fx?.trace(start,end,id);
          if(hit.target)markTarget(hit.target);
          if(!hit.npc&&(hit.target||hit.surface))fx?.impact(end,ray,hit.target?'target':'surface');
          if(!hit.npc&&!hit.target&&hit.surface)wreck(start,ray,wallClass,45);
        }
      }
      emit('shot',{weapon:id,at:start,end,direction:ray,rays,partner:guest});
      if(id==='shotgun'&&gear.specialAmmo===0)gear.activeWeapon=gear.lastStandard;
      checkEnd();notify();return true;
    }
    function tickEffects(dt,worldDt=dt) {
      for(let i=bolts.length-1;i>=0&&!bulletCam.active;i--) {
        const b=bolts[i];if(!b.mesh.visible)continue;
        const pos=b.mesh.position,step=Math.min(b.distance,16*dt);
        const hit=findAim(pos,b.dir,step,b.end);
        if(hit.npc||hit.target||hit.surface||b.distance<=step+.001){
          const impact=b.impact.copy(hit.end);
          if(hit.surface&&!hit.npc&&!hit.target)impact.addScaledVector(b.dir,-.012);
          b.mesh.visible=false;explosion(impact,b.power,hit,b.dir,b.start,b.factor,b.guest);
        }else{pos.addScaledVector(b.dir,step);b.distance-=step}
      }
      fx?.update(worldDt);
    }
    function update(rawDelta) {
      if(bulletCam.active&&!advancingCam){advanceBulletCam(rawDelta,update);return}
      const dt=clamp(Number(rawDelta)||0,0,.12);if(!dt)return;
      if(!prepared)prepareStage();
      // Adrenaline bullet time slows zombies and effects, never the player.
      const wdt=bulletTime>0&&!bulletCam.active?dt*.75:dt;
      bodyPieces?.update(wdt);cuts?.update(wdt);
      if(finished){rags?.update(wdt);fx?.update(wdt);return}
      const past=who=>who.hp>0&&sectors.indexOf(world.sectorAt(who))>stage;
      if(passage&&stage<quotas.length-1&&(lift?world.activeStage>stage:past(player)||coop&&past(partner))){
        stage++;passage=false;nextSpawn=Math.min(nextSpawn,.1);notify();
      }
      stepTasks(dt);
      age+=dt;for(const gear of inventories)gear.shotWait=Math.max(0,gear.shotWait-dt);
      if(coop){updateTeam(dt);if(finished)return}
      loot.update(dt,age,player,partner);
      if(bulletTime>0){bulletTime=Math.max(0,bulletTime-dt);if(bulletTime===0)notify()}
      // Start to start is 60 s, not 60 s of waiting after the 15 s window.
      odClock+=dt;
      if(odClock+1e-8>=OVERDRIVE_EVERY){
        odClock=Math.max(0,odClock-OVERDRIVE_EVERY)%OVERDRIVE_EVERY;
        if(odClock<OVERDRIVE_TIME)startOverdrive();
      }else if(overdrive>0){
        overdrive-=dt;if(overdrive<=1e-8)endOverdrive();
      }
      for(const gear of inventories){
        if(gear.slashProgress>=0)stepSlash(gear,dt);
        if(gear.pinCount&&(gear.slashProgress<0||gear.slash!==gear.pinMove))releasePins(gear);
      }
      for(const w of waves)if(w.active)stepWave(w,dt);
      stepKunaiPool(dt);stepBlasts(dt);
      if(finished)return;
      drops.update(dt,age,player,collectAmmo,partner);
      for(const {activeWeapon,magazines,guest} of inventories){
        for(const id in magazines) {
          const m=magazines[id];
          if(m.until && m.until<=age){
            m.until=0;
            if(finiteGun(id)){const take=Math.min(kit[id].capacity-m.rounds,m.reserve);m.rounds+=take;m.reserve-=take}
            else m.rounds=kit[id].capacity;
            notify();
          }
        }
        // An empty magazine refills itself from the reserve (e.g. after a pickup).
        if(finiteGun(activeWeapon)&&overdrive<=0){const m=magazines[activeWeapon];if(m.rounds===0&&!m.until&&m.reserve>0)startReload(activeWeapon,guest)}
      }
      for(const t of targets){
        t.root.rotation.y=Math.atan2(player.x-t.p.x,player.z-t.p.z);
        if(t.cooldown>0){t.cooldown=Math.max(0,t.cooldown-dt);if(t.cooldown===0)t.core.color.setHex(0x88e9ce)}
      }
      stepSpurts(wdt);tickEffects(dt,wdt);stepProps(wdt);
      if(open)stepOpen(dt,wdt);
      else{
      if(!training && spawned===waveEnd && waveEnd<total && liveCount()===0) {
        wave++;waveStart=spawned;waveEnd=Math.min(total,waveEnd+waveSize);squads=[];nextSpawn=1.10;notify();
      }
      nextSpawn-=wdt;
      if(nextSpawn<=0 && spawned<spawnLimit() && liveCount()<capacity) {
        const ok=spawn();nextSpawn=ok?(spawned-waveStart<3?.32:training?.48:Math.max(.7,1.48-level*.07)):.55;
      }
      }
      for(const e of bosses)if(e.entered&&e.hp>0&&!e.pendingImpact)stepBoss(e,wdt);
      for(let i=npcs.length-1;i>=0;i--) {
        if(finished)break;
        const e=npcs[i];if(e.pendingImpact||e.falling||e.isBoss&&e.landedAt===age)continue;
        if(!e.gibbed)track(e,wdt,prey(e));
        if(e.deadTime>.93){if(e.gibbed)recycle(e);else lay(e);npcs.splice(i,1)}
      }
      healthBars.update(npcs,age);
      if(heavyBars)updateHeavyBars();
      rags?.update(wdt);
      if(cleared) {
        marker.children[1].position.y=1.65+.14*Math.sin(age*3);marker.rotation.y=age*.8;
        if(age-lastNotify>.45)notify();
      }
      checkEnd();
    }
    function dispose() {
      endBulletCam();
      player.invulnerable=motion.iframe=motion.rolling=motion.sprinting=false;
      if(coop)world.bindCoopPartner?.(null);
      if(coop)partner.invulnerable=mateMotion.iframe=mateMotion.rolling=mateMotion.sprinting=false;
      finished=true;propJob=null;waveFX?.dispose();cuts?.dispose();removeTargets();loot?.dispose();drops?.dispose();fx?.dispose();bodyPieces?.dispose();rags?.dispose();
      for(const e of npcs)e.model.dispose();
      for(const e of corpses)e.model.dispose();corpses.length=0;
      for(const e of props)e.model.dispose();props.length=0;
      if(rebar){rebar.geometry.dispose();rebar.material.dispose();rebar.dispose();rebar=null}
      for(const boss of bosses){
        if(!boss.entered)boss.model.dispose();
        boss.encounter.dispose();
      }
      healthBars.dispose();heavyBars?.dispose();
      if(open&&mission){world.open.setSeal?.(mission.pair,0,0);world.open.setSeal?.(mission.pair,1,0);mission=null}
      for(const list of pools.values())for(const model of list)model.dispose();
      boltMat.dispose();
      pools.clear();bolts.length=0;npcs.length=0;
      for(const geometryItem of Object.values(geometry))geometryItem.dispose();
      markerMat.dispose();scene.remove(group);group.clear();
    }
    // Budget all skeleton construction and damage materials to the loading screen.
    let propJob=null,prepared=false,poolCursor=0;
    // Longer waves reuse matching old bodies. Keep the preloaded actor
    // budget bounded by the simultaneous live, falling and resting bodies.
    const poolBudget=maxCorpses+2*capacity;
    const budget=training||open?poolBudget:(parliament||coop)?Math.min(total,poolBudget):total;
    const poolLimit=library.length*Math.ceil(budget/library.length);
    function prepareStage(budget=Infinity){
      if(prepared)return true;
      const sliced=Number.isFinite(budget),deadline=sliced?performance.now()+budget:0;
      do{
        if(propJob)stepPropJob();
        else if(poolCursor<poolLimit){
          // Reserve a complete shuffled bag even on a short final wave.
          const i=poolCursor++%library.length;
          if(!pools.has(i))pools.set(i,[]);
          const pool=pools.get(i),model=open?ArcActors.create(library[i],true,1,{kinds:true}):ArcActors.create(library[i],true);
          model.root.visible=false;model.damageLook?.prepare?.();
          if(!pool.length)group.add(model.root);
          pool.push(model);
        }else return prepared=true;
      }while(!sliced||performance.now()<deadline);
      return false;
    }
    function stepPropJob(){
      if(!propJob)return;
      try{if(propJob.next().done)propJob=null}catch(err){propJob=null;console.warn('Oggetti di scena non piazzati',err)}
    }
    try{propJob=placePropsJob()}catch(err){console.warn('Oggetti di scena non piazzati',err)}
    // Wave 1 power-up sites (later waves refresh in beginWave).
    if(open)refreshPowers(1);
    const testOrigin=new THREE.Vector3(),testRay=new THREE.Vector3();
    return {prepareStage,_npcs:npcs,_damage:(e,a,c,src,o)=>damage(e,a,src||"ak",c,o),_corpses:corpses,_explode:(at,power=122)=>explosion(testOrigin.copy(at),power,null,null),
      _ragdolls:()=>rags?rags.stats():null,_propsList:props,
      _props:()=>({count:props.length,lying:props.filter(e=>!e.pinned).length,pinned:props.filter(e=>e.pinned).length,
        ambush:props.filter(e=>e.ambush).length,woken:ambushWoken,rebars:rebarCount,
        list:props.map(e=>({kind:e.pinned?'pinned':'lying',ambush:!!e.ambush,x:+e.p.x.toFixed(2),y:+e.p.y.toFixed(2),z:+e.p.z.toFixed(2),
          sleeping:!!e.rag?.sleeping,pins:e.rag?.pins.length||0,visible:e.model.root.visible}))}),
      _makeAmbusher(i){const e=props.filter(q=>!q.pinned&&!q.model.damageLook?.missing?.('head'))[i];if(e){e.model.prepareRise?.();e.ambush=true;return true}return false},
      _wake(i){const e=props.filter(q=>q.ambush)[i];return e?wake(e,false):false},_rags:rags,pinCorpse,_hitCorpse:(e,power,c,src)=>hitCorpse(e,power,src||'ak',c),
      _corpseRay:(o,d,max=45)=>{const h=corpseOnRay(testOrigin.copy(o),testRay.copy(d).normalize(),max);return h?{distance:h.distance,zone:h.capsule.zone,id:h.e.id}:null},
      _gore:()=>({spurts:spurts.length,fx:fx?.stats||null,limping:npcs.filter(e=>e.limp&&e.hp>0).length}),update,fire,canFire,aimDistance,pickups:loot?.list||(()=>[]),equip,addEnemies,endTrainingEnemies,toggleTargets,state,
      buy,shopStatus,reload,useAdrenaline,bulletCam,advanceBulletCam,slow,stepSlow,refreshBodies,
      get exitMarker(){return !!exitPoint&&marker.visible},
      get liveBoss(){const e=focusedBoss();return e?.model.root.visible?e:null},
      get liveRival(){const e=secondBoss();return e?.model.root.visible?e:null},
      get reloadProgress(){return reloadProgress(host.magazines[host.activeWeapon])},
      get level(){return level},get total(){return total},bolts,
      setSword,waves,
      // Open world and sword hooks (docs §3-§5).
      get open(){return open},get mode(){return mode},get twinPower(){return twinPower},get mission(){return mission},
      get intermission(){return intermission},heavyBody,swordPower,
      // Test hook: jump to wave w as if the earlier waves had been cleared.
      _skipToWave(w){
        if(!open||finished||!(w>=1&&w<=OW.WAVES))return false;
        for(let i=npcs.length-1;i>=0;i--)if(!npcs[i].isBoss){recycle(npcs[i]);npcs.splice(i,1)}
        let n=0;for(let k=1;k<w;k++)n+=OW.waveTotal(k,coop);
        spawned=kills=host.personalKills=host.tauntKills=n;if(mate)mate.personalKills=mate.tauntKills=0;
        endMission();twinPower=0;beginWave(w);return true;
      },
      _startPower:()=>{if(open)startPower()},
      get weapon(){return host.activeWeapon},get mateWeapon(){return mate?.activeWeapon},
      get slash(){return host.slash},get slashProgress(){return host.slashProgress},get slashYaw(){return host.slashYaw},
      get flaming(){return host.sword&&flameOn(host)},
      get mateSlash(){return mate?.slash??3},get mateSlashProgress(){return mate?.slashProgress??-1},
      get mateSlashYaw(){return mate?.slashYaw??0},get mateFlaming(){return !!mate?.sword&&flameOn(mate)},
      // 2.0 (docs/V2_0.md §5.3): fury flag for the rig and pose bit1, tier for
      // the twin blade, power-up bitmask for p[20], the shared blade pool.
      get fury(){return host.sword&&host.moves?.fury>0?1:0},get mateFury(){return mate?.sword&&mate.moves?.fury>0?1:0},
      get swordStyle(){return host.sword&&host.moves?host.moves.style:0},get mateSwordStyle(){return mate?.sword&&mate.moves?mate.moves.style:0},
      get swordTier(){return host.sword&&host.moves?host.moves.tier:0},get mateSwordTier(){return mate?.sword&&mate.moves?mate.moves.tier:0},
      get furyGauge(){return host.moves?.furyGauge||0},get mateFuryGauge(){return mate?.moves?.furyGauge||0},
      get powerMask(){return host.power?PW.mask(host.power):0},get matePowerMask(){return mate?.power?PW.mask(mate.power):0},
      kunaiPool,powerSites:()=>powerFlat,statFactor:(guest,key)=>statFactor((guest&&mate?mate:host).owner,key),
      damageFactor:guest=>damageFactor(guest&&mate?mate:host),creditCoopLek,
      // Test hooks: give a power-up, queue a blast, fire a fury tick.
      _givePower:(kind,guest=false)=>PW?givePower(guest&&mate?mate:host,kind):-1,
      _powerState:(guest=false)=>(guest&&mate?mate:host).power,_refreshPowers:w=>refreshPowers(w),
      _strike:(e,guest=false)=>strike(e,guest&&mate?partner:player),
      _queueBlast:(p,kind='boom',power=.45,guest=false)=>queueBlast(p.x,p.y,p.z,0,kind==='chain'?BLAST_CHAIN:BLAST_BOOM,power,guest,0),
      _furyTick:(guest=false)=>furyTick(guest&&mate?mate:host),_moves:(guest=false)=>(guest&&mate?mate:host).moves,
      // Film moments for the tests: kills and impalements left, delayed-cut fraction.
      _film(kills,pins,still){killsToSlow=kills;pinsToSlow=pins;stillness=still},
      // Rig state of the samurai moves: Iaido charge (-1 idle, 0..1) and the
      // Twin Power aura (seconds left, 0 when off).
      get swordCharge(){return host.sword?host.charge:-1},get mateSwordCharge(){return mate?.sword?mate.charge:-1},
      get swordAura(){return host.sword?twinPower:0},get mateSwordAura(){return mate?.sword?twinPower:0},
      partnerState:()=>coop?state(mate):null,equipPartner:id=>coop&&equip(id,mate),
      pickupFrame:()=>[...loot.frame(),drops.frame()],
      movePlayer,motion,movePartner,mateMotion,firePartner,canFirePartner,reloadPartner,
      // Test hooks: overdrive clock, points, forced drops and live magazines.
      _setPlayTime(t){odClock=Math.max(0,Number(t)||0)},_setOverdrive(t){if(overdrive>0)overdrive=Math.max(.001,Number(t)||0)},_points(n){return coop?0:n===undefined?economy.points:economy.setPoints(n)},
      _dropAmmo(p){return drops?.add(p||player)},_ammoDrops:()=>drops?.list()||[],_magazines:host.magazines,_setArmor(n){armor=n},
      actors:()=>npcs.filter(e=>e.hp>0).map(e=>e.p),
      targets:()=>targets.filter(t=>t.cooldown<=0).map(t=>t.p),dispose};
  }
  window.ArcEconomy=economy;
  window.ArcCombat={create,curve:{pace:PACE,bite:BITE},coopQuota,coopLek,openRecord,saveOpenRecord,reviveStatus,hasElite,createPickupReplica,levels:levels.slice(),catalog,order:ORDER.slice(),names:Object.fromEntries(SHOP_WEAPONS.map(id=>[id,kit[id].name])),
    menuStore:{status:()=>storeStatus(),buy:id=>purchase(id)}};
})();
