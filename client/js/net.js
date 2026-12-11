// Talking to the server over a WebSocket. Every function here just sends a
// message; the server decides what actually happens.
//   sent:      { e: 'room:create', d: { name }, a: 3 }   (a = reply id)
//   received:  { r: 3, d: {...} } a reply,  { e: 'lobby:state', d: {...} } an event
(function () {
  const url = window.DC_SERVER ||
    (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
  const ws = new WebSocket(url);
  const listeners = new Map();
  const waiting = new Map();
  const queue = [];       // messages sent before the connection opened
  let nextReply = 1;

  function emit(e, d, onReply) {
    const msg = { e, d };
    if (onReply) { msg.a = nextReply++; waiting.set(msg.a, onReply); }
    const text = JSON.stringify(msg);
    if (ws.readyState === WebSocket.OPEN) ws.send(text);
    else if (ws.readyState === WebSocket.CONNECTING) queue.push(text);
  }

  function fire(e, d) {
    for (const fn of (listeners.get(e) || []).slice()) fn(d);
  }

  // Send a message and wait for the server's answer.
  function ask(event, payload) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve({ ok: false, error: 'No answer from the server' }), 5000);
      emit(event, payload, (res) => {
        clearTimeout(timer);
        resolve(res || { ok: false, error: 'No answer from the server' });
      });
    });
  }

  ws.addEventListener('open', () => {
    for (const text of queue.splice(0)) ws.send(text);
  });
  ws.addEventListener('message', (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch (e) { return; }
    if (msg.r !== undefined) {
      const cb = waiting.get(msg.r);
      waiting.delete(msg.r);
      if (cb) cb(msg.d);
    } else if (msg.e === 'hello') {
      Net.id = msg.d.id;
      fire('connect', msg.d);
    } else {
      fire(msg.e, msg.d);
    }
  });
  ws.addEventListener('close', () => fire('disconnect'));

  const Net = window.Net = {
    id: null, // my connection id, set as soon as the server says hello
    create: (name) => ask('room:create', { name }),
    join: (name, code) => ask('room:join', { name, code }),
    rejoin: (code, token) => ask('room:rejoin', { code, token }),
    restore: (checkpoint) => ask('room:restore', checkpoint),
    // Durable run pass (localStorage + IndexedDB via Cache) so accidental closes or restarts still recover your hero.
    saveRun(code, token) {
      if (window.Cache) Cache.saveRun(code, token);
      else try { localStorage.setItem('dc-run', JSON.stringify({ code, token, savedAt: Date.now() })); } catch (e) { /* ignore */ }
    },
    savedRun() {
      if (window.Cache) return Cache.savedRun();
      try { const r = JSON.parse(localStorage.getItem('dc-run') || sessionStorage.getItem('dc-run') || 'null'); return r && r.code && r.token ? r : null; } catch (e) { return null; }
    },
    forgetRun() {
      if (window.Cache) Cache.forgetRun();
      else try { localStorage.removeItem('dc-run'); sessionStorage.removeItem('dc-run'); } catch (e) { /* ignore */ }
      try { sessionStorage.removeItem('dc-retry'); } catch (e) { /* ignore */ }
    },
    pick: (choice) => ask('lobby:pick', choice),
    look: (look) => ask('lobby:look', { look }),
    lock: (locked) => emit('lobby:lock', { locked }),
    start: (opts) => ask('lobby:start', opts || {}),
    again: () => ask('room:again', {}),
    lockRoom: (locked) => ask('room:lock', { locked }),
    sendInput: (input) => emit('input', input),
    buy: (itemId) => ask('shop:buy', { itemId }),
    ready: (ready) => emit('shop:ready', { ready }),
    pause: (paused) => emit('game:pause', { paused }),
    chat: (i) => emit('game:chat', { i }),
    sendChat: (text) => ask('room:chat', { text }),
    voiceJoin: (muted) => ask('voice:join', { muted: !!muted }),
    voiceLeave: () => emit('voice:leave', {}),
    voiceMute: (muted) => emit('voice:mute', { muted: !!muted }),
    voiceSignal: (to, kind, data) => emit('voice:signal', { to, kind, data }),
    // Eldmere parties (server/town.js)
    townHere: (here) => emit('town:here', here),
    townWave: () => emit('town:wave', {}),
    townDescend: () => emit('town:descend', {}),
    on: (event, fn) => {
      (listeners.get(event) || listeners.set(event, []).get(event)).push(fn);
    },
    // Pretend the server sent this (for headless checks of screens and effects).
    fireLocal: (event, data) => fire(event, data),
    // Resolves with the next message of this kind (handy for tests).
    once: (event) => new Promise((resolve) => {
      const fn = (d) => {
        listeners.set(event, listeners.get(event).filter((f) => f !== fn));
        resolve(d);
      };
      Net.on(event, fn);
    })
  };
})();
