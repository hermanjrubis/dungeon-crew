
// ---------------- parties: crewmates walking around Eldmere with you (the game page relays, see client/js/main.js)
const PARTY = { code: null, me: null, hostId: null, members: [], peers: new Map(), sendT: 0, wantOpen: false };
let partyOpen = false, partyBusy = false;
const myName = () => { try { return localStorage.getItem('dc-name') || ''; } catch (e) { return ''; } };
const lookKey = (lk) => JSON.stringify(lk || {});
function peerFrames(p) {
  const k = lookKey(p.look);
  if (p.fk !== k) { p.fk = k; p.frames = frameSet({ ...PRESETS.boy[0][1], ...(p.look || {}) }); p.gender = (p.look && p.look.gender) || 'boy'; }
  return p.frames;
}
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data) return;
  const d = e.data;
  if (d.type === 'dc:party') {
    const had = PARTY.code;
    PARTY.code = d.code; PARTY.me = d.me; PARTY.hostId = d.hostId; PARTY.members = d.members || [];
    for (const id of [...PARTY.peers.keys()]) if (!PARTY.members.some((m) => m.id === id)) PARTY.peers.delete(id);
    if (d.code && !had) { toast('Party ' + d.code, 'Share the code. Friends who join will walk around Eldmere with you.'); sfx.chime(); }
    renderParty();
  }
  if (d.type === 'dc:peer' && d.id !== PARTY.me) {
    let p = PARTY.peers.get(d.id);
    if (!p) { p = { x: d.x, y: d.y, t: 0, wave: 0 }; PARTY.peers.set(d.id, p); if (started) floats.push({ x: d.x, y: d.y - 56, text: d.name + ' is here!', c: '#9AD7F0', life: 1.6, s: 1.1 }); }
    Object.assign(p, { id: d.id, name: d.name, tx: d.x, ty: d.y, face: d.face, moving: d.moving, role: d.role, lv: d.lv, look: d.look, title: d.title, seen: performance.now() });
    renderPartySoon();
  }
  if (d.type === 'dc:wave') { const p = PARTY.peers.get(d.id); if (p) { p.wave = 2.2; sfx.talk(); } }
  if (d.type === 'dc:party-result') {
    partyBusy = false;
    if (!d.ok) $('pmsg').textContent = d.error || 'Could not do that.';
    renderParty();
  }
});
toParent({ type: 'dc:hello' });

function openParty() { /* Story Mode is strictly solo 1-player */ }
function closeParty() { partyOpen = false; $('party').style.display = 'none'; }
let partyRenderT = 0;
function renderPartySoon() {}
function renderParty() {
  $('pchip').style.display = 'none';
  $('party').style.display = 'none';
}
$('pclose').addEventListener('click', closeParty);
$('pchip').addEventListener('click', openParty);
let myWave = 0;
function doWave() { /* Story Mode is strictly solo 1-player */ }
function updateParty(dt) {
  myWave = Math.max(0, myWave - dt);
  for (const p of PARTY.peers.values()) {
    const k = Math.min(1, dt * 10); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k;
    p.t += dt; p.wave = Math.max(0, p.wave - dt);
  }
  if (!PARTY.code) return;
  PARTY.chipT = (PARTY.chipT || 0) - dt;
  if (PARTY.chipT <= 0) { PARTY.chipT = 1; const n = livePeers().length + 1; $('pchip').textContent = `Party ${PARTY.code} · ${n} in town`; if (partyOpen) renderParty(); }
  PARTY.sendT -= dt;
  if (PARTY.sendT <= 0) {   // about 8 times a second
    PARTY.sendT = .12;
    toParent({ type: 'dc:here', x: Math.round(P.x), y: Math.round(P.y), face: P.face, moving: P.moving, role: P.role, lv: P.lv, look: curLook(), color: heroColor(), title: story.title });
  }
}
function livePeers() { const now = performance.now(); return [...PARTY.peers.values()].filter((p) => now - p.seen < 4000); }
function drawPeer(p, now) {
  const set = peerFrames(p), f = p.moving ? [1, 0, 2, 0][Math.floor(p.t / .14) % 4] : 0;
  ctx.fillStyle = 'rgba(10,6,16,.35)'; ctx.beginPath(); ctx.ellipse(p.x, p.y - 1, 9, 3.5, 0, 0, 7); ctx.fill();
  drawAvatar(set, p.gender, p.x, p.y, p.face || 'down', f, { weapon: p.role ? ROLES[p.role].weapon : null, peer: true });
}
function drawBubble(x, y, text, bg = '#F4F0FF', fg = '#1A1424') {
  ctx.font = '10px "Jersey 15", monospace'; ctx.textAlign = 'center';
  const w = Math.ceil(ctx.measureText(text).width) + 8, bx = Math.round(x - w / 2), by = Math.round(y);
  ctx.fillStyle = '#1A1424'; ctx.fillRect(bx - 1, by - 1, w + 2, 14); ctx.fillStyle = bg; ctx.fillRect(bx, by, w, 12); ctx.fillRect(Math.round(x) - 1, by + 12, 3, 2);
  ctx.fillStyle = fg; ctx.fillText(text, Math.round(x), by + 9);
}
function drawPeerTags(now) {   // name tags (and waves) above everyone, after the night so they stay readable
  ctx.textAlign = 'center';
  for (const p of livePeers()) {
    const R = p.role ? ROLES[p.role] : null, y = Math.round(p.y - 54);
    ctx.font = '10px "Jersey 15", monospace';
    const label = p.name + (p.lv ? ' · Lv ' + p.lv : ''), w = Math.ceil(ctx.measureText(label).width) + 8;
    ctx.globalAlpha = .9; ctx.fillStyle = '#120D0B'; ctx.fillRect(Math.round(p.x - w / 2), y - 9, w, 12); ctx.globalAlpha = 1;
    ctx.fillStyle = R ? R.hex : '#F4F0FF'; ctx.fillText(label, Math.round(p.x), y);
    if (p.title) { ctx.font = '9px "Jersey 15", monospace'; const tw = Math.ceil(ctx.measureText(p.title).width) + 6; ctx.globalAlpha = .9; ctx.fillStyle = '#120D0B'; ctx.fillRect(Math.round(p.x - tw / 2), y - 20, tw, 10); ctx.globalAlpha = 1; ctx.fillStyle = '#FF9AD0'; ctx.fillText(p.title, Math.round(p.x), y - 12); }
    if (p.wave > 0) drawBubble(p.x, y - (p.title ? 38 : 26) - Math.sin(p.wave * 8) * 1.5, 'Hi! *wave*', '#FFE68A');
  }
  if (myWave > 0) drawBubble(P.x, P.y - 70 - Math.sin(myWave * 8) * 1.5, 'Hi! *wave*', '#FFE68A');
}
