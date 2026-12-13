# Stanze co-op per due giocatori

Il relay abbina due telefoni con un codice casuale di otto cifre. L'host simula la partita. Il processo mantiene in memoria le stanze e i contatori dei tentativi, senza database. Il riavvio chiude tutte le partite attive.

## Prova locale

Dalla radice del progetto, con Python 3.11 o successivo, un ambiente virtuale attivo e Node.js 22 o successivo per il test del client, installa la dipendenza ed esegui le prove.

```sh
python3 -m pip install -r relay/requirements.txt
python3 -B relay/test_relay.py -v
node tests/coop_online.cjs
HOST=127.0.0.1 python3 relay/server.py
```

Il server ascolta sulla porta indicata da `PORT`, normalmente 8080. Senza `HOST` ascolta su tutte le interfacce IPv4. Il controllo `GET /healthz` restituisce HTTP 200 con corpo `ok`. I test avviano istanze temporanee su porte locali libere.

Con Docker puoi usare questi comandi dalla radice.

```sh
docker build -t ultimo-turno-relay relay/
docker run --rm -p 127.0.0.1:8080:8080 ultimo-turno-relay
```

## Accesso da Internet

Usa una singola istanza dietro un reverse proxy HTTPS. Il proxy termina TLS e inoltra `wss://<dominio>/room` alla porta interna del relay conservando il percorso `/room` e l'header `Origin`. Abilita l'upgrade WebSocket e un timeout di inattività di almeno 120 secondi. Imposta limiti sulle connessioni in ingresso anche sul proxy. Mantieni privata la porta del relay. Nella build Android usa gli argomenti `--variant coop --relay-url wss://<dominio>/room`, sostituendo `<dominio>` con il nome pubblico del proxy.

Il server usa l'indirizzo della connessione per limitare i tentativi. Dietro un proxy imposta `TRUSTED_PROXY` all'indirizzo IP o alla rete CIDR del solo proxy. Il proxy deve sovrascrivere `X-Forwarded-For` con l'IP del client o aggiungerlo in coda. Il relay usa l'ultimo indirizzo solo se la connessione proviene dalla rete dichiarata. Altrimenti tutti i telefoni dietro quel proxy condividono lo stesso limite.

L'applicazione scrive su console solo la porta all'avvio. Anche sul proxy evita di registrare i dati dei messaggi. Il traffico in transito è leggibile dal gestore del relay. Comunica il codice soltanto al compagno di gioco. Il primo che entra occupa l'unico posto disponibile.

## Protocollo e limiti

- Il percorso WebSocket è `/room` senza parametri. L'origine ammessa è `https://appassets.androidplatform.net`. I client senza intestazione Origin possono collegarsi per le prove.
- Entro 8 secondi il primo messaggio deve essere `{"action":"create","version":1}` oppure `{"action":"join","version":1,"code":"01234567"}`. Il codice è una stringa per mantenere gli zeri iniziali.
- Il creatore riceve `{"event":"waiting","code":"01234567"}`. La stanza scade dopo 10 minuti di attesa. Quando entra il secondo giocatore ciascuno riceve `{"event":"connected","role":"host"}` o `{"event":"connected","role":"guest"}`. Prima dell'abbinamento gli errori riportano `event` uguale a `error` e una spiegazione in `message`.
- Dopo l'abbinamento il relay inoltra il testo originale. Ogni direzione ammette fino a 64 messaggi e 4 MiB al secondo. Un messaggio può occupare al massimo 131072 byte UTF-8. Il client invia anche segnali periodici durante le pause.
- La disconnessione di un giocatore o 100 secondi senza dati in una direzione chiudono entrambe le connessioni. Una scrittura bloccata scade dopo 3 secondi.
- La capacità è di 128 giocatori contemporanei, inclusi quelli in attesa. Uno stesso IP può occupare 16 connessioni e tentare 20 accessi al minuto.
