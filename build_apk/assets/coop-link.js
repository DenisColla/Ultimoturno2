/* The LAN bridge or online relay owns the socket. Both deliver game packets
 * in FIFO order and provide their own room code. No dependency on Three. */
(function(host){
 'use strict';
 const VERSION='UT/1.6.1/4',MAX_BYTES=128*1024;
 // Standalone WebViews and tests can establish a link before loading Three.
 const quotas=[12,24,36,42,48,54,60,66,72,78,84,90,96];
 const validLevel=n=>Number.isInteger(n)&&n>=1&&n<=quotas.length;
 const validSeed=n=>Number.isInteger(n)&&n>=1&&n<=0x7fffffff;
 // Shape at the transport boundary, control ranges in UTCoopGame.input.
 const controls=p=>Array.isArray(p)&&p.length===13&&p.every(Number.isFinite);
 const INVALID='Messaggio co-op non valido. Ricreate la stanza.';
 const FAILED='Connessione interrotta. Controlla la rete e riprova.';
 const TIMEOUT='Il compagno non risponde. Ricreate la stanza.';
 const now=()=>host.performance?.now?.()??Date.now();
 const hero=id=>id==='edo'||id==='salo'||id==='aaron'||id==='skanderbeg';
 const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const codeOK=v=>typeof v==='string'&&/^\d{8}$/.test(v);
 function privateIP(ip){
  if(typeof ip!=='string'||ip.length>15)return false;
  const parts=ip.split('.');
  if(parts.length!==4||parts.some(s=>!/^(0|[1-9]\d{0,2})$/.test(s)||+s>255))return false;
  const a=+parts[0],b=+parts[1];
  return a===10||a===172&&b>=16&&b<=31||a===192&&b===168;
 }
 function fits(text){
  if(typeof text!=='string'||!text.length||text.length>MAX_BYTES)return false;
  if(text.length<=MAX_BYTES/3)return true;
  let bytes=0;
  for(let i=0;i<text.length;i++){
   const cp=text.codePointAt(i);
   bytes+=cp<128?1:cp<2048?2:cp<65536?3:4;
   if(cp>=65536)i++;
   if(bytes>MAX_BYTES)return false;
  }
  return true;
 }
 // Reject hostile keys before parsed records reach any state-merging code.
 function safe(v,depth=0){
  if(depth>14)return false;
  if(v===null||typeof v==='string'||typeof v==='boolean')return true;
  if(typeof v==='number')return Number.isFinite(v);
  if(Array.isArray(v)){
   for(let i=0;i<v.length;i++)if(!safe(v[i],depth+1))return false;
   return true;
  }
  if(!record(v))return false;
  for(const key in v){
   if(key==='__proto__'||key==='constructor'||key==='prototype'||!safe(v[key],depth+1))return false;
  }
  return true;
 }
 // The seed selects the same initial sleepers on both phones. It is not a credential.
 function chooseSeed(){
  const seed=new Uint32Array(1);
  if(host.crypto?.getRandomValues)host.crypto.getRandomValues(seed);
  else seed[0]=Math.random()*0x100000000;
  return (seed[0]&0x7fffffff)||1;
 }
 let recipient=null;
 function create(cb={}){
  let session=null;
  function leave(){
   const s=session;
   if(!s)return;
   session=null;
   if(recipient===s)recipient=null;
   clearInterval(s.timer);clearTimeout(s.retry);
   try{s.lan.close()}catch(_){}
  }
  function stop(s,message){
   if(session!==s)return false;
   const show=s.phase!=='complete';
   leave();
   if(show)cb.closed?.(message);
   return false;
  }
  // Drop a superseded sample on backpressure. Control messages (start, pause,
  // result) keep their order and get up to two seconds to clear the native queue.
  function write(s,text){
   try{
    if(s.lan.send(text)){s.lastSent=now();s.blocked=null;return true}
   }catch(_){return stop(s,FAILED)}
   const t=now();
   if(s.blocked===null)s.blocked=t;
   if(t-s.blocked>=2000)stop(s,FAILED);
   return false;
  }
  function retry(s){
   if(session!==s)return;
   s.retry=null;
   while(s.pending.length){
    if(!write(s,s.pending[0])){
     if(session===s)s.retry=setTimeout(()=>retry(s),50);
     return;
    }
    s.pending.shift();
   }
  }
  function send(s,type,value=null,important=true){
   if(!s||s!==session||!s.connected||(!important&&s.pending.length))return false;
   let text;
   // Preserve the legacy hello envelope so an old app can explain the
   // version mismatch. Subsequent packets belong to one level attempt.
   const message=[type,++s.outgoing,value];
   if(type!=='hello')message.push(s.round);
   try{text=JSON.stringify(message)}catch(_){return stop(s,INVALID)}
   if(!fits(text))return stop(s,'Dati di gioco troppo grandi. Ricreate la stanza.');
   if(!s.pending.length&&write(s,text))return true;
   if(!important||s!==session)return false;
   if(s.pending.length>=8)return stop(s,FAILED);
   s.pending.push(text);
   if(s.retry===null)s.retry=setTimeout(()=>retry(s),50);
   return true;
  }
  function heartbeat(s){
   if(session!==s)return;
   const t=now();
   if(t>s.deadline)return stop(s,s.phase==='opening'&&s.host?'Stanza scaduta. Creane una nuova.':TIMEOUT);
   if(!s.connected)return;
   // During the first draw a slow GPU may block its WebView. The loading
   // deadline bounds that phase separately from the live heartbeat.
   if(s.phase!=='loading'&&t-s.lastReceived>20000)return stop(s,TIMEOUT);
   // A live socket can keep sending pings after its simulation stalls. Only
   // inputs / frames count as progress, except during an acknowledged pause.
   if(s.phase==='live'&&(!s.paused&&t-s.lastGame>20000||t>s.pauseDeadline))return stop(s,TIMEOUT);
   if(t-s.lastSent>=4000)send(s,'ping',null,false);
  }
  function begin(s){
   s.phase='live';s.deadline=s.pauseDeadline=Infinity;s.lastGame=now();
   if(s.host&&!send(s,'go'))return;
   cb.begin?.();
  }
  async function load(s,continuing){
   try{
    const round=s.round;
    s.localReady=s.peerReady=s.paused=false;
    s.phase='loading';s.deadline=now()+90000;
    cb.status?.('connected',{level:s.level,host:s.host});
    if(session!==s)return;
    const ok=await cb.load?.({host:s.host,mateId:s.mateId,seed:s.seed,level:s.level,continuing});
    if(session!==s||s.round!==round)return; // Never revive a superseded load.
    if(ok===false)throw Error();
    s.localReady=true;
    cb.status?.('loading',{local:true,peer:s.peerReady});
    if(send(s,'ready')&&s.host&&s.peerReady&&s.phase==='loading')begin(s);
   }catch(_){stop(s,'Caricamento co-op non riuscito. Riprova.')}
  }
  function pause(s,on){
   if(s.paused===on)return true;
   s.paused=on;s.pauseDeadline=Infinity;
   if(!on)s.lastGame=now();
   if(s.host&&!send(s,'pause',on))return false;
   cb.pause?.(on);return true;
  }
  function validResult(s,won,stats){
   const quota=host.ArcCombat?.coopQuota?.(s.level)??quotas[s.level-1];
   return typeof won==='boolean'&&record(stats)&&stats.mode==='coop'&&stats.level===s.level&&
    Number.isInteger(stats.kills)&&stats.kills>=0&&stats.kills<=quota&&(!won||stats.kills===quota)&&
    Number.isSafeInteger(stats.score)&&stats.score>=0&&Object.keys(stats).length===4;
  }
  function finish(s,won,stats){
   if(!validResult(s,won,stats))return stop(s,INVALID);
   if(s.host&&!send(s,'end',[won,stats]))return false;
   s.phase=won&&s.level===quotas.length?'complete':'result';
   s.won=won;s.paused=s.localReady=s.peerReady=false;
   cb.finish?.(won,stats);return true;
  }
  function advance(s,level,seed){
   s.level=level;s.seed=seed;s.round++;
   load(s,s.won);
  }
  function readiness(s){
   cb.status?.('ready',{local:s.localReady,peer:s.peerReady});
   if(session!==s||s.phase!=='result'||!s.host||!s.peerReady||!s.localReady)return;
   // The host chooses only the next random seed. Both phones independently
   // derive the destination, including a retry of the final encounter.
   const level=s.level+Number(s.won);
   let seed=chooseSeed();
   if(seed===s.seed)seed=seed%0x7fffffff+1;
   if(send(s,'advance',[level,seed]))advance(s,level,seed);
  }
  function next(){
   const s=session;
   if(s?.phase!=='result'||s.localReady||!send(s,'next'))return false;
   s.localReady=true;readiness(s);return session===s;
  }
  function packet(s,text){
   if(!fits(text))return stop(s,INVALID);
   const p=JSON.parse(text);
   if(!Array.isArray(p))return stop(s,INVALID);
   const [key,seq,data,round]=p;
   if(!Number.isSafeInteger(seq)||seq<1||typeof key!=='string')return stop(s,INVALID);
   if(seq<=s.incoming)return; // late or repeated sample
   if(s.phase==='hello'){
    if(key!=='hello'||p.length!==3||!Array.isArray(data)||data.length!==3)return stop(s,INVALID);
    if(data[0]!==VERSION)return stop(s,'Versioni incompatibili. Aggiornate il gioco su entrambi i telefoni.');
    const [,mateId,choice]=data;
    if(!hero(mateId))return stop(s,INVALID);
    if(s.host){
     if(choice!==null)return stop(s,INVALID);
    }else{
     if(!Array.isArray(choice)||choice.length!==2||!validLevel(choice[0])||!validSeed(choice[1]))return stop(s,INVALID);
     [s.level,s.seed]=choice;
    }
    s.mateId=mateId;s.incoming=seq;s.lastReceived=now();
    load(s,false);return;
   }
   if(p.length!==4||!Number.isSafeInteger(round)||round<1||round>s.round)return stop(s,INVALID);
   if(round<s.round)return; // delayed controls from a finished attempt
   s.incoming=seq;s.lastReceived=now();
   if(key==='ping'&&data===null||s.phase==='complete')return;
   if(s.phase==='result'){
    // A guest may still be playing when the host sends the result.
    if(s.host&&(key==='input'||key==='askPause')&&!s.peerReady)return;
    if(key==='next'&&data===null&&!s.peerReady){
     s.peerReady=true;readiness(s);return;
    }
    if(!s.host&&key==='advance'&&s.localReady&&s.peerReady&&Array.isArray(data)&&data.length===2&&
       data[0]===s.level+Number(s.won)&&validLevel(data[0])&&validSeed(data[1])&&data[1]!==s.seed){
     advance(s,data[0],data[1]);return;
    }
    return stop(s,INVALID);
   }
   if(s.phase==='loading'){
    if(key==='ready'&&data===null&&!s.peerReady){
     s.peerReady=true;
     cb.status?.('loading',{local:s.localReady,peer:true});
     if(s.host&&s.localReady)begin(s);
     return;
    }
    if(!s.host&&key==='go'&&data===null&&s.peerReady&&s.localReady){begin(s);return}
    return stop(s,INVALID);
   }
   if(s.phase!=='live')return stop(s,INVALID);
   if(key===(s.host?'askPause':'pause')&&typeof data==='boolean'){
    pause(s,data);return;
   }
   if(!s.host&&key==='end'&&Array.isArray(data)&&data.length===2){
    finish(s,data[0],data[1]);return;
   }
   // The game samples controls and snapshots at 20 Hz. TCP may deliver a batch
   // together, so order is based on the sequence, never the arrival timestamp.
   if(s.host&&key==='input'&&controls(data)){
    if(s.paused)return;
    if(cb.input?.(data)===false)return stop(s,INVALID);
    s.lastGame=s.lastReceived;
    return;
   }
   if(!s.host&&key==='frame'&&record(data)&&safe(data)){
    if(s.paused)return;
    if(cb.frame?.(data)===false)return stop(s,INVALID);
    s.lastGame=s.lastReceived;
    return;
   }
   stop(s,INVALID);
  }
  function receive(s,kind,text){
   if(session!==s)return;
   try{
    if(kind==='closed')return stop(s,typeof text==='string'&&text.trim()?text.slice(0,200):FAILED);
    if(kind==='waiting'&&s.phase==='opening'&&s.host&&fits(text)){
     const room=JSON.parse(text);
     if(!record(room)||!codeOK(room.code))return stop(s,INVALID);
     if(s.online){
      if(room.online!==true||room.ip!=='')return stop(s,INVALID);
      // Start the invitation window only when the relay has issued a code.
      s.deadline=now()+600000;
      cb.status?.('waiting',{ip:'',online:true,code:room.code});
     }else{
      if(!privateIP(room.ip))return stop(s,INVALID);
      cb.status?.('waiting',{ip:room.ip,code:room.code});
     }
     return;
    }
    if(kind==='connected'&&s.phase==='opening'&&text===(s.host?'host':'guest')){
     s.connected=true;s.phase='hello';s.lastReceived=now();s.deadline=s.lastReceived+16000;
     send(s,'hello',[VERSION,s.local,s.host?[s.level,s.seed]:null]);return;
    }
    if(kind==='data'&&s.connected){packet(s,text);return}
    stop(s,INVALID);
   }catch(_){stop(s,INVALID)}
  }
  function open(leader,id,ip,code,lan=host.TurnoLAN,level=1){
   leave();
   if(leader&&!validLevel(level)){cb.closed?.('Scegli un livello disponibile.');return false}
   const online=lan!==host.TurnoLAN;
   if(!lan){cb.closed?.('La co-op locale richiede la versione Android con rete locale.');return false}
   if(!leader&&(!(online?ip==='':privateIP(ip))||!codeOK(code))){
    cb.closed?.(online?'Inserisci il codice di 8 cifre della stanza.':
     'Inserisci l’indirizzo IP privato e il codice di 8 cifre della stanza.');return false;
   }
   recipient?.leave();
   const s=session=recipient={lan,online,host:leader,local:hero(id)?id:'edo',seed:leader?chooseSeed():null,
    level:leader?level:0,round:1,phase:'opening',connected:false,localReady:false,peerReady:false,paused:false,
    incoming:0,outgoing:0,lastReceived:0,lastSent:0,deadline:now()+(online?90000:leader?600000:16000),
    retry:null,blocked:null,pending:[],receive,leave};
   try{
    s.timer=setInterval(()=>heartbeat(s),1000);
    cb.status?.('joining',{hosting:leader,online});
    if(session!==s)return false;
    if((leader?lan.host():lan.join(ip,code))===false)return stop(s,FAILED);
    return session===s;
   }catch(_){return stop(s,FAILED)}
  }
  return {
   host:(id,transport,level)=>open(true,id,'','',transport,level),
   join:(ip,code,id,transport)=>open(false,id,ip,code,transport),leave,next,
   get level(){return session?.level||0},
   get active(){return !!session?.connected},
   get isHost(){return !!session?.host},
   get playing(){return session?.phase==='live'},
   get paused(){return !!session?.paused},
   sendInput(value){
    const s=session;
    return !!(s?.phase==='live'&&!s.host&&!s.paused&&controls(value)&&send(s,'input',value,false));
   },
   sendFrame(value){
    const s=session;
    return !!(s?.phase==='live'&&s.host&&!s.paused&&record(value)&&send(s,'frame',value,false));
   },
   setPaused(on){
    const s=session;
    if(s?.phase!=='live'||typeof on!=='boolean')return false;
    if(s.paused===on)return true;
    if(s.host)return pause(s,on);
    if(s.pauseDeadline!==Infinity)return true;
    s.pauseDeadline=now()+20000;
    return send(s,'askPause',on);
   },
   end(won,stats){
    const s=session;
    return !!(s?.phase==='live'&&s.host&&finish(s,won,stats));
   }
  };
 }
 host.UTCoop={create,receive(kind,text){recipient?.receive(recipient,kind,text)}};
})(typeof window==='undefined'?globalThis:window);
