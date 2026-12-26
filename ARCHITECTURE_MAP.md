# Ultimo Turno · Mappa dei moduli e degli asset

Inventario di 395 file. I percorsi partono da `build_apk/assets/`. La mappa iniziale è in [docs/ARCHITECTURE_MAP-V4-Fix.md](docs/ARCHITECTURE_MAP-V4-Fix.md).

## JavaScript · 69 file

Indice dei simboli per ricerca testuale, con un campione di nomi per modulo. Librerie e mesh sono conteggiate solo tramite i metadati dei file.

| Modulo | KiB | Ruolo | Simboli individuati |
|---|---:|---|---|
| `access.js` | 10.2 | Mixer, campioni, accessibilità visiva e sottotitoli | 18 · `save`, `gain`, `bus`, `refresh`, `samples` |
| `actor-data.js` | 2786.6 | Dati degli attori | Dati incorporati, solo metadati |
| `actors.js` | 110.8 | Modelli, abiti, capelli e labiale | 100 · `zombieGeometry`, `zombieMaterial`, `heroHair`, `speechTrack`, `playTaunt`, `shoeGeometry`, `attachHead`, `eagleDecalGeometry`, `risePose` |
| `arcade-fx.js` | 114.4 | Effetti arcade | 97 · `createPropFragmentPool`, `OrganicGibsPool`, `createWorldFX`, `bloodDroplets`, `createImpactMist`, `createAtmosphere`, `setLowQuality`, `setHorror`, `audioBank` |
| `audio-decode.js` | 2.9 | Decodifica Opus alla frequenza originale e giunzione dei cicli | `UTAudio`: `decode`, `wav`, `rate`, `loop` |
| `boss-encounters.js` | 21.9 | Fasi e ingressi dei boss | 33 · `clamp`, `eliteBars`, `update`, `create`, `geo` |
| `campaign-stills.js` | 0.1 | Libreria | Solo metadati |
| `campaign.js` | 7.2 | Anteprime dei livelli e confronti in armeria | 10 · `plan`, `shape`, `close`, `preview`, `fallback` |
| `combat-ai.js` | 31.2 | Comparsa, percorsi, inseguimento, morso, agguati e separazione dei nemici | `UTCombatAI.create(M)`: `spawn`, `track`, `strike`, `wake`, `prey`, `pathBetween` |
| `combat-bosses.js` | 6.2 | Ingresso, caduta, barre e comportamento dei boss | `UTCombatBosses.create(M)`: `prepareBoss`, `enterBoss`, `stepBoss`, `focusedBoss` |
| `combat-economy.js` | 30.9 | Armi, curve dei livelli, Lek, negozio, cibo e munizioni a terra | `UTCombatEconomy`: `kit`, `economy`, `catalog`, `purchase`, `createPickups`, `createAmmoDrops` |
| `combat-missions.js` | 15.5 | Missioni e varchi dell’Arcade, ondate, Sigilli e potenziamenti del mondo aperto | `UTCombatMissions.create(M)`: `objective`, `stepTasks`, `tryPassage`, `beginWave`, `stepOpen`, `openStatus` |
| `combat.js` | 176.7 | Partita: armi, danni, spada, esplosioni, corpi e stato condiviso `M` · 3.044 righe | `ArcCombat`: `create`, `setSword`, `fire`, `damage`, `stepSlash`, `launchWave`, `placePropsJob`, `state` |
| `coop-game.js` | 37.7 | Simulazione e comandi di squadra nei quattro mondi | 47 · `create`, `pack`, `validStatus`, `unpack`, `input`, `frame`, `guestStep`, `hostStep`, `update` |
| `coop-link.js` | 23.7 | Stanza e protocollo co-op | 44 · `create`, `heartbeat`, `load`, `pause`, `finish`, `readiness`, `advance`, `packet`, `receive`, `open` |
| `coop-relay.js` | 10.1 | Client WebSocket per le stanze Internet | 23 · `endpoint`, `open`, `connect`, `disconnect`, `close`, `fail` |
| `coop-replica.js` | 44.3 | Replica della scena sul secondo telefono | 35 · `capture`, `snapshot`, `valid`, `syncFronts`, `animateFronts`, `prepareStage`, `replay`, `apply`, `update` |
| `damage-look.js` | 18.9 | Aspetto dei danni | 24 · `surfaceGrid`, `prepareInfluences`, `pigmentMaterial`, `setHealth`, `removePart` |
| `diagnostics.js` | 10.5 | Registro errori e benchmark: FPS, 1% low, p95, draw call, triangoli, scala, memoria | `UTDiag`: `log`, `playing`, `bench`, `start`, `finish`, `report`, `panel` |
| `enemy-rigs.js` | 21.2 | Scheletri dei nemici | 22 · `create`, `muscle`, `vessel`, `setEliteProgress`, `transform`, `speak` |
| `environment-sfx.js` | 8.9 | Rotture e fiamme posizionali | 16 · `create`, `warm`, `broken`, `update`, `locate`, `impact`, `stop` |
| `graphics.js` | 2.9 | Scelta automatica del profilo e risoluzione adattiva | 8 · `preference`, `ceiling`, `limit`, `adapt`, `classify`, `sample` |
| `hero-preview.js` | 10.1 | Anteprima dei personaggi e posa dimostrativa | 20 · `studio`, `light`, `release`, `select`, `demo` |
| `loose-hand.js` | 19.1 | Mano separata | 17 · `topology`, `capGeometry`, `shellMaterial`, `shardMeshes`, `clearActor` |
| `main.js` | 118.4 | Avvio, ciclo di gioco, audio | 141 · `buyHero`, `selectHero`, `makeWorld`, `applyQuality`, `calibrateGraphics`, `updateCamera`, `connectionLost`, `leaveSession`, `pauseLocal`, `releaseZombieVoice`, `placeBossTag`, `nextLevel`, `decodeTaunt`, `playTauntCue`, `warmAmbience`, `playDistantCry`, `scareBuffer`, `playScare` |
| `menu-sound.js` | 4.3 | Musica di menu, pulsanti e feedback di gioco | 12 · `create`, `envelope`, `play`, `menu`, `motion`, `team`, `bind` |
| `openworld.js` | 155.7 | Libreria | Solo metadati |
| `ow-waves.js` | 6.6 | Libreria | Solo metadati |
| `parliament.js` | 41.3 | Emiciclo, ali laterali e strada | 44 · `build`, `presidencyFire`, `intersect`, `mark`, `terraces`, `portals`, `dais`, `hall`, `office`, `wing`, `street`, `boulevard` |
| `powerups.js` | 6.6 | Libreria | Solo metadati |
| `ragdoll.js` | 15.7 | Cadute e articolazioni | 22 · `createSystem`, `impulseAt`, `sampleFloor`, `separate` |
| `reload-rig.js` | 11.0 | Animazioni di ricarica | 15 · `ramp`, `windowed`, `pool`, `drop`, `step` |
| `roster.js` | 15.9 | Roster usato dal gioco | Dati o proprietà |
| `samurai-data.js` | 490.8 | Mesh, pesi e UV del Samurai | Solo metadati |
| `samurai-moves.js` | 19.2 | Tracce, tempi e infilzate delle mosse del Samurai | 12 · `clamp01`, `wheel`, `spin`, `lift`, `duration` |
| `samurai.js` | 8.4 | Armatura, katana e fodero del Samurai | 15 · `bytes`, `armour`, `gloves`, `covered`, `hilt` |
| `save-vault.js` | 8.8 | Copia interna dei salvataggi, esportazione, importazione, versione sul sito | `UTSave`: `collect`, `open`, `write`, `backup`, `exportSave`, `importSave`, `panel` |
| `skanderbeg.js` | 47.1 | Armatura, mantello, spada e presa a due mani | 45 · `create`, `helmet`, `beard`, `cuirass`, `cloak`, `blade`, `fire`, `step`, `pose`, `getBladeWorld` |
| `story-actors.js` | 13.8 | Pose, gesti e labiale dei protagonisti e di Idramo | 13 · `v`, `unit`, `wardrobe`, `finish`, `mesh` |
| `story-chapters.js` | 25.9 | Stiva, ascensore della Compagnia ed emiciclo | 35 · `unit`, `smooth`, `linear`, `kit`, `rand` |
| `stages.js` | 33.3 | Viaggio Arcade: ambienti, obiettivi, varchi e testi dei 13 livelli | `UTStages` |
| `story-foley.js` | 7.4 | Rumori di scena sincronizzati | 10 · `coefficient`, `make`, `noise`, `clip`, `layer` |
| `story-house.js` | 12.7 | Casa, televisione in diretta e regia | 19 · `sat`, `sm`, `create`, `texture`, `paint` |
| `story.js` | 10.7 | Capitoli, tempi delle battute, parlato e transizioni | 19 · `eligible`, `clip`, `envelope`, `timeline`, `schedule` |
| `sword-fx.js` | 34.0 | Taglio della mesh animata, caduta e fiamme | 39 · `capture`, `freeze`, `polygon`, `seal`, `fireBatch`, `hit`, `landing`, `launch`, `tumble`, `plume`, `update`, `dispose` |
| `sword-moves.js` | 27.3 | Libreria | Solo metadati |
| `sword-pose.js` | 2.7 | Traiettoria condivisa fra posa e simulazione | 2 · `pose` |
| `sword-wave.js` | 5.2 | Onda d’urto, scia e particelle | 6 · `profile`, `strip`, `create`, `show`, `hide`, `dispose` |
| `three.js` | 654.2 | Libreria | Solo metadati |
| `touch-layout.js` | 6.6 | Dimensioni e posizione dei comandi touch | 9 · `$`, `clamp`, `px`, `position`, `arrange` |
| `ui.js` | 102.7 | Menu e HUD | 130 · `campaignLabel`, `continueCampaign`, `startSession`, `pauseFooter`, `heroOffer`, `openCoop`, `coopSetup`, `setCoopProgress`, `coopStatus`, `coopHUD`, `confirmPause`, `showRevive`, `setAutoQuality`, `fadeBoot`, `revealMenu`, `settingsPanel`, `showInterlude`, `showLoading`, `renderHeroGrid`, `updateHUD` |
| `upgrades.js` | 7.0 | Libreria | Solo metadati |
| `voice-space.js` | 4.3 | Posizione delle voci e riverbero dei boss | 11 · `locate`, `distanceMix`, `impulse`, `openRoom`, `priority` |
| `wardrobe.js` | 8.3 | Libreria | Solo metadati |
| `wave-hud.js` | 1.4 | Indicatori della sequenza al mirino e impulso tattile | 2 · `settings`, `update` |
| `world-media/gltf-loader.js` | 108.0 | Libreria | Solo metadati |
| `world-media/meshopt-decoder.js` | 24.6 | Libreria | Solo metadati |
| `worlds.js` | 173.8 | Ambienti e distruzione | 228 · `wavePath`, `sceneFrame`, `applyScene`, `villaGarden`, `cameraCast`, `updateLift`, `bloodProbe`, `bloodMark`, `glassPane`, `destroyProp`, `breakProp`, `setLowQuality`, `loadPBRTex`, `applyWetFloorShader`, `applyWetWallShader`, `buildFloors`, `isHoleAt` |
| `world-media/` · m000, m011–m012, m025–m027, m042, m065, m096, m098–m099 (`.js`) | 1850.3 | 11 mesh | Solo metadati |

### Combattimento diviso in moduli

`combat-economy.js` → `combat-missions.js` → `combat-ai.js` → `combat-bosses.js` → `combat.js`, in questo ordine di `<script defer>`. `combat.js` possiede lo stato della partita e lo presta agli altri con l’oggetto `M`: le costanti si leggono una volta sola, i contatori che cambiano passano da `M.nome`. Un modulo non tiene copie dei contatori. Le API `ArcCombat` e `ArcEconomy` non sono cambiate. In Node basta richiedere `combat.js`.

### Salvataggi e diagnostica

`diagnostics.js` e `save-vault.js` si caricano per primi. Lato Android rispondono `SaveBridge.java` (oggetto `TurnoSave`, file scelti con il selettore di sistema) e `SaveFiles.java` (scrittura atomica, impronta SHA-256, copia attuale e precedente). `build/firma.py` crea la chiave di produzione.

## Texture PBR · 131 mappe in 47 gruppi

Il suffisso segue il nome di base, per esempio `-normal.webp`. Le dimensioni sono in pixel. Un trattino indica un suffisso assente. Nella colonna Albedo compaiono anche i file colore senza suffisso, indicati con un asterisco.

| Percorso di base | Albedo | AO | Normal | Roughness | Altre mappe |
|---|---:|---:|---:|---:|---|
| `actor-media/anatomical-femaledark` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/anatomical-femalelight` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/anatomical-maledark` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/anatomical-malelight` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/cloth` | — | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/hair-flow` | — | — | 2048×2048 | 2048×2048 | — |
| `actor-media/outfit_baal` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_blade_syndicate_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_bunker_commander_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_candelabrum_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_corrupt_cash_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_desert_insurgent_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_final_boss_z8` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_incinerator_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_knife_assassin_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_trump` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_z1` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_z2` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_z3` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_z4` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_z5` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_z6` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_z7` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_z8` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/samurai` | 2048×2048 | — | 1024×1024 | — | orm |
| `actor-media/sculptedHair` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/zombie_face_1` | 512×512\* | — | 512×512 | 512×512 | — |
| `actor-media/zombie_face_2` | 512×512\* | — | 512×512 | 512×512 | — |
| `actor-media/zombie_face_3` | 512×512\* | — | 512×512 | 512×512 | — |
| `actor-media/zombie_face_4` | 512×512\* | — | 512×512 | 512×512 | — |
| `actor-media/zombie_face_5` | 512×512\* | — | 512×512 | 512×512 | — |
| `actor-media/zombie_face_6` | 512×512\* | — | 512×512 | 512×512 | — |
| `actor-media/zombie_face_7` | 512×512\* | — | 512×512 | 512×512 | — |
| `actor-media/zombie_face_8` | 512×512\* | — | 512×512 | 512×512 | — |
| `actor-media/zombie_skin_1` | 1024×1024\* | — | 1024×1024 | 1024×1024 | — |
| `actor-media/zombie_skin_2` | 1024×1024\* | — | 1024×1024 | 1024×1024 | — |
| `actor-media/zombie_skin_3` | 1024×1024\* | — | 1024×1024 | 1024×1024 | — |
| `actor-media/zombie_skin_4` | 1024×1024\* | — | 1024×1024 | 1024×1024 | — |
| `actor-media/zombie_skin_5` | 1024×1024\* | — | 1024×1024 | 1024×1024 | — |
| `actor-media/zombie_skin_6` | 1024×1024\* | — | 1024×1024 | 1024×1024 | — |
| `actor-media/zombie_skin_7` | 1024×1024\* | — | 1024×1024 | 1024×1024 | — |
| `actor-media/zombie_skin_8` | 1024×1024\* | — | 1024×1024 | 1024×1024 | — |
| `ui-media/flag_albania_pbr` | 2048×1463\* | 2048×1463 | 2048×1463 | 2048×1463 | — |
| `world-media/metal` | — | — | 2048×2048 | 2048×2048 | — |
| `world-media/plaster` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `world-media/teak` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `world-media/walnut` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |

## Altre risorse

- `actor-media/` · 1 PNG, 1 TXT, 60 WEBP
- `audio-boss/` · 26 OGG
- `audio-music/` · 3 OGG
- `audio-player/` · 8 OGG
- `audio-sfx/` · 11 OGG
- `audio-story/` · 9 OGG
- `audio-zombie/` · 1 JSON, 35 OGG
- `ui-fonts/` · 1 TTF, 1 TXT
- `ui-media/` · 1 MP4, 21 WEBP
- `world-media/` · 3 JPG, 2 TXT, 1 WEBP

Entry point e stili · `access.css`, `campaign.css`, `coop-support.css`, `hero-preview.css`, `index.html`, `story.css`, `touch-layout.css`, `ui.css`, `wave-hud.css`.
