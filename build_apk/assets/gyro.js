/* Mira con il giroscopio: ruotare il telefono sposta la visuale di quanto si è ruotato.
   Si aggiunge al dito, non lo sostituisce. Le misure restano nel telefono. */
(function(host){
 'use strict';
 const KEY='turno.gyro',MODES=['off','fire','always'];
 const prefs={mode:'off',gain:1,flip:false};
 // Radianti di visuale per punto di trascinamento, come in main.js.
 const YAW=.0042,PITCH=.0037,HOLD=350,DEG=Math.PI/180;
 try{
  const saved=JSON.parse(host.localStorage?.getItem(KEY));
  if(saved){
   if(MODES.includes(saved.mode))prefs.mode=saved.mode;
   if(saved.gain>=.4&&saved.gain<=3)prefs.gain=+saved.gain;
   prefs.flip=saved.flip===true;
  }
 }catch(_){}
 let input=null,active=null,listening=false,lastEvent=0,firedAt=-1e9,seen=false,denied=false;
 const up={x:0,y:0,z:0,set:false};
 const angle=()=>{const a=host.screen?.orientation?.angle??host.orientation??0;return a*DEG};
 // Gradi al secondo sugli assi del telefono -> rotazione della visuale (sinistra e alto positivi).
 // `turn` segue la verticale vera, così funziona anche con il telefono inclinato.
 const out={turn:0,tilt:0};
 function convert(rate,theta,gravity){
  const s=Math.sin(theta),c=Math.cos(theta),x=rate.alpha*DEG,y=rate.beta*DEG,z=rate.gamma*DEG;
  out.tilt=x*c-y*s;
  const local=x*s+y*c;
  if(gravity.set){
   const world=x*gravity.x+y*gravity.y+z*gravity.z;
   // Sdraiati o con il telefono in piano la verticale vera si perde: resta l'asse dello schermo.
   const upright=Math.abs(gravity.x*s+gravity.y*c);
   out.turn=upright>.25?world:local+(world-local)*upright/.25;
  }else out.turn=local;
  return out;
 }
 // Il tremolio della mano sotto mezzo grado al secondo non muove la mira.
 const steady=(v,dead=.0087)=>{const a=Math.abs(v);return a<=dead?0:a>=dead*3?v:Math.sign(v)*(a-dead)*1.5};
 function motion(e){
  const r=e.rotationRate;
  if(!r||![r.alpha,r.beta,r.gamma].every(Number.isFinite))return;
  seen=true;
  const g=e.accelerationIncludingGravity,n=g?Math.hypot(g.x,g.y,g.z):0;
  if(n>4&&n<16){
   const k=up.set?.08:1;up.x+=(g.x/n-up.x)*k;up.y+=(g.y/n-up.y)*k;up.z+=(g.z/n-up.z)*k;up.set=true;
  }
  const now=e.timeStamp||0,dt=Math.min(.05,lastEvent?Math.max(0,(now-lastEvent)/1000):(e.interval||16)/1000);
  lastEvent=now;
  if(!input||!active?.())return;
  if(input.fire||input.aim)firedAt=now;
  if(prefs.mode==='fire'&&now-firedAt>HOLD)return;
  const v=convert(r,angle(),up);
  input.lookX-=steady(v.turn)*dt/YAW*prefs.gain;
  input.lookY-=steady(v.tilt)*dt/PITCH*prefs.gain*(prefs.flip?-1:1);
 }
 function listen(){
  const want=prefs.mode!=='off'&&!!input&&!host.document?.hidden;
  if(want===listening)return;
  listening=want;lastEvent=0;up.set=false;
  if(want)host.addEventListener('devicemotion',motion);else host.removeEventListener('devicemotion',motion);
 }
 function save(){try{host.localStorage?.setItem(KEY,JSON.stringify(prefs))}catch(_){}}
 async function set(mode){
  if(!MODES.includes(mode))return;
  // Alcuni browser chiedono il permesso con un tocco; la WebView Android no.
  const ask=host.DeviceMotionEvent?.requestPermission;
  if(mode!=='off'&&typeof ask==='function'){
   try{denied=await ask.call(host.DeviceMotionEvent)!=='granted'}catch(_){denied=true}
   if(denied)mode='off';
  }
  prefs.mode=mode;save();listen();
 }
 function attach(target,playing){input=target;active=playing;listen()}
 host.document?.addEventListener?.('visibilitychange',listen);
 function panel(parent,{el,button,section}){
  if(!('DeviceMotionEvent' in host))return;
  const box=section('Mira con il giroscopio',parent),row=el('div','choiceTrio');
  row.setAttribute('role','group');row.setAttribute('aria-label','Mira con il giroscopio');
  const more=el('div','gyroMore'),line=el('div','range-line'),slide=el('input'),value=el('output'),note=el('p','hint');
  slide.type='range';slide.id='gyroGain';slide.min='.4';slide.max='3';slide.step='.1';slide.value=String(prefs.gain);
  slide.setAttribute('aria-label','Sensibilità del giroscopio');
  const amount=()=>{value.textContent=Math.round(prefs.gain*100)+'%'};
  slide.oninput=()=>{prefs.gain=Number(slide.value);amount()};slide.onchange=save;
  line.append(slide,value);
  const flip=el('label','checkRow'),check=el('input');check.type='checkbox';check.id='gyroFlip';check.checked=prefs.flip;
  check.onchange=()=>{prefs.flip=check.checked;save()};flip.append(el('span','','Inverti alto e basso'),check);
  more.append(line,flip);
  const paint=()=>{
   for(const b of row.children){const on=b.dataset.mode===prefs.mode;b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',String(on))}
   more.hidden=prefs.mode==='off';
   note.textContent=denied?'Il permesso per i sensori non è stato concesso.':
    prefs.mode==='fire'?'Tieni premuto FUOCO e inclina il telefono per gli ultimi centimetri di mira.':
    prefs.mode==='always'?'La visuale segue sempre il telefono, insieme al dito.':'Inclina il telefono per correggere la mira. Resta disponibile il trascinamento.';
  };
  for(const [id,title] of [['off','Spento'],['fire','Quando spari'],['always','Sempre']]){
   const b=button(title,'choice',()=>set(id).then(paint),'gyro-'+id);b.dataset.mode=id;row.append(b);
  }
  amount();paint();box.append(row,more,note);
 }
 host.UTGyro={attach,set,panel,convert,steady,motion,prefs,get listening(){return listening},get seen(){return seen}};
})(typeof window==='undefined'?globalThis:window);
