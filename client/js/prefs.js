// Player settings that aren't sound (sound lives in audio.js / music.js).
// Saved in localStorage as dc-pref-<name>. In the browser: window.Prefs.get('shake').
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Prefs = Object.assign(api.make(root.localStorage), { DEFAULTS: api.DEFAULTS });
})(this, function () {
  const DEFAULTS = { shake: true };

  function make(storage) {
    const key = (name) => 'dc-pref-' + name;
    return {
      get(name) {
        try {
          const v = storage.getItem(key(name));
          return v === null ? DEFAULTS[name] : JSON.parse(v);
        } catch (e) { return DEFAULTS[name]; }
      },
      set(name, value) {
        try { storage.setItem(key(name), JSON.stringify(value)); } catch (e) { /* private mode */ }
      },
      // Start Eldmere over: removes every eldmere-* save. Returns how many were removed.
      resetEldmere() {
        const keys = [];
        for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (k && k.startsWith('eldmere-')) keys.push(k); }
        for (const k of keys) storage.removeItem(k);
        return keys.length;
      }
    };
  }

  return { DEFAULTS, make };
});
