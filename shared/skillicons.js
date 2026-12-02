// The skill pictures on the action bars (town and dungeon): one 16x16 canvas per class skill.
// Slot q is the first skill (Q / right click), f the second (Space).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.DC = root.DC || {}; root.DC.skillIcons = factory(); }
})(this, function () {
  function pix(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; fn(x); return c; }
  const R_ = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const DISC = (x, c, cx, cy, r) => { x.fillStyle = c; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * .6) x.fillRect(cx + i, cy + j, 1, 1); };
  const LINE = (x, c, x0, y0, x1, y1) => { x.fillStyle = c; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) x.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1); };
  const O = '#120D0B';
  const HEX = { knight: '#F2C14E', archer: '#8CE05A', mage: '#FF8A2A', warden: '#5EC88A', engineer: '#E8C878', cleric: '#7AC8F0' };

  function skillIcon(role, slot, hex) {
    const key = role + slot, C = hex || HEX[role] || '#F2C14E';
  return pix(16, 16, (x) => {
      switch (key) {
        case 'knightq': R_(x, O, 3, 1, 10, 10); R_(x, O, 4, 11, 8, 2); R_(x, O, 6, 13, 4, 2); R_(x, '#F2C14E', 4, 2, 8, 8); R_(x, '#F2C14E', 5, 10, 6, 2); R_(x, '#F2C14E', 7, 12, 2, 2); R_(x, '#B8402E', 7, 3, 2, 8); R_(x, '#B8402E', 5, 5, 6, 2); R_(x, '#FFF2A8', 4, 2, 2, 2); break;
        case 'knightf': DISC(x, '#7A2A2A', 8, 8, 7); DISC(x, '#FF7A50', 8, 8, 4); DISC(x, '#FFE0A0', 8, 8, 2); for (const [a, b] of [[7, 0], [7, 14], [0, 7], [14, 7]]) R_(x, '#FF7A50', a, b, 2, 2); break;
        case 'archerq': for (let i = 0; i < 3; i++) { LINE(x, '#E8D8B0', 2 + i * 4, 1, 5 + i * 4, 9); R_(x, C, 5 + i * 4, 9, 2, 3); R_(x, '#FFFFFF', 5 + i * 4, 11, 1, 2); } R_(x, '#3E6A2E', 0, 14, 16, 2); break;
        case 'archerf': for (let a = 0; a < 5.2; a += .25) R_(x, C, Math.round(8 + Math.cos(a) * 5), Math.round(8 + Math.sin(a) * 5), 2, 2); R_(x, '#FFFFFF', 11, 2, 3, 2); R_(x, '#FFFFFF', 12, 4, 2, 2); break;
        case 'mageq': for (let i = 0; i < 5; i++) DISC(x, ['#8A2A10', '#E0581E', '#FF8A2A', '#FFB84A', '#FFE6A0'][i], 6 - i, 10 - i, 1); DISC(x, '#8A2A10', 10, 6, 5); DISC(x, '#FF8A2A', 10, 6, 4); DISC(x, '#FFE6A0', 9, 5, 2); break;
        case 'magef': for (const [cx, cy, r] of [[5, 5, 3], [11, 10, 4]]) { LINE(x, '#FF8A2A', cx + 2, cy - 2, cx + 6, cy - 6); DISC(x, '#5A3A2A', cx, cy, r); DISC(x, '#E0581E', cx - 1, cy - 1, r - 2); } break;
        case 'wardenq': DISC(x, O, 9, 8, 6); DISC(x, '#8A8498', 9, 8, 5); DISC(x, '#B8B2C8', 8, 6, 2); R_(x, '#5EC88A', 9, 9, 2, 2); for (const y of [5, 8, 11]) R_(x, '#C8C0B0', 0, y, 3, 1); break;
        case 'wardenf': R_(x, '#5A4A3A', 0, 12, 16, 4); LINE(x, O, 3, 12, 6, 15); LINE(x, O, 6, 12, 9, 14); LINE(x, O, 11, 12, 13, 15); for (const r of [3, 5, 7]) for (let a = 3.3; a < 6.1; a += .3) R_(x, C, Math.round(8 + Math.cos(a) * r), Math.round(11 + Math.sin(a) * r * .8), 1, 1); break;
        case 'engineerq': R_(x, O, 2, 11, 12, 5); R_(x, '#5A5868', 3, 12, 10, 3); R_(x, O, 4, 4, 8, 8); R_(x, '#C8A04A', 5, 5, 6, 6); R_(x, '#E8C878', 5, 5, 2, 6); R_(x, O, 10, 6, 6, 3); R_(x, '#8A8498', 11, 7, 5, 1); R_(x, '#8CE05A', 7, 7, 2, 2); break;
        case 'engineerf': DISC(x, O, 8, 10, 6); DISC(x, '#5A5868', 8, 10, 5); DISC(x, '#8A8498', 7, 9, 2); R_(x, '#FF5A3A', 7, 6, 2, 2); R_(x, '#FFD45E', 7, 2, 2, 3); R_(x, '#FFD45E', 4, 3, 1, 2); R_(x, '#FFD45E', 11, 3, 1, 2); break;
        case 'clericq': DISC(x, '#2E6A3E', 8, 8, 7); DISC(x, '#F4F0FF', 8, 8, 6); R_(x, '#3EC86A', 6, 3, 4, 10); R_(x, '#3EC86A', 3, 6, 10, 4); break;
        case 'clericf': DISC(x, '#F6E7A6', 7, 8, 6); x.globalCompositeOperation = 'destination-out'; DISC(x, '#000', 10, 6, 5); x.globalCompositeOperation = 'source-over'; R_(x, '#BDE6FF', 12, 10, 2, 2); R_(x, '#FFFFFF', 13, 3, 1, 3); R_(x, '#FFFFFF', 12, 4, 3, 1); break;
      }
    });
  }

  return { skillIcon, pix, R_, DISC, LINE, HEX };
});
