# Ultimo Turno

Gioco Android in WebView con Three.js. La base di lavoro è **2.0.0** (codice 19). Le varianti standard, Test e Cloud restano offline. Le [varianti Online e Co-op](build/COOP.md) includono la campagna per due giocatori. La [mappa delle risorse](ARCHITECTURE_MAP.md) elenca moduli e contenuti locali.

## Prologhi di campagna

Prima dei livelli 1, 4, 7 e 10 il gioco presenta una breve scena 3D. A Casa Edo Ramo vede Idramo in diretta dal Parlamento. Sulla Nave, in Compagnia e in Parlamento entra in scena l’eroe selezionato. La scelta del personaggio per la partita resta invariata.

**Salta** o il tasto Indietro portano al livello. In co-op ciascuno può saltare la propria scena e la partita comincia quando entrambi sono pronti. **Riprova** riparte direttamente dal gioco. Per rivedere il prologo basta scegliere di nuovo il primo livello del mondo. Il Training resta immediato.

Dopo la vittoria al livello 13 parte l’Epilogo. Il gioco è in italiano, albanese e inglese: vedi [ECONOMIA_E_STORIA.md](docs/ECONOMIA_E_STORIA.md).

Le tredici battute locali in `build_apk/assets/audio-story/` seguono il volume Voci. In Impostazioni si possono attivare i sottotitoli di entrambi gli interlocutori. Se le voci sono mute o una battuta non è disponibile il gioco ne mostra il testo. L’MP3 originale resta privato, fuori dal repository. Lo script facoltativo `tools/prepare_story_audio.py` serve solo per ripetere il montaggio a partire dall’originale.

## Menu e comandi

**Inizia la campagna** apre il primo livello. **Continua** parte dall’inizio del livello più alto raggiunto in singolo. Per rigiocare un’altra tappa, apri **Scegli livello**. Ogni mondo ha un’anteprima e le sue tappe. La co-op ha un salvataggio distinto.

Spingi il joystick fino al bordo per correre. La barra sopra il joystick misura sei secondi di corsa. Quando è esaurita, rallenta o lascia il joystick e recupera almeno un quarto prima di scattare di nuovo. La capriola conserva il proprio comando. Puoi giocare anche con un controller Bluetooth, DualSense o Xbox, e correggere la mira con il giroscopio: tasti e regolazioni sono in **Impostazioni → Vibrazione, giroscopio e controller** e in [Colpi, telecamera e comandi](docs/SENSAZIONE.md). In pausa, l’uscita e **Riprendi** restano in basso mentre scorre il contenuto.

Nell’Arcade casseforti, valigette e bancomat esplodono in mazzette che distraggono gli zombie, i lampadari cadono e cinque figure del potere guidano l’orda: regole in [Satira giocabile](docs/SATIRA.md).

In **Personaggio** puoi vedere gli eroi prima dello sblocco. Con qualità bassa viene mostrato un ritratto statico. In armeria puoi confrontare le opzioni e leggere quanti Lek mancano. In **Impostazioni** puoi personalizzare i comandi e regolare separatamente musica, voci, effetti e ambiente. Puoi anche regolare le scosse, disattivare la Bullet Cam in singolo e usare sottotitoli e indicazioni direzionali.

In co-op copia il codice stanza o usa il pannello di condivisione Android. La schermata di caricamento mostra lo stato dei due telefoni. Se il compagno cade, segui la freccia, controlla il piano e avvicinati senza ostacoli finché la barra **offrendo RAKI** è piena.

## Suono e movimento

Il menu usa una valle popolare originale per çifteli, sharki, lodra, def e fyell. La musica entra con la bandiera e sfuma quando la partita inizia. Le rotture e il fuoco si sentono dalla posizione di ciascun giocatore. La [scheda audio](docs/AUDIO.md) contiene fonte, tempi e verifiche.

## Skanderbeg

I quattro fendenti collegano appoggio del piede, rotazione del bacino e delle spalle e recupero. Una scia breve segue la lama, azzurra in condizioni normali e ambrata durante il bonus. Simulazione e animazione usano lo stesso arco. La durata resta di 0,82 secondi per colpo.

Apri **Personaggio → Skanderbeg** e conferma la spesa di **7.000.000 Lek**. Il gioco scala il costo una volta e conserva lo sblocco sul dispositivo. Puoi usarlo in Training, in Arcade e in co-op. Per la co-op scegli il personaggio prima di entrare nella stanza e installa la stessa versione su entrambi i telefoni. Quattro archi al mirino indicano il colpo successivo. Nelle impostazioni puoi attivare un breve impulso quando l’onda è pronta.

Tocca **Attacca** per un fendente o tieni premuto per ripetere il ciclo. Il primo colpo scende a sinistra, il secondo a destra, il terzo attraversa il centro da sinistra a destra. Quando il pulsante indica **ONDA · 15 m**, il quarto fendente scende in diagonale e lancia un’onda d’urto nella direzione dello sguardo. Poi la sequenza riparte dal primo.

L’onda attraversa più avversari e rompe vetri e arredi distruttibili. Le pareti e le porte chiuse la fermano. Zombie comuni ed Élite cadono con un solo colpo. I primi tre fendenti infliggono ai boss 122 danni ciascuno, il quarto 366 in totale anche se colpiscono sia la lama sia l’onda. Baal mantiene la transizione a metà vita.

Ogni 60 secondi la spada si infiamma per 15 secondi al posto del lanciagranate. Anche l’onda lanciata durante il bonus incendia i nemici. Gli altri personaggi conservano la propria dotazione.

## Samurai

Secondo eroe di sola spada, **7.000.000 Lek** in **Personaggio → Samurai**. Attacca quattro volte per fendente, taglio in giravolta, affondo che trapassa e salto con fendente dal cielo. Tieni premuto **Attacca** per l’estrazione fulminea. I tre potenziamenti aggiungono la seconda katana con **INFILZA**, attacchi più rapidi del 26% con salto mortale e sedici tagli, e la **TEMPESTA** di 8 secondi. Mosse, tempi e fonti in [docs/SAMURAI.md](docs/SAMURAI.md).

## Mondo aperto

Dalla home **Mondo aperto** apre una città di 400 m di diametro divisa in otto quartieri. Si sopravvive a sei ondate di zombie sempre più numerose e varie, con una breve pausa tra un’ondata e l’altra. La minimappa ruota con lo sguardo e mostra compagno, nemici e obiettivi. In basso compare la direzione dello zombie più vicino quando ne restano pochi.

La missione **Sigilli gemelli** chiede di attivare due sigilli distanti. In co-op ciascuno tiene il proprio, in singolo vanno attivati in sequenza. Completata la missione parte il **Potere Gemello** per 40 secondi. Il record personale (ondata, eliminazioni e tempo) resta sul dispositivo.

In **Co-op** la scheda **Mondo aperto** affianca **Campagna**. Se la rete cade, una schermata sospende la partita per entrambi e mostra i secondi di attesa. Al ritorno del compagno la partita riprende. Con Skanderbeg compaiono anche **Parata** e **Scatto**, e tenendo premuto **Attacca** si carica lo Iaido.

## Novità 2.0

- **Potenziamenti** (home o Personaggio): con i Lek guadagnati in partita Edo, Salo e Aaron alzano **Danno**, **Vita** e **Velocità** su 5 livelli ciascuno. Skanderbeg ha tre potenziamenti in sequenza: **Arte ninja** (Calcio volante con Scatto + Attacca, Affondo multiplo con Parata + Attacca, Ventaglio di lame con **LAME** o E), **Doppia lama** (seconda spada, combo più rapide) e **Furia dell'Aquila** (pulsante **FURIA** o G a indicatore pieno: 8 s di fendenti continui entro 3,5 m, poi 12 s di recupero). Disponibili solo dal menu; in co-op valgono dalla partita successiva.
- **Guardaroba** (home o Personaggio): maglia, pantaloni, copricapo, accessorio e stampa per gli umani; armatura, mantello, elmo e tunica per Skanderbeg. L'anteprima 3D mostra il capo provato, **Compra · N Lek** e **Indossa** lo applicano. Il compagno vede il tuo aspetto.
- **Mondo aperto distruttibile**: arredo, alberi, lampioni ed edifici si rompono e crollano; metà delle case ha la porta aperta e un power-up sul piedistallo (proiettili esplosivi, super velocità, danno doppio, scudo, munizioni infinite, colpi congelanti, calamita Lek, cura, invincibilità, lama ardente). I chip sotto la barra della vita mostrano icona e secondi; la minimappa segna porte e power-up entro 80 m.
- **Co-op**: l'hello porta potenziamenti e aspetto (validati), la doppia lama, la Furia, il Ventaglio, i crolli e i power-up sono replicati sui due telefoni; ogni telefono accredita i propri Lek a fine partita («+N Lek guadagnati in co-op»). Una 1.9 riceve «Versioni incompatibili. Aggiornate il gioco su entrambi i telefoni.».

## Riprendere il lavoro da telefono

Apri il progetto in una sessione cloud collegata al repository. Indica il ramo e la modifica desiderata. Le [regole operative](AGENTS.md), la [mappa dei moduli](ARCHITECTURE_MAP.md) e le [specifiche recuperate](SPEC_MASTER.md) raccolgono il contesto di sviluppo.

Per ottenere un APK su richiesta usa **Actions → APK Android Cloud → Run workflow** e segui la [guida per Android](build/COMPILAZIONE.md). L'app Cloud è separata dalle installazioni precedenti. In assenza di una chiave dedicata stabile, le build Cloud successive richiedono reinstallazione e perdono i salvataggi Cloud. Le chiavi del PC restano esterne.

## Giocare da due reti diverse

Installa la stessa versione **Online** sui due telefoni. Il relay è già configurato. Apri **Co-op → Internet**, scegli il livello e crea una stanza. L’altra persona sceglie **Entra con codice** e inserisce le otto cifre. Con **Wi-Fi locale** serve anche l’IP mostrato da chi ospita. Per configurare un altro server vedi la [guida Android](build/COOP.md).

## Come orientarsi

| Percorso | Contenuto |
| --- | --- |
| [build_apk/assets](build_apk/assets) | Gioco completo, modelli, texture, voci, musica, licenze e crediti |
| [native](native) | Manifest Android, Activity, origine locale della WebView e risorse XML |
| [tools](tools) | Generazione, inventario e controlli offline |
| [politician_roster.json](politician_roster.json) | Dati originali di protagonisti, nemici e boss |
| [ASSET_MANIFEST.json](ASSET_MANIFEST.json) | Dimensioni e impronte delle 151 risorse incluse nel controllo |
| [tests](tests) | Controlli di gioco e test storici della 1.3.0 |
| [SPEC_COOP.md](SPEC_COOP.md) | Campagna a due, progressione, bilanciamento e protocollo |
| [relay](relay/README.md) | Servizio per le stanze Internet e test di connessione |
| [docs](docs) | Mappa storica, provenienza e controlli della migrazione |

## Controlli rapidi

Servono Python 3.11 o successivo, Node.js 20 o successivo e JDK 17 o 21. Esegui i comandi dalla radice.

```sh
python3 tools/check_project.py
node tests/worlds.cjs
node tests/enemy_voices.cjs
node tests/ambushes.cjs
node tests/body_impacts.cjs
node tests/impact_mist.cjs
node tests/interlude_settings.cjs
node tests/game_presets.cjs
node tests/quality_worlds.cjs
node tests/graphics.cjs
node tests/camera_near_wall.cjs
node tests/camera_stairs.cjs
node tests/garden.cjs
node tests/parliament_street.cjs
node tests/hero_bonuses.cjs
node tests/hero_detail.cjs
node tests/skanderbeg_actor.cjs
node tests/samurai.cjs
node tests/sword_combat.cjs --baal
node tests/sword_fx.cjs
node tests/sword_gravity.cjs
node tests/sword_wave_fx.cjs
node tests/coop_sword.cjs
node tests/splatter.cjs
node tests/destruction.cjs
node tests/fragments.cjs
node tests/parliament.cjs
node tests/parliament_flag.cjs
node tests/parliament_bosses.cjs --maps
node tests/coop_ui.cjs
node tests/coop_voice_cleanup.cjs
node tests/coop_wakeup.cjs
node tests/coop_combat.cjs
node tests/coop_levels.cjs --solo
node tests/coop_replica.cjs
node tests/coop_link.cjs --game
node tests/coop_link.cjs --game --lan
node tests/openworld.cjs
node tests/open_waves.cjs
node tests/sword_moves.cjs
node tests/coop_open.cjs
python3 tests/java/check_coop.py
```

Per aggiornare la mappa o verificare texture e audio nel dettaglio, usa un ambiente Python con le dipendenze aggiuntive.

```sh
python3 -m pip install -r requirements-assets.txt
python3 tools/generate_missing_assets.py --check-only
python3 tools/inventory_assets.py
```

Per una prova web su una macchina di sviluppo, esegui `python3 -m http.server 8000 --bind 127.0.0.1 --directory build_apk/assets` e apri il server sulla porta 8000. L'integrazione con Android richiede una prova nell'app.

Le otto registrazioni del protagonista sono in `build_apk/assets/audio-player/`. Il gioco le riproduce in ordine ogni tre eliminazioni e mantiene il turno tra i livelli. Dopo l’ottava torna alla prima. Il pacchetto di test Python per browser richiede Playwright e Chromium.

## Voci dei nemici

I cinque file `audio-zombie/zombie_1.ogg` … `zombie_5.ogg` corrispondono in ordine a z1–z5. Z6, z7 e z8 comuni restano muti. I richiami ambientali sono indipendenti. Al massimo due zombie parlano insieme. Un nemico entro 5 m può prendere il posto di uno oltre i 12 m con una breve dissolvenza.

I boss dei livelli 3, 6 e 9 usano rispettivamente `audio-boss/world_1.ogg`, `world_2.ogg` e `world_3.ogg` all’atterraggio. Baal mantiene la voce del livello 6. Gli altri sei boss conservano i dialoghi precedenti.

`voice-space.js` aggiorna volume, direzione stereo e filtro in base alla posizione della testa rispetto al giocatore. Le registrazioni contengono già l’equalizzazione e la distorsione. Il gioco aggiunge il riverbero stereo dei boss in funzione della distanza. Il manifesto protegge 39 file di dialoghi, incluse le vecchie battute. La sintesi lascia inalterate le registrazioni anche con `--force`.

## Mutazioni e agguati

Solo nei livelli 2 e 3 di ciascun mondo, ogni decimo zombie programmato entra con il suo aspetto normale. Il gioco cerca un punto visibile e raggiungibile, poi usa un ingresso ordinario se manca lo spazio. Lo zombie si contrae, il braccio destro si gonfia, spuntano spine e artigli. Durante la trasformazione di 1,35 s resta fermo e può morire. Se sopravvive, conserva i danni subiti, raggiunge 2,8 volte la salute massima e infligge il 30% di danni in più.

All’avvio il gioco distribuisce otto corpi fra i settori. Possono essere a terra o appesi alle pareti. A ogni partita estrae a sorte metà dei corpi di ciascun settore. Entro 3,4 m sullo stesso piano, senza muri in mezzo, questi nemici si rialzano in 0,45 s da terra o si staccano in 0,36 s dalla parete. Un colpo diretto può anticipare il risveglio. Uno stridio metallico e un colpo sordo accompagnano il balzo. Il crepitio della mutazione segue la crescita del braccio. Entrambi gli effetti usano la posizione stereo e la distanza.

In singolo gli agguati assegnano punti e bottino. Restano esclusi dal conteggio delle eliminazioni, dalle soglie delle ondate, dagli sblocchi, dalle battute del protagonista e dalla Bullet Cam. Un nemico risvegliato ancora vivo lascia proseguire il livello. Per ripetere una disposizione nei test, passare un intero come `ambushSeed` ad `ArcCombat.create`.

## Grafica e passaggio di livello

In **Impostazioni → Qualità grafica**, dal menu o dalla pausa, **Automatica** indica il profilo scelto all’avvio. Il gioco valuta le capacità WebGL e, se disponibili, il numero di core e la memoria. Durante l’introduzione misura fino a dieci fotogrammi della scena già caricata, senza iniziare la partita. Se le risorse sono molto limitate parte subito in Bassa. La prova resta sul dispositivo.

| Profilo | Scena 3D |
| --- | --- |
| Bassa | Materiali semplificati, texture a colori, torcia, due luci vicine e fino a 850 mila pixel |
| Media | Materiali dettagliati, tre luci vicine, più vegetazione ed effetti, fino a 1,35 milioni di pixel |
| Alta | Dettaglio completo, ombre dinamiche dove previste, riflessi sul pavimento e bagliore |

Tutti i profili adattano la risoluzione della scena ai tempi dei fotogrammi. Testi e controlli mantengono la risoluzione dello schermo. Una scelta manuale resta in `turno.settings` finché si seleziona di nuovo Automatica. Aggiornando dalla versione precedente, Bassa resta attiva. La vecchia impostazione Alta era anche il valore predefinito e passa ad Automatica.

**Fluidità** sceglie tra 60 fotogrammi, che scalda e consuma meno, e **Massima**, che segue lo schermo. Regole di luce, calore e musica in [docs/LUCE_E_MUSICA.md](docs/LUCE_E_MUSICA.md).

Per confrontare i profili sullo stesso telefono ripetere lo stesso tratto della Villa, poi una scena affollata sulla Nave. Registrare fotogrammi e tempi per almeno un minuto per profilo dopo il caricamento. `ArcGame.getSnapshot()` espone `qualityMode`, `autoQuality`, `quality`, `renderPixels`, `frames` e `scale`. Il conteggio delle chiamate di rendering nel test Node non misura gli FPS del dispositivo.

Vicino a pareti e pilastri la telecamera si avvicina al personaggio e sale per mantenere la visuale. Il controllo dello spazio tiene conto delle proporzioni dello schermo. Appena torna spazio, l’inquadratura si allarga gradualmente.

La Villa ha alberi ramificati, siepi irregolari e ciuffi d’erba sui prati. Al Parlamento la strada mostra asfalto usurato, macchie e segnaletica consumata. La foschia attenua i palazzi lontani senza coprire la zona di gioco.

Ogni impatto su uno zombie solleva una nube e proietta gocce che seguono la gravità. L’angolo d’urto modifica la forma delle macchie su pareti, vetri, pavimenti e arredi. Le gocce possono rimbalzare o lasciare colature. Il nome e la barra della vita seguono la testa del boss. Se manca spazio o un muro lo nasconde, il cartello torna in alto. Dopo una vittoria nei livelli 1–12, **Livello successivo** mostra una sola scritta rossa su nero, **BRAVO SHQIPE**. La cornice rossa e le bande della Bullet Cam occupano lo schermo fino ai bordi. I margini di sicurezza valgono per pulsanti e indicatori.

## Campagna e Parlamento

Edo Ramo parte con i valori base. Rispetto a Edo, Salo Beriso ha il 3% in più di velocità e danno e Aaron Velai il 6%. I bonus valgono per camminata, corsa e danni. La capriola ha la stessa durata e distanza per tutti. Le statistiche sono visibili nella scelta del personaggio.

I tre modelli hanno spalle e braccia più definite, pieghe sul denim e scarpe con suola e lacci. Edo porta un taglio corto sfumato, Salo ha capelli brizzolati e Aaron ha un codino con inerzia. L’apertura e la forma della bocca seguono le otto voci registrate. In co-op ogni giocatore parla dopo tre eliminazioni personali valide.

I vasi si rompono in frammenti curvi, i tavoli in sezioni del piano, gambe e schegge. I vetri reagiscono agli impatti e alle esplosioni. I pezzi rimbalzano e restano a terra finché il gioco riutilizza i posti più vecchi per mantenere un limite di memoria. Il profilo Bassa riduce i frammenti.

Il quarto mondo estende la campagna a 13 livelli. Una partita salvata con il nono livello già completato accede direttamente al decimo nella stessa installazione.

| Livello | Aree aperte | Quota in singolo prima dello scontro |
| --- | --- | --- |
| 10 | Emiciclo con tribuna, 70 seggi e sei gradoni | 65 |
| 11 | Anche corridoi e sei sale laterali | 70 |
| 12 | Anche strada esterna e ingressi a quote diverse | 75 |
| 13 | Tutto il Parlamento e la strada | 80 |

Nell’Emiciclo, anche in Training, la bandiera sopra KUVENDI si fora nei punti colpiti. Sul bordo bruciato di ogni foro si alza una fiamma. Al 25% di danno il fuoco si estende a tutta la stoffa e dura fino al cambio della scena. Le esplosioni tengono conto di distanza e ostacoli. Il menu e le bandiere sulla facciata restano invariati.

Nella finale compaiono insieme Idramo e Saliveriscia. Ognuno ha una barra vita. Per completare la campagna bisogna sconfiggerli entrambi e raggiungere l’uscita.

La [campagna co-op](SPEC_COOP.md) attraversa tutti e quattro i mondi con il 20% di zombie regolari in più e il 20% di salute in più per ogni boss. I progressi si salvano su entrambi i telefoni. Il livello 13 richiede 96 eliminazioni, la sconfitta di entrambi i boss e l’arrivo di entrambi i giocatori all’uscita.

In co-op, chi soccorre il compagno vede la barra verde **offrendo RAKI**. Restare entro due metri sullo stesso piano, senza ostacoli, per due secondi. Se il soccorso si interrompe la barra scompare e riparte da zero al prossimo avvicinamento.

Il partecipante può premere **Pausa → Lascia la stanza** anche se l’altro telefono non risponde. **Riprendi** si attiva quando il telefono che ospita conferma la pausa. Dopo una sconfitta entrambi possono selezionare **Riprova**. Se il compagno esce, il risultato ricevuto resta visibile e si può tornare alla co-op o al menu principale.
