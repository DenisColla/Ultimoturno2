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
 chandelier:{hp:24,drop:true},
 // Palco dei boss: finché restano in piedi li potenziano o li rendono intoccabili (boss-stage.js).
 podium:{hp:120,burst:'speaker'},
 propaganda:{hp:150,burst:'ballots'},
 terminal:{hp:130,burst:'contracts'}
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
   for(const s of [-1,1]){t.shape(k,'hex','metal','#5a666b',x+s*.24,y+2.1,z,.54,.44,.54,0,0,PI/2);t.box(k,'#ffc53a',x+s*.48,y+2.1,z,.04,.14,.14,'glow')}
   t.addSolid(x,y,z,.46,2.4,.46);
  });
 },
 stamp(t,k,x,z){
  const y=k*t.H;
  return put(t,'stamp',k,'metal',p=>{
   p.tint='#7a2430';t.box(k,'#39434a',x,y+.36,z,1,.72,.8,'metal');t.box(k,'#c79a48',x,y+.74,z,1.04,.06,.84,'metal');
   for(const s of [-.42,.42])t.box(k,'#59656b',x+s,y+1.15,z,.09,.84,.2,'metal');
   t.box(k,'#59656b',x,y+1.58,z,1,.14,.3,'metal');t.cyl(k,'#7a2430',x,y+1.24,z,.2,.6,.2,'metal');
   t.cyl(k,'#ffc53a',x,y+.94,z,.5,.1,.5,'glow');t.cyl(k,'#ffd35c',x,y+1.68,z,.3,.08,.3,'glow');
   t.addSolid(x,y,z,1,1.7,.8);
  });
 },
 podium(t,k,x,z,facing){
  const y=k*t.H,w=wide(facing),[fx,fz]=front(x,z,facing,.27);
  return put(t,'podium',k,'fabric',p=>{
   p.tint='#6b2f22';
   t.box(k,'#8e1420',x,y+.03,z,w?1.5:1.1,.06,w?1.1:1.5,'velvet');
   t.box(k,'#5a2a1c',x,y+.62,z,w?.78:.46,1.12,w?.46:.78,'walnut');
   t.box(k,'#d8b04a',x,y+1.2,z,w?.92:.58,.07,w?.58:.92,'metal');
   t.shape(k,'ring','metal','#ffd35c',fx,y+.74,fz,.4,.4,.4,0,facing);
   t.box(k,'#c3161f',fx,y+.74,fz,w?.2:.03,.2,w?.03:.2,'glow');
   for(const s of [-.2,0,.2]){const mx=x+(w?s:0),mz=z+(w?0:s);t.cyl(k,'#16191b',mx,y+1.38,mz,.025,.32,.025,'metal');t.box(k,s?'#22282c':'#c3161f',mx,y+1.57,mz,.08,.11,.08,'metal')}
   t.addSolid(x,y,z,w?.92:.6,1.62,w?.6:.92);
  });
 },
 propaganda(t,k,x,z,facing,text='Promesso ieri, rimandato domani'){
  const y=k*t.H,w=wide(facing),[fx,fz]=front(x,z,facing,.1);
  const prop=put(t,'propaganda',k,'glass_tech',p=>{
   p.tint='#a01d2c';
   t.box(k,'#1b2024',x,y+.06,z,w?1.2:.6,.12,w?.6:1.2,'metal');t.box(k,'#30383d',x,y+.6,z,.16,1.1,.16,'metal');
   t.box(k,'#14181b',x,y+1.72,z,w?1.7:.16,1.16,w?.16:1.7,'metal');
   t.box(k,'#b3202d',fx,y+1.72,fz,w?1.58:.03,1.04,w?.03:1.58,'glow');
   // Il candidato: testa, spalle e un sorriso troppo largo.
   const [sx,sz]=front(x,z,facing,.125),side=v=>[sx+(w?v:0),sz+(w?0:v)];
   const put2=(c,v,h,a,b)=>{const [px,pz]=side(v);t.box(k,c,px,y+h,pz,w?a:.02,b,w?.02:a,'glow')};
   put2('#33070c',-.42,1.42,.62,.34);put2('#ffcf9a',-.42,1.8,.32,.38);put2('#2a1410',-.42,2.02,.36,.1);put2('#ffffff',-.42,1.7,.2,.05);
   put2('#ffd35c',.34,2.08,.76,.07);
   t.addSolid(x,y,z,w?1.7:.34,2.3,w?.34:1.7);
  });
  t.sign(k,text,...(([a,b])=>[a+(w?.3:0),y+1.72,b+(w?0:.3)])(front(x,z,facing,.14)),facing,.8);
  return prop;
 },
 terminal(t,k,x,z,facing){
  const y=k*t.H,w=wide(facing),[fx,fz]=front(x,z,facing,.21);
  return put(t,'terminal',k,'glass_tech',p=>{
   p.tint='#5b3a26';
   t.box(k,'#4a2a1a',x,y+.42,z,w?.74:.5,.84,w?.5:.74,'walnut');t.box(k,'#c79a48',x,y+.87,z,w?.8:.56,.05,w?.56:.8,'metal');
   t.box(k,'#14191c',x,y+1.18,z,w?.6:.12,.46,w?.12:.6,'metal');
   const [sx,sz]=front(x,z,facing,.07);
   t.box(k,'#58f0a4',sx,y+1.18,sz,w?.52:.03,.38,w?.03:.52,'glow');
   for(const s of [-.16,.16])t.box(k,s<0?'#ffb52e':'#52ff8a',fx+(w?s:0),y+.93,fz+(w?0:s),.09,.05,.09,'glow');
   t.addSolid(x,y,z,w?.8:.56,1.44,w?.56:.8);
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
// Palco dell'ultimo settore: [oggetto, x, z, verso, piano, scritta dello schermo].
const STAGE={
 1:[['podium',4.8,21.4,S],['propaganda',3.2,14.4,E,0,'Vota chi ti paga']],
 2:[['podium',4.6,11.6,S],['propaganda',-3.6,14.6,E,0,'Un coltello per amico']],
 3:[['podium',17,5,S],['propaganda',13.4,10.4,E,0,'Tutto il Paese in saldo']],
 4:[['podium',-2.6,26,S],['propaganda',3.6,20,O,0,'Gara vinta prima di aprirla']],
 5:[['podium',1.4,-22,N],['propaganda',-5.9,-19.2,E,0,'La merce non parla']],
 6:[['podium',-1.6,14,S,1],['propaganda',4.4,14.6,O,1,'Chi crede paga due volte']],
 7:[['podium',0,17.4,S],['propaganda',4.6,21.8,O,0,'Ordine, appalti, silenzio']],
 8:[['podium',4.8,8.6,S,1],['propaganda',.8,12.6,E,1,'Tagliamo noi. Voi sanguinate']],
 9:[['podium',-6,2.2,N,2],['propaganda',3.2,-6.4,O,2,'Il conto è dei cittadini']],
 10:[['podium',2.9,19.4,S],['propaganda',5.8,22.4,O,0,'La legge è mia, la firmo io']],
 11:[['podium',0,23,S],['propaganda',3.8,18.6,O,0,'I Sigilli sono al sicuro. Da voi']],
 12:[['podium',0,14.4,S],['propaganda',3,21.4,O,0,'Obbedire è partecipare']]
};
function decorate(t,level){
 for(const [type,x,z,facing=0,k=0,text] of STAGE[level]||[])make[type](t,k,x,z,facing,text);
 for(const [type,x,z,facing=0,k=0] of PLACES[level]||[])make[type](t,k,x,z,facing);
}
// Emiciclo: urne e altoparlanti ai lati della tribuna, le timbratrici ai piedi delle scale.
function chamber(t){
 for(const s of [-1,1]){make.urn(t,0,s*2.9,8.2,S);make.stamp(t,0,s*12.4,10.6);make.speaker(t,0,s*7.2,11.6)}
 // Terminali di voto degli scranni: pari al primo atto, dispari al voto di fiducia.
 for(const [x,z] of [[3.6,4.4],[8.6,8.4],[14.6,9.4]])for(const s of [-1,1])make.terminal(t,0,s*x,z,S);
 make.safe(t,0,-15.8,11.6,E);make.atm(t,0,15.9,11.6,O);make.briefcase(t,0,4.6,6.4,S);
}
host.UTSatire={RULES,PLACES,STAGE,make,decorate,chamber};
})(typeof window==='undefined'?globalThis:window);
