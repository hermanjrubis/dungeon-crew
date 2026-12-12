// The layered avatar (hair, eyes, outfit, hat, cape...) that players design in the town.
// Both the town page and the dungeon draw heroes with it. Data comes from
// client/town/data/avatar.json: an atlas of 32x46 layer pieces, color keys and hand spots.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.DC = root.DC || {}; root.DC.avatar = factory(); }
})(this, function () {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toHex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  const mixc = (a, b, k) => { const A = hexRgb(a), B = hexRgb(b); return A.map((v, i) => clamp(Math.round(v + (B[i] - v) * k), 0, 255)); };
  const deriveChain = (base, chain) => { let c = hexRgb(base); for (const [op, k] of chain) c = mixc(toHex(c), op === 'dark' ? '#0A0610' : '#FFFFFF', k); return c; };

  const FRAME_W = 34, FRAME_H = 48, FEET = [17, 45];   // one frame, and where the feet are in it
  const FACINGS = ['down', 'side', 'up'];

  // Fixed (non-recolored) sprite colors in the atlas (eyes, outlines, blush, gems, mask, glints).
  // Used for Voronoi key matching so mobile P3 displays, GPU color management, and Brave canvas
  // farbling can NEVER leave raw chroma-key pixels (like bright green #20E030) un-recolored.
  const FIXED_RGB = [
    '#1D1623', '#231C29', '#241A2E', '#26212F', '#2A2230', '#3A3446', '#4A4458', '#5F5964',
    '#8B283B', '#917234', '#928E8D', '#BF9840', '#C1BDB8', '#C8302A', '#E85A4A', '#E8C26A',
    '#EE4050', '#F0A0B8', '#F4F0E8', '#F5D07A', '#F6E7A6', '#F7F4EE', '#FFFFFF'
  ].map(hexRgb);

  const atlasCache = typeof WeakMap === 'function' ? new WeakMap() : null;

  // Decode the atlas image ONCE into a device-proof key-index grid + raw RGBA buffer.
  // Doing pixel blitting + binary integer hood clipping in JS eliminates both canvas clip()
  // anti-aliasing green fringes AND per-frame getImageData() Brave farbling / P3 color drift.
  function getAtlasData(AV, ATLAS) {
    if (atlasCache && atlasCache.has(ATLAS)) return atlasCache.get(ATLAS);
    const aw = ATLAS.naturalWidth || ATLAS.width;
    const ah = ATLAS.naturalHeight || ATLAS.height;
    const sc = document.createElement('canvas');
    sc.width = aw; sc.height = ah;
    let sx = null;
    try { sx = sc.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); } catch (e) { /* older browsers */ }
    if (!sx) sx = sc.getContext('2d', { willReadFrequently: true });
    sx.imageSmoothingEnabled = false;
    sx.drawImage(ATLAS, 0, 0);
    const rgba = sx.getImageData(0, 0, aw, ah).data;

    // Build exact lookup map + RGB table for tolerant Voronoi fallback.
    const keyEntries = [];
    const exactMap = new Map();
    for (const [hex, spec] of Object.entries(AV.keys)) {
      const rgb = hexRgb(hex);
      const id = keyEntries.length;
      keyEntries.push({ rgb, slot: spec[0], chain: spec[1] });
      exactMap.set((rgb[0] << 16) | (rgb[1] << 8) | rgb[2], id);
    }

    const total = aw * ah;
    const keyIdx = new Int16Array(total); // -1 = transparent, -2 = fixed color, >=0 = keyEntries index
    const classifyMemo = new Map();
    const MAX_KEY_SQ = 34 * 34;

    for (let p = 0; p < total; p++) {
      const a = rgba[p * 4 + 3];
      if (a < 128) { keyIdx[p] = -1; continue; }
      const r = rgba[p * 4], g = rgba[p * 4 + 1], b = rgba[p * 4 + 2];
      const packed = (r << 16) | (g << 8) | b;
      let cls = classifyMemo.get(packed);
      if (cls === undefined) {
        const ex = exactMap.get(packed);
        if (ex !== undefined) {
          cls = ex;
        } else {
          let bestK = -1, bestKD = MAX_KEY_SQ + 1;
          for (let j = 0; j < keyEntries.length; j++) {
            const kr = keyEntries[j].rgb;
            const dr = r - kr[0], dg = g - kr[1], db = b - kr[2];
            const d2 = dr * dr + dg * dg + db * db;
            if (d2 < bestKD) { bestKD = d2; bestK = j; }
          }
          let bestFD = 999999;
          for (let j = 0; j < FIXED_RGB.length; j++) {
            const fr = FIXED_RGB[j];
            const dr = r - fr[0], dg = g - fr[1], db = b - fr[2];
            const d2 = dr * dr + dg * dg + db * db;
            if (d2 < bestFD) bestFD = d2;
          }
          // Classify as chroma-key if closer to a key color than any fixed color and within tolerance.
          cls = (bestK >= 0 && bestKD <= MAX_KEY_SQ && bestKD < bestFD) ? bestK : -2;
        }
        classifyMemo.set(packed, cls);
      }
      keyIdx[p] = cls;
    }

    const entry = { aw, ah, rgba, keyIdx, keyEntries };
    if (atlasCache) atlasCache.set(ATLAS, entry);
    return entry;
  }

  // Stack the layers in order, swap the key colors for the chosen ones, then outline the whole figure.
  function compose(AV, ATLAS, lk, facing, f, canvas) {
    const c = canvas || document.createElement('canvas'); c.width = FRAME_W; c.height = FRAME_H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingEnabled = false;
    const g = lk.gender, acc = lk.acc || 'none', hat = lk.hat || 'none', hooded = hat === 'hood', fr = (p) => `${p}|${acc}|${facing}|${f}`;
    const order = [acc !== 'none' && fr('accB'), !hooded && `hairB|${lk.hair}|${facing}`, `body|${g}|${facing}|${f}`, `fit|${g}|${lk.fit}|${facing}|${f}`, `head|${facing}`,
      facing !== 'up' && `eyes|${lk.eyes}|${facing}`, lk.beard && facing !== 'up' && `beard|${facing}`, acc !== 'none' && fr('accM'),
      (!hooded || facing !== 'up') && `hairF|${lk.hair}|${facing}`, lk.face && lk.face !== 'none' && facing !== 'up' && `face|${lk.face}|${facing}`, hat !== 'none' && `hat|${hat}|${facing}`, acc !== 'none' && fr('accF')];

    const ad = getAtlasData(AV, ATLAS);
    const { aw, rgba, keyIdx, keyEntries } = ad;
    const base = { skin: lk.skin, hair: lk.hair_c, main: lk.main, trim: lk.trim, pants: lk.pants, boots: lk.boots, eye: lk.eye, acc: lk.acc_c || '#B8402E', hat: lk.hat_c || '#3A3446' };
    const pal = new Array(keyEntries.length);

    const imgData = x.createImageData(FRAME_W, FRAME_H);
    const px = imgData.data;
    const solid = new Uint8Array(FRAME_W * FRAME_H);

    for (const k of order) {
      if (!k || !(k in AV.index)) continue;
      const idx = AV.index[k];
      const sx0 = (idx % AV.cols) * 32;
      const sy0 = Math.floor(idx / AV.cols) * 46;
      const clipHair = hooded && k.startsWith('hairF|');
      for (let ly = 0; ly < 46; ly++) {
        const dy = ly + 1;
        if (clipHair && facing === 'side' && (dy < 11 || dy >= 25)) continue;
        if (clipHair && facing !== 'side' && (dy < 9 || dy >= 26)) continue;
        const srcRow = (sy0 + ly) * aw + sx0;
        const dstRow = dy * FRAME_W + 1;
        for (let lx = 0; lx < 32; lx++) {
          const dx = lx + 1;
          if (clipHair) {
            if (facing === 'side') {
              if (dx < 16 || dx >= 27) continue;
            } else {
              const ex = (dx - 16.5) / 10.2, ey = (dy - 17.1) / 8.6;
              if (ex * ex + ey * ey > 1) continue;
            }
          }
          const sp = srcRow + lx;
          const cls = keyIdx[sp];
          if (cls === -1) continue;
          const dp = dstRow + lx;
          const di = dp * 4;
          if (cls >= 0) {
            let rgb = pal[cls];
            if (!rgb) {
              const ke = keyEntries[cls];
              rgb = base[ke.slot] ? deriveChain(base[ke.slot], ke.chain) : ke.rgb;
              pal[cls] = rgb;
            }
            px[di] = rgb[0]; px[di + 1] = rgb[1]; px[di + 2] = rgb[2]; px[di + 3] = 255;
          } else {
            const si = sp * 4;
            px[di] = rgba[si]; px[di + 1] = rgba[si + 1]; px[di + 2] = rgba[si + 2]; px[di + 3] = 255;
          }
          solid[dp] = 1;
        }
      }
    }

    for (let y = 0; y < FRAME_H; y++) for (let xx = 0; xx < FRAME_W; xx++) {
      const i = y * FRAME_W + xx; if (solid[i]) continue;
      if ((xx > 0 && solid[i - 1]) || (xx < FRAME_W - 1 && solid[i + 1]) || (y > 0 && solid[i - FRAME_W]) || (y < FRAME_H - 1 && solid[i + FRAME_W])) {
        px[i * 4] = 26; px[i * 4 + 1] = 18; px[i * 4 + 2] = 14; px[i * 4 + 3] = 255;
      }
    }
    x.putImageData(imgData, 0, 0); return c;
  }

  // All 12 frames (down, side, up x 4 walk frames) side by side on one canvas.
  function sheet(AV, ATLAS, lk) {
    const c = document.createElement('canvas'); c.width = FRAME_W * 12; c.height = FRAME_H;
    const x = c.getContext('2d'), tmp = document.createElement('canvas');
    FACINGS.forEach((fc, j) => { for (let f = 0; f < 4; f++) x.drawImage(compose(AV, ATLAS, lk, fc, f, tmp), (j * 4 + f) * FRAME_W, 0); });
    return c;
  }

  // Which way a hero looks for an aim angle: down, side (flipped when left) or up.
  function facingOf(angle) {
    const a = Math.atan2(Math.sin(angle), Math.cos(angle));
    if (a > Math.PI / 4 && a < Math.PI * 3 / 4) return { fc: 'down', flip: false };
    if (a < -Math.PI / 4 && a > -Math.PI * 3 / 4) return { fc: 'up', flip: false };
    return { fc: 'side', flip: Math.abs(a) > Math.PI / 2 };
  }

  // Where the weapon rests when not attacking, by facing (radians).
  // Bow sprite is drawn with its curved limbs on the left (-x) and string on the right (+x), so +PI points it forward.
  const WIDLE = { sword: [0.35, 0.5, -0.35], wrench: [0.35, 0.5, -0.35], hammer: [0.55, 0.75, -0.55], staff: [0.1, 0.15, -0.1], holy: [0.1, 0.15, -0.1], bow: [Math.PI + 0.9, Math.PI, Math.PI / 2] };
  // The arc of a melee swing, by facing: from, to.
  const SWING = { down: [-0.5, 3.1], side: [-1.3, 2.6], up: [0.5, -3.0] };
  // Where a weapon rests on the back while walking (x, y on the 32x46 layer, angle), per facing.
  // Out of a fight the weapon is carried on the back, so it never crosses the face.
  const P = Math.PI;
  const BACK = {
    sword: { down: [25, 31, 0.5], side: [10, 31, -0.55], up: [7, 31, -0.5] },
    wrench: { down: [25, 31, 0.5], side: [10, 31, -0.55], up: [7, 31, -0.5] },
    hammer: { down: [25, 32, 0.4], side: [10, 32, -0.45], up: [7, 32, -0.4] },
    staff: { down: [25, 30, 0.45], side: [10, 30, -0.45], up: [7, 30, -0.45] },
    holy: { down: [25, 30, 0.45], side: [10, 30, -0.45], up: [7, 30, -0.45] },
    bow: { down: [22, 31, 0.6], side: [10, 31, -0.5], up: [10, 31, -0.6] }
  };
  const CLASS_WEAPON = { knight: 'sword', archer: 'bow', mage: 'staff', warden: 'hammer', engineer: 'wrench', cleric: 'holy' };

  // A ready-made look per class, for heroes who never visited the town.
  const DEFAULT_LOOKS = {
    knight: { gender: 'boy', hair: 'spiky', hair_c: '#C8452E', eyes: 'sharp', fit: 'armor', main: '#8A94AE', trim: '#E8C26A', acc: 'cape', acc_c: '#2E4A8A', hat: 'none', hat_c: '#3A3446', skin: '#F2C9A0', eye: '#3E7AC8', pants: '#3A3452', boots: '#5A3A24' },
    archer: { gender: 'boy', hair: 'messy', hair_c: '#7A4A2A', eyes: 'sharp', fit: 'ranger', main: '#3E8A4E', trim: '#8A5A34', acc: 'none', acc_c: '#2E5A3A', hat: 'hood', hat_c: '#2E6A6A', skin: '#D29A6C', eye: '#3EA88E', pants: '#5A3A24', boots: '#2A2230' },
    mage: { gender: 'boy', hair: 'swept', hair_c: '#E8C26A', eyes: 'round', fit: 'robe', main: '#2E4A8A', trim: '#E8C26A', acc: 'none', acc_c: '#B8402E', hat: 'none', hat_c: '#3A3446', skin: '#F5D3B5', eye: '#7A5AC8', pants: '#3A3452', boots: '#5A3A24' },
    warden: { gender: 'boy', hair: 'fluffy', hair_c: '#E8C26A', eyes: 'happy', fit: 'vest', main: '#5A3A24', trim: '#E8E4DA', acc: 'none', acc_c: '#B8402E', hat: 'bandana', hat_c: '#C8302A', skin: '#8A5638', eye: '#6A4A2A', pants: '#6A6A52', boots: '#8A5A34' },
    engineer: { gender: 'girl', hair: 'ponytail', hair_c: '#4A2E1E', eyes: 'happy', fit: 'ranger', main: '#C88A2E', trim: '#3A3446', acc: 'none', acc_c: '#B8402E', hat: 'bandana', hat_c: '#3E6AB8', skin: '#E3AE82', eye: '#6A4A2A', pants: '#4A5A7A', boots: '#2A2230' },
    cleric: { gender: 'girl', hair: 'long', hair_c: '#E8E4DA', eyes: 'happy', fit: 'robe', main: '#F4F0E8', trim: '#7AC8F0', acc: 'none', acc_c: '#B8402E', hat: 'hood', hat_c: '#E8E4DA', skin: '#FBE3CF', eye: '#3E7AC8', pants: '#3A3452', boots: '#8A5A34' }
  };

  return { compose, sheet, facingOf, deriveChain, hexRgb, toHex, mixc, WIDLE, SWING, BACK, CLASS_WEAPON, DEFAULT_LOOKS, FRAME_W, FRAME_H, FEET, FACINGS };
});
