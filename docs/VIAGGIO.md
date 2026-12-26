# Arcade come viaggio

I 13 livelli sono 13 luoghi diversi e consecutivi. Ogni livello comincia dove finisce il precedente. Il progetto sta in `build_apk/assets/stages.js`; `worlds.js` costruisce la mappa quando riceve `level`. Senza `level` restano le quattro mappe storiche, usate da Training e da alcuni test.

| Liv. | Luogo | Settori | Missioni | Uscita |
|---|---|---|---|---|
| 1 | Le fogne | Collettore, cisterna, condotto nord | 2 valvole | Scala |
| 2 | La villa | Ala ovest, salone e cucina | 3 finestre da sbarrare | Giardino |
| 3 | Il giardino | Giardino, frutteto | Argani, corrente al portone | Strada del porto |
| 4 | Il porto | Container, banchina, molo | Registro di carico, gru | Portellone |
| 5 | La stiva | Sala macchine, corridoi, stiva | Generatori, casse di sigilli | Scala per la coperta |
| 6 | Ponte e prua | Ponte, prua | SOS da presidiare, ultimo carico | Scialuppa |
| 7 | Il garage | Parcheggio, pompe, sala macchine | Valvole del vapore | Ascensore |
| 8 | La server farm | Ingresso CED, server | Sblocco porta, copia delle prove | Scale |
| 9 | Laboratorio attico | Uffici, laboratorio | Capsule d’inchiostro | Tetto |
| 10 | Il viale | Viale, barricate, piazza | Altoparlanti | Gradini del Parlamento |
| 11 | Atrio e corridoi | Atrio, corridoi, passi perduti | Pannelli delle porte di sicurezza | Archivi |
| 12 | Archivi dei Sigilli | Archivio, caveau | Chiavi, Sigilli originali | Montacarichi |
| 13 | Emiciclo | Aula | Tribuna da presidiare | Portone principale |

## Regole

- Un varco si apre quando sono finite sia la quota di zombie del settore (`share`) sia le missioni. I percorsi oltre i varchi chiusi non esistono.
- Missioni: `use` (restare accanto 1,8 s), `hold` (presidiare 25 s, il progresso non cala), `break` (distruggere, o restare accanto 2,4 s). Non servono pulsanti nuovi.
- L’HUD mostra un solo obiettivo alla volta con la freccia; gli zombie mancanti stanno sotto.
- Quote: 12, 18, 22, 26, 28, 30, 32, 34, 36, 38, 40, 42, 45 (co-op +20%).
- Curva: velocità +5% e danno +7,6% per livello. Boss: 60 colpi base di pistola, +6 per livello; 116 ciascuno nel duello.
- Testa: danno ×2,5 sugli zombie comuni, non più morte automatica. M870 +50% entro 5 m, SCAR-H 48, M249 42 ma passo ×0,8 (non in co-op), Barrett ×2 sui boss, Python ×1,5 su Élite e corazzati, AK impreciso dopo 8 colpi di fila.
- Lek: 100.000 comune, 150.000 alla testa, 200.000 Élite, 1.000.000 boss. Punti: contano le eliminazioni, non i colpi.
- Stelle (solo Arcade in solitaria): livello finito, vita mai sotto il 35%, tempo.
- Co-op: l’host decide. Il fotogramma porta varchi aperti (`g`) e missioni compiute (`k`, un bit ciascuna); `VERSION` della replica è 4 dalla Fase 2, quindi i due telefoni devono avere la stessa versione.

## Verifiche

`node tests/stages.cjs` (percorsi, missioni, varchi, boss, uscite), `node tests/journey_play.cjs` (partite intere), `node tests/coop_levels.cjs --solo`. Le immagini del menu si rigenerano con `tools/render_campaign_stills.py`.
