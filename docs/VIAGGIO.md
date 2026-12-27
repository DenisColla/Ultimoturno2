# Arcade come viaggio

I 13 livelli sono 13 luoghi diversi e consecutivi. Ogni livello comincia dove finisce il precedente. Il progetto sta in `build_apk/assets/stages.js`; `worlds.js` costruisce la mappa quando riceve `level`. Senza `level` restano le quattro mappe storiche, usate da Training e da alcuni test.

| Liv. | Luogo | Settori | Missioni | Uscita |
|---|---|---|---|---|
| 1 | Le fogne | Collettore, cisterna, condotto nord | Girare le valvole | Scala |
| 2 | La villa | Ala ovest, salone e cucina | Finestre da sbarrare di colpo | Giardino |
| 3 | Il giardino | Giardino, frutteto | Girare gli argani, comando del portone | Strada del porto |
| 4 | Il porto | Container, banchina, molo | Registri del carico al terminale, gru, carrello dei Sigilli in movimento | Portellone |
| 5 | La stiva | Sala macchine, corridoi, stiva | Fermare i generatori dal quadro, casse di sigilli | Scala per la coperta |
| 6 | Ponte e prua | Ponte, prua | SOS da presidiare, argani della scialuppa | Scialuppa |
| 7 | Il garage | Parcheggio, pompe, sala macchine | Girare le valvole del vapore, fuga a tempo | Ascensore |
| 8 | La server farm | Ingresso CED, server | Codice al terminale del CED, copia delle prove | Scale |
| 9 | Laboratorio attico | Uffici, laboratorio | Capsule d’inchiostro, fuga sul tetto sotto assedio | Tetto |
| 10 | Il viale | Viale, barricate, piazza | Altoparlanti | Gradini del Parlamento |
| 11 | Atrio e corridoi | Atrio, corridoi, passi perduti | Porte di sicurezza, carrello delle schede false | Archivi |
| 12 | Archivi dei Sigilli | Archivio, caveau | Cassette delle chiavi, Sigilli originali | Montacarichi |
| 13 | Emiciclo | Aula | Tribuna da presidiare | Portone principale |

## Regole

- Un varco si apre quando sono finite sia la quota di zombie del settore (`share`) sia le missioni. I percorsi oltre i varchi chiusi non esistono.
- Missioni: `turn` (volante), `type` (tastiera), `slam`, `hold`, `break`, più carico in movimento e fuga a tempo. Regole in [SATIRA.md](SATIRA.md). Non servono pulsanti nuovi.
- L’HUD mostra un solo obiettivo alla volta con la freccia; gli zombie mancanti stanno sotto.
- Quote: 12, 18, 22, 26, 28, 30, 32, 34, 36, 38, 40, 42, 45 (co-op +20%).
- Curva: velocità +5% e danno +7,6% per livello; vita dei comuni quasi ferma dal livello 7, compensata da nemici speciali e gruppi ([SATIRA.md](SATIRA.md)). Boss: 60 colpi base di pistola, +6 per livello; 116 ciascuno nel duello.
- Testa: danno ×2,5 sugli zombie comuni, non più morte automatica. M870 +50% entro 5 m, SCAR-H 48, M249 42 ma passo ×0,8 (non in co-op), Barrett ×2 sui boss, Python ×1,5 su Élite e corazzati, AK impreciso dopo 8 colpi di fila.
- Lek: 100.000 comune, 150.000 alla testa, 200.000 Élite, 1.000.000 boss. Punti: contano le eliminazioni, non i colpi.
- Stelle (solo Arcade in solitaria): livello finito, vita mai sotto il 35%, tempo.
- Co-op: l’host decide. Il fotogramma porta varchi aperti (`g`) e missioni compiute (`k`, un bit ciascuna); `VERSION` della replica è 6 dalla Fase 4, quindi i due telefoni devono avere la stessa versione.

## Verifiche

`node tests/stages.cjs` (percorsi, missioni, varchi, boss, uscite), `node tests/journey_play.cjs` (partite intere), `node tests/coop_levels.cjs --solo`. Le immagini del menu si rigenerano con `tools/render_campaign_stills.py`.

## Trovare gli obiettivi (`mission-guide.js`)

- Cerchio che pulsa a terra e freccia dorata su ogni obiettivo del settore aperto; la freccia si intravede oltre i muri. Azzurri mentre si lavora.
- Ripresa di 1,7 secondi a obiettivo (al massimo tre) entrando in un settore, e di nuovo quando restano solo gli obiettivi. La partita è ferma, un tocco la salta. In cooperativa niente ripresa.
- Volanti e tastiere si azionano fermandosi entro 1,6 m. «Mani occupate» appartiene al mondo, non al giocatore: prima passava alla partita successiva e le bloccava.

Prova: `node tests/mission_guide.cjs`.

## Promemoria tra i livelli

- Livelli 4, 7 e 10 (luogo nuovo): cambiare personaggio. Livelli 2, 5, 8, 11 e 13: cambiare arma, o lama per gli eroi con la spada. Negli altri nessun promemoria.
- Una riga nel riepilogo del livello vinto e nella schermata di caricamento successiva, mai sopra la partita. Solo in Arcade da soli: in cooperativa il personaggio si sceglie prima di entrare.

Prova: `node tests/interlude_settings.cjs`.
