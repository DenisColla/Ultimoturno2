# Satira giocabile

Fase 3 del [piano generale](MASTER_REFACTOR_PLAN.md). Vale nei 13 livelli dell’Arcade, da soli e in co-op. Mondo aperto e Training non cambiano, tranne il fendente che ora raggiunge il Segugio (vedi sotto). I personaggi sono di fantasia.

| Modulo | Compito |
|---|---|
| `satire-props.js` | Oggetti politici, vita di ciascuno, posti nei livelli |
| `paper-fx.js` | Banconote (150) e fogli (140) in volo: pool fissi, attrito dell’aria, sfarfallio, appoggio sul pavimento |
| `combat-politics.js` | Avidità, lampadari, cinque figure del potere, tattiche di gruppo |
| `combat-missions.js` | Lavori a mano, imposte, carico in movimento, fughe a tempo |
| `worlds.js` | `hitProp`, `setConvoy`, evento `onSatire` quando un oggetto si rompe |

Nessuna allocazione nei cicli. La casualità usa semi fissi.

## Oggetti

- **Cassaforte, valigetta, bancomat di partito.** Si rompono con proiettili, fendenti, esplosioni o cariche. Esplodono in una pioggia di mazzette.
- **Avidità.** Gli zombie comuni entro 8 m, sullo stesso piano, lasciano il giocatore per 2,5–3 s, corrono sul mucchio, si piegano e si spintonano. Non colpiscono. Figure speciali, Élite trasformati e boss non abboccano.
- **Urne, faldoni, scrivanie, banchi, altoparlanti, timbratrici.** Liberano schede false, contratti o fogli timbrati.
- **Lampadari** (Parlamento, livelli 11 e 13). Un colpo li stacca: cadono con la gravità e schiacciano entro 2,2 m. I comuni muoiono, i corpi pesanti perdono 400 punti, i boss 200.

Ogni livello ha almeno un oggetto pieno di soldi. I posti sono controllati da `tests/satire_props.cjs`: a terra, non dentro altri oggetti, raggiungibili.

## Missioni

| Tipo | Come si completa |
|---|---|
| `turn`, `type` | Fermi davanti a un volante (2,2 s) o a una tastiera (2,6 s): le mani lavorano da sole. Il progresso non cala. Sparare toglie le mani dal lavoro. Vedi [REALISMO.md](REALISMO.md) |
| `slam` | Imposta della villa: 1,55 s accanto, si chiude di colpo e respinge chi sta entrando |
| `break` | Distruggere l’oggetto |
| `hold` | Presidiare 25 s |

- **Carico in movimento.** Livello 4 (Sigilli, 240 punti di vita, 1,55 m/s) e livello 11 (schede false, 300, 1,35 m/s). Se arriva in fondo ne parte un altro con due rinforzi: non si perde la partita.
- **Fuga a tempo.** Livello 7, pompe, 32 s. Livello 9, dal boss al tetto, 40 s con otto rinforzi. In co-op 6 s in più. A tempo scaduto il luogo brucia: 7 punti ogni 0,8 s finché non si passa il varco.

## Cinque figure

Una nuova per mondo, più la Guardia del corpo al Parlamento. Entrano alle caselle 5, 15, 25…, dal livello 7 anche alle caselle 8, 18, 28… Alla prima comparsa un avviso dice come batterle. Nomi e slogan in `politician_roster.json` (`arcadeSpecials`).

| Figura | Dal livello | Vita | Regola |
|---|---:|---:|---|
| Esattore Segugio | 2 | ×0,8 | Balza da 4 m |
| Portaborse Corazzato | 4 | ×1,9 | La valigetta ferma il primo fendente. Caricato, onda, contrattacco e colpi alle spalle passano. Torna in guardia dopo 7 s. Giubbotto: proiettili al busto ×0,45 |
| Capocorrente | 7 | ×1,5 | Entro 12 m i comuni vanno al 124% e attaccano prima. Testa o braccio destro: il megafono vola via |
| Burocrate Sentinella | 9 | ×2,2 | Scudo legato con un filo rosso alla timbratrice più vicina. Cade distruggendola, con due colpi pesanti o se i due giocatori lo colpiscono entro 2 s |
| Guardia del corpo | 10 | ×3,4 | Rincorsa di 0,7 s, carica a 6,6 m/s, sfonda i ripari leggeri |

Lo scudo del Burocrate non è mai eterno: vale solo una timbratrice raggiungibile, senza varchi chiusi in mezzo. Se non ce n’è, lo scudo cade; se manca già all’ingresso arriva un Portaborse.

Il Segugio corre a quattro zampe ed è alto un metro. Il fendente orizzontale gli passava sopra: ora la lama scende fino a lui, anche nel Mondo aperto.

## Gruppo e vita dei nemici

- Dal livello 5 due comuni su tre aggirano il giocatore, uno per lato.
- I Portaborse si mettono tra il giocatore e chi va protetto: boss, Capocorrente o Burocrate. Dal livello 8 ne arrivano due con il boss.
- Vita dei comuni: 44, +7 per livello fino al 6, poi +2,5. Al livello 13 sono 96,5 punti invece di 128.
- I rinforzi fuori quota usano i numeri 9010–9017, al massimo otto, e non contano per l’avanzamento.

## Co-op

Oggi `GAME` è 8 ([ARMI.md](ARMI.md)). Con gli oggetti veri era 7 ([REALISMO.md](REALISMO.md)). Dalla Fase 6 era 6 ([ECONOMIA_E_STORIA.md](ECONOMIA_E_STORIA.md)). Dalla Fase 4 replica `VERSION` 6 e `GAME` 5 ([BOSS_ED_EROI.md](BOSS_ED_EROI.md)): i due telefoni devono avere la stessa versione. Ogni riga porta tipo, scudo o megafono e posa di avidità. Il fotogramma porta la posizione del carico (`m`, centimetri). Slogan e fogli sono ricostruiti sul telefono dell’ospite. Il conto alla rovescia arriva all’ospite nel testo dell’obiettivo; la sirena suona solo dall’host.

## Verifiche

`node tests/politics.cjs`, `node tests/satire_props.cjs`, `node tests/stages.cjs`, `node tests/journey_play.cjs`.
