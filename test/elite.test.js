const test = require('node:test');
const assert = require('node:assert');
const { makeGame, run, ONE_GLOOP_ROOMS, ARENA } = require('./helpers');
const { ELITE_KINDS } = require('../server/game');

const normalOnes = (g) => g.enemies.filter((e) => !e.boss);

test('no elites when the roll is low (so other tests stay the same)', () => {
  const g = makeGame(['knight'], ONE_GLOOP_ROOMS, { rng: () => 0 });
  assert.ok(normalOnes(g).length > 0);
  assert.ok(normalOnes(g).every((e) => !e.elite));
});

test('a high roll makes a room monster elite, shown in the snapshot', () => {
  const g = makeGame(['knight'], ONE_GLOOP_ROOMS, { rng: () => 0.99 });
  const e = normalOnes(g)[0];
  assert.ok(ELITE_KINDS.includes(e.elite));
  assert.strictEqual(g.snapshot().enemies.find((s) => s.id === e.id).elite, e.elite);
});

test('elites have double health; swift ones are faster; tough ones take less damage', () => {
  const g = makeGame(['knight'], ARENA, { rng: () => 0 });
  const a = g.spawnEnemy('gloop', 300, 300), b = g.spawnEnemy('gloop', 400, 300), c = g.spawnEnemy('gloop', 500, 300);
  const hp = a.maxHp, speed = a.speed;
  g.makeElite(a, 'swift'); g.makeElite(b, 'tough');
  assert.strictEqual(a.maxHp, hp * 2); assert.strictEqual(a.hp, hp * 2);
  assert.ok(a.speed > speed);
  b.hp = c.hp = 1000;
  assert.ok(g.damageEnemy(b, 20, 'p0') < g.damageEnemy(c, 20, 'p0'));
});

test('summoned helpers and bosses never become elite', () => {
  const g = makeGame(['knight'], ARENA, { rng: () => 0 });
  const helper = g.spawnEnemy('gloop', 300, 300, { noReward: true });
  assert.strictEqual(g.makeElite(helper, 'swift'), false);
  assert.ok(!helper.elite);
});

test('an elite pays three times the gold', () => {
  const kill = (elite) => {
    const g = makeGame(['knight'], ARENA, { rng: () => 0 });
    const e = g.spawnEnemy('gloop', 300, 300);
    if (elite) g.makeElite(e, 'swift');
    const p = g.players.get('p0'), before = p.gold;
    g.damageEnemy(e, 99999, 'p0');
    return p.gold - before;
  };
  assert.strictEqual(kill(true), kill(false) * 3);
});

test('a volatile elite blows up a moment after it dies', () => {
  const g = makeGame(['knight'], ARENA, { rng: () => 0 });
  const p = g.players.get('p0');
  const e = g.spawnEnemy('gloop', p.x + 30, p.y);
  g.makeElite(e, 'volatile');
  const hp = p.hp;
  g.damageEnemy(e, 99999, 'p0');
  assert.strictEqual(p.hp, hp, 'not right away: there is time to step back');
  assert.ok(g.zones.some((z) => z.kind === 'eliteBlast'));
  run(g, 1.2);
  assert.ok(p.hp < hp);
});
