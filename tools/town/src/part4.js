
// ---------------- monsters and loot
const KIND = {
  gloop: { xp: 6, hp: 30, speed: 26, chase: 52, dmg: 7, gold: [3, 8], walk: [4, 4], idle: [0, 4], hurt: 16, death: [17, 3], fly: false, blood: '#C76BD9' },
  sporecap: { xp: 9, hp: 42, speed: 18, chase: 40, dmg: 9, gold: [5, 11], walk: [2, 2], idle: [0, 2], hurt: 6, death: [7, 3], fly: false, blood: '#5EC8B8' },
  bat: { xp: 7, hp: 24, speed: 50, chase: 70, dmg: 5, gold: [4, 9], walk: [4, 4], idle: [0, 4], hurt: 21, death: [22, 3], fly: true, blood: '#B89AF0' },
  mossboss: { xp: 40, hp: 120, speed: 30, chase: 54, dmg: 12, gold: [16, 28], walk: [4, 4], idle: [0, 4], hurt: 16, death: [17, 3], fly: false, blood: '#5EC8B8', scale: 1.55 },
};
// ---------------- Mossy Grotto playable mini-cave (22x15 underground cavern)
const GROTTO_MAP = [
  '######################',
  '######..........######',
  '####..............####',
  '###................###',
  '##...##........##...##',
  '##..................##',
  '##..................##',
  '###......####......###',
  '##..................##',
  '##..................##',
  '##...##........##...##',
  '###................###',
  '#####............#####',
  '#########....#########',
  '######################',
];
const GW = GROTTO_MAP[0].length, GH = GROTTO_MAP.length, GPX = GW * T, GPY = GH * T;
const GROTTO_EXIT = { x: 11 * T, y: 13.2 * T };
const GROTTO_TORCHES = [[7.5, 2.5], [14.5, 2.5], [3.5, 6.5], [18.5, 6.5], [6.5, 11.5], [15.5, 11.5]].map(([x, y]) => ({ x: x * T, y: y * T }));
let inGrotto = false, grottoSaved = null, grottoCleared = false;
let grottoState = store.get('eldmere-grotto', { day: -1, opened: [] });
const grottoToday = () => Math.floor(clock / 1440);
let grottoChests = [];
function grottoBlocked(tx, ty) {
  return tx < 0 || ty < 0 || tx >= GW || ty >= GH || GROTTO_MAP[ty][tx] === '#';
}
function enterGrotto() {
  if (inGrotto) return;
  const today = grottoToday();
  if (grottoState.day !== today) { grottoState = { day: -1, opened: [] }; store.set('eldmere-grotto', grottoState); }
  grottoSaved = {
    x: P.x, y: P.y,
    mobs: mobs.slice(), loot: loot.slice(), shots: shots.slice(), gadgets: gadgets.slice(), zones: zones.slice(),
  };
  mobs.length = 0; loot.length = 0; shots.length = 0; gadgets.length = 0; zones.length = 0;
  inGrotto = true;
  P.x = 11 * T; P.y = 12.2 * T; P.face = 'up'; P.kx = 0; P.ky = 0;
  cam.x = P.x - cv.width / zoom / 2; cam.y = P.y - cv.height / zoom / 2;
  grottoChests = [
    { i: 0, x: 9.2 * T, y: 2.8 * T, open: grottoState.opened.includes(0) },
    { i: 1, x: 11.0 * T, y: 2.4 * T, open: grottoState.opened.includes(1) },
    { i: 2, x: 12.8 * T, y: 2.8 * T, open: grottoState.opened.includes(2) },
  ];
  grottoCleared = grottoState.day === today;
  if (!grottoCleared) {
    const spawns = [
      ['gloop', 5, 6], ['gloop', 16, 6], ['gloop', 11, 9],
      ['sporecap', 6, 9], ['sporecap', 15, 9],
      ['bat', 7, 5], ['bat', 14, 5],
      ['mossboss', 11, 5],
    ];
    for (const [type, tx, ty] of spawns) {
      mobs.push({ type, x: tx * T + 12, y: ty * T + 12, hp: KIND[type].hp, t: Math.random() * 9, dir: Math.random() * 6.28, think: 0, hurt: 0, dead: 0, kx: 0, ky: 0, stun: 0 });
    }
    toast('Mossy Grotto', 'Defeat the cave monsters and Moss Guardian to unlock the 3 treasure chests!');
  } else {
    toast('Mossy Grotto', 'The cave is quiet today. New monsters and treasures return tomorrow!');
  }
  sfx.chime();
}
function exitGrotto() {
  if (!inGrotto) return;
  inGrotto = false;
  mobs.length = 0; loot.length = 0; shots.length = 0; gadgets.length = 0; zones.length = 0;
  if (grottoSaved) {
    P.x = grottoSaved.x; P.y = grottoSaved.y; P.face = 'down'; P.kx = 0; P.ky = 0;
    mobs.push(...grottoSaved.mobs); loot.push(...grottoSaved.loot);
    shots.push(...grottoSaved.shots); gadgets.push(...grottoSaved.gadgets); zones.push(...grottoSaved.zones);
    grottoSaved = null;
  }
  cam.x = P.x - cv.width / zoom / 2; cam.y = P.y - cv.height / zoom / 2;
  sfx.talk();
}
function openGrottoChest(c) {
  if (c.open) return;
  if (!grottoCleared) {
    sfx.thud();
    floats.push({ x: c.x, y: c.y - 26, text: 'Sealed! Clear monsters first', c: '#FF9A8A', life: 1.3, s: 1.1, vy: -18 });
    return;
  }
  c.open = true;
  if (!grottoState.opened.includes(c.i)) { grottoState.opened.push(c.i); store.set('eldmere-grotto', grottoState); }
  const extra = c.i === 1 ? ['potion', 'potion', 'heart'] : ['potion', 'heart'];
  dropLoot(c.x, c.y + 4, 6, [6, 12], extra);
  fx.push({ k: 'beam', x: c.x, y: c.y, t: 0, life: 1.1, c: [120, 235, 200], w: 16 });
  fx.push({ k: 'flash', x: c.x, y: c.y - 6, r: 44, t: 0, life: .4, c: [255, 214, 120] });
  burst(c.x, c.y - 6, '#FFE68A', 30, 150, .7); sfx.gift(); gainXp(c.i === 1 ? 50 : 30);
}

function inTown(x, y) { if (inGrotto) return false; const z = WORLD.zones[0], tx = x / T, ty = y / T; return tx >= z.x0 && tx <= z.x1 + 1 && ty >= z.y0 && ty <= z.y1 + 1; }
function spawnMob(type) {
  for (let tries = 0; tries < 20; tries++) {
    const [tx, ty] = pick(WORLD.spawns[type]); const x = tx * T + 12, y = ty * T + 18;
    if (Math.hypot(x - P.x, y - P.y) < 260 || inTown(x, y)) continue;
    mobs.push({ type, x, y, hp: KIND[type].hp, t: Math.random() * 9, dir: Math.random() * 6.28, think: 0, hurt: 0, dead: 0, kx: 0, ky: 0, stun: 0 }); return;
  }
}
// Few monsters by day, many at night.
function want() { const n = night(); return { gloop: Math.round(3 + 6 * n), sporecap: Math.round(2 + 6 * n), bat: Math.round(7 * n) }; }
function solid(x, y) { const tx = Math.floor(x / T), ty = Math.floor(y / T); return inGrotto ? grottoBlocked(tx, ty) : isBlocked(tx, ty); }
// Tall things stop shots (walls, houses, trees); low ones don't (water, stalls, benches, fences, crates).
function tall(x, y) { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (inGrotto) return grottoBlocked(tx, ty); return isBlocked(tx, ty) && !(WORLD.low && WORLD.low[ty] && WORLD.low[ty][tx] === '1'); }
function moveBody(o, dx, dy, fly) {
  if (fly) {
    if (inGrotto) { o.x = clamp(o.x + dx, T * 2.5, GPX - T * 2.5); o.y = clamp(o.y + dy, T * 2.5, GPY - T * 2.5); return; }
    o.x = clamp(o.x + dx, 8, WPX - 8); o.y = clamp(o.y + dy, 8, WPY - 8); return;
  }
  if (!solid(o.x + dx + Math.sign(dx) * 6, o.y) && !solid(o.x + dx + Math.sign(dx) * 6, o.y - 5)) o.x += dx; else o.dir += Math.PI / 2;
  if (!solid(o.x, o.y + dy + Math.sign(dy) * 3) && !solid(o.x - 6, o.y + dy) && !solid(o.x + 6, o.y + dy)) o.y += dy; else o.dir += Math.PI / 2;
}

// ---------------- combat helpers
const FACE_A = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
function faceTo(a) { const c = Math.cos(a), s = Math.sin(a); P.face = Math.abs(s) > Math.abs(c) * 1.05 ? (s < 0 ? 'up' : 'down') : (c < 0 ? 'left' : 'right'); }
function autoAim(range) {   // the closest monster in front of you, else the closest one at all, else straight ahead
  let best = null, bs = 1e9; const fa = FACE_A[P.face];
  for (const m of mobs) {
    if (m.dead) continue; const dx = m.x - P.x, dy = (m.y - 8) - (P.y - 18), d = Math.hypot(dx, dy); if (d > range) continue;
    const score = d + Math.abs(angDiff(Math.atan2(dy, dx), fa)) * 40; if (score < bs) { bs = score; best = Math.atan2(dy, dx); }
  }
  return best ?? fa;
}
const shakeIt = (t, m) => { if (!shakeOn) return; shake.t = Math.max(shake.t, t); shake.m = Math.max(m, shake.t > 0 ? shake.m : 0); };
function burst(x, y, c, n, sp = 90, life = .45, glow = true) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = rnd(.3, 1) * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: life * rnd(.6, 1.1), c, g: 120, glow }); } }
const rgbHex = (c) => toHex(c.map((v) => Math.round(v)));
function hitMob(m, mult, o = {}) {
  if (m.dead) return 0;
  const critChance = story.critmod ? .25 : .15;
  const crit = Math.random() < critChance, dmg = Math.max(1, Math.round(power() * mult * rnd(.85, 1.15) * (crit ? 2 : 1)));
  m.hp -= dmg; m.hurt = .2; if (o.stun) { m.stun = Math.max(m.stun, o.stun); }
  const a = o.a ?? Math.atan2(m.y - P.y, m.x - P.x), kb = (o.kb ?? 120) * (crit ? 1.4 : 1) * (m.type === 'king' ? .25 : 1); m.kx = Math.cos(a) * kb; m.ky = Math.sin(a) * kb;
  const R = P.role ? ROLES[P.role] : { c: [255, 255, 255] };
  burst(m.x, m.y - 10, KIND[m.type].blood, crit ? 14 : 8, 110, .4, false); burst(m.x, m.y - 10, rgbHex(o.c || R.c), crit ? 10 : 5, 140, .3);
  fx.push({ k: 'flash', x: m.x, y: m.y - 10, r: crit ? 30 : 18, t: 0, life: .16, c: o.c || R.c });
  floats.push({ x: m.x + rnd(-4, 4), y: m.y - 30, text: crit ? dmg + '!' : '' + dmg, c: crit ? '#FFD45E' : '#FFFFFF', life: crit ? 1 : .75, s: crit ? 1.9 : 1.2, vy: -60, pop: 0 });
  hitstop = Math.min(.1, hitstop + (crit ? .07 : .035)); if (crit) { shakeIt(.14, 3); sfx.crit(); } else sfx.hit();
  if (m.hp <= 0) killMob(m);
  return dmg;
}
function killMob(m) {
  m.dead = 0.6; const k = KIND[m.type];
  if (m.type === 'king' || m.type === 'mossboss') {
    const title = m.type === 'mossboss' ? 'Moss Guardian defeated!' : 'King Gloop defeated!';
    dropLoot(m.x, m.y - 10, 8, [8, 18], ['potion', 'heart', 'heart']);
    fx.push({ k: 'beam', x: m.x, y: m.y, t: 0, life: 1.2, c: m.type === 'mossboss' ? [120, 235, 200] : [255, 214, 120], w: 20 });
    shakeIt(.4, 5); toast(title, 'Grab the loot before it disappears.');
  }
  burst(m.x, m.y - 10, k.blood, 22, 150, .6, false); fx.push({ k: 'ring', x: m.x, y: m.y - 4, r0: 4, r1: 28, t: 0, life: .35, c: [255, 255, 255], w: 2 });
  gainXp(k.xp); errand('tkills'); if (Q.i === 3 && m.type === 'gloop') { Q.n++; store.set('eldmere-quest2', Q); if (Q.n >= 3) advance(); }
  if (Q.i === CH2 + 2 && m.type === 'sporecap') { Q.n++; store.set('eldmere-quest2', Q); if (Q.n >= 4) advance(); }
  tip('loot', 'Walk over coins, hearts and potions to pick them up.');
  const n = 1 + (Math.random() < .5 ? 1 : 0);
  for (let i = 0; i < n; i++) loot.push({ kind: 'coin', amt: Math.round(rnd(k.gold[0], k.gold[1])), x: m.x, y: m.y, vx: rnd(-50, 50), vy: rnd(-90, -50), t: 0 });
  if (Math.random() < .22) loot.push({ kind: 'heart', x: m.x, y: m.y, vx: rnd(-40, 40), vy: rnd(-80, -40), t: 0 });
  if (Math.random() < .12) loot.push({ kind: 'potion', x: m.x, y: m.y, vx: rnd(-40, 40), vy: rnd(-80, -40), t: 0 });
}
function melee(a, reach, mult, o = {}) {
  let n = 0; const cx = P.x + Math.cos(a) * 6, cy = P.y - 16 + Math.sin(a) * 6;
  for (const m of mobs) {
    if (m.dead) continue; const dx = m.x - cx, dy = (m.y - 8) - cy, d = Math.hypot(dx, dy);
    const rr = reach + (m.type === 'king' ? 14 : 0);
    if (d < 22 || (d < rr && Math.abs(angDiff(Math.atan2(dy, dx), a)) < (o.arc || 1.3))) { hitMob(m, mult, { ...o, a: Math.atan2(dy, dx) }); n++; }
  }
  hitBreakables((x, y) => { const d = Math.hypot(x - cx, y - cy); return d < 20 || (d < reach && Math.abs(angDiff(Math.atan2(y - cy, x - cx), a)) < (o.arc || 1.3)); });
  return n;
}
function explode(x, y, rad, mult, c, o = {}) {
  fx.push({ k: 'flash', x, y, r: rad * 1.6, t: 0, life: .28, c }); fx.push({ k: 'ring', x, y, r0: 6, r1: rad * 1.15, t: 0, life: .4, c, w: 4, flat: true });
  fx.push({ k: 'ring', x, y, r0: 2, r1: rad * .7, t: 0, life: .3, c: [255, 255, 255], w: 2, flat: true });
  burst(x, y, rgbHex(c), 26, 170, .6); for (let i = 0; i < 10; i++) parts.push({ x: x + rnd(-8, 8), y: y + rnd(-4, 4), vx: rnd(-30, 30), vy: rnd(-40, -10), life: 1.6, c: 'rgba(90,80,100,', g: 0, smoke: true, r: 4 });
  shakeIt(.22, 4); sfx.boom(); hitBreakables((px, py) => Math.hypot(px - x, py - y) < rad);
  for (const m of mobs) { if (m.dead) continue; const d = Math.hypot(m.x - x, m.y - 8 - y); if (d < rad) hitMob(m, mult * (1 - d / rad * .4), { a: Math.atan2(m.y - y, m.x - x), kb: 220, c, stun: o.stun }); }
}
function shoot(kind, a, o) {
  const h = handWorld(), sp = o.sp || 400, fwd = kind === 'arrow' ? 6 : 0;
  shots.push({ kind, x: h.x + Math.cos(a) * fwd, y: h.y + Math.sin(a) * fwd, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a, life: o.life || .8, dmg: o.dmg || 1, r: o.r || 5, trail: [], hit: new Set(), ...o });
}
function handWorld() { const g = LOOK.gender, fc = P.face === 'left' || P.face === 'right' ? 'side' : P.face, h = handAt(g, fc, 3); const hx = P.face === 'left' ? 32 - h[0] : h[0]; return { x: P.x - 16 + hx, y: P.y - 44 + h[1] }; }
// After an attack the weapon stays in hand for a moment (P.stance), then goes back on the back.
function swingAnim(a, dur, kind = 'swing') { P.anim = { kind, t: dur, dur, a }; P.lastAim = a; P.stance = 1.4; }
function castAnim(a, dur) { P.anim = { kind: 'cast', t: dur, dur, a }; P.lastAim = a; P.stance = 1.4; }
function slashFx(a, r, c, big) { fx.push({ k: 'slash', x: P.x, y: P.y - 16, a, r: r * .78, t: 0, life: big ? .24 : .18, c, big }); }
function aimSpot(a, reach) {   // cursor world point clamped to reach (matches dungeon landingSpot)
  if (mouseAt && !touch) {
    const w = toWorld(mouseAt.x, mouseAt.y), dx = w.x - P.x, dy = w.y - (P.y - 10), d = Math.hypot(dx, dy);
    const k = d > reach ? reach / d : 1;
    return { x: P.x + dx * k, y: P.y - 10 + dy * k };
  }
  const m = nearestMob(null);
  return m && Math.hypot(m.x - P.x, m.y - P.y) < reach ? { x: m.x, y: m.y } : { x: P.x + Math.cos(a) * reach * .6, y: P.y + Math.sin(a) * reach * .6 };
}
function moveAngle(fallback) {   // current WASD / joystick direction (matches dungeon moveDir)
  let vx = 0, vy = 0;
  if (keys['a'] || keys['arrowleft']) vx -= 1;
  if (keys['d'] || keys['arrowright']) vx += 1;
  if (keys['w'] || keys['arrowup']) vy -= 1;
  if (keys['s'] || keys['arrowdown']) vy += 1;
  if (joy && Math.hypot(joy.dx, joy.dy) > 12) { vx = joy.dx; vy = joy.dy; }
  return vx || vy ? Math.atan2(vy, vx) : fallback;
}

// ---------------- attacks: what your weapon does
function attack(aimA) {
  if (busy() || P.cds.a > 0 || P.roll || P.dash || P.gift) return;
  started || startGame();
  const R = P.role ? ROLES[P.role] : null;
  const a = aimA ?? autoAim(R && !R.melee ? 220 : 70); faceTo(a);
  if (!R) {   // no weapon yet: a weak punch
    P.cds.a = .45; swingAnim(a, .16, 'punch'); fx.push({ k: 'flash', x: P.x + Math.cos(a) * 16, y: P.y - 18 + Math.sin(a) * 12, r: 10, t: 0, life: .12, c: [255, 255, 255] });
    if (!melee(a, 30, .4, { kb: 90, c: [255, 255, 255] })) sfx.swing();
    tip('unarmed', 'Fists only for now. Lolo Tomas has a real weapon for you.'); return;
  }
  P.cds.a = R.cd[0];
  if (P.role === 'knight') {
    P.combo = (P.combo + 1) % 2;
    swingAnim(a, .2); fx.push({ k: 'slash', x: P.x, y: P.y - 16, a, r: R.melee * .82, t: 0, life: .18, c: [242, 179, 61], big: false, flip: P.combo === 1 }); sfx.swing();
    melee(a, R.melee, 1.05, { kb: 160, arc: 1.35, c: [242, 179, 61] });
  } else if (P.role === 'engineer') {
    swingAnim(a, .18); fx.push({ k: 'slash', x: P.x, y: P.y - 16, a, r: R.melee * .78, t: 0, life: .18, c: [242, 193, 78], big: false }); sfx.clank(); melee(a, R.melee, .95, { kb: 130, c: [242, 193, 78] });
    for (let i = 0; i < 4; i++) parts.push({ x: P.x + Math.cos(a) * 24, y: P.y - 16 + Math.sin(a) * 18, vx: rnd(-80, 80), vy: rnd(-120, -40), life: .35, c: '#FFE6A0', g: 300, glow: true });
  } else if (P.role === 'warden') {
    swingAnim(a, .24, 'smash'); sfx.thud(); shakeIt(.08, 1.5);
    const hx = P.x + Math.cos(a) * 18, hy = P.y - 10 + Math.sin(a) * 14;
    fx.push({ k: 'ring', x: hx, y: hy + 4, r0: 4, r1: 20, t: 0, life: .25, c: [165, 138, 106], w: 3, flat: true });
    shots.push({ kind: 'rock', x: hx, y: hy, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, a, life: .75, dmg: 1.05, r: 7, trail: [], hit: new Set(), pierce: false, spin: 0, kb: 180, c: [165, 138, 106] });
  } else if (P.role === 'archer') { castAnim(a, .18); shoot('arrow', a, { sp: 600, dmg: .95, life: .55, r: 5, c: [140, 224, 90] }); sfx.arrow(); }
  else if (P.role === 'mage') { castAnim(a, .22); shoot('bolt', a, { sp: 440, dmg: 1.05, life: .65, r: 6, c: [242, 165, 65] }); sfx.zap(); fx.push({ k: 'flash', ...handWorld(), r: 16, t: 0, life: .14, c: [242, 165, 65] }); }
  else if (P.role === 'cleric') { castAnim(a, .22); shoot('orb', a, { sp: 320, dmg: .9, life: .85, r: 6, c: [255, 228, 138] }); sfx.chime(); fx.push({ k: 'flash', ...handWorld(), r: 16, t: 0, life: .14, c: [255, 228, 138] }); }
}

// ---------------- skills (Q) and specials (F)
function skill(slot, aimA) {
  if (busy() || P.gift) return;
  if (!P.role) { tip('noskill', 'Skills unlock when you get a weapon from Lolo Tomas.', true); return; }
  if (P.cds[slot] > 0 || P.roll || P.dash) return;
  const R = ROLES[P.role], a = aimA ?? autoAim(240), q = slot === 'q'; P.cds[slot] = R.cd[q ? 1 : 2] * (story.haste ? .85 : 1); started || startGame(); faceTo(a);
  const shout = (t) => floats.push({ x: P.x, y: P.y - 56, text: t, c: R.hex, life: 1, s: 1.4, vy: -30 });
  shout(R.sk[q ? 1 : 2] + '!');
  switch (P.role + (q ? 'Q' : 'F')) {
    case 'knightQ': {   // Shield Bash: blue-white arc shockwave, push back + stun 1s (matches dungeon)
      swingAnim(a, .24); fx.push({ k: 'slash', x: P.x, y: P.y - 16, a, r: 54, t: 0, life: .25, c: [184, 208, 255], big: true }); sfx.thud(); shakeIt(.15, 2.5);
      fx.push({ k: 'flash', x: P.x + Math.cos(a) * 26, y: P.y - 14 + Math.sin(a) * 18, r: 30, t: 0, life: .22, c: [184, 208, 255] });
      burst(P.x + Math.cos(a) * 26, P.y - 14 + Math.sin(a) * 18, '#B8D0FF', 12, 120, .35);
      if (melee(a, 58, 1.3, { stun: 1, kb: 320, arc: 1.05, c: [184, 208, 255] })) sfx.stun();
      break;
    }
    case 'knightF':   // Taunt: 3 expanding gold-orange rings, aggro nearby monsters for 3s (matches dungeon)
      P.taunt = 3; sfx.thud(); shakeIt(.2, 2.5);
      for (let i = 0; i < 3; i++) fx.push({ k: 'ring', x: P.x, y: P.y - 4, r0: 12, r1: 150, t: -i * .12, life: .55, c: [242, 165, 65], w: 4, flat: true });
      burst(P.x, P.y - 12, '#F2A541', 14, 130, .4);
      for (const m of mobs) { if (!m.dead && Math.hypot(m.x - P.x, m.y - P.y) < 180) { m.angry = true; floats.push({ x: m.x, y: m.y - 34, text: '!', c: '#F2A541', life: .9, s: 1.4, vy: -22 }); } }
      break;
    case 'archerQ': {   // Arrow Rain: 2s storm in a teal ring where you aim (matches dungeon)
      const tgt = aimSpot(a, 220);
      zones.push({ k: 'rain', x: tgt.x, y: tgt.y, t: 0, life: 2, every: 0, c: [94, 200, 184] }); castAnim(a, .28); sfx.arrow(); break;
    }
    case 'archerF': {   // Dodge Roll: quick invulnerable roll in movement direction (matches dungeon)
      const dir = moveAngle(a); faceTo(dir);
      P.roll = { t: .25, dur: .25, a: dir, sp: 360 }; P.inv = Math.max(P.inv, .28); sfx.dash();
      burst(P.x, P.y - 4, '#CFC8DE', 8, 60, .35, false); break;
    }
    case 'mageQ': castAnim(a, .3); shoot('fireball', a, { sp: 300, dmg: 2.2, life: 1, r: 9, explode: 54, c: [242, 165, 65] }); sfx.zap(); fx.push({ k: 'flash', ...handWorld(), r: 26, t: 0, life: .2, c: [242, 165, 65] }); break;
    case 'mageF': {   // Meteor Shower: 6 meteors fall where you aim (matches dungeon)
      const tgt = aimSpot(a, 200);
      castAnim(a, .35); zones.push({ k: 'meteors', x: tgt.x, y: tgt.y, t: 0, life: 1.6, every: 0, n: 0, c: [242, 165, 65] }); fx.push({ k: 'beam', x: tgt.x, y: tgt.y, t: 0, life: .5, c: [242, 165, 65], w: 18 }); sfx.boom(); break;
    }
    case 'wardenQ': {   // Boulder Toss: rolling boulder that pierces and knocks every enemy in its path (matches dungeon)
      swingAnim(a, .3, 'smash');
      shots.push({ kind: 'boulder', x: P.x + Math.cos(a) * 14, y: P.y - 6 + Math.sin(a) * 10, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, a, life: 1.4, dmg: 1.8, r: 12, trail: [], hit: new Set(), pierce: true, spin: 0, stun: .35, kb: 240, c: [165, 138, 106] });
      sfx.thud(); break;
    }
    case 'wardenF':   // Quake Stomp: shockwave stuns 1.2s (matches dungeon)
      swingAnim(Math.PI / 2, .3, 'smash'); shakeIt(.4, 5); sfx.boom();
      for (let i = 0; i < 3; i++) fx.push({ k: 'ring', x: P.x, y: P.y - 2, r0: 8, r1: 70 + i * 26, t: -i * .08, life: .45, c: [165, 138, 106], w: 5 - i, flat: true });
      fx.push({ k: 'flash', x: P.x, y: P.y - 6, r: 80, t: 0, life: .28, c: [165, 138, 106] });
      for (let i = 0; i < 24; i++) { const aa = i / 24 * 6.28; parts.push({ x: P.x + Math.cos(aa) * 20, y: P.y + Math.sin(aa) * 10, vx: Math.cos(aa) * 120, vy: Math.sin(aa) * 60 - 40, life: .6, c: '#7A6248', g: 200 }); }
      for (const m of mobs) { if (m.dead) continue; const d = Math.hypot(m.x - P.x, m.y - P.y); if (d < 120) hitMob(m, 1.3, { stun: 1.2, kb: 240, a: Math.atan2(m.y - P.y, m.x - P.x), c: [165, 138, 106] }); }
      break;
    case 'engineerQ': {   // Turret: up to 3, lasts 15s (matches dungeon)
      const own = gadgets.filter((g) => g.kind === 'turret'); if (own.length >= 3) gadgets.splice(gadgets.indexOf(own[0]), 1);
      const x = P.x + Math.cos(a) * 20, y = P.y + Math.sin(a) * 14 + 4;
      gadgets.push({ kind: 'turret', x, y, life: 15, cd: .4, aim: a, build: .4 }); burst(x, y - 8, '#F2C14E', 14, 120, .4); fx.push({ k: 'ring', x, y, r0: 4, r1: 26, t: 0, life: .3, c: [207, 200, 222], w: 2, flat: true }); sfx.clank(); break;
    }
    case 'engineerF': {   // Mine: up to 5, lasts 25s, arms in 0.5s (matches dungeon)
      const own = gadgets.filter((g) => g.kind === 'mine'); if (own.length >= 5) gadgets.splice(gadgets.indexOf(own[0]), 1);
      gadgets.push({ kind: 'mine', x: P.x, y: P.y + 2, life: 25, arm: .5, t: 0 }); burst(P.x, P.y, '#F2C14E', 10, 90, .35); fx.push({ k: 'ring', x: P.x, y: P.y + 2, r0: 4, r1: 24, t: 0, life: .3, c: [207, 200, 222], w: 2, flat: true }); sfx.clank(); break;
    }
    case 'clericQ': {   // Mending Light: golden ring + rising sparkles (matches dungeon)
      const heal = 32 + 3 * (P.lv - 1); P.hp = Math.min(P.max, P.hp + heal); sfx.heal(); castAnim(-Math.PI / 2, .35);
      floats.push({ x: P.x, y: P.y - 44, text: '+' + heal + ' HP', c: '#7EE8C8', life: 1.1, s: 1.5, vy: -40 });
      fx.push({ k: 'beam', x: P.x, y: P.y, t: 0, life: .7, c: [255, 228, 138], w: 20 }); fx.push({ k: 'ring', x: P.x, y: P.y - 2, r0: 10, r1: 95, t: 0, life: .5, c: [255, 228, 138], w: 4, flat: true });
      for (let i = 0; i < 20; i++) parts.push({ x: P.x + rnd(-16, 16), y: P.y + rnd(-4, 2), vx: rnd(-10, 10), vy: rnd(-90, -40), life: .85, c: pick(['#FFE48A', '#FFFFFF', '#7EE8C8']), g: 0, glow: true });
      break;
    }
    case 'clericF':   // Moonlight Blessing: pale-blue/white aura + heals over 6s (matches dungeon)
      P.regen = 6; sfx.heal(); castAnim(-Math.PI / 2, .35);
      fx.push({ k: 'ring', x: P.x, y: P.y - 4, r0: 14, r1: 140, t: 0, life: .7, c: [200, 232, 255], w: 5, flat: true });
      fx.push({ k: 'flash', x: P.x, y: P.y - 18, r: 50, t: 0, life: .35, c: [200, 232, 255] });
      for (let i = 0; i < 24; i++) parts.push({ x: P.x + rnd(-20, 20), y: P.y + rnd(-8, 4), vx: rnd(-12, 12), vy: rnd(-80, -35), life: .9, c: pick(['#C8E8FF', '#FFFFFF', '#7EE8C8']), g: 0, glow: true });
      break;
  }
  updateSkillUI();
}
function drink() {
  if (P.pots <= 0 || P.hp >= P.max || busy()) return; P.pots--; P.hp = Math.min(P.max, P.hp + 40); sfx.drink();
  floats.push({ x: P.x, y: P.y - 48, text: '+40 HP', c: '#8CE05A', life: 1, s: 1.3 }); burst(P.x, P.y - 18, '#E58FB8', 12, 60, .6);
}
function hurtPlayer(dmg, from) {
  if (P.inv > 0 || P.roll || P.dash) return;
  if (P.role === 'warden') dmg = Math.max(1, Math.round(dmg * 0.7));   // Stonewarden passive Thick Skin (matches dungeon)
  if (story.pauldrons) dmg = Math.max(1, Math.round(dmg * 0.8));        // Brannoc's Iron Pauldrons (-20% dmg)
  if (P.shield) { const ab = Math.min(P.shield.hp, dmg); P.shield.hp -= ab; dmg -= ab; fx.push({ k: 'flash', x: P.x, y: P.y - 18, r: 26, t: 0, life: .15, c: [150, 215, 255] }); if (P.shield.hp <= 0) P.shield = null; if (!dmg) { P.inv = .5; return; } }
  P.hp -= dmg; P.inv = 0.9; sfx.hurt(); shakeIt(.18, 3);
  const dx = P.x - from.x, dy = P.y - from.y, d = Math.hypot(dx, dy) || 1; P.kx = dx / d * 160; P.ky = dy / d * 160;
  floats.push({ x: P.x, y: P.y - 48, text: '-' + dmg, c: '#FF7A66', life: .8, s: 1.3 });
  if (P.hp <= 0) faint();
}
function faint() {
  if (inGrotto) exitGrotto();
  const lost = Math.floor(P.gold * .1); P.gold -= lost; P.hp = P.max; P.x = WORLD.spawn.x * T; P.y = WORLD.spawn.y * T; P.inv = 2; P.shield = null;
  toast('You fainted', `Lolo Tomas dragged you back to town${lost ? ` (dropped ${lost} gold)` : ''}.`);
}
let toastT = 0;
const toastQueue = [];
function toast(a, b) { if (toastT > 0 || qbT > 0) { toastQueue.push([a, b]); return; } showToast(a, b); }   // one pop-up at a time
function showToast(a, b) { $('toast').innerHTML = ''; const s = document.createElement('div'); s.textContent = a; const m = document.createElement('small'); m.textContent = b; $('toast').append(s, m); $('toast').style.display = 'block'; toastT = 2.8; }
let tipT = 0; const tipsSeen = store.get('eldmere-tips2', {});
function tip(id, text, again) { if ((tipsSeen[id] && !again) || tipT > 0) return; tipsSeen[id] = 1; store.set('eldmere-tips2', tipsSeen); $('tip').textContent = text; tipT = 4.5; }
