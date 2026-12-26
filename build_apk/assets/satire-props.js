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
// Modello di prop-kit.js al posto dell'oggetto, con il fronte verso `facing`.
const model=(t,k,name,color,x,y,z,facing=0,...size)=>t.kit?.(k,name,color,x,y,z,facing,...size);
const front=(x,z,facing,d)=>[x+Math.sin(facing)*d,z+Math.cos(facing)*d];
const wide=facing=>Math.abs(Math.cos(facing))>.5;
const N=0,S=PI,E=PI/2,O=-PI/2;
const make={
 safe(t,k,x,z,facing){
  const y=k*t.H;
  put(t,'safe',k,'metal',p=>{p.tint='#23272b';model(t,k,'safe','#23272b',x,y,z,facing);t.addSolid(x,y,z,.78,1,.72)});
 },
 atm(t,k,x,z,facing){
  const y=k*t.H,w=wide(facing);
  put(t,'atm',k,'glass_tech',p=>{
   p.tint='#8e2430';model(t,k,'atm','#8e2430',x,y,z,facing);
   t.addSolid(x,y,z,w?.82:.6,1.98,w?.6:.82);
  });
  t.sign(k,'Banca del Partito',...(([a,b])=>[a,y+1.885,b])(front(x,z,facing,.16)),facing,.76);
 },
 briefcase(t,k,x,z,facing){
  const y=k*t.H;
  put(t,'briefcase',k,'fabric',p=>{p.tint='#5a3520';model(t,k,'briefcase','#5a3520',x,y,z,facing);t.addSolid(x,y,z,.5,.98,.5)});
 },
 urn(t,k,x,z,facing){
  const y=k*t.H,w=wide(facing);
  put(t,'urn',k,'glass_tech',p=>{
   p.tint='#9ab6be';
   model(t,k,'urn','#8e2430',x,y,z,facing);
   t.addSolid(x,y,z,w?.74:.56,1.24,w?.56:.74);
  });
 },
 folders(t,k,x,z,facing){
  const y=k*t.H,w=wide(facing);
  put(t,'folders',k,'fabric',p=>{
   p.tint='#a2855a';
   model(t,k,'files','#7d8a86',x,y,z,facing,.5,.68,.7);
   t.addSolid(x,y,z,w?.9:.56,1.05,w?.56:.9);
  });
 },
 speaker(t,k,x,z){
  const y=k*t.H;
  put(t,'speaker',k,'metal',p=>{
   p.tint='#5a666b';model(t,k,'horn','#5a666b',x,y,z,x>0?O:E,.95);
   t.addSolid(x,y,z,.46,2.4,.46);
  });
 },
 stamp(t,k,x,z,facing=0){
  const y=k*t.H;
  return put(t,'stamp',k,'metal',p=>{
   p.tint='#7a2430';model(t,k,'press','#7a2430',x,y,z,facing);
   t.addSolid(x,y,z,1,1.7,.8);
  });
 },
 podium(t,k,x,z,facing){
  const y=k*t.H,w=wide(facing);
  return put(t,'podium',k,'fabric',p=>{
   p.tint='#6b2f22';
   t.box(k,'#8e1420',x,y+.03,z,w?1.5:1.1,.06,w?1.1:1.5,'velvet');model(t,k,'podium','#6b2f22',x,y+.02,z,facing);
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
   model(t,k,'console','#5b3a26',x,y,z,facing,.82,.98,.8);
   t.addSolid(x,y,z,w?.8:.56,1.44,w?.56:.8);
  });
 },
 chandelier(t,k,x,z,h){
  const y=k*t.H+(h||t.H-.95);
  const prop=put(t,'chandelier',k,'glass',p=>{
   p.tint='#ffe3a6';model(t,k,'chandelier','#ffe3a6',x,y,z,0,1.02);
   t.cyl(k,'#ffedc4',x,y+.02,z,.12,.1,.12,'glow');
   t.addSolid(x,y-.12,z,1.5,.62,1.5);
  },'glass');
  prop.floorY=k*t.H;
 }
};
// Livello: [oggetto, x, z, verso (radianti), piano]. Il quinto campo del lampadario è l'altezza.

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
