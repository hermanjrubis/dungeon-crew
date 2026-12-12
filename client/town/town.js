// Eldmere: the walk-around town and fields. Built by tools/town/build.py from tools/town/src; edit those, not this file.
(async () => {
const [WORLD, AV] = await Promise.all(['data/world.json', 'data/avatar.json'].map((u) => fetch(u).then((r) => r.json())));
const SRC = { ground: 'data/ground.webp', overlay: 'data/overlay.webp', mini: 'data/minimap.png', gloop: '../assets/gloop-sheet.png', sporecap: '../assets/sporecap-sheet.png', bat: '../assets/bat-sheet.png' };
const T = WORLD.tile, MW = WORLD.w, MH = WORLD.h, WPX = MW * T, WPY = MH * T;
const $ = (id) => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d');
const dark = document.createElement('canvas'), dctx = dark.getContext('2d');
// Load a picture. A failed one becomes an empty picture so the town still starts.
const load = (src) => new Promise((ok) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => { const c = document.createElement('canvas'); c.width = c.height = 1; ok(c); };
  i.src = src;
});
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
  afro: 'Afro', buzz: 'Buzz cut', undercut: 'Undercut', longtail: 'Long tail', drills: 'Drill curls', fierce: 'Fierce', wide: 'Wide',
  crown: 'Crown', witch: 'Witch hat', helmet: 'Helmet', headband: 'Headband', flower: 'Flower', glasses: 'Glasses', eyepatch: 'Eye patch', mask: 'Cloth mask',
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
// The layers are stacked and recolored in shared/avatar.js (the dungeon draws heroes with it too).
function composeAvatar(lk, facing, f) { return DC.avatar.compose(AV, ATLAS, lk, facing, f); }
function frameSet(lk) { const s = {}; for (const fc of ['down', 'side', 'up']) s[fc] = [0, 1, 2, 3].map((f) => composeAvatar(lk, fc, f)); return s; }
let heroFrames = null;
function buildHero() { heroFrames = frameSet(curLook()); refreshPortrait(); }
const handAt = (g, fc, f) => AV.hands[`${g}|${fc}|${f}`];

// ---------------- sound (tiny synth, starts on first input)
let AC = null;
function beep(f, d = 0.08, type = 'square', v = 0.05, slide = 0, delay = 0) {
  if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(sfxOut()); o.start(t); o.stop(t + d + 0.02);
}
function noise(d = .2, v = .08, f = 800) {
  if (!AC) return; const n = AC.sampleRate * d, b = AC.createBuffer(1, n, AC.sampleRate), ch = b.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; fl.type = 'lowpass'; fl.frequency.value = f; g.gain.value = v;
  s.connect(fl).connect(g).connect(sfxOut()); s.start();
}
const sfx = {
  level: () => { [523, 659, 784, 1047].forEach((f, i) => beep(f, .1, 'square', .035, 0, i * .07)); },
  swing: () => { noise(.1, .035, 1600); }, hit: () => beep(180, .09, 'square', .05, -80), crit: () => { beep(880, .08, 'square', .04, 400); beep(220, .14, 'sawtooth', .05, -120); },
  coin: () => { beep(988, .06, 'square', .035); beep(1319, .08, 'square', .035, 0, .06); }, hurt: () => beep(140, .16, 'sawtooth', .05, -60), drink: () => beep(400, .2, 'sine', .05, 300), talk: () => beep(660, .04, 'triangle', .03),
  arrow: () => { beep(900, .06, 'triangle', .03, -500); noise(.05, .03, 4000); }, zap: () => { beep(300, .12, 'sawtooth', .035, 500); }, chime: () => { beep(1046, .1, 'sine', .04); beep(1568, .14, 'sine', .03, 0, .05); },
  thud: () => { beep(90, .18, 'square', .06, -40); noise(.15, .06, 500); }, clank: () => { beep(700, .05, 'square', .03, -200); beep(1400, .05, 'square', .02, 0, .02); },
  boom: () => { noise(.45, .12, 700); beep(70, .35, 'sawtooth', .06, -30); }, heal: () => { [660, 880, 1175].forEach((f, i) => beep(f, .16, 'sine', .035, 0, i * .06)); },
  stun: () => { beep(1200, .05, 'square', .025); beep(1500, .05, 'square', .025, 0, .05); }, dash: () => { noise(.18, .06, 2500); beep(300, .12, 'triangle', .03, 300); },
  gift: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => beep(f, .18, 'triangle', .04, 0, i * .09)); },
};
// Recorded sounds (Kenney's CC0 packs, the same ones the dungeon uses) replace the code-made
// ones once they've loaded; until then, or if one fails, the beeps above play.
const TAKES = { hit: ['hit1', 'hit2', 'hit3'], crit: ['crit1', 'crit2'], coin: ['coins2'], hurt: ['hurt1', 'hurt2'],
  thud: ['thud1', 'thud2'], clank: ['clink1', 'clink2', 'clink3'], boom: ['boom1', 'boom2', 'boom3'], dash: ['cloth1', 'cloth2', 'cloth3'], step: ['step1', 'step2', 'step3', 'step4'] };
const TAKE_VOL = { hit: .65, crit: 1.1, coin: .8, hurt: 1.0, thud: .9, clank: .7, boom: 1.1, dash: .9, step: .2 };
const takeBuf = new Map();
function loadTakes() {
  const ext = document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
  for (const f of new Set(Object.values(TAKES).flat())) {
    fetch(`../assets/sfx/${f}.${ext}`).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(f))
      .then((d) => new Promise((ok, no) => AC.decodeAudioData(d, ok, no))).then((b) => takeBuf.set(f, b)).catch(() => {});
  }
}
for (const k of Object.keys(TAKES)) {
  const beeps = sfx[k] || (() => {});
  sfx[k] = () => {
    if (!AC) return;
    const list = TAKES[k], b = takeBuf.get(list[Math.floor(Math.random() * list.length)]);
    if (!b) return beeps();
    const src = AC.createBufferSource(), g = AC.createGain();
    src.buffer = b; src.playbackRate.value = .97 + Math.random() * .06; g.gain.value = TAKE_VOL[k];
    src.connect(g).connect(sfxOut()); src.start();
  };
}
const unlock = () => { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); loadTakes(); } catch (e) {} };
// The game's Settings (Mute, Effects volume) apply here too: they live in localStorage, which this page shares.
let SFX_OUT = null;
const readPref = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
function sfxLevel() { return readPref('dc-muted', false) ? 0 : Math.max(0, Math.min(1, Number(readPref('dc-volume', 0.7)))) / 0.7; }
function sfxOut() {
  if (!SFX_OUT) {   // a gentle limiter so many sounds at once never crackle
    SFX_OUT = AC.createGain(); SFX_OUT.gain.value = sfxLevel();
    const lim = AC.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = .003; lim.release.value = .15;
    SFX_OUT.connect(lim).connect(AC.destination);
  }
  return SFX_OUT;
}
let shakeOn = readPref('dc-pref-shake', true);
function refreshPrefs() { shakeOn = readPref('dc-pref-shake', true); if (SFX_OUT) SFX_OUT.gain.setValueAtTime(sfxLevel(), AC.currentTime); }
window.addEventListener('storage', refreshPrefs);
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || !e.data) return;
  if (e.data.type === 'dc:prefs') refreshPrefs();
  if (e.data.type === 'dc:reset-town') restartingTown = true;
});

// Ambient morning (songbirds + dawn rooster) and night (kuliglig/crickets + distant owl) soundscapes.
let ambT = 1.2, ambRareT = 10;
function playCricket(vol) {
  if (!AC || AC.state !== 'running') return;
  const now = AC.currentTime, base = 4250 + Math.random() * 520, pulses = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < pulses; i++) {
    const t0 = now + i * 0.062;
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(base, t0);
    o.frequency.linearRampToValueAtTime(base + 140, t0 + 0.018);
    o.frequency.linearRampToValueAtTime(base - 60, t0 + 0.042);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.046);
    o.connect(g).connect(sfxOut());
    o.start(t0); o.stop(t0 + 0.052);
  }
}
function playOwl(vol) {
  if (!AC || AC.state !== 'running') return;
  const now = AC.currentTime;
  for (const [off, f1, f2, dur] of [[0, 400, 360, 0.24], [0.34, 375, 315, 0.42]]) {
    const t0 = now + off, o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f1, t0);
    o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(sfxOut());
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
}
function playBird(vol) {
  if (!AC || AC.state !== 'running') return;
  const now = AC.currentTime, notes = 2 + Math.floor(Math.random() * 2), base = 2400 + Math.random() * 1100;
  for (let i = 0; i < notes; i++) {
    const t0 = now + i * (0.095 + Math.random() * 0.04), dur = 0.075 + Math.random() * 0.04;
    const f1 = base + i * 240 + (Math.random() - 0.5) * 260, f2 = f1 + (Math.random() < 0.65 ? 520 : -380);
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f1, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(900, f2), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(sfxOut());
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
}
function playRooster(vol) {
  if (!AC || AC.state !== 'running') return;
  const now = AC.currentTime;
  for (const [off, f1, f2, dur] of [[0, 680, 960, 0.14], [0.16, 980, 1180, 0.16], [0.34, 1140, 820, 0.38]]) {
    const t0 = now + off, o = AC.createOscillator(), g = AC.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f1, t0);
    o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(sfxOut());
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
}
function updateAmbientAudio(dt) {
  if (!AC || AC.state !== 'running' || document.hidden || !started) return;
  const n = night(), h = (clock % 1440) / 60;
  ambT -= dt; ambRareT -= dt;
  if (n >= 0.45) {
    if (ambT <= 0) {
      playCricket(0.016 + 0.014 * n);
      ambT = 1.1 + Math.random() * 1.9;
    }
    if (ambRareT <= 0 && n > 0.7) {
      playOwl(0.018 * n);
      ambRareT = 14 + Math.random() * 12;
    }
  } else {
    const morning = h >= 5.5 && h <= 11.5;
    if (ambT <= 0) {
      playBird(morning ? 0.022 : 0.015);
      ambT = morning ? (1.8 + Math.random() * 2.6) : (3.5 + Math.random() * 4.0);
    }
    if (ambRareT <= 0 && h >= 5.5 && h <= 7.5) {
      playRooster(0.016);
      ambRareT = 18 + Math.random() * 10;
    }
  }
}

// ---------------- state
const P = { x: WORLD.spawn.x * T, y: WORLD.spawn.y * T, face: 'down', moving: false, t: 0, hp: 100, max: 100, lv: 1, xp: 0, gold: store.get('eldmere-gold', 0), pots: 2, inv: 0, kx: 0, ky: 0,
  role: store.get('eldmere-role', null), cds: { a: 0, q: 0, f: 0 }, anim: null, combo: 0, comboT: 0, dash: null, roll: null, taunt: 0, shield: null, regen: 0, gift: null, ghosts: [] };
const keys = {};
let joy = null, dialog = null, showMap = !touch, started = false, lookOpen = false, rolesOpen = false, cutsceneOpen = false, hitstop = 0;
let clock = 16 * 60, fast = false;          // minutes since midnight; a full day takes 6 real minutes
const cam = { x: P.x, y: P.y }, shake = { t: 0, m: 2 };
const mobs = [], loot = [], parts = [], floats = [], fx = [], shots = [], gadgets = [], zones = [];
const busy = () => dialog || lookOpen || rolesOpen || bigOpen || partyOpen || journalOpen || shopOpen || cutsceneOpen;

// ---------------- progression (balancing formulas)
// XP to reach the next level: 20 * L^1.5  ->  20, 57, 104, 160, 224 ...
// Max HP: 90 + 10 * L.  Weapon power: 10 + 3 * (L - 1); each attack or skill multiplies it.  Crits: 15%, double damage.
const xpNext = (L) => Math.round(20 * Math.pow(L, 1.5));
const power = () => (10 + 3 * (P.lv - 1)) * (1 + 0.18 * (story.wlv || (story.sharp ? 1 : 0))) * (story.whetstone ? 1.15 : 1);   // Brannoc's forge (+1..+5) + Vessa's whetstone
const maxHpFor = (lv) => 90 + 10 * lv + (story.vest ? 25 : 0);
function gainXp(n) {
  P.xp += n; floats.push({ x: P.x + 12, y: P.y - 54, text: '+' + n + ' XP', c: '#9AD7F0', life: .9, s: 1 });
  const was = P.lv;
  while (P.xp >= xpNext(P.lv)) {
    P.xp -= xpNext(P.lv); P.lv++; P.max = maxHpFor(P.lv); P.hp = P.max;
    for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28; parts.push({ x: P.x, y: P.y - 20, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, life: .8, c: pick(['#F2C14E', '#FFF2A8', '#9AD7F0']), g: 0, glow: true }); }
    fx.push({ k: 'beam', x: P.x, y: P.y, t: 0, life: .9, c: [255, 220, 120], w: 16 });
  }
  if (P.lv > was) { toast('Level ' + P.lv + '!', (P.lv - was > 1 ? `Up ${P.lv - was} levels! ` : '') + `+${10 * (P.lv - was)} max HP and stronger attacks. Fully healed.`); sfx.level(); }
  store.set('eldmere-prog', { lv: P.lv, xp: P.xp });
}
{ const pg = store.get('eldmere-prog', null); if (pg) { P.lv = pg.lv; P.xp = pg.xp; P.max = 90 + 10 * P.lv; P.hp = P.max; } }
// Restore live town position, HP, potions and clock after a refresh or accidental close.
{
  const st = store.get('eldmere-state', null);
  if (st && Number.isFinite(st.x) && Number.isFinite(st.y)) {
    const tx = Math.floor(st.x / T), ty = Math.floor(st.y / T);
    if (!isBlocked(tx, ty)) { P.x = st.x; P.y = st.y; }
    if (Number.isFinite(st.hp) && st.hp > 0) P.hp = Math.min(P.max, st.hp);
    if (Number.isFinite(st.pots) && st.pots >= 0) P.pots = Math.min(99, Math.floor(st.pots));
    if (Number.isFinite(st.clock)) clock = st.clock;
  }
}
let townCacheT = 0, restartingTown = false;
function saveTownState() {
  if (restartingTown) return;
  const sx = inGrotto && grottoSaved ? grottoSaved.x : P.x;
  const sy = inGrotto && grottoSaved ? grottoSaved.y : P.y;
  store.set('eldmere-state', { x: Math.round(sx), y: Math.round(sy), hp: Math.ceil(P.hp), pots: P.pots, clock: Math.round(clock) });
  store.set('eldmere-gold', P.gold);
  if (typeof toParent === 'function') toParent({ type: 'dc:cache-sync' });
}
window.addEventListener('pagehide', saveTownState);
window.addEventListener('beforeunload', saveTownState);

// ---------------- roles: the weapon you get at the Circle of Callings decides how you fight (synced with shared/data.js)
const ROLES = {
  knight: { name: 'Knight', weapon: 'sword', wname: 'Oathsteel Sword', tag: 'Close range · tough', c: [255, 214, 120], hex: '#F2C14E', cd: [.4, 6, 12], speedMul: 1.0, melee: 46,
    sk: ['Slash', 'Shield Bash', 'Taunt'], atk: 'Fast sword slash in a wide arc', q: 'Hit, push back and stun enemies in front', f: 'Nearby enemies attack only you for 3s' },
  archer: { name: 'Archer', weapon: 'bow', wname: 'Windstring Bow', tag: 'Long range · fast', c: [170, 240, 140], hex: '#8CE05A', cd: [.32, 10, 4], speedMul: 1.28,
    sk: ['Arrow', 'Arrow Rain', 'Dodge Roll'], atk: 'Fast arrows that fly far', q: 'Arrows fall on a circle where you aim for 2s', f: 'Quick roll in your move direction; untouchable while rolling' },
  mage: { name: 'Mage', weapon: 'staff', wname: 'Ember Staff', tag: 'Range · big area damage', c: [255, 150, 60], hex: '#FF8A2A', cd: [.48, 3, 12], speedMul: 1.12,
    sk: ['Fire Bolt', 'Fireball', 'Meteor Shower'], atk: 'Fire bolts', q: 'A fireball that explodes on a group', f: 'Six fireballs fall where you aim' },
  warden: { name: 'Warden', weapon: 'hammer', wname: 'Stonewake Hammer', tag: 'Close range · stuns', c: [120, 235, 160], hex: '#5EC88A', cd: [.56, 8, 12], speedMul: 0.88, melee: 42,
    sk: ['Smash', 'Boulder Toss', 'Quake Stomp'], atk: 'Hammer smash that sends a rock rolling', q: 'Roll a huge boulder that knocks and stuns enemies in its path', f: 'A shockwave that stuns everything around you' },
  engineer: { name: 'Engineer', weapon: 'wrench', wname: 'Gearbreaker Wrench', tag: 'Gadgets · traps', c: [255, 205, 100], hex: '#E8C878', cd: [.36, 6, 2.5], speedMul: 1.1, melee: 40,
    sk: ['Wrench', 'Turret', 'Mine'], atk: 'Quick wrench swings', q: 'Build a turret that shoots for you (up to 3)', f: 'Drop a mine that blows up on contact (up to 5)' },
  cleric: { name: 'Cleric', weapon: 'holy', wname: 'Moonlit Staff', tag: 'Healing · support', c: [150, 215, 255], hex: '#7AC8F0', cd: [.4, 6, 30], speedMul: 1.1,
    sk: ['Light Orb', 'Mending Light', 'Moonlight Blessing'], atk: 'Radiant orbs of light', q: 'Heal yourself and nearby allies', f: 'Radiant light heals you and nearby allies for 6s' },
};
const ROLE_ORDER = ['knight', 'archer', 'mage', 'warden', 'engineer', 'cleric'];
// the Circle of Callings on Starfall Hill: six pedestals around the sealed Rift Gate (tile coordinates)
const PEDS = [[44.5, 10.6], [43.5, 8.1], [45, 5.8], [52, 5.8], [53.5, 8.1], [52.5, 10.6]].map(([x, y], i) => ({ role: ROLE_ORDER[i], x: x * T, y: y * T }));
const CIRCLE = { x: 48.5 * T, y: 10.2 * T };
function weaponIcon(name, size = 24) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  const [i] = AV.wpiv[name]; x.drawImage(WEAP, i * 24, 0, 24, 24, 0, 0, size, size); return c;
}

// ---------------- Lolo Tomas walks you to the Circle
const LOLO_I = WORLD.npcs.findIndex((n) => n.name === 'Lolo Tomas');
const LOLO = { hx: WORLD.npcs[LOLO_I].x * T + 12, hy: WORLD.npcs[LOLO_I].y * T + 22, x: 0, y: 0, face: 'down', state: 'home', path: [], t: 0, moving: false, say: '', sayT: 0, frames: null };
LOLO.x = LOLO.hx; LOLO.y = LOLO.hy;
const LOLO_SPOT = { x: 48.5 * T, y: 11.7 * T };
function findPath(sx, sy, tx, ty) {
  const key = (x, y) => y * MW + x, prev = new Map([[key(sx, sy), -1]]), q = [[sx, sy]];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (q.length) {
    const [x, y] = q.shift(); if (x === tx && y === ty) break;
    for (const [dx, dy] of dirs) {
      const nx = x + dx, ny = y + dy; if (isBlocked(nx, ny) || prev.has(key(nx, ny))) continue;
      if (dx && dy && (isBlocked(x + dx, y) || isBlocked(x, y + dy))) continue;
      prev.set(key(nx, ny), key(x, y)); q.push([nx, ny]);
    }
  }
  const out = []; let k = key(tx, ty); if (!prev.has(k)) return out;
  while (k !== -1) { out.unshift({ x: (k % MW) * T + 12, y: Math.floor(k / MW) * T + 14 }); k = prev.get(k); }
  return out;
}
function loloGo(x, y, state) { LOLO.path = findPath(Math.floor(LOLO.x / T), Math.floor((LOLO.y - 4) / T), Math.floor(x / T), Math.floor(y / T)); LOLO.path.push({ x, y }); LOLO.state = state; }
function loloSay(t, d = 2.4) { LOLO.say = t; LOLO.sayT = d; }

// ---------------- the guided first quest
const npcAt = (name) => { if (name === 'Lolo Tomas') return { x: LOLO.x, y: LOLO.y - 18 }; const n = WORLD.npcs.find((q) => q.name === name); return { x: n.x * T + 12, y: n.y * T + 4 }; };
const QUESTS = [
  { text: () => 'Talk to Lolo Tomas', hint: 'He is the old man by the big well in the middle of town.', key: 'talk', target: () => npcAt('Lolo Tomas') },
  { text: () => 'Follow Lolo Tomas', hint: 'He is walking to Starfall Hill, north of town. Stay close to him.', target: () => npcAt('Lolo Tomas') },
  { text: () => 'Choose your weapon', hint: 'Walk up to one of the six glowing weapons on the hill and press E.', key: 'pick', target: () => (P.role ? null : CIRCLE) },
  { prog: () => Q.n / 3, hint: 'Purple slimes hop around in the grass south of town. Attack them!', text: () => `Defeat 3 slimes (${Q.n}/3)`, target: () => nearestMob('gloop') || { x: 30 * T, y: 46 * T } },
  { prog: () => Math.min(1, Q.n / 30), hint: 'Defeat monsters, then walk over the coins they drop.', text: () => `Collect 30 gold (${Math.min(30, Q.n)}/30)`, target: () => nearestLoot() || nearestMob() || { x: 30 * T, y: 46 * T } },
  { text: () => 'Report to Guildmaster Maren', hint: 'She stands in front of the big blue-roof Guild Hall, north side of the plaza.', key: 'talk', target: () => npcAt('Guildmaster Maren') },
  { text: () => 'Find the Mossy Grotto', hint: 'Follow the dirt path west into Whisperwood forest and look for a cave.', key: 'look', target: () => ({ x: 12.5 * T, y: 12.6 * T }) },
  { text: () => 'Look down the Deepwell', hint: 'Walk to the big well in the middle of town and press E to look down.', key: 'look', target: () => ({ x: 48.5 * T, y: 33.2 * T }) },
  // Chapter 1: The Gloop Mother (story, dialog and errands live in part9.js)
  { text: () => 'Report to Guildmaster Maren', hint: 'You came back from the Deepwell. Maren is in front of the Guild Hall and wants to hear about it.', key: 'talk', target: () => npcAt('Guildmaster Maren') },
  { prog: () => Math.min(1, P.gold / SHARP_COST), text: () => P.gold >= SHARP_COST ? 'Get your weapon sharpened at the Forge' : `Save ${SHARP_COST} gold for Brannoc (${P.gold}/${SHARP_COST})`, hint: 'Brannoc\'s forge is east of the plaza, with the orange glow. Monsters drop gold.', key: 'talk', target: () => (P.gold >= SHARP_COST ? npcAt('Brannoc') : nearestLoot() || nearestMob() || npcAt('Brannoc')) },
  { prog: () => Q.n / 3, text: () => `Pick 3 glowing herbs (${Q.n}/3)`, hint: 'Green glowing herbs grow all around Eldmere. Walk over one to pick it.', target: () => nearestHerb() },
  { text: () => 'Bring the herbs to Sister Lio', hint: 'She is at the Moon Chapel, south-west of the plaza.', key: 'talk', target: () => npcAt('Sister Lio') },
  { text: () => 'Defeat the Gloop Mother', hint: 'Press E at the Deepwell and choose Go down alone: the Sunken Cellar. She waits in the last room.', key: 'look', target: () => ({ x: 48.5 * T, y: 33.2 * T }) },
  { text: () => 'Bring the Heart Shard to Maren', hint: 'Maren is in front of the Guild Hall, right behind the Deepwell.', key: 'talk', target: () => npcAt('Guildmaster Maren') },
  // Chapter 2: The Spore Queen
  { text: () => 'Talk to Guildmaster Maren', hint: 'The Guild has news about the next Heart Shard. Maren is in front of the Guild Hall.', key: 'talk', target: () => npcAt('Guildmaster Maren') },
  { text: () => 'Visit Farmer Tess', hint: 'Her farm is east of town, over the river bridge.', key: 'talk', target: () => npcAt('Farmer Tess') },
  { prog: () => Q.n / 4, text: () => `Defeat 4 sporecaps (${Q.n}/4)`, hint: 'Sporecaps are the walking mushrooms in Whisperwood, west of town. They come out more at night.', target: () => nearestMob('sporecap') || { x: 18 * T, y: 18 * T } },
  { text: () => 'Bring the spores to Sister Lio', hint: 'She is at the Moon Chapel, south-west of the plaza.', key: 'talk', target: () => npcAt('Sister Lio') },
  { text: () => 'Defeat the Spore Queen', hint: 'Press E at the Deepwell and choose Go down alone: you go straight to the Fungal Caverns. She waits in the last room.', key: 'look', target: () => ({ x: 48.5 * T, y: 33.2 * T }) },
  { text: () => 'Bring the Heart Shard to Maren', hint: 'Maren is in front of the Guild Hall, right behind the Deepwell.', key: 'talk', target: () => npcAt('Guildmaster Maren') },
  // Chapter 3: The Hollow King (CH3 = 20, SHARD3_Q = 21, CH3_END = 23)
  { text: () => 'Talk to Brannoc at the Forge', hint: 'Brannoc\'s forge is east of the plaza. He knows the Molten Forge below.', key: 'talk', target: () => npcAt('Brannoc') },
  { text: () => 'Defeat the Hollow King', hint: 'Press E at the Deepwell and choose Go down alone: Molten Forge. He waits in the last room.', key: 'look', target: () => ({ x: 48.5 * T, y: 33.2 * T }) },
  { text: () => 'Bring the Heart Shard to Maren', hint: 'Maren is in front of the Guild Hall, right behind the Deepwell.', key: 'talk', target: () => npcAt('Guildmaster Maren') },
  // Chapter 4: The Ember Dragon (CH4 = 23, SHARD4_Q = 24, CH4_END = 26)
  { text: () => 'Talk to the Wandering Delver', hint: 'He camps northwest of town, near the edge of Whisperwood.', key: 'talk', target: () => npcAt('Wandering Delver') },
  { text: () => 'Defeat Ashmaw', hint: 'Press E at the Deepwell and choose Go down alone: Dragon\'s Roost. It waits in the last room.', key: 'look', target: () => ({ x: 48.5 * T, y: 33.2 * T }) },
  { text: () => 'Bring the Heart Shard to Maren', hint: 'Maren is in front of the Guild Hall, right behind the Deepwell.', key: 'talk', target: () => npcAt('Guildmaster Maren') },
  // Chapter 5: The Rot Wyrm (CH5 = 26, SHARD5_Q = 27, CH5_END = 29)
  { text: () => 'Talk to Old Fisher Ben', hint: 'He fishes at the south lake, past the fields below town.', key: 'talk', target: () => npcAt('Old Fisher Ben') },
  { text: () => 'Defeat the Rothand Wyrm', hint: 'Press E at the Deepwell and choose Go down alone: Rot Warrens. It waits in the last room.', key: 'look', target: () => ({ x: 48.5 * T, y: 33.2 * T }) },
  { text: () => 'Bring the Heart Shard to Maren', hint: 'Maren is in front of the Guild Hall, right behind the Deepwell.', key: 'talk', target: () => npcAt('Guildmaster Maren') },
  // Chapter 6: The Crystal Wastes (CH6 = 29, SHARD6_Q = 31, CH6_END = 33)
  { prog: () => Q.n / 3, text: () => `Pick 3 blue crystals (${Q.n}/3)`, hint: 'Blue glowing crystals grow around Eldmere. Walk over one to pick it.', target: () => nearestHerb('crystal') },
  { text: () => 'Bring the crystals to Sister Lio', hint: 'She is at the Moon Chapel, south-west of the plaza.', key: 'talk', target: () => npcAt('Sister Lio') },
  { text: () => 'Defeat Prismaurus', hint: 'Press E at the Deepwell and choose Go down alone: Crystal Wastes. It waits in the last room.', key: 'look', target: () => ({ x: 48.5 * T, y: 33.2 * T }) },
  { text: () => 'Return the final Heart Shard to Maren', hint: 'Maren is in front of the Guild Hall, right behind the Deepwell.', key: 'talk', target: () => npcAt('Guildmaster Maren') },
  // Free roam after restoring all 6 Heart Shards (STORY_END = 33)
  { text: () => 'The Heart of Eldmere is whole!', hint: 'All six Heart Shards are home! Choose any floor at the Deepwell, do Pip\'s errands, or delve with friends.', target: () => null },
];
let Q = store.get('eldmere-quest2', { i: 0, n: 0 });
Q.i = clamp(Q.i | 0, 0, QUESTS.length - 1);
if (Q.i === 2 && P.role) Q.i = 3;
if (Q.i === 1 || Q.i === 2) { LOLO.x = LOLO_SPOT.x; LOLO.y = LOLO_SPOT.y; LOLO.state = 'circle'; }
function showChapterCard(step) {
  if (step === CH1) return chapterCard('Prologue complete', 'Chapter 1 · The Gloop Mother', 'Something stirs at the bottom of the Deepwell.', () => questBanner('New quest'));
  const prev = SHARD_CHAPTERS.find((c) => step === c.bossQ + 2);
  const next = CHAPTER_META.find((c) => c.start === step);
  if (prev && next) return chapterCard(`Chapter ${prev.shards} complete`, story.title || 'Well done', prev.cardSub, () =>
    chapterCard(next.short, next.sub, next.cardLead, () => questBanner('New quest')));
  if (step === STORY_END) return chapterCard('Story complete!', story.title || 'Heartkeeper', 'All six Heart Shards are home. The Heart of Eldmere beats once more.', () => toast('New: title ' + (story.title || ''), 'All 6 floors are now open to replay anytime at the Deepwell.'));
  questBanner('New quest');
}
function advance(silent) {
  Q.i = Math.min(QUESTS.length - 1, Q.i + 1); Q.n = 0; store.set('eldmere-quest2', Q);
  $('quest').classList.add('flash'); setTimeout(() => $('quest').classList.remove('flash'), 900); sfx.level();
  if (!silent) showChapterCard(Q.i);
}
function nearestMob(type, from = P) { let b = null, bd = 1e9; for (const m of mobs) if (!m.dead && (!type || m.type === type)) { const d = Math.hypot(m.x - from.x, m.y - from.y); if (d < bd) { bd = d; b = m; } } return b; }
function nearestLoot() { let b = null, bd = 1e9; for (const l of loot) { const d = Math.hypot(l.x - P.x, l.y - P.y); if (d < bd) { bd = d; b = l; } } return b && bd < 400 ? b : null; }
function loloLine() {
  const w = P.role ? ROLES[P.role].wname : 'weapon';
  const s = storyLolo(); if (s) return s;
  if (Q.i === 1) return 'Keep up, apo! The Circle of Callings is on Starfall Hill, north past the Guild Hall.';
  if (Q.i === 2) return 'Walk up to a glowing weapon and press E. Pick the one that calls to you.';
  if (Q.i === 3 || Q.i === 4) return `That ${w} suits you, apo. Slimes are in the fields south of town. Pick up what they drop.`;
  if (Q.i === 5) return 'Maren is waiting at the Guild Hall, the big blue roof by the plaza.';
  if (Q.i === 6) return 'The Grotto is in Whisperwood, west along the dirt path.';
  if (Q.i === 7) return 'The Deepwell goes down to the Sunken Cellar. Gather a crew, apo, and come back with treasure!';
  return 'You did well, apo. When your crew is ready, the Deepwell goes down to the Sunken Cellar.';
}
const MAREN = ['Lolo Tomas wants to see you first. He is by the Deepwell.', 'Bring back some gold first, Delver. A guild runs on coin.',
  'Good work. Something glows inside the Mossy Grotto in Whisperwood, west of town. Go and look.', 'Six Heart Shards. Six Fallen guard them. Bring them back and we can save Eldmere.'];

// ---------------- talking (pages: E or tap goes to the next one)
function openDialog(title, pages, done, face, choices) {
  dialog = { title, pages: Array.isArray(pages) ? pages : [pages], i: 0, done, t: 0, choices };
  if (face === undefined) face = npcFace(title);
  $('dface').style.display = face ? 'block' : 'none'; paintIcon($('dface'), face);
  showPage(); $('dialog').classList.add('show'); sfx.talk();
}
function typeTick(dt) {   // the text types itself out
  if (!dialog) return; const full = dialog.pages[dialog.i];
  if (dialog.t < full.length) { const before = Math.floor(dialog.t); dialog.t += dt * 75; const n = Math.floor(dialog.t); $('dialog').querySelector('p').textContent = full.slice(0, n); if (n !== before && n % 3 === 0) beep(520 + Math.random() * 120, .02, 'triangle', .012); }
}
function showPage() {
  const d = dialog; d.t = 0; $('dialog').querySelector('b').textContent = d.title; $('dialog').querySelector('p').textContent = '';
  const box = $('dchoice'); box.innerHTML = '';
  if (d.choices && d.i === d.pages.length - 1) for (const c of d.choices) { const b = document.createElement('button'); b.textContent = c.label; b.addEventListener('click', (e) => { e.stopPropagation(); closeDialogWith(c.fn); }); box.append(b); }
  $('dialog').querySelector('i').textContent = (d.i < d.pages.length - 1 ? 'Next' : 'Close') + (touch ? ': tap here' : ': E or click');
}
function nextDialog() {
  if (!dialog) return;
  if (dialog.t < dialog.pages[dialog.i].length) { dialog.t = 1e9; $('dialog').querySelector('p').textContent = dialog.pages[dialog.i]; return; }   // first press finishes the line
  if (dialog.i < dialog.pages.length - 1) { dialog.i++; showPage(); sfx.talk(); return; }
  if (dialog.choices) return closeDialogWith(dialog.choices[0].fn);   // E picks the first (highlighted) choice
  const done = dialog.done; dialog = null; $('dialog').classList.remove('show'); if (done) done();
}
function closeDialogWith(fn) { dialog = null; $('dialog').classList.remove('show'); $('dchoice').innerHTML = ''; if (fn) fn(); }
// ---------------- the Deepwell: hand off to the real game (create or join a room, play the dungeon as your role)
const HERO_COLORS = { orange: '#F2A541', blue: '#6C9BF2', teal: '#5EC8B8', pink: '#E58FB8' };
function heroColor() {
  const m = hexRgb(curLook().main); let best = 'orange', bd = 1e9;
  for (const [k, v] of Object.entries(HERO_COLORS)) { const c = hexRgb(v), d = (c[0] - m[0]) ** 2 + (c[1] - m[1]) ** 2 + (c[2] - m[2]) ** 2; if (d < bd) { bd = d; best = k; } }
  return best;
}
const embedded = window.parent !== window;
function toParent(msg) { if (embedded) window.parent.postMessage(msg, location.origin); }
// Going down alone is a story run: the floor of the Fallen you are hunting now.
function storyFloor() {
  if (Q.i < CH1_END) return 0;
  if (Q.i < CH2_END) return 1;
  if (Q.i < CH3_END) return 2;
  if (Q.i < CH4_END) return 3;
  if (Q.i < CH5_END) return 4;
  if (Q.i < CH6_END) return 5;
  const next = FLOOR_NAMES.findIndex((_, i) => !story.cleared.includes(i));
  return next >= 0 ? next : 5;
}
const FLOOR_NAMES = ['Sunken Cellar', 'Fungal Caverns', 'Molten Forge', "Dragon's Roost", 'Rot Warrens', 'Crystal Wastes'];
function goDungeon(solo, floorOverride) {
  if (!embedded) return toast('The Deepwell', 'Open Eldmere from the Dungeon Crew main menu to go down with a crew.');
  const floor = solo ? (Number.isInteger(floorOverride) ? floorOverride : storyFloor()) : undefined;
  toParent({ type: 'dc:dungeon', heroClass: P.role, color: heroColor(), level: P.lv, solo: !!solo, floor, look: curLook() });
}
function openDeepwellFloors() {
  openDialog('The Deepwell · Choose a floor', ['All six Heart Shards are home. Which floor will you delve alone?'], null, null, [
    ...FLOOR_NAMES.map((name, i) => ({ label: `Floor ${i + 1} · ${name}`, fn: () => goDungeon(true, i) })),
    { label: 'Not yet', fn: null }
  ]);
}
// The two plaza market stalls and Vessa's trading post sell supplies and permanent town upgrades.
const STALLS = [
  { x: 51.5 * T, y: 36.8 * T, x0: 50 * T, x1: 53 * T, y0: 36 * T, y1: 38 * T, name: 'Fruit & Food Stall', who: 'Aling Nena · Fresh food & charms', ico: 'mango', items: [
    { name: 'Fresh Mango', tag: 'Food', desc: 'Restores 30 HP right away.', ico: 'mango', cost: 5, give: () => { P.hp = Math.min(P.max, P.hp + 30); } },
    { name: 'Hearty Stew', tag: 'Food', desc: 'Restores your HP to full.', ico: 'stew', cost: 20, give: () => { P.hp = P.max; } },
    { name: 'Health Potion', tag: 'Consumable', desc: 'Adds +1 Health Potion to your bag (press R).', ico: 'potion', cost: 15, give: () => { P.pots++; } },
    { name: 'Lucky Charm', tag: 'Training', desc: 'Grants +50 XP immediately.', ico: 'charm', cost: 45, give: () => { gainXp(50); } }
  ] },
  { x: 55.5 * T, y: 36.8 * T, x0: 54 * T, x1: 57 * T, y0: 36 * T, y1: 38 * T, name: "Delver's Supply Stall", who: 'Mang Ruben · Potions & gear', ico: 'potpack', items: [
    { name: 'Health Potion', tag: 'Consumable', desc: 'Adds +1 Health Potion to your bag (press R).', ico: 'potion', cost: 15, give: () => { P.pots++; } },
    { name: 'Potion Pack (x3)', tag: 'Bundle', desc: 'Adds +3 Health Potions at a discount.', ico: 'potpack', cost: 40, give: () => { P.pots += 3; } },
    { name: 'Swift Boots', tag: 'Permanent Upgrade', desc: '+10% movement speed around Eldmere.', ico: 'boots', cost: 80, give: () => { story.boots = true; saveStory(); }, owned: () => !!story.boots },
    { name: 'Sturdy Vest', tag: 'Permanent Upgrade', desc: '+25 max HP in Eldmere and heals to full.', ico: 'vest', cost: 100, give: () => { story.vest = true; saveStory(); P.max = maxHpFor(P.lv); P.hp = P.max; }, owned: () => !!story.vest }
  ] },
];
const VESSA_SHOP = {
  name: "Vessa's Trading Post", who: 'Vessa · Rare goods & upgrades', npc: 'Vessa', items: [
    { name: "Delver's Tonic", tag: 'Bundle', desc: 'Full HP heal plus +2 Health Potions.', ico: 'tonic', cost: 35, give: () => { P.pots += 2; P.hp = P.max; } },
    { name: 'Fine Whetstone', tag: 'Permanent Upgrade', desc: '+15% attack damage around Eldmere.', ico: 'whetstone', cost: 120, give: () => { story.whetstone = true; saveStory(); }, owned: () => !!story.whetstone },
    { name: "Scholar's Tome", tag: 'Training', desc: 'Grants +150 XP immediately.', ico: 'tome', cost: 110, give: () => { gainXp(150); } },
  ]
};
const FORGE_TIERS = [
  { lv: 1, name: 'Tempered Edge (+1)', cost: 40, desc: 'Hones your weapon for +18% attack power.' },
  { lv: 2, name: 'Steel-Bound (+2)', cost: 90, desc: 'Reinforces your weapon for +36% total attack power.' },
  { lv: 3, name: 'Ember-Forged (+3)', cost: 160, desc: 'Infuses forge heat for +54% total attack power.' },
  { lv: 4, name: 'Dragon-Tempered (+4)', cost: 260, desc: 'Tempered in dragonfire for +72% total attack power.' },
  { lv: 5, name: 'Mythic Masterwork (+5)', cost: 400, desc: 'Maximum forge mastery: +90% total attack power!' },
];
function forgeWeaponLevel() { return story.wlv || (story.sharp ? 1 : 0); }
function openForge(note, warn) {
  if (!P.role) return openDialog('Brannoc', ['Bring me a real weapon first, Delver! Lolo Tomas can take you to the Circle of Callings on Starfall Hill.']);
  const R = ROLES[P.role];
  const wlv = forgeWeaponLevel();
  const nextTier = FORGE_TIERS.find((t) => t.lv === wlv + 1);
  const items = [];
  if (nextTier) {
    items.push({
      name: `${R.wname} +${nextTier.lv}`,
      tag: `Weapon Upgrade · Tier ${nextTier.lv}/5`,
      desc: nextTier.desc,
      ico: 'anvil',
      cost: nextTier.cost,
      give: () => {
        story.wlv = nextTier.lv; story.sharp = true; saveStory();
        for (let i = 0; i < 28; i++) parts.push({ x: P.x + rnd(-6, 6), y: P.y - 20, vx: rnd(-120, 120), vy: rnd(-160, -40), life: .75, c: pick(['#FFD45E', '#FF9A3C', '#FFF2A8']), g: 260, glow: true });
        sfx.clank(); shakeIt(.2, 3);
        refreshTitle();
        if (Q.i === CH1 + 1) advance();
        openForge(`Forged ${R.wname} +${nextTier.lv}!`, false);
      },
    });
  } else {
    items.push({
      name: `${R.wname} +5`,
      tag: 'Weapon Upgrade · MAX',
      desc: 'Your weapon is forged to Mythic Masterwork (+90% attack power).',
      ico: 'anvil',
      cost: 0,
      owned: () => true,
      give: () => {},
    });
  }
  items.push(
    { name: 'Iron Pauldrons', tag: 'Armor Upgrade', desc: 'Reduces all monster damage by 20% in Eldmere & Mossy Grotto.', ico: 'vest', cost: 90, give: () => { story.pauldrons = true; saveStory(); sfx.clank(); }, owned: () => !!story.pauldrons },
    { name: 'Runed Pommel', tag: 'Weapon Mod', desc: 'Increases critical hit chance from 15% to 25%.', ico: 'charm', cost: 130, give: () => { story.critmod = true; saveStory(); sfx.clank(); }, owned: () => !!story.critmod },
    { name: 'Quicksilver Oil', tag: 'Skill Mod', desc: 'Reduces Q and Space skill cooldowns by 15%.', ico: 'tonic', cost: 150, give: () => { story.haste = true; saveStory(); sfx.clank(); }, owned: () => !!story.haste },
  );
  openStall({
    name: "Brannoc's Forge",
    who: `Brannoc · ${R.wname}${wlv ? ' +' + wlv : ''} (${wlv}/5)`,
    npc: 'Brannoc',
    items,
  }, note, warn);
}

let shopOpen = false, curShop = null;
function openStall(st, note, warn) {
  curShop = st; shopOpen = true;
  $('shopmodal').style.display = 'flex';
  renderShop(note || '', !!warn);
  sfx.talk();
}
function closeShop() { shopOpen = false; curShop = null; $('shopmodal').style.display = 'none'; }
function renderShop(note, warn) {
  if (!curShop) return;
  const st = curShop;
  $('stitle').textContent = st.name;
  $('swho').textContent = st.who;
  $('sgold').textContent = P.gold;
  const face = st.npc ? npcFace(st.npc) : ICONS[st.ico || 'chest'];
  $('sface').style.display = face ? 'block' : 'none';
  paintIcon($('sface'), face);
  const msg = $('smsg');
  msg.textContent = note || '';
  msg.classList.toggle('warn', !!warn);
  $('slook').style.display = st === VESSA_SHOP ? '' : 'none';
  const grid = $('sgrid'); grid.innerHTML = '';
  for (const it of st.items) {
    const has = it.owned && it.owned();
    const card = document.createElement('div'); card.className = 'sitem' + (has ? ' owned' : '');
    const top = document.createElement('div'); top.className = 'sitem-top';
    const icoWrap = document.createElement('div'); icoWrap.className = 'sitem-ico';
    const ico = document.createElement('i'); ico.className = 'ico ' + (it.ico || 'coin'); icoWrap.append(ico);
    const title = document.createElement('div');
    const nm = document.createElement('div'); nm.className = 'sitem-name'; nm.textContent = it.name;
    const tg = document.createElement('span'); tg.className = 'sitem-tag'; tg.textContent = it.tag;
    title.append(nm, tg); top.append(icoWrap, title);
    const desc = document.createElement('div'); desc.className = 'sitem-desc'; desc.textContent = it.desc;
    card.append(top, desc);
    if (has) {
      const own = document.createElement('span'); own.className = 'sowned'; own.textContent = '✓ Owned'; card.append(own);
    } else {
      const btn = document.createElement('button'); btn.className = 'sbuy'; btn.disabled = P.gold < it.cost;
      const ci = document.createElement('i'); ci.className = 'ico coin';
      const pr = document.createElement('span'); pr.textContent = `${it.cost} gold`;
      btn.append(ci, pr);
      btn.addEventListener('click', () => {
        if (P.gold < it.cost) return renderShop('Not enough gold.', true);
        P.gold -= it.cost; store.set('eldmere-gold', P.gold); it.give(); sfx.coin();
        floats.push({ x: P.x, y: P.y - 60, text: '-' + it.cost + ' gold', c: '#F2C14E', life: 1.2, s: 1.2, vy: -30 });
        renderShop(`Bought ${it.name}!`, false);
      });
      card.append(btn);
    }
    grid.append(card);
  }
}
$('sclose').addEventListener('click', closeShop);
$('slook').addEventListener('click', () => { closeShop(); openLook(); });
$('shopmodal').addEventListener('click', (e) => { if (e.target.id === 'shopmodal') closeShop(); });
let target = null;
function nearest() {
  let best = null, bd = 1e9;
  const consider = (kind, item, x, y, reach) => { const d = Math.hypot(P.x - x, P.y - 6 - y); if (d < reach && d < bd) { bd = d; best = { kind, item, x, y }; } };
  if (inGrotto) {
    consider('gexit', { title: 'Exit Mossy Grotto' }, GROTTO_EXIT.x, GROTTO_EXIT.y - 8, 34);
    for (const c of grottoChests) if (!c.open) consider('gchest', c, c.x, c.y - 4, 30);
    return best;
  }
  WORLD.npcs.forEach((n, i) => { if (i === LOLO_I) consider('npc', n, LOLO.x, LOLO.y - 10, 38); else consider('npc', n, n.x * T + 12, n.y * T + 12, 36); });
  for (const s of WORLD.signs) consider('sign', s, s.x * T + 12, s.y * T + 12, 32);
  for (const st of STALLS) {
    const cx = clamp(P.x, st.x0, st.x1), cy = clamp(P.y - 6, st.y0, st.y1);
    const d = Math.hypot(P.x - cx, P.y - 6 - cy);
    if (d < 30 && d < bd) { bd = d; best = { kind: 'stall', item: st, x: st.x, y: st.y }; }
  }
  for (const en of WORLD.entrances) consider('door', en, en.x * T, en.y * T, en.r * T);
  for (const p of PEDS) consider('ped', p, p.x, p.y - 4, 30);
  for (const c of CHESTS) if (!chestState.open[c.i]) consider('chest', c, c.x, c.y - 6, 30);
  return best;
}
function act() {
  if (dialog) return nextDialog();
  if (!target) return;
  const it = target.item;
  if (target.kind === 'npc') {
    if (it.name === 'Lolo Tomas') {
      if (Q.i === 0) return openDialog('Lolo Tomas', ['Ah, you are awake, apo! The Deepwell glowed again last night. The realm is stirring, and so are its monsters.',
        'Every Delver needs a calling. Up on Starfall Hill is the Circle of Callings: six old weapons, each waiting for the right hands.',
        'Come, follow me. These old legs are slow, so do not run too far ahead!'], () => { advance(); loloGo(LOLO_SPOT.x, LOLO_SPOT.y, 'lead'); loloSay('This way, apo!'); });
      if (night() > .5 && Q.i > 2) return openDialog('Lolo Tomas', 'Careful at night, apo. Bats come out after dark. Stay near the lamps.');
      return openDialog('Lolo Tomas', loloLine());
    }
    if (storyTalk(it.name)) return;
    if (it.name === 'Brannoc') return openForge();
    if (it.name === 'Vessa') return openStall(VESSA_SHOP);
    if (it.name === 'Guildmaster Maren') {
      if (Q.i === 5) { advance(); return openDialog(it.name, MAREN[2]); }
      return openDialog(it.name, MAREN[Q.i < 3 ? 0 : Q.i < 5 ? 1 : 3]);
    }
    return openDialog(it.name, it.line);
  }
  if (target.kind === 'gexit') return exitGrotto();
  if (target.kind === 'gchest') return openGrottoChest(it);
  if (target.kind === 'sign') return openDialog('Signpost', it.text, null, ICONS.scroll);
  if (target.kind === 'stall') return openStall(it);
  if (target.kind === 'chest') return openChest(it);
  if (target.kind === 'ped') {
    if (Q.i < 2 && !P.role) return openDialog(ROLES[it.role].wname, 'The weapon hums, but it does not answer you yet. Lolo Tomas should be here when you choose.', null, weaponIcon(ROLES[it.role].weapon, 24));
    return openRoles(it.role);
  }
  if (it.title === 'The Deepwell' && Q.i === DEEPWELL_Q) {   // the end of the prologue: a look down, not a fight yet
    return openDialog('The Deepwell', ['You lean over the edge. Far below, something huge and purple shifts in the dark water... and looks back up at you.',
      'Lolo Tomas (pulling you back): Not yet, apo! That is the Gloop Mother, one of the Fallen. Nobody goes down there unready.',
      'Lolo Tomas: Go and tell Maren what you saw. She will know what to do.'], () => advance(), null);
  }
  if (it.title === 'The Deepwell') {
    if (!P.role) return openDialog('The Deepwell', ['Stone stairs spiral down into the dark. You can hear something moving below.', 'You have no weapon yet. Lolo Tomas can help you with that.'], null, null);
    const crew = PARTY.code ? PARTY.members.length : 0;
    if (crew > 1) {
      return openDialog('The Deepwell', ['Stone stairs spiral down into the dark. Monsters wait on every floor below.', `Take your party of ${crew} down as a ${ROLES[P.role].name}? Everyone goes to the lobby together.`], null, null,
        [{ label: 'Go down', fn: () => goDungeon(false) }, { label: 'Not yet', fn: null }]);
    }
    if (SHARD_CHAPTERS.some((c) => Q.i === c.bossQ + 1)) {
      return openDialog('The Deepwell', ['The Heart Shard in your hands hums over the well.', 'Bring it to Guildmaster Maren first so the next floor can open, or gather friends for a crew run.'], null, null,
        [{ label: 'With friends', fn: () => goDungeon(false) }, { label: 'Not yet', fn: null }]);
    }
    if (Q.i >= STORY_END) {
      return openDialog('The Deepwell', ['Warm light rises from the restored Heart below. Every floor of the Deepwell is open to you.', 'Go down alone to any floor, or gather a crew of up to 4 for a full run from the top?'], null, null,
        [{ label: 'Go down alone · Choose floor', fn: openDeepwellFloors }, { label: 'With friends', fn: () => goDungeon(false) }, { label: 'Not yet', fn: null }]);
    }
    return openDialog('The Deepwell', ['Stone stairs spiral down into the dark. Monsters wait on every floor below.', `Go down alone to the ${FLOOR_NAMES[storyFloor()]} (your story), or gather a crew of up to 4 for a full run from the top?`], null, null,
      [{ label: 'Go down alone · ' + FLOOR_NAMES[storyFloor()], fn: () => goDungeon(true) }, { label: 'With friends', fn: () => goDungeon(false) }, { label: 'Not yet', fn: null }]);
  }
  if (it.title === 'Forge') return openForge();
  if (it.title === 'Mossy Grotto') {
    if (Q.i === 6) advance();
    const ready = grottoState.day !== grottoToday();
    const msg = !P.role
      ? ['Cool air and a faint teal glow drift from inside the Mossy Grotto. Monsters guard treasure chests deep within.', 'You have no weapon yet! Enter with fists anyway, or come back after choosing a weapon?']
      : ready
      ? ['Cool air and a faint teal glow drift from inside the Mossy Grotto.', 'Cave monsters and the Moss Guardian guard 3 treasure chests inside. Step into the cavern?']
      : ['The Mossy Grotto is quiet — you already cleared its monsters today.', 'Step back inside to check the cavern, or return tomorrow for fresh treasures?'];
    return openDialog('Mossy Grotto', msg, null, ICONS.chest, [
      { label: 'Enter Mossy Grotto', fn: enterGrotto },
      { label: 'Not yet', fn: null }
    ]);
  }
  openDialog(it.title, it.text, null, null);
}

// ---------------- look editor: Boy / Girl, then pick by picture
let lookCat = 'ready', prevT = 0;
const CATS = [['ready', 'Ready looks'], ['hair', 'Hair'], ['face', 'Face'], ['outfit', 'Outfit'], ['extra', 'Hat & extras']];
function crop(src, sx, sy, sw, sh, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, sx, sy, sw, sh, 0, 0, w, h); return c; }
function iconBtn(field, value, label, canvas, on, tall) {
  const b = document.createElement('button'); b.className = 'ic' + (on ? ' on' : '') + (tall ? ' tall' : ''); b.dataset.f = field; b.dataset.v = value;
  b.setAttribute('aria-label', label); b.append(canvas); const s = document.createElement('span'); s.textContent = label; b.append(s); return b;
}
function swatches(field, list) {
  const wrap = document.createElement('div'); wrap.className = 'opts'; const lk = LOOK[LOOK.gender];
  for (const v of list) { const b = document.createElement('button'); b.className = 'sw' + (lk[field] === v ? ' on' : ''); b.dataset.f = field; b.dataset.v = v; b.style.background = v; b.setAttribute('aria-label', field + ' ' + v); wrap.append(b); }
  return wrap;
}
function row(title, content) { const r = document.createElement('div'); r.className = 'row'; const b = document.createElement('b'); b.textContent = title; r.append(b, content); return r; }
function opts(nodes) { const w = document.createElement('div'); w.className = 'opts'; w.append(...nodes); return w; }
// Your first look is free. After that, changing it costs gold (trying things on is free; you pay on Done).
const LOOK_PRICE = 40;
let lookBefore = null;
const lookMade = () => store.get('eldmere-look-made', false) || store.get('eldmere-look4', null) !== null;
function lookNote(warn) {
  const n = $('lnote'); n.classList.toggle('warn', !!warn);
  if (!lookMade()) n.innerHTML = 'Your first look is <b>free</b>. After this, a new look costs <b>' + LOOK_PRICE + ' gold</b>.';
  else if (warn) n.innerHTML = 'You need <b>' + LOOK_PRICE + ' gold</b> to change your look (you have ' + P.gold + '). Press Cancel to keep your old look.';
  else n.innerHTML = 'A new look costs <b>' + LOOK_PRICE + ' gold</b>. You have <b>' + P.gold + '</b>. Trying things on is free.';
}
function openLook() { lookOpen = true; lookBefore = JSON.stringify(LOOK); $('look').style.display = 'flex'; lookNote(); renderLook(); }
function shutLook() { lookOpen = false; $('look').style.display = 'none'; buildHero(); }
function cancelLook() { if (lookBefore) LOOK = JSON.parse(lookBefore); shutLook(); }
function closeLook() {
  const changed = JSON.stringify(LOOK) !== lookBefore;
  if (changed && lookMade()) {
    if (P.gold < LOOK_PRICE) { lookNote(true); sfx.thud(); return; }
    P.gold -= LOOK_PRICE; store.set('eldmere-gold', P.gold); sfx.coin();
    floats.push({ x: P.x, y: P.y - 60, text: '-' + LOOK_PRICE + ' gold', c: '#F2C14E', life: 1.4, s: 1.3, vy: -30 });
  }
  if (changed || !lookMade()) { store.set('eldmere-look4', LOOK); store.set('eldmere-look-made', true); toParent({ type: 'dc:look', look: curLook() }); }
  shutLook();
}
function renderLook() {
  const g = LOOK.gender, lk = curLook(), box = $('lookopts'); box.innerHTML = '';
  for (const b of $('gtabs').children) b.classList.toggle('on', b.dataset.g === g);
  $('cats').innerHTML = ''; for (const [k, n] of CATS) { const b = document.createElement('button'); b.textContent = n; b.dataset.cat = k; if (k === lookCat) b.className = 'on'; $('cats').append(b); }
  const v = (over) => ({ ...lk, ...over });
  if (lookCat === 'ready') {
    box.append(row(g === 'boy' ? 'Ready looks for boys' : 'Ready looks for girls', opts(PRESETS[g].map(([n, p], i) => iconBtn('preset', i, n, composeAvatar({ gender: g, ...p }, 'down', 0), JSON.stringify(p) === JSON.stringify(LOOK[g]), true)))));
    const p = document.createElement('p'); p.style.cssText = 'color:#B39C80;font-size:16px;margin:4px 0'; p.textContent = 'Pick one, then change any part in the other tabs.'; box.append(p);
  }
  if (lookCat === 'hair') {
    const list = g === 'boy' ? AV.boyHair : AV.girlHair;
    box.append(row('Hairstyle', opts(list.map((h) => iconBtn('hair', h, NAMES[h], crop(composeAvatar(v({ hair: h, hat: 'none' }), 'down', 0), 3, 0, 28, 28, 28, 28), lk.hair === h)))));
    box.append(row('Hair color', swatches('hair_c', PAL.hair_c)));
  }
  if (lookCat === 'face') {
    box.append(row('Eyes', opts(AV.eyes.map((e) => iconBtn('eyes', e, NAMES[e], crop(composeAvatar(v({ eyes: e }), 'down', 0), 6, 10, 22, 14, 22, 14), lk.eyes === e)))));
    box.append(row('Eye color', swatches('eye', PAL.eye)));
    box.append(row('Skin tone', swatches('skin', PAL.skin)));
    box.append(row('Glasses, patch or mask', opts(AV.faces.map((f) => iconBtn('face', f, NAMES[f], crop(composeAvatar(v({ face: f }), 'down', 0), 3, 6, 28, 22, 28, 22), (lk.face || 'none') === f)))));
  }
  if (lookCat === 'outfit') {
    const list = g === 'boy' ? AV.boyFits : AV.girlFits;
    box.append(row('Outfit', opts(list.map((f) => iconBtn('fit', f, NAMES[f], composeAvatar(v({ fit: f }), 'down', 0), lk.fit === f, true)))));
    box.append(row('Main color', swatches('main', PAL.main)), row('Trim color', swatches('trim', PAL.trim)), row('Pants', swatches('pants', PAL.pants)), row('Boots', swatches('boots', PAL.boots)));
  }
  if (lookCat === 'extra') {
    box.append(row('Hat', opts(AV.hats.map((h) => iconBtn('hat', h, NAMES[h], crop(composeAvatar(v({ hat: h }), 'down', 0), 1, 0, 32, 30, 32, 30), lk.hat === h)))));
    if (lk.hat !== 'none') box.append(row('Hat color', swatches('hat_c', PAL.hat_c)));
    box.append(row('Cape or scarf', opts(AV.accs.map((a) => iconBtn('acc', a, NAMES[a], composeAvatar(v({ acc: a }), a === 'cape' ? 'side' : 'down', 0), lk.acc === a, true)))));
    if (lk.acc !== 'none') box.append(row('Cape or scarf color', swatches('acc_c', PAL.acc_c)));
  }
  buildHero();
}
function drawLookPreview(dt) {
  prevT += dt; const seq = ['down', 'side', 'up', 'left'], fc = seq[Math.floor(prevT / 1.6) % 4], f = [1, 0, 2, 0][Math.floor(prevT / .16) % 4];
  const c = $('lookc'), x = c.getContext('2d'); x.clearRect(0, 0, 34, 48); x.imageSmoothingEnabled = false;
  const img = heroFrames[fc === 'left' ? 'side' : fc][f];
  if (fc === 'left') { x.save(); x.translate(34, 0); x.scale(-1, 1); x.drawImage(img, 0, 0); x.restore(); } else x.drawImage(img, 0, 0);
}
$('gtabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; LOOK.gender = b.dataset.g; renderLook(); });
$('cats').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; lookCat = b.dataset.cat; renderLook(); });
$('lookopts').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const g = LOOK.gender;
  if (b.dataset.f === 'preset') LOOK[g] = { ...PRESETS[g][+b.dataset.v][1] }; else LOOK[g][b.dataset.f] = b.dataset.v;
  renderLook(); sfx.talk();
});
$('ldone').addEventListener('click', closeLook);
$('lcancel').addEventListener('click', cancelLook);
$('lrand').addEventListener('click', () => {
  const g = LOOK.gender;
  LOOK[g] = { hair: pick(g === 'boy' ? AV.boyHair : AV.girlHair), eyes: pick(AV.eyes), face: Math.random() < .75 ? 'none' : pick(AV.faces), fit: pick(g === 'boy' ? AV.boyFits : AV.girlFits), acc: pick(AV.accs), hat: Math.random() < .5 ? 'none' : pick(AV.hats), hat_c: pick(PAL.hat_c),
    skin: pick(PAL.skin), hair_c: pick(PAL.hair_c), eye: pick(PAL.eye), main: pick(PAL.main), trim: pick(PAL.trim), pants: pick(PAL.pants), boots: pick(PAL.boots), acc_c: pick(PAL.acc_c) };
  renderLook();
});

// ---------------- role picker
let roleSel = null;
// Walking up to a weapon shows ONLY that weapon + Not yet / Become a <Class>.
// Once you have a calling, the Circle shows yours and lets you switch for 100 gold.
const CALL_PRICE = 100;
let rolesAll = false;
function openRoles(role) { rolesOpen = true; rolesAll = false; roleSel = P.role || role || 'knight'; $('roles').style.display = 'flex'; renderRoles(); }
function closeRoles() { rolesOpen = false; $('roles').style.display = 'none'; }
function renderRoles() {
  const box = $('rolecards'); box.innerHTML = '';
  const single = !rolesAll;
  box.classList.toggle('one', single);
  $('roles').querySelector('.panel').classList.toggle('single', single);
  const selR = ROLES[roleSel];
  const art = (n) => (/^[aeiou]/i.test(n) ? 'an ' : 'a ') + n;
  $('roles').querySelector('h2').textContent = !P.role && single ? selR.wname : 'Circle of Callings';
  $('roles').querySelector('.sub').textContent = !P.role
    ? `The ${selR.wname} hums in your hands. Claim it and become ${art(selR.name)}? (Changing later costs ${CALL_PRICE} gold.)`
    : rolesAll ? 'Changing your calling costs ' + CALL_PRICE + ' gold. You have ' + P.gold + '.' : 'This is your calling. The other weapons stay quiet unless you choose to change.';
  for (const r of ROLE_ORDER) {
    if (single && r !== roleSel) continue;
    const R = ROLES[r], b = document.createElement('button'); b.className = 'rc' + (r === roleSel ? ' on' : '') + (r === P.role ? ' mine' : ''); b.dataset.r = r; b.style.setProperty('--rc', R.hex);
    const ic = weaponIcon(R.weapon, 24); ic.className = 'rc-weap';
    const nm = document.createElement('b'); nm.textContent = R.name; const sm = document.createElement('small'); sm.textContent = R.wname + ' · ' + R.tag;
    const ul = document.createElement('ul');
    for (const [slot, k, n, d] of [['a', 'Click', R.sk[0], R.atk], ['q', 'Q', R.sk[1], R.q], ['f', 'Space', R.sk[2], R.f]]) {
      const li = document.createElement('li'); li.className = 'rc-sk';
      const ico = document.createElement('canvas'); ico.width = 16; ico.height = 16; ico.className = 'rc-sk-ico';
      paintIcon(ico, skillIcon(r, slot));
      const txt = document.createElement('div'); txt.className = 'rc-sk-txt';
      const em = document.createElement('em'); em.textContent = `${k} · ${n}`;
      const desc = document.createElement('span'); desc.textContent = d;
      txt.append(em, desc);
      li.append(ico, txt);
      ul.append(li);
    }
    b.append(ic, nm, sm, ul); box.append(b);
  }
  $('rchoose').textContent = !P.role
    ? 'Become ' + art(selR.name)
    : !rolesAll ? 'Change calling'
    : roleSel === P.role ? 'Keep ' + selR.name
    : 'Become ' + art(selR.name) + ` (${CALL_PRICE} gold)`;
  $('rclose').textContent = P.role ? 'Close' : 'Not yet';
}
$('rolecards').addEventListener('click', (e) => { const b = e.target.closest('.rc'); if (!b || !rolesAll) return; roleSel = b.dataset.r; renderRoles(); sfx.talk(); });
$('rclose').addEventListener('click', closeRoles);
$('rchoose').addEventListener('click', () => {
  if (P.role && !rolesAll) { rolesAll = true; renderRoles(); return; }
  const r = roleSel;
  if (r === P.role) return closeRoles();
  if (P.role) {
    if (P.gold < CALL_PRICE) { $('roles').querySelector('.sub').textContent = `You need ${CALL_PRICE} gold to change your calling (you have ${P.gold}).`; sfx.thud(); return; }
    P.gold -= CALL_PRICE; store.set('eldmere-gold', P.gold); floats.push({ x: P.x, y: P.y - 60, text: '-' + CALL_PRICE + ' gold', c: '#F2C14E', life: 1.4, s: 1.3, vy: -30 });
  }
  closeRoles(); chooseRole(r);
});
function chooseRole(r) {
  const first = !P.role; P.role = r; store.set('eldmere-role', r); P.cds = { a: 0, q: 0, f: 0 }; gadgets.length = 0;
  P.gift = { t: 0, role: r, first }; sfx.gift(); updateSkillUI(true);
}

// light sprites are drawn once and reused every frame (no per-frame gradients)
function glowSprite(rgbA, stops) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [o, a] of stops) g.addColorStop(o, `rgba(${rgbA},${a})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c; }
const HOLE = glowSprite('0,0,0', [[0, 1], [.55, .55], [1, 0]]);
const GLOWS = {}, HOT = {};
const glowFor = (c) => GLOWS[c] || (GLOWS[c] = glowSprite(c.join(','), [[0, .28], [1, 0]]));
const hotFor = (c) => HOT[c] || (HOT[c] = glowSprite(c.join(','), [[0, 1], [.25, .55], [1, 0]]));
const FLY = glowSprite('190,255,120', [[0, .5], [1, 0]]);
// ---------------- day and night
const night = () => { const h = clock / 60 % 24; if (h >= 20 || h < 5) return 1; if (h >= 17) return (h - 17) / 3; if (h < 7) return 1 - (h - 5) / 2; return 0; };
function clockText() { const m = Math.floor(clock) % 1440, h = Math.floor(m / 60), mm = Math.floor((m % 60) / 30) * 30; return `Day ${Math.floor(clock / 1440) + 1} · ${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; }

// ---------------- input
addEventListener('keydown', (e) => {
  unlock(); const k = e.key.toLowerCase(); keys[k] = true;
  if (lookOpen) { if (k === 'escape') cancelLook(); else if (k === 'c') closeLook(); return; }
  if (rolesOpen) { if (k === 'escape') closeRoles(); return; }
  if (bigOpen) { if (k === 'escape' || k === 'm') closeBigMap(); return; }
  if (partyOpen) { if (k === 'escape') closeParty(); return; }
  if (journalOpen) { if (k === 'escape' || k === 'j') closeJournal(); return; }
  if (shopOpen) { if (k === 'escape') closeShop(); return; }
  if (['e', 'enter'].includes(k)) act();
  else if (dialog && k === ' ') nextDialog();
  // the same keys as the dungeon: click attacks, right click or Q is skill 1, Space (or F) is skill 2
  else if (k === ' ' || k === 'f') { if (!e.repeat) skill('f', mouseAim()); }
  if (k === 'q' && !e.repeat) skill('q', mouseAim());
  if (k === 'r' || k === '1') drink();
  if (k === 'c') openLook();
  if (k === 'm') openBigMap();
  if (k === 'n') showMap = !showMap;
  if (k === 'p') openParty();
  if (k === 'j') openJournal();
  if (k === 'g') doWave();
  if (k === 't') fast = !fast;
  if (k === 'h' || k === '?') toggleHelp();
  if (k === 'escape' && dialog) { if (dialog.choices) closeDialogWith(null); else nextDialog(); }
  else if (k === 'escape') toggleHelp();
  if (k.startsWith('arrow') || k === ' ') e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
const tap = (id, fn) => $(id).addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); unlock(); fn(); });
function toggleHelp() { const h = $('helpcard'); h.style.display = h.style.display === 'block' ? 'none' : 'block'; }
$('hclose').addEventListener('click', toggleHelp);
$('hmenu').addEventListener('click', () => { toggleHelp(); embedded ? toParent({ type: 'dc:menu' }) : toast('Main menu', 'Open Eldmere from the Dungeon Crew main menu.'); }); $('bH').addEventListener('click', toggleHelp);
$('dialog').addEventListener('click', () => nextDialog());
tap('bE', () => act()); tap('bA', () => (dialog ? nextDialog() : attack())); tap('bQs', () => skill('q')); tap('bFs', () => skill('f')); tap('bP', () => drink()); tap('bC', () => openLook()); tap('bM', () => openBigMap()); tap('bY', () => openParty());
const toWorld = (cx, cy) => ({ x: cx * dpr / zoom + Math.round(cam.x), y: cy * dpr / zoom + Math.round(cam.y) });
// Where the mouse points, so keyboard skills aim there too (null until the mouse is used).
let mouseAt = null;
// The monster closest to the cursor (within reach of it), for aim help and the target ring.
function aimTarget() {
  if (!mouseAt || touch) return null; const w = toWorld(mouseAt.x, mouseAt.y); let best = null, bd = 46;
  for (const m of mobs) { if (m.dead || m.leaving) continue; const d = Math.hypot(m.x - w.x, m.y - 12 - w.y); if (d < bd) { bd = d; best = m; } }
  return best;
}
const mouseAim = () => {
  if (!mouseAt) return undefined;
  const m = aimTarget(), w = m ? { x: m.x, y: m.y - 10 } : toWorld(mouseAt.x, mouseAt.y);
  return Math.atan2(w.y - (P.y - 18), w.x - P.x);
};
cv.addEventListener('mousemove', (e) => { mouseAt = { x: e.clientX, y: e.clientY }; });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('mousedown', (e) => {
  unlock(); mouseAt = { x: e.clientX, y: e.clientY };
  if (dialog) return nextDialog();
  if (e.button === 2) skill('q', mouseAim()); else if (e.button === 0) attack(mouseAim());
});
cv.addEventListener('touchstart', (e) => { unlock(); const t = e.changedTouches[0]; joy = { id: t.identifier, x0: t.clientX, y0: t.clientY, dx: 0, dy: 0 }; if (dialog) nextDialog(); }, { passive: true });
cv.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (joy && t.identifier === joy.id) { joy.dx = t.clientX - joy.x0; joy.dy = t.clientY - joy.y0; } }, { passive: true });
cv.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (joy && t.identifier === joy.id) joy = null; }, { passive: true });
function updateSkillUI(force) {
  const R = P.role && ROLES[P.role];
  const set = (id, name, cdk, dur) => {
    const el = $(id); if (!el) return;
    if (force) { el.querySelector('span').textContent = name; el.classList.toggle('lock', !R && cdk !== 'p'); el.style.setProperty('--rc', R ? R.hex : '#F2C14E'); paintIcon(el.querySelector('canvas'), cdk === 'p' ? ICONS.potion : R ? skillIcon(P.role, cdk) : (cdk === 'a' ? ICONS.coin && null : null)); }
    if (cdk !== 'p') { const p = R ? P.cds[cdk] / dur : 0; el.style.setProperty('--p', p * 100); el.classList.toggle('ready', !!R && p <= 0); const em = el.querySelector('em'); if (em) em.textContent = R && P.cds[cdk] > 0 ? P.cds[cdk].toFixed(1) + 's' : ''; }
  };
  set('skA', R ? R.sk[0] : 'Punch', 'a', R ? R.cd[0] : 1); set('skQ', R ? R.sk[1] : 'Locked', 'q', R ? R.cd[1] : 1); set('skF', R ? R.sk[2] : 'Locked', 'f', R ? R.cd[2] : 1); set('skP', 'Potion', 'p');
  if (force) {
    $('bQs').querySelector('small').textContent = 'Q'; $('bFs').querySelector('small').textContent = 'F';
    paintIcon($('bQs').querySelector('canvas'), R ? skillIcon(P.role, 'q') : null); paintIcon($('bFs').querySelector('canvas'), R ? skillIcon(P.role, 'f') : null);
    $('bQs').classList.toggle('lock', !R); $('bFs').classList.toggle('lock', !R); $('bA').firstChild.textContent = R ? 'Hit' : 'Punch';
    const wlv = typeof forgeWeaponLevel === 'function' ? forgeWeaponLevel() : 0;
    $('role').textContent = R ? (story.title ? story.title + ' · ' : '') + `${R.name} · ${R.wname}${wlv ? ' +' + wlv : ''}` : 'No weapon yet';
  }
  if (R) { $('bQs').style.setProperty('--p', P.cds.q / R.cd[1] * 100); $('bFs').style.setProperty('--p', P.cds.f / R.cd[2] * 100); $('bA').style.setProperty('--p', P.cds.a / R.cd[0] * 100); }
  $('skPn').textContent = 'x' + P.pots;
}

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

// ---------------- ambient life
const butterflies = Array.from({ length: 14 }, () => { const [tx, ty] = pick(WORLD.spawns.gloop); return { x: tx * T, y: ty * T, a: Math.random() * 6, c: pick(['#F4E6A0', '#E58FB8', '#9AD7F0', '#F4F0FF']) }; });
const flies = Array.from({ length: 40 }, () => ({ x: 0, y: 0, a: Math.random() * 6, live: false }));
function ambient(dt, now, view) {
  const n = night();
  updateAmbientAudio(dt);
  if (Math.random() < dt * 9) { const [tx, ty] = pick(WORLD.water); parts.push({ x: tx * T + rnd(2, 22), y: ty * T + rnd(2, 22), vx: 0, vy: 0, life: .7, c: '#E8F4FF', g: 0, spark: true }); }
  if (n < .6 && Math.random() < dt * 5) { const [tx, ty] = pick(WORLD.forest); if (Math.abs(tx * T - P.x) < view.w && Math.abs(ty * T - P.y) < view.h) parts.push({ x: tx * T, y: ty * T - 20, vx: rnd(8, 20), vy: rnd(10, 20), life: 2.6, c: pick(['#5A9A50', '#C8A040', '#8CC85A']), g: 0, leaf: true, a: Math.random() * 6 }); }
  for (const ch of WORLD.chimneys) if (Math.random() < dt * 3) parts.push({ x: ch.x + rnd(-2, 2), y: ch.y, vx: rnd(4, 10), vy: rnd(-16, -10), life: 2.4, c: 'rgba(170,164,180,', g: 0, smoke: true, r: 3 });
  const fire = WORLD.lights.find((l) => l.k === 'fire');
  if (Math.random() < dt * 8) parts.push({ x: fire.x + rnd(-4, 4), y: fire.y + 4, vx: rnd(-6, 6), vy: rnd(-40, -25), life: .8, c: pick(['#FFD45E', '#F28A2A']), g: 0 });
  const portal = WORLD.lights.find((l) => l.k === 'portal');
  if (Math.random() < dt * 6) { const a = Math.random() * 6.28; parts.push({ x: portal.x + Math.cos(a) * 30, y: portal.y + Math.sin(a) * 30, vx: -Math.cos(a) * 30, vy: -Math.sin(a) * 30, life: 1, c: pick(['#9AD7F0', '#C8E8FF', '#B89AF0']), g: 0 }); }
  if (Math.abs(CIRCLE.x - P.x) < view.w && Math.abs(CIRCLE.y - P.y) < view.h) for (const p of PEDS) if (p.role !== P.role && Math.random() < dt * 4) parts.push({ x: p.x + rnd(-6, 6), y: p.y - 10, vx: 0, vy: rnd(-26, -12), life: 1.2, c: ROLES[p.role].hex, g: 0, glow: true });
  for (const b of butterflies) { b.a += dt * 3; b.x += Math.cos(b.a * .37) * dt * 14; b.y += Math.sin(b.a * .29) * dt * 10; }
  for (const f of flies) {
    if (n > .4 && !f.live) { f.live = true; f.x = P.x + rnd(-view.w / 2, view.w / 2); f.y = P.y + rnd(-view.h / 2, view.h / 2); }
    if (n <= .4) f.live = false;
    f.a += dt; f.x += Math.cos(f.a * 1.3) * dt * 9; f.y += Math.sin(f.a * 1.7) * dt * 7;
  }
}

// ---------------- update
let zoneName = '', zoneTimer = 0, last = performance.now(), arrived = false;
function startGame() { if (started) return; started = true; $('intro').style.display = 'none'; setTimeout(() => questBanner(Q.i === 0 ? 'Your first quest' : 'Current quest'), 400); }
function zoneAt() { const tx = P.x / T, ty = P.y / T; return WORLD.zones.find((z) => tx >= z.x0 && tx <= z.x1 + 1 && ty >= z.y0 && ty <= z.y1 + 1); }
function collide(nx, ny) {
  for (const [cx, cy] of [[nx - 6, ny - 6], [nx + 6, ny - 6], [nx - 6, ny], [nx + 6, ny]]) if (solid(cx, cy)) return true;
  return false;
}
function tryMove(dx, dy) { if (!collide(P.x + dx, P.y)) P.x += dx; if (!collide(P.x, P.y + dy)) P.y += dy; }
function ghost() { P.ghosts.push({ x: P.x, y: P.y, face: P.face, f: P.anim ? 3 : 0, life: .25 }); }
function updateLolo(dt) {
  const L = LOLO; L.sayT -= dt; L.moving = false;
  if (L.state === 'lead' || L.state === 'back') {
    const dP = Math.hypot(P.x - L.x, P.y - L.y);
    if (L.state === 'lead' && dP > 130) { L.face = Math.abs(P.x - L.x) > Math.abs(P.y - L.y) ? (P.x < L.x ? 'left' : 'right') : (P.y < L.y ? 'up' : 'down'); if (L.sayT <= 0) loloSay(pick(['Over here, apo!', 'This way!', 'Follow me, apo!'])); return; }
    const w = L.path[0];
    if (!w) { L.state = L.state === 'lead' ? 'circle' : 'home'; L.face = 'down'; return; }
    const dx = w.x - L.x, dy = w.y - L.y, d = Math.hypot(dx, dy), sp = (L.state === 'lead' ? 70 : 90) * dt;
    if (d <= sp) { L.x = w.x; L.y = w.y; L.path.shift(); } else { L.x += dx / d * sp; L.y += dy / d * sp; L.moving = true; L.face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }
    L.t += dt;
  }
  if (L.state === 'circle' && Q.i === 1 && !dialog && Math.hypot(P.x - L.x, P.y - L.y) < 90) {
    L.face = 'down';
    openDialog('Lolo Tomas', ['Here we are: the Circle of Callings. Long ago, six heroes left their weapons here for the ones who would come after.',
      'Walk up to each weapon and press E to feel it. Choose the one that fits your heart, apo. A Knight, an Archer, a Mage... it is up to you.'], () => advance());
  }
  if (L.state === 'circle' && Q.i >= 3 && !P.gift && Math.hypot(P.x - L.x, P.y - L.y) > 340) { L.x = L.hx; L.y = L.hy; L.state = 'home'; L.face = 'down'; }
}
function updateGift(dt) {
  const G = P.gift; if (!G) return; G.t += dt; const R = ROLES[G.role];
  if (G.t - dt <= 0) { fx.push({ k: 'beam', x: P.x, y: P.y, t: 0, life: 1.6, c: R.c, w: 26 }); P.face = 'down'; }
  if (G.t > 1.1 && !G.landed) {
    G.landed = true; shakeIt(.25, 3); fx.push({ k: 'flash', x: P.x, y: P.y - 18, r: 80, t: 0, life: .4, c: R.c }); fx.push({ k: 'ring', x: P.x, y: P.y - 2, r0: 6, r1: 90, t: 0, life: .5, c: R.c, w: 4, flat: true });
    burst(P.x, P.y - 20, R.hex, 40, 180, .8); sfx.level(); toast('You got the ' + R.wname + '!', `You are now a ${R.name}. Click: ${R.sk[0]} · Q or right click: ${R.sk[1]} · Space: ${R.sk[2]}`);
  }
  if (G.t > 1.9) {
    P.gift = null;
    if (G.first && Q.i === 2) openDialog('Lolo Tomas', [`The Circle has answered! The ${R.wname} chose you as much as you chose it.`, 'Now go and test it. Slimes are bothering the fields south of town. Defeat three of them for me.',
      touch ? 'Tap Hit to attack, and Q and F for your skills. This calling is yours now. Changing it later costs 100 gold at the Circle.' : 'Click attacks, right click or Q is your skill, Space is your special. You can come back here to switch weapons anytime.'], () => advance());
    else tip('switch', `Switched to ${R.name}. Q: ${R.sk[1]}, F: ${R.sk[2]}.`, true);
  }
}
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    if (s.delay > 0) { s.delay -= dt; continue; }
    s.life -= dt; s.trail.push({ x: s.x, y: s.y }); if (s.trail.length > 8) s.trail.shift();
    if (s.land) { s.x += s.vx * dt; s.y += s.vy * dt; continue; }   // falling arrows and meteors land in updateZones
    if (s.homing) { const m = nearestMob(null, s); if (m && Math.hypot(m.x - s.x, m.y - 8 - s.y) < 170) { const want = Math.atan2(m.y - 8 - s.y, m.x - s.x), cur = Math.atan2(s.vy, s.vx), na = cur + clamp(angDiff(want, cur), -6 * dt, 6 * dt), sp = Math.hypot(s.vx, s.vy); s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp; } }
    s.x += s.vx * dt; s.y += s.vy * dt; if (s.spin !== undefined) s.spin += dt * 14;
    if (s.kind === 'fireball' && Math.random() < .8) parts.push({ x: s.x + rnd(-3, 3), y: s.y + rnd(-3, 3), vx: rnd(-20, 20), vy: rnd(-40, -10), life: .4, c: pick(['#FFD45E', '#FF8A2A', '#E0581E']), g: 0, glow: true });
    if ((s.kind === 'rock' || s.kind === 'boulder') && Math.random() < .5) parts.push({ x: s.x, y: s.y + 4, vx: rnd(-10, 10), vy: rnd(-20, -5), life: .5, c: 'rgba(150,130,110,', g: 0, smoke: true, r: s.kind === 'boulder' ? 3 : 2 });
    let dead = s.life <= 0 || (!s.fly && tall(s.x, s.y + 6));
    if (!dead) for (const p of POTS) if (!p.broken && Math.hypot(p.x - s.x, p.y - 6 - s.y) < s.r + 7) { breakPot(p); if (!s.pierce && !s.explode) dead = true; }
    for (const m of mobs) {
      if (dead || m.dead || s.hit.has(m)) continue;
      if (Math.hypot(m.x - s.x, m.y - 8 * (KIND[m.type].scale || 1) - s.y) < s.r + 9 * (KIND[m.type].scale || 1)) {
        s.hit.add(m);
        if (s.explode) { dead = true; break; }
        hitMob(m, s.dmg, { a: Math.atan2(s.vy, s.vx), kb: s.kb || (s.kind === 'rock' ? 200 : 140), stun: s.stun, c: s.c });
        if (!s.pierce) dead = true;
      }
    }
    if (dead) {
      if (s.explode) explode(s.x, s.y, s.explode, s.dmg, s.c || ROLES.mage.c);
      else { const c = s.c || (P.role ? ROLES[P.role].c : [255, 255, 255]); fx.push({ k: 'flash', x: s.x, y: s.y, r: 14, t: 0, life: .14, c }); burst(s.x, s.y, rgbHex(c), 6, 70, .3); }
      shots.splice(i, 1);
    }
  }
}
function updateZones(dt) {
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i]; z.t += dt; z.every -= dt;
    if (z.k === 'rain' && z.every <= 0 && z.t < z.life - .3) {   // arrows fall from the sky onto the spot
      z.every = .045; const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 46;
      shots.push({ kind: 'fall', x: z.x + Math.cos(a) * r + 30, y: z.y + Math.sin(a) * r * .6 - 120, tx: z.x + Math.cos(a) * r, ty: z.y + Math.sin(a) * r * .6, vx: -30 / .25, vy: 120 / .25, life: .25, dmg: .4, r: 0, trail: [], hit: new Set(), fly: true, c: z.c, land: true });
    }
    if (z.k === 'meteors' && z.every <= 0 && z.n < 6) {
      z.every = .22; z.n++; const m = mobs.filter((q) => !q.dead && Math.hypot(q.x - z.x, q.y - z.y) < 90);
      const tg = m.length && Math.random() < .6 ? pick(m) : { x: z.x + rnd(-65, 65), y: z.y + rnd(-45, 45) };
      shots.push({ kind: 'meteor', x: tg.x + 70, y: tg.y - 180, tx: tg.x, ty: tg.y, vx: -70 / .45, vy: 180 / .45, life: .45, dmg: 1.5, r: 0, trail: [], hit: new Set(), fly: true, c: z.c, land: true, big: true });
    }
    if (z.t >= z.life) zones.splice(i, 1);
  }
  // falling arrows and meteors land, then hit what is under them
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; if (!s.land || s.life > 0) continue;
    if (s.big) explode(s.tx, s.ty, 40, s.dmg, s.c);
    else { fx.push({ k: 'flash', x: s.tx, y: s.ty, r: 10, t: 0, life: .1, c: s.c }); for (const m of mobs) if (!m.dead && Math.hypot(m.x - s.tx, m.y - s.ty) < 15) hitMob(m, s.dmg, { kb: 60, c: s.c }); }
    shots.splice(i, 1);
  }
}
function updateGadgets(dt) {
  for (let i = gadgets.length - 1; i >= 0; i--) {
    const g = gadgets[i]; g.life -= dt;
    if (g.kind === 'turret') {
      g.build = Math.max(0, g.build - dt); g.cd -= dt; const m = nearestMob(null, g);
      if (m && Math.hypot(m.x - g.x, m.y - g.y) < 170) { g.aim = Math.atan2(m.y - 8 - (g.y - 12), m.x - g.x); if (g.cd <= 0 && !g.build) { g.cd = .5; shots.push({ kind: 'tbolt', x: g.x + Math.cos(g.aim) * 8, y: g.y - 12 + Math.sin(g.aim) * 8, vx: Math.cos(g.aim) * 420, vy: Math.sin(g.aim) * 420, a: g.aim, life: .5, dmg: .45, r: 4, trail: [], hit: new Set(), c: [255, 205, 100], fly: true }); sfx.clank(); g.recoil = .1; } }
      g.recoil = Math.max(0, (g.recoil || 0) - dt);
    }
    if (g.kind === 'mine') {
      g.t += dt; g.arm -= dt;
      if (g.arm <= 0 && mobs.some((m) => !m.dead && Math.hypot(m.x - g.x, m.y - g.y) < 20)) { explode(g.x, g.y - 4, 50, 2, [255, 170, 70]); g.life = 0; }
    }
    if (g.life <= 0) { if (g.kind === 'turret') burst(g.x, g.y - 8, '#C8C0B0', 10, 80, .4, false); gadgets.splice(i, 1); }
  }
}
function update(dt) {
  clock += dt * (fast ? 60 : 4);
  let vx = 0, vy = 0;
  if (!busy() && !P.gift) {
    if (keys['a'] || keys['arrowleft']) vx -= 1;
    if (keys['d'] || keys['arrowright']) vx += 1;
    if (keys['w'] || keys['arrowup']) vy -= 1;
    if (keys['s'] || keys['arrowdown']) vy += 1;
    if (joy && Math.hypot(joy.dx, joy.dy) > 12) { const m = Math.hypot(joy.dx, joy.dy); vx = joy.dx / m; vy = joy.dy / m; }
  }
  const len = Math.hypot(vx, vy), run = keys['shift'] || (joy && Math.hypot(joy.dx, joy.dy) > 90);
  P.moving = len > 0 && !P.dash && !P.roll;
  if (P.moving && (P.stepT = (P.stepT || 0) - dt) <= 0) { P.stepT = run ? .22 : .3; sfx.step(); }   // footsteps
  if (P.dash) {   // Shield Bash: a fast dash that stuns
    P.dash.t -= dt; tryMove(Math.cos(P.dash.a) * P.dash.sp * dt, Math.sin(P.dash.a) * P.dash.sp * dt); if (Math.random() < .7) ghost();
    for (const m of mobs) if (!m.dead && !P.dash.hit.has(m) && Math.hypot(m.x - P.x, m.y - P.y) < 24) { P.dash.hit.add(m); hitMob(m, 1.4, { stun: 1.4, kb: 300, a: P.dash.a }); sfx.stun(); }
    if (P.dash.t <= 0) { P.dash = null; fx.push({ k: 'ring', x: P.x, y: P.y - 2, r0: 4, r1: 30, t: 0, life: .25, c: ROLES.knight.c, w: 3, flat: true }); }
  } else if (P.roll) {   // Dodge Roll: fixed-speed invulnerable roll in movement direction (matches dungeon)
    const R = P.roll; R.t -= dt; tryMove(Math.cos(R.a) * R.sp * dt, Math.sin(R.a) * R.sp * dt); if (Math.random() < .5) ghost();
    if (Math.random() < .6) parts.push({ x: P.x + rnd(-4, 4), y: P.y - 1, vx: rnd(-10, 10), vy: rnd(-12, -4), life: .4, c: 'rgba(200,180,140,', g: 0, smoke: true, r: 2 });
    if (R.t <= 0) P.roll = null;
  } else if (P.moving) {
    if (!started) startGame();
    const roleMul = (P.role && ROLES[P.role].speedMul ? ROLES[P.role].speedMul : 1) * (story.boots ? 1.1 : 1);
    const sp = (run ? 150 : 92) * roleMul * dt * (P.anim && P.anim.kind !== 'cast' ? .5 : 1); vx = vx / len * sp; vy = vy / len * sp;
    tryMove(vx, vy);
    if (!P.anim) P.face = Math.abs(vy) > Math.abs(vx) * 0.9 ? (vy < 0 ? 'up' : 'down') : (vx < 0 ? 'left' : 'right');
    const before = Math.floor(P.t / 0.28); P.t += Math.hypot(vx, vy) / 50;   // walk frames follow the distance walked, so feet don't skate
    if (run && Math.floor(P.t / 0.28) !== before) parts.push({ x: P.x + rnd(-4, 4), y: P.y - 1, vx: rnd(-10, 10), vy: rnd(-12, -4), life: .4, c: 'rgba(200,180,140,', g: 0, smoke: true, r: 2 });
  } else P.t = 0;
  if (P.kx || P.ky) { tryMove(P.kx * dt, P.ky * dt); P.kx *= 0.82; P.ky *= 0.82; if (Math.abs(P.kx) + Math.abs(P.ky) < 2) P.kx = P.ky = 0; }
  for (const k of ['a', 'q', 'f']) P.cds[k] = Math.max(0, P.cds[k] - dt);
  P.comboT = Math.max(0, P.comboT - dt); P.inv = Math.max(0, P.inv - dt); P.taunt = Math.max(0, P.taunt - dt);
  if (P.anim) { P.anim.t -= dt; if (P.anim.t <= 0) P.anim = null; }
  if (P.stance > 0) P.stance -= dt;
  if (P.shield) { P.shield.t -= dt; if (P.shield.t <= 0) P.shield = null; }
  if (P.regen > 0) { P.regen -= dt; P.hp = Math.min(P.max, P.hp + dt * 8); if (Math.random() < dt * 10) parts.push({ x: P.x + rnd(-10, 10), y: P.y - rnd(4, 30), vx: 0, vy: -26, life: .6, c: pick(['#C8E8FF', '#FFFFFF', '#7EE8C8']), g: 0, glow: true }); }
  if (P.hp < P.max && P.inv <= 0) P.hp = Math.min(P.max, P.hp + dt * 1.5);
  for (let i = P.ghosts.length - 1; i >= 0; i--) { P.ghosts[i].life -= dt; if (P.ghosts[i].life <= 0) P.ghosts.splice(i, 1); }
  if (P.role && !P.gift && Math.random() < dt * 5) {   // the weapon gives off a few sparks of its color
    const fc = P.face === 'left' || P.face === 'right' ? 'side' : P.face, h = handAt(LOOK.gender, fc, 0), hx = P.face === 'left' ? 32 - h[0] : h[0];
    parts.push({ x: P.x - 16 + hx + rnd(-5, 5), y: P.y - 44 + h[1] - rnd(4, 14), vx: rnd(-6, 6), vy: rnd(-22, -10), life: .7, c: ROLES[P.role].hex, g: 0, glow: true });
  }
  updateLolo(dt); updateGift(dt); updateWorld(dt); typeTick(dt); updateGuide(dt); updateParty(dt); updateStoryHud(); updateSong(dt); updateShots(dt); updateZones(dt); updateGadgets(dt);
  if ((townCacheT += dt) >= 2) { townCacheT = 0; saveTownState(); }
  // monsters
  if (inGrotto) {
    const alive = mobs.filter((m) => !m.dead);
    if (!grottoCleared && alive.length === 0) {
      grottoCleared = true;
      grottoState.day = grottoToday();
      store.set('eldmere-grotto', grottoState);
      sfx.level(); shakeIt(.25, 3);
      for (const c of grottoChests) {
        fx.push({ k: 'ring', x: c.x, y: c.y, r0: 6, r1: 36, t: 0, life: .6, c: [255, 220, 120], w: 3, flat: true });
        burst(c.x, c.y - 6, '#FFE68A', 16, 110, .6);
      }
      toast('Mossy Grotto cleared!', 'The 3 treasure chests at the north alcove are now unlocked!');
    }
  } else {
    const w = want();
    for (const type of Object.keys(w)) {
      const alive = mobs.filter((m) => m.type === type && !m.dead && !m.leaving);
      if (alive.length < w[type] && Math.random() < dt * 1.5) spawnMob(type);
      // when morning comes, extra monsters out of sight slip away
      if (alive.length > w[type] && Math.random() < dt * .5) { const m = alive.find((q) => Math.hypot(q.x - P.x, q.y - P.y) > 320); if (m) m.leaving = 1; }
    }
  }
  for (const m of mobs) if (m.leaving && (m.leaving -= dt) <= 0) m.gone = true;
  for (let i = mobs.length - 1; i >= 0; i--) if (mobs[i].gone) mobs.splice(i, 1);
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i], k = KIND[m.type]; m.t += dt; m.hurt = Math.max(0, m.hurt - dt);
    if (m.dead) { m.dead -= dt; if (m.dead <= 0) mobs.splice(i, 1); continue; }
    if (m.type === 'bat' && !inGrotto && night() < .2) { m.dead = .01; continue; }
    if (m.stun > 0) { m.stun -= dt; moveBody(m, m.kx * dt, m.ky * dt, k.fly); m.kx *= .85; m.ky *= .85; m.moving = false; continue; }
    const dx = P.x - m.x, dy = P.y - m.y, d = Math.hypot(dx, dy);
    let sp = k.speed, dir = m.dir;
    if ((d < 120 || (P.taunt > 0 && d < 200)) && !inTown(P.x, P.y)) { dir = Math.atan2(dy, dx) + (k.fly ? Math.sin(m.t * 5) * .8 : 0); sp = k.chase; m.angry = true; }
    else { m.angry = false; m.think -= dt; if (m.think <= 0) { m.think = rnd(1, 3); m.dir = Math.random() * 6.28; m.rest = Math.random() < .4; } if (m.rest) sp = 0; }
    if (inTown(m.x + Math.cos(dir) * 10, m.y + Math.sin(dir) * 10)) { m.dir += Math.PI; dir = m.dir; }
    moveBody(m, Math.cos(dir) * sp * dt + m.kx * dt, Math.sin(dir) * sp * dt + m.ky * dt, k.fly);
    m.kx *= .85; m.ky *= .85; m.moving = sp > 0;
    if (d < 14 * (k.scale || 1)) hurtPlayer(k.dmg, m);
  }
  // loot
  for (let i = loot.length - 1; i >= 0; i--) {
    const l = loot[i]; l.t += dt;
    if (l.t < .45) { l.x += l.vx * dt; l.y += l.vy * dt; l.vy += 260 * dt; }
    const d = Math.hypot(P.x - l.x, P.y - 6 - l.y);
    if (l.t > .45 && d < 46) { l.x += (P.x - l.x) * dt * 8; l.y += (P.y - 6 - l.y) * dt * 8; }
    if (l.t > .45 && d < 10) {
      if (l.kind === 'coin') { P.gold += l.amt; if (Q.i === 4) { Q.n += l.amt; store.set('eldmere-quest2', Q); if (Q.n >= 30) advance(); } floats.push({ x: P.x, y: P.y - 48, text: '+' + l.amt + ' gold', c: '#F2C14E', life: .9, s: 1 }); sfx.coin(); store.set('eldmere-gold', P.gold); }
      if (l.kind === 'heart') { P.hp = Math.min(P.max, P.hp + 20); floats.push({ x: P.x, y: P.y - 48, text: '+20 HP', c: '#FF7A66', life: .9, s: 1 }); sfx.drink(); }
      if (l.kind === 'potion') { P.pots++; floats.push({ x: P.x, y: P.y - 48, text: '+1 potion', c: '#E58FB8', life: .9, s: 1 }); sfx.coin(); }
      loot.splice(i, 1);
    } else if (l.t > 30) loot.splice(i, 1);
  }
  if (parts.length > 600) parts.splice(0, parts.length - 600);
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; if (p.leaf) p.a += dt * 3; if (p.life <= 0) parts.splice(i, 1); }
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.life -= dt; f.y += (f.vy || -22) * dt; if (f.vy) f.vy *= .9; f.pop = (f.pop || 0) + dt; if (f.life <= 0) floats.splice(i, 1); }
  for (let i = fx.length - 1; i >= 0; i--) { fx[i].t += dt; if (fx[i].t >= fx[i].life) fx.splice(i, 1); }
  target = busy() ? null : nearest();
  if (started) tip('move', touch ? 'Follow the gold arrow to your quest. Tap E near people to talk.' : 'Follow the gold arrow to your quest. Press E near people to talk.');
  { const m = nearestMob(); if (m && Math.hypot(m.x - P.x, m.y - P.y) < 110 && !inTown(P.x, P.y)) tip('attack', touch ? 'Monster nearby! Tap Hit to attack.' : 'Monster nearby! Click to attack where you aim.'); }
  if (P.role && Q.i >= 3) tip('skills', touch ? 'Tap Q and F for your skills. The ring shows the cooldown.' : 'Right click or Q, and Space, are your skills. The bar at the bottom shows the cooldowns.');
  if (P.hp < P.max * .4 && P.pots > 0) tip('potion', touch ? 'Low HP: tap Pot to drink a potion.' : 'Low HP: press R to drink a potion.');
  if (night() > .6) tip('night', 'Night has fallen. Bats come out, and the lamps keep you safe in town.');
  tipT -= dt; $('tip').style.display = tipT > 0 && !busy() && toastT <= 0 && qbT <= 0 ? 'block' : 'none';
  $('lv').textContent = P.lv; $('xpbar').style.width = Math.min(100, P.xp / xpNext(P.lv) * 100) + '%';
  { const xt = `XP ${Math.floor(P.xp)} / ${xpNext(P.lv)}`; if ($('xpt').textContent !== xt) $('xpt').textContent = xt; }
  const z = zoneAt();
  if (z && z.name !== zoneName) { zoneName = z.name; zoneTimer = 2.6; $('zone').innerHTML = ''; const a = document.createTextNode(z.name), s = document.createElement('small'); s.textContent = z.name === 'Hearthhold' ? 'Safe town' : z.name === 'Starfall Hill' ? 'Circle of Callings' : 'Eldmere'; $('zone').append(a, s); }
  zoneTimer -= dt; $('zone').classList.toggle('on', zoneTimer > 0 && !(touch && (tipT > 0 || toastT > 0)));
  toastT -= dt; if (toastT <= 0) $('toast').style.display = 'none';
  if (toastT <= 0 && qbT <= 0 && toastQueue.length) showToast(...toastQueue.shift());
  $('hpn').textContent = Math.ceil(P.hp); $('hpm').textContent = P.max; $('vig').style.opacity = P.hp < P.max * .35 ? .6 + Math.sin(performance.now() / 180) * .3 : 0;
  { const nn = night() > .5; if ($('sunico').dataset.n !== String(nn)) { $('sunico').dataset.n = nn; $('sunico').className = 'ico ' + (nn ? 'moon' : 'sun'); } }
  { const pg = QUESTS[Q.i].prog; $('qbarw').style.display = pg ? 'block' : 'none'; if (pg) $('qbar').style.width = (pg() * 100) + '%'; }
   $('hpbar').style.width = (P.hp / P.max * 100) + '%'; $('shbar').style.width = P.shield ? (P.shield.hp / P.max * 100) + '%' : '0%';
  $('gold').textContent = P.gold; $('pots').textContent = P.pots; $('clock').textContent = clockText() + (fast ? ' · fast' : '');
  updateSkillUI();
}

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

function openParty() { if (!embedded) return toast('Party', 'Open Eldmere from the Dungeon Crew main menu to play with friends.'); partyOpen = true; $('party').style.display = 'flex'; $('pmsg').textContent = ''; renderParty(); }
function closeParty() { partyOpen = false; $('party').style.display = 'none'; }
let partyRenderT = 0;
function renderPartySoon() { if (partyOpen && performance.now() - partyRenderT > 800) renderParty(); }
function renderParty() {
  partyRenderT = performance.now();
  const box = $('pbody'); box.innerHTML = '';
  const n = PARTY.members.length, inTown = [...PARTY.peers.values()].filter((p) => performance.now() - p.seen < 4000).length + 1;
  $('pchip').style.display = PARTY.code ? 'block' : 'none';
  $('pchip').textContent = PARTY.code ? `Party ${PARTY.code} · ${inTown} in town` : '';
  if (!partyOpen) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  if (!PARTY.code) {
    box.append(el('p', 'pnote', 'Make a party and share its code, or type a friend\'s code. Your crew will see each other walk around Eldmere.'));
    const name = el('input'); name.id = 'pname'; name.placeholder = 'Your name'; name.maxLength = 16; name.value = myName();
    const create = el('button', 'pbig', 'Create party'); create.disabled = partyBusy;
    create.addEventListener('click', () => { partyBusy = true; $('pmsg').textContent = ''; toParent({ type: 'dc:party-create', name: $('pname').value }); renderParty(); });
    const code = el('input'); code.id = 'pcode'; code.placeholder = 'Party code'; code.maxLength = 6; code.autocapitalize = 'characters';
    const join = el('button', 'pghost', 'Join'); join.disabled = partyBusy;
    join.addEventListener('click', () => { partyBusy = true; $('pmsg').textContent = ''; toParent({ type: 'dc:party-join', name: $('pname').value, code: $('pcode').value }); renderParty(); });
    const r1 = el('div', 'prow'); r1.append(el('label', '', 'Name'), name);
    const r2 = el('div', 'prow'); r2.append(code, join);
    box.append(r1, create, el('p', 'por', 'or join a friend'), r2);
    for (const inp of [name, code]) inp.addEventListener('keydown', (e) => e.stopPropagation());
    return;
  }
  const c = el('div', 'pcode'); c.append(el('small', '', 'Party code'), el('b', '', PARTY.code)); box.append(c);
  box.append(el('p', 'pnote', `Share this code with up to ${4 - 1} friends. When anyone goes down the Deepwell, the whole party goes to the lobby together.`));
  const list = el('ul', 'plist');
  for (const m of PARTY.members) {
    const li = el('li'); const p = PARTY.peers.get(m.id), here = m.id === PARTY.me || (p && performance.now() - p.seen < 4000);
    const role = m.id === PARTY.me ? P.role : p && p.role;
    li.append(el('b', '', m.name + (m.id === PARTY.me ? ' (you)' : '') + (m.id === PARTY.hostId ? ' ★' : '')),
      el('span', '', (role ? ROLES[role].name : 'No weapon yet') + (m.id === PARTY.me ? ` · Lv ${P.lv}` : p ? ` · Lv ${p.lv}` : '')),
      el('em', here ? 'on' : '', here ? 'In town' : 'In the lobby'));
    list.append(li);
  }
  box.append(list);
  const r = el('div', 'prow');
  const wave = el('button', 'pbig', 'Wave (G)'); wave.addEventListener('click', () => { doWave(); });
  const leave = el('button', 'pghost', 'Leave party'); leave.addEventListener('click', () => toParent({ type: 'dc:party-leave' }));
  r.append(wave, leave); box.append(r);
}
$('pclose').addEventListener('click', closeParty);
$('pchip').addEventListener('click', openParty);
let myWave = 0;
function doWave() { if (!PARTY.code) return openParty(); myWave = 2.2; toParent({ type: 'dc:wave' }); sfx.talk(); if (livePeers().length) errand('wave'); }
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

// ---------------- Chapters 1-6: The Six Fallen and the Heart Shards. Plus Pip's daily errands, Tess's request, the Journal (J).
const CH1 = 8, SHARD_Q = 12, CH1_END = 14;
const CH2 = 14, SHARD2_Q = 18, CH2_END = 20;
const CH3 = 20, SHARD3_Q = 21, CH3_END = 23;
const CH4 = 23, SHARD4_Q = 24, CH4_END = 26;
const CH5 = 26, SHARD5_Q = 27, CH5_END = 29;
const CH6 = 29, SHARD6_Q = 31, CH6_END = 33;
const STORY_END = CH6_END;
const SHARP_COST = 40;
const FALLEN = ['Gloop Mother', 'Spore Queen', 'Hollow King', 'Ember Dragon', 'Rot Wyrm', 'Prismaurus'];
const PROLOGUE_STEPS = ['Talk to Lolo Tomas', 'Follow Lolo Tomas', 'Choose your weapon', 'Defeat 3 slimes', 'Collect 30 gold', 'Report to Guildmaster Maren', 'Find the Mossy Grotto', 'Look down the Deepwell'];
const CH1_STEPS = ['Report to Guildmaster Maren', 'Sharpen your weapon at the Forge', 'Pick 3 glowing herbs', 'Bring the herbs to Sister Lio', 'Defeat the Gloop Mother', 'Bring the Heart Shard to Maren'];
const CH2_STEPS = ['Talk to Guildmaster Maren', 'Visit Farmer Tess', 'Defeat 4 sporecaps', 'Bring the spores to Sister Lio', 'Defeat the Spore Queen', 'Bring the Heart Shard to Maren'];
const CH3_STEPS = ['Talk to Brannoc at the Forge', 'Defeat the Hollow King', 'Bring the Heart Shard to Maren'];
const CH4_STEPS = ['Talk to the Wandering Delver', 'Defeat Ashmaw', 'Bring the Heart Shard to Maren'];
const CH5_STEPS = ['Talk to Old Fisher Ben', 'Defeat the Rothand Wyrm', 'Bring the Heart Shard to Maren'];
const CH6_STEPS = ['Pick 3 blue crystals', 'Bring the crystals to Sister Lio', 'Defeat Prismaurus', 'Return the final Heart Shard to Maren'];
const CHAPTER_META = [
  { start: 0, name: 'Prologue · A New Delver', short: 'Prologue', sub: '', cardLead: '', steps: PROLOGUE_STEPS },
  { start: CH1, name: 'Chapter 1 · The Gloop Mother', short: 'Chapter 1', sub: 'The Gloop Mother', cardLead: 'Something stirs at the bottom of the Deepwell.', steps: CH1_STEPS },
  { start: CH2, name: 'Chapter 2 · The Spore Queen', short: 'Chapter 2', sub: 'The Spore Queen', cardLead: 'Spores are drifting up from below, and the farm is the first to feel it.', steps: CH2_STEPS },
  { start: CH3, name: 'Chapter 3 · The Hollow King', short: 'Chapter 3', sub: 'The Hollow King', cardLead: 'Heat and embers rise from the Molten Forge below.', steps: CH3_STEPS },
  { start: CH4, name: 'Chapter 4 · The Ember Dragon', short: 'Chapter 4', sub: 'The Ember Dragon', cardLead: 'Ash and roar drift up from the Dragon\'s Roost.', steps: CH4_STEPS },
  { start: CH5, name: 'Chapter 5 · The Rot Wyrm', short: 'Chapter 5', sub: 'The Rot Wyrm', cardLead: 'Foul poison seeps from the Rot Warrens below.', steps: CH5_STEPS },
  { start: CH6, name: 'Chapter 6 · The Crystal Wastes', short: 'Chapter 6', sub: 'The Crystal Wastes', cardLead: 'A prism beam shines in the deepest dark.', steps: CH6_STEPS },
];
const SHARD_CHAPTERS = [
  { shards: 1, bossQ: SHARD_Q, floor: 0, floorName: 'Sunken Cellar', title: 'Gloopbane',
    beam: [255, 140, 200], ring: [255, 180, 220], spark: '#FF9AD0',
    cardSub: 'One Heart Shard is home. Five Fallen still hold the rest.',
    loloLines: ['Apo... is that what I think it is? You beat the Gloop Mother!', 'That glow in your hands is a Heart Shard. Hurry, take it to Maren at the Guild Hall!'],
    marenAsk: ['Is that... a Heart Shard? After all these years.', 'Hold it over the Deepwell. The Heart remembers where it belongs.'],
    marenPlaced: ['Feel that? The water in the well is warm again. One shard home, five to go.', 'For this, the Guild names you Gloopbane. Wear it proudly. Your crewmates will see it over your head.'],
    reward: [150, 200, 0] },
  { shards: 2, bossQ: SHARD2_Q, floor: 1, floorName: 'Fungal Caverns', title: 'Sporebane',
    beam: [180, 255, 160], ring: [200, 255, 180], spark: '#A8F08A',
    cardSub: 'Two Heart Shards are home. Four Fallen still wait below.',
    loloLines: ['You are back, and awake! The Spore Queen is beaten?', 'Another Heart Shard... Go, apo, Maren is waiting!'],
    marenAsk: ['The second shard. It is cold, like it has been asleep.', 'Hold it over the Deepwell, like before.'],
    marenPlaced: ['Two shards. The air in town already smells cleaner. Tess will have her mushrooms back.', 'The Guild names you Sporebane. And this is from all of us.'],
    reward: [250, 300, 2] },
  { shards: 3, bossQ: SHARD3_Q, floor: 2, floorName: 'Molten Forge', title: 'Crownbreaker',
    beam: [255, 170, 80], ring: [255, 200, 120], spark: '#FFB050',
    cardSub: 'Three Heart Shards are home. Halfway to restoring the Heart.',
    loloLines: ['You survived the Molten Forge, apo! The Hollow King is defeated?', 'That ember-hot Heart Shard belongs in the well. Take it to Maren!'],
    marenAsk: ['This shard burns like a forge coal. The Hollow King guarded it for centuries.', 'Hold it over the Deepwell, Delver.'],
    marenPlaced: ['Three shards home! Halfway there, and the hearths in town burn steadier already.', 'The Guild names you Crownbreaker. Speak to the Wandering Delver next — Ashmaw stirs below the forge.'],
    reward: [300, 350, 1] },
  { shards: 4, bossQ: SHARD4_Q, floor: 3, floorName: "Dragon's Roost", title: 'Dragonslayer',
    beam: [255, 100, 70], ring: [255, 150, 100], spark: '#FF7048',
    cardSub: 'Four Heart Shards are home. Only two Fallen remain.',
    loloLines: ['You brought down Ashmaw?! Even the old songs did not dare that!', 'Take the fourth Heart Shard to Maren right away, apo!'],
    marenAsk: ['A dragon\'s Heart Shard... Eldmere owes you more than coin can pay.', 'Set it into the Deepwell with the others.'],
    marenPlaced: ['Four shards home! Even the smoke over the hills is clearing.', 'The Guild names you Dragonslayer. Old Fisher Ben saw something foul near the lake — go ask him.'],
    reward: [400, 450, 2] },
  { shards: 5, bossQ: SHARD5_Q, floor: 4, floorName: 'Rot Warrens', title: 'Wyrmbane',
    beam: [140, 240, 120], ring: [180, 255, 150], spark: '#9BE870',
    cardSub: 'Five Heart Shards are home. One last Fallen guards the final shard.',
    loloLines: ['You made it out of the Rot Warrens alive, apo! The Wyrm is no more!', 'Bring that fifth Heart Shard to Maren — only one left after this!'],
    marenAsk: ['The fifth shard. Even through the poison, its light is pure.', 'Hold it over the Deepwell, Delver.'],
    marenPlaced: ['Five shards home! The lake runs clear again. Only Prismaurus remains in the Crystal Wastes.', 'The Guild names you Wyrmbane. Gather three blue crystals around town for Sister Lio before the final climb down.'],
    reward: [500, 550, 2] },
  { shards: 6, bossQ: SHARD6_Q, floor: 5, floorName: 'Crystal Wastes', title: 'Heartkeeper',
    beam: [140, 220, 255], ring: [200, 240, 255], spark: '#9AD7F0',
    cardSub: 'All six Heart Shards are home!',
    loloLines: ['Prismaurus is defeated! Apo, you have all six Heart Shards!', 'Maren and the whole town are waiting. Place the last shard in the Deepwell!'],
    marenAsk: ['The sixth and final Heart Shard... After all these years, the Heart can be whole again.', 'Hold it over the Deepwell, hero. Finish what you started.'],
    marenPlaced: ['Look at the Deepwell! All six Heart Shards are home, and the Heart of Eldmere beats once more.', 'The Guild names you Heartkeeper, savior of Eldmere. Every floor below is now yours to delve anytime!'],
    reward: [750, 800, 3] },
];
const story = store.get('eldmere-story', { shards: 0, title: null, sharp: false, tess: 0, pipMet: false, cleared: [] });
if (!Array.isArray(story.cleared)) story.cleared = [];
if (story.vest) { P.max = maxHpFor(P.lv); P.hp = P.max; }
const say = (...a) => { openDialog(...a); return true; };
function saveStory() { store.set('eldmere-story', story); }
function chapterOf(i) {
  if (i >= STORY_END) return null;
  let meta = CHAPTER_META[0];
  for (const c of CHAPTER_META) if (i >= c.start) meta = c;
  return { name: meta.short, step: i - meta.start + 1, of: meta.steps.length };
}
const WELL = { x: 48.5 * T, y: 34.6 * T };

function chapterCard(label, title, sub, then) {   // a big title card, then the normal quest banner
  $('qbl').textContent = label; $('qbt').textContent = title; $('qbh').textContent = sub;
  if (toastT > 0) { toastQueue.unshift([$('toast').firstChild.textContent, $('toast').lastChild.textContent]); toastT = 0; $('toast').style.display = 'none'; }   // the card goes first
  const b = $('qbanner'); b.classList.remove('show'); b.classList.add('chapter'); void b.offsetWidth; b.classList.add('show'); qbT = 4.4; sfx.level();
  setTimeout(() => { b.classList.remove('chapter'); if (then) then(); }, 4500);
}
function nearestHerb(kind = 'herb') { let b = null, bd = 1e9; for (const h of HERBS) if (!h.gone && h.k === kind) { const d = Math.hypot(h.x - P.x, h.y - P.y); if (d < bd) { bd = d; b = h; } } return b ? { x: b.x, y: b.y - 18 } : null; }
function gift(gold, xp, pots) {
  if (gold) { P.gold += gold; store.set('eldmere-gold', P.gold); floats.push({ x: P.x, y: P.y - 60, text: `+${gold} gold`, c: '#F2C14E', life: 1.6, s: 1.5, vy: -30 }); sfx.coin(); }
  if (pots) { P.pots += pots; floats.push({ x: P.x - 14, y: P.y - 78, text: `+${pots} potion${pots > 1 ? 's' : ''}`, c: '#E58FB8', life: 1.6, s: 1.2, vy: -30 }); }
  burst(P.x, P.y - 20, '#FFE68A', 24, 140, .7); if (xp) gainXp(xp);
}

// ---------------- who has something for you (gold "!" over their head)
function npcHasNews(name) {
  if (name === 'Lolo Tomas') return Q.i === 0;
  if (name === 'Guildmaster Maren') return Q.i === 5 || Q.i === CH1 || Q.i === CH2 || SHARD_CHAPTERS.some((c) => Q.i === c.bossQ + 1);
  if (name === 'Brannoc') return (Q.i === CH1 + 1 && P.gold >= SHARP_COST) || Q.i === CH3;
  if (name === 'Sister Lio') return Q.i === CH1 + 3 || Q.i === CH2 + 3 || Q.i === CH6 + 1;
  if (name === 'Pip') return Q.i >= CH1 && (!story.pipMet || errandsReady());
  if (name === 'Farmer Tess') return Q.i === CH2 + 1 || (Q.i > CH1 && Q.i < CH2 && (story.tess === 0 || story.tess === 2));
  if (name === 'Wandering Delver') return Q.i === CH4;
  if (name === 'Old Fisher Ben') return Q.i === CH5;
  return false;
}

// ---------------- talking to people during the chapter. Returns true when it handled the talk.
function storyTalk(name) {
  const w = P.role ? ROLES[P.role].wname : 'weapon';
  if (name === 'Guildmaster Maren') {
    const turnIn = SHARD_CHAPTERS.find((c) => Q.i === c.bossQ + 1);
    if (turnIn) return say(name, turnIn.marenAsk, () => placeShardFor(turnIn));
    if (Q.i === CH1) return say(name, ['You saw something in the Deepwell? Lolo told me. Sit down, Delver, and listen.',
      'Long ago the Heart of Eldmere kept this valley warm and safe. Then it shattered into six Heart Shards, and six monsters swallowed them. We call them the Fallen.',
      'The first is the Gloop Mother. She nests at the bottom of the Sunken Cellar, and every slime in our fields is one of her children.',
      'Do not go down unready. Brannoc will sharpen your weapon, and Sister Lio knows her herbs. Then bring me that shard.'], () => advance());
    if (Q.i > CH1 && Q.i < SHARD_Q) return say(name, 'Get ready first: Brannoc at the Forge, then Sister Lio at the Moon Chapel. Then the Gloop Mother.');
    if (Q.i === SHARD_Q) return say(name, 'The Gloop Mother waits in the last room of the Sunken Cellar. Go down the Deepwell, Delver. She is bigger than she sounds.');
    if (Q.i === CH2) return say(name, ['Gloopbane. Good, you came. We have trouble, and it smells like mushrooms.',
      'Spores are drifting up the Deepwell at night. Under the Sunken Cellar lie the Fungal Caverns, and the second of the Fallen lives there: the Spore Queen.',
      'Farmer Tess saw it first. Her fields are getting sick. Go see her east of town, then we will plan.'], () => advance());
    if (Q.i > CH2 && Q.i < SHARD2_Q) return say(name, 'Help Tess and Sister Lio first. Spores in your lungs will put you to sleep down there.');
    if (Q.i === SHARD2_Q) return say(name, 'The Fungal Caverns are under the Sunken Cellar. Go down alone and the Deepwell takes you straight there. Keep that ward close.');
    if (Q.i >= CH3 && Q.i < CH3_END) return say(name, Q.i === CH3 ? 'Heat is rising from the Molten Forge. Talk to Brannoc at his forge first.' : 'The Hollow King waits at the bottom of the Molten Forge. Watch the lava and flame jets!');
    if (Q.i >= CH4 && Q.i < CH4_END) return say(name, Q.i === CH4 ? 'Ashmaw rules the Dragon\'s Roost. Ask the Wandering Delver northwest of town how to survive it.' : 'Bring down Ashmaw in the Dragon\'s Roost and claim the fourth Heart Shard.');
    if (Q.i >= CH5 && Q.i < CH5_END) return say(name, Q.i === CH5 ? 'Old Fisher Ben saw poison creeping into the lake. Talk to him south of town.' : 'The Rothand Wyrm lurks in the Rot Warrens. Watch where the ground cracks before it erupts!');
    if (Q.i >= CH6 && Q.i < CH6_END) return say(name, Q.i < SHARD6_Q ? 'Gather three blue crystals and bring them to Sister Lio before facing Prismaurus.' : 'Prismaurus guards the final Heart Shard in the Crystal Wastes. Use the pillars as cover when it charges!');
    if (Q.i >= STORY_END) return say(name, [`All six Heart Shards shine in the Deepwell again, ${story.title || 'Heartkeeper'}.`, 'Eldmere is safe, and you can choose any floor at the Deepwell whenever you want another adventure.']);
    if (Q.i >= CH1_END) return say(name, `${story.shards} shard${story.shards === 1 ? '' : 's'} home, ${6 - story.shards} to go. Rest up, ${story.title || 'Delver'}.`);
    return false;
  }
  if (name === 'Brannoc') {
    if (Q.i === CH3) return say(name, ['Can you feel that heat from the well? Under the caverns lies the Molten Forge, and the Hollow King rules it.',
      'Watch out for Rubble Golems down there — their stone shields block hits from the front. Circle behind them, and never linger on glowing vents.',
      'Go down the Deepwell alone to enter the Molten Forge. Bring back that third Heart Shard!'], () => advance());
    if (Q.i === CH1 + 1) {
      return say(name, [`So Maren sent you. Let me see that ${w}... dull as a spoon.`, `Step up to my anvil — ${SHARP_COST} gold and I'll forge a Tempered Edge (+1) on it!`], () => openForge());
    }
    return false;
  }
  if (name === 'Sister Lio') {
    if (Q.i === CH1 + 2) return say(name, `Glowing herbs, child. The green ones. Pick ${3 - Q.n} more and bring them to me.`);
    if (Q.i === CH2 + 2) return say(name, `Sporecap spores, child, ${4 - Q.n} more. Whisperwood is full of them, west of town.`);
    if (Q.i === CH6) return say(name, `Blue crystals, child. Pick ${3 - Q.n} more around Eldmere and bring them to me.`);
    if (Q.i === CH2 + 3) return say(name, ['Spores from Whisperwood... and they are the same ones in Tess\'s fields. The Spore Queen is waking.',
      '(Sister Lio mixes the spores with moonwater until they stop glowing.)',
      'A Spore Ward, and three potions with it. The Queen puts people to sleep with her clouds. Do not stand in them, and you will be fine.'], () => { gift(0, 60, 3); toast('Got a Spore Ward and 3 potions', 'Now the Spore Queen: Deepwell, Go down alone.'); advance(); });
    if (Q.i === CH1 + 3) return say(name, ['Glowcaps! Fresh ones, too. Give me a moment.', '(Sister Lio grinds the herbs and pours them into three little bottles.)',
      'Three healing potions. The Gloop Mother splits apart when she is hurt, and her little ones bite. Drink before you fall, not after.'], () => { gift(0, 40, 3); toast('Got 3 potions', 'Press R (or the Pot button) to drink one.'); advance(); });
    if (Q.i === CH6 + 1) return say(name, ['Blue crystals! Feel how they hum against each other.',
      '(Sister Lio shapes them into a Prism Charm and packs three fresh potions.)',
      'Prismaurus fires a sweeping beam of crystal light. Hide behind the stone pillars when its spines glow, then strike!'], () => { gift(0, 120, 3); toast('Got a Prism Charm and 3 potions', 'Final Fallen: Prismaurus in the Crystal Wastes.'); advance(); });
    return false;
  }
  if (name === 'Pip') { talkPip(); return true; }
  if (name === 'Farmer Tess') {
    if (Q.i <= CH1) return false;
    if (Q.i === CH2 + 1) return say(name, ['Oh, thank the Moon, a Delver! Look at my fields. Grey fuzz on everything, and it spreads every night.',
      'The spores come out of Whisperwood after dark, on those walking mushrooms. Sporecaps, Lolo calls them.',
      'Bring some of their spores to Sister Lio. If anyone can make sense of them, she can.'], () => { if (story.tess < 1) { story.tess = 1; saveStory(); } advance(); });
    if (Q.i > CH2 + 1 && Q.i <= SHARD2_Q) return say(name, 'My poor mushrooms. Please hurry, dear, the fuzz is on the beans now.');
    if (story.tess === 0) return say(name, ['Spores ate half my mushroom farm. They blow up from the Fungal Caverns, the floor under the Sunken Cellar.',
      'Clear the caverns for me? I will pay you in coin and my famous mushroom stew.'], null, null,
      [{ label: 'I will do it', fn: () => { story.tess = 1; saveStory(); toast('Side quest: Tess\'s Farm', 'Clear the Fungal Caverns (floor 2 of the Deepwell). See it in your Journal (J).'); sfx.chime(); } }, { label: 'Maybe later', fn: null }]);
    if (story.tess === 1) return say(name, 'The Fungal Caverns are under the Sunken Cellar: floor 2 of the Deepwell. Good luck, dear.');
    if (story.tess === 2) return say(name, ['You did it! The air smells like soil again instead of spores.', 'Here: 200 gold, and two bowls of stew for the road.'], () => { story.tess = 3; saveStory(); gift(200, 150, 2); });
    return say(name, 'My mushrooms are growing back! Come by any time, Delver.');
  }
  if (name === 'Wandering Delver') {
    if (Q.i === CH4) return say(name, ['I climbed out of Dragon\'s Roost with singed boots and a story. Ashmaw nests on a stone island over a sea of lava.',
      'When it takes off into the sky, swords cannot reach it — keep moving out of the red meteor marks until it crashes down stunned!',
      'The Deepwell leads straight to the Roost now. Good hunting, Delver.'], () => advance());
    if (Q.i === SHARD4_Q) return say(name, 'Watch the outer rings of the Roost when Ashmaw rages — the stone crumbles into lava!');
    return false;
  }
  if (name === 'Old Fisher Ben') {
    if (Q.i === CH5) return say(name, ['Even the fish can smell it — sour green rot drifting up from the Rot Warrens below the Roost.',
      'The Rothand Wyrm burrows under the mud before bursting up, and Rot Hands try to hold you in place. Keep dodging and stay clear of the acid trails!',
      'Head down the Deepwell alone to reach the Rot Warrens.'], () => advance());
    if (Q.i === SHARD5_Q) return say(name, 'Stay out of the green acid pools in the Rot Warrens, Delver!');
    if (story.shards > 0) return say(name, 'The lake is warmer already. I caught three fish this morning! Whatever you did down there, keep doing it.');
  }
  return false;
}
function storyLolo() {
  if (Q.i === CH1) return 'Maren wants to see you, apo. The Guild Hall, right behind me.';
  if (Q.i === CH1 + 1) return P.gold >= SHARP_COST ? 'Brannoc\'s forge is east of the plaza. Follow the orange glow.' : `Brannoc wants ${SHARP_COST} gold. Slimes south of town drop coins, apo.`;
  if (Q.i === CH1 + 2) return 'Glowing green herbs grow all around Eldmere. Walk over them to pick them.';
  if (Q.i === CH1 + 3) return 'Sister Lio is at the Moon Chapel, south-west of the plaza.';
  if (Q.i === SHARD_Q) return 'The Gloop Mother is at the very bottom of the Sunken Cellar. Go down alone, or bring friends (P) if you like, apo.';
  if (Q.i === SHARD_Q + 1) return 'That shard is warm in your hands, apo! Maren is waiting.';
  if (Q.i === CH2) return 'Maren is looking for you, apo. Something about spores.';
  if (Q.i === CH2 + 1) return 'Tess\'s farm is across the river, east of town.';
  if (Q.i === CH2 + 2) return 'Sporecaps walk in Whisperwood, west of town. More of them at night, apo.';
  if (Q.i === CH2 + 3) return 'Sister Lio is at the Moon Chapel. She will know what those spores are.';
  if (Q.i === SHARD2_Q) return 'The Spore Queen is in the Fungal Caverns. At the Deepwell, choose Go down alone and it takes you there, apo.';
  if (Q.i === CH3) return 'Brannoc knows about the Molten Forge. Talk to him at the forge east of the plaza, apo.';
  if (Q.i === SHARD3_Q) return 'The Hollow King waits in the Molten Forge. Go down alone at the Deepwell, apo.';
  if (Q.i === CH4) return 'Talk to the Wandering Delver northwest of town — he survived Dragon\'s Roost.';
  if (Q.i === SHARD4_Q) return 'Ashmaw awaits in Dragon\'s Roost. Go down alone at the Deepwell, apo.';
  if (Q.i === CH5) return 'Old Fisher Ben by the south lake noticed rot in the water. Go ask him, apo.';
  if (Q.i === SHARD5_Q) return 'The Rothand Wyrm waits in the Rot Warrens. Go down alone at the Deepwell, apo.';
  if (Q.i === CH6) return 'Blue glowing crystals grow around Eldmere. Pick three for Sister Lio, apo.';
  if (Q.i === CH6 + 1) return 'Bring those blue crystals to Sister Lio at the Moon Chapel, apo.';
  if (Q.i === SHARD6_Q) return 'Prismaurus is the last of the Fallen, in the Crystal Wastes. You can do it, apo!';
  if (SHARD_CHAPTERS.some((c) => Q.i === c.bossQ + 1)) return 'Another Heart Shard, apo! Maren is waiting at the Guild Hall.';
  if (Q.i >= STORY_END) return 'All six Heart Shards are home, apo! I never thought I would live to see the Heart whole again.';
  if (Q.i >= CH1_END) return `The well feels alive again, apo. ${6 - story.shards} more shards. I may live to see the Heart whole after all.`;
  return null;
}
let placingShard = false;
function placeShardFor(ch) {
  if (placingShard || Q.i !== ch.bossQ + 1) return;
  placingShard = true;
  fx.push({ k: 'beam', x: WELL.x, y: WELL.y, t: 0, life: 2, c: ch.beam, w: 34 });
  fx.push({ k: 'ring', x: WELL.x, y: WELL.y, r0: 6, r1: 120, t: 0, life: .9, c: ch.ring, w: 3 });
  burst(WELL.x, WELL.y - 10, ch.spark, 60, 220, 1.1); burst(WELL.x, WELL.y - 10, '#FFE68A', 30, 160, .9); shakeIt(.6, 6); sfx.gift();
  story.shards = Math.max(story.shards, ch.shards); story.title = ch.title; saveStory();
  refreshTitle();
  advance(true);
  const [gold, xp, pots] = ch.reward;
  gift(gold, xp, pots);
  setTimeout(() => {
    placingShard = false;
    openDialog('Guildmaster Maren', ch.marenPlaced, () => showChapterCard(Q.i));
  }, 1300);
}
function sharpen() {
  if (P.gold < SHARP_COST) return;
  P.gold -= SHARP_COST; store.set('eldmere-gold', P.gold); story.sharp = true; saveStory();
  for (let i = 0; i < 26; i++) parts.push({ x: P.x + rnd(-6, 6), y: P.y - 20, vx: rnd(-120, 120), vy: rnd(-160, -40), life: .7, c: pick(['#FFD45E', '#FF9A3C', '#FFF2A8']), g: 260, glow: true });
  sfx.clank(); shakeIt(.2, 3);
  toast('Weapon sharpened!', 'Your attacks hit 20% harder in Eldmere.'); advance();
}
function refreshTitle() {
  const R = P.role ? ROLES[P.role] : null;
  const wlv = forgeWeaponLevel();
  if (R) $('role').textContent = (story.title ? story.title + ' · ' : '') + `${R.name} · ${R.wname}${wlv ? ' +' + wlv : ''}`;
}

// ---------------- after a run: the town hears what happened below
function afterDelve(r) {
  const names = r.names || [];
  let changed = false;
  for (const name of names) {
    const idx = FLOOR_NAMES.indexOf(name);
    if (idx >= 0 && !story.cleared.includes(idx)) { story.cleared.push(idx); changed = true; }
  }
  if (Q.i === DEEPWELL_Q && r.floors > 0) advance();
  errand('dkills', r.kills); errand('dfloors', r.floors); errand('dgold', r.gold);
  if (story.tess === 1 && names.includes('Fungal Caverns')) { story.tess = 2; changed = true; toast('Tess will be glad', 'You cleared the Fungal Caverns. Go tell Farmer Tess!'); }
  const ch = SHARD_CHAPTERS.find((c) => Q.i === c.bossQ && names.includes(c.floorName));
  if (ch) {
    if (ch.shards === 2 && story.tess === 1) { story.tess = 2; changed = true; }
    if (changed) saveStory();
    advance();
    return () => openDialog('Lolo Tomas', ch.loloLines);
  }
  if (changed) saveStory();
  return null;
}
function onHerbPicked(h) {
  errand('herbs');
  if (Q.i === CH1 + 2 && h.k === 'herb') { Q.n++; store.set('eldmere-quest2', Q); if (Q.n >= 3) advance(); }
  if (Q.i === CH6 && h.k === 'crystal') { Q.n++; store.set('eldmere-quest2', Q); if (Q.n >= 3) advance(); }
}

// ---------------- Pip's errands: three a day, the same three for everyone on the same day
const ERRANDS = {
  dkills: { need: 25, text: 'Defeat 25 monsters in the Deepwell' },
  dfloors: { need: 2, text: 'Clear 2 floors in the Deepwell' },
  dgold: { need: 150, text: 'Bring home 150 gold from the Deepwell' },
  tkills: { need: 12, text: 'Defeat 12 monsters around Eldmere' },
  herbs: { need: 5, text: 'Pick 5 herbs or crystals' },
  pots: { need: 6, text: 'Break 6 pots or crates' },
  wave: { need: 1, text: 'Wave at a crewmate in Eldmere' },
};
const ERRAND_PAY = { gold: 40, xp: 50 }, ERRAND_BONUS = { gold: 100, pots: 1 };
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function dayPick(day) {   // always one Deepwell errand, plus two others
  let h = 7; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const deep = ['dkills', 'dfloors', 'dgold'], first = deep[h % 3], rest = Object.keys(ERRANDS).filter((k) => k !== first), out = [first];
  while (out.length < 3) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const k = rest[(h >>> 8) % rest.length]; if (!out.includes(k)) out.push(k); }
  return out;
}
let errands = store.get('eldmere-errands', null);
function errandsToday() {
  const day = today();
  if (!errands || errands.day !== day) { errands = { day, list: dayPick(day).map((id) => ({ id, n: 0, paid: false })), bonus: false }; store.set('eldmere-errands', errands); }
  return errands;
}
const errandsOpen = () => Q.i >= CH1;
const errandDone = (e) => e.n >= ERRANDS[e.id].need;
const errandsReady = () => errandsOpen() && errandsToday().list.some((e) => !e.paid && errandDone(e));
function errand(id, n = 1) {
  if (!errandsOpen() || !n) return;
  const E = errandsToday(), e = E.list.find((x) => x.id === id); if (!e || errandDone(e)) return;
  e.n = Math.min(ERRANDS[id].need, e.n + n); store.set('eldmere-errands', E);
  if (errandDone(e)) { toast('Errand done!', ERRANDS[id].text + '. Talk to Pip to get paid.'); sfx.chime(); }
}
function talkPip() {
  if (!errandsOpen()) return openDialog('Pip', 'Errands are for real Delvers. Go down the Deepwell first, then come and see me!');
  const E = errandsToday(), list = (es) => es.map((e) => `${ERRANDS[e.id].text} (${e.n}/${ERRANDS[e.id].need})`).join(', ');
  if (!story.pipMet) {
    story.pipMet = true; saveStory();
    return openDialog('Pip', ['Psst! You, the new Delver. I hand out errands: three new ones every day.', 'Do them in town or down the Deepwell, then come back and I pay you. Your Journal (J) keeps track.', `Today: ${list(E.list)}.`]);
  }
  const ready = E.list.filter((e) => !e.paid && errandDone(e));
  if (ready.length) {
    for (const e of ready) e.paid = true;
    const all = E.list.every((e) => e.paid) && !E.bonus; if (all) E.bonus = true;
    store.set('eldmere-errands', E);
    const gold = ready.length * ERRAND_PAY.gold + (all ? ERRAND_BONUS.gold : 0);
    gift(gold, ready.length * ERRAND_PAY.xp, all ? ERRAND_BONUS.pots : 0);
    const open = E.list.filter((e) => !e.paid);
    return openDialog('Pip', [`${ready.length === 1 ? 'An errand' : ready.length + ' errands'} done? Nice! Here is ${gold} gold.` + (all ? ' Plus a potion for doing all three today.' : ''),
      open.length ? `Still open: ${list(open)}.` : 'That is everything for today. New errands tomorrow!']);
  }
  const open = E.list.filter((e) => !e.paid);
  return openDialog('Pip', open.length ? `Today's errands: ${list(open)}.` : 'All done for today! New errands tomorrow.');
}

// ---------------- the Journal (J, or tap the quest box)
let journalOpen = false;
function openJournal() { journalOpen = true; renderJournal(); $('journal').style.display = 'flex'; sfx.talk(); }
function closeJournal() { journalOpen = false; $('journal').style.display = 'none'; }
$('jclose').addEventListener('click', closeJournal);
$('quest').addEventListener('click', () => { if (!busy()) openJournal(); });
function renderJournal() {
  const box = $('jbody'); box.innerHTML = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const sec = (title) => { const s = el('section'); s.append(el('h3', '', title)); box.append(s); return s; };
  // the story so far
  let meta = CHAPTER_META[0];
  for (const c of CHAPTER_META) if (Q.i >= c.start) meta = c;
  const s1 = sec(meta.name), ol = el('ol', 'jsteps');
  meta.steps.forEach((t, k) => {
    const i = meta.start + k;
    const cls = i < Q.i ? 'done' : i === Q.i ? 'now' : 'later';
    ol.append(el('li', cls, i === Q.i ? QUESTS[Q.i].text() : t));
  });
  s1.append(ol);
  if (Q.i >= STORY_END) s1.append(el('p', 'jnote', 'Story complete! All six Heart Shards are home. Choose any floor at the Deepwell.'));
  // heart shards
  const s2 = sec(`Heart Shards · ${story.shards} / 6`), row = el('div', 'jshards');
  FALLEN.forEach((f, k) => { const d = el('div', k < story.shards ? 'got' : ''); d.append(el('i', 'ico shard'), el('span', '', k < story.shards ? f : '???')); row.append(d); });
  s2.append(row);
  // side quests
  if (Q.i > CH1) {
    const s3 = sec('Side quests'), t = ['Talk to Farmer Tess on her farm, east of town.', 'Clear the Fungal Caverns (floor 2 of the Deepwell).', 'Done! Go back to Farmer Tess for your reward.', 'Done. Tess is growing mushrooms again.'][story.tess];
    const li = el('div', 'jside ' + (story.tess === 3 ? 'done' : '')); li.append(el('b', '', 'Spores on the Farm'), el('span', '', t)); s3.append(li);
  }
  // Pip's errands
  const s4 = sec("Pip's errands · today");
  if (!errandsOpen()) s4.append(el('p', 'jnote', 'Finish the prologue to get daily errands from Pip.'));
  else for (const e of errandsToday().list) {
    const need = ERRANDS[e.id].need, d = el('div', 'jerr ' + (e.paid ? 'paid' : errandDone(e) ? 'ready' : ''));
    const bar = el('i'); bar.style.width = Math.round(e.n / need * 100) + '%'; const b = el('u'); b.append(bar);
    d.append(el('b', '', ERRANDS[e.id].text), el('span', '', e.paid ? 'Paid' : errandDone(e) ? 'Done! Talk to Pip' : `${e.n} / ${need}`), b); s4.append(d);
  }
  // delve record
  const s5 = sec('Deepwell record'), g = el('div', 'jstats');
  for (const [k, v] of [['Runs finished', delves.runs], ['Floors cleared', delves.floors], ['Deepest floor', delves.best || '-'], ['Monsters defeated', delves.kills]]) { const c = el('div'); c.append(el('b', '', String(v)), el('span', '', k)); g.append(c); }
  s5.append(g);
}

// ---------------- in the world: the shard you carry, and the well once a shard is home
function drawStoryFx(now) {
  if (SHARD_CHAPTERS.some((c) => Q.i === c.bossQ + 1)) {
    const y = P.y - 64 + Math.sin(now / 300) * 3;
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,120,200,.25)'; ctx.beginPath(); ctx.arc(P.x, y, 10 + Math.sin(now / 200) * 2, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(ICONS.shard, Math.round(P.x - 8), Math.round(y - 8));
  }
  if (story.shards > 0) {
    ctx.globalCompositeOperation = 'lighter';
    const a = .18 + Math.sin(now / 700) * .06, g = ctx.createRadialGradient(WELL.x, WELL.y - 6, 4, WELL.x, WELL.y - 6, 54);
    g.addColorStop(0, `rgba(255,140,210,${a * 2})`); g.addColorStop(1, 'rgba(255,140,210,0)'); ctx.fillStyle = g; ctx.fillRect(WELL.x - 60, WELL.y - 66, 120, 120);
    ctx.globalCompositeOperation = 'source-over';
    if (Math.random() < .25) parts.push({ x: WELL.x + rnd(-14, 14), y: WELL.y - rnd(0, 10), vx: rnd(-6, 6), vy: -rnd(20, 40), life: 1.2, c: pick(['#FF9AD0', '#FFE68A']), g: 0, glow: true });
  }
}
function updateStoryHud() {
  const show = Q.i >= CH1; $('shardchip').style.display = show ? '' : 'none'; if (show) $('shards').textContent = story.shards + '/6';
}

// ---------------- music and settings: the game page plays the songs (client/js/music.js); we say which one
let songNow = null, songT = 0;
function wantedTownSong() {
  if (mobs.some((m) => m.type === 'king' && !m.dead && Math.hypot(m.x - P.x, m.y - P.y) < 420)) return 'boss';
  return night() > .5 ? 'eldmere-night' : 'eldmere';
}
function updateSong(dt) {
  if (!embedded || (songT -= dt) > 0) return; songT = 1;
  const s = wantedTownSong(); if (s !== songNow) { songNow = s; toParent({ type: 'dc:song', name: s }); }
}
window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'dc:show') songNow = null; });
$('hset').addEventListener('click', () => { $('helpcard').style.display = 'none'; embedded ? toParent({ type: 'dc:settings' }) : toast('Settings', 'Open Eldmere from the Dungeon Crew main menu to change settings.'); });

// ---------------- full screen (phones): the game page goes full screen; iPhones can't, so we say how to add it to the home screen
{
  const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
  const can = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const bX = $('bX');
  if (!touch || standalone) bX.style.display = 'none';
  const goFull = () => {
    if (!can) return toast('Full screen on iPhone', 'Tap Share, then Add to Home Screen. Open Dungeon Crew from your home screen and it fills the whole screen.');
    if (embedded) return toParent({ type: 'dc:fullscreen' });
    const d = document.documentElement, on = document.fullscreenElement || document.webkitFullscreenElement;
    if (on) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else Promise.resolve((d.requestFullscreen || d.webkitRequestFullscreen).call(d)).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
  };
  // touchend, not touchstart: browsers only allow full screen from a finished tap
  bX.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  bX.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); unlock(); goFull(); });
  bX.addEventListener('click', goFull);
  const label = (on) => { bX.textContent = on ? 'Exit' : 'Full'; };
  window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'dc:fullstate') label(!!e.data.on); });
  document.addEventListener('fullscreenchange', () => label(!!document.fullscreenElement));
}


// ---------------- Story Intro Cutscene: The Legend of Eldmere & The Six Lost Guardians
const CS_GUARDIANS = [
  { role: 'warden',   file: '../assets/warden-orange.png',   weapon: 'hammer', col: '#5EC88A', name: 'Warden' },
  { role: 'engineer', file: '../assets/engineer-teal.png',   weapon: 'wrench', col: '#E8C878', name: 'Engineer' },
  { role: 'cleric',   file: '../assets/cleric-blue.png',     weapon: 'holy',   col: '#7AC8F0', name: 'Cleric' },
  { role: 'archer',   file: '../assets/archer-pink.png',     weapon: 'bow',    col: '#8CE05A', name: 'Archer' },
  { role: 'mage',     file: '../assets/mage-teal.png',       weapon: 'staff',  col: '#FF8A2A', name: 'Mage' },
  { role: 'knight',   file: '../assets/knight-orange.png',   weapon: 'sword',  col: '#F2C14E', name: 'Knight' },
];
const CS_SHARDS = ['#FF9AD0', '#A8F08A', '#FFB050', '#FF7048', '#9BE870', '#9AD7F0'];
const CS_SCENES = [
  { title: 'The Valley of Eldmere', dur: 5.8, text: 'Long ago, the Heart of Eldmere shone above the town, keeping this quiet valley warm, bright, and safe.' },
  { title: 'The Six Guardians', dur: 6.2, text: 'Six Guardians protected Eldmere — the Warden, Engineer, Cleric, Archer, Mage, and Knight — each wielding a legendary weapon.' },
  { title: 'The Shattering of the Heart', dur: 6.2, text: 'Then darkness rose from the Deepwell. The Heart shattered into six glowing Shards, swallowed by six monstrous Fallen below.' },
  { title: 'The Vanished Guardians', dur: 6.5, text: 'The Six Guardians marched into the Deepwell to save the valley... and never returned. Only their six weapons remained on Starfall Hill.' },
  { title: 'The Deepwell Stirs', dur: 5.8, text: 'Years passed in uneasy peace. Last night, the Deepwell glowed again — the six Fallen are waking in the dark.' },
  { title: 'A New Delver Awakens', dur: 6.0, text: 'Step forward, Delver. Claim a Guardian\'s weapon, recover the six Heart Shards, and restore the Heart of Eldmere!' },
];
const csImgs = [];
let csLoaded = false, csIdx = 0, csT = 0, csSparks = [];
function loadCsImgs() {
  if (csLoaded) return;
  csLoaded = true;
  CS_GUARDIANS.forEach((g, i) => { load(g.file).then((im) => { csImgs[i] = im; }); });
}
function csSound(idx) {
  if (!AC || AC.state !== 'running') return;
  if (idx === 0) sfx.chime();
  else if (idx === 1) sfx.level();
  else if (idx === 2) sfx.boom();
  else if (idx === 3) sfx.chime();
  else if (idx === 4) sfx.thud();
  else if (idx === 5) sfx.gift();
}
function csSetScene(i) {
  csIdx = i; csT = 0; csSparks = [];
  const sc = CS_SCENES[csIdx];
  $('cstitle').textContent = sc.title;
  $('cstext').textContent = '';
  $('csnext').textContent = csIdx >= CS_SCENES.length - 1 ? 'Begin Story' : 'Next';
  const dots = $('csdots'); dots.innerHTML = '';
  CS_SCENES.forEach((_, k) => {
    const el = document.createElement('i');
    if (k < csIdx) el.className = 'done';
    else if (k === csIdx) el.className = 'on';
    dots.append(el);
  });
  csSound(csIdx);
}
function openCutscene() {
  loadCsImgs();
  cutsceneOpen = true;
  $('cutscene').classList.add('show');
  csSetScene(0);
}
function closeCutscene() {
  cutsceneOpen = false;
  $('cutscene').classList.remove('show');
  store.set('eldmere-intro-seen', true);
  if (!store.get('eldmere-guide-seen', false)) {
    store.set('eldmere-guide-seen', true);
    $('helpcard').style.display = 'block';
  }
}
function csAdvance() {
  unlock();
  const sc = CS_SCENES[csIdx];
  if (csT * 42 < sc.text.length) { csT = Math.max(csT, sc.text.length / 42 + 0.1); $('cstext').textContent = sc.text; return; }
  if (csIdx < CS_SCENES.length - 1) csSetScene(csIdx + 1);
  else closeCutscene();
}
$('csnext').addEventListener('click', (e) => { e.stopPropagation(); csAdvance(); });
$('csskip').addEventListener('click', (e) => { e.stopPropagation(); closeCutscene(); });
$('cscv').addEventListener('click', () => csAdvance());
$('hintro').addEventListener('click', () => { $('helpcard').style.display = 'none'; openCutscene(); });
$('jintro').addEventListener('click', () => { closeJournal(); openCutscene(); });
window.addEventListener('keydown', (e) => {
  if (!cutsceneOpen) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') { e.preventDefault(); e.stopImmediatePropagation(); closeCutscene(); }
  else if (k === ' ' || k === 'enter' || k === 'e') { e.preventDefault(); e.stopImmediatePropagation(); csAdvance(); }
}, true);

function drawHeartCrystal(x, cx, cy, r, col, crack) {
  x.save(); x.translate(Math.round(cx), Math.round(cy));
  x.fillStyle = col;
  x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.72, 0); x.lineTo(0, r); x.lineTo(-r * 0.72, 0); x.closePath(); x.fill();
  x.fillStyle = 'rgba(255,255,255,.55)';
  x.beginPath(); x.moveTo(0, -r * 0.8); x.lineTo(r * 0.35, -r * 0.1); x.lineTo(0, r * 0.1); x.lineTo(-r * 0.35, -r * 0.1); x.closePath(); x.fill();
  if (crack > 0) {
    x.strokeStyle = '#FFF0D6'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(0, -r * 0.7); x.lineTo(-r * 0.2, -r * 0.1); x.lineTo(r * 0.25, r * 0.25); x.lineTo(-r * 0.1, r * 0.7); x.stroke();
  }
  x.restore();
}

function drawCutscene(dt, now) {
  const sc = CS_SCENES[csIdx];
  csT += dt;
  const shown = Math.min(sc.text.length, Math.floor(csT * 42));
  if ($('cstext').textContent.length !== shown) $('cstext').textContent = sc.text.slice(0, shown);
  if (csT >= sc.dur) {
    if (csIdx < CS_SCENES.length - 1) csSetScene(csIdx + 1);
    else { closeCutscene(); return; }
  }
  const c = $('cscv'), x = c.getContext('2d'), W = 320, H = 180;
  x.imageSmoothingEnabled = false;
  const t = csT;

  // Sky + backdrop per scene
  const grad = x.createLinearGradient(0, 0, 0, H);
  if (csIdx === 0 || csIdx === 5) { grad.addColorStop(0, '#1D2948'); grad.addColorStop(0.55, '#5A3E52'); grad.addColorStop(1, '#263829'); }
  else if (csIdx === 1) { grad.addColorStop(0, '#18243E'); grad.addColorStop(0.6, '#364A5E'); grad.addColorStop(1, '#223326'); }
  else if (csIdx === 2) { grad.addColorStop(0, '#1A0812'); grad.addColorStop(0.6, '#481420'); grad.addColorStop(1, '#140A12'); }
  else { grad.addColorStop(0, '#090714'); grad.addColorStop(0.65, '#1B1330'); grad.addColorStop(1, '#0F1518'); }
  x.fillStyle = grad; x.fillRect(0, 0, W, H);

  // Twinkling pixel stars
  for (let i = 0; i < 28; i++) {
    const sx = (i * 53 + 17) % W, sy = (i * 29 + 7) % 86;
    const al = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now / 350 + i * 1.7));
    x.fillStyle = `rgba(255,244,214,${al})`; x.fillRect(sx, sy, 1, 1);
  }

  // Rolling hills + village silhouette
  x.fillStyle = csIdx === 2 ? '#22101A' : '#1B2B22';
  for (let i = 0; i < W; i += 4) {
    const h = 112 + Math.sin(i * 0.025 + 1) * 10 + Math.cos(i * 0.05) * 4;
    x.fillRect(i, h, 4, H - h);
  }
  x.fillStyle = csIdx === 2 ? '#160B12' : '#263B28';
  x.fillRect(0, 126, W, 54);

  // Subtle houses on horizon in scenes 0, 1, 5
  if (csIdx === 0 || csIdx === 1 || csIdx === 5) {
    for (const [hx, hy, hw, hh] of [[32, 108, 22, 18], [64, 112, 18, 14], [238, 110, 24, 16], [272, 114, 18, 12]]) {
      x.fillStyle = '#1C1514'; x.fillRect(hx, hy, hw, hh);
      x.fillStyle = '#4A2B24'; x.beginPath(); x.moveTo(hx - 3, hy); x.lineTo(hx + hw / 2, hy - 9); x.lineTo(hx + hw + 3, hy); x.closePath(); x.fill();
      x.fillStyle = '#F2C14E'; x.fillRect(hx + 5, hy + 6, 3, 4); x.fillRect(hx + hw - 8, hy + 6, 3, 4);
    }
  }

  // The Deepwell stone rim in center-bottom
  const wx = 160, wy = 144;
  x.fillStyle = '#3A3342'; x.beginPath(); x.ellipse(wx, wy, 36, 12, 0, 0, 7); x.fill();
  x.fillStyle = '#120D18'; x.beginPath(); x.ellipse(wx, wy, 26, 8, 0, 0, 7); x.fill();

  // ---- Scene-specific animations ----
  if (csIdx === 0) {
    // Glowing golden Heart of Eldmere floating above the town + drifting fireflies
    const bob = Math.sin(t * 2.5) * 4;
    const g = x.createRadialGradient(wx, 72 + bob, 4, wx, 72 + bob, 56);
    g.addColorStop(0, 'rgba(255,220,120,.85)'); g.addColorStop(1, 'rgba(255,180,80,0)');
    x.fillStyle = g; x.fillRect(wx - 56, 16 + bob, 112, 112);
    drawHeartCrystal(x, wx, 72 + bob, 20, '#F2C14E', 0);
    for (let i = 0; i < 16; i++) {
      const fx2 = (wx + Math.sin(t * 0.9 + i * 2.1) * 95 + W) % W;
      const fy2 = 128 - ((t * 14 + i * 19) % 85);
      x.fillStyle = i % 2 ? '#FFE68A' : '#9AD7F0'; x.fillRect(Math.round(fx2), Math.round(fy2), 2, 2);
    }
  } else if (csIdx === 1) {
    // The 6 classic Guardians march in from both sides around the Heart!
    const bob = Math.sin(t * 2.5) * 3;
    drawHeartCrystal(x, wx, 52 + bob, 14, '#F2C14E', 0);
    const enter = Math.min(1, t / 1.4);
    const ease = 1 - Math.pow(1 - enter, 3);
    CS_GUARDIANS.forEach((gd, i) => {
      const targetX = 48 + i * 44;
      const startX = i < 3 ? -30 - i * 18 : W + 30 + (5 - i) * 18;
      const gx = startX + (targetX - startX) * ease;
      const step = enter < 1 ? Math.abs(Math.sin(t * 14 + i)) * 3 : Math.sin(t * 3 + i) * 1;
      const gy = 114 - step;
      // Aura glow behind guardian
      const ag = x.createRadialGradient(gx, gy + 12, 2, gx, gy + 12, 22);
      ag.addColorStop(0, gd.col + '55'); ag.addColorStop(1, gd.col + '00');
      x.fillStyle = ag; x.fillRect(gx - 22, gy - 10, 44, 44);
      x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(gx, 134, 11, 3.5, 0, 0, 7); x.fill();
      if (csImgs[i]) x.drawImage(csImgs[i], Math.round(gx - 16), Math.round(gy - 4), 32, 32);
      // Floating weapon emblem above each guardian
      if (WEAP && AV.wpiv[gd.weapon] && enter > 0.7) {
        const [wi] = AV.wpiv[gd.weapon];
        x.globalAlpha = Math.min(1, (enter - 0.7) / 0.3);
        x.drawImage(WEAP, wi * 24, 0, 24, 24, Math.round(gx - 10), Math.round(gy - 24 + Math.sin(t * 3.5 + i) * 2), 20, 20);
        x.globalAlpha = 1;
      }
    });
  } else if (csIdx === 2) {
    // The Heart cracks, flashes, and shatters into 6 Heart Shards falling into the Deepwell!
    const shatterAt = 1.6;
    const shakeX = t > 0.8 && t < 2.2 ? (Math.random() - 0.5) * 6 : 0;
    const shakeY = t > 0.8 && t < 2.2 ? (Math.random() - 0.5) * 4 : 0;
    x.save(); x.translate(shakeX, shakeY);
    if (t < shatterAt) {
      const pulse = 1 + Math.sin(t * 18) * 0.08;
      drawHeartCrystal(x, wx, 64, 20 * pulse, '#F2A541', t > 0.6 ? 1 : 0);
    } else {
      const k = Math.min(1, (t - shatterAt) / 2.2);
      if (t - shatterAt < 0.35) {
        x.fillStyle = `rgba(255,240,214,${1 - (t - shatterAt) / 0.35})`;
        x.fillRect(0, 0, W, H);
      }
      CS_SHARDS.forEach((col, i) => {
        const ang = (i / 6) * Math.PI * 2 + 0.3;
        const spread = Math.sin(Math.min(1, k * 1.4) * Math.PI) * 78;
        const sx = wx + Math.cos(ang) * spread * (1 - k * 0.75);
        const sy = 64 + Math.sin(ang) * spread * 0.35 + k * k * 84;
        if (sy < wy + 6) {
          drawHeartCrystal(x, sx, sy, 7, col, 0);
          x.fillStyle = col; x.fillRect(Math.round(sx - 1), Math.round(sy - 10), 2, 6);
        }
      });
    }
    x.restore();
  } else if (csIdx === 3) {
    // The 6 Guardians walk into the Deepwell vortex and vanish, leaving their 6 weapons on pedestals!
    const vg = x.createRadialGradient(wx, wy, 4, wx, wy, 44);
    vg.addColorStop(0, 'rgba(184,110,240,.65)'); vg.addColorStop(1, 'rgba(184,110,240,0)');
    x.fillStyle = vg; x.fillRect(wx - 44, wy - 44, 88, 88);
    const march = Math.min(1, t / 2.6);
    CS_GUARDIANS.forEach((gd, i) => {
      const sx = 46 + i * 45;
      const gx = sx + (wx - sx) * march;
      const gy = 116 + (wy - 116) * march - Math.abs(Math.sin(t * 10 + i)) * 2;
      const alpha = Math.max(0, 1 - Math.max(0, (t - 1.7) / 1.0));
      if (alpha > 0.02 && csImgs[i]) {
        x.globalAlpha = alpha;
        x.drawImage(csImgs[i], Math.round(gx - 15), Math.round(gy - 16), 30, 30);
        x.globalAlpha = 1;
      }
      // After they vanish, their 6 glowing weapons rise onto pedestals on Starfall Hill!
      if (t > 2.2 && WEAP && AV.wpiv[gd.weapon]) {
        const rise = Math.min(1, (t - 2.2) / 1.4);
        const px = 46 + i * 45, py = 96;
        x.globalAlpha = rise;
        x.fillStyle = '#5E586C'; x.fillRect(px - 8, py + 12, 16, 10);
        x.fillStyle = gd.col; x.fillRect(px - 3, py + 16, 6, 3);
        const [wi] = AV.wpiv[gd.weapon];
        x.drawImage(WEAP, wi * 24, 0, 24, 24, Math.round(px - 11), Math.round(py - 12 + (1 - rise) * 20 + Math.sin(t * 3 + i) * 2), 22, 22);
        x.globalAlpha = 1;
      }
    });
  } else if (csIdx === 4) {
    // Night over the Deepwell: purple embers rise + 6 pairs of Fallen monster eyes open!
    const eg = x.createRadialGradient(wx, wy, 4, wx, wy, 64);
    eg.addColorStop(0, 'rgba(224,80,154,.6)'); eg.addColorStop(1, 'rgba(224,80,154,0)');
    x.fillStyle = eg; x.fillRect(wx - 64, wy - 64, 128, 128);
    for (let i = 0; i < 20; i++) {
      const ex = wx + Math.sin(t * 2 + i * 1.9) * (10 + (i % 5) * 7);
      const ey = wy - ((t * 26 + i * 17) % 120);
      x.fillStyle = CS_SHARDS[i % 6]; x.fillRect(Math.round(ex), Math.round(ey), 2, 2);
    }
    const eyePos = [[62, 74], [104, 52], [160, 40], [216, 52], [258, 74], [160, 82]];
    eyePos.forEach(([ex, ey], i) => {
      const open = Math.max(0, Math.min(1, (t - 0.5 - i * 0.45) / 0.5));
      if (open <= 0) return;
      x.globalAlpha = open;
      x.fillStyle = CS_SHARDS[i];
      const eh = Math.max(1, Math.round(3 * open));
      x.fillRect(ex - 7, ey, 4, eh); x.fillRect(ex + 3, ey, 4, eh);
      x.globalAlpha = 1;
    });
  } else if (csIdx === 5) {
    // Dawn breaks: YOUR custom avatar stands illuminated with the 6 weapons orbiting behind!
    const beam = x.createLinearGradient(wx, 0, wx, 150);
    beam.addColorStop(0, 'rgba(255,230,140,0)'); beam.addColorStop(0.5, 'rgba(255,220,120,.32)'); beam.addColorStop(1, 'rgba(255,220,120,0)');
    x.fillStyle = beam; x.fillRect(wx - 28, 0, 56, 150);
    CS_GUARDIANS.forEach((gd, i) => {
      if (!WEAP || !AV.wpiv[gd.weapon]) return;
      const a = t * 0.9 + (i / 6) * Math.PI * 2;
      const ox = wx + Math.cos(a) * 62, oy = 84 + Math.sin(a) * 20;
      const [wi] = AV.wpiv[gd.weapon];
      x.drawImage(WEAP, wi * 24, 0, 24, 24, Math.round(ox - 10), Math.round(oy - 10), 20, 20);
    });
    if (heroFrames && heroFrames.down && heroFrames.down[0]) {
      x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.ellipse(wx, 126, 14, 4, 0, 0, 7); x.fill();
      x.drawImage(heroFrames.down[0], Math.round(wx - 22), Math.round(66 + Math.sin(t * 2.5) * 1.5), 44, 62);
    }
  }

  // Smooth fade-in / fade-out between scenes
  const fadeIn = Math.min(1, t / 0.45);
  const fadeOut = Math.min(1, Math.max(0, (sc.dur - t) / 0.45));
  const fade = Math.min(fadeIn, fadeOut);
  if (fade < 1) { x.fillStyle = `rgba(9,6,10,${1 - fade})`; x.fillRect(0, 0, W, H); }
}

// ---------------- draw
const IM = {};
const NPC_LOOKS = {
  'Lolo Tomas': { gender: 'boy', hair: 'swept', hair_c: '#D8D4E0', beard: true, eyes: 'happy', fit: 'robe', main: '#7A5A3A', trim: '#E8C26A', pants: '#3A3452', boots: '#5A3A24', skin: '#D29A6C', eye: '#3A2A1E', acc: 'none', hat: 'none' },
  'Guildmaster Maren': { gender: 'girl', hair: 'bob', hair_c: '#3A2A3A', eyes: 'sharp', fit: 'armor', main: '#6A7A9A', trim: '#E8C26A', pants: '#2A2A34', boots: '#2A2230', skin: '#F2C9A0', eye: '#3E7AC8', acc: 'cape', acc_c: '#2E4A8A', hat: 'none' },
  'Brannoc': { gender: 'boy', hair: 'short', hair_c: '#3A2A22', beard: true, eyes: 'sharp', fit: 'vest', main: '#5A3A24', trim: '#C8C0B0', pants: '#4A4A5A', boots: '#2A2230', skin: '#A86F4A', eye: '#3A2A1E', acc: 'none', hat: 'bandana', hat_c: '#B8402E' },
  'Sister Lio': { gender: 'girl', hair: 'long', hair_c: '#E8E4DA', eyes: 'happy', fit: 'robe', main: '#F4F0E8', trim: '#7AC8F0', pants: '#3A3452', boots: '#8A5A34', skin: '#FBE3CF', eye: '#3E7AC8', acc: 'none', hat: 'hood', hat_c: '#DCD8EA' },
  'Vessa': { gender: 'girl', hair: 'ponytail', hair_c: '#C8452E', eyes: 'sharp', fit: 'coat', main: '#3A3446', trim: '#E8C26A', pants: '#2A2A34', boots: '#2A2230', skin: '#E3AE82', eye: '#3EA88E', acc: 'scarf', acc_c: '#7A4EA8', hat: 'none' },
  'Pip': { gender: 'boy', hair: 'messy', hair_c: '#E8C26A', eyes: 'sparkle', fit: 'hoodie', main: '#E89A3A', trim: '#F4F0E8', pants: '#4A5A7A', boots: '#E8E4DA', skin: '#F5D3B5', eye: '#3E7AC8', acc: 'none', hat: 'cap', hat_c: '#3E6AB8' },
  'Farmer Tess': { gender: 'girl', hair: 'braid', hair_c: '#B87A3A', eyes: 'round', fit: 'tunic', main: '#3E8A4E', trim: '#E8C26A', pants: '#6A6A52', boots: '#5A3A24', skin: '#C98E62', eye: '#6A4A2A', acc: 'none', hat: 'bandana', hat_c: '#E8E4DA' },
  'Old Fisher Ben': { gender: 'boy', hair: 'short', hair_c: '#9A9AA8', beard: true, eyes: 'sleepy', fit: 'hoodie', main: '#3E6AB8', trim: '#E8C26A', pants: '#3A3452', boots: '#2A2230', skin: '#E3AE82', eye: '#3A2A1E', acc: 'none', hat: 'beanie', hat_c: '#C8302A' },
  'Wandering Delver': { gender: 'boy', hair: 'wolf', hair_c: '#1E1A22', eyes: 'sharp', fit: 'ranger', main: '#4A3A2A', trim: '#8A5A34', pants: '#2A2A34', boots: '#2A2230', skin: '#C98E62', eye: '#C8452E', acc: 'cape', acc_c: '#3A3446', hat: 'hood', hat_c: '#3A3446' },
};
const WIDLE = { sword: [.35, .5, -.35], wrench: [.35, .5, -.35], hammer: [.55, .75, -.55], staff: [.1, .15, -.1], holy: [.1, .15, -.1], bow: [Math.PI + 0.9, Math.PI, Math.PI / 2] };
function weaponAngle(wn, fc, flip, an = P.anim) {
  const ix = fc === 'down' ? 0 : fc === 'side' ? 1 : 2;
  if (wn === 'bow') {
    // bow sprite faces left (-x) with string on right (+x); +PI points the curved limbs toward the target and string toward the archer
    const aim = an ? an.a : (mouseAim() ?? P.lastAim ?? FACE_A[P.face]);
    let th = aim; if (flip) th = Math.PI - th;
    return th + Math.PI;
  }
  if (!an || an.kind === 'punch') return WIDLE[wn][ix];
  const p = 1 - an.t / an.dur;
  if (an.kind === 'swing' || an.kind === 'smash') {
    const e = an.kind === 'smash' ? p * p : 1 - Math.pow(1 - p, 3), r = { down: [-.5, 3.1], side: [-1.3, 2.6], up: [.5, -3.0] }[fc];
    return r[0] + (r[1] - r[0]) * e;
  }
  let th = an.a; if (flip) th = Math.PI - th;
  return th + Math.PI / 2;
}
function drawWeapon(name, g, fc, f, ang) {
  const h = handAt(g, fc, f), [i, px, py] = AV.wpiv[name];
  ctx.save(); ctx.translate(-16 + h[0], -44 + h[1]); ctx.rotate(ang); ctx.drawImage(WEAP, i * 24, 0, 24, 24, -px, -py, 24, 24); ctx.restore();
}
function drawWeaponAt(name, hx, hy, ang) {
  const [i, px, py] = AV.wpiv[name];
  ctx.save(); ctx.translate(-16 + hx, -44 + hy); ctx.rotate(ang); ctx.drawImage(WEAP, i * 24, 0, 24, 24, -px, -py, 24, 24); ctx.restore();
}
function drawAvatar(set, g, x, y, face, f, o = {}) {
  const fc = face === 'left' || face === 'right' ? 'side' : face, flip = face === 'left';
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1);
  if (o.rot) { ctx.translate(0, -18); ctx.rotate(o.rot); ctx.translate(0, 18); }
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  // Walking bounce: a pixel lower on the stride frames. Out of a fight the weapon rides on the back.
  if (f === 1 || f === 2) ctx.translate(0, 1);
  const W = o.weapon, inHand = W && !o.peer && (P.anim || P.stance > 0), wa = inHand ? weaponAngle(W, fc, flip, P.anim) : 0;
  const back = W && !inHand ? DC.avatar.BACK[W][fc] : null;
  const dw = () => back ? drawWeaponAt(W, back[0], back[1], back[2]) : drawWeapon(W, g, fc, f, wa);
  const behind = back ? fc !== 'up' : fc === 'up';
  if (W && behind) dw();
  ctx.drawImage(set[fc][f], -17, -45);
  if (W && !behind) dw();
  ctx.restore(); ctx.globalAlpha = 1;
}
const BEAMS = {};
function beamFor(c) {
  if (BEAMS[c]) return BEAMS[c]; const b = document.createElement('canvas'); b.width = 32; b.height = 128; const x = b.getContext('2d');
  const g = x.createLinearGradient(0, 0, 32, 0); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(.5, `rgba(${c},.9)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(0, 0, 32, 128);
  const v = x.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(.4, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = v; x.fillRect(0, 0, 32, 128);
  return (BEAMS[c] = b);
}
function sheetFrame(m) {
  const k = KIND[m.type]; let idx;
  if (m.dead) idx = k.death[0] + Math.min(k.death[1] - 1, Math.floor((0.6 - m.dead) / 0.2));
  else if (m.hurt > 0) idx = k.hurt;
  else { const a = m.moving ? k.walk : k.idle; idx = a[0] + Math.floor(m.t * (m.moving ? 8 : 4)) % a[1]; }
  return idx;
}
function drawEnhancedFarm(now) {
  const plots = [
    { x0: 74, y0: 26, x1: 82, y1: 31, rows: ['wheat', 'wheat', 'carrot', 'cabbage', 'pumpkin', 'tomato'] },
    { x0: 74, y0: 36, x1: 84, y1: 41, rows: ['mushroom', 'mushroom', 'sunflower', 'cabbage', 'carrot', 'pumpkin'] },
  ];
  for (const pl of plots) {
    const px = pl.x0 * T, py = pl.y0 * T, pw = (pl.x1 - pl.x0 + 1) * T, ph = (pl.y1 - pl.y0 + 1) * T;
    // Rich tilled earth bed covering the old flat squares cleanly
    ctx.fillStyle = '#3A2418'; ctx.fillRect(px - 1, py - 1, pw + 2, ph + 2);
    ctx.fillStyle = '#5C3D24'; ctx.fillRect(px, py, pw, ph);
    for (let ty = pl.y0; ty <= pl.y1; ty++) {
      const ry = ty * T;
      ctx.fillStyle = '#472D19'; ctx.fillRect(px + 2, ry + 3, pw - 4, 4);
      ctx.fillStyle = '#6D4A2E'; ctx.fillRect(px + 2, ry + 8, pw - 4, 11);
      ctx.fillStyle = '#472D19'; ctx.fillRect(px + 2, ry + 20, pw - 4, 3);
      const kind = pl.rows[(ty - pl.y0) % pl.rows.length];
      for (let tx = pl.x0; tx <= pl.x1; tx++) {
        // Leave the scarecrow's tile clear of tall crops (just tidy soil)
        if (tx === 79 && ty === 29) continue;
        // Don't draw over the farmhouse roof edge at row 31, cols 78..82
        if (pl.y0 === 26 && ty === 31 && tx >= 78) continue;
        const cx = tx * T + 12, cy = ry + 14;
        const sway = Math.round(Math.sin(now / 650 + tx * 0.9 + ty * 0.6));
        if (kind === 'wheat') {
          for (const ox of [-6, 0, 6]) {
            ctx.fillStyle = '#3F7A36'; ctx.fillRect(cx + ox, cy - 3, 2, 7);
            ctx.fillStyle = '#C8922A'; ctx.fillRect(cx + ox - 1 + sway, cy - 8, 4, 6);
            ctx.fillStyle = '#F2C14E'; ctx.fillRect(cx + ox + sway, cy - 9, 3, 5);
            ctx.fillStyle = '#FFF0A8'; ctx.fillRect(cx + ox + sway, cy - 9, 2, 2);
          }
        } else if (kind === 'pumpkin') {
          ctx.fillStyle = '#2E6A2E'; ctx.fillRect(cx - 7, cy - 1, 14, 3); ctx.fillRect(cx - 5, cy - 4, 4, 3);
          ctx.fillStyle = '#120D0B'; ctx.fillRect(cx - 6, cy - 3, 12, 9);
          ctx.fillStyle = '#D9641E'; ctx.fillRect(cx - 5, cy - 2, 10, 7);
          ctx.fillStyle = '#F28A2A'; ctx.fillRect(cx - 3, cy - 2, 6, 7);
          ctx.fillStyle = '#FFB85C'; ctx.fillRect(cx - 2, cy - 1, 2, 4);
          ctx.fillStyle = '#4B8B3B'; ctx.fillRect(cx - 1, cy - 5, 2, 3);
        } else if (kind === 'cabbage') {
          ctx.fillStyle = '#120D0B'; ctx.fillRect(cx - 6, cy - 4, 12, 10);
          ctx.fillStyle = '#357A3A'; ctx.fillRect(cx - 5, cy - 3, 10, 8);
          ctx.fillStyle = '#5EB852'; ctx.fillRect(cx - 4, cy - 2, 8, 6);
          ctx.fillStyle = '#9CE87A'; ctx.fillRect(cx - 2, cy - 1, 4, 4);
          ctx.fillStyle = '#D8FFB8'; ctx.fillRect(cx - 1, cy - 1, 2, 2);
        } else if (kind === 'carrot') {
          for (const ox of [-5, 4]) {
            ctx.fillStyle = '#3E8A42'; ctx.fillRect(cx + ox - 2 + sway, cy - 7, 5, 5);
            ctx.fillStyle = '#6AD05A'; ctx.fillRect(cx + ox - 1 + sway, cy - 8, 3, 4);
            ctx.fillStyle = '#120D0B'; ctx.fillRect(cx + ox - 2, cy - 2, 5, 5);
            ctx.fillStyle = '#F27A24'; ctx.fillRect(cx + ox - 1, cy - 1, 3, 3);
            ctx.fillStyle = '#FFB45A'; ctx.fillRect(cx + ox - 1, cy - 1, 1, 2);
          }
        } else if (kind === 'tomato') {
          ctx.fillStyle = '#6A4426'; ctx.fillRect(cx, cy - 9, 2, 13);
          ctx.fillStyle = '#2A6A30'; ctx.fillRect(cx - 5, cy - 6, 11, 8);
          ctx.fillStyle = '#4CA648'; ctx.fillRect(cx - 4 + sway, cy - 7, 9, 6);
          ctx.fillStyle = '#E5443A'; ctx.fillRect(cx - 4 + sway, cy - 4, 3, 3); ctx.fillRect(cx + 2 + sway, cy - 6, 3, 3); ctx.fillRect(cx - 1, cy - 1, 3, 3);
          ctx.fillStyle = '#FF9A8A'; ctx.fillRect(cx - 4 + sway, cy - 4, 1, 1); ctx.fillRect(cx + 2 + sway, cy - 6, 1, 1);
        } else if (kind === 'sunflower') {
          ctx.fillStyle = '#3A7A32'; ctx.fillRect(cx - 1, cy - 4, 2, 9); ctx.fillRect(cx - 4, cy, 3, 2); ctx.fillRect(cx + 1, cy - 1, 3, 2);
          ctx.fillStyle = '#120D0B'; ctx.fillRect(cx - 5 + sway, cy - 12, 10, 9);
          ctx.fillStyle = '#F2C14E'; ctx.fillRect(cx - 4 + sway, cy - 11, 8, 7);
          ctx.fillStyle = '#FFE88A'; ctx.fillRect(cx - 3 + sway, cy - 11, 6, 2);
          ctx.fillStyle = '#5A341C'; ctx.fillRect(cx - 2 + sway, cy - 9, 4, 3);
        } else if (kind === 'mushroom') {
          for (const [ox, oy] of [[-5, 1], [4, -1]]) {
            ctx.fillStyle = '#120D0B'; ctx.fillRect(cx + ox - 3, cy + oy - 4, 7, 7);
            ctx.fillStyle = '#E8DEC8'; ctx.fillRect(cx + ox - 1, cy + oy - 1, 3, 3);
            ctx.fillStyle = '#D85A42'; ctx.fillRect(cx + ox - 2, cy + oy - 3, 5, 3);
            ctx.fillStyle = '#FFF4E0'; ctx.fillRect(cx + ox - 1, cy + oy - 3, 1, 1); ctx.fillRect(cx + ox + 1, cy + oy - 2, 1, 1);
          }
        }
      }
    }
  }
}

function drawEnhancedScarecrow(sx, sy, now) {
  const x = Math.round(sx), y = Math.round(sy);
  const sway = Math.sin(now / 900) * 0.04;
  // Ground shadow
  ctx.fillStyle = 'rgba(10,6,16,.38)';
  ctx.beginPath(); ctx.ellipse(x, y + 1, 11, 4, 0, 0, 7); ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  // Wooden vertical post
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-3, -12, 6, 13);
  ctx.fillStyle = '#6A4226'; ctx.fillRect(-2, -11, 4, 11);
  ctx.fillStyle = '#8A5A34'; ctx.fillRect(-2, -11, 1, 11);
  // Horizontal wooden arm crossbar
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-16, -24, 32, 5);
  ctx.fillStyle = '#6A4226'; ctx.fillRect(-15, -23, 30, 3);
  // Straw tufts poking out of sleeves
  ctx.fillStyle = '#F2C14E';
  ctx.fillRect(-17, -23, 3, 4); ctx.fillRect(-16, -20, 2, 3);
  ctx.fillRect(14, -23, 3, 4); ctx.fillRect(14, -20, 2, 3);
  // Plaid flannel tunic & denim patch
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-10, -26, 20, 17);
  ctx.fillStyle = '#B8402E'; ctx.fillRect(-9, -25, 18, 15);
  ctx.fillStyle = '#3E5C8A'; ctx.fillRect(-9, -21, 18, 3); ctx.fillRect(-3, -25, 6, 15);
  ctx.fillStyle = '#E8C26A'; ctx.fillRect(-9, -15, 18, 2); // rope belt
  ctx.fillStyle = '#D89A3A'; ctx.fillRect(-7, -10, 4, 2); ctx.fillRect(3, -10, 4, 2); // straw at waist
  // Sleeves
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-14, -25, 5, 7); ctx.fillRect(9, -25, 5, 7);
  ctx.fillStyle = '#B8402E'; ctx.fillRect(-13, -24, 4, 5); ctx.fillRect(9, -24, 4, 5);
  // Burlap stitched head
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-7, -37, 14, 12);
  ctx.fillStyle = '#D8B480'; ctx.fillRect(-6, -36, 12, 10);
  ctx.fillStyle = '#E8CCA0'; ctx.fillRect(-5, -35, 5, 4);
  // Button eyes & cute stitched grin
  ctx.fillStyle = '#1E1612';
  ctx.fillRect(-4, -33, 2, 2); ctx.fillRect(2, -33, 2, 2);
  ctx.fillRect(-3, -29, 6, 1); ctx.fillRect(-2, -30, 1, 2); ctx.fillRect(1, -30, 1, 2);
  // Wide-brimmed farmer straw hat + red band
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-12, -39, 24, 4); ctx.fillRect(-8, -45, 16, 7); ctx.fillRect(-4, -48, 8, 4);
  ctx.fillStyle = '#8A5E34'; ctx.fillRect(-11, -38, 22, 2); ctx.fillRect(-7, -44, 14, 6); ctx.fillRect(-3, -47, 6, 3);
  ctx.fillStyle = '#B8864A'; ctx.fillRect(-6, -44, 5, 4); ctx.fillRect(-2, -47, 3, 2);
  ctx.fillStyle = '#C8452E'; ctx.fillRect(-7, -40, 14, 2); // crimson hat ribbon
  // Little black crow perched on the hat brim (bobs occasionally!)
  const bob = Math.sin(now / 450) > 0.75 ? 1 : 0;
  ctx.fillStyle = '#1A1624'; ctx.fillRect(5, -43 + bob, 6, 4); ctx.fillRect(9, -45 + bob, 3, 3);
  ctx.fillStyle = '#F2C14E'; ctx.fillRect(12, -44 + bob, 2, 1); // beak
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(10, -44 + bob, 1, 1); // eye
  ctx.restore();
}

function drawPedestal(p, now) {
  const x = Math.round(p.x), y = Math.round(p.y), R = ROLES[p.role];
  ctx.fillStyle = 'rgba(10,6,16,.35)'; ctx.beginPath(); ctx.ellipse(x, y, 10, 3.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#1A1424'; ctx.fillRect(x - 9, y - 12, 18, 12);
  ctx.fillStyle = '#8A8498'; ctx.fillRect(x - 8, y - 11, 16, 4); ctx.fillStyle = '#5E586C'; ctx.fillRect(x - 8, y - 7, 16, 6); ctx.fillStyle = '#B8B2C8'; ctx.fillRect(x - 8, y - 11, 16, 1);
  ctx.fillStyle = R.hex; ctx.fillRect(x - 2, y - 6, 4, 3);
  if (P.role) return;   // once you have a calling, the other weapons stay hidden
  const bob = Math.sin(now / 400 + p.x) * 2.5, [i, px, py] = AV.wpiv[R.weapon];
  ctx.save(); ctx.translate(x, y - 26 + bob); ctx.rotate(Math.sin(now / 900 + p.y) * .12); ctx.drawImage(WEAP, i * 24, 0, 24, 24, -12, -12, 24, 24); ctx.restore();
}
function drawGadget(g, now) {
  const x = Math.round(g.x), y = Math.round(g.y);
  if (g.kind === 'mine') {
    ctx.fillStyle = '#1A1424'; ctx.fillRect(x - 5, y - 3, 10, 5); ctx.fillStyle = '#5A5868'; ctx.fillRect(x - 4, y - 2, 8, 3);
    ctx.fillStyle = g.arm > 0 ? '#8A8A9A' : Math.floor(now / 200) % 2 ? '#FF5A3A' : '#FFD45E'; ctx.fillRect(x - 1, y - 3, 2, 2); return;
  }
  const s = g.build > 0 ? 1 - g.build / .4 : 1;
  ctx.fillStyle = 'rgba(10,6,16,.35)'; ctx.beginPath(); ctx.ellipse(x, y, 8, 3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#1A1424'; ctx.fillRect(x - 7, y - 6, 14, 6); ctx.fillStyle = '#5A5868'; ctx.fillRect(x - 6, y - 5, 12, 4);
  const h = Math.round(10 * s); ctx.fillStyle = '#1A1424'; ctx.fillRect(x - 5, y - 6 - h, 10, h + 1); ctx.fillStyle = '#C8A04A'; ctx.fillRect(x - 4, y - 5 - h, 8, h - 1); ctx.fillStyle = '#E8C878'; ctx.fillRect(x - 4, y - 5 - h, 2, h - 1);
  const rc = g.recoil ? -2 : 0; ctx.strokeStyle = '#1A1424'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y - 11); ctx.lineTo(x + Math.cos(g.aim) * (10 + rc), y - 11 + Math.sin(g.aim) * (10 + rc)); ctx.stroke();
  ctx.strokeStyle = '#8A8498'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = Math.floor(now / 300) % 2 ? '#8CE05A' : '#3E9A6A'; ctx.fillRect(x - 1, y - 9, 2, 2);
}
function drawAimRing(now) {   // a pulsing ring under the monster you are aiming at
  const m = P.role ? aimTarget() : null; if (!m) return;
  const r = 13 + Math.sin(now / 120) * 1.5, sc = KIND[m.type].scale || 1;
  ctx.strokeStyle = '#120D0B'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(m.x, m.y - 1, r * sc, r * sc * .4, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#FFF0D6'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(m.x, m.y - 1, r * sc, r * sc * .4, 0, 0, 7); ctx.stroke();
}
function additive(fn) { ctx.globalCompositeOperation = 'lighter'; fn(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
function drawGlow(c, x, y, r, a = 1, hot = true) { ctx.globalAlpha = a; ctx.drawImage((hot ? hotFor : glowFor)(c), x - r, y - r, r * 2, r * 2); }
function drawFx(now) {
  const RC = P.role ? ROLES[P.role].c : [255, 255, 255];
  additive(() => {
    for (const e of fx) {
      const p = clamp(e.t / e.life, 0, 1); if (e.t < 0) continue; const c = e.c.join(',');
      if (e.k === 'flash') drawGlow(e.c, e.x, e.y, e.r * (1 + p * .6), 1 - p);
      if (e.k === 'ring') {
        const r = e.r0 + (e.r1 - e.r0) * (1 - Math.pow(1 - p, 2)); ctx.globalAlpha = 1 - p; ctx.strokeStyle = `rgb(${c})`; ctx.lineWidth = e.w * (1 - p * .5);
        ctx.beginPath(); ctx.ellipse(e.x, e.y, Math.max(1, r), Math.max(1, e.flat ? r * .5 : r), 0, 0, 7); ctx.stroke();
        ctx.globalAlpha = (1 - p) * .5; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1; ctx.stroke();
      }
      if (e.k === 'slash') {
        const span = e.big ? 2.6 : 2.2, half = span / 2, dir = e.flip ? -1 : 1;
        const head = e.a + dir * (-half + span * Math.min(1, p * 1.6));
        const tail = e.a + dir * (-half + span * Math.max(0, p * 1.6 - .75));
        const a0 = Math.min(head, tail), a1 = Math.max(head, tail), fade = Math.min(1, (1 - p) * 1.6);
        for (const [w, al, col, dr] of [[10, .24, c, 0], [5.5, .65, c, -1], [2, .95, '255,255,255', -2]]) {
          ctx.globalAlpha = al * fade; ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = w * (e.big ? 1.25 : 1);
          ctx.beginPath(); ctx.ellipse(e.x, e.y, Math.max(4, e.r + dr), Math.max(4, (e.r + dr) * .85), 0, a0, a1); ctx.stroke();
        }
        drawGlow(e.c, e.x + Math.cos(head) * e.r, e.y + Math.sin(head) * e.r * .85, e.big ? 20 : 12, fade);
      }
      if (e.k === 'beam') {
        const w = e.w * (1 - p * .6) * (1 + Math.sin(now / 40) * .08); ctx.globalAlpha = p < .15 ? p / .15 : 1 - (p - .15) / .85;
        ctx.drawImage(beamFor(c), e.x - w, e.y - 190, w * 2, 192); drawGlow(e.c, e.x, e.y - 6, 40, ctx.globalAlpha);
      }
    }
    // projectiles
    for (const s of shots) {
      if (s.delay > 0) continue; const c = s.c || RC;
      for (let j = 0; j < s.trail.length; j++) { const t = s.trail[j], k = (j + 1) / s.trail.length; if (s.kind === 'rock' || s.kind === 'boulder') continue; drawGlow(c, t.x, t.y, (s.kind === 'fireball' ? 14 : s.kind === 'meteor' ? 16 : 7) * k, .5 * k); }
      if (s.kind === 'arrow' || s.kind === 'fall') {
        const a = Math.atan2(s.vy, s.vx), cx = Math.cos(a), cy = Math.sin(a), L = 12;
        drawGlow([191, 240, 138], s.x, s.y, 10, .45, false);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#E9E4D4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x - cx * L, s.y - cy * L); ctx.lineTo(s.x + cx * 3, s.y + cy * 3); ctx.stroke();
        ctx.fillStyle = '#8CE05A'; ctx.beginPath(); ctx.moveTo(s.x - cx * L, s.y - cy * L); ctx.lineTo(s.x - cx * (L + 4) - cy * 3, s.y - cy * (L + 4) + cx * 3); ctx.lineTo(s.x - cx * (L + 4) + cy * 3, s.y - cy * (L + 4) - cx * 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(s.x + cx * 6, s.y + cy * 6); ctx.lineTo(s.x + cx * 1 - cy * 2.5, s.y + cy * 1 + cx * 2.5); ctx.lineTo(s.x + cx * 1 + cy * 2.5, s.y + cy * 1 - cx * 2.5); ctx.closePath(); ctx.fill();
      }
      if (s.kind === 'tbolt') {
        drawGlow([242, 193, 78], s.x, s.y, 8, .75, false);
        ctx.globalAlpha = 1; ctx.fillStyle = '#FFF1B8'; ctx.beginPath(); ctx.arc(s.x, s.y, 2, 0, 7); ctx.fill();
      }
      if (s.kind === 'bolt') { drawGlow(c, s.x, s.y, 16, 1); ctx.globalAlpha = 1; ctx.fillStyle = '#FFF6D0'; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); }
      if (s.kind === 'orb') { const pu = 1 + Math.sin(now / 60) * .15; drawGlow(c, s.x, s.y, 18 * pu, 1); ctx.globalAlpha = 1; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, 7); ctx.fill(); }
      if (s.kind === 'fireball') { drawGlow(c, s.x, s.y, 30, 1); drawGlow([255, 240, 180], s.x, s.y, 12, 1); }
      if (s.kind === 'meteor') { drawGlow(c, s.x, s.y, 26, 1); drawGlow([255, 240, 200], s.x, s.y, 10, 1); }
    }
    for (const z of zones) if (z.k === 'rain') { ctx.globalAlpha = .5 * (1 - z.t / z.life); ctx.strokeStyle = `rgb(${z.c.join(',')})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(z.x, z.y, 48, 26, 0, 0, 7); ctx.stroke(); }
    // shield, taunt and the gift
    if (P.shield) {
      const a = Math.min(1, P.shield.t) * .8; drawGlow([150, 215, 255], P.x, P.y - 18, 30, a * .5, false);
      ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(190,230,255,.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(P.x, P.y - 20, 18, 26, 0, 0, 7); ctx.stroke();
      for (let i = 0; i < 3; i++) { const aa = now / 300 + i * 2.09; drawGlow([200, 230, 255], P.x + Math.cos(aa) * 20, P.y - 18 + Math.sin(aa) * 8, 7, a); }
    }
    if (P.role && !P.gift) { const fc = P.face === 'left' || P.face === 'right' ? 'side' : P.face, h = handAt(LOOK.gender, fc, P.anim || P.dash ? 3 : 0), hx = P.face === 'left' ? 32 - h[0] : h[0]; drawGlow(ROLES[P.role].c, P.x - 16 + hx, P.y - 44 + h[1] - 4, 14, .35 + Math.sin(now / 300) * .1, false); }
    if (P.taunt > 0) { ctx.globalAlpha = .4 + Math.sin(now / 90) * .2; ctx.strokeStyle = '#FF7A50'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(P.x, P.y - 1, 16, 7, 0, 0, 7); ctx.stroke(); drawGlow([255, 120, 80], P.x, P.y - 18, 26, .3, false); }
    if (P.gift && P.gift.t < 1.1) { const R = ROLES[P.gift.role], k = P.gift.t / 1.1; drawGlow(R.c, P.x, P.y - 80 + k * 50, 26, 1); }
    for (const p of PEDS) if (p.role !== P.role && Math.abs(p.x - P.x) < 400 && Math.abs(p.y - P.y) < 300) drawGlow(ROLES[p.role].c, p.x, p.y - 26, 18 + Math.sin(now / 300 + p.x) * 3, .55, false);
  });
  if (P.gift && P.gift.t < 1.1) { const R = ROLES[P.gift.role], k = P.gift.t / 1.1, [i] = AV.wpiv[R.weapon]; ctx.save(); ctx.translate(P.x, P.y - 80 + k * 50); ctx.rotate(k * 6.28 * 2); ctx.drawImage(WEAP, i * 24, 0, 24, 24, -12, -12, 24, 24); ctx.restore(); }
}
function drawGrottoFloor(now) {
  ctx.fillStyle = '#080C0E'; ctx.fillRect(0, 0, GPX, GPY);
  for (let ty = 0; ty < GH; ty++) {
    for (let tx = 0; tx < GW; tx++) {
      const x = tx * T, y = ty * T;
      if (GROTTO_MAP[ty][tx] === '#') {
        const belowFloor = ty + 1 < GH && GROTTO_MAP[ty + 1][tx] === '.';
        ctx.fillStyle = belowFloor ? '#2C3836' : '#161D1E';
        ctx.fillRect(x, y, T, T);
        if (belowFloor) {
          ctx.fillStyle = '#3B4D48'; ctx.fillRect(x, y, T, 7);
          ctx.fillStyle = '#4E8258'; ctx.fillRect(x + 2, y + 4, 8, 4); ctx.fillRect(x + 14, y + 5, 7, 3);
          ctx.fillStyle = '#1A2221'; ctx.fillRect(x, y + T - 3, T, 3);
        } else {
          ctx.fillStyle = '#1E2728'; ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
        }
      } else {
        const h = ((tx * 37 + ty * 17) & 3);
        ctx.fillStyle = ['#232E2D', '#25312F', '#212C2B', '#273432'][h];
        ctx.fillRect(x, y, T, T);
        ctx.fillStyle = '#1B2423'; ctx.fillRect(x, y, T, 1); ctx.fillRect(x, y, 1, T);
        if (h === 0) { ctx.fillStyle = '#354944'; ctx.fillRect(x + 6, y + 9, 3, 2); }
        if (ty <= 3 && tx >= 8 && tx <= 13) { // raised mossy treasure alcove
          ctx.fillStyle = 'rgba(94,200,184,.08)'; ctx.fillRect(x, y, T, T);
        }
      }
    }
  }
  // Glowing teal crystal clusters & cave mushrooms
  for (const [cx, cy] of [[4.5, 3.2], [17.5, 3.2], [3.5, 9.2], [18.5, 9.2], [8.2, 2.2], [13.8, 2.2]]) {
    const x = Math.round(cx * T), y = Math.round(cy * T), p = 0.6 + 0.4 * Math.sin(now / 350 + cx);
    ctx.fillStyle = '#120D0B'; ctx.fillRect(x - 4, y - 7, 8, 9);
    ctx.fillStyle = '#3EA88E'; ctx.fillRect(x - 3, y - 6, 6, 7);
    ctx.fillStyle = `rgba(168,255,235,${p})`; ctx.fillRect(x - 2, y - 5, 3, 4);
  }
  // Flickering cave torches
  for (const tr of GROTTO_TORCHES) {
    const x = Math.round(tr.x), y = Math.round(tr.y), fl = Math.sin(now / 70 + x) * 1.5;
    ctx.fillStyle = '#4A2E1A'; ctx.fillRect(x - 2, y - 6, 4, 12);
    ctx.fillStyle = '#F28A1E'; ctx.fillRect(x - 3, y - 11, 6, 6);
    ctx.fillStyle = '#FFF2A8'; ctx.fillRect(x - 1, y - 10 + fl * 0.4, 3, 3);
  }
  // South exit archway (warm forest light streaming in!)
  const ex = Math.round(GROTTO_EXIT.x), ey = Math.round(GROTTO_EXIT.y);
  ctx.fillStyle = 'rgba(180,235,160,.25)'; ctx.beginPath(); ctx.ellipse(ex, ey - 4, 24, 10, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#A8E89A'; ctx.fillRect(ex - 14, ey + 2, 28, 6);
  ctx.fillStyle = '#FFF6D0'; ctx.fillRect(ex - 10, ey + 4, 20, 3);
}
function drawGrottoChest(c, now) {
  const x = Math.round(c.x), y = Math.round(c.y);
  ctx.fillStyle = 'rgba(10,6,16,.45)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 10, 3.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#120D0B'; ctx.fillRect(x - 9, y - 12, 18, 13);
  ctx.fillStyle = c.open ? '#5A3A20' : '#8A5A34'; ctx.fillRect(x - 8, y - 11, 16, 11);
  ctx.fillStyle = c.open ? '#3A2212' : '#B87A44'; ctx.fillRect(x - 8, y - 11, 16, 4);
  ctx.fillStyle = '#F2C14E'; ctx.fillRect(x - 8, y - 7, 16, 2); ctx.fillRect(x - 2, y - 8, 4, 4);
  if (!c.open && !grottoCleared) {
    // Shimmering teal magic seal until monsters are defeated
    const a = 0.45 + 0.3 * Math.sin(now / 220 + c.i);
    ctx.strokeStyle = `rgba(94,200,184,${a})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, y - 4, 13, 8, 0, 0, 7); ctx.stroke();
  } else if (!c.open) {
    const a = 0.6 + 0.4 * Math.sin(now / 180 + c.i);
    ctx.fillStyle = `rgba(255,235,140,${a})`; ctx.fillRect(x - 1, y - 16, 2, 2);
  }
}

function draw(now) {
  const vw = cv.width / zoom, vh = cv.height / zoom;
  const maxW = inGrotto ? GPX : WPX, maxH = inGrotto ? GPY : WPY;
  let tx = P.x - vw / 2, ty = P.y - 20 - vh / 2;
  tx = clamp(tx, 0, maxW - vw); ty = clamp(ty, 0, maxH - vh);
  if (vw > maxW) tx = (maxW - vw) / 2; if (vh > maxH) ty = (maxH - vh) / 2;
  cam.x += (tx - cam.x) * 0.15; cam.y += (ty - cam.y) * 0.15;
  let cx = Math.round(cam.x), cy = Math.round(cam.y);
  if (shake.t > 0) { cx += Math.round(rnd(-shake.m, shake.m)); cy += Math.round(rnd(-shake.m, shake.m)); }
  ctx.setTransform(zoom, 0, 0, zoom, -cx * zoom, -cy * zoom); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0C0806'; ctx.fillRect(cx, cy, vw, vh);
  if (inGrotto) {
    drawGrottoFloor(now);
  } else {
    ctx.drawImage(IM.ground, 0, 0);
    // Seamless L-shaped wooden pier for Old Fisher Ben (replaces the disconnected dock cleanly)
    {
      const vx = Math.round(44.6 * T), vy = Math.round(50.0 * T), vw2 = Math.round(1.8 * T), vh2 = Math.round(4.0 * T);
      const hx = vx + vw2 - 1, hy = vy, hw = Math.round(2.45 * T), hh = Math.round(1.65 * T);
      ctx.fillStyle = 'rgba(10,14,24,.30)';
      ctx.fillRect(vx + 2, vy + vh2, vw2, 3);
      ctx.fillRect(hx, hy + hh, hw - 8, 3);
      ctx.fillStyle = '#3A2418';
      ctx.fillRect(vx - 1, vy - 1, vw2 + 2, vh2 + 2);
      ctx.fillRect(hx, hy - 1, hw + 1, hh + 2);
      ctx.fillStyle = '#9A7A52';
      ctx.fillRect(vx, vy, vw2, vh2);
      ctx.fillRect(hx - 1, hy, hw + 1, hh);
      ctx.fillStyle = '#6E5638';
      for (let py = vy + 6; py < vy + vh2; py += 6) ctx.fillRect(vx, py, vw2, 1);
      for (let px = hx + 5; px < hx + hw; px += 6) ctx.fillRect(px, hy, 1, hh);
      ctx.fillRect(hx, hy, 1, hh);
    }
    // Enhanced Farmer Tess's Farm: rich tilled soil & animated pixel-art crops (both plots)
    if (P.x > 60 * T && P.y > 16 * T && P.y < 52 * T) {
      drawEnhancedFarm(now);
    }
  }
  // things on the ground: water sparkles, loot, mines, shadows of falling meteors and boulders
  for (const p of parts) if (p.spark) { const a = Math.max(0, p.life / .7); ctx.fillStyle = `rgba(232,244,255,${a})`; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) + 1, 3, 1); ctx.fillRect(Math.round(p.x), Math.round(p.y) + 2, 1, 1); }
  for (const l of loot) {
    const bob = l.t > .45 ? Math.sin(l.t * 5) * 1.5 : 0, x = Math.round(l.x), y = Math.round(l.y + bob);
    ctx.fillStyle = 'rgba(10,6,16,.3)'; ctx.fillRect(x - 3, Math.round(l.y) + 3, 7, 2);
    if (l.kind === 'coin') { ctx.fillStyle = '#120D0B'; ctx.fillRect(x - 3, y - 3, 7, 7); ctx.fillStyle = '#F2C14E'; ctx.fillRect(x - 2, y - 2, 5, 5); ctx.fillStyle = '#FFF2A8'; ctx.fillRect(x - 1, y - 2, 2, 2); }
    else if (l.kind === 'heart') { ctx.fillStyle = '#120D0B'; ctx.fillRect(x - 4, y - 3, 9, 6); ctx.fillRect(x - 2, y + 3, 5, 2); ctx.fillStyle = '#E5534B'; ctx.fillRect(x - 3, y - 2, 3, 3); ctx.fillRect(x + 1, y - 2, 3, 3); ctx.fillRect(x - 2, y + 1, 5, 2); ctx.fillRect(x, y + 3, 1, 1); }
    else { ctx.fillStyle = '#120D0B'; ctx.fillRect(x - 3, y - 5, 7, 10); ctx.fillStyle = '#E58FB8'; ctx.fillRect(x - 2, y - 1, 5, 5); ctx.fillStyle = '#C9C2D8'; ctx.fillRect(x - 1, y - 4, 3, 3); }
  }
  if (!inGrotto) drawTrail(now);
  for (const g of gadgets) if (g.kind === 'mine') drawGadget(g, now);
  if (!inGrotto) for (const h of HERBS) if (Math.abs(h.x - P.x) < 500 && Math.abs(h.y - P.y) < 350) drawHerb(h, now);
  for (const s of shots) {
    if (s.kind === 'meteor') { const k = 1 - s.life / .45; ctx.fillStyle = `rgba(10,6,16,${.15 + k * .35})`; ctx.beginPath(); ctx.ellipse(s.tx, s.ty, 4 + k * 12, 2 + k * 5, 0, 0, 7); ctx.fill(); }
    if (s.kind === 'boulder') { ctx.fillStyle = 'rgba(10,6,16,.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 4, 9, 3.5, 0, 0, 7); ctx.fill(); }
  }
  // sprites sorted by feet
  const list = [];
  if (inGrotto) {
    for (const c of grottoChests) list.push({ gchest: c, x: c.x, y: c.y });
  } else {
    WORLD.npcs.forEach((n, i) => {
      if (i === LOLO_I) { list.push({ npc: i, x: LOLO.x, y: LOLO.y, face: LOLO.face, f: LOLO.moving ? [1, 0, 2, 0][Math.floor(LOLO.t / .16) % 4] : 0, quest: npcHasNews('Lolo Tomas') }); return; }
      const x = n.x * T + 12, y = n.y * T + 22, d = Math.hypot(P.x - x, P.y - y);
      const face = d < 70 ? (Math.abs(P.x - x) > Math.abs(P.y - y) ? (P.x < x ? 'left' : 'right') : (P.y < y ? 'up' : 'down')) : 'down';
      list.push({ npc: i, x, y, face, f: 0, bob: Math.round(Math.sin(now / 500 + i) * .6), quest: npcHasNews(n.name) });
    });
    for (const p of PEDS) list.push({ ped: p, x: p.x, y: p.y });
    for (const c of CHESTS) if (Math.abs(c.x - P.x) < 500 && Math.abs(c.y - P.y) < 350) list.push({ chest: c, x: c.x, y: c.y });
    for (const p of POTS) if (Math.abs(p.x - P.x) < 500 && Math.abs(p.y - P.y) < 350) list.push({ pot: p, x: p.x, y: p.y - (p.broken ? 30 : 0) });
    for (const p of livePeers()) list.push({ peer: p, x: p.x, y: p.y });
    list.push({ scarecrow: true, x: 79.5 * T, y: 29.8 * T });
  }
  for (const m of mobs) list.push({ mob: m, x: m.x, y: m.y });
  for (const g of gadgets) if (g.kind === 'turret') list.push({ gad: g, x: g.x, y: g.y });
  for (const s of shots) if (s.kind === 'rock' || s.kind === 'boulder') list.push({ shot: s, x: s.x, y: s.y + 6 });
  list.push({ me: true, x: P.x, y: P.y });
  list.sort((a, b) => a.y - b.y);
  const g = LOOK.gender, W = P.role && !P.gift ? ROLES[P.role].weapon : null;
  for (const s of list) {
    if (s.mob) {
      const m = s.mob, img = IM[m.type], i = sheetFrame(m), fly = KIND[m.type].fly, hy = fly ? Math.round(Math.sin(m.t * 6) * 2) - 10 : 0;
      ctx.fillStyle = 'rgba(10,6,16,.3)'; ctx.beginPath(); ctx.ellipse(m.x, m.y - 1, 8, 3, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(Math.round(m.x), 0); if (Math.cos(m.dir) < 0 && !m.angry || (m.angry && P.x < m.x)) ctx.scale(-1, 1);
      ctx.globalAlpha = m.dead ? Math.max(0, m.dead / .6) : m.leaving ? Math.max(0, m.leaving) : 1;
      const sq = m.hurt > 0 ? 1 + m.hurt * 1.5 : 1, sc = KIND[m.type].scale || 1;
      ctx.translate(0, Math.round(m.y)); ctx.scale(sc / sq, sc * sq); ctx.drawImage(img, i * 32, 0, 32, 32, -16, -30 + hy, 32, 32);
      if (m.hurt > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .7; ctx.drawImage(img, i * 32, 0, 32, 32, -16, -30 + hy, 32, 32); ctx.globalCompositeOperation = 'source-over'; }
      ctx.restore(); ctx.globalAlpha = 1;
      if ((m.type === 'king' || m.type === 'mossboss') && !m.dead) { const cy = Math.round(m.y - 31 + hy * 1.8), cx = Math.round(m.x), cr = m.type === 'mossboss' ? '#5EC8B8' : '#F2C14E'; R_(ctx, O, cx - 7, cy - 1, 14, 7); R_(ctx, O, cx - 7, cy - 4, 3, 4); R_(ctx, O, cx - 2, cy - 5, 4, 5); R_(ctx, O, cx + 4, cy - 4, 3, 4); R_(ctx, cr, cx - 6, cy, 12, 5); R_(ctx, cr, cx - 6, cy - 3, 1, 3); R_(ctx, cr, cx - 1, cy - 4, 2, 4); R_(ctx, cr, cx + 5, cy - 3, 1, 3); R_(ctx, '#E5534B', cx - 1, cy + 1, 2, 2); R_(ctx, '#FFF2A8', cx - 5, cy, 3, 1); }
      if (m.stun > 0 && !m.dead) for (let k = 0; k < 3; k++) { const a = now / 150 + k * 2.09; ctx.fillStyle = k % 2 ? '#FFF2A8' : '#F2C14E'; ctx.fillRect(Math.round(m.x + Math.cos(a) * 7) - 1, Math.round(m.y - 30 + hy + Math.sin(a) * 2), 2, 2); }
      if (!m.dead && (m.hp < KIND[m.type].hp || m.type === 'king' || m.type === 'mossboss')) { const sc = KIND[m.type].scale || 1, bw = Math.round(18 * sc), by = Math.round(m.y - (m.type === 'king' || m.type === 'mossboss' ? 44 : 35) + hy); ctx.fillStyle = '#120D0B'; ctx.fillRect(Math.round(m.x) - bw / 2, by, bw, 4); ctx.fillStyle = m.type === 'mossboss' ? '#5EC8B8' : m.type === 'king' ? '#F2C14E' : '#E5534B'; ctx.fillRect(Math.round(m.x) - bw / 2 + 1, by + 1, Math.max(0, Math.round((bw - 2) * m.hp / KIND[m.type].hp)), 2); }
      continue;
    }
    if (s.ped) { drawPedestal(s.ped, now); continue; }
    if (s.peer) { drawPeer(s.peer, now); continue; }
    if (s.gchest) { drawGrottoChest(s.gchest, now); continue; }
    if (s.chest) { drawChest(s.chest, now); continue; }
    if (s.pot) { drawPot(s.pot); continue; }
    if (s.gad) { drawGadget(s.gad, now); continue; }
    if (s.scarecrow) { drawEnhancedScarecrow(s.x, s.y, now); continue; }
    if (s.shot) {
      const r = s.shot, h = r.h || 0, rad = r.kind === 'boulder' ? 9 : 5; ctx.save(); ctx.translate(Math.round(r.x), Math.round(r.y - h));
      ctx.fillStyle = '#120D0B'; ctx.beginPath(); ctx.arc(0, 0, rad + 1, 0, 7); ctx.fill();
      ctx.fillStyle = r.kind === 'boulder' ? '#6E5A44' : '#7A6248'; ctx.beginPath(); ctx.arc(0, 0, rad, 0, 7); ctx.fill();
      ctx.fillStyle = r.kind === 'boulder' ? '#8C7356' : '#A58A6A'; ctx.beginPath(); ctx.arc(-rad * .3, -rad * .3, rad * .45, 0, 7); ctx.fill();
      if (r.kind === 'boulder') { ctx.strokeStyle = '#3E2A19'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(r.spin || 0) * (rad - 1), Math.sin(r.spin || 0) * (rad - 1)); ctx.stroke(); }
      else { ctx.fillStyle = '#5EC88A'; ctx.fillRect(1, 1, 2, 2); }
      ctx.restore(); continue;
    }
    ctx.fillStyle = 'rgba(10,6,16,.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 1, 9, 3.5, 0, 0, 7); ctx.fill();
    if (s.npc !== undefined) {
      const n = WORLD.npcs[s.npc], set = IM.npcFrames[s.npc];
      drawAvatar(set, NPC_LOOKS[n.name] ? NPC_LOOKS[n.name].gender : 'boy', s.x, s.y + (s.bob || 0), s.face, s.f);
      if (s.quest) { const y = s.y - 60 + Math.round(Math.sin(now / 250) * 1.5); ctx.fillStyle = '#120D0B'; ctx.fillRect(s.x - 2, y - 1, 5, 11); ctx.fillStyle = '#F2C14E'; ctx.fillRect(s.x - 1, y, 3, 6); ctx.fillRect(s.x - 1, y + 7, 3, 2); }
      continue;
    }
    // you
    for (const gh of P.ghosts) { ctx.globalCompositeOperation = 'lighter'; drawAvatar(heroFrames, g, gh.x, gh.y, gh.face, gh.f, { alpha: gh.life / .25 * .45 }); ctx.globalCompositeOperation = 'source-over'; }
    const blink = P.inv > 0 && !P.dash && !P.roll && !P.shield && Math.floor(P.inv * 12) % 2 === 0;
    if (!blink) {
      const f = P.anim || P.dash ? 3 : P.moving ? [1, 0, 2, 0][Math.floor(P.t / 0.14) % 4] : 0;
      const rot = P.roll ? (1 - P.roll.t / P.roll.dur) * Math.PI * 2 * (Math.cos(P.roll.a) < 0 ? -1 : 1) : 0;
      drawAvatar(heroFrames, g, P.x, P.y + (P.gift ? -Math.sin(Math.min(1, P.gift.t / 1.1) * Math.PI) * 4 : 0), P.face, f, { weapon: P.anim && P.anim.kind === 'punch' ? null : W, rot });
    }
  }
  if (!inGrotto) { ctx.drawImage(IM.overlay, 0, 0); drawSky(now); }
  // particles above
  for (const p of parts) {
    if (p.spark || p.glow) continue;
    if (p.smoke) { const a = Math.max(0, p.life / 2.4) * .5; ctx.fillStyle = p.c + a + ')'; const r = (p.r || 3) + (2.4 - p.life) * 2.2; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); continue; }
    ctx.fillStyle = p.c; if (p.leaf) { ctx.fillRect(Math.round(p.x + Math.sin(p.a) * 3), Math.round(p.y), 2, 1); continue; }
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
  }
  const n = night();
  for (const b of butterflies) { if (n > .5) break; const wing = Math.sin(b.a * 8) > 0 ? 2 : 1; ctx.fillStyle = b.c; ctx.fillRect(Math.round(b.x) - wing, Math.round(b.y), wing, 2); ctx.fillRect(Math.round(b.x) + 1, Math.round(b.y), wing, 2); }
  // night: darkness with lights cut out, then warm glows
  if (n > 0.01) {
    const hz = zoom / 2;   // the darkness is drawn at half resolution and scaled up (soft anyway, half the pixels)
    dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.globalCompositeOperation = 'source-over'; dctx.globalAlpha = 1; dctx.clearRect(0, 0, dark.width, dark.height);
    const dusk = n < .6 ? (1 - Math.abs(n - .3) / .3) : 0;
    dctx.fillStyle = `rgba(${Math.round(12 + 60 * dusk)},${Math.round(14 + 10 * dusk)},${Math.round(46 - 10 * dusk)},${0.68 * n})`; dctx.fillRect(0, 0, dark.width, dark.height);
    const lights = WORLD.lights.concat([{ x: P.x, y: P.y - 12, r: 46, c: [255, 230, 190], k: 'me' }]);
    for (const s of shots) if (['bolt', 'orb', 'fireball', 'meteor', 'tbolt'].includes(s.kind)) lights.push({ x: s.x, y: s.y, r: s.kind === 'fireball' || s.kind === 'meteor' ? 60 : 34, c: s.c || [255, 255, 255], k: 'fx' });
    for (const e of fx) if (e.k === 'flash' && e.r > 20) lights.push({ x: e.x, y: e.y, r: e.r * 2 * (1 - e.t / e.life), c: e.c, k: 'fx' });
    for (const h of HERBS) if (!h.gone) lights.push({ x: h.x, y: h.y - 6, r: 26, c: [150, 220, 255], k: 'fx' });
    for (const c of CHESTS) if (!chestState.open[c.i]) lights.push({ x: c.x, y: c.y - 8, r: 30, c: [255, 214, 120], k: 'fx' });
    for (const p of PEDS) if (p.role !== P.role) lights.push({ x: p.x, y: p.y - 22, r: 36, c: ROLES[p.role].c, k: 'fx' });
    dctx.globalCompositeOperation = 'destination-out';
    for (const L of lights) {
      const flick = L.k === 'fire' ? 1 + Math.sin(now / 90) * .06 + Math.random() * .04 : L.k === 'portal' ? 1 + Math.sin(now / 400) * .08 : 1;
      const x = (L.x - cx) * hz, y = (L.y - cy) * hz, r = L.r * hz * flick;
      if (x < -r || y < -r || x > dark.width + r || y > dark.height + r) continue;
      dctx.drawImage(HOLE, x - r, y - r, r * 2, r * 2);
    }
    dctx.globalCompositeOperation = 'lighter'; dctx.globalAlpha = n;
    for (const L of lights) {
      if (L.k === 'me' || L.k === 'fx') continue;
      const x = (L.x - cx) * hz, y = (L.y - cy) * hz, r = L.r * hz * .7;
      if (x < -r || y < -r || x > dark.width + r || y > dark.height + r) continue;
      dctx.drawImage(glowFor(L.c), x - r, y - r, r * 2, r * 2);
    }
    for (const f of flies) if (f.live) { const x = (f.x - cx) * hz, y = (f.y - cy) * hz, a = (.5 + Math.sin(f.a * 4) * .5); dctx.globalAlpha = a * n; dctx.fillStyle = 'rgb(210,255,140)'; dctx.fillRect(x, y, Math.max(1, dpr), Math.max(1, dpr)); dctx.drawImage(FLY, x - 5 * dpr, y - 5 * dpr, 10 * dpr, 10 * dpr); }
    dctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(dark, 0, 0, cv.width, cv.height); ctx.imageSmoothingEnabled = false;
    ctx.setTransform(zoom, 0, 0, zoom, -cx * zoom, -cy * zoom);
  }
  // glowing things sit on top of the night so they really shine
  additive(() => { for (const p of parts) if (p.glow) { const a = clamp(p.life * 2, 0, 1); ctx.globalAlpha = a; ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); ctx.globalAlpha = a * .35; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 4, 4); } });
  if (!inGrotto) { drawWorldGlows(now); drawTrailGlow(now); drawBeacon(now); }
  else {
    additive(() => {
      for (const tr of GROTTO_TORCHES) drawGlow([255, 190, 90], tr.x, tr.y - 8, 36 + Math.sin(now / 110 + tr.x) * 3, .45, false);
      for (const c of grottoChests) if (!c.open) drawGlow(grottoCleared ? [255, 220, 120] : [94, 200, 184], c.x, c.y - 6, 26, .45, false);
      drawGlow([160, 240, 190], GROTTO_EXIT.x, GROTTO_EXIT.y, 34, .45, false);
    });
  }
  drawAimRing(now); drawFx(now); if (!inGrotto) { drawStoryFx(now); drawPeerTags(now); }
  // floating numbers: they pop, then drift
  ctx.textAlign = 'center';
  for (const f of floats) {
    const s = (f.s || 1) * (f.pop !== undefined && f.pop < .12 ? 1 + (.12 - f.pop) * 6 : 1), a = clamp(f.life * 3, 0, 1);
    ctx.font = `${Math.round(10 * s)}px "Jersey 15", monospace`; ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(20,16,28,.95)'; ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1); ctx.fillText(f.text, Math.round(f.x) - 1, Math.round(f.y) + 1);
    ctx.fillStyle = f.c; ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
  }
  ctx.globalAlpha = 1;
  // Lolo's speech bubble
  if (LOLO.sayT > 0 && !dialog) {
    ctx.font = '10px "Jersey 15", monospace'; const w = ctx.measureText(LOLO.say).width + 10, bx = Math.round(LOLO.x - w / 2), by = Math.round(LOLO.y - 70);
    ctx.fillStyle = '#1A1424'; ctx.fillRect(bx - 1, by - 1, w + 2, 15); ctx.fillStyle = '#F4F0FF'; ctx.fillRect(bx, by, w, 13); ctx.fillRect(Math.round(LOLO.x) - 2, by + 13, 4, 3);
    ctx.fillStyle = '#1A1424'; ctx.fillText(LOLO.say, Math.round(LOLO.x), by + 10);
  }
  // the gold quest arrow: over the target when it is on screen, at the screen edge when it is not
  const qt = QUESTS[Q.i].target();
  if (qt && started) {
    const bob = Math.sin(now / 220) * 2, tx2 = qt.x, ty2 = qt.y - 44;
    const on = tx2 > cx + 10 && tx2 < cx + vw - 10 && ty2 > cy + 10 && ty2 < cy + vh - 10;
    ctx.fillStyle = '#F2C14E'; ctx.strokeStyle = '#1A1424'; ctx.lineWidth = 1;
    if (on) { ctx.beginPath(); ctx.moveTo(tx2 - 5, ty2 - 8 + bob); ctx.lineTo(tx2 + 5, ty2 - 8 + bob); ctx.lineTo(tx2, ty2 - 1 + bob); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else {
      const a = Math.atan2(ty2 - (P.y - 16), tx2 - P.x), m = 18;
      const ex = clamp(P.x + Math.cos(a) * 1e4, cx + m, cx + vw - m), ey = clamp(P.y - 16 + Math.sin(a) * 1e4, cy + m, cy + vh - m);
      const k = Math.min((ex - P.x) / Math.cos(a) || 1e9, (ey - (P.y - 16)) / Math.sin(a) || 1e9);
      const ax = P.x + Math.cos(a) * Math.abs(k), ay = P.y - 16 + Math.sin(a) * Math.abs(k);
      const px2 = clamp(ax, cx + m, cx + vw - m), py2 = clamp(ay, cy + m, cy + vh - m);
      ctx.save(); ctx.translate(px2, py2); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(9 + bob, 0); ctx.lineTo(-5, -7); ctx.lineTo(-2, 0); ctx.lineTo(-5, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  // prompt
  const pr = $('prompt');
  if (target) {
    const sx = (target.x - cx) * zoom / dpr, sy = (target.y - 40 - cy) * zoom / dpr;
    const verb = target.kind === 'gexit' ? 'Exit Mossy Grotto'
      : target.kind === 'gchest' ? (grottoCleared ? 'Open treasure chest' : 'Sealed treasure chest')
      : target.kind === 'npc' ? 'Talk to ' + target.item.name
      : target.kind === 'sign' ? 'Read sign'
      : target.kind === 'chest' ? 'Open the chest'
      : target.kind === 'stall' ? 'Shop at the ' + target.item.name.toLowerCase()
      : target.kind === 'ped' ? (P.role ? 'The Circle of Callings' : 'Feel the ' + ROLES[target.item.role].wname)
      : target.item.title === 'Mossy Grotto' ? 'Enter Mossy Grotto'
      : 'Look: ' + target.item.title;
    pr.textContent = 'E: ' + verb; pr.style.left = sx + 'px'; pr.style.top = sy + 'px'; pr.style.display = 'block';
  } else pr.style.display = 'none';
  // minimap
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (showMap && !inGrotto) {
    const short = innerHeight <= 520, s = touch ? (short ? .55 : .75) : 1, mw = Math.round(IM.mini.width * s * dpr), mh = Math.round(IM.mini.height * s * dpr), mx = cv.width - mw - 14 * dpr, my = (touch ? (short ? 50 : 66) : 14) * dpr;
    ctx.globalAlpha = .93; ctx.drawImage(IM.mini, mx, my, mw, mh); ctx.globalAlpha = 1;
    if (n > .05) { ctx.fillStyle = `rgba(12,14,46,${.5 * n})`; ctx.fillRect(mx, my, mw, mh); }
    ctx.strokeStyle = '#7A6656'; ctx.lineWidth = 3 * dpr; ctx.strokeRect(mx, my, mw, mh);
    ctx.strokeStyle = 'rgba(244,240,255,.8)'; ctx.lineWidth = dpr; ctx.strokeRect(mx + cx / WPX * mw, my + cy / WPY * mh, vw / WPX * mw, vh / WPY * mh);
    ctx.fillStyle = '#E5534B'; for (const m of mobs) if (!m.dead) { const k = m.type === 'king' ? 3 : 1; ctx.fillStyle = m.type === 'king' ? '#F2C14E' : '#E5534B'; ctx.fillRect(mx + m.x / WPX * mw - dpr * k, my + m.y / WPY * mh - dpr * k, 2 * dpr * k, 2 * dpr * k); }
    for (const p of livePeers()) { ctx.fillStyle = '#120D0B'; ctx.fillRect(mx + p.x / WPX * mw - 3 * dpr, my + p.y / WPY * mh - 3 * dpr, 6 * dpr, 6 * dpr); ctx.fillStyle = '#9AD7F0'; ctx.fillRect(mx + p.x / WPX * mw - 2 * dpr, my + p.y / WPY * mh - 2 * dpr, 4 * dpr, 4 * dpr); }
    for (const c of CHESTS) if (chestState.seen[c.i] && !chestState.open[c.i]) { ctx.fillStyle = '#FFE68A'; ctx.fillRect(mx + c.x / WPX * mw - 2 * dpr, my + c.y / WPY * mh - 2 * dpr, 4 * dpr, 3 * dpr); }
    if (qt) { ctx.strokeStyle = '#F2C14E'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(mx + qt.x / WPX * mw, my + qt.y / WPY * mh, (4 + Math.sin(now / 200) * 1.5) * dpr, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#F2C14E'; ctx.beginPath(); ctx.arc(mx + P.x / WPX * mw, my + P.y / WPY * mh, 3.5 * dpr, 0, 7); ctx.fill();
  }
  if (touch && started && !dialog && !lookOpen && !rolesOpen) drawJoy();

}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  shake.t = Math.max(0, shake.t - dt); if (shake.t <= 0) shake.m = 2;
  if (hitstop > 0) hitstop -= dt;   // hit-stop: freeze the world for a few frames on a hit, then carry on
  else { update(dt); ambient(dt, now, { w: cv.width / zoom, h: cv.height / zoom }); }
  if (lookOpen) drawLookPreview(dt);
  if (bigOpen) drawBigMap(now);
  if (cutsceneOpen) drawCutscene(dt, now);
  if (hitstop > 0) typeTick(dt);
  draw(now);
  requestAnimationFrame(frame);
}

(async () => {
  const srcs = [SRC.ground, SRC.overlay, SRC.mini, SRC.gloop, SRC.sporecap, SRC.bat, 'data:image/png;base64,' + AV.atlas, 'data:image/png;base64,' + AV.weapons];
  let done = 0;
  const bar = $('loadBar');
  [IM.ground, IM.overlay, IM.mini, IM.gloop, IM.sporecap, IM.bat, ATLAS, WEAP] = await Promise.all(srcs.map((u) => load(u).then((i) => { done++; if (bar) bar.style.width = Math.round(done / srcs.length * 100) + '%'; return i; })));
  IM.king = IM.gloop;
  IM.mossboss = IM.gloop;
  buildHero();
  IM.npcFrames = WORLD.npcs.map((n) => frameSet(NPC_LOOKS[n.name] || PRESETS.boy[0][1]));
  for (const b of $('gtabs').children) { const c = b.querySelector('canvas'), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(composeAvatar({ gender: b.dataset.g, ...PRESETS[b.dataset.g][0][1] }, 'down', 0), 4, 0, 26, 26, 0, 0, 22, 22); }
  { const w = want(); for (let i = 0; i < w.gloop; i++) spawnMob('gloop'); for (let i = 0; i < w.sporecap; i++) spawnMob('sporecap'); }
  updateSkillUI(true);
  if (Q.i > 0) startGame();   // the welcome card is for new players only
  claimRewards();
  if (!store.get('eldmere-intro-seen', false)) openCutscene();
  window.__eld = { world: () => WORLD, PARTY, openParty, story, errandsToday, errand, openJournal, afterDelve, dayPick, storyTalk, trail, spawnKing, CHESTS, POTS, HERBS, openBigMap, render: (grids) => grids.map((rows) => {   // debug: draw composites in a grid, 6x
    const sc = 6, c = document.createElement('canvas'); c.width = Math.max(...rows.map((r) => r.length)) * 36 * sc; c.height = rows.length * 50 * sc;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#466E46'; x.fillRect(0, 0, c.width, c.height);
    rows.forEach((r, j) => r.forEach(([lk, fc, f], i) => { const g = lk.gender || 'boy'; const img = composeAvatar({ gender: g, ...PRESETS[g][0][1], ...lk }, fc, f || 0); x.drawImage(img, i * 36 * sc, j * 50 * sc, 34 * sc, 48 * sc); }));
    return c.toDataURL(); }), setZoom: (z) => { zoom = z * dpr; }, P, mobs, loot, Q, LOLO, setClock: (m) => { clock = m; }, attack, skill, chooseRole, openLook, openRoles, act, look: () => LOOK, fx, shots, gadgets, teleport: (x, y) => { P.x = x; P.y = y; }, setQ: (i) => { Q.i = i; } };
  requestAnimationFrame(frame);
  const ld = $('loading'); if (ld) ld.remove();
})();
})();
