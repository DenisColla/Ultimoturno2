"""Measure the armed player's silhouette through the camera that rendered it on a phone."""
import argparse
from pathlib import Path
from game_harness import visit

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--browser')
args = parser.parse_args()
init = Path(__file__).with_name('replay_clock.js').read_text() + """
Object.defineProperty(window,'ArcActors',{
 configurable:true,set(module){
  const create=module.create;
  module.create=(look,zombie)=>{
   const rig=create(look,zombie);
   if(!zombie){
    window.testRig=rig;
    rig.root.getObjectByName('body').onBeforeRender=(r,s,c)=>{window.testCamera=c};
   }
   return rig;
  };
  Object.defineProperty(window,'ArcActors',{value:module,configurable:true})
 }});
"""
drive = """([name,fps])=>replayGame(advance=>{
 const mesh=testRig.root.getObjectByName('body');
 const bones=mesh.skeleton.bones,by=n=>bones.find(b=>b.name===n);
 const feet=[by('footL'),by('footR')],head=by('head'),rows=[],input=ArcUI.input;
 const floor=ArcGame.getSnapshot().player.y;
 for(let f=0;f<7*fps;f++){
  const t=f/fps;
  let ix=0,iy=0;
  if(name==='Avanti')iy=1;
  if(name==='Laterale')ix=1;
  if(name==='Indietro')iy=-1;
  if(name==='Inversioni'){
    ix=t<1.6?0:t<2.8?1:t<3.65?-1:t<4.2?1:t<5?-1:t<6?1:0;
    iy=t<1.6?1:t>=6?-1:0;
  }
  input.x=ix;input.y=iy;advance(1/fps);
  if(t<.75)continue;
  const left=feet[0].getWorldPosition(new THREE.Vector3()),right=feet[1].getWorldPosition(new THREE.Vector3());
  const top=head.getWorldPosition(new THREE.Vector3()).project(testCamera);
  rows.push({head:(1+top.y)*innerHeight/2,
    spread:Math.abs(left.clone().project(testCamera).x-right.clone().project(testCamera).x)*innerWidth/2,
    ankleHeight:Math.max(left.y,right.y)-floor});
 }
 const range=key=>{const values=rows.map(r=>r[key]);return Math.max(...values)-Math.min(...values)};
 return {name,fps,head:range('head'),spread:Math.max(...rows.map(r=>r.spread)),ankleHeight:Math.max(...rows.map(r=>r.ankleHeight))};
})"""
with visit(args.source, 'phone', args.browser, init_script=init) as (_, page, errors, remote):
    for fps in [30, 60, 120]:
        for name in ['Avanti','Laterale','Indietro','Inversioni']:
            page.locator('#homeTraining').tap()
            page.locator('[data-world="empty"]').tap()
            page.locator('#startBtn').tap()
            page.wait_for_function('window.testCamera && ArcGame.getSnapshot().view==="playing"')
            row=page.evaluate(drive,[name,fps]); print(row,flush=True)
            assert row['ankleHeight'] < .35, row
            assert row['head'] < (13 if name=='Inversioni' else 11), row
            assert row['spread'] < (155 if name=='Inversioni' else 127), row
            page.locator('#pauseBtn').tap()
            page.locator('#leaveBtn').tap()
    assert not errors and not remote,(errors,remote)
