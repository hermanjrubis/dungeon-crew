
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
