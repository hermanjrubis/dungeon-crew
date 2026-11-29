// Rewards carried from the dungeon back to Eldmere.
const test = require('node:test');
const assert = require('node:assert');
const R = require('../client/js/eldmere.js');

const results = (over = {}) => ({
  floorIndex: 1, floorName: 'Spore Hollow', stars: 3,
  players: [{ id: 'a', kills: 12, gold: 140 }, { id: 'b', kills: 3, gold: 90 }], ...over
});

test('a cleared floor gives my gold, and XP for the floor, my kills and the stars', () => {
  const r = R.floorReward(results(), 'a');
  assert.deepStrictEqual(r, { gold: 140, xp: 25 * 2 + 2 * 12 + 10 * 3, kills: 12, floors: 1, best: 2, names: ['Spore Hollow'] });
});

test('only my own row counts, and someone not in the results gets nothing', () => {
  assert.strictEqual(R.floorReward(results(), 'b').gold, 90);
  assert.strictEqual(R.floorReward(results(), 'zzz'), null);
  assert.strictEqual(R.floorReward(null, 'a'), null);
});

test('rewards add up across floors; the deepest floor and floor names are kept once', () => {
  let p = R.merge(null, R.floorReward(results({ floorIndex: 0, floorName: 'Sunken Cellar', stars: 1 }), 'a'));
  p = R.merge(p, R.floorReward(results(), 'a'));
  p = R.merge(p, R.floorReward(results(), 'a'));   // the same floor name twice is listed once
  p = R.merge(p, { runs: 1, xp: R.RUN_BONUS_XP });
  assert.strictEqual(p.gold, 420);
  assert.strictEqual(p.floors, 3);
  assert.strictEqual(p.best, 2);
  assert.strictEqual(p.runs, 1);
  assert.deepStrictEqual(p.names, ['Sunken Cellar', 'Spore Hollow']);
  assert.strictEqual(p.xp, (25 + 24 + 10) + 2 * (50 + 24 + 30) + 100);
});

test('negative or missing gold never takes gold away', () => {
  assert.strictEqual(R.floorReward(results({ players: [{ id: 'a', kills: 0, gold: -5 }] }), 'a').gold, 0);
  assert.strictEqual(R.floorReward(results({ players: [{ id: 'a' }] }), 'a').gold, 0);
});

test('clearing the Sunken Cellar during Chapter 1 tells you that you found the first Heart Shard', () => {
  const quest = (i) => JSON.stringify({ i, n: 0 });
  assert.match(R.storyNote('Sunken Cellar', quest(12)), /Heart Shard/);
  assert.strictEqual(R.storyNote('Sunken Cellar', quest(11)), null);   // not on that step yet
  assert.strictEqual(R.storyNote('Fungal Caverns', quest(12)), null);
  assert.strictEqual(R.storyNote('Sunken Cellar', null), null);         // never opened Eldmere
  assert.strictEqual(R.storyNote('Sunken Cellar', '{broken'), null);
});
