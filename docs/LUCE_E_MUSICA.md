# Luce, materiali e musica

Regole della Fase 5. I valori dei livelli stanno in `stages.js`, le prove in `tests/luce.cjs`, `tests/music_layers.cjs` e `tests/graphics.cjs`.

## Luce

- **Ogni luogo dichiara la propria luce.** `journey.light` contiene nebbia (`haze`), cielo (`sky`), potenza, raggio e tinta delle lampade, esposizione ACES. Nessun livello usa più il buio generico.
- **Coni finti.** Sotto ogni lampada c’è una pozza di luce additiva, disegnata in un’unica passata. In Bassa le pozze mancano e il cielo sale di 1,6 volte.
- **Controluce.** Zombi e boss hanno un bordo Fresnel, freddo per gli zombi e arancione per i boss. Vale per tutte le qualità.
- **Ombre di contatto.** L’occlusione è cotta nei vertici, e i muri si scuriscono vicino a pavimento e soffitto. Non costa passate in più.

Luminanza media dei punti di vista, su 255, e quota di pixel quasi neri:

| Livello | Prima | Dopo |
|---|---:|---:|
| 1 · Fogne | 20, 46% | 35, 16% |
| 5 · Stiva | 15, 62% | 36, 23% |
| 10 · Viale | 31, 49% | 46, 9% |
| 11 · Atrio | 29, 29% | 44, 11% |

## Acqua

Bagnati solo i livelli 1, 4, 6 e 10 (`wet:true`). Gli altri hanno cemento asciutto, legno satinato e tappeti opachi. Senza acqua il gioco non disegna la passata dello specchio, e il telefono scalda meno.

## Codice dei colori

| Colore | Significato |
|---|---|
| Rosso e arancione luminosi | Nemici, attacchi, pericolo |
| Oro | Obiettivi, casse dei Sigilli, porte chiuse |
| Ciano | Porte aperte e uscite |

Vernici, abiti e bandiere non sono luci e restano liberi. Il test rifiuta luci rosse negli arredi.

## Propaganda

`satire-posters.js` disegna otto manifesti, due striscioni e tre schermi in un solo atlante. Il gioco li appende sui muri liberi, mai davanti a porte, missioni o arredi. Se il muro crolla, il manifesto cade con lui. La casa di Edo non ne ha.

## Musica a tre strati

| Strato | File | Quando |
|---|---|---|
| Esplorazione | `dark_minor_pad.ogg` | Sempre |
| Assalto | `assault.ogg`: lodra, basso, çifteli | Un nemico entro 7 m, oppure tre entro 16 m sullo stesso piano |
| Climax | `climax.ogg`: ottoni, lamento, iso-polifonia | Boss in campo |

I tre file durano 64 secondi esatti, con la stessa griglia di accordi. `music-layers.js` li avvia nello stesso istante e cambia solo i volumi. La salita dura 0,9 secondi. La discesa aspetta 6 secondi di quiete e ne dura 3,2. Con una voce in corso la musica scende al 41%. La pausa conserva la battuta. La danza del 1804 resta solo nel menu.

`tools/build_combat_music.py` genera i due strati nuovi senza campioni esterni.

## Grafica automatica e calore

- **Prova d’avvio.** Conta solo gli ultimi 10 fotogrammi, quando il telefono ha finito di caricare. Un telefono veloce scende al massimo di un gradino.
- **Durante il gioco.** La qualità scende solo dopo 12 secondi di lentezza alla risoluzione minima. Il risultato resta in `turno.diag.grafica`, sul telefono.
- **60 fotogrammi.** È la scelta di serie di **Impostazioni > Fluidità**. Su uno schermo a 120 Hz dimezza il lavoro della GPU. **Massima** segue lo schermo.
- **Temperatura.** `HeatBridge.java` legge lo stato termico di Android ogni 5 secondi. Al livello 2 la risoluzione scende all’85%, dal livello 3 al 72%.
- **Da misurare.** Il calore reale si vede solo su un telefono: il rapporto di diagnostica ora riporta stato termico e fluidità scelta.
