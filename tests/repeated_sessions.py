"""Restart every training map and suspend the active game via the native lifecycle bridge."""
from argparse import ArgumentParser
from pathlib import Path
from game_harness import ARCHETYPE_MAPS, visit

parser = ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--browser')
args = parser.parse_args()
with visit(args.source, 'phone', args.browser) as (_, page, failures, remote):
    page.evaluate(ARCHETYPE_MAPS)
    footprint = {}
    maps = ['empty', 'house', 'ship', 'office']
    for batch in range(3):
        for kind in maps:
            page.locator('#homeTraining').tap()
            page.locator(f'[data-world="{kind}"]').tap()
            page.locator('#startBtn').tap()
            frames = page.evaluate('ArcGame.getSnapshot().frames')
            page.wait_for_function('n => ArcGame.getSnapshot().frames > n + 4', arg=frames)
            state = page.evaluate('ArcGame.getSnapshot()')
            assert state['world'] == kind and state['view'] == 'playing', state
            resources = state['resources']
            archetypes = page.evaluate('archetypeMaps.size')
            assert archetypes <= 8*5, archetypes
            resources['textures'] -= archetypes
            # Include all warm cached templates, shaders and skies in the baseline.
            if batch == 1: footprint[kind] = resources
            if batch == 2:
                for resource in ['geometries', 'textures']:
                    assert resources[resource] <= footprint[kind][resource]+2, (kind, resource, footprint[kind], resources)
            if batch == 0:
                page.evaluate('ArcGame.background(); ArcGame.foreground()')
                assert page.evaluate('ArcGame.getSnapshot().view') == 'paused'
                page.locator('#resumeBtn').tap()
                assert page.evaluate('!ArcUI.input.fire && ArcUI.input.x===0 && ArcUI.input.y===0')
            page.locator('#pauseBtn').tap()
            page.locator('#leaveBtn').tap()
            page.wait_for_function("document.body.dataset.screen === 'home'")
        print('Completed training tour', batch+1, flush=True)
    assert not failures and not remote, (failures, remote)
    print('GPU objects after warm-up', footprint, flush=True)
