"""Reproduce the 'zombie touches but does no damage' report through the game menus."""
import argparse
from pathlib import Path
from game_harness import visit


def check(source, mode, browser):
    replay = Path(__file__).with_name('replay_clock.js').read_text()
    with visit(source, 'phone', browser, init_script=replay) as (_, page, errors, remote):
        if mode == 'training':
            for button in ['#homeTraining', '[data-world="empty"]', '#startBtn', '#pauseBtn', '#addEnemies']:
                page.locator(button).tap()
        else:
            page.locator('#homeArcade').tap()
            page.locator('#startBtn').tap()
            page.locator('#storySkip').tap()
            page.wait_for_function("ArcGame.getSnapshot().view==='playing'")
        encounter = page.evaluate("""
          () => replayGame(advance => {
            const read = ArcGame.getSnapshot;
            const health = [read().combat.hp];
            const meter = document.querySelector('#healthMeter[role=progressbar]');
            const visibleBar = new Set();
            let seconds = 0, nearest = Infinity, mostAlive = 0;
            while (read().view === 'playing' && seconds < 90) {
              advance(1/30);
              seconds += 1/30;
              const s = read();
              if (meter && s.view === 'playing') visibleBar.add(Number(meter.getAttribute('aria-valuenow')));
              if (s.combat.hp !== health[health.length - 1]) health.push(s.combat.hp);
              for (const e of s.enemies) {
                nearest = Math.min(nearest, Math.hypot(e.x-s.player.x, e.y-s.player.y, e.z-s.player.z));
              }
              mostAlive = Math.max(mostAlive, s.enemies.length);
            }
            return {health, visibleBar: [...visibleBar], seconds, nearest, mostAlive, end: read().view};
          })
        """)
        print(mode, encounter, flush=True)
        assert encounter['mostAlive'] >= 1 and encounter['nearest'] < 1.6, encounter
        assert encounter['health'] == list(range(100, -1, -10)), encounter
        assert set(range(0, 101, 10)) == set(encounter['visibleBar']), encounter
        assert encounter['end'] == 'result'
        page.locator('#retryBtn').tap()
        page.wait_for_function("ArcGame.getSnapshot().view==='playing'||document.body.dataset.story")
        state = page.evaluate('ArcGame.getSnapshot()')
        assert state['view'] == 'playing' and state['combat']['hp'] == 100
        assert not errors and not remote, (errors, remote)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--browser')
    parser.add_argument('--modes', nargs='+', choices=['training', 'arcade'], default=['training','arcade'])
    args = parser.parse_args()
    for mode in args.modes:
        check(args.source, mode, args.browser)
