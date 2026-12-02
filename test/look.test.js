const test = require('node:test');
const assert = require('node:assert');
const { Lobby } = require('../server/lobby');

const LOOK = { gender: 'girl', hair: 'ponytail', hair_c: '#E8C26A', eyes: 'sharp', fit: 'armor', main: '#8A94AE', trim: '#3E7AC8',
  acc: 'cape', acc_c: '#2E4A8A', hat: 'none', hat_c: '#3A3446', skin: '#F5D3B5', eye: '#3E7AC8', pants: '#3A3452', boots: '#4A4A5A' };

test('a player can share their town look, and everyone in the room sees it', () => {
  const lobby = new Lobby();
  const { code } = lobby.createRoom('a', 'Drei');
  lobby.joinRoom('b', 'Jade', code);
  assert.strictEqual(lobby.setLook('b', LOOK).ok, true);
  const pub = lobby.publicState(lobby.roomOf('a'));
  assert.deepStrictEqual(pub.players.find((p) => p.id === 'b').look, LOOK);
  assert.strictEqual(pub.players.find((p) => p.id === 'a').look, undefined);
});

test('a look is cleaned: unknown parts and bad colors are dropped', () => {
  const lobby = new Lobby();
  lobby.createRoom('a', 'Drei');
  lobby.setLook('a', { ...LOOK, hair: '<script>', main: 'red; x', extra: 1 });
  const p = lobby.publicState(lobby.roomOf('a')).players[0];
  assert.strictEqual(p.look.hair, undefined);
  assert.strictEqual(p.look.main, undefined);
  assert.strictEqual(p.look.extra, undefined);
  assert.strictEqual(p.look.skin, LOOK.skin);
});

test('a look from someone not in a room is ignored', () => {
  assert.strictEqual(new Lobby().setLook('nobody', LOOK).ok, false);
});
