# Oggetti veri, acqua vera, mani al lavoro

Richiesta di Deno del 26/12/2026: scaffali e server che si spaccano a pezzi, acqua credibile nelle fogne, piccole azioni al posto delle distruzioni per avanzare, niente più oggetti geometrici.

## Oggetti

| File | Ruolo |
|---|---|
| `tools/prop_kit/atlas.py` | Dalle fotografie generate alla tavola unica `world-media/kit.webp` |
| `tools/prop_kit/kit.py`, `models.py` | Modelli con spigoli smussati, usura e ombre d’angolo già calcolate; scrive `prop-kit.js` |
| `tools/prop_kit/scan.py` | Auto e relitto: volume da TripoSG, ridotto e rivestito con le fotografie |
| `prop-kit.js` | 66 modelli e un solo materiale: una chiamata di disegno per tipo di oggetto e piano |

Rigenerare: `python3.13 kit.py scans ../../build_apk/assets/prop-kit.js` da `tools/prop_kit` (serve il modulo `bpy`).
Facciate dei palazzi, torri e mare visto dagli oblò sono in `worlds.js` (`VIEW_FRAGMENT`): una scatola per edificio, finestre nello shader.

## Mobili a moduli (`stack` in `worlds.js`)

- Ogni ripiano o cassetto è un oggetto con la sua vita. Il colpo rompe solo quello e fa cadere libri, scatole o lame.
- Base persa, o metà colonna: cade la colonna. Perso il 42% del mobile: crolla tutto e si passa.
- Dove: quadri elettrici (7), server (8), archivi e cassette (12), librerie delle ali alte del Parlamento.
- Co-op: il crollo lo calcola chi ospita, al compagno arrivano i numeri dei pezzi.

## Acqua (`basin`, livello 1)

- Canale più basso di 30 cm, pelo a 7,5 cm sotto il marciapiede. Riflesso vero della scena, lampade che brillano, schiuma ai bordi.
- Chi cammina lascia cerchi e schizzi, con il suono dei passi nell’acqua.
- Chi cade fa un tonfo solo, poi galleggia per metà: tronco a pelo d’acqua, braccia e gambe sotto.

## Mani (`hands.js`, `actors.js`)

- `turn`: tre giri di volante, una mano regge mentre l’altra torna. `type`: dita sui tasti, lo schermo si scrive.
- Con la spada in pugno lavora la sola mano sinistra.

## Rete

I numeri degli oggetti sono cambiati: `GAME` 7. Replica `VERSION` 6 e protocollo `UT/2.0/5` invariati.

Prova: `node tests/realism.cjs`.
