"""Walk the menus and the HUD in Albanian and English: no Italian left, nothing cut, first menu short."""
from pathlib import Path
import argparse, os, re
from game_harness import visit

# Proper names, codes and marks that are the same in every language.
SAME = """ultimo turno|ultimo|turno|training|online|wi-fi|home|boss|hero|arcade|lek|co-op|raki|rakia|fps|radio|italiano|shqip|english|zombie|menu|no|edo ramo|edo|salo beriso|salo|aaron velai|aaron|skanderbeg|samurai|remington m870|colt python .44|fn scar-h|barrett m82 .50|m249 saw|stampa|record|radio|mini uzi|minigun"""

LEFT = """()=>{
 const out=new Set(),it=document.createTreeWalker(document.body,4);
 for(let n=it.nextNode();n;n=it.nextNode()){
  const e=n.parentElement;if(!e||e.closest('script,style,[data-raw],[hidden],[lang=sq]')||!e.getClientRects().length)continue;
  const s=n.data.trim();if(/[A-Za-zÀ-ÿ]{3}/.test(s)&&UTLang.t(s)===s&&!UTLang.shown(n))out.add(s);
 }
 return [...out]
}"""
CUT = """()=>[...document.querySelectorAll('button,strong,h1,h2')].filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+2&&
 getComputedStyle(e).overflowX!=='visible'&&!e.closest('[data-raw]')).map(e=>(e.id||e.tagName)+': '+e.textContent.trim().slice(0,60))"""


def exercise(source, browser, lang, shots):
    init = "localStorage.getItem('turno.settings')||localStorage.setItem('turno.settings',JSON.stringify({quality:'low',qualityVersion:2}));"
    left, cut = {}, {}
    with visit(source, 'phone', browser, init_script=init, full_menu=False) as (_, page, errors, remote):
        page.set_default_timeout(100000)
        tap = lambda s: page.locator(s).first.tap()
        wait = lambda s: page.wait_for_function('s=>document.body.dataset.screen===s', arg=s)

        def look(name):
            page.wait_for_timeout(150)
            for s in page.evaluate(LEFT):
                left.setdefault(s, name)
            for s in page.evaluate(CUT):
                cut.setdefault(s, name)
            if shots:
                page.screenshot(path=f'{shots}/{lang}-{name}.jpg', type='jpeg', quality=70)

        page.wait_for_function("document.body.dataset.screen==='home'&&!document.getElementById('boot-curtain')")
        # Prima partita: poche voci, il resto dietro «Altro».
        shown = "()=>[...document.querySelectorAll('#homeLinks button')].filter(b=>b.getClientRects().length).map(b=>b.id)"
        first = page.evaluate(shown)
        assert first[0] == 'homeContinue' and 'homeMore' in first and len(first) <= 6, first
        assert page.locator('#homeOpenWorld').is_hidden()
        tap(f'#homeLang-{lang}')
        page.wait_for_function('c=>UTLang.lang===c&&UTLang.ready&&document.documentElement.lang===c', arg=lang)
        look('first')
        tap('#homeMore')
        assert page.locator('#homeOpenWorld').is_visible() and page.locator('#homeMore').is_hidden()
        look('home')
        page.evaluate("localStorage.setItem('turno.archivio',JSON.stringify([1,3,5,8,13]))")
        for button, screen in [('#homeArchive', 'archive'), ('#homeHeroes', 'heroes'), ('#homeUpgrades', 'upgrades'),
                               ('#homeWardrobe', 'wardrobe'), ('#homeStore', 'store'), ('#homeOpenWorld', 'openSetup'),
                               ('#homeArcade', 'setup'), ('#homeSettings', 'settings')]:
            tap(button)
            wait(screen)
            if screen == 'settings':
                page.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)")
                assert page.locator(f'#langChoices-{lang}').get_attribute('aria-pressed') == 'true'
            look(screen)
            tap('#backBtn')
            wait('home')
        tap('#homeTraining')
        wait('setup')
        look('training')
        tap('#startBtn')
        wait('play')
        # Un suggerimento appare senza fermare la partita e resta in lingua.
        page.keyboard.down('KeyW')
        page.wait_for_function("!document.getElementById('coach').hidden")
        page.keyboard.up('KeyW')
        look('play')
        tap('#pauseBtn')
        wait('pause')
        look('pause')
        tap('#leaveBtn')
        wait('home')
        # Il primo livello, con obiettivo, ondata e nota secondaria.
        tap('#homeContinue')
        page.wait_for_function("document.body.dataset.screen==='play'||document.body.dataset.story")
        if page.evaluate('document.body.dataset.story'):
            page.evaluate('ArcGame.back()')
        wait('play')
        page.wait_for_function("!document.getElementById('sideNote').hidden")
        look('level')
        tap('#pauseBtn')
        wait('pause')
        look('levelPause')
        tap('#leaveBtn')
        wait('home')
        # Il ritorno all'italiano ripristina ogni testo.
        page.evaluate("UTLang.set('it')")
        assert page.locator('#homeArchive span').inner_text().lower() == 'archivio'
        assert not errors and not remote, (errors, remote)
    same = SAME.split('|')
    left = {s: w for s, w in left.items() if s.lower() not in same and not re.fullmatch(r'[\d. ]+Lek', s)}
    return left, cut


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('source', nargs='?', default=str(Path(__file__).resolve().parents[1] / 'build_apk/assets'))
    p.add_argument('--browser', default=os.getenv('CHROME'))
    p.add_argument('--lang', choices=['sq', 'en'])
    p.add_argument('--shots')
    a = p.parse_args()
    bad = 0
    for code in [a.lang] if a.lang else ['sq', 'en']:
        left, cut = exercise(a.source, a.browser, code, a.shots)
        for s, where in left.items():
            print(code, where, 'non tradotto:', repr(s))
        for s, where in cut.items():
            print(code, where, 'tagliato:', s)
        bad += len(left) + len(cut)
    assert not bad, f'{bad} testi da sistemare'
    print('Lingue: menu, impostazioni e partita in albanese e inglese, ok')
