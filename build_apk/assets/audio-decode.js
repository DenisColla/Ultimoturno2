/* Recordings are Ogg/Opus. A decoder tied to an offline context at the file's
 * own rate keeps every buffer as small as the original: the live context would
 * expand the 24 kHz music and speech to 48 kHz. The WAV reader stays for the
 * masters written by tools/ and as a synchronous fallback. */
(()=>{
'use strict';
const host=window;
function wav(ctx,buf){
 try{
  const view=new DataView(buf);
  if(view.byteLength<44||view.getUint32(0,false)!==0x52494646)return null;
  let off=12,ch=1,rate=44100,bits=16;
  while(off+8<=view.byteLength){
   const id=view.getUint32(off,false),sz=view.getUint32(off+4,true),next=off+8+sz+(sz&1);
   if(id===0x666d7420&&sz>=16){ch=view.getUint16(off+10,true);rate=view.getUint32(off+12,true);bits=view.getUint16(off+22,true)}
   else if(id===0x64617461&&bits===16){
    const frames=Math.floor(sz/(2*ch));if(!frames||ch<1||ch>2)return null;
    const out=ctx.createBuffer(ch,frames,rate),start=off+8;
    for(let c=0;c<ch;c++){
     const dst=out.getChannelData(c);
     for(let i=0;i<frames;i++)dst[i]=view.getInt16(start+(i*ch+c)*2,true)/32768
    }
    return out
   }
   off=next
  }
 }catch(_){}
 return null
}
/** Rate declared in the OpusHead packet, or 0 when the data is not Ogg/Opus. */
function rate(buf){
 if(buf.byteLength<64)return 0;
 const v=new DataView(buf),head=27+v.getUint8(26);
 if(v.getUint32(0,false)!==0x4f676753||v.getUint32(head,false)!==0x4f707573||v.getUint32(head+4,false)!==0x48656164)return 0;
 const hz=v.getUint32(head+12,true);
 return hz>=8000&&hz<=48000?hz:48000
}
const offline=new Map();
function decoder(hz){
 if(!offline.has(hz)){
  const Kind=host.OfflineAudioContext||host.webkitOfflineAudioContext;
  let ctx=null;try{ctx=Kind?new Kind(1,1,hz):null}catch(_){}
  offline.set(hz,ctx)
 }
 return offline.get(hz)
}
/** Always settles: an AudioBuffer, or null when the recording is unusable. */
function decode(ctx,raw,limit=8000){
 return new Promise(resolve=>{
  const plain=wav(ctx,raw);
  if(plain){resolve(plain);return}
  const timer=setTimeout(()=>resolve(null),limit),done=buffer=>{clearTimeout(timer);resolve(buffer||null)};
  const attempt=(target,failed)=>{
   // decodeAudioData detaches its argument, so each attempt gets a copy.
   try{target.decodeAudioData(raw.slice(0),done,failed)?.catch(()=>{})}catch(_){failed()}
  };
  const hz=rate(raw),own=hz?decoder(hz):null;
  if(own)attempt(own,()=>attempt(ctx,()=>done(null)));else attempt(ctx,()=>done(null))
 })
}
/** Lossy coding leaves a small step where a loop restarts: ease the last
 *  12 ms onto the first sample. Called once, on a buffer just decoded. */
function loop(buffer){
 if(!buffer?.getChannelData)return buffer;
 const n=Math.min(buffer.length,Math.round(buffer.sampleRate*.012));
 for(let c=0;c<buffer.numberOfChannels;c++){
  const data=buffer.getChannelData(c),end=data.length,step=data[0]-data[end-1];
  for(let i=1;i<=n;i++)data[end-n+i-1]+=step*(.5-.5*Math.cos(Math.PI*i/n))
 }
 return buffer
}
host.UTAudio={decode,wav,rate,loop};
})();
