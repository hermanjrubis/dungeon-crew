// Helpers every monster uses: choosing a target, moving and touch damage.
const tiles = require('../shared/tiles');
const data = require('../shared/data');

const EPS = 1e-6;
const CONTACT_COOLDOWN = 0.8;
const ANGRY_SPEED = 1.4; // an angry monster (shot from far away) moves 40% faster

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Who should this monster chase? A taunting knight in range first,
// otherwise the closest player who is still standing.
function pickTarget(game, e) {
  const t = game.tauntBy;
  if (t && t.until > game.time) {
    const knight = game.players.get(t.id);
    if (knight && !knight.downed && dist(knight, e) <= t.range) return knight;
  }
  // Shot from afar: it goes for whoever shot it, for a moment.
  if (e.angryUntil > game.time) {
    const shooter = game.players.get(e.angryAt);
    if (shooter && !shooter.downed) return shooter;
  }
  let best = null;
  for (const p of game.alivePlayers()) {
    if (!best || dist(p, e) < dist(best, e)) best = p;
  }
  return best;
}

function moveEnemy(game, e, dx, dy) {
  // Only monsters marked overLava (Skitterbats) can cross lava.
  const m = data.MONSTERS[e.type];
  const pos = tiles.moveWithCollision(game.room, e.x, e.y, dx, dy, e.r, { doorOpen: false, lavaSolid: !(m && m.overLava) });
  e.x = pos.x;
  e.y = pos.y;
}

// Caves wind, so a monster that can't see its target follows the cave to it:
// a map of steps-to-each-player, rebuilt when that player moves to another tile.
function flowTo(game, target) {
  const room = game.room, T = tiles.TILE;
  const tx = Math.floor(target.x / T), ty = Math.floor(target.y / T);
  let f = game.flows.get(target.id);
  if (f && f.tx === tx && f.ty === ty) return f;
  const dist = new Int16Array(room.w * room.h).fill(-1);
  const q = [ty * room.w + tx];
  dist[q[0]] = 0;
  for (let i = 0; i < q.length; i++) {
    const c = q[i], cx = c % room.w, cy = (c - cx) / room.w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= room.w || ny >= room.h) continue;
      const n = ny * room.w + nx;
      if (dist[n] >= 0 || tiles.isSolid(room.grid[ny][nx], { lavaSolid: true })) continue;
      dist[n] = dist[c] + 1; q.push(n);
    }
  }
  f = { tx, ty, dist };
  game.flows.set(target.id, f);
  return f;
}

function clearLine(room, a, b) {
  const d = dist(a, b), n = Math.ceil(d / 16);
  for (let i = 1; i < n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n;
    if (tiles.isSolid(tiles.tileAt(room, x, y), { lavaSolid: true })) return false;
  }
  return true;
}

// Where to head for: the target itself, or (in a cave, with a wall in the way)
// the middle of the next tile along the cave toward it.
function wayToward(game, e, target) {
  if (!game.room || !game.room.cave || !game.flows || target.id === undefined || clearLine(game.room, e, target)) return target;
  const room = game.room, T = tiles.TILE, f = flowTo(game, target);
  const ex = Math.floor(e.x / T), ey = Math.floor(e.y / T);
  const here = f.dist[ey * room.w + ex];
  let best = null, bestD = here >= 0 ? here : 1e9;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const nx = ex + dx, ny = ey + dy;
    if (nx < 0 || ny < 0 || nx >= room.w || ny >= room.h) continue;
    if (dx && dy && (f.dist[ey * room.w + nx] < 0 || f.dist[ny * room.w + ex] < 0)) continue;   // no cutting corners
    const v = f.dist[ny * room.w + nx];
    if (v >= 0 && v < bestD) { bestD = v; best = { x: (nx + 0.5) * T, y: (ny + 0.5) * T }; }
  }
  return best || target;
}

function walkToward(game, e, target, dt, speed = e.speed) {
  target = wayToward(game, e, target);
  const d = dist(e, target);
  if (d < 1) return;
  const angry = e.angryUntil > game.time ? ANGRY_SPEED : 1;
  const step = Math.min(d, speed * angry * game.slowFactor(e) * dt);
  moveEnemy(game, e, ((target.x - e.x) / d) * step, ((target.y - e.y) / d) * step);
}

// Touching a monster hurts, but only once every 0.8 s per player.
function contactDamage(game, e) {
  for (const p of game.alivePlayers()) {
    if (dist(p, e) > p.r + e.r) continue;
    if ((e.hitAt[p.id] || 0) > game.time + EPS) continue;
    game.damagePlayer(p, e.dmg, e);
    e.hitAt[p.id] = game.time + CONTACT_COOLDOWN;
  }
}

module.exports = { dist, pickTarget, moveEnemy, walkToward, wayToward, contactDamage };
