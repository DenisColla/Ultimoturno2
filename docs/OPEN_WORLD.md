# Ultimo Turno 1.9.0 · Mondo aperto, ondate, co-op solida, Skanderbeg samurai

Documento di progetto e contratti tra i moduli. Ogni modulo nuovo o modificato deve rispettare queste interfacce.
Versione app: **1.9.0 (codice 18)**. Protocollo co-op: **`UT/2.0/5`** (uguale a `PROTOCOL` in relay/server.py).

## 1. Modalità
- Nuova modalità di gioco `mode:'open'`, mondo `kind:'openworld'`. Non tocca i 13 livelli: `LEVELS`, campagna, quote e test esistenti restano validi.
- Giocabile in singolo e in co-op (LAN e online). In co-op la stanza trasporta `mode` oltre a `level`/`seed`.
- Vittoria: superare la 6ª ondata (tutti gli zombie, la Sentinella e i 2 boss eliminati). Sconfitta: come oggi (singolo morto; co-op entrambi a terra).
- Salvataggio locale `turno.openworld` = `{best:{wave,kills,seconds}, clears}`.

## 2. Mappa (openworld.js → `window.UTOpenWorld`)
Città immaginaria d'ispirazione albanese, cerchio di **raggio 400 m** centrato nell'origine, terreno piano a `y=0` con alcune piattaforme rialzate raggiungibili da rampe.
- r < 45: **Piazza Grande** circolare con monumento equestre su basamento, fontana, lampioni.
- r ≈ 60-70: viale ad anello; **8 viali radiali** fino al bordo (larghi 12 m, marciapiedi).
- Quartieri per settore (ottanti, N = -Z):
  - N: Quartiere dei Palazzi (palazzo colonnato del governo con scalinata, bandiere, piazzale).
  - NE: Bazar (bancarelle con tende, casse, carretti).
  - E: Residenziale (condomini a corte, cortili interni percorribili, auto parcheggiate).
  - SE: Zona industriale (capannoni, container impilati, gru, cisterne).
  - S: Porto (moli, banchine, magazzini, scafo di nave attraccato, acqua oltre il bordo).
  - SW: Parco (lago, alberi, gazebo, sentieri).
  - W: Fortezza (mura in rovina, torri, cortile, rampe sulle mura).
  - NW: Stadio (anello di tribune aperto) e ospedale.
- Bordo: oltre r=392 il passo è rifiutato in modo analitico; mura/acqua/nebbia visive al bordo.
- Elementi interattivi: oggetti distruttibili (barili, auto, casse via `registerProp`), **casse di rifornimento** (pickup salute/munizioni/Lek), **8 punti di riferimento** con nome (per HUD e minimappa), **coppie di Sigilli** per le missioni (vedi §4).
- Prestazioni (mobile): istanze raggruppate in **chunk da 48 m** (chiave `geo:type:cN`), chunk lontani > 110 m nascosti, `far` camera 140, nebbia dedicata, cielo che segue la camera, niente riflesso pavimento in open world, impostor a scatola per i palazzi lontani. Obiettivo ≤ 150 draw call e ≤ 300k triangoli visibili, costruzione mondo < 1,5 s su desktop.
- Collisioni: spatial hash (celle 8 m) per solidi, superfici e prop; nessuna griglia piena da 0,5 m su tutta l'area.
- Navigazione: griglia grossolana di occupazione da **2 m** (Uint8, ~160k celle) + A* limitato (max 6000 nodi espansi) per `route()`, e **flow-field** verso ciascun giocatore ricalcolata ogni ~0,5 s entro 70 m (BFS su griglia 2 m) usata dagli zombie.

### Contratto mondo
`ArcWorld.create('openworld', scene, opts)` restituisce un oggetto con **tutta** l'API dei mondi esistenti usata da combat.js, main.js, arcade-fx.js, ragdoll.js, sword-fx.js, coop-replica.js (vedi elenco in worlds.js:3159), con semantica compatibile. In più:
```
world.open = {
  radius: 400,
  landmarks: [{id, name, x, z}],                 // 8 punti con nome
  sealPairs: [[{x,z},{x,z}], ...],               // coppie di sigilli distanti 60-140 m
  supplySites: [{x,y,z}],                        // casse di rifornimento
  spawnRing(ax, az, minR, maxR, out, count, seed) -> numero di punti validi scritti in out (array di {x,y,z}), fuori vista se possibile
  flow(targetIndex, x, z, out) -> {dx,dz} direzione unitaria verso il giocatore targetIndex (0 host, 1 partner) o null
  setFlowTarget(index, x, z)                     // aggiornata da combat ogni ~0,5 s
  nearestFree(x, z, out) -> punto libero più vicino
  minimap: { size, draw(ctx, cx, cz, scale) }    // disegno statico pre-renderizzato (canvas offscreen) di strade/palazzi
}
world.sectorAt() === 'A' sempre; sectorGate.open === true.
world.planBossDrop(x,z) -> ingresso boss in strada (lancio dall'alto di un tetto vicino), breachBossFloor no-op sicuro.
```

## 3. Ondate (combat.js con mode 'open' + `window.UTOpenWaves` in ow-waves.js)
6 ondate; ognuna parte quando la precedente è stata ripulita, dopo **12 s di intervallo** (banner con conto alla rovescia, rifornimento). Gli zombie inseguono i giocatori su tutta la mappa (flow-field); quelli rimasti oltre 75 m da entrambi i giocatori per oltre 8 s vengono ricollocati più vicino (20-45 m, fuori vista).

| Ondata | Totale (singolo) | Composizione |
|---|---|---|
| 1 | 20 | 16 normali, 4 corridori |
| 2 | 30 | 20 normali, 6 corridori, 4 **Élite** |
| 3 | 40 | 22 normali, 8 corridori, 6 Élite, 3 **Corazzati** (super-élite), 1 **Sentinella** |
| 4 | 50 | 24 normali, 8 corridori, 6 Élite, 4 Corazzati, 8 **Segugi** (rapidissimi, bassi, a balzi) |
| 5 | 60 | 24 normali, 8 corridori, 8 Élite, 6 Corazzati, 10 Segugi, 3 **Bruti**, 1 Sentinella |
| 6 | 72 | 24 normali, 8 corridori, 10 Élite, 8 Corazzati, 12 Segugi, 6 Bruti, 1 Sentinella, **2 Boss** |

- Co-op: ogni voce ×1,2 (arrotondata), boss e Sentinella invariati, vita boss ×1,2 come oggi.
- Crescita per ondata `w` (1..6): vita ×(1+0,14·(w-1)), velocità ×(1+0,04·(w-1)), danno ×(1+0,10·(w-1)).
- Tipi (`e.kind`): `normal`, `runner` (velocità ×1,55), `elite` (mutazione esistente: vita ×2,8, danno ×1,3), `armored` (Corazzato: vita ×5, danno ×1,5, scala 1,15, la spada non uccide in un colpo), `hound` (Segugio: vita ×0,6, velocità ×2,4, scala 0,85, postura bassa, balzo a 4 m), `brute` (Bruto: vita ×7, velocità ×0,8, danno ×2,2, scala 1,5, spinta), `sentinel` (Sentinella: vita ×12, scala 1,35, **immune** salvo Potere Gemello), `boss` (Boss: ricette `UTRoster.levelBosses` di livello 13 e `UTRoster.finalRival`, pattern esistenti).
- Vivi contemporanei massimi: singolo 12, co-op 16 (preset Bassa: 10 / 14). Pool e replica dimensionati di conseguenza.
- Ingresso spawn: anelli attorno all'àncora (giocatore scelto a turno) a 24-45 m, fuori dalla linea di vista quando possibile, mai entro 14 m da un giocatore.
- Lek: come oggi (solo singolo). Bonus fine ondata nel singolo: 1500·w Lek.
- `combat.state()` in mode 'open' aggiunge:
```
open: { wave, waves:6, waveLeft, waveTotal, intermission (s, 0 se in gioco), kinds:{elite,armored,hound,brute,sentinel,boss} vivi,
        mission: null | {id, phase:'seek'|'hold'|'done', a:{x,z,on}, b:{x,z,on}, hold (0..1), solo:bool, timer},
        power: 0 | secondi rimanenti del Potere Gemello,
        nearest: {bearing, distance} | null }      // verso lo zombie vivo più vicino quando ne restano ≤ 6
```

## 4. Missione co-op «Sigilli gemelli»
- Nelle ondate 3, 5 e 6 compare una **Sentinella** con scudo dorato: ogni danno è annullato (evento `immune`) finché lo scudo è attivo.
- Contemporaneamente si accendono due **Sigilli** (coppia da `world.open.sealPairs`, 60-140 m l'uno dall'altro). In co-op: un giocatore per sigillo, entrambi entro 3,5 m **nello stesso momento** per 3 s continui → **Potere Gemello** per 40 s: scudo della Sentinella infranto, danno di entrambi ×3 su tutti i nemici, aura visiva sulle armi. Se uno esce, la carica scende (−0,5/s).
- In singolo (giocabilità garantita): attivare il sigillo A, poi il B entro 25 s (ciascuno 2 s di permanenza).
- Dopo la sconfitta della Sentinella i sigilli si spengono. Se il potere scade con la Sentinella viva, i sigilli si riaccendono (nuova coppia).
- HUD: frecce e distanza verso il proprio sigillo (host → A, partner → B), stato del compagno sul sigillo, barra di carica, timer del potere. Minimappa con i due sigilli.

## 5. Skanderbeg samurai (sword-moves.js → `window.UTSwordMoves`, combat.js, skanderbeg.js, sword-fx.js)
I fendenti 0-3 di `UTSword` restano invariati (test esistenti). Nuove mosse con indici ≥ 4, descritte da `UTSwordMoves.moves[i] = {name, duration, active:[a,b], dash, guard, spin, charged, wave}` e `UTSwordMoves.pose(i, t, out)` con lo stesso formato di `UTSword.pose`:
- **Combo**: tocco durante la finestra di concatenamento (recupero 0,72-1,0) accoda il fendente successivo senza attesa (buffer 0,25 s). Il 4° colpo resta l'onda d'urto.
- **4 · Iaido caricato**: tenendo premuto attacca ≥ 0,4 s si carica (posa bassa, lama che si illumina, max 1,2 s); al rilascio scatto in avanti di 2,5-6 m con taglio orizzontale ampio (portata 2,6 m). Colpo **caricato**: i corpi uccisi sono **tagliati a metà e le due metà volano via** (velocità 7-13 m/s orizzontali opposte, 3-6 m/s in alto, rotazione forte, scia di sangue dalla sezione).
- **5 · Scatto fulmineo** (tasto Scatto): dash di 6 m in 0,22 s con invulnerabilità, taglia tutti sulla traiettoria (danno normale), ricarica 1,6 s.
- **6 · Parata** (tasto Parata): finestra perfetta 0,22 s (lama orizzontale davanti), parata semplice fino a 0,6 s (danno ×0,25). Parata perfetta di un artiglio → apertura del nemico e contrattacco automatico disponibile per 0,8 s.
- **7 · Contrattacco rotante**: attacco dopo una parata perfetta → giravolta 360° (portata 2,4 m), colpo caricato (metà che volano).
- Corazzati, Bruti, Sentinella e Boss non muoiono in un colpo: fendente 122, caricato ×3, contrattacco ×2,5 (moltiplicato ×3 dal Potere Gemello).
- Budget: massimo 3 tagli nuovi per frame, pool metà 7 coppie (5 su Bassa); oltre il limite si usa il ragdoll.
- Rete: posa p[15] ammette 0..7; evento CUT bit `CHARGED=64` (limite a[4] → 127) e impulso; input guest esteso con `parry`, `dash`, `charge` (vedi §6).

## 6. Co-op solida (coop-relay.js, coop-link.js, coop-game.js, coop-replica.js, relay/server.py)
- **Protocollo `UT/2.0/5`**. `hello` = `[VERSION, heroId, host ? [level, seed, mode] : null]` con `mode ∈ {'levels','open'}`; per `open`, `level` = 1 (ignorato) e la quota è quella delle ondate.
- **Ripresa (resume v2)**: il client salva `{code, role, ticket}` dall'evento `ticket`, risponde a `sync` con `{action:'sync', id}`, e su perdita del socket ritenta `{action:'resume',version:2,code,role,ticket}` con backoff 0,5→4 s per **90 s** (server `REJOIN_SECONDS=90`). Durante il tentativo: stato `suspended` (timeout sospesi, simulazione host in **pausa automatica**, overlay «Riconnessione…» su entrambi). A ripresa: lo snapshot completo successivo risincronizza tutto; i messaggi importanti non confermati vengono ritrasmessi (ack cumulativo sul `seq`).
- **Niente chiusure per traffico non importante**: input/frame che non entrano nel buffer vengono scartati (mai `FAILED` per i frame). `FAILED` solo per messaggi importanti non consegnabili dopo il periodo di ripresa.
- **Heartbeat**: ping ogni 2 s, perdita sospettata a 6 s → `suspended`, chiusura definitiva solo dopo 90 s senza ripresa. Server: `PING_INTERVAL=5`, `PONG_TIMEOUT=10`, `IDLE_SECONDS=150`, `WRITE_SECONDS=6`, burst messaggi raddoppiato.
- **Pausa**: condivisa (già esistente), non chiude mai la stanza; i ping continuano; il ritorno dal background in co-op chiede la ripresa al compagno (pausa resta finché uno preme Riprendi). Android: in background la WebView resta viva; la pausa automatica parte subito, la ripresa usa resume v2 se il socket è caduto.
- **Banda**: in open world culling per interesse nello snapshot (attori entro 70 m dal guest + boss/Sentinella sempre), max 40 attori e 12 corpi replicati; coordinate in cm con limite **±45000** (parametrico per mondo); obiettivo ≤ 6 KB per frame a 20 Hz.
- **Validazione**: limiti, flag e pool estesi per i nuovi tipi (`HOUND`, `ARMORED`, `BRUTE`, `SENTINEL`, `SHIELD`) con un campo `kind` dedicato invece di nuovi bit dove possibile; `validResult` accetta il risultato open `{won, kills, wave, seconds, mode:'open'}`.
- **LAN**: stessi timeout tolleranti e pausa automatica in caso di silenzio; la ripresa automatica LAN non è prevista (si ricrea la stanza).
- **Render**: `TRUSTED_PROXY` impostato per leggere l'IP reale da `X-Forwarded-For`; health check invariato.

## 7. Interfaccia
- Home: nuovo pulsante **«Mondo aperto»** (singolo: scelta eroe e preset come l'arcade; co-op: nel pannello co-op selettore «Campagna / Mondo aperto»).
- HUD open world: `#levelTag` «Ondata N/6», contatore residui, **minimappa** circolare (canvas, aggiornata ~6 Hz: strade, palazzi, giocatori, compagno, sigilli, zombie vicini come puntini, nome del quartiere), indicatore missione, timer Potere Gemello, freccia verso lo zombie più vicino quando ne restano ≤ 6, banner di intervallo.
- Tasti Skanderbeg (visibili solo con la spada): **Parata** e **Scatto** in `#moveActions`; tieni premuto Attacca per caricare l'Iaido. Tastiera: V parata, Q scatto.
- Stato connessione in co-op: indicatore (verde/giallo/rosso) e overlay «Riconnessione… Ns».

## 8. Prove
- `node tests/openworld.cjs` (API mondo, bordo, collisioni, route, flow, spawnRing, budget mesh, tempi di costruzione).
- `node tests/open_waves.cjs` (6 ondate, tipi, scalature, Sentinella immune, Potere Gemello singolo e co-op, fine partita).
- `node tests/sword_moves.cjs` (combo con buffer, carica, scatto, parata perfetta, contrattacco, metà che volano).
- `python3 -B relay/test_relay.py -v` (inclusi resume, sync, rejoin scaduto) e `node tests/coop_resume.cjs` (caduta del socket a metà partita, ripresa, nessuna perdita di messaggi importanti, pausa condivisa).
- `node tests/coop_open.cjs` (mondo aperto in co-op su relay reale: hello con mode, frame entro i limiti, culling).
- Smoke test Playwright headless del mondo aperto (avvio, 20 s di gioco, screenshot) e tutti i test esistenti.
