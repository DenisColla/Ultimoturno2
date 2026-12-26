/* Salvataggi: copia interna automatica, esportazione e importazione, versione nuova sul sito.
 * localStorage resta la fonte del gioco. Si carica per primo: se la WebView ha perso i dati,
 * ripristina la copia interna prima che gli altri moduli leggano i progressi. */
(function(host){
'use strict';
const FORMAT='ultimo-turno.salvataggio',VERSION=1,LIMIT=900000;
const store=()=>{try{return host.localStorage||null}catch(_){return null}};
// Diagnostics describe this phone, not the player's progress.
const mine=k=>typeof k==='string'&&/^(turno\.|ultimo-turno\.)[\w.-]{1,80}$/.test(k)&&!k.startsWith('turno.diag.');

function collect(){
 const from=store(),data={},keys=[];
 for(let i=0;i<(from?.length||0);i++){const k=from.key(i);if(mine(k))keys.push(k)}
 for(const k of keys.sort()){const v=from.getItem(k);if(typeof v==='string')data[k]=v}
 return data;
}
// Two FNV-1a passes find a damaged or truncated file. They are not a protection against editing.
function digest(data){
 const text=JSON.stringify(Object.keys(data).sort().map(k=>[k,data[k]]));
 let a=0x811c9dc5,b=0x9747b28c;
 for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b^c,0x01000193)^(b>>>15)}
 return ((a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0'));
}
const pack=(data,now=new Date())=>JSON.stringify({format:FORMAT,version:VERSION,savedAt:now.toISOString(),sum:digest(data),data});

function open(text){
 const fail=error=>({ok:false,error});
 if(typeof text!=='string'||!text)return fail('Il file non si può leggere.');
 if(text.length>LIMIT)return fail('Il file è troppo grande per essere un salvataggio.');
 let file;try{file=JSON.parse(text)}catch(_){return fail('Il file non è un salvataggio di Ultimo Turno.')}
 if(file?.format!==FORMAT||!file.data||typeof file.data!=='object'||Array.isArray(file.data))return fail('Il file non è un salvataggio di Ultimo Turno.');
 if(!(file.version<=VERSION))return fail('Il salvataggio viene da una versione più nuova: aggiorna prima il gioco.');
 const keys=Object.keys(file.data);
 if(!keys.length||keys.length>200||keys.some(k=>!mine(k)||typeof file.data[k]!=='string')||digest(file.data)!==file.sum)
  return fail('Il salvataggio è rovinato o incompleto.');
 return {ok:true,data:file.data,savedAt:file.savedAt};
}
function summary(data){
 const read=k=>{try{return JSON.parse(data[k]||'null')}catch(_){return null}};
 const wallet=read('turno.lek'),level=Math.max(1,Math.floor(Number(read('ultimo-turno.progress.1')?.unlocked)||1));
 return {level,lek:Math.max(0,Math.floor(Number(wallet?.balance??wallet)||0))};
}
// All or nothing: a full disk puts the previous save back.
function write(data){
 const to=store();if(!to)return false;
 const old=collect();
 const replace=values=>{for(const k of Object.keys(collect()))to.removeItem(k);for(const k of Object.keys(values))to.setItem(k,values[k])};
 try{replace(data);return true}catch(_){try{replace(old)}catch(_){}return false}
}

let last='',restored=false,pending=null,listener=null;
const native=()=>host.TurnoSave||null;
function backup(){
 try{
  const bridge=native();if(!bridge?.store)return false;
  const data=collect();if(!Object.keys(data).length)return false;
  const sum=digest(data);if(sum===last)return true;
  if(!bridge.store(pack(data)))return false;
  last=sum;return true;
 }catch(_){return false}
}
(function recover(){
 try{
  if(Object.keys(collect()).length||!native()?.load)return;
  const copy=open(native().load());
  if(copy.ok&&write(copy.data)){last=digest(copy.data);restored=true}
 }catch(_){/* Without the copy the game starts as a first installation. */}
})();

const stamp=()=>{const d=new Date(),two=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())};
function exportText(name,text){
 if(native()?.exportFile)return native().exportFile(name,text);
 try{
  const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);return true;
 }catch(_){return false}
}
const exportSave=()=>exportText('ultimo-turno-salvataggio-'+stamp()+'.json',pack(collect()));
function importSave(){
 pending=null;
 if(native()?.importFile)return native().importFile();
 const pick=document.createElement('input');pick.type='file';pick.accept='.json,application/json';
 pick.onchange=()=>{const file=pick.files?.[0];if(file)file.text().then(imported,()=>imported(''))};
 pick.click();return true;
}
function imported(text){
 const file=open(text);pending=file.ok?file:null;
 listener?.('imported',file.ok?{ok:true,savedAt:file.savedAt,...summary(file.data)}:file);
}
function confirmImport(){
 if(!pending||!write(pending.data))return false;
 pending=null;last='';backup();
 host.UTDiag?.leaving?.();host.location.reload();return true;
}
const parse=text=>{try{const v=JSON.parse(text);return Number.isInteger(v?.versionCode)?v:null}catch(_){return null}};
const current=()=>{try{return parse(native()?.version?.()||'')}catch(_){return null}};
function version(text){
 const found=parse(text),own=current();
 listener?.('version',!found||!own?{ok:false}:{ok:true,newer:found.versionCode>own.versionCode,name:String(found.versionName||'').slice(0,24)});
}

/* Pannello nelle Impostazioni. `kit` presta i mattoni dell'interfaccia di ui.js. */
function panel(parent,kit){
 const {el,button,section}=kit,here=summary(collect()),lek=n=>new Intl.NumberFormat('it-IT').format(n)+' Lek';
 const status=el('p','hint');status.id='saveStatus';status.setAttribute('role','status');
 const say=text=>{status.textContent=text;status.scrollIntoView?.({block:'nearest'})};
 const now=section('Questo telefono',parent);
 now.append(el('p','hint','Livello '+here.level+' raggiunto, '+lek(here.lek)+'. '+(native()?.store?
  'Il gioco ne tiene una copia interna e la usa da solo se i dati della partita vanno persi. La copia si cancella disinstallando l’app.':
  'Esporta il salvataggio per tenerne una copia.')));
 const file=section('File di salvataggio',parent);
 file.append(el('p','hint','Il file contiene progressi, Lek, personaggi, potenziamenti, guardaroba e impostazioni. Tienilo fuori dal telefono per passare a un altro dispositivo.'));
 file.append(button('Esporta salvataggio','soft dataBtn',()=>say(exportSave()?'Scegli dove salvare il file.':'Esportazione non riuscita.'),'saveExport'));
 const confirm=el('div','saveConfirm');confirm.hidden=true;
 if(kit.playing)file.append(el('p','hint','Per importare un salvataggio esci prima dalla partita.'));
 else file.append(button('Importa salvataggio','soft dataBtn',()=>{confirm.hidden=true;say('Scegli il file da importare.');if(!importSave())say('Selettore dei file non disponibile.')},'saveImport'));
 parent.append(confirm,status);
 const site=native()?.site?.()||0;
 if(site){
  const own=current(),news=section('Versione',parent);
  news.append(el('p','hint','Hai la versione '+(own?.versionName||'installata')+'. '+(site===2?'Il controllo contatta il sito ufficiale solo quando lo chiedi.':'')));
  if(site===2)news.append(button('Cerca una versione nuova','soft dataBtn',()=>say(native().checkUpdate()?'Controllo in corso…':'Controllo non disponibile.'),'saveUpdate'));
  news.append(button('Apri il sito ufficiale','soft dataBtn',()=>native().openSite(),'saveSite'));
 }
 listener=(event,data)=>{
  if(!status.isConnected){listener=null;return}
  if(event==='exported')return say(data?'File salvato.':'Nessun file salvato.');
  if(event==='version')return say(!data.ok?'Il sito non risponde. Riprova più tardi.':data.newer?'È disponibile la versione '+data.name+'. Installala sopra questa: i progressi restano.':'Hai già l’ultima versione.');
  if(!data.ok){confirm.hidden=true;return say(data.error)}
  const day=new Date(data.savedAt),when=Number.isNaN(+day)?'':' del '+day.toLocaleDateString('it-IT');
  confirm.replaceChildren(el('p','sceneNote','Il file'+when+' contiene il livello '+data.level+' e '+lek(data.lek)+'. Sostituisce i progressi attuali di questo telefono.'),
   button('Sostituisci e riavvia','primary',()=>{if(!confirmImport())say('Importazione non riuscita. I progressi attuali sono rimasti.')},'saveReplace'),
   button('Annulla','soft dataBtn',()=>{pending=null;confirm.hidden=true;say('Importazione annullata.')},'saveCancel'));
  confirm.hidden=false;say('Controlla il contenuto prima di sostituire.');
 };
}

host.UTSave={collect,pack,open,summary,write,backup,exportText,exportSave,importSave,confirmImport,panel,stamp,current,imported,version,
 exported:ok=>listener?.('exported',ok===true),get restored(){return restored}};
if(host.document?.addEventListener&&native()?.store){
 document.addEventListener('visibilitychange',()=>{if(document.hidden)backup()});
 host.addEventListener('pagehide',backup);
 // Writing a file during a fight could cost a frame: menus and pauses are enough.
 setInterval(()=>{if(document.body?.dataset.screen!=='play')backup()},8000);
}
})(typeof window==='undefined'?globalThis:window);
