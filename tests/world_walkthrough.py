"""Walk the shipping world geometry between each named room and test stair supports."""
import argparse,json
from pathlib import Path
from game_harness import visit

p=argparse.ArgumentParser(description=__doc__);p.add_argument('source',type=Path);p.add_argument('--browser');p.add_argument('--report',type=Path);p.add_argument('--worlds',nargs='+',default=['house','ship','office','empty']);a=p.parse_args()
spec=Path(__file__).with_suffix('.js').read_text()
reports=[]
with visit(a.source,'tablet',a.browser,False) as (_,page,failures,remote):
    for world in a.worlds:
        row=page.evaluate(spec,world);reports.append(row)
        print(world, row['rooms'], row['doors'], row['stairs'],row['failures'],flush=True)
    assert not failures and not remote,(failures,remote)
if a.report:a.report.write_text(json.dumps(reports,ensure_ascii=False,indent=2))
assert all(not r['failures'] for r in reports)
