// A player who refreshes or loses Wi-Fi mid-run gets their own hero back.
const test = require('node:test');
const assert = require('node:assert');
const { createHub, REJOIN_MS } = require('../server/hub');

function fakeClient(hub, id) {
  const got = [];
  hub.connect(id, (e, d) => got.push({ e, d }));
  const ask = (e, d) => new Promise((resolve) => hub.message(id, e, d, resolve));
  const last = (e) => [...got].reverse().find((m) => m.e === e);
  return { id, got, ask, last, send: (e, d) => hub.message(id, e, d, () => {}) };
}
async function startedGame(hub) {
  const a = fakeClient(hub, 'a'), b = fakeClient(hub, 'b');
  const { code } = await a.ask('room:create', { name: 'Kai' });
  await b.ask('room:join', { name: 'Mira', code });
  a.send('lobby:lock', { locked: true }); b.send('lobby:lock', { locked: true });
  await a.ask('lobby:start', {});
  return { a, b, code, game: hub._roomOf('a').game, pass: b.last('game:start').d.token };
}

test('everyone gets their own secret rejoin pass when the run starts', async () => {
  const hub = createHub();
  const { a, b, pass } = await startedGame(hub);
  assert.strictEqual(typeof pass, 'string');
  assert.ok(pass.length >= 16);
  assert.notStrictEqual(a.last('game:start').d.token, pass);
});

test('a player who drops mid-run keeps their hero for a while', async () => {
  const hub = createHub();
  const { b, game } = await startedGame(hub);
  hub.disconnect(b.id);
  assert.ok(game.players.has('b'), 'hero is still in the run');
  hub.tick(Date.now() + 1000);
  assert.ok(game.players.has('b'));
});

test('coming back with the pass takes the same hero back, in the same run', async () => {
  const hub = createHub();
  const { a, b, code, game, pass } = await startedGame(hub);
  game.players.get('b').gold = 77;
  hub.disconnect(b.id);
  const b2 = fakeClient(hub, 'b2');
  const res = await b2.ask('room:rejoin', { code, token: pass });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(b2.last('game:start').d.you, 'b', 'same hero');
  assert.strictEqual(game.players.get('b').gold, 77, 'with their gold');
  b2.send('input', { up: true, seq: 1 });
  assert.strictEqual(game.players.get('b').input.up, true, 'their keys move that hero');
  hub.tick(Date.now() + 50);
  assert.ok(b2.last('game:snapshot'), 'they see the game again');
  assert.ok(a.last('game:snapshot').d.players.some((p) => p.id === 'b'));
});

test('a wrong pass, wrong room, or a pass for someone still connected is refused', async () => {
  const hub = createHub();
  const { b, code, pass } = await startedGame(hub);
  const x = fakeClient(hub, 'x');
  assert.strictEqual((await x.ask('room:rejoin', { code, token: 'nope' })).ok, false);
  assert.strictEqual((await x.ask('room:rejoin', { code: 'ZZZZ', token: pass })).ok, false);
  assert.strictEqual((await x.ask('room:rejoin', { code, token: pass })).ok, false, 'b is still here: no hijacking');
  hub.disconnect(b.id);
  assert.strictEqual((await x.ask('room:rejoin', {})).ok, false);
});

test('after the wait runs out, the hero leaves the run for good', async () => {
  const hub = createHub();
  const { a, b, code, game, pass } = await startedGame(hub);
  hub.disconnect(b.id);
  hub.tick(Date.now() + REJOIN_MS + 1000);
  assert.ok(!game.players.has('b'));
  assert.ok(!a.last('lobby:state').d.players.some((p) => p.id === 'b'));
  const b2 = fakeClient(hub, 'b2');
  assert.strictEqual((await b2.ask('room:rejoin', { code, token: pass })).ok, false);
});

test('dropping again after rejoining holds the hero again', async () => {
  const hub = createHub();
  const { code, game, pass } = await startedGame(hub);
  hub.disconnect('b');
  const b2 = fakeClient(hub, 'b2');
  await b2.ask('room:rejoin', { code, token: pass });
  hub.disconnect('b2');
  assert.ok(game.players.has('b'));
  const b3 = fakeClient(hub, 'b3');
  assert.strictEqual((await b3.ask('room:rejoin', { code, token: pass })).ok, true);
});

test('if everyone drops and nobody returns, the room closes', async () => {
  const hub = createHub();
  await startedGame(hub);
  hub.disconnect('a'); hub.disconnect('b');
  hub.tick(Date.now() + REJOIN_MS + 1000);
  assert.strictEqual(hub.hasGames(), false);
});

test('leaving the lobby before the run starts still frees the seat right away', async () => {
  const hub = createHub();
  const a = fakeClient(hub, 'a'), b = fakeClient(hub, 'b');
  const { code } = await a.ask('room:create', { name: 'Kai' });
  await b.ask('room:join', { name: 'Mira', code });
  hub.disconnect('b');
  assert.strictEqual(a.last('lobby:state').d.players.length, 1);
});
