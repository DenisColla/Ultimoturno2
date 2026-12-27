"""Inventario originale APK. Si leggono solo i moduli applicativi e gli header immagine."""
from collections import defaultdict, Counter
import re
from zipfile import ZipFile
from PIL import Image
from asset_common import ROOT, ASSETS, apk_path

ROLES = {
    "story.js": "Capitoli, tempi delle battute, parlato e transizioni",
    "story-actors.js": "Pose, gesti e labiale dei protagonisti e di Idramo",
    "story-house.js": "Casa, televisione in diretta e regia",
    "story-chapters.js": "Stiva, ascensore della Compagnia, emiciclo ed Epilogo",
    "story-epilogue.js": "Regia e gesti dell’Epilogo",
    "dossier.js": "Archivio: documenti, manifesti e radio nei 13 livelli",
    "coach.js": "Suggerimenti brevi nel livello 1 e in Training",
    "i18n.js": "Traduzione dell’interfaccia in albanese e inglese",
    "lang-sq.js": "Testi in albanese, generati da tools/lingue.tsv",
    "lang-en.js": "Testi in inglese, generati da tools/lingue.tsv",
    "combat-team.js": "Obiettivi satirici, Lek delle stelle e co-op, Brindisi e caveau",
    "story-foley.js": "Rumori di scena sincronizzati",
    "access.js": "Mixer, campioni, accessibilità visiva e sottotitoli",
    "campaign.js": "Anteprime dei livelli e confronti in armeria",
    "hero-preview.js": "Anteprima dei personaggi e posa dimostrativa",
    "wave-hud.js": "Indicatori della sequenza al mirino e impulso tattile",
    "touch-layout.js": "Dimensioni e posizione dei comandi touch",
    "graphics.js": "Scelta automatica del profilo e risoluzione adattiva",
    "stages.js": "Viaggio Arcade: i 13 ambienti, obiettivi, varchi e testi",
    "main.js": "Avvio, ciclo di gioco, audio", "actors.js": "Modelli, abiti, capelli e labiale",
    "actor-data.js": "Dati degli attori", "arcade-fx.js": "Effetti arcade",
    "damage-look.js": "Aspetto dei danni", "loose-hand.js": "Mano separata",
    "skanderbeg.js": "Armatura, mantello, spada e presa a due mani",
    "samurai.js": "Armatura, katana e fodero del Samurai",
    "samurai-moves.js": "Tracce, tempi e infilzate delle mosse del Samurai",
    "samurai-data.js": "Mesh, pesi e UV del Samurai",
    "hero-suit.js": "Figure fotografiche di Edo, Salo, Aaron e Skanderbeg, pieghe, labiale e giubbotto",
    "hero-edo-data.js": "Mesh, pesi e UV di Edo", "hero-salo-data.js": "Mesh, pesi e UV di Salo",
    "hero-aaron-data.js": "Mesh, pesi e UV di Aaron", "hero-skan-data.js": "Mesh, pesi e UV di Skanderbeg",
    "knife-moves.js": "Mosse con coltelli e sai", "knives.js": "Forme di coltello da caccia e sai",
    "blackout.js": "Blackout improvviso nei livelli al chiuso",
    "weapon-data.js": "Forme fotografiche delle armi, generate da tools/weapon_kit",
    "sword-wave.js": "Onda d’urto, scia e particelle",
    "sword-pose.js": "Traiettoria condivisa fra posa e simulazione",
    "sword-fx.js": "Taglio della mesh animata, caduta e fiamme",
    "audio-decode.js": "Decodifica Opus alla frequenza originale e giunzione dei cicli",
    "save-vault.js": "Copia interna dei salvataggi, esportazione, importazione, versione sul sito",
    "diagnostics.js": "Registro errori e benchmark delle prestazioni",
    "camera-feel.js": "Campo visivo, scossa direzionale e micro hit-stop",
    "combat-reactions.js": "Inciampi, torsioni e accessori degli zombie",
    "gamepad.js": "Controller Bluetooth: gioco, menu, rimappatura, simboli e vibrazione",
    "gyro.js": "Mira con il giroscopio",
    "haptics.js": "Vibrazione per arma ed evento, telefono o controller",
    "combat-economy.js": "Armi, curve dei livelli, Lek, negozio e bottino",
    "combat-missions.js": "Missioni, varchi, ondate e potenziamenti",
    "combat-ai.js": "Comparsa, inseguimento e attacchi dei nemici comuni",
    "combat-bosses.js": "Ingresso, barre e comportamento dei boss",
    "combat-politics.js": "Avidità, figure del potere e tattiche di gruppo",
    "satire-posters.js": "Manifesti, striscioni e schermi della propaganda",
    "satire-props.js": "Oggetti politici distruttibili e loro posti",
    "prop-kit.js": "Modelli fotografici degli oggetti di scena e loro materiale unico",
    "mission-guide.js": "Cerchi, frecce e ripresa degli obiettivi",
    "hands.js": "Mani al lavoro su volanti e tastiere",
    "paper-fx.js": "Banconote e fogli in volo",
    "combat.js": "Combattimento", "ragdoll.js": "Cadute e articolazioni",
    "boss-stage.js": "Tre atti dei boss, palco e terminali di voto",
    "hero-abilities.js": "Abilità di Edo, Salo e Aaron",
    "hero-stories.js": "Indizi personali degli eroi nei livelli",
    "boss-encounters.js": "Colpi, telegrafi e finestre dei boss", "enemy-rigs.js": "Scheletri dei nemici",
    "reload-rig.js": "Animazioni di ricarica", "roster.js": "Roster usato dal gioco",
    "voice-space.js": "Posizione delle voci e riverbero dei boss",
    "menu-sound.js": "Musica di menu, pulsanti e feedback di gioco",
    "music-layers.js": "Colonna sonora adattiva dei livelli a tre strati sincronizzati",
    "environment-sfx.js": "Rotture e fiamme posizionali",
    "ui.js": "Menu e HUD", "worlds.js": "Ambienti e distruzione",
    "parliament.js": "Emiciclo, ali laterali e strada",
    "coop-game.js": "Simulazione e comandi di squadra nei quattro mondi",
    "coop-link.js": "Stanza e protocollo co-op",
    "coop-relay.js": "Client WebSocket per le stanze Internet",
    "coop-replica.js": "Replica della scena sul secondo telefono",
}
SKIP = {"three.js", "samurai-data.js", "weapon-data.js", "hero-edo-data.js", "hero-salo-data.js", "hero-aaron-data.js", "hero-skan-data.js", "peerjs.min.js", "gltf-loader.js", "meshopt-decoder.js"}
FOCUS = {
    'skanderbeg.js': 'create helmet beard cuirass cloak blade fire step pose getBladeWorld',
    'sword-wave.js': 'profile strip create show hide dispose',
    'menu-sound.js': 'create envelope play menu motion team bind',
    'environment-sfx.js': 'create warm broken update locate impact stop',
    'sword-pose.js': 'pose',
    'sword-fx.js': 'capture freeze polygon seal fireBatch hit landing launch tumble plume update dispose',
    'actors.js': 'zombieGeometry zombieMaterial heroHair speechTrack playTaunt shoeGeometry attachHead eagleDecalGeometry risePose',
    'graphics.js': 'preference ceiling limit adapt classify sample',
    'main.js': 'buyHero selectHero makeWorld applyQuality calibrateGraphics updateCamera connectionLost leaveSession pauseLocal releaseZombieVoice placeBossTag nextLevel decodeTaunt playTauntCue warmAmbience playDistantCry scareBuffer playScare',
    'voice-space.js': 'locate distanceMix impulse openRoom priority',
    'ui.js': 'campaignLabel continueCampaign startSession pauseFooter heroOffer openCoop coopSetup setCoopProgress coopStatus coopHUD confirmPause showRevive setAutoQuality fadeBoot revealMenu settingsPanel showInterlude showLoading renderHeroGrid updateHUD',
    'parliament.js': 'build presidencyFire intersect mark terraces portals dais hall office wing street boulevard',
    'coop-game.js': 'create pack validStatus unpack input frame guestStep hostStep update',
    'coop-link.js': 'create heartbeat load pause finish readiness advance packet receive open',
    'coop-relay.js': 'endpoint open connect disconnect close fail',
    'coop-replica.js': 'capture snapshot valid syncFronts animateFronts prepareStage replay apply update',
    'worlds.js': 'wavePath sceneFrame applyScene villaGarden cameraCast updateLift bloodProbe bloodMark glassPane destroyProp breakProp setLowQuality loadPBRTex applyWetFloorShader applyWetWallShader buildFloors isHoleAt',
    'combat.js': 'buyHero setSword startSlash stepSlash launchWave stepWave waveProps coopQuota hasElite createPickupReplica nextArchetype placePropsJob wake mutationEntrance mutate bodyImpact bossCaption prepareBoss enterBoss stepBoss startReload',
    'enemy-rigs.js': 'create muscle vessel setEliteProgress transform speak',
    'arcade-fx.js': 'createPropFragmentPool OrganicGibsPool createWorldFX bloodDroplets createImpactMist createAtmosphere setLowQuality setHorror audioBank',
    'ragdoll.js': 'createSystem impulseAt sampleFloor separate',
    'damage-look.js': 'surfaceGrid prepareInfluences pigmentMaterial setHealth removePart',
    'loose-hand.js': 'topology capGeometry shellMaterial shardMeshes clearActor'
}
MESH = re.compile(r'm\d{3}\.js$',re.I)
PBR = re.compile(r'(.+?)[-_](albedo|ao|normal|roughness|metalness|metallic|height|displacement|orm|arm|bump|emissive)\.(?:png|webp|jpe?g)$',re.I)
SYMBOLS = re.compile(r'(?:\b(?:async\s+)?function\*?\s+|\bclass\s+)([A-Za-z_$][\w$]*)\b|\b(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\([^)]{0,180}\)|\w+)\s*=>')
def inventory(legacy=False):
    if legacy:
        with ZipFile(apk_path()) as z:
            names = {p.filename[7:] for p in z.infolist() if p.filename.startswith('assets/') and not p.is_dir()}
    else:
        names = {p.relative_to(ASSETS).as_posix() for p in ASSETS.rglob('*') if p.is_file()}
    files = {f.relative_to(ASSETS).as_posix(): f for f in ASSETS.rglob('*') if f.is_file() and f.relative_to(ASSETS).as_posix() in names}
    if names-set(files):
        raise ValueError(f'File non estratti: {sorted(names-set(files))[:5]}')
    js = sorted(n for n in files if n.endswith('.js'))
    meshes = [n for n in js if MESH.fullmatch(files[n].name)]
    out = ['# Ultimo Turno · Mappa dei moduli e degli asset', '',
           f'Inventario di {len(files)} file. I percorsi partono da §build_apk/assets/§. La mappa iniziale è in [docs/ARCHITECTURE_MAP-V4-Fix.md](docs/ARCHITECTURE_MAP-V4-Fix.md).',
           '', f'## JavaScript · {len(js)} file', '',
           'Indice dei simboli per ricerca testuale, con un campione di nomi per modulo. Librerie e mesh sono conteggiate solo tramite i metadati dei file.', '',
           '| Modulo | KiB | Ruolo | Simboli individuati |', '|---|---:|---|---|']
    for n in js:
        p = files[n]
        if n in meshes: continue
        info = 'Solo metadati'
        if n == 'actor-data.js':
            info = 'Dati incorporati, solo metadati'
        elif p.name not in SKIP and n in ROLES:
            symbols = []
            with p.open(encoding='utf-8-sig',errors='replace') as f:
                for line in f:
                    symbols.extend(m[0] or m[1] for m in SYMBOLS.findall(line))
            unique = list(dict.fromkeys(symbols))
            preferred = [s for s in FOCUS.get(n,'').split() if s in unique]
            info = f'{len(unique)} · ' + ', '.join(f'§{s}§' for s in (preferred or unique[:5])) if unique else 'Dati o proprietà'
        out.append(f'| §{n}§ | {p.stat().st_size/1024:.1f} | {ROLES.get(n,"Libreria")} | {info} |')
    if meshes:
        numbers=[int(files[n].stem[1:]) for n in meshes]
        groups=[]
        for i in sorted(numbers):
            if not groups or groups[-1][-1]+1!=i: groups.append([])
            groups[-1].append(i)
        span=', '.join(f'm{g[0]:03}–m{g[-1]:03}' if len(g)>1 else f'm{g[0]:03}' for g in groups)
        out.append(f'| §world-media/§ · {span} (§.js§) | {sum(files[n].stat().st_size for n in meshes)/1024:.1f} | {len(meshes)} mesh | Solo metadati |')
    sets = defaultdict(dict)
    for name,p in sorted(files.items()):
        m = PBR.fullmatch(name)
        if m:
            with Image.open(p) as im: sets[m[1]][m[2]] = (im.width,im.height)
    out.extend(['', f'## Texture PBR · {sum(map(len,sets.values()))} mappe in {len(sets)} gruppi', '',
                'Il suffisso segue il nome di base, per esempio §-normal.webp§. Le dimensioni sono in pixel. Un trattino indica un suffisso assente. Nella colonna Albedo compaiono anche i file colore senza suffisso, indicati con un asterisco.', '',
                '| Percorso di base | Albedo | AO | Normal | Roughness | Altre mappe |','|---|---:|---:|---:|---:|---|'])
    channels = ['albedo','ao','normal','roughness']
    for base,maps in sets.items():
        dims=['%d×%d'%maps[k] if k in maps else '—' for k in channels]
        if 'albedo' not in maps and base+'.webp' in files:
            with Image.open(files[base+'.webp']) as im:
                dims[0]=f'{im.width}×{im.height}\\*'
        out.append(f'| §{base}§ | ' + ' | '.join(dims) + ' | ' + (', '.join(sorted(set(maps)-set(channels))) or '—') + ' |')
    out.extend(['','## Altre risorse',''])
    for folder in sorted({s.split('/')[0] for s in files if '/' in s}):
        section=[n for n in files if n.startswith(folder+'/') and not PBR.fullmatch(n) and not n.endswith('.js')]
        if section:
            suffix=Counter(files[n].suffix[1:] for n in section)
            out.append(f'- §{folder}/§ · '+', '.join(f'{v} {k.upper()}' for k,v in sorted(suffix.items())))
    out+=['','Entry point e stili · '+', '.join(f'§{s}§' for s in sorted(files) if s.endswith(('.html','.css')))+'.']
    (ROOT/('ARCHITECTURE_MAP-APK.md' if legacy else 'ARCHITECTURE_MAP.md')).write_text('\n'.join(out).replace('§',chr(96))+'\n',encoding='utf-8')
    print(f'{len(files)} files, {len(js)} JS including {len(meshes)} mesh modules, {len(sets)} PBR groups.')
if __name__ == '__main__':
    inventory()
