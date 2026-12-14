# Ultimo Turno · Specifiche recuperate per V4 Gameplay

**Copia parziale ricostruita il 12 dicembre 2026.** Il documento originale `SPEC_MASTER.md.txt` era nella cartella GAME del PC. Questa sintesi conserva i requisiti disponibili nelle richieste e nelle letture precedenti. Il testo completo e le parti successive non sono stati recuperati. La [proposta co-op](SPEC_COOP.md) è stata scritta il 13 dicembre 2026 per la prima prova in due giocatori.

## Sezione 0 · Preparazione

La base storica è Ultimo-Turno-V4-Fix.apk. Per una nuova estrazione isolata il progetto usa Apktool 3.0.3 e Uber APK Signer 1.3.0, con verifica SHA-256 in `tools/bootstrap_project.py`. Conservare le texture PBR esistenti, inventariare gli asset e i moduli con lettura limitata alle parti applicative. Lavorare sulla versione già estratta in `build_apk/assets/`. Non sovrascrivere la versione corrente con una vecchia estrazione.

## Sezione 2 · Risorse e audio

- Aquila nera bicipite ad alta risoluzione e bandiera rossa con mappe PBR.
- Otto esclamazioni registrate del protagonista in `audio-player/taunt_1.wav` fino a `taunt_8.wav`. Usare i file in ordine, senza annunci numerati. Al cambio di livello proseguire dalla battuta successiva. Dopo l’ottava tornare alla prima. I file sono sorgenti PCM mono 44,1 kHz a 16 bit e restano esclusi dalla sintesi vocale.
- Ritratti caricaturali nitidi 512 × 512 e atlanti dei costumi. Includere il boss finale z8 con scarpe bianche e tre strisce nere.
- Battute dei nove boss e seconda fase di Baal, suoni horror, squarto, ricarica e brano Dark Minor Pad con limite di 850 Hz.
- Gli script e il manifesto permettono di verificare le 151 risorse censite. Conservare i file validi.

## Sezione 3 · Protagonisti

Edo Ramo, Salo Beriso e Aaron Velai sono i tre protagonisti disponibili tramite la progressione della campagna. Si sbloccano ai livelli 1, 4 e 7. Rispetto a Edo, velocità di camminata e corsa e danni aumentano del 3% con Salo e del 6% con Aaron. La capriola resta identica. Maglietta rossa, aquila nera sulla schiena, collana d'oro 3D sul davanti e scarpe con suola, lacci e cuciture. Definire braccia e spalle, modellare le pieghe dei jeans e distinguere il taglio militare sfumato di Edo, il brizzolato di Salo e il codino di Aaron. Ogni tre eliminazioni, rotazione della testa e aperture della bocca sincronizzate con la registrazione. Analizzare energia e spettro di ciascuna registrazione, con curve di riserva quando il buffer audio manca.

### Skanderbeg

Il quarto personaggio si acquista dal menu Personaggio con 7.000.000 Lek della partita singola. Prima della conferma mostrare saldo, costo e importo residuo o mancante. I saldi numerici precedenti restano validi. Al primo acquisto registrare insieme saldo e sblocco in `turno.lek` con i campi `balance` e `hero`. Se il salvataggio fallisce, conservare l’intero saldo. Il completamento della campagna e le selezioni successive non modificano il costo né il diritto acquisito.

- Elmo con testa caprina, barba, corazza a piastre, schinieri e mantello animato con l’aquila. Usare solo la spada. Escludere cambio d’arma, armeria, ricarica, mirino laser, munizioni e armi da raccogliere. Conservare cibo, Lek, corsa e capriola.
- Ripetere quattro colpi in ordine. Ai due fendenti dall’alto verso sinistra e verso destra seguono il passaggio orizzontale da sinistra a destra e un fendente diagonale con onda d’urto. Usare una presa a due mani, un passo in avanti e il ritorno in guardia. Durata di ciascun movimento 0,82 secondi. Il contatto segue la posa della lama e si arresta agli ostacoli.
- Ogni fendente può raggiungere più nemici, ciascuno una volta. Eliminazione immediata per zombie comuni ed Élite. Per i boss applicare il danno base del lanciagranate, 122 punti, ai primi tre colpi. Il quarto infligge 366 punti, rispettando la soglia della seconda fase di Baal. Il fuoco è visivo per mantenere questo valore anche durante il bonus.
- A metà del quarto gesto (0,41 s) emettere un’onda nella direzione fissata all’inizio del fendente. Percorre fino a 15 m a 20 m/s con una larghezza di 2,6 m. Attraversa avversari, vetri e arredi distruttibili e si ferma agli ostacoli solidi. Condividere fra lama e onda il registro dei bersagli già colpiti. Una capriola prima del rilascio annulla l’onda. Dopo il rilascio il fronte prosegue anche durante il fendente successivo.
- Congelare la posa all’impatto letale e sezionare le superfici lungo il piano percorso dalla lama. I due frammenti cadono separatamente con spruzzi e pozze. Calcolare la rotazione in base alla forma di ciascuna sezione affinché il peso non resti sospeso su una mano. Se il supporto si rompe, il frammento riprende a cadere. La spada si incendia per 15 secondi ogni minuto. Il fuoco sui corpi a terra sfuma in circa quattro secondi.

## Sezione 4 · Progressione e controlli

- Valuta Lek con moltiplicatore 1000. Piccoli bocconi di cibo albanese recuperano dall'1% al 3,5% dei punti vita massimi.
- All'inizio del livello si azzera la progressione dell'AK-47. Cinque eliminazioni con la pistola assegnano 50 colpi. Disponibilità del lanciagranate per 15 secondi ogni 60.
- Corsa e comando ROTOLA con invulnerabilità temporanea. Bullet-Cam al rallentatore.
- Animazioni di ricarica differenziate per pistola, fucile di precisione, pompa, AK e armi pesanti. Mantenere fluido il ciclo di gioco.
- Qualità Automatica all’avvio in base alle capacità del dispositivo e ai tempi di rendering durante l’introduzione. Dal menu e dalla pausa permettere la scelta persistente di Bassa, Media o Alta. Media ripristina i materiali dettagliati e una terza luce vicina rispetto a Bassa. Riservare ad Alta i riflessi sul pavimento, le ombre dinamiche e il bagliore. Mantenere identici i controlli, la simulazione e le regole del gioco.
- Tenere la telecamera e il suo piano di ritaglio anteriore fuori da pareti e pilastri anche a schermo largo. Nei passaggi stretti sollevare la visuale e tornare gradualmente alla distanza abituale quando si libera spazio.
- Alla Villa, differenziare chiome, rami e cespugli e collocare erba corta sui prati. Al Parlamento aggiungere usura e sporco sull’asfalto e limitare la foschia agli edifici sullo sfondo.
- Solo al passaggio al livello successivo dopo una vittoria, mostrare «BRAVO SHQIPE» una sola volta, in rosso su nero.
- Estendere la vignettatura rossa e le bande cinematiche al bordo dello schermo, mantenendo i controlli nell’area sicura.
- Rompere ceramica, tavoli e vetri per urto diretto ed esplosione, anche nella Villa. Usare geometrie distinte per materiale, collisione col piano d’appoggio e riuso a capacità limitata.

## Sezione 5 · Nemici e boss

- Effetti organici PBR e audio gore_splash. A ogni impatto aggiungere uno spruzzo balistico. Calcolare il primo contatto con pareti e arredi lungo il tratto percorso dalla goccia, poi orientare la macchia e gli eventuali rimbalzi. Evitare cubi. Escludere porte e scale dalle 600 decal di sangue con verifiche a costo costante.
- Un runner ogni quattro o cinque nemici programmati. Solo al secondo e al terzo livello di ogni mondo, ogni decimo nemico parte come zombie comune e si trasforma sul posto in 1,35 s. Conservare il volto e i danni subiti. Solo a mutazione completa attivare l’inseguimento, la barra Élite, la salute massima ×2,8 e il danno ×1,3.
- Distribuire otto corpi a terra o appesi già durante il caricamento. Selezionare a sorte metà dei corpi per settore. Gli altri restano morti. Il risveglio si attiva entro 3,4 m sullo stesso piano con visuale libera oppure per colpo diretto. Accompagnarlo con stridio e impatto direzionali.
- I risvegli sono extra. Tenere separati i conteggi delle ondate e della progressione, inclusi uscite, boss, runner, Élite, sblocchi da eliminazioni, battute e Bullet Cam. Lasciare punti e bottino.
- Assegnare le registrazioni 1–5 a z1–z5. Lasciare muti gli altri tre archetipi comuni. All'apparizione e al risveglio inizializzare il volume in base alla distanza. Aggiornare le voci in corso a 20 Hz, con attenuazione progressiva fino a 40 m, direzione stereo e labiale sincronizzato.
- All’atterraggio dei boss dei livelli 3, 6 e 9 riprodurre le registrazioni 1, 2 e 3 dei boss tramite `worldVoice`. Mantenere l’urlo ben udibile da lontano e aumentare il riverbero con la distanza. Conservare la frase in corso durante la trasformazione di Baal.
- Nei primi tre mondi ci sono nove boss parlanti. Entrata dall'alto sul piano del giocatore e velocità ridotta del 10%. Seconda fase Baal al livello 6. Il boss z8 chiude il terzo mondo al livello 9.
- Ogni impatto su un nemico vivo aggiunge una nube rossa alla ferita. Durata massima di 0,32 s, quattro particelle in Alta, tre in Media e due in Bassa. Riutilizzare il gruppo di effetti esistente.
- Il nome sulla barra della vita segue la testa del boss quando è visibile e c’è spazio. Il campo testuale `hudName` in entrambi i roster indica Donald Trump al livello 3, Benjamin Netanyahu al 6 ed Edi Rama al 9. Gli altri sei conservano il nome di `roster.js`. In fase due prevale il nome di Baal. I modelli, gli identificatori e le voci restano invariati.

## Quarto mondo e co-op

Il Parlamento occupa i livelli 10–13. Prima si apre l’emiciclo, poi le sale e i corridoi, infine la strada. Il quarto livello conserva tutti gli accessi. Le quote in singolo sono 65, 70, 75 e 80. Nel finale Idramo e Saliveriscia entrano insieme. Mostrare entrambe le barre vita e attivare l’uscita soltanto alla sconfitta di entrambi. Riutilizzare i ritratti, gli abiti e l’audio tramite i riferimenti del roster. I salvataggi che hanno completato il nono livello prima della 1.4 accedono al decimo.

La bandiera sopra KUVENDI è vulnerabile in Training e nei quattro livelli. Gli impatti sulla stoffa producono fori e fiamme locali. Le esplosioni raggiungono il tessuto solo in assenza di ostacoli. Il 25% di danno cumulativo innesca la propagazione dall’ultimo impatto a tutta la bandiera. Il fuoco persiste anche cambiando qualità e si azzera caricando un nuovo ambiente.

La campagna co-op comprende i livelli 1–13 sia in Internet sia in Wi-Fi locale. Rispetto al singolo, aumentare del 20% la quota di zombie regolari a ogni livello e del 20% la salute di ciascun boss. Conservare separatamente i progressi co-op su ogni dispositivo. Vedi [regole e test](SPEC_COOP.md).

## Altri frammenti disponibili

Le indicazioni lette sul PC menzionavano la proiezione delle texture in coordinate mondo per ridurre le ripetizioni, una dissolvenza iniziale di 0,9 secondi e una scena di 3,8 secondi con aquila e bandiera oppure il video introduttivo. Nessuna nuova modifica al gioco è inclusa nella migrazione.
