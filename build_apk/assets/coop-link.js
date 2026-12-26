/* The LAN bridge or online relay owns the socket. Both deliver game packets
 * in FIFO order and provide their own room code. No dependency on Three. */
(function(host){
 'use strict';
 const VERSION='UT/2.0/5',MAX_BYTES=128*1024;
 // Standalone WebViews and tests can establish a link before loading Three.
 const quotas=[14,22,26,31,34,36,38,41,43,46,48,50,54];
 const validLevel=n=>Number.isInteger(n)&&n>=1&&n<=quotas.length;
 const validSeed=n=>Number.isInteger(n)&&n>=1&&n<=0x7fffffff;
 const validMode=m=>m==='levels'||m==='open';
 // Open world result bounds: six waves, kills include revived sleepers.
 const OPEN_WAVES=6,OPEN_KILLS=2000,OPEN_SECONDS=86400;
 // Heartbeat and resume timing (OPEN_WORLD.md §6). A silent peer is only
 // suspected after SUSPECT_MS; the room closes for good after RESUME_MS.
 const PING_MS=2000,SUSPECT_MS=6000,PROBE_MS=900,STALL_MS=6000,RESUME_MS=90000,GRACE_MS=5000,OUTBOX=64;
 // An acknowledged pause never closes the room (§6): Android may freeze a
 // phone sent to the background, so its silence is not a loss and the relay
 // keeps a paused seat for PAUSED_MS (server.py PAUSED_REJOIN_SECONDS).
 const PAUSED_MS=600000;
 // Shape at the transport boundary, control ranges in UTCoopGame.input.
 // p[13] parry 0/1, p[14] dash 0/1, p[15] Iaido charge in seconds,
 // p[16] (2.0) press edges: bit0 «Lame» (kunai), bit1 «Furia».
 // Packets of 13 and 16 numbers (older senders) are completed with zeros.
 const INPUT=17,SAMURAI_INPUT=16,LEGACY_INPUT=13;
 const bit=n=>n===0||n===1;
 const controls=p=>Array.isArray(p)&&(p.length===INPUT||p.length===SAMURAI_INPUT||p.length===LEGACY_INPUT)&&p.every(Number.isFinite)&&
  (p.length===LEGACY_INPUT||bit(p[13])&&bit(p[14])&&p[15]>=0&&p[15]<=1.5)&&
  (p.length!==INPUT||Number.isInteger(p[16])&&p[16]>=0&&p[16]<=3);
 // 2.0 hello kit (docs/V2_0.md §5.1): [GAME, tier, dmg, hp, spd, look].
 // Upgrades and look come from upgrades.js / wardrobe.js; without them (old
 // test harnesses) the defaults and the same range rules are used.
 const GAME=6;
 const knight=id=>id==='skanderbeg'||id==='samurai';
 const slotCount=id=>id==='samurai'?2:knight(id)?4:5;
 function localKit(id){
  const up=host.UTUpgrades,wd=host.UTWardrobe;
  let k=[0,0,0,0],look=new Array(slotCount(id)).fill(0);
  try{const v=up?.kit?.(id);if(Array.isArray(v)&&v.length===4)k=v.slice()}catch(_){}
  try{const v=wd?.look?.(id);if(Array.isArray(v)&&v.length)look=v.slice()}catch(_){}
  return [GAME,k[0],k[1],k[2],k[3],look];
 }
 function kitValid(id,kit){
  if(!Array.isArray(kit)||kit.length!==6||kit[0]!==GAME)return false;
  const k=kit.slice(1,5),look=kit[5];
  if(!k.every(v=>Number.isInteger(v)&&v>=0)||!Array.isArray(look))return false;
  const up=host.UTUpgrades,wd=host.UTWardrobe;
  const stats=up?.validKit?up.validKit(id,k):
   knight(id)?k[0]<=3&&k[1]===0&&k[2]===0&&k[3]===0:k[0]===0&&k[1]<=5&&k[2]<=5&&k[3]<=5;
  if(!stats)return false;
  return wd?.valid?wd.valid(id,look):look.length===slotCount(id)&&look.every(v=>Number.isInteger(v)&&v>=0&&v<16);
 }
 // Controls that must reach the peer. They travel with a reliable number and
 // are kept until a cumulative acknowledgement, then replayed after a resume.
 const IMPORTANT=new Set(['ready','go','askPause','pause','end','next','advance']);
 const INVALID='Messaggio co-op non valido. Ricreate la stanza.';
 const FAILED='Connessione interrotta. Controlla la rete e riprova.';
 const TIMEOUT='Il compagno non risponde. Ricreate la stanza.';
 const LOST='Connessione persa con il compagno. Ricreate la stanza.';
 const INCOMPATIBLE='Versioni incompatibili. Aggiornate il gioco su entrambi i telefoni.';
 const now=()=>host.performance?.now?.()??Date.now();
 const hero=id=>id==='edo'||id==='salo'||id==='aaron'||knight(id);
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
 // Last sector reached by the host. If the room is lost for good, a new room of the
 // same level within half an hour starts from there instead of from the entrance.
 const SECTOR='turno.coop.settore',SECTOR_MS=30*60000;
 const sector={
  keep(level,mark){try{host.localStorage?.setItem(SECTOR,JSON.stringify({level,at:Date.now(),...mark}))}catch(_){}},
  clear(){try{host.localStorage?.removeItem(SECTOR)}catch(_){}},
  read(level){
   try{
    const v=JSON.parse(host.localStorage?.getItem(SECTOR)||'null'),age=Date.now()-v?.at;
    return record(v)&&v.level===level&&age>=0&&age<SECTOR_MS&&Number.isInteger(v.stage)&&v.stage>=1&&v.stage<=4?v:null;
   }catch(_){return null}
  }
 };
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
  // One transmission. Every attempt takes a fresh sequence number, so a
  // replayed control is never mistaken for a late sample.
  function transmit(s,message){
   let text;
   try{text=JSON.stringify(message)}catch(_){return stop(s,INVALID)}
   if(!fits(text))return stop(s,'Dati di gioco troppo grandi. Ricreate la stanza.');
   try{
    if(s.lan.send(text)){s.lastSent=now();return true}
   }catch(_){return stop(s,FAILED)}
   return false;
  }
  const unsent=s=>s.outbox.length>0&&!s.outbox[s.outbox.length-1].sent;
  // Send queued controls in order. A refused write is retried every 50 ms;
  // a queue blocked for STALL_MS is treated as a suspected loss, not a failure.
  function flush(s){
   if(session!==s)return;
   s.retry=null;
   if(s.suspended)return;
   for(const entry of s.outbox){
    if(entry.sent)continue;
    const ok=transmit(s,[entry.type,++s.outgoing,entry.value,entry.round,entry.rel]);
    if(session!==s)return;
    if(!ok){
     if(s.blocked===null)s.blocked=now();
     s.retry=setTimeout(()=>flush(s),50);
     return;
    }
    entry.sent=true;
   }
   s.blocked=null;
  }
  function send(s,type,value=null,important=true){
   if(!s||s!==session||!s.connected)return false;
   if(type==='hello'){
    // Preserve the legacy hello envelope so an old app can explain the
    // version mismatch. The relay also reads it to issue resume tickets.
    // 2.0: a fourth element carries the upgrades and the look (≤ 200 chars).
    s.hello=[VERSION,s.local,s.host?[s.level,s.seed,s.mode]:null,s.kit];
    return transmit(s,['hello',++s.outgoing,s.hello]);
   }
   if(!important){
    // Samples never wait and never close the room: a newer one follows.
    // Pings carry only the acknowledgement, so they may pass queued controls.
    if(type!=='ping'&&(s.suspended||unsent(s)))return false;
    return transmit(s,[type,++s.outgoing,value,s.round]);
   }
   try{if(!fits(JSON.stringify([type,0,value,s.round,0])))return stop(s,'Dati di gioco troppo grandi. Ricreate la stanza.')}
   catch(_){return stop(s,INVALID)}
   // Only a peer that never acknowledges can fill the outbox.
   if(s.outbox.length>=OUTBOX)return stop(s,FAILED);
   s.outbox.push({type,value,round:s.round,rel:++s.outRel,sent:false});
   if(s.retry===null)flush(s);
   return session===s;
  }
  function ping(s){
   s.lastPing=now();
   send(s,'ping',s.inRel,false);
  }
  function acknowledge(s,rel){
   if(rel<=s.acked)return;
   s.acked=rel;
   let n=0;
   while(n<s.outbox.length&&s.outbox[n].rel<=rel)n++;
   if(n)s.outbox.splice(0,n);
  }
  // A pause both phones know about: the guest received it, or the guest
  // acknowledged the host's control.
  const settled=s=>s.paused&&(!s.host||s.acked>=s.pauseRel);
  const resumeWindow=s=>settled(s)?PAUSED_MS:RESUME_MS;
  const remaining=s=>Math.max(0,Math.ceil((resumeWindow(s)-(now()-s.suspendedAt))/1000));
  // Suspended: no gameplay timeouts, the host simulation pauses through
  // cb.suspend(true) and only the resume window (RESUME_MS, PAUSED_MS while
  // paused) can close the room.
  function suspend(s,transport){
   if(session!==s||!s.connected)return;
   if(transport)s.transportDown=true;
   if(s.suspended)return;
   s.suspended=true;s.suspendedAt=now();
   cb.status?.('reconnecting',{seconds:remaining(s)});
   if(session===s)cb.suspend?.(true);
  }
  function suspect(s){
   suspend(s,false);
   // The relay replaces a possibly half-open socket and starts resume v2.
   try{if(session===s)s.lan.suspect?.()}catch(_){}
  }
  function resume(s,transport){
   if(session!==s||!s.suspended||s.transportDown&&!transport)return;
   const t=now(),gap=t-s.suspendedAt;
   s.suspended=false;s.transportDown=false;
   // Time spent reconnecting does not count against any phase deadline.
   if(Number.isFinite(s.deadline))s.deadline+=gap;
   if(Number.isFinite(s.pauseDeadline))s.pauseDeadline+=gap;
   s.lastReceived=s.lastGame=t;
   if(transport){
    // The relay drops traffic while the barrier holds. Replay the hello
    // until the peer proves it was received, then every unacknowledged control.
    // A fresh socket starts with an empty buffer.
    s.blocked=null;
    if(!s.heard&&s.hello)transmit(s,['hello',++s.outgoing,s.hello]);
    for(const entry of s.outbox)entry.sent=false;
   }
   if(session!==s)return;
   cb.status?.('resumed',{seconds:Math.round(gap/1000)});
   if(session!==s)return;
   cb.suspend?.(false);
   if(session!==s)return;
   clearTimeout(s.retry);s.retry=null;
   flush(s);
   if(session===s)ping(s);
  }
  function heartbeat(s){
   if(session!==s)return;
   const t=now();
   if(s.suspended){
    if(t-s.suspendedAt>resumeWindow(s)+GRACE_MS)return stop(s,LOST);
    // A control the open transport still refuses after the whole resume
    // window can never be delivered.
    if(!s.transportDown&&s.blocked!==null&&t-s.blocked>resumeWindow(s)+GRACE_MS)return stop(s,FAILED);
    cb.status?.('reconnecting',{seconds:remaining(s)});
    // On LAN the peer may only be slow: keep it informed.
    // Ask more often while the other phone is silent: the match resumes on the first answer.
    if(session===s&&s.phase!=='hello'&&t-s.lastPing>=PROBE_MS)ping(s);
    return;
   }
   if(t>s.deadline)return stop(s,s.phase==='opening'&&s.host?'Stanza scaduta. Creane una nuova.':TIMEOUT);
   if(!s.connected||s.phase==='hello')return;
   // During the first draw a slow GPU may block its WebView. The loading
   // deadline bounds that phase separately from the live heartbeat.
   if(s.phase==='live'||s.phase==='result'){
    // During a pause only the transport (or a stalled write) reports a loss:
    // dropping this healthy socket would start the short rejoin window.
    if(!(s.phase==='live'&&settled(s))&&t-s.lastReceived>SUSPECT_MS||s.blocked!==null&&t-s.blocked>STALL_MS)return suspect(s);
   }else if(s.phase==='complete'&&t-s.lastReceived>20000)return stop(s,TIMEOUT);
   // A live socket can keep sending pings after its simulation stalls. Only
   // inputs / frames count as progress, except during an acknowledged pause.
   if(s.phase==='live'&&(!s.paused&&t-s.lastGame>20000||t>s.pauseDeadline))return stop(s,TIMEOUT);
   if(t-s.lastPing>=PING_MS)ping(s);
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
    cb.status?.('connected',{level:s.level,host:s.host,mode:s.mode});
    if(session!==s)return;
    // Solo l'host riparte dal settore salvato: l'ospite lo segue dai fotogrammi.
    const kept=s.host&&s.round===1&&s.mode==='levels'?sector.read(s.level):null;
    const ok=await cb.load?.({host:s.host,mateId:s.mateId,seed:s.seed,level:s.level,mode:s.mode,continuing,
     mateKit:s.mateKit,kit:s.kit,...(kept?{resume:kept}:{})});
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
   // A peer frozen during the pause gets the usual SUSPECT_MS from here on.
   if(!on){
    const t=now();s.lastGame=t;
    s.lastReceived=Math.max(s.lastReceived,t-SUSPECT_MS+PING_MS);
   }
   if(s.host){
    if(!send(s,'pause',on))return false;
    s.pauseRel=s.outRel;
   }
   cb.pause?.(on);return true;
  }
  function validResult(s,won,stats){
   if(typeof won!=='boolean'||!record(stats))return false;
   if(s.mode==='open'){
    const keys=Object.keys(stats).length;
    return stats.mode==='open'&&Number.isInteger(stats.kills)&&stats.kills>=0&&stats.kills<=OPEN_KILLS&&
     Number.isInteger(stats.wave)&&stats.wave>=0&&stats.wave<=OPEN_WAVES&&(!won||stats.wave===OPEN_WAVES)&&
     typeof stats.seconds==='number'&&Number.isFinite(stats.seconds)&&stats.seconds>=0&&stats.seconds<=OPEN_SECONDS&&
     (keys===4||keys===5&&stats.won===won);
   }
   const quota=host.ArcCombat?.coopQuota?.(s.level)??quotas[s.level-1];
   return stats.mode==='coop'&&stats.level===s.level&&
    Number.isInteger(stats.kills)&&stats.kills>=0&&stats.kills<=quota&&(!won||stats.kills===quota)&&
    Number.isSafeInteger(stats.score)&&stats.score>=0&&Object.keys(stats).length===4;
  }
  function finish(s,won,stats){
   if(!validResult(s,won,stats))return stop(s,INVALID);
   if(s.host&&!send(s,'end',[won,stats]))return false;
   s.phase=won&&(s.mode==='open'||s.level===quotas.length)?'complete':'result';
   sector.clear();s.won=won;s.paused=s.localReady=s.peerReady=false;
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
   const [key,seq,data,round,rel]=p;
   if(!Number.isSafeInteger(seq)||seq<1||typeof key!=='string')return stop(s,INVALID);
   if(seq<=s.incoming)return; // late or repeated sample
   if(s.phase==='hello'){
    if(key!=='hello'||p.length!==3||!Array.isArray(data))return stop(s,INVALID);
    // A 1.9 phone sends three elements with the same transport version.
    if(data[0]!==VERSION||data.length===3)return stop(s,INCOMPATIBLE);
    if(data.length!==4)return stop(s,INVALID);
    const [,mateId,choice,kit]=data;
    if(!hero(mateId))return stop(s,INVALID);
    if(!Array.isArray(kit)||kit.length!==6)return stop(s,INVALID);
    if(kit[0]!==GAME)return stop(s,INCOMPATIBLE);
    // Ranges and rules only: the partner's Lek balance cannot be verified.
    if(!kitValid(mateId,kit))return stop(s,INVALID);
    if(s.host){
     if(choice!==null)return stop(s,INVALID);
    }else{
     if(!Array.isArray(choice)||choice.length!==3||!validMode(choice[2])||!validSeed(choice[1])||
        (choice[2]==='open'?choice[0]!==1:!validLevel(choice[0])))return stop(s,INVALID);
     [s.level,s.seed,s.mode]=choice;
    }
    s.mateId=mateId;s.mateKit=kit;s.incoming=seq;s.lastReceived=now();
    load(s,false);return;
   }
   // A hello replayed after a resume proves nothing new.
   if(key==='hello'&&p.length===3&&Array.isArray(data)&&data.length===4&&data[0]===VERSION&&data[1]===s.mateId){
    s.incoming=seq;s.lastReceived=now();return;
   }
   if(p.length!==4&&p.length!==5||!Number.isSafeInteger(round)||round<1)return stop(s,INVALID);
   s.heard=true; // only a peer that read our hello sends anything else
   // Pings may overtake queued controls, so their round is informative only.
   if(key==='ping'){
    if(p.length!==4||!Number.isSafeInteger(data)||data<0||data>s.outRel)return stop(s,INVALID);
    s.incoming=seq;s.lastReceived=now();
    acknowledge(s,data);return;
   }
   if(round>s.round||p.length===5!==IMPORTANT.has(key))return stop(s,INVALID);
   if(p.length===5){
    if(!Number.isSafeInteger(rel)||rel<1)return stop(s,INVALID);
    if(rel<=s.inRel){s.incoming=seq;s.lastReceived=now();s.ackDue=true;return} // replayed after a resume
    if(rel!==s.inRel+1)return stop(s,INVALID);
    s.inRel=rel;s.ackDue=true;
   }
   if(round<s.round)return; // delayed controls from a finished attempt
   s.incoming=seq;s.lastReceived=now();
   if(s.phase==='complete')return;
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
     send(s,'hello');return;
    }
    // Resume v2 notifications from the relay transport.
    if(kind==='suspended'&&s.connected){suspend(s,true);return}
    if(kind==='resumed'&&s.connected){resume(s,true);return}
    if(kind==='data'&&s.connected){
     // Any packet from a silent LAN peer lifts a local suspension first.
     if(s.suspended&&!s.transportDown)resume(s,false);
     if(session===s)packet(s,text);
     // Confirm controls at once: the sender keeps them until then.
     if(session===s&&s.ackDue&&s.phase!=='hello'){s.ackDue=false;ping(s)}
     return;
    }
    stop(s,INVALID);
   }catch(_){stop(s,INVALID)}
  }
  function open(leader,id,ip,code,lan=host.TurnoLAN,level=1,mode='levels'){
   leave();
   if(leader&&!validMode(mode)){cb.closed?.('Scegli una modalità disponibile.');return false}
   // The open world has no campaign stage: level 1 is a placeholder.
   if(leader&&mode==='open')level=1;
   if(leader&&!validLevel(level)){cb.closed?.('Scegli un livello disponibile.');return false}
   const online=lan!==host.TurnoLAN;
   if(!lan){cb.closed?.('La co-op locale richiede la versione Android con rete locale.');return false}
   if(!leader&&(!(online?ip==='':privateIP(ip))||!codeOK(code))){
    cb.closed?.(online?'Inserisci il codice di 8 cifre della stanza.':
     'Inserisci l’indirizzo IP privato e il codice di 8 cifre della stanza.');return false;
   }
   recipient?.leave();
   const s=session=recipient={lan,online,host:leader,local:hero(id)?id:'edo',seed:leader?chooseSeed():null,
    level:leader?level:0,mode:leader?mode:'levels',round:1,phase:'opening',connected:false,localReady:false,
    peerReady:false,paused:false,incoming:0,outgoing:0,lastReceived:0,lastSent:0,lastPing:0,
    deadline:now()+(online?90000:leader?600000:16000),retry:null,blocked:null,
    outbox:[],outRel:0,inRel:0,acked:0,pauseRel:0,ackDue:false,suspended:false,suspendedAt:0,transportDown:false,heard:false,hello:null,
    kit:localKit(hero(id)?id:'edo'),mateKit:null,receive,leave};
   try{
    s.timer=setInterval(()=>heartbeat(s),1000);
    cb.status?.('joining',{hosting:leader,online});
    if(session!==s)return false;
    if((leader?lan.host():lan.join(ip,code))===false)return stop(s,FAILED);
    return session===s;
   }catch(_){return stop(s,FAILED)}
  }
  return {
   host:(id,transport,level,mode='levels')=>open(true,id,'','',transport,level,mode),
   join:(ip,code,id,transport)=>open(false,id,ip,code,transport),leave,next,
   get level(){return session?.level||0},
   get mode(){return session?.mode||'levels'},
   get mateKit(){return session?.mateKit||null},
   get active(){return !!session?.connected},
   get isHost(){return !!session?.host},
   get playing(){return session?.phase==='live'},
   get paused(){return !!session?.paused},
   get suspended(){return !!session?.suspended},
   sendInput(value){
    const s=session;
    return !!(s?.phase==='live'&&!s.host&&!s.paused&&controls(value)&&send(s,'input',value,false));
   },
   sendFrame(value){
    const s=session;
    return !!(s?.phase==='live'&&s.host&&!s.paused&&record(value)&&send(s,'frame',value,false));
   },
   // Whether sendFrame would transmit now. The host builds its snapshot only
   // then, so frame counters and the event log advance only with real sends.
   canSendFrame(){
    const s=session;
    if(s?.phase!=='live'||!s.host||s.paused||s.suspended||unsent(s))return false;
    try{return s.lan.canSend?.()!==false}catch(_){return false}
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
 host.UTCoop={create,receive(kind,text){recipient?.receive(recipient,kind,text)},GAME,localKit,kitValid,sector};
})(typeof window==='undefined'?globalThis:window);
