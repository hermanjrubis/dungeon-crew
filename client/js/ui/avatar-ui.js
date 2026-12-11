// Shared avatar renderer + Multiplayer Lobby Avatar Customizer.
// Uses the exact same avatar atlas, weapon sheet, presets and localStorage key ('eldmere-look4')
// as Story Mode (Eldmere), so your hero looks identical in Story, Multiplayer Lobby, Dungeon, Shop, and Results.
(function () {
  const PAL = {
    skin: ['#FBE3CF', '#F5D3B5', '#F2C9A0', '#E3AE82', '#D29A6C', '#C98E62', '#A86F4A', '#8A5638', '#6A3F28', '#4E2D1E'],
    hair_c: ['#1E1A22', '#3A2A22', '#4A2E1E', '#7A4A2A', '#B87A3A', '#E8C26A', '#F4EBD2', '#C8C4D0', '#C8452E', '#E58FB8', '#B85AC8', '#7A5AC8', '#3E7AC8', '#3EA88E'],
    eye: ['#3A2A1E', '#6A4A2A', '#3E7AC8', '#3EA88E', '#7A5AC8', '#C8452E', '#E8A02E', '#8A8A9A'],
    main: ['#3E6AB8', '#2E4A8A', '#B8402E', '#7A2A3A', '#3E8A4E', '#2E5A3A', '#7A4EA8', '#C88A2E', '#2E8A8A', '#5A5A6A', '#3A3446', '#E8E4DA', '#8A94AE', '#E58FB8'],
    trim: ['#E8C26A', '#F4F0E8', '#C8452E', '#3E7AC8', '#1E1A22', '#3EA88E', '#8A5A34', '#B85AC8'],
    pants: ['#3A3452', '#2A2A34', '#5A3A24', '#4A5A7A', '#6A6A52', '#E8E4DA'],
    boots: ['#5A3A24', '#2A2230', '#8A5A34', '#4A4A5A', '#7A2A2A'],
    acc_c: ['#B8402E', '#2E4A8A', '#3A3446', '#E8C26A', '#3E8A4E', '#7A4EA8', '#E8E4F0', '#E58FB8'],
    hat_c: ['#3A3446', '#C8302A', '#3E6AB8', '#F4F0E8', '#E8C26A', '#2E6A6A', '#7A4EA8', '#E58FB8'],
  };

  const NAMES = {
    spiky: 'Spiky', short: 'Short', messy: 'Messy', swept: 'Swept', fluffy: 'Fluffy', wolf: 'Wolf cut',
    curly: 'Curly', mohawk: 'Mohawk', parted: 'Parted', topknot: 'Top knot', wavy: 'Wavy', hime: 'Princess cut', spacebuns: 'Space buns', curls: 'Big curls',
    ninja: 'Ninja', jacket: 'Jacket', overalls: 'Overalls', kimono: 'Kimono', sailor: 'Sailor',
    long: 'Long', bob: 'Bob', twintails: 'Twin tails', ponytail: 'Ponytail', sidetail: 'Side tail', bun: 'Bun', braid: 'Braid', pixie: 'Pixie',
    round: 'Round', sparkle: 'Sparkle', sharp: 'Sharp', happy: 'Happy', sleepy: 'Sleepy',
    tunic: 'Tunic', armor: 'Armor', robe: 'Robe', coat: 'Long coat', hoodie: 'Hoodie', ranger: 'Ranger', vest: 'Vest', noble: 'Noble', dress: 'Dress', battle: 'Battle skirt',
    none: 'None', cape: 'Cape', scarf: 'Scarf', beanie: 'Beanie', bandana: 'Bandana', hood: 'Hood', cap: 'Cap', cat: 'Cat ears',
    afro: 'Afro', buzz: 'Buzz cut', undercut: 'Undercut', longtail: 'Long tail', drills: 'Drill curls', fierce: 'Fierce', wide: 'Wide',
    crown: 'Crown', witch: 'Witch hat', helmet: 'Helmet', headband: 'Headband', flower: 'Flower', glasses: 'Glasses', eyepatch: 'Eye patch', mask: 'Cloth mask',
  };

  const PRESETS = {
    boy: [
      ['Squire', { hair: 'spiky', hair_c: '#C8452E', eyes: 'sharp', fit: 'armor', main: '#8A94AE', trim: '#E8C26A', acc: 'cape', acc_c: '#2E4A8A', hat: 'none', hat_c: '#3A3446', skin: '#F2C9A0', eye: '#3E7AC8', pants: '#3A3452', boots: '#5A3A24' }],
      ['Ranger', { hair: 'messy', hair_c: '#7A4A2A', eyes: 'sharp', fit: 'ranger', main: '#3E8A4E', trim: '#8A5A34', acc: 'none', acc_c: '#2E5A3A', hat: 'hood', hat_c: '#2E6A6A', skin: '#D29A6C', eye: '#3EA88E', pants: '#5A3A24', boots: '#2A2230' }],
      ['Scholar', { hair: 'swept', hair_c: '#E8C26A', eyes: 'round', fit: 'robe', main: '#2E4A8A', trim: '#E8C26A', acc: 'none', acc_c: '#B8402E', hat: 'none', hat_c: '#3A3446', skin: '#F5D3B5', eye: '#7A5AC8', pants: '#3A3452', boots: '#5A3A24' }],
      ['Drifter', { hair: 'wolf', hair_c: '#1E1A22', eyes: 'sharp', fit: 'coat', main: '#3A3446', trim: '#F4F0E8', acc: 'scarf', acc_c: '#B8402E', hat: 'none', hat_c: '#3A3446', skin: '#E3AE82', eye: '#C8452E', pants: '#2A2A34', boots: '#2A2230' }],
      ['Street', { hair: 'spiky', hair_c: '#3EA8A8', eyes: 'round', fit: 'hoodie', main: '#7A4EA8', trim: '#F4F0E8', acc: 'none', acc_c: '#B8402E', hat: 'beanie', hat_c: '#3A3446', skin: '#F2C9A0', eye: '#3EA88E', pants: '#4A5A7A', boots: '#E8E4DA' }],
      ['Noble', { hair: 'short', hair_c: '#F4EBD2', eyes: 'sparkle', fit: 'noble', main: '#7A2A3A', trim: '#E8C26A', acc: 'cape', acc_c: '#7A2A3A', hat: 'none', hat_c: '#3A3446', skin: '#FBE3CF', eye: '#3E7AC8', pants: '#E8E4DA', boots: '#2A2230' }],
      ['Smith', { hair: 'fluffy', hair_c: '#E8C26A', eyes: 'happy', fit: 'vest', main: '#5A3A24', trim: '#E8E4DA', acc: 'none', acc_c: '#B8402E', hat: 'bandana', hat_c: '#C8302A', skin: '#8A5638', eye: '#6A4A2A', pants: '#6A6A52', boots: '#8A5A34' }],
      ['Rookie', { hair: 'short', hair_c: '#C8452E', eyes: 'round', fit: 'tunic', main: '#B8402E', trim: '#E8C26A', acc: 'none', acc_c: '#B8402E', hat: 'cap', hat_c: '#3E6AB8', skin: '#F2C9A0', eye: '#3E7AC8', pants: '#3A3452', boots: '#5A3A24' }],
    ],
    girl: [
      ['Sunny', { hair: 'long', hair_c: '#4A2E1E', eyes: 'sparkle', fit: 'dress', main: '#B8402E', trim: '#F4F0E8', acc: 'none', acc_c: '#B8402E', hat: 'none', hat_c: '#3A3446', skin: '#F2C9A0', eye: '#3EA88E', pants: '#3A3452', boots: '#5A3A24' }],
      ['Valkyrie', { hair: 'ponytail', hair_c: '#E8C26A', eyes: 'sharp', fit: 'armor', main: '#8A94AE', trim: '#3E7AC8', acc: 'cape', acc_c: '#2E4A8A', hat: 'none', hat_c: '#3A3446', skin: '#F5D3B5', eye: '#3E7AC8', pants: '#3A3452', boots: '#4A4A5A' }],
      ['Kitty', { hair: 'twintails', hair_c: '#E58FB8', eyes: 'sparkle', fit: 'battle', main: '#3E8A4E', trim: '#E8C26A', acc: 'none', acc_c: '#B8402E', hat: 'cat', hat_c: '#F4F0E8', skin: '#FBE3CF', eye: '#C8452E', pants: '#3A3452', boots: '#5A3A24' }],
      ['Shadow', { hair: 'long', hair_c: '#2A2430', eyes: 'sharp', fit: 'coat', main: '#2A2430', trim: '#5A5A6A', acc: 'scarf', acc_c: '#B8402E', hat: 'none', hat_c: '#3A3446', skin: '#F2C9A0', eye: '#3A3A4A', pants: '#2A2A34', boots: '#2A2230' }],
      ['Bandit', { hair: 'long', hair_c: '#4A3AB8', eyes: 'happy', fit: 'ranger', main: '#6A5A9A', trim: '#E8C26A', acc: 'none', acc_c: '#B8402E', hat: 'bandana', hat_c: '#C8302A', skin: '#E3AE82', eye: '#7A5AC8', pants: '#3A3452', boots: '#5A3A24' }],
      ['Mystic', { hair: 'bob', hair_c: '#2E4EA8', eyes: 'happy', fit: 'robe', main: '#2A2430', trim: '#E8C26A', acc: 'none', acc_c: '#B8402E', hat: 'hood', hat_c: '#3E6AB8', skin: '#F5D3B5', eye: '#3E7AC8', pants: '#3A3452', boots: '#5A3A24' }],
      ['Frost', { hair: 'sidetail', hair_c: '#F4EBD2', eyes: 'round', fit: 'tunic', main: '#3E6AB8', trim: '#F4F0E8', acc: 'cape', acc_c: '#E8E4F0', hat: 'none', hat_c: '#3A3446', skin: '#FBE3CF', eye: '#3EA88E', pants: '#3A3452', boots: '#5A3A24' }],
      ['Bloom', { hair: 'bun', hair_c: '#B87A3A', eyes: 'sparkle', fit: 'hoodie', main: '#E8E4DA', trim: '#E58FB8', acc: 'none', acc_c: '#B8402E', hat: 'none', hat_c: '#3A3446', skin: '#C98E62', eye: '#3EA88E', pants: '#E58FB8', boots: '#E8E4DA' }],
    ],
  };

  const DEFAULT_STATE = () => ({ gender: 'boy', boy: { ...PRESETS.boy[0][1] }, girl: { ...PRESETS.girl[0][1] } });
  const DEFAULT_LOOK = () => ({ gender: 'boy', ...PRESETS.boy[0][1] });

  function loadLookState() {
    try {
      const L = JSON.parse(localStorage.getItem('eldmere-look4'));
      if (L && (L.gender === 'boy' || L.gender === 'girl') && L[L.gender]) {
        return {
          gender: L.gender,
          boy: { ...PRESETS.boy[0][1], ...(L.boy || {}) },
          girl: { ...PRESETS.girl[0][1], ...(L.girl || {}) },
        };
      }
    } catch (e) { /* ignore */ }
    return DEFAULT_STATE();
  }

  function savedLook() {
    const L = loadLookState();
    return { gender: L.gender, ...L[L.gender] };
  }

  function saveLookState(state) {
    try {
      localStorage.setItem('eldmere-look4', JSON.stringify(state));
      localStorage.setItem('eldmere-look-made', 'true');
    } catch (e) { /* ignore */ }
  }

  // Load town/data/avatar.json once and cache decoded atlas + weapons images.
  let AV = null, ATLAS = null, WEAP = null, loadPromise = null;
  const urlCache = new Map();
  const waiters = [];

  const loadImage = (src) => new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });

  function ensureLoaded() {
    if (AV && ATLAS && WEAP) return Promise.resolve(true);
    if (!loadPromise) {
      loadPromise = fetch('town/data/avatar.json')
        .then((r) => r.json())
        .then(async (data) => {
          const [atlas, weap] = await Promise.all([
            loadImage('data:image/png;base64,' + data.atlas),
            loadImage('data:image/png;base64,' + data.weapons),
          ]);
          AV = data;
          ATLAS = atlas;
          WEAP = weap;
          for (const fn of waiters.splice(0)) fn();
          return true;
        })
        .catch(() => false);
    }
    return loadPromise;
  }

  // Start preloading right away so Lobby & Dungeon portraits are instant.
  ensureLoaded();

  function renderCanvas(look, heroClass, opts = {}) {
    if (!AV || !ATLAS || !WEAP || !window.DC || !DC.avatar) return null;
    const lk = look || DEFAULT_LOOK();
    const fc = opts.face || 'down';
    const frame = opts.frame || 0;
    const withWeapon = opts.withWeapon !== false;
    const portrait = !!opts.portrait;
    const body = DC.avatar.compose(AV, ATLAS, lk, fc, frame);
    if (portrait) {
      const c = document.createElement('canvas');
      c.width = 24; c.height = 24;
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      x.drawImage(body, 5, 2, 24, 24, 0, 0, 24, 24);
      return c;
    }
    // Full avatar (34x48) padded to 52x56 so weapon never clips.
    const c = document.createElement('canvas');
    c.width = 52; c.height = 56;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    const ox = 9, oy = 4;
    const wn = withWeapon && heroClass ? (DC.avatar.CLASS_WEAPON[heroClass] || 'sword') : null;
    const g = lk.gender || 'boy';
    const drawWeap = () => {
      if (!wn || !AV.wpiv[wn]) return;
      const [wi, px, py] = AV.wpiv[wn];
      const h = AV.hands[`${g}|${fc}|${frame}`] || AV.hands[`boy|${fc}|${frame}`];
      const ix = fc === 'down' ? 0 : fc === 'side' ? 1 : 2;
      const ang = (DC.avatar.WIDLE[wn] && DC.avatar.WIDLE[wn][ix]) || 0;
      x.save();
      x.translate(ox + h[0] + 1, oy + h[1] + 1);
      x.rotate(ang);
      x.drawImage(WEAP, wi * 24, 0, 24, 24, -px, -py, 24, 24);
      x.restore();
    };
    const behind = fc === 'up';
    if (behind) drawWeap();
    x.drawImage(body, ox, oy);
    if (!behind) drawWeap();
    return c;
  }

  function dataUrl(look, heroClass, opts = {}) {
    const lk = look || DEFAULT_LOOK();
    const key = JSON.stringify([lk, heroClass || '', opts.face || 'down', opts.frame || 0, opts.withWeapon !== false, !!opts.portrait]);
    if (urlCache.has(key)) return urlCache.get(key);
    const cv = renderCanvas(lk, heroClass, opts);
    if (!cv) return null;
    const url = cv.toDataURL();
    if (urlCache.size > 160) urlCache.clear();
    urlCache.set(key, url);
    return url;
  }

  function applyToImg(imgEl, look, heroClass, opts = {}) {
    if (!imgEl) return;
    const paint = () => {
      const url = dataUrl(look, heroClass, opts);
      if (url) {
        imgEl.src = url;
        imgEl.style.imageRendering = 'pixelated';
      }
    };
    if (AV && ATLAS && WEAP) paint();
    else { waiters.push(paint); ensureLoaded(); }
  }

  // ---------- Lobby Avatar Customizer Modal ----------
  const CATS = [['ready', 'Presets'], ['hair', 'Hair'], ['face', 'Face'], ['outfit', 'Outfit'], ['extra', 'Hat & extras']];
  let editorState = null;
  let editorCat = 'ready';
  let editorHero = 'knight';
  let editorOnSave = null;
  let editorRaf = 0;
  let editorT = 0;

  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function crop(src, sx, sy, sw, sh, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
    return c;
  }

  function renderEditor() {
    if (!AV || !ATLAS || !editorState) return;
    const modal = document.getElementById('avatar-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    const g = editorState.gender;
    const lk = { gender: g, ...editorState[g] };
    const v = (over) => ({ ...lk, ...over });

    for (const b of modal.querySelectorAll('.av-gtab')) b.classList.toggle('on', b.dataset.g === g);
    const catsEl = document.getElementById('av-cats');
    catsEl.innerHTML = '';
    for (const [k, label] of CATS) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.dataset.cat = k;
      if (k === editorCat) b.className = 'on';
      catsEl.append(b);
    }

    const box = document.getElementById('av-opts');
    box.innerHTML = '';
    const makeRow = (title, content) => {
      const r = document.createElement('div'); r.className = 'av-row';
      const b = document.createElement('span'); b.className = 'label'; b.textContent = title;
      r.append(b, content); return r;
    };
    const makeOpts = (nodes) => { const w = document.createElement('div'); w.className = 'av-grid'; w.append(...nodes); return w; };
    const iconBtn = (field, value, label, canvas, on, tall) => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'av-ic' + (on ? ' on' : '') + (tall ? ' tall' : '');
      b.dataset.f = field; b.dataset.v = value;
      b.append(canvas);
      const s = document.createElement('span'); s.textContent = label; b.append(s);
      return b;
    };
    const swatches = (field, list) => {
      const w = document.createElement('div'); w.className = 'av-grid';
      for (const hex of list) {
        const b = document.createElement('button'); b.type = 'button';
        b.className = 'av-sw' + (editorState[g][field] === hex ? ' on' : '');
        b.dataset.f = field; b.dataset.v = hex; b.style.background = hex;
        b.setAttribute('aria-label', field + ' ' + hex);
        w.append(b);
      }
      return w;
    };

    if (editorCat === 'ready') {
      box.append(makeRow(g === 'boy' ? 'Boy presets' : 'Girl presets', makeOpts(
        PRESETS[g].map(([name, p], i) => iconBtn('preset', i, name, DC.avatar.compose(AV, ATLAS, { gender: g, ...p }, 'down', 0), JSON.stringify(p) === JSON.stringify(editorState[g]), true))
      )));
    } else if (editorCat === 'hair') {
      const list = g === 'boy' ? AV.boyHair : AV.girlHair;
      box.append(makeRow('Hairstyle', makeOpts(list.map((h) => iconBtn('hair', h, NAMES[h] || h, crop(DC.avatar.compose(AV, ATLAS, v({ hair: h, hat: 'none' }), 'down', 0), 3, 0, 28, 28, 28, 28), lk.hair === h)))));
      box.append(makeRow('Hair color', swatches('hair_c', PAL.hair_c)));
    } else if (editorCat === 'face') {
      box.append(makeRow('Eyes', makeOpts(AV.eyes.map((e) => iconBtn('eyes', e, NAMES[e] || e, crop(DC.avatar.compose(AV, ATLAS, v({ eyes: e }), 'down', 0), 6, 10, 22, 14, 22, 14), lk.eyes === e)))));
      box.append(makeRow('Eye color', swatches('eye', PAL.eye)));
      box.append(makeRow('Skin tone', swatches('skin', PAL.skin)));
      box.append(makeRow('Face accessory', makeOpts(AV.faces.map((f) => iconBtn('face', f, NAMES[f] || f, crop(DC.avatar.compose(AV, ATLAS, v({ face: f }), 'down', 0), 3, 6, 28, 22, 28, 22), (lk.face || 'none') === f)))));
    } else if (editorCat === 'outfit') {
      const list = g === 'boy' ? AV.boyFits : AV.girlFits;
      box.append(makeRow('Outfit', makeOpts(list.map((f) => iconBtn('fit', f, NAMES[f] || f, DC.avatar.compose(AV, ATLAS, v({ fit: f }), 'down', 0), lk.fit === f, true)))));
      box.append(makeRow('Main color', swatches('main', PAL.main)));
      box.append(makeRow('Trim color', swatches('trim', PAL.trim)));
      box.append(makeRow('Pants', swatches('pants', PAL.pants)));
      box.append(makeRow('Boots', swatches('boots', PAL.boots)));
    } else if (editorCat === 'extra') {
      box.append(makeRow('Hat', makeOpts(AV.hats.map((h) => iconBtn('hat', h, NAMES[h] || h, crop(DC.avatar.compose(AV, ATLAS, v({ hat: h }), 'down', 0), 1, 0, 32, 30, 32, 30), lk.hat === h)))));
      if (lk.hat !== 'none') box.append(makeRow('Hat color', swatches('hat_c', PAL.hat_c)));
      box.append(makeRow('Cape or scarf', makeOpts(AV.accs.map((a) => iconBtn('acc', a, NAMES[a] || a, DC.avatar.compose(AV, ATLAS, v({ acc: a }), a === 'cape' ? 'side' : 'down', 0), lk.acc === a, true)))));
      if (lk.acc !== 'none') box.append(makeRow('Cape or scarf color', swatches('acc_c', PAL.acc_c)));
    }
  }

  function tickPreview(ts) {
    const modal = document.getElementById('avatar-modal');
    if (!modal || modal.classList.contains('hidden')) { editorRaf = 0; return; }
    editorT = ts / 1000;
    const cv = document.getElementById('av-preview');
    if (cv && AV && ATLAS && editorState) {
      const seq = ['down', 'side', 'up', 'left'];
      const dir = seq[Math.floor(editorT / 1.5) % 4];
      const f = [1, 0, 2, 0][Math.floor(editorT / 0.16) % 4];
      const lk = { gender: editorState.gender, ...editorState[editorState.gender] };
      const frameCv = renderCanvas(lk, editorHero, { face: dir === 'left' ? 'side' : dir, frame: f, withWeapon: true });
      const x = cv.getContext('2d');
      x.clearRect(0, 0, cv.width, cv.height);
      x.imageSmoothingEnabled = false;
      if (frameCv) {
        if (dir === 'left') { x.save(); x.translate(cv.width, 0); x.scale(-1, 1); x.drawImage(frameCv, 0, 0, cv.width, cv.height); x.restore(); }
        else x.drawImage(frameCv, 0, 0, cv.width, cv.height);
      }
    }
    editorRaf = requestAnimationFrame(tickPreview);
  }

  function closeEditor(save) {
    const modal = document.getElementById('avatar-modal');
    if (modal) modal.classList.add('hidden');
    if (editorRaf) { cancelAnimationFrame(editorRaf); editorRaf = 0; }
    if (save && editorState) {
      saveLookState(editorState);
      const flat = { gender: editorState.gender, ...editorState[editorState.gender] };
      if (editorOnSave) editorOnSave(flat);
    }
  }

  let wired = false;
  function wireEditor() {
    if (wired) return;
    wired = true;
    const modal = document.getElementById('avatar-modal');
    if (!modal) return;
    modal.addEventListener('click', (e) => { if (e.target === modal) closeEditor(false); });
    document.getElementById('av-gtabs').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || !editorState) return;
      editorState.gender = b.dataset.g; renderEditor();
    });
    document.getElementById('av-cats').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      editorCat = b.dataset.cat; renderEditor();
    });
    document.getElementById('av-opts').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || !editorState) return;
      const g = editorState.gender;
      if (b.dataset.f === 'preset') editorState[g] = { ...PRESETS[g][+b.dataset.v][1] };
      else editorState[g][b.dataset.f] = b.dataset.v;
      if (window.Sound) Sound.play('click');
      renderEditor();
    });
    document.getElementById('av-rand').addEventListener('click', () => {
      if (!AV || !editorState) return;
      const g = editorState.gender;
      editorState[g] = {
        hair: pick(g === 'boy' ? AV.boyHair : AV.girlHair),
        eyes: pick(AV.eyes),
        face: Math.random() < 0.75 ? 'none' : pick(AV.faces),
        fit: pick(g === 'boy' ? AV.boyFits : AV.girlFits),
        acc: pick(AV.accs),
        hat: Math.random() < 0.5 ? 'none' : pick(AV.hats),
        hat_c: pick(PAL.hat_c),
        skin: pick(PAL.skin),
        hair_c: pick(PAL.hair_c),
        eye: pick(PAL.eye),
        main: pick(PAL.main),
        trim: pick(PAL.trim),
        pants: pick(PAL.pants),
        boots: pick(PAL.boots),
        acc_c: pick(PAL.acc_c),
      };
      if (window.Sound) Sound.play('click');
      renderEditor();
    });
    document.getElementById('av-cancel').addEventListener('click', () => closeEditor(false));
    document.getElementById('av-done').addEventListener('click', () => closeEditor(true));
  }

  async function openEditor(heroClass, onSave) {
    wireEditor();
    await ensureLoaded();
    editorState = loadLookState();
    editorHero = heroClass || 'knight';
    editorOnSave = onSave;
    editorCat = 'ready';
    const modal = document.getElementById('avatar-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    if (window.Sound) Sound.play('click');
    renderEditor();
    if (!editorRaf) editorRaf = requestAnimationFrame(tickPreview);
  }

  window.AvatarUI = {
    PRESETS, PAL, NAMES,
    DEFAULT_LOOK, loadLookState, savedLook, saveLookState,
    ensureLoaded, renderCanvas, dataUrl, applyToImg, openEditor, closeEditor,
  };
})();
