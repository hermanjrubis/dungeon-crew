const test = require('node:test');
const assert = require('node:assert');
const { ARENA, makeGame, run } = require('./helpers');
const { HEROES } = require('../shared/data');
const { KNOCKBACK } = require('../server/heroes');

const place = (game, x, y) => { const me = game.players.get('p0'); me.x = x; me.y = y; return me; };
const press = (game, keys) => game.setInput('p0', { aim: 0, ...keys });

test('basic attacks are quicker than before (snappier weapons)', () => {
  const was = { knight: 0.5, archer: 0.4, mage: 0.6, warden: 0.7, engineer: 0.45, cleric: 0.5 };
  for (const [cls, cd] of Object.entries(was)) assert.ok(HEROES[cls].attack.cd <= cd * 0.85 + 1e-9, cls + ' ' + HEROES[cls].attack.cd);
});

test('a sword hit shoves the monster back a little', () => {
  const game = makeGame(['knight'], ARENA);
  place(game, 600, 312);
  const g = game.spawnEnemy('gloop', 650, 312);
  g.hp = g.maxHp = 500;
  press(game, { attack: true });
  game.tick(0.05);
  assert.ok(g.hp < 500);
  assert.ok(g.x >= 650 + KNOCKBACK - 1, 'pushed: ' + g.x);
});

test('an arrow hit shoves the monster the way the arrow flew', () => {
  const game = makeGame(['archer'], ARENA);
  place(game, 600, 312);
  const m = game.spawnEnemy('gloop', 760, 312);
  m.hp = m.maxHp = 500;
  m.speed = 0;
  press(game, { attack: true });
  game.tick(0.05);
  press(game, {});
  run(game, 0.4);
  assert.ok(m.hp < 500);
  assert.ok(m.x > 760 + KNOCKBACK * 0.5, 'pushed: ' + m.x);
});

test('bosses are too big to shove', () => {
  // the same moment with and without a hit: the boss ends up in the same spot
  const at = (attack) => {
    const game = makeGame(['knight'], ARENA);
    place(game, 600, 312);
    const b = game.spawnEnemy('king', 660, 312);
    press(game, { attack });
    game.tick(0.05);
    return { x: b.x, hit: b.hp < b.maxHp };
  };
  const hit = at(true), still = at(false);
  assert.ok(hit.hit);
  assert.strictEqual(hit.x, still.x);
});
