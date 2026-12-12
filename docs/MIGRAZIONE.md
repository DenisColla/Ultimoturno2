# Provenienza della versione 1.3.1

Il recupero del 12 dicembre 2026 combina le ultime copie disponibili di Ultimo Turno.

| Origine | Contenuto recuperato |
| --- | --- |
| Ultimo-Turno-V4-Gameplay.apk | Tutti i 308 file sotto assets, mantenuti byte per byte |
| Ultimo-Turno-V4-Gameplay-Test.apk | Confronto di nomi, dimensioni e CRC dei 308 asset |
| Ultimo-Turno-Sezioni-3-4-5.zip | Verifica dei 13 script di gioco, dell'HTML e del CSS |
| Ultimo-Turno-V4-Asset.zip | 143 risorse verificate, 9 script Python, manifesto, mappa storica e roster rinominato da .json.txt a .json |
| Ultimo-Turno-1.3.0-sorgenti.zip | Codice Android Java, risorse, script di compilazione e test, adattati alla struttura attuale |
| Cronologia di sviluppo | Regole di AGENTS.md ricostruite dal testo consultato e requisiti parziali di SPEC_MASTER.md |

Il manifesto Android è allineato alla versione 1.3.1, codice 6. Il codice Java proviene dalla 1.3.0. Il gioco usa i contenuti 1.3.1 estratti direttamente dall'APK. I due APK di partenza e le build storiche restano disponibili separatamente. La prima compilazione da questi sorgenti su GitHub e la prova su telefono restano da eseguire.

La mappa in radice descrive il progetto corrente. [La mappa originale](ARCHITECTURE_MAP-V4-Fix.md) riguarda i 168 file precedenti alla generazione. Il controllo approfondito delle risorse usa il manifesto esistente senza richiedere l'APK iniziale. Il recupero storico da APK tramite Apktool richiede una cartella separata e l'APK di partenza.

## Verifiche

- Il controllo standard esamina i riferimenti HTML, le risorse generate, gli indici audio, i JSON e gli XML. Controlla la sintassi dei 13 moduli applicativi ed esegue il test Java di AssetOrigin.
- Il test dei percorsi copre 94 destinazioni in quattro ambienti. Valuta il blocco prima dell'apertura e i tragitti in modalità allenamento. Per gli uffici, sui piani superiori il test parte dalla fermata dell'ascensore. La corsa della cabina richiede una prova separata.
- Gli altri test della 1.3.0 rimangono disponibili come riferimento. Possono richiedere adeguamenti alla versione corrente.
- Nessuna chiave di firma, password o credenziale di accesso fa parte della migrazione.

## Impronte SHA-256 degli APK usati per il recupero

- Gameplay 1.3.1 `2aefddf5215652322d471f0115bc8fd9fdcc7430062c8ede04bb8ca66a40ffe1`
- Gameplay Test 1.3.1 `1aafa90ef9dc646dec767a73078f2f1638c1888b1d6b1f312b883aa8606d8fe2`
