"""Simulate liquid contact on the production rigs and inspect pixels from the phone renderer."""
import argparse
import json
from pathlib import Path
from game_harness import visit

opts = argparse.ArgumentParser(description=__doc__)
opts.add_argument('source', type=Path)
opts.add_argument('--browser')
opts.add_argument('--images', type=Path)
args = opts.parse_args()
base = 'https://appassets.androidplatform.net/assets/'
with visit(args.source, 'phone', args.browser, render=False) as (_, page, errors, remote):
    for src in ['actor-data.js', 'arcade-fx.js', 'actors.js']:
        page.add_script_tag(url=base + src)
    page.evaluate("""() => {
      const T=THREE;
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      renderer.setSize(915,412);document.body.style='margin:0';document.body.appendChild(renderer.domElement);
      const scene=new T.Scene();scene.background=new T.Color(0xd0cdc4);
      const floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshStandardMaterial({color:0x9b998d}));
      floor.rotation.x=-Math.PI/2;scene.add(floor);
      const hemi=new T.HemisphereLight(0xfff0da,0xb5b7aa,1.65),sun=new T.DirectionalLight(0xffe6ad,1.75);
      sun.position.set(-5.4,8,-3.6);scene.add(hemi,sun);
      const camera=new T.PerspectiveCamera(54,915/412,.04,100);
      camera.position.set(1.12,1.52,4.2);camera.lookAt(0,1.05,0);
      const actor=ArcActors.create({sex:'Uomo',hair:1,skin:2,shirt:1},true);
      scene.add(actor.root);actor.update(0,{x:0,y:0,z:0,yaw:0,footHeight:()=>0});
      let limit=Infinity;
      const fx=ArcFX.createWorldFX(scene,{rayDistance:(p,dir,r)=>Math.min(limit,r),footHeight:()=>0});
      const drops=scene.getObjectByName('Spruzzi'),out=new T.Vector3(.84,.05,.54).normalize();
      const shape=actor.contactBody().find(p=>p.zone==='armL');
      const at=shape.a.clone().lerp(shape.b,.40).addScaledVector(out,shape.r);
      const incoming=new T.Vector3(.19,.13,-.97).normalize(),matrix=new T.Matrix4(),v=new T.Vector3();
      const positions=()=>Array.from({length:drops.count},(_,i)=>{drops.getMatrixAt(i,matrix);return v.setFromMatrixPosition(matrix).clone()});
      const colors=()=>Array.from({length:drops.count},(_,i)=>{const c=new T.Color();drops.getColorAt(i,c);return c.getHexString()});
      const clear=()=>{for(let i=0;i<110;i++)fx.update(1/60)};
      let before,programsBefore;
      function newSeed(fn){const original=Math.random;let seed=9;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);try{return fn()}finally{Math.random=original}}
      const gl=renderer.getContext();
      function read(){
        const pixels=new Uint8Array(915*412*4);
        renderer.render(scene,camera);gl.readPixels(0,0,915,412,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        return pixels;
      }
      window.fxBase=()=>{fx.update(0);before=read();programsBefore=renderer.info.programs.length;};
      window.fxVisual=kind=>newSeed(()=>{
        clear();fx.blood(at,incoming,out,kind,0);fx.update(.045);fx.update(.045);const after=read();
        let pixels=0,largestChange=0;
        for(let i=0;i<after.length;i+=4){
          const diff=Math.abs(after[i]-before[i])+Math.abs(after[i+1]-before[i+1])+Math.abs(after[i+2]-before[i+2]);
          if(after[i]>1.65*after[i+1] && after[i]>1.55*after[i+2] && diff>65){pixels++;largestChange=Math.max(diff,largestChange)}
        }
        const variants=new Set(colors());
        return {kind,pixels,largestChange,particles:drops.count,variants:variants.size,newPrograms:renderer.info.programs.length-programsBefore};
      });
      window.fxMotion=()=>newSeed(()=>{
        clear();const p=new T.Vector3(.2,.8,.1),n=new T.Vector3(1,0,0),ray=new T.Vector3(-.25,0,.96).normalize();
        fx.blood(p,ray,n,'ak',0);
        const initial=positions();fx.update(.10);const first=positions();fx.update(.10);const second=positions();
        const avg=arr=>arr.reduce((v,p)=>v.add(p),new T.Vector3()).multiplyScalar(1/arr.length);
        const outward=first.every((v,i)=>v.x>=initial[i].x);
        const tangential=avg(first).z-avg(initial).z;
        const acceleration=(avg(second).y-2*avg(first).y+avg(initial).y)/.01;
        clear();limit=.08;fx.blood(p,ray,n,'shotgun',0);fx.update(.10);fx.update(.10);
        const maxHorizontal=Math.max(...positions().map(v=>Math.hypot(v.x-p.x,v.z-p.z)));
        clear();limit=Infinity;
        fx.blood(new T.Vector3(0,.17,0),ray,n,'touch',0);
        for(let i=0;i<30;i++)fx.update(1/60);
        const settled=positions().filter(v=>v.y<.010&&v.y>=0).length;
        for(let i=0;i<24;i++)fx.blood(p,ray,n,'launcher',0);
        const cap=drops.count;clear();
        const expired=drops.count===0&&!drops.visible;fx.dispose();actor.dispose();
        return {outward,tangential,acceleration,maxHorizontal,settled,cap,expired,
            disposed:!scene.getObjectByName('Effetti arcade')};
      });
    }""")
    # Warm the rig's local material maps before the pixel comparison.
    page.wait_for_load_state('networkidle')
    page.evaluate('fxBase()')
    results=[]
    for kind in ['pistol','shotgun','launcher','touch']:
        row=page.evaluate('kind=>fxVisual(kind)',kind)
        assert row['pixels']>=30 and row['particles']>=10 and row['variants']>=4 and row['newPrograms']==0,row
        results.append(row)
        if args.images:
            args.images.mkdir(parents=True,exist_ok=True)
            page.locator('canvas').screenshot(path=str(args.images/(kind+'.png')))
    motion=page.evaluate('fxMotion()')
    assert motion['outward'] and motion['tangential']>.045 and -8.0<motion['acceleration']<-7.4,motion
    assert motion['maxHorizontal']<.125 and motion['settled']>0,motion
    assert motion['cap']==128 and motion['expired'] and motion['disposed'],motion
    assert not errors and not remote,(errors,remote)
    print(json.dumps({'rendered':results,'kinematics':motion},indent=2))
