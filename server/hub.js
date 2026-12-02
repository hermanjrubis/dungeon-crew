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
function makePass() {   // a secret only that player's browser tab knows
  const c = globalThis.crypto;
  if (c && c.getRandomValues) return Array.from(c.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

function createHub({ debug = {} } = {}) {
  const lobby = new Lobby();
  const clients = new Map(); // player id -> send(event, data)
  const alias = new Map();   // connection id -> player id, for players who came back on a new connection
  const held = new Map();    // player id -> { code, until }: dropped mid-run, hero kept for REJOIN_MS
  const pid = (connId) => alias.get(connId) || connId;

  const sendTo = (id, e, d) => {
    const send = clients.get(id);
    if (send) send(e, d);
  };
  const broadcast = (room, e, d) => {
    for (const id of room.players.keys()) sendTo(id, e, d);
  };
  const sendLobby = (room) => broadcast(room, 'lobby:state', lobby.publicState(room));
  const sendShop = (room) => broadcast(room, 'shop:state', room.game.shopState());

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
      reply({ ok: true, you: me, code: room.code });
      sendLobby(room);
      sendTo(me, 'game:start', { you: me, code: room.code, token });
      if (room.game.phase === 'shop') sendShop(room);
      if (room.game.phase === 'done') sendTo(me, 'game:done', room.game.shopState());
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
    },
    'shop:ready': (id, p) => {
      const room = lobby.roomOf(id);
      if (!room || !room.game) return;
      room.game.setShopReady(id, p.ready === true);
      sendShop(room);
    }
  };

  function joined(id, res, reply) {
    reply(res);
    if (res.ok) sendLobby(lobby.roomOf(id));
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
    const room = lobby.leave(id);
    if (!room) return;
    if (room.game) {
      room.game.removePlayer(id);
      if (room.game.phase === 'shop') sendShop(room);
    }
    sendLobby(room);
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
        if (events.length) broadcast(room, 'game:events', events);
        if (game.phase !== room.phaseSent) {
          room.phaseSent = game.phase;
          if (game.phase === 'shop') sendShop(room);
          if (game.phase === 'done') broadcast(room, 'game:done', game.shopState());
        }
      }
    },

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
