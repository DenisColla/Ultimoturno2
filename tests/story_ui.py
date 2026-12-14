"""Drive the Android web assets offline in a touch viewport, with real WebGL and Web Audio."""
from pathlib import Path
import argparse

from game_harness import visit


def exercise(source, browser):
    init = """
      localStorage.setItem('turno.settings',JSON.stringify({quality:'low',qualityVersion:2}));
      localStorage.setItem('ultimo-turno.progress.1',JSON.stringify({unlocked:13}));
      localStorage.setItem('turno.hero','salo');
      localStorage.setItem('turno.access.1',JSON.stringify({captions:'all'}));
    """
    with visit(source, 'phone', browser, init_script=init) as (_, page, errors, remote):
        page.set_default_timeout(120000)
        warnings = []
        page.on('console', lambda m: warnings.append(m.text) if m.type == 'warning' and
                m.text.startswith(('Scena interrotta', 'Introduzione non disponibile',
                                   'Chiusura della scena', 'Dialoghi non disponibili')) else None)

        def wait_screen(name):
            page.wait_for_function('s=>document.body.dataset.screen===s', arg=name)

        def tap(selector):
            page.locator(selector).tap()

        def leave(level, hero='salo'):
            wait_screen('play')
            snap = page.evaluate('ArcGame.getSnapshot()')
            assert snap['view'] == 'playing' and snap['level'] == level, snap['view']
            assert snap['hero'] == hero
            assert page.locator('#storyScreen').is_hidden()
            assert not page.evaluate('document.body.hasAttribute("data-story")')
            tap('#pauseBtn')
            tap('#leaveBtn')
            wait_screen('home')

        page.wait_for_function("document.body.dataset.screen==='home'&&!document.getElementById('boot-curtain')")
        page.evaluate("""() => {
            window.speakers=[];
            const name=document.getElementById('storyName');
            new MutationObserver(()=>{
                if(name.textContent) speakers.push(name.textContent);
            }).observe(name,{childList:true});
        }""")
        assert page.evaluate('UTAccess.captions') == 'all'
        for world, level in [('house', 1), ('ship', 4), ('office', 7), ('parliament', 10)]:
            page.evaluate("speakers.length=0")
            tap('#homeArcade')
            tap(f'[data-world="{world}"]')
            tap('#startBtn')
            page.wait_for_function("w=>document.body.dataset.story===w||document.body.dataset.screen==='play'",
                                   arg=world)
            assert page.evaluate('document.body.dataset.story') == world, (errors, warnings)
            assert page.locator('#storySkip').is_visible()
            assert page.locator('#storyLeave').is_hidden()
            assert page.locator('#levelLoading').is_hidden()
            print(world, 'prologue visible', flush=True)
            if world == 'house':
                page.wait_for_function('ArcGame.getSnapshot().storyTime>0.3')
                paused = page.evaluate('()=>{ArcGame.background();return ArcGame.getSnapshot().storyTime}')
                page.wait_for_timeout(480)
                assert page.evaluate('ArcGame.getSnapshot().storyTime') == paused
                page.evaluate('ArcGame.foreground()')
                wait_screen('play')
                names=page.evaluate('speakers')
                assert 'Edo Ramo' in names and 'Idramo' in names, (names, warnings, errors)
                assert names[-1] == 'Edo Ramo', names
            elif world == 'ship':
                page.wait_for_function("speakers.length>0")
                names=page.evaluate('speakers')
                assert names[0] == 'Salo Beriso', names
                assert page.evaluate('ArcGame.back()')
            else:
                tap('#storySkip')
            leave(level)
            print(world, 'play and exit OK', flush=True)

        tap('#homeArcade')
        tap('[data-world="house"]')
        tap('[data-level="2"]')
        tap('#startBtn')
        page.wait_for_function("document.body.dataset.story||document.body.dataset.screen==='play'")
        assert not page.evaluate('document.body.dataset.story')
        leave(2)
        tap('#homeTraining')
        tap('[data-world="house"]')
        tap('#startBtn')
        page.wait_for_function("document.body.dataset.story||document.body.dataset.screen==='play'")
        assert not page.evaluate('document.body.dataset.story')
        leave(1)
        assert not errors and not remote and not warnings, (errors, remote, warnings)
        print('Four chapters, audio clock, captions, background, skip, non-entry stage and training OK')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', nargs='?', default=Path(__file__).resolve().parents[1] / 'build_apk/assets')
    parser.add_argument('--browser')
    args = parser.parse_args()
    exercise(args.source, args.browser)
