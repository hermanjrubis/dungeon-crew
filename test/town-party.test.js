// Parties in Eldmere: crewmates in the same room see each other walk around town,
// and when one of them takes the Deepwell the whole party goes to the lobby together.
const test = require('node:test');
const assert = require('node:assert');
const { createHub } = require('../server/hub');
const { cleanHere } = require('../server/town');

function fakeClient(hub, id) {
  const got = [];
  hub.connect(id, (e, d) => got.push({ e, d }));
  const ask = (e, d) => new Promise((resolve) => hub.message(id, e, d, resolve));
  const all = (e) => got.filter((m) => m.e === e);
  return { id, got, ask, all, last: (e) => all(e).pop(), send: (e, d) => hub.message(id, e, d, () => {}) };
}
async function party(hub, names = ['Kai', 'Mira', 'Juno']) {
  const cs = names.map((n, i) => fakeClient(hub, 'p' + i));
  const { code } = await cs[0].ask('room:create', { name: names[0] });
  for (let i = 1; i < cs.length; i++) await cs[i].ask('room:join', { name: names[i], code });
  return { cs, code };
}
const LOOK = { gender: 'girl', hair: 'ponytail', hair_c: '#E8C26A', eyes: 'sharp', fit: 'armor', main: '#8A94AE', trim: '#3E7AC8', acc: 'cape', acc_c: '#2E4A8A', hat: 'none', hat_c: '#3A3446', skin: '#F5D3B5', eye: '#3E7AC8', pants: '#3A3452', boots: '#4A4A5A' };
const here = (over = {}) => ({ x: 1100, y: 900, face: 'left', moving: true, role: 'archer', lv: 3, look: LOOK, ...over });

test('your position goes to everyone else in your party, not back to you and not to other rooms', async () => {
  const hub = createHub();
  const { cs: [a, b, c] } = await party(hub);
  const other = fakeClient(hub, 'x'); await other.ask('room:create', { name: 'Solo' });
  a.send('town:here', here());
  for (const peer of [b, c]) {
    const m = peer.last('town:peer');
    assert.ok(m, peer.id);
    assert.strictEqual(m.d.id, 'p0');
    assert.strictEqual(m.d.name, 'Kai');
    assert.deepStrictEqual([m.d.x, m.d.y, m.d.face, m.d.moving, m.d.role, m.d.lv], [1100, 900, 'left', true, 'archer', 3]);
    assert.strictEqual(m.d.look.hair, 'ponytail');
  }
  assert.strictEqual(a.all('town:peer').length, 0);
  assert.strictEqual(other.all('town:peer').length, 0);
});

test('town messages are ignored when you are not in a party, or once the run has started', async () => {
  const hub = createHub();
  const lone = fakeClient(hub, 'lone');
  lone.send('town:here', here()); lone.send('town:descend', {});
  assert.strictEqual(lone.got.length, 0);
  const { cs: [a, b] } = await party(hub, ['Kai', 'Mira']);
  a.send('lobby:lock', { locked: true }); b.send('lobby:lock', { locked: true });
  assert.strictEqual((await a.ask('lobby:start', {})).ok, true);
  const before = b.got.length;
  a.send('town:here', here());
  assert.strictEqual(b.all('town:peer').length, 0);
  assert.ok(b.got.length >= before);
});

test('bad positions and looks are cleaned up or dropped', () => {
  assert.strictEqual(cleanHere(null), null);
  assert.strictEqual(cleanHere({ x: 'a', y: 2 }), null);
  const c = cleanHere(here({ x: -50, y: 99999, face: 'sideways', role: 'pirate', lv: 1e9, moving: 'yes',
    look: { ...LOOK, hair: '<img src=x onerror=alert(1)>', main: 'red; drop', extra: 'nope', gender: 'robot' } }));
  assert.deepStrictEqual([c.x, c.y, c.face, c.role, c.lv, c.moving], [0, 5000, 'down', null, 99, true]);
  assert.strictEqual(c.look.hair, undefined);
  assert.strictEqual(c.look.main, undefined);
  assert.strictEqual(c.look.extra, undefined);
  assert.strictEqual(c.look.gender, 'boy');
  assert.strictEqual(c.look.fit, 'armor');
});

test('only titles the game hands out show on your name tag', () => {
  for (const t of ['Gloopbane', 'Sporebane', 'Crownbreaker', 'Dragonslayer', 'Wyrmbane', 'Heartkeeper']) {
    assert.strictEqual(cleanHere(here({ title: t })).title, t);
  }
  assert.strictEqual(cleanHere(here({ title: 'Admin <b>' })).title, null);
  assert.strictEqual(cleanHere(here({})).title, null);
});

test('taking the Deepwell sends the whole party to the lobby', async () => {
  const hub = createHub();
  const { cs: [a, b, c] } = await party(hub);
  b.send('town:descend', {});
  for (const p of [a, b, c]) assert.deepStrictEqual(p.last('town:descend').d, { by: 'p1', name: 'Mira' });
});

test('a wave goes to the party with who waved', async () => {
  const hub = createHub();
  const { cs: [a, b] } = await party(hub, ['Kai', 'Mira']);
  a.send('town:wave', {});
  assert.deepStrictEqual(b.last('town:wave').d, { id: 'p0' });
  assert.strictEqual(a.all('town:wave').length, 0);
});

test('too many position updates in a burst are thinned out', async () => {
  const hub = createHub();
  const { cs: [a, b] } = await party(hub, ['Kai', 'Mira']);
  for (let i = 0; i < 50; i++) a.send('town:here', here({ x: 1000 + i }));
  assert.ok(b.all('town:peer').length <= 2, String(b.all('town:peer').length));
});

test('the server knows every look option the town can send', () => {
  const { LOOK_OPTIONS } = require('../server/town');
  const av = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'client', 'town', 'data', 'avatar.json'), 'utf8'));
  for (const h of av.boyHair.concat(av.girlHair)) assert.ok(LOOK_OPTIONS.hair.includes(h), h);
  for (const f of av.boyFits.concat(av.girlFits)) assert.ok(LOOK_OPTIONS.fit.includes(f), f);
  for (const e of av.eyes) assert.ok(LOOK_OPTIONS.eyes.includes(e), e);
  for (const h of av.hats) assert.ok(LOOK_OPTIONS.hat.includes(h), h);
  for (const a of av.accs) assert.ok(LOOK_OPTIONS.acc.includes(a), a);
  for (const f of av.faces) assert.ok(LOOK_OPTIONS.face.includes(f), f);
});
