const test = require('node:test');
const assert = require('node:assert');
const { makeGame, ARENA } = require('./helpers');
const { CRIT_MUL } = require('../server/game');

const setup = (rng) => {
  const g = makeGame(['knight'], ARENA, { rng });
  const e = g.spawnEnemy('gloop', 300, 300);
  e.hp = e.maxHp = 10000;
  return { g, e, p: g.players.get('p0') };
};
const lastHit = (g) => g.events.filter((ev) => ev.type === 'damage' && ev.enemyId).pop();

test('a hero hit crits when the roll lands in the top tenth', () => {
  const { g, e } = setup(() => 0.95);
  const dealt = g.damageEnemy(e, 20, 'p0');
  assert.strictEqual(dealt, Math.round(20 * CRIT_MUL));
  assert.strictEqual(lastHit(g).crit, true);
});

test('a low roll is a normal hit', () => {
  const { g, e } = setup(() => 0.5);
  assert.strictEqual(g.damageEnemy(e, 20, 'p0'), 20);
  assert.strictEqual(lastHit(g).crit, undefined);
});

test('ticks from clouds and traps never crit', () => {
  const { g, e } = setup(() => 0.99);
  assert.strictEqual(g.damageEnemy(e, 20, 'p0', { dot: true }), 20);
  assert.strictEqual(g.damageEnemy(e, 20, null), 20);
});

test('the killing blow is marked so the screen can make it pop', () => {
  const { g, e } = setup(() => 0);
  e.hp = 5;
  g.damageEnemy(e, 20, 'p0');
  assert.strictEqual(lastHit(g).final, true);
});
