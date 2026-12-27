/* Ultimo Turno · Arcade and co-op scene, camera and fixed-timestep player controller. */
(() => {
  'use strict';
  const T = window.THREE;
  const canvas = document.getElementById('stage');
  const introVideo=document.getElementById('introVideo');
  const LEVEL_LOAD_MS=3000;
  const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const waitUntil=deadline=>new Promise(resolve=>setTimeout(resolve,Math.max(0,deadline-performance.now())));
  const STEP = 1 / 60;
  const LEVELS = ['house','house','house','ship','ship','ship','office','office','office',
    'parliament','parliament','parliament','parliament'];
  const WORLDS = ['empty','house','ship','office','parliament'];
  const parliamentStage=level=>level>=10?level-9:4;
  const SAVE = 'ultimo-turno.progress.1';
  const HERO_SAVE = 'turno.hero';
  const HEROES_SAVE = 'turno.heroes';
  const HEROES = [
   {id:'edo', bonus:0, name:'Edo Ramo', world:1, unlockLevel:1, sex:'Uomo', build:1, scaleY:1.07, widthScale:1.00, hair:0, buzz:true, hairColor:3, hairColorHex:'#2b2522', skin:1, shirt:0, face:1, shirtColor:'#b81414', backEagle:true, goldChain:true, gait:'incerto', kit:'edo', pantsColor:'#20232b'},
   {id:'salo', bonus:.03, name:'Salo Beriso', world:2, unlockLevel:4, sex:'Uomo', build:1, scaleY:0.92, widthScale:1.10, hair:1, whiteHair:true, hairColor:3, hairColorHex:'#eef1f6', skin:0, shirt:0, face:0, shirtColor:'#cfc7b4', backEagle:true, goldChain:false, gait:'incerto', kit:'salo', pantsColor:'#3b3a33'},
   {id:'aaron', bonus:.06, name:'Aaron Velai', world:3, unlockLevel:7, sex:'Uomo', build:0, scaleY:1.06, widthScale:0.88, hair:2, hairColor:0, hairColorHex:'#5a3822', skin:1, shirt:0, face:2, shirtColor:'#1f262c', backEagle:true, goldChain:false, gait:'incerto', kit:'aaron', pantsColor:'#454a3d'},
   {id:'skanderbeg',name:'Skanderbeg',price:7000000,sword:true,bonus:0,world:0,sex:'Uomo',build:1,scaleY:1.06,widthScale:1.07,hair:0,hairColor:3,hairColorHex:'#a39c90',skin:1,shirt:0,face:2,shirtColor:'#58201f',gait:'incerto'},
   {id:'samurai',name:'Samurai',price:7000000,sword:true,style:1,bonus:0,world:0,sex:'Uomo',build:1,scaleY:1.02,widthScale:1.07,hair:0,hairColor:3,skin:1,shirt:0,face:2,shirtColor:'#2a1c1a',gait:'incerto'}
  ];
  const clamp = (v,lo,hi) => Math.min(hi, Math.max(lo,v));
  const shortest = a => Math.atan2(Math.sin(a),Math.cos(a));
  const progress = {unlocked:1, best:{}, stars:{}, completed:false};
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE) || '{}');
    progress.unlocked = clamp(Math.floor(Number(saved.unlocked)||1),1,LEVELS.length);
    // Previous builds used "completed" for winning the ninth stage.
    if(saved.completed===true&&progress.unlocked===9)progress.unlocked=10;
    progress.completed = saved.completed===true&&progress.unlocked===LEVELS.length;
    if (saved.best && typeof saved.best === 'object') progress.best = saved.best;
    if (saved.stars && typeof saved.stars === 'object') progress.stars = saved.stars;
  } catch (_) { /* A fresh profile can always start the first encounter. */ }
  const COOP_SAVE = 'ultimo-turno.coop.progress.1';
  const coopProgress = {unlocked:1,best:{},completed:false};
  try {
    const saved=JSON.parse(localStorage.getItem(COOP_SAVE)||'{}');
    coopProgress.unlocked=clamp(Math.trunc(Number(saved.unlocked)||1),1,LEVELS.length);
    coopProgress.completed=saved.completed===true&&coopProgress.unlocked===LEVELS.length;
    if(saved.best&&typeof saved.best==='object'&&!Array.isArray(saved.best))coopProgress.best=saved.best;
  } catch (_) {}
  const hostedLevel=n=>clamp(Math.trunc(Number(n)||1),1,coopProgress.unlocked);
  const unlockedHeroes = new Set(['edo']);
  try {
    const rawList = JSON.parse(localStorage.getItem(HEROES_SAVE) || '[]');
    if (Array.isArray(rawList)) for (const id of rawList) if (HEROES.some(h => h.id === id && !h.price)) unlockedHeroes.add(id);
  } catch (_) {}
  function syncHeroUnlocks(notify = false) {
    const newly = [];
    for (const h of HEROES) {
      const eligible=h.price?window.ArcEconomy?.ownsHero?.(h.id):Math.max(progress.unlocked,coopProgress.unlocked)>=h.unlockLevel;
      if (eligible && !unlockedHeroes.has(h.id)) {
        unlockedHeroes.add(h.id);
        newly.push(h);
      }
    }
    try { localStorage.setItem(HEROES_SAVE, JSON.stringify([...unlockedHeroes])); } catch (_) {}
    if (notify) for (const h of newly) ui?.banner?.('Nuovo personaggio sbloccato: ' + h.name);
    return newly;
  }
  syncHeroUnlocks(false);
  let selectedHeroId = 'edo';
  try {
    const rawHero = localStorage.getItem(HERO_SAVE);
    if (rawHero) {
      const cleaned = rawHero.replace(/^"|"$/g, '');
      if (unlockedHeroes.has(cleaned)) selectedHeroId = cleaned;
    }
  } catch (_) {}
  const activeHero = () => HEROES.find(h => h.id === selectedHeroId) || HEROES[0];
  // 2.0 (docs/V2_0.md §2.6, §4): upgrades bought with Lek and the wardrobe.
  // owner.stats drives damage, health and speed in combat.js; the look dresses the actor.
  if(window.UTUpgrades)window.UTUpgrades.unlocked=id=>unlockedHeroes.has(id);
  const heroTier=h=>h?.sword&&window.UTUpgrades?window.UTUpgrades.levels(h.id).tier:0;
  const heroStats=h=>window.UTUpgrades?window.UTUpgrades.stats(h.id,h.bonus):null;
  function dressed(h,look,tier=heroTier(h)){
    const W=window.UTWardrobe,base=tier?{...h,tier}:h;
    return W?W.compose(base,Array.isArray(look)?look:W.look(h.id)):base;
  }
  const lookKey=look=>window.UTWardrobe&&look?.id?window.UTWardrobe.key(look.id,look.wardrobe,look.tier|0):String(look?.id||'');
  let heroLook='',heroAura=null;
  const heroStates = () => HEROES.map(h => ({
    id: h.id, name: h.name, bonus: h.bonus, world: h.world, unlocked: unlockedHeroes.has(h.id), active: h.id === selectedHeroId,
    sword:!!h.sword,style:h.style|0,price:h.price||0,
    lockText: h.price ? window.ArcEconomy?.format(h.price)||'7.000.000 Lek' : h.world > 1 ? 'Sblocca al Mondo ' + h.world : 'Sbloccato'
  }));

  // One preference for rendering only. Game rules, clocks and input use CSS coordinates.
  const graphics=window.UTGraphics;
  const quality=window.UTQuality={profile:'high',low:false,medium:false,high:true,mode:'auto'};
  let renderer;
  try {
    renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  } catch (error) {
    const message = document.createElement('div');
    message.setAttribute('role','alert');
    message.style.cssText='position:fixed;inset:0;display:grid;place-content:center;background:#12211e;color:white;padding:2rem;font:18px sans-serif;z-index:9999';
    message.textContent='Ultimo Turno richiede il rendering 3D. Aggiorna Android System WebView e riapri il gioco.';
    document.body.appendChild(message);
    return;
  }
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  window.UTDiag?.attach(renderer);
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  // The scene never moves. Without this its identity matrix is recomposed
  // every frame and forces a world-matrix update of every static object
  // (thousands in the open world); moving objects still update themselves.
  scene.matrixAutoUpdate = false;
  const camera = new T.PerspectiveCamera(54,1,.045,150);
  const hemisphere = new T.HemisphereLight(0xfff0da,0xb5b7aa,1.65);
  const sun = new T.DirectionalLight(0xffe6ad,1.75);
  sun.position.set(-5.4,8,-3.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.near = .5;sun.shadow.camera.far = 38;
  sun.shadow.camera.left = -16;sun.shadow.camera.right = 16;
  sun.shadow.camera.top = 16;sun.shadow.camera.bottom = -16;
  sun.shadow.bias = -.0005;sun.shadow.normalBias = .02;
  const sideLight = new T.DirectionalLight(0xb5daef,.74);
  sideLight.position.set(6,4.5,4);
  scene.add(hemisphere,sun,sideLight);
  // Horror lighting for play. The flashlight, the ceiling
  // lamps and their sparks are created once here and never added or removed later.
  const atmosphere=window.ArcFX.createAtmosphere?.(scene,{lamps:Number(window.ARC_LAMPS)||4});
  const bloomPass=window.ArcFX.createBloomPass?.(renderer)||null;
  const reflectionUniforms=window.__arcReflectionUniforms||(window.__arcReflectionUniforms={
    uReflectionMap:{value:null},
    uReflectionMatrix:{value:new T.Matrix4()},
    uActiveFloorY:{value:0},
    uMirrorPass:{value:0},
    uHasReflection:{value:0},
    uWetTime:{value:0}
  });
  const glCtx=renderer.getContext();
  let autoQuality=graphics.ceiling(window.navigator,renderer.capabilities),nextQuality='';
  const headroom=graphics.headroom(autoQuality),topQuality=autoQuality;
  // Heat reported by Android (TurnoHeat), read every five seconds of play.
  const pacer=graphics.pacer();
  let frameMode='cool',heat=0,heatClock=0;
  const useHalfRefl=renderer.capabilities?.isWebGL2&&!!glCtx?.getExtension?.('EXT_color_buffer_half_float');
  const reflectionRT=new T.WebGLRenderTarget(512,512,{
    type:useHalfRefl?T.HalfFloatType:T.UnsignedByteType,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:true,stencilBuffer:false
  });
  reflectionRT.texture.generateMipmaps=false;
  const reflectionDummyTex=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1,T.RGBAFormat);
  reflectionDummyTex.needsUpdate=true;
  reflectionUniforms.uReflectionMap.value=reflectionDummyTex;
  const mirrorCamera=new T.PerspectiveCamera(54,1,.045,150);
  const mirrorClipPlane=new T.Plane(new T.Vector3(0,1,0),0);
  const mirrorClipArray=[mirrorClipPlane];
  const mirrorPos=new T.Vector3(),mirrorTarget=new T.Vector3(),mirrorForward=new T.Vector3(),mirrorUp=new T.Vector3();
  const reflectionBiasMatrix=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);
  let litEnvironment=null,blindEnvironment=null;
  function prepareEnvironment(){
    if(typeof T.PMREMGenerator!=='function')return;
    const envScene=new T.Scene();
    envScene.background=new T.Color(0x04060a);
    const envDispose=[];
    const addEnvBox=(color,x,y,z,sx,sy,sz)=>{
      const g=new T.BoxGeometry(sx,sy,sz),m=new T.MeshBasicMaterial({color,toneMapped:false});
      const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);envScene.add(mesh);envDispose.push(g,m);
    };
    addEnvBox(new T.Color(2.6,2.25,1.7),0,4.8,-4.2,1.1,.25,4.2);
    addEnvBox(new T.Color(2.4,2.05,1.55),0,4.8,4.2,1.1,.25,4.2);
    addEnvBox(new T.Color(1.45,1.95,2.55),-4.2,4.4,0,.7,.22,5.6);
    addEnvBox(new T.Color(1.35,1.8,2.35),4.2,4.4,0,.7,.22,5.6);
    addEnvBox(new T.Color(2.2,1.75,1.2),-3.6,2.8,-5.2,.45,1.6,.45);
    addEnvBox(new T.Color(1.2,1.75,2.25),3.6,2.8,5.2,.45,1.6,.45);
    addEnvBox(new T.Color(.15,.18,.22),-6.5,.9,0,.3,3.2,14);
    addEnvBox(new T.Color(.15,.18,.22),6.5,.9,0,.3,3.2,14);
    const pmrem=new T.PMREMGenerator(renderer);
    const studioEnvRT=pmrem.fromScene(envScene,.015);
    // The same map without lamps, for the seconds of a blackout: equal size, equal programs.
    envScene.clear();envScene.background=new T.Color(0x000000);
    const blindEnvRT=pmrem.fromScene(envScene,.015);
    pmrem.dispose();
    for(const d of envDispose)d.dispose();
    envScene.clear();
    if(studioEnvRT?.texture)scene.environment=litEnvironment=studioEnvRT.texture;
    blindEnvironment=blindEnvRT?.texture||null;
  }
  // The low profile has fewer lamps and no light pools: the sky makes up for them.
  const skyOf=place=>(place?.journey?.light?.sky||0)*(quality.low?1.6:1);
  const DAY={hemi:1.65,sun:1.75,side:.74,exposure:1.06};
  const NIGHT={hemi:.74,sun:.10,side:.07,exposure:1.08,fog:0x07090d,density:{house:.086,ship:.078,office:.076,parliament:.038,empty:.055,openworld:.016},openHemi:1.8};
  const nightSky=new T.Color(NIGHT.fog),dayHemi=new T.Color(0xfff0da),dayGround=new T.Color(0xb5b7aa);
  const nightHemi=new T.Color(0x6f7f96),nightGround=new T.Color(0x2b241d);
  let horror=false;
  // Blackout (blackout.js): `darkness` scales every light but the torch.
  let darkness=0,hemiBase=-1;
  const haze=new T.Color(),blackout=window.UTBlackout?.create({cue:name=>blackoutCue(name)})||null;
  // Screens, signs and neon strips of the level hang on the same line.
  const dimmed=new Map();
  function setPowered(on){
    if(on){for(const [m,v] of dimmed)if(v.isColor)m.color.copy(v);else m.emissiveIntensity=v;dimmed.clear();return}
    for(const root of scene.children)if(root.name===worldKind||root.name==='openworld')root.traverse(o=>{
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(!m||dimmed.has(m))continue;
        if(m.isMeshBasicMaterial&&m.blending!==T.AdditiveBlending){dimmed.set(m,m.color.clone());m.color.multiplyScalar(.012)}
        else if(m.emissiveIntensity>0&&m.emissive?.getHex()){dimmed.set(m,m.emissiveIntensity);m.emissiveIntensity=0}
      }
    });
  }
  function setDarkness(v){
    if(v===darkness)return;
    const blind=v>=.5,was=darkness>=.5;darkness=v;
    atmosphere?.setOutage?.(v,player);
    if(blind!==was){
      if(blindEnvironment&&litEnvironment)scene.environment=blind?blindEnvironment:litEnvironment;
      window.ArcActors?.setRim?.(blind?0:1);setPowered(!blind);
    }
    nightSky.copy(haze).multiplyScalar(1-v);scene.fog?.color.copy(nightSky);
    sun.intensity=NIGHT.sun*(1-v);sideLight.intensity=NIGHT.side*(1-v);
  }
  function endBlackout(){
    blackout?.reset();setPowered(true);if(!horror){darkness=0;hemiBase=-1;atmosphere?.setOutage?.(0);if(litEnvironment)scene.environment=litEnvironment;return}
    if(hemiBase>=0)hemisphere.intensity=hemiBase;
    hemiBase=-1;setDarkness(0);
  }
  const flashFrom=new T.Vector3(),flashDir=new T.Vector3();
  // Mira Laser: one thin additive beam and a dot, built once and only toggled.
  const laserMat=new T.MeshBasicMaterial({color:0xff1a0a,transparent:true,opacity:.8,depthWrite:false,toneMapped:false});
  const laserDotMat=new T.MeshBasicMaterial({color:0xff3a22,transparent:true,opacity:.95,depthWrite:false,toneMapped:false});
  const laserBeam=new T.Mesh(new T.CylinderGeometry(.0055,.0055,1,5,1,true),laserMat);
  const laserDot=new T.Mesh(new T.SphereGeometry(.028,8,6),laserDotMat);
  laserBeam.name='Mira laser';laserBeam.frustumCulled=laserDot.frustumCulled=false;laserBeam.renderOrder=laserDot.renderOrder=5;
  laserBeam.visible=laserDot.visible=false;scene.add(laserBeam,laserDot);
  const laserFrom=new T.Vector3(),laserDir=new T.Vector3(),laserSpan=new T.Vector3(),laserUp=new T.Vector3(0,1,0);
  const economy=window.ArcEconomy;
  const skyCache = new Map();
  const climates = {
    house:['#a4bac4','#f2dbc0',0xd1c4ae], ship:['#739db5','#ead1ad',0xc2d0cb],
    office:['#8da8b0','#ddd9c6',0xc3d0c8], parliament:['#495471','#dca873',0x695b62],
    empty:['#8caaab','#d6daca',0xc2d3c8],openworld:['#3a4458','#b39a7c',0x2a303c]
  };
  // The city sets its own view (docs §2): far plane, fog density and no floor mirror.
  const openView=()=>world?.open?.view||null;
  const coveredFog=kind=>world?.journey?.fog||NIGHT.density[kind]||.085;
  const fogDensity=kind=>kind==='openworld'?openView()?.fogDensity||NIGHT.density.openworld:coveredFog(kind);
  function lightWorld(kind) {
    endBlackout();
    const [top,bottom,fog] = climates[kind];
    sun.castShadow=!horror&&quality.high;
    if(horror){
      // Dark rooms in an exponential haze: a lit room reads to about 10-14 m.
      const mood=world?.journey?.light||{};
      nightSky.set(mood.haze||NIGHT.fog);haze.copy(nightSky);
      scene.background=nightSky;scene.fog=new T.FogExp2(mood.haze||NIGHT.fog,fogDensity(kind));
      // The open training floor has no lamps; the city's streets read like the outdoor parliament.
      hemisphere.intensity=skyOf(world)||(kind==='empty'?NIGHT.openHemi:kind==='openworld'?1.44:kind==='parliament'?1.12:NIGHT.hemi);
      hemisphere.color.copy(nightHemi);hemisphere.groundColor.copy(nightGround);
      sun.intensity=NIGHT.sun;sideLight.intensity=NIGHT.side;renderer.toneMappingExposure=mood.exposure||NIGHT.exposure;
      window.ArcActors?.setRim?.(1);
      world?.setGlow?.(.42);return;
    }
    hemisphere.intensity=DAY.hemi;hemisphere.color.copy(dayHemi);hemisphere.groundColor.copy(dayGround);
    sun.intensity=DAY.sun;sideLight.intensity=DAY.side;renderer.toneMappingExposure=DAY.exposure;world?.setGlow?.(1);
    window.ArcActors?.setRim?.(0);
    if (!skyCache.has(kind)) {
      const strip = document.createElement('canvas');
      strip.width=16;strip.height=256;
      const ctx=strip.getContext('2d'), grad=ctx.createLinearGradient(0,0,0,256);
      grad.addColorStop(0,top);grad.addColorStop(.79,bottom);grad.addColorStop(1,bottom);
      ctx.fillStyle=grad;ctx.fillRect(0,0,16,256);
      const tex=new T.CanvasTexture(strip);tex.colorSpace=T.SRGBColorSpace;
      skyCache.set(kind,tex);
    }
    scene.background=skyCache.get(kind);
    scene.fog=new T.FogExp2(fog,kind==='ship'?.011:.008);
  }

  let ui=window.ArcUI, world, worldKind, hero, combat;
  let section='boot', session=null, devicePaused=false;
  let yaw=0, pitch=-.07, frames=0, clock=0, acc=0, wetTime=0;
  let preparedHero=null;
  let sensitivity=1, carried='', kick=0, hudClock=0;
  let pendingYaw=0,pendingPitch=0;
  let renderScale=Math.min(window.devicePixelRatio || 1,2.25);
  let frameStat={age:0,sum:0,count:0,slow:0}, viewWidth=0, viewHeight=0, cameraDistance=2.65, shoulderOffset=1.16;
  let heroTime=0;
  const player={x:0,y:0,z:0,currentFloorIndex:0,vy:0,yaw:0,vx:0,vz:0,speed:0,hp:100,maxHp:100,invulnerable:false};
  const prior={x:0,y:0,z:0,yaw:0};
  // Live data for the city minimap (ui.js polls it at about 6 Hz).
  const mapSource={player,yaw:()=>yaw,partner:()=>session?.mode==='coop'?combat?.partner||null:null,actors:()=>combat?combat.actors():[]};
  const smooth={x:0,y:0,z:0,yaw:0};
  const pivot=new T.Vector3(), forward=new T.Vector3(), right=new T.Vector3(), arm=new T.Vector3();
  const camGoal=new T.Vector3(), focus=new T.Vector3();
  const shotFrom=new T.Vector3(), shotDirection=new T.Vector3(), impact=new T.Vector3();
  let asideYaw=0;
  const reticleNode=document.getElementById('reticle'), screenAim=new T.Vector2(), aimRay=new T.Raycaster();
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const shakenReticle=new T.Vector3(), cleanRotation=new T.Quaternion(), hitRotation=new T.Quaternion(), identityRotation=new T.Quaternion();
  const shakeEuler=new T.Euler(0,0,0,'YXZ');
  const HURT_TIME=.46;
  let hurtAge=HURT_TIME,hurtSide=0,hurtFront=0,shakeSide=0,shakeAngle=0,reticleShifted=false;
  let lastImpact=null,hitCount=0,heroHP=100,defeat=null;
  let blastAge=9,blastPower=0;
  // The lens itself (camera-feel.js): field of view, boom length, directional kick, hit-stop.
  const feel=window.UTCameraFeel.create({strength:()=>window.UTAccess?.shake??1,still:()=>reducedMotion.matches});
  const feelState={aiming:false,firing:false,running:false,cutting:false,wide:false};
  // A shock with a place in the world pushes the lens away from it.
  function rock(power,at){
    blastPower=power;blastAge=0;
    if(at)feel.force(player.x-at.x,player.z-at.z,yaw,power*1.15,.45);
  }
  // Time stands still for a few frames. The partner's phone cannot wait: never in co-op.
  function hitStop(kind){if(session?.mode!=='coop'&&!combat?.bulletCam.active)feel.stop(kind)}
  const reticleLayout=new ResizeObserver(()=>{aimLayoutDirty=true;});
  let aimLayoutDirty=true, lastShot=null, lastStepTime=-1;
  reticleLayout.observe(reticleNode.parentElement);
  let exitPath=[], exitPathTime=-Infinity,routeTarget=null;
  const gameplayCam={x:0,y:0,z:0};
  const floorSample=(x,z,y)=>world.footHeight?world.footHeight(x,z,y):world.support(x,z,y);

  // WebView permits local audio on boot. Gesture listeners also support mobile browsers.
  const hands=window.UTHands?.create();
  let handWork=null;
  let audio=null,noise=null,ambienceSeed=727;
  let menuAudio=null,environmentAudio=null;
  const soundBus=key=>window.UTAccess.bus(audio,key);
  let partnerName='';
  function showMenuAudio(seconds=.9){
    if(section==='menu'&&!devicePaused&&!document.hidden)menuAudio?.menu(true,seconds);
  }
  function ambienceRandom(){return (ambienceSeed=ambienceSeed*16807%2147483647)/2147483647}
  const TAUNT_URLS=window.UTRoster.protagonistTaunts.map(clip=>clip.file);
  // Le registrazioni restano di Edo e dei due eroi con la spada; Salo e Aaron hanno
  // le proprie battute, l'ultima di ogni lista accompagna l'abilità.
  const TAUNT_BANKS={edo:{from:0,count:TAUNT_URLS.length,next:0,skill:-1}};
  for(const id in window.UTRoster.heroLines){
    const lines=window.UTRoster.heroLines[id];
    TAUNT_BANKS[id]={from:TAUNT_URLS.length,count:lines.length-1,next:0,skill:TAUNT_URLS.length+lines.length-1};
    for(const line of lines){TAUNT_URLS.push(line.file);window.UTAccess.heroLine(TAUNT_URLS.length,line.text,line.caption)}
  }
  const tauntBank=mate=>TAUNT_BANKS[mate?mateHeroId:activeHero().id]||TAUNT_BANKS.edo;
  let mateHeroId='edo',clue=null,dossier=null,coach=null,guide=null;
  // undefined while loading, null only after a failed fetch or both decoders failed.
  const tauntRaw=new Array(TAUNT_URLS.length), tauntBuffers=new Array(TAUNT_URLS.length);
  let tauntGeneration=0, activeTauntSource=null, activeTauntGain=null, activeTauntStart=0;
  function loadBinary(url){
    if(typeof fetch==='function'){
      return fetch(url).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.arrayBuffer()}).catch(()=>loadBinaryXHR(url));
    }
    return loadBinaryXHR(url);
  }
  function loadBinaryXHR(url){
    return new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest();xhr.open('GET',url,true);xhr.responseType='arraybuffer';
      xhr.onload=()=>{if(xhr.response&&(xhr.status===0||(xhr.status>=200&&xhr.status<300)))resolve(xhr.response);else reject(new Error('XHR '+xhr.status));};
      xhr.onerror=()=>reject(new Error('XHR error'));xhr.send();
    });
  }
  const decodeAudio=window.UTAudio.decode;
  function settleTaunt(i,buffer){
    if(tauntBuffers[i]!==undefined)return;
    tauntBuffers[i]=buffer||null;
    playTauntCue();
  }
  function decodeTaunt(i){
    if(!audio||!tauntRaw[i])return;
    const raw=tauntRaw[i];
    tauntRaw[i]=null; // only one decode per recording, even across repeated gestures
    decodeAudio(audio,raw).then(buffer=>settleTaunt(i,buffer));
  }
  const MAX_ACTIVE_ZOMBIE_VOICES=2;
  const voiceBanks=[],voiceFiles=new Map(),voiceSlots=[],distantCalls=[];
  let voiceTick=0,voiceSpace=null,worldLine=null,pendingWorldSpeech=null;
  const bossPoint=new T.Vector3();
  function speechEnvelope(buffer){
    // Sample one amplitude value per 20 ms while loading, never on a frame.
    const pcm=buffer.getChannelData(0),hop=Math.round(buffer.sampleRate/50);
    const env=new Float32Array(Math.ceil(pcm.length/hop));let peak=1e-6;
    for(let i=0;i<env.length;i++){
      const end=Math.min(pcm.length,(i+1)*hop);let power=0;
      for(let j=i*hop;j<end;j++)power+=pcm[j]*pcm[j];
      env[i]=Math.sqrt(power/hop);peak=Math.max(peak,env[i]);
    }
    for(let i=0;i<env.length;i++)env[i]=clamp((env[i]/peak-.042)*1.75,0,1);
    return env;
  }
  function decodePCM(file){
    if(!audio||!file.raw)return;
    const raw=file.raw;file.raw=null;
    decodeAudio(audio,raw).then(buffer=>{
      if(file.speech&&buffer){
        file.duration=buffer.duration;file.envelope=speechEnvelope(buffer);
      }
      file.buffer=buffer;
    });
  }
  function loadVoice(name){
    if(!voiceFiles.has(name)){
      const file={raw:null,buffer:null,speech:name.startsWith('zombie_')};voiceFiles.set(name,file);
      loadBinary('audio-zombie/'+name).then(data=>{file.raw=data;decodePCM(file)})
        .catch(()=>console.warn('Voce zombie non disponibile',name));
    }
    return voiceFiles.get(name);
  }
  loadBinary('audio-zombie/voices.json').then(raw=>{
    const banks=JSON.parse(new TextDecoder().decode(raw));
    for(let id=1;id<=8;id++)voiceBanks[id]=banks[id].map(loadVoice);
    for(const name of banks.distant)distantCalls.push(loadVoice(name));
  }).catch(()=>console.warn('Banco voci zombie non disponibile'));
  const splashSlots=[],splashFiles=Array.from({length:4},(_,i)=>{
    const file={raw:null,buffer:null},url='audio-sfx/gore_splash_'+(i+1)+'.ogg';
    loadBinary(url).then(data=>{file.raw=data;decodePCM(file)})
      .catch(()=>console.warn('Effetto audio non disponibile',url));
    return file;
  });
  // Each of the four channels keeps a spare single-use node so a cinematic
  // impact can immediately take over a busy channel, without waiting for ended.
  function primeSplash(slot){
    const source=audio.createBufferSource();
    source.connect(slot.gain);
    source.onended=()=>{
      source.disconnect();
      if(slot.active===source)slot.active=null;
      if(audio.state!=='closed')primeSplash(slot);
    };
    if(slot.ready)slot.spare=source;else slot.ready=source;
  }
  function warmSplashes(){
    for(const file of splashFiles)decodePCM(file);
    for(let i=0;i<4;i++){
      const gain=audio.createGain(),pan=audio.createStereoPanner?.();
      const output=soundBus('effects');
      gain.connect(pan||output);pan?.connect(output);
      const slot={gain,pan,point:new T.Vector3(),active:null,ready:null,spare:null,cinematic:false,started:0};
      primeSplash(slot);primeSplash(slot);splashSlots.push(slot);
    }
  }
  function stopSplash(slot){
    const source=slot.active;
    if(!source)return;
    slot.active=null;voiceAttempt(()=>source.stop());voiceAttempt(()=>source.disconnect());
  }
  function positionSplash(slot,now,instant){
    const dx=slot.point.x-player.x,dy=slot.point.y-player.y-1.5,dz=slot.point.z-player.z;
    const gain=.65/(1+.008*(dx*dx+dy*dy+dz*dz));
    const side=(Math.sin(yaw)*dz-Math.cos(yaw)*dx)/Math.max(1,Math.hypot(dx,dz));
    if(instant){
      slot.gain.gain.setValueAtTime(gain,now);slot.pan?.pan.setValueAtTime(side,now);
    }else{
      slot.gain.gain.setTargetAtTime(gain,now,.025);slot.pan?.pan.setTargetAtTime(side,now,.025);
    }
  }
  function splashLayer(buffer,rate,level,cinematic,tail,now,at){
    let slot=null;
    for(const s of splashSlots){
      if(!s.ready)continue;
      if(!s.active){slot=s;break}
      if(cinematic&&!s.cinematic&&(!slot||s.started<slot.started))slot=s;
    }
    if(!slot)return;
    stopSplash(slot);
    const src=slot.ready,g=slot.gain.gain;
    slot.active=src;slot.ready=slot.spare;slot.spare=null;
    slot.cinematic=cinematic;slot.started=now;
    src.buffer=buffer;src.playbackRate.value=rate;
    g.cancelScheduledValues(0);slot.pan?.pan.cancelScheduledValues(0);
    if(!cinematic){
      slot.point.copy(at);positionSplash(slot,now,true);src.start(now);return;
    }
    slot.pan?.pan.setValueAtTime(0,now);g.setValueAtTime(tail?0:level,now);
    // Leave the first 65 ms of the recording intact, then crossfade into
    // the same waveform at a lower rate without replaying its transient.
    const join=now+.065/.92,end=join+.065;
    g.setValueAtTime(tail?0:level,join);
    g.linearRampToValueAtTime(tail?level:0,end);
    if(tail)src.start(join,.065);
    else{src.start(now);src.stop(end)}
  }
  function playSplash(at,cinematic){
    if(audio?.state!=='running'||section!=='playing'||devicePaused||defeat)return;
    const first=splashCursor++%splashFiles.length,now=audio.currentTime;
    let buffer=null;
    for(let i=0;i<splashFiles.length&&!buffer;i++)buffer=splashFiles[(first+i)%splashFiles.length].buffer;
    if(!buffer)return;
    if(cinematic){
      splashLayer(buffer,.92,.88,true,false,now);
      splashLayer(buffer,.68,.88,true,true,now);
    }else{
      splashLayer(buffer,.91+.065*first,.65,false,false,now,at||player);
    }
  }
  let music=null,musicTime=0;
  let distantBus=null,crySource=null,cryTimer=0,lastCry=-1;
  function filteredBus(cutoff,level,key){
    const filter=audio.createBiquadFilter(),gain=audio.createGain();
    filter.type='lowpass';filter.frequency.value=cutoff;filter.Q.value=-3;
    gain.gain.value=level;gain.connect(filter);filter.connect(soundBus(key));
    return gain;
  }
  function warmAmbience(){
    distantBus=filteredBus(1700,.16,'ambient');musicTime=0;
    music=window.UTMusic.create({audio,bus:soundBus('music'),onReady:startAmbience,
      load:async file=>{
        const buffer=window.UTAudio.loop(await decodeAudio(audio,await loadBinary(file)));
        if(!buffer)throw Error('PCM');
        return buffer;
      }});
  }
  function scheduleCry(){
    cryTimer=setTimeout(playDistantCry,14000+ambienceRandom()*8000);
  }
  function playDistantCry(){
    cryTimer=0;
    if(section!=='playing'||devicePaused||defeat)return;
    scheduleCry();
    const n=distantCalls.length;
    if(!n||bossSource||activeTauntSource||audio.state!=='running')return;
    const index=lastCry<0?Math.floor(ambienceRandom()*n):(lastCry+1+Math.floor(ambienceRandom()*(n-1)))%n;
    const buffer=distantCalls[index].buffer;if(!buffer)return;
    const src=audio.createBufferSource();
    src.buffer=buffer;src.connect(distantBus);lastCry=index;crySource=src;
    src.onended=()=>{src.disconnect();if(crySource===src)crySource=null;};
    src.start();
  }
  function startAmbience(){
    if(!audio||section!=='playing'||devicePaused||defeat)return;
    if(!cryTimer)scheduleCry();
    if(music&&!music.playing){duck();music.start()}
  }
  function stopAmbience(keepPosition=false){
    environmentAudio?.stop();
    clearTimeout(cryTimer);cryTimer=0;
    if(crySource){const old=crySource;crySource=null;voiceAttempt(()=>old.stop())}
    music?.stop(keepPosition);
  }
  // The host can retire a speaking enemy between two audio ticks. Never
  // let a delayed audio callback control the rig of a different enemy.
  function voiceAttempt(action){
    try{action();return true}
    catch(error){console.warn('Audio interrotto',error);return false}
  }
  function detachSpeaker(slot){
    window.UTAccess?.finish(slot);
    const {owner,model,ownerId}=slot;
    slot.owner=slot.model=slot.ownerId=null;
    if(model&&owner?.model===model&&owner.id===ownerId)voiceAttempt(()=>model.stopSpeaking?.());
  }
  function primeVoice(slot){
    const source=audio.createBufferSource();
    source.connect(slot.channel.input);slot.source=source;
    source.onended=()=>{
      if(slot.source!==source)return;
      slot.source=null;slot.fading=false;
      detachSpeaker(slot);
      const waiting=slot.next?.model===slot.nextModel&&slot.next?.id===slot.nextId?slot.next:null;
      slot.next=slot.nextModel=slot.nextId=null;
      voiceAttempt(()=>source.disconnect());
      if(audio.state==='closed')return;
      primeVoice(slot);
      if(waiting)playZombieVoice(waiting);
    };
  }
  // Bake both impacts once on audio unlock. A separate noise seed keeps level
  // generation and the ambient calls independent of these effects.
  function scareBuffer(mutation){
    const rate=24000,n=Math.round((mutation?1.02:.67)*rate);
    const buffer=audio.createBuffer(1,n,rate),out=buffer.getChannelData(0);
    let seed=mutation?525181:317149,low=0,sub=0,mid=0,air=0,grain=0,ring=0,prev=0,scrape=0,last=0,crunch=0;
    for(let i=0;i<n;i++){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      const t=i/rate,white=(seed>>>0)/2147483648-1;
      sub+=.012*(white-sub);low+=.052*(white-low);
      mid+=.21*(white-mid);air+=.73*(white-air);
      const body=5*(low-sub),tear=2*(mid-low),edge=air-mid;
      grain=white>.994?1:grain*.975;
      let sound;
      if(mutation){
        // Tension, the main joint snap at the arm expansion, then smaller cracks.
        const s=t-.38,tension=s<0 ? .12+.75*t/.38 : .87*Math.exp(-s*4.2);
        const crack=(s<0?0:Math.exp(-s*33))+(s<.115?0:.34*Math.exp(-42*(s-.115)));
        crunch=white>.9987?1:crunch*.989;
        const wet=.19*tear+(1.968-.081*crunch)*ring-.981*prev;
        prev=ring;ring=wet;
        sound=.113*ring*(.68+crunch)*tension
          +body*((.20+.94*crunch)*tension+1.42*crack)
          +tear*(.04+crunch*.94)*tension+edge*(.55*crack+.18*grain*tension);
      }else{
        // Metal scrape over a low impact, diffuse inharmonic resonances driven by noise.
        const next=.067*edge+(1.557+.012*grain)*ring-.996*prev;
        const rough=.078*edge+(.77+.3*grain)*scrape-.985*last;
        prev=ring;ring=next;last=scrape;scrape=rough;
        sound=(2.0*body+.48*edge)*Math.exp(-t*18)+(ring*.67+scrape*.64)*Math.exp(-t*5.7);
      }
      const echo=(i>751?out[i-751]*.17:0)-(i>1407?out[i-1407]*.12:0);
      const fade=Math.min(1,t/.003,(n-i-1)/(.044*rate));
      out[i]=fade*(mutation ? .48 : .61)*Math.tanh(sound+echo);
    }
    return buffer;
  }
  // One spatial channel per effect, shared compressor and dialogue priority.
  // Simultaneous awakenings share a single hit.
  const scareSlots=[];
  function playScare(type,at){
    const hit=scareSlots[type==='eliteMutation'?1:0];
    if(!hit||!at||hit.active||audio.state!=='running'||section!=='playing'||devicePaused||defeat)return;
    const source=audio.createBufferSource();
    hit.point.copy(at);hit.point.y+=1.2;
    hit.channel.position(hit.point,player,yaw,true);
    source.buffer=hit.buffer;source.connect(hit.channel.input);hit.active=source;
    source.onended=()=>{source.disconnect();if(hit.active===source)hit.active=null};
    source.start();
  }
  function warmZombieVoices(){
    for(const file of voiceFiles.values())decodePCM(file);
    voiceSpace=window.UTVoiceSpace.create(audio,soundBus('voices'),soundBus('effects'));
    for(const mutation of [false,true]){
      const channel=voiceSpace.effect(),buffer=scareBuffer(mutation);
      scareSlots.push({buffer,channel,point:new T.Vector3(),active:null});
    }
    if(worldLine)voiceSpace.openRoom();
    for(let i=0;i<MAX_ACTIVE_ZOMBIE_VOICES;i++){
      const slot={channel:voiceSpace.regular(),point:new T.Vector3(),source:null,fading:false,
        owner:null,model:null,ownerId:null,next:null,nextModel:null,nextId:null};
      primeVoice(slot);voiceSlots.push(slot);
    }
  }
  function positionVoice(slot,instant){
    slot.channel.position(slot.model.voicePosition(slot.point),player,yaw,instant);
  }
  function startVoice(slot,enemy,file){
    slot.owner=enemy;slot.model=enemy.model;slot.ownerId=enemy.id;
    const source=slot.source;
    try{
      positionVoice(slot,true);
      source.buffer=file.buffer;
      slot.model.speak?.(file,audio);
      source.start();
      window.UTAccess?.speak(slot,'zombie',enemy.archetypeId,'Zombie '+enemy.archetypeId,slot.point,file.duration);
      return true;
    }catch(error){
      console.warn('Voce non disponibile',error);
      source.onended();return false;
    }
  }
  function canSpeak(enemy){
    const model=enemy?.model;
    return enemy?.hp>0&&model?.root?.visible&&!model.damageLook?.missing?.('head');
  }
  function playZombieVoice(enemy){
    if(audio?.state!=='running'||section!=='playing'||devicePaused||defeat||!canSpeak(enemy))return false;
    const file=voiceBanks[enemy.archetypeId]?.[0];
    if(!file?.buffer)return false;
    let slot=null,furthest=null,duplicate=null;
    for(const v of voiceSlots){
      if(v.next?.archetypeId===enemy.archetypeId||v.owner===enemy)return false;
      if(!v.owner){if(v.source&&!v.fading)slot=v;continue}
      if(v.owner.archetypeId===enemy.archetypeId)duplicate=v;
      if(!furthest||v.channel.mix.distance>furthest.channel.mix.distance)furthest=v;
    }
    if(slot&&!duplicate)return startVoice(slot,enemy,file);
    // Reserve the fading channel for this close arrival, even in a crowded frame.
    const replace=duplicate||furthest;
    if(!replace||replace.channel.mix.distance<=12||
       Math.hypot(enemy.p.x-player.x,enemy.p.y-player.y,enemy.p.z-player.z)>=5)return false;
    releaseVoice(replace,enemy);
    return true;
  }
  function releaseVoice(slot,next=null){
    slot.next=next;slot.nextModel=next?.model??null;slot.nextId=next?.id;
    if(!slot.owner)return;
    const source=slot.source;
    slot.fading=true;
    detachSpeaker(slot);
    voiceAttempt(()=>slot.channel.fade());
    if(!voiceAttempt(()=>source.stop(audio.currentTime+.019)))source.onended();
  }
  function releaseZombieVoice(enemy){
    for(const slot of voiceSlots){
      if(slot.owner===enemy||slot.next===enemy)releaseVoice(slot);
    }
  }
  function stopZombieAudio(){
    for(const slot of voiceSlots)releaseVoice(slot);
    for(const slot of splashSlots)stopSplash(slot);
    for(const hit of scareSlots){
      const src=hit.active;
      if(src){hit.active=null;voiceAttempt(()=>src.stop());voiceAttempt(()=>src.disconnect())}
    }
    silenceBoss();voiceSpace?.closeRoom();
  }
  function updateZombieVoices(dt){
    voiceTick-=dt;if(voiceTick>1e-6)return;voiceTick=Math.max(0,voiceTick+.05);
    for(const slot of splashSlots)if(slot.active&&!slot.cinematic)positionSplash(slot,audio.currentTime,false);
    for(const hit of scareSlots)if(hit.active)hit.channel.position(hit.point,player,yaw,false);
    for(const slot of voiceSlots){
      const e=slot.owner;if(!e)continue;
      if(e.model!==slot.model||e.id!==slot.ownerId||!canSpeak(e))releaseVoice(slot);
      else positionVoice(slot,false);
    }
    if(pendingWorldSpeech)startWorldSpeech();
    if(bossSource&&bossActor&&worldLine){
      if(!bossActor.root.visible)silenceBoss();
      else voiceSpace.boss.position(bossActor.voicePosition(bossPoint),player,yaw,false);
    }
    window.UTAccess?.update(player,yaw);
  }
  for(let i=0;i<TAUNT_URLS.length;i++){
    const deadline=setTimeout(()=>settleTaunt(i,null),12000);
    loadBinary(TAUNT_URLS[i]).then(buf=>{
      clearTimeout(deadline);
      if(tauntBuffers[i]!==undefined)return;
      tauntRaw[i]=buf;decodeTaunt(i);
    },()=>{clearTimeout(deadline);settleTaunt(i,null)});
  }
  const clips=new Map(),mechanisms=new Set();
  let bossSource=null,bossActor=null,bossTimer=0,splashCursor=0,tauntTimer=0,tauntFromMate=false,tauntSkill=false;
  const pendingTaunts=[];
  function decodeClip(entry){
    if(!audio||!entry.raw||entry.pending||entry.buffer)return;
    entry.pending=true;
    const raw=entry.raw;
    function done(buffer){
      entry.pending=false;entry.raw=null;
      if(!buffer)return;
      entry.buffer=buffer;
      if(!entry.speech)return;
      entry.duration=buffer.duration;entry.envelope=speechEnvelope(buffer);
      if(pendingWorldSpeech&&clips.get(worldLine)===entry)startWorldSpeech();
    }
    decodeAudio(audio,raw).then(done);
  }
  function queueClip(url,speech){
    if(clips.has(url))return;
    const entry={speech,raw:null,buffer:null,envelope:null,pending:false};
    clips.set(url,entry);
    loadBinary(url).then(raw=>{
      if(clips.get(url)!==entry)return;
      entry.raw=raw;decodeClip(entry);
    }).catch(()=>{if(clips.get(url)===entry)clips.delete(url)});
  }
  for(let n=1;n<=3;n++)queueClip('audio-sfx/reload_'+n+'.ogg',false);
  function warmLines(boss){
    for(const url of clips.keys())if(clips.get(url).speech)clips.delete(url);
    worldLine=boss?.worldVoice||null;
    if(!boss)return;
    if(worldLine){voiceSpace?.openRoom();queueClip(worldLine,true);return}
    const add=(id,lines)=>lines.forEach((_,i)=>queueClip('audio-boss/'+id+'_'+(i+1)+'.ogg',true));
    add(boss.voiceId||boss.id,boss.catchphrases);
    if(boss.levelGlobalIndex===LEVELS.length){
      const rival=window.UTRoster.finalRival;
      add(rival.voiceId||rival.id,rival.catchphrases);
    }
    if(boss.phase2)add('baal',boss.phase2.catchphrases);
  }
  function playMechanism(id,seconds){
    if(audio?.state!=='running')return false;
    const n=id==='pistol'||id==='python'?1:id==='barrett'||id==='m870'||id==='shotgun'||id==='sawn'||id==='crossbow'?2:3;
    const buffer=clips.get('audio-sfx/reload_'+n+'.ogg')?.buffer;
    if(!buffer)return false;
    const src=audio.createBufferSource(),gain=audio.createGain();
    src.buffer=buffer;src.playbackRate.value=clamp(buffer.duration/(seconds*.8),.68,1.9);
    gain.gain.value=.45;src.connect(gain);gain.connect(soundBus('effects'));
    mechanisms.add(src);
    src.onended=()=>{mechanisms.delete(src);src.disconnect();gain.disconnect()};
    src.start(audio.currentTime+Math.max(0,seconds-buffer.duration/src.playbackRate.value)*.62);
    return true;
  }
  function duck(seconds=.15){
    const speaking=window.UTAccess.voicesAudible&&(bossSource||activeTauntSource);
    music?.duck(speaking,seconds);
    voiceSpace?.priority(!!bossSource,!!activeTauntSource);
    if(distantBus)distantBus.gain.setTargetAtTime(speaking ? .038 : .16,audio.currentTime,.065);
  }
  function silenceBoss(){
    pendingWorldSpeech=null;
    clearTimeout(bossTimer);bossTimer=0;
    window.UTAccess.finish(bossActor);
    bossActor?.stopSpeaking();bossActor=null;
    if(bossSource){
      const old=bossSource;bossSource=null;
      old.onended=null;
      if(worldLine&&voiceSpace){
        voiceSpace.boss.fade();old.onended=()=>old.disconnect();
        old.stop(audio.currentTime+.02);
      }else{
        try{old.stop()}catch(_){}
        old.disconnect();
      }
    }
    duck();
  }
  function startWorldSpeech(){
    const actor=pendingWorldSpeech;
    if(!actor||!worldLine||!actor.root.visible||section!=='playing'||defeat||devicePaused){
      pendingWorldSpeech=null;return;
    }
    const clip=clips.get(worldLine);
    if(!clip?.buffer||audio?.state!=='running'||!voiceSpace)return;
    pendingWorldSpeech=null;
    voiceSpace.openRoom();
    const src=audio.createBufferSource();
    bossSource=src;bossActor=actor;
    src.buffer=clip.buffer;src.connect(voiceSpace.boss.input);
    voiceSpace.boss.position(actor.voicePosition(bossPoint),player,yaw,true);
    src.onended=()=>{
      src.disconnect();
      if(bossSource!==src)return;
      window.UTAccess.finish(actor);
      bossSource=null;bossActor=null;actor.stopSpeaking();duck();
    };
    actor.speak(clip,audio);
    src.start();duck();
    const boss=window.UTRoster.levelBosses[session.level-1];
    window.UTAccess.speak(actor,'world',worldLine,actor.root.name===boss?.displayName?boss.hudName:actor.root.name,bossPoint,clip.duration);
  }
  function speakBoss({actor,voiceId,line,text,worldVoice}){
    if(worldVoice){
      if(worldVoice!==worldLine||section!=='playing'||defeat)return;
      // The same actor transforms into Baal. Never restart a line in progress.
      if(bossActor===actor&&bossSource)return;
      pendingWorldSpeech=actor;
      startWorldSpeech();return;
    }
    silenceBoss();
    if(section!=='playing'||defeat)return;
    const url='audio-boss/'+voiceId+'_'+line+'.ogg',clip=clips.get(url);
    const buf=clip?.buffer,duration=buf?.duration||window.UTRoster.speechSeconds[url]||2;
    // Sotto la frase del boss c'è sempre la traduzione, su entrambi i telefoni.
    const who=[...window.UTRoster.levelBosses,window.UTRoster.finalRival].find(b=>(b.voiceId||b.id)===voiceId),sense=who?.captions?.[line-1];
    window.UTAccess.sense(text,sense);
    window.UTAccess.speak(actor,'boss',text,actor.root.name,actor.root.position,duration+.23);
    bossActor=actor;
    if(buf&&audio?.state==='running'){
      const src=audio.createBufferSource();bossSource=src;src.buffer=buf;src.connect(soundBus('voices'));
      src.onended=()=>{if(bossSource===src){src.disconnect();bossSource=null;actor.stopSpeaking();duck()}};
      actor.speak({duration,envelope:clip.envelope},audio);
      src.start();duck();
    }else actor.speak({duration},null);
    bossTimer=setTimeout(silenceBoss,Math.max(1450,duration*1000+230));
  }
  function stopTauntAudio(pausing=false){
    window.UTAccess.clear();
    tauntGeneration++;hero?.stopTaunt();combat?.mateActor?.stopTaunt();clearTimeout(tauntTimer);tauntTimer=0;
    if(!pausing)pendingTaunts.length=0;
    else if(activeTauntSource&&audio.currentTime<activeTauntStart){
      // A pause during the head turn precedes the first audible sample.
      const bank=tauntBank(tauntFromMate);
      if(!tauntSkill)bank.next=(bank.next+bank.count-1)%bank.count;
      pendingTaunts.unshift({mate:tauntFromMate,skill:tauntSkill});
    }
    if(activeTauntSource){try{activeTauntSource.onended=null;activeTauntSource.stop();activeTauntSource.disconnect();}catch(_){}activeTauntSource=null;}
    if(activeTauntGain){try{activeTauntGain.disconnect();}catch(_){}activeTauntGain=null;}
    silenceBoss();
    for(const source of mechanisms){try{source.stop()}catch(_){}}
    mechanisms.clear();
  }
  function playTauntCue(){
    if(!pendingTaunts.length||activeTauntSource||tauntTimer||combat?.bulletCam.active||section!=='playing'||defeat||!hero)return;
    if(!TAUNT_URLS.length||(audio&&audio.state!=='running'&&audio.state!=='closed'))return;
    const asked=pendingTaunts[0],bank=tauntBank(asked.mate&&!!combat?.mateActor),first=bank.from+bank.next;
    const skill=asked.skill&&bank.skill>=0&&tauntBuffers[bank.skill]!==null;
    let idx=skill?bank.skill:first;
    if(audio?.state==='running'){
      // A slower load cannot be overtaken by a later line. Skip only failed assets.
      while(tauntBuffers[idx]===null){
        idx=bank.from+(idx-bank.from+1)%bank.count;
        if(idx===first)break;
      }
      if(tauntBuffers[idx]===undefined)return;
    }
    pendingTaunts.shift();tauntFromMate=asked.mate&&!!combat?.mateActor;tauntSkill=skill;
    const buf=tauntBuffers[idx],generation=tauntGeneration,speaker=tauntFromMate?combat.mateActor:hero;
    const next=()=>{
      if(generation!==tauntGeneration)return;
      window.UTAccess.finish(speaker);
      if(hero===speaker||combat?.mateActor===speaker)speaker.finishTaunt();
      duck();
      tauntTimer=setTimeout(()=>{
        if(generation!==tauntGeneration)return;
        tauntTimer=0;playTauntCue();
      },185);
    };
    if(audio?.state==='running'&&buf){
      const src=audio.createBufferSource(),gain=audio.createGain();
      const mate=tauntFromMate&&combat.partner;
      const distance=mate?Math.hypot(mate.x-player.x,mate.y-player.y,mate.z-player.z):0;
      src.buffer=buf;gain.gain.value=.92/(1+distance*.13);src.connect(gain);gain.connect(soundBus('voices'));
      activeTauntSource=src;activeTauntGain=gain;
      src.onended=()=>{
        src.disconnect();gain.disconnect();
        if(activeTauntSource!==src)return;
        activeTauntSource=activeTauntGain=null;next();
      };
      activeTauntStart=speaker.playTaunt(buf.duration,audio,idx,buf);
      src.start(activeTauntStart);duck();
      window.UTAccess.speak(speaker,'hero',idx+1,mate?partnerName:activeHero().name,mate||null,buf.duration,activeTauntStart-audio.currentTime);
    }else{
      const duration=window.UTRoster.speechSeconds[TAUNT_URLS[idx]]||1;
      speaker.playTaunt(duration,{get currentTime(){return performance.now()/1000}},idx);
      window.UTAccess.speak(speaker,'hero',idx+1,tauntFromMate?partnerName:activeHero().name,tauntFromMate?combat.partner:null,duration,.14);
      tauntTimer=setTimeout(next,1000*duration+140);
    }
    if(!skill)bank.next=(idx-bank.from+1)%bank.count;
  }
  function enableAudio(gesture) {
    try {
      if(!audio){
        const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
        audio=new AC();
        audio.addEventListener?.('statechange',playTauntCue);
        const warmFeedback=()=>{window.ArcFX.warmHurtAudio?.(audio);for(let i=0;i<TAUNT_URLS.length;i++)decodeTaunt(i);environmentAudio?.warm();};
        if(window.requestIdleCallback)window.requestIdleCallback(warmFeedback,{timeout:1200});
        else setTimeout(warmFeedback,40);
        noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.15),audio.sampleRate);
        const chan=noise.getChannelData(0);for(let i=0;i<chan.length;i++)chan[i]=ambienceRandom()*2-1;
        warmZombieVoices();warmSplashes();warmAmbience();
        voiceAttempt(()=>{menuAudio=window.UTMenuSound?.create(audio,loadBinary,decodeAudio,soundBus('music'),soundBus('effects'));showMenuAudio()});
        voiceAttempt(()=>{environmentAudio=window.UTEnvironmentSFX?.create(audio,soundBus('ambient'))});
        window.UTAccess.samples(audio,{
          music:()=>menuAudio?.sample(),voices:()=>tauntBuffers[4],
          effects:()=>menuAudio?.effect(),ambient:()=>environmentAudio?.sample()
        });
        for(const entry of clips.values())decodeClip(entry);
      }
      if(gesture&&audio.state==='suspended')audio.resume().then(playTauntCue).catch(()=>{});
      for(let i=0;i<TAUNT_URLS.length;i++)decodeTaunt(i);
    } catch(_) {}
  }
  document.addEventListener('touchstart', enableAudio, {capture:true,passive:true});
  document.addEventListener('pointerdown', enableAudio, {capture:true,passive:true});
  document.addEventListener('keydown', enableAudio, {capture:true});
  window.UTMenuSound?.bind(document,()=>{
    if(!devicePaused&&!document.hidden){
      enableAudio(true);
      menuAudio?.play('tap');
    }
  });
  // Radio dell'archivio: una sola alla volta, sul canale delle voci. Con 0 si ferma.
  let radio=null,radioAsk=0;
  async function playRadio(level){
    const ask=++radioAsk;
    if(radio){try{radio.stop()}catch(_){}radio=null}
    const file=level&&window.UTDossier.audio(level);
    if(!file||!audio)return;
    try{
      const buffer=await decodeAudio(audio,await loadBinary(file));
      if(ask!==radioAsk||audio.state!=='running')return;
      const src=audio.createBufferSource();src.buffer=buffer;src.connect(soundBus('voices'));
      src.onended=()=>{src.disconnect();if(radio===src)radio=null};radio=src;src.start();
    }catch(error){console.warn('Radio non disponibile',error)}
  }
  /** Quello che i suggerimenti devono sapere, cinque volte al secondo. */
  let strikes=0,strikeAt=-9;
  function coachSense(s,dt){
    const m=combat.motion;
    s.sword=!!player.sword;s.sprinting=!!m.sprinting;s.rolling=!!m.rolling;
    s.moved=!m.sprinting&&player.speed>.8?s.moved+dt:m.sprinting?0:s.moved;
    s.heads=combat.headshots;s.strikes=strikes;s.broken=0;
    s.near=99;for(const e of combat._npcs)if(e.hp>0&&Math.abs(e.p.y-player.y)<1.5)s.near=Math.min(s.near,Math.hypot(e.p.x-player.x,e.p.z-player.z));
    s.prop=99;for(const p of world._props||[])if(p.satire&&p.destroyed)s.broken++;else if(p.satire&&!p.locked){const b=p.bounds;if(Math.abs(b.y1-player.y)<1.5)s.prop=Math.min(s.prop,Math.hypot((b.x1+b.x2)/2-player.x,(b.z1+b.z2)/2-player.z))}
    const goal=combat.state().destination;s.goal=goal?Math.hypot(goal.x-player.x,goal.z-player.z):99;
  }
  function cue(type, data={}) {
    window.UTHaptics?.cue(type,data,player);
    if(type==='swordWave'){
      if(!data.partner){blastPower=.30;blastAge=0}
      if(audio?.state==='running')noiseCue('wave',data);
      return;
    }
    if(type==='swordSwing'){
      if(!data.partner&&coach){const now=performance.now();strikes=now-strikeAt<1400?strikes+1:1;strikeAt=now}
      if(audio?.state==='running')noiseCue('sword',data);
      return;
    }
    if(type==='swordHit'){
      if(!data.wave&&section==='playing'&&audio?.state==='running')menuAudio?.play('contact',data.partner);
      if(!data.partner){
        if(blastAge>=.9||blastPower<.21){blastPower=.21;blastAge=0}
        const d=data.direction;if(d&&!data.wave)feel.force(d.x,d.z,yaw,data.killed?.62:.4,-(d.y||0));
        if(data.still)hitStop('delayed');
      }
      return;
    }
    if(type==='mateShot'){
      if(audio?.state==='running')window.ArcFX.playAudio(audio,'shot',data);
      return;
    }
    // 2.0 events (docs/V2_0.md §2b, §3, §6).
    if(type==='power'){
      if(!data.partner){ui.powerBanner?.(data);type='stage';}
      else return;
    }
    if(type==='powerEnd'||type==='powerSites'||type==='structureHit')return;
    if(type==='collapse'){
      const d=data.at?Math.hypot(data.at.x-player.x,data.at.z-player.z):30;
      const power=clamp(1.1-d/40,0,.95);if(power>.05&&power>=blastPower*(1-blastAge/.9))rock(power,data.at);
      if(audio?.state==='running')noiseCue('crumble',{...data,blast:true});
      return;
    }
    if(type==='swordFury'){
      if(!data.partner)ui.banner?.(data.phase==='start'?(player.swordStyle===1?'TEMPESTA DI LAME · ':"FURIA DELL'AQUILA · ")+Math.round(data.seconds||8)+' s':player.swordStyle===1?'Tempesta esaurita':'Furia esaurita');
      if(data.phase==='start'&&audio?.state==='running')noiseCue('wave',data);
      return;
    }
    // The thrust itself sounds as a hit; the blade torn out is a swing.
    if(type==='swordImpale'){
      if(data.phase==='out'){
        if(!data.partner&&(blastAge>=.9||blastPower<.32)){blastPower=.32;blastAge=0}
        if(audio?.state==='running')noiseCue('sword',data);
      }
      return;
    }
    if(type==='slowMotion'){
      if(audio?.state==='running')noiseCue('wave',data);
      return;
    }
    if(type==='kunai'||type==='swordLand'){
      if(audio?.state==='running')noiseCue('sword',data);
      return;
    }
    if(type==='frostNova'){
      if(!data.partner&&(blastAge>=.9||blastPower<.25)){blastPower=.25;blastAge=0}
      if(audio?.state==='running')noiseCue('wave',data);
      return;
    }
    if(type==='goreSplash'){playSplash(data.at,data.cinematic);return;}
    if(type==='bulletCamStart'){
      startBulletCamera(data);resetInput();ui.setBulletCam(true);return;
    }
    if(type==='bulletCamEnd'){
      restoreShoulder();ui.setBulletCam(false);resetInput();aimLayoutDirty=true;hudClock=1;
      playTauntCue();return;
    }
    if(type==='taunt'){pendingTaunts.push({mate:!!data?.partner,skill:false});playTauntCue();return;}
    if(type==='bossSpeech'){speakBoss(data);return;}
    if(type==='bossSilence'){if(!data.actor||bossActor===data.actor)silenceBoss();return;}
    if(type==='reload'&&playMechanism(data.weapon,data.duration))return;
    if(type==='banner'){ui.banner?.(data.text);return;}
    if(type==='task')type='lift';
    if(type==='bodyImpact'){
      const {victim,source,at,direction,normal,zone,killed,damage}=data;
      lastImpact={victim,source,zone,targetId:data.targetId,at:{...at},direction:{...direction},
        normal:{...normal},killed,damage,detachedParts:data.detachedParts?.slice()||[]};
      hitCount++;
      if(victim==='player'){
        const c=Math.cos(player.yaw),s=Math.sin(player.yaw);
        hurtSide=clamp(direction.x*c-direction.z*s,-1,1);
        hurtFront=clamp(direction.x*s+direction.z*c,-1,1);
        shakeSide=Math.abs(hurtSide)>.12?hurtSide:(hitCount%2?-.58:.58);
        hurtAge=0;
        if(Number.isFinite(data.hp))setHealth(data.hp);
        hero.damageLook.hit(data);
      }
      return;
    }
    if(type==='hurt'||(type==='pickup'&&(data.kind==='health'||data.kind==='supply'))){
      if(Number.isFinite(data.hp))setHealth(data.hp);
    }
    if(type==='lens'){if(!combat?.bulletCam.active)ui.lens?.(data.amount);return;}
    if(type==='bossLand'){
      blastPower=.85;blastAge=0;
      if(audio?.state==='running')window.ArcFX.playAudio(audio,'burst',data);
      return;
    }
    if(type==='bossCast'){
      if(audio?.state==='running')noiseCue('swing',data);
      return;
    }
    if(type==='eliteMutation'){playScare(type,data.at);return}
    if(type==='ambush'){
      playScare(type,data.at);
      if(data.at){const d=Math.hypot(data.at.x-player.x,data.at.z-player.z);const power=clamp(.75-d/12,.15,.6);if(power>=blastPower*(1-blastAge/.9))rock(power,data.at);}
      return;
    }
    if(type==='gore'&&data.at){
      // A body bursting nearby shakes the lens like a small blast.
      const d=Math.hypot(data.at.x-player.x,data.at.y-player.y-1,data.at.z-player.z);
      const power=clamp(1.05-d/8,0,.8);if(power>.05&&power>=blastPower*(1-blastAge/.9))rock(power,data.at);
      return;
    }
    if(type==='burst'&&data.at){
      // Nearby detonations rock the lens, scaled by distance.
      const d=Math.hypot(data.at.x-player.x,data.at.y-player.y-1,data.at.z-player.z);
      const power=clamp(1.25-d/9,0,1);if(power>.05&&power>=blastPower*(1-blastAge/.9))rock(power,data.at);
    }
    if(type==='gadget'){
      if(audio?.state==='running')gadgetSound(data);
      return;
    }
    if(type==='ability'||type==='bossOpen'||type==='bossAct'||type==='reflect'){
      const own=!data.partner;
      if(type==='ability'){
        // La battuta dell'abilità non aspetta: se qualcuno sta già parlando si salta.
        if(!activeTauntSource&&!pendingTaunts.length)pendingTaunts.push({mate:!own,skill:true});
        if(own&&data.ability===1&&(blastAge>=.9||blastPower<.42)){blastPower=.42;blastAge=0}
        playTauntCue();
      }else if(type==='reflect'&&own)hitStop('parry');
      else if(type==='bossAct')rock(.3,data.at);
      if(audio?.state==='running')heroicSound(type,data);
      return;
    }
    if(type==='greed'||type==='papers'||type==='slogan'||type==='escape'){
      if(type==='greed'&&data.at){const d=Math.hypot(data.at.x-player.x,data.at.z-player.z),power=clamp(.42-d/20,0,.3);if(power>.05&&power>=blastPower*(1-blastAge/.9))rock(power,data.at)}
      if(audio?.state==='running')satireSound(type,data);
      return;
    }
    if(type==='special'||type==='team')type='stage';
    if(type==='kill'&&data.headshot&&!data.partner&&data.source!=='sword')hitStop('critical');
    if(type==='shot'){
      hero?.cycleShot?.(data.weapon);feel.shot(data.weapon);
      if(data.weapon==='shotgun')playMechanism(data.weapon,.66);
      const amplitude={pistol:.71,ak:.57,launcher:.90,shotgun:1,mp5:.38,m870:1,python:.95,scar:.72,barrett:1,m249:.55,uzi:.44,sawn:1,crossbow:.34,flamer:.10,minigun:.42};
      kick=Math.min(1,Math.max(kick,amplitude[data.weapon]||.71));
      if(data.at&&data.end)lastShot={weapon:data.weapon,origin:{...data.at},end:{...data.end},aim:{x:impact.x,y:impact.y,z:impact.z}};
    }
    // Open world and samurai moves (docs §5, §7) reuse the existing tones:
    // a wave or the Twin Power is a stage chime, a Sentinel shield a hit.
    if(type==='shove'||type==='leap'){
      if(data.at&&!data.partner){const d=Math.hypot(data.at.x-player.x,data.at.z-player.z),power=clamp(.5-d/14,0,.35);if(power>.05&&power>=blastPower*(1-blastAge/.9))rock(power,data.at)}
      return;
    }
    if(type==='swordParry'&&!data.partner){blastPower=Math.max(blastPower*(1-Math.min(1,blastAge/.9)),data.perfect?.24:.14);blastAge=0;
      if(data.at)feel.force(player.x-data.at.x,player.z-data.at.z,yaw,data.perfect?.7:.4,.5);if(data.perfect)hitStop('parry')}
    if(!audio||audio.state!=='running')return;
    if(type==='swordParry'||type==='swordCharge'&&data.phase==='release'){noiseCue('sword',data);return;}
    if(type==='wave'||type==='waveClear'||type==='twinPower'&&data.on||type==='mission'&&data.phase!=='end')type='stage';
    else if(type==='immune')type='hit';
    if(['shot','burst','hurt','pickup'].includes(type)){window.ArcFX.playAudio(audio,type,data);return;}
    if(type==='wade'||type==='turn'||type==='type'){handCue(type,data);return;}
    if(type==='swing'||type==='miss'||type==='crumble'){noiseCue(type,data);return;}
    if(type==='overdrive'||type==='unlock'||type==='purchase'||type==='adrenaline')type='stage';
    if(!['hit','kill','reload','step','stage','lift','win','lose'].includes(type))return;
    const t=audio.currentTime;
    const tones={hit:[530,405,.07,.025],kill:[430,780,.14,.030],lift:[784,783,.65,.065],
      reload:[250,430,.09,.024],step:[90,56,.046,.017],stage:[295,460,.27,.030],win:[440,740,.35,.042],lose:[190,76,.32,.034]};
    const [a,b,d,gain]=tones[type],volume=audio.createGain();
    let source;
    if(type==='step'){
      source=audio.createBufferSource();source.buffer=noise;
      const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=380;
      source.connect(filter);filter.connect(volume);
    }else{
      source=audio.createOscillator();source.type='sine';source.frequency.setValueAtTime(a,t);source.frequency.exponentialRampToValueAtTime(b,t+d);source.connect(volume);
    }
    volume.gain.setValueAtTime(.0001,t);volume.gain.exponentialRampToValueAtTime(gain,t+.007);
    volume.gain.exponentialRampToValueAtTime(.0001,t+d);volume.connect(soundBus('effects'));
    source.start(t);source.stop(t+d+.012);
    source.onended=()=>{source.disconnect();volume.disconnect();};
  }

  // Passo nell'acqua, scatto del volante, tasto battuto. Tutto sintetico, mai due volte uguale.
  function handCue(type,data){
    const t=audio.currentTime,near=clamp(data?.near??1,.05,1),r=Math.random(),out=audio.createGain();
    out.gain.value=near;out.connect(soundBus('effects'));let last=null;
    const hiss=(at,freq,to,q,d,gain,kind='bandpass')=>{
      const s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();
      s.buffer=noise;s.loop=true;s.playbackRate.value=.8+.4*Math.random();f.type=kind;f.Q.value=q;
      f.frequency.setValueAtTime(freq,t+at);f.frequency.exponentialRampToValueAtTime(to,t+at+d);
      g.gain.setValueAtTime(.0001,t+at);g.gain.exponentialRampToValueAtTime(gain,t+at+d*.14);g.gain.exponentialRampToValueAtTime(.0001,t+at+d);
      s.connect(f);f.connect(g);g.connect(out);s.start(t+at);s.stop(t+at+d+.02);last=s;
    };
    const tone=(at,wave,from,to,d,gain)=>{
      const s=audio.createOscillator(),g=audio.createGain();s.type=wave;s.frequency.setValueAtTime(from,t+at);s.frequency.exponentialRampToValueAtTime(to,t+at+d);
      g.gain.setValueAtTime(.0001,t+at);g.gain.exponentialRampToValueAtTime(gain,t+at+d*.2);g.gain.exponentialRampToValueAtTime(.0001,t+at+d);
      s.connect(g);g.connect(out);s.start(t+at);s.stop(t+at+d+.02);last=s;
    };
    if(type==='wade'){
      // Lo schiaffo della suola, l'acqua che si apre e le gocce che ricadono.
      hiss(0,620+r*260,210,.8,.15,.17);hiss(.045,1500+r*700,520,.9,.24,.085);hiss(.17,2600+r*900,1300,2.2,.13,.028);
      tone(.05+r*.03,'sine',310+r*120,720+r*260,.07,.022);tone(.15+r*.05,'sine',480+r*200,980,.05,.013);
    }else if(type==='turn'){
      hiss(0,1900+r*500,900,5,.07,.05);tone(0,'triangle',170+r*30,120,.11,.03);tone(.02,'sawtooth',620+r*160,440+r*90,.16,.0055);
    }else{
      hiss(0,3100+r*1400,1700,2.4,.028,.075);hiss(.045+r*.02,2200+r*500,1500,3,.022,.03);
    }
    if(last)last.onended=()=>out.disconnect();
  }

  // Something light leaves the head: a rising chirp, with two taps where it lands.
  function gadgetSound(data){
    const d=data.at?Math.hypot(data.at.x-player.x,data.at.z-player.z):3,near=clamp(1.15-d/18,.1,1),t=audio.currentTime;
    const volume=audio.createGain(),chirp=audio.createOscillator();
    chirp.type='triangle';chirp.frequency.setValueAtTime(620,t);chirp.frequency.exponentialRampToValueAtTime(1650,t+.11);
    volume.gain.setValueAtTime(.0001,t);volume.gain.exponentialRampToValueAtTime(.05*near,t+.012);volume.gain.exponentialRampToValueAtTime(.0001,t+.14);
    for(const [at,g] of [[.74,.022],[.96,.011]]){
      chirp.frequency.setValueAtTime(data.kind===1||data.kind===4?1250:340,t+at);
      volume.gain.setValueAtTime(.0001,t+at);volume.gain.exponentialRampToValueAtTime(g*near,t+at+.004);volume.gain.exponentialRampToValueAtTime(.0001,t+at+.05);
    }
    chirp.connect(volume);volume.connect(soundBus('effects'));chirp.start(t);chirp.stop(t+1.05);
    chirp.onended=()=>{chirp.disconnect();volume.disconnect()};
  }
  // La satira ha i suoi suoni sintetici: monete e carta per mazzette e faldoni, gracchio nasale
  // del megafono (una sillaba per parola dello slogan), sirena a due toni per la fuga.
  function satireSound(type,data){
    const d=data.at?Math.hypot(data.at.x-player.x,data.at.z-player.z):2,near=clamp(1.2-d/20,.06,1),t=audio.currentTime;
    if(type==='greed'||type==='papers')noiseCue('swing',data);
    if(type==='papers')return;
    const tone=audio.createOscillator(),band=audio.createBiquadFilter(),volume=audio.createGain();
    volume.gain.setValueAtTime(.0001,t);let end=.6;
    const beat=(at,length,gain)=>{volume.gain.setValueAtTime(.0001,t+at);volume.gain.exponentialRampToValueAtTime(gain*near,t+at+.012);volume.gain.exponentialRampToValueAtTime(.0001,t+at+length)};
    if(type==='greed'){
      tone.type='triangle';band.type='highpass';band.frequency.value=900;
      for(let i=0;i<9;i++){const at=.05+i*.075;tone.frequency.setValueAtTime(1900+(i*619)%1700,t+at);beat(at,.065,.05*(1-i*.07))}
      end=.8;
    }else if(type==='slogan'){
      const words=Math.min(8,String(data.text||'').split(' ').length||4);
      tone.type='sawtooth';band.type='bandpass';band.frequency.value=1350;band.Q.value=3.2;
      for(let i=0;i<words;i++){const at=i*.17,f=175+(i*37)%70;tone.frequency.setValueAtTime(f,t+at);tone.frequency.linearRampToValueAtTime(f*(i===words-1?1.5:.9),t+at+.13);beat(at,.15,.12)}
      end=words*.17+.1;
    }else{
      if(data.phase==='end'&&data.late===false){cue('lift');return}
      tone.type='square';band.type='lowpass';band.frequency.value=1500;
      const tick=data.phase==='tick';
      for(let i=0;i<(tick?1:4);i++){tone.frequency.setValueAtTime(tick?880:i%2?520:690,t+i*.3);beat(i*.3,tick?.12:.28,tick?.05:.06)}
      end=tick?.2:1.3;
    }
    tone.connect(band);band.connect(volume);volume.connect(soundBus('effects'));tone.start(t);tone.stop(t+end);
    tone.onended=()=>{tone.disconnect();band.disconnect();volume.disconnect()};
  }
  // Urlo, pacco, scatto, boss scoperto, cambio d'atto e valigetta respinta: toni brevi, nessun file.
  function heroicSound(type,data){
    const d=data.at?Math.hypot(data.at.x-player.x,data.at.z-player.z):0,near=clamp(1.2-d/24,.1,1),t=audio.currentTime;
    // [forma, filtro, frequenza del filtro, [inizio, durata, da, a, volume]…]
    const S={
      shout:['sawtooth','bandpass',880,[0,.5,210,120,.2],[.09,.42,318,176,.13]],
      parcel:['triangle','highpass',500,[0,.07,900,1300,.05],[.1,.07,1100,1600,.05]],
      sprint:['square','lowpass',1900,[0,.05,1500,900,.045],[.12,.05,1700,1000,.045],[.5,.16,620,1240,.05]],
      bossOpen:['triangle','lowpass',3200,[0,.12,660,660,.07],[.12,.22,990,990,.07]],
      bossAct:['sawtooth','lowpass',520,[0,.9,98,62,.17],[.05,.8,147,92,.09]],
      reflect:['square','bandpass',2600,[0,.18,2350,1500,.12],[.02,.3,3300,2900,.06]]
    }[type==='ability'?['','shout','parcel','sprint'][data.ability]:type];
    if(type==='ability')noiseCue(data.ability===1?'wave':'swing',data);
    const band=audio.createBiquadFilter();band.type=S[1];band.frequency.value=S[2];band.connect(soundBus('effects'));
    let left=S.length-3;
    for(let i=3;i<S.length;i++){
      const [at,length,a,b,gain]=S[i],tone=audio.createOscillator(),volume=audio.createGain();
      tone.type=S[0];tone.frequency.setValueAtTime(a,t+at);tone.frequency.exponentialRampToValueAtTime(b,t+at+length);
      volume.gain.setValueAtTime(.0001,t+at);volume.gain.exponentialRampToValueAtTime(gain*near,t+at+.014);volume.gain.exponentialRampToValueAtTime(.0001,t+at+length);
      tone.connect(volume);volume.connect(band);tone.start(t+at);tone.stop(t+at+length+.02);
      tone.onended=()=>{tone.disconnect();volume.disconnect();if(!--left)band.disconnect()};
    }
  }
  // Filtered noise: a claw whooshing through air, or plaster and wood giving way.
  function noiseCue(type,data){
    const d=data.at?Math.hypot(data.at.x-player.x,data.at.z-player.z):3;
    const near=clamp(1.2-d/14,.08,1);
    const blade=type==='sword',wave=type==='wave';
    const t=audio.currentTime+(blade ? .245 : 0),src=audio.createBufferSource(),band=audio.createBiquadFilter(),volume=audio.createGain();
    src.buffer=noise;src.loop=true;
    const big=type==='crumble'&&(data.blast||data.count>40);
    const length=wave?.60:type==='crumble'?(big?.55:.16+Math.min(.18,(data.count||0)*.01)):.26;
    band.type=type==='crumble'?'lowpass':'bandpass';band.Q.value=type==='crumble'?.7:1.6;
    if(type==='crumble'){band.frequency.setValueAtTime(data.wood?1700:big?650:1100,t);band.frequency.exponentialRampToValueAtTime(big?140:320,t+length)}
    else{band.frequency.setValueAtTime(380,t);band.frequency.exponentialRampToValueAtTime(type==='miss'?900:1500,t+length*.8)}
    if(blade){
      band.Q.value=.85;
      band.frequency.setValueAtTime(data.flaming?3150:2350,t+.13);
      band.frequency.exponentialRampToValueAtTime(460,t+length);
    }
    if(wave){
      band.type='lowpass';band.Q.value=.75;
      band.frequency.setValueAtTime(data.flaming?3400:2550,t);
      band.frequency.exponentialRampToValueAtTime(125,t+length);
    }
    const gain=(wave?.29:type==='crumble'?(big?.5:.16):blade?(data.partner ? .072 : .14):type==='miss'?.05:.07)*near;
    volume.gain.setValueAtTime(.0001,t);volume.gain.exponentialRampToValueAtTime(gain,t+(wave?.018:type==='crumble'?.008:.09));
    volume.gain.exponentialRampToValueAtTime(.0001,t+length);
    src.connect(band);band.connect(volume);volume.connect(soundBus(type==='crumble'?'ambient':'effects'));
    src.start(t);src.stop(t+length+.02);src.onended=()=>{src.disconnect();band.disconnect();volume.disconnect();};
  }
  // Arcade levels are the stops of one journey (stages.js); Training keeps the old maps.
  const journeyLevel=(kind,level,mode)=>mode==='training'||kind==='empty'||kind==='openworld'?0:level|0;
  function makeWorld(kind,level,mode='arcade') {
    if(world){ world.dispose();world=null; }
    worldKind=kind;
    world=window.ArcWorld.create(kind,scene,{stage:parliamentStage(level),level:journeyLevel(kind,level,mode),
      onPropBreak:prop=>{environmentAudio?.broken(prop);if(prop?.light>=0)atmosphere?.killLight?.(prop.light);}});
    world.setLowQuality(quality.low,quality.profile);
    atmosphere?.setWorld(world);atmosphere?.setHorror(horror);
    // 400 m of streets need a longer far plane than the 150 m interiors.
    const far=world.open?.view?.far||150;
    if(camera.far!==far){camera.far=far;camera.updateProjectionMatrix()}
    lightWorld(kind);
  }
  function makeActor(base) {
    if(hero){scene.remove(hero.root);hero.dispose();}
    const look=dressed(base);
    player.hero=base.id;player.heroBonus=base.bonus;player.sword=!!base.sword;player.swordStyle=base.style|0;player.swordArm=base.sword?window.UTWardrobe?.arm(base.id)||0:0;player.stats=heroStats(base);
    hero=window.ArcActors.create(look,false);heroLook=lookKey(look);
    hero.equip(player.sword?'sword':'pistol');
    scene.add(hero.root);carried='';heroTime=0;heroHP=100;
  }
  function setHealth(hp){
    hp=100*hp/player.maxHp;
    if(hp===heroHP)return;
    heroHP=hp;
    hero.damageLook.health(hp);
  }
  function placeAtSpawn() {
    const s=world.spawn;
    Object.assign(player,{x:s.x,y:s.y,z:s.z,currentFloorIndex:world.floorIndexAt(s.y),vy:0,yaw:s.yaw||0,vx:0,vz:0,speed:0});
    Object.assign(prior,player);
    yaw=player.yaw;pitch=-.085;cameraDistance=2.65;shoulderOffset=1.16;kick=0;lastShot=null;lastStepTime=-1;
    hurtAge=HURT_TIME;hurtSide=hurtFront=shakeSide=shakeAngle=hitCount=0;defeat=lastImpact=null;blastAge=9;blastPower=0;
    feel.reset();camera.fov=feel.fov;camera.updateProjectionMatrix();
    reticleNode.style.translate='';reticleShifted=false;
  }
  function cleanCombat(){
    voiceAttempt(stopZombieAudio);tagOwner=null;dockBossTag();
    const previous=combat;combat=null;previous?.dispose();clue?.dispose();clue=null;dossier?.dispose();dossier=null;coach?.dispose();coach=null;guide?.dispose();guide=null;ui.setTour?.('');goalClock=-.5;if(tourLight){renderer.toneMappingExposure=tourLight;tourLight=0}playRadio(0);
  }
  function resetInput(){
    pendingYaw=pendingPitch=0;
    if(!ui?.input)return;
    Object.assign(ui.input,{x:0,y:0,lookX:0,lookY:0,fire:false});
    ui.resetInput?.();
  }
  function buyHero(id){
    const hero=HEROES.find(h=>h.id===id);
    if(!hero?.price||!economy||session?.mode==='coop'||section!=='menu'&&section!=='paused')
      return {ok:false,message:'Acquisto non disponibile.'};
    if(combat?.bulletCam.active)return {ok:false,message:'Attendi la fine della Bullet Cam.'};
    if(!unlockedHeroes.has(id)){
      const receipt=economy.buyHero(id,hero.price);
      if(!receipt.ok)return receipt;
      syncHeroUnlocks();
    }
    return selectHero(id)?{ok:true,message:hero.name+' selezionato.'}:{ok:false,message:'Riapri Personaggi.'};
  }
  function selectHero(id) {
    if(session?.mode==='coop'&&section!=='menu')return false;
    if (!unlockedHeroes.has(id)) return false;
    if (selectedHeroId === id) return true;
    const inPlay=(section==='paused'||section==='playing')&&combat;
    const next=HEROES.find(h=>h.id===id);
    if(inPlay&&combat.setSword?.(!!next.sword,next.style|0)===false)return false;
    selectedHeroId = id;
    try { localStorage.setItem(HERO_SAVE, id); } catch (_) {}
    ui.setHeroes?.(heroStates());
    if(inPlay){
      const prevHP = heroHP;
      makeActor(activeHero());
      hero.damageLook.prepare();
      if (prevHP < 100) hero.damageLook.health(prevHP);
      heroHP = prevHP;
      hero.root.position.set(player.x, player.y, player.z);
      hero.root.rotation.y = player.yaw;
      const w = combat.state().weapon || 'pistol';
      hero.equip(w);
      carried = w;
      updateActor(0, player);
      sendHUD();updateLaser();
      if(section==='paused'&&!glCtx.isContextLost())drawScene();
    }
    return true;
  }
  let loadingId=0,story=null;
  async function showChapter(id,kind,level,mode){
    const coop=mode==='coop';
    const screen=window.UTStory.play({
      world:kind,look:kind==='house'||kind==='epilogue'?HEROES[0]:activeHero(),renderer,low:quality.low,
      audio,loadBinary,decode:decodeAudio,resize,coop,
      bus:audio?{voices:soundBus('voices'),ambient:soundBus('ambient'),effects:soundBus('effects')}:null,
      isPaused:()=>devicePaused||document.hidden||glCtx.isContextLost(),
      leave:()=>{if(id===loadingId)menu()},
      closing:()=>menuAudio?.menu(true,2.4)
    });
    story=screen;
    try{await screen.finished}
    finally{if(story===screen)story=null}
  }
  // netSuspended: coop-link's resume window. Both phones freeze the fixed
  // step (the host stops simulating and sending) until the link returns.
  let netSuspended=false;
  const coopLink=(window.TurnoLAN||window.UTRelay?.available())?window.UTCoop.create({
    status:(kind,data)=>ui.coopStatus(kind,data),
    suspend(on){
      on=!!on;if(netSuspended===on)return;
      netSuspended=on;acc=0;clock=0;resetInput();combat?.reset?.();hudClock=1;
    },
    async load(info){
      const retry=section==='result'&&session?.mode==='coop'&&session.level===info.level;
      if(info.continuing){
        const previous=session;
        section='interlude';resetInput();
        await ui.showInterlude();
        if(section!=='interlude'||session!==previous||!coopLink.active)return false;
      }
      return start({mode:'coop',level:info.level,info,retry});
    },
    begin(){
      if(section!=='loading'||session?.mode!=='coop'||!combat)return;
      beginPlay();
      if(devicePaused||document.hidden)coopLink.setPaused(true);
    },
    input(packet){return combat?.input?.(packet)},
    frame(packet){return combat?.frame?.(packet)},
    pause(on){
      if(session?.mode!=='coop')return;
      combat?.reset();
      if(on){
        if(section==='paused')ui.confirmPause();
        else pauseLocal();
      }
      else if(document.hidden||devicePaused)setTimeout(()=>{if(coopLink.playing)coopLink.setPaused(true)},0);
      else resumeLocal();
    },
    finish(won,stats){
      if(session?.mode!=='coop')return;
      finish(won,stats);
    },
    closed:connectionLost
  }):null;
  function connectionLost(message){
    const keepResult=section==='result'&&session?.mode==='coop';
    try{leaveSession(keepResult)}
    finally{ui.coopStatus('closed',message)}
  }
  function menu(){leaveSession(false)}
  // D4 (docs/V2_0.md §2.6): co-op Lek, once per match on each phone. The host's
  // share comes from its simulation, the guest's from its last HUD.
  function creditCoopLek(won){
    if(!session||session.mode!=='coop'||session.lekDone||!combat)return 0;
    session.lekDone=true;
    let lek=0;
    try{
      if(combat.guest){
        const s=combat.state(),open=!!session.open,w=Math.trunc(Number(s.wave)||1);
        const cleared=open?(won?(window.UTOpenWaves?.WAVES||6):Math.max(0,w-1)):0;
        lek=window.ArcCombat?.coopLek?.({earned:s.earned,waves:cleared,open,won,pairs:s.pairs})||0;
        if(lek)economy?.addPoints(lek);
      }else lek=combat.simulation?.creditCoopLek?.(!!won)||0;
    }catch(_){lek=0}
    if(lek)ui.notice?.('+'+economy.format(lek)+' guadagnati in co-op');
    return lek;
  }
  function leaveSession(keepResult){
    if(session?.mode==='coop'&&(section==='playing'||section==='paused'))creditCoopLek(false);
    // Exit locally even on a failed write from inside the simulation tick.
    loadingId++;section='menu';session=null;acc=0;netSuspended=false;markPlace(false);
    ui.setOpenWorld?.(null);
    story?.finish();story=null;
    coopLink?.leave();
    resetInput();
    if(!keepResult)ui.openMenu();
    showMenuAudio(.64);
    voiceAttempt(stopTauntAudio);voiceAttempt(stopAmbience);
    laserBeam.visible=laserDot.visible=false;
    cleanCombat();
    horror=false;atmosphere?.setHorror(false);atmosphere?.setWorld(null);
    world?.dispose();world=null;worldKind=null;preparedHero=null;
    if(heroAura){heroAura.dispose();heroAura=null;}
    if(hero){scene.remove(hero.root);hero.dispose();hero=null;}
  }
  function sendHUD(){
    if(!combat)return;
    const data=combat.state();
    // The score follows the danger around the player, at most three times a second.
    if(music?.playing&&audio.currentTime-musicTime>.35){
      musicTime=audio.currentTime;
      music.feed(window.UTMusic.danger(data,player,combat.actors()));
    }
    setHealth(data.hp);
    if(data.weapon!==carried){hero.equip(data.weapon);carried=data.weapon;}
    if(data.destination){
      const now=performance.now();
      if(routeTarget!==data.destination||now-exitPathTime>750){
        routeTarget=data.destination;
        exitPath=world.route(player,data.destination);exitPathTime=now;
      }
      const next=exitPath.find(p=>Math.hypot(p.x-player.x,p.z-player.z)>.7)||data.destination;
      data.exitBearing=shortest(yaw-Math.atan2(next.x-player.x,next.z-player.z));
      const climb=exitPath.find(p=>Math.abs(p.y-player.y)>.48);
      data.exitFloorHint=climb?(climb.y>player.y?'Sali':'Scendi'):'';
    }else if(data.bossPosition){
      const b=data.bossPosition;
      data.exitBearing=shortest(yaw-Math.atan2(b.x-player.x,b.z-player.z));
    }
    if(data.open){
      // Seal distance and the nearest-zombie arrow, relative to the lens.
      const d=data.destination,n=data.open.nearest;
      data.sealDistance=d?Math.hypot(d.x-player.x,d.z-player.z):NaN;
      data.nearestBearing=n?shortest(yaw-n.bearing):NaN;
      data.guest=!!combat.guest;
    }
    if(session.mode==='coop'&&section==='playing'){
      combat.guideRescue(data,yaw);
      menuAudio?.team(data.down,data.mateDown);
      data.netState=netSuspended||coopLink?.suspended?'lost':(combat.netAge??0)>.6?'slow':'ok';
    }
    ui.updateHUD({...data,room:world.room(player),mode:session.open&&session.mode!=='coop'?'open':session.mode});
  }
  async function start(request) {
    if(section==='loading'||section==='boot')return;
    const id=++loadingId,coop=request?.mode==='coop'&&!!request.info&&!!coopLink;
    // Mondo aperto: single ('open') or co-op when the host's hello says so.
    const openWorld=coop?request.info.mode==='open':request?.mode==='open'&&!!window.UTOpenWorld&&!!window.UTOpenWaves;
    const mode=coop?'coop':openWorld?'open':request?.mode==='arcade'?'arcade':'training';
    // The city uses the same timed loading screen as the campaign.
    const arcade=mode==='arcade'||coop||openWorld;
    // The host chooses from their co-op save. Both devices load that exact map.
    const level=openWorld?1:coop?request.info.level:arcade?clamp(Math.trunc(Number(request.level)||1),1,progress.unlocked):1;
    const kind=openWorld?'openworld':arcade?LEVELS[level-1]:WORLDS.includes(request.world)?request.world:'empty';
    const chapter=window.UTStory?.eligible(kind,level,mode,request.retry);
    const deadline=performance.now()+LEVEL_LOAD_MS;
    if(chapter)menuAudio?.menu(false,.55);
    section='loading';resetInput();
    voiceAttempt(stopTauntAudio);voiceAttempt(stopZombieAudio);voiceAttempt(stopAmbience);
    if(arcade){
      ui.showLoading(kind,level,LEVEL_LOAD_MS);
      // Let the compositor start the bar before building either sector.
      await nextFrame();await nextFrame();
      if(id!==loadingId)return;
    }
    cleanCombat();settleQuality();
    splashCursor=0;ambienceSeed=727+level*391;lastCry=-1;
    // The city's wave 6 brings the final pair: warm the level-13 lines (and the rival's).
    warmLines(openWorld?window.UTRoster.levelBosses[LEVELS.length-1]:arcade?window.UTRoster.levelBosses[level-1]:null);
    session={mode,world:kind,level,open:openWorld};exitPath=[];exitPathTime=-Infinity;routeTarget=null;
    horror=true;
    // Only a pristine world prepared under the intro may be reused.
    if(!preparedHero||worldKind!==kind||(world.journey?.level||0)!==journeyLevel(kind,level,mode)||!world.journey&&kind==='parliament'&&world.parliamentStage!==parliamentStage(level)){
      makeWorld(kind,level,mode);
    }
    placeAtSpawn();
    player.hero=activeHero().id;player.heroBonus=activeHero().bonus;player.sword=!!activeHero().sword;player.swordStyle=activeHero().style|0;player.swordArm=activeHero().sword?window.UTWardrobe?.arm(activeHero().id)||0:0;player.stats=heroStats(activeHero());
    if(preparedHero!==selectedHeroId||heroLook!==lookKey(dressed(activeHero())))makeActor(activeHero());
    preparedHero=null;
    if(arcade)await nextFrame();
    if(id!==loadingId)return;
    if(kind!=='empty')world.prepareRoutes();
    if(arcade)await nextFrame();
    if(id!==loadingId)return;
    hero.damageLook.prepare();
    const options={scene,world,player,mode,level,playZombieVoice,releaseZombieVoice,getPlayerBody:()=>hero.contactBody(),effect:cue,
      openSettings:openWorld?{low:quality.low}:undefined,
      onChange(){hudClock=1;},onFinish(won,stats){
      if(coop){coopLink.end(won,stats);return}
      stopZombieAudio();stopAmbience();
      if(won){finish(true,stats);return;}
      setHealth(0);resetInput();defeat={time:0,stats};
      player.speed=player.vx=player.vz=0;Object.assign(prior,player);sendHUD();
    }};
    if(coop){
      // 2.0: the partner wears its own wardrobe and Skanderbeg tier from the hello kit.
      const mateBase=HEROES.find(h=>h.id===request.info.mateId),mateKit=request.info.mateKit;
      const mateLook=mateBase&&Array.isArray(mateKit)?dressed(mateBase,mateKit[5],mateBase.sword?mateKit[1]:0):mateBase;
      partnerName=mateLook?.name||'Compagno';mateHeroId=mateLook?.id||'edo';
      combat=window.UTCoopGame.create({...options,...request.info,mateLook,link:coopLink});
      Object.assign(prior,player);
    }else combat=window.ArcCombat.create(options);
    ui.setOpenWorld?.(openWorld?world.open:null,openWorld?mapSource:null);
    if(arcade){
      while(!combat.prepareStage(9)){
        await nextFrame();if(id!==loadingId)return;
      }
      await nextFrame();
      if(id!==loadingId)return;
      // Compile the new pools without blocking on a full mirror and bloom pass.
      compileStage();
      warmTextures(deadline-700);
      await waitUntil(deadline);
      while(id===loadingId&&(document.hidden||devicePaused))await nextFrame();
      if(id!==loadingId)return;
      if(chapter){
        try{await showChapter(id,kind,level,mode)}
        catch(error){console.warn('Introduzione non disponibile',error)}
        while(id===loadingId&&(document.hidden||devicePaused))await nextFrame();
        if(id!==loadingId)return;
      }
      if(coop){
        // Shader compilation alone doesn't exercise the driver or upload every
        // skin. Draw behind the loading screen before confirming readiness.
        updateCamera(1,true,player,true);
        updateActor(0,player);updateAtmosphere(.016);drawScene();
        await nextFrame();await nextFrame();
        while(id===loadingId&&(document.hidden||devicePaused))await nextFrame();
        return id===loadingId;
      }
    }else combat.prepareStage();
    beginPlay();
  }
  // Tells the crash log where the player is. Empty outside a match.
  function markPlace(on=true){
    window.UTDiag?.playing(on&&session?[session.open?'mondo aperto':session.mode,'livello '+session.level,worldKind,quality.profile].join(' · '):'');
  }
  function beginPlay(){
    resetInput();section='playing';acc=0;clock=0;hudClock=1;filmWeight=filmHold=0;
    markPlace();
    // Change the mix on actual start, including the co-op readiness barrier.
    menuAudio?.menu(false,.76);menuAudio?.reset();
    ui.showGame();startAmbience();
    environmentAudio?.update(player,yaw,world.presidencyFlag);
    sendHUD();aimLayoutDirty=true;updateCamera(1,true);resolveAim();updateActor(0,player);cue('stage');
    if((session.mode==='training'||session.mode==='arcade'&&session.level===1))coach=window.UTCoach?.create({sense:coachSense,show:ui.coach})||null;
    guide=world.tasks?window.UTGuide?.create({scene,world,quiet:session.mode==='coop'}):null;
    // Say where this place is and how it follows from the previous one.
    if(world.journey){
      ui.banner?.(world.journey.enter);
      clue=window.UTStories?.create({scene,world,player,hero:activeHero().id,level:world.journey.level,tell(text,title){
        ui.banner?.(title);window.UTAccess.tell('indizio',activeHero().name,text,Math.max(4,text.length*.062));
        cue('mission',{phase:'start'});
      }})||null;
      if(session.mode!=='training'&&world.journey)dossier=window.UTDossier?.create({scene,world,player,level:world.journey.level,avoid:clue?.at,tell(entry,title){
        ui.banner?.(title);cue('mission',{phase:'start'});
        const seconds=Math.max(4,entry.text.length*.066);
        window.UTAccess.tell('archivio',window.UTDossier.KINDS[entry.kind].name,entry.text,seconds,entry.original);
        if(entry.kind==='radio')playRadio(world.journey.level);
      }})||null;
    }
  }
  function finish(won,stats) {
    if(!session||section!=='playing'&&!(section==='paused'&&session.mode==='coop'))return;
    session.won=won;section='result';resetInput();markPlace(false);
    if(session.mode==='coop')creditCoopLek(won);
    if(session.open){finishOpen(won,stats);return}
    if(won&&(session.mode==='arcade'||session.mode==='coop')) {
      const pair=session.mode==='coop',save=pair?coopProgress:progress;
      save.best[session.level]=Math.max(save.best[session.level]||0,Number(stats?.score)||0);
      save.unlocked=Math.max(save.unlocked,Math.min(LEVELS.length,session.level+1));
      if(!pair&&stats?.stars){
        stats.starLek=window.UTTeam.starLek(save.stars[session.level],stats.stars);
        if(stats.starLek)economy.addPoints(stats.starLek);
        save.stars[session.level]=Math.max(save.stars[session.level]|0,stats.stars);
      }
      if(session.level===LEVELS.length)save.completed=true;
      try{localStorage.setItem(pair?COOP_SAVE:SAVE,JSON.stringify(save));}catch(_){}
      syncHeroUnlocks(true);
      ui.setHeroes?.(heroStates());
      if(pair)ui.setCoopProgress(save.unlocked);
      else ui.setProgress(save.unlocked);
    }
    const ended=session,data={...stats,level:session.level,mode:session.mode};
    const show=()=>{ui.finish(won,data);voiceAttempt(()=>cue(won?'win':'lose'))};
    voiceAttempt(stopTauntAudio);
    if(!window.UTStory?.epilogue(session.level,session.mode,won)){
      if(session.mode==='coop'){voiceAttempt(stopZombieAudio);voiceAttempt(stopAmbience)}
      show();return;
    }
    // Il racconto si chiude prima del riepilogo: i premi sono già salvati qui sopra.
    voiceAttempt(stopZombieAudio);voiceAttempt(stopAmbience);
    showChapter(loadingId,'epilogue',session.level,session.mode).finally(()=>{
      if(session!==ended||section!=='result')return;
      menuAudio?.menu(false,.9);show();
    });
  }
  // Open world: no campaign progress, only turno.openworld (docs §6). The host
  // (or the solo player) saved it inside combat; the guest saves its own copy.
  function finishOpen(won,stats){
    const coop=session.mode==='coop';
    const r=stats?.result||stats||{};
    const wave=Math.trunc(Number(r.wave)||1),kills=Math.trunc(Number(r.kills)||0),seconds=Math.round(Number(r.seconds)||0);
    const record=coop&&combat?.guest?window.ArcCombat.saveOpenRecord?.(!!won,wave,kills,seconds)||null:
      stats?.record||window.ArcCombat.openRecord?.()||null;
    ui.finish(won,{mode:'open',coop,level:1,wave,kills,seconds,score:Number(stats?.score)||0,record});
    if(coop){voiceAttempt(stopZombieAudio);voiceAttempt(stopAmbience)}
    voiceAttempt(stopTauntAudio);voiceAttempt(()=>cue(won?'win':'lose'));
  }
  async function nextLevel(){
    if(section!=='result'||!session?.won||session.mode!=='arcade'||session.level>=LEVELS.length)return;
    const previous=session;
    section='interlude';resetInput();
    await ui.showInterlude();
    if(section==='interlude'&&session===previous)await start({mode:'arcade',level:previous.level+1});
  }
  function pause(){
    if(section!=='playing')return;
    if(session?.mode!=='coop')return pauseLocal();
    if(!coopLink.playing)return connectionLost('Stanza non più attiva.');
    // A guest can always leave, even before the host acknowledges the pause.
    // The host may also end the round while that request is in flight.
    if(coopLink.setPaused(true)&&section==='playing')pauseLocal(!coopLink.paused);
  }
  function resume(){
    if(section!=='paused')return;
    if(session?.mode!=='coop')return resumeLocal();
    if(!coopLink.playing)return connectionLost('Stanza non più attiva.');
    if(coopLink.paused)coopLink.setPaused(false);
  }
  function pauseLocal(pending=false){
    if(section!=='playing')return;
    section='paused';resetInput();acc=0;ui.openPause(pending);markPlace(false);
    voiceAttempt(()=>stopTauntAudio(true));voiceAttempt(stopZombieAudio);voiceAttempt(()=>stopAmbience(true));
  }
  function resumeLocal(){if(section!=='paused')return;devicePaused=false;resetInput();section='playing';clock=0;acc=0;ui.showGame();markPlace();startAmbience();playTauntCue();}
  function background(){
    story?.pause();pause();devicePaused=true;clock=0;acc=0;
    window.UTAccess.stopPreview();menuAudio?.menu(false,.05);environmentAudio?.stop();
  }
  function foreground(){
    devicePaused=false;clock=0;acc=0;showMenuAudio(.36);story?.resume();
    // Back from the background in co-op: the shared pause is still on; refresh
    // the panel so Riprendi is available once both phones have confirmed it.
    if(session?.mode==='coop'&&section==='paused'&&coopLink?.paused)ui.confirmPause?.();
  }
  function back(){
    if(story){story.finish();return true}
    if(ui.back?.())return true;
    if(section==='playing'){pause();return true;}
    if(section==='paused'){resume();return true;}
    if(section==='result'){menu();return true;}
    return false;
  }
  function scaleLimit(w,h){
    return graphics.limit(quality.profile,w,h,window.devicePixelRatio)*graphics.heatScale(heat);
  }
  function applyQuality(mode){
    quality.mode=graphics.preference(mode);
    const profile=quality.mode==='auto'?autoQuality:quality.mode;
    if(quality.profile===profile)return;
    const low=profile==='low',high=profile==='high';
    Object.assign(quality,{profile,low,medium:profile==='medium',high});
    renderer.shadowMap.enabled=high;
    sun.castShadow=!horror&&high;
    atmosphere?.setLowQuality(low,profile);
    world?.setLowQuality(low,profile);
    combat?.refreshBodies();
    if(!high){
      // Drop the big targets on the switch. Three allocates them again on first use in High.
      reflectionUniforms.uHasReflection.value=0;
      reflectionUniforms.uReflectionMap.value=reflectionDummyTex;
      reflectionRT.dispose();bloomPass?.setSize(16,16);
      if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
    }
    frameStat={age:0,sum:0,count:0,slow:0};
    renderScale=scaleLimit(canvas.clientWidth||innerWidth,canvas.clientHeight||innerHeight);
    resize(true);
    // Refresh the frozen backdrop while still paused. Never advance the simulation here.
    if(section==='paused'&&combat&&!renderer.getContext().isContextLost())drawScene();
  }
  function resize(force=false){
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
    if(!force&&w===viewWidth&&h===viewHeight)return;
    if(!quality.high&&(viewWidth!==w||viewHeight!==h))renderScale=scaleLimit(w,h);
    tagBoundsDirty=true;
    viewWidth=w;viewHeight=h;aimLayoutDirty=true;renderer.setPixelRatio(renderScale);
    renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();
    layoutFlag(w,h);
    if(quality.high)bloomPass?.setSize(Math.max(1,Math.round(w*renderScale)),Math.max(1,Math.round(h*renderScale)));
  }
  function readHeat(dt){
    if((heatClock-=dt)>0)return;
    heatClock=5;
    let now=0;
    try{now=Math.max(0,Number(window.TurnoHeat?.level?.())||0)}catch(_){}
    if(now!==heat){heat=now;window.UTDiag?.setHeat?.(heat);const max=scaleLimit(viewWidth,viewHeight);if(heat<2||renderScale>max){renderScale=max;resize(true)}}
  }
  function adaptive(dt){
    if(section!=='playing'||dt<=0||dt>.85)return;
    readHeat(dt);
    frameStat.age+=dt;frameStat.sum+=dt;frameStat.count++;if(dt>.024)frameStat.slow++;
    if(frameStat.age<graphics.profiles[quality.profile].window)return;
    const ms=frameStat.sum*1000/frameStat.count,max=scaleLimit(viewWidth,viewHeight);
    const next=graphics.adapt(quality.profile,ms,renderScale,max);
    if(quality.mode==='auto')nextQuality=headroom.feed(quality.profile,frameStat.age,ms,frameStat.slow/frameStat.count,renderScale>=max-.02&&heat<2,renderScale<=Math.min(graphics.profiles[quality.profile].min,max)+.02&&heat<2)||nextQuality;
    if(Math.abs(next-renderScale)>.015){renderScale=next;resize(true);}
    frameStat={age:0,sum:0,count:0,slow:0};
  }
  // Textures, shadows and mirrors change size only behind the loading screen.
  function settleQuality(){
    if(!nextQuality||quality.mode!=='auto')return;
    const lower=graphics.ORDER.indexOf(nextQuality)<graphics.ORDER.indexOf(autoQuality);
    graphics.memory.write(nextQuality,lower?autoQuality:'');
    autoQuality=nextQuality;nextQuality='';applyQuality('auto');ui.setAutoQuality?.(autoQuality);
  }
  function processLook(dt){
    // Aiming down the lens turns more slowly, in step with the narrower view.
    const fine=feelState.aiming?.62:1;
    pendingYaw-=(ui.input.lookX||0)*.0042*sensitivity*fine;
    pendingPitch=clamp(pendingPitch-(ui.input.lookY||0)*.0037*sensitivity*fine,-.78-pitch,.66-pitch);
    ui.input.lookX=0;ui.input.lookY=0;
    // Ordinary drags arrive in full. If Android batches a very fast swipe,
    // carry the excess to subsequent frames instead of teleporting the orbit.
    const interval=clamp(dt,0,1/30);
    const yawStep=clamp(pendingYaw,-11*interval,11*interval);
    const pitchStep=clamp(pendingPitch,-7.2*interval,7.2*interval);
    yaw=shortest(yaw+yawStep);pitch+=pitchStep;
    pendingYaw-=yawStep;pendingPitch-=pitchStep;
  }
  function onLift(){
    const lift=world?.lift;
    return session?.mode==='coop'?(combat?.guest?lift?.partnerRiding:lift?.hostRiding):lift?.riding;
  }
  function tick(dt) {
    hurtAge=Math.min(HURT_TIME,hurtAge+dt);blastAge=Math.min(9,blastAge+dt);
    if(defeat){
      combat.update(dt);
      defeat.time+=dt;
      if(defeat.time>=.52){const stats=defeat.stats;defeat=null;finish(false,stats);}
      return;
    }
    const cinematic=combat.bulletCam.active;
    const input=ui.input;Object.assign(prior,{x:player.x,y:player.y,z:player.z,yaw:player.yaw});
    if(combat.guest){
      combat.guestStep(dt,input,yaw,pitch,impact);
      if(section!=='playing')return;
      const lift=world.lift;
      if(lift?.partnerRiding)camera.position.y+=player.y-prior.y;
      if(lift&&lift.signal!==lift.playedSignal){lift.playedSignal=lift.signal;cue('lift')}
      kick*=Math.exp(-dt*12.5);
      hudClock+=dt;if(hudClock>=.09){hudClock=0;sendHUD()}
      return;
    }
    const {vx,vz,rolling,rollYaw}=combat.movePlayer(dt,input,yaw);
    if(session.mode==='coop'){
      world.update(dt,[player,combat.partner,...combat.actors()]);
      combat.hostStep(dt,yaw,pitch);
    }else world.update(dt,[player,...combat.actors()]);
    const lift=world.lift;
    const riding=lift&&(session.mode==='coop'?lift.hostRiding:lift.riding);
    if(riding&&!cinematic)camera.position.y+=lift.deltaY;
    if(lift&&lift.signal!==lift.playedSignal){lift.playedSignal=lift.signal;cue('lift')}
    const next=riding?player:world.move(player,vx*dt,vz*dt,.28,true);
    player.vx=(next.x-player.x)/dt;player.vz=(next.z-player.z)/dt;
    player.speed=Math.hypot(player.vx,player.vz);
    if(rolling)player.vx=player.vz=0;
    player.x=next.x;player.z=next.z;
    if(riding){
      player.y=lift.surface.y1;player.vy=0;
    }else if(player.vy<0||next.y>=.5){
      const groundY=world.support(player.x,player.z,next.y);
      if(Number.isFinite(groundY)&&(player.vy<0||next.y>groundY+.32)){
        player.vy-=18*dt;
        const ny=next.y+player.vy*dt;
        if(ny<=groundY){player.y=groundY;player.vy=0;world.recoverLanding(player);footstep(.55)}
        else player.y=ny;
      }else{player.y=next.y;player.vy=0}
    }else{
      player.y=next.y;player.vy=0;
    }
    player.currentFloorIndex=world.floorIndexAt(player.y);
    // Strafe with the feet while the eyes and hands track the lens. During a
    // sudden camera turn, let the hips catch up before the spine overtwists.
    const sideways=player.vx*Math.cos(yaw)-player.vz*Math.sin(yaw);
    // Il mirino sta a destra della spalla: su un muro vicino la mira gira molto. Da fermi si volta
    // tutta la persona, piedi compresi, e la schiena resta dritta.
    const beside=player.sword||cinematic?0:clamp(shortest(Math.atan2(impact.x-player.x,impact.z-player.z)-yaw),-.75,.75);
    asideYaw+=(beside*.85*(1-.6*Math.min(1,player.speed/1.6))-asideYaw)*(1-Math.exp(-dt*7));
    const bias=asideYaw+(player.sword?.60:.42)*clamp(sideways/Math.max(1.0,player.speed),-1,1);
    const oldOffset=clamp(shortest(player.yaw-yaw),-1.08,1.08);
    const turn=(bias-oldOffset)*(1-Math.exp(-dt*12));
    player.yaw=rolling?rollYaw:shortest(yaw+oldOffset+clamp(turn,-dt*6.8,dt*6.8));
    hero.root.position.set(player.x,player.y,player.z);
    hero.root.rotation.y=player.yaw;
    kick*=Math.exp(-dt*12.5);
    const attack=input.fire||(player.sword&&input.swordTap);
    input.swordTap=false;
    if(!cinematic&&!rolling&&attack&&combat.canFire()){
      if(player.sword){
        shotDirection.set(Math.sin(yaw),0,Math.cos(yaw));
        combat.fire(player,shotDirection);
      }else{
        updateCamera(0,false,player);resolveAim();
        hero.pointAt(impact);
        if(hero.getMuzzleWorld(shotFrom,shotDirection))combat.fire(shotFrom,shotDirection);
      }
      if(combat.bulletCam.active)return;
    }
    combat.update(dt);
    clue?.update(dt);dossier?.update(dt);coach?.update(dt);
    if(section!=='playing')return;
    hudClock+=dt;
    if(hudClock>=.09){hudClock=0;sendHUD();}
  }
  // What is under the feet, level by level (stages.js).
  const GROUND=[,'stone','wood','grass','stone','metal','metal','stone','tile','tile','asphalt','tile','stone','carpet'];
  // Heel, sole and toe on six floors: thud (Hz, gain), body and scuff of the
  // sole (Hz, Q, gain, seconds) and the ring of what lies under it.
  const SOLES={
    stone:{thud:92,low:.20,sole:[1150,.9,.115,.060],toe:[2300,1.1,.045,.045],ring:null},
    asphalt:{thud:84,low:.19,sole:[820,.7,.120,.070],toe:[2900,.8,.060,.070],ring:null},
    tile:{thud:118,low:.17,sole:[1900,1.5,.120,.042],toe:[3400,1.8,.050,.032],ring:[640,.018,.07]},
    wood:{thud:104,low:.24,sole:[620,1.6,.130,.075],toe:[1500,1.4,.050,.050],ring:[196,.050,.12]},
    metal:{thud:98,low:.20,sole:[1500,2.2,.110,.060],toe:[3100,2.4,.050,.050],ring:[412,.042,.26]},
    grass:{thud:70,low:.13,sole:[2600,.5,.090,.120],toe:[4200,.5,.070,.110],ring:null},
    carpet:{thud:78,low:.19,sole:[480,.7,.080,.070],toe:[900,.7,.025,.060],ring:null}
  };
  let stepSide=1;
  function groundName(){
    if(world?.open)return world.open.indoor?.(player)?'wood':'asphalt';
    return GROUND[world?.journey?.level||0]||({ship:'metal',house:'wood',office:'tile',parliament:'tile'})[worldKind]||'stone';
  }
  function footstep(land=0){
    if(!audio||audio.state!=='running'||!noise)return;
    const s=SOLES[groundName()],t=audio.currentTime,run=clamp((player.speed-1.4)/3.4,0,1),r=Math.random();
    const heavy=player.sword?1.16:1,power=(.62+.55*run+land)*heavy*(.88+.24*r),out=audio.createGain(),pan=audio.createStereoPanner?.();
    stepSide=-stepSide;out.gain.value=power;
    if(pan){pan.pan.value=.10*stepSide;out.connect(pan);pan.connect(soundBus('effects'))}else out.connect(soundBus('effects'));
    const drum=audio.createOscillator(),body=audio.createGain(),f0=s.thud*(.93+.14*r)/Math.sqrt(heavy);
    drum.frequency.setValueAtTime(f0*1.5,t);drum.frequency.exponentialRampToValueAtTime(f0*.55,t+.075);
    body.gain.setValueAtTime(.0001,t);body.gain.exponentialRampToValueAtTime(s.low,t+.005);body.gain.exponentialRampToValueAtTime(.0001,t+.10);
    drum.connect(body);body.connect(out);drum.start(t);drum.stop(t+.11);
    const brush=(at,[hz,q,gain,d])=>{
      const src=audio.createBufferSource(),band=audio.createBiquadFilter(),g=audio.createGain(),u=.85+.3*Math.random();
      src.buffer=noise;src.loop=true;src.playbackRate.value=.8+.4*Math.random();band.type='bandpass';band.Q.value=q;band.frequency.value=hz*u;
      g.gain.setValueAtTime(.0001,t+at);g.gain.exponentialRampToValueAtTime(gain,t+at+d*.12);g.gain.exponentialRampToValueAtTime(.0001,t+at+d);
      src.connect(band);band.connect(g);g.connect(out);src.start(t+at,Math.random()*.1);src.stop(t+at+d+.02);return src;
    };
    brush(0,s.sole);
    // Walking rolls onto the toe; at a run the whole sole lands together.
    const last=brush(run>.6?.022:.085-.03*run,s.toe);
    if(s.ring){
      const bell=audio.createOscillator(),g=audio.createGain(),[hz,gain,d]=s.ring;
      bell.type='triangle';bell.frequency.value=hz*(.9+.2*Math.random());
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+d);
      bell.connect(g);g.connect(out);bell.start(t);bell.stop(t+d+.01);
    }
    last.onended=()=>setTimeout(()=>{out.disconnect();pan?.disconnect()},220);
  }
  // The line hums, crackles and drops; later the relay closes with a clack.
  function blackoutCue(name){
    if(!audio||audio.state!=='running'||!noise)return;
    const t=audio.currentTime,out=audio.createGain();out.connect(soundBus('effects'));
    const tone=(type,from,to,at,d,gain,hold=0)=>{
      const o=audio.createOscillator(),f=audio.createBiquadFilter(),g=audio.createGain();
      o.type=type;o.frequency.setValueAtTime(from,t+at);if(hold)o.frequency.setValueAtTime(from,t+at+hold);o.frequency.exponentialRampToValueAtTime(to,t+at+d);
      f.type='lowpass';f.frequency.value=2600;g.gain.setValueAtTime(.0001,t+at);g.gain.exponentialRampToValueAtTime(gain,t+at+.02);
      if(hold)g.gain.setValueAtTime(gain,t+at+hold);g.gain.exponentialRampToValueAtTime(.0001,t+at+d);
      o.connect(f);f.connect(g);g.connect(out);o.start(t+at);o.stop(t+at+d+.02);return o;
    };
    const crack=(at,hz,d,gain)=>{
      const s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();
      s.buffer=noise;s.loop=true;f.type='highpass';f.frequency.value=hz;g.gain.setValueAtTime(gain,t+at);g.gain.exponentialRampToValueAtTime(.0001,t+at+d);
      s.connect(f);f.connect(g);g.connect(out);s.start(t+at,Math.random()*.1);s.stop(t+at+d+.01);
    };
    let last;
    if(name==='buzz'){
      tone('sawtooth',100,98,0,.64,.10,.5);last=tone('square',200,196,.02,.62,.045,.5);
      for(let i=0;i<9;i++)crack(.03+i*.062+Math.random()*.03,2600+Math.random()*2500,.03+Math.random()*.03,.10+.09*Math.random());
    }else if(name==='dead'){
      crack(0,900,.09,.34);tone('sawtooth',98,24,0,.85,.12);last=tone('sine',64,30,0,1.2,.20);
    }else{
      crack(0,1400,.035,.30);crack(.11,1900,.025,.16);tone('sine',150,70,0,.14,.20);last=tone('sawtooth',62,100,.10,.9,.055,.0);
    }
    last.onended=()=>setTimeout(()=>out.disconnect(),700);
  }
  function footfall(){
    if(player.speed>.12&&heroTime-lastStepTime>.08){
      lastStepTime=heroTime;
      if(world.waterAt?.(player.x,player.z,player.y)!=null){world.splash(player.x,player.z,Math.min(1.25,.6+player.speed*.16));cue('wade')}
      else footstep();
    }
  }
  function updateLaser(){
    const on=!player.sword&&section==='playing'&&session?.mode!=='coop'&&!!combat&&!combat.motion.rolling&&!combat.bulletCam.active&&!defeat&&!!economy?.has('laser');
    if(!on||!hero.getMuzzleWorld(laserFrom,laserDir)){
      if(laserBeam.visible)laserBeam.visible=laserDot.visible=false;return;
    }
    // From the muzzle to the aimed point (enemy, wall or the far end of the range).
    laserSpan.subVectors(impact,laserFrom);const len=laserSpan.length();
    if(len<.05||laserSpan.dot(laserDir)<=0){laserBeam.visible=laserDot.visible=false;return;}
    laserSpan.multiplyScalar(1/len);
    laserBeam.position.copy(laserFrom).addScaledVector(laserSpan,len*.5);
    laserBeam.quaternion.setFromUnitVectors(laserUp,laserSpan);laserBeam.scale.set(1,len,1);
    laserDot.position.copy(impact);laserBeam.visible=laserDot.visible=true;
  }
  function updateAtmosphere(dt){
    if(!horror)return;
    if(hemiBase>=0){hemisphere.intensity=hemiBase;hemiBase=-1}
    if(world&&world.open){
      // 2.0: inside an enterable house the city blends toward «coperto».
      const blend=1-Math.exp(-dt*3.2),inside=!!world.open.indoor?.(player);
      scene.fog.density+=((inside?NIGHT.density.house:fogDensity('openworld'))-scene.fog.density)*blend;
      hemisphere.intensity+=((inside?NIGHT.hemi:1.44)-hemisphere.intensity)*blend;
    }else if(world&&world.kind!=='empty'){
      const covered=world.hasCeiling(player),blend=1-Math.exp(-dt*3.2);
      const density=covered?coveredFog(world.kind):world.journey?.air||(world.kind==='ship'?.025:.039);
      scene.fog.density+=(density-scene.fog.density)*blend;
      hemisphere.intensity+=((skyOf(world)||(covered?(world.kind==='parliament'?1.12:NIGHT.hemi):1.44))-hemisphere.intensity)*blend;
    }
    if(blackout&&section==='playing'){
      const covered=session?.mode!=='training'&&player.hp>0&&!combat?.bulletCam.active&&atmosphere?.stats.sites>0&&
        (world?.open?!!world.open.indoor?.(player):!!world?.hasCeiling?.(player));
      setDarkness(blackout.step(dt,covered));
      if(darkness>0){hemiBase=hemisphere.intensity;hemisphere.intensity*=1-darkness}
    }
    if(!atmosphere)return;
    const armed=section==="playing"&&player.hp>0&&!!combat&&!combat.motion.rolling&&
      (player.sword?hero.getTorchWorld?.(flashFrom,flashDir):hero.getMuzzleWorld(flashFrom,flashDir));
    atmosphere.update(Math.min(dt,.1),player,armed?flashFrom:null,armed?impact:null);
  }
  function updateActor(dt,pose) {
    heroTime+=dt;
    const fraction=hurtAge/HURT_TIME;
    const hurtWave=fraction<1?Math.cos(6.7*fraction)*(1-fraction)**2:0;
    const down=session?.mode==='coop'&&player.hp<=0;
    const canAim=!down&&section==='playing'&&!combat?.motion.rolling;
    const slashProgress=down?-1:combat?.slashProgress??-1;
    handWork=section==='playing'?hands?.step(dt,world,player,!canAim||slashProgress>=0||!!ui.input.fire||player.speed>.9)||null:null;
    if(handWork?.sound)cue(handWork.sound);
    const facing=slashProgress>=0?combat.slashYaw:handWork?yaw+shortest(handWork.yaw-yaw)*handWork.weight:yaw;
    // Samurai moves: Iaido charge (-1 idle) and the Twin Power aura on the blade.
    // 2.0: Skanderbeg's fury and the power-up aura (shield bubble, ring) in the city.
    const mask=down?0:combat?.powerMask|0;
    if(mask&&!heroAura&&session?.open)heroAura=window.UTCoopGame?.createAura?.(scene,'Potenziamenti del giocatore')||null;
    heroAura?.update(dt,pose.x,pose.y,pose.z,mask);
    // The Kevlar vest bought in the armoury is worn until it is used up.
    hero.setVest?.((combat?.armor||0)>0);
    hero.update(dt,{slash:combat?.slash??3,slashProgress,flaming:!down&&!!combat?.flaming,fury:!down&&!!combat?.fury,
      charge:down?-1:combat?.swordCharge??-1,power:down?0:combat?.swordAura||0,
      rollProgress:combat?.motion.rollProgress||0,rollYaw:combat?.motion.rollYaw,
      reloadProgress:combat?.reloadProgress??-1,x:pose.x,y:pose.y,z:pose.z,yaw:slashProgress>=0||handWork?facing:pose.yaw,work:handWork,vx:player.vx,vz:player.vz,speed:player.speed,
      moving:player.speed>.035,footHeight:floorSample,aiming:canAim&&!player.sword,
      aimYaw:facing,aimPitch:pitch,aimTarget:canAim&&!player.sword&&!handWork?impact:null,
      cameraPos:section==='playing'?camera.position:null,
      onFootfall:canAim?footfall:null,firing:kick,dead:down?1:0,attacking:0,
      hurtWave,hurtSide,hurtFront,time:heroTime});
  }
  let lensRise=0;
  const lensContact={x:0,y:0,z:0,depth:0};
  const lensPrevious=new T.Vector3();
  // Pick the shot for what the hero is doing and let the lens drift there.
  function updateLens(dt){
    const cutting=player.sword&&(combat.slashProgress??-1)>=0&&combat.slashProgress<.78,moves=window.UTSwordMoves?.moves;
    feelState.cutting=cutting;feelState.wide=cutting&&!!moves?.[combat.slash]?.spin;
    feelState.aiming=!!ui.input.aim&&!player.sword&&!combat.motion.rolling;
    feelState.firing=!player.sword&&(ui.input.fire||kick>.2);feelState.running=!!combat.motion.sprinting&&player.speed>2;
    feel.step(dt,feelState);
    if(Math.abs(camera.fov-feel.fov)>.01){camera.fov=feel.fov;camera.updateProjectionMatrix()}
  }
  function updateCamera(dt,snap=false,pose=player,preparing=false) {
    if((section!=='playing'&&!preparing)||defeat||combat?.bulletCam.active)return;
    const sn=Math.sin(yaw),cs=Math.cos(yaw),cp=Math.cos(pitch);
    forward.set(sn*cp,Math.sin(pitch),cs*cp);
    // A fire tick only refreshes aim. Integrate the camera once per rendered frame.
    if(dt>0||snap){
      const seconds=Math.min(.09,dt),aspect=camera.aspect,riding=onLift(),falling=player.vy<0;
      const scale=activeHero().scaleY||1;
      pivot.set(pose.x,pose.y+1.31*(.3+.7*scale),pose.z);
      const reach=(aspect<1?3.1:2.78)*(riding?1:feel.reach);
      const halfHeight=camera.near*Math.tan(camera.fov*Math.PI/360);
      const radius=Math.max(.105,Math.hypot(camera.near,halfHeight,aspect*halfHeight)+.017);
      // The Samurai stands further aside: his cuts happen right in front of him.
      const side=riding?.36:falling?0:(player.swordStyle===1&&player.sword?1.42:1.16)*clamp(aspect/1.5,.65,1);
      shoulderOffset=snap||riding||falling?side:shoulderOffset+(side-shoulderOffset)*(1-Math.exp(-seconds*11));
      arm.copy(forward).multiplyScalar(-reach);
      arm.x-=cs*shoulderOffset;arm.y+=.095;arm.z+=sn*shoulderOffset;
      const boomLength=riding?1.30:arm.length();
      arm.normalize();
      // A late door swing, a floor edge or projecting trim can start the lens
      // sweep inside a collider. Resolve only that overlap, never move the player.
      camGoal.copy(pivot).addScaledVector(arm,boomLength);
      let clear=world.cameraCast(pivot,camGoal,radius,lensContact);
      for(let i=0;i<3&&clear===0&&lensContact.depth>0;i++){
        pivot.addScaledVector(lensContact,lensContact.depth+.002);
        camGoal.copy(pivot).addScaledVector(arm,boomLength);
        clear=world.cameraCast(pivot,camGoal,radius,lensContact);
      }
      // Retract on contact, ease out when the obstacle clears. Never enforce a
      // minimum distance or reset behind a wall after several blocked frames.
      const limit=clear===1?boomLength:Math.max(0,clear*boomLength-.012);
      cameraDistance=snap||riding?limit:Math.min(limit,cameraDistance+seconds*2.7);
      lensPrevious.copy(camera.position);
      camera.position.copy(pivot).addScaledVector(arm,cameraDistance);
      // The unraised boom drives compression, so the extra height cannot toggle
      // its own collision state. Keep the crosshair above the player's crown.
      const tight=1-T.MathUtils.smoothstep(cameraDistance,.60,1.63);
      const rise=tight*(.567*scale+.272*Math.max(0,-forward.y/cp));
      lensRise=snap?rise:Math.max(rise,lensRise-seconds*1.65);
      if(lensRise>.0001){
        const shift=shoulderOffset*cameraDistance/(riding?1.30:boomLength)*tight;
        camGoal.copy(camera.position);camGoal.y+=lensRise;
        camGoal.x+=cs*shift;camGoal.z-=sn*shift;
        const t=world.cameraCast(pivot,camGoal,radius);
        camera.position.lerpVectors(pivot,camGoal,t<1?Math.max(0,t-.004):1);
      }
      // Crossing the edge of a pillar can shorten the boom by several
      // metres in one frame. Slide towards the new position only while the
      // entire view is clear. Moving geometry always takes precedence.
      if(!snap&&!falling&&!riding){
        const travel=camera.position.distanceTo(lensPrevious),step=seconds*10.8;
        if(travel>step&&travel<4){
          camGoal.lerpVectors(lensPrevious,camera.position,step/travel);
          if(world.cameraCast(pivot,camGoal,radius)===1)camera.position.copy(camGoal);
          else{
            // The straight interpolation would cut through a corner. Retract
            // along the last sight line until there is room to turn around it.
            const d=lensPrevious.distanceTo(pivot);
            camGoal.lerpVectors(lensPrevious,pivot,d>step?step/d:1);
            if(world.cameraCast(pivot,camGoal,radius)===1)camera.position.copy(camGoal);
          }
        }
      }
      if(hero)hero.root.visible=true;
    }
    focus.copy(camera.position).addScaledVector(forward,10);
    camera.lookAt(focus);camera.updateMatrixWorld();Object.assign(gameplayCam,{x:camera.position.x,y:camera.position.y,z:camera.position.z});
  }
  // The shoulder spring stays in its own coordinate frame. The close-up
  // camera never feeds back into aiming, collision recovery or the next shot.
  const shoulderPos=new T.Vector3(),shoulderRot=new T.Quaternion();
  const cineSide=new T.Vector3(),cineUp=new T.Vector3(0,1,0),cineFocus=new T.Vector3();
  const cineGoal=new T.Vector3(),cineAnchor=new T.Vector3(),cineOffset=new T.Vector3();
  function startBulletCamera(c){
    shoulderPos.copy(camera.position);shoulderRot.copy(camera.quaternion);
    if(c.direction.lengthSq()<1e-8)camera.getWorldDirection(c.direction);
    cineSide.crossVectors(c.direction,cineUp);
    if(cineSide.lengthSq()<1e-6)cineSide.set(1,0,0);
    cineSide.normalize();
    if(cineOffset.subVectors(shoulderPos,c.start).dot(cineSide)<0)cineSide.negate();
    // Choose the clearer side once to avoid flipping around door frames.
    let left=0,right=0;
    for(let i=1;i<=4;i++){
      cineAnchor.lerpVectors(c.start,c.end,i*.2);
      cineGoal.copy(cineAnchor).addScaledVector(cineSide,.56);
      left+=world.cameraCast(cineAnchor,cineGoal,.07);
      cineGoal.copy(cineAnchor).addScaledVector(cineSide,-.56);
      right+=world.cameraCast(cineAnchor,cineGoal,.07);
    }
    if(right>left+.25)cineSide.negate();
    impact.copy(c.end);laserBeam.visible=laserDot.visible=false;
  }
  function restoreShoulder(){
    camera.position.copy(shoulderPos);camera.quaternion.copy(shoulderRot);
    camera.updateMatrixWorld();hero.root.visible=true;
  }
  // Slow motion of a delayed cut: ease round to the flank, where the blade,
  // the body and the gap between them can be seen, then back to the shoulder.
  let filmWeight=0,filmSide=1,filmHold=0,filmTop=1;
  function filmGoal(at,sign){
    cineGoal.set(at.x-player.x,0,at.z-player.z);
    if(cineGoal.lengthSq()<.04)cineGoal.set(Math.sin(yaw),0,Math.cos(yaw));
    cineGoal.normalize();cineSide.set(-cineGoal.z*sign,0,cineGoal.x*sign);
    cineAnchor.set((at.x+player.x)*.5,(at.y+player.y)*.5+1.12,(at.z+player.z)*.5);
    cineGoal.multiplyScalar(-1.15).addScaledVector(cineSide,2.55).add(cineAnchor);cineGoal.y+=.18;
    return world.cameraCast(cineAnchor,cineGoal,.12);
  }
  function followFilm(on,dt){
    if(on&&!filmWeight)filmSide=filmGoal(combat.slow.at,1)>=.7||filmGoal(combat.slow.at,-1)<.7?1:-1;
    filmWeight=on?Math.min(filmWeight+dt/.38,Math.max(filmTop,filmWeight-dt/.45)):Math.max(0,filmWeight-dt/.45);
    if(!filmWeight)return;
    shoulderPos.copy(camera.position);shoulderRot.copy(camera.quaternion);
    const clear=filmGoal(combat.slow.at,filmSide),w=filmWeight*filmWeight*(3-2*filmWeight);
    if(clear<.4)return;
    camera.position.lerpVectors(cineAnchor,cineGoal,clear<1?clear-.02:1);cineAnchor.y-=.10;camera.lookAt(cineAnchor);
    camera.position.lerp(shoulderPos,1-w);camera.quaternion.slerp(shoulderRot,1-w);camera.updateMatrixWorld();
  }
  function followBullet(c){
    shoulderPos.copy(camera.position);shoulderRot.copy(camera.quaternion);
    const close=T.MathUtils.smoothstep(c.flight,.80,1);
    const enter=T.MathUtils.smoothstep(c.elapsed,0,.15);
    const weight=enter*(1-c.back);
    // Track at a constant lateral and trailing offset during linear flight.
    // Ease back slightly before contact to keep the reaction in the frame.
    cineGoal.copy(c.position).addScaledVector(c.direction,-.51-.59*close).addScaledVector(cineSide,.48+.12*close);
    cineGoal.y+=.13+.06*close;
    cineFocus.copy(c.position).addScaledVector(c.direction,.13*(1-close));
    cineFocus.y-=.08*close;
    cineAnchor.copy(c.position).addScaledVector(c.direction,-.085);
    const clear=world.cameraCast(cineAnchor,cineGoal,.065);
    camera.position.lerpVectors(cineAnchor,cineGoal,Math.max(.12,clear-.006));
    camera.lookAt(cineFocus);
    camera.position.lerp(shoulderPos,1-weight);
    camera.quaternion.slerp(shoulderRot,1-weight);
    camera.updateMatrixWorld();
    hero.root.visible=weight<.77;
    gameplayCam.x=camera.position.x;gameplayCam.y=camera.position.y;gameplayCam.z=camera.position.z;
  }
  function resolveAim(){
    if(player.sword){
      // The torch follows the camera. The swing uses its own body-space curve.
      const cp=Math.cos(pitch);
      impact.set(player.x+Math.sin(yaw)*cp*10,player.y+1.4+Math.sin(pitch)*10,player.z+Math.cos(yaw)*cp*10);
      return;
    }
    // Use the physical position of the crosshair, including asymmetric safe insets.
    if(aimLayoutDirty){
      const mark=reticleNode.parentElement.getBoundingClientRect(), surface=canvas.getBoundingClientRect();
      screenAim.set((mark.left+mark.width/2-surface.left)*2/surface.width-1,
        1-(mark.top+mark.height/2-surface.top)*2/surface.height);
      aimLayoutDirty=false;
    }
    aimRay.setFromCamera(screenAim,camera);
    const ray=aimRay.ray;
    const wall=world.rayDistance(ray.origin,ray.direction,45);
    const entity=combat.aimDistance(ray.origin,ray.direction,wall);
    // The controller's stick turns more slowly across a body, so the sight can rest on it.
    if(window.UTPad)window.UTPad.friction=entity==null?1:.6;
    // A wall between lens and elbow must not twist the wrists backwards.
    // Combat still clips the shot against the obstacle beside the player.
    const shoulderDepth=forward.set(player.x,player.y+1.38*(.3+.7*(activeHero().scaleY||1)),player.z).sub(ray.origin).dot(ray.direction);
    ray.at(Math.max(shoulderDepth+.49,entity??wall),impact);
  }
  function renderFloorReflection(){
    if(!world){reflectionUniforms.uHasReflection.value=0;return;}
    const storeyH=world.storeyHeight||3.6;
    const maxStorey=Math.max(0,(world.storeys||1)-1);
    const floorIdx=clamp(Math.floor((player.y+.06)/storeyH),0,maxStorey);
    const activeFloorY=floorIdx*storeyH;
    reflectionUniforms.uActiveFloorY.value=activeFloorY;
    reflectionUniforms.uWetTime.value=wetTime;
    if(camera.position.y<=activeFloorY+.05){
      reflectionUniforms.uHasReflection.value=0;
      return;
    }
    mirrorPos.copy(camera.position);
    mirrorPos.y=2*activeFloorY-mirrorPos.y;
    mirrorForward.set(0,0,-1).applyQuaternion(camera.quaternion);
    mirrorTarget.copy(camera.position).add(mirrorForward);
    mirrorTarget.y=2*activeFloorY-mirrorTarget.y;
    mirrorUp.set(0,1,0).applyQuaternion(camera.quaternion);
    mirrorUp.y=-mirrorUp.y;
    mirrorCamera.fov=camera.fov;
    mirrorCamera.aspect=camera.aspect;
    mirrorCamera.near=camera.near;
    mirrorCamera.far=camera.far;
    mirrorCamera.position.copy(mirrorPos);
    mirrorCamera.up.copy(mirrorUp);
    mirrorCamera.lookAt(mirrorTarget);
    mirrorCamera.updateProjectionMatrix();
    mirrorCamera.updateMatrixWorld(true);
    reflectionUniforms.uReflectionMatrix.value.copy(reflectionBiasMatrix)
      .multiply(mirrorCamera.projectionMatrix)
      .multiply(mirrorCamera.matrixWorldInverse);
    mirrorClipPlane.setComponents(0,1,0,-(activeFloorY+.02));
    mirrorClipArray[0]=mirrorClipPlane;
    const prevTarget=renderer.getRenderTarget();
    const prevShadowAuto=renderer.shadowMap.autoUpdate;
    const prevClipping=renderer.clippingPlanes;
    const prevAutoClear=renderer.autoClear;
    reflectionUniforms.uMirrorPass.value=1;
    reflectionUniforms.uReflectionMap.value=reflectionDummyTex;
    renderer.shadowMap.autoUpdate=false;
    renderer.clippingPlanes=mirrorClipArray;
    renderer.autoClear=true;
    renderer.setRenderTarget(reflectionRT);
    renderer.clear();
    renderer.render(scene,mirrorCamera);
    renderer.setRenderTarget(prevTarget);
    renderer.clippingPlanes=prevClipping;
    renderer.shadowMap.autoUpdate=prevShadowAuto;
    renderer.autoClear=prevAutoClear;
    reflectionUniforms.uMirrorPass.value=0;
    reflectionUniforms.uReflectionMap.value=reflectionRT.texture;
    reflectionUniforms.uHasReflection.value=1;
  }
  // One nameplate doubles as the fixed health bar when the head is off screen
  // or behind cover. No new DOM nodes, vectors or layout measurements per frame.
  const bossMeter=document.getElementById('bossMeter'),tagAnchor=new T.Vector3();
  const hud=document.getElementById('hud');
  const odPanel=document.getElementById('overdrive'),noticePanel=document.getElementById('banner');
  let tagBoundsDirty=true,tagArea,tagWidth=0,tagHeight=0,tagVisible=false,tagNext=0,tagOwner=null;
  let tagX=-1,tagY=-1,tagTip=-1;
  if(window.ResizeObserver){
    const watch=new ResizeObserver(()=>{tagBoundsDirty=true});
    watch.observe(hud);watch.observe(bossMeter);
  }
  function dockBossTag(){
    if(tagX<0)return;
    tagX=tagY=tagTip=-1;
    bossMeter.classList.remove('tracking');bossMeter.style.transform='';
  }
  // During the duel the two meters stay side by side. Small colour-matched
  // labels track each head. Hide labels that would cover controls or each other.
  const duelistNames=[document.getElementById('duelGold'),document.getElementById('duelSilver')];
  const duelAnchors=[new T.Vector3(),new T.Vector3()],duelSight=[false,false];
  let duelCheck=0,duelOn=false;
  function placeDuelTags(a,b){
    const check=wetTime>=duelCheck;
    if(check)duelCheck=wetTime+.1;
    let x0=-1,y0=-1;
    for(let i=0;i<2;i++){
      const e=i?b:a,p=duelAnchors[i],node=duelistNames[i];
      e.model.eyePosition(p);
      if(check)duelSight[i]=world.clearLine(camera.position,p);
      p.y+=.32*e.scale;p.project(camera);
      const x=Math.round((1+p.x)*viewWidth*.5-tagArea.left);
      let y=Math.round((1-p.y)*viewHeight*.5-tagArea.top-27);
      if(i&&x0>=0&&Math.abs(x-x0)<116&&Math.abs(y-y0)<29)y=y0-29;
      const hide=!duelSight[i]||p.z< -1||p.z>1||x<60||x>tagArea.width-60||
        y<(viewHeight>=viewWidth?173:123)||y>tagArea.height*.5-34||!odPanel.hidden||!noticePanel.hidden;
      if(node.hidden!==hide)node.hidden=hide;
      if(hide)continue;
      if(!i){x0=x;y0=y}
      node.style.transform='translate3d('+x+'px,'+y+'px,0) translateX(-50%)';
    }
  }
  function placeBossTag(){
    const boss=combat?.liveBoss,rival=combat?.liveRival;
    if(duelOn&&(!rival||!boss||bossMeter.hidden||section!=='playing'||combat.bulletCam.active||defeat)){
      for(const node of duelistNames)node.hidden=true;
      duelOn=false;duelCheck=0;
    }
    if(!boss||bossMeter.hidden||section!=='playing'||combat.bulletCam.active||defeat){
      tagOwner=null;dockBossTag();return;
    }
    if(tagOwner!==boss){
      tagOwner=boss;tagNext=0;tagBoundsDirty=true;
    }
    if(tagBoundsDirty){
      tagArea=hud.getBoundingClientRect();
      tagWidth=bossMeter.offsetWidth;tagHeight=bossMeter.offsetHeight;
      tagBoundsDirty=false;
    }
    if(rival){dockBossTag();duelOn=true;placeDuelTags(boss,rival);return}
    boss.model.eyePosition(tagAnchor);
    if(wetTime>=tagNext){
      tagNext=wetTime+.1;
      tagVisible=world.clearLine(camera.position,tagAnchor);
    }
    if(!tagVisible||!odPanel.hidden||!noticePanel.hidden){dockBossTag();return}
    tagAnchor.y+=.21*boss.scale;
    tagAnchor.project(camera);
    const x=(tagAnchor.x+1)*viewWidth*.5-tagArea.left;
    const y=(1-tagAnchor.y)*viewHeight*.5-tagArea.top-tagHeight-9;
    if(tagAnchor.z< -1||tagAnchor.z>1||x<0||x>tagArea.width||y<5||y+tagHeight>tagArea.height*.5-10||tagArea.height<=270){
      dockBossTag();return;
    }
    const tx=Math.round(clamp(x-tagWidth*.5,2,tagArea.width-tagWidth-2)),ty=Math.round(y);
    // Clear the pause button and objective when tracking near either upper corner.
    const inset=viewWidth>=780?Math.max(202,viewWidth*.24):viewWidth;
    if(ty<58&&(tx<inset||tx+tagWidth>tagArea.width-inset)){dockBossTag();return}
    const tip=Math.round(clamp(x-tx,9,tagWidth-9));
    if(tagX<0)bossMeter.classList.add('tracking');
    if(tip!==tagTip){bossMeter.style.setProperty('--tip',tip+'px');tagTip=tip}
    if(tx!==tagX||ty!==tagY){
      bossMeter.style.transform='translate3d('+tx+'px,'+ty+'px,0)';tagX=tx;tagY=ty;
    }
  }
  // The lens reacts to each hit after aiming and physics have finished. The
  // sight follows its projected world point, so the shot stays on that point.
  function drawScene(){
    const blasting=blastAge<.9&&blastPower>0;
    const intensity=reducedMotion.matches?0:window.UTAccess.shake;
    const active=section==='playing'&&!combat?.bulletCam.active&&(hurtAge<HURT_TIME||blasting||feel.x||feel.y||feel.z)&&intensity>0;
    shakeAngle=0;
    if(active){
      const t=hurtAge, envelope=hurtAge<HURT_TIME?intensity*(1-t/HURT_TIME)**2:0;
      const b=blasting?intensity*blastPower*(1-blastAge/.9)**2:0;
      shakeEuler.set(feel.x+(.049+.010*hurtFront)*Math.cos(30*t)*envelope+.044*b*Math.sin(41*blastAge),
        feel.y-.047*shakeSide*Math.cos(23*t)*envelope+.028*b*Math.sin(33*blastAge+1.3),feel.z-.072*shakeSide*Math.cos(27*t)*envelope+.034*b*Math.sin(29*blastAge+.4),'YXZ');
      cleanRotation.copy(camera.quaternion);
      hitRotation.setFromEuler(shakeEuler);shakeAngle=hitRotation.angleTo(identityRotation);
      camera.quaternion.multiply(hitRotation);camera.updateMatrixWorld();
      shakenReticle.copy(impact).project(camera);
      const x=(shakenReticle.x-screenAim.x)*viewWidth*.5,y=(screenAim.y-shakenReticle.y)*viewHeight*.5;
      reticleNode.style.translate=x.toFixed(2)+'px '+y.toFixed(2)+'px';reticleShifted=true;
    }else if(reticleShifted){reticleNode.style.translate='';reticleShifted=false;}
    const mirror=openView()?.reflections!==false&&!!world?.wet;
    if(quality.high&&mirror)renderFloorReflection();
    else if(quality.high)reflectionUniforms.uHasReflection.value=0;
    else if(quality.medium)reflectionUniforms.uWetTime.value=wetTime;
    if(quality.high&&bloomPass)bloomPass.render(scene,camera,horror?.50:.20);
    else renderer.render(scene,camera);
    placeBossTag();
    if(active){camera.quaternion.copy(cleanRotation);camera.updateMatrixWorld();}
  }
  // One draw for the whole menu. The hoist stays fixed and the free edge
  // catches both the travelling gust and the finer diagonal ripples.
  const flagScene=new T.Scene(),flagCamera=new T.OrthographicCamera(0,1,1,0,.1,10);
  flagScene.background=new T.Color(0x0e0f12);
  flagCamera.position.z=3;
  const wind={value:0},flagLight={value:1};
  const showcase=window.UTHeroPreview?.create(HEROES,quality);
  const fabric=new T.TextureLoader().load('ui-media/albanian-flag.webp');
  fabric.colorSpace=T.SRGBColorSpace;
  fabric.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const flagMaterial=new T.ShaderMaterial({
    uniforms:{wind,flagLight,fabric:{value:fabric}},
    toneMapped:false,side:T.DoubleSide,
    vertexShader:`
      uniform float wind;
      varying vec2 clothUV;
      varying vec3 clothNormal;
      vec3 drape(vec2 st){
        float u=st.x, v=st.y-.5, t=wind;
        float phase=10.5*u-3.5*t+1.7*v+.55*sin(4.0*v+1.6*t);
        float fold=sin(phase);
        float ripple=sin(21.0*u-5.1*t-5.0*v+1.3*fold);
        float diagonal=sin(38.0*u-7.0*t+17.0*v+2.0*ripple);
        float swell=.07+.023*sin(1.4*t);
        float z=u*(swell*fold+.023*ripple+.006*diagonal)
                +.038*sin(6.2*u)*sin(8.0*u-7.0*v-2.6*t);
        float y=v+u*(.057*fold+.017*ripple-.045)+.034*u*u*sin(2.1*t);
        float x=1.58*(u-.5)+u*(.027*ripple+.018*fold+.065*v)+z*.27;
        return vec3(x,y,z);
      }
      void main(){
        clothUV=uv;
        vec3 p=drape(uv);
        vec3 du=drape(uv+vec2(.002,0.0))-p, dv=drape(uv+vec2(0.0,.002))-p;
        clothNormal=normalize(cross(du,dv));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
      }`,
    fragmentShader:`
      uniform sampler2D fabric;
      uniform float flagLight;
      varying vec2 clothUV;
      varying vec3 clothNormal;
      void main(){
        // Centre crop the 2:1 cloth to the 1.58:1 mesh without stretching the crest.
        vec3 dye=texture2D(fabric,vec2((clothUV.x-.5)*.79+.5,clothUV.y)).rgb;
        vec3 n=normalize(clothNormal);
        vec3 key=normalize(vec3(-.78,.7,.65));
        float diffuse=max(0.,dot(n,key));
        float silk=pow(max(dot(n,normalize(key+vec3(0.,0.,1.))),0.),15.);
        vec3 color=dye*(.27+.88*diffuse)+vec3(.086,.045,.038)*silk*(.16+.84*smoothstep(.01,.4,dye.r));
        vec2 hem=min(clothUV,1.-clothUV)*vec2(1.58,1.);
        color*=.86+.14*smoothstep(.004,.009,min(hem.x,hem.y));
        gl_FragColor=vec4(color*flagLight,1.);
        #include <colorspace_fragment>
      }`
  });
  const flag=new T.Mesh(new T.PlaneGeometry(1.58,1,96,60),flagMaterial);
  flagScene.add(flag);
  function layoutFlag(w,h){
    const portrait=h>=w;
    const size=portrait?Math.min(w*.53,h*.34):Math.min(w*.312,h*.70);
    flag.scale.set(size,size,1);
    flag.position.set(w*(portrait?.5:.707),h*(portrait?.76:.525),0);
    flagCamera.right=w;flagCamera.top=h;flagCamera.updateProjectionMatrix();
  }
  let nextFlagFrame=0;
  function menuFrame(t){
    wind.value=t*.001;
    flagLight.value=showcase?.visible ? .24 : 1;
    renderer.render(flagScene,flagCamera);
    if(showcase?.visible)showcase.draw(renderer,t);
  }
  // Ripresa degli obiettivi: la partita aspetta, un tocco qualsiasi la salta.
  let tourLight=0,goalClock=0;
  function startGoals(){
    if(!guide||section!=='playing'||defeat||session.mode==='coop'||player.hp<=0||combat.bulletCam.active||combat.motion.rolling||
      (combat.slashProgress??-1)>=0||filmWeight||player.vy<0||!guide.due(combat.state())||!guide.begin(camera))return;
    resetInput();acc=0;hero.root.visible=true;tourLight=renderer.toneMappingExposure;cue('mission',{phase:'start'});
  }
  function filmGoals(dt){
    const on=guide.film(Math.min(dt,.05),camera);
    if(!on){endGoals();return}
    ui.setTour?.(guide.caption,guide.place);
    if(tourLight)renderer.toneMappingExposure=tourLight*1.45;
    guide.draw(dt,camera);drawScene();frames++;
  }
  function endGoals(){
    guide?.skip(camera);if(tourLight){renderer.toneMappingExposure=tourLight;tourLight=0}
    ui.setTour?.('');resetInput();clock=0;acc=0;if(world)world.showPlace?.(player);
  }
  function skipGoals(event){if(guide?.touring&&section==='playing'&&!event.target?.closest?.('#pauseBtn')){event.stopPropagation();endGoals()}}
  document.addEventListener('pointerdown',skipGoals,true);
  function frame(t){
    requestAnimationFrame(frame);
    if(document.hidden||devicePaused||renderer.getContext().isContextLost()){clock=0;return;}
    if(section==='menu'){
      const flagInterval=1000/(quality.low?30:60);
      // Keep the cadence on high-refresh panels without accumulating drift.
      if(t+.5>=nextFlagFrame){
        if(t-nextFlagFrame>=flagInterval)nextFlagFrame=t;
        nextFlagFrame+=flagInterval;
        menuFrame(t);frames++;
      }
      return;
    }
    if(section!=='playing')return;
    if(!pacer.due(t,frameMode,heat))return;
    const measured=clock>0,realDelta=measured?Math.max(0,(t-clock)/1000):STEP;clock=t;resize();
    const probe=window.UTDiag?.bench,probing=!!probe?.on;
    // Sum every pass of the frame while measuring; otherwise three.js resets at each pass.
    if(probe)renderer.info.autoReset=!probing;
    if(probing)renderer.info.reset();
    const cine=combat.bulletCam;
    // Slow motion of the delayed cuts: ticks stay at 60 a second, each one
    // advances less, so blades and bodies move smoothly.
    const pace=cine.active?1:combat.stepSlow?.(realDelta)??1;
    let dt=Math.min(realDelta,.4),live=dt;
    if(filmWeight&&!cine.active)restoreShoulder();
    if(guide?.touring){filmGoals(dt);if(guide?.touring)return}
    adaptive(dt);
    if(cine.active){
      dt=combat.advanceBulletCam(realDelta,tick);
      acc=0;
    }else{
      if(!defeat)processLook(dt);
      // The hit-stop holds the simulation, never the player's own aim.
      live=feel.freeze(dt);acc=Math.min(.14,acc+live);
      if(netSuspended&&session?.mode==='coop')acc=0;
      while(acc>=STEP&&section==='playing'){
        tick(STEP*pace);acc-=STEP;
        if(cine.active){acc=0;break}
      }
    }
    if(section==='menu')return; // Connection lost synchronously during tick.
    if(section==='playing'&&!defeat&&!devicePaused){
      updateZombieVoices(realDelta);
      environmentAudio?.update(player,yaw,world.presidencyFlag);
      menuAudio?.motion(combat.motion.rolling);
    }
    ui.setFilm(pace<1);
    const lens=1+.09*(filmTop<1?0:filmWeight);
    if(Math.abs(camera.zoom-lens)>1e-4){camera.zoom=lens;camera.updateProjectionMatrix()}
    const flow=(cine.active?dt:live)*pace;wetTime+=flow;
    if(section==='playing'){
      const blend=cine.active?1:acc/STEP;
      smooth.x=prior.x+(player.x-prior.x)*blend;
      smooth.y=onLift()||player.vy<0?player.y:prior.y+(player.y-prior.y)*blend;
      smooth.z=prior.z+(player.z-prior.z)*blend;
      smooth.yaw=prior.yaw+shortest(player.yaw-prior.yaw)*blend;
      if(cine.active)restoreShoulder();else updateLens(dt);
      updateCamera(dt,false,smooth);
      if(!cine.active)resolveAim();
      updateActor(Math.min(flow,.14),smooth);updateLaser();updateAtmosphere(flow);
      if(cine.active)followBullet(cine);
      else{
        // The flank view outlasts the slow motion, so the fall is seen; the stick takes the camera back.
        filmHold=pace<1?1.1:Math.hypot(ui.input.x,ui.input.y)>.2?0:Math.max(0,filmHold-dt);
        if(pace<1){filmTop=1;combat.slow.glance=0}
        else if(combat.slow.glance>0&&filmHold<=0){filmHold=combat.slow.glance;filmTop=.6;combat.slow.glance=0}
        followFilm(filmHold>0,dt);
      }
    }else updateLaser();
    guide?.draw(Math.min(flow,.1),camera);
    drawScene();frames++;
    if(guide&&(goalClock+=realDelta)>.4){goalClock=0;startGoals()}
    if(probing&&measured)probe.frame(realDelta*1000,renderScale);
  }
  function getSnapshot(){
    const haveMuzzle=!!combat&&!player.sword&&hero.getMuzzleWorld(shotFrom,shotDirection);
    return {view:story?.playing?'story':section,storyTime:story?.elapsed||0,mode:session?.mode||'menu',world:worldKind,level:session?.level||0,player:{...player},yaw,pitch,
      feedback:{heroHP,heroStage:hero?.damageLook?.stage||0,heroCoverage:hero?.damageLook?.coverage||0,
        hurtAge,shakeAngle,hitCount,lastImpact},
      combat:combat?{...combat.state()}:null,camera:{...gameplayCam},frames,scale:renderScale,
      parliamentStage:world?.parliamentStage,hero:selectedHeroId,
      quality:quality.profile,qualityMode:quality.mode,autoQuality,heat,frameMode,renderPixels:canvas.width*canvas.height,unlocked:progress.unlocked,coopUnlocked:coopProgress.unlocked,
      aim:combat?{target:{...impact},muzzle:haveMuzzle?{...shotFrom}:null,direction:haveMuzzle?{...shotDirection}:null,lastShot}:null,
      pickups:combat?.pickups()||[],
      resources:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures},
      atmosphere:atmosphere&&horror?atmosphere.stats:null,horror,
      economy:economy?{points:economy.points,owned:economy.owned,adrenaline:economy.adrenaline,
        akUnlocked:combat?combat.state().akUnlocked:false,pistolKills:combat?combat.state().akKills:0,
        speed:economy.has('speed'),laser:economy.has('laser'),belt:economy.has('belt')}:null,laser:laserBeam.visible,
      room:world?.room(player),enemies:combat?combat.actors().map(e=>({x:e.x,y:e.y,z:e.z})):[]};
  }
  window.ArcGame={back,background,foreground,getSnapshot,
    // Diagnostics for automated checks; read-only access to the live scene.
    debug:{scene,camera,renderer,atmosphere,blackout,finish,get world(){return world},get combat(){return combat},get hero(){return hero},get guide(){return guide},player,setView(y,p){yaw=y;pitch=p;pendingYaw=pendingPitch=0;}}};
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();window.UTDiag?.log('grafica','Contesto WebGL perso');background();});
  canvas.addEventListener('webglcontextrestored',()=>{devicePaused=false;clock=0;resize(true);});
  window.addEventListener('resize',()=>resize(true));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)background();else foreground();});
  window.addEventListener('pagehide',background);
  window.addEventListener('pageshow',foreground);
  window.addEventListener('focus',foreground);
  ui.setAutoQuality?.(autoQuality);
  window.UTGyro?.attach(ui.input,()=>section==='playing'&&!combat?.bulletCam.active);
  ui.init({start,selectHero,buyHero,
    // 2.0: the wardrobe preview dresses a copy of the hero (start() rebuilds the actor on a new look).
    lookFor(id,look){const h=HEROES.find(v=>v.id===id);return h?dressed(h,look):null},
    // The open world passes its mode; the campaign keeps the three-argument call.
    coopHost(level,mode){return mode==='open'?coopLink?.host(selectedHeroId,undefined,1,'open'):coopLink?.host(selectedHeroId,undefined,hostedLevel(level))},
    coopHostOnline(level,mode){return mode==='open'?coopLink?.host(selectedHeroId,window.UTRelay,1,'open'):coopLink?.host(selectedHeroId,window.UTRelay,hostedLevel(level))},
    openRecord(){return window.ArcCombat?.openRecord?.()||{best:null,clears:0}},
    coopNext(){return coopLink?.next()},
    coopJoinOnline(code){coopLink?.join('',code,selectedHeroId,window.UTRelay)},
    coopJoin(ip,code){coopLink?.join(ip,code,selectedHeroId)},
    coopLeave:menu,
    equip(id){const ok=combat?.equip(id);sendHUD();return ok;},
    buy(id){const r=combat?combat.buy(id):window.ArcCombat.menuStore.buy(id);sendHUD();return r;},
    shopStatus(){return combat?.shopStatus()||window.ArcCombat.menuStore.status();},
    stageStars(level){return clamp(progress.stars[level]|0,0,3);},
    stageRecord(level){return Number(progress.best[level])||0;},
    reload(){combat?.reload();sendHUD();},adrenaline(){combat?.useAdrenaline();sendHUD();},
    toggleTargets(){combat?.toggleTargets();sendHUD();},addEnemies(){combat?.addEnemies();sendHUD();},endTrainingEnemies(){stopZombieAudio();combat?.endTrainingEnemies();sendHUD();},
    pause,resume,menu,playRadio,skipStory(){story?.finish()},retry(){if(session)start({...session,retry:true});},
    next:nextLevel,
    settings(options){
      const v=Number(options.sensitivity);if(Number.isFinite(v))sensitivity=clamp(v,.25,3);
      frameMode=options.frames==='max'?'max':'cool';
      applyQuality(options.quality);
    }});
  window.UTPad?.attach(ui);
  ui.setHeroes?.(heroStates());
  ui.setProgress(progress.unlocked);ui.setCoopProgress?.(coopProgress.unlocked);resize(true);
  async function startVideo(){
    // Preload in HTML, then start autoplay only once the curtain can animate.
    introVideo.muted=true;introVideo.autoplay=true;
    try{await introVideo.play();return true}catch(_){}
    // Some Android asset handlers cannot stream byte ranges. A local Blob
    // also lets those WebViews play the clip without a network request.
    try{
      const data=await loadBinary('ui-media/intro.mp4');
      if(!introVideo.isConnected||introVideo.hidden)return false;
      introVideo.src=URL.createObjectURL(new Blob([data],{type:'video/mp4'}));
      await introVideo.play();return true;
    }catch(_){return false}
  }
  async function finishIntro(playing,start){
    if(playing){
      // Follow the media clock even if decoding briefly stalls during warm-up.
      const fadeAt=(Number.isFinite(introVideo.duration)?introVideo.duration:4)-.9;
      await new Promise(resolve=>{
        function check(){
          if(introVideo.ended||introVideo.currentTime>=fadeAt||performance.now()-start>=4100)resolve();
          else requestAnimationFrame(check);
        }
        check();
      });
    }else await waitUntil(start+3100);
    await ui.fadeBoot(true);
  }
  const emptyPass=new T.Scene();
  function warmTextures(deadline){
    // TextureLoader decodes the images asynchronously. Move the larger GPU
    // uploads off the first playable frame, one ready image per refresh.
    const pending=new Set(),phase=section;
    const maps=['map','normalMap','roughnessMap','aoMap'];
    const add=m=>{if(m)for(const key of maps)if(m[key]?.isTexture)pending.add(m[key])};
    scene.traverse(node=>{
      if(Array.isArray(node.material))node.material.forEach(add);else add(node.material);
      node.userData.phaseMaterials?.forEach(add);
    });
    function upload(){
      if(section!==phase||performance.now()>=deadline)return;
      for(const texture of pending){
        if(!texture.image)continue;
        pending.delete(texture);
        if(texture.image.width<512)continue;
        renderer.initTexture(texture);
        break;
      }
      if(pending.size)requestAnimationFrame(upload);
    }
    requestAnimationFrame(upload);
  }
  function compileStage(){
    if(!quality.high){renderer.compile(scene,camera);return}
    const target=renderer.getRenderTarget(),planes=renderer.clippingPlanes;
    // Three r160 updates global clipping on render, not compile. Empty passes
    // select the clipped mirror and linear bloom variants without drawing the map.
    try{
      renderer.setRenderTarget(reflectionRT);
      renderer.clippingPlanes=mirrorClipArray;
      renderer.render(emptyPass,mirrorCamera);
      renderer.compile(scene,mirrorCamera);
      renderer.clippingPlanes=planes;
      renderer.render(emptyPass,camera);
      if(!bloomPass)renderer.setRenderTarget(target);
      renderer.compile(scene,camera);
    }finally{
      renderer.clippingPlanes=planes;
      renderer.setRenderTarget(target);
    }
  }
  async function calibrateGraphics(){
    const saved=graphics.memory.read();
    if(quality.mode!=='auto'||autoQuality==='low'||document.hidden||devicePaused)return;
    // Render the actual level behind the intro. No combat session, physics,
    // input or save writes. Warm textures and shaders before timing the frames.
    const available=()=>section==='boot'&&!document.hidden&&!devicePaused&&!glCtx.isContextLost();
    placeAtSpawn();updateCamera(0,true,player,true);updateActor(0,player);
    for(let i=0;i<4;i++)updateAtmosphere(.05);
    const draw=()=>{
      if(player.sword?hero.getTorchWorld?.(flashFrom,flashDir):hero.getMuzzleWorld(flashFrom,flashDir)){
        impact.copy(flashFrom).addScaledVector(flashDir,9);
        atmosphere?.update(STEP,player,flashFrom,impact);
      }
      drawScene();
    };
    if(!available())return;
    let recommended='low';
    try{
      draw();
      recommended=await graphics.sample(autoQuality,draw,available);
    }catch(error){
      console.warn('Prova grafica interrotta',error);
    }finally{
      // The first level may reuse this scene. Restore the light timers and
      // fog at the spawn point regardless of how many frames were measured.
      atmosphere?.setWorld(world);
      lightWorld(worldKind);
    }
    if(!available()||quality.mode!=='auto')return;
    recommended=graphics.resume(topQuality,recommended,saved);headroom.bar(saved?.barred);
    if(recommended!==autoQuality){
      autoQuality=recommended;
      applyQuality('auto');
      compileStage();
    }
    ui.setAutoQuality?.(autoQuality);
  }
  async function warmUp(){
    enableAudio(false);
    await nextFrame();await nextFrame();
    renderer.compile(flagScene,flagCamera);
    prepareEnvironment();
    await nextFrame();
    window.ArcFX.prepareLighting(scene);
    horror=true;makeWorld(LEVELS[progress.unlocked-1],progress.unlocked);
    await nextFrame();
    makeActor(activeHero());preparedHero=selectedHeroId;
    await nextFrame();
    compileStage();
    await calibrateGraphics();
    warmTextures(performance.now()+2600);
  }
  async function boot(){
    await nextFrame();
    const start=performance.now();
    const playback=Promise.race([startVideo(),waitUntil(start+1500)]);
    // Start fading on the same frame as play(), before the asynchronous
    // playing event and warm-up work can advance the media clock.
    const opening=ui.fadeBoot(false);
    const playing=await playback;
    if(!playing){introVideo.hidden=true;introVideo.pause();}
    const warming=warmUp().catch(error=>console.warn('Precaricamento incompleto',error));
    await opening;
    await Promise.all([finishIntro(playing,start),warming]);
    section='menu';ui.openMenu();
    menuFrame(performance.now());
    const src=introVideo.src;
    introVideo.pause();introVideo.removeAttribute('src');introVideo.load();
    if(src.startsWith('blob:'))URL.revokeObjectURL(src);
    document.getElementById('intro').remove();
    requestAnimationFrame(frame);
    await nextFrame();
    showMenuAudio(.9);
    await ui.revealMenu();
  }
  boot();
})();
