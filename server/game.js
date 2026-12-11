// One running game for one lobby room. The server is the referee:
// it moves everyone, decides every hit, and hands out gold and XP.
// Browsers only send their key presses (setInput) and draw snapshot().
const tiles = require('../shared/tiles');
const data = require('../shared/data');
const { FLOORS } = require('../shared/rooms');
const { buildRoom } = require('./layout');
const { buildCave } = require('./adventure');
const { makeRng } = require('./rng');
const loot = require('./loot');

// How long each title card stays up, in seconds. The game is frozen meanwhile.
const CARD_TIME = { start: 2, room: 1.6, boss: 2.2, reset: 1.6, floorclear: 7 }; // floorclear = the results screen
const blankStats = () => ({ kills: 0, damage: 0, gold: 0, downs: 0, revives: 0 });
const heroes = require('./heroes');
const enemies = require('./enemies');
const warrens = require('./warrens');
const wastes = require('./wastes');
const hazards = require('./hazards');
const shop = require('./shop');
const forge = require('./forge');
const golem = require('./golem');

const REVIVE_RANGE = 48;
const REVIVE_TIME = 3;
const FEATHER_RANGE = 96;

const BOOL_KEYS = ['up', 'down', 'left', 'right', 'attack', 'q', 'space', 'interact', 'use1', 'use2'];

// Turn whatever a browser sent into a safe input object.
function sanitizeInput(raw) {
  const input = { aim: 0 };
  const src = raw && typeof raw === 'object' ? raw : {};
  for (const k of BOOL_KEYS) input[k] = src[k] === true;
  if (typeof src.aim === 'number' && Number.isFinite(src.aim)) input.aim = src.aim;
  // how far away the cursor is (skills that land somewhere land there)
  if (typeof src.dist === 'number' && Number.isFinite(src.dist)) input.dist = Math.max(0, Math.min(2000, src.dist));
  return input;
}

const ANGRY_RANGE = 200; // hit from farther than this, a monster goes for the shooter
// Elite monsters: now and then a room monster spawns glowing and stronger, and pays more.
const ELITE_KINDS = ['swift', 'tough', 'volatile'];
const ELITE_CHANCE = [0.04, 0.07, 0.09, 0.11, 0.13, 0.15];   // by floor
const ELITE = { hp: 2, gold: 3, xp: 2, swiftSpeed: 1.45, toughTaken: 0.6, blastR: 80, blastWarn: 0.8, blastDmg: 1.5 };
const CHAT_GAP = 1;   // seconds between quick-chat phrases
const CRIT_CHANCE = 0.1, CRIT_MUL = 1.5;   // 1 hit in 10 deals half again as much
const ANGRY_TIME = 2;
const WAKE_RANGE = 7;   // tiles: a sleeping cave monster wakes when a hero is this close
const WAKE_PACK = 4;    // ...and wakes the others this close to it
// Story runs are played alone: room monsters and bosses are softer than in a crew run.
// By floor: the first floors are gentle (you are learning), the deep ones get close to a crew run.
const SOLO = { hp: [0.6, 0.65, 0.7, 0.7, 0.75, 0.75], dmg: [0.5, 0.6, 0.7, 0.75, 0.8, 0.85], bossHp: [0.5, 0.55, 0.6, 0.6, 0.65, 0.65] };
// Dynamic difficulty scaling by party size (1P, 2P, 3P, 4P) on real dungeon floors:
// scales normal monster HP, damage, room crowd size, and boss damage (boss HP also scales via hpPerExtraPlayer).
const PARTY_SCALE = {
  1: { hp: 1.0,  dmg: 1.0,  bossDmg: 1.0,  crowd: 1.0 },
  2: { hp: 1.35, dmg: 1.18, bossDmg: 1.12, crowd: 1.2 },
  3: { hp: 1.7,  dmg: 1.32, bossDmg: 1.24, crowd: 1.4 },
  4: { hp: 2.05, dmg: 1.48, bossDmg: 1.36, crowd: 1.6 }
};

class Game {
  // `rooms` (a list of hand-made room rows) makes a one-floor game, used by tests.
  constructor(players, { floors = FLOORS, rooms = null, rng = Math.random, seed = null, transitions = true, story = null } = {}) {
    this.rng = rng;
    this.seed = seed === null ? Math.floor(Math.random() * 2 ** 31) : seed;
    this.transitionsOn = transitions;
    this.transition = null; // the title card on screen: { kind, title, subtitle, until }
    this.shopAt = null;     // when the floor-cleared card ends and the shop opens
    this.floors = rooms
      ? [{ ...FLOORS[0], power: null, bossPower: null, crowd: null, rooms: rooms.map((layout) => ({ layout })) }]
      : floors;
    this.roomIndex = 0;
    this.time = 0;
    this.phase = 'playing';
    this.paused = false;
    this.pausedBy = null; // id of the player who paused
    this.nextId = 1;
    this.events = [];
    this.players = new Map();
    this.startCount = players.length; // boss HP is scaled by the starting team size
    for (const info of players) this.players.set(info.id, this.makePlayer(info));
    // A story run: one floor (the chapter's), alone, then back to Eldmere.
    this.story = story;
    this.endsAfterFloor = !!story;
    // your Eldmere level comes with you: the hero starts the run that strong
    if (story && story.level > 1) {
      const lv = Math.min(data.LEVELS.length, Math.floor(story.level));
      for (const p of this.players.values()) {
        p.level = lv; p.xp = data.LEVELS[lv - 1];
        p.maxHp += data.LEVEL_HP * (lv - 1); p.hp = p.maxHp;
      }
    }
    this.startFloor(story ? Math.max(0, Math.min(this.floors.length - 1, story.floor | 0)) : 0);
  }

  // Build this floor's rooms (random ones get a fresh layout) and enter room 1.
  startFloor(index) {
    this.floorIndex = index;
    this.floor = this.floors[index];
    this.layouts = this.floor.rooms.map((r, k) => {
      if (r.layout) return { rows: r.layout, dark: r.dark ? [r.dark] : [], torches: (r.torches || []).map((t) => ({ ...t })), bridge: r.bridge || null, core: r.core || null };
      return buildRoom(r.recipe, makeRng(this.seed + index * 1000 + k));
    });
    // A story run explores one big cave in place of the floor's normal rooms, then the boss lair.
    if (this.story) {
      const recipes = this.floor.rooms.filter((r) => r.recipe).map((r) => r.recipe);
      if (recipes.length) {
        const cave = buildCave(recipes, makeRng(this.seed + index * 1000 + 999));
        this.layouts = [cave, ...this.layouts.filter((l, k) => !this.floor.rooms[k].recipe)];
      }
    }
    this.roomIndex = 0;
    this.phase = 'playing';
    this.floorStart = this.time;
    for (const p of this.players.values()) p.stats = blankStats();
    this.loadRoom();
    this.showCard('start', `Floor ${index + 1} · ${this.floor.name}`, `Room 1 of ${this.layouts.length} · ${this.roomName(0)}`);
  }

  roomName(i) {
    if (this.layouts && this.layouts[i] && this.layouts[i].cave) return `The ${this.floor.name} Caves`;
    return (this.floor.roomNames && this.floor.roomNames[i]) || '';
  }

  // Put up a title card. While it's showing, nothing moves.
  showCard(kind, title, subtitle) {
    if (!this.transitionsOn) return;
    this.transition = { kind, title, subtitle, until: this.time + CARD_TIME[kind] };
    this.event({ type: 'transition', kind, title, subtitle });
  }

  makePlayer({ id, name, heroClass, color }) {
    const hero = data.HEROES[heroClass] || data.HEROES.knight;
    return {
      id, name, heroClass: data.HEROES[heroClass] ? heroClass : 'knight', color,
      x: 0, y: 0, r: 16,
      hp: hero.hp, maxHp: hero.hp, mana: hero.mana, maxMana: hero.mana,
      level: 1, xp: 0, gold: 0,
      defense: 0, speedMul: 0,
      weaponName: hero.starter.name, weaponBonus: hero.starter.bonus,
      potions: 1, feathers: 0, owned: [], ready: false,
      downed: false, reviveProgress: 0,
      stats: blankStats(), runStats: blankStats(), // this floor / the whole run
      cd: { attack: 0, q: 0, space: 0 },
      slows: {}, stunUntil: 0, invulnUntil: 0,
      aim: 0, input: sanitizeInput(null), prevInput: sanitizeInput(null)
    };
  }

  // ---------- rooms ----------

  loadRoom() {
    const layout = this.layouts[this.roomIndex];
    this.room = tiles.parseRoom(layout.rows);
    this.room.cave = !!layout.cave;
    this.flows = new Map();   // cave paths to each player (see ai.js)
    this.dark = layout.dark;
    this.torches = layout.torches.map((t) => ({ x: t.tx * tiles.TILE + tiles.TILE / 2, y: t.ty * tiles.TILE + tiles.TILE / 2, lit: false }));
    this.allDark = false;
    this.nextRock = undefined; // first stalactite is scheduled when the room starts
    this.rocks = [];           // falling rocks: { x, y, at }
    this.doorOpen = false;
    this.enemies = [];
    this.projectiles = [];
    this.zones = [];
    this.loot = [];              // drops on the floor (server/loot.js)
    this.broken = new Set();     // cracked tiles that became pits
    this.cracking = new Map();   // tile index -> time it breaks
    this.tauntBy = null;
    forge.reset(this, layout);
    for (const s of this.room.spawns) this.spawnEnemy(s.type, s.x, s.y);
    this.spawnCrowd();
    this.rollElites();
    if (this.room.cave) for (const e of this.enemies) if (!e.boss) e.asleep = true;
    for (const p of this.players.values()) {
      p.x = this.room.entry.x;
      p.y = this.room.entry.y;
      p.reviveProgress = 0;
    }
  }

  nextRoom() {
    for (const p of this.players.values()) {
      if (p.downed) this.revive(p, 0.3);
    }
    this.roomIndex++;
    this.loadRoom();
    this.event({ type: 'nextroom', roomIndex: this.roomIndex });
    const n = this.layouts.length;
    if (this.roomIndex === n - 1) this.showCard('boss', 'Boss room', `Room ${n} of ${n} · ${this.roomName(this.roomIndex)}`);
    else this.showCard('room', `Room ${this.roomIndex + 1} of ${n}`, this.roomName(this.roomIndex));
  }

  resetRoom() {
    this.loadRoom();
    for (const p of this.players.values()) {
      p.downed = false;
      p.hp = p.maxHp;
      p.mana = p.maxMana;
      p.slows = {};
      p.stunUntil = 0;
    }
    this.event({ type: 'reset' });
    this.showCard('reset', 'Everyone fell!', 'Try the room again');
  }

  // ---------- players ----------

  setInput(id, raw) {
    const p = this.players.get(id);
    if (!p) return;
    p.input = sanitizeInput(raw);
    p.aim = p.input.aim;
    // The browser numbers its inputs so it can line up its own prediction
    // with where the server has actually moved it.
    if (raw && Number.isInteger(raw.seq) && raw.seq >= 0) p.lastSeq = raw.seq;
  }

  // Pause or resume for the whole team. Anyone in the game can do either.
  // Quick chat: a phrase from data.QUICK_CHAT by its number, at most one a second per hero.
  chat(id, i) {
    const p = this.players.get(id);
    if (!p || !Number.isInteger(i) || i < 0 || i >= data.QUICK_CHAT.length) return false;
    if (p.chatAt !== undefined && this.time - p.chatAt < CHAT_GAP) return false;
    p.chatAt = this.time;
    this.event({ type: 'chat', by: id, i });
    return true;
  }

  setPaused(id, paused) {
    const p = this.players.get(id);
    if (!p || this.phase !== 'playing') return;
    this.paused = !!paused;
    this.pausedBy = this.paused ? id : null;
    this.event({ type: this.paused ? 'paused' : 'resumed', by: p.name });
  }

  removePlayer(id) {
    this.players.delete(id);
    if (this.pausedBy === id) { this.paused = false; this.pausedBy = null; }
    shop.checkDone(this); // a player leaving the shop shouldn't block the others
  }

  buy(id, itemId) {
    return shop.buy(this, id, itemId);
  }

  setShopReady(id, ready) {
    shop.setShopReady(this, id, ready);
  }

  shopState() {
    return shop.shopState(this);
  }

  alivePlayers() {
    return [...this.players.values()].filter((p) => !p.downed);
  }

  // The Hollow Crown set gives the whole team +10% damage while a wearer
  // is standing. Two wearers don't stack it.
  playerDamage(p) {
    const hero = data.HEROES[p.heroClass];
    const base = hero.baseDmg + p.weaponBonus + data.LEVEL_DMG * (p.level - 1);
    const crown = this.alivePlayers().some((q) => this.crownSet(q));
    return crown ? Math.round(base * 1.1) : base;
  }

  damagePlayer(p, amount, source, { ignoreDefense = false, ignoreInvuln = false } = {}) {
    if (!p || p.downed || (!ignoreInvuln && this.time < p.invulnUntil)) return 0;
    let dealt = Math.max(1, Math.round(amount - (ignoreDefense ? 0 : p.defense)));
    // Stonewarden's Thick Skin (poison and burning are cut where they build up).
    const skin = data.HEROES[p.heroClass].thickSkin;
    if (skin && source !== 'poison' && source !== 'burn') dealt = Math.max(1, Math.round(dealt * skin));
    p.hp = Math.max(0, p.hp - dealt);
    this.event({ type: 'damage', targetId: p.id, amount: dealt });
    if (p.hp <= 0) {
      p.downed = true;
      p.reviveProgress = 0;
      this.addStat(p, 'downs', 1);
      this.event({ type: 'downed', targetId: p.id });
    }
    return dealt;
  }

  // Poison builds up a little every tick and hurts in whole points.
  // Armor doesn't stop it, but the full Cellar Guard set halves it.
  poisonPlayer(p, perSecond, dt) {
    if (!p || p.downed || this.time < p.invulnUntil) return;
    p.poisonAcc = (p.poisonAcc || 0) + perSecond * dt * (1 - this.playerPoisonResist(p)) * (data.HEROES[p.heroClass].thickSkin || 1);
    p.poisonedUntil = this.time + 0.5;
    const whole = Math.floor(p.poisonAcc + 1e-9);
    if (whole >= 1) {
      p.poisonAcc -= whole;
      this.damagePlayer(p, whole, 'poison', { ignoreDefense: true });
    }
  }

  playerPoisonResist(p) {
    if (this.rotwardSet(p)) return 0.6;
    return this.hasSet(p, ['helm', 'mail', 'boots']) ? 0.5 : 0;
  }

  // Prismguard set (Floor 6): beam and shards −40%, and the roar can't slow you.
  prismguardSet(p) {
    return this.hasSet(p, ['helm5', 'plate5', 'boots5']);
  }

  // Rotward set (Floor 5): poison −60%, and Rot Hands can't hold you.
  rotwardSet(p) {
    return this.hasSet(p, ['helm4', 'plate4', 'boots4']);
  }

  hasSet(p, ids) {
    return ids.every((id) => p.owned.includes(id));
  }

  forgeSet(p) {
    return this.hasSet(p, ['helm2', 'plate2', 'boots2']);
  }

  crownSet(p) {
    return this.hasSet(p, ['helm3', 'plate3', 'boots3']);
  }

  // Set on fire: 3 damage a second for 3 s (1 s with the Forgewalker set).
  // Getting burned again restarts the timer; it never stacks.
  burnPlayer(p) {
    if (!p || p.downed) return;
    p.burnUntil = this.time + (this.forgeSet(p) ? data.BURN.forgeDuration : data.BURN.duration);
  }

  updateBurning(dt) {
    for (const p of this.players.values()) {
      if (p.downed || !(this.time < (p.burnUntil || 0) + 1e-9)) continue;
      p.burnAcc = (p.burnAcc || 0) + data.BURN.perSecond * dt * (data.HEROES[p.heroClass].thickSkin || 1);
      const whole = Math.floor(p.burnAcc + 1e-9);
      if (whole >= 1) {
        p.burnAcc -= whole;
        this.damagePlayer(p, whole, 'burn', { ignoreDefense: true });
      }
    }
  }

  healPlayer(p, amount) {
    if (!p || p.downed) return;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    if (p.hp > before) this.event({ type: 'heal', targetId: p.id, amount: p.hp - before });
  }

  // byId: who brought them back (for the results screen).
  revive(p, fraction, byId = null) {
    if (byId) this.addStat(this.players.get(byId), 'revives', 1);
    p.downed = false;
    p.reviveProgress = 0;
    p.hp = Math.max(1, Math.round(p.maxHp * fraction));
    this.event({ type: 'revived', targetId: p.id });
  }

  // ---------- results screen ----------

  addStat(p, key, n) {
    if (!p || !p.stats) return;
    p.stats[key] += n;
    p.runStats[key] += n;
  }

  // Badges, given out by the same rules on every screen.
  badges(rows) {
    const out = rows.map(() => []);
    let mvp = -1;
    rows.forEach((r, i) => { if (r.damage > 0 && (mvp === -1 || r.damage > rows[mvp].damage)) mvp = i; });
    if (mvp >= 0) out[mvp].push('mvp');
    let saver = -1;
    rows.forEach((r, i) => { if (r.revives > 0 && (saver === -1 || r.revives > rows[saver].revives)) saver = i; });
    if (saver >= 0) out[saver].push('lifesaver');
    rows.forEach((r, i) => { if (r.downs === 0) out[i].push('untouchable'); });
    return out;
  }

  resultRows(key) {
    const rows = [...this.players.values()].map((p) => ({
      id: p.id, name: p.name, heroClass: p.heroClass, color: p.color, level: p.level, ...p[key]
    }));
    const badges = this.badges(rows);
    return rows.map((r, i) => ({ ...r, badges: badges[i] }));
  }

  // Stars: 1 for clearing, +1 if nobody went down, +1 if under the target time.
  floorResults() {
    const players = this.resultRows('stats');
    const time = Math.round(this.time - (this.floorStart || 0));
    const targetTime = this.floor.targetTime || 300;
    const noDowns = players.every((p) => p.downs === 0);
    const fast = time <= targetTime;
    return {
      floorIndex: this.floorIndex, floorName: this.floor.name, time, targetTime,
      stars: 1 + (noDowns ? 1 : 0) + (fast ? 1 : 0),
      starReasons: { cleared: true, noDowns, fast },
      players
    };
  }

  // This floor's entry in an ECONOMY bonus list.
  bonusFor(list) {
    const l = data.ECONOMY[list];
    return l[Math.min(this.floorIndex, l.length - 1)];
  }

  payEveryone(gold, type) {
    if (!gold) return;
    for (const p of this.players.values()) {
      p.gold += gold;
      this.addStat(p, 'gold', gold);
    }
    this.event({ type, gold });
  }

  runResults() {
    return { time: Math.round(this.time), players: this.resultRows('runStats') };
  }

  addXp(p, amount) {
    p.xp += amount;
    while (p.level < data.LEVELS.length && p.xp >= data.LEVELS[p.level]) {
      p.level++;
      p.maxHp += data.LEVEL_HP;
      p.hp += data.LEVEL_HP;
      this.event({ type: 'levelup', targetId: p.id, level: p.level });
    }
  }

  // Potions, feathers and reviving teammates by holding E.
  updateTeamwork(dt) {
    for (const p of this.players.values()) {
      const pressed = (k) => p.input[k] && !p.prevInput[k];
      if (!p.downed) {
        if (pressed('use1') && p.potions > 0 && p.hp < p.maxHp) {
          p.potions--;
          this.healPlayer(p, data.POTION_HEAL);
        }
        if (pressed('use2') && p.feathers > 0) {
          const target = this.closestDowned(p, FEATHER_RANGE);
          if (target) {
            p.feathers--;
            this.revive(target, 0.5, p.id);
          }
        }
      }
      p.prevInput = p.input;
    }
    for (const d of this.players.values()) {
      if (!d.downed) continue;
      const helper = this.alivePlayers().find((h) => h.input.interact &&
        Math.hypot(h.x - d.x, h.y - d.y) <= REVIVE_RANGE);
      d.reviveProgress = helper ? d.reviveProgress + dt * (data.HEROES[helper.heroClass].reviveMul || 1) : 0;
      if (helper && d.reviveProgress >= REVIVE_TIME - 1e-9) this.revive(d, 0.3, helper.id);
    }
  }

  closestDowned(p, range) {
    let best = null;
    let bestDist = range;
    for (const d of this.players.values()) {
      if (!d.downed) continue;
      const dist = Math.hypot(d.x - p.x, d.y - p.y);
      if (dist <= bestDist) { best = d; bestDist = dist; }
    }
    return best;
  }

  // ---------- enemies ----------

  // How much tougher monsters are on this floor: { hp, dmg } multipliers.
  power() {
    return (this.floor && this.floor.power) || { hp: 1, dmg: 1 };
  }

  // A monster's damage number scaled for this floor (poison puddles, acid).
  monsterDamage(amount) {
    return Math.round(amount * this.power().dmg);
  }

  // Bosses hit harder than the floor's monsters: floor power times the floor's boss power.
  bossPower() {
    return (this.floor && this.floor.bossPower) || { hp: 1, dmg: 1 };
  }

  bossDamage(amount) {
    return Math.round(amount * this.power().dmg * this.bossPower().dmg);
  }

  // Floor 3 and up: extra copies of each room's normal monsters, placed on open floor next to them.
  rollElites() {
    const chance = ELITE_CHANCE[Math.min(ELITE_CHANCE.length - 1, this.floorIndex || 0)];
    let n = 0;
    for (const e of this.enemies) {
      if (this.forceElites && this.makeElite(e, ELITE_KINDS[n++ % ELITE_KINDS.length])) continue;   // DEBUG_ELITE
      if (!this.canBeElite(e) || this.rng() < 1 - chance) continue;   // the top of the roll, like crits
      this.makeElite(e, ELITE_KINDS[Math.min(ELITE_KINDS.length - 1, Math.floor(this.rng() * ELITE_KINDS.length))]);
    }
  }

  // In a cave, monsters wait where they are until a hero comes close (or hurts
  // them); then they and the ones right next to them come for you.
  wakeMonsters() {
    if (!this.room.cave) return;
    const T = tiles.TILE, alive = this.alivePlayers();
    for (const e of this.enemies) {
      if (!e.asleep) continue;
      if (e.hp < e.maxHp || alive.some((p) => Math.hypot(p.x - e.x, p.y - e.y) <= WAKE_RANGE * T)) {
        e.asleep = false;
        for (const o of this.enemies) if (o.asleep && Math.hypot(o.x - e.x, o.y - e.y) <= WAKE_PACK * T) o.asleep = false;
      }
    }
  }

  canBeElite(e) { return !!e && !e.boss && !e.noReward && !e.summonedBy && !e.elite && e.maxHp > 1; }

  makeElite(e, kind) {
    if (!this.canBeElite(e) || !ELITE_KINDS.includes(kind)) return false;
    e.elite = kind;
    e.hp = e.maxHp = Math.round(e.maxHp * ELITE.hp);
    if (kind === 'swift') e.speed *= ELITE.swiftSpeed;
    return true;
  }

  partyScale() {
    if (!this.floor || !this.floor.power) return PARTY_SCALE[1];
    const n = Math.max(1, Math.min(4, this.startCount || 1));
    return PARTY_SCALE[n];
  }

  spawnCrowd() {
    if (this.room.cave) return;   // a cave already holds a whole floor's monsters
    const crowd = ((this.floor && this.floor.crowd) || 1) * this.partyScale().crowd;
    const normal = this.enemies.filter((e) => !e.boss && !e.summonedBy);
    const extra = Math.round(normal.length * (crowd - 1));
    const T = tiles.TILE;
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [0, 2], [-2, 0], [0, -2]];
    for (let i = 0; i < extra; i++) {
      const base = normal[i % normal.length];
      for (let k = 0; k < dirs.length; k++) {
        const [dx, dy] = dirs[(k + i) % dirs.length];
        const x = base.x + dx * T, y = base.y + dy * T;
        const r = data.MONSTERS[base.type].r;
        if (tiles.tileAt(this.room, x, y) !== 'f' || tiles.hits(this.room, x, y, r, { flying: base.flying })) continue;
        this.spawnEnemy(base.type, x, y);
        break;
      }
    }
  }

  spawnEnemy(type, x, y, opts = {}) {
    const m = data.MONSTERS[type];
    const power = this.power();
    const boss = m.boss ? this.bossPower() : { hp: 1, dmg: 1 };
    const party = this.partyScale();
    let hp = m.hp > 1 ? Math.round(m.hp * power.hp * boss.hp * (m.boss ? 1 : party.hp)) : m.hp;
    if (m.hpPerExtraPlayer) hp = Math.round(hp * (1 + m.hpPerExtraPlayer * (this.startCount - 1)));
    let dmg = Math.round(m.dmg * power.dmg * boss.dmg * (m.boss ? party.bossDmg : party.dmg));
    if (this.story) {
      const f = Math.min(5, this.floorIndex || 0);
      hp = Math.max(1, Math.round(hp * (m.boss ? SOLO.bossHp[f] : SOLO.hp[f]))); dmg = Math.max(1, Math.round(dmg * SOLO.dmg[f]));
    }
    const e = {
      id: this.nextId++, type, x, y, r: m.r, hp, maxHp: hp, dmg, speed: m.speed,
      flying: !!m.flying, boss: !!m.boss, state: 'idle', stateUntil: 0, targetId: null,
      noReward: !!opts.noReward, invulnerable: false, stunUntil: 0, hitAt: {}, slows: {},
      timers: {}
    };
    this.enemies.push(e);
    if (type === 'rothand') warrens.initHand(this, e);
    return e;
  }

  // opts.melee: a sword hit. Ashmaw in the sky can't be reached by those.
  damageEnemy(e, amount, byId, opts = {}) {
    if (!e || e.hp <= 0 || e.invulnerable || !this.enemies.includes(e)) return 0;
    if (e.sky && opts.melee) {
      this.event({ type: 'outofreach', enemyId: e.id, x: Math.round(e.x), y: Math.round(e.y) });
      return 0;
    }
    // Shot from far away: it gets angry and rushes the shooter.
    const shooter = this.players.get(byId);
    if (shooter && !e.boss && Math.hypot(shooter.x - e.x, shooter.y - e.y) > ANGRY_RANGE) {
      e.angryAt = byId;
      e.angryUntil = this.time + ANGRY_TIME;
    }
    const armor = e.type === 'golem' ? golem.frontFactor(this, e, byId) : wastes.armorOf(e);
    // A hero's hit can land as a critical hit (not ticks from clouds or rain). The top of the roll crits,
    // so a test rng that always returns 0 never crits.
    const crit = !!shooter && !opts.dot && this.rng() >= 1 - CRIT_CHANCE;
    const tough = e.elite === 'tough' ? ELITE.toughTaken : 1;
    const dealt = Math.max(1, Math.round(amount * armor * tough * (crit ? CRIT_MUL : 1)));
    e.hp -= dealt;
    this.addStat(this.players.get(byId), 'damage', dealt);
    const ev = { type: 'damage', enemyId: e.id, amount: dealt, x: Math.round(e.x), y: Math.round(e.y) };
    if (armor < 1) ev.armored = true;
    if (crit) ev.crit = true;
    if (shooter) ev.by = byId;
    if (e.hp <= 0) ev.final = true;
    this.event(ev);
    if (e.hp <= 0) {
      this.addStat(this.players.get(byId), 'kills', 1);
      this.killEnemy(e, { reward: true, byId });
    } else if (e.type === 'crawler') wastes.crawlerHit(this, e);
    return dealt;
  }

  killEnemy(e, { reward }) {
    const i = this.enemies.indexOf(e);
    if (i === -1) return;
    this.enemies.splice(i, 1);
    e.hp = 0;
    if (reward && !e.noReward) {
      const m = data.MONSTERS[e.type];
      for (const p of this.players.values()) {
        const [lo, hi] = m.gold;
        const roll = (lo + Math.floor(this.rng() * (hi - lo + 1))) * data.ECONOMY.goldMul;
        const gold = Math.round(roll * (1 + (data.HEROES[p.heroClass].goldBonus || 0)) * (e.elite ? ELITE.gold : 1)); // Engineer's Scrapper
        p.gold += gold;
        this.addStat(p, 'gold', gold);
        this.addXp(p, m.xp * (e.elite ? ELITE.xp : 1));
      }
      loot.roll(this, e);
      if (e.elite) loot.roll(this, e);   // a second chance at a drop
    }
    if (e.elite === 'volatile') {
      this.addZone({ kind: 'eliteBlast', x: e.x, y: e.y, r: ELITE.blastR, until: this.time + ELITE.blastWarn, dmg: Math.round(e.dmg * ELITE.blastDmg) });
    }
    this.event({ type: 'kill', enemyId: e.id, enemyType: e.type, x: Math.round(e.x), y: Math.round(e.y), noReward: !reward || !!e.noReward });
    enemies.onEnemyDeath(this, e, { reward });
    // a boss's helpers (Ashmaw's bats, the Wyrm's hands) go when it does
    for (const m of this.enemies.slice()) if (m.summonedBy === e.id) this.killEnemy(m, { reward: false });
  }

  // ---------- projectiles and zones (used by heroes and monsters) ----------

  addProjectile(obj) {
    const pr = { id: this.nextId++, ...obj };
    this.projectiles.push(pr);
    return pr;
  }

  addZone(obj) {
    const z = { id: this.nextId++, ...obj };
    this.zones.push(z);
    return z;
  }

  // Slows from different sources don't add up: the strongest one wins.
  applySlow(ent, source, amount, duration) {
    ent.slows[source] = { amount, until: this.time + duration };
  }

  slowFactor(ent) {
    let worst = 0;
    for (const s of Object.values(ent.slows)) {
      if (s.until > this.time && s.amount > worst) worst = s.amount;
    }
    return 1 - worst;
  }

  event(obj) {
    this.events.push(obj);
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  // ---------- the main loop ----------

  tick(dt) {
    dt = Math.min(dt, 0.1);
    // In the shop only the clock runs, until its time is up.
    if (dt > 0 && this.phase === 'shop' && this.players.size > 0) {
      this.time += dt;
      if (this.time >= this.shopEndsAt - 1e-9) shop.timeUp(this);
      return;
    }
    if (!(dt > 0) || this.phase !== 'playing' || this.paused || this.players.size === 0) return;
    this.time += dt;

    // A title card is up: everything waits.
    if (this.transition) {
      if (this.time < this.transition.until - 1e-9) return;
      this.transition = null;
    }
    if (this.shopAt !== null) {
      this.shopAt = null;
      this.openShopOrFinish();
      return;
    }

    for (const p of this.players.values()) heroes.updatePlayer(this, p, dt);
    heroes.updateProjectiles(this, dt);
    heroes.updateZones(this, dt);
    hazards.updateHazards(this, dt);
    forge.update(this, dt);
    this.updateBurning(dt);
    this.wakeMonsters();
    for (const e of this.enemies.slice()) {
      if (this.enemies.includes(e) && !e.asleep) enemies.updateEnemy(this, e, dt);
    }
    this.updateTeamwork(dt);
    loot.update(this);

    // Everyone down? Start the room again.
    if (this.alivePlayers().length === 0) {
      this.resetRoom();
      return;
    }

    // Room clear: open the door, or go to the shop after the last room.
    if (!this.doorOpen && this.enemies.length === 0) {
      this.doorOpen = true;
      this.event({ type: 'roomclear', roomIndex: this.roomIndex });
      this.payEveryone(this.bonusFor('roomBonus'), 'roombonus');
      if (this.roomIndex === this.layouts.length - 1) {
        this.lastResults = this.floorResults();
        this.lastResults.starGold = this.lastResults.stars * this.bonusFor('starBonus');
        this.payEveryone(this.lastResults.starGold, 'stargold');
        this.event({ type: 'floorresults', results: this.lastResults });
        if (this.transitionsOn) {
          if (this.endsAfterFloor) this.showCard('floorclear', `${this.floor.name} cleared!`, 'Heading back to Eldmere…');
          else if (this.floor.shop) this.showCard('floorclear', `Floor ${this.floorIndex + 1} cleared!`, 'Heading to the camp shop…');
          else this.showCard('floorclear', 'Victory!', 'The dungeon is cleared!');
          this.shopAt = this.transition.until;
        } else {
          this.openShopOrFinish();
        }
        return;
      }
    }

    // Walk through the open door: everyone goes to the next room.
    if (this.doorOpen && this.roomIndex < this.layouts.length - 1) {
      const atDoor = this.alivePlayers().some((p) => tiles.tileAt(this.room, p.x, p.y) === 'd');
      if (atDoor) this.nextRoom();
    }
  }

  // After a floor: its camp shop, or the end of the run if it has none.
  openShopOrFinish() {
    if (this.floor.shop && !this.endsAfterFloor) this.enterShop();
    else {
      this.phase = 'done';
      this.event({ type: 'phase', phase: 'done' });
    }
  }

  // The camp shop is open for SHOP_TIME seconds.
  enterShop() {
    this.phase = 'shop';
    this.shopEndsAt = this.time + shop.SHOP_TIME;
    this.event({ type: 'phase', phase: 'shop' });
  }

  snapshot() {
    const r = Math.round;
    return {
      t: Math.round(this.time * 1000) / 1000,
      phase: this.phase,
      paused: this.paused,
      pausedBy: this.paused && this.players.has(this.pausedBy) ? this.players.get(this.pausedBy).name : null,
      transition: this.transition ? { ...this.transition } : null,
      roomIndex: this.roomIndex,
      roomCount: this.layouts.length,
      floorIndex: this.floorIndex,
      floorName: this.floor.name,
      floorCount: this.floors.length,
      room: {
        key: `${this.floorIndex}:${this.roomIndex}`,
        rows: this.layouts[this.roomIndex].rows,
        cave: !!this.room.cave,
        dark: this.dark,
        torches: this.torches.map((t) => ({ x: t.x, y: t.y, lit: t.lit }))
      },
      allDark: this.allDark,
      doorOpen: this.doorOpen,
      broken: [...this.broken],
      cracking: [...this.cracking.keys()],
      spikes: hazards.spikeState(this.time),
      ...forge.snapshot(this),
      players: [...this.players.values()].map((p) => ({
        id: p.id, name: p.name, heroClass: p.heroClass, color: p.color,
        x: r(p.x), y: r(p.y), aim: Math.round(p.aim * 100) / 100,
        hp: p.hp, maxHp: p.maxHp, mana: r(p.mana), maxMana: p.maxMana, seq: p.lastSeq || 0,
        level: p.level, xp: p.xp, gold: p.gold, potions: p.potions, feathers: p.feathers,
        downed: p.downed, revive: Math.round((p.reviveProgress / REVIVE_TIME) * 100) / 100,
        rolling: this.time < p.invulnUntil, stunned: this.time < p.stunUntil,
        rooted: this.time < (p.rootUntil || 0), poisoned: this.time < (p.poisonedUntil || 0),
        burning: this.time < (p.burnUntil || 0),
        cd: { attack: Math.max(0, r((p.cd.attack - this.time) * 10) / 10),
          q: Math.max(0, r((p.cd.q - this.time) * 10) / 10),
          space: Math.max(0, r((p.cd.space - this.time) * 10) / 10) },
        weaponName: p.weaponName, swingAt: p.swingAt || 0,
        speed: Math.round(data.HEROES[p.heroClass].speed * (1 + p.speedMul) * this.slowFactor(p))
      })),
      enemies: this.enemies.map((e) => ({
        id: e.id, type: e.type, x: r(e.x), y: r(e.y), hp: e.hp, maxHp: e.maxHp, state: e.state,
        rebuildAt: e.rebuildAt || 0, growAt: e.growAt || 0,
        facing: e.facing === undefined ? 0 : Math.round(e.facing * 100) / 100,
        stunned: this.time < e.stunUntil, sky: !!e.sky, angry: e.angryUntil > this.time, rage: !!e.rage, elite: e.elite || undefined
      })),
      // `aim` = the way it's flying, so arrows always point forward on screen
      projectiles: this.projectiles.map((pr) => ({ id: pr.id, kind: pr.kind, x: r(pr.x), y: r(pr.y), aim: Math.round(Math.atan2(pr.vy, pr.vx) * 100) / 100 })),
      loot: loot.snapshot(this),
      zones: this.zones.map((z) => {
        const out = { id: z.id, kind: z.kind, x: r(z.x), y: r(z.y), r: z.r, until: z.until };
        if (z.aim !== undefined) out.aim = Math.round(z.aim * 100) / 100;
        if (z.spread !== undefined) out.spread = Math.round(z.spread * 100) / 100;
        if (z.width !== undefined) out.width = z.width;
        if (z.armAt !== undefined) out.armed = this.time >= z.armAt;
        if (z.ownerId) out.ownerId = z.ownerId;
        return out;
      })
    };
  }
}

module.exports = { Game, sanitizeInput, REVIVE_TIME, CRIT_CHANCE, CRIT_MUL, ELITE_KINDS, ELITE, SOLO, PARTY_SCALE };
