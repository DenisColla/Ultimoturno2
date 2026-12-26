# Economia, coppia, storia e lingue

Regole della Fase 6 di [ultimo.md](../ultimo.md). I numeri stanno in `combat-team.js`, `upgrades.js` e `dossier.js`.

## Economia

- **Potenziamenti.** Cinque livelli da 400.000, 800.000, 1.300.000, 2.100.000 e 3.000.000 Lek per ogni caratteristica.
- **Spade.** Tre potenziamenti da 3.000.000, 6.000.000 e 11.500.000 Lek.
- Skanderbeg e Samurai restano a 7.000.000 di Lek ciascuno. Nessun acquisto in denaro reale.
- **Stelle.** 1.000.000 di Lek per ogni stella nuova, una volta sola. Ripetere un turno già perfetto a tre stelle vale 300.000 Lek.
- **Obiettivi satirici.** Uno facoltativo per livello, 750.000 Lek. Sono in `UTTeam.GOALS`, uno per ognuno dei 13 livelli.

| Milioni di Lek | Fase 5 | Fase 6 |
|---|---:|---:|
| Potenziamenti dei tre eroi | 180,0 | 68,4 |
| Potenziamenti delle due spade | 108,0 | 41,0 |
| Tutto, con eroi, armi e aspetto | 404,1 | 225,5 |
| Prima campagna, stima | circa 60 | circa 109 con 39 stelle e 13 obiettivi |

La stima parte dai circa 60 milioni indicati nel piano e aggiunge 39 di stelle e 9,75 di obiettivi.

## Cooperativa

- Ogni telefono riceve il 100% di quello che ha guadagnato da solo, non più una quota.
- Livello vinto: 500.000 Lek più 250.000 per ogni intesa riuscita, fino a sei.
- **Brindisi di Rakia.** Fermi vicini per 1,2 secondi: 12 secondi con +25% di danno, 30% di danno in meno e un po’ di vita. Una volta ogni 45 secondi.
- **Caveau a due chiavi.** Nei livelli con cassaforte o bancomat serve che entrambi restino accanto per 3 secondi. Vale 1.000.000 di Lek.
- **Ripresa.** Se la connessione cade a lungo, la partita riparte dal settore raggiunto, con uccisioni e Lek già contati. Le interruzioni brevi restano coperte dal ricollegamento automatico.
- `GAME` 6 (`coop-link.js`): i due telefoni devono avere la stessa versione. Replica `VERSION` 6 e protocollo `UT/2.0/5` invariati, quindi il relay non cambia.

## Filmati ed Epilogo

- Stiva al livello 5, Ascensore al livello 8, Emiciclo al livello 13: ogni scena precede il luogo che mostra.
- L’Epilogo segue la vittoria al livello 13, dopo il salvataggio, e dura 39 secondi. Idramo offre la penna, Edo la spezza e strappa il microfono. Si può saltare.
- Voci sintetiche con Piper, modello `sq_AL-edon-medium`. Rigenerazione: `tools/build_story_voices.py`.

## Archivio

Ogni livello nasconde un documento con un cerchio di luce a terra: quattro radio, più manifesti e carte. Presentano Saliveriscia dal livello 1 e legano i Sigilli rubati, Skanderbeg e il Samurai prima del livello 13. Non danno vantaggi, quindi in cooperativa ogni telefono tiene i propri. La pagina **Archivio** nel menu li raccoglie e fa riascoltare le radio.

## Lingue

- Il codice scrive in italiano. `i18n.js` traduce la pagina in albanese o inglese. In italiano non è attivo e non costa nulla.
- Tutti i testi stanno in `tools/lingue.tsv`, tre colonne: italiano, albanese, inglese. `{}` è un segnaposto. Dopo ogni modifica: `python3 tools/build_languages.py`.
- La lingua si sceglie nel primo menu o in Impostazioni.
- Restano in italiano le insegne disegnate nel mondo 3D e il testo della privacy, che fa fede in italiano.
- **Sottotitoli.** Sopra la frase originale, sotto la traduzione nella lingua scelta. La seconda riga si spegne in Impostazioni.

## Primo avvio

- Alla prima partita il menu mostra campagna, scelta del livello, Training, cooperativa e personaggio. **Altro** apre il resto. Dopo il livello 1 è sempre completo.
- `coach.js` dà sei suggerimenti nel livello 1 e in Training: corsa, schivata, testa, combo, oggetti, missione. Appaiono uno alla volta, senza fermare il gioco. Spariscono quando il gesto riesce e non più di due volte. Si spengono in Impostazioni.

## Prove

`node tests/team.cjs`, `node tests/story.cjs`, `node tests/dossier.cjs`, `node tests/coach.cjs`, `node tests/languages.cjs`, `python tests/languages.py`, `python tests/dossier.py`, `python tests/story_ui.py`.
