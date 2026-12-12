
// ---------------- little pixel icons, drawn once
function pix(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; fn(x); return c; }
const R_ = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
const DISC = (x, c, cx, cy, r) => { x.fillStyle = c; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * .6) x.fillRect(cx + i, cy + j, 1, 1); };
const LINE = (x, c, x0, y0, x1, y1) => { x.fillStyle = c; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) x.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1); };
const O = '#120D0B';
const ICONS = {
  coin: pix(16, 16, (x) => { DISC(x, O, 8, 8, 7); DISC(x, '#F2C14E', 8, 8, 6); DISC(x, '#FFE68A', 7, 7, 3); R_(x, '#B8862E', 7, 5, 2, 7); R_(x, '#FFF6D0', 5, 4, 2, 2); }),
  potion: pix(16, 16, (x) => { R_(x, O, 5, 0, 6, 5); DISC(x, O, 8, 10, 6); R_(x, '#C9C2D8', 6, 1, 4, 4); R_(x, '#8A5A34', 6, 0, 4, 2); DISC(x, '#E58FB8', 8, 10, 5); DISC(x, '#F8C0D8', 6, 9, 2); R_(x, '#FFFFFF', 5, 8, 1, 2); }),
  sun: pix(16, 16, (x) => { for (const [a, b] of [[7, 0], [7, 13], [0, 7], [13, 7], [2, 2], [12, 2], [2, 12], [12, 12]]) R_(x, '#F2C14E', a, b, 2 + (a % 7 === 0 && b % 7 === 0 ? 0 : 0), 2); DISC(x, O, 8, 8, 5); DISC(x, '#FFD45E', 8, 8, 4); DISC(x, '#FFF2A8', 7, 7, 2); }),
  moon: pix(16, 16, (x) => { DISC(x, O, 8, 8, 7); DISC(x, '#E8E4F0', 8, 8, 6); DISC(x, O, 11, 6, 5); DISC(x, 'rgba(0,0,0,0)', 11, 6, 4); x.clearRect(8, 2, 8, 8); DISC(x, O, 11, 5, 5); x.globalCompositeOperation = 'destination-out'; DISC(x, '#000', 11, 5, 4); x.globalCompositeOperation = 'source-over'; }),
  scroll: pix(16, 16, (x) => { R_(x, O, 2, 2, 12, 12); R_(x, '#F4E6C0', 3, 3, 10, 10); R_(x, '#C8A86A', 3, 3, 10, 2); R_(x, '#C8A86A', 3, 11, 10, 2); for (const y of [6, 8]) R_(x, '#8A6A3A', 5, y, 6, 1); }),
  shard: pix(16, 16, (x) => { for (const [a, b, w] of [[7, 0, 2], [6, 1, 4], [5, 2, 6], [4, 3, 8], [3, 4, 10], [2, 5, 12], [2, 6, 12], [3, 7, 10], [3, 8, 10], [4, 9, 8], [4, 10, 8], [5, 11, 6], [6, 12, 4], [7, 13, 2]]) { R_(x, O, a - 1, b, w + 2, 1); } for (const [a, b, w] of [[7, 1, 2], [6, 2, 4], [5, 3, 6], [4, 4, 8], [3, 5, 10], [3, 6, 10], [4, 7, 8], [4, 8, 8], [5, 9, 6], [5, 10, 6], [6, 11, 4], [7, 12, 2]]) R_(x, '#E0509A', a, b, w, 1); for (const [a, b, w] of [[7, 2, 1], [6, 3, 2], [5, 4, 3], [4, 5, 3], [4, 6, 2]]) R_(x, '#FFB8E0', a, b, w, 1); R_(x, '#FFFFFF', 6, 3, 1, 1); R_(x, '#A02868', 8, 9, 2, 3); }),
  chest: pix(16, 16, (x) => { R_(x, O, 1, 4, 14, 11); R_(x, '#8A5A34', 2, 5, 12, 9); R_(x, '#B87A44', 2, 5, 12, 3); R_(x, '#F2C14E', 2, 8, 12, 1); R_(x, '#F2C14E', 7, 7, 2, 4); R_(x, '#FFF2A8', 7, 8, 1, 1); }),
  mango: pix(16, 16, (x) => { DISC(x, O, 8, 9, 5); DISC(x, O, 6, 10, 4); DISC(x, '#F2A528', 8, 9, 4); DISC(x, '#F2A528', 6, 10, 3); DISC(x, '#FFD45E', 7, 8, 3); R_(x, '#FFF2A8', 6, 6, 2, 2); R_(x, '#C86020', 9, 11, 2, 2); R_(x, O, 7, 2, 5, 3); R_(x, '#5AA04A', 8, 3, 3, 2); R_(x, '#8CE05A', 9, 3, 2, 1); R_(x, '#6A4024', 7, 3, 1, 2); }),
  stew: pix(16, 16, (x) => { R_(x, O, 1, 7, 14, 5); R_(x, O, 3, 12, 10, 2); R_(x, '#7A4A28', 2, 8, 12, 4); R_(x, '#5A3420', 4, 12, 8, 1); R_(x, '#B87A44', 2, 8, 12, 1); R_(x, '#D8602A', 3, 6, 10, 2); R_(x, '#F29A38', 4, 6, 8, 1); R_(x, '#FFF2A8', 5, 6, 2, 1); R_(x, '#8CE05A', 9, 6, 2, 1); R_(x, '#E8E4F0', 5, 3, 1, 2); R_(x, '#E8E4F0', 8, 2, 1, 3); R_(x, '#E8E4F0', 11, 3, 1, 2); }),
  potpack: pix(16, 16, (x) => { for (const [bx, by, c1, c2] of [[1, 3, '#E55378', '#F8A0B8'], [9, 3, '#E55378', '#F8A0B8'], [5, 1, '#E58FB8', '#FFD0E6']]) { R_(x, O, bx + 1, by, 4, 3); R_(x, O, bx, by + 3, 6, 7); R_(x, '#8A5A34', bx + 2, by + 1, 2, 1); R_(x, '#C9C2D8', bx + 2, by + 2, 2, 2); R_(x, c1, bx + 1, by + 4, 4, 5); R_(x, c2, bx + 1, by + 4, 2, 2); } }),
  charm: pix(16, 16, (x) => { R_(x, O, 6, 1, 4, 3); R_(x, '#C8902E', 7, 2, 2, 2); DISC(x, O, 8, 9, 5); DISC(x, '#F2C14E', 8, 9, 4); DISC(x, '#FFE68A', 7, 8, 2); R_(x, '#5EC8B8', 7, 8, 2, 2); R_(x, '#FFFFFF', 7, 8, 1, 1); R_(x, '#FFF2A8', 2, 4, 1, 3); R_(x, '#FFF2A8', 1, 5, 3, 1); R_(x, '#FFF2A8', 13, 3, 1, 3); R_(x, '#FFF2A8', 12, 4, 3, 1); }),
  boots: pix(16, 16, (x) => { R_(x, O, 3, 2, 7, 9); R_(x, O, 3, 10, 11, 5); R_(x, '#8A5A34', 4, 3, 5, 8); R_(x, '#B87A44', 4, 3, 2, 7); R_(x, '#8A5A34', 4, 11, 9, 3); R_(x, '#5A3420', 4, 13, 9, 1); R_(x, '#F2C14E', 4, 5, 5, 1); R_(x, O, 9, 3, 5, 5); R_(x, '#FFF2A8', 10, 4, 3, 1); R_(x, '#FFE68A', 10, 5, 4, 1); R_(x, '#F2C14E', 10, 6, 2, 1); }),
  vest: pix(16, 16, (x) => { R_(x, O, 2, 1, 12, 14); R_(x, '#120D0B', 6, 1, 4, 3); R_(x, '#6A7A9A', 3, 2, 10, 12); R_(x, '#8A9AB8', 3, 2, 4, 5); R_(x, '#4A5A7A', 9, 6, 4, 8); R_(x, '#120D0B', 6, 2, 4, 2); R_(x, '#F2C14E', 7, 4, 2, 10); R_(x, '#B87A44', 3, 10, 10, 2); R_(x, '#FFE68A', 7, 10, 2, 2); }),
  tonic: pix(16, 16, (x) => { R_(x, O, 5, 0, 6, 4); DISC(x, O, 8, 10, 6); R_(x, '#F2C14E', 6, 1, 4, 2); R_(x, '#C9C2D8', 6, 3, 4, 2); DISC(x, '#3EA88E', 8, 10, 5); DISC(x, '#7EE8C8', 7, 9, 3); R_(x, '#FFFFFF', 5, 8, 2, 2); R_(x, '#FFE68A', 12, 3, 1, 3); R_(x, '#FFE68A', 11, 4, 3, 1); }),
  whetstone: pix(16, 16, (x) => { for (let i = 0; i < 8; i++) { R_(x, O, 1 + i, 9 - i, 7, 5); } for (let i = 0; i < 7; i++) { R_(x, '#6E788A', 2 + i, 9 - i, 5, 3); R_(x, '#9AA4B8', 2 + i, 9 - i, 5, 1); } R_(x, '#C8D2E4', 6, 5, 4, 1); R_(x, '#FFFFFF', 8, 4, 2, 1); R_(x, '#FFD45E', 12, 9, 2, 2); R_(x, '#FFF2A8', 10, 12, 1, 1); R_(x, '#F28A1E', 13, 6, 1, 1); }),
  tome: pix(16, 16, (x) => { R_(x, O, 2, 1, 12, 14); R_(x, '#2E4A8A', 3, 2, 10, 12); R_(x, '#3E6AB8', 4, 2, 8, 10); R_(x, '#F4E6C0', 4, 12, 9, 2); R_(x, '#F2C14E', 3, 2, 2, 12); R_(x, '#F2C14E', 6, 5, 4, 4); R_(x, '#FFE68A', 7, 6, 2, 2); R_(x, '#E5534B', 9, 12, 2, 3); }),
  anvil: pix(16, 16, (x) => { R_(x, O, 1, 5, 14, 5); R_(x, O, 4, 9, 8, 3); R_(x, O, 2, 11, 12, 4); R_(x, '#6E7484', 2, 6, 12, 3); R_(x, '#A8B2C8', 2, 6, 12, 1); R_(x, '#4E5462', 5, 9, 6, 3); R_(x, '#5A6070', 3, 12, 10, 2); R_(x, '#FFD45E', 6, 2, 2, 2); R_(x, '#FF8A2A', 10, 1, 2, 2); R_(x, '#FFF2A8', 8, 3, 1, 1); }),
};
{ const st = document.createElement('style'); st.textContent = Object.entries(ICONS).map(([k, c]) => `.ico.${k}{background-image:url(${c.toDataURL()})}`).join(''); document.head.append(st); }
function skillIcon(role, slot) {
  const R = ROLES[role]; if (slot === 'a') return weaponIcon(R.weapon, 16);
  return DC.skillIcons.skillIcon(role, slot, R.hex);
}
function paintIcon(canvas, src) { const x = canvas.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, canvas.width, canvas.height); if (src) x.drawImage(src, 0, 0, canvas.width, canvas.height); }
function refreshPortrait() {
  if (!heroFrames) return; const c = $('face'), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 24, 24);
  x.drawImage(heroFrames.down[0], 5, 2, 24, 24, 0, 0, 24, 24);
}
function faceOf(set) { return pix(24, 24, (x) => x.drawImage(set.down[0], 5, 2, 24, 24, 0, 0, 24, 24)); }
function npcFace(name) { const i = WORLD.npcs.findIndex((n) => n.name === name); return i >= 0 && IM.npcFrames ? faceOf(IM.npcFrames[i]) : null; }

// ---------------- things to find on the map: chests, pots and crates, herbs and crystals
const chestState = store.get('eldmere-chests', { open: {}, seen: {} });
const CHESTS = WORLD.chests.map((c, i) => ({ i, x: c.x * T + 12, y: c.y * T + 20, zone: c.zone, t: 0 }));
const POTS = WORLD.pots.map((p) => ({ x: p.x * T + 12, y: p.y * T + 20, k: p.k, broken: 0 }));
const HERBS = WORLD.herbs.map((h) => ({ x: h.x * T + 12, y: h.y * T + 18, k: h.k, gone: 0, t: Math.random() * 6 }));
function dropLoot(x, y, coins, amt, extra) {
  for (let i = 0; i < coins; i++) loot.push({ kind: 'coin', amt: Math.round(rnd(amt[0], amt[1])), x, y, vx: rnd(-70, 70), vy: rnd(-120, -60), t: 0 });
  for (const k of extra || []) loot.push({ kind: k, x, y, vx: rnd(-50, 50), vy: rnd(-110, -60), t: 0 });
}
function openChest(c) {
  chestState.open[c.i] = 1; store.set('eldmere-chests', chestState); c.t = 0;
  dropLoot(c.x, c.y - 6, 4 + Math.floor(Math.random() * 3), [6, 16], ['potion', Math.random() < .5 ? 'heart' : 'potion']);
  fx.push({ k: 'beam', x: c.x, y: c.y, t: 0, life: 1, c: [255, 214, 120], w: 14 }); fx.push({ k: 'flash', x: c.x, y: c.y - 8, r: 40, t: 0, life: .35, c: [255, 214, 120] });
  burst(c.x, c.y - 8, '#FFE68A', 30, 150, .7); sfx.gift(); gainXp(10);
  const n = Object.keys(chestState.open).length; toast('Treasure!', `Chest ${n} of ${CHESTS.length} found in ${c.zone}.`);
}
function breakPot(p) {
  p.broken = 90; sfx.clank(); noise(.12, .05, 1800); errand('pots');
  burst(p.x, p.y - 6, p.k === 'crate' ? '#B87A44' : '#C86A4A', 14, 110, .5, false);
  if (Math.random() < .45) dropLoot(p.x, p.y - 4, 1, [1, 5]);
  if (Math.random() < .07) dropLoot(p.x, p.y - 4, 0, [0, 0], ['heart']);
}
function hitBreakables(test) { for (const p of POTS) if (!p.broken && test(p.x, p.y - 6)) breakPot(p); }

// ---------------- King Gloop: a rare elite that wanders the fields
KIND.king = { ...KIND.gloop, xp: 60, hp: 260, speed: 30, chase: 58, dmg: 14, gold: [8, 18], scale: 1.8, blood: '#E58FE8' };
let kingT = 50;
function spawnKing() {
  for (let tries = 0; tries < 30; tries++) {
    const [tx, ty] = pick(WORLD.spawns.gloop); const x = tx * T + 12, y = ty * T + 18, d = Math.hypot(x - P.x, y - P.y);
    if (d < 280 || d > 700 || inTown(x, y)) continue;
    mobs.push({ type: 'king', x, y, hp: KIND.king.hp, t: 0, dir: 0, think: 0, hurt: 0, dead: 0, kx: 0, ky: 0, stun: 0 });
    toast('A King Gloop appeared!', 'A giant slime with a crown is in the fields. It drops a lot of loot.'); sfx.boom(); return;
  }
}

// ---------------- sky: cloud shadows and birds (daytime)
const CLOUD = pix(160, 80, (x) => { x.filter = 'blur(10px)'; x.fillStyle = '#000'; for (const [a, b, r] of [[50, 44, 26], [80, 36, 32], [112, 46, 24], [70, 52, 22]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } });
const clouds = Array.from({ length: 7 }, () => ({ x: Math.random() * WPX, y: Math.random() * WPY, s: rnd(1.2, 2.2), v: rnd(8, 14) }));
let flock = null, flockT = 8;
function updateSky(dt) {
  for (const c of clouds) { c.x += c.v * dt; if (c.x > WPX + 200) { c.x = -360; c.y = Math.random() * WPY; } }
  flockT -= dt;
  if (!flock && flockT <= 0 && night() < .5) {
    const dir = Math.random() < .5 ? 1 : -1, y = P.y - rnd(60, 160);
    flock = { x: P.x - dir * 340, y, vx: dir * 70, vy: rnd(-8, 8), t: 0, n: 3 + Math.floor(Math.random() * 4) };
  }
  if (flock) { flock.t += dt; flock.x += flock.vx * dt; flock.y += flock.vy * dt; if (flock.t > 11) { flock = null; flockT = rnd(14, 28); } }
}
function drawSky(now) {
  const day = 1 - night(); if (day < .05) return;
  ctx.globalAlpha = .13 * day; for (const c of clouds) ctx.drawImage(CLOUD, c.x, c.y, 160 * c.s, 80 * c.s); ctx.globalAlpha = 1;
  if (flock) for (let i = 0; i < flock.n; i++) {
    const ox = -Math.abs(i - flock.n / 2) * 9 * Math.sign(flock.vx), oy = (i - flock.n / 2) * 7, x = Math.round(flock.x + ox), y = Math.round(flock.y + oy), up = Math.floor(now / 140 + i) % 2;
    ctx.fillStyle = 'rgba(10,6,16,.18)'; ctx.fillRect(x - 2, y + 60, 4, 1);
    ctx.fillStyle = '#2A2438'; ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 2, y - up, 2, 1); ctx.fillRect(x + 1, y - up, 2, 1); ctx.fillRect(x - 3, y - up * 2 + 1, 1, 1); ctx.fillRect(x + 3, y - up * 2 + 1, 1, 1);
  }
}

// ---------------- world objects: update and draw
function updateWorld(dt) {
  for (const c of CHESTS) { c.t += dt; if (!chestState.seen[c.i] && Math.hypot(c.x - P.x, c.y - P.y) < 180) { chestState.seen[c.i] = 1; store.set('eldmere-chests', chestState); tip('chest', 'A treasure chest! Walk up and press E to open it.'); } }
  for (const p of POTS) if (p.broken > 0) p.broken = Math.max(0, p.broken - dt);
  for (const h of HERBS) {
    h.t += dt; if (h.gone > 0) { h.gone = Math.max(0, h.gone - dt); continue; }
    if (Math.hypot(h.x - P.x, h.y - P.y) < 13) {
      h.gone = 120;
      if (h.k === 'herb') { P.hp = Math.min(P.max, P.hp + 15); floats.push({ x: P.x, y: P.y - 48, text: '+15 HP', c: '#8CE05A', life: 1, s: 1.1 }); burst(h.x, h.y - 4, '#8CE05A', 14, 70, .6); sfx.drink(); }
      else { gainXp(8); burst(h.x, h.y - 6, '#9AD7F0', 16, 90, .6); sfx.chime(); }
      tip('herbs', 'Glowing herbs heal you, and blue crystals give XP. They grow back after a while.'); onHerbPicked(h);
    }
    else if (Math.random() < dt * 1.5) parts.push({ x: h.x + rnd(-4, 4), y: h.y - rnd(4, 10), vx: 0, vy: -14, life: .8, c: h.k === 'herb' ? '#B8F08A' : '#BDE6FF', g: 0, glow: true });
  }
  if (!inTown(P.x, P.y) && !mobs.some((m) => m.type === 'king' && !m.dead)) { kingT -= dt; if (kingT <= 0) { kingT = 150; spawnKing(); } }
  updateSky(dt);
}
function drawChest(c, now) {
  const x = Math.round(c.x), y = Math.round(c.y), open = chestState.open[c.i];
  ctx.fillStyle = 'rgba(10,6,16,.35)'; ctx.beginPath(); ctx.ellipse(x, y, 10, 3.5, 0, 0, 7); ctx.fill();
  R_(ctx, O, x - 9, y - 11, 18, 11); R_(ctx, '#7A4A28', x - 8, y - 10, 16, 9); R_(ctx, '#9A6034', x - 8, y - 10, 16, 2); R_(ctx, '#5A3420', x - 8, y - 2, 16, 1);
  R_(ctx, '#C8902E', x - 8, y - 7, 16, 1); R_(ctx, '#C8902E', x - 6, y - 10, 1, 9); R_(ctx, '#C8902E', x + 5, y - 10, 1, 9);
  if (open) { R_(ctx, O, x - 9, y - 17, 18, 6); R_(ctx, '#5A3420', x - 8, y - 16, 16, 4); R_(ctx, '#2A1A14', x - 7, y - 11, 14, 2); return; }
  const bob = Math.floor(now / 500) % 2;
  R_(ctx, O, x - 9, y - 16 + bob * 0, 18, 6); R_(ctx, '#9A6034', x - 8, y - 15, 16, 4); R_(ctx, '#B87A44', x - 8, y - 15, 16, 1); R_(ctx, '#C8902E', x - 8, y - 12, 16, 1);
  R_(ctx, O, x - 2, y - 12, 4, 5); R_(ctx, '#F2C14E', x - 1, y - 11, 2, 3); R_(ctx, '#FFF2A8', x - 1, y - 11, 1, 1);
}
function drawPot(p) {
  const x = Math.round(p.x), y = Math.round(p.y);
  if (p.broken) { R_(ctx, p.k === 'crate' ? '#7A4A28' : '#8A4A34', x - 5, y - 2, 3, 2); R_(ctx, p.k === 'crate' ? '#9A6034' : '#A85A40', x + 1, y - 3, 4, 2); return; }
  ctx.fillStyle = 'rgba(10,6,16,.3)'; ctx.beginPath(); ctx.ellipse(x, y, 7, 2.5, 0, 0, 7); ctx.fill();
  if (p.k === 'crate') { R_(ctx, O, x - 7, y - 13, 14, 13); R_(ctx, '#9A6034', x - 6, y - 12, 12, 11); R_(ctx, '#B87A44', x - 6, y - 12, 12, 2); R_(ctx, '#6A4024', x - 6, y - 7, 12, 1); LINE(ctx, '#6A4024', x - 5, y - 11, x + 4, y - 2); return; }
  DISC(ctx, O, x, y - 6, 6); R_(ctx, O, x - 4, y - 14, 8, 4); DISC(ctx, '#B85A3A', x, y - 6, 5); R_(ctx, '#B85A3A', x - 3, y - 13, 6, 3); R_(ctx, '#D8805A', x - 3, y - 13, 6, 1); DISC(ctx, '#D8805A', x - 2, y - 8, 1); R_(ctx, '#8A3A2A', x - 5, y - 5, 10, 1);
}
function drawHerb(h, now) {
  if (h.gone) return; const x = Math.round(h.x), y = Math.round(h.y), b = Math.round(Math.sin(h.t * 2) * 1);
  if (h.k === 'herb') { R_(ctx, '#2E6A2E', x - 1, y - 6, 2, 6); R_(ctx, '#5AA04A', x - 4, y - 7 + b, 3, 2); R_(ctx, '#5AA04A', x + 1, y - 9 + b, 3, 2); R_(ctx, '#B8F08A', x - 1, y - 11 + b, 2, 3); R_(ctx, '#FFFFFF', x - 1, y - 11 + b, 1, 1); }
  else { R_(ctx, O, x - 3, y - 12 + b, 6, 11); R_(ctx, '#7AC8F0', x - 2, y - 11 + b, 4, 9); R_(ctx, '#BDE6FF', x - 2, y - 11 + b, 2, 5); R_(ctx, '#FFFFFF', x - 1, y - 10 + b, 1, 2); R_(ctx, '#3E8AC0', x + 1, y - 6 + b, 1, 4); }
}
function drawWorldGlows(now) {
  additive(() => {
    for (const h of HERBS) if (!h.gone && Math.abs(h.x - P.x) < 500 && Math.abs(h.y - P.y) < 350) drawGlow(h.k === 'herb' ? [160, 240, 120] : [130, 200, 255], h.x, h.y - 7, 14 + Math.sin(h.t * 3) * 2, .45, false);
    for (const c of CHESTS) if (!chestState.open[c.i] && Math.abs(c.x - P.x) < 500 && Math.abs(c.y - P.y) < 350) drawGlow([255, 214, 120], c.x, c.y - 10, 20 + Math.sin(c.t * 3) * 3, .35, false);
  });
}

// ---------------- back from the Deepwell: collect what you earned in the dungeon (saved by the game, see client/js/eldmere.js)
const DEEPWELL_Q = 7;
const delves = store.get('eldmere-delves', { runs: 0, floors: 0, best: 0, kills: 0 });
function claimRewards() {
  let r = null;
  try { r = JSON.parse(localStorage.getItem('eldmere-rewards') || 'null'); } catch (e) { r = null; }
  if (!r || (!r.gold && !r.xp && !r.floors)) return;
  try { localStorage.removeItem('eldmere-rewards'); } catch (e) { /* ignore */ }
  delves.runs += r.runs || 0; delves.floors += r.floors || 0; delves.best = Math.max(delves.best, r.best || 0); delves.kills += r.kills || 0;
  store.set('eldmere-delves', delves);
  P.gold += r.gold || 0; store.set('eldmere-gold', P.gold);
  // Persist story & errand progress immediately so closing or reloading before the dialog ends never repeats a stage.
  const followUp = afterDelve(r);
  startGame();
  setTimeout(() => {
    fx.push({ k: 'beam', x: P.x, y: P.y, t: 0, life: 1.4, c: [255, 214, 120], w: 24 }); burst(P.x, P.y - 20, '#FFE68A', 40, 170, .8); sfx.gift();
    if (r.gold) floats.push({ x: P.x, y: P.y - 60, text: `+${r.gold} gold`, c: '#F2C14E', life: 1.6, s: 1.6, vy: -30 });
    if (r.xp) gainXp(r.xp);
    const where = r.names && r.names.length ? r.names.join(', ') : 'the Deepwell';
    openDialog('Lolo Tomas', [
      `You came back from the Deepwell, apo! You made it through ${where}${r.runs ? ', and you cleared the whole dungeon!' : '.'}`,
      `You brought home ${r.gold || 0} gold and earned ${r.xp || 0} XP. That is ${r.kills || 0} monster${r.kills === 1 ? '' : 's'} that will not bother anyone again.`,
    ], followUp);
  }, 900);
}
window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'dc:show') claimRewards(); });

// ---------------- the big world map (M)
let bigOpen = false;
function openBigMap() { bigOpen = true; $('bigmap').style.display = 'flex'; }
function closeBigMap() { bigOpen = false; $('bigmap').style.display = 'none'; }
$('bmclose').addEventListener('click', closeBigMap);
function drawBigMap(now) {
  const c = $('bmc'), x = c.getContext('2d'), sx = c.width / WPX, sy = c.height / WPY;
  x.imageSmoothingEnabled = false; x.drawImage(IM.mini, 0, 0, c.width, c.height);
  x.font = '18px "Jersey 15", monospace'; x.textAlign = 'center';
  for (const z of WORLD.zones) {
    if (z.name === 'Eldmere Fields') continue; const zx = ((z.x0 + z.x1) / 2 + 1) * T * sx, zy = ((z.y0 + z.y1) / 2 + 1) * T * sy;
    x.fillStyle = 'rgba(20,16,28,.9)'; x.fillText(z.name, zx + 1, zy + 1); x.fillText(z.name, zx - 1, zy + 1); x.fillStyle = '#F4F0FF'; x.fillText(z.name, zx, zy);
  }
  for (const en of WORLD.entrances) { x.fillStyle = '#120D0B'; x.fillRect(en.x * T * sx - 3, en.y * T * sy - 3, 6, 6); x.fillStyle = '#9AD7F0'; x.fillRect(en.x * T * sx - 2, en.y * T * sy - 2, 4, 4); }
  let found = 0;
  for (const ch of CHESTS) {
    const open = chestState.open[ch.i]; if (open) found++;
    if (!chestState.seen[ch.i] && !open) continue;
    x.globalAlpha = open ? .45 : 1; x.drawImage(ICONS.chest, ch.x * sx - 8, ch.y * sy - 10, 16, 16); x.globalAlpha = 1;
  }
  for (const m of mobs) if (m.type === 'king' && !m.dead) { x.fillStyle = '#120D0B'; x.fillRect(m.x * sx - 5, m.y * sy - 5, 10, 8); x.fillStyle = '#F2C14E'; x.fillRect(m.x * sx - 4, m.y * sy - 4, 8, 6); x.fillStyle = '#E5534B'; x.fillRect(m.x * sx - 1, m.y * sy - 2, 2, 2); }
  const qt = QUESTS[Q.i].target();
  if (qt) { x.strokeStyle = '#F2C14E'; x.lineWidth = 3; x.beginPath(); x.arc(qt.x * sx, qt.y * sy, 9 + Math.sin(now / 200) * 2, 0, 7); x.stroke(); }
  for (const p of livePeers()) { x.fillStyle = '#120D0B'; x.fillRect(p.x * sx - 6, p.y * sy - 6, 12, 12); x.fillStyle = '#9AD7F0'; x.fillRect(p.x * sx - 4, p.y * sy - 4, 8, 8); x.font = '15px "Jersey 15", monospace'; x.fillStyle = '#120D0B'; x.fillText(p.name, p.x * sx + 1, p.y * sy - 9); x.fillStyle = '#9AD7F0'; x.fillText(p.name, p.x * sx, p.y * sy - 10); }
  const a = FACE_A[P.face]; x.save(); x.translate(P.x * sx, P.y * sy); x.rotate(a); x.fillStyle = '#120D0B'; x.beginPath(); x.moveTo(10, 0); x.lineTo(-7, -7); x.lineTo(-3, 0); x.lineTo(-7, 7); x.closePath(); x.fill();
  x.fillStyle = '#F2C14E'; x.beginPath(); x.moveTo(8, 0); x.lineTo(-5, -5); x.lineTo(-2, 0); x.lineTo(-5, 5); x.closePath(); x.fill(); x.restore();
  $('legend').innerHTML = `<span><i class="ico chest"></i> Chests found: <b>${found} / ${CHESTS.length}</b></span><span>Deepest floor: <b>${delves.best || '-'}</b></span><span style="color:#F2C14E">◯ Quest</span><span style="color:#9AD7F0">■ Places to enter</span><span>${mobs.some((m) => m.type === 'king' && !m.dead) ? '<b style="color:#E5534B">♛ King Gloop is out!</b>' : ''}</span>`;
}

// ---------------- quest guidance: banner, tracker with distance and direction, and a trail on the ground
ICONS.arrow = pix(16, 16, (x) => { x.fillStyle = O; x.beginPath(); x.moveTo(15, 8); x.lineTo(3, 1); x.lineTo(6, 8); x.lineTo(3, 15); x.closePath(); x.fill(); x.fillStyle = '#F2C14E'; x.beginPath(); x.moveTo(13, 8); x.lineTo(5, 3); x.lineTo(7, 8); x.lineTo(5, 13); x.closePath(); x.fill(); });
{ const st = document.createElement('style'); st.textContent = `.ico.arrow{background-image:url(${ICONS.arrow.toDataURL()})}`; document.head.append(st); }
let qbT = 0;
function questBanner(label) {
  const q = QUESTS[Q.i]; $('qbl').textContent = label; $('qbt').textContent = q.text(); $('qbh').textContent = q.hint || '';
  if (toastT > 0) { toastQueue.unshift([$('toast').firstChild.textContent, $('toast').lastChild.textContent]); toastT = 0; $('toast').style.display = 'none'; }   // the banner goes first
  const b = $('qbanner'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); qbT = 3.2;
}
const trail = { pts: [], t: 0 };
function trailPath(tx, ty) {   // breadth-first search on the walk grid, from you to the tile next to the target
  const sx = Math.floor(P.x / T), sy = Math.floor((P.y - 4) / T), gx = Math.floor(tx / T), gy = Math.floor(ty / T);
  const key = (x, y) => y * MW + x, prev = new Int32Array(MW * MH).fill(-2), q = [key(sx, sy)]; prev[q[0]] = -1; let end = -1;
  for (let h = 0; h < q.length; h++) {
    const k = q[h], x = k % MW, y = (k - x) / MW;
    if (Math.abs(x - gx) <= 1 && Math.abs(y - gy) <= 1) { end = k; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (isBlocked(nx, ny)) continue; const nk = key(nx, ny); if (prev[nk] !== -2) continue; prev[nk] = k; q.push(nk); }
  }
  const out = []; if (end < 0) return out;
  for (let k = end; k !== -1; k = prev[k]) out.unshift({ x: (k % MW) * T + 12, y: Math.floor(k / MW) * T + 14 });
  return out;
}
function updateGuide(dt) {
  qbT -= dt; if (qbT <= 0) $('qbanner').classList.remove('show');
  document.body.classList.toggle('banner', qbT > 0);
  const q = QUESTS[Q.i], tg = q.target();
  const ch = chapterOf(Q.i); $('qstep').textContent = ch ? `${ch.name} · ${ch.step}/${ch.of}` : 'Free roam';
  $('qtext').textContent = q.text(); $('qhint').textContent = q.hint || '';
  if (!tg || !started) { trail.pts = []; $('qdist').textContent = ''; $('qarrow').style.display = 'none'; $('qkey').style.display = 'none'; return; }
  const dx = tg.x - P.x, dy = tg.y + 18 - P.y, d = Math.hypot(dx, dy);
  $('qarrow').style.display = 'inline-block'; $('qarrow').style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
  $('qdist').textContent = d < 40 ? 'You are here!' : `${Math.round(d / T)} m away`;
  const near = d < 56 && q.key;
  $('qkey').style.display = near ? 'inline-block' : 'none';
  if (near) $('qkey').textContent = (touch ? 'Tap E' : 'Press E') + (q.key === 'talk' ? ' to talk' : q.key === 'pick' ? ' at a weapon' : ' to look');
  trail.t -= dt;
  if (trail.t <= 0) { trail.t = .35; trail.pts = d > 70 ? trailPath(tg.x, tg.y + 18) : []; }
}
function drawTrail(now) {   // bold gold chevrons along the real walking path, pulsing away from you toward the goal
  const pts = trail.pts; if (pts.length < 8) return;   // close to the goal: the beacon is enough
  const n = Math.min(pts.length - 1, 12);
  for (let i = 3; i < n; i += 3) {
    const p = pts[i], q = pts[i + 1] || p, a = Math.atan2(q.y - p.y, q.x - p.x);
    const wave = .5 + .5 * Math.sin(now / 150 - i * .5), fade = 1 - i / (n + 8);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a); ctx.globalAlpha = (.45 + wave * .55) * fade;
    ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-3, -6); ctx.lineTo(-1, 0); ctx.lineTo(-3, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = wave > .7 ? '#FFF2A8' : '#F2C14E'; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-2, -4); ctx.lineTo(0, 0); ctx.lineTo(-2, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
function drawTrailGlow(now) {
  const pts = trail.pts; if (pts.length < 8) return; const n = Math.min(pts.length - 1, 12);
  additive(() => { for (let i = 3; i < n; i += 3) { const p = pts[i], wave = .5 + .5 * Math.sin(now / 150 - i * .5); drawGlow([255, 214, 120], p.x, p.y, 9, (.25 + wave * .35) * (1 - i / (n + 8)), false); } });
}
function drawBeacon(now) {   // a soft gold light pillar over the goal, visible from far away
  const tg = QUESTS[Q.i].target(); if (!tg || !started) return;
  const x = tg.x, y = tg.y + 18, a = .35 + Math.sin(now / 300) * .12;
  additive(() => {
    ctx.globalAlpha = a; ctx.drawImage(beamFor('255,214,120'), x - 10, y - 160, 20, 162);
    drawGlow([255, 214, 120], x, y - 4, 22, .6, false);
    ctx.globalAlpha = .7; ctx.strokeStyle = '#F2C14E'; ctx.lineWidth = 1.5; const r = 12 + (now / 40) % 14; ctx.globalAlpha = 1 - ((now / 40) % 14) / 14; ctx.beginPath(); ctx.ellipse(x, y, r, r * .45, 0, 0, 7); ctx.stroke();
  });
}

// the left-thumb joystick: rests bottom-left (so you know where to put your thumb), follows your thumb when you touch
function drawJoy() {
  const R = 64, k = dpr;
  const x0 = joy ? joy.x0 : 110, y0 = joy ? joy.y0 : innerHeight - 110;
  ctx.save(); ctx.globalAlpha = joy ? 1 : 0.55;
  ctx.fillStyle = 'rgba(26,19,15,.5)'; ctx.beginPath(); ctx.arc(x0 * k, y0 * k, R * k, 0, 7); ctx.fill();
  ctx.lineWidth = 4 * k; ctx.strokeStyle = 'rgba(18,13,11,.9)'; ctx.beginPath(); ctx.arc(x0 * k, y0 * k, R * k, 0, 7); ctx.stroke();
  ctx.lineWidth = 2 * k; ctx.strokeStyle = 'rgba(122,102,86,.95)'; ctx.beginPath(); ctx.arc(x0 * k, y0 * k, (R - 3) * k, 0, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(242,179,61,.8)';
  for (let a = 0; a < 4; a++) {
    const t = a * Math.PI / 2, cx = x0 + Math.cos(t) * (R - 14), cy = y0 + Math.sin(t) * (R - 14);
    ctx.beginPath();
    ctx.moveTo((cx + Math.cos(t) * 7) * k, (cy + Math.sin(t) * 7) * k);
    ctx.lineTo((cx + Math.cos(t + 2.2) * 6) * k, (cy + Math.sin(t + 2.2) * 6) * k);
    ctx.lineTo((cx + Math.cos(t - 2.2) * 6) * k, (cy + Math.sin(t - 2.2) * 6) * k);
    ctx.fill();
  }
  let kx = x0, ky = y0;
  if (joy) { const m = Math.min(R - 20, Math.hypot(joy.dx, joy.dy)), a = Math.atan2(joy.dy, joy.dx); kx += Math.cos(a) * m; ky += Math.sin(a) * m; }
  ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(kx * k, (ky + 4) * k, 28 * k, 0, 7); ctx.fill();
  const g = ctx.createRadialGradient((kx - 8) * k, (ky - 10) * k, 2 * k, kx * k, ky * k, 28 * k);
  g.addColorStop(0, '#FFD68C'); g.addColorStop(0.6, '#F28A1E'); g.addColorStop(1, '#A84C0C');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(kx * k, ky * k, 28 * k, 0, 7); ctx.fill();
  ctx.lineWidth = 3 * k; ctx.strokeStyle = '#120D0B'; ctx.stroke();
  ctx.restore();
}
