"""Home menu on phones and tablets, with and without the co-op entry: the whole
menu block stays inside the screen (title, settings and every destination are
visible, or reachable by scrolling the menu itself, never cut off above the top)."""
from pathlib import Path
import sys
from game_harness import visit, DEVICES

assets = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / 'build_apk' / 'assets'
SIZES = [(915, 412), (844, 390), (800, 360), (740, 360), (640, 360), (1280, 800), (1024, 600), (412, 915)]
BRIDGE = """window.TurnoLAN={relayUrl:()=>'wss://relay.example/room',host:()=>false,join:()=>false,send:()=>false,
 poll:()=>'',close(){},invite:()=>false,waveReady(){}};"""

MEASURE = """() => {
  const wrap = document.querySelector('#homeView .homeWrap'), W = innerWidth, H = innerHeight;
  const box = n => { const r = n.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  const items = [...wrap.querySelectorAll('.wordmark, #homeSettings, .menuAction')].filter(n => !n.hidden && n.getClientRects().length)
    .map(n => ({id: n.id || n.className, box: box(n)}));
  return {W, H, wrap: box(wrap), scroll: wrap.scrollHeight - wrap.clientHeight, overflowY: getComputedStyle(wrap).overflowY, items};
}"""


def check(page, label):
    m = page.evaluate(MEASURE)
    l, t, r, b = m['wrap']
    scrollable = m['scroll'] > 0 and m['overflowY'] in ('auto', 'scroll')
    assert t >= -1 and b <= m['H'] + 1 and l >= -1 and r <= m['W'] + 1, (label, 'menu fuori dallo schermo', m)
    for it in m['items']:
        x1, y1, x2, y2 = it['box']
        inside = y1 >= t - 1 and y2 <= b + 1
        inside = inside or (it['id'] == 'homeSettings' and y1 >= t - 4)
        assert inside or scrollable, (label, 'voce tagliata e non raggiungibile', it, m)
        assert x1 >= -1 and x2 <= m['W'] + 1, (label, 'voce fuori in larghezza', it, m)
    # The last destination can always be brought into view and tapped.
    page.locator('#homeArchive').scroll_into_view_if_needed()
    y = page.evaluate("() => { const r = document.getElementById('homeArchive').getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; }")
    assert y[0] >= -1 and y[1] <= y[2] + 1, (label, 'Archivio non raggiungibile', y)
    page.evaluate("() => { document.querySelector('#homeView .homeWrap').scrollTop = 0; }")
    return m


results = []
for size in SIZES:
    DEVICES['probe'] = size
    for coop in (False, True):
        init = """if(!sessionStorage.getItem('hf')){sessionStorage.setItem('hf','1');localStorage.clear()}""" + (BRIDGE if coop else '')
        with visit(assets, 'probe', None, init_script=init) as (_, p, errors, remote):
            p.wait_for_function("document.body.dataset.screen==='home'&&!document.getElementById('interface').hasAttribute('inert')", timeout=120000)
            p.wait_for_timeout(300)
            label = f'{size[0]}x{size[1]} co-op={coop}'
            m = check(p, label)
            # Prima partita: le voci principali e la lingua stanno tutte nello schermo o si raggiungono scorrendo.
            p.evaluate("localStorage.removeItem('turno.menu');ArcUI.openMenu()")
            assert p.locator('#homeStore').is_hidden() and p.locator('#homeMore').is_visible(), label
            for item in ('#homeMore', '#homeLang-it', '#homeLang-en'):
                p.locator(item).scroll_into_view_if_needed()
                r = p.locator(item).bounding_box()
                assert r['height'] >= 43.8 and r['y'] >= -1 and r['y'] + r['height'] <= size[1] + 1, (label, item, r)
                assert r['x'] >= -1 and r['x'] + r['width'] <= size[0] + 1, (label, item, r)
            assert not errors, errors
            results.append(f"{label}: menu {m['wrap'][1]}..{m['wrap'][3]} scorrimento {m['scroll']}")
print('\n'.join(results))
print('Home fit OK')
