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
views=[
  ('house',[
    (1,0,1.9,-11.8,0,1.4,1),
    (2,9.4,1.83,6.6,6.1,1.27,2),
    (3,-4.5,2.1,18,0,1.2,6),
  ]),
  ('ship',[
    (4,-.7,1.73,-7.3,0,1.45,7),
    (5,0,7.3,-13,0,4.7,8),
    (6,3.8,7.8,15.4,0,5,-12),
  ]),
  ('office',[
    (7,1.7,1.8,6,-3.2,1.4,-2.5),
    (8,2.5,5.55,7,-4,5.3,-4),
    (9,7,9.65,8,-2,9,-2),
  ]),
  ('parliament',[
    (10,0,4.7,-10.8,0,2.45,6),
    (11,-1,2.9,-15.5,-20,2.6,-15.5),
    (12,12,2.6,31,0,4.2,16),
    (13,3,1.8,2,0,3.7,11),
  ]),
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
    window.setup=kind=>{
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
     window.w=ArcWorld.create(kind,scene,{stage:4});
     w.setGlow(1);
    }
    window.take=([id,x,y,z,X,Y,Z])=>{
     const h=w.kind==='office'?Math.floor(y/3.85)*3.85:w.kind==='ship'&&y>3.45?3.45:0;
     const warm=id===2||id===5||id===6;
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
    for kind,shots in views:
        if len(sys.argv)>1 and kind not in sys.argv[1:]:continue
        p.evaluate("setup",kind)
        p.wait_for_load_state('networkidle',timeout=20000)
        p.wait_for_timeout(1000)
        print(kind,err[:2],flush=True)
        for shot in shots:
            data=p.evaluate("take",shot)
            raw=base64.b64decode(data)
            assert raw[8:12]==b'WEBP' and len(raw)>1000 and not err and not external,(shot[0],err,external)
            (out/f'arcade-{shot[0]}.webp').write_bytes(raw)
            print(shot[0],end=' ',flush=True)
    assert not err and not external,(err,external)
    available=sorted(n for n in range(1,14) if (out/f'arcade-{n}.webp').is_file())
    (source/'campaign-stills.js').write_text(
        '// Updated by tools/render_campaign_stills.py alongside ui-media/arcade-*.webp.\n'
        f'window.UTCampaignStills={available};\n', encoding='utf-8')
    print(f'{len(available)} anteprime disponibili.')
