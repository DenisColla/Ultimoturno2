/* Archivio del Palazzo (docs/ECONOMIA_E_STORIA.md): in ogni livello un documento, un manifesto o una radio
 * raccontano a tutti gli eroi chi è Saliveriscia prima del livello 13 e che cosa lega i Sigilli rubati,
 * Skanderbeg e il Samurai. Solo racconto: nessun vantaggio, quindi in cooperativa non viaggia.
 * Personaggi, partiti e lettere sono di fantasia. */
(function(host){
'use strict';
  const KEY='turno.archivio',RADIUS=1.45;
  const KINDS=Object.freeze({
    radio:{name:'Radio',color:0x54d6ff,icon:'radio'},
    poster:{name:'Manifesto',color:0xff5a48,icon:'flag'},
    paper:{name:'Documento',color:0xffc34a,icon:'folder'}
  });
  // Le radio hanno anche il testo originale, letto dallo speaker in albanese.
  const item=(kind,title,text,original='')=>Object.freeze({kind,title,text,original});
  const ITEMS=Object.freeze([
    item('radio','Radio Kuvendi, ore sei','Saliveriscia inaugura le fogne. Di nuovo. L’odore, dice, è opposizione.',
      'Saliverisha përuron kanalizimet. Përsëri. Era, thotë ai, është opozitë.'),
    item('paper','Inventario della villa','«Tredici Sigilli di Skanderbeg, in prestito dal Museo. Da: Saliveriscia. A: Idramo. Restituzione: mai».'),
    item('poster','Il mare è suo','«Saliveriscia: il mare è suo, il conto è tuo». Sotto, a matita: «Ha venduto anche la spiaggia».'),
    item('radio','Bollettino del porto','Partono casse con scritto piastrelle. Chi le solleva dice che le piastrelle sussurrano.',
      'Nisen arka ku shkruhet pllaka. Kush i ngre, thotë se pllakat pëshpërisin.'),
    item('paper','Polizza di carico','«Un Sigillo apre un archivio. Tredici Sigilli aprono il Paese». Firmato: Saliveriscia.'),
    item('paper','Diario di bordo','Cassa nove: un’armatura giapponese. L’hanno rubata con il suo guardiano dentro. Credevano dormisse.'),
    item('paper','Perizia d’asta, lotto 7','«Armatura di samurai, anno 1467, con un Sigillo albanese al collo». Gli esperti: impossibile. Il prezzo: trattabile.'),
    item('radio','Notiziario delle otto','I Sigilli rubati non esistono. Chi li trova li restituisca all’onorevole Saliveriscia.',
      'Vulat e vjedhura nuk ekzistojnë. Kush i gjen, t’ia kthejë deputetit Saliverisha.'),
    item('paper','Esperimento 9','«Ogni Sigillo sveglia chi gli ha giurato fedeltà. Con i nostri elettori morti funziona: votano, ma hanno fame».'),
    item('poster','Parata di domani','«Idramo saluta, Saliveriscia conta. Vietato l’ingresso agli elmi con la capra e agli elmi con le corna».'),
    item('radio','Radio libera, dal tetto','Due guerrieri in città. Uno porta la capra sull’elmo, l’altro le corna. Cercano la stessa cosa.',
      'Dy luftëtarë në qytet. Njëri mban dhinë mbi përkrenare, tjetri brirë. Kërkojnë të njëjtën gjë.'),
    item('paper','Lettera di Skanderbeg, 1467','«Allo straniero dalle due spade affido i miei Sigilli. Finché li veglia, nessuno potrà vendere questa terra».'),
    item('paper','Minuta dell’ultima legge','«Il Paese è ceduto in blocco. Manca una firma del popolo». A margine, Saliveriscia: «Trovate uno che non legge».')
  ]);
  function found(){
    try{const v=JSON.parse(host.localStorage?.getItem(KEY)||'[]');return Array.isArray(v)?[...new Set(v)].filter(n=>Number.isInteger(n)&&n>=1&&n<=ITEMS.length).sort((a,b)=>a-b):[]}catch(_){return []}
  }
  function keep(level){
    const list=found();
    if(!list.includes(level)){list.push(level);try{host.localStorage?.setItem(KEY,JSON.stringify(list))}catch(_){}}
    return list.length;
  }
  /** Sempre lo stesso punto, lontano dall'indizio personale dell'eroe. */
  function place(world,level,avoid=null){
    const spots=(world.allSpawns||[]).filter(p=>Number.isFinite(p.x+p.y+p.z));
    if(!spots.length)return null;
    const start=Math.floor(spots.length*(.18+.17*(level%4)));
    let best=spots[start%spots.length],gap=-1;
    for(let i=0;i<spots.length;i++){
      const p=spots[(start+i)%spots.length],d=avoid?Math.hypot(p.x-avoid.x,p.z-avoid.z)+Math.abs(p.y-avoid.y)*4:99;
      if(d>=5)return p;
      if(d>gap){gap=d;best=p}
    }
    return best;
  }
  function model(T,kind,group,own){
    const boxes=own(new T.BoxGeometry(1,1,1)),paint=(color,rough=.75,metal=.05)=>own(new T.MeshStandardMaterial({color,roughness:rough,metalness:metal}));
    const box=(material,x,y,z,w,h,d)=>{const m=new T.Mesh(boxes,material);m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);return m};
    if(kind==='radio'){
      const shell=paint(0x7a2f22,.5),cloth=paint(0xd8c39a,.95),dark=paint(0x1b1c20,.4,.3),lit=own(new T.MeshBasicMaterial({color:0xffc46a,toneMapped:false}));
      box(shell,0,0,0,.46,.28,.16);box(cloth,-.08,.0,.082,.24,.2,.01);box(lit,.13,.06,.083,.13,.05,.008);
      const knob=own(new T.CylinderGeometry(.028,.028,.03,14));
      for(const x of [.09,.17]){const k=new T.Mesh(knob,dark);k.rotation.x=Math.PI/2;k.position.set(x,-.05,.09);group.add(k)}
      const rod=box(dark,.16,.27,-.03,.008,.32,.008);rod.rotation.z=-.35;box(dark,0,.16,0,.3,.018,.03);
    }else if(kind==='poster'){
      const sheet=paint(0xece0c2,.9),red=paint(0xa3202a,.85),blue=paint(0x1c2f63,.85),skin=paint(0xd3b29c,.8),hair=paint(0xe3e8ee,.7);
      box(sheet,0,0,0,.42,.6,.012);box(red,0,.22,.008,.38,.1,.006);box(blue,0,-.09,.008,.26,.14,.006);box(skin,0,.05,.01,.12,.15,.006);box(hair,0,.135,.012,.16,.05,.006);
      for(let i=0;i<2;i++)box(blue,0,-.2-.05*i,.008,.34-.1*i,.022,.006);
    }else{
      const cover=paint(0x8d6a35),sheet=paint(0xf4ecd8,.9),wax=paint(0x9b1420,.4),ink=paint(0x4b4238);
      box(cover,0,0,-.012,.36,.46,.02);box(sheet,.01,.015,.004,.31,.41,.012);
      for(let i=0;i<5;i++)box(ink,-.01-.02*(i%2),.14-.05*i,.012,.22-.04*(i%2),.01,.002);
      const seal=new T.Mesh(own(new T.CylinderGeometry(.045,.045,.014,18)),wax);seal.rotation.x=Math.PI/2;seal.position.set(.08,-.14,.014);group.add(seal);
    }
  }
  function create({scene,world,player,level,avoid=null,tell}){
    const entry=ITEMS[level-1],at=entry&&place(world,level,avoid);
    if(!at)return null;
    const T=host.THREE,look=KINDS[entry.kind],group=new T.Group(),card=new T.Group(),owned=[],own=o=>(owned.push(o),o);
    group.name='Archivio · '+entry.title;model(T,entry.kind,card,own);
    const light=own(new T.MeshBasicMaterial({color:look.color,transparent:true,opacity:.7,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false}));
    const halo=new T.Mesh(own(new T.RingGeometry(.46,.55,6)),light);halo.rotation.x=-Math.PI*.5;halo.position.y=.04;
    card.position.y=1.05;group.add(card,halo);group.position.set(at.x,at.y,at.z);scene.add(group);
    let taken=false,clock=0;
    function update(dt){
      if(taken)return;
      clock+=dt;card.rotation.y=.6*Math.sin(clock*.9);card.position.y=1.05+.05*Math.sin(clock*2);halo.rotation.z=clock*.5;light.opacity=.5+.25*Math.sin(clock*2.7);
      const dx=player.x-at.x,dz=player.z-at.z;
      if(player.hp<=0||dx*dx+dz*dz>RADIUS*RADIUS||Math.abs(player.y-at.y)>1.2)return;
      taken=true;group.visible=false;
      tell(entry,'Archivio '+keep(level)+' / '+ITEMS.length+' · '+entry.title);
    }
    function dispose(){scene.remove(group);for(const o of owned)o.dispose()}
    return {group,at,entry,update,dispose,get taken(){return taken}};
  }
  /** Pagina dell'archivio: quello che manca resta con il solo livello, senza anticipazioni. */
  function panel(body,{el,play}){
    const list=found();
    body.append(el('p','sceneNote',list.length===ITEMS.length?'Archivio completo: ora sai perché vogliono i Sigilli.':'Trovati '+list.length+' di '+ITEMS.length+'. Ogni livello ne nasconde uno, con un cerchio di luce a terra.'));
    const wrap=el('div','dossierList');
    ITEMS.forEach((entry,i)=>{
      const owned=list.includes(i+1),card=el('article','dossierCard'+(owned?'':' missing'));
      card.dataset.kind=entry.kind;
      card.append(el('small','',KINDS[entry.kind].name+' · Livello '+(i+1)),el('strong','',owned?entry.title:'Da trovare'));
      if(owned&&entry.original){const q=el('p','original',entry.original);q.lang='sq';card.append(q)}
      if(owned)card.append(el('p','',entry.text));
      if(owned&&entry.kind==='radio'&&play){const b=el('button','soft','Ascolta');b.type='button';b.onclick=()=>play(i+1);card.append(b)}
      wrap.append(card);
    });
    body.append(wrap);
  }
  host.UTDossier={ITEMS,KINDS,RADIUS,KEY,found,keep,place,create,panel,audio:level=>ITEMS[level-1]?.kind==='radio'?'audio-radio/radio-'+level+'.ogg':null};
})(typeof window==='undefined'?globalThis:window);
