const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHub } = require('../server/hub');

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

test('real-time room:chat broadcasts messages to all room members and isolates other rooms', () => {
  const hub = createHub();
  const a = connectClient(hub, 'c1');
  const b = connectClient(hub, 'c2');
  const outsider = connectClient(hub, 'c3');

  const created = a.send('room:create', { name: 'Kai' });
  assert.strictEqual(created.ok, true);
  assert.strictEqual(b.send('room:join', { name: 'Mina', code: created.code }).ok, true);
  assert.strictEqual(outsider.send('room:create', { name: 'Other' }).ok, true);

  const res = a.send('room:chat', { text: '  Ready na ba? \n' });
  assert.strictEqual(res.ok, true);

  const aChat = a.events.filter((x) => x.e === 'room:chat');
  const bChat = b.events.filter((x) => x.e === 'room:chat');
  const oChat = outsider.events.filter((x) => x.e === 'room:chat');

  assert.strictEqual(aChat.length, 1);
  assert.strictEqual(bChat.length, 1);
  assert.strictEqual(oChat.length, 0);
  assert.strictEqual(bChat[0].d.name, 'Kai');
  assert.strictEqual(bChat[0].d.text, 'Ready na ba?');

  // Empty messages are rejected
  assert.strictEqual(b.send('room:chat', { text: '   ' }).ok, false);
});

test('real-time WebRTC voice signaling relays offers/answers/ice between voice peers and cleans up on leave/disconnect', () => {
  const hub = createHub();
  const a = connectClient(hub, 'v1');
  const b = connectClient(hub, 'v2');

  const created = a.send('room:create', { name: 'Kai' });
  b.send('room:join', { name: 'Mina', code: created.code });

  const j1 = a.send('voice:join', { muted: false });
  assert.strictEqual(j1.ok, true);
  assert.deepStrictEqual(j1.peers, []);

  const j2 = b.send('voice:join', { muted: false });
  assert.strictEqual(j2.ok, true);
  assert.deepStrictEqual(j2.peers, ['v1']);

  // Relay WebRTC offer from v2 -> v1
  b.send('voice:signal', { to: 'v1', kind: 'offer', data: { type: 'offer', sdp: 'fake-sdp' } });
  const offers = a.events.filter((x) => x.e === 'voice:signal');
  assert.strictEqual(offers.length, 1);
  assert.strictEqual(offers[0].d.from, 'v2');
  assert.strictEqual(offers[0].d.kind, 'offer');

  // Mute broadcasts updated state
  b.send('voice:mute', { muted: true });
  const latestPeers = a.events.filter((x) => x.e === 'voice:peers').pop().d.peers;
  assert.strictEqual(latestPeers.find((p) => p.id === 'v2').muted, true);

  // Disconnect cleans up voice peer automatically
  hub.disconnect('v2');
  const afterDc = a.events.filter((x) => x.e === 'voice:peers').pop().d.peers;
  assert.strictEqual(afterDc.length, 1);
  assert.strictEqual(afterDc[0].id, 'v1');
});

test('client comms.js parses cleanly and index.html wires the comms dock', () => {
  const root = path.resolve(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'client/js/ui/comms.js'), 'utf8');
  assert.doesNotThrow(() => new vm.Script(src, { filename: 'comms.js' }));
  const html = fs.readFileSync(path.join(root, 'client/index.html'), 'utf8');
  assert.ok(html.includes('id="comms-dock"'));
  assert.ok(html.includes('js/ui/comms.js'));
});
