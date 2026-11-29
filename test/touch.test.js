// Phone controls in the dungeon: the joystick turns into the same four keys as WASD,
// and attacks aim themselves at the nearest monster.
const test = require('node:test');
const assert = require('node:assert');
const { stickToKeys, touchAim } = require('../client/js/ui/touch');

test('a resting thumb near the middle of the stick does not move you', () => {
  assert.deepStrictEqual(stickToKeys(0.1, -0.2), { up: false, down: false, left: false, right: false });
});

test('pushing the stick moves you in 8 directions, like holding keys', () => {
  assert.deepStrictEqual(stickToKeys(1, 0), { up: false, down: false, left: false, right: true });
  assert.deepStrictEqual(stickToKeys(0, -1), { up: true, down: false, left: false, right: false });
  assert.deepStrictEqual(stickToKeys(-0.7, 0.7), { up: false, down: true, left: true, right: false });
  assert.deepStrictEqual(stickToKeys(0.95, -0.25), { up: false, down: false, left: false, right: true }, 'mostly right is just right');
});

test('attacks aim at the nearest monster in reach', () => {
  const me = { x: 100, y: 100 };
  const enemies = [{ x: 400, y: 100, hp: 5 }, { x: 100, y: 250, hp: 5 }, { x: 103, y: 99, hp: 0 }];
  const a = touchAim(me, enemies, 0);
  assert.ok(Math.abs(a.angle - Math.PI / 2) < 1e-9, 'aims down at the closer one');
  assert.strictEqual(Math.round(a.dist), 150);
});

test('a burrowed wyrm or a monster too far away is ignored; then you aim where you walk', () => {
  const me = { x: 0, y: 0 };
  const a = touchAim(me, [{ x: 30, y: 0, hp: 9, type: 'wyrm', state: 'under' }, { x: 5000, y: 0, hp: 9 }], Math.PI);
  assert.strictEqual(a.angle, Math.PI);
  assert.ok(a.dist > 0);
  assert.strictEqual(touchAim(null, [], 1).angle, 1);
});
