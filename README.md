# Ultimo Turno

Gioco Android in WebView con Three.js. La base di lavoro è **V4 Gameplay 1.3.1** (codice 6). La copia pubblica include 317 file di gioco, fra cui 192 WebP, 82 WAV e il video di apertura. Gli stessi contenuti sono usati dalle varianti standard e Test.

## Riprendere il lavoro da telefono

Apri il progetto in una sessione cloud collegata al repository. Indica il ramo e la modifica desiderata. Le [regole operative](AGENTS.md), la [mappa dei moduli](ARCHITECTURE_MAP.md) e le [specifiche recuperate](SPEC_MASTER.md) raccolgono il contesto di sviluppo.

Per ottenere un APK su richiesta usa **Actions → APK Android Cloud → Run workflow** e segui la [guida per Android](build/COMPILAZIONE.md). L'app Cloud è separata dalle installazioni precedenti. In assenza di una chiave dedicata stabile, le build Cloud successive richiedono reinstallazione e perdono i salvataggi Cloud. Le chiavi del PC restano esterne.

## Come orientarsi

| Percorso | Contenuto |
| --- | --- |
| [build_apk/assets](build_apk/assets) | Gioco completo, modelli, texture, voci, musica, licenze e crediti |
| [native](native) | Manifest Android, Activity, origine locale della WebView e risorse XML |
| [tools](tools) | Generazione, inventario e controlli offline |
| [politician_roster.json](politician_roster.json) | Dati originali di protagonisti, nemici e boss |
| [ASSET_MANIFEST.json](ASSET_MANIFEST.json) | Dimensioni e impronte delle 151 risorse incluse nel controllo |
| [tests](tests) | Controlli di gioco e test storici della 1.3.0 |
| [SPEC_COOP.md](SPEC_COOP.md) | Proposta per la prima prova in due giocatori nella villa |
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

I cinque file `audio-zombie/zombie_1.wav` … `zombie_5.wav` corrispondono in ordine a z1–z5. Z6, z7 e z8 comuni restano muti. I richiami ambientali sono indipendenti. Al massimo due zombie parlano insieme. Un nemico entro 5 m può prendere il posto di uno oltre i 12 m con una breve dissolvenza.

I boss dei livelli 3, 6 e 9 usano rispettivamente `audio-boss/world_1.wav`, `world_2.wav` e `world_3.wav` all’atterraggio. Baal mantiene la voce del livello 6. Gli altri sei boss conservano i dialoghi precedenti.

`voice-space.js` aggiorna volume, direzione stereo e filtro in base alla posizione della testa rispetto al giocatore. I WAV contengono già l’equalizzazione e la distorsione. Il gioco aggiunge il riverbero stereo dei boss in funzione della distanza. Il manifesto protegge 39 WAV di dialoghi, incluse le vecchie battute. La sintesi lascia inalterate le registrazioni anche con `--force`.

## Mutazioni e agguati

Ogni decimo zombie programmato nel livello entra con il suo aspetto normale. Il gioco cerca un punto visibile e raggiungibile, poi usa un ingresso ordinario se manca lo spazio. Lo zombie si contrae, il braccio destro si gonfia, spuntano spine e artigli. Durante la trasformazione di 1,35 s resta fermo e può morire. Se sopravvive, conserva i danni subiti, raggiunge 2,8 volte la salute massima e infligge il 30% di danni in più.

All’avvio il gioco distribuisce otto corpi fra i settori. Possono essere a terra o appesi alle pareti. A ogni partita estrae a sorte metà dei corpi di ciascun settore. Entro 3,4 m sullo stesso piano, senza muri in mezzo, questi nemici si rialzano in 0,45 s da terra o si staccano in 0,36 s dalla parete. Un colpo diretto può anticipare il risveglio. Uno stridio metallico e un colpo sordo accompagnano il balzo. Il crepitio della mutazione segue la crescita del braccio. Entrambi gli effetti usano la posizione stereo e la distanza.

Gli agguati assegnano punti e bottino. Restano esclusi dal conteggio delle eliminazioni, dalle soglie delle ondate, dagli sblocchi, dalle battute del protagonista e dalla Bullet Cam. Un nemico risvegliato ancora vivo lascia proseguire il livello. Per ripetere una disposizione nei test, passare un intero come `ambushSeed` ad `ArcCombat.create`.

## Grafica e passaggio di livello

In **Impostazioni → Qualità grafica**, dal menu o durante la pausa, scegliere **Alta** o **Bassa**. Il gioco salva la preferenza in `turno.settings`. Alta è il valore iniziale e ripristina materiali, riflessi e luci originali. Bassa conserva le texture a colori e l’occlusione ambientale, usa materiali più semplici nello scenario e riduce la risoluzione della scena 3D in base ai tempi dei fotogrammi. Testi e controlli mantengono la risoluzione dello schermo.

In Bassa la scena viene disegnata una volta, senza passaggio per il riflesso del pavimento, ombre dinamiche o bagliore in postproduzione. Restano la torcia e le due plafoniere più vicine. Per confrontare i profili sullo stesso telefono ripetere lo stesso tratto della villa, poi una scena affollata sulla nave. Registrare fotogrammi e tempi per almeno un minuto per profilo dopo il caricamento. `ArcGame.getSnapshot()` espone `quality`, `renderPixels`, `frames` e `scale`. Il conteggio delle chiamate di rendering nel test Node non misura gli FPS del dispositivo.

Ogni colpo che toglie vita a uno zombie emette una nube rossa nel punto d’impatto. Il nome e la barra della vita seguono la testa del boss. Se manca spazio o un muro lo nasconde, il cartello torna in alto. Dopo una vittoria nei livelli 1–8, **Livello successivo** avvia il saluto in tre battute prima del caricamento.
