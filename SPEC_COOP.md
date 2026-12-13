# Ultimo Turno 1.4 · Co-op per due giocatori

La prima sfida cooperativa si gioca al livello 1 della Villa. Si installa con la [variante Android Co-op](build/COOP.md). La campagna dei 13 livelli resta in singolo. Ogni telefono usa il proprio personaggio selezionato e il proprio profilo grafico.

## Entrare in partita

Per giocare su reti diverse, segui la [configurazione da telefono](build/COOP.md). Il gioco attende fino a 90 secondi per la prima apertura online e ritenta solo prima di inviare la richiesta di stanza. È possibile annullare in ogni momento.

1. Dal menu principale scegli il personaggio, poi apri **Co-op**. Se nella versione installata è configurato un server pubblico, il gioco propone **Internet**. Altrimenti è disponibile **Wi-Fi locale**.
2. Scegli **Crea stanza** e invia al compagno il codice di otto cifre, compresi eventuali zeri iniziali. Sulla rete locale comunica anche l’indirizzo IP mostrato. Il primo compagno che entra occupa l’unico posto. Il codice in attesa scade dopo dieci minuti.
3. Sul secondo dispositivo scegli la stessa modalità e premi **Entra con codice**. Il gioco verifica la compatibilità del protocollo, carica la Villa e disegna la prima scena su entrambi i dispositivi prima di iniziare. Per il caricamento sono disponibili 90 secondi.
4. Si gioca in squadra. Il primo passaggio si apre a cinque eliminazioni regolari. Alla decima arriva il boss. Gli agguati sono extra. Ciascuno conserva la propria salute e gestisce i propri comandi e le ricariche.
5. Se il compagno cade, rimani entro due metri sullo stesso piano, senza ostacoli, per due secondi. Il compagno si rialza con metà vita. Se entrambi cadete la sfida finisce.

La partita usa un equipaggiamento iniziale uguale per entrambi, senza negozio, Bullet Cam o acquisti della campagna. Le eliminazioni valgono una sola volta per la squadra. La partita non modifica saldo, record o progressi della campagna.

## Come funziona

Il telefono che crea la stanza esegue la simulazione. L’altro invia comandi numerati. Il primo calcola collisioni, salute, movimenti, ostacoli distrutti, agguati, obiettivi e risultato. I messaggi di gioco viaggiano a 20 Hz con simulazione a 60 passi al secondo. Il secondo telefono interpola le posizioni confermate. La latenza può risultare più percepibile per chi entra.

| Componente | Responsabilità |
| --- | --- |
| [coop-link.js](build_apk/assets/coop-link.js) | Versione, personaggi, caricamento, ordine dei messaggi, pausa e chiusura |
| [coop-game.js](build_apk/assets/coop-game.js) e [combat.js](build_apk/assets/combat.js) | Due giocatori, simulazione e convalida dei comandi |
| [coop-replica.js](build_apk/assets/coop-replica.js) | Stato di nemici, oggetti, eventi, boss e animazioni del secondo telefono |
| [coop-relay.js](build_apk/assets/coop-relay.js) e [relay](relay/README.md) | Stanze su reti diverse, tramite WebSocket cifrato verso un server configurato |
| [LanBridge.java](native/src/it/atelier/ultimoturno/LanBridge.java) e [LanTransport.java](native/src/it/atelier/ultimoturno/LanTransport.java) | Sessione diretta sulla stessa rete IPv4 privata |

La pausa è condivisa. Una sospensione del gioco richiede la pausa per entrambi. Se la connessione si interrompe o il compagno non risponde per 20 secondi durante il gioco, occorre creare una nuova stanza. Le stanze sono temporanee. Il server inoltra i messaggi e può leggerli. Suoni, modelli e texture rimangono sui telefoni.

## Prove

Dalla radice del progetto esegui i test di simulazione e trasporto. Le due prove del server richiedono le [dipendenze del relay](relay/README.md) e Node.js 22 o successivo.

```sh
node tests/coop_ui.cjs
node tests/coop_wakeup.cjs
node tests/coop_combat.cjs
node tests/coop_replica.cjs
node tests/coop_link.cjs --game
python3 tests/java/check_coop.py
python3 -B relay/test_relay.py -v
node tests/coop_online.cjs
```

Per collaudare un rilascio, usare lo stesso APK su due telefoni. Provare prima sulla stessa rete e poi con un telefono su rete mobile e l’altro in Wi-Fi. Invertire i ruoli, controllare la rianimazione, distruggere un tavolo, superare il passaggio, vincere la sfida e verificare i salvataggi. Ripetere con una chiamata, una perdita di rete e un terzo tentativo di ingresso. Misurare il tempo dei fotogrammi, il traffico e la memoria per dieci minuti anche su un modello di fascia media.

## Estensioni successive

La ripresa dopo una disconnessione richiederà un invito temporaneo di rientro e un ripristino completo dello stato. Prima di estendere la co-op ad altri livelli servono prove sulle traversate, sull’ascensore, sulle fasi di Baal e sui due boss del Parlamento. Un’eventuale progressione cooperativa dovrà conservare premi separati e impedire accrediti doppi.
