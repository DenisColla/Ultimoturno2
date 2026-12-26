"""Refresh Arcade cards with the actual WebGL maps. Run from the project root.
Requires Playwright Chromium with WebGL enabled. No Internet or image downloads.
"""
from pathlib import Path
import base64,sys
sys.path.insert(0,'tests')
from game_harness import visit
source=Path('build_apk/assets')
out=source/'ui-media'
out.mkdir(exist_ok=True)
# Level, world kind, camera position, look-at point. One place per card.
views=[
  (1,'house',(-.9,1.75,-37.5),(.5,1.45,-20)),
  (2,'house',(-3.2,1.9,-11.6),(3.4,1.2,2)),
  (3,'house',(-5,2.1,18.6),(1.5,1.2,5)),
  (4,'ship',(-13,3.1,-32.5),(-9.5,2.2,-14)),
  (5,'ship',(3.2,1.75,21),(-2.4,1.3,8)),
  (6,'ship',(3.8,6.4,8),(-.5,4.2,24)),
  (7,'office',(-9.2,2.1,-30),(-1.5,1,-14)),
  (8,'office',(2.5,5.55,9),(-3,5.2,-4)),
  (9,'office',(8,9.75,8),(-3,8.9,-6)),
  (10,'parliament',(-1.5,2.6,-39),(1.5,3.6,20)),
  # The whole nave of the atrium: both colonnades, the red carpet and the chandeliers.
  (11,'parliament',(-2.5,3.5,-34.3),(.7,1.3,-20)),
  # From the vault door along the carpet: the four Seals between the strong boxes.
  (12,'parliament',(-3.4,2.9,1.5),(.9,.8,14)),
  (13,'parliament',(0,4.7,-10.8),(0,2.45,6)),
]
with visit(source,"phone",None,False) as (_,p,err,external):
    p.add_script_tag(url="https://appassets.androidplatform.net/assets/parliament.js")
    p.evaluate("""()=>{
    const T=THREE;
    const r=window.r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    r.setSize(1000,760);
    r.outputColorSpace=T.SRGBColorSpace;
    r.toneMapping=T.ACESFilmicToneMapping;
    r.toneMappingExposure=1.36;
    r.shadowMap.enabled=true;
    r.shadowMap.type=T.PCFSoftShadowMap;
    window.cam=new T.PerspectiveCamera(54,1000/760,.046,150);
    window.setup=([level,kind])=>{
     window.w?.dispose();
     const scene=window.scene=new T.Scene(),sky=document.createElement('canvas');
     sky.width=16;sky.height=256;
     const c=sky.getContext('2d'),g=c.createLinearGradient(0,0,0,256);
     g.addColorStop(0,kind==='ship'?'#557797':'#444b62');g.addColorStop(.79,'#eea16c');g.addColorStop(1,'#eee1c5');
     c.fillStyle=g;c.fillRect(0,0,16,256);
     const tex=new T.CanvasTexture(sky);tex.colorSpace=T.SRGBColorSpace;scene.background=tex;
     scene.fog=new T.FogExp2(0x736570,.016);
     const hemi=new T.HemisphereLight(0xffefdb,0xb5b7aa,1.65),sun=new T.DirectionalLight(0xffdb9c,2.2),side=new T.DirectionalLight(0xb5daef,.74);
     sun.position.set(-5.4,8,-3.6);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
     Object.assign(sun.shadow.camera,{near:.5,far:90,left:-30,right:30,top:30,bottom:-30});
     sun.shadow.bias=-.0005;sun.shadow.normalBias=.02;
     side.position.set(6,4.5,4);scene.add(hemi,sun,side);
     const key=window.key=new T.PointLight(0xffedcd,12,12),rim=window.rim=new T.PointLight(0x68b6ff,10,9);
     scene.add(key,rim);
     window.w=ArcWorld.create(kind,scene,{level});
     w.setGlow(1);
     // The posters of the regime belong to the place: show them in the card too.
     w.setLowQuality(false,'high');
    }
    window.take=([id,x,y,z,X,Y,Z])=>{
     const h=w.spawn.y;
     const warm=id===2||id===6;
     r.toneMappingExposure=warm?1.30:1.36; key.intensity=warm?21:12; rim.intensity=warm?16:10;
     w.update(.02,[{x,y:h,z}]);
     cam.position.set(x,y,z);
     cam.lookAt(X,Y,Z);
     key.position.set(x+.6,y+.42,z);
     rim.position.set((x+X)/2,Y+1,(z+Z)/2);
     r.render(scene,cam);
     return r.domElement.toDataURL('image/webp',.9).split(',')[1];
    }
    }""")
    for level,kind,eye,look in views:
        if len(sys.argv)>1 and str(level) not in sys.argv[1:]:continue
        p.evaluate("setup",[level,kind])
        p.wait_for_load_state('networkidle',timeout=20000)
        p.wait_for_timeout(700)
        raw=base64.b64decode(p.evaluate("take",[level,*eye,*look]))
        assert raw[8:12]==b'WEBP' and len(raw)>1000 and not err and not external,(level,err,external)
        (out/f'arcade-{level}.webp').write_bytes(raw)
        print(level,end=' ',flush=True)
    assert not err and not external,(err,external)
    available=sorted(n for n in range(1,14) if (out/f'arcade-{n}.webp').is_file())
    (source/'campaign-stills.js').write_text(
        '// Updated by tools/render_campaign_stills.py alongside ui-media/arcade-*.webp.\n'
        f'window.UTCampaignStills={available};\n', encoding='utf-8')
    print(f'{len(available)} anteprime disponibili.')
