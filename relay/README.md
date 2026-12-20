# Stanze co-op per due giocatori

Il relay abbina due telefoni con un codice casuale di otto cifre. L'host simula la partita. Il processo mantiene in memoria le stanze e i contatori dei tentativi, senza database. Il riavvio chiude tutte le partite attive.

Per giocare via Internet senza costi la soluzione consigliata è il **relay su Cloudflare Workers** in [`relay-cf/`](../relay-cf/README.md): piano gratuito, pubblicazione da GitHub con un pulsante, stesso protocollo `UT/2.0/5`. Questo server Python resta l'alternativa per la rete locale, per un proprio server (self-host, Docker, Render) e per le prove. I due server sono intercambiabili: l'app non cambia.

## Prova locale

Dalla radice del progetto, con Python 3.11 o successivo, un ambiente virtuale attivo e Node.js 22 o successivo per il test del client, installa la dipendenza ed esegui le prove.

```sh
python3 -m pip install -r relay/requirements.txt
python3 -B relay/test_relay.py -v
node tests/coop_online.cjs
node tests/coop_resume.cjs
HOST=127.0.0.1 python3 relay/server.py
```

I test del gioco `tests/coop_open.cjs`, `tests/coop_resume.cjs` e `tests/coop_online.cjs` avviano questo server. Con `RELAY_CMD="node relay-cf/test/dev.cjs"` usano invece il relay Cloudflare in locale (serve `npm ci` in `relay-cf`).

Il server ascolta sulla porta indicata da `PORT`, normalmente 8080. Senza `HOST` ascolta su tutte le interfacce IPv4. Il controllo `GET /healthz` restituisce HTTP 200 con corpo `ok`. I test avviano istanze temporanee su porte locali libere.

Con Docker puoi usare questi comandi dalla radice.

```sh
docker build -t ultimo-turno-relay relay/
docker run --rm -p 127.0.0.1:8080:8080 ultimo-turno-relay
```

## Accesso da Internet

Usa una singola istanza dietro un reverse proxy HTTPS. Il proxy termina TLS e inoltra `wss://<dominio>/room` alla porta interna del relay conservando il percorso `/room` e l'header `Origin`. Abilita l'upgrade WebSocket e un timeout di inattività di almeno 160 secondi. Imposta limiti sulle connessioni in ingresso anche sul proxy. Mantieni privata la porta del relay. Nella build Android usa gli argomenti `--variant coop --relay-url wss://<dominio>/room`, sostituendo `<dominio>` con il nome pubblico del proxy.

Il server usa l'indirizzo della connessione per limitare i tentativi. Dietro un proxy imposta `TRUSTED_PROXY` all'indirizzo IP o alla rete CIDR del proxy; se i proxy sono più di uno, elenca tutte le reti separate da virgole. Ogni proxy deve aggiungere in coda a `X-Forwarded-For` l'indirizzo da cui riceve la richiesta. Solo se la connessione proviene da una rete dichiarata il relay risale la catena da destra, salta gli indirizzi fidati (al massimo 8) e usa il primo non fidato: le voci più a sinistra possono essere scritte dal client e vengono ignorate. Senza `TRUSTED_PROXY` tutti i telefoni dietro quel proxy condividono lo stesso limite.

Su Render, `render.yaml` imposta `TRUSTED_PROXY` alla rete privata `10.0.0.0/8` del bilanciatore e agli intervalli pubblicati di Cloudflare, che precede Render. Prima di un rilascio confronta l'elenco con https://www.cloudflare.com/ips/. Il controllo `GET /healthz` non cambia.

L'applicazione scrive su console solo la porta all'avvio. Anche sul proxy evita di registrare i dati dei messaggi. Il traffico in transito è leggibile dal gestore del relay. Comunica il codice soltanto al compagno di gioco. Il primo che entra occupa l'unico posto disponibile.

## Protocollo e limiti

- Il percorso WebSocket è `/room` senza parametri. L'origine ammessa è `https://appassets.androidplatform.net`. I client senza intestazione Origin possono collegarsi per le prove.
- Entro 8 secondi il primo messaggio deve essere `{"action":"create","version":1}` oppure `{"action":"join","version":1,"code":"01234567"}`. Il codice è una stringa per mantenere gli zeri iniziali.
- Il creatore riceve `{"event":"waiting","code":"01234567"}`. La stanza scade dopo 10 minuti di attesa. Quando entra il secondo giocatore ciascuno riceve `{"event":"connected","role":"host"}` o `{"event":"connected","role":"guest"}`. Prima dell'abbinamento gli errori riportano `event` uguale a `error` e una spiegazione in `message`.
- Dopo l'abbinamento il relay inoltra il testo originale. I messaggi di gioco sono array JSON; gli eventi del relay e i comandi di controllo sono oggetti JSON. Ogni direzione ammette fino a 64 messaggi e 4 MiB al secondo, con una riserva di 256 messaggi e 6 MiB per recuperare dopo uno stallo. Un messaggio può occupare al massimo 131072 byte UTF-8. Il client invia un segnale ogni 2 secondi, anche durante le pause.
- Il relay controlla il socket con un ping ogni 5 secondi e lo considera perso se la risposta non arriva entro 10. Una scrittura bloccata verso un telefono lento scade dopo 6 secondi; 150 secondi senza dati da un telefono chiudono il suo socket. Il relay Cloudflare non può inviare ping di protocollo: ripete invece `waiting`, `sync` o `reconnecting` ogni 40 secondi e scarta i campioni verso un telefono rimasto muto per 256 KiB (dettagli in [relay-cf](../relay-cf/README.md#comportamento)).
- `{"action":"leave"}` chiude subito la stanza per entrambi con il messaggio «Il compagno ha lasciato la stanza.».
- Gli errori temporanei («Troppi tentativi», «Server occupato») riportano anche `"retry": true`: un client in fase di rientro può ritentare con lo stesso biglietto.

## Rientro (resume v2)

Quando entrambi i primi messaggi di gioco sono `["hello",seq,["UT/2.0/5",...]]`, il relay invia a ciascun telefono `{"event":"ticket","ticket":"<64 cifre esadecimali>"}`, valido solo per quel posto. Da quel momento la perdita di un socket non chiude la stanza.

1. Il posto resta riservato per 90 secondi (`REJOIN_SECONDS`). Il compagno riceve `{"event":"reconnecting","ms":N}` e il relay scarta i messaggi di gioco.
2. Il telefono che ha perso la connessione apre un nuovo socket e invia, come primo messaggio, `{"action":"resume","version":2,"code":"01234567","role":"guest","ticket":"..."}`. Un socket ancora aperto per lo stesso posto viene sostituito.
3. Con entrambi i posti occupati il relay invia a tutti e due `{"event":"sync","id":G,"ms":N}`. Ciascun telefono risponde `{"action":"sync","id":G}`. Risposte vecchie o duplicate vengono ignorate.
4. Con le due conferme il relay invia `{"event":"resumed"}` e riprende a inoltrare i messaggi. Nuove cadute durante la barriera non prolungano la scadenza iniziale.
5. Senza rientro entro la scadenza la stanza termina con «Tempo di rientro scaduto. Crea una nuova stanza.». Un biglietto errato o scaduto riceve «Rientro non disponibile. Crea una nuova stanza.».

Il riavvio del processo perde le stanze e quindi anche i biglietti. Il relay Cloudflare invece le conserva in SQLite: dopo un riavvio i telefoni rientrano con i loro biglietti.

Solo il relay Cloudflare ha una quota giornaliera. A quota esaurita invia `{"event":"error","message":"Server gratuito: limite giornaliero raggiunto, riprova dopo l'1:00","quota":true,"reset":<ms>}` e chiude con 1008. Il client non ritenta e mostra il messaggio.
- La capacità è di 128 giocatori contemporanei, inclusi quelli in attesa. Uno stesso IP può occupare 16 connessioni e tentare 20 accessi al minuto.
