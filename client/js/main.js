// Switches between screens and listens to the server.
(function () {
  const SCREENS = ['menu', 'lobby', 'game', 'shop', 'end', 'town'];

  const App = {
    me: null,      // my connection id once the game starts
    screen: 'menu',
    show(id) {
      App.screen = id;
      for (const s of SCREENS) document.getElementById(s).classList.toggle('hidden', s !== id);
    }
  };
  window.App = App;

  // The Settings window (music and effects volume, mute).
  window.Settings = {
    open() { document.getElementById('settings').classList.remove('hidden'); if (window.Sound) Sound.play('click'); },
    close() { document.getElementById('settings').classList.add('hidden'); }
  };
  Sound.mountControls(document.getElementById('settings-sound'));
  document.getElementById('settings-close').addEventListener('click', () => Settings.close());
  document.getElementById('settings').addEventListener('click', (e) => { if (e.target.id === 'settings') Settings.close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.getElementById('settings').classList.contains('hidden')) Settings.close(); });
  document.getElementById('menu-settings').addEventListener('click', () => Settings.open());
  // Game settings: screen shake, fullscreen, restart Eldmere.
  const shakeBox = document.getElementById('set-shake'), fullBtn = document.getElementById('set-full'), resetBtn = document.getElementById('set-reset');
  shakeBox.checked = Prefs.get('shake');
  shakeBox.addEventListener('change', () => { Prefs.set('shake', shakeBox.checked); Sound.play('click'); toTown({ type: 'dc:prefs' }); });
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const syncFull = () => { fullBtn.textContent = fsEl() ? 'Exit fullscreen' : 'Go fullscreen'; };
  if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) fullBtn.closest('.set-row').hidden = true;
  const toggleFull = () => {
    const d = document.documentElement;
    if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else Promise.resolve((d.requestFullscreen || d.webkitRequestFullscreen).call(d))
      .then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});   // phones: stay sideways
  };
  fullBtn.addEventListener('click', toggleFull);
  window.__toggleFull = toggleFull;
  const onFull = () => { syncFull(); toTown({ type: 'dc:fullstate', on: !!fsEl() }); };
  document.addEventListener('fullscreenchange', onFull); document.addEventListener('webkitfullscreenchange', onFull); syncFull();
  let resetArmed = null;
  resetBtn.addEventListener('click', () => {
    if (!resetArmed) {   // two taps, so it can't happen by accident
      resetBtn.textContent = 'Tap again to restart'; resetBtn.classList.add('armed');
      resetArmed = setTimeout(() => { resetArmed = null; resetBtn.textContent = 'Restart'; resetBtn.classList.remove('armed'); }, 4000);
      return;
    }
    clearTimeout(resetArmed); resetArmed = null; Prefs.resetEldmere();
    resetBtn.textContent = 'Done! Eldmere starts over'; resetBtn.classList.remove('armed'); Sound.play('click');
    const frame = document.getElementById('town-frame');
    if (frame.getAttribute('src')) { frame.removeAttribute('src'); if (App.screen === 'town') { Settings.close(); Town.open(); } }
    setTimeout(() => { resetBtn.textContent = 'Restart'; }, 2500);
  });
  Menu.init();
  Lobby.init();

  // ---------- Eldmere: the town is its own page in an iframe; it talks to us with postMessage ----------
  const HERO_NAMES = { knight: 'Knight', archer: 'Archer', mage: 'Mage', warden: 'Warden', engineer: 'Engineer', cleric: 'Cleric' };
  // What you earn in the dungeon waits in localStorage until the town collects it (see js/eldmere.js).
  const R = window.EldmereRewards;
  let bankedFloor = -1, finished = false;
  const savePending = (add) => {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(R.KEY) || 'null'); } catch (e) { p = null; }
    try { localStorage.setItem(R.KEY, JSON.stringify(R.merge(p, add))); } catch (e) { /* private mode: nothing saved */ }
  };
  window.Town = {
    open() {
      const frame = document.getElementById('town-frame');
      if (!frame.getAttribute('src')) frame.setAttribute('src', 'town/');
      else if (frame.contentWindow) frame.contentWindow.postMessage({ type: 'dc:show' }, location.origin);
      App.show('town');
      setTimeout(() => { frame.focus(); if (frame.contentWindow) frame.contentWindow.focus(); }, 50);
    },
    // a floor is cleared: keep my gold, kills and XP for the town (once per floor per run)
    bank(results) {
      if (!results || results.floorIndex <= bankedFloor) return;
      const add = R.floorReward(results, App.me);
      if (!add) return;
      bankedFloor = results.floorIndex;
      savePending(add);
    },
    // the whole dungeon is cleared: a bonus on top
    finish() {
      if (finished) return;
      finished = true;
      savePending({ runs: 1, xp: R.RUN_BONUS_XP });
    }
  };
  // a new run starts from the lobby
  Net.on('lobby:state', (s) => { if (s.phase === 'lobby') { bankedFloor = -1; finished = false; } });
  // "Back to Eldmere" on the end screen reloads the page with ?to=eldmere (leaving the room), then opens the town
  if (new URLSearchParams(location.search).get('to') === 'eldmere') { history.replaceState(null, '', location.pathname); Town.open(); }
  document.getElementById('town-btn').addEventListener('click', () => Town.open());

  // A party in Eldmere is a room that has not started yet: the town tells us where you are,
  // we pass it to the server, and pass your crewmates back to the town.
  let party = null;     // the last lobby state while in a room
  let myTown = null;    // my last town position, role and look
  const TOWN_SONGS = ['eldmere', 'eldmere-night', 'boss'];   // the town picks: day, night, or a big fight
  let townSong = 'eldmere';
  const toTown = (msg) => {
    const f = document.getElementById('town-frame');
    if (f && f.getAttribute('src') && f.contentWindow) f.contentWindow.postMessage(msg, location.origin);
  };
  const partyMsg = () => (party && party.phase === 'lobby'
    ? { type: 'dc:party', code: party.code, me: Net.id, hostId: party.hostId, members: party.players.map((p) => ({ id: p.id, name: p.name, heroClass: p.heroClass, color: p.color })) }
    : { type: 'dc:party', code: null, me: Net.id, members: [] });
  const saveName = (name) => { try { localStorage.setItem('dc-name', name); } catch (e) { /* ignore */ } document.getElementById('name-input').value = name; };
  Net.on('lobby:state', (s) => { party = s; toTown(partyMsg()); });
  Net.on('disconnect', () => { party = null; toTown(partyMsg()); });
  Net.on('town:peer', (d) => toTown({ type: 'dc:peer', ...d }));
  Net.on('town:wave', (d) => toTown({ type: 'dc:wave', id: d.id }));
  Net.on('town:descend', (d) => {
    // someone in the party took the Deepwell: everyone goes to the lobby together, with their own role
    if (myTown && HERO_NAMES[myTown.role]) Lobby.setPending({ heroClass: myTown.role, color: myTown.color });
    if (App.screen === 'town' || App.screen === 'menu') App.show('lobby');
    if (d.by !== Net.id) Lobby.flash && Lobby.flash(`${d.name} took the Deepwell. Pick your hero and lock in!`);
  });

  window.addEventListener('message', async (e) => {
    if (e.origin !== location.origin || !e.data || typeof e.data.type !== 'string') return;
    const d = e.data;
    if (d.type === 'dc:menu') App.show('menu');
    if (d.type === 'dc:hello') toTown(partyMsg());
    if (d.type === 'dc:here') { myTown = d; if (party && party.phase === 'lobby') Net.townHere({ x: d.x, y: d.y, face: d.face, moving: d.moving, role: d.role, lv: d.lv, look: d.look, title: d.title }); }
    if (d.type === 'dc:wave' && party) Net.townWave();
    if (d.type === 'dc:song' && TOWN_SONGS.includes(d.name)) townSong = d.name;
    if (d.type === 'dc:settings') Settings.open();
    if (d.type === 'dc:fullscreen') window.__toggleFull();
    if (d.type === 'dc:party-create' || d.type === 'dc:party-join') {
      const name = String(d.name || '').trim().slice(0, 16);
      if (!name) return toTown({ type: 'dc:party-result', ok: false, error: 'Type your name first.' });
      saveName(name);
      const res = d.type === 'dc:party-create' ? await Net.create(name) : await Net.join(name, String(d.code || '').trim());
      toTown({ type: 'dc:party-result', ok: !!res.ok, error: res.error || '' });
    }
    if (d.type === 'dc:party-leave') Net.forgetRun(), location.href = location.pathname + '?to=eldmere';   // leaving a room = a fresh connection
    if (d.type === 'dc:dungeon' && HERO_NAMES[d.heroClass]) {
      myTown = { ...(myTown || {}), role: d.heroClass, color: d.color };
      if (party && party.phase === 'lobby') { Net.townDescend(); return; }   // the whole party goes
      // Alone: make a room just for me and start the run right away.
      if (d.solo) { goDownAlone(d); return; }
      // With friends: remember the role so the lobby picks it, then make or join a room.
      Lobby.setPending({ heroClass: d.heroClass, color: d.color });
      App.show('menu');
      Menu.showNote(`Your ${HERO_NAMES[d.heroClass]} is ready to go down the Deepwell. Create a room, or join a friend's with their code.`);
    }
  });

  // "Go down alone" at the Deepwell: a room of one, my calling picked and locked in, and the run starts.
  async function goDownAlone(d) {
    let name = ''; try { name = localStorage.getItem('dc-name') || ''; } catch (e) { /* ignore */ }
    name = (name || document.getElementById('name-input').value || 'Hero').trim().slice(0, 16) || 'Hero';
    const fail = (why) => { App.show('menu'); Menu.showNote(why + ' You can still create a room here.'); };
    const res = await Net.create(name);
    if (!res.ok) return fail(res.error || 'Could not reach the game server.');
    await Net.pick({ heroClass: d.heroClass, color: d.color });
    Net.lock(true);
    for (let i = 0; i < 12; i++) {   // the lock is a separate message: try the start until the server has it
      await new Promise((r) => setTimeout(r, 150));
      const go = await Net.start(Number.isInteger(d.floor) ? { storyFloor: d.floor, level: Number.isInteger(d.level) ? d.level : 1 } : {});
      if (go.ok) return;
    }
    App.show('lobby');
  }

  // My hero in the dungeon wears my town look (hair, outfit...). Send it once per room so the crew sees it.
  const savedLook = () => {
    try { const L = JSON.parse(localStorage.getItem('eldmere-look4')); return L && L[L.gender] ? { gender: L.gender, ...L[L.gender] } : null; } catch (e) { return null; }
  };
  let lookSentFor = '';
  Net.on('lobby:state', (state) => {
    App.looks = Object.fromEntries(state.players.filter((p) => p.look).map((p) => [p.id, p.look]));
    App.myLook = savedLook();
    const mine = state.players.find((p) => p.id === Net.id), look = App.myLook;
    if (mine && look && lookSentFor !== state.code + JSON.stringify(look)) { lookSentFor = state.code + JSON.stringify(look); Net.look(look); }
    Lobby.render(state);
    // also after Play again: the whole crew goes back to the room's lobby
    if (state.phase === 'lobby' && (App.screen === 'menu' || App.screen === 'end')) App.show('lobby');
  });

  // ---------- dropped mid-run (refresh, Wi-Fi): get the same hero back (server/hub.js holds it for a minute) ----------
  Net.on('game:start', ({ code, token }) => { if (token) Net.saveRun(code, token); try { sessionStorage.removeItem('dc-retry'); } catch (e) { /* ignore */ } });
  Net.on('game:done', () => Net.forgetRun());
  Net.on('connect', async () => {
    const run = Net.savedRun();
    if (!run || new URLSearchParams(location.search).has('to')) return;
    Menu.showError('Getting you back into your run...');
    const res = await Net.rejoin(run.code, run.token);
    if (res.ok) { Menu.showError(''); return; }
    Net.forgetRun();
    Menu.showError(res.error === 'That run is over' ? 'Your last run is over. Start a new one!' : res.error);
  });
  Net.on('disconnect', () => {
    App.show('menu');
    let tries = 0;
    try { tries = Number(sessionStorage.getItem('dc-retry')) || 0; } catch (e) { /* ignore */ }
    if (Net.savedRun() && tries < 8) {   // mid-run: reconnect by itself and rejoin
      try { sessionStorage.setItem('dc-retry', String(tries + 1)); } catch (e) { /* ignore */ }
      Menu.showError('Lost connection. Reconnecting to your run...');
      setTimeout(() => location.reload(), 1500 + tries * 1000);
      return;
    }
    Menu.showError('Lost connection to the server. Refresh the page to try again.');
  });

  // ---------- background music: pick the song for what's on screen ----------
  const FLOOR_SONGS = ['cellar', 'caverns', 'forge', 'roost', 'warrens', 'wastes'];
  let lastSnap = null;
  let lastWanted = null;
  Net.on('game:snapshot', (s) => { lastSnap = s; });
  function wantedSong() {
    if (App.screen === 'town') return townSong;
    if (App.screen === 'menu' || App.screen === 'lobby') return 'menu';
    if (App.screen === 'shop') return 'shop';
    if (App.screen === 'end') return 'victory';
    const results = document.getElementById('results');
    if (results && !results.classList.contains('hidden')) return 'victory';
    if (!lastSnap) return null;
    const boss = lastSnap.enemies.some((e) => DC.data.MONSTERS[e.type] && DC.data.MONSTERS[e.type].boss);
    if (boss || (lastSnap.transition && lastSnap.transition.kind === 'boss')) return 'boss';
    return FLOOR_SONGS[lastSnap.floorIndex] || 'cellar';
  }
  // Only switch when the wanted song changes (so the one-time Victory tune isn't restarted).
  setInterval(() => {
    const want = wantedSong();
    if (want === lastWanted) return;
    lastWanted = want;
    if (want) Music.play(want);
    else Music.stop();
  }, 400);

  if (window.GameView) GameView.init();
  if (window.Shop) Shop.init();
})();
