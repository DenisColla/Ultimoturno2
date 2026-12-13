# Ultimo Turno · Piano co-op per due giocatori

**Proposta da provare nel primo livello della villa.** Due persone giocano da telefoni Android anche su reti diverse, senza tenere acceso un computer personale. La modalità singola resta disponibile offline. Questo documento descrive il lavoro futuro. La versione attuale non apre connessioni di gioco.

## Prima partita

1. Nel menu **Co-op → Crea stanza** il primo giocatore sceglie il personaggio e riceve un codice casuale di otto caratteri da condividere.
2. Il compagno sceglie **Entra con codice**. La stanza è privata, accetta due posti e chiude l’invito al secondo ingresso o dopo dieci minuti.
3. I telefoni confrontano versione del protocollo, contenuti e regole. Se differiscono, mostrano «Aggiornate entrambi il gioco» prima di caricare la mappa.
4. Ciascuno conferma **Pronto**. Dopo il caricamento su entrambi i telefoni parte un conto alla rovescia di tre secondi. Un indicatore mostra posizione, salute e stato del compagno.

## Come collegare i telefoni

Per il prototipo consiglio un piccolo servizio online sempre raggiungibile che gestisca le stanze e inoltri i messaggi tramite WebSocket cifrato (WSS). Serve uno spazio di hosting. I due telefoni si collegano in uscita. Limitare i tentativi sul codice, scartare i messaggi malformati e assegnare a ogni partecipante un token temporaneo per rientrare nel proprio posto.

Il telefono che crea la stanza ospita la simulazione. Il compagno invia i propri comandi numerati. Il primo telefono convalida movimento, azioni e tempi di recupero per entrambi, decide danni, bersagli, raccolte e risultato. Questa scelta è adatta alle partite private fra amici. L’ospitante ha un vantaggio di latenza e può alterare la sessione. Tenere separati i risultati co-op da classifiche ed economia della campagna singola.

| Modulo | Primo intervento |
| --- | --- |
| `native/AndroidManifest.xml`, `GameActivity.java`, `build/android.py` | La versione attuale blocca la rete e la build verifica l’assenza di permessi. Predisporre una variante co-op con il solo permesso aggiuntivo `INTERNET`. Gestire il collegamento in codice Android con destinazione fissa. Conservare il blocco di rete della WebView e scambiare messaggi solo con la pagina locale verificata da `AssetOrigin`. Verificare anche la variante offline. |
| `main.js`, `ui.js` | Separare comandi, simulazione e visualizzazione. Aggiungere stanza, conferme di caricamento e gestione del ritorno in primo piano. |
| `combat.js`, `boss-encounters.js`, `worlds.js` | Separare lo stato personale dei due giocatori dalle regole comuni. Assegnare identificatori stabili a nemici, oggetti e cambiamenti dello scenario. |
| `actors.js`, `voice-space.js`, `arcade-fx.js` | Animare il compagno. Calcolare localmente posizione sonora, schizzi e dettagli grafici secondo il profilo Alta o Bassa di ciascun telefono. |

## Regole condivise proposte

- **Squadra.** Niente fuoco amico. Ogni zombie punta il giocatore vivo raggiungibile più vicino, con un breve intervallo prima di cambiare bersaglio. Un alleato a terra può essere rianimato restando accanto a lui per due secondi. Se entrambi cadono la partita termina.
- **Nemici.** Mantenere la quota della campagna e un solo boss per livello. L’ospitante sceglie `ambushSeed`, invia posizioni e stato degli otto corpi e attiva ciascun agguato una sola volta quando uno dei due si avvicina o colpisce direttamente il corpo. I risvegli restano extra. Sincronizzare inizio e fine della mutazione Élite, salute, ingresso e fasi del boss, compresa la trasformazione di Baal.
- **Ricompense.** L’eliminazione regolare vale una volta per la squadra. Le soglie personali seguono chi l’ha ottenuta. Dividere i Lek, assegnare cibo e munizioni al primo prelievo convalidato. Conservare sblocchi e saldo co-op separatamente per ciascun telefono, una sola volta per partita e livello completato.
- **Avanzamento.** Quote e porte sono comuni. Per l’ascensore e le uscite attendere entrambi, indicando chi manca. Dopo la vittoria entrambi confermano il passaggio, vedono la transizione e attendono la nuova sincronizzazione. Nel prototipo disattivare la Bullet Cam e i rallentamenti globali per evitare di interrompere il compagno.

## Sincronizzazione e ripresa

Mantenere la simulazione a 60 passi al secondo e inviare i comandi e le variazioni di stato a 20 Hz. Mostrare subito i movimenti locali, correggerli gradualmente con lo stato confermato e interpolare quelli remoti con circa 100 ms di margine. Trasmettere uno stato completo all’avvio e al rientro. Numerare gli eventi per ignorare duplicati e messaggi del livello precedente. Riutilizzare i buffer e scartare gli aggiornamenti di posizione superati prima dell’invio. Tenere texture, suoni e particelle sui telefoni.

Il menu di pausa richiede conferma reciproca. In caso di chiamata, perdita di rete o sospensione, bloccare i comandi e congelare la partita per un massimo di 20 secondi. Al rientro ripristinare lo stato e ripartire insieme. Alla scadenza tornare alla stanza senza duplicare premi. Se l’ospitante ha perso lo stato, ricominciare il livello interrotto.

## Ordine di sviluppo e criteri di prova

1. **Due giocatori simulati sulla villa.** Verificare che due colpi simultanei sullo stesso nemico producano una sola eliminazione, che la quinta eliminazione apra il passaggio e la decima faccia entrare un solo boss. Ripetere con agguati ancora vivi.
2. **Due telefoni, Wi-Fi e rete mobile.** Provare codici scaduti, terzo ingresso, caricamenti di durata diversa, rianimazione, disconnessione e rientro. Con 150 ms di latenza di andata e ritorno e il 2% di perdita simulata, controllare che salute, quota e inventari tornino a coincidere.
3. **Prova di carico ed estensione.** Provare dieci minuti col telefono meno potente in Bassa, anche come ospitante. Obiettivo iniziale di almeno 30 FPS con il 95% dei fotogrammi entro 33,3 ms. Misurare traffico e memoria. Poi estendere alle altre mappe e collaudare traversate, ascensore, Baal e fine campagna.
