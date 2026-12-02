// Phone controls for the dungeon: two thumb sticks. The left one moves; the big attack
// button on the right is the second stick (drag it to aim, or just hold it to hit the
// nearest monster). Skill buttons are dragged toward where the skill should go and cast
// when you let go; a quick tap casts at the nearest monster.
// They make the same input as the keyboard and mouse (see currentInput in game/scene.js),
// so the server can't tell the difference.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.TouchPad = api; if (root.document) api.mount(); }
})(this, function () {
  const DEAD = 0.38;          // how far the thumb must push before you move (0..1)
  const AIM_RANGE = 560;      // auto-aim only at monsters this close (pixels)
  const DRAG_MIN = 14;        // a skill or attack drag shorter than this is a tap (auto-aim)
  const DRAG_FULL = 70;       // dragging this far reaches a skill's full distance

  // Joystick position (-1..1 each way) -> the same four keys as WASD, 8 directions.
  function stickToKeys(x, y) {
    return { up: y < -DEAD, down: y > DEAD, left: x < -DEAD, right: x > DEAD };
  }

  // Where an attack goes: the nearest live monster in reach, else the way you're walking.
  function touchAim(me, enemies, fallbackAngle) {
    let best = null, bestD = AIM_RANGE;
    if (me) for (const e of enemies || []) {
      if (!(e.hp > 0)) continue;
      if (e.type === 'wyrm' && (e.state === 'under' || e.state === 'surfacing')) continue;
      const d = Math.hypot(e.x - me.x, e.y - me.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (!best) return { angle: fallbackAngle, dist: 160, target: null };
    return { angle: Math.atan2(best.y - me.y, best.x - me.x), dist: bestD, target: best };
  }

  const pad = {
    stickToKeys, touchAim, AIM_RANGE,
    active: false,
    mouse: false,             // a real mouse moved: hide the buttons and aim with the mouse again
    move: { x: 0, y: 0 },
    lastAngle: 0,
    held: { attack: false, q: false, space: false, interact: false, use1: false, use2: false },
    drag: null,               // { k, angle, dist } while the attack stick or a skill button is dragged
    pulse: {},                // skills let go of since the last input send: cast them
    pulseAim: null,           // and where they were aimed (null: the nearest monster)
    keys() { return stickToKeys(pad.move.x, pad.move.y); },
    // The aim the thumbs give right now, or null to aim at the nearest monster.
    aim() {
      if (pad.drag && pad.drag.angle !== null) return { angle: pad.drag.angle, dist: pad.drag.dist };
      if (pad.pulseAim && performance.now() < pad.pulseAim.until) return pad.pulseAim;
      return null;
    },
    clearPulses() { pad.pulse = {}; },
    mount
  };

  function mount() {
    const doc = document;
    // phones and tablets only: a touchscreen laptop keeps its mouse (its main pointer is fine, not coarse)
    const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const game = doc.getElementById('game');
    if (!coarse || !game) return;
    pad.active = true;
    doc.body.classList.add('touch');
    // a touchscreen laptop: the mouse wins while it's being used, touch comes back on the next tap
    window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !pad.mouse) { pad.mouse = true; doc.body.classList.remove('touch'); } }, true);
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && pad.mouse) { pad.mouse = false; doc.body.classList.add('touch'); } }, true);
    const icon = (n) => (window.DC && DC.icons ? DC.icons.iconUrl(n) : '');
    const box = doc.createElement('div');
    box.id = 'touch-pad';
    box.innerHTML = `
      <div class="tp-zone"><div class="tp-base"><div class="tp-knob"></div></div></div>
      <button type="button" class="tp-btn tp-attack" data-k="attack" data-drag="stick" aria-label="Attack: hold, drag to aim"><span class="tp-knob2"><img class="tp-ico" alt=""></span><span class="tp-name">Attack</span><i class="tp-cd"></i></button>
      <button type="button" class="tp-btn tp-q" data-k="q" data-drag="skill" aria-label="Skill: drag to aim, let go to cast"><span class="tp-knob2"><img class="tp-ico" alt=""></span><span class="tp-name">Skill</span><i class="tp-cd"></i></button>
      <button type="button" class="tp-btn tp-space" data-k="space" data-drag="skill" aria-label="Big skill: drag to aim, let go to cast"><span class="tp-knob2"><img class="tp-ico" alt=""></span><span class="tp-name">Skill</span><i class="tp-cd"></i></button>
      <button type="button" class="tp-btn tp-use" data-k="interact" aria-label="Revive a friend or light a torch (hold)"><span class="tp-name">Use</span></button>
      <button type="button" class="tp-btn tp-small tp-pot" data-k="use1" aria-label="Drink a potion"><img src="${icon('potion')}" alt=""><b class="tp-count">0</b></button>
      <button type="button" class="tp-btn tp-small tp-fea" data-k="use2" aria-label="Use a feather"><img src="${icon('feather')}" alt=""><b class="tp-count">0</b></button>
      <div class="rotate-note" role="dialog" aria-label="Turn your phone">
        <div class="rotate-phone"></div>
        <p>Turn your phone sideways<br><small>The dungeon is wide. It plays best this way.</small></p>
        <div><button type="button" class="btn btn-primary tp-full">Fullscreen</button> <button type="button" class="btn btn-outline tp-ok">Play anyway</button></div>
      </div>`;
    game.append(box);
    const $ = (s) => box.querySelector(s);

    // the joystick appears under your left thumb
    const zone = $('.tp-zone'), base = $('.tp-base'), knob = $('.tp-knob');
    let stickId = null, cx = 0, cy = 0;
    const R = 52;
    const setKnob = (x, y) => { knob.style.transform = `translate(${x * R}px, ${y * R}px)`; };
    zone.addEventListener('pointerdown', (e) => {
      if (stickId !== null) return;
      stickId = e.pointerId; zone.setPointerCapture(e.pointerId);
      const r = zone.getBoundingClientRect();
      cx = Math.min(Math.max(e.clientX, r.left + R + 12), r.right - R - 12); cy = Math.min(Math.max(e.clientY, r.top + R + 12), r.bottom - R - 12);
      base.style.left = (cx - r.left) + 'px'; base.style.top = (cy - r.top) + 'px'; base.classList.add('on');
      moveStick(e); e.preventDefault();
    });
    function moveStick(e) {
      let x = (e.clientX - cx) / R, y = (e.clientY - cy) / R;
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
      pad.move.x = x; pad.move.y = y; setKnob(x, y);
      if (m > DEAD) pad.lastAngle = Math.atan2(y, x);
    }
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) { moveStick(e); e.preventDefault(); } });
    const endStick = (e) => { if (e.pointerId !== stickId) return; stickId = null; pad.move.x = 0; pad.move.y = 0; setKnob(0, 0); base.classList.remove('on'); base.style.left = ''; base.style.top = ''; };
    zone.addEventListener('pointerup', endStick); zone.addEventListener('pointercancel', endStick);

    // The attack stick and the skill buttons: drag from the button to aim.
    let hero = null;
    for (const b of box.querySelectorAll('[data-drag]')) {
      const k = b.dataset.k, stick = b.dataset.drag === 'stick', knob2 = b.querySelector('.tp-knob2');
      let id = null, bx = 0, by = 0, far = false;
      const place = (dx, dy) => { const m = Math.hypot(dx, dy), c = Math.min(1, 30 / Math.max(1, m)); knob2.style.transform = m ? `translate(${dx * c}px, ${dy * c}px)` : ''; };
      b.addEventListener('pointerdown', (e) => {
        if (id !== null) return;
        id = e.pointerId; try { b.setPointerCapture(id); } catch (err) { /* synthetic events */ } e.preventDefault();
        const r = b.getBoundingClientRect(); bx = r.left + r.width / 2; by = r.top + r.height / 2; far = false;
        b.classList.add('down');
        pad.drag = { k, angle: null, dist: 0 };
        if (stick) pad.held.attack = true;
      });
      b.addEventListener('pointermove', (e) => {
        if (e.pointerId !== id) return;
        const dx = e.clientX - bx, dy = e.clientY - by, m = Math.hypot(dx, dy);
        if (m > DRAG_MIN) far = true;
        place(dx, dy);
        const s = hero && hero[k], reach = stick ? 220 : s && s.reach !== undefined ? s.reach : 260;
        pad.drag = far ? { k, angle: Math.atan2(dy, dx), dist: Math.max(40, Math.min(1, m / DRAG_FULL) * reach) } : { k, angle: null, dist: 0 };
        if (far) pad.lastAngle = pad.drag.angle;
        e.preventDefault();
      });
      const up = (e) => {
        if (e.pointerId !== id) return;
        id = null; b.classList.remove('down'); place(0, 0);
        if (stick) pad.held.attack = false;
        else {
          // let go: cast where it was dragged, or at the nearest monster after a quick tap
          pad.pulse[k] = true;
          pad.pulseAim = far && pad.drag && pad.drag.angle !== null ? { angle: pad.drag.angle, dist: pad.drag.dist, until: performance.now() + 250 } : null;
        }
        pad.drag = null;
      };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // the other buttons: held while your finger is on them (several at once is fine)
    for (const b of box.querySelectorAll('.tp-btn:not([data-drag])')) {
      const k = b.dataset.k;
      b.addEventListener('pointerdown', (e) => { pad.held[k] = true; b.classList.add('down'); b.setPointerCapture(e.pointerId); e.preventDefault(); });
      const up = () => { pad.held[k] = false; b.classList.remove('down'); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    box.addEventListener('touchstart', (e) => { if (!e.target.closest('.rotate-note')) e.preventDefault(); }, { passive: false });   // no scrolling or zooming mid-fight

    // turn sideways
    $('.tp-ok').addEventListener('click', () => doc.body.classList.add('rotate-ok'));
    $('.tp-full').addEventListener('click', () => {
      const el = doc.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!req) return doc.body.classList.add('rotate-ok');
      Promise.resolve(req.call(el)).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
    });

    // names, cooldowns and counts from the game
    let iconsFor = '';
    const ATTACK = { knight: 'Sword', archer: 'Arrow', mage: 'Bolt', warden: 'Rock', engineer: 'Wrench', cleric: 'Light' };
    const cd = (b, s) => { const c = b.querySelector('.tp-cd'); if (!c) return; c.textContent = s > 0.05 ? (s >= 1 ? Math.ceil(s) : s.toFixed(1)) : ''; b.classList.toggle('cooling', s > 0.05); };
    if (window.Net) Net.on('game:snapshot', (snap) => {
      const me = snap.players.find((p) => p.id === (window.App && App.me));
      if (!me) return;
      hero = window.DC && DC.data && DC.data.HEROES[me.heroClass];
      if (hero && iconsFor !== me.heroClass && window.DC.skillIcons) {
        iconsFor = me.heroClass;
        const url = (c) => c ? c.toDataURL() : '';
        $('.tp-q .tp-ico').src = url(DC.skillIcons.skillIcon(me.heroClass, 'q'));
        $('.tp-space .tp-ico').src = url(DC.skillIcons.skillIcon(me.heroClass, 'f'));
        $('.tp-attack .tp-ico').src = DC.icons.iconUrl('weapon', me.heroClass);
      }
      $('.tp-attack .tp-name').textContent = (hero && hero.attack.name) || ATTACK[me.heroClass] || 'Attack';
      if (hero) { $('.tp-q .tp-name').textContent = hero.q.name; $('.tp-space .tp-name').textContent = hero.space.name; }
      cd($('.tp-attack'), me.cd.attack); cd($('.tp-q'), me.cd.q); cd($('.tp-space'), me.cd.space);
      $('.tp-pot .tp-count').textContent = me.potions; $('.tp-fea .tp-count').textContent = me.feathers;
      $('.tp-pot').classList.toggle('empty', !me.potions); $('.tp-fea').classList.toggle('empty', !me.feathers);
      box.classList.toggle('downed', !!me.downed);
    });
  }

  return pad;
});
