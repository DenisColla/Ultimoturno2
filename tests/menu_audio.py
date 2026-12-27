"""Exercise the actual Web Audio graph and mobile buttons, offline."""
from pathlib import Path
from game_harness import visit

TRACE = """(()=>{
 localStorage.setItem('turno.settings',JSON.stringify({quality:'low',qualityVersion:2}));
 window.audit=[];
 const original=AudioBufferSourceNode.prototype.start;
 AudioBufferSourceNode.prototype.start=function(...args){
    const row={seconds:this.buffer?.duration,loop:this.loop,screen:document.body?.dataset.screen,
        start:this.context.currentTime,ended:false};
    window.audit.push(row);
    this.addEventListener('ended',()=>row.ended=true);
    return original.apply(this,args);
 };
})();"""

root = Path(__file__).resolve().parents[1]
with visit(root / "build_apk/assets", "phone", None, init_script=TRACE) as (_, page, errors, remote):
    def wait(expr):
        page.wait_for_function(expr, timeout=100000)
    def screen(name):
        wait(f"document.body.dataset.screen==='{name}'")
    def tap(name):
        page.locator('#'+name).tap()
    def loops():
        return page.evaluate("audit.filter(row=>row.loop&&!row.ended).map(row=>Math.round(row.seconds))")
    try:
        screen("home")
        wait("!document.getElementById('boot-curtain')")
        wait("audit.some(row=>row.loop&&row.seconds>60&&row.seconds<61)")
        assert loops()==[61],loops()
        tap("homeSettings")
        screen("settings")
        assert page.evaluate("audit.filter(row=>row.seconds===.065).length")==1
        tap("backBtn")
        tap("homeTraining")
        screen("setup")
        assert loops()==[61]
        tap("startBtn")
        screen("play")
        wait("audit.some(row=>row.loop&&row.seconds===64)")
        wait("audit.find(row=>row.loop&&row.seconds>60&&row.seconds<61).ended")
        # Three synchronised layers: carpet, assault and climax.
        wait("audit.filter(row=>row.loop&&!row.ended).length===3")
        assert loops()==[64]*3,loops()
        tap("pauseBtn")
        screen("pause")
        wait("!audit.some(row=>row.loop&&!row.ended)")
        tap("resumeBtn")
        screen("play")
        wait("audit.filter(row=>row.loop&&!row.ended).length===3")
        assert loops()==[64]*3
        tap("pauseBtn")
        tap("leaveBtn")
        screen("home")
        wait("audit.filter(row=>row.loop&&!row.ended).length===1")
        assert loops()==[61]
        page.evaluate("ArcGame.background()")
        wait("!audit.some(row=>row.loop&&!row.ended)")
        page.evaluate("ArcGame.foreground();ArcGame.foreground()")
        assert loops()==[61]
        print("OK menu, soft touch, level music, pause, return, background, foreground")
    finally:
        print("Sources", page.evaluate("audit.filter(row=>row.loop||row.seconds===.065)"))
        print("Errors",errors,"Requests outside game",remote)
    assert not errors and not remote
