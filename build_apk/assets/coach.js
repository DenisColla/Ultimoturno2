/* Suggerimenti brevi nel livello 1 e in Training (docs/ECONOMIA_E_STORIA.md): uno alla volta, solo quando
 * servono, spariscono appena il gesto riesce e non tornano dopo due volte. Non fermano mai la partita. */
(function(host){
'use strict';
  const KEY='turno.guida',SHOWN=6,GAP=5,TIMES=2;
  const TIPS=Object.freeze([
    {id:'sprint',text:'Spingi la levetta fino al bordo per correre',when:s=>s.moved>5,done:s=>s.sprinting},
    {id:'roll',text:'Nemico vicino: tocca ROTOLA per schivare',when:s=>s.near<3.2,done:s=>s.rolling},
    {id:'head',text:'Mira alla testa: è il punto debole',when:s=>!s.sword&&s.near<14,done:s=>s.heads>0},
    {id:'combo',text:'Tieni premuto ATTACCA per la combo di quattro colpi',when:s=>s.sword&&s.near<6,done:s=>s.strikes>=4},
    {id:'props',text:'Colpisci casseforti, urne e podi: distraggono i nemici',when:s=>s.prop<7,done:s=>s.broken>0},
    {id:'mission',text:'Fermati vicino al segno dorato per completare la missione',when:s=>s.goal<9,done:s=>s.goal<1.6}
  ]);
  function read(){try{const v=JSON.parse(host.localStorage?.getItem(KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch(_){return {}}}
  const write=v=>{try{host.localStorage?.setItem(KEY,JSON.stringify(v))}catch(_){}};
  const enabled=()=>read().off!==true;
  function setEnabled(on){const v=read();v.off=!on;write(v)}
  function reset(){write({})}
  /** `sense(s)` riempie lo stato, `show(testo o null)` lo disegna. */
  function create({sense,show}){
    const seen=read(),s={moved:0,sprinting:false,rolling:false,near:99,heads:0,strikes:0,prop:99,broken:0,goal:99,sword:false};
    if(seen.off===true)return null;
    let tip=null,left=0,rest=2.5,clock=0;
    function close(done){seen[tip.id]=done?TIMES:(seen[tip.id]|0)+1;write({...read(),[tip.id]:seen[tip.id]});tip=null;rest=GAP;show(null)}
    function update(dt){
      clock+=dt;if(clock<.2)return;
      const step=clock;clock=0;sense(s,step);
      if(tip){left-=step;if(tip.done(s))close(true);else if(left<=0)close(false);return}
      // Chi sa già fare una cosa non se la sente spiegare.
      for(const t of TIPS)if((seen[t.id]|0)<TIMES&&t.done(s)&&t.id!=='mission')seen[t.id]=TIMES;
      rest-=step;if(rest>0)return;
      for(const t of TIPS)if((seen[t.id]|0)<TIMES&&t.when(s)&&!t.done(s)){tip=t;left=SHOWN;show(t.text);return}
    }
    return {update,dispose(){if(tip){tip=null;show(null)}},get tip(){return tip?.id||null},state:s};
  }
  host.UTCoach={TIPS,KEY,TIMES,create,reset,enabled,setEnabled};
})(typeof window==='undefined'?globalThis:window);
