// Player settings: remembered between visits, and a reset that clears only Eldmere progress.
const test = require('node:test');
const assert = require('node:assert');
const { make } = require('../client/js/prefs');

function fakeStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}

test('screen shake is on until you turn it off, and stays off', () => {
  const st = fakeStorage(), prefs = make(st);
  assert.strictEqual(prefs.get('shake'), true);
  prefs.set('shake', false);
  assert.strictEqual(make(st).get('shake'), false);
});

test('a broken saved value falls back to the default', () => {
  assert.strictEqual(make(fakeStorage({ 'dc-pref-shake': '{oops' })).get('shake'), true);
});

test('resetting Eldmere clears town progress but keeps your name and sound settings', () => {
  const st = fakeStorage({ 'eldmere-gold': '300', 'eldmere-quest2': '{"i":12}', 'eldmere-story': '{}', 'dc-name': '"Drei"', 'dc-volume': '0.5', 'dc-pref-shake': 'false' });
  assert.strictEqual(make(st).resetEldmere(), 3);
  assert.deepStrictEqual([...st._m.keys()].sort(), ['dc-name', 'dc-pref-shake', 'dc-volume']);
});
