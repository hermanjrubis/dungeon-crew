// The HUD drawn over the game: my health, the team, the room, gold and the hotbar.
// Plain HTML so it's easy to restyle in css/style.css.
(function () {
  const { HEROES, LEVELS, COLORS } = DC.data;
  const hud = () => document.getElementById('hud');
  let built = false;
  let bannerTimer = null;
  let lastSnap = null;
  const refs = {};

  function build() {
    hud().innerHTML = `
      <div class="hud-box hud-me">
        <img data-r="meImg" alt="">
        <div class="hud-bars">
          <span><b data-r="meName"></b> <span class="muted" data-r="meLevel"></span></span>
          <div class="hud-bar hp"><i data-r="hpFill"></i><b data-r="hpText"></b></div>
          <div class="hud-bar mana" data-r="manaBar"><i data-r="manaFill"></i><b data-r="manaText"></b></div>
          <div class="hud-bar xp"><i data-r="xpFill"></i><b data-r="xpText"></b></div>
        </div>
      </div>
      <div class="hud-box hud-team" data-r="team"></div>
      <div class="hud-top-right">
        <div id="hud-top-comms" class="top-comms-slot"></div>
        <div class="hud-chat-wrap">
          <button type="button" class="hud-pause-btn hud-chat-btn" data-r="chatBtn" aria-label="Quick chat" title="Quick chat" aria-expanded="false">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v10H10l-4 4v-4H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
          </button>
          <div class="chat-menu hidden" data-r="chatMenu" role="menu" aria-label="Quick chat">
            <span class="chat-head">Quick chat</span>
            ${DC.data.QUICK_CHAT.map((t, i) => `<button type="button" role="menuitem" data-chat="${i}"><kbd>${i + 1}</kbd>${t}</button>`).join('')}
          </div>
        </div>
        <button type="button" class="hud-pause-btn" data-r="pauseBtn" aria-label="Pause (Esc)" title="Pause (Esc)">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>
        </button>
        <div class="hud-box hud-room">
          <span class="room-title" data-r="roomTitle"></span>
          <div class="room-dots" data-r="roomDots"></div>
          <span class="hud-gold"><img class="px-icon" src="${DC.icons.iconUrl('coin')}" width="22" height="22" alt="gold"><span data-r="gold"></span></span>
        </div>
      </div>
      <div class="hud-box hud-hotbar" aria-label="Action bar">
        <div class="act"><canvas data-r="atkIco" width="16" height="16"></canvas><span class="act-key">${MOUSE.l}</span><span class="act-name" data-r="atkName"></span><i class="act-cd" data-r="atkCd"></i><b class="act-num" data-r="atkNum"></b></div>
        <div class="act"><canvas data-r="qIco" width="16" height="16"></canvas><span class="act-key">${MOUSE.r}<kbd>Q</kbd></span><span class="act-name" data-r="qName"></span><i class="act-cd" data-r="qCd"></i><b class="act-num" data-r="qNum"></b></div>
        <div class="act"><canvas data-r="spIco" width="16" height="16"></canvas><span class="act-key"><kbd class="wide">Space</kbd></span><span class="act-name" data-r="spName"></span><i class="act-cd" data-r="spCd"></i><b class="act-num" data-r="spNum"></b></div>
        <span class="act-sep" aria-hidden="true"></span>
        <div class="act act-item"><img class="px-icon" src="${DC.icons.iconUrl('potion')}" width="32" height="32" alt="Potion"><span class="act-key"><kbd>R</kbd></span><span class="act-name">Potion</span><span class="count" data-r="potions"></span></div>
        <div class="act act-item"><img class="px-icon" src="${DC.icons.iconUrl('feather')}" width="32" height="32" alt="Feather"><span class="act-key"><kbd>2</kbd></span><span class="act-name">Feather</span><span class="count" data-r="feathers"></span></div>
      </div>
      <div class="hud-box hud-help" data-r="reviveHelp">Hold <b>E</b> by a fallen friend to revive</div>
      <div class="hud-down hidden" data-r="down" role="status">
        <b>You're down!</b> <span class="muted" data-r="downWho"></span>
        <div class="down-bar"><i data-r="downFill"></i></div>
        <button type="button" class="btn btn-small btn-primary" data-r="helpBtn">Call for help</button>
      </div>
      <div class="hud-banner hidden" data-r="banner"></div>
      <div class="hud-hurt" data-r="hurt"></div>
      <div class="stage-card" data-r="card" aria-live="polite">
        <span class="stage-title" data-r="cardTitle"></span>
        <span class="stage-line"></span>
        <span class="stage-sub" data-r="cardSub"></span>
      </div>
      <div class="pause-overlay hidden" data-r="pause" role="dialog" aria-modal="true" aria-labelledby="pause-title">
        <div class="pause-card">
          <h2 id="pause-title">Paused</h2>
          <p class="muted" data-r="pausedBy"></p>
          <button type="button" class="btn btn-primary btn-big" data-r="resumeBtn">Resume</button>
          <ul class="keys">
            <li><kbd>W A S D</kbd><span>Move</span></li>
            <li><kbd>Left click</kbd><span>Attack where you aim (hold to keep swinging)</span></li>
            <li><kbd>Right click · Q</kbd><span>First skill</span></li>
            <li><kbd>Space</kbd><span>Second skill</span></li>
            <li><kbd>E</kbd><span>Hold next to a downed friend to revive</span></li>
            <li><kbd>R · 2</kbd><span>Health Potion · Revive Feather</span></li>
            <li><kbd>Esc</kbd><span>Pause / resume</span></li>
          </ul>
          <ul class="keys keys-touch">
            <li><kbd>Left thumb</kbd><span>Move</span></li>
            <li><kbd>Big button</kbd><span>Hold to attack the nearest monster, drag to aim</span></li>
            <li><kbd>Skill buttons</kbd><span>Drag toward a spot and let go; a quick tap casts at the nearest monster</span></li>
            <li><kbd>Use</kbd><span>Hold next to a fallen friend to revive them</span></li>
          </ul>
          <button type="button" class="btn btn-outline" data-r="guideBtn">Quick guide</button>
          <div data-r="soundCtl"></div>
          <button type="button" class="btn btn-teal hidden" data-r="saveExitBtn">Save &amp; exit to menu</button>
          <button type="button" class="btn btn-outline" data-r="leaveBtn">Leave game</button>
        </div>
      </div>`;
    for (const n of hud().querySelectorAll('[data-r]')) refs[n.dataset.r] = n;
    if (window.Sound) Sound.mountControls(refs.soundCtl);
    refs.pauseBtn.addEventListener('click', () => Net.pause(true));
    refs.resumeBtn.addEventListener('click', () => Net.pause(false));
    refs.guideBtn.addEventListener('click', () => Guide.open(false));
    refs.saveExitBtn.addEventListener('click', () => {
      if (window.__saveAndExitRun) window.__saveAndExitRun(lastSnap);
    });
    refs.leaveBtn.addEventListener('click', () => {
      if (confirm('Leave this game? Your team keeps playing without you.')) { Net.forgetRun(); location.href = location.pathname; }
    });
    // Quick chat: T (or the bubble button) opens the list, 1-8 says one. While it's open,
    // the number keys belong to the chat, not to potions and feathers.
    const chatOpen = () => !refs.chatMenu.classList.contains('hidden');
    const setChat = (on) => { refs.chatMenu.classList.toggle('hidden', !on); refs.chatBtn.setAttribute('aria-expanded', String(on)); };
    const say = (i) => { Net.chat(i); setChat(false); };
    refs.chatBtn.addEventListener('click', () => setChat(!chatOpen()));
    refs.helpBtn.addEventListener('click', () => { Net.chat(0); refs.helpBtn.textContent = 'Sent!'; setTimeout(() => { refs.helpBtn.textContent = 'Call for help'; }, 1500); });
    refs.chatMenu.addEventListener('click', (e) => { const b = e.target.closest('[data-chat]'); if (b) say(Number(b.dataset.chat)); });
    window.addEventListener('keydown', (e) => {
      if (App.screen !== 'game' || e.repeat || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
      if (!chatOpen()) return;
      const n = Number(e.key);
      if (n >= 1 && n <= DC.data.QUICK_CHAT.length) say(n - 1);
      else if (e.key === 'Escape') setChat(false);
      else return;
      e.preventDefault(); e.stopImmediatePropagation();   // don't drink a potion or pause
    }, true);
    // Esc pauses, and Esc again resumes.
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || App.screen !== 'game' || !lastSnap) return;
      Net.pause(!lastSnap.paused);
    });
    built = true;
    if (window.__syncFsBtn) window.__syncFsBtn();
    if (window.Comms) Comms.updateVisibility();
  }

  // Title card between stages. The server freezes the game while it's up.
  let cardKey = '';
  function showCard(snap) {
    const t = snap.transition;
    if (!t || (t.kind === 'floorclear' && !document.getElementById('results').classList.contains('hidden'))) {
      refs.card.className = 'stage-card';
      cardKey = '';
      return;
    }
    const key = t.kind + t.until;
    if (key !== cardKey) {
      cardKey = key;
      refs.cardTitle.textContent = t.title;
      refs.cardSub.textContent = t.subtitle;
    }
    const leaving = t.until - snap.t < 0.45;
    refs.card.className = `stage-card show kind-${t.kind}${leaving ? ' leaving' : ''}`;
  }

  // While I'm down: who is closest to come and help, and how far along the revive is.
  function downInfo(snap, me) {
    const up = snap.players.filter((p) => p.id !== me.id && !p.downed && p.hp > 0)
      .map((p) => ({ p, d: Math.hypot(p.x - me.x, p.y - me.y) })).sort((a, b) => a.d - b.d);
    const tiles = up.length ? Math.max(1, Math.round(up[0].d / 48)) : 0;
    refs.downWho.textContent = me.revive > 0 ? `${up[0] ? up[0].p.name : 'A friend'} is reviving you…`
      : up.length ? `${up[0].p.name} is ${tiles} step${tiles === 1 ? '' : 's'} away. A friend holds E next to you to revive.` : 'Everyone is down…';
    refs.downFill.style.width = Math.round((me.revive || 0) * 100) + '%';
    refs.helpBtn.hidden = !up.length;
  }

  function bar(fill, text, value, max) {
    fill.style.width = (max > 0 ? Math.max(0, Math.min(1, value / max)) * 100 : 0) + '%';
    if (text) text.textContent = `${Math.round(value)}/${max}`;
  }

  // A little mouse with the left or right button lit, for the action bar keys.
  const mouseSvg = (side) => `<svg class="mouse" width="14" height="20" viewBox="0 0 7 10" aria-label="${side === 'l' ? 'Left click' : 'Right click'}"><path d="M1 0h5v1h1v8h-1v1h-5v-1h-1v-8h1z" fill="#120D0B"/><path d="M1 1h5v8h-5z" fill="#D8C3A6"/><path d="${side === 'l' ? 'M1 1h2v3h-2z' : 'M4 1h2v3h-2z'}" fill="#F28A1E"/><path d="M3 1h1v3h-1z" fill="#7A6656"/></svg>`;
  const MOUSE = { l: mouseSvg('l'), r: mouseSvg('r') };

  // My portrait: the head of my own avatar (the look I made in town), cropped from its first frame.
  const faces = {};
  function avatarFace(me) {
    const sc = window.GameView && GameView.scene && GameView.scene();
    if (!sc || !sc.lookOf) return null;
    const key = sc.avatarTexture(sc.lookOf(me));
    if (!key) return null;
    if (!faces[key]) {
      const src = sc.textures.get(key).getSourceImage(), c = document.createElement('canvas');
      c.width = 28; c.height = 28; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      x.drawImage(src, 3, 1, 28, 28, 0, 0, 28, 28);
      faces[key] = c.toDataURL();
    }
    return { k: key, url: faces[key] };
  }

  // Cooldowns sweep away like a clock, with the seconds left on top.
  function sweep(node, num, seconds, full) {
    const on = seconds > 0.05;
    node.style.setProperty('--p', on ? Math.min(100, (seconds / Math.max(0.1, full)) * 100) : 0);
    num.textContent = !on || full < 1.2 ? '' : seconds >= 1 ? Math.ceil(seconds) : seconds.toFixed(1);
    node.parentNode.classList.toggle('ready', !on);
  }

  // The skill pictures: the class weapon for the attack, the town's skill icons for the rest.
  let iconsFor = '', guideChecked = false;
  function paintIcons(heroClass) {
    if (iconsFor === heroClass || !window.DC || !DC.skillIcons) return;
    const paint = (canvas, src) => { const x = canvas.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 16, 16); if (src) x.drawImage(src, 0, 0, 16, 16); };
    const sc = window.GameView && GameView.scene && GameView.scene();
    const AV = sc && sc.cache.json.get('avatar');
    if (!AV || !sc.textures.exists('av-weap')) return;   // the weapon pictures are still loading
    const wi = AV.wpiv[DC.avatar.CLASS_WEAPON[heroClass] || 'sword'][0];
    const weap = DC.skillIcons.pix(16, 16, (x) => x.drawImage(sc.textures.get('av-weap').getSourceImage(), wi * 24 + 4, 4, 16, 16, 0, 0, 16, 16));
    paint(refs.atkIco, weap);
    paint(refs.qIco, DC.skillIcons.skillIcon(heroClass, 'q'));
    paint(refs.spIco, DC.skillIcons.skillIcon(heroClass, 'f'));
    iconsFor = heroClass;
  }



  window.Hud = {
    update(snap, meId) {
      if (!built) build();
      lastSnap = snap;
      showCard(snap);
      const wasPaused = !refs.pause.classList.contains('hidden');
      refs.pause.classList.toggle('hidden', !snap.paused || (window.Guide && Guide.isOpen()));
      if (refs.saveExitBtn) refs.saveExitBtn.classList.toggle('hidden', !snap.story);
      if (!guideChecked && window.Guide) { guideChecked = true; Guide.maybeShow(snap); }
      refs.pausedBy.textContent = snap.pausedBy ? `${snap.pausedBy} paused the game for everyone. Anyone can resume.` : '';
      if (snap.paused && !wasPaused) refs.resumeBtn.focus();
      const me = snap.players.find((p) => p.id === meId);
      if (!me) return;
      const hero = HEROES[me.heroClass];

      const face = avatarFace(me);
      if (face) { if (refs.meImg.dataset.k !== face.k) { refs.meImg.src = face.url; refs.meImg.dataset.k = face.k; } }
      else refs.meImg.src = `assets/${me.heroClass}-${me.color}.png`;
      refs.meName.textContent = me.name;
      refs.meLevel.textContent = `· Lv ${me.level} ${hero.name}`;
      bar(refs.hpFill, refs.hpText, me.hp, me.maxHp);
      refs.manaBar.classList.toggle('hidden', !me.maxMana);
      bar(refs.manaFill, refs.manaText, me.mana, me.maxMana);
      const lo = LEVELS[me.level - 1];
      const hi = LEVELS[me.level];
      refs.xpFill.style.width = hi === undefined ? '100%' : ((me.xp - lo) / (hi - lo)) * 100 + '%';
      refs.xpText.textContent = hi === undefined ? 'XP max' : `XP ${me.xp - lo}/${hi - lo}`;

      const mates = snap.players.filter((p) => p.id !== meId);
      refs.team.classList.toggle('hidden', mates.length === 0);
      refs.reviveHelp.classList.toggle('hidden', mates.length === 0);   // nobody to revive when you play alone
      refs.team.innerHTML = mates.map((p) => `
        <div class="hud-mate">
          <span class="team-dot" style="background:${COLORS[p.color]};width:16px;height:16px"></span>
          <span style="width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(p.name)}</span>
          ${p.downed ? '<b style="color:#FF8A80">DOWN</b>' : `<div class="hud-bar hp"><i style="width:${(p.hp / p.maxHp) * 100}%"></i></div>`}
        </div>`).join('');

      refs.roomTitle.textContent = `Floor ${snap.floorIndex + 1} · Room ${snap.roomIndex + 1} of ${snap.roomCount}`;
      refs.roomDots.innerHTML = Array.from({ length: snap.roomCount }, (_, i) => {
        const cls = [i < snap.roomIndex ? 'done' : i === snap.roomIndex ? 'here' : '', i === snap.roomCount - 1 ? 'boss' : ''].join(' ');
        return `<span class="${cls}" title="${i === snap.roomCount - 1 ? 'Boss room' : 'Room ' + (i + 1)}"></span>`;
      }).join('');
      refs.gold.textContent = `${me.gold}`;

      refs.atkName.textContent = hero.attack.name || 'Attack';
      refs.qName.textContent = hero.q.name;
      refs.spName.textContent = hero.space.name;
      sweep(refs.atkCd, refs.atkNum, me.cd.attack, hero.attack.cd);
      sweep(refs.qCd, refs.qNum, me.cd.q, hero.q.cd);
      sweep(refs.spCd, refs.spNum, me.cd.space, hero.space.cd);
      paintIcons(me.heroClass);
      refs.potions.textContent = me.potions;
      refs.feathers.textContent = me.feathers;
      refs.down.classList.toggle('hidden', !me.downed);
      if (me.downed) downInfo(snap, me);
    },

    // A quick red glow around the screen when you get hit.
    hurt() {
      if (!built) build();
      refs.hurt.classList.remove('show');
      void refs.hurt.offsetWidth; // restart the fade
      refs.hurt.classList.add('show');
    },

    banner(text, ms = 1800) {
      if (!built) build();
      refs.banner.textContent = text;
      refs.banner.classList.remove('hidden');
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => refs.banner.classList.add('hidden'), ms);
    }
  };

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
})();
