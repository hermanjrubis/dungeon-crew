// Main menu: type a name, then create a room or join one with a code.
(function () {
  const $ = (id) => document.getElementById(id);

  function savedName() {
    try { return localStorage.getItem('dc-name') || ''; } catch (e) { return ''; }
  }
  function saveName(name) {
    try { localStorage.setItem('dc-name', name); } catch (e) { /* private mode: ignore */ }
  }

  function setBusy(busy) {
    $('create-btn').disabled = busy;
    $('join-btn').disabled = busy;
  }

  async function create() {
    const name = $('name-input').value.trim();
    saveName(name);
    setBusy(true);
    const res = await Net.create(name);
    setBusy(false);
    $('menu-error').textContent = res.ok ? '' : res.error;
  }

  async function join(event) {
    event.preventDefault();
    const name = $('name-input').value.trim();
    const code = $('code-input').value.trim();
    if (!code) {
      $('menu-error').textContent = 'Type the 4-letter room code first.';
      return;
    }
    saveName(name);
    setBusy(true);
    const res = await Net.join(name, code);
    setBusy(false);
    $('menu-error').textContent = res.ok ? '' : res.error;
  }

  const FLOOR_NAMES = ['Sunken Cellar', 'Fungal Caverns', 'Molten Forge', "Dragon's Roost", 'Rot Warrens', 'Crystal Wastes'];

  function refreshStory() {
    const btn = $('town-btn');
    const badge = $('story-resume');
    if (!btn || !badge) return;
    const sum = window.Cache && Cache.storySummary ? Cache.storySummary() : null;
    if (!sum) {
      btn.textContent = 'Play story';
      badge.textContent = '';
      badge.classList.add('hidden');
      return;
    }
    btn.textContent = 'Continue story';
    if (sum.inDungeon) {
      const fname = FLOOR_NAMES[sum.floorIndex] || `Floor ${(sum.floorIndex || 0) + 1}`;
      badge.textContent = `Saved in ${fname} (Room ${(sum.roomIndex || 0) + 1}) · Lv ${sum.lv} ${sum.cls}`;
    } else {
      badge.textContent = `Saved: Lv ${sum.lv} ${sum.cls} · ${sum.shards}/6 Heart Shards`;
    }
    badge.classList.remove('hidden');
  }

  window.Menu = {
    init() {
      $('name-input').value = savedName();
      // An invite link looks like /?room=K7QF
      const fromLink = new URLSearchParams(location.search).get('room');
      if (fromLink) $('code-input').value = fromLink.toUpperCase().slice(0, 4);
      $('create-btn').addEventListener('click', create);
      $('menu-form').addEventListener('submit', join);
      $('code-input').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase(); });
      refreshStory();
      if (window.Cache && Cache.ready) Cache.ready.then(refreshStory);
    },
    refreshStory,
    showError(text) {
      $('menu-error').textContent = text;
    },
    showNote(text) {
      $('menu-note').textContent = text;
      $('menu-note').classList.toggle('hidden', !text);
    }
  };
})();
