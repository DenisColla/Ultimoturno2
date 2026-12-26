/* Bind-pose accessories. Geometry and PBR materials are shared by all copies of a look. */
(function(host){
 'use strict';
 function create({T,geo,mat,plain,bones,boss,mouth,kinds}){
  const level=boss?.levelGlobalIndex||0;
  const skin=(key,color,roughness,metalness=0,light=0)=>mat('enemy/'+key,()=>
   new T.MeshStandardMaterial({color,roughness,metalness,emissive:light,emissiveIntensity:light?1.45:0}));
  const brass=skin('brass',0xf3b24e,.28,.74),bronze=skin('bronze',0x945127,.36,.63),
   dark=skin('obsidian',0x221f2c,.24,.46),steel=skin('silver',0xc7d1d6,.22,.71),
   bone=skin('bone',0xe8c898,.46),red=skin('clot',0x791625,.22),
   flame=skin('flame',0xff9421,.38,.16,0xff5609),black=plain('#131316',.43);
  const ball=geo('rig/oval',()=>new T.SphereGeometry(1,12,8)),
   cone=geo('rig/tip',()=>new T.ConeGeometry(1,1,9)),
   pipe=geo('rig/tube',()=>new T.CylinderGeometry(1,1,1,12)),
   loop=geo('rig/hoop',()=>new T.TorusGeometry(1,.095,6,24)),
   slab=geo('rig/case',()=>new T.BoxGeometry(1,1,1)),
   plate=geo('rig/facet',()=>new T.IcosahedronGeometry(1,0));
  const parts=[],veins=[],flames=[];
  let elite=false,second=false,voice=null,audio=null,start=0;
  function group(parent,name,phase=1){
   const g=new T.Group();g.name=name;bones[parent].add(g);
   g.visible=level?phase===1:false;
   parts.push({g,parent,phase});return g;
  }
  function put(g,shape,m,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   const a=new T.Mesh(shape,m);a.position.set(x,y,z);a.scale.set(w,h,d);
   a.rotation.set(rx,ry,rz);g.add(a);return a;
  }
  function rod(g,m,a,b,r){
   const axis=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
   const p=put(g,pipe,m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,axis.length(),r);
   p.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  }
  // Merge repeated rigid parts into one draw per bone/material. Keep pulsing parts separate.
  function batch(g){
   const buckets=new Map();
   for(const a of g.children){
    if(veins.includes(a)||flames.includes(a))continue;
    let list=buckets.get(a.material);
    if(!list){list=[];buckets.set(a.material,list)}
    list.push(a);
   }
   let n=0;
   for(const [m,list] of buckets){
    if(list.length<2)continue;
    const merged=geo('bundle/'+level+'/'+g.name+'/'+n++,()=>{
     const pos=[],normal=[],idx=[],v=new T.Vector3(),nm=new T.Matrix3();
     for(const a of list){
      a.updateMatrix();nm.getNormalMatrix(a.matrix);
      const {position:p,normal:q}=a.geometry.attributes,base=pos.length/3,ix=a.geometry.index;
      for(let j=0;j<p.count;j++){
       v.fromBufferAttribute(p,j).applyMatrix4(a.matrix);pos.push(v.x,v.y,v.z);
       v.fromBufferAttribute(q,j).applyNormalMatrix(nm);normal.push(v.x,v.y,v.z);
      }
      for(let j=0;j<(ix?ix.count:p.count);j++)idx.push(base+(ix?ix.getX(j):j));
     }
     const out=new T.BufferGeometry();
     out.setAttribute('position',new T.Float32BufferAttribute(pos,3));
     out.setAttribute('normal',new T.Float32BufferAttribute(normal,3));out.setIndex(idx);return out;
    });
    g.remove(...list);g.add(new T.Mesh(merged,m));
   }
  }
  const upper=!level&&group('armR','elite-deltoid'),fore=!level&&group('foreR','elite-forearm');
  const claws=!level&&group('handR','elite-claws'),spine=!level&&group('spine','elite-spines');
  if(!level){
   const hide=skin('mutation',0x76343d,.37,.06),pulse=skin('vein',0xb92133,.22,0,0x621022);
   // Bone-local muscle cross-sections with a twisting ridge. Build these
   // shared shapes once. The spines follow the seams between them.
   function muscle(key,rings){
    return geo('rig/'+key,()=>{
     const pos=[],idx=[],sides=18;
     for(let j=0;j<rings.length;j++){
      const [y,rx,rz,x,z]=rings[j];
      for(let i=0;i<sides;i++){
       const a=2*Math.PI*i/sides;
       const ridge=1+.088*Math.sin(5*a+j*.59)+.042*Math.cos(3*a-j*.79);
       pos.push(x+rx*ridge*Math.cos(a),y,z+rz*ridge*Math.sin(a));
       if(!j)continue;
       const l=(j-1)*sides+i,r=(j-1)*sides+(i+1)%sides;
       idx.push(l,r,l+sides,r,r+sides,l+sides);
      }
     }
     const g=new T.BufferGeometry();
     g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
     g.setIndex(idx);g.computeVertexNormals();return g;
    });
   }
   put(upper,muscle('shoulder',[
    [.14,0,0,-.05,-.03],[.111,.086,.084,-.037,-.014],[.044,.147,.129,-.03,.004],
    [-.038,.14,.133,-.031,.02],[-.094,.109,.094,-.028,.01],[-.16,.101,.109,-.025,.016],
    [-.218,.08,.08,-.027,-.004],[-.27,.064,.071,-.032,-.009],[-.31,0,0,-.034,-.01]
   ]),hide,0,0,0,1,1,1);
   put(fore,muscle('forearm',[
    [.046,0,0,-.008,0],[.008,.076,.073,0,-.012],[-.057,.096,.105,-.015,.007],
    [-.117,.102,.099,-.026,.018],[-.178,.079,.084,-.024,.018],
    [-.236,.055,.064,-.018,.017],[-.288,.045,.052,-.014,.012],[-.318,0,0,-.009,.008]
   ]),hide,0,0,0,1,1,1);
   function vessel(g,key,coords,r){
    const path=geo('rig/vein'+key,()=>new T.TubeGeometry(
     new T.CatmullRomCurve3(coords.map(p=>new T.Vector3(...p))),14,r,5,false));
    veins.push(put(g,path,pulse,0,0,0,1,1,1));
   }
   vessel(upper,'a',[[-.064,.095,.03],[-.081,.04,.127],[-.052,-.025,.157],[-.071,-.082,.103],[-.032,-.148,.125],[-.044,-.23,.046]],.006);
   vessel(upper,'b',[[-.064,.03,.107],[-.145,.017,.089],[-.18,-.012,.013],[-.139,-.086,-.013],[-.123,-.141,.054],[-.051,-.169,.087]],.005);
   vessel(fore,'c',[[0,.013,.041],[-.052,-.058,.107],[-.026,-.125,.117],[-.06,-.18,.098],[-.024,-.256,.077],[-.016,-.292,.028]],.005);
   // Curve the tips away from the shoulder and fingers, with a darker root.
   const hook=geo('rig/hook',()=>{
    const g=new T.ConeGeometry(1,1,8,5),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
     const v=p.getY(i)+.5;
     p.setZ(i,p.getZ(i)+1.55*v*v);
    }
    g.computeVertexNormals();return g;
   });
   for(let i=0;i<3;i++){
    put(upper,hook,bone,-.088-i*.055,.12-i*.066,-.017,.043,.19-i*.016,.042,-.61,0,.4+.53*i);
    put(fore,hook,bone,-.12+i*.012,-.048-i*.059,-.015,.026,.13-i*.014,.024,-.72,0,1.08);
   }
   for(let i=-1;i<=1;i++)put(claws,hook,bone,.023,-.192,.039*i,.018,.161-.02*Math.abs(i),.021,2.95+i*.20,.52,.24);
   for(let i=0;i<5;i++)put(spine,hook,bone,-.007,.145+i*.062,-.148,.044,.19+.022*i,.04,-1.34);
  }
  function mask(m,glow){
   const g=group('head','ceremonial-mask');
   for(const side of [-1,1]){
    put(g,plate,m,side*.042,.055,.077,.055,.061,.041,0,-side*.22,side*.12);
    put(g,plate,glow,side*.035,.039,.114,.031,.009,.009,0,-side*.22,side*.2);
    put(g,plate,m,side*.065,-.002,.073,.028,.056,.025,0,0,-side*.29);
   }
   put(g,plate,m,0,.073,.09,.024,.061,.035);
  }
  function blade(side,bloody){
   const g=group('hand'+side,'blade-'+side);
   put(g,pipe,black,0,-.045,.012,.02,.168,.02);
   put(g,slab,brass,0,.035,.012,.092,.019,.03);
   put(g,cone,steel,0,.18,.012,.037,.295,.014);
   if(bloody)put(g,cone,red,0,.26,.012,.019,.152,.016);
   else put(g,ball,black,0,-.047,.015,.056,.091,.052);
  }
  if(level===1){
   const watch=group('foreL','watch'),cash=group('spine','cash-pockets');
   put(watch,pipe,brass,0,-.234,0,.049,.043,.049);
   put(watch,pipe,dark,.047,-.234,0,.026,.014,.026,0,0,Math.PI/2);
   for(const side of [-1,1]){
    put(cash,slab,plain('#819c72'),.124*side,.155,.132,.093,.132,.045,0,side*.35,side*.18);
    put(cash,slab,bone,.124*side,.155,.132,.097,.026,.051,0,side*.35,side*.18);
   }
  }
  if(level===2){
   blade('R',true);
   const g=group('head','scar');
   put(g,ball,red,.048,.014,.086,.004,.035,.004,0,.22,.47);
  }
  if(level===3){
   mask(bronze,brass);
   const g=group('spine','crimson-tie'),silk=plain('#b61021',.49);
   put(g,plate,silk,0,.392,.153,.037,.044,.025);
   put(g,plate,silk,0,.171,.172,.051,.23,.019,.04);
  }
  if(level===4){
   const g=group('handL','briefcase');
   put(g,slab,dark,0,-.23,0,.115,.264,.39);
   for(const z of [-.145,.145])put(g,slab,steel,0,-.23,z,.123,.27,.029);
   put(g,loop,steel,0,-.089,0,.071,.064,.066,0,Math.PI/2);
   const glasses=group('head','rimless');
   for(const side of [-1,1])put(glasses,loop,steel,.036*side,.04,.105,.032,.024,.018,0,side*.24);
   put(glasses,slab,steel,0,.043,.108,.019,.004,.004);
  }
  if(level===5){
   mask(dark,flame);
   // Smuggler: wool cap rolled at the brow and diving goggles pushed up.
   const g=group('head','wool-cap'),wool=plain('#2f3b3a',.95);
   put(g,ball,wool,0,.118,-.012,.122,.098,.134);
   put(g,pipe,plain('#3d4b49',.95),0,.092,-.008,.128,.044,.139);
   put(g,slab,black,0,.108,.118,.2,.012,.03);
   for(const side of [-1,1])put(g,loop,brass,side*.045,.11,.133,.038,.034,.026);
   const vest=group('spine','dune-coat');
   put(vest,ball,plain('#d9c9a4',.9),0,.182,.129,.094,.27,.024);
   for(const k of [-1,1])put(vest,ball,plain('#515d37'),.124*k,.211,.093,.057,.225,.065,0,0,-k*.12);
  }
  if(level===6){
   mask(bronze,flame);
   const circlet=group('head','bronze-circlet');
   put(circlet,pipe,brass,0,.098,-.012,.121,.026,.13);
   const med=group('spine','round-medallion');
   for(const side of [-1,1])rod(med,brass,[side*.097,.445,.064],[0,.29,.178],.006);
   put(med,ball,brass,0,.247,.176,.044,.044,.011);
   put(med,ball,flame,0,.247,.185,.021,.021,.009);
   // Ceremonial brazier on a staff: an iron basket with one open flame.
   const lamp=group('handR','brazier');
   put(lamp,pipe,dark,0,.109,.012,.021,.675,.021);
   put(lamp,cone,bronze,0,.44,.012,.105,.13,.105,Math.PI);
   put(lamp,loop,brass,0,.5,.012,.108,.108,.03,Math.PI/2);
   for(const [x,z,h] of [[0,0,.17],[.045,.02,.11],[-.04,-.02,.12]])put(lamp,cone,flame,x,.5+h/2,.012+z,.034,h,.034);
   const crown=group('head','baal-horns',2),chest=group('spine','baal-obsidian',2);
   for(const sign of [-1,1]){
    put(crown,cone,bronze,.135*sign,.126,-.035,.068,.247,.067,-.25,0,-sign*1.04);
    put(crown,cone,dark,.215*sign,.239,-.064,.04,.219,.039,.16,0,sign*.15);
    put(crown,plate,flame,.033*sign,.043,.095,.023,.008,.01,0,0,sign*.2);
    const shoulder=group('arm'+(sign>0?'L':'R'),'baal-pauldron-'+sign,2);
    put(shoulder,plate,dark,0,0,0,.156,.118,.145);
    for(let i=-1;i<=1;i++)put(shoulder,cone,bronze,.055*i,.102,.008,.034,.152,.04,0,0,-.3*i);
    for(let i=0;i<3;i++)put(chest,plate,bronze,sign*.083,.187+i*.068,.135,.104,.044,.037,0,0,.36*sign);
    const fire=put(shoulder,cone,flame,0,.156,0,.022,.15,.021);
    flames.push(fire);
   }
   put(chest,plate,flame,0,.291,.179,.033,.067,.031);
  }
  if(level===7){
   mask(dark,steel);
   const helm=group('head','sentinel-helm');
   put(helm,plate,bronze,0,.121,-.015,.134,.093,.144);
   const band=group('armL','steel-band');
   for(const [i,m] of [steel,brass,steel].entries())put(band,pipe,m,0,-.097-.027*i,0,.082,.026,.079);
   for(const side of ['L','R']){
    const boot=group('shin'+side,'boot-'+side);
    put(boot,pipe,black,0,-.275,0,.073,.308,.077);
    put(boot,pipe,dark,0,-.124,0,.079,.04,.085);
   }
   const prop=group('handR','signal-prop');
   put(prop,slab,dark,0,-.023,.074,.061,.062,.197);
   put(prop,slab,bronze,0,-.076,.025,.048,.109,.041);
  }
  if(level===8){blade('L',false);blade('R',false)}
  // Heraldic masks, enamel and shoulder pieces identify the five chamber roles.
  // Keep the eye colour visible in the shadows, even without bloom.
  if(level>=10){
   const gold=boss.id==='parliament_idramo',silver=boss.id==='parliament_saliveriscia';
   const enamel=gold?brass:silver?steel:level===11?bronze:dark;
   const glow=silver?skin('frost',0x80e0f2,.25,.3,0x33b8ff):flame;
   const regalia=group('spine','chain-'+boss.id);
   for(let i=-4;i<=4;i++){
    const t=i*.25;
    put(regalia,plate,enamel,.144*t,.251+.095*t*t,.154-.066*t*t,.025,.028,.012,.05,0,t);
   }
   put(regalia,plate,level===10?brass:glow,0,.224,.16,.031,.044,.023);
   if(level===10){
    const visor=group('head','clerk-lenses');
    for(const sign of [-1,1])put(visor,loop,brass,sign*.041,.042,.113,.034,.027,.02);
    put(visor,slab,brass,0,.042,.115,.021,.005,.006);
   }else if(level===11){
    const seal=group('head','seal');
    put(seal,pipe,bronze,0,.115,0,.115,.037,.119);
    put(seal,plate,flame,0,.11,.119,.021,.032,.016);
   }else{
    mask(enamel,glow);
    const diadem=group('head','diadem-'+boss.id);
    put(diadem,pipe,enamel,0,.128,-.012,.12,.064,.125);
    if(gold||silver)for(let i=-2;i<=2;i++){
     const a=i*.68;
     put(diadem,plate,enamel,.09*Math.sin(a),.177,.095*Math.cos(a)-.008,.036,
      (gold?.105:.084)-Math.abs(i)*.016,.031,0,a,-a*.31);
    }
    for(const side of ['L','R']){
     const sign=side==='L'?1:-1;
     const mantle=group('arm'+side,'mantle-'+boss.id+'-'+side);
     put(mantle,plate,enamel,sign*.013,-.012,0,.126,.082,.142);
     put(mantle,pipe,glow,0,-.074,0,.085,.014,.089);
    }
   }
  }
  if(boss?.footwear==='white_sneakers'){
   // One dark band along both sides of each shoe.
   const trim=mat('sneaker-band',()=>new T.MeshStandardMaterial({color:0x1c262e,roughness:.65}));
   for(const side of ['L','R']){
    const g=group('foot'+side,'white_sneakers_'+side);
    put(g,slab,trim,0,-.032,.062,.116,.014,.17);
   }
  }
  // Open-world kinds (docs/OPEN_WORLD.md §3). Built once per pooled body and
  // kept out of `parts`, so the elite mutation never toggles them.
  const gear=[];
  let kind='normal',shield=false,flashPending=false,flashStart=-1,aura=null;
  function gearGroup(parent,name,owner){
   const g=new T.Group();g.name=name;g.visible=false;bones[parent].add(g);
   gear.push({g,parent,kind:owner});return g;
  }
  const civic=kinds==='arcade'&&!level;
  if(civic)civicGear();
  else if(kinds&&!level){
   const iron=skin('plate',0x5b636c,.36,.8),rust=skin('rust',0x6b3a22,.72,.28),
    hide=skin('mutation',0x76343d,.37,.06),gold=skin('gold',0xffc54a,.24,.92,0x5a3300),
    halo=skin('halo',0xffe08a,.3,.4,0xffb42a);
   // Corazzato: chest and back plates, pauldrons, brow plate, thigh and shin guards.
   const cuirass=gearGroup('spine','armored-cuirass','armored');
   put(cuirass,slab,iron,0,.25,.115,.33,.29,.045,-.1);
   put(cuirass,slab,iron,0,.27,-.155,.34,.31,.045,.08);
   put(cuirass,slab,rust,0,.1,.12,.3,.06,.04,-.05);
   for(const x of [-.12,.12])put(cuirass,ball,steel,x,.36,.14,.016,.016,.012);
   const brow=gearGroup('head','armored-brow','armored');
   put(brow,slab,iron,0,.115,.06,.2,.045,.15,-.18);
   for(const side of ['L','R']){
    const sign=side==='L'?1:-1;
    const pauldron=gearGroup('arm'+side,'armored-pauldron-'+side,'armored');
    put(pauldron,plate,iron,sign*.02,.01,0,.105,.075,.115,0,0,sign*.3);
    put(pauldron,plate,rust,sign*.035,-.06,0,.085,.04,.1,0,0,sign*.45);
    const thigh=gearGroup('thigh'+side,'armored-tasset-'+side,'armored');
    put(thigh,slab,iron,0,-.17,.075,.12,.2,.035,.06);
    const shin=gearGroup('shin'+side,'armored-greave-'+side,'armored');
    put(shin,slab,iron,0,-.2,.06,.085,.26,.035,-.05);
   }
   // Bruto: hump, swollen shoulders and forearms (the 1.5 scale does the rest).
   const hump=gearGroup('spine','brute-hump','brute');
   put(hump,ball,hide,0,.4,-.075,.2,.1,.13);
   put(hump,ball,hide,0,.24,-.12,.17,.13,.09);
   for(const side of ['L','R']){
    const sign=side==='L'?1:-1;
    put(gearGroup('arm'+side,'brute-shoulder-'+side,'brute'),ball,hide,sign*.02,-.04,0,.12,.15,.115);
    put(gearGroup('fore'+side,'brute-forearm-'+side,'brute'),ball,hide,0,-.12,.005,.08,.13,.075);
   }
   // Segugio: a ridge of short spines and hooked talons on both hands.
   const hook=geo('rig/hound-hook',()=>{
    const g=new T.ConeGeometry(1,1,7,4),p=g.attributes.position;
    for(let i=0;i<p.count;i++){const v=p.getY(i)+.5;p.setZ(i,p.getZ(i)+1.4*v*v)}
    g.computeVertexNormals();return g;
   });
   const ridge=gearGroup('spine','hound-ridge','hound');
   for(let i=0;i<6;i++)put(ridge,hook,bone,0,.06+i*.075,-.145,.03,.12+.01*i,.03,-1.3);
   for(const side of ['L','R']){
    const talons=gearGroup('hand'+side,'hound-talons-'+side,'hound');
    for(let i=-1;i<=1;i++)put(talons,hook,bone,(side==='L'?-1:1)*-.02,-.17,.035*i,.016,.14-.015*Math.abs(i),.018,2.95+i*.2,.52,.24);
   }
   // Sentinella: golden round shield, crown and the aura of the immune shield.
   const guard=gearGroup('foreL','sentinel-shield','sentinel');
   put(guard,pipe,gold,.075,-.15,.02,.2,.022,.2,0,0,Math.PI/2);
   put(guard,loop,halo,.09,-.15,.02,.2,.2,.2,0,Math.PI/2,0);
   put(guard,ball,halo,.095,-.15,.02,.05,.05,.025,0,Math.PI/2,0);
   const crown=gearGroup('head','sentinel-crown','sentinel');
   put(crown,loop,gold,0,.15,.01,.11,.11,.11,Math.PI/2);
   for(let i=0;i<5;i++){const a=i/5*Math.PI*2;put(crown,cone,halo,Math.sin(a)*.1,.2,.01+Math.cos(a)*.1,.014,.08,.014)}
   const shell=gearGroup('spine','sentinel-aura','sentinel');
   aura=put(shell,ball,mat('enemy/aura',()=>new T.MeshBasicMaterial({color:0xffc54a,transparent:true,opacity:.17,
    blending:T.AdditiveBlending,depthWrite:false})),0,-.08,0,.46,.98,.4);
   aura.renderOrder=6;
  }
  // I 13 livelli vestono gli stessi tipi da figure del potere: completi, valigette, timbri e megafono.
  function civicGear(){
   const leather=skin('valigia',0x4a2616,.55,.12),brass=skin('ottone',0xd2a544,.3,.85),vest=skin('giubbotto',0x20262b,.78,.12),
    page=skin('cavilli',0xf0e6cd,.9,0),ink=skin('inchiostro',0xb5202a,.6,.05),black=skin('lenti',0x0c0e10,.18,.5),
    red=skin('nastro',0xa31d2c,.7,.05);
   // Portaborse Corazzato: giubbotto sopra la camicia e valigetta blindata tenuta come uno scudo.
   const plateVest=gearGroup('spine','porter-vest','armored');
   put(plateVest,slab,vest,0,.2,.185,.27,.27,.05,-.12);put(plateVest,slab,vest,0,.26,-.155,.33,.32,.05,.08);
   for(const x of [-.085,0,.085])put(plateVest,slab,black,x,.13,.222,.07,.09,.03,-.12);put(plateVest,slab,page,0,.27,.205,.15,.045,.008,-.12);
   for(const x of [-.13,.13])put(plateVest,slab,vest,x,.4,.02,.06,.05,.3);
   const bag=gearGroup('foreL','porter-case','armored');
   put(bag,slab,leather,.07,-.12,.03,.07,.33,.46);put(bag,slab,steel,.109,-.12,.03,.012,.25,.38);
   for(const z of [-.14,.2])put(bag,slab,brass,.113,.02,z,.02,.05,.05);
   put(bag,slab,leather,.07,.07,.03,.03,.05,.16);
   const cap=gearGroup('head','porter-earpiece','armored');put(cap,ball,brass,.083,.03,.0,.014,.02,.014);
   // Esattore Segugio: cartella delle riscossioni a tracolla, zeppa di cartelle.
   const satchel=gearGroup('spine','taxman-bag','hound');
   put(satchel,slab,leather,-.19,.0,-.03,.07,.2,.26,0,0,.08);put(satchel,slab,red,0,.24,.195,.045,.4,.014,-.14,0,.7);
   for(let i=0;i<3;i++)put(satchel,slab,page,-.19,.115+.01*i,-.07+.05*i,.04,.06,.02,.2*i);
   // Capocorrente: megafono davanti alla bocca, coccarda e fascia. Il megafono segue `shield`.
   const horn=gearGroup('head','spin-megaphone','spin');
   // Il nome della copia volante serve agli effetti: actors.js lo espone come actor.megaphone.
   const bell=geo('rig/megafono',()=>new T.CylinderGeometry(.115,.03,.26,14,1,true));
   const shellMat=mat('enemy/megafono',()=>new T.MeshStandardMaterial({color:0xe8e2d2,roughness:.45,metalness:.15,side:T.DoubleSide}));
   put(horn,bell,shellMat,0,-.03,.29,1,1,1,Math.PI/2);put(horn,loop,red,0,-.03,.42,.116,.116,.12);
   put(horn,pipe,black,0,-.03,.2,.045,.01,.045,Math.PI/2);
   put(horn,pipe,black,0,-.03,.145,.04,.05,.04,Math.PI/2);
   const sash=gearGroup('spine','spin-sash','spin');
   put(sash,slab,red,0,.22,.195,.08,.46,.016,-.14,0,-.62);put(sash,pipe,brass,.09,.33,.192,.042,.014,.042,Math.PI/2-.1);
   // Burocrate Sentinella: scudo di moduli timbrati, visiera verde e alone rosso dei cavilli.
   const forms=gearGroup('foreL','clerk-forms','sentinel');
   for(let i=0;i<4;i++)put(forms,slab,page,.075+.014*i,-.15+.02*(i%2),.02+.03*(i-1.5),.01,.44,.32,.1*(i-1.5));
   put(forms,pipe,ink,.128,-.1,.03,.085,.012,.085,0,0,Math.PI/2);put(forms,loop,ink,.13,-.1,.03,.11,.11,.11,0,Math.PI/2,0);
   const visor=gearGroup('head','clerk-visor','sentinel');
   put(visor,slab,skin('visiera',0x1f6b4a,.35,.1),0,.105,.115,.19,.014,.12,.25);
   const stampR=gearGroup('handR','clerk-stamp','sentinel');
   put(stampR,pipe,leather,0,-.1,.03,.022,.12,.022);put(stampR,pipe,ink,0,-.17,.03,.05,.03,.05);
   const red_=gearGroup('spine','sentinel-aura','sentinel');
   aura=put(red_,ball,mat('enemy/alone-cavilli',()=>new T.MeshBasicMaterial({color:0xff5a3c,transparent:true,opacity:.11,
    blending:T.AdditiveBlending,depthWrite:false})),0,-.08,0,.46,.98,.4);
   aura.renderOrder=6;
   // Guardia del corpo: spalle da armadio dentro la giacca, occhiali neri e auricolare.
   for(const side of ['L','R']){
    const sign=side==='L'?1:-1;
    put(gearGroup('arm'+side,'guard-shoulder-'+side,'brute'),ball,vest,sign*.012,-.005,0,.088,.07,.098);
    const fist=gearGroup('hand'+side,'guard-fist-'+side,'brute');
    for(let i=-1;i<=1;i++)put(fist,ball,brass,0,-.075,.025*i,.02,.016,.014);
   }
   const back=gearGroup('spine','guard-back','brute');
   put(back,ball,vest,0,.34,-.05,.19,.1,.11);
   const shades=gearGroup('head','guard-shades','brute');
   for(const x of [-.037,.037])put(shades,slab,black,x,.047,.108,.06,.035,.02);
   put(shades,slab,black,0,.055,.106,.15,.01,.014);put(shades,ball,page,.083,.02,0,.013,.018,.013);
  }
  // Gear pieces with plain PBR materials (iron, rust, steel) share one draw per
  // group: vertex colours carry the tint and the leading piece sets roughness
  // and metalness. Glowing or transparent pieces keep their own material.
  const flat=m=>m?.isMeshStandardMaterial&&!m.transparent&&!m.emissiveIntensity&&!m.map;
  function batchGear(g){
   const list=g.children.filter(a=>a.isMesh&&flat(a.material));
   if(list.length>1&&list.some(a=>a.material!==list[0].material)){
    const lead=list[0].material,key='gear/'+lead.roughness+'/'+lead.metalness;
    const merged=geo('gear-bundle/'+g.name,()=>{
     const pos=[],normal=[],color=[],idx=[],v=new T.Vector3(),nm=new T.Matrix3();
     for(const a of list){
      a.updateMatrix();nm.getNormalMatrix(a.matrix);
      const {position:p,normal:q}=a.geometry.attributes,base=pos.length/3,ix=a.geometry.index,c=a.material.color;
      for(let j=0;j<p.count;j++){
       v.fromBufferAttribute(p,j).applyMatrix4(a.matrix);pos.push(v.x,v.y,v.z);
       v.fromBufferAttribute(q,j).applyNormalMatrix(nm);normal.push(v.x,v.y,v.z);
       color.push(c.r,c.g,c.b);
      }
      for(let j=0;j<(ix?ix.count:p.count);j++)idx.push(base+(ix?ix.getX(j):j));
     }
     const out=new T.BufferGeometry();
     out.setAttribute('position',new T.Float32BufferAttribute(pos,3));
     out.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
     out.setAttribute('color',new T.Float32BufferAttribute(color,3));out.setIndex(idx);return out;
    });
    const tint=mat('enemy/'+key,()=>new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,
     roughness:lead.roughness,metalness:lead.metalness}));
    g.remove(...list);g.add(new T.Mesh(merged,tint));
   }
   batch(g);
  }
  for(const entry of parts)batch(entry.g);
  for(const entry of gear)batchGear(entry.g);
  function showGear(damage){
   for(const entry of gear){
    let on=entry.kind===kind&&!damage?.missing(entry.parent);
    if(entry.g.name==='sentinel-aura'||entry.g.name==='spin-megaphone'||entry.g.name==='clerk-forms')on=on&&shield;
    if(entry.g.visible!==on)entry.g.visible=on;
   }
  }
  function setKind(next){kind=next||'normal';shield=kind==='sentinel';flashStart=-1;flashPending=false;showGear(null)}
  function setShield(on){shield=!!on;showGear(null)}
  // Immune hit: the aura swells and brightens for a moment (scale only, the material is shared).
  function flashShield(){if(shield&&aura)flashPending=true}
  // The head's local lip surface reaches z=.11744. Match the portrait mouth
  // at v=.30, leaving the top edge fixed while the jaw opens below it.
  if(mouth){mouth.position.z=.119;mouth.position.y=-.029;mouth.scale.x=1.22}
  // The swelling travels down the right arm. Keep each muscle centred along its
  // bone and push the dorsal spines out of the back at their original heights.
  const growth={upper:0,fore:0};
  function setEliteProgress(t,damage){
   if(level)return;
   const ramp=T.MathUtils.smoothstep;
   elite=t>0;
   const throb=1+.09*(ramp(t,.40,.52)-ramp(t,.52,.70));
   growth.upper=ramp(t,.22,.46)*throb;
   growth.fore=ramp(t,.34,.58)*throb;
   const talons=ramp(t,.54,.75),dorsal=ramp(t,.41,.62);
   const arm=Math.max(.001,growth.upper),wrist=Math.max(.001,growth.fore);
   upper.scale.set(arm,1,arm);fore.scale.set(wrist,1,wrist);
   claws.scale.setScalar(Math.max(.001,talons));
   spine.scale.set(Math.max(.001,dorsal),1,Math.max(.001,dorsal));
   for(const p of parts)p.g.visible=p.g.scale.x>.001&&!damage?.missing(p.parent);
   return growth;
  }
  function stopSpeaking(){voice=null;audio=null;if(mouth)mouth.visible=false}
  function speak(clip,ctx){
   if(!mouth)return;
   voice=clip;audio=ctx;start=ctx?ctx.currentTime:performance.now()/1000;
  }
  function transform(){
   if(!boss?.worldVoice)stopSpeaking();
   second=true;
   for(const p of parts)p.g.visible=p.phase===2;
  }
  function update(t,damage){
   if(gear.length&&kind!=='normal'){
    if(damage?.cutCount)showGear(damage);
    if(aura&&shield){
     if(flashPending){flashPending=false;flashStart=t}
     const f=flashStart<0?0:Math.max(0,1-(t-flashStart)/.35),pulse=1+.035*Math.sin(t*5.3)+.22*f;
     aura.scale.set(.46*pulse,.98*pulse,.4*pulse);
     if(!f)flashStart=-1;
    }
   }
   if(!level&&!elite&&!voice)return;
   if((level||elite)&&damage?.cutCount)for(const p of parts)if(damage.missing(p.parent))p.g.visible=false;
   if(elite){
    for(let i=0;i<veins.length;i++)veins[i].scale.setScalar(1.008+.025*Math.sin(t*7-i*.78));
   }
   if(second)for(let i=0;i<flames.length;i++)flames[i].scale.y=.155+.047*Math.sin(16*t+3*i)+.018*Math.cos(23*t);
   if(!voice)return;
   const s=(audio?audio.currentTime:performance.now()/1000)-start;
   if(s>=voice.duration||damage?.missing('head')){stopSpeaking();return}
   const value=voice.envelope?voice.envelope[Math.floor(s*50)]||0:Math.pow(Math.sin(s*14),2);
   mouth.visible=value>.065;
   mouth.scale.y=.12+1.53*value;
  }
  const megaphone=()=>gear.find(e=>e.g.name==='spin-megaphone')?.g.children[0]||null;
  return {megaphone,setEliteProgress,update,transform,speak,stopSpeaking,setKind,setShield,flashShield};
 }
 host.UTEnemyRigs={create};
})(window);
