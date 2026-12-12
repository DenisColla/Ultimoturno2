const assert = require('node:assert/strict');
global.THREE = require('../build_apk/assets/three.js');
require('../build_apk/assets/worlds.js');

for (const kind of ['house', 'ship', 'office']) {
  const world = ArcWorld.create(kind, new THREE.Scene());
  for (const {start, end} of world.stairs) {
    const length = end.x - start.x, slope = (end.y - start.y) / length;
    const lens = .12, z = start.z;
    function cast(a, b) {
      const normal = {}, t = world.cameraCast(a, b, lens, normal);
      return {t, normal};
    }
    // Sample at both edges of risers as well as over their centers.
    for (const f of [.17, .321, .49, .50, .51, .77, .87]) {
      const x = start.x + length * f, y = start.y + (end.y - start.y) * f;
      const above = {x, y: y + 1, z}, below = {x, y: y - 1, z};
      const down = cast(above, below), up = cast(below, above);
      assert(down.t > .29 && down.t < .39, kind + ' top ' + down.t);
      assert(up.t > .28 && up.t < .39, kind + ' underside ' + up.t);
      assert(Math.abs(down.normal.x / down.normal.y + slope) < 1e-6);
      assert(down.normal.y > .7 && up.normal.y < -.7);
      // Move the eye onto the measured contact, then out by the reported normal.
      const contactY = above.y - 2 * down.t;
      const inside = {x, y: contactY - .02, z};
      const overlap = cast(inside, inside);
      assert.equal(overlap.t, 0);
      const cleared = {x:x+overlap.normal.x*(overlap.normal.depth+.001),
        y:inside.y+overlap.normal.y*(overlap.normal.depth+.001), z};
      assert.equal(cast(cleared, cleared).t, 1);
      // Side of the visible width is solid at tread elevation, but open below
      // and above. All probes approach from outside the building.
      const cross = h => cast({x, y:y+h, z:z-3}, {x, y:y+h, z:z-1});
      const side = cross(0);
      assert(Math.abs(side.t - .44) < .001 && side.normal.z === -1);
      assert.equal(cross(.60).t, 1);
      assert.equal(cross(-.60).t, 1);
    }
    const pivot = {x:start.x-.24, y:start.y+1.31, z};
    const orbit = cast(pivot, {x:start.x+1.55/slope, y:pivot.y, z});
    assert(orbit.t > .3 && orbit.t < .9 && orbit.normal.y > .7, kind + ' landing orbit');
    const clear = f => ({x:start.x+length*f, y:start.y+length*slope*f+.62, z});
    assert.equal(cast(clear(.18), clear(.82)).t, 1, kind + ' along upper surface');
  }
  console.log(kind, world.stairs.length, 'ramp(s) passed');
  world.dispose();
}
