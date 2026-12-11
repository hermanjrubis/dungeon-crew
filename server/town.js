// Eldmere parties: what the server accepts from a player walking around town.
// The town itself runs in each browser; the server only passes positions and looks
// between crewmates in the same room, so everything here is checked and trimmed first.
const { CLASSES } = require('../shared/data');

// Must match the options in client/town/data/avatar.json (test/town-party.test.js checks).
const LOOK_OPTIONS = {
  gender: ['boy', 'girl'],
  hair: ['spiky', 'short', 'messy', 'swept', 'fluffy', 'wolf', 'curly', 'mohawk', 'parted', 'topknot',
    'long', 'bob', 'twintails', 'ponytail', 'sidetail', 'bun', 'braid', 'pixie', 'wavy', 'hime', 'spacebuns', 'curls',
    'afro', 'buzz', 'undercut', 'longtail', 'drills'],
  fit: ['tunic', 'armor', 'robe', 'coat', 'hoodie', 'ranger', 'vest', 'noble', 'ninja', 'jacket', 'overalls', 'kimono', 'dress', 'battle', 'sailor'],
  eyes: ['round', 'sparkle', 'sharp', 'happy', 'sleepy', 'fierce', 'wide'],
  hat: ['none', 'beanie', 'bandana', 'hood', 'cap', 'cat', 'crown', 'witch', 'helmet', 'headband', 'flower'],
  face: ['none', 'glasses', 'eyepatch', 'mask'],
  acc: ['none', 'cape', 'scarf']
};
const COLOR_FIELDS = ['hair_c', 'main', 'trim', 'acc_c', 'hat_c', 'skin', 'eye', 'pants', 'boots'];
const FACES = ['down', 'up', 'left', 'right'];
const TITLES = ['Gloopbane', 'Sporebane', 'Crownbreaker', 'Dragonslayer', 'Wyrmbane', 'Heartkeeper'];   // earned in the town story (Chapters 1-6)
const MAX_XY = 5000;          // the town is 2304 x 1536 pixels; this leaves room for bigger maps
const MIN_GAP_MS = 60;        // at most ~16 position updates a second per player

const isHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function cleanLook(look) {
  if (!look || typeof look !== 'object') return null;
  const out = { gender: look.gender === 'girl' ? 'girl' : 'boy' };
  for (const [k, list] of Object.entries(LOOK_OPTIONS)) if (k !== 'gender' && list.includes(look[k])) out[k] = look[k];
  for (const k of COLOR_FIELDS) if (isHex(look[k])) out[k] = look[k];
  if (look.beard === true) out.beard = true;
  return out;
}

// A position update from the town, or null if it is not usable.
function cleanHere(p) {
  if (!p || typeof p !== 'object' || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  return {
    x: Math.round(clamp(p.x, 0, MAX_XY)),
    y: Math.round(clamp(p.y, 0, MAX_XY)),
    face: FACES.includes(p.face) ? p.face : 'down',
    moving: !!p.moving,
    role: CLASSES.includes(p.role) ? p.role : null,
    lv: Number.isFinite(p.lv) ? clamp(Math.round(p.lv), 1, 99) : 1,
    look: cleanLook(p.look),
    title: TITLES.includes(p.title) ? p.title : null
  };
}

// The hub's handlers for town messages. Only players in a room that has not started a run take part.
function townHandlers({ lobby, sendTo }) {
  const lastHere = new Map();   // id -> time of the last position we passed on
  const partyOf = (id) => {
    const room = lobby.roomOf(id);
    return room && room.phase === 'lobby' ? room : null;
  };
  const others = (room, id, e, d) => { for (const pid of room.players.keys()) if (pid !== id) sendTo(pid, e, d); };
  return {
    'town:here': (id, p) => {
      const room = partyOf(id);
      if (!room) return;
      const now = Date.now();
      if (now - (lastHere.get(id) || 0) < MIN_GAP_MS) return;
      const here = cleanHere(p);
      if (!here) return;
      lastHere.set(id, now);
      others(room, id, 'town:peer', { id, name: room.players.get(id).name, ...here });
    },
    'town:wave': (id) => {
      const room = partyOf(id);
      if (room) others(room, id, 'town:wave', { id });
    },
    'town:descend': (id) => {
      const room = partyOf(id);
      if (!room) return;
      const d = { by: id, name: room.players.get(id).name };
      for (const pid of room.players.keys()) sendTo(pid, 'town:descend', d);
    },
    forget: (id) => lastHere.delete(id)
  };
}

module.exports = { TITLES, cleanHere, cleanLook, townHandlers, LOOK_OPTIONS };
