// The living title screen: torchlight, rising embers, and a crew of heroes marching
// across the dungeon floor with a slime hopping after them. Drawn on a canvas behind
// the main menu, from the same sprite sheets the dungeon uses. Sleeps when the menu
// is hidden; holds still for people who ask their system for less motion.
(function () {
  const menu = document.getElementById('menu');
  if (!menu || !window.DC || !DC.sheets) return;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.createElement('canvas');
  cv.id = 'title-bg'; cv.setAttribute('aria-hidden', 'true');
  menu.prepend(cv);
  const ctx = cv.getContext('2d');

  // the crew: one of each hero in the four crew colours, then a gloop chasing them
  const CREW = [['knight', 'orange'], ['mage', 'teal'], ['archer', 'pink'], ['cleric', 'blue'], ['engineer', 'teal'], ['warden', 'orange']];
  const defs = new Map(DC.sheets.sheetFiles().map((d) => [d.key, d]));
  const load = (key) => {
    const d = defs.get(key); if (!d) return null;
    const img = new Image(); img.src = 'assets/' + d.file;
    return { d, img };
  };
  const walkers = CREW.map(([cls, color], i) => ({ s: load(`${cls}-${color}`), x: 0, i, t: Math.random() })).filter((w) => w.s);
  const gloop = { s: load('gloop'), x: 0, t: 0 };
  let W = 0, H = 0, dpr = 1, scale = 3, gap = 0, lap = 0, embers = [], last = 0, run = 0;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    scale = W < 600 ? 2 : 3; gap = 34 * scale; lap = W + gap * (walkers.length + 3);
    embers = Array.from({ length: still ? 0 : Math.round(W / 22) }, () => ember(true));
  }
  function ember(anywhere) {
    return { x: Math.random() * W, y: anywhere ? Math.random() * H : H + 10, v: 14 + Math.random() * 30, s: Math.random() < .2 ? 3 : 2, w: Math.random() * 6, a: .3 + Math.random() * .6 };
  }
  function frame(sheet, action, t) {
    const a = sheet.d.anims[action] || sheet.d.anims.idle;
    return a.start + (Math.floor(t * a.fps) % a.count);
  }
  function sprite(sheet, f, x, floorY, flip) {
    if (!sheet.img.complete || !sheet.img.naturalWidth) return;
    const sz = sheet.d.size, k = scale;
    ctx.save(); ctx.translate(Math.round(x), Math.round(floorY));
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(sheet.img, f * sz, 0, sz, sz, -sz * k / 2, -sz * k + 3 * k, sz * k, sz * k);
    ctx.restore();
  }
  function torch(x, y, t) {
    const fl = still ? 1 : .85 + Math.sin(t * 11 + x) * .08 + Math.sin(t * 23) * .05;
    const g = ctx.createRadialGradient(x, y, 4, x, y, 260 * fl);
    g.addColorStop(0, 'rgba(255,170,70,.30)'); g.addColorStop(.4, 'rgba(255,120,40,.10)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 280, y - 280, 560, 560);
    if (W < 700) return;   // phones: just the glow, so no torch sits on the menu text
    ctx.fillStyle = '#3A2A1E'; ctx.fillRect(x - 5, y + 6, 10, 26); ctx.fillStyle = '#5A4030'; ctx.fillRect(x - 9, y + 4, 18, 6);   // the sconce
    const h = 18 * fl;
    ctx.fillStyle = '#FF7A2E'; ctx.fillRect(x - 6, y - h + 6, 12, h);
    ctx.fillStyle = '#FFC44E'; ctx.fillRect(x - 4, y - h * .7 + 6, 8, h * .7);
    ctx.fillStyle = '#FFF2B8'; ctx.fillRect(x - 2, y - h * .35 + 6, 4, h * .35);
  }

  function draw(now) {
    const t = now / 1000, dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    // torchlight on the walls
    ctx.globalCompositeOperation = 'lighter';
    const ty = Math.min(H * .28, 240);
    torch(Math.max(36, W * .06), ty, t); torch(Math.min(W - 36, W * .94), ty, t + 2);
    ctx.globalCompositeOperation = 'source-over';
    // embers drifting up
    for (const e of embers) {
      e.y -= e.v * dt; e.x += Math.sin(t * 1.5 + e.w) * 8 * dt;
      if (e.y < -10) Object.assign(e, ember(false));
      ctx.globalAlpha = e.a * Math.min(1, e.y / (H * .5)); ctx.fillStyle = e.s > 2 ? '#FFD45E' : '#FF8A3C';
      ctx.fillRect(Math.round(e.x), Math.round(e.y), e.s, e.s);
    }
    ctx.globalAlpha = 1;
    // the floor and the march (not on short, sideways phone screens: it would run through the menu)
    if (H < 520) return;
    const floorY = H - 18 * scale;
    ctx.fillStyle = 'rgba(8,5,12,.65)'; ctx.fillRect(0, floorY - 2 * scale, W, H - floorY + 2 * scale);
    ctx.fillStyle = 'rgba(242,165,65,.18)'; ctx.fillRect(0, floorY - 2 * scale, W, scale);
    run = still ? lap * .55 : (run + dt * 40 * scale / 3) % lap;
    for (const w of walkers) {
      const x = run - w.i * gap;
      w.t += dt;
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(Math.round(x - 9 * scale), Math.round(floorY), 18 * scale, 2 * scale);
      sprite(w.s, frame(w.s, still ? 'idle' : 'walk', w.t), x, floorY, false);
    }
    if (gloop.s) {
      gloop.t += dt;
      const gx = run - (walkers.length + 1.4) * gap, hop = still ? 0 : Math.abs(Math.sin(gloop.t * 5)) * 10 * scale / 3;
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(Math.round(gx - 8 * scale), Math.round(floorY), 16 * scale, 2 * scale);
      sprite(gloop.s, frame(gloop.s, still ? 'idle' : 'walk', gloop.t), gx, floorY - hop, false);
    }
  }

  let raf = 0;
  function loop(now) {
    raf = 0;
    if (menu.classList.contains('hidden') || document.hidden) return;   // asleep; woken by the observer below
    draw(now);
    if (!still) raf = requestAnimationFrame(loop);
  }
  const wake = () => { if (!raf && !menu.classList.contains('hidden')) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  new MutationObserver(wake).observe(menu, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('resize', () => { resize(); if (still) wake(); });
  for (const w of [...walkers, gloop]) if (w.s) w.s.img.addEventListener('load', () => { if (still) wake(); });
  resize(); wake();
})();
