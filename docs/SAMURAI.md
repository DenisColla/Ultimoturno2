# Samurai

Secondo eroe di sola spada (`style:1` in `HEROES`), 7.000.000 Lek. Riusa la macchina delle mosse di Skanderbeg (`sword-moves.js`) con un repertorio proprio: indici 12–23 di `UTSwordMoves.moves`. Scatto (5) e Parata (6) restano in comune.

## Come si muove un samurai

Misure dalle catture di movimento reali (CMU, soggetto 02: colpi di spada; giri completi), più studi su iaido e shinai e le schede dei colpi. Nessun video: solo dati registrati e testi.

- **Catena**: il bacino raggiunge la velocità massima 100–240 ms prima della mano, il busto 10–110 ms prima. La lama arriva per ultima, il filo segue la traiettoria.
- **Tempi**: caricamento lento, taglio breve, arresto secco, posa ferma (zanshin), ritorno lento in guardia.
- **Piedi**: ogni passo è scritto nella mossa; tra un passo e l'altro il piede è bloccato a terra (`danceSteps` in `actors.js`). Il bacino scende e il ginocchio segue la punta.
- **Giri**: un corpo vero gira a passi e la testa parte prima. Restano solo il Kaiten, a passi, e la Tempesta. Niente capriole né perni sul posto.

## Mosse

| # | Mossa | Comando | Durata T0 | Azione |
|---|---|---|---|---|
| 12 | Kesagiri | Attacca 1 | 0,96 s | Fendente diagonale con passo |
| 13 | Kiri-age | Attacca 2 | 0,94 s | Taglio che risale dal fianco opposto |
| 14 | Tsuki | Attacca 3 | 1,10 s | Affondo che trapassa fino a 2 corpi e strappa la lama |
| 15 | Otoshi | Attacca 4 | 1,16 s | Passo saltato (26 cm) e fendente verticale |
| 16 | Iai | Attacca tenuto | 1,10 s | Estrazione, corsa di 3–7 m, immobilità alle spalle del nemico |
| 17 | Hikinuki | 3° colpo a sinistra; Attacca dopo parata perfetta | 1,16 s | Infilza, poi le anche girano e aprono il corpo |
| 18 | Futatsu-zuki | 3° colpo a sinistra dal T1; E | 1,36 s | Due lame, fino a 3 corpi sollevati e squarciati. Ricarica 4 s |
| 19 | Hayabusa | 4° colpo in avanti (T2) | 1,20 s | Balzo di 62 cm, due punte dall'alto |
| 20 | Rengeki | 3° colpo a destra (T2); Parata + Attacca | 1,50 s | Sedici tagli alternati |
| 21 | Arashi | TEMPESTA o G (T3) | 8 s | Vortice a due lame, raggio 3,7 m |
| 22 | Hiki-giri | 3° colpo all'indietro | 1,00 s | Taglia e arretra di 3,4 m |
| 23 | Kaiten | 3° colpo a destra | 1,26 s | Giro a passi e taglio a tutto tondo |

La direzione è quella dello stick al tocco. Senza direzione, o in avanti, la combo è la classica. Dopo 0,9 s di pausa riparte dal primo colpo. SCATTO e INFILZA non hanno più un pulsante per il Samurai. Il quarto colpo non lancia l'onda d'urto: è di Skanderbeg.

`samurai-moves.js` contiene, per ogni mossa, bacino, busto e passi (`stance`); `stop:true` ferma la corsa a 1,05 m dal nemico.

## Tagli ritardati, rallenti e sangue

- **Taglio ritardato** (`standAfterCut`, `combat.js`): circa un'uccisione su quattro. Il corpo resta in piedi 0,7–1,1 s, la parte alta scivola lungo il taglio e cade, le gambe cedono dopo (`arm`, `standing` in `sword-fx.js`). Iai, Kaiten e Hiki-giri lo rendono più probabile. Non avviene con la lama infuocata.
- **Rallenti** (`slow`, `beginSlow`, `stepSlow`): un'uccisione ogni 8–12 e un'infilzata ogni 4–6, solo davanti al Samurai. In co-op il mondo non rallenta mai. L'opzione che spegne la telecamera del proiettile spegne anche questo.
- **Telecamera** (`followFilm`, `main.js`): di fianco durante il rallenti, più discreta nei tagli ritardati. Lo stick la riporta subito alle spalle.
- **Sangue** (`fx.slash`, `arcade-fx.js`): parte lungo la lama nella direzione e con la velocità del colpo; quando la lama si ferma, quello rimasto si stacca dalla punta.
- **Rete**: l'impulso di `swordHit` vale 0,01 (resta in piedi) o 0,02 (squarciato), così il compagno vede la stessa scena.

## Potenziamenti

| Tier | Nome | Effetto | Ritmo |
|---|---|---|---|
| 1 | Niten, doppia katana | Seconda lama in tutte le mosse, Futatsu-zuki | ×0,96 |
| 2 | Passo del vento | Hayabusa, Rengeki | ×0,78 |
| 3 | Tempesta di lame | Arashi | ×0,73 |

Costi e statistiche sono gli stessi tier di Skanderbeg (`upgrades.js`).

## Infilzate

`spec.impale {in,out,reach,half,max,raise,hold}`. All'istante `in` i corpi davanti vengono trapassati: i comuni restano vivi sul ferro (`gear.pins`, `frozen`, `hop`) e muoiono a `out`, interi o squarciati. Pesanti e protetti subiscono il danno senza essere trattenuti. Rotolata, scatto e cambio eroe liberano i corpi. `thrustRoom()` ferma la corsa a 1,05 m dal primo nemico davanti.

Evento `swordImpale {phase:'in'|'out',held,targetId,at,partner}`.

## File

- `samurai-moves.js`: tracce, tempi e specifiche, senza allocazioni.
- `samurai.js`: armatura sullo scheletro del gioco, katana, fodero, 4 finiture e 4 lame.
- `samurai-data.js`: mesh compressa (15.500 triangoli), pesi e UV. Le texture sono `actor-media/samurai-*.webp`.

## Salvataggi e co-op

`turno.lek` resta `{hero:'skanderbeg',balance}` per chi possiede solo Skanderbeg. Con entrambi si aggiunge `samurai:true`; con il solo Samurai `hero` vale `samurai`. `turno.heroUpgrades` contiene `samurai` dal primo tier.

Il protocollo resta `UT/2.0/5` perché i relay lo verificano: una versione precedente del gioco rifiuta il Samurai nell'hello, quindi servono telefoni aggiornati entrambi. I pacchetti ammettono solo le mosse dello stile e del tier dichiarati.

Prove: `node tests/samurai.cjs` e `python tests/touch_layout.py` per i pulsanti.

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
