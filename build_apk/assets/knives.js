/* Hunting knife and sai: surfaces for the builder of skanderbeg.js (local Y
 * along the blade, edge towards +X, the grip centred on the origin). */
(function(host){
 'use strict';
 const steel=0xaeb8c0,dark=0x59636c,bright=0xf4f8fb,brass=0xb98a3e,horn=0x4a2c18,hornLight=0x7a4c28,cord=0x3a0f10,black=0x17181b;
 // Clip-point blade: flat, fuller, bevel; the spine is notched near the guard.
 function knife({surface,add,plate,bead}){
  plate(brass,[[.070,.012,.012],[.071,.040,.013],[.077,.043,.014],[.083,.040,.013],[.084,.014,.008]],16);
  for(const s of [-1,1])bead(brass,s*.042,.077,0,.0085,.0085,.011,8);
  const rows=[[.084,.020,-.018],[.10,.0215,-.019],[.16,.022,-.0195],[.22,.0225,-.0195],[.28,.023,-.019],[.32,.0225,-.017],[.355,.019,-.010],[.385,.013,-.002],[.405,.0065,.0015],[.418,.0022,.0018]];
  // [0 spine .. 1 edge, half thickness, colour], one face then the other.
  const ring=[[0,.0032,dark],[.16,.0034,steel],[.24,.0020,dark],[.40,.0020,dark],[.48,.0034,steel],[.66,.0030,steel],[.70,.0026,bright],[1,.0002,bright]];
  const loop=[...ring.map(r=>[r[0],r[1],r[2]]),...ring.slice().reverse().map(r=>[r[0],-r[1],r[2]])];
  surface(loop.length,rows.length,(a,j,i)=>{
   const [y,edge,spine]=rows[j],[u,z,c]=loop[i],tip=Math.min(1,(.420-y)/.05);
   const saw=u===0&&j>1&&j<5?.0014*(j%2?1:-1):0;
   add(spine+saw+(edge-spine)*u,y,z*Math.max(.12,tip),c);
  });
 }
 function handle({plate,wire,bead}){
  const rows=[];
  // Stag horn swollen for the fingers, brass pins, steel butt.
  for(let i=0;i<=14;i++){
   const t=i/14,y=-.072+.142*t,f=1+.10*Math.sin(t*Math.PI*4+.6);
   rows.push([y,.0145*f,.0125*(.95+.05*f),0,.0025*Math.sin(t*5),i%3===1?hornLight:horn]);
  }
  plate(horn,rows,14,.035);
  plate(brass,[[-.092,.006,.006,0,0,dark],[-.088,.016,.0135],[-.076,.0175,.0145],[-.071,.015,.0125]],14);
  for(const y of [-.035,.005,.042])for(const s of [-1,1])bead(brass,0,y,s*.0125,.0035,.0035,.0015,8);
  wire(cord,[[0,-.090,0,.002],[.012,-.112,.006,.002],[.004,-.135,.012,.002],[-.008,-.118,.004,.002],[0,-.092,0,.002]],5);
 }
 function knifeSheath({plate,wire}){
  plate(0x2f1a10,[[-.004,.016,.006,0,0,brass],[0,.030,.014,0,0,brass],[.016,.030,.014,0,0,brass],[.018,.0285,.013],[.12,.0285,.0125],[.24,.027,.012],[.31,.020,.010],[.345,.010,.008,0,.004],[.352,.003,.003,0,.004]],14);
  for(const s of [-1,1])wire(0x8a6a44,[[s*.0275,.022,.005,.0011],[s*.0275,.12,.005,.0011],[s*.026,.24,.005,.0011],[s*.019,.31,.004,.0011]],4);
  wire(0x24140c,[[.02,.03,.012,.006],[.03,-.02,.022,.006],[.01,-.07,.026,.006]],6);
 }
 // Sai: a round tapered rod with two wings that catch a blade.
 function sai({plate,wire,bead}){
  const rod=[];
  for(let i=0;i<=16;i++){const t=i/16,r=.0098*(1-.62*t);rod.push([.082+.43*t,r,r,0,0,i%16>13?bright:t<.08?dark:steel])}
  rod.push([.522,.0008,.0008,0,0,bright]);
  plate(steel,rod,8);
  plate(dark,[[.066,.010,.010],[.072,.0165,.0145,0,0,steel],[.086,.0165,.0145],[.094,.010,.010]],10);
  for(const s of [-1,1]){
   wire(steel,[[s*.008,.079,0,.0082,dark],[s*.030,.081,0,.0076],[s*.052,.090,0,.0068],[s*.064,.110,0,.0060],[s*.067,.140,0,.0050],[s*.069,.172,0,.0036],[s*.074,.196,0,.0012,bright]],8);
  }
 }
 function saiHandle({plate,wire,bead}){
  plate(black,[[-.066,.0095,.0095],[-.060,.0112,.0112],[.058,.0112,.0112],[.068,.0095,.0095]],12);
  // Two turns of cord, crossed as on a sword grip.
  for(let i=0;i<13;i++){
   const y=-.058+i*.0092;
   plate(i%2?cord:0x541a1b,[[y,.0114,.0114],[y+.0023,.0132,.0132],[y+.0046,.0132,.0132],[y+.0069,.0114,.0114]],12);
  }
  bead(steel,0,-.076,0,.0145,.0125,.0145,12);bead(dark,0,-.088,0,.006,.005,.006,8);
 }
 // Leather frog on the belt: two loops hold the rod.
 function saiLoop({plate}){
  for(const y of [.008,.060])plate(0x2f1a10,[[y,.018,.017],[y+.004,.021,.020],[y+.020,.021,.020],[y+.024,.018,.017]],12);
  plate(0x24140c,[[-.01,.006,.004,-.020],[.0,.017,.005,-.020],[.09,.017,.005,-.020],[.10,.006,.004,-.020]],8);
 }
 const HUNTING=Object.freeze({blade:knife,hilt:handle,sheath:knifeSheath,start:.09,tip:.418,mouth:.085,name:'Coltello da caccia'});
 const SAI=Object.freeze({blade:sai,hilt:saiHandle,sheath:saiLoop,start:.10,tip:.522,mouth:.10,name:'Sai'});
 host.UTKnives={of:arm=>arm===3?SAI:arm>0?HUNTING:null,HUNTING,SAI};
})(typeof window==='undefined'?globalThis:window);
