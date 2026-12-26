"""Settings on the real game: save export and import, restored copy, crash log and benchmark overlay."""
import argparse, json
from pathlib import Path
from game_harness import visit

p = argparse.ArgumentParser(description=__doc__)
p.add_argument('assets', type=Path)
p.add_argument('--browser')
p.add_argument('--images', type=Path)
args = p.parse_args()

# Stand-in for SaveBridge.java. sessionStorage plays the internal file, which outlives a lost localStorage.
BRIDGE = """window.TurnoSave={
 store(t){sessionStorage.copy=t;return true},load(){return sessionStorage.copy||''},site(){return 2},
 version(){return '{"versionCode":30,"versionName":"2.1.0"}'},
 exportFile(name,text){(window.exportedFiles??=[]).push([name,text]);return true},
 importFile(){return true},openSite(){return true},checkUpdate(){return true}};"""
DATA = {'ultimo-turno.progress.1': json.dumps({'unlocked': 6, 'best': {'1': 900}, 'stars': {}, 'completed': False}), 'turno.lek': '3500000'}

for device in ('phone', 'tablet'):
    with visit(args.assets, device, args.browser, init_script=BRIDGE, full_menu=False) as (_, page, failures, remote):
        tap = lambda s: page.locator(s).tap()
        wait = lambda s: page.wait_for_function('s => ArcUI.screen===s', arg=s)
        text = lambda s: page.locator(s).text_content()
        def ready():
            page.wait_for_function('window.ArcGame?.getSnapshot && window.ArcUI?.screen==="home"')
        def fits():
            bad = page.evaluate("""() => [...document.querySelectorAll('#panelView button,#panelView label')]
                .filter(n=>n.offsetParent).map(n=>[n.id||n.textContent,n.getBoundingClientRect()])
                .filter(([,r])=>r.left<0||r.right>innerWidth+1||r.height<44).map(([id])=>id)""")
            assert not bad, (device, bad)
        def shot(name):
            if args.images:
                args.images.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=str(args.images / f'{device}-{name}.png'))
        ready()
        page.evaluate('d => {for(const k in d)localStorage.setItem(k,d[k])}', DATA)
        page.reload();ready()
        page.evaluate('UTSave.backup()')
        # The WebView loses its storage: the internal copy brings the game back.
        page.evaluate('localStorage.clear()')
        page.reload();ready()
        assert page.evaluate('UTSave.restored && ArcGame.getSnapshot().unlocked===6 && ArcEconomy.points===3500000')

        tap('#homeSettings');tap('#saveBtn');wait('save');fits();shot('salvataggio')
        tap('#saveExport')
        name, saved = page.evaluate('exportedFiles[0]')
        assert name.startswith('ultimo-turno-salvataggio-') and name.endswith('.json')
        page.evaluate('UTSave.exported(true)');assert text('#saveStatus') == 'File salvato.'
        tap('#saveUpdate');page.evaluate("""UTSave.version('{"versionCode":31,"versionName":"2.2.0"}')""")
        assert '2.2.0' in text('#saveStatus')
        page.evaluate("UTSave.version('')");assert 'non risponde' in text('#saveStatus')

        # A damaged file changes nothing; a good one asks first, then replaces and restarts.
        page.evaluate('ArcEconomy.setPoints(7)')
        tap('#saveImport');page.evaluate('t => UTSave.imported(t)', saved.replace('3500000', '9500000'))
        assert 'rovinato' in text('#saveStatus') and not page.locator('#saveReplace').is_visible()
        tap('#saveImport');page.evaluate('t => UTSave.imported(t)', saved)
        page.locator('#saveReplace').wait_for();shot('importazione')
        tap('#saveCancel');assert page.evaluate('ArcEconomy.points') == 7
        tap('#saveImport');page.evaluate('t => UTSave.imported(t)', saved)
        tap('#saveReplace');page.wait_for_function('window.ArcEconomy?.points===3500000');ready()

        # Crash log: an uncaught error is listed and exported.
        page.evaluate("()=>{setTimeout(()=>{throw new Error('prova registro')});Promise.reject(new Error('prova promessa'))}")
        page.wait_for_function('UTDiag.errors.length===2')
        failures[:] = [f for f in failures if 'prova ' not in f]
        tap('#homeSettings');tap('#diagBtn');wait('diagnostics');fits()
        assert 'prova registro' in text('#diagErrors') and 'prova promessa' in text('#diagErrors')
        tap('#diagOverlayToggle');tap('#diagBenchmark');shot('diagnostica')
        tap('#diagDone');wait('settings');tap('#backBtn');wait('home')
        assert not page.locator('#diagOverlay').is_visible()

        # The overlay lives during play only and counts every pass of the frame.
        tap('#homeTraining');wait('setup');tap('[data-world="empty"]');tap('#startBtn');wait('play')
        page.wait_for_function('UTDiag.drawn>2')
        assert page.locator('#diagOverlay').is_visible();shot('overlay')
        line = text('#diagOverlay')
        assert all(k in line for k in ('FPS', '1%', 'p95', 'draw', 'tri', 'scala', '/ 20:00')), line
        page.evaluate('(async()=>{const old=localStorage.getItem("turno.diag.alive");window.alive=old})()')
        assert 'training' in page.evaluate('alive')
        tap('#pauseBtn');wait('pause');assert not page.locator('#diagOverlay').is_visible()
        assert page.evaluate('localStorage.getItem("turno.diag.alive")') is None
        tap('#pauseSettings');tap('#saveBtn');assert not page.locator('#saveImport').count()
        tap('#backBtn');tap('#diagBtn');tap('#diagBenchmark')
        assert 'FPS medi' in text('#diagResult');shot('risultato')
        tap('#diagExport');report = json.loads(page.evaluate('exportedFiles.at(-1)[1]'))
        total = report['benchmark']['total']
        assert total['frames'] > 0 and total['drawCalls'] > 5 and total['triangles'] > 1000 and total['p95'] >= 1000 / total['fps'] * .5, total
        assert report['app']['versionName'] == '2.1.0' and len(report['errors']) == 2 and report['device']['screen'][0]
        tap('#diagClear');assert 'Nessun errore' in text('#diagErrors')
        tap('#diagOverlayToggle');assert not page.locator('#diagOverlay').count()
        # The three.js counters go back to one pass once nobody measures.
        tap('#diagDone');tap('#backBtn');wait('pause');tap('#resumeBtn');wait('play')
        page.wait_for_function('ArcGame.debug.renderer.info.autoReset')
        assert not failures and not remote, (failures, remote)
        print(device, line.replace('\n', ' | '))
