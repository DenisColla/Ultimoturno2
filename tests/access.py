"""Verify the settings inside an offline WebView and trace the real audio graph."""
from pathlib import Path
from game_harness import visit

TRACE = """(()=>{
 localStorage.setItem('turno.settings', JSON.stringify({quality:'low',qualityVersion:2}));
 window.audit=[];
 const original=AudioBufferSourceNode.prototype.start;
 AudioBufferSourceNode.prototype.start=function(...args){
    window.ac=this.context;
    window.audit.push({len:this.buffer?.duration,loop:this.loop,preview:args.length===3});
    return original.apply(this,args);
 };
})();"""

root = Path(__file__).resolve().parents[1]
with visit(root / "build_apk/assets", "phone", None, init_script=TRACE) as (_, page, errors, remote):
    def tap(selector):
        page.locator(selector).tap()
    def wait(expr):
        page.wait_for_function(expr, timeout=100000)
    def prefs():
        return page.evaluate("JSON.parse(localStorage.getItem('turno.access.1'))")
    try:
        wait("document.body.dataset.screen==='home'&&!document.getElementById('boot-curtain')")
        wait("audit.some(row=>row.loop&&row.len>34)")
        tap('#homeSettings')
        tap('#audioControls summary')
        wait("document.getElementById('audioControls').open")
        for i,k in enumerate(['music','voices','effects','ambient'],1):
            page.locator('#volume-'+k).fill(str(i*15))
            assert prefs()[k]==i*15
        wait("audit.filter(row=>row.preview).length===3")
        assert page.evaluate('audit.filter(row=>row.loop).length')==1
        tap('#muteAll')
        wait("['music','voices','effects','ambient'].every(k=>UTAccess.bus(ac,k).gain.value<.001)")
        tap('#cameraControls summary')
        tap('#shake-1')
        tap('#bulletCam')
        tap('#captions-all')
        tap('#direction')
        tap('#backBtn')
        tap('#homeSettings')
        tap('#cameraControls summary')
        assert page.locator('#shake-1').get_attribute('aria-pressed')=='true'
        assert not page.locator('#bulletCam').is_checked()
        assert page.locator('#direction').is_checked()
        tap('#backBtn')
        tap('#homeTraining')
        tap('#startBtn')
        wait("document.body.dataset.screen==='play'")
        page.evaluate("""() => {window.testTalk={x:-3,y:1,z:0};
          UTAccess.speak(testTalk,'hero',5,'Edo Ramo',null,7);
          UTAccess.update({x:0,y:0,z:0},0)}""")
        assert page.locator('#speechName').inner_text().lower()=='edo ramo'
        assert page.locator('#speechText').is_visible()
        tap('#pauseBtn')
        assert page.locator('#bossSpeech').get_attribute('hidden') is not None
        tap('#pauseSettings')
        tap('#audioControls summary')
        tap('#muteAll')
        page.locator('#volume-music').fill('45')
        wait('audit.filter(row=>row.preview).length===4')
        tap('#resetAudio')
        assert prefs()['effects']==100 and not prefs()['muted']
        tap('#backBtn')
        tap('#resumeBtn')
        wait("document.body.dataset.screen==='play'")
        assert not errors and not remote,(errors,remote)
        print('OK · real Web Audio, four categories, previews on release, saved preferences, silent captions, resume')
    finally:
        if errors:
            print(errors)
