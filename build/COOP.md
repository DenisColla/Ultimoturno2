# Ultimo Turno Co-op per Android

La variante `coop` si installa come **Ultimo Turno Co-op** (`it.atelier.ultimoturno.coop`). I salvataggi appartengono a questa installazione. Solo il suo manifest generato richiede `android.permission.INTERNET`. Le varianti `standard`, `test` e `cloud` restano offline, senza interfaccia di rete JavaScript.

## Compilare da GitHub Actions

1. Per abilitare Internet, pubblicare il [server delle stanze](../relay/README.md) su un indirizzo WSS raggiungibile da entrambi i telefoni. In **Settings → Secrets and variables → Actions → Variables → New repository variable** impostare `COOP_RELAY_URL` con l’indirizzo pubblico del servizio. Il formato è `wss://relay.example/room`, dove `relay.example` va sostituito con il dominio reale. Usare un nome DNS in minuscolo. Non inserire password, token o altri segreti. Lasciare la variabile vuota per usare solo la rete locale.
2. In **Actions → APK Android Cloud → Run workflow** scegliere il ramo e selezionare **coop** nel campo **Variante Android**. L’opzione predefinita **cloud** continua a produrre il pacchetto offline `Ultimo-Turno-Cloud` e ignora la variabile del relay.
3. Al termine scaricare **Ultimo-Turno-Coop** dagli artefatti dell’esecuzione, estrarre `Ultimo-Turno-Coop.apk` e installare lo stesso file sui due dispositivi. Il download resta disponibile per sette giorni.

La firma segue la [procedura Cloud](COMPILAZIONE.md). Una chiave temporanea nuova richiede di reinstallare la variante interessata, con perdita dei suoi salvataggi. Cambiare l’indirizzo del relay richiede una nuova compilazione. L’esecuzione del flusso non pubblica un server.

## Come preparare le due modalità

Seguire la [guida Android](COMPILAZIONE.md) usando `--variant coop` e un nome APK distinto. Entrambi i telefoni devono avere la stessa versione del gioco.

- **Wi-Fi locale** è disponibile anche senza configurare un servizio. Collegare i due telefoni alla stessa sottorete IPv4 privata. Nel menu Co-op, uno crea la stanza e comunica all’altro l’indirizzo visualizzato e il codice di otto cifre, inclusi eventuali zeri iniziali. Anche un hotspot può funzionare se consente il traffico tra i dispositivi. Le reti ospiti con isolamento dei client possono impedire la connessione.
- **Internet** richiede un relay già pubblicato e raggiungibile da entrambi. Aggiungere alla compilazione `--relay-url wss://relay.example/room` usando il dominio reale del servizio. È ammessa anche una porta esplicita, per esempio `wss://relay.example:8443/room`. L’indirizzo è pubblico nel pacchetto, fisso e senza credenziali. Questa opzione non avvia il server. Senza configurazione la modalità Internet resta disabilitata.

Il codice della stanza locale dura fino a dieci minuti e si consuma al primo ingresso. Il telefono che ospita accetta un solo compagno sulla porta TCP 38471. Dopo cinque tentativi non riusciti occorre aprire una nuova stanza. Usare una rete fidata. Il controllo versione e la verifica reciproca del codice usano due sfide casuali e HMAC-SHA256. I messaggi di gioco successivi sulla LAN viaggiano in chiaro. La modalità Internet usa WebSocket su TLS attraverso il relay.

## Collegamento con il gioco

Il bridge `window.TurnoLAN` è disponibile solo nella variante dedicata. L’Activity abilita le sessioni dopo la verifica della pagina del gioco. Le risorse web sono locali. Con un relay configurato, la politica della pagina consente la connessione WSS al solo endpoint indicato durante la compilazione.

| Metodo | Utilizzo |
| --- | --- |
| `host()` | Apre una stanza LAN in modo asincrono. |
| `join(ip, code)` | Tenta l’accesso LAN con due stringhe. |
| `send(text)` | Accoda un messaggio UTF-8 da 1 a 131072 byte. Restituisce `false` se la sessione non è pronta, la coda è piena o la dimensione non è valida. |
| `close()` | Annulla la sessione e svuota le code, senza inviare eventi locali di chiusura. |
| `relayUrl()` | Restituisce l’indirizzo WSS configurato o la stringa vuota. |

Gli eventi passano in ordine a `window.UTCoop.receive(kind, text)`. Entrambi gli argomenti sono stringhe. Il metodo interno `poll()` consegna i dati al solo ciclo di lettura del bridge.

| Evento | Contenuto di `text` |
| --- | --- |
| `waiting` | Oggetto JSON serializzato con `ip` e `code` |
| `connected` | `host` o `guest` |
| `data` | Testo inviato dal compagno |
| `closed` | Messaggio da mostrare se la sessione termina per errore o uscita del compagno |

Il trasporto locale usa una coda di 16 messaggi per direzione, lettura e scrittura su due thread separati, cinque secondi per la connessione e 100 secondi di inattività prima della chiusura. Il gioco concede 90 secondi al primo caricamento e interrompe la partita dopo 20 secondi senza risposta. Alla distruzione dell’Activity i socket vengono chiusi.

## Verifica

Dalla radice del progetto, `python3 tests/java/check_coop.py` verifica i manifest generati, gli indirizzi ammessi, il controllo di versione, il codice, il trasferimento bidirezionale e la riapertura di una stanza mediante due socket JVM in loopback. Non richiede l’SDK Android. Prima della distribuzione verificare su due telefoni reali la partita Wi-Fi, il ritorno dal menu di pausa, l’uscita di un giocatore e la riapertura della stanza. Per Internet ripetere su reti distinte con un relay configurato.
