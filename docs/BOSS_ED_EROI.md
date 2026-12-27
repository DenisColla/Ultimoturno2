# Boss in tre atti ed eroi

Fase 4 del [piano generale](MASTER_REFACTOR_PLAN.md). Gli atti dei boss valgono nei 13 livelli dell’Arcade, da soli e in co-op. Nel Mondo aperto i boss restano come prima. Le abilità di Edo, Salo e Aaron valgono ovunque.

| Modulo | Compito |
|---|---|
| `boss-stage.js` | Sequenze dei tre atti, soglie, numeri, palco e terminali di voto |
| `boss-encounters.js` | Colpi, telegrafi, punto debole, valigette respinte |
| `combat-bosses.js` | Ingresso, rinforzi, scritte sulla barra |
| `hero-abilities.js` | Le tre abilità, l’onda e il pacco disegnati su entrambi i telefoni |
| `hero-stories.js` | 39 indizi personali, uno per eroe e per livello |
| `politician_roster.json`, `roster.js` | Aspetto, battute, traduzioni, frasi di cambio d’atto |

Nessuna allocazione nei cicli, tranne i vettori creati la prima volta che si lancia un pacco. Nessun caso fuori dai semi fissi.

## Boss

- **Tre atti.** Comizio, Coalizione, Panico. Ogni boss ha una sequenza propria per atto, mai copiata da un altro.
- **Soglie.** L’atto cambia al 66% e al 33% della vita. Il Cerimoniere, che si trasforma, cambia al 50% e al 22%. Nessun colpo salta una soglia.
- **Coalizione.** Entrano da uno a tre uomini di fiducia, uno in più in co-op.
- **Finestre.** A fine sequenza il boss resta senza fiato 2,3 s, 3 s nel Panico. È fermo e «SCOPERTO»: danno ×1,35, ×1,75 su testa, collo, spalle e petto. Una sfera luminosa indica il punto.
- **Valigette.** Fendente, parata o Urlo le rimandano al mittente. Con un’arma da fuoco si fanno scoppiare in volo.
- **Palco.** Podio e schermi di propaganda accesi: danno al boss ×0,6 e attacchi più rapidi. Distrutti tutti, il boss resta scoperto 3,2 s.
- **Emiciclo.** Lo Scudo di Immunità Parlamentare vive finché restano accesi i terminali sugli scranni: tre all’inizio, altri tre con il voto di fiducia. Idramo e Saliveriscia incrociano lingotti e decreti. Quando uno cade, l’altro va in Panico.

I cinque boss del Mondo 4, il Magnate e il Comandante hanno volto, abito, accessori e sei battute propri. I personaggi sono di fantasia. Le battute sono in albanese, con la traduzione italiana nel sottotitolo.

## Eroi

Un solo pulsante, lo stesso posto della Furia. Tastiera `G`, controller il tasto della Furia. L’anello mostra la ricarica.

| Eroe | Abilità | Ricarica | Effetto |
|---|---|---:|---|
| Edo Ramo | Urlo del Popolo | 16 s | Entro 7 m, non attraverso i muri: 1,5 s di stordimento e spinta, 0,8 s sui corpi pesanti. Respinge le valigette entro 5 m. Per 6 s cadenza +43% e danno ×1,45 entro 6 m |
| Salo Beriso | Busta d’Appalto Truccata | 18 s | Lancio fino a 8 m. Per 1,7 s attira entro 9 m anche corazzati, scudi e megafoni. Poi toglie guardie e scudi entro 5 m ed esplode, 300 al centro |
| Aaron Velai | Scatto d’Inchiesta | 14 s | Due rotolate veloci, arma carica dalla riserva, poi 3 s con dispersione ×0,2 e danno ×1,8 sulla testa e sui boss scoperti |

I boss non si stordiscono e non si fanno attirare. I mutanti non si fanno attirare. Cambiare eroe in pausa conserva la quota di ricarica. Gli eroi con la spada non hanno questa abilità.

- **Abiti di partenza.** Edo: maglia rossa con l’aquila, catena d’oro, sciarpa in vita. Salo: gilet da cantiere con il marchio della Compagnia barrato, tesserino, attrezzi. Aaron: giacca scura, macchina fotografica, cappuccio, scritta sulla schiena. Il guardaroba acquistato continua a funzionare.
- **Voci.** Edo conserva le registrazioni originali. Salo e Aaron hanno cinque battute ciascuno in `audio-hero/`; l’ultima accompagna l’abilità.
- **Motivi personali.** Una cartella luminosa per livello: bollette del popolo per Edo, carte firmate nella Compagnia per Salo, tracce del fratello Luan per Aaron. Si salva in `turno.indizi`. Non dà vantaggi e non viaggia in co-op: ognuno vede la propria.

## Voci generate

Sintesi locale con Piper, modello `sq_AL-edon-medium`. Rigenerazione: `UT_PIPER_MODEL=<modello.onnx> python tools/build_speech.py --engine piper`.

## Co-op

Oggi `GAME` è 8 ([ARMI.md](ARMI.md)). Con gli oggetti veri era 7 ([REALISMO.md](REALISMO.md)). Dalla Fase 6 era 6 ([ECONOMIA_E_STORIA.md](ECONOMIA_E_STORIA.md)). In questa fase replica `VERSION` 6, `GAME` 5: i due telefoni devono avere la stessa versione. Il protocollo di trasporto resta `UT/2.0/5`, quindi il relay non va ripubblicato. Il pulsante dell’ospite usa il bit della Furia. Due eventi nuovi: 22, abilità con partenza e arrivo; 23, boss scoperto, cambio d’atto, valigetta respinta.

## Verifiche

`node tests/boss_acts.cjs`, `node tests/hero_abilities.cjs`, `node tests/coop_abilities.cjs`, `node tests/journey_play.cjs <livello> body`, `python tests/hero_skills_ui.py build_apk/assets`.
