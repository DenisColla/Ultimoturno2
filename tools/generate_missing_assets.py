"""Ultimo Turno | Generazione e verifica offline delle risorse.

Con i sorgenti V4 già presenti eseguire
python tools/generate_missing_assets.py. Con --check-only non scrive file.
Dipendenze Python 3.11+ con Pillow, numpy, scipy. Le registrazioni del
protagonista, degli zombie e dei boss di fine mondo sono di sola lettura.
Le vecchie battute sintetiche usano Windows e SAPI oppure edge-tts e FFmpeg.
Gli asset si preparano soltanto su disco, senza patch JS, build o firma.
"""
import argparse
from hashlib import file_digest
from pathlib import Path
import json
import wave
import zlib
from zipfile import ZipFile

import numpy as np
from PIL import Image, ImageColor

from asset_common import ROOT, BUILD, ASSETS, ROSTER, apk_path
from check_project import enemy_recordings, story_recordings
import build_flag
import build_portraits
import build_outfits
import build_speech
import build_horror_audio
import render_arnaout


def require(condition, msg):
    if not condition:
        raise ValueError(msg)


def image_paths():
    for name in ('albanian_eagle', 'flag_albania_pbr', 'flag_albania_pbr-normal',
                 'flag_albania_pbr-ao','flag_albania_pbr-roughness'):
        yield ASSETS/'ui-media'/f'{name}.webp'
    ids = [r['id'] for r in ROSTER['regularEnemyArchetypes']+ROSTER['levelBosses'] if not r.get('outfitId')]
    if any(b.get('phase2') for b in ROSTER['levelBosses']):
        ids.append('baal')
    for key in ids:
        yield ASSETS/'actor-media'/f'face_{key}.webp'
        for suffix in ('','-normal','-roughness','-ao'):
            yield ASSETS/'actor-media'/f'outfit_{key}{suffix}.webp'


def sha(path):
    with path.open('rb') as src:
        return file_digest(src, 'sha256').hexdigest()


def verify_images():
    faces=set()
    outfits=set()
    recipes={z['id']:z for z in ROSTER['regularEnemyArchetypes']}
    recipes.update({b['id']:b['visualRecipe'] for b in ROSTER['levelBosses'] if not b.get('outfitId')})
    for path in image_paths():
        with Image.open(path) as im:
            im.load()
            require(im.format=='WEBP',str(path))
            if path.parent.name=='ui-media':
                size=(2048,2048) if path.stem=='albanian_eagle' else (2048,1463)
            else:
                size=(512,512)
            require(im.size==size,f'Dimensioni inattese: {path}')
            arr=np.asarray(im)
            require(arr.std()>0.05, f'Mappa uniforme: {path}')
            if path.stem.startswith('face_'):
                key=path.stem[5:]
                require(im.mode=='RGBA' and im.getextrema()[3]==(0,255),f'Alpha: {path}')
                if key in recipes:
                    skin=ImageColor.getrgb(recipes[key]['skinHex'])
                    require(np.any(np.all(arr==(*skin,255),axis=2)),f'Incarnato: {key}')
                faces.add(sha(path))
            elif path.stem=='albanian_eagle':
                require(im.mode=='RGBA' and im.getextrema()[3]==(0,255),f'Decal: {path}')
                alpha=arr[:,:,3]
                require(np.array_equal(alpha, alpha[:,::-1]), 'Aquila asimmetrica')
                require(np.max(arr[alpha>0,:3])==0,'Aquila non nera')
            elif path.stem=='flag_albania_pbr':
                require(np.any(np.all(arr[:,:,:3]==(196,18,18),axis=2)), 'Rosso bandiera')
            elif path.stem.endswith('-normal'):
                normals=arr[:,:,:3].astype(np.float32)/127.5-1
                require(np.mean(abs(np.linalg.norm(normals,axis=-1)-1))<.035,
                        f'Normali non unitarie: {path}')
            elif path.stem.startswith('outfit_') and not path.stem.endswith(('-roughness','-ao')):
                outfits.add(sha(path))
                if path.stem=='outfit_final_boss_z8':
                    gray=np.asarray(im.convert('L'))
                    for y in (327,387):
                        require((gray[y:y+52,206:306]>190).sum()>1200, 'Calzatura chiara assente')
                        for row in (26,29,32):
                            black=gray[y+row,230:282]<80
                            runs=np.diff(np.r_[False,black].astype(int))
                            require(np.sum(runs==1)==3, 'Tre strisce richieste su entrambe le scarpe')
    count=len(recipes)+int(any(b.get('phase2') for b in ROSTER['levelBosses']))
    require(len(faces)==len(outfits)==count,'Ritratti o costumi duplicati')
    print(f'{count} volti, {count} costumi con 4 mappe ciascuno, 5 immagini aquila e bandiera. OK')


def verify_legacy():
    """CRC delle sole risorse non JS, senza aprire librerie o moduli mesh."""
    allowed={f"assets/audio-player/taunt_{t['id']}.wav" for t in ROSTER['protagonistTaunts']}
    allowed.add('assets/audio-zombie/voices.json')
    with ZipFile(apk_path()) as z:
        originals = [m for m in z.infolist() if m.filename.startswith('assets/') and not m.is_dir()]
    for m in originals:
        path=BUILD/m.filename
        require(path.is_file(),f'File originale mancante: {path}')
        if m.filename in allowed:
            continue
        require(path.stat().st_size==m.file_size, f'Dimensione modificata: {path}')
        if path.suffix.lower()!='.js':
            require(zlib.crc32(path.read_bytes())==m.CRC, f'Risorsa originale modificata: {path}')
    return {m.filename[7:] for m in originals}


def main(check_only=False, engine='auto'):
    require((ASSETS/'main.js').is_file(), 'Prima eseguire tools/bootstrap_project.py')
    recordings=enemy_recordings(ROSTER)
    report=ROOT/'ASSET_MANIFEST.json'
    if report.is_file() and (ROOT/'native/AndroidManifest.xml').is_file():
        # Mantiene la provenienza delle risorse già presenti nell'APK iniziale.
        baseline=json.loads(report.read_text(encoding='utf-8'))
        original={row['file'] for row in baseline['files'] if row['status']=='regenerated'}
        source_name=baseline['apk']
        source_count=baseline['original_files']
    else:
        original=verify_legacy()
        source_name=apk_path().name
        source_count=len(original)
    if not check_only:
        build_flag.main()
        build_portraits.main()
        build_outfits.main()
    verify_images()
    voices=build_speech.generate(engine=engine,check_only=check_only)
    sounds=build_horror_audio.generate(assets=ASSETS,check_only=check_only)
    if build_speech.INDEX.exists():
        # Un indice locale precedente può includere le voci sintetiche dismesse.
        records=[c for c in json.loads(build_speech.INDEX.read_text(encoding='utf-8'))['clips']
                 if c['actor'] != 'player']
        expected=list(build_speech.jobs())
        require(len(records)==len(expected) and all(all(c[k]==v for k,v in j.items())
                 for j,c in zip(expected,records)), 'Battute o lingue diverse dal roster')
    menu=render_arnaout.generate(ASSETS,check_only)
    paths=[*image_paths(),*voices,*sounds,menu,*recordings,*story_recordings()]
    require(len(paths)==len(set(paths)), 'Percorsi duplicati')
    require(all(p.resolve().is_relative_to(ASSETS.resolve()) and p.stat().st_size for p in paths),
            'Asset mancante o esterno')
    rows=[]
    for p in paths:
        name=p.relative_to(ASSETS).as_posix()
        row={'file':name,'bytes':p.stat().st_size,'sha256':sha(p),
             'status':'regenerated' if name in original else 'new'}
        if p.suffix=='.wav':
            with wave.open(str(p),'rb') as w:
                row.update(hz=w.getframerate(),channels=w.getnchannels(),
                           seconds=round(w.getnframes()/w.getframerate(),6))
        if p.suffix=='.webp':
            with Image.open(p) as im:
                row.update(pixels=list(im.size),mode=im.mode)
        rows.append(row)
    stats={ext:sum(p.suffix==ext for p in paths) for ext in ('.webp','.wav','.json')}
    summary={'apk':source_name,'root':'build_apk/assets/','counts':stats,
             'original_files':source_count,'files':rows}
    if not check_only:
        report.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    elif report.exists():
        require(json.loads(report.read_text(encoding='utf-8'))==summary,'Manifest non aggiornato')
    print(f"{len(paths)} file verificati: {stats}. {sum(r['status']=='new' for r in rows)} nuovi.")
    return paths

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check-only',action='store_true')
    parser.add_argument('--engine',choices=('auto','sapi','edge'),default='auto')
    main(**vars(parser.parse_args()))
