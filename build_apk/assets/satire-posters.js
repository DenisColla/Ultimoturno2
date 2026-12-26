/* Manifesti, striscioni e schermi della propaganda: una sola tavola disegnata sul momento e
 * una sola chiamata di disegno per piano e per tipo. Solo scena: nessun ingombro, nessuna regola di gioco.
 * I personaggi e i partiti sono di fantasia. */
(function(host){
'use strict';
const SIZE=1024,F="'Barlow Condensed',Impact,sans-serif";
// Posto di ogni pezzo nella tavola: x, y, larghezza, altezza in pixel.
const CELLS=[];
for(let i=0;i<8;i++)CELLS.push([(i%4)*256,(i>>2)*360,256,360]);
for(let i=0;i<2;i++)CELLS.push([0,720+i*84,1024,84]);
for(let i=0;i<3;i++)CELLS.push([i*240,888,240,136]);
const BANNER=8,SCREEN=10;
const PEOPLE={
 idramo:{skin:'#c89468',hair:'',beard:'#dba52f',suit:'#8f6a1c',shirt:'#141016',tie:'#ffcf4a',brow:7},
 saliveriscia:{skin:'#d3b29c',hair:'#d8dee6',suit:'#1c2f63',shirt:'#eef3f8',tie:'#54b7d3',brow:4}
};
function face(g,x,y,s,who){
 const p=PEOPLE[who];
 g.fillStyle=p.suit;g.beginPath();g.moveTo(x-92*s,y+150*s);g.quadraticCurveTo(x-84*s,y+72*s,x-28*s,y+62*s);g.lineTo(x+28*s,y+62*s);g.quadraticCurveTo(x+84*s,y+72*s,x+92*s,y+150*s);g.fill();
 g.fillStyle=p.shirt;g.beginPath();g.moveTo(x-26*s,y+60*s);g.lineTo(x,y+118*s);g.lineTo(x+26*s,y+60*s);g.fill();
 g.fillStyle=p.tie;g.beginPath();g.moveTo(x-8*s,y+72*s);g.lineTo(x+8*s,y+72*s);g.lineTo(x+13*s,y+130*s);g.lineTo(x,y+148*s);g.lineTo(x-13*s,y+130*s);g.fill();
 g.fillStyle=p.skin;g.fillRect(x-17*s,y+34*s,34*s,32*s);g.beginPath();g.ellipse(x,y,46*s,60*s,0,0,7);g.fill();
 for(const d of [-1,1]){g.beginPath();g.ellipse(x+d*46*s,y+4*s,9*s,15*s,0,0,7);g.fill()}
 // La barba immersa nell'oro di Idramo, la cotonatura d'argento di Saliveriscia.
 if(p.beard){g.fillStyle=p.beard;g.beginPath();g.moveTo(x-46*s,y+4*s);g.quadraticCurveTo(x-34*s,y+20*s,x,y+16*s);g.quadraticCurveTo(x+34*s,y+20*s,x+46*s,y+4*s);g.quadraticCurveTo(x+44*s,y+66*s,x,y+82*s);g.quadraticCurveTo(x-44*s,y+66*s,x-46*s,y+4*s);g.fill()}
 else{g.fillStyle=p.hair;g.beginPath();g.ellipse(x,y-38*s,60*s,40*s,0,Math.PI*.92,.08*Math.PI);g.fill();
 g.beginPath();g.ellipse(x,y-34*s,49*s,33*s,0,Math.PI,0);g.quadraticCurveTo(x+34*s,y-40*s,x+4*s,y-37*s);g.quadraticCurveTo(x-34*s,y-32*s,x-49*s,y-20*s);g.fill()}
 for(const d of [-1,1]){
  g.fillStyle=p.beard||'#6d6a66';g.save();g.translate(x+d*19*s,y-17*s);g.rotate(d*.16);g.fillRect(-13*s,-3*s,26*s,p.brow*s);g.restore();
  g.fillStyle='#fff';g.beginPath();g.ellipse(x+d*18*s,y-5*s,9*s,5.5*s,0,0,7);g.fill();
  g.fillStyle='#16110f';g.beginPath();g.arc(x+d*18*s+3*s,y-5*s,4*s,0,7);g.fill();
 }
 g.fillStyle='rgba(90,40,20,.45)';g.beginPath();g.moveTo(x-3*s,y-4*s);g.lineTo(x+11*s,y+18*s);g.lineTo(x-7*s,y+18*s);g.fill();
 // Sorriso elettorale, con un dente d'oro.
 g.fillStyle='#fffdf4';g.beginPath();g.moveTo(x-25*s,y+26*s);g.quadraticCurveTo(x,y+32*s,x+25*s,y+24*s);g.quadraticCurveTo(x+4*s,y+52*s,x-25*s,y+26*s);g.fill();
 g.fillStyle='#e2ae2f';g.fillRect(x+5*s,y+30*s,7*s,8*s);
 g.strokeStyle='#5a2a1c';g.lineWidth=2.4*s;g.beginPath();g.moveTo(x-27*s,y+25*s);g.quadraticCurveTo(x,y+32*s,x+27*s,y+23*s);g.stroke();
}
function text(g,s,x,y,px,col,max,weight=800){g.font=weight+' '+px+'px '+F;g.fillStyle=col;g.fillText(s,x,y,max)}
function poster(g,i){
 const [X,Y,W,H]=CELLS[i],cx=X+W/2;
 const paper=(a,b)=>{const q=g.createLinearGradient(0,Y,0,Y+H);q.addColorStop(0,a);q.addColorStop(1,b);g.fillStyle=q;g.fillRect(X,Y,W,H)};
 const foot=(s,col='#1a2a3a',ink='#f3e7c4')=>{g.fillStyle=col;g.fillRect(X,Y+H-44,W,44);text(g,s,cx,Y+H-21,20,ink,W-22,700)};
 if(i===0){paper('#e9dcb8','#c9a65a');face(g,cx,Y+118,1.02,'idramo');text(g,'IDRAMO',cx,Y+258,62,'#15304a',W-24);text(g,'PER SEMPRE. ANCHE DOPO.',cx,Y+297,23,'#15304a',W-24,700);foot('Lista unica «Io con me»')}
 else if(i===1){paper('#dfe8e4','#8fb0b8');text(g,'PIÙ TETTI',cx,Y+52,58,'#15304a',W-24);
  g.fillStyle='#8a4a2c';for(let j=0;j<5;j++){g.fillRect(X+34+j*39,Y+214-j*24,34,34+j*24);g.beginPath();g.moveTo(X+28+j*39,Y+214-j*24);g.lineTo(X+51+j*39,Y+190-j*24);g.lineTo(X+74+j*39,Y+214-j*24);g.fill()}
  text(g,'per i miei appalti',cx,Y+284,33,'#15304a',W-24,700);foot('Cantiere fermo dal 1998')}
 else if(i===2){paper('#15304a','#0d1c2c');text(g,'VOTA',cx,Y+58,74,'#f0c74a',W-24);
  g.fillStyle='#e9dcb8';g.fillRect(cx-58,Y+130,116,98);g.fillStyle='#0b141d';g.fillRect(cx-36,Y+138,72,8);g.save();g.translate(cx,Y+122);g.rotate(-.16);g.fillStyle='#fff';g.fillRect(-26,-28,52,42);g.strokeStyle='#15304a';g.lineWidth=7;g.beginPath();g.moveTo(-14,-10);g.lineTo(-3,2);g.lineTo(16,-20);g.stroke();g.restore();
  text(g,'ABBIAMO GIÀ',cx,Y+262,36,'#fff',W-24);text(g,'SCRUTINATO PER TE',cx,Y+295,28,'#fff',W-24,700);foot('Seggi aperti fino a ieri','#f0c74a','#15304a')}
 else if(i===3){paper('#f3efe4','#d8d0ba');text(g,'ONESTÀ*',cx,Y+128,72,'#2c5a44',W-20);g.fillStyle='#2c5a44';g.fillRect(X+30,Y+176,W-60,5);
  text(g,'*salvo esaurimento scorte',cx,Y+212,21,'#333',W-24,600);text(g,'Offerta non cumulabile',cx,Y+242,18,'#555',W-24,600);text(g,'con altri processi',cx,Y+264,18,'#555',W-24,600);foot('Partito della Convenienza','#2c5a44')}
 else if(i===4){paper('#9cc4d6','#2a6b8c');face(g,cx,Y+118,1.02,'saliveriscia');text(g,'SALIVERISCIA',cx,Y+252,44,'#fff',W-20);text(g,'IL MARE È SUO.',cx,Y+282,23,'#fff',W-24,700);text(g,'IL CONTO È TUO.',cx,Y+304,23,'#ffe08a',W-24,700);foot('Concessione di 999 anni')}
 else if(i===5){paper('#f0c74a','#d79a2a');text(g,'LAVORO',cx,Y+58,70,'#15304a',W-24);text(g,'PER TUTTI',cx,Y+108,50,'#15304a',W-24);
  for(let j=0;j<6;j++){const px=X+44+(j%3)*84,py=Y+158+(j>>1>0&&j>2?64:0);g.fillStyle='#15304a';g.beginPath();g.arc(px,py,16,0,7);g.fill();g.fillRect(px-22,py+16,44,26)}
  text(g,'i miei cugini',cx,Y+292,40,'#7a1f1f',W-24);foot('Concorso già vinto')}
 else if(i===6){paper('#efece2','#dcd7c8');text(g,'TRASPARENZA',cx,Y+44,42,'#222',W-24);g.fillStyle='#111';
  for(let j=0;j<11;j++){g.fillRect(X+26,Y+82+j*20,70+(j*53)%90,11);g.fillRect(X+110+(j*53)%90,Y+82+j*20,W-140-(j*53)%90,11)}foot('Allegato completo: vedi sopra','#444')}
 else{paper('#d9c79b','#b2935a');text(g,'RICERCATI',cx,Y+44,58,'#3a2112',W-20);
  for(let j=0;j<3;j++){const px=X+52+j*76,py=Y+136;g.fillStyle='#8b6a3e';g.fillRect(px-32,py-52,64,112);g.fillStyle='#2b1a10';g.beginPath();g.ellipse(px,py-8,17,22,0,0,7);g.fill();g.beginPath();g.ellipse(px,py+48,28,30,0,Math.PI,0);g.fill();text(g,['EDO','SALO','AARON'][j],px,py+78,22,'#3a2112',68)}
  text(g,'Reato: non hanno firmato',cx,Y+252,22,'#3a2112',W-20,700);text(g,'Ricompensa: un condono',cx,Y+282,22,'#7a1f1f',W-20,700);foot('Compagnia dei Sigilli','#3a2112')}
 // Pieghe, colla e un angolo strappato: carta all'aperto, non cartelli nuovi.
 g.fillStyle='rgba(40,28,14,.13)';for(let j=1;j<4;j++)g.fillRect(X,Y+j*H/4,W,2);g.fillRect(X+W/2,Y,2,H);
 g.fillStyle='rgba(30,22,12,.30)';for(let j=0;j<7;j++)g.fillRect(X+(j*71+i*37)%(W-12),Y+(j*97+i*53)%(H-60),4+j%3*3,34);
 g.fillStyle='#4b453b';g.beginPath();const c=i%2?X+W:X,d=i%2?-1:1;g.moveTo(c,Y+H);g.lineTo(c+d*(36+i*5),Y+H);g.lineTo(c+d*18,Y+H-17);g.lineTo(c,Y+H-46-i*3);g.fill();
}
function draw(){
 const cv=document.createElement('canvas');cv.width=cv.height=SIZE;const g=cv.getContext('2d');if(!g)return null;
 g.textAlign='center';g.textBaseline='middle';
 for(let i=0;i<8;i++)poster(g,i);
 [['MILLE PROMESSE, NESSUNA FATTURA','#15304a','#f0c74a'],['GRAZIE IDRAMO PER IL SOLE DI OGGI','#e9dcb8','#15304a']].forEach(([s,bg,ink],i)=>{
  const [X,Y,W,H]=CELLS[BANNER+i];g.fillStyle=bg;g.fillRect(X,Y,W,H);g.fillStyle=ink;g.fillRect(X,Y+5,W,4);g.fillRect(X,Y+H-9,W,4);text(g,s,X+W/2,Y+H/2+2,60,ink,W-50);
 });
 [['DIRETTA','Inaugurato il tunnel di ieri'],['TG UNICO','Tutto bene. Tornate a casa'],['SONDAGGIO','Soddisfatti: 104%']].forEach(([a,b],i)=>{
  const [X,Y,W,H]=CELLS[SCREEN+i];const q=g.createLinearGradient(X,Y,X+W,Y+H);q.addColorStop(0,'#2b6f8c');q.addColorStop(1,'#123044');g.fillStyle=q;g.fillRect(X,Y,W,H);
  g.save();g.beginPath();g.rect(X,Y,W,H-30);g.clip();
  if(i<2)face(g,X+(i?170:74),Y+58,.62,'idramo');else for(let j=0;j<5;j++){g.fillStyle=j===4?'#f0c74a':'#8fd6ea';g.fillRect(X+24+j*42,Y+98-j*16,30,20+j*16)}
  g.restore();g.fillStyle='#f0c74a';g.fillRect(X,Y+H-32,W,32);text(g,b,X+W/2,Y+H-15,20,'#10202c',W-12,700);
  if(i<2)text(g,a,X+(i?64:172),Y+30,27,'#fff',112);else text(g,a,X+W/2-34,Y+22,26,'#fff',150);
 });
 return cv;
}
/* add(kind,x,y,z,yaw,width) raccoglie i pezzi; build() crea le mesh. remove(ref) toglie un manifesto
   dal muro che cade. `seed` sceglie sempre gli stessi manifesti per lo stesso livello. */
function create(T,options){
 const {layers,resources,clock,seed=1}=options,items=[];let n=seed;
 const NEXT={poster:()=>n++*3%8,banner:()=>BANNER+n++%2,screen:()=>SCREEN+n++%3};
 function add(kind,k,x,y,z,yaw,width,cell=-1){
  const c=cell>=0?cell:NEXT[kind](),[,,w,h]=CELLS[c],it={kind,k,x,y,z,yaw,w:width,h:width*h/w,c,mesh:null,at:0};items.push(it);return it;
 }
 function build(){
  if(!items.length||typeof document==='undefined')return;
  const cv=draw();if(!cv)return;
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;resources.push(map);
  const paper=new T.MeshStandardMaterial({map,roughness:.95,side:T.DoubleSide}),glass=new T.MeshBasicMaterial({map});
  glass.color.setScalar(.8);
  glass.onBeforeCompile=s=>{s.uniforms.time=clock;s.fragmentShader='uniform float time;\n'+s.fragmentShader.replace('#include <map_fragment>',
   '#include <map_fragment>\ndiffuseColor.rgb*=.86+.14*sin(vMapUv.y*2600.+time*7.)-.10*step(.985,fract(time*.37+vMapUv.y*7.));')};
  glass.customProgramCacheKey=()=>'ut-propaganda';resources.push(paper,glass);
  const groups=new Map();
  for(const it of items){const key=it.k+(it.kind==='screen'?'s':'p');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(it)}
  for(const list of groups.values()){
   const P=[],N=[],U=[],I=[];
   for(const it of list){
    const [X,Y,W,H]=CELLS[it.c],s=Math.sin(it.yaw),c=Math.cos(it.yaw),at=P.length/3;it.at=at;
    for(const [a,b] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){
     P.push(it.x+c*a*it.w,it.y+b*it.h,it.z-s*a*it.w);N.push(s,0,c);U.push((X+(a+.5)*(W-2)+1)/SIZE,1-(Y+(.5-b)*(H-2)+1)/SIZE);
    }
    I.push(at,at+1,at+2,at,at+2,at+3);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);
   const m=new T.Mesh(g,list[0].kind==='screen'?glass:paper);m.name='Propaganda';m.receiveShadow=true;layers[list[0].k].add(m);resources.push(g);
   for(const it of list)it.mesh=m;
  }
 }
 function remove(it){
  const p=it?.mesh?.geometry.attributes.position;if(!p)return;
  for(let i=0;i<4;i++)p.setXYZ(it.at+i,it.x,it.y,it.z);
  p.needsUpdate=true;it.mesh=null;
 }
 return {add,build,remove,items};
}
host.UTPosters={create,CELLS};
})(typeof window==='undefined'?globalThis:window);
