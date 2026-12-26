# Ultimo Turno · Mappa dei moduli e degli asset

Inventario di 404 file. I percorsi partono da `build_apk/assets/`. La mappa iniziale è in [docs/ARCHITECTURE_MAP-V4-Fix.md](docs/ARCHITECTURE_MAP-V4-Fix.md).

## JavaScript · 77 file

Indice dei simboli per ricerca testuale, con un campione di nomi per modulo. Librerie e mesh sono conteggiate solo tramite i metadati dei file.

| Modulo | KiB | Ruolo | Simboli individuati |
|---|---:|---|---|
| `access.js` | 10.2 | Mixer, campioni, accessibilità visiva e sottotitoli | 18 · `save`, `gain`, `bus`, `refresh`, `samples` |
| `actor-data.js` | 2786.6 | Dati degli attori | Dati incorporati, solo metadati |
| `actors.js` | 115.3 | Modelli, abiti, capelli e labiale | 101 · `zombieGeometry`, `zombieMaterial`, `heroHair`, `speechTrack`, `playTaunt`, `shoeGeometry`, `attachHead`, `eagleDecalGeometry`, `risePose` |
| `arcade-fx.js` | 118.3 | Effetti arcade | 100 · `createPropFragmentPool`, `OrganicGibsPool`, `createWorldFX`, `bloodDroplets`, `createImpactMist`, `createAtmosphere`, `setLowQuality`, `setHorror`, `audioBank` |
| `audio-decode.js` | 2.9 | Decodifica Opus alla frequenza originale e giunzione dei cicli | 6 · `wav`, `rate`, `decoder`, `decode`, `attempt` |
| `boss-encounters.js` | 21.9 | Fasi e ingressi dei boss | 33 · `clamp`, `eliteBars`, `update`, `create`, `geo` |
| `camera-feel.js` | 3.9 | Libreria | Solo metadati |
| `camera-feel.js` | 3.9 | Campo visivo, scossa direzionale e micro hit-stop | `UTCameraFeel`: `create`, `step`, `shot`, `force`, `cut`, `stop`, `freeze` |
| `campaign-stills.js` | 0.1 | Libreria | Solo metadati |
| `campaign.js` | 7.2 | Anteprime dei livelli e confronti in armeria | 10 · `plan`, `shape`, `close`, `preview`, `fallback` |
| `combat-ai.js` | 34.0 | Comparsa, inseguimento e attacchi dei nemici comuni | 32 · `create`, `runnerBag`, `refill`, `wake`, `ambushNear` |
| `combat-bosses.js` | 6.3 | Ingresso, barre e comportamento dei boss | 11 · `create`, `updateHeavyBars`, `focusedBoss`, `secondBoss`, `flushTaunt` |
| `combat-economy.js` | 30.9 | Armi, curve dei livelli, Lek, negozio e bottino | 44 · `coopQuota`, `hasElite`, `seeded`, `rounded`, `pickupSeed` |
| `combat-missions.js` | 19.9 | Missioni, varchi, ondate e potenziamenti | 29 · `create`, `objective`, `tasksLeft`, `onTask`, `stepTasks` |
| `combat-politics.js` | 20.1 | Avidità, figure del potere e tattiche di gruppo | `UTPolitics`: `kindFor`, `vitality`, `heavyStroke`, `nearestStamp`, `createShow`, `create` |
| `combat-reactions.js` | 3.2 | Libreria | Solo metadati |
| `combat-reactions.js` | 3.2 | Inciampi, torsioni e accessori degli zombie | `UTReactions`: `strike`, `step`, `pace`, `tripPose`, `gadgetFor` |
| `combat.js` | 180.9 | Combattimento | 181 · `setSword`, `startSlash`, `stepSlash`, `launchWave`, `stepWave`, `waveProps`, `nextArchetype`, `placePropsJob`, `bodyImpact`, `startReload` |
| `coop-game.js` | 37.8 | Simulazione e comandi di squadra nei quattro mondi | 47 · `create`, `pack`, `validStatus`, `unpack`, `input`, `frame`, `guestStep`, `hostStep`, `update` |
| `coop-link.js` | 23.7 | Stanza e protocollo co-op | 44 · `create`, `heartbeat`, `load`, `pause`, `finish`, `readiness`, `advance`, `packet`, `receive`, `open` |
| `coop-relay.js` | 10.1 | Client WebSocket per le stanze Internet | 23 · `endpoint`, `open`, `connect`, `disconnect`, `close`, `fail` |
| `coop-replica.js` | 47.8 | Replica della scena sul secondo telefono | 35 · `capture`, `snapshot`, `valid`, `syncFronts`, `animateFronts`, `prepareStage`, `replay`, `apply`, `update` |
| `damage-look.js` | 18.9 | Aspetto dei danni | 24 · `surfaceGrid`, `prepareInfluences`, `pigmentMaterial`, `setHealth`, `removePart` |
| `diagnostics.js` | 10.5 | Registro errori e benchmark delle prestazioni | 22 · `read`, `save`, `clean`, `log`, `place` |
| `enemy-rigs.js` | 25.5 | Scheletri dei nemici | 22 · `create`, `muscle`, `vessel`, `setEliteProgress`, `transform`, `speak` |
| `environment-sfx.js` | 8.9 | Rotture e fiamme posizionali | 16 · `create`, `warm`, `broken`, `update`, `locate`, `impact`, `stop` |
| `gamepad.js` | 14.2 | Libreria | Solo metadati |
| `gamepad.js` | 14.2 | Controller Bluetooth: gioco, menu, rimappatura, simboli e vibrazione | `UTPad`: `attach`, `step`, `assign`, `nearest`, `rumble`, `panel` |
| `graphics.js` | 2.9 | Scelta automatica del profilo e risoluzione adattiva | 8 · `preference`, `ceiling`, `limit`, `adapt`, `classify`, `sample` |
| `gyro.js` | 5.2 | Libreria | Solo metadati |
| `gyro.js` | 5.2 | Mira con il giroscopio | `UTGyro`: `attach`, `set`, `convert`, `steady`, `panel` |
| `haptics.js` | 4.0 | Libreria | Solo metadati |
| `haptics.js` | 4.0 | Vibrazione per arma ed evento, telefono o controller | `UTHaptics`: `cue`, `play`, `set`, `panel` |
| `hero-preview.js` | 10.1 | Anteprima dei personaggi e posa dimostrativa | 20 · `studio`, `light`, `release`, `select`, `demo` |
| `loose-hand.js` | 19.1 | Mano separata | 17 · `topology`, `capGeometry`, `shellMaterial`, `shardMeshes`, `clearActor` |
| `main.js` | 124.3 | Avvio, ciclo di gioco, audio | 144 · `buyHero`, `selectHero`, `makeWorld`, `applyQuality`, `calibrateGraphics`, `updateCamera`, `connectionLost`, `leaveSession`, `pauseLocal`, `releaseZombieVoice`, `placeBossTag`, `nextLevel`, `decodeTaunt`, `playTauntCue`, `warmAmbience`, `playDistantCry`, `scareBuffer`, `playScare` |
| `menu-sound.js` | 4.3 | Musica di menu, pulsanti e feedback di gioco | 12 · `create`, `envelope`, `play`, `menu`, `motion`, `team`, `bind` |
| `openworld.js` | 155.7 | Libreria | Solo metadati |
| `ow-waves.js` | 6.8 | Libreria | Solo metadati |
| `paper-fx.js` | 7.7 | Banconote e fogli in volo | `UTPaperFX`: `BURSTS`, `create` |
| `parliament.js` | 41.9 | Emiciclo, ali laterali e strada | 44 · `build`, `presidencyFire`, `intersect`, `mark`, `terraces`, `portals`, `dais`, `hall`, `office`, `wing`, `street`, `boulevard` |
| `powerups.js` | 6.6 | Libreria | Solo metadati |
| `ragdoll.js` | 17.8 | Cadute e articolazioni | 23 · `createSystem`, `impulseAt`, `sampleFloor`, `separate` |
| `reload-rig.js` | 11.0 | Animazioni di ricarica | 15 · `ramp`, `windowed`, `pool`, `drop`, `step` |
| `roster.js` | 17.1 | Roster usato dal gioco | Dati o proprietà |
| `samurai-data.js` | 490.8 | Mesh, pesi e UV del Samurai | Solo metadati |
| `samurai-moves.js` | 19.2 | Tracce, tempi e infilzate delle mosse del Samurai | 12 · `clamp01`, `wheel`, `spin`, `lift`, `duration` |
| `samurai.js` | 8.4 | Armatura, katana e fodero del Samurai | 15 · `bytes`, `armour`, `gloves`, `covered`, `hilt` |
| `satire-props.js` | 7.2 | Oggetti politici distruttibili e loro posti | `UTSatire`: `RULES`, `PLACES`, `make`, `decorate`, `chamber` |
| `save-vault.js` | 8.8 | Copia interna dei salvataggi, esportazione, importazione, versione sul sito | 24 · `store`, `mine`, `collect`, `digest`, `open` |
| `skanderbeg.js` | 47.1 | Armatura, mantello, spada e presa a due mani | 45 · `create`, `helmet`, `beard`, `cuirass`, `cloak`, `blade`, `fire`, `step`, `pose`, `getBladeWorld` |
| `stages.js` | 34.9 | Viaggio Arcade: i 13 ambienti, obiettivi, varchi e testi | 20 · `lamp`, `lit`, `valve`, `panel`, `breakable` |
| `story-actors.js` | 13.8 | Pose, gesti e labiale dei protagonisti e di Idramo | 13 · `v`, `unit`, `wardrobe`, `finish`, `mesh` |
| `story-chapters.js` | 25.9 | Stiva, ascensore della Compagnia ed emiciclo | 35 · `unit`, `smooth`, `linear`, `kit`, `rand` |
| `story-foley.js` | 7.4 | Rumori di scena sincronizzati | 10 · `coefficient`, `make`, `noise`, `clip`, `layer` |
| `story-house.js` | 12.7 | Casa, televisione in diretta e regia | 19 · `sat`, `sm`, `create`, `texture`, `paint` |
| `story.js` | 10.7 | Capitoli, tempi delle battute, parlato e transizioni | 19 · `eligible`, `clip`, `envelope`, `timeline`, `schedule` |
| `sword-fx.js` | 34.0 | Taglio della mesh animata, caduta e fiamme | 39 · `capture`, `freeze`, `polygon`, `seal`, `fireBatch`, `hit`, `landing`, `launch`, `tumble`, `plume`, `update`, `dispose` |
| `sword-moves.js` | 27.3 | Libreria | Solo metadati |
| `sword-pose.js` | 2.7 | Traiettoria condivisa fra posa e simulazione | 2 · `pose` |
| `sword-wave.js` | 5.2 | Onda d’urto, scia e particelle | 6 · `profile`, `strip`, `create`, `show`, `hide`, `dispose` |
| `three.js` | 654.2 | Libreria | Solo metadati |
| `touch-layout.js` | 6.6 | Dimensioni e posizione dei comandi touch | 9 · `$`, `clamp`, `px`, `position`, `arrange` |
| `ui.js` | 104.8 | Menu e HUD | 138 · `campaignLabel`, `continueCampaign`, `startSession`, `pauseFooter`, `heroOffer`, `openCoop`, `coopSetup`, `setCoopProgress`, `coopStatus`, `coopHUD`, `confirmPause`, `showRevive`, `setAutoQuality`, `fadeBoot`, `revealMenu`, `settingsPanel`, `showInterlude`, `showLoading`, `renderHeroGrid`, `updateHUD` |
| `upgrades.js` | 7.0 | Libreria | Solo metadati |
| `voice-space.js` | 4.3 | Posizione delle voci e riverbero dei boss | 11 · `locate`, `distanceMix`, `impulse`, `openRoom`, `priority` |
| `wardrobe.js` | 8.3 | Libreria | Solo metadati |
| `wave-hud.js` | 1.4 | Indicatori della sequenza al mirino e impulso tattile | 2 · `settings`, `update` |
| `world-media/gltf-loader.js` | 108.0 | Libreria | Solo metadati |
| `world-media/meshopt-decoder.js` | 24.6 | Libreria | Solo metadati |
| `worlds.js` | 177.8 | Ambienti e distruzione | 232 · `wavePath`, `sceneFrame`, `applyScene`, `villaGarden`, `cameraCast`, `updateLift`, `bloodProbe`, `bloodMark`, `glassPane`, `destroyProp`, `breakProp`, `setLowQuality`, `loadPBRTex`, `applyWetFloorShader`, `applyWetWallShader`, `buildFloors`, `isHoleAt` |
| `world-media/` · m000, m011–m012, m025–m027, m042, m065, m096, m098–m099 (`.js`) | 1850.3 | 11 mesh | Solo metadati |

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

Entry point e stili · `access.css`, `campaign.css`, `controls.css`, `coop-support.css`, `hero-preview.css`, `index.html`, `story.css`, `touch-layout.css`, `ui.css`, `wave-hud.css`.
