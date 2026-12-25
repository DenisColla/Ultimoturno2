# Samurai

Secondo eroe di sola spada (`style:1` in `HEROES`), 7.000.000 Lek. Riusa la macchina delle mosse di Skanderbeg (`sword-moves.js`) con un repertorio proprio: indici 12–21 di `UTSwordMoves.moves`. Scatto (5) e Parata (6) restano in comune.

## Come si muove un samurai

Osservazioni usate per le tracce, da kenjutsu/iaido (Kesagiri di akban.org, le forme a due spade Niten Ichi-ryu di miik/xmission, l'articolo iaido di ejmas.com) e dalla grammatica dei colpi nei giochi d'azione (GDC, Zimmerman):

- **Jo-ha-kyu**: caricamento lento e raccolto, taglio esplosivo, arresto. Il tempo del taglio è circa un quinto della mossa.
- **L'anca guida**: bacino, poi spalle, poi mani. La lama arriva per ultima e il filo segue sempre la traiettoria (`edgeRoll`).
- **Piede e colpo insieme** (ki-ken-tai): l'appoggio cade sul contatto.
- **Zanshin**: la posa finale resta ferma, rivolta al nemico, prima di tornare in guardia.
- **Affondo**: la punta entra, il corpo resta sul ferro, poi la lama viene strappata via. L'uccisione avviene all'uscita.

## Mosse

| # | Mossa | Comando | Durata T0 | Azione |
|---|---|---|---|---|
| 12 | Kesagiri | Attacca 1 | 0,66 s | Fendente diagonale dalla spalla |
| 13 | Gyaku-kesa rotante | Attacca 2 | 0,74 s | Giro completo e taglio ascendente a 360° |
| 14 | Tsuki | Attacca 3 | 0,98 s | Affondo che trapassa fino a 2 corpi, li trattiene e strappa la lama |
| 15 | Otoshi | Attacca 4 | 1,02 s | Salto in avvitamento e fendente verticale, atterraggio che fa barcollare |
| 16 | Iai | Attacca tenuto | 0,98 s | Estrazione fulminea, corsa di 3–7 m in base alla carica |
| 17 | Hikinuki | Attacca dopo parata perfetta | 1,02 s | Affondo, giro sul corpo e taglio di uscita |
| 18 | Futatsu-zuki | INFILZA o E (T1) | 1,16 s | Due lame, fino a 3 corpi sollevati e squarciati. Ricarica 4 s |
| 19 | Hayabusa | Scatto + Attacca (T2) | 1,06 s | Salto mortale e picchiata con le due lame |
| 20 | Rengeki | Parata + Attacca (T2) | 1,30 s | Sedici tagli alternati con una giravolta |
| 21 | Arashi | TEMPESTA o G (T3) | 8 s | Vortice a due lame, raggio 3,7 m |

Il quarto colpo non lancia l'onda d'urto: è di Skanderbeg.

## Potenziamenti

| Tier | Nome | Effetto | Ritmo |
|---|---|---|---|
| 1 | Niten, doppia katana | Seconda lama in tutte le mosse, Futatsu-zuki | ×0,96 |
| 2 | Passo del vento | Hayabusa, Rengeki | ×0,74 |
| 3 | Tempesta di lame | Arashi | ×0,70 |

Costi e statistiche sono gli stessi tier di Skanderbeg (`upgrades.js`).

## Infilzate

`spec.impale {in,out,reach,half,max,raise,hold}`. All'istante `in` i corpi davanti vengono trapassati: i comuni restano vivi sul ferro (`gear.pins`, `frozen`, `hop`) e muoiono interi a `out`. Pesanti e protetti subiscono il danno senza essere trattenuti. Rotolata, scatto e cambio eroe liberano i corpi. `thrustRoom()` ferma la corsa a 1,05 m dal primo nemico davanti.

Evento `swordImpale {phase:'in'|'out',held,targetId,at,partner}`.

## File

- `samurai-moves.js`: tracce, tempi e specifiche, senza allocazioni.
- `samurai.js`: armatura sullo scheletro del gioco, katana, fodero, 4 finiture e 4 lame.
- `samurai-data.js`: mesh compressa (15.500 triangoli), pesi e UV. Le texture sono `actor-media/samurai-*.webp`.

## Salvataggi e co-op

`turno.lek` resta `{hero:'skanderbeg',balance}` per chi possiede solo Skanderbeg. Con entrambi si aggiunge `samurai:true`; con il solo Samurai `hero` vale `samurai`. `turno.heroUpgrades` contiene `samurai` dal primo tier.

Il protocollo resta `UT/2.0/5` perché i relay lo verificano: una versione precedente del gioco rifiuta il Samurai nell'hello, quindi servono telefoni aggiornati entrambi. I pacchetti ammettono solo le mosse dello stile e del tier dichiarati.

Prove: `node tests/samurai.cjs`.
