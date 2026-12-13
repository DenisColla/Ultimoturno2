/* Only the Android co-op build can supply this fixed, CSP-allowlisted endpoint.
 * The relay handles room creation. Game traffic then uses the LAN protocol. */
(function(host){
 'use strict';
 const MAX=128*1024,FAILED='Stanza Internet non raggiungibile. Controlla la rete e riprova.';
 const codeOK=v=>typeof v==='string'&&/^\d{8}$/.test(v);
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
  clearTimeout(s.timer);
  clearTimeout(s.retry);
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
  const s=active={ws:null,connected:false,waiting:false,timer:null,retry:null,delay:1000};
  // The host may be asleep. All opening attempts share one time budget.
  s.timer=setTimeout(()=>fail(s,FAILED),90000);
  const request=JSON.stringify(leader?{action:'create',version:1}:{action:'join',version:1,code});
  connect(s,url,leader,request);
  return active===s;
 }
 function connect(s,url,leader,request){
  if(active!==s)return;
  let ws,opened=false;
  try{ws=s.ws=new host.WebSocket(url)}catch(_){return fail(s,FAILED)}
  function lost(){
   if(active!==s||s.ws!==ws)return;
   // Once a room request may have been sent, never replay it. In particular,
   // an occupied room or a disconnected game always goes back to the lobby.
   if(opened)return fail(s,s.connected?'Il compagno si è disconnesso. Ricreate la stanza.':
    s.waiting?'La stanza è scaduta o la connessione si è interrotta.':FAILED);
   disconnect(s);
   s.retry=setTimeout(()=>connect(s,url,leader,request),s.delay);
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
   if(s.connected)return host.UTCoop.receive('data',text);
   let msg;
   try{if(text.length<1024)msg=JSON.parse(text)}catch(_){}
   if(msg?.event==='error')return fail(s,typeof msg.message==='string'?msg.message.slice(0,160):FAILED);
   if(leader&&!s.waiting&&msg?.event==='waiting'&&codeOK(msg.code)){
    clearTimeout(s.timer);s.waiting=true;
    return host.UTCoop.receive('waiting',JSON.stringify({online:true,ip:'',code:msg.code}));
   }
   if(msg?.event==='connected'&&msg.role===(leader?'host':'guest')&&(!leader||s.waiting)){
    clearTimeout(s.timer);s.connected=true;
    return host.UTCoop.receive('connected',msg.role);
   }
   fail(s,FAILED);
  };
 }
 host.UTRelay={
  available:()=>!!endpoint(),host:()=>open(true),join:(ip,code)=>ip===''&&open(false,code),close,
  send(text){
   const s=active;
   if(!s?.connected||s.ws.readyState!==1||s.ws.bufferedAmount>MAX||typeof text!=='string'||text.length>MAX)return false;
   s.ws.send(text);
   return true;
  }
 };
})(typeof window==='undefined'?globalThis:window);
