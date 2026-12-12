// Real-time Crew Chat + WebRTC Voice Chat for Multiplayer / Play with friends.
// Works seamlessly across Lobby, Dungeon, Camp Shop, and End screen while in a room.
(function () {
  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];
  const COLORS = () => (window.DC && DC.data && DC.data.COLORS) || {
    orange: '#F2A541', blue: '#6C9BF2', teal: '#5EC8B8', pink: '#E58FB8'
  };

  let inRoom = false;
  let roomCode = null;
  let gameReady = false;
  let chatOpen = false;
  let unread = 0;
  let feedFadeTimer = null;

  // Voice state
  let inVoice = false;
  let muted = false;
  let localStream = null;
  let audioCtx = null;
  let voicePeers = []; // [{ id, name, color, muted }]
  const pcs = new Map();       // peerId -> RTCPeerConnection
  const iceQueue = new Map();  // peerId -> RTCIceCandidateInit[]
  const remoteEls = new Map(); // peerId -> HTMLAudioElement
  const analysers = new Map(); // id -> { analyser, data }
  let speakRaf = 0;

  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function timeStr(ts) {
    const d = new Date(ts || Date.now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function updateVisibility() {
    const dock = $('comms-dock');
    const vdock = $('comms-voice-dock');
    const lobbySlot = $('lobby-chat-slot');
    const screen = window.App ? App.screen : 'menu';
    const hide = !inRoom || screen === 'menu' || screen === 'town' || (screen === 'game' && !gameReady);
    const inLobby = !hide && screen === 'lobby' && !!lobbySlot;
    if (lobbySlot) lobbySlot.classList.toggle('hidden', !inLobby);
    if (dock) {
      dock.classList.toggle('hidden', hide);
      dock.classList.toggle('in-lobby', inLobby);
      dock.classList.toggle('in-game', screen === 'game');
      dock.classList.toggle('in-shop', screen === 'shop');
      dock.classList.toggle('in-end', screen === 'end');
      if (inLobby) {
        if (dock.parentElement !== lobbySlot) lobbySlot.append(dock);
        // In lobby, keep the docked chat box open & ready to read/type with zero overlap.
        const panel = $('comms-panel'), feed = $('comms-feed'), toggle = $('comms-chat-btn');
        if (panel) panel.classList.remove('hidden');
        if (feed) feed.classList.add('hidden');
        if (toggle) toggle.classList.add('hidden');
        unread = 0;
        renderBadge();
        const log = $('comms-log');
        if (log) log.scrollTop = log.scrollHeight;
      } else {
        if (dock.parentElement !== document.body) document.body.append(dock);
        // Restore collapsed/open state outside lobby
        const panel = $('comms-panel'), feed = $('comms-feed'), toggle = $('comms-chat-btn');
        if (panel) panel.classList.toggle('hidden', !chatOpen);
        if (feed) feed.classList.toggle('hidden', chatOpen);
        if (toggle) toggle.classList.toggle('hidden', chatOpen);
      }
    }
    if (vdock) {
      vdock.classList.toggle('hidden', hide);
      vdock.classList.toggle('in-game', screen === 'game');
      vdock.classList.toggle('in-lobby', screen === 'lobby');
      vdock.classList.toggle('in-shop', screen === 'shop');
      vdock.classList.toggle('in-end', screen === 'end');
    }
    if (window.__syncTopSlots) window.__syncTopSlots();
  }

  function setChatOpen(open) {
    const dock = $('comms-dock');
    const inLobby = !!(dock && dock.classList.contains('in-lobby'));
    if (inLobby) {
      chatOpen = true;
      unread = 0;
      renderBadge();
      const inp = $('comms-input');
      if (open && inp) setTimeout(() => inp.focus(), 10);
      return;
    }
    chatOpen = !!open;
    const panel = $('comms-panel');
    const feed = $('comms-feed');
    const toggle = $('comms-chat-btn');
    if (panel) panel.classList.toggle('hidden', !chatOpen);
    if (feed) feed.classList.toggle('hidden', chatOpen);
    if (toggle) {
      toggle.classList.toggle('hidden', chatOpen);
      toggle.setAttribute('aria-expanded', String(chatOpen));
    }
    if (chatOpen) {
      unread = 0;
      renderBadge();
      const log = $('comms-log');
      if (log) log.scrollTop = log.scrollHeight;
      const inp = $('comms-input');
      if (inp) setTimeout(() => inp.focus(), 10);
    }
  }

  function renderBadge() {
    const b = $('comms-unread');
    if (!b) return;
    b.textContent = unread > 9 ? '9+' : String(unread);
    b.classList.toggle('hidden', unread <= 0);
  }

  function appendToFeed({ name, color, text, system }) {
    const feed = $('comms-feed');
    if (!feed) return;
    const line = document.createElement('div');
    line.className = 'comms-fline' + (system ? ' system' : '');
    if (system) {
      line.textContent = text;
    } else {
      const hex = COLORS()[color] || '#F2B33D';
      line.innerHTML = `<b style="color:${hex}">${esc(name)}:</b> <span>${esc(text)}</span>`;
    }
    feed.append(line);
    while (feed.children.length > 4) feed.firstChild.remove();
    feed.classList.remove('faded');
    clearTimeout(feedFadeTimer);
    feedFadeTimer = setTimeout(() => feed.classList.add('faded'), 10000);
  }

  function appendMessage(msg) {
    const { name, color, text, ts, system } = msg;
    const log = $('comms-log');
    if (!log) return;
    const row = document.createElement('div');
    row.className = 'comms-msg' + (system ? ' system' : '');
    if (system) {
      row.textContent = text;
    } else {
      const hex = COLORS()[color] || '#F2B33D';
      row.innerHTML = `<span class="comms-time">${timeStr(ts)}</span> <b style="color:${hex}">${esc(name)}</b>: <span>${esc(text)}</span>`;
    }
    log.append(row);
    while (log.children.length > 80) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    appendToFeed(msg);
  }

  // ---------- WebRTC Voice ----------

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function attachAnalyser(id, stream) {
    try {
      const ac = ensureAudioCtx();
      if (!ac) return;
      const src = ac.createMediaStreamSource(stream);
      const analyser = ac.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      analysers.set(id, { analyser, data: new Uint8Array(analyser.frequencyBinCount) });
      if (!speakRaf) speakRaf = requestAnimationFrame(tickSpeaking);
    } catch (e) { /* ignore */ }
  }

  function tickSpeaking() {
    if (!analysers.size) { speakRaf = 0; return; }
    for (const [id, item] of analysers) {
      item.analyser.getByteFrequencyData(item.data);
      let sum = 0;
      for (let i = 0; i < item.data.length; i++) sum += item.data[i];
      const avg = sum / item.data.length;
      const isMe = id === Net.id;
      const speaking = (!isMe || !muted) && avg > 14;
      const chip = document.querySelector(`.comms-vpeer[data-vid="${CSS.escape(id)}"]`);
      if (chip) chip.classList.toggle('speaking', speaking);
    }
    speakRaf = requestAnimationFrame(tickSpeaking);
  }

  function closePeer(peerId) {
    const pc = pcs.get(peerId);
    if (pc) {
      try { pc.close(); } catch (e) { /* ignore */ }
      pcs.delete(peerId);
    }
    iceQueue.delete(peerId);
    const el = remoteEls.get(peerId);
    if (el) { el.srcObject = null; el.remove(); remoteEls.delete(peerId); }
    analysers.delete(peerId);
  }

  function createPeer(peerId) {
    closePeer(peerId);
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    pcs.set(peerId, pc);
    if (localStream) {
      for (const track of localStream.getAudioTracks()) pc.addTrack(track, localStream);
    }
    pc.onicecandidate = (ev) => {
      if (ev.candidate) Net.voiceSignal(peerId, 'ice', ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate);
    };
    pc.ontrack = (ev) => {
      const stream = ev.streams && ev.streams[0] ? ev.streams[0] : new MediaStream([ev.track]);
      let el = remoteEls.get(peerId);
      if (!el) {
        el = document.createElement('audio');
        el.autoplay = true;
        el.playsInline = true;
        el.hidden = true;
        document.body.append(el);
        remoteEls.set(peerId, el);
      }
      el.srcObject = stream;
      el.play().catch(() => {});
      attachAnalyser(peerId, stream);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') closePeer(peerId);
    };
    return pc;
  }

  async function flushIce(peerId, pc) {
    const q = iceQueue.get(peerId);
    if (!q || !q.length) return;
    iceQueue.delete(peerId);
    for (const cand of q) {
      try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch (e) { /* ignore */ }
    }
  }

  async function callPeer(peerId) {
    const pc = createPeer(peerId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    Net.voiceSignal(peerId, 'offer', pc.localDescription);
  }

  async function onSignal({ from, kind, data }) {
    if (!inVoice || !from || from === Net.id) return;
    try {
      if (kind === 'offer') {
        const pc = createPeer(from);
        await pc.setRemoteDescription(new RTCSessionDescription(data));
        await flushIce(from, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        Net.voiceSignal(from, 'answer', pc.localDescription);
      } else if (kind === 'answer') {
        const pc = pcs.get(from);
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(data));
        await flushIce(from, pc);
      } else if (kind === 'ice') {
        const pc = pcs.get(from);
        if (pc && pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(data));
        } else {
          if (!iceQueue.has(from)) iceQueue.set(from, []);
          iceQueue.get(from).push(data);
        }
      }
    } catch (e) { /* ignore transient WebRTC race */ }
  }

  async function joinVoice() {
    if (inVoice) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      appendMessage({ system: true, text: 'Voice chat needs a browser with microphone access (localhost or HTTPS).' });
      setChatOpen(true);
      return;
    }
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false
      });
    } catch (err) {
      appendMessage({ system: true, text: 'Microphone permission denied. Allow mic access in your browser to use voice chat.' });
      setChatOpen(true);
      return;
    }
    inVoice = true;
    muted = false;
    attachAnalyser(Net.id, localStream);
    const res = await Net.voiceJoin(false);
    if (!res.ok) {
      leaveVoice(true);
      appendMessage({ system: true, text: res.error || 'Could not join voice chat.' });
      return;
    }
    renderVoiceUI();
    for (const peerId of res.peers || []) {
      callPeer(peerId).catch(() => {});
    }
  }

  function leaveVoice(silent) {
    const wasIn = inVoice;
    inVoice = false;
    muted = false;
    for (const peerId of [...pcs.keys()]) closePeer(peerId);
    analysers.clear();
    if (speakRaf) { cancelAnimationFrame(speakRaf); speakRaf = 0; }
    if (localStream) {
      for (const t of localStream.getTracks()) t.stop();
      localStream = null;
    }
    if (wasIn && !silent) Net.voiceLeave();
    renderVoiceUI();
  }

  function toggleMute() {
    if (!inVoice || !localStream) return;
    muted = !muted;
    for (const t of localStream.getAudioTracks()) t.enabled = !muted;
    Net.voiceMute(muted);
    renderVoiceUI();
  }

  function renderVoiceUI() {
    const micBtn = $('comms-voice-btn');
    const leaveBtn = $('comms-vleave-btn');
    const countEl = $('comms-vcount');
    const list = $('comms-vpeers');
    if (micBtn) {
      micBtn.classList.toggle('active', inVoice && !muted);
      micBtn.classList.toggle('muted-on', inVoice && muted);
      const label = !inVoice ? 'Join voice chat' : muted ? 'Unmute mic (M)' : 'Mute mic (M)';
      micBtn.setAttribute('aria-label', label);
      micBtn.title = label;
      const onIco = micBtn.querySelector('.mic-on-ico');
      const offIco = micBtn.querySelector('.mic-off-ico');
      if (onIco) onIco.classList.toggle('hidden', inVoice && muted);
      if (offIco) offIco.classList.toggle('hidden', !(inVoice && muted));
    }
    if (countEl) {
      countEl.textContent = String(voicePeers.length);
      countEl.classList.toggle('hidden', voicePeers.length <= 0);
    }
    const drop = $('comms-vdrop');
    if (leaveBtn) leaveBtn.classList.toggle('hidden', !inVoice);
    if (drop) drop.classList.toggle('hidden', !inVoice && !voicePeers.length);
    if (list) {
      list.classList.toggle('hidden', !voicePeers.length);
      list.replaceChildren(...voicePeers.map((p) => {
        const chip = document.createElement('span');
        chip.className = 'comms-vpeer' + (p.muted ? ' muted-peer' : '');
        chip.dataset.vid = p.id;
        const dot = document.createElement('i');
        dot.className = 'comms-vdot';
        dot.style.background = COLORS()[p.color] || '#5EC8B8';
        const nm = document.createElement('span');
        nm.textContent = p.name + (p.id === Net.id ? ' (you)' : '') + (p.muted ? ' · muted' : '');
        chip.append(dot, nm);
        return chip;
      }));
    }
  }

  function init() {
    const chatBtn = $('comms-chat-btn');
    const closeBtn = $('comms-close');
    const form = $('comms-form');
    const inp = $('comms-input');
    const voiceBtn = $('comms-voice-btn');
    const vleaveBtn = $('comms-vleave-btn');

    if (chatBtn) chatBtn.addEventListener('click', () => setChatOpen(!chatOpen));
    if (closeBtn) closeBtn.addEventListener('click', () => setChatOpen(false));
    if (voiceBtn) voiceBtn.addEventListener('click', () => (inVoice ? toggleMute() : joinVoice()));
    if (vleaveBtn) vleaveBtn.addEventListener('click', () => leaveVoice());

    if (inp) {
      for (const ev of ['keydown', 'keyup', 'keypress']) {
        inp.addEventListener(ev, (e) => {
          e.stopPropagation();
          if (ev === 'keydown' && e.key === 'Escape') { inp.blur(); setChatOpen(false); }
        });
      }
    }

    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!inp) return;
        const text = inp.value.trim();
        const inLobby = $('comms-dock') && $('comms-dock').classList.contains('in-lobby');
        if (!text) { inp.blur(); if (!inLobby) setChatOpen(false); return; }
        inp.value = '';
        await Net.sendChat(text);
        if (!inLobby) { inp.blur(); setChatOpen(false); }
      });
    }

    // Hotkeys: T opens/focuses chat box; M toggles mic mute when in voice (only when not typing or in a modal).
    window.addEventListener('keydown', (e) => {
      if (!inRoom || (window.App && (App.screen === 'menu' || App.screen === 'town'))) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      const avModal = $('avatar-modal'), setModal = $('settings');
      if ((avModal && !avModal.classList.contains('hidden')) || (setModal && !setModal.classList.contains('hidden'))) return;
      const k = e.key.toLowerCase();
      if ((k === 't' || (e.key === 'Enter' && e.target === document.body)) && !e.repeat) {
        e.preventDefault();
        setChatOpen(true);
      } else if (k === 'm' && inVoice && !e.repeat) {
        e.preventDefault();
        toggleMute();
      }
    });

    Net.on('game:start', () => {
      gameReady = false;
      updateVisibility();
    });

    Net.on('game:snapshot', (snap) => {
      const readyNow = !!(snap && !snap.transition);
      if (readyNow !== gameReady) {
        gameReady = readyNow;
        updateVisibility();
      }
    });

    Net.on('lobby:state', (s) => {
      const code = s && s.code;
      const changed = code !== roomCode;
      inRoom = !!code;
      roomCode = code || null;
      if (s && s.phase === 'lobby') gameReady = false;
      if (changed && inRoom) {
        const log = $('comms-log');
        const feed = $('comms-feed');
        if (log) log.innerHTML = '';
        if (feed) feed.innerHTML = '';
        appendMessage({ system: true, text: `Room ${code} · Press T to chat or tap the mic icon for voice.` });
      }
      updateVisibility();
    });

    Net.on('room:chat', (msg) => {
      appendMessage(msg);
      const inLobby = $('comms-dock') && $('comms-dock').classList.contains('in-lobby');
      if (!chatOpen && !inLobby && msg.id !== Net.id) {
        unread++;
        renderBadge();
      }
    });

    Net.on('voice:peers', ({ peers }) => {
      voicePeers = peers || [];
      const activeIds = new Set(voicePeers.map((p) => p.id));
      for (const peerId of [...pcs.keys()]) {
        if (!activeIds.has(peerId)) closePeer(peerId);
      }
      renderVoiceUI();
    });

    Net.on('voice:signal', onSignal);

    Net.on('disconnect', () => {
      inRoom = false;
      roomCode = null;
      voicePeers = [];
      leaveVoice(true);
      setChatOpen(false);
      updateVisibility();
    });
  }

  window.Comms = { init, updateVisibility, setChatOpen, joinVoice, leaveVoice, toggleMute };
})();
