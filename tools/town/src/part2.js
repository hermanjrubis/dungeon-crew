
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
window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'dc:prefs') refreshPrefs(); });

// ---------------- state
const P = { x: WORLD.spawn.x * T, y: WORLD.spawn.y * T, face: 'down', moving: false, t: 0, hp: 100, max: 100, lv: 1, xp: 0, gold: store.get('eldmere-gold', 0), pots: 2, inv: 0, kx: 0, ky: 0,
  role: store.get('eldmere-role', null), cds: { a: 0, q: 0, f: 0 }, anim: null, combo: 0, comboT: 0, dash: null, roll: null, taunt: 0, shield: null, regen: 0, gift: null, ghosts: [] };
const keys = {};
let joy = null, dialog = null, showMap = !touch, started = false, lookOpen = false, rolesOpen = false, hitstop = 0;
let clock = 16 * 60, fast = false;          // minutes since midnight; a full day takes 6 real minutes
const cam = { x: P.x, y: P.y }, shake = { t: 0, m: 2 };
const mobs = [], loot = [], parts = [], floats = [], fx = [], shots = [], gadgets = [], zones = [];
const busy = () => dialog || lookOpen || rolesOpen || bigOpen || partyOpen || journalOpen;

// ---------------- progression (balancing formulas)
// XP to reach the next level: 20 * L^1.5  ->  20, 57, 104, 160, 224 ...
// Max HP: 90 + 10 * L.  Weapon power: 10 + 3 * (L - 1); each attack or skill multiplies it.  Crits: 15%, double damage.
const xpNext = (L) => Math.round(20 * Math.pow(L, 1.5));
const power = () => (10 + 3 * (P.lv - 1)) * (story.sharp ? 1.2 : 1);   // Brannoc's edge (Chapter 1) adds 20%
function gainXp(n) {
  P.xp += n; floats.push({ x: P.x + 12, y: P.y - 54, text: '+' + n + ' XP', c: '#9AD7F0', life: .9, s: 1 });
  const was = P.lv;
  while (P.xp >= xpNext(P.lv)) {
    P.xp -= xpNext(P.lv); P.lv++; P.max = 90 + 10 * P.lv; P.hp = P.max;
    for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28; parts.push({ x: P.x, y: P.y - 20, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, life: .8, c: pick(['#F2C14E', '#FFF2A8', '#9AD7F0']), g: 0, glow: true }); }
    fx.push({ k: 'beam', x: P.x, y: P.y, t: 0, life: .9, c: [255, 220, 120], w: 16 });
  }
  if (P.lv > was) { toast('Level ' + P.lv + '!', (P.lv - was > 1 ? `Up ${P.lv - was} levels! ` : '') + `+${10 * (P.lv - was)} max HP and stronger attacks. Fully healed.`); sfx.level(); }
  store.set('eldmere-prog', { lv: P.lv, xp: P.xp });
}
{ const pg = store.get('eldmere-prog', null); if (pg) { P.lv = pg.lv; P.xp = pg.xp; P.max = 90 + 10 * P.lv; P.hp = P.max; } }

// ---------------- roles: the weapon you get at the Circle of Callings decides how you fight
const ROLES = {
  knight: { name: 'Knight', weapon: 'sword', wname: 'Oathsteel Sword', tag: 'Close range · tough', c: [255, 214, 120], hex: '#F2C14E', cd: [.4, 5, 10], melee: 46,
    sk: ['Slash', 'Shield Bash', 'Taunt'], atk: 'Three-hit sword combo; the third slash hits hardest', q: 'Dash forward and stun what you hit', f: 'Pull monsters in and take half damage for 5s' },
  archer: { name: 'Archer', weapon: 'bow', wname: 'Windstring Bow', tag: 'Long range · fast', c: [170, 240, 140], hex: '#8CE05A', cd: [.36, 6, 4],
    sk: ['Arrow', 'Arrow Rain', 'Dodge Roll'], atk: 'Fast arrows that fly far', q: 'A storm of arrows falls on a spot', f: 'Roll away untouchable, then fire 3 arrows' },
  mage: { name: 'Mage', weapon: 'staff', wname: 'Ember Staff', tag: 'Range · big area damage', c: [255, 150, 60], hex: '#FF8A2A', cd: [.5, 5, 12],
    sk: ['Fire Bolt', 'Fireball', 'Meteor Shower'], atk: 'Fire bolts', q: 'A fireball that explodes on a group', f: 'Meteors crash down around you' },
  warden: { name: 'Warden', weapon: 'hammer', wname: 'Stonewake Hammer', tag: 'Close range · stuns', c: [120, 235, 160], hex: '#5EC88A', cd: [.58, 6, 10], melee: 42,
    sk: ['Smash', 'Boulder Toss', 'Quake Stomp'], atk: 'Hammer smash that sends a rock rolling', q: 'Throw a huge boulder that crushes a group', f: 'A shockwave that stuns everything around you' },
  engineer: { name: 'Engineer', weapon: 'wrench', wname: 'Gearbreaker Wrench', tag: 'Gadgets · traps', c: [255, 205, 100], hex: '#E8C878', cd: [.4, 7, 5], melee: 40,
    sk: ['Wrench', 'Turret', 'Mine'], atk: 'Quick wrench swings', q: 'Build a turret that shoots for you (up to 2)', f: 'Drop a mine that blows up on contact (up to 3)' },
  cleric: { name: 'Cleric', weapon: 'holy', wname: 'Moonlit Staff', tag: 'Healing · support', c: [150, 215, 255], hex: '#7AC8F0', cd: [.46, 7, 14],
    sk: ['Light Orb', 'Mending Light', 'Moonlight Blessing'], atk: 'Light orbs that seek monsters', q: 'Heal yourself and burn monsters near you', f: 'A moon shield that blocks damage and heals you' },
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
  { text: () => 'Chapter 3 is coming', hint: 'Two shards home! The road crew is clearing the East Road. Do Pip\'s errands and go deeper with friends meanwhile.', target: () => null },
];
let Q = store.get('eldmere-quest2', { i: 0, n: 0 });
if (Q.i === 2 && P.role) Q.i = 3;
if (Q.i === 1 || Q.i === 2) { LOLO.x = LOLO_SPOT.x; LOLO.y = LOLO_SPOT.y; LOLO.state = 'circle'; }
function advance() {
  Q.i = Math.min(QUESTS.length - 1, Q.i + 1); Q.n = 0; store.set('eldmere-quest2', Q);
  $('quest').classList.add('flash'); setTimeout(() => $('quest').classList.remove('flash'), 900); sfx.level();
  if (Q.i === CH1) return chapterCard('Prologue complete', 'Chapter 1 · The Gloop Mother', 'Something stirs at the bottom of the Deepwell.', () => questBanner('New quest'));
  if (Q.i === CH1_END) return chapterCard('Chapter 1 complete', story.title || 'Well done', 'One Heart Shard is home. Five Fallen still hold the rest.', () =>
    chapterCard('Chapter 2', 'The Spore Queen', 'Spores are drifting up from below, and the farm is the first to feel it.', () => questBanner('New quest')));
  if (Q.i === CH2_END) return chapterCard('Chapter 2 complete', story.title || 'Well done', 'Two Heart Shards are home. The East Road is next.', () => toast('New: title ' + (story.title || ''), 'Your crewmates see it over your head in town.'));
  questBanner('New quest');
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
function storyFloor() { return Q.i <= SHARD_Q ? 0 : Q.i <= SHARD2_Q ? 1 : Math.min(5, story.shards); }
const FLOOR_NAMES = ['Sunken Cellar', 'Fungal Caverns', 'Molten Forge', "Dragon's Roost", 'Rot Warrens', 'Crystal Wastes'];
function goDungeon(solo) {
  if (!embedded) return toast('The Deepwell', 'Open Eldmere from the Dungeon Crew main menu to go down with a crew.');
  toParent({ type: 'dc:dungeon', heroClass: P.role, color: heroColor(), level: P.lv, solo: !!solo, floor: solo ? storyFloor() : undefined });
}
// The two market stalls sell things you can use right away.
const STALLS = [
  { x: 51.5 * T, y: 38.4 * T, name: 'Fruit stall', who: 'Aling Nena', items: [['Fresh mango (heals 30)', 5, () => { P.hp = Math.min(P.max, P.hp + 30); }], ['Health potion', 15, () => { P.pots++; }]] },
  { x: 55.5 * T, y: 38.4 * T, name: 'Potion stall', who: 'Mang Ruben', items: [['Health potion', 15, () => { P.pots++; }], ['Three potions', 40, () => { P.pots += 3; }]] },
];
function openStall(st, note) {
  const pages = [(note ? note + ' ' : '') + `${st.who}: "What will it be? You have ${P.gold} gold."`];
  openDialog(st.name, pages, null, null, [
    ...st.items.map(([label, cost, give]) => ({ label: `${label} · ${cost} gold`, fn: () => {
      if (P.gold < cost) return openStall(st, 'Not enough gold.');
      P.gold -= cost; store.set('eldmere-gold', P.gold); give(); sfx.coin();
      floats.push({ x: P.x, y: P.y - 60, text: '-' + cost + ' gold', c: '#F2C14E', life: 1.2, s: 1.2, vy: -30 });
      openStall(st, `Bought: ${label}.`);
    } })),
    { label: 'Leave', fn: null }]);
}
let target = null;
function nearest() {
  let best = null, bd = 1e9;
  const consider = (kind, item, x, y, reach) => { const d = Math.hypot(P.x - x, P.y - 6 - y); if (d < reach && d < bd) { bd = d; best = { kind, item, x, y }; } };
  WORLD.npcs.forEach((n, i) => { if (i === LOLO_I) consider('npc', n, LOLO.x, LOLO.y - 10, 38); else consider('npc', n, n.x * T + 12, n.y * T + 12, 36); });
  for (const s of WORLD.signs) consider('sign', s, s.x * T + 12, s.y * T + 12, 32);
  for (const st of STALLS) consider('stall', st, st.x, st.y, 34);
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
    if (it.name === 'Guildmaster Maren') {
      if (Q.i === 5) { advance(); return openDialog(it.name, MAREN[2]); }
      return openDialog(it.name, MAREN[Q.i < 3 ? 0 : Q.i < 5 ? 1 : 3]);
    }
    return openDialog(it.name, it.line);
  }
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
    return openDialog('The Deepwell', ['Stone stairs spiral down into the dark. Monsters wait on every floor below.', crew > 1 ? `Take your party of ${crew} down as a ${ROLES[P.role].name}? Everyone goes to the lobby together.` : `Go down alone to the ${FLOOR_NAMES[storyFloor()]} (your story), or gather a crew of up to 4 for a full run from the top?`], null, null,
      crew > 1 ? [{ label: 'Go down', fn: () => goDungeon(false) }, { label: 'Not yet', fn: null }]
        : [{ label: 'Go down alone · ' + FLOOR_NAMES[storyFloor()], fn: () => goDungeon(true) }, { label: 'With friends', fn: () => goDungeon(false) }, { label: 'Not yet', fn: null }]);
  }
  openDialog(it.title, it.text, null, null); if (it.title === 'Mossy Grotto' && Q.i === 6) advance();
}
