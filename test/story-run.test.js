const test = require('node:test');
const assert = require('node:assert');
const { Game, SOLO } = require('../server/game');
const { MONSTERS } = require('../shared/data');
const { FLOORS } = require('../shared/rooms');
const { Lobby } = require('../server/lobby');

const hero = [{ id: 'p0', name: 'Drei', heroClass: 'mage', color: 'blue' }];

test('a story run starts on the chapter floor', () => {
  const g = new Game(hero, { story: { floor: 1 }, transitions: false });
  assert.strictEqual(g.floorIndex, 1);
  assert.strictEqual(g.floor.name, FLOORS[1].name);
});

test('a story run ends after its one floor, with no camp shop', () => {
  const g = new Game(hero, { story: { floor: 0 }, transitions: false });
  assert.strictEqual(g.endsAfterFloor, true);
  g.openShopOrFinish();
  assert.strictEqual(g.phase, 'done');
});

test('monsters are tuned for one player in a story run', () => {
  const normal = new Game(hero, { transitions: false }), story = new Game(hero, { story: { floor: 0 }, transitions: false });
  const a = normal.spawnEnemy('gloop', 100, 100), b = story.spawnEnemy('gloop', 100, 100);
  assert.strictEqual(b.hp, Math.max(1, Math.round(a.hp * SOLO.hp)));
  assert.strictEqual(b.dmg, Math.max(1, Math.round(a.dmg * SOLO.dmg)));
  const boss = Object.keys(MONSTERS).find((k) => MONSTERS[k].boss);
  const c = normal.spawnEnemy(boss, 100, 100), d = story.spawnEnemy(boss, 100, 100);
  assert.strictEqual(d.hp, Math.max(1, Math.round(c.hp * SOLO.bossHp)));
});

test('only a room of one can start a story run, on a real floor', () => {
  const lobby = new Lobby();
  const { code } = lobby.createRoom('a', 'Drei');
  lobby.pick('a', { heroClass: 'mage' }); lobby.setLocked('a', true);
  assert.strictEqual(lobby.start('a', { storyFloor: 99 }).ok, false);
  assert.strictEqual(lobby.start('a', { storyFloor: 1 }).ok, true);
  assert.deepStrictEqual(lobby.roomOf('a').story, { floor: 1 });

  const two = new Lobby();
  const r = two.createRoom('a', 'Drei'); two.joinRoom('b', 'Jade', r.code);
  for (const id of ['a', 'b']) { two.pick(id, {}); two.setLocked(id, true); }
  assert.strictEqual(two.start('a', { storyFloor: 0 }).ok, false);
  assert.ok(code);
});
