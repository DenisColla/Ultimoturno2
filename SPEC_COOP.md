# Ultimo Turno 1.6.2 · Campagna a due

I due giocatori possono completare tutti i mondi in una stanza Internet oppure sulla stessa rete Wi-Fi. Ogni telefono conserva personaggio, preferenze grafiche e avanzamento. Installare la stessa versione su entrambi. Dalla 1.9.0 il protocollo di gioco è `UT/2.0/5` (vedi «Rete e rientro»): le due app devono avere la stessa versione. Usare la stessa build su entrambi i telefoni per vedere la stessa traiettoria della spada. Gli effetti di rottura e di combustione sono calcolati sui due telefoni a partire dallo stato condiviso e dalla posizione di ciascun ascoltatore. Il relay esistente continua a inoltrare i messaggi senza modifiche.

## Entrare e proseguire

1. Scegli il personaggio e apri **Co-op**. Seleziona **Internet** oppure **Wi-Fi locale**. La [variante Online](build/COOP.md) include entrambe le possibilità.
2. Chi ospita può cambiare il livello tra quelli già raggiunti in co-op. Sceglie **Crea stanza** e condivide il codice di otto cifre, compresi gli zeri iniziali. In Wi-Fi locale comunica anche l’IP mostrato. Il codice in attesa scade dopo dieci minuti.
3. Il compagno sceglie **Entra con codice**. Può partecipare anche se ha raggiunto un livello diverso. Entrambi caricano lo stesso mondo, lo stesso settore del Parlamento e la stessa disposizione iniziale. Il gioco parte dopo che entrambi hanno completato il caricamento.
4. Se il compagno cade, rimani entro due metri sullo stesso piano, senza ostacoli, per due secondi. Chi lo aiuta vede la barra verde **offrendo RAKI** riempirsi. Se si allontana o un ostacolo impedisce il soccorso, la barra scompare e il progresso torna a zero. Quando la barra si completa il compagno si rialza con metà vita. Se entrambi cadete la squadra perde.
5. Nei livelli 3, 6, 9 e 13 raggiungete l’uscita insieme dopo lo scontro. In caso di vittoria entrambi confermate **Continua** per il livello successivo. In caso di sconfitta selezionate **Riprova**. La stanza rimane aperta. «BRAVO SHQIPE» compare una sola volta tra due livelli diversi.

## Regole e salvataggio

| Mondo | Livelli | Zombie in singolo | Zombie in co-op | Livelli con Élite |
| --- | --- | --- | --- | --- |
| Villa | 1–3 | 10, 20, 30 | 12, 24, 36 | 2, 3 |
| Nave | 4–6 | 35, 40, 45 | 42, 48, 54 | 5, 6 |
| Uffici | 7–9 | 50, 55, 60 | 60, 66, 72 | 8, 9 |
| Parlamento | 10–13 | 65, 70, 75, 80 | 78, 84, 90, 96 | 11, 12 |

La squadra divide la quota di eliminazioni. I risvegli restano extra. Le soglie dei settori e dei piani usano la quota maggiorata del 20%. L’ascensore attende entrambi i giocatori per la salita ordinaria. Chi cade attraverso un solaio può tornare da solo al piano della squadra.

Ogni boss ha il 20% di vita in più. Baal cambia fase a metà vita, senza ricominciare da capo. Nel finale Idramo e Saliveriscia hanno 5.100 punti vita ciascuno, contro 4.250 a testa in singolo. Occorre sconfiggerli entrambi.

Le due dotazioni sono indipendenti. L’arsenale comune sblocca MP5, M870, Python, SCAR, Barrett e M249 ai livelli 2, 4, 6, 8, 10 e 12. Cinque eliminazioni regolari di squadra con la pistola sbloccano l’AK con 50 colpi per ciascun personaggio che usa armi da fuoco. La soglia riparte da zero a ogni livello. Il bonus lanciagranate dura 15 secondi ogni 60. Cibo e munizioni vanno a chi li raccoglie. Ognuno parla ogni tre eliminazioni personali.

Skanderbeg è disponibile per chi ospita, per chi entra o per entrambi, dopo lo sblocco locale da 7.000.000 Lek su ciascun dispositivo interessato. Selezionalo prima di entrare. Ogni 60 secondi chi usa la spada riceve 15 secondi di fiamme mentre il compagno con armi da fuoco riceve il lanciagranate. Le armi a terra e le munizioni restano disponibili per il compagno compatibile. L’host calcola gli impatti e invia al secondo telefono fase del gesto, direzione, bersaglio, piano di taglio e stato delle fiamme.

Ogni giocatore ha la propria sequenza di quattro attacchi. Al quarto colpo l’host segue separatamente le due onde per un massimo di 15 metri. In ogni aggiornamento invia la posizione delle onde ancora attive, la direzione, la distanza percorsa e lo stato delle fiamme. Il partecipante interpola le posizioni confermate e riproduce una volta sola il suono e il taglio. Ai boss si applicano fino a 366 danni per ciascun quarto attacco, anche in caso di contatto della lama a distanza ravvicinata.

Ogni vittoria aggiorna `ultimo-turno.coop.progress.1` su entrambi i dispositivi. I tre eroi legati ai livelli si possono sbloccare anche in co-op. La campagna singola conserva livelli, record e saldo separati. La co-op esclude gli acquisti del negozio e il rallentamento individuale della Bullet Cam.

## Come funziona

Il telefono che crea la stanza esegue la simulazione. L’altro invia comandi numerati. Il primo calcola collisioni, salute, movimenti, ostacoli distrutti, agguati, obiettivi e risultato. I messaggi di gioco viaggiano a 20 Hz con simulazione a 60 passi al secondo. Il secondo telefono interpola le posizioni confermate. La latenza può risultare più percepibile per chi entra.

| Componente | Responsabilità |
| --- | --- |
| [coop-link.js](build_apk/assets/coop-link.js) | Versione, personaggi, caricamento, ordine dei messaggi, pausa e chiusura |
| [coop-game.js](build_apk/assets/coop-game.js) e [combat.js](build_apk/assets/combat.js) | Due giocatori, simulazione e convalida dei comandi |
| [coop-replica.js](build_apk/assets/coop-replica.js) | Stato di nemici, oggetti, eventi, boss e animazioni del secondo telefono |
| [coop-relay.js](build_apk/assets/coop-relay.js) e [relay](relay/README.md) | Stanze su reti diverse, tramite WebSocket cifrato verso un server configurato |
| [LanBridge.java](native/src/it/atelier/ultimoturno/LanBridge.java) e [LanTransport.java](native/src/it/atelier/ultimoturno/LanTransport.java) | Sessione diretta sulla stessa rete IPv4 privata |

La pausa è condivisa. Sul telefono del partecipante **Pausa** apre subito il pannello con **Lascia la stanza**. Il comando **Riprendi** si attiva alla conferma dell’host. Se arriva una sconfitta mentre si attende la conferma, il risultato ha la precedenza. Se la stanza si chiude subito dopo, il risultato resta visibile e **Torna alla co-op** sostituisce la conferma di squadra.

In partita attiva, dopo 20 secondi senza dati di gioco o senza risposta a una richiesta di pausa o ripresa, la stanza si chiude al controllo successivo. I soli messaggi di presenza non dimostrano che la simulazione stia avanzando. Durante la pausa condivisa, il caricamento e l’attesa del compagno dopo il risultato si applicano i controlli di connessione previsti per quella fase. Il silenzio totale del compagno, invece, non chiude la stanza: avvia il rientro descritto sotto.

Quando il partecipante rimuove un nemico, annulla anche la relativa voce attiva o in coda prima di riutilizzare il modello. La fine ritardata di una battuta non deve modificare un altro personaggio né interrompere la gestione della partita.

## Rete e rientro

Le stanze sono temporanee. Il server inoltra i messaggi e può leggerli. Suoni, modelli e texture rimangono sui telefoni.

- **Messaggi**: `[tipo, seq, valore, round]` per i campioni (`input`, `frame`, `ping`) e `[tipo, seq, valore, round, rel]` per i comandi importanti (`ready`, `go`, `askPause`, `pause`, `end`, `next`, `advance`). `seq` cresce a ogni trasmissione; `rel` numera solo i comandi importanti. `hello` è `["hello", seq, ["UT/2.0/5", eroe, host ? [livello, seme, modalità] : null, kit]]` con modalità `levels` o `open` (nel mondo aperto il livello vale 1). Dalla 2.0.0 il quarto elemento `kit = [2, tier, danno, vita, velocità, aspetto]` (≤ 200 caratteri) porta i potenziamenti e il Guardaroba: un kit fuori dalle regole chiude la stanza, un hello a 3 elementi (1.9) mostra «Versioni incompatibili. Aggiornate il gioco su entrambi i telefoni.». Gli input hanno un 17° numero facoltativo (bit0 Lame, bit1 Furia), la posa 21 numeri (vita in percentuale, bit della Furia, maschera dei power-up 0-1023).
- **Comandi garantiti**: ogni telefono conserva i comandi importanti finché il compagno non li conferma. `ping` porta come valore l’ultimo `rel` ricevuto in ordine (conferma cumulativa) e parte ogni 2 secondi e subito dopo ogni comando ricevuto. Dopo un rientro i comandi non confermati vengono ritrasmessi; i duplicati vengono riconosciuti da `rel` e ignorati.
- **Campioni**: `input` (16 numeri: i 13 storici, poi parata 0/1, scatto 0/1, carica dell’Iaido 0–1,5 s) e `frame` non attendono mai: se il canale è pieno o sospeso vengono scartati e il successivo li sostituisce. Non chiudono mai la stanza.
- **Sospensione**: dopo 6 secondi senza alcun messaggio, o con un comando bloccato per 6 secondi, il telefono entra in stato sospeso. Il gioco riceve `suspend(true)` (l’host mette in pausa la simulazione, entrambi mostrano «Riconnessione… N s» tramite `status('reconnecting', {seconds})`), i controlli di avanzamento si fermano e ricevere di nuovo dati o l’evento `resumed` del relay fa ripartire tutto con `status('resumed')` e `suspend(false)`. Lo snapshot successivo risincronizza lo stato.
- **Internet**: il client usa il rientro v2 del [relay](relay/README.md#rientro-resume-v2). Conserva codice, ruolo e biglietto; se il socket cade, o se tace per 6 secondi, apre un nuovo socket e chiede il rientro con attese da 0,5 a 4 secondi, fino a 90 secondi. Uscire con **Lascia la stanza** avvisa il relay, che chiude subito la stanza per il compagno.
- **Wi-Fi locale**: non c’è rientro automatico. Il telefono resta sospeso finché arrivano di nuovo dati o finché il trasporto non segnala la chiusura; dopo 95 secondi di sospensione la stanza si chiude e occorre crearne una nuova.
- Se il rientro non riesce entro 90 secondi, occorre creare una nuova stanza.

## Prove

Dalla radice del progetto esegui i test di simulazione e trasporto. Le due prove del server richiedono le [dipendenze del relay](relay/README.md) e Node.js 22 o successivo.

```sh
node tests/coop_ui.cjs
node tests/coop_voice_cleanup.cjs
node tests/coop_wakeup.cjs
node tests/coop_combat.cjs
node tests/coop_levels.cjs --solo
node tests/coop_replica.cjs
node tests/coop_sword.cjs
node tests/coop_link.cjs --game --sword
node tests/coop_link.cjs --game --lan --sword-host
node tests/coop_link.cjs --game --sword --sword-host
node tests/coop_link.cjs --game
node tests/coop_link.cjs --game --lan
python3 tests/java/check_coop.py
python3 -B relay/test_relay.py -v
node tests/coop_online.cjs
node tests/coop_resume.cjs
```

Per collaudare un rilascio, usare lo stesso APK su due telefoni. Provare prima sulla stessa rete e poi con un telefono su rete mobile e l’altro in Wi-Fi. Invertire i ruoli, controllare la rianimazione, distruggere un tavolo, superare il passaggio, vincere la sfida e verificare i salvataggi. Ripetere con una chiamata, una perdita di rete e un terzo tentativo di ingresso. Misurare il tempo dei fotogrammi, il traffico e la memoria per dieci minuti anche su un modello di fascia media.

Durante una battuta, eliminare uno zombie che scompare subito. Provare la sconfitta di entrambi, la rivincita nella stessa stanza e la perdita di rete. Controllare sul partecipante **Lascia la stanza** anche se la risposta alla pausa non arriva.

Verificare anche la traversata della Nave, il recupero su piani diversi, il passaggio alla seconda fase di Baal e l’uscita dal Parlamento. Dopo una disconnessione creare una nuova stanza e ripartire dall’ultimo livello sbloccato. Lo stato di una partita interrotta non viene salvato.
