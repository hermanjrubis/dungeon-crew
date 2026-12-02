// Story runs: instead of three boxy rooms, each floor is one big winding cave
// to explore, then the boss lair. The cave is carved fresh every run:
//   - tunnels wind from the entrance (left) through three chambers to the
//     exit door (right), with a couple of side pockets off the way
//   - it holds the traps and monsters of all the rooms it replaces
//   - a dark floor keeps its dark part (with torches) at the far end
// The trap/monster placing and the "can you always get through" checks are
// the same as normal rooms (server/layout.js).
const { tryBuild, reachable, MONSTER_LETTERS } = require('./layout');

const CAVE_W = 44;
const CAVE_H = 24;
const TRIES = 40;
const OPEN_MIN = 0.44;      // at least this much of the map is cave (not rock)
const ENTRY_CLEAR = 9;      // no monster this close (tiles) to the entrance
const MONSTER_GAP = 2.3;    // monsters start at least this far apart (tiles)
const DARK_FROM = 0.75;     // a dark floor's last quarter is dark

function carveCave(rng) {
  const W = CAVE_W, H = CAVE_H;
  const g = Array.from({ length: H }, () => Array(W).fill('w'));
  const ri = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const inside = (x, y) => x >= 1 && y >= 1 && x <= W - 2 && y <= H - 2;
  const dig = (cx, cy, r) => {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if (inside(x, y) && (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.3) g[y][x] = 'f';
      }
    }
  };
  // a wobbly tunnel: walk toward the goal, drifting sideways now and then
  const tunnel = (ax, ay, bx, by) => {
    let x = ax, y = ay, guard = 0;
    while ((Math.abs(x - bx) > 0.6 || Math.abs(y - by) > 0.6) && guard++ < 400) {
      const dx = bx - x, dy = by - y, d = Math.hypot(dx, dy);
      const wob = (rng() - 0.5) * 1.6;
      x += dx / d + (-dy / d) * wob * 0.6;
      y += dy / d + (dx / d) * wob * 0.6;
      x = Math.max(2, Math.min(W - 3, x)); y = Math.max(2, Math.min(H - 3, y));
      dig(x, y, rng() < 0.3 ? 1.9 : 1.5);
    }
    dig(bx, by, 1.5);
  };
  const blob = (cx, cy, size) => {
    dig(cx, cy, size);
    for (let i = 0; i < 3; i++) dig(cx + ri(-size, size), cy + ri(-2, 2), size - 1 - rng());
  };

  const ey = ri(5, H - 6), dy = ri(5, H - 6);
  const stops = [[3, ey]];
  for (const fx of [0.27, 0.52, 0.77]) {
    const cx = Math.round(W * fx) + ri(-2, 2), cy = ri(5, H - 6);
    stops.push([cx, cy]);
  }
  stops.push([W - 4, dy]);
  for (let i = 0; i < stops.length - 1; i++) tunnel(stops[i][0], stops[i][1], stops[i + 1][0], stops[i + 1][1]);
  for (let i = 1; i < stops.length - 1; i++) blob(stops[i][0], stops[i][1], ri(3, 4));
  // side pockets: off the way, worth a look (and where monsters wait).
  // More are dug until the cave fills enough of the map.
  const pockets = [];
  const openShare = () => {
    let n = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] !== 'w') n++;
    return n / ((W - 2) * (H - 2));
  };
  for (let i = 0; (i < 3 || openShare() < OPEN_MIN) && i < 12; i++) {
    const [sx, sy] = stops[1 + (i % 3)];
    const px = Math.max(5, Math.min(W - 6, sx + ri(-8, 8)));
    const py = sy < H / 2 ? ri(Math.min(H - 5, sy + 5), H - 5) : ri(4, Math.max(4, sy - 5));
    tunnel(sx, sy, px, py); blob(px, py, ri(2, 4));
    pockets.push([px, py]);
  }
  // smooth the edges: wall bits poking out on their own become floor
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (g[y][x] !== 'w') continue;
      let n = 0;
      for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) if ((xx || yy) && g[y + yy][x + xx] === 'w') n++;
      if (n <= 2) g[y][x] = 'f';
    }
  }
  // the entrance on the left wall's inside, the 3-tile door in the right wall
  dig(2, ey, 1.5); g[ey][1] = 'e';
  for (let x = W - 6; x <= W - 2; x++) for (let y = dy - 1; y <= dy + 1; y++) g[y][x] = 'f';
  for (let y = dy - 1; y <= dy + 1; y++) g[y][W - 1] = 'd';
  return { rows: g.map((r) => r.join('')), stops, pockets };
}

// All the rooms' traps and monsters, gathered for the one cave. Loose pillars
// are left out: the cave walls do that job.
function gather(recipes) {
  const scatter = [], monsters = {};
  let dark = false;
  for (const r of recipes) {
    for (const s of r.scatter || []) if (s.kind !== 'pillar') scatter.push({ ...s });
    for (const [k, n] of Object.entries(r.monsters || {})) monsters[k] = (monsters[k] || 0) + n;
    if (r.dark) dark = true;
  }
  return { scatter, monsters, dark };
}

// Monsters wait in the chambers and pockets, a few in each, spaced out, never
// at the entrance. Returns false if they don't all fit.
function placeMonsters(rows, places, monsters, rng) {
  const grid = rows.map((r) => [...r]);
  const entry = grid.findIndex((r) => r.includes('e'));
  const ex = grid[entry].indexOf('e'), ey = entry;
  const reach = reachable(grid, [ex, ey]);
  const list = [];
  for (const [type, n] of Object.entries(monsters)) for (let i = 0; i < n; i++) list.push(type);
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  const groups = places.filter(([x, y]) => Math.hypot(x - ex, y - ey) >= ENTRY_CLEAR);
  if (!groups.length) return false;
  const taken = [];
  const ok = (x, y) => grid[y] && grid[y][x] === 'f' && reach.has(x + ',' + y) && Math.hypot(x - ex, y - ey) >= ENTRY_CLEAR &&
    taken.every(([a, b]) => Math.hypot(a - x, b - y) >= MONSTER_GAP);
  for (let i = 0; i < list.length; i++) {
    let spot = null;
    for (let k = 0; k < groups.length && !spot; k++) {
      const [cx, cy] = groups[(i + k) % groups.length];
      for (let t = 0; t < 80 && !spot; t++) {
        const r = 1 + rng() * 5, a = rng() * Math.PI * 2;
        const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
        if (ok(x, y)) spot = [x, y];
      }
    }
    if (!spot) {   // anywhere open and far enough
      const all = [];
      grid.forEach((row, y) => row.forEach((c, x) => { if (ok(x, y)) all.push([x, y]); }));
      if (!all.length) return false;
      spot = all[Math.floor(rng() * all.length)];
    }
    taken.push(spot);
    grid[spot[1]][spot[0]] = MONSTER_LETTERS[list[i]];
  }
  return grid.map((r) => r.join(''));
}

function buildCave(recipes, rng) {
  const { scatter, monsters, dark } = gather(recipes);
  for (let i = 0; i < TRIES; i++) {
    const { rows, stops, pockets } = carveCave(rng);
    const recipe = { shape: rows, scatter };
    if (dark) { recipe.dark = [Math.floor(CAVE_W * DARK_FROM), 1, CAVE_W - 2, CAVE_H - 2]; recipe.torches = 3; }
    const built = tryBuild(recipe, rng);
    if (!built) continue;
    const placed = placeMonsters(built.rows, [...stops.slice(1, -1), ...pockets], monsters, rng);
    if (placed) return { ...built, rows: placed, cave: true };
  }
  // never seen in practice; a plain carve with the monsters dropped anywhere reachable
  const { rows } = carveCave(rng);
  const built = tryBuild({ shape: rows, monsters }, rng) || { rows, dark: [], torches: [], bridge: null };
  return { ...built, cave: true };
}

module.exports = { buildCave, carveCave, CAVE_W, CAVE_H };
