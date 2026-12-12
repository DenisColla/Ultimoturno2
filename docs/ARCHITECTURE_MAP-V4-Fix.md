# Ultimo Turno · Mappa degli asset originali

Archivio `Ultimo-Turno-V4-Fix.apk`. I percorsi partono da `build_apk/assets/`. Inventario dei 168 file originali, prima della generazione delle nuove risorse.

## JavaScript · 24 file

Indice dei simboli per ricerca testuale, con un campione di nomi per modulo. Librerie e mesh sono conteggiate solo tramite i metadati dei file.

| Modulo | KiB | Ruolo | Simboli individuati |
|---|---:|---|---|
| `actor-data.js` | 2786.6 | Dati degli attori | Dati incorporati, solo metadati |
| `actors.js` | 64.7 | Modelli e animazioni | 66 · `zombieGeometry`, `zombieMaterial`, `shoeGeometry`, `attachHead`, `eagleDecalGeometry` |
| `arcade-fx.js` | 93.8 | Effetti arcade | 81 · `OrganicGibsPool`, `createWorldFX`, `createAtmosphere`, `setHorror`, `audioBank` |
| `combat.js` | 116.4 | Combattimento | 141 · `nextArchetype`, `prepareBoss`, `enterBoss`, `stepBoss`, `startReload` |
| `damage-look.js` | 17.8 | Aspetto dei danni | 21 · `surfaceGrid`, `prepareInfluences`, `pigmentMaterial`, `setHealth`, `removePart` |
| `loose-hand.js` | 16.5 | Mano separata | 16 · `topology`, `capGeometry`, `shellMaterial`, `shardMeshes`, `clearActor` |
| `main.js` | 67.5 | Avvio, ciclo di gioco, audio | 88 · `makeWorld`, `decodeTaunt`, `playTauntCue`, `warmAmbience`, `playDistantCry` |
| `ragdoll.js` | 15.3 | Cadute e articolazioni | 22 · `createSystem`, `impulseAt`, `sampleFloor`, `separate` |
| `three.js` | 654.2 | Libreria | Solo metadati |
| `ui.js` | 32.3 | Menu e HUD | 63 · `fadeBoot`, `revealMenu`, `showLoading`, `renderHeroGrid`, `updateHUD` |
| `world-media/gltf-loader.js` | 108.0 | Libreria | Solo metadati |
| `world-media/meshopt-decoder.js` | 24.6 | Libreria | Solo metadati |
| `worlds.js` | 123.7 | Ambienti | 168 · `loadPBRTex`, `applyWetFloorShader`, `applyWetWallShader`, `buildFloors`, `isHoleAt` |
| `world-media/` · m000, m011–m012, m025–m027, m042, m065, m096, m098–m099 (`.js`) | 1850.3 | 11 mesh | Solo metadati |

## Texture PBR · 71 mappe in 27 gruppi

Il suffisso segue il nome di base, per esempio `-normal.webp`. Le dimensioni sono in pixel. Un trattino indica un suffisso assente. Nella colonna Albedo compaiono anche i file colore senza suffisso, indicati con un asterisco.

| Percorso di base | Albedo | AO | Normal | Roughness | Altre mappe |
|---|---:|---:|---:|---:|---|
| `actor-media/anatomical-femaledark` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/anatomical-femalelight` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/anatomical-maledark` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/anatomical-malelight` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/cloth` | — | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `actor-media/hair-flow` | — | — | 2048×2048 | 2048×2048 | — |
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
| `world-media/metal` | — | — | 2048×2048 | 2048×2048 | — |
| `world-media/plaster` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `world-media/teak` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |
| `world-media/walnut` | 2048×2048 | 2048×2048 | 2048×2048 | 2048×2048 | — |

## Altre risorse di partenza

- `actor-media/` · 1 PNG, 1 TXT, 24 WEBP
- `audio-music/` · 1 WAV
- `audio-player/` · 7 WAV
- `audio-sfx/` · 4 WAV
- `audio-zombie/` · 1 JSON, 21 WAV
- `ui-fonts/` · 1 TTF, 1 TXT
- `ui-media/` · 1 MP4, 1 WEBP
- `world-media/` · 3 JPG, 2 TXT, 1 WEBP

Entry point e stili · `index.html`, `ui.css`.
