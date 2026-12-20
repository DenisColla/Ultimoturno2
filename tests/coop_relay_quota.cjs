/* node tests/coop_relay_quota.cjs: coop-relay.js and the free Cloudflare relay.
 * A fake WebSocket and a virtual clock: no network.
 *  - quota frame (open and resume): exact message, never retried;
 *  - repeated "waiting" keepalives while the partner has not joined;
 *  - three early closures on *.workers.dev → the quota guess, elsewhere FAILED. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const SOURCE=fs.readFileSync(path.join(root,'build_apk/assets/coop-relay.js'),'utf8');
const FAILED='Stanza Internet non raggiungibile. Controlla la rete e riprova.';
const TICKET='ab'.repeat(32);

function quotaHour(now){
 const reset=Math.floor(now/86400000)*86400000+86400000;
 const h=Number(new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',hour:'numeric',hourCycle:'h23'}).format(reset));
 return h===2?'le 2:00':"l'1:00";
}

function harness(url,online){
 let now=0,seq=0;
 const timers=new Map(),sockets=[],events=[];
 const env={
  setTimeout:(fn,ms)=>{const id=++seq;timers.set(id,{at:now+Math.max(0,ms|0),fn});return id},
  clearTimeout:id=>{timers.delete(id)},
  TurnoLAN:{relayUrl:()=>url},
  UTCoop:{receive:(kind,data)=>events.push([kind,data])},
  console,Intl,JSON,Date,
 };
 if(online!==undefined)env.navigator={onLine:online};
 class WebSocket{
  constructor(u){assert.equal(u,url);this.sent=[];this.readyState=0;this.bufferedAmount=0;sockets.push(this)}
  send(t){this.sent.push(t)}
  close(){this.readyState=3}
  open(){this.readyState=1;this.onopen&&this.onopen()}
  message(m){this.onmessage&&this.onmessage({data:typeof m==='string'?m:JSON.stringify(m)})}
  lose(){this.readyState=3;this.onclose&&this.onclose()}
 }
 env.WebSocket=WebSocket;
 env.window=env;
 vm.runInContext(SOURCE,vm.createContext(env),{filename:'coop-relay.js'});
 function advance(ms){
  const end=now+ms;
  for(;;){
   let next=null;
   for(const [id,t] of timers)if(t.at<=end&&(!next||t.at<next[1].at))next=[id,t];
   if(!next)break;
   timers.delete(next[0]);now=next[1].at;next[1].fn();
  }
  now=end;
 }
 return {relay:env.UTRelay,sockets,events,advance,closed:()=>events.filter(e=>e[0]==='closed')};
}

const CF='wss://ultimo-turno-relay.mario-rossi.workers.dev/room';

// 1. Quota frame while opening: exact text, no new attempt, even after minutes.
{
 const h=harness(CF);
 assert(h.relay.host());
 h.sockets[0].open();
 assert.equal(h.sockets[0].sent[0],'{"action":"create","version":1}');
 const text="Server gratuito: limite giornaliero raggiunto, riprova dopo l'1:00";
 h.sockets[0].message({event:'error',message:text,quota:true,reset:Date.UTC(2027,0,16)});
 assert.deepEqual(h.closed(),[['closed',text]]);
 h.advance(600000);
 assert.equal(h.sockets.length,1);assert.equal(h.closed().length,1);
 // Without a message the client composes the same text itself.
 const g=harness(CF);
 assert(g.relay.join('','12345678'));
 g.sockets[0].open();
 g.sockets[0].message({event:'error',quota:true});
 assert.deepEqual(g.closed(),[['closed','Server gratuito: limite giornaliero raggiunto, riprova dopo '+quotaHour(Date.now())]]);
 g.advance(600000);assert.equal(g.sockets.length,1);
 console.log('OK · frame di quota in apertura: messaggio esatto, nessun nuovo tentativo');
}

// 2. Quota frame while resuming a seat: the room ends at once, never retried.
{
 const h=harness(CF);
 assert(h.relay.host());
 const ws=h.sockets[0];ws.open();
 ws.message({event:'waiting',code:'00012345'});
 ws.message({event:'connected',role:'host'});
 ws.message({event:'ticket',ticket:TICKET});
 assert(h.relay.resumable);
 ws.lose();
 assert(h.relay.suspended);
 h.advance(500);
 assert.equal(h.sockets.length,2);
 const next=h.sockets[1];next.open();
 assert.deepEqual(JSON.parse(next.sent[0]),{action:'resume',version:2,code:'00012345',role:'host',ticket:TICKET});
 // A transient refusal is retried, a quota refusal is not (even with retry:true).
 next.message({event:'error',message:'Server occupato. Riprova più tardi.',retry:true});
 h.advance(1000);
 assert.equal(h.sockets.length,3);
 h.sockets[2].open();
 const text="Server gratuito: limite giornaliero raggiunto, riprova dopo le 2:00";
 h.sockets[2].message({event:'error',message:text,quota:true,retry:true});
 assert.deepEqual(h.closed(),[['closed',text]]);
 h.advance(120000);
 assert.equal(h.sockets.length,3);
 console.log('OK · frame di quota durante il rientro: stanza chiusa con il messaggio, nessun nuovo tentativo');
}

// 3. Keepalive: the same "waiting" repeated every 40 s while nobody joins.
{
 const h=harness(CF);
 assert(h.relay.host());
 const ws=h.sockets[0];ws.open();
 for(let i=0;i<4;i++){ws.message({event:'waiting',code:'87654321'});h.advance(40000)}
 assert.equal(h.events.filter(e=>e[0]==='waiting').length,1);
 assert.equal(h.closed().length,0);
 // A different code is still a protocol error.
 ws.message({event:'connected',role:'host'});
 assert.deepEqual(h.events.at(-1),['connected','host']);
 const other=harness(CF);
 other.relay.host();other.sockets[0].open();
 other.sockets[0].message({event:'waiting',code:'11111111'});
 other.sockets[0].message({event:'waiting',code:'22222222'});
 assert.deepEqual(other.closed(),[['closed',FAILED]]);
 // The guest never accepts "waiting".
 const guest=harness(CF);
 guest.relay.join('','11111111');guest.sockets[0].open();
 guest.sockets[0].message({event:'waiting',code:'11111111'});
 assert.deepEqual(guest.closed(),[['closed',FAILED]]);
 console.log('OK · "waiting" ripetuto con lo stesso codice accettato come keepalive, codice diverso rifiutato');
}

// 4. Worker quota (HTTP 429 at the upgrade): only closures before onopen.
// The guess comes at the third closure (attempts at 0, 1 and 3 s), not when the 90 s budget
// ends: Cloudflare has no cold start to wait for (review 2.0).
{
 const h=harness(CF);
 assert(h.relay.host());
 h.sockets[0].lose();h.advance(1000);
 h.sockets[1].lose();assert.equal(h.closed().length,0);h.advance(2000);
 assert.equal(h.sockets.length,3);
 h.sockets[2].lose();
 assert.deepEqual(h.closed(),[['closed','Server non raggiungibile: forse è stato raggiunto il limite giornaliero gratuito. Riprova dopo '+quotaHour(Date.now())]],
  'avviso di quota solo allo scadere dei 90 s');
 h.advance(120000);assert.equal(h.sockets.length,3,'nuovi tentativi dopo l\'avviso');assert.equal(h.closed().length,1);
 // Render (cold start) and a phone offline keep retrying for the whole budget.
 for(const [url,online] of [['wss://ultimo-turno-relay.onrender.com/room',undefined],[CF,false]]){
  const r=harness(url,online);r.relay.host();
  r.sockets[0].lose();r.advance(1000);r.sockets[1].lose();r.advance(2000);r.sockets[2].lose();
  assert.equal(r.closed().length,0);r.advance(4000);assert.equal(r.sockets.length,4);
 }
 // The joining hint: no cold start on Cloudflare.
 assert.equal(h.relay.coldStart(),false);
 assert.equal(harness('wss://ultimo-turno-relay.onrender.com/room').relay.coldStart(),true);
 console.log('OK · terza chiusura prima di onopen su *.workers.dev: avviso di quota subito (≈3 s), Render e rete assente riprovano');
}
function earlyFailures(url,online){
 const h=harness(url,online);
 assert(h.relay.host());
 for(let i=0;i<20&&h.closed().length===0;i++){
  const ws=h.sockets.at(-1);
  if(ws.readyState===0)ws.lose();
  h.advance(8000);
 }
 h.advance(100000);
 assert.equal(h.closed().length,1);
 return {text:h.closed()[0][1],attempts:h.sockets.length};
}
{
 const guess=earlyFailures(CF);
 assert(guess.attempts>=3);
 assert.equal(guess.text,'Server non raggiungibile: forse è stato raggiunto il limite giornaliero gratuito. Riprova dopo '+quotaHour(Date.now()));
 assert.equal(earlyFailures(CF,true).text,guess.text);
 assert.equal(earlyFailures(CF,false).text,FAILED);
 assert.equal(earlyFailures('wss://ultimo-turno-relay.onrender.com/room').text,FAILED);
 // Fewer than three early closures: the generic message.
 const h=harness(CF);
 h.relay.host();h.sockets[0].lose();h.advance(1000);h.sockets[1].lose();h.advance(100000);
 assert.deepEqual(h.closed(),[['closed',FAILED]]);
 // A socket that opened and then dropped is not a quota symptom either.
 const o=harness(CF);
 o.relay.host();o.sockets[0].open();o.sockets[0].lose();
 assert.deepEqual(o.closed(),[['closed',FAILED]]);
 console.log('OK · tre chiusure prima di onopen su *.workers.dev → avviso di quota probabile; altri host, rete assente o meno tentativi → messaggio generico');
}
