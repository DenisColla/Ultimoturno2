/* Vibrazione, giroscopio e controller senza telefono: tabelle, assi, rimappatura, comandi. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=globalThis;
const store=new Map();global.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
const near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<e,`${a} != ${b}`);
const A=path.join(__dirname,'../build_apk/assets/');
let time=1000;Object.defineProperty(globalThis,'performance',{value:{now:()=>time},configurable:true});
const handlers={};global.addEventListener=(k,f)=>{handlers[k]=f};global.removeEventListener=k=>{delete handlers[k]};
let gamepads=[];const waves=[],frames=[];
Object.defineProperty(globalThis,'navigator',{value:{getGamepads:()=>gamepads,vibrate:p=>{waves.push(p);return true}},configurable:true});
global.requestAnimationFrame=f=>{frames.push(f);return frames.length};
global.screen={orientation:{angle:90}};global.DeviceMotionEvent=function(){};
for(const m of ['haptics','gyro','gamepad'])require(A+m+'.js');

// ---- Vibrazione: gli stessi nomi in JavaScript e in Java, uno per ogni arma del gioco.
{
 const java=fs.readFileSync(path.join(__dirname,'../native/src/it/atelier/ultimoturno/HapticPatterns.java'),'utf8');
 const names=[...java.matchAll(/add\("(\w+)"/g)].map(m=>m[1]).sort();
 assert.deepEqual(names,Object.keys(UTHaptics.CUES).sort());
 const economy=fs.readFileSync(A+'combat-economy.js','utf8');
 for(const id of ['pistol','ak','launcher','shotgun','mp5','m870','python','scar','barrett','m249']){assert(economy.includes(id));assert(UTHaptics.CUES[UTHaptics.WEAPON[id]],id)}
 const sent=[];global.TurnoHaptics={play:(id,s)=>{sent.push([id,s]);return true}};
 UTHaptics.cue('shot',{weapon:'ak'});assert.deepEqual(sent.pop(),['ak',100]);
 UTHaptics.cue('shot',{weapon:'ak'});assert.equal(sent.length,0,'raffica più fitta del motore');
 time+=200;UTHaptics.cue('shot',{weapon:'barrett'});UTHaptics.cue('swordSwing',{});assert.deepEqual(sent,[['heavy',100]]);sent.length=0;
 time+=200;UTHaptics.cue('shot',{weapon:'ak',partner:true});assert.equal(sent.length,0);
 UTHaptics.cue('swordParry',{perfect:true});assert.equal(sent.pop()[0],'perfect');time+=300;
 UTHaptics.cue('burst',{at:{x:0,z:50}},{x:0,z:0});assert.equal(sent.length,0);
 UTHaptics.cue('burst',{at:{x:0,z:3}},{x:0,z:0});assert.equal(sent[0][0],'blast');const close=sent.pop()[1];time+=400;
 UTHaptics.cue('burst',{at:{x:0,z:12}},{x:0,z:0});assert(sent.pop()[1]<close);time+=400;
 UTHaptics.set('soft');UTHaptics.cue('shot',{weapon:'pistol'});assert.deepEqual(sent.pop(),['pistol',55]);time+=400;
 UTHaptics.set('off');UTHaptics.cue('shot',{weapon:'pistol'});assert.equal(sent.length,0);assert.equal(store.get('turno.haptics'),'off');
 UTHaptics.set('full');delete global.TurnoHaptics;UTHaptics.cue('hurt',{amount:20});assert.deepEqual(waves.pop(),UTHaptics.CUES.hurt[2]);time+=400;
}
// ---- Giroscopio: asse verticale e orizzontale nei due versi di gioco, con il telefono dritto o inclinato.
{
 const G=UTGyro,flat={x:0,y:0,z:0,set:false},rate=(x,y,z)=>({alpha:x,beta:y,gamma:z}),R=Math.PI/180;
 for(const [deg,ux,rx] of [[90,1,-1],[270,-1,1]]){
  const t=deg*R;
  // Telefono dritto in orizzontale: la verticale è l'asse x del telefono, la destra l'asse y.
  let v=G.convert(rate(30*ux,0,0),t,{x:ux,y:0,z:0,set:true});near(v.turn,30*R);near(v.tilt,0);
  v=G.convert(rate(0,30*rx,0),t,{x:ux,y:0,z:0,set:true});near(v.turn,0);near(v.tilt,30*R);
  // Inclinato di 45 gradi: girarsi sul posto resta girarsi.
  const k=Math.SQRT1_2;v=G.convert(rate(30*ux*k,0,30*k),t,{x:ux*k,y:0,z:k,set:true});near(v.turn,30*R);near(v.tilt,0);
  // In piano sul tavolo resta l'asse dello schermo.
  v=G.convert(rate(30*ux,0,0),t,{x:0,y:0,z:1,set:true});near(v.turn,30*R);
  v=G.convert(rate(30*ux,0,0),t,flat);near(v.turn,30*R);
 }
 near(G.convert(rate(0,30,0),0,{x:0,y:1,z:0,set:true}).turn,30*R);near(G.convert(rate(30,0,0),0,{x:0,y:1,z:0,set:true}).tilt,30*R);
 assert.equal(G.steady(.005),0);near(G.steady(.0261),.0261,1e-3);near(G.steady(-1),-1);
 const input={lookX:0,lookY:0,fire:false,aim:false};let playing=true;
 G.attach(input,()=>playing);assert(!G.listening&&!handlers.devicemotion);
 (async()=>{
  await G.set('always');assert(G.listening&&handlers.devicemotion);
  // Mezzo secondo a 30 gradi al secondo verso sinistra: 15 gradi di visuale.
  let at=5000;const beat=(r)=>{at+=10;handlers.devicemotion({rotationRate:r,accelerationIncludingGravity:{x:9.8,y:0,z:0},interval:10,timeStamp:at})};
  for(let i=0;i<50;i++)beat(rate(30,0,0));
  near(-input.lookX*.0042/R,15,.05);near(input.lookY,0);
  input.lookX=0;for(let i=0;i<50;i++)beat(rate(0,-30,0));near(-input.lookY*.0037/R,15,.05);
  playing=false;input.lookX=input.lookY=0;beat(rate(90,0,0));assert.equal(input.lookX,0);playing=true;
  // «Quando spari»: solo con il fuoco premuto o appena lasciato.
  await G.set('fire');at+=5000;beat(rate(90,0,0));assert.equal(input.lookX,0);
  input.fire=true;beat(rate(90,0,0));assert(input.lookX<0);input.fire=false;input.lookX=0;beat(rate(90,0,0));assert(input.lookX<0);
  input.lookX=0;at+=600;beat(rate(90,0,0));assert.equal(input.lookX,0);
  await G.set('off');assert(!G.listening&&!handlers.devicemotion);assert.equal(JSON.parse(store.get('turno.gyro')).mode,'off');
  pad();
 })().catch(e=>{console.error(e);process.exit(1)});
}
// ---- Controller: levette, tasti, spada, rimappatura e distacco.
function pad(){
 const P=UTPad,calls=[],log=n=>(...a)=>calls.push([n,...a]);let blade=false,free=true;
 const state={x:0,y:0,fire:false,aim:false,sprint:false};
 const ui={input:{lookX:0,lookY:0,swordTap:false},screen:'play',back:log('back'),notice:log('notice'),swordAction:log('sword'),
  pad:{state,move(){},neutral(){state.x=state.y=0;state.fire=state.aim=state.sprint=false},free:()=>free,blade:()=>blade,
   roll:log('roll'),reload:log('reload'),store:log('store'),adrenaline:log('adrenaline'),cycle:log('cycle')}};
 const body={dataset:{}};global.document={body,getElementById:()=>null,addEventListener(){}};
 const rumbles=[],p={index:0,connected:true,mapping:'standard',id:'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
  axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),vibrationActuator:{playEffect:(k,o)=>{rumbles.push(o);return Promise.resolve()}}};
 assert.equal(P.family(p.id),'ps');assert.equal(P.family('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)'),'xbox');assert.equal(P.family('8BitDo'),'xbox');
 P.attach(ui);assert.equal(frames.length,0,'nessun controller, nessun lavoro per fotogramma');
 let t=0;const step=(n=1)=>{for(let i=0;i<n;i++)P.step(t+=1000/60)},hold=(b,on=true)=>{p.buttons[b].pressed=on;p.buttons[b].value=+on},tap=b=>{hold(b);step();hold(b,false);step()};
 const took=()=>calls.splice(0).map(c=>c.join(':')).join(' ');
 gamepads=[p];handlers.gamepadconnected({gamepad:p});assert.equal(frames.length,1);
 step();assert(!P.using);p.axes=[.1,.05,0,0];step();assert(!P.using,'deriva della levetta');
 p.axes=[0,-1,0,0];step();assert(P.using);assert.equal(body.dataset.pad,'ps');near(state.y,1);near(state.x,0);
 // Zona morta rotonda e continua.
 const o={x:0,y:0};P.stick(o,.15,0);assert(o.x>0&&o.x<.02);P.stick(o,.7,.7);near(Math.hypot(o.x,o.y),1);P.stick(o,.09,.09);assert.equal(o.x,0);
 // Visuale: destra gira a destra, su alza; mezzo secondo a fondo corsa.
 p.axes=[0,0,.9,0];ui.input.lookX=0;step(30);const turned=ui.input.lookX*.0042;assert(turned>.7&&turned<1.4,'giro '+turned);
 p.axes=[0,0,0,-.9];ui.input.lookY=0;step(10);assert(ui.input.lookY<0);
 P.friction=.6;ui.input.lookX=0;p.axes=[0,0,.9,0];step(30);assert(ui.input.lookX*.0042<turned*.65);P.friction=1;p.axes=[0,0,0,0];
 hold(7);hold(6);step();assert(state.fire&&state.aim);hold(7,false);hold(6,false);step();assert(!state.fire&&!state.aim);
 // Grilletto analogico a metà corsa.
 p.buttons[7]={pressed:false,value:.5};step();assert(state.fire);hold(7,false);step();
 for(const [b,want] of [[1,'roll'],[2,'reload'],[5,'cycle:1'],[4,'cycle:-1'],[12,'store'],[13,'adrenaline'],[9,'back']]){tap(b);assert.equal(took(),want)}
 hold(2);step(20);hold(2,false);step();assert.equal(took(),'reload','un tasto tenuto conta una volta');
 p.axes=[0,-1,0,0];tap(10);assert(state.sprint);step(20);assert(state.sprint);p.axes=[0,0,0,0];step();assert(!state.sprint);
 blade=true;for(const [b,want] of [[4,'sword:parry'],[5,'sword:dash'],[2,'sword:kunai'],[3,'sword:fury'],[1,'roll']]){tap(b);assert.equal(took(),want)}
 hold(6);step();assert(!state.aim);hold(6,false);ui.input.swordTap=false;tap(7);assert(ui.input.swordTap);blade=false;took();
 // Con il compagno a terra o la telecamera del proiettile non si comanda nulla.
 free=false;hold(7);step();assert(!state.fire);tap(1);assert.equal(took(),'');hold(7,false);free=true;step();
 // Vibra il controller, non il telefono.
 time+=1000;assert(UTHaptics.play('heavy'));assert.equal(rumbles.length,1);near(rumbles[0].strongMagnitude,1);assert.equal(waves.length,0);
 // Rimappatura: scambio nello stesso gruppo, nessun doppione, salvataggio, ripristino.
 const clash=()=>{for(const [a,,ga] of P.ACTIONS)for(const [b,,gb] of P.ACTIONS)if(a<b&&(ga===gb||ga==='all'||gb==='all'))assert.notEqual(P.prefs.map[a],P.prefs.map[b],a+' '+b)};
 clash();P.assign('reload',1);assert.equal(P.prefs.map.reload,1);assert.equal(P.prefs.map.roll,2);clash();tap(1);assert.equal(took(),'reload');
 let seed=7;const rnd=n=>(seed=seed*16807%2147483647)%n;
 for(let i=0;i<400;i++){const a=P.ACTIONS[rnd(P.ACTIONS.length)][0],b=rnd(16);P.assign(a,b);assert.equal(P.prefs.map[a],b);clash()}
 assert.deepEqual(JSON.parse(store.get('turno.pad')).map,P.prefs.map);P.assign('altro',3);P.assign('fire',40);clash();
 P.prefs.map={...P.DEFAULTS};
 // Fuoco nei menu: la riga vicina batte quella allineata ma lontana.
 const box=(x,y,w=100,h=40)=>({n:{},x:x+w/2,y:y+h/2,r:{left:x,right:x+w,top:y,bottom:y+h}});
 const from=box(0,0),below=box(0,50),far=box(0,300),side=box(120,0),diagonal=box(130,60);
 assert.equal(P.nearest(from,[from,far,below,side,diagonal],'down'),below);assert.equal(P.nearest(from,[from,far,below,side,diagonal],'right'),side);
 assert.equal(P.nearest(from,[from,below],'up'),null);
 // Distacco in partita: comandi fermi, pausa e avviso, poi nessun altro fotogramma.
 hold(7);p.axes=[1,0,0,0];step();gamepads=[null];assert.equal(P.step(t+=16),false);
 assert(!state.fire&&state.x===0);assert.equal(took(),'back notice:Controller scollegato');assert(!('pad' in body.dataset));
 console.log(JSON.stringify({ok:true}));
}
