
// ---------------- look editor: Boy / Girl, then pick by picture
let lookCat = 'ready', prevT = 0;
const CATS = [['ready', 'Ready looks'], ['hair', 'Hair'], ['face', 'Face'], ['outfit', 'Outfit'], ['extra', 'Hat & extras']];
function crop(src, sx, sy, sw, sh, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, sx, sy, sw, sh, 0, 0, w, h); return c; }
function iconBtn(field, value, label, canvas, on, tall) {
  const b = document.createElement('button'); b.className = 'ic' + (on ? ' on' : '') + (tall ? ' tall' : ''); b.dataset.f = field; b.dataset.v = value;
  b.setAttribute('aria-label', label); b.append(canvas); const s = document.createElement('span'); s.textContent = label; b.append(s); return b;
}
function swatches(field, list) {
  const wrap = document.createElement('div'); wrap.className = 'opts'; const lk = LOOK[LOOK.gender];
  for (const v of list) { const b = document.createElement('button'); b.className = 'sw' + (lk[field] === v ? ' on' : ''); b.dataset.f = field; b.dataset.v = v; b.style.background = v; b.setAttribute('aria-label', field + ' ' + v); wrap.append(b); }
  return wrap;
}
function row(title, content) { const r = document.createElement('div'); r.className = 'row'; const b = document.createElement('b'); b.textContent = title; r.append(b, content); return r; }
function opts(nodes) { const w = document.createElement('div'); w.className = 'opts'; w.append(...nodes); return w; }
// Your first look is free. After that, changing it costs gold (trying things on is free; you pay on Done).
const LOOK_PRICE = 40;
let lookBefore = null;
const lookMade = () => store.get('eldmere-look-made', false) || store.get('eldmere-look4', null) !== null;
function lookNote(warn) {
  const n = $('lnote'); n.classList.toggle('warn', !!warn);
  if (!lookMade()) n.innerHTML = 'Your first look is <b>free</b>. After this, a new look costs <b>' + LOOK_PRICE + ' gold</b>.';
  else if (warn) n.innerHTML = 'You need <b>' + LOOK_PRICE + ' gold</b> to change your look (you have ' + P.gold + '). Press Cancel to keep your old look.';
  else n.innerHTML = 'A new look costs <b>' + LOOK_PRICE + ' gold</b>. You have <b>' + P.gold + '</b>. Trying things on is free.';
}
function openLook() { lookOpen = true; lookBefore = JSON.stringify(LOOK); $('look').style.display = 'flex'; lookNote(); renderLook(); }
function shutLook() { lookOpen = false; $('look').style.display = 'none'; buildHero(); }
function cancelLook() { if (lookBefore) LOOK = JSON.parse(lookBefore); shutLook(); }
function closeLook() {
  const changed = JSON.stringify(LOOK) !== lookBefore;
  if (changed && lookMade()) {
    if (P.gold < LOOK_PRICE) { lookNote(true); sfx.thud(); return; }
    P.gold -= LOOK_PRICE; store.set('eldmere-gold', P.gold); sfx.coin();
    floats.push({ x: P.x, y: P.y - 60, text: '-' + LOOK_PRICE + ' gold', c: '#F2C14E', life: 1.4, s: 1.3, vy: -30 });
  }
  if (changed || !lookMade()) { store.set('eldmere-look4', LOOK); store.set('eldmere-look-made', true); toParent({ type: 'dc:look', look: curLook() }); }
  shutLook();
}
function renderLook() {
  const g = LOOK.gender, lk = curLook(), box = $('lookopts'); box.innerHTML = '';
  for (const b of $('gtabs').children) b.classList.toggle('on', b.dataset.g === g);
  $('cats').innerHTML = ''; for (const [k, n] of CATS) { const b = document.createElement('button'); b.textContent = n; b.dataset.cat = k; if (k === lookCat) b.className = 'on'; $('cats').append(b); }
  const v = (over) => ({ ...lk, ...over });
  if (lookCat === 'ready') {
    box.append(row(g === 'boy' ? 'Ready looks for boys' : 'Ready looks for girls', opts(PRESETS[g].map(([n, p], i) => iconBtn('preset', i, n, composeAvatar({ gender: g, ...p }, 'down', 0), JSON.stringify(p) === JSON.stringify(LOOK[g]), true)))));
    const p = document.createElement('p'); p.style.cssText = 'color:#B39C80;font-size:16px;margin:4px 0'; p.textContent = 'Pick one, then change any part in the other tabs.'; box.append(p);
  }
  if (lookCat === 'hair') {
    const list = g === 'boy' ? AV.boyHair : AV.girlHair;
    box.append(row('Hairstyle', opts(list.map((h) => iconBtn('hair', h, NAMES[h], crop(composeAvatar(v({ hair: h, hat: 'none' }), 'down', 0), 3, 0, 28, 28, 28, 28), lk.hair === h)))));
    box.append(row('Hair color', swatches('hair_c', PAL.hair_c)));
  }
  if (lookCat === 'face') {
    box.append(row('Eyes', opts(AV.eyes.map((e) => iconBtn('eyes', e, NAMES[e], crop(composeAvatar(v({ eyes: e }), 'down', 0), 6, 10, 22, 14, 22, 14), lk.eyes === e)))));
    box.append(row('Eye color', swatches('eye', PAL.eye)));
    box.append(row('Skin tone', swatches('skin', PAL.skin)));
    box.append(row('Glasses, patch or mask', opts(AV.faces.map((f) => iconBtn('face', f, NAMES[f], crop(composeAvatar(v({ face: f }), 'down', 0), 3, 6, 28, 22, 28, 22), (lk.face || 'none') === f)))));
  }
  if (lookCat === 'outfit') {
    const list = g === 'boy' ? AV.boyFits : AV.girlFits;
    box.append(row('Outfit', opts(list.map((f) => iconBtn('fit', f, NAMES[f], composeAvatar(v({ fit: f }), 'down', 0), lk.fit === f, true)))));
    box.append(row('Main color', swatches('main', PAL.main)), row('Trim color', swatches('trim', PAL.trim)), row('Pants', swatches('pants', PAL.pants)), row('Boots', swatches('boots', PAL.boots)));
  }
  if (lookCat === 'extra') {
    box.append(row('Hat', opts(AV.hats.map((h) => iconBtn('hat', h, NAMES[h], crop(composeAvatar(v({ hat: h }), 'down', 0), 1, 0, 32, 30, 32, 30), lk.hat === h)))));
    if (lk.hat !== 'none') box.append(row('Hat color', swatches('hat_c', PAL.hat_c)));
    box.append(row('Cape or scarf', opts(AV.accs.map((a) => iconBtn('acc', a, NAMES[a], composeAvatar(v({ acc: a }), a === 'cape' ? 'side' : 'down', 0), lk.acc === a, true)))));
    if (lk.acc !== 'none') box.append(row('Cape or scarf color', swatches('acc_c', PAL.acc_c)));
  }
  buildHero();
}
function drawLookPreview(dt) {
  prevT += dt; const seq = ['down', 'side', 'up', 'left'], fc = seq[Math.floor(prevT / 1.6) % 4], f = [1, 0, 2, 0][Math.floor(prevT / .16) % 4];
  const c = $('lookc'), x = c.getContext('2d'); x.clearRect(0, 0, 34, 48); x.imageSmoothingEnabled = false;
  const img = heroFrames[fc === 'left' ? 'side' : fc][f];
  if (fc === 'left') { x.save(); x.translate(34, 0); x.scale(-1, 1); x.drawImage(img, 0, 0); x.restore(); } else x.drawImage(img, 0, 0);
}
$('gtabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; LOOK.gender = b.dataset.g; renderLook(); });
$('cats').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; lookCat = b.dataset.cat; renderLook(); });
$('lookopts').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const g = LOOK.gender;
  if (b.dataset.f === 'preset') LOOK[g] = { ...PRESETS[g][+b.dataset.v][1] }; else LOOK[g][b.dataset.f] = b.dataset.v;
  renderLook(); sfx.talk();
});
$('ldone').addEventListener('click', closeLook);
$('lcancel').addEventListener('click', cancelLook);
$('lrand').addEventListener('click', () => {
  const g = LOOK.gender;
  LOOK[g] = { hair: pick(g === 'boy' ? AV.boyHair : AV.girlHair), eyes: pick(AV.eyes), face: Math.random() < .75 ? 'none' : pick(AV.faces), fit: pick(g === 'boy' ? AV.boyFits : AV.girlFits), acc: pick(AV.accs), hat: Math.random() < .5 ? 'none' : pick(AV.hats), hat_c: pick(PAL.hat_c),
    skin: pick(PAL.skin), hair_c: pick(PAL.hair_c), eye: pick(PAL.eye), main: pick(PAL.main), trim: pick(PAL.trim), pants: pick(PAL.pants), boots: pick(PAL.boots), acc_c: pick(PAL.acc_c) };
  renderLook();
});

// ---------------- role picker
let roleSel = null;
// Walking up to a weapon shows ONLY that weapon + Not yet / Become a <Class>.
// Once you have a calling, the Circle shows yours and lets you switch for 100 gold.
const CALL_PRICE = 100;
let rolesAll = false;
function openRoles(role) { rolesOpen = true; rolesAll = false; roleSel = P.role || role || 'knight'; $('roles').style.display = 'flex'; renderRoles(); }
function closeRoles() { rolesOpen = false; $('roles').style.display = 'none'; }
function renderRoles() {
  const box = $('rolecards'); box.innerHTML = '';
  const single = !rolesAll;
  box.classList.toggle('one', single);
  $('roles').querySelector('.panel').classList.toggle('single', single);
  const selR = ROLES[roleSel];
  const art = (n) => (/^[aeiou]/i.test(n) ? 'an ' : 'a ') + n;
  $('roles').querySelector('h2').textContent = !P.role && single ? selR.wname : 'Circle of Callings';
  $('roles').querySelector('.sub').textContent = !P.role
    ? `The ${selR.wname} hums in your hands. Claim it and become ${art(selR.name)}? (Changing later costs ${CALL_PRICE} gold.)`
    : rolesAll ? 'Changing your calling costs ' + CALL_PRICE + ' gold. You have ' + P.gold + '.' : 'This is your calling. The other weapons stay quiet unless you choose to change.';
  for (const r of ROLE_ORDER) {
    if (single && r !== roleSel) continue;
    const R = ROLES[r], b = document.createElement('button'); b.className = 'rc' + (r === roleSel ? ' on' : '') + (r === P.role ? ' mine' : ''); b.dataset.r = r; b.style.setProperty('--rc', R.hex);
    const ic = weaponIcon(R.weapon, 24); ic.className = 'rc-weap';
    const nm = document.createElement('b'); nm.textContent = R.name; const sm = document.createElement('small'); sm.textContent = R.wname + ' · ' + R.tag;
    const ul = document.createElement('ul');
    for (const [slot, k, n, d] of [['a', 'Click', R.sk[0], R.atk], ['q', 'Q', R.sk[1], R.q], ['f', 'Space', R.sk[2], R.f]]) {
      const li = document.createElement('li'); li.className = 'rc-sk';
      const ico = document.createElement('canvas'); ico.width = 16; ico.height = 16; ico.className = 'rc-sk-ico';
      paintIcon(ico, skillIcon(r, slot));
      const txt = document.createElement('div'); txt.className = 'rc-sk-txt';
      const em = document.createElement('em'); em.textContent = `${k} · ${n}`;
      const desc = document.createElement('span'); desc.textContent = d;
      txt.append(em, desc);
      li.append(ico, txt);
      ul.append(li);
    }
    b.append(ic, nm, sm, ul); box.append(b);
  }
  $('rchoose').textContent = !P.role
    ? 'Become ' + art(selR.name)
    : !rolesAll ? 'Change calling'
    : roleSel === P.role ? 'Keep ' + selR.name
    : 'Become ' + art(selR.name) + ` (${CALL_PRICE} gold)`;
  $('rclose').textContent = P.role ? 'Close' : 'Not yet';
}
$('rolecards').addEventListener('click', (e) => { const b = e.target.closest('.rc'); if (!b || !rolesAll) return; roleSel = b.dataset.r; renderRoles(); sfx.talk(); });
$('rclose').addEventListener('click', closeRoles);
$('rchoose').addEventListener('click', () => {
  if (P.role && !rolesAll) { rolesAll = true; renderRoles(); return; }
  const r = roleSel;
  if (r === P.role) return closeRoles();
  if (P.role) {
    if (P.gold < CALL_PRICE) { $('roles').querySelector('.sub').textContent = `You need ${CALL_PRICE} gold to change your calling (you have ${P.gold}).`; sfx.thud(); return; }
    P.gold -= CALL_PRICE; store.set('eldmere-gold', P.gold); floats.push({ x: P.x, y: P.y - 60, text: '-' + CALL_PRICE + ' gold', c: '#F2C14E', life: 1.4, s: 1.3, vy: -30 });
  }
  closeRoles(); chooseRole(r);
});
function chooseRole(r) {
  const first = !P.role; P.role = r; store.set('eldmere-role', r); P.cds = { a: 0, q: 0, f: 0 }; gadgets.length = 0;
  P.gift = { t: 0, role: r, first }; sfx.gift(); updateSkillUI(true);
}

// light sprites are drawn once and reused every frame (no per-frame gradients)
function glowSprite(rgbA, stops) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [o, a] of stops) g.addColorStop(o, `rgba(${rgbA},${a})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c; }
const HOLE = glowSprite('0,0,0', [[0, 1], [.55, .55], [1, 0]]);
const GLOWS = {}, HOT = {};
const glowFor = (c) => GLOWS[c] || (GLOWS[c] = glowSprite(c.join(','), [[0, .28], [1, 0]]));
const hotFor = (c) => HOT[c] || (HOT[c] = glowSprite(c.join(','), [[0, 1], [.25, .55], [1, 0]]));
const FLY = glowSprite('190,255,120', [[0, .5], [1, 0]]);
// ---------------- day and night
const night = () => { const h = clock / 60 % 24; if (h >= 20 || h < 5) return 1; if (h >= 17) return (h - 17) / 3; if (h < 7) return 1 - (h - 5) / 2; return 0; };
function clockText() { const m = Math.floor(clock) % 1440, h = Math.floor(m / 60), mm = Math.floor((m % 60) / 30) * 30; return `Day ${Math.floor(clock / 1440) + 1} · ${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; }

// ---------------- input
addEventListener('keydown', (e) => {
  unlock(); const k = e.key.toLowerCase(); keys[k] = true;
  if (lookOpen) { if (k === 'escape') cancelLook(); else if (k === 'c') closeLook(); return; }
  if (rolesOpen) { if (k === 'escape') closeRoles(); return; }
  if (bigOpen) { if (k === 'escape' || k === 'm') closeBigMap(); return; }
  if (partyOpen) { if (k === 'escape') closeParty(); return; }
  if (journalOpen) { if (k === 'escape' || k === 'j') closeJournal(); return; }
  if (shopOpen) { if (k === 'escape') closeShop(); return; }
  if (['e', 'enter'].includes(k)) act();
  else if (dialog && k === ' ') nextDialog();
  // the same keys as the dungeon: click attacks, right click or Q is skill 1, Space (or F) is skill 2
  else if (k === ' ' || k === 'f') { if (!e.repeat) skill('f', mouseAim()); }
  if (k === 'q' && !e.repeat) skill('q', mouseAim());
  if (k === 'r' || k === '1') drink();
  if (k === 'c') openLook();
  if (k === 'm') openBigMap();
  if (k === 'n') showMap = !showMap;
  if (k === 'j') openJournal();
  if (k === 't') fast = !fast;
  if (k === 'h' || k === '?') toggleHelp();
  if (k === 'escape' && dialog) { if (dialog.choices) closeDialogWith(null); else nextDialog(); }
  else if (k === 'escape') toggleHelp();
  if (k.startsWith('arrow') || k === ' ') e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
const tap = (id, fn) => $(id).addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); unlock(); fn(); });
function toggleHelp() { const h = $('helpcard'); h.style.display = h.style.display === 'block' ? 'none' : 'block'; }
$('hclose').addEventListener('click', toggleHelp);
$('hmenu').addEventListener('click', () => {
  saveTownState();
  if (typeof saveStory === 'function') saveStory();
  toggleHelp();
  if (embedded) toParent({ type: 'dc:save-exit' });
  else toast('Progress saved!', 'Your Story Mode progress is saved in this browser.');
}); $('bH').addEventListener('click', toggleHelp);
$('dialog').addEventListener('click', () => nextDialog());
tap('bE', () => act()); tap('bA', () => (dialog ? nextDialog() : attack())); tap('bQs', () => skill('q')); tap('bFs', () => skill('f')); tap('bP', () => drink()); tap('bC', () => openLook()); tap('bM', () => openBigMap());
const toWorld = (cx, cy) => ({ x: cx * dpr / zoom + Math.round(cam.x), y: cy * dpr / zoom + Math.round(cam.y) });
// Where the mouse points, so keyboard skills aim there too (null until the mouse is used).
let mouseAt = null;
// The monster closest to the cursor (within reach of it), for aim help and the target ring.
function aimTarget() {
  if (!mouseAt || touch) return null; const w = toWorld(mouseAt.x, mouseAt.y); let best = null, bd = 46;
  for (const m of mobs) { if (m.dead || m.leaving) continue; const d = Math.hypot(m.x - w.x, m.y - 12 - w.y); if (d < bd) { bd = d; best = m; } }
  return best;
}
const mouseAim = () => {
  if (!mouseAt) return undefined;
  const m = aimTarget(), w = m ? { x: m.x, y: m.y - 10 } : toWorld(mouseAt.x, mouseAt.y);
  return Math.atan2(w.y - (P.y - 18), w.x - P.x);
};
cv.addEventListener('mousemove', (e) => { mouseAt = { x: e.clientX, y: e.clientY }; });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('mousedown', (e) => {
  unlock(); mouseAt = { x: e.clientX, y: e.clientY };
  if (dialog) return nextDialog();
  if (e.button === 2) skill('q', mouseAim()); else if (e.button === 0) attack(mouseAim());
});
cv.addEventListener('touchstart', (e) => { unlock(); const t = e.changedTouches[0]; joy = { id: t.identifier, x0: t.clientX, y0: t.clientY, dx: 0, dy: 0 }; if (dialog) nextDialog(); }, { passive: true });
cv.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (joy && t.identifier === joy.id) { joy.dx = t.clientX - joy.x0; joy.dy = t.clientY - joy.y0; } }, { passive: true });
cv.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (joy && t.identifier === joy.id) joy = null; }, { passive: true });
function updateSkillUI(force) {
  const R = P.role && ROLES[P.role];
  const set = (id, name, cdk, dur) => {
    const el = $(id); if (!el) return;
    if (force) { el.querySelector('span').textContent = name; el.classList.toggle('lock', !R && cdk !== 'p'); el.style.setProperty('--rc', R ? R.hex : '#F2C14E'); paintIcon(el.querySelector('canvas'), cdk === 'p' ? ICONS.potion : R ? skillIcon(P.role, cdk) : (cdk === 'a' ? ICONS.coin && null : null)); }
    if (cdk !== 'p') { const p = R ? P.cds[cdk] / dur : 0; el.style.setProperty('--p', p * 100); el.classList.toggle('ready', !!R && p <= 0); const em = el.querySelector('em'); if (em) em.textContent = R && P.cds[cdk] > 0 ? P.cds[cdk].toFixed(1) + 's' : ''; }
  };
  set('skA', R ? R.sk[0] : 'Punch', 'a', R ? R.cd[0] : 1); set('skQ', R ? R.sk[1] : 'Locked', 'q', R ? R.cd[1] : 1); set('skF', R ? R.sk[2] : 'Locked', 'f', R ? R.cd[2] : 1); set('skP', 'Potion', 'p');
  if (force) {
    $('bQs').querySelector('small').textContent = 'Q'; $('bFs').querySelector('small').textContent = 'F';
    paintIcon($('bQs').querySelector('canvas'), R ? skillIcon(P.role, 'q') : null); paintIcon($('bFs').querySelector('canvas'), R ? skillIcon(P.role, 'f') : null);
    $('bQs').classList.toggle('lock', !R); $('bFs').classList.toggle('lock', !R); $('bA').firstChild.textContent = R ? 'Hit' : 'Punch';
    const wlv = typeof forgeWeaponLevel === 'function' ? forgeWeaponLevel() : 0;
    $('role').textContent = R ? (story.title ? story.title + ' · ' : '') + `${R.name} · ${R.wname}${wlv ? ' +' + wlv : ''}` : 'No weapon yet';
  }
  if (R) { $('bQs').style.setProperty('--p', P.cds.q / R.cd[1] * 100); $('bFs').style.setProperty('--p', P.cds.f / R.cd[2] * 100); $('bA').style.setProperty('--p', P.cds.a / R.cd[0] * 100); }
  $('skPn').textContent = 'x' + P.pots;
}
