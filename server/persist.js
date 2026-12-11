// Atomic disk-backed state cache for active rooms and in-progress runs.
// Survives server restarts, crashes, and reloads without corrupting the file.
const fs = require('fs');
const path = require('path');

const DEFAULT_PATH = path.join(__dirname, '..', 'data', 'state-cache.json');
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // keep cached runs for up to 24 hours

function createPersist(filePath = DEFAULT_PATH) {
  let timer = null;
  let pendingGetter = null;

  function save(snapshot) {
    if (!filePath) return false;
    try {
      const dir = path.dirname(filePath);
      fs.mkdirSync(dir, { recursive: true });
      const payload = JSON.stringify({ version: 1, savedAt: Date.now(), ...snapshot });
      const tmp = filePath + '.tmp.' + process.pid;
      fs.writeFileSync(tmp, payload, 'utf8');
      fs.renameSync(tmp, filePath);
      return true;
    } catch (err) {
      return false;
    }
  }

  function load() {
    if (!filePath) return null;
    try {
      if (!fs.existsSync(filePath)) return null;
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.rooms)) return null;
      if (parsed.savedAt && Date.now() - parsed.savedAt > MAX_AGE_MS) return null;
      return parsed;
    } catch (err) {
      return null;
    }
  }

  function schedule(getSnapshot, delayMs = 2000) {
    pendingGetter = getSnapshot;
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      const fn = pendingGetter;
      pendingGetter = null;
      if (fn) save(fn());
    }, delayMs);
    if (timer.unref) timer.unref();
  }

  function flush(getSnapshot) {
    if (timer) { clearTimeout(timer); timer = null; }
    const fn = getSnapshot || pendingGetter;
    pendingGetter = null;
    if (fn) return save(fn());
    return false;
  }

  return { filePath, save, load, schedule, flush };
}

module.exports = { createPersist, DEFAULT_PATH, MAX_AGE_MS };
