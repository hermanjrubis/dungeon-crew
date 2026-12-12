
// ---------------- ambient life
const butterflies = Array.from({ length: 14 }, () => { const [tx, ty] = pick(WORLD.spawns.gloop); return { x: tx * T, y: ty * T, a: Math.random() * 6, c: pick(['#F4E6A0', '#E58FB8', '#9AD7F0', '#F4F0FF']) }; });
const flies = Array.from({ length: 40 }, () => ({ x: 0, y: 0, a: Math.random() * 6, live: false }));
function ambient(dt, now, view) {
  const n = night();
  updateAmbientAudio(dt);
  if (Math.random() < dt * 9) { const [tx, ty] = pick(WORLD.water); parts.push({ x: tx * T + rnd(2, 22), y: ty * T + rnd(2, 22), vx: 0, vy: 0, life: .7, c: '#E8F4FF', g: 0, spark: true }); }
  if (n < .6 && Math.random() < dt * 5) { const [tx, ty] = pick(WORLD.forest); if (Math.abs(tx * T - P.x) < view.w && Math.abs(ty * T - P.y) < view.h) parts.push({ x: tx * T, y: ty * T - 20, vx: rnd(8, 20), vy: rnd(10, 20), life: 2.6, c: pick(['#5A9A50', '#C8A040', '#8CC85A']), g: 0, leaf: true, a: Math.random() * 6 }); }
  for (const ch of WORLD.chimneys) if (Math.random() < dt * 3) parts.push({ x: ch.x + rnd(-2, 2), y: ch.y, vx: rnd(4, 10), vy: rnd(-16, -10), life: 2.4, c: 'rgba(170,164,180,', g: 0, smoke: true, r: 3 });
  const fire = WORLD.lights.find((l) => l.k === 'fire');
  if (Math.random() < dt * 8) parts.push({ x: fire.x + rnd(-4, 4), y: fire.y + 4, vx: rnd(-6, 6), vy: rnd(-40, -25), life: .8, c: pick(['#FFD45E', '#F28A2A']), g: 0 });
  const portal = WORLD.lights.find((l) => l.k === 'portal');
  if (Math.random() < dt * 6) { const a = Math.random() * 6.28; parts.push({ x: portal.x + Math.cos(a) * 30, y: portal.y + Math.sin(a) * 30, vx: -Math.cos(a) * 30, vy: -Math.sin(a) * 30, life: 1, c: pick(['#9AD7F0', '#C8E8FF', '#B89AF0']), g: 0 }); }
  if (Math.abs(CIRCLE.x - P.x) < view.w && Math.abs(CIRCLE.y - P.y) < view.h) for (const p of PEDS) if (p.role !== P.role && Math.random() < dt * 4) parts.push({ x: p.x + rnd(-6, 6), y: p.y - 10, vx: 0, vy: rnd(-26, -12), life: 1.2, c: ROLES[p.role].hex, g: 0, glow: true });
  for (const b of butterflies) { b.a += dt * 3; b.x += Math.cos(b.a * .37) * dt * 14; b.y += Math.sin(b.a * .29) * dt * 10; }
  for (const f of flies) {
    if (n > .4 && !f.live) { f.live = true; f.x = P.x + rnd(-view.w / 2, view.w / 2); f.y = P.y + rnd(-view.h / 2, view.h / 2); }
    if (n <= .4) f.live = false;
    f.a += dt; f.x += Math.cos(f.a * 1.3) * dt * 9; f.y += Math.sin(f.a * 1.7) * dt * 7;
  }
}

// ---------------- update
let zoneName = '', zoneTimer = 0, last = performance.now(), arrived = false;
function startGame() { if (started) return; started = true; $('intro').style.display = 'none'; setTimeout(() => questBanner(Q.i === 0 ? 'Your first quest' : 'Current quest'), 400); }
function zoneAt() { const tx = P.x / T, ty = P.y / T; return WORLD.zones.find((z) => tx >= z.x0 && tx <= z.x1 + 1 && ty >= z.y0 && ty <= z.y1 + 1); }
function collide(nx, ny) {
  for (const [cx, cy] of [[nx - 5, ny - 5], [nx + 5, ny - 5], [nx - 5, ny], [nx + 5, ny]]) if (solid(cx, cy)) return true;
  return false;
}
function tryMove(dx, dy) {
  if (dx) {
    if (!collide(P.x + dx, P.y)) P.x += dx;
    else {
      // Gentle corner slide when grazing the edge of a 1-tile gap (stalls, benches, doorways)
      const step = Math.min(Math.abs(dx), 2.2);
      if (!collide(P.x + dx, P.y - 7) && !collide(P.x, P.y - step)) P.y -= step;
      else if (!collide(P.x + dx, P.y + 7) && !collide(P.x, P.y + step)) P.y += step;
    }
  }
  if (dy) {
    if (!collide(P.x, P.y + dy)) P.y += dy;
    else {
      const step = Math.min(Math.abs(dy), 2.2);
      if (!collide(P.x - 7, P.y + dy) && !collide(P.x - step, P.y)) P.x -= step;
      else if (!collide(P.x + 7, P.y + dy) && !collide(P.x + step, P.y)) P.x += step;
    }
  }
}
function ghost() { P.ghosts.push({ x: P.x, y: P.y, face: P.face, f: P.anim ? 3 : 0, life: .25 }); }
function updateLolo(dt) {
  const L = LOLO; L.sayT -= dt; L.moving = false;
  if (L.state === 'lead' || L.state === 'back') {
    const dP = Math.hypot(P.x - L.x, P.y - L.y);
    if (L.state === 'lead' && dP > 130) { L.face = Math.abs(P.x - L.x) > Math.abs(P.y - L.y) ? (P.x < L.x ? 'left' : 'right') : (P.y < L.y ? 'up' : 'down'); if (L.sayT <= 0) loloSay(pick(['Over here, apo!', 'This way!', 'Follow me, apo!'])); return; }
    const w = L.path[0];
    if (!w) { L.state = L.state === 'lead' ? 'circle' : 'home'; L.face = 'down'; return; }
    const dx = w.x - L.x, dy = w.y - L.y, d = Math.hypot(dx, dy), sp = (L.state === 'lead' ? 70 : 90) * dt;
    if (d <= sp) { L.x = w.x; L.y = w.y; L.path.shift(); } else { L.x += dx / d * sp; L.y += dy / d * sp; L.moving = true; L.face = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'); }
    L.t += dt;
  }
  if (L.state === 'circle' && Q.i === 1 && !dialog && Math.hypot(P.x - L.x, P.y - L.y) < 90) {
    L.face = 'down';
    openDialog('Lolo Tomas', ['Here we are: the Circle of Callings. Long ago, six heroes left their weapons here for the ones who would come after.',
      'Walk up to each weapon and press E to feel it. Choose the one that fits your heart, apo. A Knight, an Archer, a Mage... it is up to you.'], () => advance());
  }
  if (L.state === 'circle' && Q.i >= 3 && !P.gift && Math.hypot(P.x - L.x, P.y - L.y) > 340) { L.x = L.hx; L.y = L.hy; L.state = 'home'; L.face = 'down'; }
}
function updateGift(dt) {
  const G = P.gift; if (!G) return; G.t += dt; const R = ROLES[G.role];
  if (G.t - dt <= 0) { fx.push({ k: 'beam', x: P.x, y: P.y, t: 0, life: 1.6, c: R.c, w: 26 }); P.face = 'down'; }
  if (G.t > 1.1 && !G.landed) {
    G.landed = true; shakeIt(.25, 3); fx.push({ k: 'flash', x: P.x, y: P.y - 18, r: 80, t: 0, life: .4, c: R.c }); fx.push({ k: 'ring', x: P.x, y: P.y - 2, r0: 6, r1: 90, t: 0, life: .5, c: R.c, w: 4, flat: true });
    burst(P.x, P.y - 20, R.hex, 40, 180, .8); sfx.level(); toast('You got the ' + R.wname + '!', `You are now a ${R.name}. Click: ${R.sk[0]} · Q or right click: ${R.sk[1]} · Space: ${R.sk[2]}`);
  }
  if (G.t > 1.9) {
    P.gift = null;
    if (G.first && Q.i === 2) openDialog('Lolo Tomas', [`The Circle has answered! The ${R.wname} chose you as much as you chose it.`, 'Now go and test it. Slimes are bothering the fields south of town. Defeat three of them for me.',
      touch ? 'Tap Hit to attack, and Q and F for your skills. This calling is yours now. Changing it later costs 100 gold at the Circle.' : 'Click attacks, right click or Q is your skill, Space is your special. You can come back here to switch weapons anytime.'], () => advance());
    else tip('switch', `Switched to ${R.name}. Q: ${R.sk[1]}, F: ${R.sk[2]}.`, true);
  }
}
function updateShots(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    if (s.delay > 0) { s.delay -= dt; continue; }
    s.life -= dt; s.trail.push({ x: s.x, y: s.y }); if (s.trail.length > 8) s.trail.shift();
    if (s.land) { s.x += s.vx * dt; s.y += s.vy * dt; continue; }   // falling arrows and meteors land in updateZones
    if (s.homing) { const m = nearestMob(null, s); if (m && Math.hypot(m.x - s.x, m.y - 8 - s.y) < 170) { const want = Math.atan2(m.y - 8 - s.y, m.x - s.x), cur = Math.atan2(s.vy, s.vx), na = cur + clamp(angDiff(want, cur), -6 * dt, 6 * dt), sp = Math.hypot(s.vx, s.vy); s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp; } }
    s.x += s.vx * dt; s.y += s.vy * dt; if (s.spin !== undefined) s.spin += dt * 14;
    if (s.kind === 'fireball' && Math.random() < .8) parts.push({ x: s.x + rnd(-3, 3), y: s.y + rnd(-3, 3), vx: rnd(-20, 20), vy: rnd(-40, -10), life: .4, c: pick(['#FFD45E', '#FF8A2A', '#E0581E']), g: 0, glow: true });
    if ((s.kind === 'rock' || s.kind === 'boulder') && Math.random() < .5) parts.push({ x: s.x, y: s.y + 4, vx: rnd(-10, 10), vy: rnd(-20, -5), life: .5, c: 'rgba(150,130,110,', g: 0, smoke: true, r: s.kind === 'boulder' ? 3 : 2 });
    let dead = s.life <= 0 || (!s.fly && tall(s.x, s.y + 6));
    if (!dead) for (const p of POTS) if (!p.broken && Math.hypot(p.x - s.x, p.y - 6 - s.y) < s.r + 7) { breakPot(p); if (!s.pierce && !s.explode) dead = true; }
    for (const m of mobs) {
      if (dead || m.dead || s.hit.has(m)) continue;
      if (Math.hypot(m.x - s.x, m.y - 8 * (KIND[m.type].scale || 1) - s.y) < s.r + 9 * (KIND[m.type].scale || 1)) {
        s.hit.add(m);
        if (s.explode) { dead = true; break; }
        hitMob(m, s.dmg, { a: Math.atan2(s.vy, s.vx), kb: s.kb || (s.kind === 'rock' ? 200 : 140), stun: s.stun, c: s.c });
        if (!s.pierce) dead = true;
      }
    }
    if (dead) {
      if (s.explode) explode(s.x, s.y, s.explode, s.dmg, s.c || ROLES.mage.c);
      else { const c = s.c || (P.role ? ROLES[P.role].c : [255, 255, 255]); fx.push({ k: 'flash', x: s.x, y: s.y, r: 14, t: 0, life: .14, c }); burst(s.x, s.y, rgbHex(c), 6, 70, .3); }
      shots.splice(i, 1);
    }
  }
}
function updateZones(dt) {
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i]; z.t += dt; z.every -= dt;
    if (z.k === 'rain' && z.every <= 0 && z.t < z.life - .3) {   // arrows fall from the sky onto the spot
      z.every = .045; const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 46;
      shots.push({ kind: 'fall', x: z.x + Math.cos(a) * r + 30, y: z.y + Math.sin(a) * r * .6 - 120, tx: z.x + Math.cos(a) * r, ty: z.y + Math.sin(a) * r * .6, vx: -30 / .25, vy: 120 / .25, life: .25, dmg: .4, r: 0, trail: [], hit: new Set(), fly: true, c: z.c, land: true });
    }
    if (z.k === 'meteors' && z.every <= 0 && z.n < 6) {
      z.every = .22; z.n++; const m = mobs.filter((q) => !q.dead && Math.hypot(q.x - z.x, q.y - z.y) < 90);
      const tg = m.length && Math.random() < .6 ? pick(m) : { x: z.x + rnd(-65, 65), y: z.y + rnd(-45, 45) };
      shots.push({ kind: 'meteor', x: tg.x + 70, y: tg.y - 180, tx: tg.x, ty: tg.y, vx: -70 / .45, vy: 180 / .45, life: .45, dmg: 1.5, r: 0, trail: [], hit: new Set(), fly: true, c: z.c, land: true, big: true });
    }
    if (z.t >= z.life) zones.splice(i, 1);
  }
  // falling arrows and meteors land, then hit what is under them
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; if (!s.land || s.life > 0) continue;
    if (s.big) explode(s.tx, s.ty, 40, s.dmg, s.c);
    else { fx.push({ k: 'flash', x: s.tx, y: s.ty, r: 10, t: 0, life: .1, c: s.c }); for (const m of mobs) if (!m.dead && Math.hypot(m.x - s.tx, m.y - s.ty) < 15) hitMob(m, s.dmg, { kb: 60, c: s.c }); }
    shots.splice(i, 1);
  }
}
function updateGadgets(dt) {
  for (let i = gadgets.length - 1; i >= 0; i--) {
    const g = gadgets[i]; g.life -= dt;
    if (g.kind === 'turret') {
      g.build = Math.max(0, g.build - dt); g.cd -= dt; const m = nearestMob(null, g);
      if (m && Math.hypot(m.x - g.x, m.y - g.y) < 170) { g.aim = Math.atan2(m.y - 8 - (g.y - 12), m.x - g.x); if (g.cd <= 0 && !g.build) { g.cd = .5; shots.push({ kind: 'tbolt', x: g.x + Math.cos(g.aim) * 8, y: g.y - 12 + Math.sin(g.aim) * 8, vx: Math.cos(g.aim) * 420, vy: Math.sin(g.aim) * 420, a: g.aim, life: .5, dmg: .45, r: 4, trail: [], hit: new Set(), c: [255, 205, 100], fly: true }); sfx.clank(); g.recoil = .1; } }
      g.recoil = Math.max(0, (g.recoil || 0) - dt);
    }
    if (g.kind === 'mine') {
      g.t += dt; g.arm -= dt;
      if (g.arm <= 0 && mobs.some((m) => !m.dead && Math.hypot(m.x - g.x, m.y - g.y) < 20)) { explode(g.x, g.y - 4, 50, 2, [255, 170, 70]); g.life = 0; }
    }
    if (g.life <= 0) { if (g.kind === 'turret') burst(g.x, g.y - 8, '#C8C0B0', 10, 80, .4, false); gadgets.splice(i, 1); }
  }
}
function update(dt) {
  clock += dt * (fast ? 60 : 4);
  let vx = 0, vy = 0;
  if (!busy() && !P.gift) {
    if (keys['a'] || keys['arrowleft']) vx -= 1;
    if (keys['d'] || keys['arrowright']) vx += 1;
    if (keys['w'] || keys['arrowup']) vy -= 1;
    if (keys['s'] || keys['arrowdown']) vy += 1;
    if (joy && Math.hypot(joy.dx, joy.dy) > 12) { const m = Math.hypot(joy.dx, joy.dy); vx = joy.dx / m; vy = joy.dy / m; }
  }
  const len = Math.hypot(vx, vy), run = keys['shift'] || (joy && Math.hypot(joy.dx, joy.dy) > 90);
  P.moving = len > 0 && !P.dash && !P.roll;
  if (P.moving && (P.stepT = (P.stepT || 0) - dt) <= 0) { P.stepT = run ? .22 : .3; sfx.step(); }   // footsteps
  if (P.dash) {   // Shield Bash: a fast dash that stuns
    P.dash.t -= dt; tryMove(Math.cos(P.dash.a) * P.dash.sp * dt, Math.sin(P.dash.a) * P.dash.sp * dt); if (Math.random() < .7) ghost();
    for (const m of mobs) if (!m.dead && !P.dash.hit.has(m) && Math.hypot(m.x - P.x, m.y - P.y) < 24) { P.dash.hit.add(m); hitMob(m, 1.4, { stun: 1.4, kb: 300, a: P.dash.a }); sfx.stun(); }
    if (P.dash.t <= 0) { P.dash = null; fx.push({ k: 'ring', x: P.x, y: P.y - 2, r0: 4, r1: 30, t: 0, life: .25, c: ROLES.knight.c, w: 3, flat: true }); }
  } else if (P.roll) {   // Dodge Roll: fixed-speed invulnerable roll in movement direction (matches dungeon)
    const R = P.roll; R.t -= dt; tryMove(Math.cos(R.a) * R.sp * dt, Math.sin(R.a) * R.sp * dt); if (Math.random() < .5) ghost();
    if (Math.random() < .6) parts.push({ x: P.x + rnd(-4, 4), y: P.y - 1, vx: rnd(-10, 10), vy: rnd(-12, -4), life: .4, c: 'rgba(200,180,140,', g: 0, smoke: true, r: 2 });
    if (R.t <= 0) P.roll = null;
  } else if (P.moving) {
    if (!started) startGame();
    const roleMul = (P.role && ROLES[P.role].speedMul ? ROLES[P.role].speedMul : 1) * (story.boots ? 1.1 : 1);
    const sp = (run ? 150 : 92) * roleMul * dt * (P.anim && P.anim.kind !== 'cast' ? .5 : 1); vx = vx / len * sp; vy = vy / len * sp;
    tryMove(vx, vy);
    if (!P.anim) P.face = Math.abs(vy) > Math.abs(vx) * 0.9 ? (vy < 0 ? 'up' : 'down') : (vx < 0 ? 'left' : 'right');
    const before = Math.floor(P.t / 0.28); P.t += Math.hypot(vx, vy) / 50;   // walk frames follow the distance walked, so feet don't skate
    if (run && Math.floor(P.t / 0.28) !== before) parts.push({ x: P.x + rnd(-4, 4), y: P.y - 1, vx: rnd(-10, 10), vy: rnd(-12, -4), life: .4, c: 'rgba(200,180,140,', g: 0, smoke: true, r: 2 });
  } else P.t = 0;
  if (P.kx || P.ky) { tryMove(P.kx * dt, P.ky * dt); P.kx *= 0.82; P.ky *= 0.82; if (Math.abs(P.kx) + Math.abs(P.ky) < 2) P.kx = P.ky = 0; }
  for (const k of ['a', 'q', 'f']) P.cds[k] = Math.max(0, P.cds[k] - dt);
  P.comboT = Math.max(0, P.comboT - dt); P.inv = Math.max(0, P.inv - dt); P.taunt = Math.max(0, P.taunt - dt);
  if (P.anim) { P.anim.t -= dt; if (P.anim.t <= 0) P.anim = null; }
  if (P.stance > 0) P.stance -= dt;
  if (P.shield) { P.shield.t -= dt; if (P.shield.t <= 0) P.shield = null; }
  if (P.regen > 0) { P.regen -= dt; P.hp = Math.min(P.max, P.hp + dt * 8); if (Math.random() < dt * 10) parts.push({ x: P.x + rnd(-10, 10), y: P.y - rnd(4, 30), vx: 0, vy: -26, life: .6, c: pick(['#C8E8FF', '#FFFFFF', '#7EE8C8']), g: 0, glow: true }); }
  if (P.hp < P.max && P.inv <= 0) P.hp = Math.min(P.max, P.hp + dt * 1.5);
  for (let i = P.ghosts.length - 1; i >= 0; i--) { P.ghosts[i].life -= dt; if (P.ghosts[i].life <= 0) P.ghosts.splice(i, 1); }
  if (P.role && !P.gift && Math.random() < dt * 5) {   // the weapon gives off a few sparks of its color
    const fc = P.face === 'left' || P.face === 'right' ? 'side' : P.face, h = handAt(LOOK.gender, fc, 0), hx = P.face === 'left' ? 32 - h[0] : h[0];
    parts.push({ x: P.x - 16 + hx + rnd(-5, 5), y: P.y - 44 + h[1] - rnd(4, 14), vx: rnd(-6, 6), vy: rnd(-22, -10), life: .7, c: ROLES[P.role].hex, g: 0, glow: true });
  }
  updateLolo(dt); updateGift(dt); updateWorld(dt); typeTick(dt); updateGuide(dt); updateParty(dt); updateStoryHud(); updateSong(dt); updateShots(dt); updateZones(dt); updateGadgets(dt);
  if ((townCacheT += dt) >= 2) { townCacheT = 0; saveTownState(); }
  // monsters
  if (inGrotto) {
    const alive = mobs.filter((m) => !m.dead);
    if (!grottoCleared && alive.length === 0) {
      grottoCleared = true;
      grottoState.day = grottoToday();
      store.set('eldmere-grotto', grottoState);
      sfx.level(); shakeIt(.25, 3);
      for (const c of grottoChests) {
        fx.push({ k: 'ring', x: c.x, y: c.y, r0: 6, r1: 36, t: 0, life: .6, c: [255, 220, 120], w: 3, flat: true });
        burst(c.x, c.y - 6, '#FFE68A', 16, 110, .6);
      }
      toast('Mossy Grotto cleared!', 'The 3 treasure chests at the north alcove are now unlocked!');
    }
  } else {
    const w = want();
    for (const type of Object.keys(w)) {
      const alive = mobs.filter((m) => m.type === type && !m.dead && !m.leaving);
      if (alive.length < w[type] && Math.random() < dt * 1.5) spawnMob(type);
      // when morning comes, extra monsters out of sight slip away
      if (alive.length > w[type] && Math.random() < dt * .5) { const m = alive.find((q) => Math.hypot(q.x - P.x, q.y - P.y) > 320); if (m) m.leaving = 1; }
    }
  }
  for (const m of mobs) if (m.leaving && (m.leaving -= dt) <= 0) m.gone = true;
  for (let i = mobs.length - 1; i >= 0; i--) if (mobs[i].gone) mobs.splice(i, 1);
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i], k = KIND[m.type]; m.t += dt; m.hurt = Math.max(0, m.hurt - dt);
    if (m.dead) { m.dead -= dt; if (m.dead <= 0) mobs.splice(i, 1); continue; }
    if (m.type === 'bat' && !inGrotto && night() < .2) { m.dead = .01; continue; }
    if (m.stun > 0) { m.stun -= dt; moveBody(m, m.kx * dt, m.ky * dt, k.fly); m.kx *= .85; m.ky *= .85; m.moving = false; continue; }
    const dx = P.x - m.x, dy = P.y - m.y, d = Math.hypot(dx, dy);
    let sp = k.speed, dir = m.dir;
    if ((d < 120 || (P.taunt > 0 && d < 200)) && !inTown(P.x, P.y)) { dir = Math.atan2(dy, dx) + (k.fly ? Math.sin(m.t * 5) * .8 : 0); sp = k.chase; m.angry = true; }
    else { m.angry = false; m.think -= dt; if (m.think <= 0) { m.think = rnd(1, 3); m.dir = Math.random() * 6.28; m.rest = Math.random() < .4; } if (m.rest) sp = 0; }
    if (inTown(m.x + Math.cos(dir) * 10, m.y + Math.sin(dir) * 10)) { m.dir += Math.PI; dir = m.dir; }
    moveBody(m, Math.cos(dir) * sp * dt + m.kx * dt, Math.sin(dir) * sp * dt + m.ky * dt, k.fly);
    m.kx *= .85; m.ky *= .85; m.moving = sp > 0;
    if (d < 14 * (k.scale || 1)) hurtPlayer(k.dmg, m);
  }
  // loot
  for (let i = loot.length - 1; i >= 0; i--) {
    const l = loot[i]; l.t += dt;
    if (l.t < .45) { l.x += l.vx * dt; l.y += l.vy * dt; l.vy += 260 * dt; }
    const d = Math.hypot(P.x - l.x, P.y - 6 - l.y);
    if (l.t > .45 && d < 46) { l.x += (P.x - l.x) * dt * 8; l.y += (P.y - 6 - l.y) * dt * 8; }
    if (l.t > .45 && d < 10) {
      if (l.kind === 'coin') { P.gold += l.amt; if (Q.i === 4) { Q.n += l.amt; store.set('eldmere-quest2', Q); if (Q.n >= 30) advance(); } floats.push({ x: P.x, y: P.y - 48, text: '+' + l.amt + ' gold', c: '#F2C14E', life: .9, s: 1 }); sfx.coin(); store.set('eldmere-gold', P.gold); }
      if (l.kind === 'heart') { P.hp = Math.min(P.max, P.hp + 20); floats.push({ x: P.x, y: P.y - 48, text: '+20 HP', c: '#FF7A66', life: .9, s: 1 }); sfx.drink(); }
      if (l.kind === 'potion') { P.pots++; floats.push({ x: P.x, y: P.y - 48, text: '+1 potion', c: '#E58FB8', life: .9, s: 1 }); sfx.coin(); }
      loot.splice(i, 1);
    } else if (l.t > 30) loot.splice(i, 1);
  }
  if (parts.length > 600) parts.splice(0, parts.length - 600);
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; if (p.leaf) p.a += dt * 3; if (p.life <= 0) parts.splice(i, 1); }
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.life -= dt; f.y += (f.vy || -22) * dt; if (f.vy) f.vy *= .9; f.pop = (f.pop || 0) + dt; if (f.life <= 0) floats.splice(i, 1); }
  for (let i = fx.length - 1; i >= 0; i--) { fx[i].t += dt; if (fx[i].t >= fx[i].life) fx.splice(i, 1); }
  target = busy() ? null : nearest();
  if (started) tip('move', touch ? 'Follow the gold arrow to your quest. Tap E near people to talk.' : 'Follow the gold arrow to your quest. Press E near people to talk.');
  { const m = nearestMob(); if (m && Math.hypot(m.x - P.x, m.y - P.y) < 110 && !inTown(P.x, P.y)) tip('attack', touch ? 'Monster nearby! Tap Hit to attack.' : 'Monster nearby! Click to attack where you aim.'); }
  if (P.role && Q.i >= 3) tip('skills', touch ? 'Tap Q and F for your skills. The ring shows the cooldown.' : 'Right click or Q, and Space, are your skills. The bar at the bottom shows the cooldowns.');
  if (P.hp < P.max * .4 && P.pots > 0) tip('potion', touch ? 'Low HP: tap Pot to drink a potion.' : 'Low HP: press R to drink a potion.');
  if (night() > .6) tip('night', 'Night has fallen. Bats come out, and the lamps keep you safe in town.');
  tipT -= dt; $('tip').style.display = tipT > 0 && !busy() && toastT <= 0 && qbT <= 0 ? 'block' : 'none';
  $('lv').textContent = P.lv; $('xpbar').style.width = Math.min(100, P.xp / xpNext(P.lv) * 100) + '%';
  { const xt = `XP ${Math.floor(P.xp)} / ${xpNext(P.lv)}`; if ($('xpt').textContent !== xt) $('xpt').textContent = xt; }
  const z = zoneAt();
  if (z && z.name !== zoneName) { zoneName = z.name; zoneTimer = 2.6; $('zone').innerHTML = ''; const a = document.createTextNode(z.name), s = document.createElement('small'); s.textContent = z.name === 'Hearthhold' ? 'Safe town' : z.name === 'Starfall Hill' ? 'Circle of Callings' : 'Eldmere'; $('zone').append(a, s); }
  zoneTimer -= dt; $('zone').classList.toggle('on', zoneTimer > 0 && !(touch && (tipT > 0 || toastT > 0)));
  toastT -= dt; if (toastT <= 0) $('toast').style.display = 'none';
  if (toastT <= 0 && qbT <= 0 && toastQueue.length) showToast(...toastQueue.shift());
  $('hpn').textContent = Math.ceil(P.hp); $('hpm').textContent = P.max; $('vig').style.opacity = P.hp < P.max * .35 ? .6 + Math.sin(performance.now() / 180) * .3 : 0;
  { const nn = night() > .5; if ($('sunico').dataset.n !== String(nn)) { $('sunico').dataset.n = nn; $('sunico').className = 'ico ' + (nn ? 'moon' : 'sun'); } }
  { const pg = QUESTS[Q.i].prog; $('qbarw').style.display = pg ? 'block' : 'none'; if (pg) $('qbar').style.width = (pg() * 100) + '%'; }
   $('hpbar').style.width = (P.hp / P.max * 100) + '%'; $('shbar').style.width = P.shield ? (P.shield.hp / P.max * 100) + '%' : '0%';
  $('gold').textContent = P.gold; $('pots').textContent = P.pots; $('clock').textContent = clockText() + (fast ? ' · fast' : '');
  updateSkillUI();
}
