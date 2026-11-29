<script>
{
const WORLD = __WORLD__;
const AV = __AVATAR__;
const SRC = { ground: '__GROUND__', overlay: '__OVERLAY__', mini: '__MINI__', gloop: '__GLOOP__', sporecap: '__SPORECAP__', bat: '__BAT__' };
const T = WORLD.tile, MW = WORLD.w, MH = WORLD.h, WPX = MW * T, WPY = MH * T;
const $ = (id) => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d');
const dark = document.createElement('canvas'), dctx = dark.getContext('2d');
const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
const isBlocked = (tx, ty) => tx < 0 || ty < 0 || tx >= MW || ty >= MH || WORLD.blocked[ty][tx] === '1';
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

// ---------------- screen
let zoom = 2, dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
  dark.width = Math.ceil(cv.width / 2); dark.height = Math.ceil(cv.height / 2);
  const base = Math.max(2, Math.round(Math.min(innerWidth / (22 * T), innerHeight / (13 * T))));
  zoom = Math.max(2 * dpr, Math.round(base * dpr * 1.25));   // a closer camera so the heroes read bigger
  // a phone held sideways is short: pull the camera back so you see about 13 tiles up and down, not 8
  if (innerHeight <= 520) zoom = Math.max(2, Math.round(dpr * Math.min(innerWidth / (22 * T), innerHeight / (13 * T))));
}
addEventListener('resize', resize); resize();
const touch = matchMedia('(pointer: coarse)').matches;
if (touch) { for (const b of document.querySelectorAll('.btn')) b.style.display = 'block'; $('introKeys').textContent = 'Drag on the screen to walk · tap E to talk · Look changes your hero.'; }

// ---------------- the avatar: layers cut from one atlas, recolored and outlined in the browser
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const mixc = (a, b, k) => { const A = hexRgb(a), B = hexRgb(b); return A.map((v, i) => clamp(Math.round(v + (B[i] - v) * k), 0, 255)); };
const deriveChain = (base, chain) => { let c = hexRgb(base); for (const [op, k] of chain) c = mixc(toHex(c), op === 'dark' ? '#0A0610' : '#FFFFFF', k); return c; };
const PAL = {
  skin: ['#FBE3CF', '#F5D3B5', '#F2C9A0', '#E3AE82', '#D29A6C', '#C98E62', '#A86F4A', '#8A5638', '#6A3F28', '#4E2D1E'],
  hair_c: ['#1E1A22', '#3A2A22', '#4A2E1E', '#7A4A2A', '#B87A3A', '#E8C26A', '#F4EBD2', '#C8C4D0', '#C8452E', '#E58FB8', '#B85AC8', '#7A5AC8', '#3E7AC8', '#3EA88E'],
  eye: ['#3A2A1E', '#6A4A2A', '#3E7AC8', '#3EA88E', '#7A5AC8', '#C8452E', '#E8A02E', '#8A8A9A'],
  main: ['#3E6AB8', '#2E4A8A', '#B8402E', '#7A2A3A', '#3E8A4E', '#2E5A3A', '#7A4EA8', '#C88A2E', '#2E8A8A', '#5A5A6A', '#3A3446', '#E8E4DA', '#8A94AE', '#E58FB8'],
  trim: ['#E8C26A', '#F4F0E8', '#C8452E', '#3E7AC8', '#1E1A22', '#3EA88E', '#8A5A34', '#B85AC8'],
  pants: ['#3A3452', '#2A2A34', '#5A3A24', '#4A5A7A', '#6A6A52', '#E8E4DA'],
  boots: ['#5A3A24', '#2A2230', '#8A5A34', '#4A4A5A', '#7A2A2A'],
  acc_c: ['#B8402E', '#2E4A8A', '#3A3446', '#E8C26A', '#3E8A4E', '#7A4EA8', '#E8E4F0', '#E58FB8'],
  hat_c: ['#3A3446', '#C8302A', '#3E6AB8', '#F4F0E8', '#E8C26A', '#2E6A6A', '#7A4EA8', '#E58FB8'],
};
const NAMES = {
  spiky: 'Spiky', short: 'Short', messy: 'Messy', swept: 'Swept', fluffy: 'Fluffy', wolf: 'Wolf cut',
  curly: 'Curly', mohawk: 'Mohawk', parted: 'Parted', topknot: 'Top knot', wavy: 'Wavy', hime: 'Princess cut', spacebuns: 'Space buns', curls: 'Big curls',
  ninja: 'Ninja', jacket: 'Jacket', overalls: 'Overalls', kimono: 'Kimono', sailor: 'Sailor',
  long: 'Long', bob: 'Bob', twintails: 'Twin tails', ponytail: 'Ponytail', sidetail: 'Side tail', bun: 'Bun', braid: 'Braid', pixie: 'Pixie',
  round: 'Round', sparkle: 'Sparkle', sharp: 'Sharp', happy: 'Happy', sleepy: 'Sleepy',
  tunic: 'Tunic', armor: 'Armor', robe: 'Robe', coat: 'Long coat', hoodie: 'Hoodie', ranger: 'Ranger', vest: 'Vest', noble: 'Noble', dress: 'Dress', battle: 'Battle skirt',
  none: 'None', cape: 'Cape', scarf: 'Scarf', beanie: 'Beanie', bandana: 'Bandana', hood: 'Hood', cap: 'Cap', cat: 'Cat ears',
};
// ready-made looks, eight per category
const PRESETS = {
  boy: [
    ['Squire', { hair: 'spiky', hair_c: '#C8452E', eyes: 'sharp', fit: 'armor', main: '#8A94AE', trim: '#E8C26A', acc: 'cape', acc_c: '#2E4A8A', hat: 'none', hat_c: '#3A3446', skin: '#F2C9A0', eye: '#3E7AC8', pants: '#3A3452', boots: '#5A3A24' }],
    ['Ranger', { hair: 'messy', hair_c: '#7A4A2A', eyes: 'sharp', fit: 'ranger', main: '#3E8A4E', trim: '#8A5A34', acc: 'none', acc_c: '#2E5A3A', hat: 'hood', hat_c: '#2E6A6A', skin: '#D29A6C', eye: '#3EA88E', pants: '#5A3A24', boots: '#2A2230' }],
    ['Scholar', { hair: 'swept', hair_c: '#E8C26A', eyes: 'round', fit: 'robe', main: '#2E4A8A', trim: '#E8C26A', acc: 'none', acc_c: '#B8402E', hat: 'none', hat_c: '#3A3446', skin: '#F5D3B5', eye: '#7A5AC8', pants: '#3A3452', boots: '#5A3A24' }],
    ['Drifter', { hair: 'wolf', hair_c: '#1E1A22', eyes: 'sharp', fit: 'coat', main: '#3A3446', trim: '#F4F0E8', acc: 'scarf', acc_c: '#B8402E', hat: 'none', hat_c: '#3A3446', skin: '#E3AE82', eye: '#C8452E', pants: '#2A2A34', boots: '#2A2230' }],
    ['Street', { hair: 'spiky', hair_c: '#3EA8A8', eyes: 'round', fit: 'hoodie', main: '#7A4EA8', trim: '#F4F0E8', acc: 'none', acc_c: '#B8402E', hat: 'beanie', hat_c: '#3A3446', skin: '#F2C9A0', eye: '#3EA88E', pants: '#4A5A7A', boots: '#E8E4DA' }],
    ['Noble', { hair: 'short', hair_c: '#F4EBD2', eyes: 'sparkle', fit: 'noble', main: '#7A2A3A', trim: '#E8C26A', acc: 'cape', acc_c: '#7A2A3A', hat: 'none', hat_c: '#3A3446', skin: '#FBE3CF', eye: '#3E7AC8', pants: '#E8E4DA', boots: '#2A2230' }],
    ['Smith', { hair: 'fluffy', hair_c: '#E8C26A', eyes: 'happy', fit: 'vest', main: '#5A3A24', trim: '#E8E4DA', acc: 'none', acc_c: '#B8402E', hat: 'bandana', hat_c: '#C8302A', skin: '#8A5638', eye: '#6A4A2A', pants: '#6A6A52', boots: '#8A5A34' }],
    ['Rookie', { hair: 'short', hair_c: '#C8452E', eyes: 'round', fit: 'tunic', main: '#B8402E', trim: '#E8C26A', acc: 'none', acc_c: '#B8402E', hat: 'cap', hat_c: '#3E6AB8', skin: '#F2C9A0', eye: '#3E7AC8', pants: '#3A3452', boots: '#5A3A24' }],
  ],
  girl: [
    ['Sunny', { hair: 'long', hair_c: '#4A2E1E', eyes: 'sparkle', fit: 'dress', main: '#B8402E', trim: '#F4F0E8', acc: 'none', acc_c: '#B8402E', hat: 'none', hat_c: '#3A3446', skin: '#F2C9A0', eye: '#3EA88E', pants: '#3A3452', boots: '#5A3A24' }],
    ['Valkyrie', { hair: 'ponytail', hair_c: '#E8C26A', eyes: 'sharp', fit: 'armor', main: '#8A94AE', trim: '#3E7AC8', acc: 'cape', acc_c: '#2E4A8A', hat: 'none', hat_c: '#3A3446', skin: '#F5D3B5', eye: '#3E7AC8', pants: '#3A3452', boots: '#4A4A5A' }],
    ['Kitty', { hair: 'twintails', hair_c: '#E58FB8', eyes: 'sparkle', fit: 'battle', main: '#3E8A4E', trim: '#E8C26A', acc: 'none', acc_c: '#B8402E', hat: 'cat', hat_c: '#F4F0E8', skin: '#FBE3CF', eye: '#C8452E', pants: '#3A3452', boots: '#5A3A24' }],
    ['Shadow', { hair: 'long', hair_c: '#2A2430', eyes: 'sharp', fit: 'coat', main: '#2A2430', trim: '#5A5A6A', acc: 'scarf', acc_c: '#B8402E', hat: 'none', hat_c: '#3A3446', skin: '#F2C9A0', eye: '#3A3A4A', pants: '#2A2A34', boots: '#2A2230' }],
    ['Bandit', { hair: 'long', hair_c: '#4A3AB8', eyes: 'happy', fit: 'ranger', main: '#6A5A9A', trim: '#E8C26A', acc: 'none', acc_c: '#B8402E', hat: 'bandana', hat_c: '#C8302A', skin: '#E3AE82', eye: '#7A5AC8', pants: '#3A3452', boots: '#5A3A24' }],
    ['Mystic', { hair: 'bob', hair_c: '#2E4EA8', eyes: 'happy', fit: 'robe', main: '#2A2430', trim: '#E8C26A', acc: 'none', acc_c: '#B8402E', hat: 'hood', hat_c: '#3E6AB8', skin: '#F5D3B5', eye: '#3E7AC8', pants: '#3A3452', boots: '#5A3A24' }],
    ['Frost', { hair: 'sidetail', hair_c: '#F4EBD2', eyes: 'round', fit: 'tunic', main: '#3E6AB8', trim: '#F4F0E8', acc: 'cape', acc_c: '#E8E4F0', hat: 'none', hat_c: '#3A3446', skin: '#FBE3CF', eye: '#3EA88E', pants: '#3A3452', boots: '#5A3A24' }],
    ['Bloom', { hair: 'bun', hair_c: '#B87A3A', eyes: 'sparkle', fit: 'hoodie', main: '#E8E4DA', trim: '#E58FB8', acc: 'none', acc_c: '#B8402E', hat: 'none', hat_c: '#3A3446', skin: '#C98E62', eye: '#3EA88E', pants: '#E58FB8', boots: '#E8E4DA' }],
  ],
};
let LOOK = store.get('eldmere-look4', null) || { gender: 'boy', boy: { ...PRESETS.boy[0][1] }, girl: { ...PRESETS.girl[0][1] } };
const curLook = () => ({ gender: LOOK.gender, ...LOOK[LOOK.gender] });
let ATLAS = null, WEAP = null;
// Stack the layers in order, swap the key colors for the chosen ones, then outline the whole figure.
function composeAvatar(lk, facing, f) {
  const c = document.createElement('canvas'); c.width = 34; c.height = 48;
  const x = c.getContext('2d', { willReadFrequently: true });
  const g = lk.gender, acc = lk.acc || 'none', hat = lk.hat || 'none', fr = (p) => `${p}|${acc}|${facing}|${f}`;
  const order = [acc !== 'none' && fr('accB'), `hairB|${lk.hair}|${facing}`, `body|${g}|${facing}|${f}`, `fit|${g}|${lk.fit}|${facing}|${f}`, `head|${facing}`,
    facing !== 'up' && `eyes|${lk.eyes}|${facing}`, lk.beard && facing !== 'up' && `beard|${facing}`, acc !== 'none' && fr('accM'),
    `hairF|${lk.hair}|${facing}`, hat !== 'none' && `hat|${hat}|${facing}`, acc !== 'none' && fr('accF')];
  for (const k of order) {
    if (!k || !(k in AV.index)) continue;
    const i = AV.index[k]; x.drawImage(ATLAS, (i % AV.cols) * 32, Math.floor(i / AV.cols) * 46, 32, 46, 1, 1, 32, 46);
  }
  const d = x.getImageData(0, 0, 34, 48), px = d.data;
  const base = { skin: lk.skin, hair: lk.hair_c, main: lk.main, trim: lk.trim, pants: lk.pants, boots: lk.boots, eye: lk.eye, acc: lk.acc_c || '#B8402E', hat: lk.hat_c || '#3A3446' }, memo = {};
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const h = toHex([px[i], px[i + 1], px[i + 2]]).toUpperCase(), k = AV.keys[h]; if (!k) continue;
    const o = memo[h] || (memo[h] = deriveChain(base[k[0]], k[1])); px[i] = o[0]; px[i + 1] = o[1]; px[i + 2] = o[2];
  }
  const solid = new Uint8Array(34 * 48); for (let i = 0; i < solid.length; i++) solid[i] = px[i * 4 + 3] ? 1 : 0;
  for (let y = 0; y < 48; y++) for (let xx = 0; xx < 34; xx++) {
    const i = y * 34 + xx; if (solid[i]) continue;
    if ((xx > 0 && solid[i - 1]) || (xx < 33 && solid[i + 1]) || (y > 0 && solid[i - 34]) || (y < 47 && solid[i + 34])) { px[i * 4] = 26; px[i * 4 + 1] = 20; px[i * 4 + 2] = 36; px[i * 4 + 3] = 255; }
  }
  x.putImageData(d, 0, 0); return c;
}
function frameSet(lk) { const s = {}; for (const fc of ['down', 'side', 'up']) s[fc] = [0, 1, 2, 3].map((f) => composeAvatar(lk, fc, f)); return s; }
let heroFrames = null;
function buildHero() { heroFrames = frameSet(curLook()); refreshPortrait(); }
const handAt = (g, fc, f) => AV.hands[`${g}|${fc}|${f}`];
