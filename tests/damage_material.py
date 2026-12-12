"""Render graded protagonist makeup, exact mesh hits, cleanup and per-character isolation offline."""
from pathlib import Path
import argparse, base64, io, json
from PIL import Image
import numpy as np
from game_harness import visit

opts=argparse.ArgumentParser(description=__doc__)
opts.add_argument('source',type=Path)
opts.add_argument('--browser')
opts.add_argument('--images',type=Path)
args=opts.parse_args()
with visit(args.source,'tablet',args.browser,False) as (_,p,failures,remote):
    for js in ['actor-data.js','arcade-fx.js','damage-look.js','actors.js']:
        p.add_script_tag(url='https://appassets.androidplatform.net/assets/'+js)
    p.evaluate("""() => {
      const T=THREE;
      const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(520,510);document.body.appendChild(r.domElement);
      const scene=new T.Scene();scene.background=new T.Color('#d6e5e3');
      const cam=new T.OrthographicCamera(-1.0,1.0,.98,-.98,.02,30);
      const light=new T.DirectionalLight('#fff1dd',2.2);light.position.set(-1.7,3,2);scene.add(light,new T.HemisphereLight('#fff0d9','#a4afa8',2.0));
      const hero=ArcActors.create({sex:'Donna',build:0,shirt:0,skin:0,hair:1});
      const npc=ArcActors.create({sex:'Donna',build:0,shirt:0,skin:0,hair:1},true);
      scene.add(hero.root,npc.root);npc.root.visible=false;
      const face=side=>{cam.position.set(side[0],.99,side[1]);cam.lookAt(0,.92,0);cam.updateMatrixWorld()};
      const update=(a,dt=0,st={})=>{a.update(dt,{x:0,y:0,z:0,yaw:0,speed:0,footHeight:()=>0,...st});a.root.updateMatrixWorld(true)};
      update(hero);update(npc);face([.8,3]);hero.damageLook.prepare();npc.damageLook.prepare();
      const frame=()=>{r.render(scene,cam);return r.domElement.toDataURL('image/png').split(',')[1]};
      const pixel=pt=>{const v=pt.clone().project(cam);return [Math.round((v.x*.5+.5)*520),Math.round((.5-v.y*.5)*510)]};
      window.testLook={hero,npc,frame,face,update,pixel,r,scene,cam};
      const tex=THREE.DefaultLoadingManager;return new Promise(ok=>{tex.onLoad=ok;setTimeout(ok,2200)});
    }""")
    def image(expr):
        data=p.evaluate(expr)
        return np.array(Image.open(io.BytesIO(base64.b64decode(data))).convert('RGB')).astype('int16')
    def snap(name,data):
        if args.images:
            args.images.mkdir(parents=True,exist_ok=True)
            Image.fromarray(data.astype('uint8')).save(args.images/(name+'.png'))
    coverage=[]
    clean_front=None
    for view,at in [('front',[.8,3]),('back',[-.7,-3])]:
        p.evaluate("a=>{const q=testLook;q.hero.damageLook.reset();q.hero.damageLook.prepare();q.face(a)}",at)
        clean=image('testLook.frame()');snap('clean-'+view,clean)
        if view=='front':clean_front=clean
        bg=clean[0,0];silhouette=(np.max(abs(clean-bg),axis=2)>12)
        ratios=[]
        for hp in [90,60,30,10,0]:
            p.evaluate('h=>testLook.hero.damageLook.health(h)',hp)
            dirty=image('testLook.frame()');snap(f'hp-{hp}-{view}',dirty)
            delta=np.max(abs(dirty-clean),axis=2)
            mask=(delta>20)&(dirty[:,:,0]>dirty[:,:,1]*1.35)&silhouette
            ratios.append(mask.sum()/silhouette.sum())
        assert all(y>x+.013 for x,y in zip(ratios,ratios[1:])),ratios
        assert .075<ratios[0]<.13 and .33<ratios[1]<.47 and .60<ratios[2]<.80 and ratios[3]>.85 and ratios[4]>.94,(view,ratios)
        coverage.append([view,*ratios])
    p.evaluate("""()=>{const q=testLook;q.hero.damageLook.health(100);q.hero.root.visible=false;q.npc.root.visible=true;q.face([.45,3])}""")
    before=image('testLook.frame()')
    touches=p.evaluate("""()=>{const q=testLook;
      const z=q.npc,b=z.root.getObjectByName('body').skeleton,points=[];
      for(const row of [['head','head',.048,.080],['foreL','foreL',-.080,.039],['torso','spine',.258,.125]]){
       const [zone,bone,dy,dz]=row;
       const pos=new THREE.Vector3(.012,dy,dz);b.getBoneByName(bone).localToWorld(pos);
       const result=z.damageLook.hit({bone,zone,at:pos,normal:{x:0,y:0,z:1},heavy:zone==='torso',lethal:zone==='torso'});
       points.push({p:q.pixel(pos),zone,surface:result.surface,rest:result.rest.toArray(),tear:result.tear});
      }
      return points;
    }""")
    after=image('testLook.frame()');snap('localized',after)
    difference=np.max(abs(after-before),axis=2)>20
    h,w=difference.shape
    for hit in touches:
        x,y=hit['p'];near=difference[max(y-22,0):min(y+22,h),max(x-22,0):min(x+22,w)]
        assert near.sum()>22,(hit,near.sum())
    assert touches[2]['surface']=='cloth' and touches[2]['tear'],touches
    assert p.evaluate("testLook.npc.damageLook.markCount") == 3
    hand=p.evaluate("""()=>{const q=testLook,a=q.npc;
     const b=a.root.getObjectByName('body').skeleton.getBoneByName('handL');
     const at=q.pixel(b.localToWorld(new THREE.Vector3(0,-.045,.012)));
     return {at,hidden:a.damageLook.detachHand('L'),duplicate:a.damageLook.detachHand('L'),hero:q.hero.damageLook.detachHand('R')};
    }""")
    assert hand['hidden'] and not hand['duplicate'] and not hand['hero'],hand
    missing=image('testLook.frame()')
    change=np.max(abs(missing-after),axis=2)>15
    x,y=hand['at']
    assert change.sum()>30 and change[max(y-42,0):y+42,max(x-42,0):x+42].sum()>.88*change.sum(),hand
    assert p.evaluate("""()=>{const a=testLook.npc;a.damageLook.reset();
     return a.damageLook.markCount===0&&a.damageLook.stage===0&&a.damageLook.coverage===0;
    }""")
    reset=image('testLook.frame()')
    assert np.abs(reset-before).mean()<.5
    p.evaluate("()=>{const q=testLook;q.npc.root.visible=false;q.hero.root.visible=true;q.hero.damageLook.health(10);q.hero.damageLook.health(100);q.face([.8,3])}")
    reset=image('testLook.frame()');assert np.abs(reset-clean_front).mean()<.5
    p.evaluate("""()=>{const q=testLook;q.hero.dispose();q.npc.dispose();q.r.dispose()}""")
    assert not failures and not remote,(failures,remote)
    print(json.dumps({'coverage':coverage,'hits':touches},allow_nan=False),flush=True)
