"""Measure the screen footprint of a zombie impact at either end of the ship corridor."""
import argparse
import json
from pathlib import Path
from game_harness import visit

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--browser')
parser.add_argument('--previous', type=Path, help='Optionally compare the same replay with the 1.2.0 APK')
parser.add_argument('--images', type=Path)
options = parser.parse_args()
base = 'https://appassets.androidplatform.net/assets/'

build_scene = """() => {
  const T=THREE;
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(915,412);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
  document.body.style.margin=0;document.body.appendChild(renderer.domElement);
  const scene=new T.Scene();scene.background=new T.Color(0xc9d2d3);
  const world=ArcWorld.create('ship',scene);
  const actor=ArcActors.create({sex:'Uomo',shirt:1,hair:1,skin:2},true);
  scene.add(actor.root);
  actor.update(0,{x:0,y:0,z:world.spawn.z+7,yaw:Math.PI,footHeight:()=>0});
  world.update(0,[world.spawn]);
  const hemi=new T.HemisphereLight(0xfff0da,0xb5b7aa,1.65),sun=new T.DirectionalLight(0xffe6ad,1.75);
  const rim=new T.DirectionalLight(0xb5daef,.74);rim.position.set(6,4.5,4);
  sun.position.set(-5.4,8,-3.6);scene.add(hemi,sun,rim);
  const cam=new T.PerspectiveCamera(54,915/412,.045,150),fx=ArcFX.createWorldFX(scene,world);
  const gl=renderer.getContext();
  function readPixels(){
    renderer.render(scene,cam);
    const bytes=new Uint8Array(915*412*4);
    gl.readPixels(0,0,915,412,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    return bytes;
  }
  window.rangeImpact=({distance,zone,touch})=>{
    for(let i=0;i<130;i++)fx.update(1/60);
    const shape=actor.contactBody().find(p=>p.zone===zone);
    const center=shape.a.clone().lerp(shape.b,.53);
    const out=new T.Vector3((zone==='armL'?-.47:.12),.05,-1).normalize();
    const at=center.clone().addScaledVector(out,shape.r);
    cam.position.set(-.37,1.51,at.z-distance);cam.lookAt(at);cam.updateMatrixWorld();
    const incoming=at.clone().sub(cam.position).normalize(),before=readPixels();
    const original=Math.random;let seed=613;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    try{fx.blood(at,incoming,out,touch?'touch':'pistol',0,zone)}
    finally{Math.random=original}
    for(let i=0;i<7;i++)fx.update(1/60);
    const after=readPixels();
    let changed=0,atReticle=0,mostDistant=0,dx=0,dy=0;
    for(let i=0;i<after.length;i+=4){
      const diff=Math.abs(after[i]-before[i])+Math.abs(after[i+1]-before[i+1])+Math.abs(after[i+2]-before[i+2]);
      if(diff<52||after[i]<after[i+1]*1.36||after[i]<after[i+2]*1.34)continue;
      changed++;
      const x=(i/4)%915-457,y=Math.floor(i/(4*915))-206;
      const radius=Math.hypot(x,y);
      if(radius<=5)atReticle++;
      mostDistant=Math.max(radius,mostDistant);dx=Math.max(dx,Math.abs(x));dy=Math.max(dy,Math.abs(y));
    }
    return {changed,atReticle,mostDistant,dx,dy};
  };
  window.done=()=>{fx.dispose();actor.dispose();world.dispose();renderer.dispose()};
}"""

def capture(source, label):
    results = {}
    with visit(source, 'phone', options.browser, render=False) as (_, page, errors, remote):
        for name in ('actor-data.js', 'arcade-fx.js', 'actors.js'):
            page.add_script_tag(url=base + name)
        page.evaluate(build_scene)
        page.wait_for_load_state('networkidle')
        for distance in (4, 10):
            for zone in ('torso', 'armL', 'head', 'touch'):
                row = page.evaluate('args=>rangeImpact(args)', {
                    'distance': distance, 'zone': 'armL' if zone == 'touch' else zone, 'touch': zone == 'touch'})
                results[(distance, zone)] = row
                if options.images:
                    options.images.mkdir(parents=True, exist_ok=True)
                    page.locator('canvas').screenshot(path=str(options.images / f'{label}-{distance}-{zone}.png'))
        page.evaluate('done()')
        assert not errors and not remote, (errors, remote)
    return results

if __name__ == '__main__':
    results = capture(options.source, 'new')
    baseline = capture(options.previous, 'old') if options.previous else {}
    for (distance, zone), row in results.items():
        key = (distance, zone)
        print(distance, zone, json.dumps(row), 'previous', json.dumps(baseline.get(key)), flush=True)
        if zone == 'touch':
            if baseline:
                assert abs(row['changed']-baseline[key]['changed']) < 6
            continue
        assert row['changed'] > (115 if distance == 4 else 20), (key, row)
        assert row['mostDistant'] > (18 if distance == 4 else 7), (key, row)
        assert row['atReticle'] < max(7, row['changed']*.34), (key, row)
        if baseline:
            assert row['changed'] > 2.2 * baseline[key]['changed'], (key, row, baseline[key])
    for distance in (4, 10):
        assert results[(distance,'head')]['mostDistant'] > results[(distance,'torso')]['mostDistant']*1.1
