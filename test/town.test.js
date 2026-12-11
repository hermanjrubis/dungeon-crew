// Eldmere town: the built page and its data files are present and consistent.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { CLASSES, COLORS } = require('../shared/data');

const TOWN = path.join(__dirname, '..', 'client', 'town');
const read = (f) => fs.readFileSync(path.join(TOWN, f), 'utf8');

test('town page loads its script and the script parses', () => {
  assert.match(read('index.html'), /<script src="town.js"><\/script>/);
  const js = read('town.js');
  assert.doesNotThrow(() => new Function(js));
  assert.doesNotMatch(js, /__(WORLD|AVATAR|GROUND|OVERLAY|MINI)__/);
});

test('town data: map, NPCs, entrances and things to find', () => {
  const w = JSON.parse(read('data/world.json'));
  assert.strictEqual(w.blocked.length, w.h);
  assert.ok(w.blocked.every((row) => row.length === w.w));
  for (const name of ['Lolo Tomas', 'Guildmaster Maren']) assert.ok(w.npcs.some((n) => n.name === name), name);
  assert.ok(w.entrances.some((e) => e.title === 'The Deepwell'));
  assert.ok(w.chests.length >= 5 && w.pots.length > 0 && w.herbs.length > 0);
  // nothing to find sits on a blocked tile
  for (const o of [...w.chests, ...w.pots, ...w.herbs]) assert.strictEqual(w.blocked[o.y][o.x], '0', JSON.stringify(o));
  for (const f of ['ground.webp', 'overlay.webp', 'minimap.png']) assert.ok(fs.statSync(path.join(TOWN, 'data', f)).size > 1000, f);
});

test('avatar data: atlas, recolor keys and hand positions for every pose', () => {
  const a = JSON.parse(read('data/avatar.json'));
  assert.ok(a.atlas.length > 1000 && Object.keys(a.keys).length > 50);
  for (const g of ['boy', 'girl']) for (const fc of ['down', 'side', 'up']) for (let f = 0; f < 4; f++) assert.ok(a.hands[`${g}|${fc}|${f}`], `${g}|${fc}|${f}`);
  for (const h of a.boyHair.concat(a.girlHair)) assert.ok(`hairF|${h}|down` in a.index, h);
  assert.ok(a.boyFits.length >= 12 && a.girlFits.length >= 12);
});

test('the Deepwell hands over a hero the lobby accepts', () => {
  const js = read('town.js');
  assert.match(js, /type: 'dc:dungeon', heroClass: P\.role, color: heroColor\(\)/);
  for (const role of ['knight', 'archer', 'mage', 'warden', 'engineer', 'cleric']) assert.ok(CLASSES.includes(role), role);
  for (const c of ['orange', 'blue', 'teal', 'pink']) assert.ok(COLORS[c], c);
});

test('story mode covers all 6 chapters and prevents stage repeats', () => {
  const js = read('town.js');
  for (const token of ['CH1', 'CH2', 'CH3', 'CH4', 'CH5', 'CH6', 'STORY_END', 'SHARD_CHAPTERS', 'openDeepwellFloors', 'placingShard']) {
    assert.ok(js.includes(token), `missing ${token} in town.js`);
  }
  for (const floor of ['Sunken Cellar', 'Fungal Caverns', 'Molten Forge', "Dragon's Roost", 'Rot Warrens', 'Crystal Wastes']) {
    assert.ok(js.includes(floor), `missing floor ${floor} in town.js`);
  }
  // claimRewards persists afterDelve progress before the delayed Lolo dialog
  assert.match(js, /const followUp = afterDelve\(r\);/);
});

test('town hero cooldowns match dungeon data and archer bow faces forward', () => {
  const { HEROES } = require('../shared/data');
  const avatar = require('../shared/avatar');
  const js = read('town.js');
  const scene = fs.readFileSync(path.join(__dirname, '..', 'client', 'js', 'game', 'scene.js'), 'utf8');
  // Every hero's town cooldown array [attack, q, space] matches shared/data.js
  for (const [id, h] of Object.entries(HEROES)) {
    const m = js.match(new RegExp(`${id}:\\s*\\{[^\\n]*cd:\\s*\\[([^\\]]+)\\]`));
    assert.ok(m, `missing town cd for ${id}`);
    const cds = m[1].split(',').map((s) => Number(s.trim()));
    assert.deepStrictEqual(cds, [h.attack.cd, h.q.cd, h.space.cd], `${id} cooldowns match dungeon`);
  }
  // Bow sprite points left (-x) with string on right (+x), so idle and aimed angles include +PI
  assert.strictEqual(avatar.WIDLE.bow[1], Math.PI);
  assert.match(js, /if \(wn === 'bow'\)[\s\S]*return th \+ Math\.PI;/);
  assert.match(scene, /if \(name === 'bow' && inHand\)[\s\S]*ang = th \+ Math\.PI;/);
});


test('every NPC, chest, sign, entrance, and herb in Eldmere is reachable from spawn', () => {
  const w = JSON.parse(fs.readFileSync(path.join(TOWN, 'data', 'world.json'), 'utf8'));
  const blk = (x, y) => x < 0 || y < 0 || x >= w.w || y >= w.h || w.blocked[y][x] === '1';
  const seen = new Set();
  const q = [[Math.floor(w.spawn.x), Math.floor(w.spawn.y)]];
  seen.add(q[0].join(','));
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (!blk(nx, ny) && !seen.has(k)) { seen.add(k); q.push([nx, ny]); }
    }
  }
  const near = (tx, ty, rad = 1) => {
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      if (seen.has((Math.floor(tx) + dx) + ',' + (Math.floor(ty) + dy))) return true;
    }
    return false;
  };
  for (const n of w.npcs) assert.ok(near(n.x, n.y, 1), `NPC ${n.name} at (${n.x},${n.y}) must be reachable`);
  for (const c of w.chests) assert.ok(near(c.x, c.y, 1), `Chest at (${c.x},${c.y}) must be reachable`);
  for (const s of w.signs) assert.ok(near(s.x, s.y, 1), `Sign at (${s.x},${s.y}) must be reachable`);
  for (const e of w.entrances) assert.ok(near(e.x, e.y, Math.ceil(e.r)), `Entrance ${e.title} must be reachable`);
  for (const h of w.herbs) assert.ok(seen.has(Math.floor(h.x) + ',' + Math.floor(h.y)), `Herb at (${h.x},${h.y}) must be reachable`);
});
