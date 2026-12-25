"""Verify the touch preferences and the playing HUD on real game assets."""
import argparse
from pathlib import Path
from game_harness import visit


def check(page, left):
    page.wait_for_function("() => (document.getElementById('joy').getBoundingClientRect().x > document.getElementById('fire').getBoundingClientRect().x) === " + str(left).lower())
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))")
    boxes = page.evaluate("""() => {
      const result = {};
      for (const id of ['joy','rollBtn','fire','armsBtn','reloadBtn','adrenalineBtn','vitals','pauseBtn','storeBtn','staminaTrack']){
        const node = document.getElementById(id);
        const box = node.getBoundingClientRect();
        if (box.width && box.height) result[id] = [box.left,box.top,box.right,box.bottom];
      }
      return result;
    }""")
    assert set(('joy', 'rollBtn', 'fire', 'vitals', 'staminaTrack')) <= boxes.keys()
    for name, (x, y, right, bottom) in boxes.items():
        assert x >= 0 and y >= 0 and right <= page.viewport_size['width'] and bottom <= page.viewport_size['height'], boxes
        if name.endswith('Btn'):
            assert min(right-x, bottom-y) >= 43.9, boxes
        for other, (u, v, r, b) in boxes.items():
            if name == other or {name, other} == {'joy', 'staminaTrack'}:
                continue
            assert x >= r or u >= right or y >= b or v >= bottom, (name, other, boxes)
    return boxes


def exercise(source, browser):
    with visit(source, 'phone', browser, init_script="""
      if (!localStorage.getItem('turno.settings'))
        localStorage.setItem('turno.settings',JSON.stringify({quality:'low',qualityVersion:2}));
    """) as (_, page, errors, remote):
        def wait(screen):
            page.wait_for_function("document.body.dataset.screen==='" + screen + "' && !document.getElementById('boot-curtain')", timeout=120000)

        def tap(name):
            page.locator('#' + name).tap()

        def editor():
            tap('pauseBtn')
            wait('pause')
            tap('pauseSettings')
            tap('editTouch')
            wait('touchLayout')

        wait('home')
        tap('homeSettings')
        tap('editTouch')
        wait('touchLayout')
        tap('touchLarge')
        tap('touchMirror')
        for key in ['moveX', 'moveY', 'actX', 'actY']:
            page.locator('#touch' + key).fill('3')
        page.reload()
        wait('home')
        tap('homeSettings')
        tap('editTouch')
        assert page.locator('#touchLarge').get_attribute('aria-pressed') == 'true'
        assert page.locator('#touchMirror').get_attribute('aria-pressed') == 'true'
        assert page.locator('#touchmoveX').input_value() == '3'
        tap('tryTouch')
        wait('play')
        before = check(page, True)
        for large in [True, False]:
            if not large:
                editor()
                tap('touchReset')
                assert page.locator('#touchStandard').get_attribute('aria-pressed') == 'true'
                assert page.locator('#touchmoveX').input_value() == '0'
                tap('tryTouch')
                wait('play')
            for left in [large, not large]:
                if left != large:
                    editor()
                    tap('touchMirror')
                    tap('tryTouch')
                    wait('play')
                for width, height in [(568, 320), (915, 412), (1160, 480), (1280, 800)]:
                    page.set_viewport_size(dict(width=width, height=height))
                    result = check(page, left)
                    if width == 915 and not large:
                        assert result['fire'][2]-result['fire'][0] < before['fire'][2]-before['fire'][0]
                page.set_viewport_size(dict(width=915, height=412))
        assert not errors and not remote, (errors, remote)
        print('Training · due dimensioni, entrambe le mani, quattro schermi, salvataggio e ripristino OK')


def samurai(source, browser):
    """The sword buttons ring the stick: nothing over the hero, nothing overlapping."""
    with visit(source, 'phone', browser, init_script="""
      localStorage.setItem('turno.settings',JSON.stringify({quality:'low',qualityVersion:2}));
      localStorage.setItem('turno.lek',JSON.stringify({hero:'skanderbeg',samurai:true,balance:300000000}));
      localStorage.setItem('turno.hero','samurai');
    """) as (_, page, errors, remote):
        page.wait_for_function("document.body.dataset.screen==='home'&&!document.getElementById('boot-curtain')", timeout=90000)
        page.evaluate("()=>{for(let i=0;i<3;i++)UTUpgrades.buyTier('samurai')}")
        for target in ('#homeTraining', '[data-world="empty"]', '#startBtn'):
            page.locator(target).tap()
        page.wait_for_function("ArcGame.debug.combat&&document.body.dataset.screen==='play'", timeout=90000)
        for width, height in [(568, 320), (780, 360), (915, 412), (1280, 800)]:
            page.set_viewport_size(dict(width=width, height=height))
            page.wait_for_timeout(350)
            spots = page.evaluate("""() => {
              const out = {};
              for (const node of document.querySelectorAll('#joy,#fire,#hud button')) {
                const box = node.getBoundingClientRect();
                if (box.width && box.height && getComputedStyle(node).visibility !== 'hidden')
                  out[node.id || node.className] = [box.left+box.width/2, box.top+box.height/2, Math.min(box.width,box.height)/2];
              }
              return out;
            }""")
            ring = [name for name in spots if name not in ('joy', 'fire', 'pauseBtn')]
            assert len(ring) >= 2, spots
            for name in ring:
                x, y, radius = spots[name]
                assert radius >= 21.9 and radius <= x <= width-radius and radius <= y <= height-radius, (name, width, spots)
                assert x+radius < width*.36 or x-radius > width*.64, (name, 'over the hero', width, spots)
                for other, (u, v, r) in spots.items():
                    assert other == name or ((x-u)**2+(y-v)**2)**.5 >= radius+r-1, (name, other, width, spots)
        assert not errors and not remote, (errors, remote)
        print('Samurai · pulsanti attorno al joystick, eroe libero, quattro schermi OK', ring)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('assets', type=Path, default=Path('build_apk/assets'), nargs='?')
    parser.add_argument('--browser')
    options = parser.parse_args()
    exercise(options.assets, options.browser)
    samurai(options.assets, options.browser)
