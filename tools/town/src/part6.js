
// ---------------- draw
const IM = {};
const NPC_LOOKS = {
  'Lolo Tomas': { gender: 'boy', hair: 'swept', hair_c: '#D8D4E0', beard: true, eyes: 'happy', fit: 'robe', main: '#7A5A3A', trim: '#E8C26A', pants: '#3A3452', boots: '#5A3A24', skin: '#D29A6C', eye: '#3A2A1E', acc: 'none', hat: 'none' },
  'Guildmaster Maren': { gender: 'girl', hair: 'bob', hair_c: '#3A2A3A', eyes: 'sharp', fit: 'armor', main: '#6A7A9A', trim: '#E8C26A', pants: '#2A2A34', boots: '#2A2230', skin: '#F2C9A0', eye: '#3E7AC8', acc: 'cape', acc_c: '#2E4A8A', hat: 'none' },
  'Brannoc': { gender: 'boy', hair: 'short', hair_c: '#3A2A22', beard: true, eyes: 'sharp', fit: 'vest', main: '#5A3A24', trim: '#C8C0B0', pants: '#4A4A5A', boots: '#2A2230', skin: '#A86F4A', eye: '#3A2A1E', acc: 'none', hat: 'bandana', hat_c: '#B8402E' },
  'Sister Lio': { gender: 'girl', hair: 'long', hair_c: '#E8E4DA', eyes: 'happy', fit: 'robe', main: '#F4F0E8', trim: '#7AC8F0', pants: '#3A3452', boots: '#8A5A34', skin: '#FBE3CF', eye: '#3E7AC8', acc: 'none', hat: 'hood', hat_c: '#DCD8EA' },
  'Vessa': { gender: 'girl', hair: 'ponytail', hair_c: '#C8452E', eyes: 'sharp', fit: 'coat', main: '#3A3446', trim: '#E8C26A', pants: '#2A2A34', boots: '#2A2230', skin: '#E3AE82', eye: '#3EA88E', acc: 'scarf', acc_c: '#7A4EA8', hat: 'none' },
  'Pip': { gender: 'boy', hair: 'messy', hair_c: '#E8C26A', eyes: 'sparkle', fit: 'hoodie', main: '#E89A3A', trim: '#F4F0E8', pants: '#4A5A7A', boots: '#E8E4DA', skin: '#F5D3B5', eye: '#3E7AC8', acc: 'none', hat: 'cap', hat_c: '#3E6AB8' },
  'Farmer Tess': { gender: 'girl', hair: 'braid', hair_c: '#B87A3A', eyes: 'round', fit: 'tunic', main: '#3E8A4E', trim: '#E8C26A', pants: '#6A6A52', boots: '#5A3A24', skin: '#C98E62', eye: '#6A4A2A', acc: 'none', hat: 'bandana', hat_c: '#E8E4DA' },
  'Old Fisher Ben': { gender: 'boy', hair: 'short', hair_c: '#9A9AA8', beard: true, eyes: 'sleepy', fit: 'hoodie', main: '#3E6AB8', trim: '#E8C26A', pants: '#3A3452', boots: '#2A2230', skin: '#E3AE82', eye: '#3A2A1E', acc: 'none', hat: 'beanie', hat_c: '#C8302A' },
  'Wandering Delver': { gender: 'boy', hair: 'wolf', hair_c: '#1E1A22', eyes: 'sharp', fit: 'ranger', main: '#4A3A2A', trim: '#8A5A34', pants: '#2A2A34', boots: '#2A2230', skin: '#C98E62', eye: '#C8452E', acc: 'cape', acc_c: '#3A3446', hat: 'hood', hat_c: '#3A3446' },
};
const WIDLE = { sword: [.35, .5, -.35], wrench: [.35, .5, -.35], hammer: [.55, .75, -.55], staff: [.1, .15, -.1], holy: [.1, .15, -.1], bow: [Math.PI + 0.9, Math.PI, Math.PI / 2] };
function weaponAngle(wn, fc, flip, an = P.anim) {
  const ix = fc === 'down' ? 0 : fc === 'side' ? 1 : 2;
  if (wn === 'bow') {
    // bow sprite faces left (-x) with string on right (+x); +PI points the curved limbs toward the target and string toward the archer
    const aim = an ? an.a : (mouseAim() ?? P.lastAim ?? FACE_A[P.face]);
    let th = aim; if (flip) th = Math.PI - th;
    return th + Math.PI;
  }
  if (!an || an.kind === 'punch') return WIDLE[wn][ix];
  const p = 1 - an.t / an.dur;
  if (an.kind === 'swing' || an.kind === 'smash') {
    const e = an.kind === 'smash' ? p * p : 1 - Math.pow(1 - p, 3), r = { down: [-.5, 3.1], side: [-1.3, 2.6], up: [.5, -3.0] }[fc];
    return r[0] + (r[1] - r[0]) * e;
  }
  let th = an.a; if (flip) th = Math.PI - th;
  return th + Math.PI / 2;
}
function drawWeapon(name, g, fc, f, ang) {
  const h = handAt(g, fc, f), [i, px, py] = AV.wpiv[name];
  ctx.save(); ctx.translate(-16 + h[0], -44 + h[1]); ctx.rotate(ang); ctx.drawImage(WEAP, i * 24, 0, 24, 24, -px, -py, 24, 24); ctx.restore();
}
function drawWeaponAt(name, hx, hy, ang) {
  const [i, px, py] = AV.wpiv[name];
  ctx.save(); ctx.translate(-16 + hx, -44 + hy); ctx.rotate(ang); ctx.drawImage(WEAP, i * 24, 0, 24, 24, -px, -py, 24, 24); ctx.restore();
}
function drawAvatar(set, g, x, y, face, f, o = {}) {
  const fc = face === 'left' || face === 'right' ? 'side' : face, flip = face === 'left';
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1);
  if (o.rot) { ctx.translate(0, -18); ctx.rotate(o.rot); ctx.translate(0, 18); }
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  // Walking bounce: a pixel lower on the stride frames. Out of a fight the weapon rides on the back.
  if (f === 1 || f === 2) ctx.translate(0, 1);
  const W = o.weapon, inHand = W && !o.peer && (P.anim || P.stance > 0), wa = inHand ? weaponAngle(W, fc, flip, P.anim) : 0;
  const back = W && !inHand ? DC.avatar.BACK[W][fc] : null;
  const dw = () => back ? drawWeaponAt(W, back[0], back[1], back[2]) : drawWeapon(W, g, fc, f, wa);
  const behind = back ? fc !== 'up' : fc === 'up';
  if (W && behind) dw();
  ctx.drawImage(set[fc][f], -17, -45);
  if (W && !behind) dw();
  ctx.restore(); ctx.globalAlpha = 1;
}
const BEAMS = {};
function beamFor(c) {
  if (BEAMS[c]) return BEAMS[c]; const b = document.createElement('canvas'); b.width = 32; b.height = 128; const x = b.getContext('2d');
  const g = x.createLinearGradient(0, 0, 32, 0); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(.5, `rgba(${c},.9)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(0, 0, 32, 128);
  const v = x.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(.4, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = v; x.fillRect(0, 0, 32, 128);
  return (BEAMS[c] = b);
}
function sheetFrame(m) {
  const k = KIND[m.type]; let idx;
  if (m.dead) idx = k.death[0] + Math.min(k.death[1] - 1, Math.floor((0.6 - m.dead) / 0.2));
  else if (m.hurt > 0) idx = k.hurt;
  else { const a = m.moving ? k.walk : k.idle; idx = a[0] + Math.floor(m.t * (m.moving ? 8 : 4)) % a[1]; }
  return idx;
}
function drawEnhancedFarm(now) {
  const plots = [
    { x0: 74, y0: 26, x1: 82, y1: 31, rows: ['wheat', 'wheat', 'carrot', 'cabbage', 'pumpkin', 'tomato'] },
    { x0: 74, y0: 36, x1: 84, y1: 41, rows: ['mushroom', 'mushroom', 'sunflower', 'cabbage', 'carrot', 'pumpkin'] },
  ];
  for (const pl of plots) {
    const px = pl.x0 * T, py = pl.y0 * T, pw = (pl.x1 - pl.x0 + 1) * T, ph = (pl.y1 - pl.y0 + 1) * T;
    // Rich tilled earth bed covering the old flat squares cleanly
    ctx.fillStyle = '#3A2418'; ctx.fillRect(px - 1, py - 1, pw + 2, ph + 2);
    ctx.fillStyle = '#5C3D24'; ctx.fillRect(px, py, pw, ph);
    for (let ty = pl.y0; ty <= pl.y1; ty++) {
      const ry = ty * T;
      ctx.fillStyle = '#472D19'; ctx.fillRect(px + 2, ry + 3, pw - 4, 4);
      ctx.fillStyle = '#6D4A2E'; ctx.fillRect(px + 2, ry + 8, pw - 4, 11);
      ctx.fillStyle = '#472D19'; ctx.fillRect(px + 2, ry + 20, pw - 4, 3);
      const kind = pl.rows[(ty - pl.y0) % pl.rows.length];
      for (let tx = pl.x0; tx <= pl.x1; tx++) {
        // Leave the scarecrow's tile clear of tall crops (just tidy soil)
        if (tx === 79 && ty === 29) continue;
        // Don't draw over the farmhouse roof edge at row 31, cols 78..82
        if (pl.y0 === 26 && ty === 31 && tx >= 78) continue;
        const cx = tx * T + 12, cy = ry + 14;
        const sway = Math.round(Math.sin(now / 650 + tx * 0.9 + ty * 0.6));
        if (kind === 'wheat') {
          for (const ox of [-6, 0, 6]) {
            ctx.fillStyle = '#3F7A36'; ctx.fillRect(cx + ox, cy - 3, 2, 7);
            ctx.fillStyle = '#C8922A'; ctx.fillRect(cx + ox - 1 + sway, cy - 8, 4, 6);
            ctx.fillStyle = '#F2C14E'; ctx.fillRect(cx + ox + sway, cy - 9, 3, 5);
            ctx.fillStyle = '#FFF0A8'; ctx.fillRect(cx + ox + sway, cy - 9, 2, 2);
          }
        } else if (kind === 'pumpkin') {
          ctx.fillStyle = '#2E6A2E'; ctx.fillRect(cx - 7, cy - 1, 14, 3); ctx.fillRect(cx - 5, cy - 4, 4, 3);
          ctx.fillStyle = '#120D0B'; ctx.fillRect(cx - 6, cy - 3, 12, 9);
          ctx.fillStyle = '#D9641E'; ctx.fillRect(cx - 5, cy - 2, 10, 7);
          ctx.fillStyle = '#F28A2A'; ctx.fillRect(cx - 3, cy - 2, 6, 7);
          ctx.fillStyle = '#FFB85C'; ctx.fillRect(cx - 2, cy - 1, 2, 4);
          ctx.fillStyle = '#4B8B3B'; ctx.fillRect(cx - 1, cy - 5, 2, 3);
        } else if (kind === 'cabbage') {
          ctx.fillStyle = '#120D0B'; ctx.fillRect(cx - 6, cy - 4, 12, 10);
          ctx.fillStyle = '#357A3A'; ctx.fillRect(cx - 5, cy - 3, 10, 8);
          ctx.fillStyle = '#5EB852'; ctx.fillRect(cx - 4, cy - 2, 8, 6);
          ctx.fillStyle = '#9CE87A'; ctx.fillRect(cx - 2, cy - 1, 4, 4);
          ctx.fillStyle = '#D8FFB8'; ctx.fillRect(cx - 1, cy - 1, 2, 2);
        } else if (kind === 'carrot') {
          for (const ox of [-5, 4]) {
            ctx.fillStyle = '#3E8A42'; ctx.fillRect(cx + ox - 2 + sway, cy - 7, 5, 5);
            ctx.fillStyle = '#6AD05A'; ctx.fillRect(cx + ox - 1 + sway, cy - 8, 3, 4);
            ctx.fillStyle = '#120D0B'; ctx.fillRect(cx + ox - 2, cy - 2, 5, 5);
            ctx.fillStyle = '#F27A24'; ctx.fillRect(cx + ox - 1, cy - 1, 3, 3);
            ctx.fillStyle = '#FFB45A'; ctx.fillRect(cx + ox - 1, cy - 1, 1, 2);
          }
        } else if (kind === 'tomato') {
          ctx.fillStyle = '#6A4426'; ctx.fillRect(cx, cy - 9, 2, 13);
          ctx.fillStyle = '#2A6A30'; ctx.fillRect(cx - 5, cy - 6, 11, 8);
          ctx.fillStyle = '#4CA648'; ctx.fillRect(cx - 4 + sway, cy - 7, 9, 6);
          ctx.fillStyle = '#E5443A'; ctx.fillRect(cx - 4 + sway, cy - 4, 3, 3); ctx.fillRect(cx + 2 + sway, cy - 6, 3, 3); ctx.fillRect(cx - 1, cy - 1, 3, 3);
          ctx.fillStyle = '#FF9A8A'; ctx.fillRect(cx - 4 + sway, cy - 4, 1, 1); ctx.fillRect(cx + 2 + sway, cy - 6, 1, 1);
        } else if (kind === 'sunflower') {
          ctx.fillStyle = '#3A7A32'; ctx.fillRect(cx - 1, cy - 4, 2, 9); ctx.fillRect(cx - 4, cy, 3, 2); ctx.fillRect(cx + 1, cy - 1, 3, 2);
          ctx.fillStyle = '#120D0B'; ctx.fillRect(cx - 5 + sway, cy - 12, 10, 9);
          ctx.fillStyle = '#F2C14E'; ctx.fillRect(cx - 4 + sway, cy - 11, 8, 7);
          ctx.fillStyle = '#FFE88A'; ctx.fillRect(cx - 3 + sway, cy - 11, 6, 2);
          ctx.fillStyle = '#5A341C'; ctx.fillRect(cx - 2 + sway, cy - 9, 4, 3);
        } else if (kind === 'mushroom') {
          for (const [ox, oy] of [[-5, 1], [4, -1]]) {
            ctx.fillStyle = '#120D0B'; ctx.fillRect(cx + ox - 3, cy + oy - 4, 7, 7);
            ctx.fillStyle = '#E8DEC8'; ctx.fillRect(cx + ox - 1, cy + oy - 1, 3, 3);
            ctx.fillStyle = '#D85A42'; ctx.fillRect(cx + ox - 2, cy + oy - 3, 5, 3);
            ctx.fillStyle = '#FFF4E0'; ctx.fillRect(cx + ox - 1, cy + oy - 3, 1, 1); ctx.fillRect(cx + ox + 1, cy + oy - 2, 1, 1);
          }
        }
      }
    }
  }
}

function drawEnhancedScarecrow(sx, sy, now) {
  const x = Math.round(sx), y = Math.round(sy);
  const sway = Math.sin(now / 900) * 0.04;
  // Ground shadow
  ctx.fillStyle = 'rgba(10,6,16,.38)';
  ctx.beginPath(); ctx.ellipse(x, y + 1, 11, 4, 0, 0, 7); ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  // Wooden vertical post
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-3, -12, 6, 13);
  ctx.fillStyle = '#6A4226'; ctx.fillRect(-2, -11, 4, 11);
  ctx.fillStyle = '#8A5A34'; ctx.fillRect(-2, -11, 1, 11);
  // Horizontal wooden arm crossbar
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-16, -24, 32, 5);
  ctx.fillStyle = '#6A4226'; ctx.fillRect(-15, -23, 30, 3);
  // Straw tufts poking out of sleeves
  ctx.fillStyle = '#F2C14E';
  ctx.fillRect(-17, -23, 3, 4); ctx.fillRect(-16, -20, 2, 3);
  ctx.fillRect(14, -23, 3, 4); ctx.fillRect(14, -20, 2, 3);
  // Plaid flannel tunic & denim patch
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-10, -26, 20, 17);
  ctx.fillStyle = '#B8402E'; ctx.fillRect(-9, -25, 18, 15);
  ctx.fillStyle = '#3E5C8A'; ctx.fillRect(-9, -21, 18, 3); ctx.fillRect(-3, -25, 6, 15);
  ctx.fillStyle = '#E8C26A'; ctx.fillRect(-9, -15, 18, 2); // rope belt
  ctx.fillStyle = '#D89A3A'; ctx.fillRect(-7, -10, 4, 2); ctx.fillRect(3, -10, 4, 2); // straw at waist
  // Sleeves
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-14, -25, 5, 7); ctx.fillRect(9, -25, 5, 7);
  ctx.fillStyle = '#B8402E'; ctx.fillRect(-13, -24, 4, 5); ctx.fillRect(9, -24, 4, 5);
  // Burlap stitched head
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-7, -37, 14, 12);
  ctx.fillStyle = '#D8B480'; ctx.fillRect(-6, -36, 12, 10);
  ctx.fillStyle = '#E8CCA0'; ctx.fillRect(-5, -35, 5, 4);
  // Button eyes & cute stitched grin
  ctx.fillStyle = '#1E1612';
  ctx.fillRect(-4, -33, 2, 2); ctx.fillRect(2, -33, 2, 2);
  ctx.fillRect(-3, -29, 6, 1); ctx.fillRect(-2, -30, 1, 2); ctx.fillRect(1, -30, 1, 2);
  // Wide-brimmed farmer straw hat + red band
  ctx.fillStyle = '#120D0B'; ctx.fillRect(-12, -39, 24, 4); ctx.fillRect(-8, -45, 16, 7); ctx.fillRect(-4, -48, 8, 4);
  ctx.fillStyle = '#8A5E34'; ctx.fillRect(-11, -38, 22, 2); ctx.fillRect(-7, -44, 14, 6); ctx.fillRect(-3, -47, 6, 3);
  ctx.fillStyle = '#B8864A'; ctx.fillRect(-6, -44, 5, 4); ctx.fillRect(-2, -47, 3, 2);
  ctx.fillStyle = '#C8452E'; ctx.fillRect(-7, -40, 14, 2); // crimson hat ribbon
  // Little black crow perched on the hat brim (bobs occasionally!)
  const bob = Math.sin(now / 450) > 0.75 ? 1 : 0;
  ctx.fillStyle = '#1A1624'; ctx.fillRect(5, -43 + bob, 6, 4); ctx.fillRect(9, -45 + bob, 3, 3);
  ctx.fillStyle = '#F2C14E'; ctx.fillRect(12, -44 + bob, 2, 1); // beak
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(10, -44 + bob, 1, 1); // eye
  ctx.restore();
}

function drawPedestal(p, now) {
  const x = Math.round(p.x), y = Math.round(p.y), R = ROLES[p.role];
  ctx.fillStyle = 'rgba(10,6,16,.35)'; ctx.beginPath(); ctx.ellipse(x, y, 10, 3.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#1A1424'; ctx.fillRect(x - 9, y - 12, 18, 12);
  ctx.fillStyle = '#8A8498'; ctx.fillRect(x - 8, y - 11, 16, 4); ctx.fillStyle = '#5E586C'; ctx.fillRect(x - 8, y - 7, 16, 6); ctx.fillStyle = '#B8B2C8'; ctx.fillRect(x - 8, y - 11, 16, 1);
  ctx.fillStyle = R.hex; ctx.fillRect(x - 2, y - 6, 4, 3);
  if (P.role) return;   // once you have a calling, the other weapons stay hidden
  const bob = Math.sin(now / 400 + p.x) * 2.5, [i, px, py] = AV.wpiv[R.weapon];
  ctx.save(); ctx.translate(x, y - 26 + bob); ctx.rotate(Math.sin(now / 900 + p.y) * .12); ctx.drawImage(WEAP, i * 24, 0, 24, 24, -12, -12, 24, 24); ctx.restore();
}
function drawGadget(g, now) {
  const x = Math.round(g.x), y = Math.round(g.y);
  if (g.kind === 'mine') {
    ctx.fillStyle = '#1A1424'; ctx.fillRect(x - 5, y - 3, 10, 5); ctx.fillStyle = '#5A5868'; ctx.fillRect(x - 4, y - 2, 8, 3);
    ctx.fillStyle = g.arm > 0 ? '#8A8A9A' : Math.floor(now / 200) % 2 ? '#FF5A3A' : '#FFD45E'; ctx.fillRect(x - 1, y - 3, 2, 2); return;
  }
  const s = g.build > 0 ? 1 - g.build / .4 : 1;
  ctx.fillStyle = 'rgba(10,6,16,.35)'; ctx.beginPath(); ctx.ellipse(x, y, 8, 3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#1A1424'; ctx.fillRect(x - 7, y - 6, 14, 6); ctx.fillStyle = '#5A5868'; ctx.fillRect(x - 6, y - 5, 12, 4);
  const h = Math.round(10 * s); ctx.fillStyle = '#1A1424'; ctx.fillRect(x - 5, y - 6 - h, 10, h + 1); ctx.fillStyle = '#C8A04A'; ctx.fillRect(x - 4, y - 5 - h, 8, h - 1); ctx.fillStyle = '#E8C878'; ctx.fillRect(x - 4, y - 5 - h, 2, h - 1);
  const rc = g.recoil ? -2 : 0; ctx.strokeStyle = '#1A1424'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y - 11); ctx.lineTo(x + Math.cos(g.aim) * (10 + rc), y - 11 + Math.sin(g.aim) * (10 + rc)); ctx.stroke();
  ctx.strokeStyle = '#8A8498'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = Math.floor(now / 300) % 2 ? '#8CE05A' : '#3E9A6A'; ctx.fillRect(x - 1, y - 9, 2, 2);
}
function drawAimRing(now) {   // a pulsing ring under the monster you are aiming at
  const m = P.role ? aimTarget() : null; if (!m) return;
  const r = 13 + Math.sin(now / 120) * 1.5, sc = KIND[m.type].scale || 1;
  ctx.strokeStyle = '#120D0B'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(m.x, m.y - 1, r * sc, r * sc * .4, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#FFF0D6'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(m.x, m.y - 1, r * sc, r * sc * .4, 0, 0, 7); ctx.stroke();
}
function additive(fn) { ctx.globalCompositeOperation = 'lighter'; fn(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
function drawGlow(c, x, y, r, a = 1, hot = true) { ctx.globalAlpha = a; ctx.drawImage((hot ? hotFor : glowFor)(c), x - r, y - r, r * 2, r * 2); }
function drawFx(now) {
  const RC = P.role ? ROLES[P.role].c : [255, 255, 255];
  additive(() => {
    for (const e of fx) {
      const p = clamp(e.t / e.life, 0, 1); if (e.t < 0) continue; const c = e.c.join(',');
      if (e.k === 'flash') drawGlow(e.c, e.x, e.y, e.r * (1 + p * .6), 1 - p);
      if (e.k === 'ring') {
        const r = e.r0 + (e.r1 - e.r0) * (1 - Math.pow(1 - p, 2)); ctx.globalAlpha = 1 - p; ctx.strokeStyle = `rgb(${c})`; ctx.lineWidth = e.w * (1 - p * .5);
        ctx.beginPath(); ctx.ellipse(e.x, e.y, Math.max(1, r), Math.max(1, e.flat ? r * .5 : r), 0, 0, 7); ctx.stroke();
        ctx.globalAlpha = (1 - p) * .5; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1; ctx.stroke();
      }
      if (e.k === 'slash') {
        const span = e.big ? 2.6 : 2.2, half = span / 2, dir = e.flip ? -1 : 1;
        const head = e.a + dir * (-half + span * Math.min(1, p * 1.6));
        const tail = e.a + dir * (-half + span * Math.max(0, p * 1.6 - .75));
        const a0 = Math.min(head, tail), a1 = Math.max(head, tail), fade = Math.min(1, (1 - p) * 1.6);
        for (const [w, al, col, dr] of [[10, .24, c, 0], [5.5, .65, c, -1], [2, .95, '255,255,255', -2]]) {
          ctx.globalAlpha = al * fade; ctx.strokeStyle = `rgb(${col})`; ctx.lineWidth = w * (e.big ? 1.25 : 1);
          ctx.beginPath(); ctx.ellipse(e.x, e.y, Math.max(4, e.r + dr), Math.max(4, (e.r + dr) * .85), 0, a0, a1); ctx.stroke();
        }
        drawGlow(e.c, e.x + Math.cos(head) * e.r, e.y + Math.sin(head) * e.r * .85, e.big ? 20 : 12, fade);
      }
      if (e.k === 'beam') {
        const w = e.w * (1 - p * .6) * (1 + Math.sin(now / 40) * .08); ctx.globalAlpha = p < .15 ? p / .15 : 1 - (p - .15) / .85;
        ctx.drawImage(beamFor(c), e.x - w, e.y - 190, w * 2, 192); drawGlow(e.c, e.x, e.y - 6, 40, ctx.globalAlpha);
      }
    }
    // projectiles
    for (const s of shots) {
      if (s.delay > 0) continue; const c = s.c || RC;
      for (let j = 0; j < s.trail.length; j++) { const t = s.trail[j], k = (j + 1) / s.trail.length; if (s.kind === 'rock' || s.kind === 'boulder') continue; drawGlow(c, t.x, t.y, (s.kind === 'fireball' ? 14 : s.kind === 'meteor' ? 16 : 7) * k, .5 * k); }
      if (s.kind === 'arrow' || s.kind === 'fall') {
        const a = Math.atan2(s.vy, s.vx), cx = Math.cos(a), cy = Math.sin(a), L = 12;
        drawGlow([191, 240, 138], s.x, s.y, 10, .45, false);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#E9E4D4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x - cx * L, s.y - cy * L); ctx.lineTo(s.x + cx * 3, s.y + cy * 3); ctx.stroke();
        ctx.fillStyle = '#8CE05A'; ctx.beginPath(); ctx.moveTo(s.x - cx * L, s.y - cy * L); ctx.lineTo(s.x - cx * (L + 4) - cy * 3, s.y - cy * (L + 4) + cx * 3); ctx.lineTo(s.x - cx * (L + 4) + cy * 3, s.y - cy * (L + 4) - cx * 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(s.x + cx * 6, s.y + cy * 6); ctx.lineTo(s.x + cx * 1 - cy * 2.5, s.y + cy * 1 + cx * 2.5); ctx.lineTo(s.x + cx * 1 + cy * 2.5, s.y + cy * 1 - cx * 2.5); ctx.closePath(); ctx.fill();
      }
      if (s.kind === 'tbolt') {
        drawGlow([242, 193, 78], s.x, s.y, 8, .75, false);
        ctx.globalAlpha = 1; ctx.fillStyle = '#FFF1B8'; ctx.beginPath(); ctx.arc(s.x, s.y, 2, 0, 7); ctx.fill();
      }
      if (s.kind === 'bolt') { drawGlow(c, s.x, s.y, 16, 1); ctx.globalAlpha = 1; ctx.fillStyle = '#FFF6D0'; ctx.fillRect(s.x - 2, s.y - 2, 4, 4); }
      if (s.kind === 'orb') { const pu = 1 + Math.sin(now / 60) * .15; drawGlow(c, s.x, s.y, 18 * pu, 1); ctx.globalAlpha = 1; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, 7); ctx.fill(); }
      if (s.kind === 'fireball') { drawGlow(c, s.x, s.y, 30, 1); drawGlow([255, 240, 180], s.x, s.y, 12, 1); }
      if (s.kind === 'meteor') { drawGlow(c, s.x, s.y, 26, 1); drawGlow([255, 240, 200], s.x, s.y, 10, 1); }
    }
    for (const z of zones) if (z.k === 'rain') { ctx.globalAlpha = .5 * (1 - z.t / z.life); ctx.strokeStyle = `rgb(${z.c.join(',')})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(z.x, z.y, 48, 26, 0, 0, 7); ctx.stroke(); }
    // shield, taunt and the gift
    if (P.shield) {
      const a = Math.min(1, P.shield.t) * .8; drawGlow([150, 215, 255], P.x, P.y - 18, 30, a * .5, false);
      ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(190,230,255,.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(P.x, P.y - 20, 18, 26, 0, 0, 7); ctx.stroke();
      for (let i = 0; i < 3; i++) { const aa = now / 300 + i * 2.09; drawGlow([200, 230, 255], P.x + Math.cos(aa) * 20, P.y - 18 + Math.sin(aa) * 8, 7, a); }
    }
    if (P.role && !P.gift) { const fc = P.face === 'left' || P.face === 'right' ? 'side' : P.face, h = handAt(LOOK.gender, fc, P.anim || P.dash ? 3 : 0), hx = P.face === 'left' ? 32 - h[0] : h[0]; drawGlow(ROLES[P.role].c, P.x - 16 + hx, P.y - 44 + h[1] - 4, 14, .35 + Math.sin(now / 300) * .1, false); }
    if (P.taunt > 0) { ctx.globalAlpha = .4 + Math.sin(now / 90) * .2; ctx.strokeStyle = '#FF7A50'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(P.x, P.y - 1, 16, 7, 0, 0, 7); ctx.stroke(); drawGlow([255, 120, 80], P.x, P.y - 18, 26, .3, false); }
    if (P.gift && P.gift.t < 1.1) { const R = ROLES[P.gift.role], k = P.gift.t / 1.1; drawGlow(R.c, P.x, P.y - 80 + k * 50, 26, 1); }
    for (const p of PEDS) if (p.role !== P.role && Math.abs(p.x - P.x) < 400 && Math.abs(p.y - P.y) < 300) drawGlow(ROLES[p.role].c, p.x, p.y - 26, 18 + Math.sin(now / 300 + p.x) * 3, .55, false);
  });
  if (P.gift && P.gift.t < 1.1) { const R = ROLES[P.gift.role], k = P.gift.t / 1.1, [i] = AV.wpiv[R.weapon]; ctx.save(); ctx.translate(P.x, P.y - 80 + k * 50); ctx.rotate(k * 6.28 * 2); ctx.drawImage(WEAP, i * 24, 0, 24, 24, -12, -12, 24, 24); ctx.restore(); }
}
function drawGrottoFloor(now) {
  ctx.fillStyle = '#080C0E'; ctx.fillRect(0, 0, GPX, GPY);
  for (let ty = 0; ty < GH; ty++) {
    for (let tx = 0; tx < GW; tx++) {
      const x = tx * T, y = ty * T;
      if (GROTTO_MAP[ty][tx] === '#') {
        const belowFloor = ty + 1 < GH && GROTTO_MAP[ty + 1][tx] === '.';
        ctx.fillStyle = belowFloor ? '#2C3836' : '#161D1E';
        ctx.fillRect(x, y, T, T);
        if (belowFloor) {
          ctx.fillStyle = '#3B4D48'; ctx.fillRect(x, y, T, 7);
          ctx.fillStyle = '#4E8258'; ctx.fillRect(x + 2, y + 4, 8, 4); ctx.fillRect(x + 14, y + 5, 7, 3);
          ctx.fillStyle = '#1A2221'; ctx.fillRect(x, y + T - 3, T, 3);
        } else {
          ctx.fillStyle = '#1E2728'; ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
        }
      } else {
        const h = ((tx * 37 + ty * 17) & 3);
        ctx.fillStyle = ['#232E2D', '#25312F', '#212C2B', '#273432'][h];
        ctx.fillRect(x, y, T, T);
        ctx.fillStyle = '#1B2423'; ctx.fillRect(x, y, T, 1); ctx.fillRect(x, y, 1, T);
        if (h === 0) { ctx.fillStyle = '#354944'; ctx.fillRect(x + 6, y + 9, 3, 2); }
        if (ty <= 3 && tx >= 8 && tx <= 13) { // raised mossy treasure alcove
          ctx.fillStyle = 'rgba(94,200,184,.08)'; ctx.fillRect(x, y, T, T);
        }
      }
    }
  }
  // Glowing teal crystal clusters & cave mushrooms
  for (const [cx, cy] of [[4.5, 3.2], [17.5, 3.2], [3.5, 9.2], [18.5, 9.2], [8.2, 2.2], [13.8, 2.2]]) {
    const x = Math.round(cx * T), y = Math.round(cy * T), p = 0.6 + 0.4 * Math.sin(now / 350 + cx);
    ctx.fillStyle = '#120D0B'; ctx.fillRect(x - 4, y - 7, 8, 9);
    ctx.fillStyle = '#3EA88E'; ctx.fillRect(x - 3, y - 6, 6, 7);
    ctx.fillStyle = `rgba(168,255,235,${p})`; ctx.fillRect(x - 2, y - 5, 3, 4);
  }
  // Flickering cave torches
  for (const tr of GROTTO_TORCHES) {
    const x = Math.round(tr.x), y = Math.round(tr.y), fl = Math.sin(now / 70 + x) * 1.5;
    ctx.fillStyle = '#4A2E1A'; ctx.fillRect(x - 2, y - 6, 4, 12);
    ctx.fillStyle = '#F28A1E'; ctx.fillRect(x - 3, y - 11, 6, 6);
    ctx.fillStyle = '#FFF2A8'; ctx.fillRect(x - 1, y - 10 + fl * 0.4, 3, 3);
  }
  // South exit archway (warm forest light streaming in!)
  const ex = Math.round(GROTTO_EXIT.x), ey = Math.round(GROTTO_EXIT.y);
  ctx.fillStyle = 'rgba(180,235,160,.25)'; ctx.beginPath(); ctx.ellipse(ex, ey - 4, 24, 10, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#A8E89A'; ctx.fillRect(ex - 14, ey + 2, 28, 6);
  ctx.fillStyle = '#FFF6D0'; ctx.fillRect(ex - 10, ey + 4, 20, 3);
}
function drawGrottoChest(c, now) {
  const x = Math.round(c.x), y = Math.round(c.y);
  ctx.fillStyle = 'rgba(10,6,16,.45)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 10, 3.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#120D0B'; ctx.fillRect(x - 9, y - 12, 18, 13);
  ctx.fillStyle = c.open ? '#5A3A20' : '#8A5A34'; ctx.fillRect(x - 8, y - 11, 16, 11);
  ctx.fillStyle = c.open ? '#3A2212' : '#B87A44'; ctx.fillRect(x - 8, y - 11, 16, 4);
  ctx.fillStyle = '#F2C14E'; ctx.fillRect(x - 8, y - 7, 16, 2); ctx.fillRect(x - 2, y - 8, 4, 4);
  if (!c.open && !grottoCleared) {
    // Shimmering teal magic seal until monsters are defeated
    const a = 0.45 + 0.3 * Math.sin(now / 220 + c.i);
    ctx.strokeStyle = `rgba(94,200,184,${a})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, y - 4, 13, 8, 0, 0, 7); ctx.stroke();
  } else if (!c.open) {
    const a = 0.6 + 0.4 * Math.sin(now / 180 + c.i);
    ctx.fillStyle = `rgba(255,235,140,${a})`; ctx.fillRect(x - 1, y - 16, 2, 2);
  }
}

function draw(now) {
  const vw = cv.width / zoom, vh = cv.height / zoom;
  const maxW = inGrotto ? GPX : WPX, maxH = inGrotto ? GPY : WPY;
  let tx = P.x - vw / 2, ty = P.y - 20 - vh / 2;
  tx = clamp(tx, 0, maxW - vw); ty = clamp(ty, 0, maxH - vh);
  if (vw > maxW) tx = (maxW - vw) / 2; if (vh > maxH) ty = (maxH - vh) / 2;
  cam.x += (tx - cam.x) * 0.15; cam.y += (ty - cam.y) * 0.15;
  let cx = Math.round(cam.x), cy = Math.round(cam.y);
  if (shake.t > 0) { cx += Math.round(rnd(-shake.m, shake.m)); cy += Math.round(rnd(-shake.m, shake.m)); }
  ctx.setTransform(zoom, 0, 0, zoom, -cx * zoom, -cy * zoom); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0C0806'; ctx.fillRect(cx, cy, vw, vh);
  if (inGrotto) {
    drawGrottoFloor(now);
  } else {
    ctx.drawImage(IM.ground, 0, 0);
    // Seamless L-shaped wooden pier for Old Fisher Ben (replaces the disconnected dock cleanly)
    {
      const vx = Math.round(44.6 * T), vy = Math.round(50.0 * T), vw2 = Math.round(1.8 * T), vh2 = Math.round(4.0 * T);
      const hx = vx + vw2 - 1, hy = vy, hw = Math.round(2.45 * T), hh = Math.round(1.65 * T);
      ctx.fillStyle = 'rgba(10,14,24,.30)';
      ctx.fillRect(vx + 2, vy + vh2, vw2, 3);
      ctx.fillRect(hx, hy + hh, hw - 8, 3);
      ctx.fillStyle = '#3A2418';
      ctx.fillRect(vx - 1, vy - 1, vw2 + 2, vh2 + 2);
      ctx.fillRect(hx, hy - 1, hw + 1, hh + 2);
      ctx.fillStyle = '#9A7A52';
      ctx.fillRect(vx, vy, vw2, vh2);
      ctx.fillRect(hx - 1, hy, hw + 1, hh);
      ctx.fillStyle = '#6E5638';
      for (let py = vy + 6; py < vy + vh2; py += 6) ctx.fillRect(vx, py, vw2, 1);
      for (let px = hx + 5; px < hx + hw; px += 6) ctx.fillRect(px, hy, 1, hh);
      ctx.fillRect(hx, hy, 1, hh);
    }
    // Enhanced Farmer Tess's Farm: rich tilled soil & animated pixel-art crops (both plots)
    if (P.x > 60 * T && P.y > 16 * T && P.y < 52 * T) {
      drawEnhancedFarm(now);
    }
  }
  // things on the ground: water sparkles, loot, mines, shadows of falling meteors and boulders
  for (const p of parts) if (p.spark) { const a = Math.max(0, p.life / .7); ctx.fillStyle = `rgba(232,244,255,${a})`; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) + 1, 3, 1); ctx.fillRect(Math.round(p.x), Math.round(p.y) + 2, 1, 1); }
  for (const l of loot) {
    const bob = l.t > .45 ? Math.sin(l.t * 5) * 1.5 : 0, x = Math.round(l.x), y = Math.round(l.y + bob);
    ctx.fillStyle = 'rgba(10,6,16,.3)'; ctx.fillRect(x - 3, Math.round(l.y) + 3, 7, 2);
    if (l.kind === 'coin') { ctx.fillStyle = '#120D0B'; ctx.fillRect(x - 3, y - 3, 7, 7); ctx.fillStyle = '#F2C14E'; ctx.fillRect(x - 2, y - 2, 5, 5); ctx.fillStyle = '#FFF2A8'; ctx.fillRect(x - 1, y - 2, 2, 2); }
    else if (l.kind === 'heart') { ctx.fillStyle = '#120D0B'; ctx.fillRect(x - 4, y - 3, 9, 6); ctx.fillRect(x - 2, y + 3, 5, 2); ctx.fillStyle = '#E5534B'; ctx.fillRect(x - 3, y - 2, 3, 3); ctx.fillRect(x + 1, y - 2, 3, 3); ctx.fillRect(x - 2, y + 1, 5, 2); ctx.fillRect(x, y + 3, 1, 1); }
    else { ctx.fillStyle = '#120D0B'; ctx.fillRect(x - 3, y - 5, 7, 10); ctx.fillStyle = '#E58FB8'; ctx.fillRect(x - 2, y - 1, 5, 5); ctx.fillStyle = '#C9C2D8'; ctx.fillRect(x - 1, y - 4, 3, 3); }
  }
  if (!inGrotto) drawTrail(now);
  for (const g of gadgets) if (g.kind === 'mine') drawGadget(g, now);
  if (!inGrotto) for (const h of HERBS) if (Math.abs(h.x - P.x) < 500 && Math.abs(h.y - P.y) < 350) drawHerb(h, now);
  for (const s of shots) {
    if (s.kind === 'meteor') { const k = 1 - s.life / .45; ctx.fillStyle = `rgba(10,6,16,${.15 + k * .35})`; ctx.beginPath(); ctx.ellipse(s.tx, s.ty, 4 + k * 12, 2 + k * 5, 0, 0, 7); ctx.fill(); }
    if (s.kind === 'boulder') { ctx.fillStyle = 'rgba(10,6,16,.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + 4, 9, 3.5, 0, 0, 7); ctx.fill(); }
  }
  // sprites sorted by feet
  const list = [];
  if (inGrotto) {
    for (const c of grottoChests) list.push({ gchest: c, x: c.x, y: c.y });
  } else {
    WORLD.npcs.forEach((n, i) => {
      if (i === LOLO_I) { list.push({ npc: i, x: LOLO.x, y: LOLO.y, face: LOLO.face, f: LOLO.moving ? [1, 0, 2, 0][Math.floor(LOLO.t / .16) % 4] : 0, quest: npcHasNews('Lolo Tomas') }); return; }
      const x = n.x * T + 12, y = n.y * T + 22, d = Math.hypot(P.x - x, P.y - y);
      const face = d < 70 ? (Math.abs(P.x - x) > Math.abs(P.y - y) ? (P.x < x ? 'left' : 'right') : (P.y < y ? 'up' : 'down')) : 'down';
      list.push({ npc: i, x, y, face, f: 0, bob: Math.round(Math.sin(now / 500 + i) * .6), quest: npcHasNews(n.name) });
    });
    for (const p of PEDS) list.push({ ped: p, x: p.x, y: p.y });
    for (const c of CHESTS) if (Math.abs(c.x - P.x) < 500 && Math.abs(c.y - P.y) < 350) list.push({ chest: c, x: c.x, y: c.y });
    for (const p of POTS) if (Math.abs(p.x - P.x) < 500 && Math.abs(p.y - P.y) < 350) list.push({ pot: p, x: p.x, y: p.y - (p.broken ? 30 : 0) });
    for (const p of livePeers()) list.push({ peer: p, x: p.x, y: p.y });
    list.push({ scarecrow: true, x: 79.5 * T, y: 29.8 * T });
  }
  for (const m of mobs) list.push({ mob: m, x: m.x, y: m.y });
  for (const g of gadgets) if (g.kind === 'turret') list.push({ gad: g, x: g.x, y: g.y });
  for (const s of shots) if (s.kind === 'rock' || s.kind === 'boulder') list.push({ shot: s, x: s.x, y: s.y + 6 });
  list.push({ me: true, x: P.x, y: P.y });
  list.sort((a, b) => a.y - b.y);
  const g = LOOK.gender, W = P.role && !P.gift ? ROLES[P.role].weapon : null;
  for (const s of list) {
    if (s.mob) {
      const m = s.mob, img = IM[m.type], i = sheetFrame(m), fly = KIND[m.type].fly, hy = fly ? Math.round(Math.sin(m.t * 6) * 2) - 10 : 0;
      ctx.fillStyle = 'rgba(10,6,16,.3)'; ctx.beginPath(); ctx.ellipse(m.x, m.y - 1, 8, 3, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(Math.round(m.x), 0); if (Math.cos(m.dir) < 0 && !m.angry || (m.angry && P.x < m.x)) ctx.scale(-1, 1);
      ctx.globalAlpha = m.dead ? Math.max(0, m.dead / .6) : m.leaving ? Math.max(0, m.leaving) : 1;
      const sq = m.hurt > 0 ? 1 + m.hurt * 1.5 : 1, sc = KIND[m.type].scale || 1;
      ctx.translate(0, Math.round(m.y)); ctx.scale(sc / sq, sc * sq); ctx.drawImage(img, i * 32, 0, 32, 32, -16, -30 + hy, 32, 32);
      if (m.hurt > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .7; ctx.drawImage(img, i * 32, 0, 32, 32, -16, -30 + hy, 32, 32); ctx.globalCompositeOperation = 'source-over'; }
      ctx.restore(); ctx.globalAlpha = 1;
      if ((m.type === 'king' || m.type === 'mossboss') && !m.dead) { const cy = Math.round(m.y - 31 + hy * 1.8), cx = Math.round(m.x), cr = m.type === 'mossboss' ? '#5EC8B8' : '#F2C14E'; R_(ctx, O, cx - 7, cy - 1, 14, 7); R_(ctx, O, cx - 7, cy - 4, 3, 4); R_(ctx, O, cx - 2, cy - 5, 4, 5); R_(ctx, O, cx + 4, cy - 4, 3, 4); R_(ctx, cr, cx - 6, cy, 12, 5); R_(ctx, cr, cx - 6, cy - 3, 1, 3); R_(ctx, cr, cx - 1, cy - 4, 2, 4); R_(ctx, cr, cx + 5, cy - 3, 1, 3); R_(ctx, '#E5534B', cx - 1, cy + 1, 2, 2); R_(ctx, '#FFF2A8', cx - 5, cy, 3, 1); }
      if (m.stun > 0 && !m.dead) for (let k = 0; k < 3; k++) { const a = now / 150 + k * 2.09; ctx.fillStyle = k % 2 ? '#FFF2A8' : '#F2C14E'; ctx.fillRect(Math.round(m.x + Math.cos(a) * 7) - 1, Math.round(m.y - 30 + hy + Math.sin(a) * 2), 2, 2); }
      if (!m.dead && (m.hp < KIND[m.type].hp || m.type === 'king' || m.type === 'mossboss')) { const sc = KIND[m.type].scale || 1, bw = Math.round(18 * sc), by = Math.round(m.y - (m.type === 'king' || m.type === 'mossboss' ? 44 : 35) + hy); ctx.fillStyle = '#120D0B'; ctx.fillRect(Math.round(m.x) - bw / 2, by, bw, 4); ctx.fillStyle = m.type === 'mossboss' ? '#5EC8B8' : m.type === 'king' ? '#F2C14E' : '#E5534B'; ctx.fillRect(Math.round(m.x) - bw / 2 + 1, by + 1, Math.max(0, Math.round((bw - 2) * m.hp / KIND[m.type].hp)), 2); }
      continue;
    }
    if (s.ped) { drawPedestal(s.ped, now); continue; }
    if (s.peer) { drawPeer(s.peer, now); continue; }
    if (s.gchest) { drawGrottoChest(s.gchest, now); continue; }
    if (s.chest) { drawChest(s.chest, now); continue; }
    if (s.pot) { drawPot(s.pot); continue; }
    if (s.gad) { drawGadget(s.gad, now); continue; }
    if (s.scarecrow) { drawEnhancedScarecrow(s.x, s.y, now); continue; }
    if (s.shot) {
      const r = s.shot, h = r.h || 0, rad = r.kind === 'boulder' ? 9 : 5; ctx.save(); ctx.translate(Math.round(r.x), Math.round(r.y - h));
      ctx.fillStyle = '#120D0B'; ctx.beginPath(); ctx.arc(0, 0, rad + 1, 0, 7); ctx.fill();
      ctx.fillStyle = r.kind === 'boulder' ? '#6E5A44' : '#7A6248'; ctx.beginPath(); ctx.arc(0, 0, rad, 0, 7); ctx.fill();
      ctx.fillStyle = r.kind === 'boulder' ? '#8C7356' : '#A58A6A'; ctx.beginPath(); ctx.arc(-rad * .3, -rad * .3, rad * .45, 0, 7); ctx.fill();
      if (r.kind === 'boulder') { ctx.strokeStyle = '#3E2A19'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(r.spin || 0) * (rad - 1), Math.sin(r.spin || 0) * (rad - 1)); ctx.stroke(); }
      else { ctx.fillStyle = '#5EC88A'; ctx.fillRect(1, 1, 2, 2); }
      ctx.restore(); continue;
    }
    ctx.fillStyle = 'rgba(10,6,16,.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y - 1, 9, 3.5, 0, 0, 7); ctx.fill();
    if (s.npc !== undefined) {
      const n = WORLD.npcs[s.npc], set = IM.npcFrames[s.npc];
      drawAvatar(set, NPC_LOOKS[n.name] ? NPC_LOOKS[n.name].gender : 'boy', s.x, s.y + (s.bob || 0), s.face, s.f);
      if (s.quest) { const y = s.y - 60 + Math.round(Math.sin(now / 250) * 1.5); ctx.fillStyle = '#120D0B'; ctx.fillRect(s.x - 2, y - 1, 5, 11); ctx.fillStyle = '#F2C14E'; ctx.fillRect(s.x - 1, y, 3, 6); ctx.fillRect(s.x - 1, y + 7, 3, 2); }
      continue;
    }
    // you
    for (const gh of P.ghosts) { ctx.globalCompositeOperation = 'lighter'; drawAvatar(heroFrames, g, gh.x, gh.y, gh.face, gh.f, { alpha: gh.life / .25 * .45 }); ctx.globalCompositeOperation = 'source-over'; }
    const blink = P.inv > 0 && !P.dash && !P.roll && !P.shield && Math.floor(P.inv * 12) % 2 === 0;
    if (!blink) {
      const f = P.anim || P.dash ? 3 : P.moving ? [1, 0, 2, 0][Math.floor(P.t / 0.14) % 4] : 0;
      const rot = P.roll ? (1 - P.roll.t / P.roll.dur) * Math.PI * 2 * (Math.cos(P.roll.a) < 0 ? -1 : 1) : 0;
      drawAvatar(heroFrames, g, P.x, P.y + (P.gift ? -Math.sin(Math.min(1, P.gift.t / 1.1) * Math.PI) * 4 : 0), P.face, f, { weapon: P.anim && P.anim.kind === 'punch' ? null : W, rot });
    }
  }
  if (!inGrotto) { ctx.drawImage(IM.overlay, 0, 0); drawSky(now); }
  // particles above
  for (const p of parts) {
    if (p.spark || p.glow) continue;
    if (p.smoke) { const a = Math.max(0, p.life / 2.4) * .5; ctx.fillStyle = p.c + a + ')'; const r = (p.r || 3) + (2.4 - p.life) * 2.2; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); continue; }
    ctx.fillStyle = p.c; if (p.leaf) { ctx.fillRect(Math.round(p.x + Math.sin(p.a) * 3), Math.round(p.y), 2, 1); continue; }
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
  }
  const n = night();
  for (const b of butterflies) { if (n > .5) break; const wing = Math.sin(b.a * 8) > 0 ? 2 : 1; ctx.fillStyle = b.c; ctx.fillRect(Math.round(b.x) - wing, Math.round(b.y), wing, 2); ctx.fillRect(Math.round(b.x) + 1, Math.round(b.y), wing, 2); }
  // night: darkness with lights cut out, then warm glows
  if (n > 0.01) {
    const hz = zoom / 2;   // the darkness is drawn at half resolution and scaled up (soft anyway, half the pixels)
    dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.globalCompositeOperation = 'source-over'; dctx.globalAlpha = 1; dctx.clearRect(0, 0, dark.width, dark.height);
    const dusk = n < .6 ? (1 - Math.abs(n - .3) / .3) : 0;
    dctx.fillStyle = `rgba(${Math.round(12 + 60 * dusk)},${Math.round(14 + 10 * dusk)},${Math.round(46 - 10 * dusk)},${0.68 * n})`; dctx.fillRect(0, 0, dark.width, dark.height);
    const lights = WORLD.lights.concat([{ x: P.x, y: P.y - 12, r: 46, c: [255, 230, 190], k: 'me' }]);
    for (const s of shots) if (['bolt', 'orb', 'fireball', 'meteor', 'tbolt'].includes(s.kind)) lights.push({ x: s.x, y: s.y, r: s.kind === 'fireball' || s.kind === 'meteor' ? 60 : 34, c: s.c || [255, 255, 255], k: 'fx' });
    for (const e of fx) if (e.k === 'flash' && e.r > 20) lights.push({ x: e.x, y: e.y, r: e.r * 2 * (1 - e.t / e.life), c: e.c, k: 'fx' });
    for (const h of HERBS) if (!h.gone) lights.push({ x: h.x, y: h.y - 6, r: 26, c: [150, 220, 255], k: 'fx' });
    for (const c of CHESTS) if (!chestState.open[c.i]) lights.push({ x: c.x, y: c.y - 8, r: 30, c: [255, 214, 120], k: 'fx' });
    for (const p of PEDS) if (p.role !== P.role) lights.push({ x: p.x, y: p.y - 22, r: 36, c: ROLES[p.role].c, k: 'fx' });
    dctx.globalCompositeOperation = 'destination-out';
    for (const L of lights) {
      const flick = L.k === 'fire' ? 1 + Math.sin(now / 90) * .06 + Math.random() * .04 : L.k === 'portal' ? 1 + Math.sin(now / 400) * .08 : 1;
      const x = (L.x - cx) * hz, y = (L.y - cy) * hz, r = L.r * hz * flick;
      if (x < -r || y < -r || x > dark.width + r || y > dark.height + r) continue;
      dctx.drawImage(HOLE, x - r, y - r, r * 2, r * 2);
    }
    dctx.globalCompositeOperation = 'lighter'; dctx.globalAlpha = n;
    for (const L of lights) {
      if (L.k === 'me' || L.k === 'fx') continue;
      const x = (L.x - cx) * hz, y = (L.y - cy) * hz, r = L.r * hz * .7;
      if (x < -r || y < -r || x > dark.width + r || y > dark.height + r) continue;
      dctx.drawImage(glowFor(L.c), x - r, y - r, r * 2, r * 2);
    }
    for (const f of flies) if (f.live) { const x = (f.x - cx) * hz, y = (f.y - cy) * hz, a = (.5 + Math.sin(f.a * 4) * .5); dctx.globalAlpha = a * n; dctx.fillStyle = 'rgb(210,255,140)'; dctx.fillRect(x, y, Math.max(1, dpr), Math.max(1, dpr)); dctx.drawImage(FLY, x - 5 * dpr, y - 5 * dpr, 10 * dpr, 10 * dpr); }
    dctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(dark, 0, 0, cv.width, cv.height); ctx.imageSmoothingEnabled = false;
    ctx.setTransform(zoom, 0, 0, zoom, -cx * zoom, -cy * zoom);
  }
  // glowing things sit on top of the night so they really shine
  additive(() => { for (const p of parts) if (p.glow) { const a = clamp(p.life * 2, 0, 1); ctx.globalAlpha = a; ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); ctx.globalAlpha = a * .35; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 4, 4); } });
  if (!inGrotto) { drawWorldGlows(now); drawTrailGlow(now); drawBeacon(now); }
  else {
    additive(() => {
      for (const tr of GROTTO_TORCHES) drawGlow([255, 190, 90], tr.x, tr.y - 8, 36 + Math.sin(now / 110 + tr.x) * 3, .45, false);
      for (const c of grottoChests) if (!c.open) drawGlow(grottoCleared ? [255, 220, 120] : [94, 200, 184], c.x, c.y - 6, 26, .45, false);
      drawGlow([160, 240, 190], GROTTO_EXIT.x, GROTTO_EXIT.y, 34, .45, false);
    });
  }
  drawAimRing(now); drawFx(now); if (!inGrotto) { drawStoryFx(now); drawPeerTags(now); }
  // floating numbers: they pop, then drift
  ctx.textAlign = 'center';
  for (const f of floats) {
    const s = (f.s || 1) * (f.pop !== undefined && f.pop < .12 ? 1 + (.12 - f.pop) * 6 : 1), a = clamp(f.life * 3, 0, 1);
    ctx.font = `${Math.round(10 * s)}px "Jersey 15", monospace`; ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(20,16,28,.95)'; ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1); ctx.fillText(f.text, Math.round(f.x) - 1, Math.round(f.y) + 1);
    ctx.fillStyle = f.c; ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
  }
  ctx.globalAlpha = 1;
  // Lolo's speech bubble
  if (LOLO.sayT > 0 && !dialog) {
    ctx.font = '10px "Jersey 15", monospace'; const w = ctx.measureText(LOLO.say).width + 10, bx = Math.round(LOLO.x - w / 2), by = Math.round(LOLO.y - 70);
    ctx.fillStyle = '#1A1424'; ctx.fillRect(bx - 1, by - 1, w + 2, 15); ctx.fillStyle = '#F4F0FF'; ctx.fillRect(bx, by, w, 13); ctx.fillRect(Math.round(LOLO.x) - 2, by + 13, 4, 3);
    ctx.fillStyle = '#1A1424'; ctx.fillText(LOLO.say, Math.round(LOLO.x), by + 10);
  }
  // the gold quest arrow: over the target when it is on screen, at the screen edge when it is not
  const qt = QUESTS[Q.i].target();
  if (qt && started) {
    const bob = Math.sin(now / 220) * 2, tx2 = qt.x, ty2 = qt.y - 44;
    const on = tx2 > cx + 10 && tx2 < cx + vw - 10 && ty2 > cy + 10 && ty2 < cy + vh - 10;
    ctx.fillStyle = '#F2C14E'; ctx.strokeStyle = '#1A1424'; ctx.lineWidth = 1;
    if (on) { ctx.beginPath(); ctx.moveTo(tx2 - 5, ty2 - 8 + bob); ctx.lineTo(tx2 + 5, ty2 - 8 + bob); ctx.lineTo(tx2, ty2 - 1 + bob); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else {
      const a = Math.atan2(ty2 - (P.y - 16), tx2 - P.x), m = 18;
      const ex = clamp(P.x + Math.cos(a) * 1e4, cx + m, cx + vw - m), ey = clamp(P.y - 16 + Math.sin(a) * 1e4, cy + m, cy + vh - m);
      const k = Math.min((ex - P.x) / Math.cos(a) || 1e9, (ey - (P.y - 16)) / Math.sin(a) || 1e9);
      const ax = P.x + Math.cos(a) * Math.abs(k), ay = P.y - 16 + Math.sin(a) * Math.abs(k);
      const px2 = clamp(ax, cx + m, cx + vw - m), py2 = clamp(ay, cy + m, cy + vh - m);
      ctx.save(); ctx.translate(px2, py2); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(9 + bob, 0); ctx.lineTo(-5, -7); ctx.lineTo(-2, 0); ctx.lineTo(-5, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  // prompt
  const pr = $('prompt');
  if (target) {
    const sx = (target.x - cx) * zoom / dpr, sy = (target.y - 40 - cy) * zoom / dpr;
    const verb = target.kind === 'gexit' ? 'Exit Mossy Grotto'
      : target.kind === 'gchest' ? (grottoCleared ? 'Open treasure chest' : 'Sealed treasure chest')
      : target.kind === 'npc' ? 'Talk to ' + target.item.name
      : target.kind === 'sign' ? 'Read sign'
      : target.kind === 'chest' ? 'Open the chest'
      : target.kind === 'stall' ? 'Shop at the ' + target.item.name.toLowerCase()
      : target.kind === 'ped' ? (P.role ? 'The Circle of Callings' : 'Feel the ' + ROLES[target.item.role].wname)
      : target.item.title === 'Mossy Grotto' ? 'Enter Mossy Grotto'
      : 'Look: ' + target.item.title;
    pr.textContent = 'E: ' + verb; pr.style.left = sx + 'px'; pr.style.top = sy + 'px'; pr.style.display = 'block';
  } else pr.style.display = 'none';
  // minimap
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (showMap && !inGrotto) {
    const short = innerHeight <= 520, s = touch ? (short ? .55 : .75) : 1, mw = Math.round(IM.mini.width * s * dpr), mh = Math.round(IM.mini.height * s * dpr), mx = cv.width - mw - 14 * dpr, my = (touch ? (short ? 50 : 66) : 14) * dpr;
    ctx.globalAlpha = .93; ctx.drawImage(IM.mini, mx, my, mw, mh); ctx.globalAlpha = 1;
    if (n > .05) { ctx.fillStyle = `rgba(12,14,46,${.5 * n})`; ctx.fillRect(mx, my, mw, mh); }
    ctx.strokeStyle = '#7A6656'; ctx.lineWidth = 3 * dpr; ctx.strokeRect(mx, my, mw, mh);
    ctx.strokeStyle = 'rgba(244,240,255,.8)'; ctx.lineWidth = dpr; ctx.strokeRect(mx + cx / WPX * mw, my + cy / WPY * mh, vw / WPX * mw, vh / WPY * mh);
    ctx.fillStyle = '#E5534B'; for (const m of mobs) if (!m.dead) { const k = m.type === 'king' ? 3 : 1; ctx.fillStyle = m.type === 'king' ? '#F2C14E' : '#E5534B'; ctx.fillRect(mx + m.x / WPX * mw - dpr * k, my + m.y / WPY * mh - dpr * k, 2 * dpr * k, 2 * dpr * k); }
    for (const p of livePeers()) { ctx.fillStyle = '#120D0B'; ctx.fillRect(mx + p.x / WPX * mw - 3 * dpr, my + p.y / WPY * mh - 3 * dpr, 6 * dpr, 6 * dpr); ctx.fillStyle = '#9AD7F0'; ctx.fillRect(mx + p.x / WPX * mw - 2 * dpr, my + p.y / WPY * mh - 2 * dpr, 4 * dpr, 4 * dpr); }
    for (const c of CHESTS) if (chestState.seen[c.i] && !chestState.open[c.i]) { ctx.fillStyle = '#FFE68A'; ctx.fillRect(mx + c.x / WPX * mw - 2 * dpr, my + c.y / WPY * mh - 2 * dpr, 4 * dpr, 3 * dpr); }
    if (qt) { ctx.strokeStyle = '#F2C14E'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(mx + qt.x / WPX * mw, my + qt.y / WPY * mh, (4 + Math.sin(now / 200) * 1.5) * dpr, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#F2C14E'; ctx.beginPath(); ctx.arc(mx + P.x / WPX * mw, my + P.y / WPY * mh, 3.5 * dpr, 0, 7); ctx.fill();
  }
  if (touch && started && !dialog && !lookOpen && !rolesOpen) drawJoy();

}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  shake.t = Math.max(0, shake.t - dt); if (shake.t <= 0) shake.m = 2;
  if (hitstop > 0) hitstop -= dt;   // hit-stop: freeze the world for a few frames on a hit, then carry on
  else { update(dt); ambient(dt, now, { w: cv.width / zoom, h: cv.height / zoom }); }
  if (lookOpen) drawLookPreview(dt);
  if (bigOpen) drawBigMap(now);
  if (cutsceneOpen) drawCutscene(dt, now);
  if (hitstop > 0) typeTick(dt);
  draw(now);
  requestAnimationFrame(frame);
}

(async () => {
  const srcs = [SRC.ground, SRC.overlay, SRC.mini, SRC.gloop, SRC.sporecap, SRC.bat, 'data:image/png;base64,' + AV.atlas, 'data:image/png;base64,' + AV.weapons];
  let done = 0;
  const bar = $('loadBar');
  [IM.ground, IM.overlay, IM.mini, IM.gloop, IM.sporecap, IM.bat, ATLAS, WEAP] = await Promise.all(srcs.map((u) => load(u).then((i) => { done++; if (bar) bar.style.width = Math.round(done / srcs.length * 100) + '%'; return i; })));
  IM.king = IM.gloop;
  IM.mossboss = IM.gloop;
  buildHero();
  IM.npcFrames = WORLD.npcs.map((n) => frameSet(NPC_LOOKS[n.name] || PRESETS.boy[0][1]));
  for (const b of $('gtabs').children) { const c = b.querySelector('canvas'), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(composeAvatar({ gender: b.dataset.g, ...PRESETS[b.dataset.g][0][1] }, 'down', 0), 4, 0, 26, 26, 0, 0, 22, 22); }
  { const w = want(); for (let i = 0; i < w.gloop; i++) spawnMob('gloop'); for (let i = 0; i < w.sporecap; i++) spawnMob('sporecap'); }
  updateSkillUI(true);
  if (Q.i > 0) startGame();   // the welcome card is for new players only
  claimRewards();
  if (!store.get('eldmere-intro-seen', false)) openCutscene();
  window.__eld = { world: () => WORLD, PARTY, openParty, story, errandsToday, errand, openJournal, afterDelve, dayPick, storyTalk, trail, spawnKing, CHESTS, POTS, HERBS, openBigMap, render: (grids) => grids.map((rows) => {   // debug: draw composites in a grid, 6x
    const sc = 6, c = document.createElement('canvas'); c.width = Math.max(...rows.map((r) => r.length)) * 36 * sc; c.height = rows.length * 50 * sc;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#466E46'; x.fillRect(0, 0, c.width, c.height);
    rows.forEach((r, j) => r.forEach(([lk, fc, f], i) => { const g = lk.gender || 'boy'; const img = composeAvatar({ gender: g, ...PRESETS[g][0][1], ...lk }, fc, f || 0); x.drawImage(img, i * 36 * sc, j * 50 * sc, 34 * sc, 48 * sc); }));
    return c.toDataURL(); }), setZoom: (z) => { zoom = z * dpr; }, P, mobs, loot, Q, LOLO, setClock: (m) => { clock = m; }, attack, skill, chooseRole, openLook, openRoles, act, look: () => LOOK, fx, shots, gadgets, teleport: (x, y) => { P.x = x; P.y = y; }, setQ: (i) => { Q.i = i; } };
  requestAnimationFrame(frame);
  const ld = $('loading'); if (ld) ld.remove();
})();
}
</script>
</body>
</html>

