# Ultimo Turno 1.6.2 · Suono

## La bandiera

Il menu riprende le prime 24 battute in 2/4 di **Arnaout, The Albanian Dance** in Edward Jones, *Lyric Airs*, Londra, 1804, p. 14. Lo spartito e il basso pubblicati da Jones sono di pubblico dominio. La [scansione storica](https://upload.wikimedia.org/wikipedia/commons/1/1b/Edward_Jones,_Lyric_Airs-_consisting_of_Specimens_of_Greek,_Albanian,_Walachian,_Turkish,_Arabian,_Persian,_Chinese,_and_Moorish_National_Songs_and_Melodies_%28IA_jones_lyric_airs_1805%29.pdf#page=46) riporta la data sul frontespizio. La pagina a stampa corrisponde alla pagina 46 del PDF.

La traccia del gioco è un adattamento strumentale della melodia e del basso di questa edizione. Il generatore abbassa di un’ottava la voce superiore e riduce i raddoppi del basso. Simula due corde pizzicate, un registro grave e le risonanze della cassa. Non utilizza registrazioni o edizioni moderne. A 84 pulsazioni al minuto, la ripetizione dura circa 34,29 secondi. Le code di risonanza proseguono oltre il punto di giunzione.

Per rigenerare la traccia usare `python tools/render_arnaout.py`. Il percorso è `build_apk/assets/audio-music/arnaout.ogg`. Lo script fa parte della procedura di generazione e verifica delle risorse. Se si cambia il rendering, aggiornare dimensioni, durata e impronta nel manifesto prima di eseguire `python tools/check_project.py`.

Il video introduttivo resta muto. La musica entra nei 900 ms della transizione dal nero alla bandiera. Nella WebView del gioco le risorse sono locali e la riproduzione è abilitata all’avvio. Se il browser sospende l’audio, il primo gesto consente di riprenderlo. Il cambio di pannello non riavvia la traccia. Durante il caricamento la traccia resta in ascolto fino alla partenza effettiva, inclusa l’attesa del compagno. A quel punto si attenua in 760 ms mentre la musica del livello entra in 860 ms. La pausa sospende la musica del livello senza richiamare la bandiera.

## Musica dei livelli

Tre tracce sincronizzate seguono il pericolo: esplorazione, orda, boss. Regole e strumenti in [LUCE_E_MUSICA.md](LUCE_E_MUSICA.md).

## Formato

Le 138 registrazioni sono in Ogg Opus, 7,6 MB in tutto. La frequenza originale e il numero di canali restano nei metadati. `audio-decode.js` decodifica alla frequenza della registrazione, senza ricampionarla due volte, e raccorda il punto di giunzione delle tracce in ciclo. I buffer arrivano al mixer e a `voice-space.js` come prima, quindi posizione, filtro e riverbero non cambiano.

Per aggiungere una registrazione: copiare il WAV nella cartella, eseguire `python tools/compress_audio.py` e poi `python tests/audio_codec.py`, che controlla che ogni file si decodifichi intero e alla sua frequenza.

## Effetti

- Il clic di 65 ms è attivato dalla conferma del pulsante, anche con tastiera. Ignora i pulsanti disabilitati e i trascinamenti senza clic. I suoni di combattimento non dipendono da questo clic.
- La capriola usa un fruscio e un appoggio. Il contatto della lama aggiunge un colpo smorzato, una sola volta per gruppo di impatti ravvicinati. Il soccorso in co-op si chiude con un respiro quando i due compagni sono di nuovo in piedi.
- La distruzione effettiva di un oggetto attiva un suono di vetro, legno, imbottitura, ceramica o metallo. La caduta contemporanea di più oggetti dello stesso materiale privilegia il più vicino. I crolli strutturali mantengono il suono già presente.
- Un primo innesco segue il punto sulla bandiera. Al 25% di danno la fiamma si estende e la sorgente torna progressivamente al centro. La pausa arresta il fuoco sonoro. La ripresa mantiene la fase di combustione.
- La posizione dell’ascoltatore e l’orientamento della visuale regolano volume, filtro e posizione stereo a 20 Hz. Per le rotture il ritardo include la distanza. Il sistema riusa cinque voci per gli impatti e una per il fuoco, senza cambiare il protocollo di rete.

## Impostazioni locali

**Audio e volumi** separa musica, voci, effetti e ambiente. Le percentuali agiscono dopo le dissolvenze e il posizionamento spaziale. A 100% ogni canale mantiene il livello originale. Muto conserva le percentuali e Ripristina riattiva l’audio al 100%. Al rilascio del cursore si ascolta un breve esempio. Per la musica, in home si ascolta direttamente la traccia già avviata.

**Visuale e sottotitoli** offre tre intensità di scuotimento. La preferenza di sistema per il movimento ridotto ha la precedenza. La Bullet Cam si può disattivare in singolo. In co-op resta sempre disattivata.

Il valore iniziale dei sottotitoli è **Solo boss**. Con **Tutti** il riquadro riporta anche le battute dei protagonisti e dei cinque zombie parlanti, nella lingua della registrazione. I tempi e le trascrizioni a orecchio sono in `access.js`, mentre per i boss con frasi multiple il testo arriva dal roster. Con più voci simultanee il riquadro privilegia il boss, poi i protagonisti, poi lo zombie più vicino. La freccia facoltativa segue la direzione della sorgente rispetto alla visuale. I sottotitoli funzionano anche con volume zero o Muto.

Le scelte sono memorizzate su ciascun dispositivo nella chiave `turno.access.1`.

## Prove ripetibili

Eseguire dalla radice con Node e, per le ultime due prove, Python con Playwright e Chromium installati.

```sh
node tests/menu_sound.cjs
node tests/environment_sfx.cjs
node tests/skanderbeg_actor.cjs
node tests/sword_combat.cjs --baal
node tests/coop_sword.cjs
node tests/coop_online.cjs
node tests/access.cjs
python tests/access.py
python tests/menu_audio.py
```

Per l’ascolto finale provare uno smartphone con altoparlanti, uno con cuffie e, in co-op, collocare i due personaggi a distanze diverse dalla stessa rottura. Controllare anche la sospensione dell’app, il ritorno alla bandiera e il passaggio al livello successivo.
