const test = require('node:test');
const assert = require('node:assert');
const { makeGame, run, EMPTY_ROOMS } = require('./helpers');
const data = require('../shared/data');

const chats = (g) => g.events.filter((e) => e.type === 'chat');

test('quick chat has a short fixed list of phrases (no free text)', () => {
  assert.ok(data.QUICK_CHAT.length >= 6 && data.QUICK_CHAT.length <= 8);
  for (const p of data.QUICK_CHAT) assert.ok(typeof p === 'string' && p.length <= 14);
});

test('a hero can say a phrase by its number, everyone gets it', () => {
  const g = makeGame(['knight', 'mage'], EMPTY_ROOMS);
  assert.strictEqual(g.chat('p1', 0), true);
  assert.deepStrictEqual(chats(g).map((e) => [e.by, e.i]), [['p1', 0]]);
});

test('bad numbers and strangers are ignored', () => {
  const g = makeGame(['knight'], EMPTY_ROOMS);
  for (const i of [-1, 99, 1.5, '2', null]) assert.strictEqual(g.chat('p0', i), false);
  assert.strictEqual(g.chat('nobody', 1), false);
  assert.strictEqual(chats(g).length, 0);
});

test('spamming is slowed down to one phrase a second', () => {
  const g = makeGame(['knight'], EMPTY_ROOMS);
  assert.strictEqual(g.chat('p0', 1), true);
  assert.strictEqual(g.chat('p0', 2), false);
  run(g, 1.05);
  assert.strictEqual(g.chat('p0', 2), true);
});
