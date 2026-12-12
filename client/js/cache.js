// Durable client-side data cache (localStorage + IndexedDB mirror).
// Ensures game progress, custom avatar, Story Mode position, and active dungeon runs
// survive page refreshes, accidental tab/browser closes, crashes, and server restarts.
(function () {
  const DB_NAME = 'dungeon-crew-cache';
  const STORE = 'kv';
  const RUN_KEY = 'dc-run';
  const CP_KEY = 'dc-run-cache';
  const SCREEN_KEY = 'dc-last-screen';
  const MAX_RUN_AGE_MS = 24 * 60 * 60 * 1000;
  const MAX_STORY_AGE_MS = 30 * 24 * 60 * 60 * 1000;
  const MIRROR_KEYS = [
    RUN_KEY, CP_KEY, SCREEN_KEY, 'dc-name',
    'eldmere-gold', 'eldmere-prog', 'eldmere-quest2', 'eldmere-story',
    'eldmere-role', 'eldmere-look4', 'eldmere-look-made', 'eldmere-chests',
    'eldmere-state', 'eldmere-pending', 'eldmere-tips2', 'eldmere-grotto', 'eldmere-intro-seen'
  ];

  let dbPromise = null;
  function openDb() {
    if (dbPromise) return dbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
    return dbPromise;
  }

  async function idbPut(key, val) {
    const db = await openDb();
    if (!db) return;
    try {
      const tx = db.transaction(STORE, 'readwrite');
      if (val === null || val === undefined) tx.objectStore(STORE).delete(key);
      else tx.objectStore(STORE).put(val, key);
    } catch (e) { /* ignore */ }
  }

  async function idbGetAll() {
    const db = await openDb();
    if (!db) return {};
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readonly');
        const store = tx.objectStore(STORE);
        const out = {};
        const req = store.openCursor();
        req.onsuccess = (ev) => {
          const cur = ev.target.result;
          if (cur) { out[cur.key] = cur.value; cur.continue(); }
          else resolve(out);
        };
        req.onerror = () => resolve({});
      } catch (e) { resolve({}); }
    });
  }

  function lsGet(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function lsSet(k, v) {
    try {
      if (v === null || v === undefined) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch (e) { /* ignore */ }
    idbPut(k, v);
  }

  // Mirror all known keys from localStorage -> IndexedDB.
  function syncAll() {
    for (const k of MIRROR_KEYS) {
      const v = lsGet(k);
      if (v !== null) idbPut(k, v);
    }
  }

  // Hydrate missing localStorage entries from IndexedDB backup.
  async function hydrate() {
    const backup = await idbGetAll();
    let restored = 0;
    for (const [k, v] of Object.entries(backup)) {
      if (typeof v === 'string' && lsGet(k) === null) {
        try { localStorage.setItem(k, v); restored++; } catch (e) { /* ignore */ }
      }
    }
    syncAll();
    return restored;
  }

  function saveRun(code, token) {
    const payload = JSON.stringify({ code, token, savedAt: Date.now() });
    lsSet(RUN_KEY, payload);
    try { sessionStorage.setItem(RUN_KEY, payload); } catch (e) { /* ignore */ }
  }

  function savedRun() {
    let raw = lsGet(RUN_KEY);
    if (!raw) { try { raw = sessionStorage.getItem(RUN_KEY); } catch (e) { raw = null; } }
    if (!raw) return null;
    try {
      const r = JSON.parse(raw);
      if (!r || !r.code || !r.token) return null;
      if (r.savedAt && Date.now() - r.savedAt > MAX_RUN_AGE_MS) { forgetRun(); return null; }
      return r;
    } catch (e) { return null; }
  }

  function forgetRun() {
    lsSet(RUN_KEY, null);
    lsSet(CP_KEY, null);
    try { sessionStorage.removeItem(RUN_KEY); } catch (e) { /* ignore */ }
  }

  function saveCheckpoint(cp) {
    if (!cp || typeof cp !== 'object') return;
    lsSet(CP_KEY, JSON.stringify({ ...cp, savedAt: Date.now() }));
  }

  function forgetActiveRunOnly() {
    lsSet(RUN_KEY, null);
    try { sessionStorage.removeItem(RUN_KEY); } catch (e) { /* ignore */ }
  }

  function savedCheckpoint() {
    const raw = lsGet(CP_KEY);
    if (!raw) return null;
    try {
      const cp = JSON.parse(raw);
      const maxAge = cp && cp.story ? MAX_STORY_AGE_MS : MAX_RUN_AGE_MS;
      if (!cp || (cp.savedAt && Date.now() - cp.savedAt > maxAge)) return null;
      return cp;
    } catch (e) { return null; }
  }

  function storySummary() {
    const parse = (k) => { try { const v = lsGet(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
    const cp = savedCheckpoint();
    const prog = parse('eldmere-prog');
    const q = parse('eldmere-quest2');
    const story = parse('eldmere-story');
    const role = parse('eldmere-role');
    const state = parse('eldmere-state');
    const hasTown = !!(state || role || (q && q.i > 0) || (prog && (prog.lv > 1 || prog.xp > 0)) || (story && story.shards > 0));
    const hasStoryRun = !!(cp && cp.story);
    if (!hasTown && !hasStoryRun) return null;
    const ROLE_LABEL = { knight: 'Knight', archer: 'Archer', mage: 'Mage', warden: 'Warden', engineer: 'Engineer', cleric: 'Cleric' };
    const lv = (prog && prog.lv) || (cp && cp.level) || 1;
    const cls = ROLE_LABEL[role || (cp && cp.heroClass)] || 'New Delver';
    const shards = (story && story.shards) || 0;
    const savedAt = (hasStoryRun && cp.savedAt) || (state && state.savedAt) || null;
    return {
      lv,
      cls,
      shards,
      inDungeon: hasStoryRun,
      floorIndex: hasStoryRun ? (cp.floorIndex || 0) : null,
      roomIndex: hasStoryRun ? (cp.roomIndex || 0) : null,
      savedAt
    };
  }

  function setLastScreen(screen) {
    if (screen === 'town' || screen === 'menu' || screen === 'game') lsSet(SCREEN_KEY, screen);
  }
  function lastScreen() { return lsGet(SCREEN_KEY); }

  function clearEldmere() {
    for (const k of MIRROR_KEYS) {
      if (k.startsWith('eldmere-')) lsSet(k, null);
    }
    try {
      const extra = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('eldmere-')) extra.push(k);
      }
      for (const k of extra) lsSet(k, null);
    } catch (e) { /* ignore */ }
  }

  const ready = hydrate();
  window.addEventListener('pagehide', syncAll);
  window.addEventListener('beforeunload', syncAll);

  window.Cache = {
    ready, hydrate, syncAll,
    saveRun, savedRun, forgetRun, forgetActiveRunOnly,
    saveCheckpoint, savedCheckpoint, storySummary,
    setLastScreen, lastScreen,
    clearEldmere,
    MIRROR_KEYS
  };
})();
