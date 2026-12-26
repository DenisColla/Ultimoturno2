"""Pulsante delle abilità, indizio personale e sottotitoli dei boss su un telefono simulato."""
import argparse
from pathlib import Path
from game_harness import visit

parser = argparse.ArgumentParser()
parser.add_argument('assets', type=Path)
parser.add_argument('--browser', type=Path)
args = parser.parse_args()
clock = (Path(__file__).parent / 'replay_clock.js').read_text(encoding='utf-8')
SAVE = """localStorage.setItem('ultimo-turno.progress.1',JSON.stringify({unlocked:13,best:{},completed:false}));
localStorage.setItem('turno.heroes',JSON.stringify(['edo','salo','aaron']));localStorage.setItem('turno.hero','%s');
localStorage.setItem('turno.access.1',JSON.stringify({captions:'off'}));"""
LABEL = {'edo': 'URLO', 'salo': 'BUSTA', 'aaron': 'SCATTO'}
for hero, label in LABEL.items():
    with visit(args.assets, 'phone', args.browser, init_script=clock + SAVE % hero) as (_, page, errors, _remote):
        page.wait_for_function("document.body.dataset.screen==='home'&&!document.getElementById('boot-curtain')", timeout=60000)
        page.locator('#homeArcade').tap()
        page.wait_for_timeout(300)
        page.evaluate("[...document.querySelectorAll('button')].find(b=>b.offsetWidth&&b.textContent.trim()==='Casa').click()")
        page.wait_for_function("[...document.querySelectorAll('button')].some(b=>b.offsetWidth&&b.textContent.trim().endsWith('Liv. 2'))")
        page.evaluate("[...document.querySelectorAll('button')].find(b=>b.offsetWidth&&b.textContent.trim().endsWith('Liv. 2')).click()")
        page.locator('#startBtn').tap()
        for _ in range(150):
            screen, story = page.evaluate("[document.body.dataset.screen,document.body.dataset.story||'']")
            if story:
                page.evaluate("[...document.querySelectorAll('button')].find(b=>/salta/i.test(b.textContent))?.click()")
            elif screen == 'play':
                break
            page.wait_for_timeout(250)
        assert page.evaluate("ArcGame.debug.player.hero") == hero
        page.evaluate("ArcGame.debug.player.invulnerable=true;replayGame(a=>{for(let i=0;i<20;i++)a(1/60)})")
        page.wait_for_function("t=>document.getElementById('furyLabel').textContent===t", arg=label)
        button = page.locator('#furyBtn')
        box = button.bounding_box()
        assert box and box['width'] >= 40 and box['x'] >= 0, box
        # Nessun altro comando visibile sotto il pulsante.
        assert page.evaluate("""([x,y])=>document.elementFromPoint(x,y).closest('button')?.id""",
                             [box['x'] + box['width'] / 2, box['y'] + box['height'] / 2]) == 'furyBtn'
        button.tap()
        page.evaluate("replayGame(a=>{for(let i=0;i<30;i++)a(1/60)})")
        state = page.evaluate("(()=>{const s=ArcGame.debug.combat.state();return [s.ability,s.furyGauge,s.furyLeft]})()")
        assert state[0] == list(LABEL).index(hero) + 1 and state[1] < .15, state
        page.wait_for_function("t=>document.getElementById('furyLabel').textContent!==t", arg=label)
        # L'indizio: ci si cammina sopra e il testo resta nel fumetto e nel salvataggio.
        page.evaluate("""()=>{const d=ArcGame.debug,P=d.player,c=UTStories.place(d.world,P.hero,2);
          replayGame(a=>{for(let i=0;i<4;i++){Object.assign(P,{x:c.x,y:c.y,z:c.z,hp:100});a(1/60)}})}""")
        assert page.evaluate("JSON.parse(localStorage.getItem('turno.indizi'))") == {hero: [2]}
        page.wait_for_function("h=>document.getElementById('speechText').textContent===UTStories.TALES[h].lines[1]", arg=hero)
        assert not errors, errors
    print('OK', hero)
