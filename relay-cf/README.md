# Server co-op gratuito su Cloudflare

Questa cartella contiene il server che abbina i due telefoni nella modalità **Co-op → Internet**. Gira su **Cloudflare Workers** con un **Durable Object**, nel piano gratuito. Non serve una carta di credito e non si paga nulla. Si comporta come il server Python in [`relay/`](../relay/README.md) e usa lo stesso protocollo `UT/2.0/5`. L'app non nota differenze.

La pubblicazione avviene da GitHub con un pulsante. Non serve installare niente sul computer.

## Guida passo passo

Servono una decina di minuti, una sola volta.

### 1. Crea un account Cloudflare gratuito

1. Apri <https://dash.cloudflare.com/sign-up> e registrati con email e password. Conferma l'email.
2. Non serve aggiungere un sito o un dominio. Non serve nemmeno una carta di credito: senza metodo di pagamento l'account resta nel piano gratuito.

### 2. Attiva il sottodominio `workers.dev`

1. Nel pannello Cloudflare apri **Workers e Pages** (in inglese *Workers & Pages*) dal menu a sinistra, nella sezione **Compute**.
2. Alla prima apertura Cloudflare chiede di scegliere un sottodominio, per esempio `mario-rossi`. Il server avrà un indirizzo come `ultimo-turno-relay.mario-rossi.workers.dev`.
3. Se la pagina propone di creare un'applicazione, puoi chiuderla: basta che il sottodominio risulti registrato.

Senza questo passaggio la pubblicazione fallisce con il messaggio «Registra il sottodominio workers.dev».

### 3. Copia l'Account ID

L'**Account ID** è una sequenza di 32 caratteri (lettere e numeri), per esempio `0123456789abcdef0123456789abcdef`.

- Si trova nella pagina **Workers e Pages**, colonna di destra, alla voce **Account ID**. Usa l'icona di copia.
- In alternativa apri la home dell'account, fai clic sui tre puntini accanto al nome dell'account e scegli **Copia ID account**.

L'Account ID non è segreto, ma lo salverai insieme al token.

### 4. Crea il token API

Il token permette a GitHub di pubblicare il server al posto tuo.

1. In alto a destra apri l'icona del profilo → **Profilo** (*My Profile*) → **Token API** (*API Tokens*) → **Crea token** (*Create Token*).
2. In fondo scegli **Crea token personalizzato** (*Create Custom Token*) → **Inizia** (*Get started*).
3. Compila così:
   - **Nome del token**: `Ultimo Turno relay`;
   - **Autorizzazioni** (*Permissions*): `Account` → `Workers Scripts` → `Edit` (*Modifica*). Non serve altro;
   - **Risorse account** (*Account Resources*): `Include` → il tuo account;
   - lascia vuoti filtro IP e scadenza, oppure imposta una scadenza lontana.
4. **Continua al riepilogo** → **Crea token**.
5. Copia subito il token: Cloudflare lo mostra **una sola volta**. Se lo perdi, ne crei uno nuovo.

Alternativa più semplice, con qualche permesso in più: al punto 2 scegli il modello **Edit Cloudflare Workers** (*Modifica Cloudflare Workers*), limita **Account Resources** al tuo account e in **Zone Resources** scegli **All zones from an account** con il tuo account.

Il token è una password. Non incollarlo in chat, nei file del progetto o nelle issue.

### 5. Salva i due segreti su GitHub

1. Apri il repository su GitHub → **Settings** → **Secrets and variables** → **Actions**.
2. Nella scheda **Secrets** premi **New repository secret** e crea:
   - `CLOUDFLARE_API_TOKEN` con il token del punto 4;
   - `CLOUDFLARE_ACCOUNT_ID` con l'Account ID del punto 3.
3. I nomi devono essere scritti esattamente così, in maiuscolo.

### 6. Pubblica il server

1. Su GitHub apri **Actions** → **Relay Cloudflare (gratuito)** → **Run workflow** → ramo **main** → **Run workflow**.
2. Dopo circa due o tre minuti l'esecuzione diventa verde. Il flusso prima prova il server su un computer di GitHub, poi lo pubblica.
3. Apri l'esecuzione: nel **riepilogo** (*Summary*) trovi l'indirizzo da usare, per esempio:

   ```
   wss://ultimo-turno-relay.mario-rossi.workers.dev/room
   ```

4. Verifica il server: apri nel browser lo stesso indirizzo con `https://` al posto di `wss://` e `/healthz` al posto di `/room`, cioè `https://ultimo-turno-relay.mario-rossi.workers.dev/healthz`. Deve comparire `ok`. Un sottodominio appena creato può richiedere qualche minuto.

Se il flusso si ferma con «Mancano i segreti», ricontrolla il punto 5. Se dice «Registra il sottodominio workers.dev», ricontrolla il punto 2. Con «Pubblicazione non riuscita», ricontrolla i permessi del token e l'Account ID.

### 7. Compila l'APK Online con il nuovo server

L'APK Online punta ancora al server su Render finché non gli indichi il nuovo indirizzo. Scegli **una** delle due strade:

- **Una volta per tutte (consigliato)**: **Settings** → **Secrets and variables** → **Actions** → scheda **Variables** → **New repository variable**. Nome `COOP_RELAY_URL`, valore l'indirizzo `wss://…/room` del punto 6. Va bene anche l'indirizzo `https://ultimo-turno-relay.mario-rossi.workers.dev`: la compilazione lo converte.
- **Solo per una compilazione**: incolla l'indirizzo nel campo **relay_url** quando avvii il flusso.

Poi apri **Actions** → **APK Android Cloud** → **Run workflow** → ramo **main** → variante **online**. Scarica l'artefatto e installa **lo stesso APK su entrambi i telefoni**. Il campo `relay_url` ha la precedenza sulla variabile.

Per aggiornare il server dopo una modifica del codice basta rilanciare il passo 6. L'indirizzo non cambia e non serve ricompilare l'APK. Una partita in corso durante l'aggiornamento al massimo si interrompe qualche secondo e riprende da sola.

## Limiti del piano gratuito

- **Circa 13 ore di partita al giorno in totale**, sommando tutte le stanze. Il piano gratuito concede 100.000 richieste al giorno al Durable Object, e una partita a due ne consuma circa 7.400 all'ora.
- Il contatore si azzera a mezzanotte UTC: **l'1:00** in Italia, **le 2:00** con l'ora legale.
- Poco prima del limite, a 92.000 richieste stimate, il server rifiuta le **nuove** stanze e i nuovi ingressi con codice. Così le partite già iniziate possono finire, compresi i rientri dopo un calo di rete.
- Oltre il limite il gioco mostra «Server gratuito: limite giornaliero raggiunto, riprova dopo l'1:00» (oppure «le 2:00» d'estate) fino all'azzeramento. Se si esaurisce la quota del Worker stesso, caso molto raro, l'app non riceve una risposta leggibile. Dopo tre tentativi falliti mostra «Server non raggiungibile: forse è stato raggiunto il limite giornaliero gratuito…».
- **Senza un metodo di pagamento non si paga mai**: al limite il servizio si ferma fino al giorno dopo.
- Massimo 128 giocatori collegati e 128 stanze contemporaneamente, ben oltre ciò che la quota giornaliera permette.

## Alternative

- **Server Python** ([`relay/`](../relay/README.md)): per la rete locale, per un proprio server o per le prove. È intercambiabile con questo.
- **Render** ([`render.yaml`](../render.yaml)): resta nel repository come alternativa. La guida è in [build/COOP.md](../build/COOP.md#alternativa-render).

---

## Parte tecnica

### Struttura

| File | Contenuto |
| --- | --- |
| `wrangler.jsonc` | Worker `ultimo-turno-relay`, binding `RELAY` → classe `Relay`, migrazione `new_sqlite_classes` (obbligatoria sul piano Free), `workers_dev: true`. Nessuna variabile in produzione. |
| `src/index.js` | Worker senza stato (healthz, percorso, Origin, upgrade, rifiuto se il Durable Object non risponde) ed `export class Relay`: tutte le stanze in un solo Durable Object (`idFromName("relay-v1")`, `locationHint: "weur"`). |
| `src/quota.js` | `quotaText(now)` e `nextReset(now)`, copiati in `build_apk/assets/coop-relay.js`. |
| `test/dev.cjs` | Avvia `wrangler dev` su `127.0.0.1` con una porta libera e uno storage temporaneo nuovo, poi stampa `Relay pronto sulla porta N`. |
| `test/*.test.cjs` | Prove black-box su socket reali (`npm test`). |

Versioni fissate in `package.json`: `wrangler 4.176.0`, `ws 8.23.4`. `node_modules/` e `.wrangler/` non vanno nel repository.

### Comportamento

È il porting 1:1 di `relay/server.py`. Restano uguali costanti, testi d'errore, codici di chiusura (1000, 1003, 1008, 1009), ticket, barriera `sync`, pausa da 600 s, limiti per IP e per posto. Il protocollo è descritto in [relay/README.md](../relay/README.md#protocollo-e-limiti). Differenze imposte da Cloudflare:

- **IP**: si usa `CF-Connecting-IP`, scritto dall'edge di Cloudflare. `X-Forwarded-For` e `TRUSTED_PROXY` non servono. Gli IPv6 contano per prefisso `/64`.
- **WebSocket Hibernation API**: `ctx.acceptWebSocket`, stato del socket in `serializeAttachment`, stanze in SQLite (`rooms`, `usage`), scritte solo alle transizioni. Un solo alarm gestisce scadenze, timeout del primo messaggio (8 s), inattività (150 s) e keepalive. Niente `setTimeout`: a stanza ferma il Durable Object si iberna e non consuma durata. Dopo un riavvio le stanze tornano da SQLite e i telefoni rientrano con i ticket.
- **Keepalive** ogni 40 s: un host in attesa riceve di nuovo `{"event":"waiting","code":C}`, una barriera ripete `sync` o `reconnecting`. Servono perché Cloudflare chiude i WebSocket senza traffico e un Durable Object non può inviare ping di protocollo. Il client 2.0 tollera il `waiting` ripetuto.
- **Lettore lento**: un socket lato server non espone il buffer di scrittura. Un posto che non invia nulla mentre riceve 256 KiB perde i campioni (`["frame",`, `["input",`), mai i messaggi importanti. Torna a riceverli al suo primo messaggio.
- **Quota**: se il Durable Object non risponde per esaurimento della quota, il Worker invia `{"event":"error","message":"Server gratuito: …","quota":true,"reset":<ms>}` e chiude con 1008. Ogni altro errore riceve `Server occupato. Riprova più tardi.` con `retry:true`.

### Prove locali

Con Node.js 20 o successivo:

```sh
cd relay-cf
npm ci
npm test                                   # usage.test, relay.test, quota.test, keepalive.test (circa 1 minuto)
node test/dev.cjs                          # server locale; con PORT=8787 una porta fissa
```

Le stesse prove end-to-end del gioco girano contro questo server indicando il comando in `RELAY_CMD`. Senza la variabile si usa il server Python. Dalla radice del progetto:

```sh
RELAY_CMD="node relay-cf/test/dev.cjs" node tests/coop_open.cjs
RELAY_CMD="node relay-cf/test/dev.cjs" node tests/coop_resume.cjs
RELAY_CMD="node relay-cf/test/dev.cjs" node tests/coop_online.cjs
```

Variabili solo di prova, passate con `--var` da `test/dev.cjs` e mai pubblicate:

- `RELAY_TIME_SCALE` → `TIME_SCALE`, moltiplica tutti i tempi;
- `RELAY_SOFT_LIMIT` → `SOFT_DAILY_LIMIT`;
- `RELAY_FORCE_QUOTA=1` → `TEST_FORCE_QUOTA`;
- `RELAY_TEST_HOOKS=1` → `TEST_HOOKS`, che attiva `/__stats`, `/__quota` e l'header `X-Test-Peer` per simulare IP diversi.

In locale `wrangler dev` accetta un `CF-Connecting-IP` scritto dal client. In produzione l'edge di Cloudflare lo sovrascrive sempre.

### Da verificare dopo il primo deploy reale

1. Il testo esatto dell'eccezione del Durable Object a quota esaurita. Oggi il Worker lo riconosce con `isQuotaFailure` in `src/quota.js` (`free tier`, `daily limit`, `for the day`, `quota`; esclusi reset, timeout, memoria e CPU, che restano «Server occupato» con nuovo tentativo). Annotarlo qui alla prima occorrenza.
2. Un host in attesa per 5 minuti non deve perdere il socket. Serve a verificare il timeout di inattività di Cloudflare e il keepalive di 40 s.
3. Una partita di 20 minuti tra Wi-Fi e rete mobile, con un cambio di rete a metà. Il rientro deve riuscire entro 90 s.
