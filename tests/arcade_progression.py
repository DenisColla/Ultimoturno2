"""Simulate normal level outcomes using shipping navigation, collisions and enemy controllers.

The separate touch suite exercises the rendered models. This test substitutes empty scene
nodes only for the skinned actors to run full waves without GPU rendering or frame delays.
"""
import argparse,json
from pathlib import Path
from game_harness import visit

p=argparse.ArgumentParser(description=__doc__);p.add_argument('source',type=Path);p.add_argument('--browser');p.add_argument('--report',type=Path);p.add_argument('--levels',type=int,nargs='+',default=list(range(1,10)));args=p.parse_args()
spec=Path(__file__).with_suffix('.js').read_text();rows=[];expected=[10,20,30,35,40,45,50,55,60]
with visit(args.source,'tablet',args.browser,False) as (_,page,failures,remote):
    page.add_script_tag(url='https://appassets.androidplatform.net/assets/combat.js')
    page.evaluate("""() => {window.ArcActors={create:()=>({root:new THREE.Group(),update(){},dispose(){}})}}""")
    for level,defeat in [(n,False) for n in args.levels]+[(1,True)]:
        kind=['house','ship','office'][(level-1)//3]
        row=page.evaluate(spec,dict(kind=kind,level=level,defeat=defeat));rows.append(row)
        print(kind,level,'defeat' if defeat else 'win',row['outcomes'],row['status']['remaining'],row['elapsed'],flush=True)
    assert not failures and not remote,(failures,remote)
if args.report:args.report.write_text(json.dumps(rows,ensure_ascii=False,indent=2))
for r in rows:
    assert r['outcomes'] and len(r['outcomes'])==1 and r['outcomes'][0]['won']==(not r['defeat']),r
    if not r['defeat']:
        assert r['status']['kills']==expected[r['level']-1] and r['status']['remaining']==0,r
        assert r['usedExit']==(r['level']%3==0),r
