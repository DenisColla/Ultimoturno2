/* Exercise the Android co-op transports on a deterministic clock. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const sources=['coop-link','coop-relay'].map(name=>fs.readFileSync(
 path.join(__dirname,'../build_apk/assets',name+'.js'),'utf8'));
const endpoint='wss://relay.example/room',code='00004201';
function phone(url=endpoint){
 let clock=0,next=0;
 const jobs=new Map(),sockets=[],errors=[],events=[];
 function after(fn,ms,repeat=false){
  jobs.set(++next,{fn,at:clock+ms,period:repeat?ms:0});return next;
 }
 function advance(ms){
  const limit=clock+ms;
  for(;;){
   let id,job;
   for(const [key,item] of jobs)if(item.at<=limit&&(!job||item.at<job.at)){id=key;job=item}
   if(!job)break;
   clock=job.at;
   if(job.period)job.at+=job.period;else jobs.delete(id);
   job.fn();
  }
  clock=limit;
 }
 class WebSocket{
  constructor(address){
   assert.equal(address,endpoint);
   this.at=clock;this.sent=[];this.readyState=0;this.bufferedAmount=0;sockets.push(this);
  }
  open(){this.readyState=1;this.onopen()}
  message(obj){this.onmessage({data:JSON.stringify(obj)})}
  send(text){this.sent.push(JSON.parse(text))}
  close(){this.readyState=3}
 }
 const ctx=vm.createContext({WebSocket,performance:{now:()=>clock},
  TurnoLAN:{relayUrl:()=>url,join:()=>true,close(){}},
  setTimeout:after,setInterval:(f,t)=>after(f,t,true),
  clearInterval:id=>jobs.delete(id),clearTimeout:id=>jobs.delete(id)});
 ctx.window=ctx;
 for(const src of sources)vm.runInContext(src,ctx);
 const relay=ctx.UTRelay,link=ctx.UTCoop.create({
  closed:m=>errors.push(m),status:(key,data)=>events.push([key,data])
 });
 return {link,relay,advance,sockets,errors,events,jobs,
  host:()=>link.host('salo',relay),join:()=>link.join('',code,'edo',relay)};
}
for(const address of ['',null,'http://relay.example/room','wss://bad.example/room?token=hidden']){
 const p=phone(address);
 assert(!p.relay.available()&&!p.host()&&!p.join());
 assert.equal(p.sockets.length,0);assert.equal(p.jobs.size,0);
}
{
 const p=phone();assert(p.join());
 const first=p.sockets[0],lateOpen=first.onopen,lateClose=first.onclose;
 first.onerror();lateClose();
 p.advance(999);assert.equal(p.sockets.length,1);p.advance(1);
 lateOpen();assert(!first.sent.length);assert.equal(first.readyState,3);
 for(const delay of [2000,4000,8000,8000]){
  p.sockets.at(-1).onclose();p.advance(delay);
 }
 assert.deepEqual(p.sockets.map(s=>s.at),[0,1000,3000,7000,15000,23000]);
 p.advance(47000);
 const ws=p.sockets.at(-1);ws.open();
 assert.deepEqual(ws.sent,[{action:'join',version:1,code}]);
 ws.message({event:'connected',role:'guest'});assert(p.link.active);
 assert.equal(ws.sent[1][0],'hello');
 assert.equal(p.errors.length,0);
 ws.onclose();p.advance(100000);
 assert.equal(p.sockets.length,6);assert.equal(p.errors.length,1);assert.equal(p.jobs.size,0);
}
{
 const p=phone();assert(p.host());
 p.advance(65000);
 const ws=p.sockets[0];ws.open();
 assert.deepEqual(ws.sent,[{action:'create',version:1}]);
 ws.message({event:'waiting',code});assert.equal(p.events.at(-1)[1].code,code);
 p.advance(599000);assert.equal(p.errors.length,0);
 p.advance(2000);assert.equal(p.errors.length,1);assert.equal(p.jobs.size,0);
}
{
 const p=phone();assert(p.join());
 const ws=p.sockets[0];ws.open();
 ws.message({event:'error',message:'Stanza inesistente.'});
 p.advance(120000);
 assert.deepEqual(p.errors,['Stanza inesistente.']);assert.equal(p.sockets.length,1);assert.equal(p.jobs.size,0);
}
for(const opened of [false,true]){
 const p=phone();assert(p.host());
 const ws=p.sockets[0],lateOpen=ws.onopen,lateClose=ws.onclose;
 if(opened)ws.open();
 ws.onerror();
 if(!opened)p.link.leave();
 lateOpen();lateClose();
 p.advance(120000);
 assert.equal(p.sockets.length,1);assert.equal(p.errors.length,+opened);assert.equal(p.jobs.size,0);
}
{
 const p=phone();assert(p.host());
 const old=p.sockets[0],late=old.onmessage;
 old.onerror();assert(p.join());
 late({data:'{}'});p.advance(5000);
 assert.equal(p.sockets.length,2);assert.equal(p.errors.length,0);
 p.link.leave();assert.equal(p.jobs.size,0);
}
for(const leader of [false,true]){
 const p=phone();assert(leader?p.host():p.join());
 p.advance(89999);assert.equal(p.errors.length,0);
 p.advance(1);assert.equal(p.errors.length,1);assert.equal(p.jobs.size,0);
 assert.equal(p.sockets[0].readyState,3);
}
{
 const p=phone();assert(p.link.join('192.168.1.5',code,'edo'));
 p.advance(17000);assert.equal(p.errors.length,1);assert.equal(p.jobs.size,0);
}
console.log('OK · cold relay, capped backoff, single submission, stale events, cancellation, room and LAN timeouts');
