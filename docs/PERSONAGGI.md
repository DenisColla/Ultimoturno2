# Personaggi fotografici, giubbotto, lame corte e camminata

Richiesta di Deno del 27/12/2026. Il Samurai non cambia: aspetto, passo e mosse restano quelli di [SAMURAI.md](SAMURAI.md).

## Figure (`hero-suit.js`, `hero-*-data.js`, `actor-media/hero-*`)

- Edo, Salo, Aaron e Skanderbeg: una sola mesh di circa 17.000 triangoli ciascuno, legata allo scheletro comune. Le mani restano quelle articolate del gioco, tinte come il polso fotografato.
- Pieghe dinamiche: rilievo calcolato nello shader su gomiti, ginocchia, cosce, petto e vita. Si forma quando l'articolazione si chiude e tira in diagonale quando il busto gira sul bacino.
- Labiale: il labbro inferiore ha vertici propri e la mandibola scende con la voce.
- Guardaroba: la maschera (`hero-*-mask.webp`: pelle, pantaloni, maglia) cambia la tinta e conserva luci e ombre del tessuto. Indici invariati.
- Giubbotto in Kevlar: `actor.setVest(bool)`. È ritagliato sul petto del personaggio, segue il corpo e resta addosso finché c'è armatura (`combat.armor`).
- Se manca `UT_HERO_MESH[id]` il gioco torna alla figura precedente.

### Rigenerare

Da `tools/hero_kit`, una figura per volta: `mask.py`, `den.py` (volume da TripoSG, MIT), `dec3.py 256 nome`, `h0.py` (orli e scarpe), poi `h1.py`, `h2.py`, `hb.py` e `h3.py`. Le fotografie generate sono in `foto/`: gli script le cercano in PNG sotto `/tmp/hero`. `face.py` confronta i tratti del volto con la foto. `marks.py` contiene i punti di riferimento di ogni figura. `kevlar.py` disegna la stoffa del giubbotto.

## Lame corte (`knives.js`, `knife-moves.js`)

Voce «Arma da taglio» nel guardaroba di Skanderbeg e del Samurai: spada propria, coltello da caccia, coppia di coltelli, coppia di sai. Mosse 24..27: pancia, gola, coscia, infilzata con squarto e doppia infilzata alla gola.

## Doppia spada di Skanderbeg

Le due braccia lavorano su piani diversi: una apre o para, l'altra taglia, e le lame non si attraversano. Verifica in `tests/arms.cjs` e `tests/sword_combat.cjs`.

## Camminata

Bacino che cede dal lato della gamba in volo e ruota con il passo, spalle in controfase, tallone che tocca per primo, rullata e spinta dell'avampiede, ginocchio morbido al carico.

## Postura

Le figure nate dalle fotografie avevano pancia avanti e bacino indietro: `straighten` in `hero-suit.js` riporta schiena e ventre in linea e stringe il bacino, altezza per altezza (`UPRIGHT`). Da fermi, con un muro vicino, si volta tutta la persona (`asideYaw` in `main.js`); il bacino segue un terzo della mira e il busto gira sul proprio asse. A braccia tese le spalle scivolano in avanti.

La schiena appartiene al torace: `freeBack` toglie alle braccia la maglia fino all'articolazione della spalla, altrimenti con l'arma alzata tutta la schiena si piega. Busto entro 5 gradi dalla verticale da fermi, 12 in cammino (`tests/hero_suit.cjs`).

Bacino raddrizzato (`TUCK`) e schiena che lo compensa (`SPINE`) in `actors.js`, ginocchia quasi distese da fermi. La pistola si impugna davanti allo sterno, gomiti in basso: le spalle restano pari. Di lato il busto gira al massimo di 0,42 rad sul bacino per chi spara. Il Samurai è escluso.

## Voci

Salo, Aaron, boss, racconto e zombi: `tools/strong_voice.py` (altezza, soffio, equilibrio, compressione) e `tools/build_strong_voices.py` (rigenera i file). Le voci sintetiche avevano quasi tutta l'energia sotto i 500 Hz, che l'altoparlante di un telefono non riproduce. Le registrazioni di Edo non cambiano.
