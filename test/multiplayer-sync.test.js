const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { Game, PARTY_SCALE } = require('../server/game');
const { FLOORS, PLAIN, ROOM_SHAPES } = require('../shared/rooms');
const { buildRoom } = require('../server/layout');
const { makeRng } = require('../server/rng');

const ROOT = path.resolve(__dirname, '..');

test('multiplayer normal rooms generate varied architectural structures using the same 24x13 tiles', () => {
  assert.ok(Array.isArray(ROOM_SHAPES) && ROOM_SHAPES.length >= 6);
  for (let fi = 0; fi < FLOORS.length; fi++) {
    const recipes = FLOORS[fi].rooms.filter((r) => r.recipe).map((r) => r.recipe);
    for (const recipe of recipes) {
      assert.ok(Array.isArray(recipe.shapes) && recipe.shapes.length >= 3, `floor ${fi + 1} recipe should offer varied shapes`);
      const wallSignatures = new Set();
      for (let seed = 1; seed <= 40; seed++) {
        const built = buildRoom(recipe, makeRng(seed));
        assert.strictEqual(built.fallback, false, `floor ${fi + 1} seed ${seed} fell back`);
        assert.strictEqual(built.rows.length, 13);
        built.rows.forEach((r) => assert.strictEqual(r.length, 24));
        // Wall signature of interior structure (rows 1..11, cols 1..22)
        const sig = built.rows.slice(1, 12).map((r) => r.slice(1, 23).replace(/[^w]/g, '.')).join('|');
        wallSignatures.add(sig);
      }
      assert.ok(wallSignatures.size > 1, `floor ${fi + 1} should produce multiple distinct room structures`);
    }
  }
  // Confirm non-PLAIN layouts actually appear in real multiplayer games
  const g = new Game([
    { id: 'p0', name: 'A', heroClass: 'knight', color: 'orange' },
    { id: 'p1', name: 'B', heroClass: 'archer', color: 'blue' }
  ], { seed: 42, transitions: false });
  assert.ok(g.layouts[0].rows.join('') !== PLAIN.join(''));
});

test('difficulty scales dynamically with party size (1P, 2P, 3P, 4P) for normal monsters, crowd count, and bosses', () => {
  const makeCrew = (n) => Array.from({ length: n }, (_, i) => ({
    id: 'p' + i, name: 'P' + i, heroClass: ['knight', 'archer', 'mage', 'cleric'][i], color: ['orange', 'blue', 'teal', 'pink'][i]
  }));

  const stats = [1, 2, 3, 4].map((n) => {
    const g = new Game(makeCrew(n), { seed: 10, transitions: false, rng: () => 0 });
    const firstGloop = g.enemies.find((e) => e.type === 'gloop');
    const count = g.enemies.length;
    const boss = g.spawnEnemy('mother', 500, 300);
    return { n, count, hp: firstGloop.maxHp, dmg: firstGloop.dmg, bossHp: boss.maxHp, bossDmg: boss.dmg };
  });

  for (let i = 1; i < stats.length; i++) {
    const prev = stats[i - 1], cur = stats[i];
    assert.ok(cur.hp > prev.hp, `${cur.n}P monster HP (${cur.hp}) should exceed ${prev.n}P (${prev.hp})`);
    assert.ok(cur.dmg > prev.dmg, `${cur.n}P monster dmg (${cur.dmg}) should exceed ${prev.n}P (${prev.dmg})`);
    assert.ok(cur.count >= prev.count, `${cur.n}P crowd (${cur.count}) should be >= ${prev.n}P (${prev.count})`);
    assert.ok(cur.bossHp > prev.bossHp, `${cur.n}P boss HP (${cur.bossHp}) should exceed ${prev.n}P (${prev.bossHp})`);
    assert.ok(cur.bossDmg > prev.bossDmg, `${cur.n}P boss dmg (${cur.bossDmg}) should exceed ${prev.n}P (${prev.bossDmg})`);
  }
  assert.ok(stats[3].count > stats[0].count, '4P room should spawn more monsters than 1P');
  assert.strictEqual(PARTY_SCALE[1].hp, 1);
});

test('avatar customizer and Story -> Dungeon look handoff are wired cleanly', () => {
  const avSrc = fs.readFileSync(path.join(ROOT, 'client/js/ui/avatar-ui.js'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(avSrc, { filename: 'avatar-ui.js' }));

  const html = fs.readFileSync(path.join(ROOT, 'client/index.html'), 'utf8');
  assert.ok(html.includes('id="edit-avatar-btn"'), 'lobby has Customize avatar button');
  assert.ok(html.includes('id="avatar-modal"'), 'lobby has avatar customizer modal');
  assert.ok(html.includes('js/ui/avatar-ui.js'), 'index.html loads avatar-ui.js');

  const townJs = fs.readFileSync(path.join(ROOT, 'client/town/town.js'), 'utf8');
  assert.ok(townJs.includes('look: curLook()'), 'Story Mode passes current avatar look on Deepwell descent');
  assert.ok(!townJs.includes('homing: true'), 'Cleric Light Orb matches dungeon (straight, non-homing)');
});
