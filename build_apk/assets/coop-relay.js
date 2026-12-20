/* Only the Android co-op build can supply this fixed, CSP-allowlisted endpoint.
 * The relay handles room creation. Game traffic then uses the LAN protocol.
 * Resume v2: the relay issues one ticket per seat once both hellos speak
 * UT/2.0/5. A lost socket is replaced within REJOIN seconds without leaving
 * the room; the relay then holds a sync barrier until both phones confirm. */
(function(host){
 'use strict';
 const MAX=128*1024,FAILED='Stanza Internet non raggiungibile. Controlla la rete e riprova.';
 const GONE='Il compagno si è disconnesso. Ricreate la stanza.';
 const EXPIRED='Rientro non riuscito. Ricreate la stanza.';
 // Same window as relay REJOIN_SECONDS. Attempts back off from 0.5 to 4 s so
 // two phones behind one NAT stay within the relay's per-IP attempt budget.
 const RESUME_MS=90000,FIRST_DELAY=500,MAX_DELAY=4000;
 // During an acknowledged pause the relay keeps the seat for up to 10 minutes
 // (server.py PAUSED_REJOIN_SECONDS) and says so in the barrier's ms field.
 const PAUSED_MS=600000,GRACE_MS=5000;
 // 20 Hz samples are superseded by the next one: a few frames of backlog
 // means a congested uplink, so skip them rather than add latency.
 const SAMPLE_MAX=16*1024,sample=t=>t.startsWith('["frame",')||t.startsWith('["input",');
 const codeOK=v=>typeof v==='string'&&/^\d{8}$/.test(v);
 // Cloudflare's free daily quota resets at 00:00 UTC: 1:00 in Italy, 2:00 in
 // summer. Same function as relay-cf/src/quota.js (docs/V2_0.md §1.6-1.7).
 function quotaHour(now){
  const reset=Math.floor(now/86400000)*86400000+86400000;
  let h=1;try{h=Number(new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',hour:'numeric',hourCycle:'h23'}).format(reset))}catch(_){}
  return h===2?'le 2:00':"l'1:00";
 }
 function quotaText(now){return 'Server gratuito: limite giornaliero raggiunto, riprova dopo '+quotaHour(now)}
 // The Worker's own quota (error 1027) answers the upgrade with HTTP 429,
 // which a WebSocket cannot see: only a guess after repeated early failures.
 const QUOTA_GUESS=now=>'Server non raggiungibile: forse è stato raggiunto il limite giornaliero gratuito. Riprova dopo '+quotaHour(now);
 // Cloudflare Workers have no cold start (unlike Render): three closures before
 // onopen on *.workers.dev, with the network up, are reported at once (≈7 s).
 const cloudflare=url=>/\.workers\.dev\/room$/.test(url);
 const EARLY_QUOTA=3;
 const quotaLikely=s=>s.early>=EARLY_QUOTA&&host.navigator?.onLine!==false&&cloudflare(s.url);
 const refusal=msg=>typeof msg.message==='string'?msg.message.slice(0,160):msg.quota===true?quotaText(Date.now()):FAILED;
 const ticketOK=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
 let active=null;
 function endpoint(){
  try{
   const url=host.TurnoLAN?.relayUrl?.();
   const match=typeof url==='string'&&/^wss:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(?::([1-9]\d{0,4}))?\/room$/.exec(url);
   if(match&&(!match[1]||+match[1]<=65535)&&typeof host.WebSocket==='function')return url;
  }catch(_){}
  return '';
 }
 function disconnect(s){
  const ws=s.ws;
  if(!ws)return;
  s.ws=null;
  ws.onopen=ws.onmessage=ws.onerror=ws.onclose=null;
  try{ws.close()}catch(_){}
 }
 function close(){
  const s=active;
  if(!s)return;
  active=null;
  // A deliberate exit ends the room at once. Without it the partner would
  // wait the whole rejoin window for a phone that is not coming back.
  if(s.ticket&&s.ws?.readyState===1){
   try{s.ws.send('{"action":"leave"}')}catch(_){}
  }
  clearTimeout(s.timer);
  clearTimeout(s.retry);
  clearTimeout(s.budget);
  disconnect(s);
 }
 function fail(s,msg){
  if(active!==s)return;
  close();
  host.UTCoop.receive('closed',msg);
 }
 function open(leader,code){
  close();
  const url=endpoint();
  if(!url||(!leader&&!codeOK(code)))return false;
  const s=active={ws:null,url,role:leader?'host':'guest',code:leader?null:code,ticket:null,
   connected:false,waiting:false,state:'opening',suspended:false,timer:null,retry:null,budget:null,delay:1000,early:0};
  // The host may be asleep. All opening attempts share one time budget.
  s.timer=setTimeout(()=>fail(s,quotaLikely(s)?QUOTA_GUESS(Date.now()):FAILED),90000);
  const request=JSON.stringify(leader?{action:'create',version:1}:{action:'join',version:1,code});
  connect(s,leader,request);
  return active===s;
 }
 function connect(s,leader,request){
  if(active!==s)return;
  let ws,opened=false;
  try{ws=s.ws=new host.WebSocket(s.url)}catch(_){return fail(s,FAILED)}
  function lost(){
   if(active!==s||s.ws!==ws)return;
   if(s.connected)return dropped(s);
   // Once a room request may have been sent, never replay it. In particular,
   // an occupied room or an expired invitation always goes back to the lobby.
   if(opened)return fail(s,s.waiting?'La stanza è scaduta o la connessione si è interrotta.':FAILED);
   s.early++;
   if(quotaLikely(s))return fail(s,QUOTA_GUESS(Date.now()));
   disconnect(s);
   s.retry=setTimeout(()=>connect(s,leader,request),s.delay);
   s.delay=Math.min(s.delay*2,8000);
  }
  ws.onerror=ws.onclose=lost;
  ws.onopen=()=>{
   if(active!==s||s.ws!==ws||opened)return;
   opened=true;
   try{ws.send(request)}
   catch(_){fail(s,FAILED)}
  };
  ws.onmessage=event=>{
   if(active!==s||s.ws!==ws||!opened)return;
   const text=event.data;
   if(typeof text!=='string'||!text.length||text.length>MAX)return fail(s,FAILED);
   if(s.connected)return relayed(s,ws,text);
   let msg;
   try{if(text.length<1024)msg=JSON.parse(text)}catch(_){}
   if(msg?.event==='error')return fail(s,refusal(msg));
   // Relay keepalive while the partner has not joined yet (Cloudflare).
   if(leader&&s.waiting&&msg?.event==='waiting'&&msg.code===s.code)return;
   if(leader&&!s.waiting&&msg?.event==='waiting'&&codeOK(msg.code)){
    clearTimeout(s.timer);s.waiting=true;s.code=msg.code;
    return host.UTCoop.receive('waiting',JSON.stringify({online:true,ip:'',code:msg.code}));
   }
   if(msg?.event==='connected'&&msg.role===s.role&&(!leader||s.waiting)){
    clearTimeout(s.timer);s.connected=true;s.state='live';
    return host.UTCoop.receive('connected',msg.role);
   }
   fail(s,FAILED);
  };
 }
 // Tell coop-link once per outage. The game pauses until 'resumed'.
 function suspend(s){
  if(s.suspended)return;
  s.suspended=true;
  // Bound the whole outage, including a barrier the partner never joins.
  s.budget=setTimeout(()=>fail(s,EXPIRED),RESUME_MS);
  host.UTCoop.receive('suspended','');
 }
 // A longer reservation announced by the relay (paused room) extends the budget.
 function reserve(s,ms){
  if(active!==s||!s.suspended||!Number.isFinite(ms)||ms<=RESUME_MS)return;
  clearTimeout(s.budget);
  s.budget=setTimeout(()=>fail(s,EXPIRED),Math.min(PAUSED_MS,ms)+GRACE_MS);
 }
 function dropped(s){
  disconnect(s);
  // Without tickets (before both hellos) the relay has already closed the room.
  if(!s.ticket)return fail(s,GONE);
  s.state='resuming';
  suspend(s);
  if(active!==s)return;
  clearTimeout(s.retry);
  s.delay=FIRST_DELAY;
  s.retry=setTimeout(()=>reconnect(s),s.delay);
 }
 function reconnect(s){
  if(active!==s)return;
  s.retry=null;
  let ws,opened=false;
  function retry(){
   if(active!==s||s.ws!==ws)return;
   disconnect(s);
   backoff(s);
  }
  try{ws=s.ws=new host.WebSocket(s.url)}catch(_){s.ws=null;return backoff(s)}
  ws.onerror=ws.onclose=retry;
  ws.onopen=()=>{
   if(active!==s||s.ws!==ws||opened)return;
   opened=true;
   try{ws.send(JSON.stringify({action:'resume',version:2,code:s.code,role:s.role,ticket:s.ticket}))}
   catch(_){retry()}
  };
  ws.onmessage=event=>{
   if(active!==s||s.ws!==ws||!opened)return;
   const text=event.data;
   if(typeof text!=='string'||!text.length||text.length>MAX)return fail(s,FAILED);
   relayed(s,ws,text,retry);
  };
 }
 function backoff(s){
  s.state='resuming';
  s.delay=Math.min(s.delay*2,MAX_DELAY);
  s.retry=setTimeout(()=>reconnect(s),s.delay);
 }
 // After 'connected': arrays are game packets, objects are relay events.
 function relayed(s,ws,text,retry){
  if(text.charCodeAt(0)!==123){
   // The barrier discards game traffic. Anything unconfirmed is replayed.
   if(s.state==='live')host.UTCoop.receive('data',text);
   return;
  }
  let msg;
  try{if(text.length<1024)msg=JSON.parse(text)}catch(_){}
  switch(msg?.event){
   case 'ticket':
    if(!ticketOK(msg.ticket)||!s.code)return fail(s,FAILED);
    s.ticket=msg.ticket;return;
   case 'reconnecting':
    s.state='barrier';suspend(s);
    return reserve(s,msg.ms);
   case 'sync':
    if(!Number.isSafeInteger(msg.id))return fail(s,FAILED);
    s.state='barrier';suspend(s);
    reserve(s,msg.ms);
    if(active!==s)return;
    try{ws.send(JSON.stringify({action:'sync',id:msg.id}))}catch(_){}
    return;
   case 'resumed':
    if(s.state==='live')return;
    s.state='live';s.delay=FIRST_DELAY;
    clearTimeout(s.budget);s.budget=null;
    if(s.suspended){s.suspended=false;host.UTCoop.receive('resumed','')}
    return;
   case 'error':
    // A full server or a rate limit may clear before the rejoin window ends.
    // The daily quota never clears before the rejoin window ends.
    if(retry&&s.state==='resuming'&&msg.retry===true&&msg.quota!==true)return retry();
    return fail(s,refusal(msg));
  }
  fail(s,FAILED);
 }
 host.UTRelay={
  available:()=>!!endpoint(),
  // The first connection may wait for a cold start (Render), not on Cloudflare.
  coldStart(){const url=endpoint();return !!url&&!cloudflare(url)},
  host:()=>open(true),join:(ip,code)=>ip===''&&open(false,code),close,
  // coop-link heard nothing for a while. A half-open socket never reports
  // its own death, so replace it and let the ticket restore the seat.
  suspect(){
   const s=active;
   if(s?.connected&&s.ticket&&s.state==='live')dropped(s);
  },
  get suspended(){return !!active?.suspended},
  // True once the relay has issued this seat's ticket.
  get resumable(){return !!active?.ticket},
  // False while a sample would only queue behind a congested uplink.
  canSend(){
   const s=active;
   return s?.state==='live'&&s.ws?.readyState===1&&s.ws.bufferedAmount<=SAMPLE_MAX;
  },
  send(text){
   const s=active;
   if(s?.state!=='live'||s.ws?.readyState!==1||typeof text!=='string'||text.length>MAX||
      s.ws.bufferedAmount>(sample(text)?SAMPLE_MAX:MAX))return false;
   s.ws.send(text);
   return true;
  }
 };
})(typeof window==='undefined'?globalThis:window);
