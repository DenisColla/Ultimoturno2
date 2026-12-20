# Ultimo Turno Co-op per Android

La variante `online` usa il pacchetto `it.atelier.ultimoturno.online` e il nome **Ultimo Turno Online**. Include la modalità Wi-Fi locale e un server Internet: quello indicato con `relay_url` o `COOP_RELAY_URL`, consigliato il [server gratuito su Cloudflare](#server-online-gratuito-cloudflare); senza indirizzo, il server di serie `wss://ultimo-turno-coop.onrender.com/room`. La variante `coop` si installa come **Ultimo Turno Co-op** (`it.atelier.ultimoturno.coop`) e richiede un indirizzo esplicito per Internet. Solo queste due varianti richiedono `android.permission.INTERNET`. Le altre restano offline. Ogni pacchetto conserva i propri salvataggi.

## Giocare da due case diverse

In [APK Android Cloud](https://github.com/Deno95/Ultimo-Turno1/actions/workflows/android.yml) usa **Run workflow → main → online**. Installa lo stesso APK **Ultimo-Turno-Online** su entrambi i telefoni. Apri **Co-op → Internet** e scegli il livello. Uno crea la stanza, l’altro entra con le otto cifre. La [campagna](../SPEC_COOP.md) comprende tredici livelli. Il computer di casa può rimanere spento.

## Server online gratuito (Cloudflare)

Il server consigliato gira su Cloudflare Workers nel piano gratuito, senza carta di credito e senza costi. Si pubblica da GitHub con un pulsante. La guida completa, passo passo, è in [relay-cf/README.md](../relay-cf/README.md). In breve:

1. Crea un account gratuito su [Cloudflare](https://dash.cloudflare.com/sign-up). Apri una volta **Workers e Pages** e scegli il sottodominio `….workers.dev`.
2. Copia l'**Account ID** (colonna destra di **Workers e Pages**). Crea un **token API** personalizzato con il solo permesso `Account → Workers Scripts → Edit`, limitato al tuo account.
3. Su GitHub, in **Settings → Secrets and variables → Actions → Secrets**, crea `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`.
4. Avvia **Actions → Relay Cloudflare (gratuito) → Run workflow**. Alla fine copia l'indirizzo `wss://ultimo-turno-relay.<sottodominio>.workers.dev/room` dal riepilogo. Lo stesso indirizzo con `https://` e `/healthz` deve rispondere `ok` nel browser.
5. Salva l'indirizzo nella variabile di repository `COOP_RELAY_URL` (**Settings → Secrets and variables → Actions → Variables**), oppure incollalo nel campo **relay_url**. Va bene anche l'indirizzo `https://….workers.dev`: la compilazione lo converte in `wss://…/room`.
6. Compila **APK Android Cloud → online** e installa lo stesso APK sui due telefoni.

Il piano gratuito consente circa 13 ore di partita al giorno in totale. Il contatore si azzera all'1:00, alle 2:00 con l'ora legale. Oltre il limite il gioco mostra «Server gratuito: limite giornaliero raggiunto, riprova dopo l'1:00» e non si paga nulla. Per aggiornare il server basta rilanciare il flusso del punto 4: l'indirizzo non cambia.

## Alternativa: Render

1. Apri [Configura su Render](https://render.com/deploy?repo=https://github.com/Deno95/Ultimo-Turno1) e accedi. Verifica che il repository sia **Deno95/Ultimo-Turno1**, il piano **Free** e la regione **Frankfurt**. Controlla le [quote del piano](https://render.com/docs/free) prima di confermare. Per una prova evita di aggiungere metodi di pagamento. Il file [render.yaml](../render.yaml) configura una singola istanza del server, senza database. Gli aggiornamenti del codice richiedono un nuovo deploy manuale.
2. Quando il servizio risulta attivo, copia il suo indirizzo pubblico HTTPS, per esempio `https://nome-assegnato.onrender.com`. Nel browser aggiungi `/healthz` alla fine dell’indirizzo per verificare che risponda `ok`. Copia solo l’indirizzo di base, senza `/healthz`, link al pannello, token o password.
3. Apri [APK Android Cloud](https://github.com/Deno95/Ultimo-Turno1/actions/workflows/android.yml) e scegli **Run workflow**, ramo **main**, variante **coop**. Incolla l’indirizzo HTTPS del servizio nel campo facoltativo del server. La compilazione converte il dominio Render (come quello `workers.dev` di Cloudflare) nel percorso WSS richiesto. Per un server alternativo inserisci direttamente `wss://nome.dominio/room` e segui la [guida del relay](../relay/README.md).
4. Scarica **Ultimo-Turno-Coop** dagli artefatti dell’esecuzione, estrai `Ultimo-Turno-Coop.apk` e installa lo stesso file sui due dispositivi. Il download resta disponibile per sette giorni. Leggi la nota sulla firma prima di sostituire una versione installata.
5. Sul primo telefono scegli **Co-op → Internet → Crea stanza**. Comunica il codice di otto cifre al compagno. Sul secondo scegli **Co-op → Internet → Entra con codice**. Per la prova usa il Wi-Fi su un telefono e la rete mobile sull’altro. Al primo avvio dopo una pausa il client può attendere fino a 90 secondi. Dopo l’apertura della stanza l’invito dura dieci minuti.

Per riutilizzare l’indirizzo nelle compilazioni successive puoi impostare la variabile del repository `COOP_RELAY_URL` in **Settings → Secrets and variables → Actions → Variables**. Il campo del flusso ha precedenza sulla variabile. Se entrambi sono vuoti, la variante **coop** abilita solo la rete locale. La variante predefinita **cloud** rimane offline.

La firma segue la [procedura Cloud](COMPILAZIONE.md). Una chiave temporanea nuova richiede di reinstallare la variante interessata, con perdita dei suoi salvataggi. Cambiare l’indirizzo del relay richiede una nuova compilazione. L’esecuzione del flusso non pubblica un server.

## Come preparare le due modalità

Seguire la [guida Android](COMPILAZIONE.md) usando `--variant online` oppure `--variant coop` e un nome APK distinto. Entrambi i telefoni devono avere la stessa versione del gioco.

- **Wi-Fi locale** è disponibile anche senza configurare un servizio. Collegare i due telefoni alla stessa sottorete IPv4 privata. Nel menu Co-op, uno crea la stanza e comunica all’altro l’indirizzo visualizzato e il codice di otto cifre, inclusi eventuali zeri iniziali. Anche un hotspot può funzionare se consente il traffico tra i dispositivi. Le reti ospiti con isolamento dei client possono impedire la connessione.
- **Internet** richiede un relay già pubblicato e raggiungibile da entrambi: il [server Cloudflare](../relay-cf/README.md), Render o il [server Python](../relay/README.md). Aggiungere alla compilazione `--relay-url wss://relay.example/room` usando il dominio reale del servizio, oppure `--relay-url https://nome.sottodominio.workers.dev`. È ammessa anche una porta esplicita, per esempio `wss://relay.example:8443/room`. L’indirizzo è pubblico nel pacchetto, fisso e senza credenziali. Questa opzione non avvia il server. Per `online` il parametro sostituisce il server di serie. Per `coop` abilita la modalità Internet.

Il codice della stanza locale dura fino a dieci minuti e si consuma al primo ingresso. Il telefono che ospita accetta un solo compagno sulla porta TCP 38471. Dopo cinque tentativi non riusciti occorre aprire una nuova stanza. Usare una rete fidata. Il controllo versione e la verifica reciproca del codice usano due sfide casuali e HMAC-SHA256. I messaggi di gioco successivi sulla LAN viaggiano in chiaro. La modalità Internet usa WebSocket su TLS attraverso il relay.

## Collegamento con il gioco

Il bridge `window.TurnoLAN` è disponibile nelle due varianti di rete. L’Activity abilita le sessioni dopo la verifica della pagina del gioco. Le risorse web sono locali. Con un relay configurato, la politica della pagina consente la connessione WSS al solo endpoint indicato durante la compilazione.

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

Dalla radice del progetto, `python3 tests/java/check_coop.py` verifica i manifest generati, gli indirizzi ammessi, il controllo di versione, il codice, il trasferimento bidirezionale e la riapertura di una stanza mediante due socket JVM in loopback. Non richiede l’SDK Android. Prima della distribuzione verificare su due telefoni reali la partita Wi-Fi, il ritorno dal menu di pausa, l’uscita di un giocatore e la riapertura della stanza. Per Internet ripetere su reti distinte con un relay configurato. Le prove del server Cloudflare sono descritte in [relay-cf/README.md](../relay-cf/README.md#prove-locali); `tests/coop_relay_quota.cjs` verifica i messaggi di quota nel client.
