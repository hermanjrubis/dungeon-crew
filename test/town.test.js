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
