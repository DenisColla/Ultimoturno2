"""Level 1 in English: the radio is found, its voice plays, both caption lines show, the archive keeps it."""
from pathlib import Path
import argparse, os
from game_harness import visit

INIT = """localStorage.setItem('turno.settings',JSON.stringify({quality:'low',qualityVersion:2}));
localStorage.setItem('turno.access.1',JSON.stringify({captions:'all'}));localStorage.setItem('turno.lingua','en');
window.started=[];const go=AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start=function(...a){started.push(+(this.buffer?.duration||0).toFixed(2));return go.apply(this,a)};"""

p = argparse.ArgumentParser()
p.add_argument('source', nargs='?', default=str(Path(__file__).resolve().parents[1] / 'build_apk/assets'))
p.add_argument('--browser', default=os.getenv('CHROME'))
p.add_argument('--shot')
a = p.parse_args()
with visit(a.source, 'phone', a.browser, init_script=INIT) as (_, page, errors, remote):
    page.set_default_timeout(100000)
    page.wait_for_function("document.body.dataset.screen==='home'&&!document.getElementById('boot-curtain')")
    page.locator('#homeContinue').tap()
    page.wait_for_function("document.body.dataset.screen==='play'||!document.getElementById('storySkip')?.hidden&&document.body.dataset.story")
    if page.evaluate("document.body.dataset.screen!=='play'"):
        page.evaluate('ArcGame.back()')
    page.wait_for_function("document.body.dataset.screen==='play'")
    page.evaluate("""() => {const d=ArcGame.debug,g=d.scene.children.find(o=>o.name?.startsWith('Archivio'));
        Object.assign(d.player,{x:g.position.x,y:g.position.y,z:g.position.z})}""")
    page.wait_for_function("JSON.parse(localStorage.getItem('turno.archivio')||'[]').includes(1)")
    page.wait_for_function("document.getElementById('speechText').textContent.includes('Saliverisha')")
    under = page.locator('#speechSense')
    assert under.is_visible() and 'sewers' in under.inner_text(), under.inner_text()
    length = page.evaluate("""async () => {const c=new OfflineAudioContext(1,1,48000);
        return +(await c.decodeAudioData(await (await fetch('audio-radio/radio-1.ogg')).arrayBuffer())).duration.toFixed(2)}""")
    page.wait_for_function('s=>started.some(v=>Math.abs(v-s)<.03)', arg=length)
    if a.shot:
        page.screenshot(path=a.shot, type='jpeg', quality=75)
    page.locator('#pauseBtn').tap()
    page.locator('#leaveBtn').tap()
    page.wait_for_function("document.body.dataset.screen==='home'")
    assert page.locator('#archiveCount').inner_text() == '1 / 13'
    page.locator('#homeArchive').tap()
    assert page.locator('.dossierCard:not(.missing)').count() == 1
    n = page.evaluate('started.length')
    page.locator('.dossierCard button').tap()
    page.wait_for_function('n=>started.length>n', arg=n)
    page.locator('#backBtn').tap()
    page.wait_for_function("document.body.dataset.screen==='home'")
    assert not errors and not remote, (errors, remote)
print('Archivio in partita: voce, doppio sottotitolo e pagina, ok')
