/* Guadagni e gioco di coppia (docs/ECONOMIA_E_STORIA.md): obiettivo satirico facoltativo di ogni livello,
 * Lek co-op al 100% del valore singolo, Brindisi di Rakia e caveau a due chiavi.
 * In co-op decide solo l'host: l'ospite riceve i numeri nel proprio stato. */
(function(host){
'use strict';
  const {LEK}=host.UTCombatEconomy;
  // Facoltativo: vale anche se l'oggetto cade per un'esplosione o per mano di un boss.
  const GOALS=Object.freeze([
    {label:'Restituisci il maltolto',kinds:['safe','briefcase'],n:2},
    {label:'Straccia i contratti della villa',kinds:['folders','propaganda'],n:2},
    {label:'Apri l’urna e la valigetta truccate',kinds:['urn','briefcase'],n:2},
    {label:'Svuota la banca del partito',kinds:['atm','safe'],n:2},
    {label:'Annulla il comizio in stiva',kinds:['podium','propaganda'],n:2},
    {label:'Libera le schede false',kinds:['urn','propaganda'],n:2},
    {label:'Pignora il bancomat di partito',kinds:['atm','folders'],n:2},
    {label:'Licenzia le scrivanie fantasma',kinds:['desk'],n:4},
    {label:'Ferma le timbratrici',kinds:['stamp'],n:2},
    {label:'Spazza via le urne truccate',kinds:['urn'],n:2},
    {label:'Stacca i lampadari d’oro',kinds:['chandelier'],n:3},
    {label:'Archivia gli archivi',kinds:['folders'],n:2},
    {label:'Sfascia i banchi del potere',kinds:['bench'],n:12}
  ].map(Object.freeze));
  const GOAL_LEK=750*LEK,STAR_LEK=1000*LEK,PERFECT_LEK=300*LEK,VAULT_LEK=1000*LEK,WIN_LEK=500*LEK,PAIR_LEK=250*LEK,MAX_PAIRS=6;
  const TOAST={reach:1.7,still:.55,hold:1.2,seconds:12,every:45,damage:1.25,taken:.7,heal:.1};
  const VAULT={reach:2.4,hold:3};
  /** Lek delle stelle: ogni stella nuova una volta sola, poi un premio fisso per il turno perfetto. */
  function starLek(before,now){
    const old=Math.max(0,Math.min(3,before|0)),stars=Math.max(0,Math.min(3,now|0));
    return stars>old?(stars-old)*STAR_LEK:stars===3?PERFECT_LEK:0;
  }
  /** Quanto spetta a un telefono a fine partita: guadagni propri, ondate e intesa. */
  function coopLek({earned=0,waves=0,open=false,won=false,pairs=0}){
    const n=v=>Math.max(0,Math.floor(+v||0)),w=open?Math.min(6,n(waves)):0;
    return n(earned)+750*w*(w+1)*LEK+(won?WIN_LEK+PAIR_LEK*Math.min(MAX_PAIRS,n(pairs)):0);
  }
  function create(M){
    const {world,level,open,training,coop,player,partner,emit,banner,notify,fx,journey,flat,host:own,mate,economy,applyWorldBreakFX}=M;
    const goal=journey&&!training&&!open?GOALS[level-1]:null,seen=new Set();
    let count=0,paid=false,pairs=0,toast=0,near=0,rest=8,vaultTime=0,vaultOpen=false;
    own.earned=0;if(mate)mate.earned=0;
    // In co-op la cassaforte del livello è un caveau: nessun colpo la apre, servono due persone.
    const vault=coop&&goal?(world._props||[]).find(p=>p.satire==='safe'&&!p.destroyed)||null:null,centre={x:0,y:0,z:0};
    if(vault){
      const b=vault.bounds;vault.locked=true;
      centre.x=(b.x1+b.x2)/2;centre.z=(b.z1+b.z2)/2;centre.y=b.y1;
    }
    /** Lek di un'uccisione o di una cassa: da soli restano banconote, in co-op si sommano. */
    function earn(value,guest){if(coop&&value>0)(guest?mate:own).earned+=value}
    function reward(value){
      if(coop){earn(value,false);earn(value,true)}else economy.addPoints(value);
    }
    function broke(kind,id){
      if(!goal||paid||!goal.kinds.includes(kind)||seen.has(id))return;
      seen.add(id);count++;
      if(count<goal.n){notify();return}
      paid=true;reward(GOAL_LEK);
      banner(goal.label+': fatto! +'+economy.format(GOAL_LEK));emit('team',{phase:'goal',at:{x:player.x,y:player.y+1,z:player.z}});notify();
    }
    const calm=who=>who.hp>0&&Math.hypot(who.vx||0,who.vz||0)<TOAST.still;
    function stepToast(dt){
      if(toast>0){toast=Math.max(0,toast-dt);if(!toast)notify();return}
      rest=Math.max(0,rest-dt);
      const close=!rest&&calm(player)&&calm(partner)&&Math.abs(player.y-partner.y)<.7&&flat(player,partner)<TOAST.reach;
      if(!close){near=0;return}
      near+=dt;if(near<TOAST.hold)return;
      near=0;rest=TOAST.every;toast=TOAST.seconds;pairs++;
      for(const who of [player,partner])who.hp=Math.min(who.maxHp,who.hp+who.maxHp*TOAST.heal);
      banner('Gëzuar! Brindisi di Rakia · '+TOAST.seconds+' s');
      emit('team',{phase:'toast',at:{x:(player.x+partner.x)/2,y:player.y+1.2,z:(player.z+partner.z)/2}});notify();
    }
    const beside=who=>who.hp>0&&Math.abs(who.y-centre.y)<1.2&&flat(who,centre)<VAULT.reach;
    function stepVault(dt){
      if(!vault||vaultOpen)return;
      const before=vaultTime*10|0,one=beside(player),two=beside(partner);
      vaultTime=one&&two?Math.min(VAULT.hold,vaultTime+dt):Math.max(0,vaultTime-dt*.7);
      if(vaultTime<VAULT.hold){if((vaultTime*10|0)!==before)notify();return}
      vaultOpen=true;vault.locked=false;pairs++;reward(VAULT_LEK);
      applyWorldBreakFX(world.hitProp(vault.id,vault.maxHp+1));
      banner('Caveau svuotato in due! +'+economy.format(VAULT_LEK)+' a testa');
      emit('team',{phase:'vault',at:{x:centre.x,y:centre.y+1,z:centre.z}});notify();
    }
    function step(dt){if(coop){stepToast(dt);stepVault(dt)}}
    function revived(){pairs++}
    /** Una riga sola sotto l'obiettivo: caveau se siete lì, altrimenti l'obiettivo satirico. */
    function note(){
      if(vault&&!vaultOpen&&(beside(player)||beside(partner)))
        return vaultTime>0?'Caveau a due chiavi · '+Math.floor(vaultTime/VAULT.hold*100)+'%':'Caveau: serve anche il compagno';
      return goal&&!paid?goal.label+' '+count+'/'+goal.n:'';
    }
    function status(out,gear){
      out.sideNote=note();out.toast=toast;
      if(coop){out.earned=gear.earned;out.mateEarned=(gear===own?mate:own).earned;out.pairs=pairs}
    }
    return {step,broke,earn,revived,status,damage:()=>toast>0?TOAST.damage:1,taken:()=>toast>0?TOAST.taken:1,
      get goalDone(){return paid},get pairs(){return pairs},get vault(){return vault},get toast(){return toast},
      credit:(gear,won,waves)=>coopLek({earned:gear.earned,waves,open,won,pairs})};
  }
  host.UTTeam={GOALS,GOAL_LEK,STAR_LEK,PERFECT_LEK,VAULT_LEK,WIN_LEK,PAIR_LEK,MAX_PAIRS,TOAST,VAULT,starLek,coopLek,create};
})(typeof window==='undefined'?globalThis:window);
