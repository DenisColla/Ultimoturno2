# Ultimo Turno · Mappa dei moduli e degli asset

Inventario di 387 file. I percorsi partono da `build_apk/assets/`. La mappa iniziale è in [docs/ARCHITECTURE_MAP-V4-Fix.md](docs/ARCHITECTURE_MAP-V4-Fix.md).

## JavaScript · 61 file

Indice dei simboli per ricerca testuale, con un campione di nomi per modulo. Librerie e mesh sono conteggiate solo tramite i metadati dei file.

| Modulo | KiB | Ruolo | Simboli individuati |
|---|---:|---|---|
| `access.js` | 10.2 | Mixer, campioni, accessibilità visiva e sottotitoli | 18 · `save`, `gain`, `bus`, `refresh`, `samples` |
| `actor-data.js` | 2786.6 | Dati degli attori | Dati incorporati, solo metadati |
| `actors.js` | 100.1 | Modelli, abiti, capelli e labiale | 90 · `zombieGeometry`, `zombieMaterial`, `heroHair`, `speechTrack`, `playTaunt`, `shoeGeometry`, `attachHead`, `eagleDecalGeometry`, `risePose` |
| `arcade-fx.js` | 111.2 | Effetti arcade | 94 · `createPropFragmentPool`, `OrganicGibsPool`, `createWorldFX`, `bloodDroplets`, `createImpactMist`, `createAtmosphere`, `setLowQuality`, `setHorror`, `audioBank` |
| `boss-encounters.js` | 21.9 | Fasi e ingressi dei boss | 33 · `clamp`, `eliteBars`, `update`, `create`, `geo` |
| `campaign-stills.js` | 0.1 | Libreria | Solo metadati |
| `campaign.js` | 6.7 | Anteprime dei livelli e confronti in armeria | 8 · `plan`, `shape`, `close`, `preview`, `fallback` |
| `combat.js` | 197.4 | Combattimento; modalità `open` (ondate, tipi, Sigilli gemelli, record `turno.openworld`) | 230 · `setSword`, `startSlash`, `stepSlash`, `launchWave`, `stepWave`, `waveProps`, `coopQuota`, `hasElite`, `createPickupReplica`, `openRecord`, `saveOpenRecord`, `beginWave`, `startMission`, `paintSeals`, `openStatus`, `nextArchetype`, `wake`, `mutate`, `bodyImpact`, `enterBoss`, `stepBoss` |
| `coop-game.js` | 26.9 | Simulazione e comandi di squadra nei quattro mondi e nella città (blocco HUD `o`, sigilli e banner del guest); 2.0: input a 17 numeri (Lame, Furia), posa a 21 (vita in percentuale, Furia, maschera dei power-up), aura del compagno | 38 · `create`, `pack`, `packOpen`, `validOpen`, `validStatus`, `unpack`, `paintSeals`, `openCues`, `input`, `frame`, `guestStep`, `hostStep`, `update` |
| `coop-link.js` | 13.8 | Stanza e protocollo co-op; 2.0: hello a 4 elementi con il kit (potenziamenti e aspetto), rifiuto della 1.9 | 29 · `create`, `heartbeat`, `load`, `pause`, `finish`, `readiness`, `advance`, `packet`, `receive`, `open` |
| `coop-relay.js` | 3.5 | Client WebSocket per le stanze Internet | 8 · `endpoint`, `open`, `connect`, `disconnect`, `close`, `fail` |
| `coop-replica.js` | 37.2 | Replica della scena sul secondo telefono; in città interest culling (70 m, 40 attori, 12 cadaveri) e tipo replicato; 2.0: eventi POWER e KUNAI, CUT con FURY, mosse 0-11 secondo il tier, delta della città via `sceneFrame` | 31 · `capture`, `snapshot`, `interesting`, `pickCorpses`, `valid`, `syncFronts`, `animateFronts`, `prepareStage`, `replay`, `apply`, `update` |
| `damage-look.js` | 18.9 | Aspetto dei danni | 24 · `surfaceGrid`, `prepareInfluences`, `pigmentMaterial`, `setHealth`, `removePart` |
| `enemy-rigs.js` | 15.5 | Scheletri dei nemici | 15 · `create`, `muscle`, `vessel`, `setEliteProgress`, `transform`, `speak` |
| `environment-sfx.js` | 8.9 | Rotture e fiamme posizionali | 16 · `create`, `warm`, `broken`, `update`, `locate`, `impact`, `stop` |
| `graphics.js` | 2.9 | Scelta automatica del profilo e risoluzione adattiva | 8 · `preference`, `ceiling`, `limit`, `adapt`, `classify`, `sample` |
| `hero-preview.js` | 8.0 | Anteprima dei personaggi e posa dimostrativa | 15 · `studio`, `light`, `release`, `select`, `frame` |
| `loose-hand.js` | 19.1 | Mano separata | 17 · `topology`, `capGeometry`, `shellMaterial`, `shardMeshes`, `clearActor` |
| `main.js` | 108.5 | Avvio, ciclo di gioco, audio; modalità `open` (città, fine partita, pausa per riconnessione); 2.0: `owner.stats`, look del Guardaroba, kit del compagno, Lek co-op, interni «coperti» | 131 · `buyHero`, `selectHero`, `makeWorld`, `applyQuality`, `calibrateGraphics`, `updateCamera`, `connectionLost`, `leaveSession`, `pauseLocal`, `finishOpen`, `releaseZombieVoice`, `placeBossTag`, `nextLevel`, `decodeTaunt`, `playTauntCue`, `warmAmbience`, `playDistantCry`, `scareBuffer`, `playScare` |
| `menu-sound.js` | 4.3 | Musica di menu, pulsanti e feedback di gioco | 12 · `create`, `envelope`, `play`, `menu`, `motion`, `team`, `bind` |
| `openworld.js` | 108.8 | Mondo aperto: città procedurale su un disco di 400 m, otto quartieri, minimappa, sigilli e flow field | `create`, `nearestFree`, `route`, `flow`, `setFlowTarget`, `setSeal`, `minimap` |
| `ow-waves.js` | 6.5 | Regole delle sei ondate, tipi di zombie e missione «Sigilli gemelli» (nessun THREE) | `count`, `composition`, `deck`, `total`, `cap`, `growth`, `createMission`, `stepMission`, `pickPair` |
| `powerups.js` | 6.6 | Power-up a tempo del mondo aperto (2.0): catalogo append-only, siti per ondata, accumulo, maschera e numeri HUD (nessun THREE, nessun DOM) | `pickSites`, `createState`, `give`, `tick`, `left`, `mask`, `top`, `numbers` |
| `parliament.js` | 41.3 | Emiciclo, ali laterali e strada | 44 · `build`, `presidencyFire`, `intersect`, `mark`, `terraces`, `portals`, `dais`, `hall`, `office`, `wing`, `street`, `boulevard` |
| `ragdoll.js` | 15.7 | Cadute e articolazioni | 22 · `createSystem`, `impulseAt`, `sampleFloor`, `separate` |
| `reload-rig.js` | 11.0 | Animazioni di ricarica | 15 · `ramp`, `windowed`, `pool`, `drop`, `step` |
| `roster.js` | 16.0 | Roster usato dal gioco | Dati o proprietà |
| `samurai-data.js` | 490.8 | Mesh, pesi e UV del Samurai (non leggere per intero) | Solo metadati |
| `samurai-moves.js` | 19.2 | Mosse 12-23 del Samurai: tracce, corpo, passi, tempi, infilzate (vedi [docs/SAMURAI.md](docs/SAMURAI.md)) | `pose`, `spin`, `stance`, `lift`, `duration`, `specs` |
| `samurai.js` | 8.4 | Armatura, katana e fodero del Samurai sullo scheletro del gioco | `dress`, `katana`, `hilt`, `saya`, `body` |
| `skanderbeg.js` | 24.1 | Armatura, mantello, spada e presa a due mani | 29 · `create`, `helmet`, `beard`, `cuirass`, `cloak`, `blade`, `fire`, `step`, `pose`, `getBladeWorld` |
| `story-actors.js` | 13.8 | Pose, gesti e labiale dei protagonisti e di Idramo | 13 · `v`, `unit`, `wardrobe`, `finish`, `mesh` |
| `story-chapters.js` | 25.9 | Stiva, ascensore della Compagnia ed emiciclo | 35 · `unit`, `smooth`, `linear`, `kit`, `rand` |
| `story-foley.js` | 7.4 | Rumori di scena sincronizzati | 10 · `coefficient`, `make`, `noise`, `clip`, `layer` |
| `story-house.js` | 12.7 | Casa, televisione in diretta e regia | 19 · `sat`, `sm`, `create`, `texture`, `paint` |
| `story.js` | 10.7 | Capitoli, tempi delle battute, parlato e transizioni | 19 · `eligible`, `clip`, `envelope`, `timeline`, `schedule` |
| `sword-fx.js` | 34.0 | Taglio della mesh animata, tagli ritardati, caduta e fiamme | 30 · `capture`, `freeze`, `polygon`, `seal`, `fireBatch`, `hit`, `landing`, `launch`, `tumble`, `plume`, `update`, `dispose` |
| `sword-moves.js` | 27.3 | Mosse samurai di Skanderbeg: Iaido caricato, Scatto, Parata e contrattacco | `moves`, `pose`, `createState`, `chain`, `block`, `parryResult`, `heavyDamage`, `dashStep` |
| `sword-pose.js` | 2.5 | Traiettoria condivisa fra posa e simulazione | 2 · `pose` |
| `sword-wave.js` | 5.2 | Onda d’urto, scia e particelle | 6 · `profile`, `strip`, `create`, `show`, `hide`, `dispose` |
| `three.js` | 654.2 | Libreria | Solo metadati |
| `touch-layout.js` | 6.6 | Dimensioni e posizione dei comandi touch | 8 · `$`, `clamp`, `px`, `position`, `arrange` |
| `ui.js` | 85.9 | Menu e HUD; Mondo aperto (scheda, minimappa, sigilli, Potere Gemello, risultati), Parata/Scatto, stato della rete; 2.0: Potenziamenti, Guardaroba, chip dei power-up, LAME/FURIA, porte e power-up in minimappa | 118 · `campaignLabel`, `continueCampaign`, `openWorldSetup`, `startSession`, `pauseFooter`, `heroOffer`, `openCoop`, `coopSetup`, `setCoopProgress`, `coopStatus`, `coopHUD`, `openHUD`, `drawMinimap`, `samuraiHUD`, `netHUD`, `openResult`, `confirmPause`, `showRevive`, `settingsPanel`, `showLoading`, `renderHeroGrid`, `updateHUD` |
| `upgrades.js` | 6.2 | Potenziamenti con i Lek (2.0): Danno/Vita/Velocità degli umani, tier di Skanderbeg, kit co-op (`turno.heroUpgrades`) | `levels`, `cost`, `tierCost`, `buy`, `buyTier`, `stats`, `kit`, `validKit`, `fromKit`, `describe` |
| `voice-space.js` | 4.3 | Posizione delle voci e riverbero dei boss | 11 · `locate`, `distanceMix`, `impulse`, `openRoom`, `priority` |
| `wardrobe.js` | 7.6 | Guardaroba (2.0): catalogo per slot, acquisti, look salvato e `compose` per `ArcActors.create` (`turno.wardrobe`, `turno.wardrobeOwned`) | `slots`, `look`, `owns`, `buy`, `set`, `valid`, `compose`, `key` |
| `wave-hud.js` | 1.4 | Indicatori della sequenza al mirino e impulso tattile | 2 · `settings`, `update` |
| `world-media/gltf-loader.js` | 108.0 | Libreria | Solo metadati |
| `world-media/meshopt-decoder.js` | 24.6 | Libreria | Solo metadati |
| `worlds.js` | 163.7 | Ambienti e distruzione | 214 · `wavePath`, `sceneFrame`, `applyScene`, `villaGarden`, `cameraCast`, `updateLift`, `bloodProbe`, `bloodMark`, `glassPane`, `destroyProp`, `breakProp`, `setLowQuality`, `loadPBRTex`, `applyWetFloorShader`, `applyWetWallShader`, `buildFloors`, `isHoleAt` |
| `world-media/` · m000, m011–m012, m025–m027, m042, m065, m096, m098–m099 (`.js`) | 1850.3 | 11 mesh | Solo metadati |

## Texture PBR · 128 mappe in 46 gruppi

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
- `audio-boss/` · 26 WAV
- `audio-music/` · 3 WAV
- `audio-player/` · 8 WAV
- `audio-sfx/` · 11 WAV
- `audio-story/` · 9 WAV
- `audio-zombie/` · 1 JSON, 35 WAV
- `ui-fonts/` · 1 TTF, 1 TXT
- `ui-media/` · 1 MP4, 20 WEBP
- `world-media/` · 3 JPG, 2 TXT, 1 WEBP

Entry point e stili · `access.css`, `campaign.css`, `coop-support.css`, `hero-preview.css`, `index.html`, `story.css`, `touch-layout.css`, `ui.css`, `wave-hud.css`.
