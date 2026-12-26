/* Diagnostica locale: registro degli errori e misura delle prestazioni sul telefono vero.
 * Nulla lascia il dispositivo se il giocatore non esporta il rapporto. Si carica prima di
 * tutti gli altri script, così registra anche gli errori di avvio. */
(function(host){
'use strict';
const ERRORS='turno.diag.errors',ALIVE='turno.diag.alive',REPORT='turno.diag.report',OVERLAY='turno.diag.overlay';
const KEEP=30,PER_MINUTE=12,SESSION=20*60;
const read=(k,f)=>{try{const v=JSON.parse(host.localStorage.getItem(k)||'null');return v??f}catch(_){return f}};
const save=(k,v)=>{try{if(v===null)host.localStorage.removeItem(k);else host.localStorage.setItem(k,JSON.stringify(v))}catch(_){}};

// ---- Registro errori ---------------------------------------------------------
const list=read(ERRORS,[]),errors=Array.isArray(list)?list.slice(-KEEP):[];
let minute=0,inMinute=0;
const clean=(s,n)=>String(s??'').replace(/https?:\/\/[^\s/]+\/(?:assets\/)?/g,'').slice(0,n);
function log(kind,message,stack=''){
 try{
  const at=Date.now(),text=clean(message,300)||'Errore senza descrizione';
  if(at-minute>60000){minute=at;inMinute=0}
  const prior=errors.find(e=>e.message===text&&e.kind===kind);
  // An error on every frame is one entry with a counter. Saving stops at the limit, counting goes on.
  if(prior){prior.count++;prior.last=new Date(at).toISOString()}
  else{
   errors.push({kind,message:text,stack:clean(stack,1200),first:new Date(at).toISOString(),last:new Date(at).toISOString(),count:1,
    screen:host.document?.body?.dataset?.screen||'avvio',place:place()});
   if(errors.length>KEEP)errors.shift();
  }
  if(++inMinute<=PER_MINUTE)save(ERRORS,errors);
 }catch(_){/* The logger must never add a second error. */}
}
let where='';
const place=()=>where;
host.addEventListener?.('error',e=>{
 // Resource errors do not bubble and carry no message.
 if(e.message||e.error)log('errore',e.message||e.error,(e.error?.stack||'')+(e.filename?'\n'+e.filename+':'+e.lineno+':'+e.colno:''));
});
host.addEventListener?.('unhandledrejection',e=>log('promessa',e.reason?.message||e.reason,e.reason?.stack));
// A flag stays up only while a match is on screen: finding it at launch means
// that the process died there (memory, driver), where no handler can run.
const died=read(ALIVE,null);
if(died){save(ALIVE,null);log('chiusura','Il gioco si è chiuso durante una partita',String(died.place||''))}
function playing(label){where=label||'';save(ALIVE,where?{place:where,at:new Date().toISOString()}:null)}
const leaving=()=>save(ALIVE,null);
host.addEventListener?.('pagehide',leaving);
host.document?.addEventListener?.('visibilitychange',()=>{
 if(host.document.hidden)leaving();else if(where)playing(where);
});

// ---- Misure ------------------------------------------------------------------
// Fixed histograms: half a millisecond per bin up to 250 ms, no allocation per frame.
const BINS=500,STEP=.5;
function meter(){
 const bins=new Uint32Array(BINS);
 let count=0,sum=0,worst=0,calls=0,tris=0,maxCalls=0,maxTris=0,scale=0,minScale=9;
 return {
  add(ms,c,t,s){
   bins[Math.min(BINS-1,Math.max(0,ms/STEP|0))]++;count++;sum+=ms;if(ms>worst)worst=ms;
   calls+=c;tris+=t;scale+=s;if(c>maxCalls)maxCalls=c;if(t>maxTris)maxTris=t;if(s<minScale)minScale=s;
  },
  reset(){bins.fill(0);count=sum=worst=calls=tris=maxCalls=maxTris=scale=0;minScale=9},
  get count(){return count},get sum(){return sum},
  // Frame time below which a share q of the frames falls.
  at(q){let left=Math.ceil(count*q);for(let i=0;i<BINS;i++){left-=bins[i];if(left<=0)return (i+1)*STEP}return BINS*STEP},
  // «1% low»: the average rate over the slowest hundredth of the frames.
  low(){
   const wanted=Math.max(1,Math.round(count*.01));let left=wanted,ms=0;
   for(let i=BINS-1;i>=0&&left>0;i--){const n=Math.min(left,bins[i]);ms+=n*(i+.5)*STEP;left-=n}
   return count?1000*wanted/ms:0;
  },
  row(){
   const f=(v,d=1)=>+v.toFixed(d);
   return count?{frames:count,fps:f(1000*count/sum),low1:f(Math.min(this.low(),1000*count/sum)),p95:f(this.at(.95)),p99:f(this.at(.99)),worst:f(worst),
    drawCalls:Math.round(calls/count),maxDrawCalls:maxCalls,triangles:Math.round(tris/count),maxTriangles:maxTris,
    scale:f(scale/count,2),minScale:f(minScale,2)}:null;
  }};
}
let hot=0;
const whole=meter(),slice=meter(),glance=meter();
let info=null,overlay=read(OVERLAY,false)===true,run=null,box=null,shown=0,battery=null;
const heap=()=>{const m=host.performance?.memory;return m?Math.round(m.usedJSHeapSize/1048576):null};
const bench={
 // `on` is the only thing the game loop reads while nobody is measuring.
 on:overlay,
 frame(ms,scale){
  const r=info?.render;if(!r||!(ms>0)||ms>1000)return;
  const c=r.calls,t=r.triangles;
  glance.add(ms,c,t,scale);
  if(run){
   whole.add(ms,c,t,scale);slice.add(ms,c,t,scale);
   if(slice.sum>=60000)minuteRow();
   if(whole.sum>=run.seconds*1000)finish(true);
  }
  if(glance.sum>=500){if(box||overlay||run)draw();glance.reset()}
 }
};
const refresh=()=>{bench.on=overlay||!!run;if(!bench.on&&box){box.remove();box=null}};
function minuteRow(){
 run.minutes.push({...slice.row(),memoryMB:heap(),textures:info.memory?.textures||0,geometries:info.memory?.geometries||0,heat:hot,place:where});
 slice.reset();
}
const clock=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0');
const num=n=>String(n).replace('.',',');
function draw(){
 if(!host.document?.body)return;
 if(!box){box=document.createElement('div');box.id='diagOverlay';box.setAttribute('aria-hidden','true');document.body.append(box)}
 const g=glance.row(),all=run?whole.row():null,m=heap();
 box.textContent=Math.round(g.fps)+' FPS'+(all?' · media '+num(all.fps)+' · 1% '+num(all.low1):'')+' · p95 '+num((all||g).p95)+' ms\n'+
  g.drawCalls+' draw · '+Math.round(g.triangles/1000)+'k tri · scala '+num(g.scale)+(m===null?'':' · '+m+' MB')+
  (run?'\nBenchmark '+clock(whole.sum/1000)+' / '+clock(run.seconds):'');
 shown++;
}
function charge(){
 try{return host.navigator?.getBattery?.().then(b=>({level:Math.round(b.level*100),charging:b.charging}),()=>null)||Promise.resolve(null)}catch(_){return Promise.resolve(null)}
}
function start(seconds=SESSION){
 whole.reset();slice.reset();glance.reset();
 const mine=run={seconds,started:new Date().toISOString(),minutes:[],quality:host.ArcUI?.settings?.quality||null,frames:host.ArcUI?.settings?.frames||null};
 battery=null;charge().then(b=>{if(run===mine)battery=b});
 refresh();
}
function finish(complete=false){
 if(!run)return null;
 if(slice.count)minuteRow();
 const total=whole.row(),old=run;run=null;refresh();
 if(!total)return null;
 const row={started:old.started,seconds:Math.round(whole.sum/1000),target:old.seconds,complete,quality:old.quality,frames:old.frames,
  total,memoryMB:heap(),battery:{start:battery,end:null},minutes:old.minutes};
 save(REPORT,row);
 charge().then(b=>{if(b){row.battery.end=b;save(REPORT,row)}});
 if(complete)host.ArcUI?.notice?.('Benchmark completato: il rapporto è in Impostazioni, Diagnostica');
 return row;
}
function device(){
 const n=host.navigator||{},s=host.screen||{};let gpu=null;
 try{const gl=info?.gl?.(),ext=gl?.getExtension('WEBGL_debug_renderer_info');gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null}catch(_){}
 return {agent:n.userAgent||null,cores:n.hardwareConcurrency||null,memoryGB:n.deviceMemory||null,gpu,
  screen:[s.width||0,s.height||0],pixelRatio:host.devicePixelRatio||1};
}
const report=()=>({format:'ultimo-turno.diagnostica',version:1,createdAt:new Date().toISOString(),app:host.UTSave?.current?.()||null,
 device:device(),benchmark:read(REPORT,null),errors});

/* Pannello nelle Impostazioni. `kit` presta i mattoni dell'interfaccia di ui.js. */
function panel(parent,kit){
 const {el,button,section}=kit;
 const perf=section('Prestazioni',parent),row=el('label','checkRow'),check=el('input');
 check.type='checkbox';check.id='diagOverlayToggle';check.checked=overlay;
 check.onchange=()=>{overlay=check.checked;save(OVERLAY,overlay);refresh()};
 row.append(el('span','','Mostra le misure durante la partita'),check);
 const state=el('p','hint');state.id='diagState';state.setAttribute('role','status');
 const toggle=button('','soft dataBtn',()=>{if(run)finish(false);else start();paint()},'diagBenchmark');
 const table=el('div','diagTable');table.id='diagResult';
 perf.append(row,state,toggle,table);
 const log=section('Registro errori',parent),lines=el('div','diagErrors');lines.id='diagErrors';
 const wipe=button('Svuota registro','soft dataBtn',()=>{errors.length=0;save(ERRORS,null);paint()},'diagClear');
 log.append(lines,wipe);
 const out=section('Rapporto',parent),note=el('p','hint','Il file JSON contiene misure, errori, modello del telefono e versione. Non viene inviato a nessuno: scegli tu dove salvarlo.');
 out.append(note,button('Esporta rapporto','soft dataBtn',()=>{
  note.textContent=host.UTSave?.exportText('ultimo-turno-diagnostica-'+host.UTSave.stamp()+'.json',JSON.stringify(report(),null,1))?'Scegli dove salvare il rapporto.':'Esportazione non riuscita.';
 },'diagExport'));
 function paint(){
  const r=read(REPORT,null);
  state.textContent=run?'Benchmark in corso: '+clock(whole.sum/1000)+' di '+clock(run.seconds)+' di gioco. Il tempo in pausa e nei menu non conta.':
   'Il benchmark misura 20 minuti di gioco effettivo, anche in più partite. Puoi fermarlo prima.';
  toggle.textContent=run?'Ferma e salva':'Avvia benchmark';
  table.replaceChildren();
  if(r?.total)for(const [k,v] of [['Durata',clock(r.seconds)],['FPS medi',num(r.total.fps)],['1% low',num(r.total.low1)+' FPS'],['Frame p95',num(r.total.p95)+' ms'],
    ['Draw call',r.total.drawCalls+' (max '+r.total.maxDrawCalls+')'],['Triangoli',Math.round(r.total.triangles/1000)+'k (max '+Math.round(r.total.maxTriangles/1000)+'k)'],
    ['Scala di risoluzione',num(r.total.scale)+' (min '+num(r.total.minScale)+')'],['Memoria JS',r.memoryMB===null?'non disponibile':r.memoryMB+' MB']])
   table.append(el('span','',k),el('strong','',v));
  lines.replaceChildren();wipe.hidden=!errors.length;
  if(!errors.length)lines.append(el('p','hint','Nessun errore registrato.'));
  for(const e of errors.slice(-8).reverse()){
   const box=el('details'),head=el('summary','',e.message+(e.count>1?' · '+e.count+' volte':''));
   box.append(head,el('p','hint',[new Date(e.last).toLocaleString('it-IT'),e.place||e.screen,e.stack].filter(Boolean).join('\n')));lines.append(box);
  }
 }
 paint();
}
host.UTDiag={bench,setHeat(n){hot=n|0},attach(renderer){info={render:renderer.info.render,memory:renderer.info.memory,gl:()=>renderer.getContext()}},
 start,finish,report,panel,log,playing,leaving,meter,get running(){return !!run},get errors(){return errors.slice()},get drawn(){return shown}};
})(typeof window==='undefined'?globalThis:window);
