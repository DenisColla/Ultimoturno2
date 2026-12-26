"""Fire at animated heads through the live Training controls, then check session cleanup."""
import argparse
from pathlib import Path

from game_harness import ARCHETYPE_MAPS, visit


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--browser')
parser.add_argument('--baseline', action='store_true', help='Record the behaviour of an earlier APK')
args = parser.parse_args()
clock = Path(__file__).with_name('replay_clock.js').read_text()

observe = """() => {
  const createActor = ArcActors.create, createCombat = ArcCombat.create;
  window.replayEnemies = [];
  window.replayHits = [];
  ArcActors.create = function(...args) {
    const model = createActor.apply(this, args);
    if (args[1]) replayEnemies.push(model);
    return model;
  };
  ArcCombat.create = function(options) {
    replayEnemies.length = 0;
    replayHits.length = 0;
    // Repeat the same shooting layout with authored spawn points. The real director
    // still checks routes, emits the NPCs and moves them towards the player.
    const facingSpawns = options.world.spawns.filter(p => p.z > 15);
    const world = {...options.world, spawns: facingSpawns};
    return createCombat.call(this, {
      ...options, world,
      effect(kind, data) {
        if (kind === 'bodyImpact' && data.victim === 'zombie') {
          replayHits.push({zone: data.zone, killed: data.killed, parts: data.detachedParts || []});
        }
        options.effect(kind, data);
      }
    });
  };
}"""

play = """() => replayGame(advance => {
  const snapshot = ArcGame.getSnapshot, input = ArcUI.input;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  for (let frame = 0; frame < 2000; frame++) {
    const state = snapshot(), camera = state.camera, player = state.player;
    if (state.view !== 'playing' || state.combat.kills === 3) break;
    const heads = [];
    for (const actor of replayEnemies) {
      if (!actor.root.parent || !actor.root.visible) continue;
      const root = actor.root.position;
      if (!state.enemies.some(e => Math.hypot(e.x-root.x, e.z-root.z) < .28)) continue;
      const head = actor.contactBody().find(p => p.zone === 'head');
      if (!head) continue;
      const aim = head.a.clone().lerp(head.b, .52);
      if (aim.y > player.y + 1.1) heads.push(aim);
    }
    heads.sort((a,b) => a.distanceToSquared(camera) - b.distanceToSquared(camera));
    const aim = heads[0];
    input.fire = false;
    input.y = 0;
    if (aim) {
      if (Math.hypot(aim.x-player.x, aim.z-player.z) < 6) input.y = -.72;
      const dx = aim.x-camera.x, dz = aim.z-camera.z;
      const yawError = wrap(Math.atan2(dx, dz) - state.yaw);
      const pitchError = Math.atan2(aim.y-camera.y, Math.hypot(dx,dz)) - state.pitch;
      input.lookX = THREE.MathUtils.clamp(-yawError/.0042, -40, 40);
      input.lookY = THREE.MathUtils.clamp(-pitchError/.0037, -28, 28);
      input.fire = Math.abs(yawError) < .035 && Math.abs(pitchError) < .035;
    }
    advance(1/45);
  }
  return {state: snapshot().combat, hits: replayHits.slice()};
})"""

with visit(args.source, 'phone', args.browser, init_script=clock) as (_, page, errors, remote):
    page.evaluate(ARCHETYPE_MAPS)
    page.evaluate(observe)
    footprint = []
    for round_number in range(1, 5):
        for button in ('#homeTraining', '[data-world="empty"]', '#startBtn', '#pauseBtn', '#addEnemies'):
            page.locator(button).tap()
        result = page.evaluate(play)
        assert result['state']['kills'] == 3, result
        killed_heads = [hit for hit in result['hits'] if hit['zone'] == 'head' and hit['killed']]
        if not args.baseline:
            assert len(killed_heads) == 3 and all('head' in hit['parts'] for hit in killed_heads), result
        for button in ('#pauseBtn', '#leaveBtn'):
            page.locator(button).tap()
        frames = page.evaluate('ArcGame.getSnapshot().frames')
        page.wait_for_function('t => ArcGame.getSnapshot().frames > t+4', arg=frames)
        gpu = page.evaluate('ArcGame.getSnapshot().resources')
        gpu['textures'] -= page.evaluate('archetypeMaps.size')
        footprint.append(gpu)
        print(f'Round {round_number}: {len(killed_heads)} head hits, '
              f'{sum(len(h["parts"]) for h in killed_heads)} parts, '
              f'{gpu["geometries"]} menu geometries, {gpu["textures"]} textures', flush=True)
    for key in ('geometries', 'textures'):
        assert footprint[-1][key] <= footprint[1][key] + 2, footprint
    assert not errors and not remote, (errors, remote)
