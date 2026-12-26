"""Measure region cuts, original costume/hair, visual fragmentation and pooled reset on the shipped rigs."""
import argparse
import json
from pathlib import Path
from game_harness import add_modules, visit

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--browser')
parser.add_argument('--images', type=Path)
args = parser.parse_args()
spec = """() => {
 const T=THREE;
 const expect=(ok,why)=>{if(!ok)throw Error(why)};
 const rows=[],direction=new T.Vector3(.6,.09,.8).normalize();
 const world={footHeight:()=>3,clearLine:()=>true};
 const parts=s=>s.children.filter(c=>c.name==='Parte del modello');
 const groups=[['handL','armL'],['armR','armR'],['shinL','thighL'],['footR','thighR'],['head','head']];
 for(const sex of ['Uomo','Donna'])for(let build=0;build<3;build++){
  const scene=new T.Scene(),debris=ArcLooseHands.create(scene,world);
  const z=ArcActors.create({sex,build,skin:build+1,hair:2},true),hero=ArcActors.create({sex,build},false);
  scene.add(z.root);
  for(let i=0;i<22;i++)z.update(1/60,{x:4+.012*i,y:3,z:-2+.004*i,yaw:.7+i/45,speed:.7,vx:.73,vz:.24,attacking:.55});
  z.root.updateMatrixWorld(true);
  for(const [zone,part] of groups){
   const b=z.root.getObjectByName('body'),bone=b.skeleton.getBoneByName(part),at=bone.getWorldPosition(new T.Vector3());
   const direct={lethal:part==='head'||part.startsWith('thigh'),victim:'zombie',zone,at,direction};
   expect(!debris.detach(hero,{...direct,victim:'player'},3),'player');
   expect(!debris.detach(z,{...direct,zone:'torso',lethal:false},3),'regular torso');
   const seen=new Set(parts(scene)),start=performance.now(),ok=debris.detach(z,direct,3),ms=performance.now()-start;
   expect(ok&&direct.detachedParts?.includes(part),'direct '+part);
   expect(!debris.detach(z,direct,3),'repeat '+part);
   const roots=parts(scene).filter(g=>!seen.has(g)),count=roots.length;
   expect(count===(part==='head'?5:1),'part count '+part+' '+count);
   expect(z.damageLook.missing(zone)&&!z.contactBody().some(c=>c.zone===zone),'collider '+part);
   const cap=z.root.getObjectByName('Chiusura '+part);
   expect(cap?.parent===bone&&cap.geometry.index.count>15,'seam '+part);
   const shells=roots.flatMap(g=>g.children);
   expect(shells.some(s=>s.name==='body'),'body missing');
   expect(part==='head'?shells.some(s=>s.name==='capelli'):shells.some(s=>s.name==='cloth'),'costume '+part);
   if(part.startsWith('thigh'))expect(shells.some(s=>s.name==='scarpa'),'shoe');
   const skin=shells.find(s=>s.name==='body'),first=m=>Array.isArray(m)?m[0]:m,material=first(skin.material),worn=first(b.material);
   expect(material.map===worn.map&&material.color.equals(worn.color),'original pigment');
   const output=[];
   for(const g of roots){g.updateMatrixWorld(true);for(const sh of g.children.filter(s=>s.name==='body')){
    const positions=sh.geometry.attributes.position;
    for(let i=0;i<positions.count;i++)output.push(new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(sh.matrixWorld));
   }}
   const {attribute,channel}=ArcDamageLook.partWeights(b,part),ids=[...new Set(b.geometry.index.array)];
   const interior=ids.filter(i=>attribute.getComponent(i,channel)>.98);
   let checked=0;
   for(let j=0;j<interior.length;j+=Math.max(1,Math.floor(interior.length/23))){
    const point=b.getVertexPosition(interior[j],new T.Vector3()).applyMatrix4(b.matrixWorld);
    expect(output.some(v=>v.distanceToSquared(point)<1e-10),'posed surface '+part);checked++;
   }
   expect(checked>12,'actual skin vertices');
   const initial=roots.map(r=>r.position.clone());for(let i=0;i<17;i++)debris.update(1/60);
   expect(roots.every((r,i)=>r.position.distanceTo(initial[i])>.4),'travel '+part);
   for(let i=0;i<169;i++)debris.update(1/60);
   for(const g of roots){
    g.updateMatrixWorld(true);let minY=Infinity;
    for(const child of g.children){
     const positions=child.geometry.attributes.position;
     for(let i=0;i<positions.count;i++)minY=Math.min(minY,new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(child.matrixWorld).y);
    }
    expect(minY>=2.999&&minY<3.015,'floor '+minY);
   }
   for(let i=0;i<90;i++)debris.update(1/60);
   expect(parts(scene).length===seen.size+count&&parts(scene).length<=44,'remains stay on the floor');
   debris.clearActor(z);z.damageLook.reset();
   expect(!z.root.getObjectByName('Chiusura '+part)&&!z.damageLook.missing(zone)&&z.contactBody().some(s=>s.zone===zone),'pool reset');
   rows.push({sex,build,part,count,ms,checked});
  }
  const impact={victim:'zombie',zone:'torso',at:z.root.localToWorld(new T.Vector3(.11,1.3,0)),direction,lethal:true,heavy:true};
  expect(debris.detach(z,impact,3)&&impact.detachedParts[0]==='armL'&&impact.detachedParts[1]==='thighR','heavy center');
  debris.clearActor(z);z.damageLook.reset();
  for(const zone of ['pelvis','torso','shoulders']){
   const hit={...impact,zone,lethal:false,detachedParts:[]};
   const detached=debris.detach(z,hit,3);
   expect(zone==='shoulders'?!detached:detached&&hit.detachedParts.length===1&&hit.detachedParts[0].startsWith('arm'),'surviving heavy '+zone);
   expect(!z.damageLook.missing('thighL')&&!z.damageLook.missing('thighR'),'survivor legs');
  }
  debris.dispose();expect(parts(scene).length===0,'disposed');z.dispose();hero.dispose();
 }
 return rows;
}"""
with visit(args.source, 'phone', args.browser, False) as (_, page, errors, remote):
    add_modules(page)
    result = page.evaluate(spec)
    print(json.dumps(result), flush=True)
    assert len(result) == 30
    page.evaluate("""async () => {
      const T=THREE,s=new T.Scene(),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
      const w=780,h=478;r.setSize(w,h);document.body.style.margin=0;document.body.appendChild(r.domElement);
      s.background=new T.Color(0xced3ca);
      const sun=new T.DirectionalLight(0xffeed9,2.4);sun.position.set(.9,2.3,.8);
      s.add(sun,new T.HemisphereLight(0xfff0de,0xd1d2c8,1.7));
      const z=ArcActors.create({sex:'Donna',build:1,skin:1,hair:3},true);s.add(z.root);
      z.update(.05,{x:0,y:0,z:0,yaw:.25,speed:0,attacking:.6});
      const debris=ArcLooseHands.create(s,{clearLine:()=>true,footHeight:()=>0});
      const c=new T.PerspectiveCamera(42,w/h,.05,30);c.position.set(.95,1.55,3.8);c.lookAt(0,1.18,0);c.updateMatrixWorld();
      function capture(){r.render(s,c);const gl=r.getContext(),data=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);return data}
      const ready=()=>new Promise(resolve=>{T.DefaultLoadingManager.onLoad=resolve;setTimeout(resolve,300)});
      z.damageLook.prepare();await ready();
      const before=capture();window.partsTest={r,s,z,debris,before,capture,c};
      window.screenCut=(part)=>{
       const q=window.partsTest,skel=z.root.getObjectByName('body').skeleton,b=skel.getBoneByName(part);
       const hit={source:'pistol',victim:'zombie',zone:part,lethal:true,direction:new T.Vector3(.79,.12,-.57),at:b.getWorldPosition(new T.Vector3())};
       z.damageLook.hit(hit);if(!debris.detach(z,hit,0))throw Error('Could not render '+part);
       for(let i=0;i<11;i++)debris.update(1/60);
       const after=capture();let changed=0,nowColored=0;
       for(let i=0;i<after.length;i+=4){
        const diff=Math.abs(after[i]-q.before[i])+Math.abs(after[i+1]-q.before[i+1])+Math.abs(after[i+2]-q.before[i+2]);
        if(diff>45){changed++;if(Math.floor(i/4/w)>h*.47&&after[i]>after[i+1]*1.3)nowColored++}
       }
       return {changed,nowColored,draws:r.info.render.calls};
      }
    }""")
    for part in ['armL', 'thighR', 'head']:
        drawn = page.evaluate('p=>screenCut(p)', part)
        print(part, drawn, flush=True)
        assert drawn['changed'] > 320 and drawn['draws'] > 6
        if args.images:
            args.images.mkdir(parents=True, exist_ok=True)
            page.locator('canvas').screenshot(path=str(args.images/(part+'.png')))
    assert not errors and not remote, (errors, remote)
