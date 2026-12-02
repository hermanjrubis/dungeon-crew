const test = require('node:test');
const assert = require('node:assert');
const { buildCave, CAVE_W, CAVE_H } = require('../server/adventure');
const { reachable, MONSTER_LETTERS } = require('../server/layout');
const { makeRng } = require('../server/rng');
const { FLOORS } = require('../shared/rooms');
const { Game } = require('../server/game');
const tiles = require('../shared/tiles');

const hero = [{ id: 'p0', name: 'Drei', heroClass: 'mage', color: 'blue' }];
const recipesOf = (f) => FLOORS[f].rooms.filter((r) => r.recipe).map((r) => r.recipe);
const count = (rows, ch) => rows.join('').split(ch).length - 1;
const find = (rows, ch) => { const o = []; rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === ch) o.push([x, y]); })); return o; };

test('every floor gets a big winding cave you can always cross', () => {
  for (let f = 0; f < FLOORS.length; f++) {
    for (let seed = 1; seed <= 15; seed++) {
      const cave = buildCave(recipesOf(f), makeRng(seed * 77 + f));
      assert.strictEqual(cave.rows.length, CAVE_H);
      for (const r of cave.rows) assert.strictEqual(r.length, CAVE_W);
      assert.strictEqual(count(cave.rows, 'e'), 1, `floor ${f} seed ${seed}: one entrance`);
      assert.strictEqual(count(cave.rows, 'd'), 3, 'a 3-tile exit door');
      const grid = cave.rows.map((r) => [...r]);
      const reach = reachable(grid, find(cave.rows, 'e')[0]);
      assert.ok(find(cave.rows, 'd').some(([x, y]) => reach.has(x + ',' + y)), 'the door can be reached');
      // the edge of the map is all wall (or the door)
      for (let x = 0; x < CAVE_W; x++) { assert.strictEqual(cave.rows[0][x], 'w'); assert.strictEqual(cave.rows[CAVE_H - 1][x], 'w'); }
      // it is a cave, not a box: lots of wall inside
      const inner = cave.rows.slice(1, -1).map((r) => r.slice(1, -1)).join('');
      assert.ok(inner.split('w').length - 1 > inner.length * 0.25, 'walls shape the cave');
      assert.strictEqual(cave.cave, true);
    }
  }
});

test('the cave holds all the monsters of the rooms it replaces, all reachable', () => {
  for (let f = 0; f < FLOORS.length; f++) {
    const want = {};
    for (const r of recipesOf(f)) for (const [k, n] of Object.entries(r.monsters)) want[k] = (want[k] || 0) + n;
    const cave = buildCave(recipesOf(f), makeRng(5 + f));
    const grid = cave.rows.map((r) => [...r]);
    const reach = reachable(grid, find(cave.rows, 'e')[0]);
    for (const [k, n] of Object.entries(want)) {
      const spots = find(cave.rows, MONSTER_LETTERS[k]);
      assert.strictEqual(spots.length, n, `floor ${f}: ${n} ${k}`);
      for (const [x, y] of spots) assert.ok(reach.has(x + ',' + y), `${k} at ${x},${y} can be reached`);
    }
  }
});

test('a story run is one big cave and then the boss lair', () => {
  for (let f = 0; f < FLOORS.length; f++) {
    const g = new Game(hero, { story: { floor: f }, transitions: false, seed: 9 });
    const lair = FLOORS[f].rooms[FLOORS[f].rooms.length - 1];
    assert.strictEqual(g.layouts.length, 2, `floor ${f}: cave + lair`);
    assert.strictEqual(g.layouts[0].cave, true);
    assert.deepStrictEqual(g.layouts[1].rows, lair.layout);
    assert.strictEqual(g.snapshot().room.cave, true);
    assert.strictEqual(g.room.w, CAVE_W);
  }
  // a crew run keeps its rooms
  const crew = new Game(hero, { transitions: false, seed: 9 });
  assert.strictEqual(crew.layouts.length, FLOORS[0].rooms.length);
});

test('cave monsters sleep until you come close', () => {
  const g = new Game(hero, { story: { floor: 0 }, transitions: false, seed: 3 });
  const p = g.players.get('p0');
  const far = g.enemies.map((e) => ({ e, x: e.x, y: e.y })).filter(({ e }) => Math.hypot(e.x - p.x, e.y - p.y) > 14 * tiles.TILE);
  assert.ok(far.length > 0);
  for (let i = 0; i < 40; i++) g.tick(0.05);
  for (const { e, x, y } of far) if (g.enemies.includes(e) && Math.hypot(e.x - p.x, e.y - p.y) > 14 * tiles.TILE) {
    assert.strictEqual(e.x, x); assert.strictEqual(e.y, y);
  }
  // walk up to one: it wakes and comes for you
  const { e } = far[0];
  p.x = e.x - 3 * tiles.TILE; p.y = e.y;
  if (tiles.hits(g.room, p.x, p.y, p.r, {})) { p.x = e.x; p.y = e.y - 3 * tiles.TILE; }
  for (let i = 0; i < 10; i++) g.tick(0.05);
  assert.strictEqual(e.asleep, false);
});

test('in a cave, monsters walk around walls to reach you', () => {
  // a wall between the gloop and the hero, open at the top
  const rows = [
    'wwwwwwwwwwwwwwww',
    'wffffffffffffffw',
    'wffffffffffffffw',
    'weffffffwffffffw',
    'wfffffffwffgfffw',
    'wfffffffwffffffw',
    'wwwwwwwwwwwwwwwd'
  ];
  const g = new Game(hero, { rooms: [rows], transitions: false, seed: 1 });
  g.room.cave = true;
  const p = g.players.get('p0');
  const e = g.enemies.find((m) => m.type === 'gloop');
  e.asleep = false;
  p.x = 4 * tiles.TILE; p.y = 4.5 * tiles.TILE;
  const start = Math.hypot(e.x - p.x, e.y - p.y);
  let best = start;
  for (let i = 0; i < 200; i++) { p.x = 4 * tiles.TILE; p.y = 4.5 * tiles.TILE; p.hp = p.maxHp; g.tick(0.05); best = Math.min(best, Math.hypot(e.x - p.x, e.y - p.y)); }
  assert.ok(best < 2 * tiles.TILE, `the gloop got around the wall (closest ${Math.round(best)}px)`);
});

test('cave monsters are spread out, and none wait at the entrance', () => {
  for (let f = 0; f < FLOORS.length; f++) {
    for (let seed = 1; seed <= 10; seed++) {
      const cave = buildCave(recipesOf(f), makeRng(seed * 31 + f));
      const [ex, ey] = find(cave.rows, 'e')[0];
      const mons = [];
      cave.rows.forEach((r, y) => [...r].forEach((c, x) => { if (Object.values(MONSTER_LETTERS).includes(c)) mons.push([x, y]); }));
      for (const [x, y] of mons) assert.ok(Math.hypot(x - ex, y - ey) >= 9, `floor ${f}: a monster ${Math.hypot(x - ex, y - ey).toFixed(1)} tiles from the entrance`);
      // no rows of monsters: each has at most 2 others within 2 tiles
      for (const [x, y] of mons) {
        const close = mons.filter(([a, b]) => (a !== x || b !== y) && Math.hypot(a - x, b - y) <= 2).length;
        assert.ok(close <= 2, `floor ${f} seed ${seed}: ${close} monsters packed around ${x},${y}`);
      }
      // the cave fills a good part of the map
      const inner = cave.rows.slice(1, -1).map((r) => r.slice(1, -1)).join('');
      const open = inner.length - (inner.split('w').length - 1);
      assert.ok(open >= inner.length * 0.42, `floor ${f} seed ${seed}: only ${Math.round(open / inner.length * 100)}% open`);
      // the dark part is the last quarter at most
      if (cave.dark.length) assert.ok(cave.dark[0][0] >= Math.floor(CAVE_W * 0.74));
    }
  }
});

test('no extra crowd copies are added in a cave', () => {
  const g = new Game(hero, { story: { floor: 5 }, transitions: false, seed: 4 });
  const placed = g.room.spawns.length;
  assert.strictEqual(g.enemies.length, placed);
});
