# Piano generale di Ultimo Turno

Lista viva del lavoro descritto in [ultimo.md](../ultimo.md). Si aggiorna alla fine di ogni fase. Una fase comincia dopo il «Procedi» di Deno e con tutti i test verdi.

| Fase | Contenuto | Stato |
|---|---|---|
| 0 | Ricognizione e test | Fatta, 26 dicembre 2026 |
| 1 | Firma, salvataggi, diagnostica, audio, `combat.js` | Fatta nel codice, 26 dicembre 2026. Restano le prove sul telefono |
| 2 | Reazioni ai colpi, telecamera, controller, giroscopio, vibrazione | Fatta nel codice, 26 dicembre 2026. Restano le prove sul telefono |
| 3 | Oggetti satirici, missioni, nemici speciali nell’Arcade | Fatta nel codice, 26 dicembre 2026. Restano le prove sul telefono |
| 4 | Boss a tre fasi, Mondo 4, abilità di Edo, Salo e Aaron | Fatta nel codice, 26 dicembre 2026. Restano le prove sul telefono |
| 5 | Luce, materiali, ambienti, musica a tre strati | Fatta nel codice, 26 dicembre 2026. Restano le prove sul telefono |
| 6 | Economia, co-op, filmati, epilogo, lingue e sottotitoli | Fatta nel codice, 26 dicembre 2026. Restano le prove sul telefono |

## Regole fisse

- APK dal sito ufficiale. Niente Google Play, niente AAB, niente censura della satira. I personaggi sono di fantasia.
- Script globali con `<script defer>` in ordine, nessun bundler.
- Nessuna allocazione nel ciclo a 60 Hz. Casualità con seme e replica co-op a 20 Hz.
- La sequenza dei 13 luoghi, la meccanica corporea del Samurai e il prezzo di 7.000.000 di Lek dei due eroi con la spada non cambiano. Nessun acquisto in denaro reale.

## Rami

| Ramo | Contenuto | Destinazione |
|---|---|---|
| `claude/clever-rubin-dyh7zq` | Versione 2.0.0 | PR 1 verso `main` |
| `claude/samurai` | Samurai | PR 2 verso il ramo 2.0.0 |
| `claude/viaggio-arcade` | Arcade in 13 luoghi | PR 3 verso `claude/samurai` |
| `claude/fase-1-infrastruttura` | Fasi 0 e 1 | PR in bozza verso `claude/viaggio-arcade` |
| `claude/fase-2-sensazione` | Fase 2 | PR in bozza verso `claude/fase-1-infrastruttura` |
| `claude/fase-3-oggetti` | Fase 3 | PR in bozza verso `claude/fase-2-sensazione` |
| `claude/fase-4-boss-eroi` | Fase 4 | PR in bozza verso `claude/fase-3-oggetti` |
| `claude/fase-5-luce-audio` | Fase 5 | PR in bozza verso `claude/fase-4-boss-eroi` |
| `claude/fase-6-economia-storia` | Fase 6 | PR in bozza verso `claude/fase-5-luce-audio` |
| `claude/samurai-prova` | Solo APK di prova, con eroi sbloccati | Non si unisce |

Le PR sono impilate: vanno unite nell’ordine della tabella.

## Fase 0

- [x] Letti mappa, Viaggio, Samurai, Mondo aperto, V2.0, ordine degli script e compilazione.
- [x] `ui_controls.py`: dalla 2.0 l’interfaccia resta sulla schermata di avvio finché `main.js` non apre il menu, e l’editor degli zombie non esiste più. Il test usava ancora il flusso 1.x. Corretto il test, il gioco era giusto.
- [x] Altri 19 test nel browser erano fermi alla 1.3.1. Riscritti sulle regole attuali. Quelli sulle funzioni rimosse ora provano le funzioni che le hanno sostituite.
- [x] Nessun ramo con modifiche in sospeso fuori dalle PR elencate.

## Fase 1

- [x] **Firma stabile.** `build/firma.py` crea una sola volta la chiave di produzione, `build/android.py` la legge da percorso sicuro o variabili d’ambiente e controlla l’impronta del certificato. Verificato con due APK firmati dallo stesso certificato.
- [ ] **Chiave di Deno.** Da creare e custodire fuori dal repository, poi da salvare nei segreti di GitHub. Istruzioni in [COMPILAZIONE.md](../build/COMPILAZIONE.md). Fino ad allora gli APK di Actions hanno una firma temporanea.
- [x] **Salvataggi.** Copia interna automatica con scrittura atomica, impronta e versione precedente. Ripristino da solo se la WebView perde i dati. Esportazione e importazione in Impostazioni → Salvataggio.
- [x] **Versione nuova.** Controllo su richiesta, attivo quando la build conosce l’indirizzo del sito.
- [ ] **Indirizzo del sito.** Da impostare in `TURNO_SITE_URL`.
- [x] **Diagnostica.** Impostazioni → Diagnostica: FPS medi, 1% low, p95, draw call, triangoli, scala, memoria. Sessione di 20 minuti di gioco effettivo con una riga al minuto e rapporto JSON.
- [x] **Registro errori.** Errori non gestiti, promesse, perdita del contesto grafico e chiusure improvvise durante una partita. Al massimo 30 voci, solo sul telefono.
- [x] **Audio.** 92 registrazioni da WAV a Ogg Opus. Voci spaziali invariate.
- [x] **`combat.js`.** Diviso in economia, missioni, AI e boss. Sei partite complete simulate prima e dopo danno gli stessi numeri: uccisioni, danni, punteggio e tempi.
- [ ] **Benchmark su telefoni veri.** Primo rapporto di Deno il 26 dicembre, Galaxy S25 Ultra: 118,7 FPS medi, 1% low 63,9, 125 draw call, 78 MB, nessun errore, 68 secondi di prova. Mancano una sessione da 20 minuti e un telefono medio o economico.

### Misure

| Misura | Prima | Dopo |
|---|---:|---:|
| Audio | 31,6 MB | 5,3 MB |
| APK | circa 72 MB | 45,9 MB |
| Righe di `combat.js` | 4.481 | 3.044 |
| Test Node | 71 | 74 |
| Test nel browser verdi | 15 su 35 | 37 su 37 |

`combat.js` contiene ancora armi, spada, esplosioni e corpi. La spada è il prossimo blocco da estrarre, quando una fase la toccherà a fondo. La Fase 2 ha aggiunto moduli nuovi senza spostarla.

## Fase 2

Regole e numeri in [SENSAZIONE.md](SENSAZIONE.md).

- [x] **Reazioni localizzate.** Gambe, spalle, testa. Accessori satirici che volano via, anche in co-op.
- [x] **Corpi in caduta.** Tono muscolare breve prima dell’abbandono.
- [x] **Telecamera.** Campo visivo dinamico, scossa direzionale, micro hit-stop da 38 a 50 ms, Bullet Cam più rara e più breve.
- [x] **Vibrazione.** 17 andamenti, per arma ed evento, tramite `VibrationEffect` oppure sul controller.
- [x] **Controller.** Gioco, menu, rimappatura, simboli Xbox e PlayStation, pausa se si scollega.
- [x] **Giroscopio.** Spento, quando spari, sempre. Sensibilità e inversione.
- [ ] **Telefono vero.** Forza della vibrazione, verso e sensibilità del giroscopio, un DualSense e un controller Xbox. Finora i sensori e i controller sono stati simulati.

| Misura | Fase 1 | Fase 2 |
|---|---:|---:|
| Test Node | 74 | 78 |
| Test nel browser | 37 | 38 |
| APK | 45,9 MB | 45,9 MB |

`pickup_walk.py` è fallito una volta su 69 esecuzioni: 20 punti di vita persi dopo aver liberato la scena. Causa non trovata, non si è più ripetuto. Da riguardare se ricompare.

## Fase 3

Regole e numeri in [SATIRA.md](SATIRA.md).

- [x] **Mazzette e avidità.** Casseforti, valigette e bancomat in tutti i livelli. I comuni entro 8 m si distraggono per 2,5–3 s.
- [x] **Arredi distruttibili.** Urne, faldoni, scrivanie, banchi, altoparlanti e lampadari che cadono.
- [x] **Missioni.** Niente più attese di 1,8 s accanto a un punto: sabotaggi fisici, imposte, due carichi in movimento, due fughe a tempo.
- [x] **Cinque figure del potere.** Una nuova per mondo, più la Guardia del corpo.
- [x] **Gruppo.** Accerchiamento, scorte ai boss, vita dei comuni al livello 13 ridotta di un quarto.
- [x] **Co-op.** Tutto replicato sul secondo telefono. Replica 5, `GAME` 4.
- [x] **Difetto corretto.** Il fendente orizzontale passava sopra al Segugio, anche nel Mondo aperto.
- [ ] **Telefono vero.** Fluidità con molte banconote e difficoltà dei livelli 11–13: nella prova automatica, con un giocatore che non schiva, i colpi subiti al livello 11 passano da 86 a circa 130 perché la missione dura di più.

| Misura | Fase 2 | Fase 3 |
|---|---:|---:|
| Test Node | 78 | 80 |
| Test nel browser | 38 | 38 |
| Moduli JavaScript | 59 | 62 |

## Fase 4

Regole e numeri in [BOSS_ED_EROI.md](BOSS_ED_EROI.md).

- [x] **Grafica automatica.** Il rapporto dell’S25 Ultra mostrava la qualità Bassa: la prova iniziale durava troppo poco e un singolo rallentamento bastava a declassare il telefono. Corretta.
- [x] **Boss in tre atti.** 14 boss, sequenze tutte diverse, soglie non saltabili, finestre e punto debole visibili, valigette respinte, podi e schermi.
- [x] **Mondo 4.** Volti, abiti, accessori e voci propri per i livelli 10–13. Scudo di Immunità con i terminali di voto, duello incrociato, furia di chi resta.
- [x] **Livelli 3 e 7.** Il Magnate e Il Comandante rivisti su appalti e tangenti.
- [x] **Edo, Salo e Aaron.** Abiti e ritratti diversi, un’abilità ciascuno con pulsante e ricarica, voci di Salo e Aaron, 39 indizi personali.
- [x] **Co-op.** Abilità, atti e valigette su entrambi i telefoni. Replica 6, `GAME` 5.
- [ ] **Telefono vero.** Durata dei boss con un giocatore vero, comodità del pulsante, voci sintetiche di Salo e Aaron.

| Misura | Fase 3 | Fase 4 |
|---|---:|---:|
| Test Node | 80 | 83 |
| Test nel browser | 38 | 39 |
| Moduli JavaScript | 62 | 65 |

## Fase 5

Regole e numeri in [LUCE_E_MUSICA.md](LUCE_E_MUSICA.md).

- [x] **Grafica automatica.** Un telefono veloce resta su Alta. La prova ignora i fotogrammi di caricamento e il risultato resta in memoria.
- [x] **Calore.** 60 fotogrammi di serie con scelta **Massima**, niente specchio sui pavimenti asciutti, risoluzione ridotta quando Android segnala il surriscaldamento.
- [x] **Luce.** Luce propria per 13 livelli, pozze sotto le lampade, controluce su zombi e boss, occlusione nei vertici.
- [x] **Materiali.** Acqua solo nei livelli 1, 4, 6 e 10. Tappeti, legno e cemento asciutti altrove.
- [x] **Ambienti.** Auto, container e colonne rifiniti. Otto manifesti, due striscioni, tre schermi di propaganda.
- [x] **Codice dei colori.** Rosso e arancione alle minacce, oro e ciano a obiettivi e uscite.
- [x] **Anteprime.** Tutte rifatte, con nuove inquadrature per Atrio e Archivi.
- [x] **Musica.** Tre strati sincronizzati al posto del tappeto unico. La danza del menu non cambia.
- [ ] **Telefono vero.** Temperatura in Alta dopo 20 minuti, equilibrio tra musica e spari, leggibilità al sole.

| Misura | Fase 4 | Fase 5 |
|---|---:|---:|
| Test Node | 83 | 85 |
| Test nel browser | 39 | 39 |
| Moduli JavaScript | 65 | 67 |

## Fase 6

Regole e numeri in [ECONOMIA_E_STORIA.md](ECONOMIA_E_STORIA.md).

- [x] **Economia.** Potenziamenti ridotti del 62%. Lek per le stelle e per 13 obiettivi satirici facoltativi.
- [x] **Co-op.** 100% dei propri guadagni più bonus d’intesa. Brindisi di Rakia e caveau a due chiavi.
- [x] **Rete.** La partita interrotta riparte dal settore raggiunto. `GAME` 6.
- [x] **Difetto trovato dai test.** Oltre il milione di Lek l’ospite scartava lo stato della partita. Corretto prima della consegna.
- [x] **Filmati.** Stiva, Ascensore ed Emiciclo ai livelli 5, 8 e 13. Epilogo 3D di 39 secondi.
- [x] **Archivio.** Un documento per livello, raggiungibile in tutti i 13, con quattro radio in albanese.
- [x] **Lingue.** Italiano, albanese e inglese. Sottotitoli a doppia riga.
- [x] **Primo avvio.** Menu ridotto e sei suggerimenti che non fermano il gioco.
- [ ] **Telefono vero.** Ritmo dei guadagni, Brindisi e caveau in due, ripresa della partita su reti diverse.

| Misura | Fase 5 | Fase 6 |
|---|---:|---:|
| Test Node | 85 | 89 |
| Test nel browser | 39 | 41 |
| Moduli JavaScript | 67 | 74 |

## Realismo e interazioni (dopo la prova di Deno)

Regole e numeri in [REALISMO.md](REALISMO.md).

- [x] **Calore.** Dopo 40-60 minuti in Alta va bene per Deno: tema chiuso.
- [x] **Mobili a pezzi.** Server, quadri, archivi, cassette e librerie cedono dove sono colpiti, poi crollano.
- [x] **Acqua delle fogne.** Riflessi, passi, schizzi, corpi mezzo sommersi.
- [x] **Azioni a mano.** Valvole, argani e tastiere al posto delle distruzioni obbligatorie.
- [x] **Oggetti.** 66 modelli fotografici al posto delle forme semplici nei 13 livelli. `GAME` 7.
- [ ] **Telefono vero.** Fluidità nei livelli 7, 8, 12 e 13, resa dell’acqua.

## Domande aperte

- Indirizzo del sito ufficiale.
- Lettura dei testi e delle voci in albanese da parte di chi parla la lingua ogni giorno.
