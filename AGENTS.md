# PROSPETTO DI PROGETTO & REGOLE OPERATIVE - ULTIMO TURNO (AUTONOMOUS BUILD)

## 1. STATO DELLA CARTELLA & RECUPERO DA APK
Stai lavorando nella cartella radice del progetto videoludico Android **"Ultimo Turno"** (motore WebGL **Three.js** dentro WebView Android, target primario Samsung Galaxy S25 Ultra + preset `ALTA`/`BASSA` per medio-gamma).
- **ATTENZIONE - NESSUN ASSET ESTERNO FORNITO DALL'UTENTE**: L'utente ha perso le vecchie cartelle esterne di supporto (`Audio Player`, `Video Intro`, `Zombie Mockups`, `Character Cutouts`, file immagine dell'aquila e cartella `tools/`). L'unico artefatto presente nella cartella è il file `.apk` di una build intermedia già parzialmente aggiornata (contiene già mappe PBR `-albedo/-ao/-normal/-roughness` in `assets/actor-media/` e modifiche ai moduli `.js`).
- **REGOLA DI AUTONOMIA TOTALE**: NON chiedere MAI all'utente di fornire immagini, audio, video o modelli 3D mancanti. Tutto ciò che non è già presente dentro `build_apk/assets/` dopo la decompilazione dell'APK DEVE essere creato, sintetizzato o disegnato autonomamente tramite script Python locali (`Pillow`, `NumPy`, `wave`, `edge-tts`/`pyttsx3`) seguendo le ricette di `politician_roster.json` e `SPEC_MASTER.md`.

## 2. PROTOCOLLO ZERO-CONFIDENCE & RISPARMIO TOKEN
1. **DIVIETO DI LETTURA INTEGRALE FILE PESANTI**:
   - VIETATO leggere per intero `build_apk/assets/three.js`, `vendor/peerjs.min.js`, `world-media/gltf-loader.js`, `world-media/meshopt-decoder.js` e i file mesh `world-media/m000.js`..`m099.js` (se serve verificarne l'export, leggi solo le prime e ultime 25 righe).
2. **INSPECT-FIRST & DELTA AUDIT**:
   - Una volta estratto l'APK in `build_apk/`, esegui uno script diagnostico leggero per inventariare quali file e funzioni esistono già in `build_apk/assets/`. Riusa le mappe PBR già presenti e integra/correggi in modo deterministico tutto ciò che manca rispetto a `SPEC_MASTER.md` e `SPEC_COOP.md`.
   - Non tirare mai a indovinare nomi di variabili, rig osseo, UV o danni arma: estrai prima le righe reali con ricerche regex mirate (`< 50` righe per query).
3. **VINCOLI ANTI-LAG & MEMORIA**:
   - ZERO allocazioni `new THREE.Vector3/Matrix4/Raycaster` nel game loop `requestAnimationFrame` o nel tick di rete a `20 Hz`.
   - ZERO `Raycaster` per-frame per caduta nei fori dei solai o proiezione decal sangue: usa solo lookup `O(1)` su griglia 2D `(floorIndex, cellX, cellZ)` e AABB analitici precalcolati.
   - Usa sempre Object-Pool / Ring-Buffer preallocati per `PointLight` di sparo, lembi di squarto organico, `InstancedMesh` sangue, bossoli/caricatori di ricarica, micro-drop cibo e proiettili Boss.
   - Chiama sempre `.dispose()` su qualsiasi `BufferGeometry` ricostruita one-shot.
4. **VERIFICA SINTATTICA**:
   - Esegui obbligatoriamente `node --check` su ogni file `.js` creato o modificato in `build_apk/assets/`. Non ricompilare l'APK salvo richiesta esplicita nell'ultima fase.

## Progetto remoto V4 Gameplay

Le sezioni precedenti riprendono il testo disponibile nella sessione di sviluppo. Le indicazioni sul recupero descrivono lo stato di partenza. Nel repository il gioco è già estratto e le risorse sono disponibili. Lavora su `build_apk/assets/` e sui sorgenti Android in `native/`. Conserva queste cartelle e le licenze nel controllo di versione.

- Leggi [README.md](README.md), [ARCHITECTURE_MAP.md](ARCHITECTURE_MAP.md), [SPEC_MASTER.md](SPEC_MASTER.md) e il roster. La specifica riporta solo le parti recuperate. Per le parti mancanti, attieniti alle indicazioni dell'utente.
- Avvia `python3 tools/check_project.py` prima e dopo le modifiche. Se tocchi le risorse generate, verifica anche il manifesto. Se tocchi i percorsi, esegui `node tests/worlds.cjs`.
- Evita di committare file di firma, password, configurazioni locali, cache e APK. Per compilare su richiesta segui [build/COMPILAZIONE.md](build/COMPILAZIONE.md).
