// The hub: everything a server does with players, without caring HOW they are
// connected. The Node server (server/index.js) and the Cloudflare server
// (cloud/worker.js) both pass their connections' messages in here.
//
// Messages on the wire are JSON:
//   browser -> server   { e: 'room:create', d: { name }, a: 3 }   (a = reply id, optional)
//   server  -> browser  { r: 3, d: { ok: true, code } }          (a reply)
//   server  -> browser  { e: 'game:snapshot', d: { ... } }       (an event)
const { Lobby } = require('./lobby');
const { Game } = require('./game');
const { townHandlers } = require('./town');

const DEBUG_GOLD = { 2: 300, 3: 500, 4: 900 };

// debug: testing switches { floor: 3, room: 1, skipToShop: true }
// A player who drops mid-run (refresh, Wi-Fi) has this long to come back as the same hero.
const REJOIN_MS = 60 * 1000;
// After a server restart, restored runs wait longer so players can reopen and rejoin.
const RESTORE_HOLD_MS = 30 * 60 * 1000;
function makePass() {   // a secret only that player's browser tab knows
  const c = globalThis.crypto;
  if (c && c.getRandomValues) return Array.from(c.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

function createHub({ debug = {}, persist = null } = {}) {
  const lobby = new Lobby();
  const clients = new Map(); // player id -> send(event, data)
  const alias = new Map();   // connection id -> player id, for players who came back on a new connection
  const held = new Map();    // player id -> { code, until }: dropped mid-run, hero kept for REJOIN_MS
  const pid = (connId) => alias.get(connId) || connId;
  const markDirty = () => { if (persist) persist.schedule(exportState); };

  const sendTo = (id, e, d) => {
    const send = clients.get(id);
    if (send) send(e, d);
  };
  const broadcast = (room, e, d) => {
    for (const id of room.players.keys()) sendTo(id, e, d);
  };
  const sendLobby = (room) => broadcast(room, 'lobby:state', lobby.publicState(room));
  const sendShop = (room) => broadcast(room, 'shop:state', room.game.shopState());

  // Real-time room chat + WebRTC voice chat signaling
  const lastChatAt = new Map();
  const CHAT_MIN_MS = 250;
  const CHAT_MAX_LEN = 240;
  const voiceOf = (room) => {
    if (!room.voice) room.voice = new Map();
    return room.voice;
  };
  const sendVoicePeers = (room) => {
    if (!room) return;
    const v = voiceOf(room);
    const peers = [];
    for (const [id, st] of v) {
      const p = room.players.get(id);
      if (p) peers.push({ id, name: p.name, color: p.color, muted: !!st.muted });
    }
    broadcast(room, 'voice:peers', { peers });
  };
  const leaveVoice = (id) => {
    const room = lobby.roomOf(id);
    if (!room || !room.voice || !room.voice.has(id)) return;
    room.voice.delete(id);
    sendVoicePeers(room);
  };

  function startGame(room) {
    const players = [...room.players.values()].map(({ id, name, heroClass, color }) => ({ id, name, heroClass, color }));
    const game = new Game(players, room.story ? { story: room.story } : {});
    room.game = game;
    room.passes = new Map(players.map((p) => [p.id, makePass()]));
    if (debug.floor) {
      const floor = Math.max(1, Math.min(game.floors.length, Number(debug.floor)));
      game.startFloor(floor - 1);
      for (const pl of game.players.values()) pl.gold = DEBUG_GOLD[floor] || 300;
    }
    if (debug.room !== undefined && debug.room !== null && debug.room !== '') {
      game.roomIndex = Math.max(0, Math.min(game.layouts.length - 1, Number(debug.room)));
      game.loadRoom();
    }
    if (debug.elite) { game.forceElites = true; game.rollElites(); }   // every room monster is elite, to see them all
    if (debug.skipToShop) {
      game.enterShop();
      game.drainEvents();
      for (const pl of game.players.values()) pl.gold = 150;
    }
    room.lastTick = Date.now();
    room.phaseSent = game.phase;
    sendLobby(room);
    for (const pl of players) sendTo(pl.id, 'game:start', { you: pl.id, code: room.code, token: room.passes.get(pl.id) });
    if (game.phase === 'shop') sendShop(room);
    markDirty();
  }

  function applyPlayerProgress(p, saved) {
    if (!p || !saved) return;
    if (Number.isFinite(saved.level)) p.level = Math.max(1, Math.min(20, Math.floor(saved.level)));
    if (Number.isFinite(saved.xp)) p.xp = Math.max(0, Math.floor(saved.xp));
    if (Number.isFinite(saved.gold)) p.gold = Math.max(0, Math.floor(saved.gold));
    if (Number.isFinite(saved.maxHp) && saved.maxHp > 0) p.maxHp = Math.round(saved.maxHp);
    if (Number.isFinite(saved.hp)) p.hp = Math.max(1, Math.min(p.maxHp, Math.round(saved.hp)));
    if (Number.isFinite(saved.maxMana) && saved.maxMana >= 0) p.maxMana = Math.round(saved.maxMana);
    if (Number.isFinite(saved.mana)) p.mana = Math.max(0, Math.min(p.maxMana, Math.round(saved.mana)));
    if (Number.isFinite(saved.defense)) p.defense = Math.max(0, saved.defense);
    if (Number.isFinite(saved.speedMul)) p.speedMul = Math.max(0, saved.speedMul);
    if (typeof saved.weaponName === 'string' && saved.weaponName) p.weaponName = saved.weaponName.slice(0, 32);
    if (Number.isFinite(saved.weaponBonus)) p.weaponBonus = Math.max(0, saved.weaponBonus);
    if (Number.isFinite(saved.potions)) p.potions = Math.max(0, Math.min(20, Math.floor(saved.potions)));
    if (Number.isFinite(saved.feathers)) p.feathers = Math.max(0, Math.min(20, Math.floor(saved.feathers)));
    if (Array.isArray(saved.owned)) p.owned = saved.owned.filter((x) => typeof x === 'string').slice(0, 30);
    if (saved.ready === true) p.ready = true;
    if (saved.stats && typeof saved.stats === 'object') Object.assign(p.stats, saved.stats);
    if (saved.runStats && typeof saved.runStats === 'object') Object.assign(p.runStats, saved.runStats);
  }

  function exportState() {
    const rooms = [];
    for (const room of lobby.rooms.values()) {
      const players = [...room.players.values()].map((p) => ({
        id: p.id, name: p.name, heroClass: p.heroClass, color: p.color, locked: !!p.locked,
        ...(p.look ? { look: p.look } : {})
      }));
      let gameSnap = null;
      if (room.game && (room.game.phase === 'playing' || room.game.phase === 'shop')) {
        const g = room.game;
        gameSnap = {
          seed: g.seed,
          floorIndex: g.floorIndex,
          roomIndex: g.roomIndex,
          time: g.time,
          phase: g.phase,
          shopEndsAt: g.shopEndsAt || 0,
          players: [...g.players.values()].map((p) => ({
            id: p.id, hp: p.hp, maxHp: p.maxHp, mana: p.mana, maxMana: p.maxMana,
            level: p.level, xp: p.xp, gold: p.gold, defense: p.defense, speedMul: p.speedMul,
            weaponName: p.weaponName, weaponBonus: p.weaponBonus,
            potions: p.potions, feathers: p.feathers, owned: p.owned.slice(),
            ready: !!p.ready, stats: { ...p.stats }, runStats: { ...p.runStats }
          }))
        };
      }
      if (!gameSnap && room.phase !== 'lobby') continue;
      rooms.push({
        code: room.code,
        hostId: room.hostId,
        phase: room.phase,
        locked: !!room.locked,
        story: room.story ? { ...room.story } : null,
        players,
        passes: room.passes ? [...room.passes.entries()] : [],
        game: gameSnap
      });
    }
    return { rooms };
  }

  function importState(data, { now = Date.now() } = {}) {
    if (!data || !Array.isArray(data.rooms)) return 0;
    let restored = 0;
    for (const r of data.rooms) {
      if (!r || typeof r.code !== 'string' || !Array.isArray(r.players) || !r.players.length) continue;
      if (!r.game) continue; // only restore active in-progress runs (empty lobbies don't need stale codes)
      const room = {
        code: r.code,
        hostId: r.hostId || r.players[0].id,
        phase: 'playing',
        locked: !!r.locked,
        story: r.story ? { ...r.story } : null,
        players: new Map(),
        game: null,
        passes: new Map(Array.isArray(r.passes) ? r.passes : [])
      };
      for (const p of r.players) {
        room.players.set(p.id, { id: p.id, name: p.name, heroClass: p.heroClass, color: p.color, locked: true, ...(p.look ? { look: p.look } : {}) });
        lobby.socketRoom.set(p.id, room.code);
        if (!room.passes.has(p.id)) room.passes.set(p.id, makePass());
        held.set(p.id, { code: room.code, until: now + RESTORE_HOLD_MS });
      }
      const gPlayers = [...room.players.values()].map(({ id, name, heroClass, color }) => ({ id, name, heroClass, color }));
      const game = new Game(gPlayers, {
        seed: Number.isFinite(r.game.seed) ? r.game.seed : null,
        story: room.story || null
      });
      const targetFloor = Math.max(0, Math.min(game.floors.length - 1, r.game.floorIndex | 0));
      if (targetFloor !== game.floorIndex) game.startFloor(targetFloor);
      const targetRoom = Math.max(0, Math.min(game.layouts.length - 1, r.game.roomIndex | 0));
      if (targetRoom !== game.roomIndex) { game.roomIndex = targetRoom; game.loadRoom(); }
      game.transition = null;
      if (Number.isFinite(r.game.time)) game.time = r.game.time;
      for (const sp of r.game.players || []) applyPlayerProgress(game.players.get(sp.id), sp);
      if (r.game.phase === 'shop') {
        game.enterShop();
        game.drainEvents();
        if (Number.isFinite(r.game.shopEndsAt) && r.game.shopEndsAt > game.time) game.shopEndsAt = r.game.shopEndsAt;
      } else {
        game.paused = true;
        game.pausedBy = null;
      }
      room.game = game;
      room.lastTick = now;
      room.phaseSent = game.phase;
      room.restoredWaiting = true;
      lobby.rooms.set(room.code, room);
      restored++;
    }
    return restored;
  }

  // Eldmere parties: positions, waves and taking the Deepwell together (server/town.js)
  const town = townHandlers({ lobby, sendTo });

  // What each message does. `reply` answers the sender.
  const handlers = {
    'town:here': town['town:here'],
    'town:wave': town['town:wave'],
    'town:descend': town['town:descend'],
    'room:create': (id, p, reply) => joined(id, lobby.createRoom(id, p.name), reply),
    'room:join': (id, p, reply) => joined(id, lobby.joinRoom(id, p.name, p.code), reply),
    // Back after a refresh or a dropped connection: take your hero back with the pass from game:start.
    'room:rejoin': (id, p, reply) => {
      const room = lobby.rooms.get(String(p.code || '').trim().toUpperCase());
      const token = typeof p.token === 'string' ? p.token : '';
      const entry = room && room.passes && token ? [...room.passes].find(([, t]) => t === token) : null;
      if (!entry || !room.game || lobby.roomOf(id)) return reply({ ok: false, error: 'That run is over' });
      const me = entry[0];
      if (!held.has(me)) return reply({ ok: false, error: 'That hero is still playing' });
      held.delete(me);
      clients.set(me, clients.get(id)); clients.delete(id); alias.set(id, me);
      if (room.restoredWaiting && room.game && room.game.paused && !room.game.pausedBy) {
        room.restoredWaiting = false;
        room.game.paused = false;
      }
      reply({ ok: true, you: me, code: room.code });
      sendLobby(room);
      sendTo(me, 'game:start', { you: me, code: room.code, token });
      if (room.game.phase === 'shop') sendShop(room);
      if (room.game.phase === 'done') sendTo(me, 'game:done', room.game.shopState());
    },
    // Fallback client-side recovery: if the server cache was wiped, recreate the run from the client's cached checkpoint.
    'room:restore': (id, p, reply) => {
      if (lobby.roomOf(id)) return reply({ ok: false, error: 'Already in a room' });
      const res = lobby.createRoom(id, p.name || 'Hero');
      if (!res.ok) return reply(res);
      lobby.pick(id, { heroClass: p.heroClass, color: p.color });
      if (p.look) lobby.setLook(id, p.look);
      lobby.setLocked(id, true);
      const startOpts = p.story && Number.isInteger(p.story.floor)
        ? { storyFloor: p.story.floor, level: p.level || 1 }
        : {};
      const started = lobby.start(id, startOpts);
      if (!started.ok) { lobby.leave(id); return reply(started); }
      const room = lobby.roomOf(id);
      const players = [...room.players.values()].map(({ id: pid2, name, heroClass, color }) => ({ id: pid2, name, heroClass, color }));
      const game = new Game(players, {
        seed: Number.isFinite(p.seed) ? p.seed : null,
        story: room.story || null
      });
      const targetFloor = Math.max(0, Math.min(game.floors.length - 1, Number.isInteger(p.floorIndex) ? p.floorIndex : 0));
      if (!room.story && targetFloor !== game.floorIndex) game.startFloor(targetFloor);
      const targetRoom = Math.max(0, Math.min(game.layouts.length - 1, Number.isInteger(p.roomIndex) ? p.roomIndex : 0));
      if (targetRoom !== game.roomIndex) { game.roomIndex = targetRoom; game.loadRoom(); }
      game.transition = null;
      applyPlayerProgress(game.players.get(id), p);
      if (p.phase === 'shop' && !room.story) { game.enterShop(); game.drainEvents(); }
      room.game = game;
      room.passes = new Map([[id, makePass()]]);
      room.lastTick = Date.now();
      room.phaseSent = game.phase;
      reply({ ok: true, you: id, code: room.code, token: room.passes.get(id) });
      sendLobby(room);
      sendTo(id, 'game:start', { you: id, code: room.code, token: room.passes.get(id) });
      if (game.phase === 'shop') sendShop(room);
      markDirty();
    },
    'lobby:look': (id, p, reply) => {
      const res = lobby.setLook(id, p && p.look);
      reply(res);
      if (res.ok) sendLobby(lobby.roomOf(id));
    },
    'lobby:pick': (id, p, reply) => {
      reply(lobby.pick(id, { heroClass: p.heroClass, color: p.color }));
      const room = lobby.roomOf(id);
      if (room) sendLobby(room);
    },
    'lobby:lock': (id, p) => {
      lobby.setLocked(id, p.locked === true);
      const room = lobby.roomOf(id);
      if (room) sendLobby(room);
    },
    'lobby:start': (id, p, reply) => {
      const res = lobby.start(id, p && Number.isInteger(p.storyFloor) ? { storyFloor: p.storyFloor, level: p.level } : {});
      reply(res);
      if (res.ok) startGame(lobby.roomOf(id));
    },
    input: (id, p) => {
      const room = lobby.roomOf(id);
      if (room && room.game) room.game.setInput(id, p);
    },
    'game:chat': (id, p) => {
      const room = lobby.roomOf(id);
      if (room && room.game && p) room.game.chat(id, p.i);
    },
    'room:chat': (id, p, reply) => {
      const room = lobby.roomOf(id);
      if (!room) return reply({ ok: false, error: 'Not in a room' });
      const player = room.players.get(id);
      if (!player) return reply({ ok: false, error: 'Not in a room' });
      const now = Date.now();
      if (now - (lastChatAt.get(id) || 0) < CHAT_MIN_MS) return reply({ ok: false, error: 'Too fast' });
      const raw = typeof p.text === 'string' ? p.text : '';
      const text = raw.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, CHAT_MAX_LEN);
      if (!text) return reply({ ok: false, error: 'Empty message' });
      lastChatAt.set(id, now);
      const msg = { id, name: player.name, color: player.color, text, ts: now };
      broadcast(room, 'room:chat', msg);
      reply({ ok: true });
    },
    'voice:join': (id, p, reply) => {
      const room = lobby.roomOf(id);
      if (!room || !room.players.has(id)) return reply({ ok: false, error: 'Not in a room' });
      const v = voiceOf(room);
      const existing = [...v.keys()].filter((pid2) => pid2 !== id);
      v.set(id, { muted: !!p.muted });
      sendVoicePeers(room);
      reply({ ok: true, peers: existing });
    },
    'voice:leave': (id) => {
      leaveVoice(id);
    },
    'voice:mute': (id, p) => {
      const room = lobby.roomOf(id);
      if (!room || !room.voice || !room.voice.has(id)) return;
      room.voice.get(id).muted = !!p.muted;
      sendVoicePeers(room);
    },
    'voice:signal': (id, p) => {
      const room = lobby.roomOf(id);
      if (!room || !room.voice || !room.voice.has(id)) return;
      const to = typeof p.to === 'string' ? p.to : '';
      if (!to || to === id || !room.voice.has(to)) return;
      const kind = p.kind;
      if (kind !== 'offer' && kind !== 'answer' && kind !== 'ice') return;
      sendTo(to, 'voice:signal', { from: id, kind, data: p.data });
    },
    'game:pause': (id, p) => {
      const room = lobby.roomOf(id);
      if (room && room.game) room.game.setPaused(id, p.paused === true);
    },
    'room:lock': (id, p, reply) => {
      const res = lobby.setRoomLocked(id, p && p.locked);
      reply(res);
      if (res.ok) sendLobby(lobby.roomOf(id));
    },
    'room:again': (id, p, reply) => {
      const res = lobby.again(id);
      reply(res);
      if (res.ok) sendLobby(lobby.roomOf(id));
    },
    'shop:buy': (id, p, reply) => {
      const room = lobby.roomOf(id);
      if (!room || !room.game) return reply({ ok: false, error: 'Not in a game' });
      reply(room.game.buy(id, p.itemId));
      sendShop(room);
      markDirty();
    },
    'shop:ready': (id, p) => {
      const room = lobby.roomOf(id);
      if (!room || !room.game) return;
      room.game.setShopReady(id, p.ready === true);
      sendShop(room);
      markDirty();
    }
  };

  function joined(id, res, reply) {
    reply(res);
    if (res.ok) {
      const room = lobby.roomOf(id);
      sendLobby(room);
      if (room && room.voice && room.voice.size) sendVoicePeers(room);
    }
  }

  const api = {
    connect(id, send) {
      clients.set(id, send);
    },

    // One message from a connected browser. Bad input never throws.
    message(connId, event, payload, reply = () => {}) {
      const id = pid(connId);
      if (!clients.has(id)) return;
      const handler = Object.prototype.hasOwnProperty.call(handlers, event) ? handlers[event] : null;
      if (!handler) return;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) payload = {};
      try {
        handler(id, payload, reply);
      } catch (err) {
        console.error('Error handling', event, err);
        reply({ ok: false, error: 'Server error' });
      }
    },

    // One raw text frame: parse it and answer replies with `sendFrame(text)`.
    handleFrame(id, text, sendFrame) {
      let msg;
      try { msg = JSON.parse(text); } catch (e) { return; }
      if (!msg || typeof msg !== 'object' || Array.isArray(msg) || typeof msg.e !== 'string') return;
      const hasReply = Number.isInteger(msg.a);
      this.message(id, msg.e, msg.d, (d) => {
        if (hasReply) sendFrame(JSON.stringify({ r: msg.a, d }));
      });
    },

    disconnect(connId) {
      const id = pid(connId);
      alias.delete(connId);
      clients.delete(id);
      town.forget(id);
      leaveVoice(id);
      const room = lobby.roomOf(id);
      if (room && room.game && (room.game.phase === 'playing' || room.game.phase === 'shop')) {
        // mid-run: keep the hero standing still for a while, in case they come back
        held.set(id, { code: room.code, until: Date.now() + REJOIN_MS });
        room.game.setInput(id, {});
        if (room.game.pausedBy === id) room.game.setPaused(id, false);
        return;
      }
      leaveRoom(id);
    },
  };

  // Gone for good: out of the room and out of the run.
  function leaveRoom(id) {
    held.delete(id);
    lastChatAt.delete(id);
    leaveVoice(id);
    const room = lobby.leave(id);
    if (!room) return;
    if (room.game) {
      room.game.removePlayer(id);
      if (room.game.phase === 'shop') sendShop(room);
    }
    sendLobby(room);
    markDirty();
  }

  if (persist) {
    const saved = persist.load();
    if (saved) importState(saved);
  }

  return Object.assign(api, {
    // Move every running game forward and tell its players.
    tick(now) {
      for (const [id, h] of held) if (now > h.until) leaveRoom(id);   // never came back
      for (const room of lobby.rooms.values()) {
        const game = room.game;
        if (!game) continue;
        const dt = (now - room.lastTick) / 1000;
        room.lastTick = now;
        if (game.phase === 'playing') {
          game.tick(dt);
          broadcast(room, 'game:snapshot', game.snapshot());
        } else if (game.phase === 'shop') {
          // The shop clock: resend the shop once a second so everyone's timer agrees.
          game.tick(dt);
          const second = Math.ceil(game.shopEndsAt - game.time);
          if (game.phase === 'shop' && second !== room.shopSecond) {
            room.shopSecond = second;
            sendShop(room);
          }
        }
        const events = game.drainEvents();
        if (events.length) {
          broadcast(room, 'game:events', events);
          if (events.some((ev) => ev.type === 'nextroom' || ev.type === 'roomclear' || ev.type === 'levelup')) markDirty();
        }
        if (game.phase !== room.phaseSent) {
          room.phaseSent = game.phase;
          if (game.phase === 'shop') sendShop(room);
          if (game.phase === 'done') broadcast(room, 'game:done', game.shopState());
          markDirty();
        }
      }
    },

    exportState,
    importState,
    flushPersist() { if (persist) persist.flush(exportState); },

    _roomOf: (id) => lobby.roomOf(id), // for tests

    hasGames() {
      for (const room of lobby.rooms.values()) if (room.game) return true;
      return false;
    },

    size() {
      return clients.size;
    }
  });
}

module.exports = { createHub, REJOIN_MS };
