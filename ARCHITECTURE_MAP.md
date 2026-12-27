# Ultimo Turno · Mappa dei moduli e degli asset

Inventario di 576 file. I percorsi partono da `build_apk/assets/`. La mappa iniziale è in [docs/ARCHITECTURE_MAP-V4-Fix.md](docs/ARCHITECTURE_MAP-V4-Fix.md).

## JavaScript · 101 file

Indice dei simboli per ricerca testuale, con un campione di nomi per modulo. Librerie e mesh sono conteggiate solo tramite i metadati dei file.

| Modulo | KiB | Ruolo | Simboli individuati |
|---|---:|---|---|
| `access.js` | 12.9 | Mixer, campioni, accessibilità visiva e sottotitoli | 23 · `save`, `gain`, `bus`, `refresh`, `samples` |
| `actor-data.js` | 2786.6 | Dati degli attori | Dati incorporati, solo metadati |
| `actors.js` | 132.5 | Modelli, abiti, capelli e labiale | 110 · `zombieGeometry`, `zombieMaterial`, `heroHair`, `speechTrack`, `playTaunt`, `shoeGeometry`, `attachHead`, `eagleDecalGeometry`, `risePose` |
| `arcade-fx.js` | 128.1 | Effetti arcade | 107 · `createPropFragmentPool`, `OrganicGibsPool`, `createWorldFX`, `bloodDroplets`, `createImpactMist`, `createAtmosphere`, `setLowQuality`, `setHorror`, `audioBank` |
| `audio-decode.js` | 2.9 | Decodifica Opus alla frequenza originale e giunzione dei cicli | 6 · `wav`, `rate`, `decoder`, `decode`, `attempt` |
| `blackout.js` | 1.7 | Blackout improvviso nei livelli al chiuso | 5 · `create`, `pick`, `reset`, `stutter`, `step` |
| `boss-encounters.js` | 34.0 | Colpi, telegrafi e finestre dei boss | 46 · `clamp`, `eliteBars`, `update`, `create`, `plain` |
| `boss-stage.js` | 4.6 | Tre atti dei boss, palco e terminali di voto | 4 · `gates`, `note`, `create`, `count` |
| `camera-feel.js` | 4.0 | Campo visivo, scossa direzionale e micro hit-stop | 11 · `clamp`, `create`, `reset`, `choose`, `step` |
| `campaign-stills.js` | 0.1 | Libreria | Solo metadati |
| `campaign.js` | 7.5 | Anteprime dei livelli e confronti in armeria | 10 · `plan`, `shape`, `close`, `preview`, `fallback` |
| `coach.js` | 2.5 | Suggerimenti brevi nel livello 1 e in Training | 8 · `read`, `write`, `enabled`, `setEnabled`, `reset` |
| `combat-ai.js` | 34.2 | Comparsa, inseguimento e attacchi dei nemici comuni | 33 · `create`, `runnerBag`, `refill`, `wake`, `ambushNear` |
| `combat-bosses.js` | 7.8 | Ingresso, barre e comportamento dei boss | 14 · `create`, `updateHeavyBars`, `focusedBoss`, `secondBoss`, `flushTaunt` |
| `combat-economy.js` | 33.0 | Armi, curve dei livelli, Lek, negozio e bottino | 44 · `coopQuota`, `hasElite`, `seeded`, `rounded`, `pickupSeed` |
| `combat-missions.js` | 20.2 | Missioni, varchi, ondate e potenziamenti | 36 · `create`, `objective`, `tasksLeft`, `onTask`, `atWork` |
| `combat-politics.js` | 20.9 | Avidità, figure del potere e tattiche di gruppo | 32 · `vitality`, `kindFor`, `profile`, `heavyStroke`, `nearestStamp` |
| `combat-reactions.js` | 3.2 | Inciampi, torsioni e accessori degli zombie | 8 · `clamp`, `heavy`, `gadgetFor`, `clear`, `strike` |
| `combat-team.js` | 6.0 | Obiettivi satirici, Lek delle stelle e co-op, Brindisi e caveau | 15 · `starLek`, `coopLek`, `n`, `create`, `earn` |
| `combat.js` | 193.6 | Combattimento | 195 · `setSword`, `startSlash`, `stepSlash`, `launchWave`, `stepWave`, `waveProps`, `nextArchetype`, `placePropsJob`, `bodyImpact`, `startReload` |
| `coop-game.js` | 39.6 | Simulazione e comandi di squadra nei quattro mondi | 47 · `create`, `pack`, `validStatus`, `unpack`, `input`, `frame`, `guestStep`, `hostStep`, `update` |
| `coop-link.js` | 24.6 | Stanza e protocollo co-op | 44 · `create`, `heartbeat`, `load`, `pause`, `finish`, `readiness`, `advance`, `packet`, `receive`, `open` |
| `coop-relay.js` | 10.1 | Client WebSocket per le stanze Internet | 23 · `endpoint`, `open`, `connect`, `disconnect`, `close`, `fail` |
| `coop-replica.js` | 49.4 | Replica della scena sul secondo telefono | 37 · `capture`, `snapshot`, `valid`, `syncFronts`, `animateFronts`, `prepareStage`, `replay`, `apply`, `update` |
| `damage-look.js` | 25.8 | Aspetto dei danni | 29 · `surfaceGrid`, `prepareInfluences`, `pigmentMaterial`, `setHealth`, `removePart` |
| `diagnostics.js` | 10.5 | Registro errori e benchmark delle prestazioni | 22 · `read`, `save`, `clean`, `log`, `place` |
| `dossier.js` | 8.3 | Archivio: documenti, manifesti e radio nei 13 livelli | 10 · `item`, `found`, `keep`, `place`, `model` |
| `enemy-rigs.js` | 30.3 | Scheletri dei nemici | 24 · `create`, `muscle`, `vessel`, `setEliteProgress`, `transform`, `speak` |
| `environment-sfx.js` | 8.9 | Rotture e fiamme posizionali | 16 · `create`, `warm`, `broken`, `update`, `locate`, `impact`, `stop` |
| `gamepad.js` | 14.2 | Controller Bluetooth: gioco, menu, rimappatura, simboli e vibrazione | 34 · `save`, `family`, `stick`, `curve`, `down` |
| `graphics.js` | 6.1 | Scelta automatica del profilo e risoluzione adattiva | 12 · `preference`, `ceiling`, `limit`, `adapt`, `classify`, `sample` |
| `gyro.js` | 5.2 | Mira con il giroscopio | 11 · `angle`, `convert`, `steady`, `motion`, `listen` |
| `hands.js` | 2.0 | Mani al lavoro su volanti e tastiere | 5 · `smooth`, `grip`, `keys`, `at`, `create` |
| `haptics.js` | 4.2 | Vibrazione per arma ed evento, telefono o controller | 8 · `clock`, `native`, `available`, `play`, `cue` |
| `hero-aaron-data.js` | 446.6 | Mesh, pesi e UV di Aaron | Solo metadati |
| `hero-abilities.js` | 9.9 | Abilità di Edo, Salo e Aaron | 22 · `byId`, `indexOf`, `clamp`, `create`, `state` |
| `hero-edo-data.js` | 443.2 | Mesh, pesi e UV di Edo | Solo metadati |
| `hero-preview.js` | 10.2 | Anteprima dei personaggi e posa dimostrativa | 20 · `studio`, `light`, `release`, `select`, `demo` |
| `hero-salo-data.js` | 471.7 | Mesh, pesi e UV di Salo | Solo metadati |
| `hero-skan-data.js` | 595.4 | Mesh, pesi e UV di Skanderbeg | Solo metadati |
| `hero-stories.js` | 6.2 | Indizi personali degli eroi nei livelli | 6 · `read`, `keep`, `place`, `create`, `update` |
| `hero-suit.js` | 20.2 | Figure fotografiche di Edo, Salo, Aaron e Skanderbeg, pieghe, labiale e giubbotto | 20 · `data`, `has`, `bytes`, `straighten`, `at` |
| `i18n.js` | 5.4 | Traduzione dell’interfaccia in albanese e inglese | 14 · `add`, `wordy`, `core`, `piece`, `t` |
| `knife-moves.js` | 6.7 | Mosse con coltelli e sai | 1 · `dash` |
| `knives.js` | 4.2 | Forme di coltello da caccia e sai | 6 · `knife`, `handle`, `knifeSheath`, `sai`, `saiHandle` |
| `lang-en.js` | 73.4 | Testi in inglese, generati da tools/lingue.tsv | Dati o proprietà |
| `lang-sq.js` | 75.8 | Testi in albanese, generati da tools/lingue.tsv | Dati o proprietà |
| `loose-hand.js` | 19.1 | Mano separata | 17 · `topology`, `capGeometry`, `shellMaterial`, `shardMeshes`, `clearActor` |
| `main.js` | 145.3 | Avvio, ciclo di gioco, audio | 168 · `buyHero`, `selectHero`, `makeWorld`, `applyQuality`, `calibrateGraphics`, `updateCamera`, `connectionLost`, `leaveSession`, `pauseLocal`, `releaseZombieVoice`, `placeBossTag`, `nextLevel`, `decodeTaunt`, `playTauntCue`, `warmAmbience`, `playDistantCry`, `scareBuffer`, `playScare` |
| `menu-sound.js` | 4.7 | Musica di menu, pulsanti e feedback di gioco | 12 · `create`, `envelope`, `play`, `menu`, `motion`, `team`, `bind` |
| `mission-guide.js` | 6.2 | Cerchi, frecce e ripresa degli obiettivi | 12 · `create`, `flat`, `paint`, `layer`, `open` |
| `music-layers.js` | 5.3 | Colonna sonora adattiva dei livelli a tre strati sincronizzati | 11 · `danger`, `ramp`, `create`, `length`, `lay` |
| `openworld.js` | 155.7 | Libreria | Solo metadati |
| `ow-waves.js` | 6.8 | Libreria | Solo metadati |
| `paper-fx.js` | 7.7 | Banconote e fogli in volo | 10 · `picture`, `note`, `sheet`, `create`, `pool` |
| `parliament.js` | 40.8 | Emiciclo, ali laterali e strada | 43 · `build`, `presidencyFire`, `intersect`, `mark`, `terraces`, `portals`, `dais`, `hall`, `office`, `wing`, `street`, `boulevard` |
| `powerups.js` | 7.0 | Libreria | Solo metadati |
| `prop-kit.js` | 2284.1 | Modelli fotografici degli oggetti di scena e loro materiale unico | 5 · `read`, `geometry`, `size`, `dress`, `material` |
| `ragdoll.js` | 18.6 | Cadute e articolazioni | 23 · `createSystem`, `impulseAt`, `sampleFloor`, `separate` |
| `reload-rig.js` | 11.6 | Animazioni di ricarica | 15 · `ramp`, `windowed`, `pool`, `drop`, `step` |
| `roster.js` | 27.3 | Roster usato dal gioco | Dati o proprietà |
| `samurai-data.js` | 490.8 | Mesh, pesi e UV del Samurai | Solo metadati |
| `samurai-moves.js` | 19.2 | Tracce, tempi e infilzate delle mosse del Samurai | 12 · `clamp01`, `wheel`, `spin`, `lift`, `duration` |
| `samurai.js` | 8.4 | Armatura, katana e fodero del Samurai | 15 · `bytes`, `armour`, `gloves`, `covered`, `hilt` |
| `satire-posters.js` | 10.6 | Manifesti, striscioni e schermi della propaganda | 10 · `face`, `text`, `poster`, `paper`, `foot` |
| `satire-props.js` | 7.8 | Oggetti politici distruttibili e loro posti | 6 · `put`, `model`, `front`, `wide`, `decorate` |
| `save-vault.js` | 8.8 | Copia interna dei salvataggi, esportazione, importazione, versione sul sito | 24 · `store`, `mine`, `collect`, `digest`, `open` |
| `skanderbeg.js` | 52.9 | Armatura, mantello, spada e presa a due mani | 48 · `create`, `helmet`, `beard`, `cuirass`, `cloak`, `blade`, `fire`, `step`, `pose`, `getBladeWorld` |
| `stages.js` | 33.7 | Viaggio Arcade: i 13 ambienti, obiettivi, varchi e testi | 21 · `lamp`, `lit`, `valve`, `panel`, `breakable` |
| `story-actors.js` | 13.8 | Pose, gesti e labiale dei protagonisti e di Idramo | 13 · `v`, `unit`, `wardrobe`, `finish`, `mesh` |
| `story-chapters.js` | 26.2 | Stiva, ascensore della Compagnia, emiciclo ed Epilogo | 35 · `unit`, `smooth`, `linear`, `kit`, `rand` |
| `story-epilogue.js` | 8.2 | Regia e gesti dell’Epilogo | 9 · `smooth`, `floorAt`, `act`, `mat`, `part` |
| `story-foley.js` | 8.2 | Rumori di scena sincronizzati | 10 · `coefficient`, `make`, `noise`, `clip`, `layer` |
| `story-house.js` | 12.7 | Casa, televisione in diretta e regia | 19 · `sat`, `sm`, `create`, `texture`, `paint` |
| `story.js` | 12.0 | Capitoli, tempi delle battute, parlato e transizioni | 20 · `eligible`, `epilogue`, `clip`, `envelope`, `timeline` |
| `sword-fx.js` | 34.0 | Taglio della mesh animata, caduta e fiamme | 39 · `capture`, `freeze`, `polygon`, `seal`, `fireBatch`, `hit`, `landing`, `launch`, `tumble`, `plume`, `update`, `dispose` |
| `sword-moves.js` | 34.0 | Libreria | Solo metadati |
| `sword-pose.js` | 2.7 | Traiettoria condivisa fra posa e simulazione | 2 · `pose` |
| `sword-wave.js` | 5.2 | Onda d’urto, scia e particelle | 6 · `profile`, `strip`, `create`, `show`, `hide`, `dispose` |
| `three.js` | 654.2 | Libreria | Solo metadati |
| `touch-layout.js` | 6.6 | Dimensioni e posizione dei comandi touch | 9 · `$`, `clamp`, `px`, `position`, `arrange` |
| `ui.js` | 111.6 | Menu e HUD | 145 · `campaignLabel`, `continueCampaign`, `startSession`, `pauseFooter`, `heroOffer`, `openCoop`, `coopSetup`, `setCoopProgress`, `coopStatus`, `coopHUD`, `confirmPause`, `showRevive`, `setAutoQuality`, `fadeBoot`, `revealMenu`, `settingsPanel`, `showInterlude`, `showLoading`, `renderHeroGrid`, `updateHUD` |
| `upgrades.js` | 9.3 | Libreria | Solo metadati |
| `voice-space.js` | 4.3 | Posizione delle voci e riverbero dei boss | 11 · `locate`, `distanceMix`, `impulse`, `openRoom`, `priority` |
| `wardrobe.js` | 9.0 | Libreria | Solo metadati |
| `wave-hud.js` | 1.4 | Indicatori della sequenza al mirino e impulso tattile | 2 · `settings`, `update` |
| `weapon-data.js` | 693.7 | Forme fotografiche delle armi, generate da tools/weapon_kit | Solo metadati |
| `world-media/gltf-loader.js` | 108.0 | Libreria | Solo metadati |
| `world-media/meshopt-decoder.js` | 24.6 | Libreria | Solo metadati |
| `worlds.js` | 213.8 | Ambienti e distruzione | 265 · `wavePath`, `sceneFrame`, `applyScene`, `villaGarden`, `cameraCast`, `updateLift`, `bloodProbe`, `bloodMark`, `glassPane`, `destroyProp`, `breakProp`, `setLowQuality`, `loadPBRTex`, `applyWetFloorShader`, `applyWetWallShader`, `buildFloors`, `isHoleAt` |
| `world-media/` · m000, m011–m012, m025–m027, m042, m065, m096, m098–m099 (`.js`) | 1850.3 | 11 mesh | Solo metadati |

## Texture PBR · 208 mappe in 73 gruppi

Il suffisso segue il nome di base, per esempio `-normal.webp`. Le dimensioni sono in pixel. Un trattino indica un suffisso assente. Nella colonna Albedo compaiono anche i file colore senza suffisso, indicati con un asterisco.

| Percorso di base | Albedo | AO | Normal | Roughness | Altre mappe |
|---|---:|---:|---:|---:|---|
| `actor-media/anatomical-femaledark` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/anatomical-femalelight` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/anatomical-maledark` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/anatomical-malelight` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/cloth` | — | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/hair-flow` | — | — | 2048×2048 | 2048×2048 | — |
| `actor-media/hero-aaron` | 2048×2048 | — | 1024×1024 | — | orm |
| `actor-media/hero-edo` | 2048×2048 | — | 1024×1024 | — | orm |
| `actor-media/hero-salo` | 2048×2048 | — | 1024×1024 | — | orm |
| `actor-media/hero-skan` | 2048×2048 | — | 1024×1024 | — | orm |
| `actor-media/kevlar` | 1024×512 | — | 1024×512 | — | — |
| `actor-media/outfit_baal` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_blade_syndicate_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_bunker_commander_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_candelabrum_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_corrupt_cash_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_desert_insurgent_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_final_boss_z8` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_incinerator_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_knife_assassin_boss` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_magnate` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_parliament_clerk` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_parliament_idramo` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_parliament_marshal` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_parliament_saliveriscia` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
| `actor-media/outfit_parliament_warden` | 512×512\* | 512×512 | 512×512 | 512×512 | — |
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
| `weapon-media/ak` | 1024×316 | — | 512×158 | — | orm |
| `weapon-media/barrett` | 1024×276 | — | 512×138 | — | orm |
| `weapon-media/crossbow` | 1024×304 | — | 512×152 | — | orm |
| `weapon-media/flamer` | 1024×292 | — | 512×146 | — | orm |
| `weapon-media/launcher` | 1024×392 | — | 512×196 | — | orm |
| `weapon-media/m249` | 1024×280 | — | 512×140 | — | orm |
| `weapon-media/m870` | 1024×188 | — | 512×94 | — | orm |
| `weapon-media/minigun` | 1024×548 | — | 512×274 | — | orm |
| `weapon-media/mp5` | 1024×412 | — | 512×206 | — | orm |
| `weapon-media/pistol` | 1024×652 | — | 512×326 | — | orm |
| `weapon-media/python` | 1024×516 | — | 512×258 | — | orm |
| `weapon-media/sawn` | 1024×388 | — | 512×194 | — | orm |
| `weapon-media/scar` | 1024×360 | — | 512×180 | — | orm |
| `weapon-media/shotgun` | 1024×188 | — | 512×94 | — | orm |
| `weapon-media/uzi` | 1024×852 | — | 512×426 | — | orm |
| `world-media/metal` | — | — | 2048×2048 | 2048×2048 | — |
| `world-media/plaster` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `world-media/teak` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `world-media/walnut` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |

## Altre risorse

- `actor-media/` · 1 PNG, 1 TXT, 75 WEBP
- `audio-boss/` · 60 OGG
- `audio-hero/` · 10 OGG, 1 TXT
- `audio-music/` · 5 OGG
- `audio-player/` · 8 OGG
- `audio-radio/` · 4 OGG
- `audio-sfx/` · 11 OGG
- `audio-story/` · 13 OGG
- `audio-zombie/` · 1 JSON, 35 OGG
- `ui-fonts/` · 1 TTF, 1 TXT
- `ui-media/` · 1 MP4, 21 WEBP
- `world-media/` · 3 JPG, 2 TXT, 2 WEBP

Entry point e stili · `access.css`, `campaign.css`, `controls.css`, `coop-support.css`, `hero-preview.css`, `index.html`, `story.css`, `touch-layout.css`, `ui.css`, `wave-hud.css`.
