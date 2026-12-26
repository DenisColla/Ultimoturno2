/* Controller Bluetooth (DualSense, DualShock, Xbox e compatibili) con la Gamepad API:
   gioco, menu, tasti rimappabili, vibrazione e simboli sui pulsanti dell'HUD. */
(function(host){
 'use strict';
 const KEY='turno.pad',DEAD=.14,FULL=.96,TRIGGER=.35;
 // Radianti al secondo con la levetta a fondo corsa, prima della sensibilità.
 const TURN=2.7,TILT=1.65,YAW=.0042,PITCH=.0037;
 // Azioni con il tasto predefinito della mappatura standard. `set`: sempre, armi da fuoco, spada.
 const ACTIONS=[
  ['fire','Fuoco / Attacca','all',7],['aim','Mira di precisione','gun',6],['roll','Rotola','all',1],['sprint','Corri','all',10],
  ['reload','Ricarica','gun',2],['next','Arma successiva','gun',5],['previous','Arma precedente','gun',4],
  ['store','Armeria','gun',12],['adrenaline','Adrenalina','gun',13],
  ['parry','Parata','blade',4],['dash','Scatto','blade',5],['kunai','Lame','blade',2],['fury','Furia / Tempesta','blade',3],
  ['pause','Pausa','all',9]
 ];
 const DEFAULTS=Object.fromEntries(ACTIONS.map(a=>[a[0],a[3]])),GROUP=Object.fromEntries(ACTIONS.map(a=>[a[0],a[2]]));
 const GLYPHS={
  xbox:['A','B','X','Y','LB','RB','LT','RT','⧉','☰','L3','R3','▲','▼','◀','▶','⌂'],
  ps:['✕','○','□','△','L1','R1','L2','R2','⧉','☰','L3','R3','▲','▼','◀','▶','PS']
 };
 const BADGES=[['fire','fire'],['rollBtn','roll'],['reloadBtn','reload'],['armsBtn','next'],['storeBtn','store'],['adrenalineBtn','adrenaline'],
  ['parryBtn','parry'],['dashBtn','dash'],['kunaiBtn','kunai'],['furyBtn','fury'],['pauseBtn','pause']];
 const prefs={speed:1,flip:false,map:{...DEFAULTS}};
 try{
  const saved=JSON.parse(host.localStorage?.getItem(KEY));
  if(saved){
   if(saved.speed>=.4&&saved.speed<=2.2)prefs.speed=+saved.speed;
   prefs.flip=saved.flip===true;
   for(const id in DEFAULTS)if(Number.isInteger(saved.map?.[id])&&saved.map[id]>=0&&saved.map[id]<17)prefs.map[id]=saved.map[id];
  }
 }catch(_){}
 const save=()=>{try{host.localStorage?.setItem(KEY,JSON.stringify(prefs))}catch(_){}};
 const family=id=>/dualsense|dualshock|playstation|054c|wireless controller/i.test(id||'')&&!/xbox/i.test(id||'')?'ps':'xbox';
 let ui=null,index=-1,kind='xbox',name='',frame=0,last=0,using=false,capture=null,sprinting=false,tiltTime=0,friction=1;
 const now=new Uint8Array(17),before=new Uint8Array(17),left={x:0,y:0},right={x:0,y:0};
 const repeat={dir:'',next:0};

 // Zona morta circolare: il bordo parte da zero, senza scalino.
 function stick(out,x,y){
  const m=Math.hypot(x,y);
  if(!(m>DEAD)){out.x=out.y=0;return out}
  const k=Math.min(1,(m-DEAD)/(FULL-DEAD))/m;out.x=x*k;out.y=y*k;return out;
 }
 const curve=v=>Math.sign(v)*Math.pow(Math.abs(v),1.7);
 const down=id=>now[prefs.map[id]]===1,pressed=id=>down(id)&&!before[prefs.map[id]];
 function pads(){try{return host.navigator?.getGamepads?.()||[]}catch(_){return []}}
 function current(){
  const list=pads();
  if(index>=0&&list[index]?.connected)return list[index];
  for(const p of list)if(p?.connected&&(p.mapping==='standard'||p.buttons.length>=12)){adopt(p);return p}
  return null;
 }
 function adopt(p){index=p.index;kind=family(p.id);name=String(p.id||'Controller').replace(/\s*\(.*$/,'').trim()||'Controller'}
 function device(on){
  if(using===on)return;
  using=on;
  const root=host.document?.body;if(!root)return;
  if(on)root.dataset.pad=kind;else{delete root.dataset.pad;focusOff()}
  badges();
 }
 function badges(){
  const doc=host.document;if(!doc?.getElementById)return;
  for(const [id,action] of BADGES){
   const node=doc.getElementById(id);if(!node)continue;
   let mark=node.querySelector('.padKey');
   if(!using){mark?.remove();node.classList.remove('padAnchor');continue}
   // Il simbolo si appoggia al pulsante anche dove il foglio di stile non lo ancora.
   if(!mark&&host.getComputedStyle(node).position==='static')node.classList.add('padAnchor');
   if(!mark){mark=doc.createElement('kbd');mark.className='padKey';mark.setAttribute('aria-hidden','true');node.append(mark)}
   const b=prefs.map[action];mark.textContent=GLYPHS[kind][b];mark.dataset.key=String(b);
  }
 }
 function read(p){
  before.set(now);
  for(let i=0;i<17;i++){const b=p.buttons[i];now[i]=b&&(b.pressed||b.value>TRIGGER)?1:0}
  stick(left,p.axes[0]||0,p.axes[1]||0);stick(right,p.axes[2]||0,p.axes[3]||0);
  let any=left.x||left.y||right.x||right.y;
  for(let i=0;i<17&&!any;i++)any=now[i]&&!before[i];
  return !!any;
 }
 function play(dt){
  const state=ui.pad.state,blade=ui.pad.blade();
  state.x=left.x;state.y=-left.y;state.fire=down('fire');state.aim=!blade&&down('aim');
  if(pressed('sprint'))sprinting=!sprinting;
  if(Math.hypot(left.x,left.y)<.35)sprinting=false;
  state.sprint=sprinting;
  if(right.x||right.y){
   // Dopo un quarto di secondo a fondo corsa la rotazione accelera, per girarsi in fretta.
   tiltTime=Math.abs(right.x)>.92?tiltTime+dt:0;
   const rush=1+.55*Math.min(1,Math.max(0,tiltTime-.25)/.35),slow=friction;
   ui.input.lookX+=curve(right.x)*TURN*rush*slow*prefs.speed*dt/YAW;
   ui.input.lookY+=curve(right.y)*TILT*slow*prefs.speed*(prefs.flip?-1:1)*dt/PITCH;
  }else tiltTime=0;
  if(blade&&pressed('fire'))ui.input.swordTap=true;
  ui.pad.move();
  if(pressed('pause')){ui.back();return}
  if(pressed('roll'))ui.pad.roll();
  if(blade){for(const id of ['parry','dash','kunai','fury'])if(pressed(id))ui.swordAction(id)}
  else if(pressed('fury'))ui.swordAction('fury');
  else{
   if(pressed('reload'))ui.pad.reload();
   if(pressed('next'))ui.pad.cycle(1);
   if(pressed('previous'))ui.pad.cycle(-1);
   if(pressed('store'))ui.pad.store();
   if(pressed('adrenaline'))ui.pad.adrenaline();
  }
 }
 // ---- Menu: il fuoco va all'elemento visibile più vicino nella direzione premuta.
 const SELECTOR='button,input,select,summary,a[href],[role=button]';
 function targets(){
  const doc=host.document,list=[];
  for(const n of doc.querySelectorAll(SELECTOR)){
   if(n.disabled||n.closest('[hidden],[inert]'))continue;
   const r=n.getBoundingClientRect();if(r.width<4||r.height<4)continue;
   if(n.checkVisibility&&!n.checkVisibility({checkVisibilityCSS:true,checkOpacity:false}))continue;
   const x=r.left+r.width/2,y=r.top+r.height/2;
   if(x>0&&y>0&&x<host.innerWidth&&y<host.innerHeight){
    // Coperto da un altro pannello: non si raggiunge.
    const top=doc.elementFromPoint(x,y);
    if(top&&!n.contains(top)&&!top.contains(n)&&!n.closest('label')?.contains(top))
     if(!scrollParent(n)||scrollParent(n).contains(top)===false)continue;
   }else if(!scrollParent(n))continue;
   list.push({n,x,y,r});
  }
  return list;
 }
 function scrollParent(n){
  for(let p=n.parentElement;p;p=p.parentElement)if(p.scrollHeight>p.clientHeight+4&&/auto|scroll/.test(host.getComputedStyle(p).overflowY))return p;
  return null;
 }
 // Distanza nella direzione, con uno sconto a chi è allineato.
 function nearest(from,list,dir){
  const dx=dir==='right'?1:dir==='left'?-1:0,dy=dir==='down'?1:dir==='up'?-1:0;
  let best=null,score=Infinity;
  for(const t of list){
   if(t.n===from.n)continue;
   const ax=t.x-from.x,ay=t.y-from.y,along=ax*dx+ay*dy;
   if(along<6)continue;
   const gap=dx?Math.max(0,Math.max(t.r.top-from.r.bottom,from.r.top-t.r.bottom)):Math.max(0,Math.max(t.r.left-from.r.right,from.r.left-t.r.right));
   const side=dx?Math.abs(ay):Math.abs(ax),s=along+gap*4+side*.35;
   if(s<score){score=s;best=t}
  }
  return best;
 }
 let marked=null;
 function focusOff(){marked?.classList.remove('padFocus');marked=null}
 function focus(n){
  if(marked!==n){focusOff();marked=n;n.classList.add('padFocus')}
  n.focus?.({preventScroll:true});n.scrollIntoView?.({block:'nearest',inline:'nearest'});
 }
 function first(list){
  return list.find(t=>t.n.matches('.featured,.primary,#homeContinue'))||list.find(t=>t.n.closest('#panelBody'))||list[0];
 }
 function navigate(dir){
  const list=targets();if(!list.length)return;
  const active=host.document.activeElement,at=list.find(t=>t.n===marked)||list.find(t=>t.n===active);
  if(!at){focus(first(list).n);return}
  if((dir==='left'||dir==='right')&&at.n.matches('input[type=range]')){
   const step=Number(at.n.step)||1,span=Number(at.n.max)-Number(at.n.min),jump=Math.max(step,Math.round(span/20/step)*step);
   at.n.value=String(Number(at.n.value)+(dir==='right'?jump:-jump));
   at.n.dispatchEvent(new Event('input',{bubbles:true}));at.n.dispatchEvent(new Event('change',{bubbles:true}));return;
  }
  const to=nearest(at,list,dir);if(to)focus(to.n);
 }
 function menu(t){
  const x=left.x,y=left.y,m=Math.max(Math.abs(x),Math.abs(y));
  const dir=now[12]?'up':now[13]?'down':now[14]?'left':now[15]?'right':m>.5?(Math.abs(x)>Math.abs(y)?(x>0?'right':'left'):(y>0?'down':'up')):'';
  if(dir!==repeat.dir){repeat.dir=dir;repeat.next=t+380;if(dir)navigate(dir)}
  else if(dir&&t>=repeat.next){repeat.next=t+110;navigate(dir)}
  if(marked&&!marked.isConnected)focusOff();
  if(now[0]&&!before[0]){
   const list=targets(),at=list.find(q=>q.n===marked)||list.find(q=>q.n===host.document.activeElement);
   if(at){focus(at.n);at.n.click()}else if(list.length)focus(first(list).n);
  }
  if(now[1]&&!before[1]||pressed('pause')&&ui.screen==='pause')ui.back();
  if(right.y){const box=host.document.getElementById('panelBody');if(box)box.scrollTop+=right.y*14}
 }
 function listen(){
  for(let i=0;i<17;i++)if(now[i]&&!before[i]){
   // Il tasto appena assegnato non deve anche premere qualcosa nel menu.
   const done=capture;capture=null;done(i);before.set(now);return;
  }
 }
 // Due azioni che possono servire insieme non hanno mai lo stesso tasto: si scambiano, e chi
 // resta senza posto prende il tasto appena liberato oppure il primo vuoto.
 function assign(action,button){
  if(!(action in DEFAULTS)||!(button>=0&&button<17))return;
  const old=prefs.map[action],g=GROUP[action],placed=new Set([action]);
  for(const id in prefs.map)if(id!==action&&prefs.map[id]===button&&(GROUP[id]===g||GROUP[id]==='all'||g==='all')){
   prefs.map[id]=old;placed.add(id);
  }
  prefs.map[action]=button;repair(placed,button);save();badges();
 }
 function repair(placed,button){
  const clash=(a,b)=>a!==b&&prefs.map[a]===prefs.map[b]&&(GROUP[a]===GROUP[b]||GROUP[a]==='all'||GROUP[b]==='all');
  for(const id in prefs.map){
   if(placed.has(id)||!Object.keys(prefs.map).some(o=>clash(id,o)))continue;
   for(let b=-1;b<16;b++){prefs.map[id]=b<0?button:b;if(!Object.keys(prefs.map).some(o=>clash(id,o)))break}
  }
 }
 function step(t){
  if(!ui)return false;
  const p=current();
  if(!p){if(index>=0)lost();return false}
  const dt=Math.min(.05,last?Math.max(0,(t-last)/1000):1/60);last=t;
  if(read(p))device(true);
  if(!using)return true;
  if(capture){listen();return true}
  if(ui.screen==='play'&&ui.pad.free())play(dt);
  else{
   if(ui.screen==='play'){ui.pad.neutral();if(pressed('pause'))ui.back()}
   else menu(t);
  }
  return true;
 }
 function loop(t){frame=step(t)?host.requestAnimationFrame(loop):0;if(!frame)last=0}
 function wake(){if(!frame&&ui)frame=host.requestAnimationFrame(loop)}
 function lost(){
  index=-1;now.fill(0);before.fill(0);sprinting=false;capture=null;
  ui.pad.neutral();
  const playing=using&&ui.screen==='play';device(false);
  if(playing){ui.back();ui.notice?.('Controller scollegato')}
  paintPanel?.();
 }
 function attach(target){
  ui=target;
  host.addEventListener('gamepadconnected',e=>{adopt(e.gamepad);wake();paintPanel?.()});
  host.addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===index)lost()});
  // Un dito o il mouse riportano subito i comandi a schermo.
  host.addEventListener('pointerdown',e=>{if(e.isTrusted!==false)device(false)},{capture:true,passive:true});
  if(current())wake();
 }
 const canRumble=()=>using&&!!pads()[index]?.vibrationActuator?.playEffect;
 function rumble(duration,strong,weak){
  if(!canRumble())return false;
  pads()[index].vibrationActuator.playEffect('dual-rumble',{duration,strongMagnitude:Math.min(1,strong),weakMagnitude:Math.min(1,weak)})?.catch?.(()=>{});
  return true;
 }
 let paintPanel=null;
 function panel(parent,{el,button,section}){
  if(!host.navigator?.getGamepads)return;
  const box=section('Controller Bluetooth',parent),state=el('p','hint');state.id='padState';state.setAttribute('role','status');
  const line=el('div','range-line'),slide=el('input'),value=el('output');
  slide.type='range';slide.id='padSpeed';slide.min='.4';slide.max='2.2';slide.step='.1';slide.value=String(prefs.speed);
  slide.setAttribute('aria-label','Velocità della visuale con il controller');
  const speed=()=>{value.textContent=Math.round(prefs.speed*100)+'%'};
  slide.oninput=()=>{prefs.speed=Number(slide.value);speed()};slide.onchange=save;line.append(slide,value);
  const flip=el('label','checkRow'),check=el('input');check.type='checkbox';check.id='padFlip';check.checked=prefs.flip;
  check.onchange=()=>{prefs.flip=check.checked;save()};flip.append(el('span','','Inverti alto e basso'),check);
  const grid=el('div','padMap');grid.id='padMap';
  const reset=button('Ripristina i tasti','soft dataBtn',()=>{capture=null;prefs.map={...DEFAULTS};save();badges();paint()},'padReset');
  let waiting='';
  function paint(){
   if(!box.isConnected){paintPanel=null;capture=null;return}
   const on=!!current(),marks=GLYPHS[kind];
   state.textContent=on?'Collegato: '+name+'. Tocca un’azione e premi il tasto che preferisci.':
    'Associa il controller dalle impostazioni Bluetooth del telefono, poi premi un tasto qualsiasi.';
   grid.replaceChildren();
   for(const [id,title,set] of ACTIONS){
    const b=button('','choice padRow',()=>{
     if(!current())return;
     waiting=waiting===id?'':id;capture=waiting?i=>{waiting='';assign(id,i);paint();grid.querySelector('#pad-'+id)&&focus(grid.querySelector('#pad-'+id))}:null;paint();
    },'pad-'+id);
    b.disabled=!on;
    const text=el('span','',title);if(set!=='all')text.append(el('small','',set==='gun'?'Armi da fuoco':'Spada'));
    const key=el('kbd','padKey',waiting===id?'…':marks[prefs.map[id]]);key.dataset.key=String(prefs.map[id]);
    b.setAttribute('aria-label',title+': '+(waiting===id?'premi un tasto':marks[prefs.map[id]]));
    b.classList.toggle('chosen',waiting===id);b.append(text,key);grid.append(b);
   }
  }
  box.append(state,line,flip,grid,reset);speed();capture=null;paintPanel=paint;paint();
 }
 host.UTPad={ACTIONS,DEFAULTS,GLYPHS,attach,step,stick,curve,nearest,assign,panel,rumble,canRumble,family,prefs,
  get using(){return using},get kind(){return kind},get friction(){return friction},set friction(v){friction=v}};
})(typeof window==='undefined'?globalThis:window);
