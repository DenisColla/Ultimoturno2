/* Il palco dei boss nei 13 livelli: tre atti (comizio, coalizione, panico), le sequenze di ogni boss,
   gli oggetti che lo potenziano (podio, schermo di propaganda) e i terminali di voto che alimentano
   lo Scudo di Immunità di Idramo e Saliveriscia. Regole e numeri: docs/BOSS_ED_EROI.md.
   Solo dati e stato condiviso tra i boss: colpi e figure restano in boss-encounters.js. */
(function(host){
'use strict';
// '+' lega l'attacco al successivo, '!' lascia il boss senza fiato e scoperto.
const ACTS=Object.freeze({
 corrupt_cash_boss:[['cash','cash','cashFan!'],['cashFan+','case','cash+','cashFan!'],['cash+','cash+','case','salvo!']],
 knife_assassin_boss:[['blade','dash!'],['blade+','dash','blades!'],['dash+','dash+','blades!']],
 trump:[['gold','cashFan','goldFan!'],['line+','goldFan','case+','line!'],['line+','barrage+','casePair','salvo!']],
 incinerator_boss:[['case','case!'],['casePair+','timed','case+','casePair!'],['case+','case+','casePair','salvo!']],
 desert_insurgent_boss:[['timed','burst!'],['burst+','timedPair','burst!'],['timed+','timed+','burst+','timedPair!']],
 candelabrum_boss:[['fireFan','fire!'],['pillars','inferno!'],['line+','pillars','line+','inferno!']],
 bunker_commander_boss:[['burst','gas!'],['salvo+','burst','casePair!'],['salvo+','burst+','gas','ring!']],
 blade_syndicate_boss:[['blades','dash!'],['blades+','dash+','blades!'],['dash+','dash+','blades','ring!']],
 final_boss_z8:[['cashFan','goldFan!'],['goldFan+','case','barrage!'],['barrage+','salvo','casePair!']],
 parliament_clerk:[['decree','decrees!'],['line+','decrees','salvo!'],['decrees+','line+','decrees','salvo!']],
 parliament_warden:[['seal','seals!'],['seals+','ring','case!'],['ring+','seals+','case','ring!']],
 parliament_marshal:[['salvo','burst!'],['salvo+','dash+','burst!'],['salvo+','salvo+','dash','ring!']],
 parliament_idramo:[['goldFan','cross!'],['goldFan+','case','cross!'],['line+','barrage+','case','salvo!']],
 parliament_saliveriscia:[['decrees','dash!'],['blades+','dash','cross!'],['dash+','blades+','decrees','ring!']]
});
// Aspetto delle zone a terra: timbro che cade, pila d'oro, granata, fuoco.
const THEMES=Object.freeze({parliament_clerk:'stamp',parliament_saliveriscia:'stamp',trump:'gold',parliament_idramo:'gold',corrupt_cash_boss:'gold',
 final_boss_z8:'gold',incinerator_boss:'shell',bunker_commander_boss:'shell',parliament_marshal:'shell'});
const NAMES=Object.freeze(['COMIZIO','COALIZIONE','PANICO']);
const GATES=Object.freeze([.66,.33]),CHANGE_GATES=Object.freeze([.5,.22]);
const RULES=Object.freeze({
 boosted:.6,open:1.35,weak:1.75,backfire:1.5,backfireShare:.08,
 breath:2.3,panicBreath:3,silenced:3.2,revoked:4.5,stagger:1.7,returned:2.6,
 pace:Object.freeze([1,.92,.72]),boostPace:.86,chain:.86,range:26
});
const WEAK=Object.freeze(['head','neck','torso','shoulders']);
const gates=recipe=>recipe.phase2?CHANGE_GATES:GATES;
// Etichetta dell'HUD: una parola che dice che cosa fare adesso.
const note=(act,state)=>act?NAMES[act-1]+(state==='open'?' · SCOPERTO':state==='immune'?' · IMMUNE: spegni i terminali':state==='boosted'?' · IN ONDA: abbatti il palco':''):'';
// Lo stato del palco: uno per partita, usato dai boss dello stesso incontro.
function create(world){
 const amps=[],votes=[[],[]];
 for(const prop of world._props||[]){
  const b=prop.bounds;if(!b)continue;
  const item={prop,x:(b.x1+b.x2)/2,y:b.y1,z:(b.z1+b.z2)/2,top:b.y2,lit:false};
  if(prop.satire==='podium'||prop.satire==='propaganda')amps.push(item);
  else if(prop.satire==='terminal')votes[(votes[0].length+votes[1].length)&1].push(item);
 }
 const all=[...amps,...votes[0],...votes[1]];
 let round=0;
 const count=list=>{let n=0;for(const it of list)if(it.lit&&!it.prop.destroyed)n++;return n};
 return {
  items:all,amps,votes,get round(){return round},
  // Primo atto: si accende il palco e metà degli scranni. Voto di fiducia: l'altra metà, una sola volta.
  open(){for(const it of amps)it.lit=true;if(round===0){round=1;for(const it of votes[0])it.lit=true}},
  confidence(){if(round!==1)return false;round=2;for(const it of votes[1])it.lit=true;return count(votes[1])>0},
  revoke(){round=3;for(const it of votes[0])it.lit=false;for(const it of votes[1])it.lit=false},
  close(){for(const it of all)it.lit=false},
  // Il palco vale solo vicino: un podio lontano non aiuta nessuno.
  boost(p){let n=0;for(const it of amps)if(it.lit&&!it.prop.destroyed&&Math.abs(it.y-p.y)<2.4&&(it.x-p.x)**2+(it.z-p.z)**2<RULES.range*RULES.range)n++;return n},
  live(){return count(amps)},
  shield(){return count(votes[0])+count(votes[1])}
 };
}
host.UTBossStage={ACTS,THEMES,NAMES,GATES,CHANGE_GATES,RULES,WEAK,MARKS:6,gates,note,create};
})(typeof window==='undefined'?globalThis:window);
