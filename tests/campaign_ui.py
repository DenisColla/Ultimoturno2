"""Check the real Arcade and Armeria panels offline, including comparisons and saved records."""
import argparse
from pathlib import Path
from game_harness import visit


def exercise(source, browser):
    init = """localStorage.setItem('turno.settings',JSON.stringify({quality:'low',qualityVersion:2}));
      localStorage.setItem('ultimo-turno.progress.1',JSON.stringify({unlocked:1,best:{10:56200}}));
      localStorage.setItem('ultimo-turno.coop.progress.1',JSON.stringify({unlocked:13,best:{10:35000}}));"""
    with visit(source, 'phone', browser, init_script=init) as (_, page, errors, remote):
        page.wait_for_function("document.body.dataset.screen==='home'&&!document.getElementById('boot-curtain')",
                               timeout=120000)
        tap = lambda selector: page.locator(selector).tap()
        tap('#homeArcade')
        tap('[data-world=parliament]')
        assert page.locator('#startBtn').is_disabled()
        assert 'Completa il livello 9' in page.locator('#startBtn').text_content()
        assert page.locator('[data-level="11"]').is_disabled()
        page.evaluate('ArcUI.setProgress(13)')
        pictures = set()
        for name, levels in [('house',range(1,4)), ('ship',range(4,7)), ('office',range(7,10)),
                             ('parliament',range(10,14))]:
            tap(f'[data-world="{name}"]')
            assert page.locator('[data-level]').count() == len(levels)
            for n in levels:
                tap(f'[data-level="{n}"]')
                assert page.locator('#startBtn').is_enabled()
                if page.evaluate('n=>UTCampaignStills.includes(n)', n):
                    img = page.locator('#stageView img')
                    img.evaluate('(n)=>n.decode()')
                    assert img.evaluate('(n)=>n.naturalWidth>=700')
                    pictures.add(img.get_attribute('src'))
                else:
                    pictures.add(page.locator('#stageView .stagePlan').evaluate('(n)=>n.outerHTML'))
                assert page.locator('.stageTargets strong').first.text_content() == str(
                    page.evaluate('n=>ArcCombat.levels[n-1]', n))
                if n == 10:
                    assert '56.200' in page.locator('.stageBest').text_content()
        assert len(pictures) == 13
        assert 'Idramo e Saliveriscia' in page.locator('.stageTargets').text_content()
        tap('#backBtn')
        assert page.locator('#stageView').count() == 0
        tap('#homeTraining')
        assert page.locator('#stageView').count() == 0
        tap('#backBtn')
        tap('#homeStore')
        assert '1.200.000 Lek' in page.locator('#shopReason-mp5').text_content()
        assert page.locator('[data-buy=mp5]').is_disabled()
        assert 'Pistola' in page.locator('.shopCompare').text_content()
        assert page.locator('[data-item=mp5] .loss').first.text_content() == '−12'
        assert page.locator('[data-item=mp5] .gain').last.text_content() == '+18'
        tap('[data-store-tab=ACCESSORI]')
        assert 'Solo nel livello in corso' in page.locator('#shopReason-hollow').text_content()
        assert page.locator('[data-buy=kevlar]').is_disabled()
        page.evaluate('ArcEconomy.setPoints(1199000)')
        tap('[data-store-tab=ARMI]')
        assert 'Mancano 1000 Lek' == page.locator('#shopReason-mp5').text_content().replace('.', '')
        for width, height in [(640, 360), (915, 412), (1280, 800)]:
            page.set_viewport_size(dict(width=width, height=height))
            assert page.locator('.shopList').evaluate('(n)=>n.scrollWidth===n.clientWidth&&n.clientHeight>88')
        page.evaluate('ArcEconomy.setPoints(1200000)')
        tap('[data-store-tab=ACCESSORI]')
        tap('[data-store-tab=ARMI]')
        assert page.locator('[data-buy=mp5]').is_enabled()
        tap('[data-buy=mp5]')
        assert page.locator('[data-buy=mp5]').is_disabled()
        assert page.locator('#shopReason-mp5').count() == 0
        assert page.evaluate('ArcEconomy.points===0 && ArcEconomy.owns("mp5")')
        assert not errors and not remote, (errors, remote)
        print('OK · 13 anteprime, record singolo, accessi, prezzi, confronti, acquisto e tre formati')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--browser')
    args = parser.parse_args()
    exercise(args.source, args.browser)
