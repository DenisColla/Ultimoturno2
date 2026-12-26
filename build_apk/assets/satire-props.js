/* Oggetti politici distruttibili dei 13 livelli: casseforti nere, valigette, bancomat di partito,
   urne truccate, faldoni, altoparlanti, lampadari, timbratrici e il carrello dei Sigilli.
   Solo forme e posti: gli effetti sui nemici sono in combat-politics.js, la carta in paper-fx.js.
   L'ordine di costruzione è fisso, quindi i numeri degli oggetti coincidono sui due telefoni. */
(function(host){
'use strict';
const PI=Math.PI;
// satire: che cosa vola quando l'oggetto cede (chiavi di UTPaperFX.BURSTS) e come reagisce la folla.
const RULES=Object.freeze({
 safe:{hp:58,burst:'money',greed:3},
 atm:{hp:72,burst:'money',greed:3},
 briefcase:{hp:18,burst:'briefcase',greed:2.5},
 urn:{hp:26,burst:'ballots'},
 folders:{hp:30,burst:'contracts'},
 speaker:{hp:40,burst:'speaker'},
 stamp:{hp:110,burst:'stamp',seal:true},
 bench:{burst:'bench'},
 desk:{burst:'contracts'},
 panel:{burst:'contracts'},
 cargo:{burst:'stamp'},
 chandelier:{hp:24,drop:true}
});
function put(t,type,k,matter,draw,kind){
 const prop=t.registerProp(k,RULES[type].hp,matter,null,draw,kind);prop.satire=type;return prop;
}
const front=(x,z,facing,d)=>[x+Math.sin(facing)*d,z+Math.cos(facing)*d];
const wide=facing=>Math.abs(Math.cos(facing))>.5;
const make={
 safe(t,k,x,z,facing){
  const y=k*t.H,[fx,fz]=front(x,z,facing,.36);
  put(t,'safe',k,'metal',p=>{
   p.tint='#23272b';t.box(k,'#15181b',x,y+.5,z,.78,1,.7,'metal');
   const [dx,dz]=front(x,z,facing,.352);t.box(k,'#2b3136',dx,y+.52,dz,wide(facing)?.62:.03,.82,wide(facing)?.03:.62,'metal');
   t.shape(k,'ring','metal','#d8b04a',fx+Math.sin(facing)*.03,y+.56,fz+Math.cos(facing)*.03,.3,.3,.3,0,facing);
   t.box(k,'#ffd35c',fx,y+.86,fz,wide(facing)?.3:.03,.05,wide(facing)?.03:.3,'glow');
   t.addSolid(x,y,z,.78,1,.72);
  });
 },
 atm(t,k,x,z,facing){
  const y=k*t.H,w=wide(facing);
  put(t,'atm',k,'glass_tech',p=>{
   p.tint='#8e2430';t.box(k,'#8e2430',x,y+.92,z,w?.82:.58,1.84,w?.58:.82,'metal');
   const [sx,sz]=front(x,z,facing,.3);
   t.box(k,'#7fe0c8',sx,y+1.28,sz,w?.5:.03,.34,w?.03:.5,'glow');
   t.box(k,'#d9b257',sx,y+.98,sz,w?.42:.06,.05,w?.06:.42,'metal');
   t.box(k,'#11161a',sx,y+.72,sz,w?.46:.05,.09,w?.05:.46,'metal');
   t.box(k,'#ffd35c',x,y+1.92,z,w?.86:.6,.16,w?.6:.86,'glow');
   t.addSolid(x,y,z,w?.82:.6,1.98,w?.6:.82);
  });
  t.sign(k,'Banca del Partito',...(([a,b])=>[a,y+1.7,b])(front(x,z,facing,.305)),facing,.76);
 },
 briefcase(t,k,x,z,facing){
  const y=k*t.H,w=wide(facing);
  put(t,'briefcase',k,'fabric',p=>{
   p.tint='#5a3520';
   t.cyl(k,'#4b4f52',x,y+.27,z,.1,.54,.1,'metal');t.cyl(k,'#6a6f72',x,y+.55,z,.62,.04,.62,'metal');
   t.box(k,'#4a2a18',x,y+.75,z,w?.52:.16,.36,w?.16:.52,'walnut');
   t.box(k,'#d8b04a',x,y+.96,z,w?.17:.05,.05,w?.05:.17,'metal');
   for(const s of [-.15,.15])t.box(k,'#d8b04a',x+(w?s:0),y+.86,z+(w?0:s),w?.05:.18,.06,w?.18:.05,'metal');
   t.addSolid(x,y,z,.5,.98,.5);
  });
 },
 urn(t,k,x,z,facing){
  const y=k*t.H,w=wide(facing);
  put(t,'urn',k,'glass_tech',p=>{
   p.tint='#9ab6be';
   t.box(k,'#6d4a30',x,y+.34,z,w?.74:.56,.68,w?.56:.74,'walnut');
   t.box(k,'#f1ead6',x,y+.86,z,w?.52:.36,.3,w?.36:.52);
   t.box(k,'#b9d5da',x,y+.94,z,w?.62:.46,.52,w?.46:.62,'glass');
   t.box(k,'#8e2430',x,y+1.22,z,w?.66:.5,.05,w?.5:.66,'metal');
   t.box(k,'#0d0f10',x,y+1.25,z,w?.32:.05,.02,w?.05:.32);
   t.addSolid(x,y,z,w?.74:.56,1.24,w?.56:.74);
  });
 },
 folders(t,k,x,z,facing){
  const y=k*t.H,w=wide(facing);
  put(t,'folders',k,'fabric',p=>{
   p.tint='#a2855a';
   t.box(k,'#4d5558',x,y+.2,z,w?.9:.56,.06,w?.56:.9,'metal');
   for(const a of [-.36,.36])for(const b of [-.2,.2])t.cyl(k,'#1c1f21',x+(w?a:b),y+.09,z+(w?b:a),.12,.16,.12,'metal');
   for(let i=0;i<5;i++)t.box(k,['#c0a068','#8a3d33','#d9c99d','#6d7c72','#b9925a'][i],x+(w?(i%2?.05:-.04):0),y+.31+i*.15,z+(w?0:(i%2?.05:-.04)),w?.72:.44,.14,w?.44:.72,'matte',0,0,0);
   t.addSolid(x,y,z,w?.9:.56,1.05,w?.56:.9);
  });
 },
 speaker(t,k,x,z){
  const y=k*t.H;
  put(t,'speaker',k,'metal',p=>{
   p.tint='#5a666b';t.cyl(k,'#30363a',x,y+1.15,z,.12,2.3,.12,'metal');t.cyl(k,'#22272a',x,y+.05,z,.6,.1,.6,'metal');
   for(const s of [-1,1]){t.shape(k,'hex','metal','#5a666b',x+s*.24,y+2.1,z,.54,.44,.54,0,0,PI/2);t.box(k,'#ff4a33',x+s*.48,y+2.1,z,.04,.14,.14,'glow')}
   t.addSolid(x,y,z,.46,2.4,.46);
  });
 },
 stamp(t,k,x,z){
  const y=k*t.H;
  return put(t,'stamp',k,'metal',p=>{
   p.tint='#7a2430';t.box(k,'#39434a',x,y+.36,z,1,.72,.8,'metal');t.box(k,'#c79a48',x,y+.74,z,1.04,.06,.84,'metal');
   for(const s of [-.42,.42])t.box(k,'#59656b',x+s,y+1.15,z,.09,.84,.2,'metal');
   t.box(k,'#59656b',x,y+1.58,z,1,.14,.3,'metal');t.cyl(k,'#7a2430',x,y+1.24,z,.2,.6,.2,'metal');
   t.cyl(k,'#e0251c',x,y+.94,z,.5,.1,.5,'glow');t.cyl(k,'#ffd35c',x,y+1.68,z,.3,.08,.3,'glow');
   t.addSolid(x,y,z,1,1.7,.8);
  });
 },
 chandelier(t,k,x,z,h){
  const y=k*t.H+(h||t.H-.95);
  const prop=put(t,'chandelier',k,'glass',p=>{
   p.tint='#ffe3a6';t.cyl(k,'#8a6a2c',x,y+.62,z,.05,.9,.05,'metal');
   t.cyl(k,'#c79a48',x,y+.16,z,1.5,.07,1.5,'metal');t.cyl(k,'#c79a48',x,y+.42,z,.7,.06,.7,'metal');
   for(let i=0;i<8;i++){const a=i*PI/4;t.box(k,'#ffe9b8',x+Math.sin(a)*.72,y+.28,z+Math.cos(a)*.72,.07,.2,.07,'glow')}
   t.cyl(k,'#ffedc4',x,y,z,.46,.2,.46,'glow');
   t.addSolid(x,y-.12,z,1.5,.62,1.5);
  },'glass');
  prop.floorY=k*t.H;
 }
};
// Livello: [oggetto, x, z, verso (radianti), piano]. Il quinto campo del lampadario è l'altezza.
const N=0,S=PI,E=PI/2,O=-PI/2;
const PLACES={
 1:[['briefcase',-2.4,-26,E],['safe',9.2,0,O]],
 2:[['safe',-13.2,-8,E],['folders',8.6,-3.4,N],['briefcase',2.8,-9.6,N]],
 3:[['briefcase',-3,14.6,N],['urn',4.6,14,N],['safe',18.8,3.4,O]],
 4:[['safe',-7.4,-32.6,N],['briefcase',7.4,-20.4,N],['atm',19.2,8.6,O],['folders',-13,28.4,N],['speaker',10.4,-1.4,N]],
 5:[['safe',-9.2,6.2,E],['briefcase',3.2,-9.4,N],['folders',-6.4,-14.2,N]],
 6:[['safe',-8.6,-17,E,1],['briefcase',8.2,-19,N,1],['urn',-4.8,8.8,N,1]],
 7:[['atm',-16.2,-13.4,E],['safe',16.2,-25,O],['briefcase',-3.6,-2.6,N],['folders',8,28,O]],
 8:[['atm',-12,-9.4,E,1],['urn',4.6,-11,N,1],['briefcase',7.6,3.2,N,1],['safe',11.8,9.8,O,1]],
 9:[['folders',2.6,13.8,N,2],['urn',-2.6,13.8,N,2],['safe',-12.4,-4.4,E,2],['stamp',9.2,.6,N,2],['stamp',-9.4,3.6,N,2]],
 10:[['atm',-13,-37,E],['urn',11.4,-19,O],['briefcase',2,-12.4,N],['safe',12.9,-1,O],['stamp',-12.2,-7,E],['stamp',16,22,O],['stamp',-16,25,E],['urn',-3.4,31,N],['speaker',4.4,31,N]],
 11:[['atm',-12.8,-22,E],['urn',7,-32,N],['stamp',12.8,-25.6,O],['stamp',10.4,4.8,N],['stamp',-6.2,-13.9,N],['stamp',-13.4,22,E],['folders',3.4,-14.6,N],['safe',14,33.4,O],
  ['chandelier',0,-27.4],['chandelier',0,-21],['chandelier',0,20],['chandelier',0,28]],
 12:[['folders',-1.4,-26,N],['folders',13.8,-10,O],['briefcase',-13.6,-5.6,E],['safe',-13.8,-22,E],['stamp',1.4,-6,N],['stamp',-7.4,25.6,N],['stamp',7.4,2.6,N],['safe',9.9,20.6,O]],
 13:[]
};
function decorate(t,level){
 for(const [type,x,z,facing=0,k=0] of PLACES[level]||[])make[type](t,k,x,z,facing);
}
// Emiciclo: urne e altoparlanti ai lati della tribuna, le timbratrici ai piedi delle scale.
function chamber(t){
 for(const s of [-1,1]){make.urn(t,0,s*2.9,8.2,S);make.stamp(t,0,s*12.4,10.6);make.speaker(t,0,s*7.2,11.6)}
 make.safe(t,0,-15.8,11.6,E);make.atm(t,0,15.9,11.6,O);make.briefcase(t,0,4.6,6.4,S);
}
host.UTSatire={RULES,PLACES,make,decorate,chamber};
})(typeof window==='undefined'?globalThis:window);
