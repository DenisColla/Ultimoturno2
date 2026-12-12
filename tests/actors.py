"""Measure foot contacts on all six dressed rigs and exercise gait/weapon previews in WebGL."""
import argparse, json, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--browser',required=True)
parser.add_argument('--image',type=Path)
parser.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'build_apk'/'assets')
args=parser.parse_args()
setup="""() => {
 const T=THREE;
 window.s=new T.Scene();s.background=new T.Color('#d7ded7');
 window.r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(1000,470);document.body.appendChild(r.domElement);
 window.cam=new T.PerspectiveCamera(27,1000/470,.05,30);cam.position.set(1,1.43,5.55);cam.lookAt(0,.92,0);
 s.add(new T.HemisphereLight(0xfff6de,0xb7c7c7,2.1));
 const light=new T.DirectionalLight(0xfff0d7,2.2);light.position.set(-2,4,3);s.add(light);
 const floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshStandardMaterial({color:'#adb6ab'}));floor.rotation.x=-Math.PI/2;s.add(floor);
 window.actors=[];
 for(const sex of ['Donna','Uomo'])for(let b=0;b<3;b++){
  const i=actors.length,a=ArcActors.create({sex,build:b,skin:i%4,hair:[3,2,1,1,0,2][i],shirt:i%5,face:b,hairColor:(1+i)%4,gait:['nervoso','incerto','trascinante'][b]},i%2===1);
  actors.push(a);s.add(a.root);
 }
}"""
exercise="""()=>{
 const rows=[],T=THREE;
 for(const [i,a] of actors.entries()){
  const m=a.root.getObjectByName('body'),bone=k=>m.skeleton.bones.find(b=>b.name===k);
  a.equip(['pistol','ak','launcher'][i%3]);
  const tick=(state)=>{a.update(1/60,state);a.root.updateMatrixWorld(true)};
  const sole=(side)=>{
   const b=bone('foot'+side),origin=b.getWorldPosition(new T.Vector3()),rot=b.getWorldQuaternion(new T.Quaternion());
   return (i<3?[-.058,.198]:[-.078,.215]).map(z=>new T.Vector3(0,-.081,z).applyQuaternion(rot).add(origin))
  };
  let contacts=0,slip=0,footRange=[[-99,99],[-99,99]],stairSteps=0;
  let previous=null;
  for(let f=0;f<=180;f++){
   const z=f/60*1.35;
   tick({x:0,y:0,z,yaw:0,vz:1.35,vx:0,speed:1.35,footHeight:()=>0,aiming:i%2===0,firing:f===45?1:0});
   const feet=['L','R'].map(side=>bone('foot'+side).getWorldPosition(new T.Vector3())),pads=['L','R'].map(sole);
   for(let j=0;j<2;j++){
    const p=feet[j];footRange[j][0]=Math.max(footRange[j][0],p.y);footRange[j][1]=Math.min(footRange[j][1],p.y);
    if(f>4){
     const stable=pads[j].map((e,k)=>Math.abs(e.y)<.003&&Math.abs(previous[j][k].y)<.003?e.distanceTo(previous[j][k]):Infinity);
     if(Math.min(...stable)<Infinity){contacts++;slip=Math.max(slip,Math.min(...stable))}
    }
   }
   previous=pads;
  }
  // The chosen stair direction changes under the limbs without changing bone lengths.
  const tread=(x,z)=>Math.max(0,Math.min(1.05,Math.floor(z/.46)*.15));
  let stairContact=0,stairMaxOvershoot=0;
  for(let f=0;f<250;f++){
   const z=f/60*.96,y=Math.max(0,Math.min(1.05,z/.46*.15-.07));
   tick({x:0,y,z,yaw:0,vz:.96,vx:0,speed:.96,footHeight:tread});
   for(const side of ['L','R']){
    const points=sole(side),gaps=points.map(p=>p.y-tread(p.x,p.z));
    if(points.some((p,k)=>tread(p.x,p.z)>.06&&Math.abs(gaps[k])<.012))stairContact++;
    stairMaxOvershoot=Math.max(stairMaxOvershoot,-Math.min(...gaps));
   }
  }
  const device=m.skeleton.bones.find(b=>b.name==='spine').children.find(o=>o.userData.weapon),arc=[];
  for(const pitch of [-.65,0,.65]){
   for(let f=0;f<80;f++)tick({x:0,y:0,z:0,yaw:0,speed:0,footHeight:()=>0,aiming:true,aimPitch:pitch});
   arc.push(Math.asin(device.getWorldDirection(new T.Vector3()).y));
  }
  let directionContacts=0;
  for(const [vx,vz] of [[3,0],[0,-2],[-1.3,1.3]]){
   let x=0,z=0;
   for(let f=0;f<115;f++){
    x+=vx/60;z+=vz/60;
    tick({x,y:0,z,yaw:0,speed:Math.hypot(vx,vz),vx,vz,footHeight:()=>0});
    const supports=sole('L').concat(sole('R')).map(p=>p.y);
    if(Math.min(...supports)<.012)directionContacts++;
   }
  }
  const inPlace=[],px=(i-2.5)*.69;
  for(let f=0;f<90;f++){
   tick({x:px,y:0,z:0,yaw:(i%2===0?-.26:.11),speed:1.05,footHeight:()=>0,previewWalk:true});
   const p=bone('footR').getWorldPosition(new T.Vector3());inPlace.push(p.z)
  }
  rows.push({i,contacts,slip,footRange,stairContact,stairMaxOvershoot,arc,directionContacts,rootX:a.root.position.x,previewStride:Math.max(...inPlace)-Math.min(...inPlace)});
 }
 r.render(s,cam);return rows;
}"""
gait_metrics=r"""() => {
 const T=THREE;
 const rows=[];
 for(const sex of ['Donna','Uomo'])for(let build=0;build<3;build++){
  const actor=ArcActors.create({sex,build},false);
  const skeleton=actor.root.getObjectByName('body').skeleton;
  const byName=n=>skeleton.bones.find(b=>b.name===n);
  const hip=byName('hips'),rest=hip.position.y;
  for(const [name,vx,vz] of [['avanti',0,1.35],['indietro',0,-1.8],['laterale',2.1,0],['diagonale',1.71,1.71],['corsa',0,2.85]]){
   let air=0,hipsMin=Infinity,hipsMax=0,steps=[],minGap=Infinity,minFloor=Infinity,prior=null,slips=[],frames=0;
   const playerSpeed=Math.hypot(vx,vz);
   const contacts=(side)=>{
    const bone=byName('foot'+side),p=bone.getWorldPosition(new T.Vector3()),q=bone.getWorldQuaternion(new T.Quaternion());
    return {ankle:p,ends:[sex==='Donna'?-.058:-.078,sex==='Donna'?.198:.215].map(z=>new T.Vector3(0,-.081,z).applyQuaternion(q).add(p))};
   };
   const offset=build*3+(sex==='Donna'?0:11);
   const tick=(n,speed,input,onFootfall)=>{
    const t=n/60,x=offset+t*vx,z=t*vz;
    actor.update(1/60,{x,y:0,z,yaw:0,vx:input?vx:0,vz:input?vz:0,speed,footHeight:()=>0,onFootfall});
    actor.root.updateMatrixWorld(true);
   };
   for(let f=0;f<=240;f++){
    tick(f,playerSpeed,true,side=>{if(f>=50)steps.push(side)});
    if(f<50)continue;
    const h=hip.getWorldPosition(new T.Vector3()).y;hipsMin=Math.min(hipsMin,h);hipsMax=Math.max(hipsMax,h);
    const feet=['L','R'].map(contacts);
    const lowest=feet.map(leg=>Math.min(...leg.ends.map(p=>p.y)));
    minFloor=Math.min(minFloor,...lowest);
    if(Math.min(...lowest)>.006)air++;
    minGap=Math.min(minGap,feet[0].ankle.distanceTo(feet[1].ankle));
    if(prior)for(let side=0;side<2;side++){
     const here=feet[side],last=prior[side],moving=[];
     for(let end=0;end<2;end++){
      const a=here.ends[end],b=last.ends[end];
      if(Math.abs(a.y)<.003&&Math.abs(b.y)<.003)moving.push(Math.hypot(a.x-b.x,a.z-b.z));
     }
     if(moving.length)slips.push(Math.min(...moving));
    }
    prior=feet;frames++;
   }
   for(let j=0;j<90;j++)tick(240,0,false);
   const resting=contacts('R').ankle.clone();
   for(let j=0;j<40;j++)tick(240,0,false);
   rows.push({sex,build,name,frames,air,steps:steps.join(''),hipDrop:rest-hipsMin,hipExcursion:hipsMax-hipsMin,
    minGap,minFloor,slip99:slips.sort((a,b)=>a-b)[Math.floor(slips.length*.99)]??null,
    stillness:resting.distanceTo(contacts('R').ankle)});
  }
  actor.dispose();
 }
 return rows;
}
"""
with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=args.browser,args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
 page=br.new_page(viewport={'width':1000,'height':470});errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
 p=Path(td)/'actors.html'
 href=args.assets.resolve().as_uri()+'/'
 p.write_text(f'<base href="{href}"><body style="margin:0"><script src="three.js"></script><script src="actor-data.js"></script><script src="arcade-fx.js"></script><script src="actors.js"></script>')
 page.goto(p.as_uri());page.evaluate(setup)
 page.evaluate("()=>new Promise(resolve=>{let waiting=0;const soon=()=>setTimeout(resolve,200);THREE.DefaultLoadingManager.onLoad=soon;setTimeout(soon,1500)})")
 samples=page.evaluate(gait_metrics)
 rows=page.evaluate(exercise)
 if args.image:page.locator('canvas').screenshot(path=str(args.image))
 print(json.dumps(rows,indent=2),flush=True)
 assert not errors,errors
 for row in rows:
  assert row['contacts']>70 and row['stairContact']>80,row
  assert row['slip']<.014 and row['previewStride']>.13,row
  assert all(f[0]-f[1]>(.033 if row['i']==5 else .048) for f in row['footRange']),row
  assert row['stairMaxOvershoot']<.015 and row['directionContacts']>230,row
  assert row['arc'][0]<-.55 and row['arc'][2]>.55 and abs(row['arc'][1])<.11,row
 for gait in samples:
  assert gait['slip99'] is not None and gait['slip99'] < .005, gait
  assert gait['minFloor'] > -.012 and gait['stillness'] < .003, gait
  assert gait['hipDrop'] < .135 and gait['hipExcursion'] < .13, gait
  assert gait['minGap'] > .13 and len(gait['steps']) >= 5, gait
  assert all(a != b for a,b in zip(gait['steps'],gait['steps'][1:])), gait
  if gait['name']=='avanti': assert gait['air'] <= 2, gait
  if gait['name']=='corsa': assert .04 < gait['air']/gait['frames'] < .23, gait
 print('Passed five gait directions on all six human rigs')
 br.close()
