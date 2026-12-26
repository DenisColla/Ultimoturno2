# Colpi, telecamera e comandi

Regole della Fase 2. I numeri stanno in cima ai moduli indicati.

## Reazioni ai colpi · `combat-reactions.js`

| Zona | Effetto |
|---|---|
| Gambe | Inciampo: il nemico si piega e rallenta. I corridori perdono lo slancio |
| Spalle e braccia | Il busto gira e la preparazione dell’attacco si interrompe |
| Testa | Scatto all’indietro e l’accessorio vola via: occhiali, parrucchino, cappello, auricolare |

- Valgono per gli zombie comuni. Boss ed Élite conservano le loro animazioni.
- L’accessorio dipende da aspetto e numero del nemico, quindi è lo stesso sui due telefoni. Al massimo 8 oggetti in volo, sempre gli stessi 8 modelli.
- Chi cade conserva per circa mezzo secondo un po’ di tono muscolare (`ragdoll.js`, `tone`), poi si affloscia.
- Co-op: replica 4 (`coop-replica.js`) e `GAME` 3 (`coop-link.js`). I due telefoni devono avere la stessa versione. Il protocollo di trasporto non cambia, perché lo controlla il relay.

## Telecamera · `camera-feel.js`

- Il campo visivo si stringe quando spari o miri e si allarga in corsa e nei fendenti larghi (Kaiten, Arashi). Riposo: 54°.
- La scossa segue la direzione del colpo e rispetta la regolazione delle scosse in Impostazioni.
- **Micro hit-stop**: 38 ms sui colpi letali alla testa, 50 ms sulla parata perfetta, 46 ms sul taglio ritardato, mai più di uno ogni 0,28 s. Assente in co-op e durante la Bullet Cam.
- La Bullet Cam scatta ogni 18–26 uccisioni invece di 10–15 e dura meno. Per i boss resta com’era.

## Vibrazione · `haptics.js`, `HapticPatterns.java`, `HapticBridge.java`

La pagina manda un nome e una forza da 0 a 100. I 17 andamenti sono in Java e usano, in ordine, primitive aptiche, ampiezza variabile o semplici impulsi secondo il telefono. Un nome nuovo va aggiunto in entrambe le tabelle: `tests/controls.cjs` le confronta. Con il controller in uso vibra il controller.

## Controller · `gamepad.js`

| Azione | Xbox | PlayStation |
|---|---|---|
| Fuoco, attacco con la spada | RT | R2 |
| Mira di precisione | LT | L2 |
| Rotola | B | ○ |
| Corri | L3 | L3 |
| Pausa | ☰ | ☰ |
| Ricarica · Lame | X | □ |
| Arma successiva · Scatto | RB | R1 |
| Arma precedente · Parata | LB | L1 |
| Furia, Tempesta | Y | △ |
| Armeria · Adrenalina | ▲ · ▼ | ▲ · ▼ |

- Nei menu: croce o levetta sinistra per spostarsi, A o ✕ per confermare, B o ○ per tornare indietro, levetta destra per scorrere.
- Ogni tasto si cambia in **Impostazioni → Vibrazione, giroscopio e controller**. Due azioni che servono insieme non possono avere lo stesso tasto: si scambiano.
- I pulsanti a schermo mostrano il simbolo giusto finché usi il controller. Un tocco li riporta normali. Se il controller si scollega, la partita va in pausa.
- Senza controller collegato il modulo non lavora a ogni fotogramma.

## Giroscopio · `gyro.js`

Spento all’inizio. **Quando spari** aggiunge la rotazione del telefono solo con il fuoco premuto, **Sempre** in ogni momento. Un grado di rotazione vale un grado di visuale al 100%. L’asse verticale segue la gravità, quindi funziona anche con il telefono inclinato. I dati dei sensori non vengono salvati né inviati.

## Prove

`node tests/hit_reactions.cjs`, `active_ragdoll.cjs`, `camera_feel.cjs`, `controls.cjs`; `python tests/controller.py build_apk/assets`; `python tests/java/check_coop.py`.

Da provare sul telefono: forza della vibrazione, verso e sensibilità del giroscopio, un DualSense e un controller Xbox veri.
