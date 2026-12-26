/* I motivi personali dei tre eroi nei 13 livelli (docs/BOSS_ED_EROI.md): le bollette della gente per Edo,
 * le carte firmate da Salo quando lavorava nella Compagnia, le tracce del fratello per Aaron.
 * In ogni livello una cartella luminosa, visibile solo sul telefono di chi la cerca: è racconto, non dà
 * vantaggi, quindi in cooperativa non viaggia. */
(function(host){
'use strict';
  const KEY='turno.indizi',RADIUS=1.35;
  const TALES=Object.freeze({
    edo:{title:'Bollette del popolo',color:0xff5a3c,lines:[
      'Sfratto della signora Drita: l’indirizzo nuovo è «sotto il ponte».',
      'Lista della spesa del Banchiere: tre ville, zero scontrini.',
      'Petizione per l’acqua potabile. Risposta: «Bevete il vino».',
      'Bolletta del porto: la luce la paga il quartiere, la nave la spegne.',
      'Buste paga dei portuali: metà in promesse, metà in calendari.',
      'Cartolina dal ponte: «Qui tutto bene, mandate i vostri risparmi».',
      'Multa di Edo per sosta vietata: davanti a casa sua.',
      'Server «Reclami»: 41 mila messaggi, tutti nel cestino.',
      'Ricetta del laboratorio: togliere al popolo, mescolare, servire freddo.',
      'Sul viale hanno rifatto l’asfalto per la parata. La scuola aspetta dal ’98.',
      'Legge sulle buche: ora si chiamano «laghetti urbani».',
      'Archivio pensioni: la cartella di mio nonno è sotto una gamba del tavolo.',
      'Verbale: «Il popolo ha chiesto la parola. Respinto». Adesso parlo io.']},
    salo:{title:'Le carte di Salo',color:0xffa31a,lines:[
      'Il mio primo cartellino: «Beriso, Compagnia, livello 1». Mi avevano detto fognature.',
      'Collaudo della villa: la firma è la mia. La piscina non c’era nel progetto.',
      'Appalto del giardino: 4 milioni per dodici palme. Undici sono di plastica.',
      'Bolla di carico 77-B: l’avevo segnata io. Dentro non c’erano piastrelle.',
      'Inventario della stiva. A pagina tre smisi di fare domande.',
      'Brindisi aziendale sul ponte: nella foto rido. Non rido più.',
      'Il mio vecchio armadietto. C’è ancora la tuta, e il nome cancellato.',
      'Password del server: «compagnia123». La scelsi io, scusate.',
      'Rapporto sicurezza del laboratorio: «Tutto a norma», firmato da me senza entrare.',
      'Busta del premio fedeltà. La resi, e il giorno dopo ero licenziato.',
      'Elenco dei fornitori di Palazzo: sono tutti cugini, li so a memoria.',
      'L’originale del contratto dei Sigilli. Testimone: Salo Beriso.',
      'Lettera di dimissioni mai spedita. La consegno a mano, stasera.']},
    aaron:{title:'La pista del fratello',color:0x2fd6cc,lines:[
      'Un accendino con le iniziali L.V. È di Luan, mio fratello.',
      'Foto dalla villa: Luan serve ai tavoli. Data: il giorno in cui sparì.',
      'Taccuino bagnato: «Se leggi, segui le casse, non le persone».',
      'Registro del molo: L. Velai, turno di notte. Mai uscito.',
      'Inciso sulla paratia: «Aaron, non fidarti dei timbri».',
      'La sua giacca, con un biglietto: «Mi portano dove lavorano i numeri».',
      'Telecamera del garage: Luan cammina da solo. Quindi è vivo.',
      'File «Testimone 13». Il volto è coperto, la cicatrice no.',
      'Braccialetto del laboratorio: «Velai, trasferito. Destinazione: Palazzo».',
      'Un graffito sul viale: il nostro cane, disegnato come da bambini.',
      'Pass visitatori: L. Velai, «consulente involontario».',
      'La sua deposizione: ha fatto tutti i nomi. Per questo lo tengono chiuso.',
      'Un messaggio sotto lo scranno: «Sono libero, finisci tu. Ci vediamo a casa».']}
  });
  function read(){
    try{const v=JSON.parse(host.localStorage?.getItem(KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch(_){return {}}
  }
  const found=(hero,saved=read())=>Array.isArray(saved[hero])?[...new Set(saved[hero])].filter(n=>Number.isInteger(n)&&n>=1&&n<=13):[];
  function keep(hero,level){
    const saved=read(),list=found(hero,saved);
    if(!list.includes(level)){list.push(level);saved[hero]=list.sort((a,b)=>a-b);try{host.localStorage?.setItem(KEY,JSON.stringify(saved))}catch(_){}}
    return list.length;
  }
  // Un ingresso dei nemici a metà percorso: pavimento libero e raggiungibile, sempre lo stesso.
  function place(world,hero,level){
    const spots=(world.allSpawns||[]).filter(p=>Number.isFinite(p.x+p.y+p.z));
    if(!spots.length)return null;
    const turn={edo:0,salo:1,aaron:2}[hero]||0;
    return spots[Math.min(spots.length-1,Math.floor(spots.length*(.3+.14*((level+turn)%4))))];
  }
  function create({scene,world,player,hero,level,tell}){
    const tale=TALES[hero],text=tale?.lines[level-1],at=text&&place(world,hero,level);
    if(!at)return null;
    const T=host.THREE,group=new T.Group();group.name='Indizio · '+tale.title;
    const cover=new T.MeshStandardMaterial({color:0xb98d52,roughness:.8}),sheet=new T.MeshBasicMaterial({color:0xf4ecd8}),
      light=new T.MeshBasicMaterial({color:tale.color,transparent:true,opacity:.7,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
    const boxes=new T.BoxGeometry(1,1,1),ring=new T.RingGeometry(.42,.5,32),card=new T.Group();
    const folder=new T.Mesh(boxes,cover),paper=new T.Mesh(boxes,sheet),halo=new T.Mesh(ring,light);
    folder.scale.set(.34,.44,.035);paper.scale.set(.29,.4,.04);paper.position.set(.02,.03,0);
    halo.rotation.x=-Math.PI*.5;halo.position.y=.04;card.position.y=1;card.rotation.x=-.25;
    card.add(folder,paper);group.add(card,halo);group.position.set(at.x,at.y,at.z);scene.add(group);
    let taken=false,clock=0;
    function update(dt){
      if(taken)return;
      clock+=dt;card.rotation.y=clock*1.1;card.position.y=1+.06*Math.sin(clock*2.2);light.opacity=.5+.25*Math.sin(clock*3.1);
      const dx=player.x-at.x,dz=player.z-at.z;
      if(player.hp<=0||dx*dx+dz*dz>RADIUS*RADIUS||Math.abs(player.y-at.y)>1.2)return;
      taken=true;group.visible=false;
      tell(text,tale.title+' '+keep(hero,level)+' / 13');
    }
    function dispose(){scene.remove(group);boxes.dispose();ring.dispose();cover.dispose();sheet.dispose();light.dispose()}
    return {group,at,update,dispose,get taken(){return taken}};
  }
  host.UTStories={TALES,RADIUS,KEY,found,keep,place,create};
})(typeof window==='undefined'?globalThis:window);
