/* Vibrazione differenziata. La pagina sceglie solo un nome e una forza: gli andamenti veri
   stanno in HapticPatterns.java. Con un controller attivo vibra il controller, altrimenti
   il telefono; nel browser resta `navigator.vibrate`. */
(function(host){
 'use strict';
 const KEY='turno.haptics',LEVELS={off:0,soft:.55,full:1};
 // [priorità, pausa minima in ms, impulsi di riserva, controller: durata, motore pesante, motore leggero]
 const CUES={
  pistol:[2,60,[16],55,.18,.45],ak:[2,45,[14],48,.24,.7],smg:[1,45,[9],34,.08,.42],rifle:[2,45,[15],52,.24,.66],lmg:[2,45,[14],48,.34,.55],
  magnum:[3,90,[30],120,.62,.8],shotgun:[4,90,[42],170,.9,.7],heavy:[5,120,[34,0,60],260,1,.8],launcher:[4,120,[46],190,.85,.45],
  slash:[0,110,[8],36,0,.16],cut:[2,60,[12],58,.22,.5],parry:[4,60,[12,34,8],80,.2,.9],perfect:[6,120,[14,28,9,34,8],190,.45,1],
  wave:[6,200,[40,0,90],330,1,.55],hurt:[5,140,[52],190,.8,.3],blast:[4,220,[80],300,1,.35],critical:[3,120,[8,30,14],85,.15,.95]
 };
 const WEAPON={pistol:'pistol',ak:'ak',mp5:'smg',scar:'rifle',m249:'lmg',python:'magnum',shotgun:'shotgun',m870:'shotgun',barrett:'heavy',launcher:'launcher',
  uzi:'smg',sawn:'shotgun',crossbow:'pistol',flamer:'smg',minigun:'lmg'};
 let level='full',lastAt=-1e9,lastPriority=-1;
 const sent={};for(const id in CUES)sent[id]=-1e9;
 try{const saved=host.localStorage?.getItem(KEY);if(saved in LEVELS)level=saved}catch(_){}
 const clock=()=>host.performance?.now?.()??Date.now();
 const native=()=>host.TurnoHaptics?.play?host.TurnoHaptics:null;
 const available=()=>!!native()||!!host.navigator?.vibrate||!!host.UTPad?.canRumble?.();
 function play(id,scale=1){
  const c=CUES[id],strength=LEVELS[level]*Math.max(0,Math.min(1,scale));
  if(!c||!(strength>.04)||host.document?.hidden)return false;
  const now=clock();
  if(now-sent[id]<c[1])return false;
  // Un colpo leggero non copre quello forte appena partito.
  if(c[0]<lastPriority&&now-lastAt<70)return false;
  sent[id]=lastAt=now;lastPriority=c[0];
  try{
   if(host.UTPad?.rumble?.(c[3],c[4]*strength,c[5]*strength))return true;
   const phone=native();
   if(phone)return phone.play(id,Math.round(strength*100))!==false;
   return !!host.navigator?.vibrate?.(c[2]);
  }catch(_){return false}
 }
 // Gli eventi di gioco del giocatore locale; quelli del compagno non fanno vibrare questo telefono.
 function cue(type,data,player){
  if(level==='off'||data?.partner)return;
  if(type==='shot')play(WEAPON[data.weapon]||'pistol');
  else if(type==='swordSwing')play('slash');
  else if(type==='swordHit'){if(!data.wave)play('cut',data.killed?1:.7)}
  else if(type==='swordParry')play(data.perfect?'perfect':'parry');
  else if(type==='swordWave'||type==='swordLand'||type==='ability')play('wave',data.ability===3?.45:data.ability===2?.6:1);
  else if(type==='reflect')play('perfect');
  else if(type==='bossOpen')play('critical');
  else if(type==='hurt')play('hurt',.55+Math.min(.45,(data.amount||0)/40));
  else if(type==='kill'){if(data.headshot&&data.source!=='sword')play('critical')}
  else if(type==='burst'||type==='bossLand'||type==='collapse'){
   const at=data?.at,d=at&&player?Math.hypot(at.x-player.x,at.z-player.z):6,reach=type==='collapse'?34:15;
   if(d<reach)play('blast',1-d/reach*.75);
  }
 }
 function set(value){
  if(!(value in LEVELS))return;
  level=value;try{host.localStorage?.setItem(KEY,value)}catch(_){}
 }
 function panel(parent,{el,button,section}){
  if(!available())return;
  const box=section('Vibrazione',parent),row=el('div','choiceTrio');
  row.setAttribute('role','group');row.setAttribute('aria-label','Vibrazione');
  const paint=()=>{for(const b of row.children){const on=b.dataset.level===level;b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',String(on))}};
  for(const [id,title] of [['off','Spenta'],['soft','Leggera'],['full','Piena']]){
   const b=button(title,'choice',()=>{set(id);paint();lastAt=-1e9;play('ak')},'haptics-'+id);b.dataset.level=id;row.append(b);
  }
  paint();
  box.append(row,el('p','hint','Ogni arma si sente in modo diverso: secca con l’AK-47, profonda con Barrett e M870, metallica con la parata.'));
 }
 host.UTHaptics={CUES,WEAPON,play,cue,set,panel,available,get level(){return level}};
})(typeof window==='undefined'?globalThis:window);
