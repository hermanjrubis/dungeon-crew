// The quick guide: the controls on one card, shown the first time a run starts
// (and any time from the pause menu). On a phone it explains the two thumb sticks.
(function () {
  const SEEN = 'dc-guide-1';
  let node = null, pausedIt = false;

  const mouse = (side) => `<svg class="g-mouse" width="28" height="40" viewBox="0 0 7 10" aria-hidden="true"><path d="M1 0h5v1h1v8h-1v1h-5v-1h-1v-8h1z" fill="#120D0B"/><path d="M1 1h5v8h-5z" fill="#D8C3A6"/><path d="${side === 'l' ? 'M1 1h2v3h-2z' : 'M4 1h2v3h-2z'}" fill="#F28A1E"/><path d="M3 1h1v3h-1z" fill="#7A6656"/></svg>`;
  const keys = (...k) => k.map((x) => `<kbd${x.length > 2 ? ' class="wide"' : ''}>${x}</kbd>`).join('');
  const row = (pic, name, text) => `<div class="g-row"><div class="g-pic">${pic}</div><div><b>${name}</b><span>${text}</span></div></div>`;

  function desktop() {
    return `
      ${row(`<div class="g-wasd"><span></span>${keys('W')}<span></span>${keys('A', 'S', 'D')}</div>`, 'Move', 'W A S D or the arrow keys.')}
      ${row(mouse('l'), 'Attack', 'Aim with the mouse and click. Hold the button to keep attacking.')}
      ${row(mouse('r') + keys('Q'), 'First skill', 'Right click or Q. It goes where you aim.')}
      ${row(keys('Space'), 'Second skill', 'Your big move. Watch it recharge on the bar.')}
      ${row(keys('R', '2'), 'Potion and feather', 'R drinks a potion. 2 uses a feather to bring a friend back.')}
      ${row(keys('E'), 'Help a friend', 'Hold E next to a fallen friend to revive them.')}`;
  }

  function phone() {
    return `
      ${row('<i class="g-stick"></i>', 'Left thumb: move', 'Touch anywhere on the left half and drag.')}
      ${row('<i class="g-stick aim"></i>', 'Right thumb: attack', 'Hold the big attack button to hit the nearest monster. Drag it to aim yourself.')}
      ${row('<i class="g-skill"></i>', 'Skills: drag to aim', 'Drag a skill button toward where you want it, then let go. A quick tap casts at the nearest monster.')}
      ${row('<i class="g-skill pot"></i>', 'Potion and feather', 'Tap them on the right side.')}`;
  }

  function open(solo) {
    if (node) return;
    const touch = document.body.classList.contains('touch');
    node = document.createElement('div');
    node.className = 'guide-overlay';
    node.setAttribute('role', 'dialog');
    node.setAttribute('aria-modal', 'true');
    node.setAttribute('aria-labelledby', 'guide-title');
    node.innerHTML = `
      <div class="guide-card">
        <h2 id="guide-title">Quick guide</h2>
        <div class="g-rows">${touch ? phone() : desktop()}</div>
        <p class="g-tip">The gold ring under your feet is you. Little arrows around you point to monsters off screen.</p>
        <button type="button" class="btn btn-primary btn-big" data-go>Let's go</button>
      </div>`;
    document.body.append(node);
    const close = () => {
      try { localStorage.setItem(SEEN, '1'); } catch (e) { /* ignore */ }
      node.remove(); node = null;
      window.removeEventListener('keydown', onKey, true);
      if (pausedIt) { pausedIt = false; Net.pause(false); }
    };
    const onKey = (e) => { if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
    node.querySelector('[data-go]').addEventListener('click', close);
    window.addEventListener('keydown', onKey, true);
    node.querySelector('[data-go]').focus();
    // playing alone: hold the game while you read
    if (solo) { pausedIt = true; Net.pause(true); }
  }

  window.Guide = {
    open,
    isOpen: () => !!node,
    // At the start of a run: show it once per browser.
    maybeShow(snap) {
      let seen = false;
      try { seen = localStorage.getItem(SEEN) === '1'; } catch (e) { /* ignore */ }
      if (!seen) open(snap.players.length === 1);
    }
  };
})();
