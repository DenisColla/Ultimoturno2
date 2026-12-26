"""Verify the mobile campaign, real touch thresholds and pause without WebGL."""
from pathlib import Path
import os
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
assets = root / 'build_apk' / 'assets'
out = Path(sys.argv[1]) if len(sys.argv)>1 else None
if out:
    out.mkdir(exist_ok=True,parents=True)

def check(page):
    page.route('**/*',lambda r: r.abort() if r.request.url.endswith(('/main.js','/actor-data.js','/three.js')) or '/world-media/' in r.request.url else r.continue_())
    page.goto((assets/'index.html').as_uri())
    page.evaluate("""() => {
      window.TurnoLAN={relayUrl:()=>'wss://ultimo-turno-coop.onrender.com/room'};
      window.chosen=null;
      window.ArcEconomy=window.ArcEconomy||{format:String};
      ArcUI.init({start:p=>{window.chosen=p;ArcUI.showGame()},pause:()=>{},menu:()=>{},resume:()=>{},addEnemies:()=>{},toggleTargets:()=>{},endTrainingEnemies:()=>{}});
      ArcUI.openMenu();
      document.getElementById('boot-curtain')?.remove();
      document.getElementById('intro')?.remove();
      document.getElementById('interface').removeAttribute('inert');
    }""")
    def tap(name):
        page.locator('#'+name).tap(timeout=5000)
    def visible(name):
        box=page.locator('#'+name).bounding_box()
        assert box and box['x']>=-0.1 and box['y']>=-0.1 and box['x']+box['width']<=page.viewport_size['width']+.1 and box['y']+box['height']<=page.viewport_size['height']+.1,(name,box)
        assert page.locator('#'+name).evaluate("(b)=>{let r=b.getBoundingClientRect();return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}"),name
    def save(name):
        if out: page.screenshot(path=str(out/(name+'.png')))
    for w,h in [(915,412),(640,320),(1280,800),(800,360),(740,360)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate("ArcUI.setProgress(1)")
        visible("homeContinue");visible("homeArcade")
        assert page.locator('#continueTitle').inner_text().lower()=='inizia la campagna'
        save('home'+str(w))
        page.evaluate("ArcUI.setProgress(7); ArcUI.setCoopProgress(11)")
        assert '7' in page.locator('#continueTitle').text_content()
        assert 'Il garage' in page.locator('#continueWorld').text_content()
        tap('homeContinue')
        assert page.evaluate('chosen')==dict(level=7,world='office',mode='arcade')
        assert page.locator('#sprintBtn').count()==0
        visible('rollBtn')
        js=page.locator('#joy').bounding_box()
        x=js['x']+js['width']/2
        y=js['y']+js['height']/2
        page.mouse.move(x,y);page.mouse.down()
        page.mouse.move(x,y-.22*js['height'])
        assert page.evaluate("ArcUI.input.y>0&&!ArcUI.input.joystickEdge")
        page.mouse.move(x,y-.41*js['height'])
        assert page.evaluate("ArcUI.input.joystickEdge")
        page.mouse.up()
        assert page.evaluate("!ArcUI.input.joystickEdge&&ArcUI.input.y===0")
        for t in (6,3,0,6):
            page.evaluate("s=>ArcUI.updateHUD({stamina:s})",t)
            assert page.locator('#staminaTrack').get_attribute('aria-valuenow')==str(int(t/6*100))
        tap('rollBtn')
        assert page.evaluate('ArcUI.input.roll')
        tap('pauseBtn')
        for action in ('resumeBtn','leaveBtn'): visible(action)
        assert page.locator('#pauseHeroes').is_hidden()
        tap('pauseHeroToggle')
        assert page.locator('#pauseHeroes').is_visible()
        for action in ('resumeBtn','leaveBtn'): visible(action)
        tap('resumeBtn')
        page.evaluate("ArcUI.updateHUD({kills:2})")
        tap('pauseBtn');tap('leaveBtn');tap('keepPlaying')
        tap('leaveBtn');tap('confirmLeave')
        assert page.evaluate("ArcUI.screen==='home'")
        tap('homeTraining');tap('startBtn');tap('pauseBtn')
        save('pause'+str(w))
        for action in ('resumeBtn','leaveBtn'): visible(action)
        tap('leaveBtn')
        assert page.evaluate("ArcUI.screen==='home'")
        print('OK',w,h,flush=True)
    for n in range(1,14):
        page.evaluate('n=>ArcUI.setProgress(n)',n);tap('homeContinue')
        assert page.evaluate("chosen.level")==n
        assert page.evaluate("chosen.world")==['house','ship','office','parliament'][min(3,(n-1)//3)]
        tap('pauseBtn');tap('leaveBtn')
    page.evaluate("ArcUI.updateHUD({mode:'coop',mateName:'Edo'}); ArcUI.openPause(true)")
    visible('leaveBtn')
    assert page.locator('#resumeBtn').is_disabled()
    tap('leaveBtn')
    assert page.evaluate("ArcUI.screen==='coop'")
    print('OK 13 campaign entries and pending co-op exit')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,args=['--no-sandbox','--disable-dev-shm-usage'])
    try: check(browser.new_page(has_touch=True,is_mobile=True))
    finally: browser.close()
