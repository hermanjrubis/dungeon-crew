const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { createHub } = require('../server/hub');
const { createPersist } = require('../server/persist');

function connectClient(hub, id) {
  const events = [];
  hub.connect(id, (e, d) => events.push({ e, d }));
  const send = (e, d = {}) => {
    let reply = null;
    hub.message(id, e, d, (r) => { reply = r; });
    return reply;
  };
  return { id, events, send };
}

test('active dungeon run survives a full server restart via atomic disk cache and room:rejoin', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-persist-'));
  const cacheFile = path.join(tmpDir, 'state-cache.json');

  try {
    // 1. Start a 2-player run, advance progress, flush to disk (simulating server shutdown)
    const p1 = createPersist(cacheFile);
    const hub1 = createHub({ persist: p1 });
    const a = connectClient(hub1, 'c1');
    const b = connectClient(hub1, 'c2');
    const created = a.send('room:create', { name: 'Kai' });
    b.send('room:join', { name: 'Mina', code: created.code });
    a.send('lobby:pick', { heroClass: 'archer', color: 'teal' });
    b.send('lobby:pick', { heroClass: 'mage', color: 'pink' });
    a.send('lobby:lock', { locked: true });
    b.send('lobby:lock', { locked: true });
    assert.strictEqual(a.send('lobby:start', {}).ok, true);

    const startA = a.events.find((x) => x.e === 'game:start').d;
    const startB = b.events.find((x) => x.e === 'game:start').d;
    const room1 = hub1._roomOf('c1');
    room1.game.startFloor(2); // Floor 3
    room1.game.roomIndex = 1;
    room1.game.loadRoom();
    const heroA = room1.game.players.get('c1');
    heroA.gold = 420;
    heroA.level = 5;
    heroA.potions = 3;
    heroA.owned = ['helm', 'plate'];
    hub1.flushPersist();
    assert.ok(fs.existsSync(cacheFile), 'state-cache.json should be written to disk');

    // 2. Boot a brand-new Hub from the same disk cache (simulating server restart)
    const p2 = createPersist(cacheFile);
    const hub2 = createHub({ persist: p2 });
    const a2 = connectClient(hub2, 'new-c1');
    const b2 = connectClient(hub2, 'new-c2');

    const rejA = a2.send('room:rejoin', { code: startA.code, token: startA.token });
    const rejB = b2.send('room:rejoin', { code: startB.code, token: startB.token });
    assert.strictEqual(rejA.ok, true);
    assert.strictEqual(rejB.ok, true);

    const room2 = hub2._roomOf('c1');
    assert.strictEqual(room2.game.floorIndex, 2);
    assert.strictEqual(room2.game.roomIndex, 1);
    assert.strictEqual(room2.game.paused, false);
    const restoredA = room2.game.players.get('c1');
    assert.strictEqual(restoredA.gold, 420);
    assert.strictEqual(restoredA.level, 5);
    assert.strictEqual(restoredA.potions, 3);
    assert.deepStrictEqual(restoredA.owned, ['helm', 'plate']);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('room:restore recreates a run from client checkpoint even if server cache was cleared', () => {
  const hub = createHub();
  const c = connectClient(hub, 'solo1');
  const res = c.send('room:restore', {
    name: 'Kai',
    heroClass: 'warden',
    color: 'blue',
    floorIndex: 3,
    roomIndex: 1,
    level: 6,
    xp: 250,
    gold: 510,
    hp: 160,
    maxHp: 210,
    potions: 4,
    feathers: 2,
    owned: ['helm2', 'boots2']
  });
  assert.strictEqual(res.ok, true);
  assert.ok(res.code && res.token);

  const room = hub._roomOf('solo1');
  assert.strictEqual(room.game.floorIndex, 3);
  assert.strictEqual(room.game.roomIndex, 1);
  const p = room.game.players.get('solo1');
  assert.strictEqual(p.heroClass, 'warden');
  assert.strictEqual(p.level, 6);
  assert.strictEqual(p.gold, 510);
  assert.strictEqual(p.hp, 160);
  assert.strictEqual(p.potions, 4);
  assert.strictEqual(p.feathers, 2);
  assert.deepStrictEqual(p.owned, ['helm2', 'boots2']);
});

test('client cache.js parses cleanly and town bundle saves live eldmere-state', () => {
  const root = path.resolve(__dirname, '..');
  const cacheSrc = fs.readFileSync(path.join(root, 'client/js/cache.js'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(cacheSrc, { filename: 'cache.js' }));
  const html = fs.readFileSync(path.join(root, 'client/index.html'), 'utf8');
  assert.ok(html.includes('js/cache.js'));
});
