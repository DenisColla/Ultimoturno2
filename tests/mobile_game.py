"""Use the actual touch controls of Ultimo Turno in two offline landscape viewports."""
import argparse
import json
import math
from pathlib import Path
from PIL import Image, ImageStat

from game_harness import DEVICES, visit


def center(locator):
    box=locator.bounding_box()
    if not box: raise ValueError(f'Invisible control {locator}')
    return box['x']+box['width']/2,box['y']+box['height']/2


def test(ctx,page,device,images):
    pad=page.locator('#joy')
    screen=lambda: page.evaluate('document.body.dataset.screen')
    tap=lambda selector: page.locator(selector).tap()
    state=lambda: page.evaluate('ArcGame.getSnapshot()')
    wait=lambda screen_name:page.wait_for_function('key => document.body.dataset.screen === key',arg=screen_name)
    cdp=ctx.new_cdp_session(page)
    def touch(kind,points):
        contacts=[dict(id=i,x=float(p[0]),y=float(p[1]),radiusX=3,radiusY=3) for i,p in points]
        cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=contacts))
    def shot(name):
        if not images: return
        images.mkdir(parents=True,exist_ok=True)
        page.evaluate('document.fonts.ready')
        filename=images/f'{device}-{name}.png'
        page.screenshot(path=str(filename),timeout=120000)
        with Image.open(filename) as image:
            w,h=image.size
            patch = image.convert('RGB').crop((int(w*.30),int(h*.12),int(w*.83),int(h*.75)))
            assert max(ImageStat.Stat(patch).stddev)>9,('Empty rendered frame',name)
    wait('home')
    assert page.get_by_text('Ultimo Turno',exact=False).count() or page.title()
    shot('home')
    tap('#homeEditor');wait('editor')
    nm=page.locator('#profileName')
    nm.fill('Notturna')
    choices = page.locator('select[data-field]')
    saved=None
    for i in range(choices.count()):
        sel=choices.nth(i)
        if sel.is_visible() and sel.locator('option').count()>=2:
            val=sel.locator('option').last.get_attribute('value')
            sel.select_option(val)
            saved=(sel.get_attribute('data-field'),val);break
    tap('#saveLook')
    page.wait_for_function("() => ArcUI.profiles().some(p=>p.name==='Notturna')")
    if screen()!='home': tap('#backBtn');wait('home')
    page.reload(wait_until='domcontentloaded');wait('home')
    looks=page.evaluate("ArcUI.profiles().filter(p=>p.name==='Notturna')")
    assert looks and (not saved or str(looks[-1][saved[0]])==saved[1]),(saved,looks)
    tap('#homeSettings');wait('settings')
    tap('#southpaw');tap('#backBtn');wait('home')
    tap('#homeTraining');wait('setup')
    for key in ['empty','house','ship','office']:
        w=page.locator(f'[data-world="{key}"]')
        assert w.is_visible() and w.is_enabled(),key
    tap('[data-world="empty"]');tap('#startBtn');wait('play')
    page.wait_for_function("ArcGame.getSnapshot()?.world==='empty'")
    xleft=center(pad)[0]
    width,height=DEVICES[device]
    assert xleft>width/2,'Left handed layout'
    tap('#pauseBtn');wait('pause')
    tap('#pauseSettings');wait('settings')
    tap('#southpaw');tap('#backBtn');wait('pause')
    tap('#resumeBtn');wait('play')
    assert center(pad)[0]<width/2,'Right handed layout'
    box=pad.bounding_box()
    radius=min(box['width'],box['height'])/2
    checks={}
    def wait_frames(count):
        before=state()['frames']
        page.wait_for_function('f => ArcGame.getSnapshot().frames>=f',arg=before+count)
    def drive(fraction):
        cx,cy=center(pad)
        a=state()['player']
        touch('touchStart',[(1,(cx,cy))]);touch('touchMove',[(1,(cx,cy-radius*fraction))])
        wait_frames(18)
        b=state()['player']
        touch('touchEnd',[]);wait_frames(12)
        return b['speed'],math.hypot(b['x']-a['x'],b['z']-a['z'])
    slow,slow_dist=drive(.32)
    fast,fast_dist=drive(.95)
    assert 0<slow<fast and fast_dist>0 and slow_dist>0,(slow,slow_dist,fast,fast_dist)
    checks.update(slow_speed=slow,full_speed=fast)
    a=state();cx,cy=center(pad);fx,fy=center(page.locator('#fire'));c=(cx,cy-radius*.8)
    touch('touchStart',[(1,(cx,cy))]);touch('touchMove',[(1,c)])
    touch('touchStart',[(1,c),(2,(fx,fy))])
    touch('touchMove',[(1,c),(2,(fx-32,fy-13))]);wait_frames(12)
    firing=page.evaluate('ArcUI.input.fire');b=state()
    assert firing and math.hypot(b['player']['x']-a['player']['x'],b['player']['z']-a['player']['z'])>.05,(firing,a,b)
    turn=abs(b['yaw']-a['yaw'])+abs(b['pitch']-a['pitch'])
    assert turn>.01,('Look during fire',a,b)
    touch('touchCancel',[]);wait_frames(12)
    inp=page.evaluate('[ArcUI.input.x,ArcUI.input.y,ArcUI.input.fire]')
    assert inp==[0,0,False],inp
    for gun in ('ak','launcher','pistol'):
        tap('#armsBtn');tap(f'[data-equip="{gun}"]')
        page.wait_for_function('w => ArcGame.getSnapshot().combat.weapon===w',arg=gun)
    tap('#pauseBtn');wait('pause')
    tap('#toggleTargets');wait('play')
    assert state()['combat']['targetsOn']
    tap('#pauseBtn');tap('#addEnemies');wait('play')
    page.wait_for_function('ArcGame.getSnapshot().combat.alive>0')
    tap('#pauseBtn');tap('#clearEnemies');wait('play')
    assert not state()['combat']['remaining']
    tap('#pauseBtn')
    before=state()['player'];page.wait_for_timeout(210);after=state()['player']
    assert before['x']==after['x'] and before['z']==after['z']
    tap('#leaveBtn');wait('home')
    tap('#homeArcade');wait('setup')
    found=[]
    for kind in ('house','ship','office'):
        tap(f'[data-world="{kind}"]')
        tiles=page.locator('[data-level]')
        assert tiles.count()==3
        for tile in tiles.all():
            i=int(tile.get_attribute('data-level'));found.append(i)
            assert tile.is_enabled()==(i==1),(kind,i)
        assert page.locator('#startBtn').is_enabled()==(kind=='house')
    assert found==list(range(1,10)),found
    tap('[data-world="house"]')
    tap('[data-level="1"]');tap('#startBtn');wait('play')
    page.wait_for_function("()=>ArcGame.getSnapshot().mode==='arcade' && ArcGame.getSnapshot().combat.total===10")
    assert state()['combat']['weapon']=='pistol'
    shot('casa')
    tap('#pauseBtn');wait('pause');tap('#leaveBtn');wait('home')
    if device=='tablet':
        for kind in ('ship','office'):
            tap('#homeTraining');wait('setup');tap('[data-world="'+kind+'"]')
            tap('#startBtn');wait('play')
            page.wait_for_function("k=>ArcGame.getSnapshot().world===k",arg=kind)
            wait_frames(2);shot(kind)
            tap('#pauseBtn');wait('pause');tap('#leaveBtn');wait('home')
    checks.update(multiTouch=True,lookWhileFiring=True,pause=True,weaponSelection=True,
                  customZombiePersists=True,worlds=4,arcadeLevels=9)
    return checks


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path);parser.add_argument('device',choices=DEVICES)
    parser.add_argument('--browser');parser.add_argument('--images',type=Path)
    args=parser.parse_args()
    with visit(args.source,args.device,args.browser) as (ctx,page,failures,remote):
        try:
            checks=test(ctx,page,args.device,args.images)
        except Exception:
            print('screen',page.evaluate('document.body.dataset.screen'),'text',page.locator('body').inner_text()[:1000],
                  'errors',failures,'external',remote,flush=True)
            raise
        assert not failures and not remote,(failures,remote)
        print(json.dumps({args.device:checks},ensure_ascii=False),flush=True)


if __name__=='__main__':main()
