"""Guardaroba and Potenziamenti on phone and tablet: every tab label fits inside
its own button (no text spilling onto the next tab) and stays reachable."""
from pathlib import Path
import sys
from game_harness import visit

assets = Path(__file__).resolve().parents[1] / 'build_apk' / 'assets'
init = """if(!sessionStorage.getItem('wl')){sessionStorage.setItem('wl','1');localStorage.clear();
 localStorage.setItem('turno.lek',JSON.stringify({hero:'skanderbeg',balance:5000000}))}"""

MEASURE = """sel => [...document.querySelectorAll(sel)].map(b => {
  const r = b.getBoundingClientRect(), box = b.parentElement.getBoundingClientRect();
  return {text: b.textContent.trim(), left: r.left, right: r.right, width: r.width,
    overflow: b.scrollWidth - b.clientWidth, parentLeft: box.left, parentRight: box.right,
    scroller: b.parentElement.scrollWidth > b.parentElement.clientWidth + 1};
})"""


def check_tabs(page, selector, label):
    tabs = page.evaluate(MEASURE, selector)
    assert tabs, (label, 'nessuna scheda', selector)
    for t in tabs:
        assert t['overflow'] <= 1, (label, 'testo fuori dalla scheda', t)
        assert t['width'] >= 44, (label, 'scheda troppo stretta', t)
    for a, b in zip(tabs, tabs[1:]):
        assert a['right'] <= b['left'] + 0.5, (label, 'schede sovrapposte', a, b)
    # Tabs past the panel edge must be reachable by scrolling the strip.
    if any(t['right'] > t['parentRight'] + 0.5 for t in tabs):
        assert tabs[0]['scroller'], (label, 'schede tagliate senza scorrimento', tabs)
    return tabs


for device in ('phone', 'tablet'):
    with visit(assets, device, None, init_script=init) as (_, p, errors, remote):
        p.wait_for_function("document.body.dataset.screen==='home'&&!document.getElementById('interface').hasAttribute('inert')", timeout=120000)
        p.click('#homeWardrobe')
        p.wait_for_function("document.body.dataset.screen==='wardrobe'")
        for hero in ('edo', 'skanderbeg', 'samurai'):
            p.click(f'.heroTabs [data-hero="{hero}"]')
            p.wait_for_timeout(150)
            check_tabs(p, '.heroTabs .tabBtn', f'{device} {hero} eroi')
            tabs = check_tabs(p, '.slotTabs .tabBtn', f'{device} {hero} capi')
            # The last slot can be opened and shows its chips.
            p.locator('.slotTabs .tabBtn').last.scroll_into_view_if_needed()
            p.locator('.slotTabs .tabBtn').last.click()
            p.wait_for_function("document.querySelectorAll('#wardrobeChips .wardrobeChip').length>0")
        p.click('#wardrobeDone')
        p.wait_for_function("document.body.dataset.screen==='home'")
        p.click('#homeUpgrades')
        p.wait_for_function("document.body.dataset.screen==='upgrades'")
        check_tabs(p, '.heroTabs .tabBtn', f'{device} potenziamenti')
        assert not errors, errors
        assert not remote, remote
        print(device, 'OK', [t['text'] for t in tabs])
print('Wardrobe layout OK')
