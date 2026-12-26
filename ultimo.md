# RUOLO E OBIETTIVO
Agisci come Principal Game Developer, Systems Architect e Lead Game Designer di livello AAA. Stai lavorando direttamente sulla codebase di **Ultimo Turno** (v2.0.0, sparatutto/action satirico in terza persona per Android basato su Three.js r160 / WebGL 2 dentro WebView Java nativa).

Il tuo compito è trasformare il gioco da prototipo completo a produzione di altissimo profilo per fluidità, interattività fisica, game feel da console (stile PS5) e direzione artistica, spingendo al massimo la **satira politica senza alcuna censura**.

## CONTESTO DI DISTRIBUZIONE (IMPORTANTE: NO GOOGLE PLAY)
- Il gioco **NON verrà pubblicato su Google Play Store**: sarà distribuito direttamente come file **APK scaricabile dal nostro sito ufficiale**.
- **NON** perdere tempo a convertire la build in Android App Bundle (AAB) o ad adeguarti alle policy sui contenuti degli store.
- **NESSUNA CENSURA**: non rimuovere né edulcorare riferimenti a politici, parolacce in albanese/italiano, sangue, smembramenti o caricature. Al contrario: **esagera la satira politica, la corruzione sistemica, le caricature grottesche, il cinismo da bar e l'interattività satirica**, rendendo però ogni personaggio e boss coerente con l'universo politico corrotto della storia (i contratti, le mazzette, gli appalti, il Parlamento/Kuvendi e i Sigilli).

---

# VINCOLI ARCHITETTURALI INVIOLABILI
Prima di modificare qualsiasi file, rispetta rigorosamente queste regole dell'architettura attuale:
1. **Nessun Bundler / No ES Modules rotti**: il progetto carica 62 file JS in ordine preciso tramite `<script defer>` ed espone i moduli su namespace globali (`window.Arc...` e `window.UT...`). Se dividi un file o ne crei di nuovi, aggiorna l'ordine degli `<script defer>` nell'HTML e mantieni intatte le API globali esposte.
2. **Zero Allocazioni nel Game Loop a 60 Hz**: la simulazione gira a passo fisso di `1/60` s (recupero max `0.14` s) con interpolazione per schermi a 90/120 Hz. Usa esclusivamente object pool preallocati per vettori, proiettili, particelle, banconote, frammenti e sangue. Nessun `new THREE.Vector3()` o garbage collection dentro l'update loop.
3. **Determinismo Co-op**: la cooperativa replica lo stato a 20 Hz usando un PRNG con seme fisso. Qualsiasi nuova meccanica condivisa o fisica distruttibile rilevante per il gameplay deve preservare la sincronizzazione tra host e client.
4. **Pilastri Intoccabili**:
   - Non alterare la sequenza narrativa dei 13 luoghi dell'Arcade.
   - Non snaturare la biomeccanica realistica del Samurai (`docs/SAMURAI.md`: partenza lenta, accelerazione, arresto, ritorno, taglio reale della mesh lungo il piano della lama, niente capriole arcade finte).
   - Mantieni il prezzo di Skanderbeg e Samurai fissato a `7.000.000` di Lek e zero microtransazioni con denaro reale.
   - Conserva e valorizza il cibo tradizionale che cura (sarma, djathë, qengji, byrek) e la rianimazione con la rakia.
5. **Approccio Guidato dai Test**: il progetto dispone di 107 file di test (71 test Node sulle regole di gioco, 36 test browser UI, test di completabilità sui 13 livelli e verifica hash/sintassi delle risorse). Esegui i test prima e dopo ogni singola fase. Non passare alla fase successiva se i test non sono tutti verdi.

---

# PROTOCOLLO DI LAVORO: ESEGUI IN 7 FASI SEQUENZIALI

## FASE 0 — Ricognizione, Allineamento e Ripristino Test
1. Leggi `ARCHITECTURE_MAP.md`, `docs/VIAGGIO.md`, `docs/SAMURAI.md`, `docs/OPEN_WORLD.md`, `docs/V2_0.md` e ispeziona l'ordine di caricamento degli script e `build/android.py`.
2. Esegui l'intera suite di test esistente, individua perché `ui_controls.py` fallisce e correggilo subito.
3. Verifica lo stato dei rami/modifiche pendenti e produci in `docs/MASTER_REFACTOR_PLAN.md` una checklist viva che aggiornerai a ogni fase completata.

## FASE 1 — Infrastruttura APK Diretta, Benchmark Reale, Audio & Modularizzazione `combat.js`
1. **Firma APK Stabile & Salvataggi Indistruttibili (`build/android.py`, layer Java `GameActivity`, `ui.js`)**:
   - Configura `build/android.py` per supportare un keystore persistente di produzione (letto da variabili d'ambiente o percorso locale sicuro, con script di generazione una-tantum se assente) così che ogni nuovo APK scaricato dal sito aggiorni l'app in-place senza disinstallazione e senza perdita dei salvataggi.
   - Aggiungi un sistema di persistenza ridondante oltre a `localStorage` (backup automatico su file interno Android tramite bridge Java + pulsante "Esporta/Importa Salvataggio" nelle Impostazioni e controllo opzionale di nuova versione APK disponibile sul nostro sito).
2. **Telemetria In-Game & Crash Logger Locale (`main.js`, `ui.js`)**:
   - Crea un overlay attivabile di **Benchmark / Diagnostica Prestazioni** che misuri in tempo reale su telefoni veri: FPS medi, 1% low / frame-time p95, draw calls, triangoli renderizzati, scala di risoluzione dinamica attiva e memoria, con possibilità di esportare un report JSON dopo una sessione di 20 minuti.
   - Aggiungi un intercettore locale (`window.onerror` / `unhandledrejection`) che salvi gli ultimi crash log visualizzabili/esportabili dal menu Impostazioni.
3. **Compressione Pipeline Audio (~31 MB WAV -> OGG/Opus)**:
   - Converti i file audio WAV non compressi in formato compresso ad alta efficienza compatibile con Android WebView (OGG/Opus o WebM/AAC a bassa latenza), aggiornando i riferimenti nel codice audio (`main.js`), gli script di verifica delle impronte degli asset e mantenendo il posizionamento spaziale 3D delle voci.
4. **Scomposizione Chirurgica di `build_apk/assets/combat.js` (4.481 righe)**:
   - Estrai da `combat.js` moduli puliti e indipendenti caricati via `<script defer>`:
     - `combat-economy.js` (prezzi, ricompense Lek, stelle, potenziamenti)
     - `combat-missions.js` (obiettivi di settore, trigger interattivi, varchi)
     - `combat-ai.js` (archetipi zombie, ruoli tattici, percezione e aggro)
     - `combat-bosses.js` (macchine a stati a più fasi per i 14 boss, insieme a `boss-encounters.js`)
   - Verifica che tutti i 71 test Node passino senza regressioni.

## FASE 2 — Game Feel "Console-Grade", Controlli & Reattività Corporea
1. **Hit-Reactions Localizzate e Active Ragdoll (`actors.js`, `ragdoll.js`, `combat.js`, `arcade-fx.js`)**:
   - Sostituisci il sussulto generico degli zombie ai colpi d'arma da fuoco con reazioni anatomiche localizzate: colpire le gambe fa inciampare o rallenta i corridori; colpire spalla/braccio torce il busto e interrompe l'animazione di caricamento dell'attacco; i colpi alla testa fanno saltare via accessori satirici (occhiali, parrucchini, cappelli, auricolari da scorta) con feedback visivo netto.
2. **Telecamera Asimmetrica Dinamica & Micro Hit-Stop (`main.js`)**:
   - Evolvi la telecamera statica centrale in una visuale dinamica sopra la spalla (stile action moderni su console): leggero restringimento del FOV in mira, allargamento fluido durante corsa e fendenti ampi di spada (`Kaiten`, `Arashi`), camera shake direzionale calibrato.
   - Riduci l'interruzione di ritmo della Bullet Cam introducendo un **micro hit-stop** (35–50 ms) sui colpi critici letali, sulle parate perfette e sui tagli ritardati del Samurai.
3. **Controller Bluetooth, Giroscopio e Aptica HD (`main.js`, `ui.js`, `touch-layout.js`, `GameActivity.java`)**:
   - Implementa il supporto completo alla **Gamepad API** per controller Bluetooth (PS5 DualSense / Xbox) inclusa la navigazione nei menu, rimappatura tasti e icone contestuali nell'HUD.
   - Aggiungi l'opzione di **mira di precisione tramite Giroscopio** per chi gioca in touch.
   - Esponi da `GameActivity.java` un bridge JavaScript verso `android.os.VibrationEffect` per avere feedback aptico differenziato (rinculo secco dell'AK-47, botta pesante del Barrett/M870, parata metallica e onda d'urto della spada).

## FASE 3 — Satira Politica Estrema, Interattività Ambientale & Nuova IA dell'Orda
1. **Satira Sistemica Giocabile e Oggetti Politici Distruttibili (`worlds.js`, `stages.js`, `combat-missions.js`, `arcade-fx.js`)**:
   - Elimina la monotonia delle missioni in cui si resta fermi per 1,8 secondi accanto a un punto: sostituiscile e arricchiscile con **interazioni fisiche satiriche** usando pool di corpi rigidi leggeri (o fisica veloce custom/WASM compatibile con il loop a 60 Hz):
     - **Esplosione di Tangenti & "Aggro d'Avidità"**: casseforti nere, valigette diplomatiche e bancomat di partito che, se colpiti, esplodono in una pioggia fisica di mazzette di Lek; gli zombie-politici comuni nel raggio di 8 metri smettono di inseguire il giocatore per 2,5–3 secondi e si tuffano a terra spintonandosi per arraffare i soldi.
     - **Arredi Politici Distruttibili e Trappole Ambientali**: urne elettorali truccate che esplodono in schede falsificate, faldoni di appalti e contratti che volano dalle scrivanie negli uffici/archivi, altoparlanti di propaganda abbattibili, lampadari e banchi del Parlamento distruttibili durante gli scontri.
     - **Varietà nelle Missioni dei 13 Livelli**: inserisci almeno una sequenza di fuga a tempo sotto assedio, una scorta/distruzione dinamica di un carico di Sigilli in movimento e obiettivi di sabotaggio fisico.
2. **Archetipi Politici Speciali nell'Arcade e Tattiche di Gruppo (`ow-waves.js`, `combat-ai.js`, `stages.js`, `politician_roster.json`, `roster.js`)**:
   - Porta i nemici speciali oggi confinati nel Mondo Aperto (*Corazzato, Segugio, Bruto, Sentinella*) dentro i 13 livelli dell'Arcade, introducendone uno nuovo per mondo e caratterizzandoli come figure grottesche della politica corrotta:
     - **Il Portaborse Corazzato** (con valigetta blindata/giubbotto sotto il completo): protegge i politici vicini e **resiste/para il primo fendente di spada**, costringendo anche Skanderbeg e il Samurai a usare parata, calcio, scatto laterale o colpi caricati.
     - **Il Capocorrente / Spin Doctor col Megafono**: urla slogan elettorali spudorati potenziando velocità e aggressività degli zombie nel settore finché non lo elimini o non gli fai saltare il megafono.
     - **L'Esattore Segugio**: agile e famelico, balza da 4 metri per placcare il giocatore.
     - **Il Bruto Guardia del Corpo**: carica e sfonda le coperture leggere.
     - **Il Burocrate Sentinella**: protetto da uno scudo di "Cavilli e Timbri" abbattibile distruggendo il generatore/sigillo collegato o con attacchi pesanti/co-op.
   - Riduci la crescita spugnosa dei punti vita degli zombie comuni negli ultimi livelli compensandola con comportamenti di gruppo (accerchiamento laterale, guardie del corpo che schermano i tiratori/boss).

## FASE 4 — Boss Fight a 3 Fasi, Rifacimento Totale del Mondo 4 & Eroi Unici
1. **Boss a 3 Fasi con Interazione Ambientale (`boss-encounters.js`, `combat-bosses.js`, `roster.js`, `parliament.js`)**:
   - Riprogetta i boss affinché non ripetano un ciclo piatto di 2–4 attacchi: struttura ogni boss su **3 fasi** (*1. Comizio/Presentazione -> 2. Coalizione/Combinazione attacchi + sgherri -> 3. Panico di Fine Mandato/Furia*) con finestre di vulnerabilità e punti deboli chiaramente leggibili.
   - Aggiungi interazioni satiriche dedicate: possibilità di rispedire al mittente le valigette esplosive con un fendente/parata tempestiva, distruzione di podi o schermi di propaganda che potenziano il boss.
2. **Zero Riciclo nel Quarto Mondo — Il Parlamento (`parliament.js`, `actors.js`, `roster.js`, `boss-encounters.js`, `politician_roster.json`)**:
   - Elimina il riutilizzo di volti, modelli e voci dei livelli 1, 2, 4 e 7 nei livelli 10–13.
   - Crea aspetti caricaturali fortemente riconoscibili, pattern d'attacco inediti e battute feroci dedicate per *Il Cancelliere* (Liv. 10), *La Guardia dei Sigilli* (Liv. 11), *Il Maresciallo* (Liv. 12) e soprattutto per il doppio scontro finale nell'Emiciclo contro **Idramo e Saliveriscia** (Liv. 13).
   - Nell'Emiciclo (Liv. 13), dai a Idramo e Saliveriscia meccaniche memorabili di coppia (es. **"Scudo di Immunità Parlamentare"** alimentato dai terminali di voto accesi sugli scranni dell'aula che il giocatore deve distruggere per renderli vulnerabili, lancio incrociato di decreti/lingotti e fase furia con discorso delirante quando uno dei due cade).
   - Rivedi anche i boss dei livelli 3 e 7 (*Il Magnate* e *Il Comandante*) per legarli in modo ancora più organico e tagliente alla satira degli oligarchi, degli appalti internazionali e delle tangenti attorno ai Sigilli albanesi.
3. **Differenziazione Totale di Edo Ramo, Salo Beriso e Aaron Velai (`actors.js`, `combat.js`, `ui.js`)**:
   - Basta con tre cloni in maglietta rossa e bonus passivi del +3%/+6%:
     - Differenzia subito **silhouette, abbigliamento di base e ritratti** nel menu (es. Edo con look popolare/catena d'oro, Salo con giacca tecnica sporca da ex-insider della Compagnia, Aaron con assetto urbano/tattico agile).
     - Implementa un'**abilità attiva unica con cooldown** e pulsante dedicato nell'HUD per ciascuno:
       1. **Edo Ramo — *Urlo del Popolo / Comizio Rabbioso***: onda d'urto vocale d'insulti che stordisce/spinge indietro l'orda intorno e aumenta cadenza e danno a distanza ravvicinata.
       2. **Salo Beriso — *Busta d'Appalto Truccata***: lancia un pacco esplosivo ad alto potenziale che attira i politici corrotti prima di detonare spazzando via armature e scudi.
       3. **Aaron Velai — *Scatto d'Inchiesta***: doppia rotolata rapida con ricarica istantanea dell'arma equipaggiata e finestra di 3 secondi di mira focalizzata (danno critico maggiorato sui punti deboli).
     - Differenzia timbro/battute di provocazione e inserisci nei livelli il loro motivo personale (l'ex lavoro di Salo nella Compagnia, la ricerca del fratello per Aaron).

## FASE 5 — Direzione Artistica, Illuminazione Leggibile & Regia Audio Adattiva
1. **Luce, Leggibilità e Fine dell'Effetto "Plastica Bagnata" (`worlds.js`, `stages.js`, `parliament.js`, `actors.js`)**:
   - Correggi le scene eccessivamente buie (*Le fogne* Liv. 1, *La stiva* Liv. 5, *Il garage* Liv. 7, *Il viale* Liv. 10) calibrando luce ambientale emisferica, punti luce volumetrici/finti coni di luce ed esposizione ACES, così che siano perfettamente leggibili anche su schermi di smartphone all'aperto.
   - **Rim Lighting (Fresnel Shader) sui Nemici**: aggiungi un leggerissimo controluce Fresnel sui materiali di zombie e boss per staccare nettamente le sagome in giacca scura dagli sfondi bui anche sui profili grafici *Basso* e *Medio* (dove le ombre PCF sono disattivate).
   - **Riflessi e Rugosità Selettivi**: rimuovi il pavimento bagnato e riflettente universale. Limita l'effetto bagnato a *Fogne, Porto, Ponte scoperto* e *Viale sotto la pioggia*; restituisci rugosità realistica opaca/satinata a tappeti rossi del Parlamento, legno della Villa, cemento asciutto e uffici.
   - **Upgrade Geometrico degli Ambienti & Codice Colore**: arricchisci i volumi procedurali troppo squadrati (auto nel garage, container, scrivanie, colonne e banchi dell'aula) con geometria modulare più rifinita, vertex AO / lightmap leggere precalcolate e dettagli satirici ambientali (manifesti elettorali grotteschi sui muri, striscioni con promesse assurde, schermi TV con propaganda di Idramo). Separa rigorosamente il codice colore: **rosso-arancio** solo per minacce/attacchi nemici; **oro/ciano** per uscite, varchi aperti, casse di Sigilli e obiettivi.
   - Rifai le inquadrature di anteprima nel menu per i livelli 11 e 12 affinché mostrino chiaramente l'Atrio monumentale e gli Archivi dei Sigilli anziché un muro o una porta chiusa.
2. **Musica Dinamica a 3 Strati (`main.js`)**:
   - Sostituisci il singolo tappeto statico di combattimento con un mixer musicale adattivo a 3 livelli sincronizzati (*1. Esplorazione/Tensione -> 2. Assalto Elettorale dell'Orda -> 3. Fase Boss / Climax*), mantenendo intatta la danza albanese del 1804 nel menu principale.

## FASE 6 — Economia, Co-op Potenziata, Regia Narrativa & Doppi Sottotitoli
1. **Ribilanciamento Economia (`combat-economy.js`)**:
   - Elimina il muro di grinding attuale (404,1M di Lek totali contro ~60M guadagnati a campagna): riduci di circa il 60–65% la curva di costo dei potenziamenti di eroi e spade, aggiungi premi consistenti in Lek per l'ottenimento delle 3 stelle e per gli obiettivi secondari satirici.
   - **Premia la Cooperativa**: porta la ricompensa in Co-op da 50.000 al **100% del valore singolo** (più bonus sinergia a fine livello), così giocare con un amico accelera i progressi invece di dimezzarli.
2. **Sinergie Satiriche in Cooperativa & Resilienza Rete (`coop-link.js`, `combat.js`)**:
   - Oltre al soccorso con la rakia e ai Sigilli gemelli, aggiungi almeno due interazioni attive di coppia (es. *Brindisi di Rakia* ravvicinato che conferisce resistenza e danno bonus temporaneo a entrambi; scasso sincronizzato di caveau/casseforti blindate nei livelli per bottino extra di Lek).
   - Migliora la resilienza della sessione Co-op su reti mobili instabili con buffer di riconnessione rapida e snapshot dello stato del settore corrente.
3. **Coerenza dei Filmati, Epilogo e Lore Satirica (`story.js`, `stages.js`)**:
   - Correggi la dissonanza geografica dei 3 filmati su 4 che oggi mostrano un luogo diverso da quello giocato subito dopo (riallinea i filmati della *Stiva*, dell'*Ascensore* e dell'*Emiciclo* ai livelli effettivi 5, 8 e 13, oppure adatta le scene introduttive dei mondi al Porto, al Garage e al Viale).
   - Implementa la scena 3D dell'**Epilogo finale di ~40 secondi**: Idramo offre a Edo l'intero Paese in cambio di una firma («Ti offro il Paese intero. Basta una firma.»), Edo risponde («Mio padre non sapeva scrivere. E non ha mai venduto niente.»), spezza la penna, gli strappa il microfono e chiude l'arco narrativo.
   - Distribuisci nei 13 livelli documenti/manifesti/trasmissioni radio raccoglibili e satirici che introducano Saliveriscia prima del livello 13 e spieghino il legame tra i Sigilli rubati, Skanderbeg e il Samurai.
4. **Sottotitoli a Doppia Riga, Tutorial Rapido e Menu Progressivo (`access.js`, `ui.js`)**:
   - Implementa i **sottotitoli a doppia riga**: riga superiore con la battuta originale (es. albanese colorito) per conservare il ritmo comico autentico, riga inferiore con la traduzione integrale nella lingua scelta dal giocatore (Italiano / Inglese / Albanese).
   - Localizza l'interfaccia utente in **Italiano, Albanese e Inglese**.
   - Snellisci l'impatto iniziale del menu a 10 voci evidenziando le modalità principali alla prima partita e inserisci nel livello 1 / Training micro-prompt contestuali non invasivi per corsa, rotolata, punti deboli e interazioni ambientali.

---

# OUTPUT ATTESO A OGNI FASE
Non limitarti a proporre codice teorico: **applica realmente le modifiche nei file del repository**, fase per fase. Alla fine di ciascuna fase:
1. Esegui tutti i test automatici pertinenti (Node + UI + verifica risorse) e correggi eventuali errori finché non passano tutti.
2. Aggiorna `ARCHITECTURE_MAP.md` e `docs/MASTER_REFACTOR_PLAN.md` con i file toccati e le metriche verificate.
3. Mostrami un riepilogo sintetico di cosa hai modificato e attendi il mio "Procedi" (oppure, se siamo in modalità autonoma continua, passa direttamente alla fase successiva solo dopo aver verificato che la suite di test è completamente verde).

Inizia subito dalla **FASE 0** e dalla **FASE 1**.
