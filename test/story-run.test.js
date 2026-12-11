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
  assert.strictEqual(b.hp, Math.max(1, Math.round(a.hp * SOLO.hp[0])));
  assert.strictEqual(b.dmg, Math.max(1, Math.round(a.dmg * SOLO.dmg[0])));
  assert.ok(SOLO.dmg[0] <= 0.6, 'the first floors hit softly when you are alone');
  const boss = Object.keys(MONSTERS).find((k) => MONSTERS[k].boss);
  const c = normal.spawnEnemy(boss, 100, 100), d = story.spawnEnemy(boss, 100, 100);
  assert.strictEqual(d.hp, Math.max(1, Math.round(c.hp * SOLO.bossHp[0])));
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

test('the hero starts a story run at their Eldmere level', () => {
  const { LEVELS, LEVEL_HP, HEROES } = require('../shared/data');
  const g = new Game(hero, { story: { floor: 0, level: 4 }, transitions: false });
  const p = g.players.get('p0');
  assert.strictEqual(p.level, 4);
  assert.strictEqual(p.xp, LEVELS[3]);
  assert.strictEqual(p.maxHp, HEROES.mage.hp + 3 * LEVEL_HP);
  const silly = new Game(hero, { story: { floor: 0, level: 999 }, transitions: false });
  assert.strictEqual(silly.players.get('p0').level, LEVELS.length);
});

test('the lobby passes the Eldmere level to a story run', () => {
  const lobby = new Lobby();
  lobby.createRoom('a', 'Drei'); lobby.pick('a', { heroClass: 'mage' }); lobby.setLocked('a', true);
  assert.strictEqual(lobby.start('a', { storyFloor: 0, level: 3 }).ok, true);
  assert.deepStrictEqual(lobby.roomOf('a').story, { floor: 0, level: 3 });
});

test('all 6 story floors run as cave + boss lair and finish cleanly without repeating', () => {
  for (let f = 0; f < FLOORS.length; f++) {
    const g = new Game(hero, { story: { floor: f, level: 5 }, transitions: false, seed: 100 + f });
    assert.strictEqual(g.floorIndex, f);
    assert.strictEqual(g.floor.name, FLOORS[f].name);
    assert.strictEqual(g.layouts.length, 2, `floor ${f} has cave + boss lair`);
    assert.strictEqual(g.room.cave, true);
    // Clear cave and step to boss lair
    g.enemies = [];
    g.tick(0.05);
    assert.strictEqual(g.doorOpen, true);
    g.nextRoom();
    assert.strictEqual(g.roomIndex, 1);
    assert.strictEqual(g.room.cave, false);
    // Clear boss lair -> story run ends cleanly
    g.enemies = [];
    g.tick(0.05);
    assert.strictEqual(g.phase, 'done');
  }
});
