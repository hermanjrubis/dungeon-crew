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

  // Stack the layers in order, swap the key colors for the chosen ones, then outline the whole figure.
  function compose(AV, ATLAS, lk, facing, f, canvas) {
    const c = canvas || document.createElement('canvas'); c.width = FRAME_W; c.height = FRAME_H;
    const x = c.getContext('2d', { willReadFrequently: true });
    const g = lk.gender, acc = lk.acc || 'none', hat = lk.hat || 'none', hooded = hat === 'hood', fr = (p) => `${p}|${acc}|${facing}|${f}`;
    const order = [acc !== 'none' && fr('accB'), !hooded && `hairB|${lk.hair}|${facing}`, `body|${g}|${facing}|${f}`, `fit|${g}|${lk.fit}|${facing}|${f}`, `head|${facing}`,
      facing !== 'up' && `eyes|${lk.eyes}|${facing}`, lk.beard && facing !== 'up' && `beard|${facing}`, acc !== 'none' && fr('accM'),
      (!hooded || facing !== 'up') && `hairF|${lk.hair}|${facing}`, lk.face && lk.face !== 'none' && facing !== 'up' && `face|${lk.face}|${facing}`, hat !== 'none' && `hat|${hat}|${facing}`, acc !== 'none' && fr('accF')];
    for (const k of order) {
      if (!k || !(k in AV.index)) continue;
      const i = AV.index[k];
      const clipHair = hooded && k.startsWith('hairF|');
      if (clipHair) {
        // Keep only the bangs inside the hood opening so no hairstyle (afro, fluffy, spiky, mohawk, buns, etc.) pokes outside the hood.
        x.save();
        x.beginPath();
        if (facing === 'side') {
          x.rect(16, 11, 11, 14);
        } else {
          x.ellipse(17, 17.6, 10.2, 8.6, 0, 0, Math.PI * 2);
        }
        x.clip();
      }
      x.drawImage(ATLAS, (i % AV.cols) * 32, Math.floor(i / AV.cols) * 46, 32, 46, 1, 1, 32, 46);
      if (clipHair) x.restore();
    }
    const d = x.getImageData(0, 0, FRAME_W, FRAME_H), px = d.data;
    const base = { skin: lk.skin, hair: lk.hair_c, main: lk.main, trim: lk.trim, pants: lk.pants, boots: lk.boots, eye: lk.eye, acc: lk.acc_c || '#B8402E', hat: lk.hat_c || '#3A3446' }, memo = {};
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i + 3]) continue;
      const h = toHex([px[i], px[i + 1], px[i + 2]]).toUpperCase(), k = AV.keys[h]; if (!k || !base[k[0]]) continue;
      const o = memo[h] || (memo[h] = deriveChain(base[k[0]], k[1])); px[i] = o[0]; px[i + 1] = o[1]; px[i + 2] = o[2];
    }
    const solid = new Uint8Array(FRAME_W * FRAME_H); for (let i = 0; i < solid.length; i++) solid[i] = px[i * 4 + 3] ? 1 : 0;
    for (let y = 0; y < FRAME_H; y++) for (let xx = 0; xx < FRAME_W; xx++) {
      const i = y * FRAME_W + xx; if (solid[i]) continue;
      if ((xx > 0 && solid[i - 1]) || (xx < FRAME_W - 1 && solid[i + 1]) || (y > 0 && solid[i - FRAME_W]) || (y < FRAME_H - 1 && solid[i + FRAME_W])) {
        px[i * 4] = 26; px[i * 4 + 1] = 18; px[i * 4 + 2] = 14; px[i * 4 + 3] = 255;
      }
    }
    x.putImageData(d, 0, 0); return c;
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
