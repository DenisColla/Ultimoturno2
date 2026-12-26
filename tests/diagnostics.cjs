/* Statistiche dei frame, sessione di benchmark e registro errori (diagnostics.js). */
'use strict';
const assert=require('node:assert/strict'),file=require.resolve('../build_apk/assets/diagnostics.js');
const values=new Map(),handlers={};
global.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
global.addEventListener=(k,f)=>{handlers[k]=f};
const boot=()=>{delete require.cache[file];require(file);return UTDiag};
let diag=boot();

// 990 frames at 10 ms and 10 at 50 ms: the slowest hundredth runs at 20 FPS.
const m=diag.meter();for(let i=0;i<1000;i++)m.add(i%100?10:50,100+(i%2),2000,.8);
const r=m.row();
assert.equal(r.fps,+(1000/10.4).toFixed(1));assert(Math.abs(r.low1-20)<.3,r.low1);assert(r.p95>=10&&r.p95<=10.5);assert.equal(r.worst,50);
assert.equal(r.maxDrawCalls,101);assert.equal(r.triangles,2000);assert.equal(r.scale,.8);
m.reset();assert.equal(m.row(),null);m.add(900,1,1,1);assert.equal(m.row().worst,900);

// A session counts played time, keeps one row a minute and stops alone.
const render={calls:120,triangles:90000};
diag.attach({info:{render,memory:{textures:30,geometries:80}},getContext:()=>null});
assert.equal(diag.bench.on,false);diag.start(150);assert(diag.bench.on);
for(let i=0;i<5000&&diag.running;i++)diag.bench.frame(40,.9);
assert(!diag.running&&!diag.bench.on);
const saved=JSON.parse(values.get('turno.diag.report'));
assert(saved.complete);assert.equal(saved.seconds,150);assert.equal(saved.minutes.length,3);assert.equal(saved.total.fps,25);
assert.equal(saved.minutes[0].textures,30);assert.equal(saved.total.drawCalls,120);
// Pauses, returns from the background and invalid samples are not frames.
diag.start(60);for(const x of [0,-1,NaN,1500])diag.bench.frame(x,1);assert.equal(diag.finish(),null);
assert.equal(JSON.parse(values.get('turno.diag.report')).seconds,150);
// No allocation per frame in the measured path.
diag.start(1e9);const before=()=>process.memoryUsage().heapUsed;for(let i=0;i<2e4;i++)diag.bench.frame(.001,1);
const h0=before();for(let i=0;i<2e5;i++)diag.bench.frame(.001,1);assert(before()-h0<4e5,'allocazioni '+(before()-h0));diag.finish();

// Errors: repeated ones share an entry, the log is bounded and survives a restart.
const fault=new TypeError('x non definito');fault.stack='TypeError\n at https://appassets.androidplatform.net/assets/main.js:1:2';
for(let i=0;i<500;i++)handlers.error({message:'x non definito',error:fault,filename:'main.js',lineno:1,colno:2});
handlers.unhandledrejection({reason:new Error('rete')});handlers.error({});
assert.deepEqual(diag.errors.map(e=>e.kind),['errore','promessa']);assert.equal(diag.errors[0].count,500);assert(!/https?:/.test(diag.errors[0].stack));
for(let i=0;i<80;i++)diag.log('errore','n'+i);assert.equal(diag.errors.length,30);
diag=boot();assert(diag.errors.length>0&&diag.errors.length<=30);

// A match left open means that the process died there; leaving it properly does not.
diag.playing('arcade · livello 5');diag=boot();
assert(diag.errors.some(e=>e.kind==='chiusura'&&/livello 5/.test(e.stack)));
const n=diag.errors.length;diag.playing('arcade');diag.playing('');diag=boot();assert.equal(diag.errors.length,n);
diag.playing('arcade');handlers.pagehide();const again=boot();assert.equal(again.errors.length,n);
const report=again.report();assert.equal(report.format,'ultimo-turno.diagnostica');assert(report.errors.length&&report.benchmark.total);JSON.stringify(report);
console.log('OK · percentili, sessione a minuti, registro errori limitato, chiusura improvvisa');
