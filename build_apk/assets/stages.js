/* Arcade come viaggio: ogni livello è un luogo diverso e comincia dove finisce il precedente.
 * Fogne > villa > giardino > porto > stiva > ponte e prua > garage > server farm > laboratorio
 * > viale > atrio e corridoi > archivi > emiciclo. Coordinate in metri, avanzamento per settori.
 * worlds.js presta gli attrezzi (pavimenti, muri, arredi, varchi) e legge spawn, uscita e missioni. */
(function(host){
'use strict';
const PI=Math.PI;
// Missioni: 'use' ferma il giocatore accanto a un punto, 'hold' presidia una zona,
// 'break' distrugge un oggetto (o lo si smonta restandogli accanto).
// 'slam' chiude un'imposta al volo, 'sabotage' è un impianto da fare a pezzi: spari, lama
// o quattro spallate restandogli addosso (un colpo ogni BLOW secondi, combat-missions.js).
const KINDS={slam:{radius:1.55,seconds:.32},hold:{radius:3.4,seconds:25},break:{radius:1.45,seconds:2.4},sabotage:{radius:1.6,seconds:2.4}};
const BLOW=.6;

// ---- Pezzi comuni -----------------------------------------------------------
function lamp(t,k,x,y,z,facing=0){
 // Spia d'oro che diventa ciano: lo stesso linguaggio dei varchi in ogni livello. Il rosso è solo dei nemici.
 return t.dyn(k,[['#ffc53a',x+Math.sin(facing)*.09,y,z+Math.cos(facing)*.09,.17,.17,.17]]);
}
function lit(t,g){return ()=>{for(const m of g.children)m.material.color.setHex(0x4fe3ff)}}
function valve(t,s,k,x,z,facing,label){
 const y=k*t.H,sx=Math.sin(facing),sz=Math.cos(facing);
 t.cyl(k,'#4a2a20',x-sx*.32,y+1.0,z-sz*.32,.2,2.0,.2,'metal');
 const prop=t.registerProp(k,72,'metal',null,p=>{
 p.tint='#8a3a2a';t.cyl(k,'#6d3a2a',x-sx*.32,y+1.0,z-sz*.32,.34,1.9,.34,'metal');
 t.shape(k,'ring','metal','#e8b23a',x-sx*.08,y+1.18,z-sz*.08,.72,.72,.72,0,facing);
 for(let i=0;i<3;i++)t.shape(k,'box','metal','#e8b23a',x-sx*.08,y+1.18,z-sz*.08,.06,.62,.05,0,facing,i*PI/3);
 t.addSolid(x-sx*.32,y,z-sz*.32,.42,2.0,.42);
 });
 t.task(s,'sabotage',x+sx*.75,y,z+sz*.75,label,lit(t,lamp(t,k,x-sx*.32,y+2.12,z-sz*.32,facing)),prop);
}
function panel(t,s,k,x,z,facing,label){
 const y=k*t.H,sx=Math.sin(facing),sz=Math.cos(facing),along=Math.abs(sz)>.5;
 t.box(k,'#1d272e',x,y+.95,z,.1,1.9,.1,'metal');
 const prop=t.registerProp(k,72,'glass_tech',null,p=>{
 p.tint='#486873';t.solidBox(k,'#2b3b47',x,y,z,along?1.2:.5,1.9,along?.5:1.2,'metal');
 for(let i=0;i<4;i++)t.box(k,i%2?'#e2b04a':'#5f7887',x+sx*.27,y+.62+i*.26,z+sz*.27,along?.8:.03,.09,along?.03:.8,'metal');
 });
 prop.satire='panel';
 t.task(s,'sabotage',x+sx*1.1,y,z+sz*1.1,label,lit(t,lamp(t,k,x,y+1.98,z,facing)),prop);
}
function breakable(t,s,k,x,z,label,draw,w=.9,h=1.1,hp=70,matter='wood'){
 const y=k*t.H;
 const prop=t.registerProp(k,hp,matter,null,()=>{draw(y);t.addSolid(x,y,z,w,h,w)});
 t.task(s,'break',x,y,z,label,null,prop);
 return prop;
}
function sealCrate(t,s,k,x,z){
 breakable(t,s,k,x,z,'Distruggi le casse di sigilli',y=>{
  t.box(k,'#7a4b2b',x,y+.45,z,.92,.9,.92,'walnut');
  for(const d of [-.36,.36])t.box(k,'#2c2320',x+d,y+.45,z,.09,.94,.96,'metal');
  t.cyl(k,'#ffc53a',x,y+.93,z,.5,.07,.5,'glow');
  t.box(k,'#fff0b0',x,y+.98,z,.1,.05,.34,'glow');t.box(k,'#fff0b0',x,y+.98,z,.34,.05,.1,'glow');
 });
}
// Il carico in movimento: un carrello a motore che gira tra i suoi punti finché qualcuno non lo ferma.
function sealCart(t,s,k,points,label,hp,speed,ballots=false){
 t.cart(s,k,points,label,hp,speed,[
  ['#2a3136',0,.34,0,1.36,.2,1.9],['#d59a2b',0,.5,1.02,1.4,.34,.16],['#12161a',-.6,.2,.62,.2,.4,.4],['#12161a',.6,.2,.62,.2,.4,.4],
  ['#12161a',-.6,.2,-.62,.2,.4,.4],['#12161a',.6,.2,-.62,.2,.4,.4],[ballots?'#e9e0c8':'#7a4b2b',0,.86,-.12,1.14,.82,1.32],
  ['#ffc53a',0,1.32,-.12,.62,.12,.62],['#4fe3ff',0,1.42,.74,.18,.18,.18]]);
}
function crate(t,k,x,z,s=.95,col='#80593a'){
 const y=k*t.H;
 t.registerProp(k,55,'wood',{kind:'floor',k,x1:x-s/2,x2:x+s/2,z1:z-s/2,z2:z+s/2},p=>{
  p.tint=col;t.box(k,col,x,y+s/2,z,s,s,s,'teak');
  for(const d of [-1,1]){t.box(k,'#4d3422',x+d*s*.44,y+s/2,z,.07,s*1.02,s*1.03,'walnut');t.box(k,'#4d3422',x,y+s/2+d*s*.44,z,s*1.03,.07,s*1.03,'walnut')}
  t.addSolid(x,y,z,s,s,s);
 });
}
function barrel(t,k,x,z,col='#8a4a2c'){
 const y=k*t.H;
 t.registerProp(k,45,'metal',{kind:'floor',k,x1:x-.3,x2:x+.3,z1:z-.3,z2:z+.3},p=>{
  p.tint=col;t.cyl(k,col,x,y+.45,z,.6,.9,.6,'metal');
  for(const h of [.06,.45,.86])t.cyl(k,'#2d3336',x,y+h,z,.64,.05,.64,'metal');
  t.addSolid(x,y,z,.56,.9,.56);
 });
}
// Auto ferma: muso inclinato, abitacolo rastremato, paraurti, cerchi, specchietti e targa.
function car(t,k,x,z,alongZ=true,col='#44525e',burnt=false){
 const y=k*t.H,b=(c,dx,dy,dz,w,h,d,m='matte')=>t.box(k,c,x+(alongZ?dx:dz),y+dy,z+(alongZ?dz:dx),alongZ?w:d,h,alongZ?d:w,m);
 const slope=(c,dx,dy,dz,w,h,d,tilt,m='metal')=>t.shape(k,'box',m,c,x+(alongZ?dx:dz),y+dy,z+(alongZ?dz:dx),alongZ?w:d,h,alongZ?d:w,alongZ?tilt:0,0,alongZ?0:-tilt);
 const body=burnt?'#3a322c':col,glass=burnt?'#14110f':'#31505c',dark='#15191c';
 slope(body,0,.56,0,1.78,.42,4.0,0);slope(body,0,.8,1.42,1.64,.1,1.3,.09);slope(body,0,.82,-1.6,1.64,.1,.9,-.06);
 slope(dark,0,.36,0,1.82,.12,3.5,0,'matte');
 for(const e of [-1,1]){slope(burnt?dark:'#8d979b',0,.46,e*2.04,1.8,.2,.16,0);slope(dark,0,.63,e*2.015,e>0?1.0:.5,.13,.03,0,'matte')}
 // Abitacolo: vetri inclinati davanti e dietro, montanti e tetto più stretto della cintura.
 slope(glass,0,1.08,.72,1.42,.62,.05,-.72,'metal');slope(glass,0,1.08,-1.22,1.42,.56,.05,.62,'metal');
 slope(glass,0,1.08,-.24,1.5,.44,1.62,0,'metal');slope(body,0,1.36,-.26,1.36,.07,1.42,0);
 for(const s of [-1,1]){
  slope(body,s*.735,1.08,-.2,.05,.5,.09,0);slope(body,s*.70,1.09,.73,.07,.66,.07,-.72);slope(body,s*.70,1.09,-1.22,.07,.6,.07,.62);
  slope(dark,s*.895,.6,.28,.012,.4,.02,0,'matte');slope(dark,s*.895,.6,-.78,.012,.4,.02,0,'matte');slope('#aeb6b8',s*.9,.74,-.02,.02,.03,.16,0);
  slope(body,s*.96,.98,.62,.16,.11,.09,0);
  if(!burnt){b('#ffe7b0',s*.62,.66,2.03,.34,.14,.04,'glow');b('#6d1a14',s*.64,.68,-2.03,.34,.12,.04)}
  for(const e of [-1.28,1.28]){
   const wx=x+(alongZ?s*.84:e),wz=z+(alongZ?e:s*.84),hx=x+(alongZ?s*.955:e),hz=z+(alongZ?e:s*.955);
   slope(dark,s*.86,.62,e,.1,.3,.82,0,'matte');
   t.shape(k,'cyl','matte','#101214',wx,y+.33,wz,.66,.22,.66,alongZ?0:PI/2,0,alongZ?PI/2:0);
   t.shape(k,'hex','metal',burnt?'#4a3a30':'#a9b1b4',hx,y+.33,hz,.38,.03,.38,alongZ?0:PI/2,0,alongZ?PI/2:0);
  }
 }
 b('#e8e4d2',0,.5,2.13,.5,.11,.02);b('#e8e4d2',0,.5,-2.13,.5,.11,.02);
 t.addSolid(x,y,z,alongZ?1.8:4.24,1.42,alongZ?4.24:1.8);
}
function container(t,x,z,alongZ,col,floors=1,length=6){
 for(let i=0;i<floors;i++){
  const y=i*2.6,w=alongZ?2.44:length,d=alongZ?length:2.44,tone=i%2?'#59646b':col;
  t.box(0,tone,x,y+1.29,z,w,2.56,d,'metal');
  for(let j=0;j<=length/.5;j++){
   const u=-length/2+j*.5;
   for(const s of [-1,1])t.box(0,j%12===0?'#20292f':tone,x+(alongZ?s*1.235:u),y+1.29,z+(alongZ?u:s*1.235),alongZ?.06:.2,2.36,alongZ?.2:.06,'metal');
  }
  for(const e of [-1,1])for(const q of [-1,1]){
   const ex=e*(length/2-.02),qx=q*1.17;
   t.box(0,'#20292f',x+(alongZ?qx:ex),y+1.29,z+(alongZ?ex:qx),.18,2.58,.18,'metal');
   for(const h of [.07,2.52])t.box(0,'#8b9498',x+(alongZ?qx:ex),y+h,z+(alongZ?ex:qx),.24,.15,.24,'metal');
   for(const r of [.38,.82]){
    const px=q*r,pz=e*(length/2+.045);
    t.cyl(0,'#b9c0c2',x+(alongZ?px:pz),y+1.28,z+(alongZ?pz:px),.045,2.36,.045,'metal');
    t.box(0,'#d8a63c',x+(alongZ?px-q*.1:pz),y+1.12,z+(alongZ?pz:px-q*.1),alongZ?.24:.05,.05,alongZ?.05:.24,'metal');
   }
  }
  for(const e of [-1,1])t.box(0,'#c9ced0',x+(alongZ?0:e*(length/2+.01)),y+1.29,z+(alongZ?e*(length/2+.01):0),alongZ?.07:.03,2.3,alongZ?.03:.07,'metal');
 }
 t.addSolid(x,0,z,alongZ?2.5:length+.05,2.6*floors,alongZ?length+.05:2.5);
}
// Barriera non distruttibile tra due settori, con il varco al posto giusto.
function barrier(t,k,axis,a,b,fix,mid,width,label,col='#3c4850',h=0,type='metal'){
 const along=axis==='x',H=h||t.H,y=k*t.H;
 for(const [u,v] of [[a,mid-width/2],[mid+width/2,b]]){
  if(v-u<.05)continue;
  t.solidBox(k,col,along?(u+v)/2:fix,y,along?fix:(u+v)/2,along?v-u:.24,H,along?.24:v-u,type).o.wallAlong=along;
  t.box(k,'#a8854a',along?(u+v)/2:fix,y+1.12,along?fix:(u+v)/2,along?v-u:.29,.07,along?.29:v-u,'metal');
 }
 t.gate(axis,fix,mid,width,label,k);
}
function column(t,k,x,z,w=.62,col='#8d8f8a',type='plaster'){
 const y=k*t.H;t.solidBox(k,col,x,y,z,w,t.H,w,type);
 for(const [h,s,d] of [[.1,1.24,.2],[.27,1.12,.14],[t.H-.42,1.14,.12],[t.H-.24,1.34,.24]])t.box(k,col,x,y+h,z,w*s,d,w*s,type);
}
function pipes(t,k,x,z1,z2,ys,col='#5c5148'){
 ys.forEach((y,i)=>t.shape(k,'cyl','metal',i%2?'#7b8488':col,x,y,(z1+z2)/2,.2+.07*(i%2),z2-z1,.2+.07*(i%2),PI/2));
}
function ladder(t,k,x,z,h){
 for(const s of [-1,1])t.box(k,'#c59a3f',x+s*.3,k*t.H+h/2,z,.07,h,.07,'metal');
 for(let i=0;i<h/.32;i++)t.box(k,'#d9b257',x,k*t.H+.2+i*.32,z,.6,.05,.05,'metal');
}
function streetLamp(t,x,z,side){
 t.cyl(0,'#2c3135',x,2.3,z,.13,4.6,.13,'metal');t.box(0,'#2c3135',x+side*.55,4.58,z,1.2,.09,.09,'metal');
 t.box(0,'#ffd59a',x+side*1.05,4.5,z,.42,.09,.24,'beacon');
 t.cyl(0,'#ffc06a',x+side*1.05,.03,z,4.4,.03,4.4,'lampPool');
 t.addSolid(x,0,z,.2,4.6,.2);t.lightSites.push({x:x+side*1.05,y:4.2,z,k:0,room:'Strada'});
}
function skyline(t,xs,z1,z2,step,seed){
 for(const x of xs)for(let z=z1,i=seed;z<=z2;z+=step,i++){
  const h=9+i*7%11,w=6+i%3,s=Math.sign(x);
  t.box(1,['#2a2f36','#33302e','#25303a'][i%3],x+s*w/2,h/2,z,w,h,step-.35,'plaster');
  for(let y=1.6;y<h-1;y+=2.3)for(let j=-1;j<=1;j++)if((i*3+j+Math.round(y))%4)
   t.box(1,(i+j)%3?'#3b4650':'#b9854a',x-s*.02,y,z+j*step*.28,.06,1.25,step*.15,(i+j)%3?'matte':'beacon');
 }
}
const flags=(t,x,z,yaw)=>t.flag?.(x,3.4,z,1.7,yaw);

// ---- Livelli ----------------------------------------------------------------
const L=[];
L[1]={title:'Le fogne',W:11,D:41,H:3.7,indoor:true,fog:.05,
 wet:true,light:{haze:0x1d2721,sky:3,lamp:1.7,reach:10.5,tint:0xffe2b4},
 goal:'Percorri il collettore, spacca le due valvole della cisterna e raggiungi la scala.',
 enter:'La tua casa è circondata. Passa dalle fogne.',leave:'Sali la scala',
 spawn:{x:0,z:-38,yaw:0},exit:{x:5,z:38.2},gates:['Cisterna','Condotto nord'],share:[.34,.66,1],
 names:['Collettore','Cisterna','Condotto nord'],
 sector:(x,z)=>z<-7?0:z<9?1:2,
 floor:{1:['#59605a','plaster']},ceiling:'#3f4640',edge:{col:'#5b6359',type:'plaster'},
 build(t){
  t.paint(0,-3,3,-40,-7);t.paint(0,-10,10,-7,9);t.paint(0,2,8,9,40);
  // Nicchie sfalsate: gli zombie escono da entrambi i lati del corridoio.
  const niches=[[-1,-33],[1,-28],[-1,-23],[1,-18],[-1,-13]],north=[[1,14],[-1,19],[1,24],[-1,29]];
  for(const [s,z] of niches)t.paint(0,s<0?-6:3,s<0?-3:6,z-1.5,z+1.5);
  for(const [s,z] of north)t.paint(0,s<0?-1:8,s<0?2:11,z-1.5,z+1.5);
  t.boundaries(0);
  barrier(t,0,'x',-3,3,-7,0,2.6,'Cisterna','#4a5148');barrier(t,0,'x',2,8,9,5,2.6,'Condotto nord','#4a5148');
  const tunnel=(cx,z1,z2)=>{
   for(let z=z1+2;z<z2-1;z+=4){
    for(const s of [-1,1]){t.box(0,'#6c7263',cx+s*2.9,t.H/2,z,.22,t.H,.5,'plaster');t.shape(0,'box','plaster','#6c7263',cx+s*2.35,t.H-.42,z,1.5,.22,.5,0,0,-s*.62)}
    t.box(0,'#6c7263',cx,t.H-.3,z,6,.2,.5,'plaster');
   }
   pipes(t,0,cx-2.62,z1,z2,[2.55,2.95]);pipes(t,0,cx+2.7,z1,z2,[2.75]);
   t.water(cx,(z1+z2)/2,2.1,z2-z1);
   for(const s of [-1,1])t.box(0,'#3b4239',cx+s*1.12,.02,(z1+z2)/2,.16,.05,z2-z1,'plaster');
   for(let z=z1+5;z<z2;z+=8)t.lightFixture(0,cx+1.2,z,t.H-.52,'Fogne');
  };
  tunnel(0,-40,-7);tunnel(5,9,40);
  t.water(0,1,8.6,9.6);
  for(const [s,z] of niches.concat(north.map(([a,b])=>[a,b]))){
   const cx=z<0?0:5,x=cx+s*5.4;
   t.shape(0,'ring','metal','#3a3f3c',cx+s*5.92,1.35,z,2.3,2.3,2.3,0,PI/2);
   t.shape(0,'cyl','matte','#0b0d0c',cx+s*5.95,1.35,z,2.1,.06,2.1,0,0,PI/2);
   for(const d of [-1.32,1.32])t.box(0,'#7a4a2f',cx+s*3.1,1.3,z+d,.09,2.6,.09,'metal');
   if(z%2)barrel(t,0,x+s*-.2,z+1.05);
  }
  for(const x of [-5.6,5.6])for(const z of [-3.4,5.4])column(t,0,x,z,.9,'#6c7263');
  for(const [x,z] of [[-7,1],[7,1],[0,-4]])t.lightFixture(0,x,z,t.H-.3,'Cisterna');
  valve(t,1,0,-9.35,1,PI/2,'Spacca le valvole');valve(t,1,0,9.35,3,-PI/2,'Spacca le valvole');
  t.sign(0,'Collettore B',-2.86,2.0,-35.4,PI/2,1.6);t.sign(0,'Uscita villa',5,2.75,39.86,PI,1.9);
  ladder(t,0,5,39.7,t.H);t.box(0,'#ffe2a8',5,t.H-.24,39.2,1.2,.04,1.2,'beacon');
  t.zone(0,'Collettore',-6,6,-40,-7);t.zone(0,'Cisterna',-10,10,-7,9);t.zone(0,'Condotto nord',-1,11,9,40);
  t.sites(0,0,'Condotto',niches.map(([s,z])=>[s*4.6,z]).concat([[0,-10],[-1.9,-20],[1.9,-31]]));
  t.sites(0,1,'Cisterna',[[-8.6,-5.4],[8.6,-5.4],[-8.6,7.4],[8.6,7.6],[-2.6,7.4],[2.6,-5.6],[0,6.8]]);
  t.sites(0,2,'Condotto nord',north.map(([s,z])=>[5+s*4.6,z]).concat([[5,33],[3.2,37],[6.8,21],[3.2,26]]));
  t.akAmmoSpawns.push(t.point(-4.6,0,-22.4),t.point(8.4,0,4.6),t.point(9.4,0,24));
 }};
L[2]={title:'La villa',base:'villa',fog:.064,
 light:{haze:0x1f1b18,sky:1.75,lamp:1.35,reach:9.5},
 goal:'Sbuchi in camera: libera l’ala ovest, sbarra le tre finestre ed esci in giardino.',
 enter:'Sei sbucato in camera. Riprenditi la casa.',leave:'Esci in giardino',
 spawn:{x:-9.6,z:8.4,yaw:PI},exit:{x:0,z:3.9},gates:['Salone','Giardino'],exitGate:true,share:[.36,1],
 names:['Ala ovest','Salone e cucina','Veranda'],
 sector:(x,z)=>x<-5&&z<2||x<-6&&z<10?0:z<2||x>6&&z<8&&x<13?1:2,
 solid:(axis,fix)=>axis==='z'&&fix===-5,
 build(t){
  t.gate('z',-4.72,-4,2.1,'Salone');
  t.box(0,'#171513',-9.6,.012,8.4,1.25,.02,1.25);t.solidBox(0,'#6b4630',-9.6,0,9.3,1.3,.95,.1,'walnut');
  // Tavole inchiodate: compaiono quando la finestra è sbarrata.
  for(const [x,z,px,pz] of [[0,-12.8,0,-11.7],[12.8,-9,11.7,-9],[12.8,4.6,11.7,5.7]]){
   const along=z<-12,parts=[];
   for(let i=0;i<4;i++)parts.push(['#a06a3c',x+(along?0:-.12),1.15+i*.42,z+(along?.12:0),along?2.3:.06,.24,along?.06:2.3,i%2?.07:-.06]);
   const planks=t.dyn(0,parts,true);planks.visible=false;
   t.task(1,'slam',px,0,pz,'Sbarra le finestre',()=>{planks.visible=true});
  }
  t.sites(0,0,'Ala ovest',[[-12,-5],[-8,-9],[-8,6.2],[-12.6,1],[-6.6,-11.4],[-9,-1]]);
  t.sites(0,1,'Villa',[[7,-10],[10.6,-6.4],[11,5],[10,-1],[2,.5],[-2,-11],[3,-7.5],[7.4,1]]);
  t.akAmmoSpawns.push(t.point(-7,0,-2),t.point(7,0,-2));
 }};
L[3]={title:'Il giardino',base:'villa',fog:.05,
 light:{haze:0x1a2430,sky:2.3,lamp:1.4,reach:10},
 goal:'Sfascia gli argani del frutteto, manda in corto il portone e raggiungi la strada.',
 enter:'Raggiungi la strada oltre il frutteto.',leave:'Esci in strada, verso il porto',
 spawn:{x:0,z:3.7,yaw:0},exit:{x:16.5,z:-12},gates:['Frutteto'],share:[.45,1],
 names:['Giardino','Frutteto'],
 sector:(x,z)=>x<8&&z>2||x<13&&z<8?0:1,
 build(t){
  barrier(t,0,'z',8,21,8,13.5,3,'Frutteto','#3a5140',2.6);
  valve(t,0,0,-12.6,13.5,PI/2,'Sfascia gli argani del cancello');valve(t,0,0,2.6,20.2,PI,'Sfascia gli argani del cancello');
  panel(t,1,0,20.9,-6,-PI/2,'Manda in corto il portone');panel(t,1,0,20.9,17,-PI/2,'Manda in corto il portone');
  for(const s of [-1,1])t.solidBox(0,'#8d7a63',16.5+s*2.1,0,-12.7,.8,3.1,.6,'plaster');
  t.box(0,'#33211a',16.5,1.35,-12.86,3.5,2.7,.12,'walnut');t.box(0,'#ffcc7c',16.5,3.05,-12.7,3.6,.12,.3,'beacon');
  t.sign(0,'Via del porto',16.5,3.45,-12.6,0,2.2);
  t.sites(0,0,'Giardino',[[-11,16.2],[-7,18],[4,18],[-10,11.8],[3.8,8.6],[1,10],[-4,7.4],[6.6,16.6]]);
  t.sites(0,1,'Frutteto',[[11,17.4],[15.8,7],[16.4,-8],[19,-3],[19,9],[14.4,18.6],[20,14],[14.4,-4]]);
  t.akAmmoSpawns.push(t.point(1,0,11),t.point(16,0,1));
 }};
const dock=['#92382c','#265e77','#a56a23','#34695f','#6a4a72'];
L[4]={title:'Il porto',W:23,D:36,H:4.4,indoor:false,sea:true,storm:true,
 wet:true,light:{haze:0x202c38,sky:2.5,lamp:1.6,reach:11},
 goal:'Svuota gli schedari tra i container, sblocca le gru e ferma il carrello dei Sigilli prima che salga a bordo.',
 enter:'La nave è ormeggiata in fondo al porto.',leave:'Sali a bordo dal portellone',
 spawn:{x:-14,z:-33,yaw:0},exit:{x:0,z:33.4},gates:['Banchina','Molo'],share:[.36,.7,1],
 names:['Deposito container','Banchina delle gru','Molo'],
 sector:(x,z)=>z<-10?0:z<13?1:2,
 floor:{3:['#4e5557','plaster']},edge:{col:'#59636a',type:'metal',h:1.15,cap:'#d8a63c'},
 build(t){
  t.paint(0,-20,20,-35,35,t.STONE);t.boundaries(0);
  // Un vero labirinto di container, non una piazza vuota.
  const rows=[[-17,-24,1,0,2],[-10.4,-29,1,1,1],[-10.4,-21,1,2,2],[-4,-26,1,3,2],[-4,-17,0,0,1],[3,-30,0,4,2],[4,-21,1,1,2],
   [10.6,-27,1,2,1],[10.6,-18,1,0,2],[17,-23,1,3,2],[17,-31,1,1,1],[-15,-14.6,0,4,1]];
  for(const [x,z,a,c,n] of rows)container(t,x,z,!!a,dock[c],n);
  barrier(t,0,'x',-20,20,-10,9,3.2,'Banchina','#4a565e',2.9);
  container(t,-12,-7.6,false,dock[1],1);container(t,-15.6,8.6,true,dock[2],2);container(t,14,6,false,dock[3],1);container(t,2,8.4,false,dock[0],2);
  for(const s of [-1,1]){
   // Gru a cavalletto: gambe solide, trave alta e spie.
   for(const z of [-4,3]){t.solidBox(0,'#d59a2b',s*8.5,0,z,.7,9,.7,'metal');t.box(0,'#2b3135',s*8.5,.4,z,1.3,.8,1.3,'metal')}
   t.box(0,'#d59a2b',s*8.5,8.9,-.5,.9,.8,8.4,'metal');
  }
  t.box(0,'#d59a2b',0,9.5,-.5,24,.9,1.1,'metal');t.box(0,'#23323b',4,8.6,-.5,2,1.3,1.8,'metal');
  t.box(0,'#ffc53a',12,10.1,-.5,.3,.3,.3,'beacon');t.box(0,'#ffc53a',-12,10.1,-.5,.3,.3,.3,'beacon');
  t.box(0,'#20272b',4,6,-.5,.06,4.2,.06,'metal');t.box(0,dock[0],4,4.9,-.5,2.4,1.2,5.6,'metal');
  barrier(t,0,'x',-20,20,13,-9,3.2,'Molo','#4a565e',2.9);
  for(const [x,z] of [[-16,20],[-15,21.1],[14,19],[15.2,19.4],[8,25],[-6.5,28]])crate(t,0,x,z,1.05);
  for(const [x,z] of [[-18,-1],[-17.3,-.4],[17.6,-7],[18,17],[-3,17.6],[4.4,28.4],[17.8,-13]])barrel(t,0,x,z,'#34606e');
  for(const x of [-16,-8,8,16])t.cyl(0,'#1f2427',x,.35,34.1,.6,.7,.6,'metal');
  // La nave ormeggiata: murata, oblò e portellone illuminato.
  t.box(1,'#26323a',0,3.2,38.2,46,11,4,'metal');t.box(1,'#8e2f24',0,-1.2,36.4,46,2.2,.5,'metal');
  t.box(1,'#dfe5e4',0,8.1,36.15,46,.3,.2,'metal');
  for(let x=-20;x<=20;x+=4)if(x)t.shape(1,'cyl','beacon','#c8a25a',x,5.8,36.18,.8,.08,.8,PI/2);
  t.box(1,'#05080a',0,1.7,36.14,3.8,3.5,.1);t.box(1,'#ffcf87',0,3.6,36.05,4.2,.16,.22,'beacon');
  t.box(0,'#56656c',0,.04,34.2,3.4,.08,2.4,'metal');t.sign(0,'Prora 7',0,4.35,36,PI,3.2);
  panel(t,0,0,-19.3,-18,PI/2,'Svuota gli schedari del carico');panel(t,0,0,.4,-34.2,0,'Svuota gli schedari del carico');panel(t,0,0,19.3,-13,-PI/2,'Svuota gli schedari del carico');
  panel(t,1,0,-19.3,3,PI/2,'Sblocca le gru a spallate');panel(t,1,0,19.3,-3,-PI/2,'Sblocca le gru a spallate');
  sealCart(t,2,0,[[15,16.6],[-10.6,16.6],[-10.6,22.4],[11,22.4],[11,29.6],[1,29.6]],'Distruggi il carrello dei Sigilli',240,1.55);
  for(const [x,z,s] of [[-19,-28,1],[19,-20,-1],[0,-13,1],[-19,-5,1],[19,2,-1],[-12,16,1],[12,16,-1],[-12,31,1],[12,31,-1],[-6,-32,1]])streetLamp(t,x,z,s);
  t.zone(0,'Deposito container',-20,20,-35,-10,false);t.zone(0,'Banchina delle gru',-20,20,-10,13,false);t.zone(0,'Molo',-20,20,13,35,false);
  t.sites(0,0,'Deposito',[[-19,-31],[-14,-20],[-7,-24],[0,-22],[7.4,-24],[13.8,-28],[13.8,-20],[7.4,-14],[-7,-13],[0,-31.6]]);
  t.sites(0,1,'Banchina',[[-18,-6],[-13,1],[-5,6],[0,-6.5],[5.4,3],[17,0],[17,10],[8,10.6],[-9,10.6]]);
  t.sites(0,2,'Molo',[[-18,16],[-10,24],[-17,31],[0,22],[10,18],[17,25],[11,31],[2.5,30]]);
  t.akAmmoSpawns.push(t.point(-7,0,-30),t.point(12,0,-4),t.point(-2,0,25));
 }};
L[5]={title:'La stiva',base:'vessel',fog:.056,
 light:{haze:0x1b2831,sky:2.5,lamp:1.8,reach:10.5,tint:0xffd9a0},
 goal:'Sabota i generatori della bolla, distruggi le casse di sigilli e sali in coperta.',
 enter:'Il portellone si chiude. Attraversa la nave dall’interno.',leave:'Sali la scala, in coperta',
 spawn:{x:0,z:23,yaw:PI},exit:{x:6.5,y:1,z:-15},gates:['Corridoi','Stiva centrale','Ponte scoperto'],exitGate:true,share:[.34,.62,1],
 names:['Sala macchine','Corridoi di servizio','Stiva centrale','Scala'],
 sector:(x,z,y)=>y>.1||x>-5&&x<5&&z>-17&&z<-13?3:z>4.4?0:z>-11.5?1:2,
 build(t){
  barrier(t,0,'x',-10,10,4.4,0,2.6,'Corridoi','#4b616d');barrier(t,0,'x',-10,10,-11.5,-7.4,2.6,'Stiva centrale','#4b616d');
  panel(t,1,0,-9.5,-1,PI/2,'Sabota i generatori');panel(t,1,0,9.5,-1,-PI/2,'Sabota i generatori');
  sealCrate(t,2,0,-7,-24.4);sealCrate(t,2,0,7.6,-23.6);sealCrate(t,2,0,1,-19.6);sealCrate(t,2,0,8.2,-14.4);
  for(const [x,z] of [[-3,-24.6],[-1.9,-25],[4.2,-25.2],[9,-19],[-9,-20]])crate(t,0,x,z,1);
  t.sites(0,0,'Sala macchine',[[-2,12],[3,16],[-6.4,13.4],[6.4,13.4],[-8.8,9.8],[8.8,9.8],[0,7]]);
  t.sites(0,1,'Corridoi',[[-7,1.4],[7,1.4],[-8,-6.6],[8,-7],[0,-8],[-2,-1],[2,2.4]]);
  t.sites(0,2,'Stiva',[[-8.4,-18],[8,-19.6],[0,-22.4],[-7.4,-21.4],[4.6,-20],[-4,-20.4],[7.4,-12.8]]);
  t.akAmmoSpawns.push(t.point(-8,0,-16),t.point(7,0,9.6),t.point(1,0,14));
 }};
L[6]={title:'Ponte e prua',base:'vessel',storey:1,fog:.025,
 wet:true,light:{haze:0x22303c,sky:2.4,lamp:1.5,reach:10},
 goal:'Trasmetti l’SOS dalla plancia, distruggi l’ultimo carico e arriva a prua.',
 enter:'Sei in coperta. Arriva fino a prua.',leave:'Cala la scialuppa a prua',
 spawn:{x:6.7,z:-15,yaw:0},exit:{x:0,z:24},gates:['Prua'],share:[.5,1],
 names:['Ponte scoperto','Prua'],
 sector:(x,z,y)=>y<2?9:z<3.7?0:1,
 build(t){
  barrier(t,1,'x',-10,10,3.7,0,2.8,'Prua','#51626b',2.8);
  t.task(0,'hold',0,t.H,-18,'Trasmetti l’SOS dalla plancia',lit(t,lamp(t,1,0,t.H+2.95,-19.05)));
  sealCrate(t,1,1,-3.4,16.4);sealCrate(t,1,1,3.4,16.4);sealCrate(t,1,1,2.6,20.6);
  t.sites(1,0,'Ponte',[[8,-23],[-8,-22],[-8,-11],[8.6,-5],[-8,1.4],[0,-10],[8.6,-9.4],[0,-24.8]]);
  t.sites(1,1,'Prua',[[8,7],[5.7,10.6],[-5,11.6],[0,20],[0,12],[-8.6,10],[2.4,6]]);
  t.akAmmoSpawns.push(t.point(-7,t.H,-15),t.point(0,t.H,16));
 }};
L[7]={title:'Il garage',W:19,D:32,H:3.8,indoor:true,fog:.045,
 light:{haze:0x282e32,sky:3.3,lamp:1.8,reach:11.5,tint:0xf2f3e6},
 goal:'Attraversa il parcheggio, spacca le valvole e scappa prima che la caldaia esploda.',
 enter:'Le bolle portano alla Compagnia. Entra dal garage.',leave:'Prendi l’ascensore, sali al CED',
 spawn:{x:-12,z:-29.4,yaw:0},exit:{x:0,z:29.6},gates:['Locale pompe','Sala macchine'],share:[.36,.68,1],
 names:['Parcheggio','Locale pompe','Sala macchine'],
 escape:{stage:1,seconds:32,text:'La caldaia esplode',done:'Salvo per un soffio'},
 sector:(x,z)=>z<-6?0:z<9?1:2,
 floor:{1:['#5d666b','plaster']},ceiling:'#4c565c',edge:{col:'#68757c',type:'plaster'},
 build(t){
  t.paint(0,-17,17,-31,-6);t.paint(0,-13,13,-6,9);t.paint(0,-10,10,9,31);t.boundaries(0);
  barrier(t,0,'x',-13,13,-6,9,3,'Locale pompe','#4f5c64');barrier(t,0,'x',-10,10,9,-6.4,2.8,'Sala macchine','#4f5c64');
  const tones=['#7c2f2a','#33506b','#9aa1a3','#2f4a3a','#6b6250'];
  let i=0;
  for(const z of [-26,-18.4,-10.8])for(const x of [-14.4,-6.6,-2.6,2.6,6.6,14.4]){
   for(const s of [-1,1])t.box(0,'#d8c36a',x+s*1.5,.006,z,.09,.012,4.8);
   if((i++*7)%4!==1)car(t,0,x,z,true,tones[i%5],i%7===3);
  }
  for(const x of [-10.4,0,10.4])for(const z of [-28,-22,-14.6,-8.4]){column(t,0,x,z,.7,'#87908f');t.box(0,'#d8a63c',x,.7,z,.74,.5,.74,'metal')}
  for(const x of [-10.4,0,10.4])for(const z of [-25,-17,-10])t.lightFixture(0,x+1.6,z,t.H-.3,'Parcheggio');
  t.shape(0,'box','plaster','#727b7d',-14,.0,-30.6,5,.05,1.2);t.box(0,'#ffcf87',-12,t.H-.3,-30.8,4.4,.12,.2,'beacon');t.sign(0,'Compagnia  P-1',-12,2.7,-30.86,0,3);
  // Locale pompe: tubi, macchine e tre valvole da chiudere.
  t.engine(0,-6.4,1.6);t.engine(0,5.6,1.4);
  for(const s of [-1,1])pipes(t,0,s*12.4,-6,9,[2.2,2.7,3.1],'#a4512f');
  for(const x of [-9,-3,3,9])t.shape(0,'cyl','metal',x%2?'#8b5a35':'#6b787c',x,t.H-.5,1.5,.3,14.6,.3,PI/2);
  valve(t,1,0,-12.3,-2.6,PI/2,'Spacca le valvole del vapore');valve(t,1,0,12.3,5.4,-PI/2,'Spacca le valvole del vapore');valve(t,1,0,0,8.3,PI,'Spacca le valvole del vapore');
  t.vapour(0,[[-6.4,1.6],[5.6,1.4],[-12,-2.6],[12,5.4],[0,6.6]]);
  for(const [x,z] of [[-8,-3.6],[8,-3.6],[0,0],[-8,6],[8,6]])t.lightFixture(0,x,z,t.H-.8,'Pompe');
  // Quadri elettrici, trasformatori e porta dell'ascensore.
  for(const s of [-1,1]){
   for(let j=0;j<5;j++){t.solidBox(0,'#33454f',s*9.3,0,12.6+j*2.7,1,2.3,1.6,'metal');for(let r=0;r<4;r++)t.box(0,r===1?'#ffc444':'#5fdae3',s*8.77,.9+r*.3,12.6+j*2.7,.03,.06,.9,'glow')}
   t.solidBox(0,'#3e4b45',s*4.2,0,17.2,2.2,2.1,2.2,'metal');for(let j=0;j<4;j++)t.box(0,'#5b6a62',s*4.2,.35+j*.46,17.2,2.32,.12,2.32,'metal');
   t.solidBox(0,'#24323a',s*1.62,0,30.6,.6,t.H,.4,'metal');
  }
  t.box(0,'#75868d',-.66,1.45,30.75,1.3,2.9,.12,'metal');t.box(0,'#75868d',.66,1.45,30.75,1.3,2.9,.12,'metal');
  t.box(0,'#6cd2ef',0,3.02,30.6,2.7,.08,.1,'beacon');t.sign(0,'Ascensore',0,3.35,30.5,PI,2.2);
  for(const z of [12,20,27])for(const x of [-5,5])t.lightFixture(0,x,z,t.H-.3,'Sala macchine');
  t.zone(0,'Parcheggio',-17,17,-31,-6);t.zone(0,'Locale pompe',-13,13,-6,9);t.zone(0,'Sala macchine',-10,10,9,31);
  t.sites(0,0,'Parcheggio',[[-16.2,-22],[16.2,-22],[-4.6,-22],[4.6,-14.6],[12,-28.6],[-12,-14.6],[16.2,-8],[0,-30],[-8,-8]]);
  t.sites(0,1,'Pompe',[[-11,-4.6],[2.6,-4.4],[-11,7.4],[10.6,7.6],[0,4.4],[0,-1.6]]);
  t.sites(0,2,'Sala macchine',[[0,13],[-7,21.6],[7,21.6],[-6,28.6],[6,28.6],[0,23],[7,12]]);
  t.akAmmoSpawns.push(t.point(8.4,0,-22),t.point(-9.6,0,5),t.point(0,0,20));
 }};
L[8]={title:'La server farm',base:'tower',storey:1,fog:.056,
 light:{haze:0x18262f,sky:1.9,lamp:1.35,reach:10,tint:0xd8ecff},
 goal:'Manda in corto il CED e difendi la copia delle prove tra i server.',
 enter:'Qui ci sono le prove. Copiale.',leave:'Raggiungi le scale del laboratorio',
 spawn:{x:0,z:-9.4,yaw:PI/2},exit:{x:0,z:15.9},gates:['CED'],share:[.28,1],
 names:['Ingresso CED','Server farm'],
 sector:(x,z)=>z<-7.72?0:1,
 build(t){
  barrier(t,1,'x',-14,14,-7.72,0,2.6,'CED','#33485a');
  panel(t,0,1,-12.4,-12.4,PI/2,'Manda in corto il CED');panel(t,0,1,12.4,-12.4,-PI/2,'Manda in corto il CED');
  t.task(1,'hold',2.5,t.H,1.1,'Copia le prove, resta vicino ai server',lit(t,lamp(t,1,2.5,t.H+2.7,1.1)));
  t.box(1,'#ffcf87',0,t.H+2.95,16.84,2.6,.12,.12,'beacon');t.sign(1,'Laboratorio',0,t.H+3.25,16.8,PI,2.2);
  t.box(1,'#6f8290',0,t.H+1.4,16.86,2.4,2.8,.08,'metal');
  t.sites(1,0,'Ingresso CED',[[-11.4,-15.4],[11,-15.4],[-8.4,-11.4],[8.4,-12.2],[4,-15.6],[-4.4,-15.6]]);
  t.sites(1,1,'Server farm',[[-12.4,1],[12.4,1],[-7.5,7.2],[7.5,-6.4],[-10,12.6],[10,12.6],[2.5,12],[-2.5,-6.2],[2.5,8.6]]);
  t.akAmmoSpawns.push(t.point(3,t.H,8.8),t.point(-12.4,t.H,-3));
 }};
L[9]={title:'Laboratorio attico',base:'tower',storey:2,fog:.056,
 light:{haze:0x1b272c,sky:1.9,lamp:1.35,reach:10,tint:0xe4f0ff},
 goal:'Entra nel laboratorio, distruggi l’inchiostro e scappa prima dell’autodistruzione.',
 enter:'Qui producono l’inchiostro dei Sigilli. Distruggilo.',leave:'Ascensore per il tetto: l’elicottero aspetta',
 spawn:{x:0,z:15.4,yaw:PI},exit:{x:0,z:-9.7},gates:['Laboratorio'],share:[.34,1],
 names:['Uffici vetrati','Laboratorio'],
 escape:{stage:'exit',seconds:40,siege:8,text:'Autodistruzione',done:'Fuori prima del botto'},
 sector:(x,z)=>z>8.6?0:1,
 build(t){
  barrier(t,2,'x',-13,13,8.6,0,2.6,'Laboratorio','#33485a');
  const y=2*t.H;
  for(const [x,z] of [[-4.6,5.9],[4.6,5.9],[-4.6,-5.9],[4.6,-5.9]])breakable(t,1,2,x,z,'Distruggi le capsule d’inchiostro',()=>{
   t.cyl(2,'#2a3a44',x,y+.18,z,1.15,.36,1.15,'metal');t.cyl(2,'#2a3a44',x,y+2.35,z,1.15,.3,1.15,'metal');
   t.cyl(2,'#d99a1e',x,y+1.25,z,.72,1.7,.72,'glow');t.cyl(2,'#9fd6de',x,y+1.27,z,.98,1.85,.98,'glass');
  },1.05,2.5,85,'glass_tech');
  t.sites(2,0,'Uffici',[[-10,14.4],[10,14.4],[-8,10.6],[8.4,10.6],[-11.6,11.6]]);
  t.sites(2,1,'Laboratorio',[[-11.6,-14],[11,-14],[-8.6,-7],[8.6,-7],[-12,1],[12,1],[-8.4,6.4],[8.4,6.4]]);
  t.akAmmoSpawns.push(t.point(2.6,y,7.3),t.point(-3,y,-7.6));
 }};
L[10]={title:'Il viale',W:25,D:44,H:4.6,indoor:false,fog:.024,
 wet:true,light:{haze:0x2a3240,sky:4.6,lamp:1.9,reach:12},
 goal:'Supera due barricate e arriva alla piazza del Parlamento.',
 enter:'Il voto è stanotte. Risali il viale.',leave:'Sali i gradini ed entra in Parlamento',
 spawn:{x:0,z:-41,yaw:0},exit:{x:0,z:39.6},gates:['Prima barricata','Piazza'],share:[.32,.64,1],
 names:['Viale sud','Barricate','Piazza del Parlamento'],
 sector:(x,z)=>z<-14?0:z<14?1:2,
 floor:{3:['#3c4145','plaster'],4:['#6a6862','matte']},edge:{col:'#6d675e',type:'plaster',h:3.4},
 build(t){
  t.paint(0,-14,14,-43,43,t.STONE);t.paint(0,-14,-9,-43,14,t.DECK);t.paint(0,9,14,-43,14,t.DECK);t.paint(0,-20,20,14,43,t.DECK);
  t.boundaries(0);
  for(let z=-41;z<14;z+=3.4)t.box(0,'#cfc9ae',0,.006,z,.18,.012,1.7);
  for(const s of [-1,1])t.box(0,'#a9a392',s*9,.05,-14.5,.26,.1,57,'plaster');
  skyline(t,[-14.1,14.1],-40,12,7.4,2);skyline(t,[-20.2,20.2],19,42,7.6,5);
  for(const [x,z,a,b] of [[-5,-33,1,1],[6,-27,0,0],[-6.6,-20,1,0],[4.4,-18.6,0,1],[7,-6,1,1],[-4,-3,0,1],[-7.4,8,1,0]])car(t,0,x,z,!!a,'#5d2d29',!!b);
  // Barricate: new jersey, transenne e fuochi nei bidoni.
  barrier(t,0,'x',-14,14,-14,-5,3,'Prima barricata','#57524b',2.9,'plaster');barrier(t,0,'x',-14,14,14,4,3.2,'Piazza','#57524b',2.9,'plaster');
  for(const [x,z] of [[2,-30],[-2.4,-24],[1.4,-8],[-1.4,3],[5.6,4.4],[-9.6,-9.6]]){t.solidBox(0,'#9a958a',x,0,z,2.3,.95,.55,'plaster');t.box(0,'#b3352c',x,.7,z,2.32,.16,.57)}
  for(const [x,z] of [[-8,-36],[8,-21],[-3,-11],[8,9],[-8,1]]){barrel(t,0,x,z,'#3a2a22');t.fire(0,x,.95,z)}
  for(const [x,z] of [[-10.6,-4],[10.6,-9],[10.6,7]])breakable(t,1,0,x,z,'Zittisci gli altoparlanti',y=>{
   t.cyl(0,'#30363a',x,y+1.2,z,.14,2.4,.14,'metal');
   for(const s of [-1,1]){t.shape(0,'hex','metal','#5a666b',x+s*.26,y+2.2,z,.62,.5,.62,0,0,PI/2);t.box(0,'#ffc53a',x+s*.54,y+2.2,z,.04,.16,.16,'glow')}
  },.6,2.5,55,'metal');
  for(let z=-38;z<13;z+=9){streetLamp(t,-9.6,z,1);streetLamp(t,9.6,z+4.5,-1)}
  // Facciata del Parlamento in fondo, sempre visibile come meta.
  for(let i=0;i<4;i++)t.box(1,'#cbb995',0,.12+i*.24,42.3+i*.35,40-i*.6,.24,1.4,'plaster');
  t.box(1,'#d9c69f',0,6,45,42,12,2,'plaster');t.box(1,'#e5d5b0',0,10.4,43.4,42,1.1,1.8,'plaster');
  for(const x of [-17,-12.5,-8,-3.6,3.6,8,12.5,17]){t.cyl(1,'#efe0bc',x,5.2,42.9,1.15,9.4,1.15,'plaster');t.cyl(1,'#ffca7a',x,.9,42.5,1.4,.1,1.4,'beacon')}
  t.box(1,'#4d2417',0,2.5,43.92,3.6,5,.2,'walnut');t.box(1,'#ffd08a',0,5.15,43.8,3.9,.14,.2,'beacon');t.sign(0,'Kuvendi',0,10.4,42.4,PI,7);
  for(const x of [-6,6]){streetLamp(t,x*2,19,0);flags(t,x,42,PI);t.plant(0,x*2.6,40.6)}
  for(const [x,z] of [[-10,27],[10,27],[0,25]]){t.solidBox(0,'#8d877a',x,0,z,2.6,.8,2.6,'plaster');t.cyl(0,'#3f5a3a',x,1.3,z,2,1,2)}
  streetLamp(t,-8,33,1);streetLamp(t,8,33,-1);
  t.streamer?.(0,0,4.1,-27,8);t.streamer?.(0,0,4.1,5,8);t.streamer?.(0,0,4.3,22,9);
  t.zone(0,'Viale sud',-14,14,-43,-14,false);t.zone(0,'Barricate',-14,14,-14,14,false);t.zone(0,'Piazza del Parlamento',-20,20,14,43,false);
  t.sites(0,0,'Viale',[[-12,-30],[12,-34],[-12,-18],[12,-23.6],[0,-27],[-1,-17],[12,-16.4]]);
  t.sites(0,1,'Barricate',[[-12.4,-11],[12.4,-11.6],[-12,4],[12.4,3],[0,-6],[3.6,9.6],[-3,11.6],[-12,11.6]]);
  t.sites(0,2,'Piazza',[[-18,17],[18,17],[-17,30],[17,30],[-5,37],[6,37],[0,20.4],[-12,37]]);
  t.akAmmoSpawns.push(t.point(-12,0,-24),t.point(4,0,0),t.point(5,0,24));
 }};
L[11]={title:'Atrio e corridoi',W:21,D:36,H:4.8,indoor:true,fog:.036,
 light:{haze:0x2c241c,sky:2.0,lamp:1.6,reach:12.5},
 goal:'Sabota le porte dei corridoi e ferma il carrello delle schede false.',
 enter:'Sei dentro. Attraversa i corridoi del potere.',leave:'Scendi negli archivi',
 spawn:{x:0,z:-33,yaw:0},exit:{x:-11.6,z:32.6},gates:['Corridoi','Passi perduti'],share:[.3,.68,1],
 names:['Atrio','Corridoi','Sala dei passi perduti'],
 sector:(x,z)=>z<-16?0:z<13?1:2,
 floor:{1:['#a59a87','plaster'],7:['#7e2531','matte']},ceiling:'#8d7f69',edge:{col:'#b49f7c',type:'plaster'},
 build(t){
  t.paint(0,-14,14,-35,-16);t.paint(0,-18,18,-16,13);t.paint(0,-15,15,13,35);t.boundaries(0);
  const wood='#6d3524',brass='#cf9d4e';
  t.rug(0,0,-25.5,3.2,18);
  for(const x of [-9,-4.6,4.6,9])for(const z of [-31,-25,-19.4]){t.cyl(0,'#dccaa2',x,t.H/2,z,.72,t.H,.72,'plaster');for(const y of [.2,t.H-.3])t.box(0,brass,x,y,z,1,.3,1,'metal');t.addSolid(x,0,z,.72,t.H,.72)}
  t.solidBox(0,wood,-10.6,0,-28,1.1,1.1,5,'walnut');t.solidBox(0,wood,10.6,0,-28,1.1,1.1,5,'walnut');
  for(const s of [-1,1]){t.solidBox(0,'#59656b',s*2.7,0,-20.2,.5,2.1,.9,'metal');t.box(0,'#5cd08a',s*2.7,1.9,-20.68,.3,.08,.03,'glow')}
  barrier(t,0,'x',-14,14,-16,0,2.8,'Corridoi','#8a6f4c',0,'plaster');
  t.box(0,'#8a6f4c',-16,t.H/2,-16,4,t.H,.24,'plaster');
  // Tre file di uffici sfalsate: il corridoio piega a S invece di tirare dritto.
  const office=(x1,x2,z1,z2,door)=>{
   t.wall(0,'z',z1,z2,x1,'#b99f78');t.wall(0,'z',z1,z2,x2,'#b99f78');
   for(const [z,s] of [[z1,-1],[z2,1]]){
    if(door===s){const m=(x1+x2)/2;t.wall(0,'x',x1,m-1.1,z,'#b99f78');t.wall(0,'x',m+1.1,x2,z,'#b99f78');for(const d of [-1.1,1.1])t.box(0,wood,m+d,1.3,z,.16,2.6,.26,'walnut');t.box(0,wood,m,2.62,z,2.36,.16,.26,'walnut')}
    else t.wall(0,'x',x1,x2,z,'#b99f78');
   }
   t.desk(0,(x1+x2)/2+1.6,(z1+z2)/2,-door);t.cabinet(0,x1+1.1,(z1+z2)/2,1.7,.6,1.7,wood);
   t.lightFixture(0,(x1+x2)/2,(z1+z2)/2,t.H-.4,'Ufficio');
  };
  office(-14.6,-3.6,-12.4,-6.4,1);office(3.6,18,-12.4,-6.4,1);
  office(-18,-8,-3,3.4,1);office(-4.4,8.6,-3,3.4,-1);
  office(-14,-3,6.6,11,-1);office(3,14.4,6.6,11,-1);
  for(const [x,z] of [[0,-14],[-12,-14],[12,-14],[0,-9],[-12,-4.8],[0,-4.8],[12,-4.8],[13,0],[-6.2,0],[-12,5],[0,5],[12,5],[0,9]]){t.lightFixture(0,x,z,t.H-.3,'Corridoi')}
  t.rug(0,0,-14.1,30,1.8);t.rug(0,0,-4.7,32,1.6);t.rug(0,0,5,32,1.6);
  panel(t,1,0,17.4,0,-PI/2,'Sabota le porte di sicurezza');panel(t,1,0,-17.4,-9,PI/2,'Sabota le porte di sicurezza');panel(t,1,0,17.4,9,-PI/2,'Sabota le porte di sicurezza');
  sealCart(t,2,0,[[-4.4,16],[-4.4,31],[4.4,31],[4.4,16]],'Ferma il carrello delle schede false',300,1.35,true);
  barrier(t,0,'x',-18,18,13,0,2.8,'Passi perduti','#8a6f4c',0,'plaster');
  t.rug(0,0,24,4,20);
  for(const x of [-8.4,8.4])for(const z of [17,23,29]){t.cyl(0,'#dccaa2',x,t.H/2,z,.86,t.H,.86,'plaster');for(const y of [.25,t.H-.3])t.box(0,brass,x,y,z,1.16,.36,1.16,'metal');t.addSolid(x,0,z,.86,t.H,.86)}
  for(const s of [-1,1])for(const z of [18,25.4]){t.solidBox(0,'#7e2531',s*13.6,0,z,1.1,.5,3.4,'matte');t.box(0,'#93303d',s*14.1,.8,z,.22,.7,3.4)}
  for(const x of [-11,0,11])for(const z of [16.6,24,31])t.lightFixture(0,x,z,t.H-.3,'Passi perduti');
  for(const x of [-10,10]){flags(t,x,-34.7,0);t.plant(0,x*1.25,14.6)}
  t.box(0,'#17120e',-11.6,.012,33.6,3.4,.02,2);for(const s of [-1,1])t.solidBox(0,brass,-11.6+s*1.85,0,33.6,.1,1,2.2,'metal');
  t.sign(0,'Archivi',-11.6,2.9,34.86,PI,2.1);t.box(0,'#ffcf87',-11.6,3.4,34.8,3,.1,.1,'beacon');
  t.zone(0,'Atrio',-14,14,-35,-16);t.zone(0,'Corridoi',-18,18,-16,13);t.zone(0,'Sala dei passi perduti',-15,15,13,35);
  t.sites(0,0,'Atrio',[[-12.6,-33],[12.6,-33],[-12.6,-18],[12.6,-18],[0,-22],[-7,-28],[7,-22]]);
  t.sites(0,1,'Corridoi',[[-16.6,-14.2],[16.6,-14.2],[0,-8],[-16.4,-4.8],[16,-4.6],[15.4,2],[-6.2,2],[-16,5],[16,5],[0,9.4],[-16,9.6]]);
  t.sites(0,2,'Passi perduti',[[-10.6,16],[10.8,16],[0,18],[-5,27],[5,27],[13,32],[0,32.6],[-13,29]]);
  t.akAmmoSpawns.push(t.point(-4,0,-17.8),t.point(10,0,0),t.point(5,0,21));
 }};
L[12]={title:'Archivi dei Sigilli',W:17,D:29,H:4,indoor:true,fog:.054,
 light:{haze:0x24221f,sky:2.2,lamp:1.6,reach:10.5},
 goal:'Forza le cassette delle chiavi e distruggi i Sigilli nel caveau.',
 enter:'I contratti sono qui sotto. Distruggi i Sigilli.',leave:'Montacarichi: porta dritto in aula',
 spawn:{x:-12,z:-26.4,yaw:0},exit:{x:0,z:26.4},gates:['Caveau'],share:[.45,1],
 names:['Archivio','Caveau'],
 sector:(x,z)=>z<0?0:1,
 floor:{1:['#4d5150','plaster']},ceiling:'#3b3f40',edge:{col:'#5c6263',type:'plaster'},
 build(t){
  t.paint(0,-15,15,-28,0);t.paint(0,-12,12,0,28);t.boundaries(0);
  const shelf=(x,z,len)=>{
   t.solidBox(0,'#4b3a2a',x,0,z,len,2.5,.72,'walnut');
   for(let r=0;r<4;r++)for(let j=0;j<len/.42-1;j++){
    const c=['#8a7652','#6d4a3a','#5b6a68','#94866a','#7a2f2b'][Math.abs(j*3+r*7+Math.round(x+z))%5];
    for(const s of [-1,1])t.box(0,c,x-len/2+.36+j*.42,.42+r*.58,z+s*.34,.34,.4+.06*((j+r)%2),.1);
   }
  };
  // Scaffali sfalsati: corsie strette, visuale corta.
  for(const [x,z,l] of [[-5.4,-24,11],[9.6,-24,8],[-9.8,-20,9],[4.4,-20,13],[-4.6,-16,13],[10.6,-16,7],[-10,-12,8],[3.6,-12,12],[-5.2,-8,12],[9.4,-8,9],[-10.4,-4,7],[4.8,-4,8]])shelf(x,z,l);
  for(const x of [-12,-4,4,12])for(const z of [-26,-18,-10,-2])t.lightFixture(0,x,z,t.H-.4,'Archivio');
  panel(t,0,0,14.3,-20,-PI/2,'Forza le cassette delle chiavi');panel(t,0,0,-14.3,-8,PI/2,'Forza le cassette delle chiavi');panel(t,0,0,13.2,-.7,PI,'Forza le cassette delle chiavi');
  barrier(t,0,'x',-15,15,0,0,2.8,'Caveau','#535d61');
  for(const x of [-6.4,6.4])for(const z of [6,14,22])column(t,0,x,z,1,'#6c7375');
  for(let i=0;i<9;i++)for(const s of [-1,1]){
   t.solidBox(0,'#4d585d',s*11.4,0,2.4+i*2.7,1,2.6,2.2,'metal');
   for(let r=0;r<4;r++)for(const d of [-.52,.52]){t.box(0,'#6f7b80',s*10.87,.5+r*.56,2.4+i*2.7+d,.03,.46,.92,'metal');t.box(0,'#c79a48',s*10.84,.5+r*.56,2.4+i*2.7+d,.03,.08,.08,'metal')}
  }
  for(const [x,z] of [[-3.4,8],[3.4,8],[-3.4,18],[3.4,18]])breakable(t,1,0,x,z,'Distruggi i Sigilli originali',y=>{
   t.box(0,'#777d7c',x,y+.5,z,.9,1,.9,'plaster');t.box(0,'#c79a48',x,y+1.02,z,1,.06,1,'metal');
   t.cyl(0,'#ffb82e',x,y+1.34,z,.52,.5,.52,'glow');t.shape(0,'ring','metal','#e8bb5c',x,y+1.36,z,.8,.8,.8,PI/2);
  },.95,1.6,90,'wood');
  t.rug(0,0,13,3,24);
  for(const z of [4,11,18,25])for(const x of [-4,4])t.lightFixture(0,x,z,t.H-.4,'Caveau');
  for(const s of [-1,1])t.solidBox(0,'#2c363b',s*1.8,0,27.6,.5,t.H,.4,'metal');
  t.box(0,'#6f7d83',0,1.5,27.8,3,3,.1,'metal');t.box(0,'#ffcf87',0,3.1,27.6,3.1,.1,.12,'beacon');t.sign(0,'Aula',0,3.5,27.5,PI,1.8);
  t.zone(0,'Archivio',-15,15,-28,0);t.zone(0,'Caveau',-12,12,0,28);
  t.sites(0,0,'Archivio',[[13.6,-26.4],[-13.6,-18],[0,-22],[13.4,-14],[-13.2,-14],[0,-14],[0,-10],[-13.4,-1.8],[0,-2],[13.4,-6]]);
  t.sites(0,1,'Caveau',[[-9,3],[9,3],[-9,12],[9,12],[-9,25.6],[9,25.6],[0,21.6],[0,5]]);
  t.akAmmoSpawns.push(t.point(0,0,-18),t.point(0,0,11));
 }};
L[13]={title:'Emiciclo',base:'chamber',goal:'Occupa la tribuna, blocca il voto e sconfiggi i due boss.',
 light:{haze:0x231c19,sky:1.5,lamp:1.2,reach:10},
 enter:'Ferma il voto. Poi tocca a Idramo.',leave:'Esci: il Parlamento è libero',
 gates:[],share:[1],names:['Aula'],
 chamberTasks:t=>t.task(0,'hold',0,0,5.4,'Occupa la tribuna e blocca il voto',null)};
for(const l of L)if(l)l.level=L.indexOf(l);
host.UTStages={levels:L,KINDS,BLOW,get:n=>L[n]||null,titles:L.slice(1).map(l=>l.title)};
})(typeof window==='undefined'?globalThis:window);
