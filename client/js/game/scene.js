// The dungeon, drawn with Phaser. The server sends snapshots 20 times a second;
// this file draws them and sends my keys back. My own hero moves right away on my
// screen (prediction) and is gently pulled to where the server says it is.
(function () {
  const { TILE, parseRoom, moveWithCollision } = DC.tiles;
  const TARGET_RANGE = 560, TARGET_CONE = 0.5, ASSIST_CONE = 0.3, AIM_ASSIST = 0.7;   // targeting: reach, cone (radians), how much the aim leans
  const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const AV_SCALE = 1.5;   // town avatars are drawn this much bigger in the dungeon
  const CAM_ZOOM = 1.4, CAM_ZOOM_BOSS = 1.12, CAM_LEAD = 36, CAM_EASE = 7;   // camera: how close, how far ahead, how quick
  const W = DC.tiles.ROOM_W * TILE;
  const H = DC.tiles.ROOM_H * TILE;
  const INTERP_DELAY = 100;
  // Big monsters get a wide health bar higher up: [bar offset, bar width].
  const SHEETS = new Map(); // sheet key -> sheet (from DC.sheets)
  // How far below an entity's position its feet were in the old pictures, so
  // the new art stands in the same spot.
  const footCache = new Map();
  const NEW_FEET = { rotgrub: 14, slug: 14, rothand: 12, wyrm: 40, crawler: 14, wisp: 22, prism: 44 };
  function oldFoot(key) {
    if (footCache.has(key)) return footCache.get(key);
    const old = DC.sprites.spriteFiles().find((s) => s.key === key);
    let v = NEW_FEET[key] !== undefined ? NEW_FEET[key] : 18;
    if (old) {
      let last = 0;
      old.rows.forEach((r, i) => { if (/[^.]/.test(r)) last = i; });
      v = Math.round(((last + 1) / 16) * old.size - old.size / 2);
    }
    footCache.set(key, v);
    return v;
  }
  // Elite monsters (server/game.js): their name, text color and glow.
  const ELITE_LOOK = {
    swift: { name: 'Swift', text: '#9AF0FF', color: 0x5ec8f0 },
    tough: { name: 'Tough', text: '#C9D2FF', color: 0x8a9cff },
    volatile: { name: 'Volatile', text: '#FFB27A', color: 0xff7a3c }
  };
  const BIG = { mother: [52, 80], halfmother: [52, 80], queen: [52, 80], king: [56, 90], dragon: [74, 120], wyrm: [60, 150], prism: [80, 170] }; // ms: draw others slightly in the past so movement is smooth

  let game = null;
  let scene = null;
  let latest = null;         // newest snapshot
  const buffer = [];         // recent snapshots for smoothing { at (server ms), snap }
  let clockOffset = null;    // local ms minus server ms, from the quickest snapshots
  const pendingEvents = [];

  // ---------- the Phaser scene ----------

  class DungeonScene extends Phaser.Scene {
    constructor() { super('dungeon'); }

    preload() {
      // New part-based art comes as sprite sheets; anything not redrawn yet keeps its old picture.
      for (const sh of DC.sheets.sheetFiles()) {
        SHEETS.set(sh.key, sh);
        this.load.spritesheet(sh.key + '-sheet', 'assets/' + sh.file, { frameWidth: sh.size, frameHeight: sh.size });
      }
      for (const s of DC.sprites.spriteFiles()) if (!SHEETS.has(s.key)) this.load.image(s.key, 'assets/' + s.file);
      // pixel floor, wall and pillar tiles for each floor
      if (DC.terrain) for (const t of DC.terrain.terrainFiles()) this.load.spritesheet(t.key, 'assets/' + t.file, { frameWidth: t.size, frameHeight: t.size });
      // the town's layered avatar: every hero wears the look its player made in the town
      this.load.json('avatar', 'town/data/avatar.json');
      this.load.once('filecomplete-json-avatar', (key, type, data) => {
        this.load.image('av-atlas', 'data:image/png;base64,' + data.atlas);
        this.load.spritesheet('av-weap', 'data:image/png;base64,' + data.weapons, { frameWidth: 24, frameHeight: 24 });
      });
    }

    // One texture per look: down, side and up, 4 frames each. Made once, then reused.
    avatarTexture(look) {
      const AV = this.cache.json.get('avatar');
      if (!AV || !this.textures.exists('av-atlas') || !look) return null;
      const id = 'av:' + JSON.stringify(look);
      if (!this.textures.exists(id)) {
        const canvas = DC.avatar.sheet(AV, this.textures.get('av-atlas').getSourceImage(), look);
        this.textures.addSpriteSheet(id, canvas, { frameWidth: DC.avatar.FRAME_W, frameHeight: DC.avatar.FRAME_H });
      }
      return id;
    }

    lookOf(p) {
      const L = DC.avatar.DEFAULT_LOOKS;
      const fallback = window.AvatarUI ? AvatarUI.DEFAULT_LOOK() : (L[p.heroClass] || L.knight);
      return (App.looks && App.looks[p.id]) || (p.id === App.me && (App.myLook || (window.AvatarUI && AvatarUI.savedLook()))) || fallback;
    }

    // A hero drawn with the avatar: the body plus the class weapon in its hand.
    avatarFor(id, key, labelText, labelColor) {
      let s = this.sprites.get(id);
      if (s && !s.avatar) { s.body.destroy(); if (s.label) s.label.destroy(); s.bar.destroy(); this.sprites.delete(id); s = null; }
      if (!s) {
        const F = DC.avatar.FEET;
        const body = this.add.sprite(0, 0, key, 0).setOrigin(F[0] / DC.avatar.FRAME_W, F[1] / DC.avatar.FRAME_H).setDepth(3);
        const weapon = this.add.sprite(0, 0, 'av-weap', 0).setDepth(3);
        const label = this.add.text(0, 0, labelText, { fontFamily: "'Jersey 15', monospace", fontSize: '17px', color: labelColor || '#FFF0D6', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5, 1).setDepth(4);
        s = { body, weapon, label, bar: this.add.graphics().setDepth(4), key, seen: 0, avatar: true };
        this.sprites.set(id, s);
      }
      if (s.key !== key) { s.key = key; s.body.setTexture(key, 0); }
      return s;
    }

    // Pose the avatar: which way it faces, walk frames, and where the weapon is in the swing.
    poseAvatar(s, p, pos, walking, time, gender) {
      let bob = 0;
      const A = DC.avatar, S = AV_SCALE;
      const act = s.act && time < s.act.until ? s.act : null;
      // out of a fight the weapon rides on the back; it comes out for an attack and stays out a moment
      const inHand = !!act || time < (s.act ? s.act.until + 1400 : 0);
      // walk frames follow the distance walked (about 7 pixels of the avatar per frame), so feet don't skate
      const dx = s.lastX === undefined ? 0 : pos.x - s.lastX, dy = s.lastY === undefined ? 0 : pos.y - s.lastY;
      s.walkD = (s.walkD || 0) + Math.hypot(dx, dy);
      if (Math.hypot(dx, dy) > 0.4) s.moveAng = Math.atan2(dy, dx);
      s.lastX = pos.x; s.lastY = pos.y;
      // in a fight you face where you aim; just walking, you face where you walk (no moonwalking)
      const face = A.facingOf(inHand || !walking || s.moveAng === undefined ? p.aim : s.moveAng), fc = face.fc, flip = face.flip;
      const f = act ? 3 : walking && !p.downed ? [1, 0, 2, 0][Math.floor((s.walkD || 0) / (7 * S)) % 4] : 0;
      bob = f === 1 || f === 2 ? S : 0;   // a pixel lower on the stride frames
      const fi = A.FACINGS.indexOf(fc) * 4 + f;
      s.body.setFrame(fi).setPosition(pos.x, pos.y + 18 + bob).setScale(flip ? -S : S, S);
      s.body.setAngle(p.downed ? (flip ? -80 : 80) : 0);
      // the weapon, in the hand of this frame
      const AV = this.cache.json.get('avatar'), name = A.CLASS_WEAPON[p.heroClass] || 'sword';
      const back = inHand ? null : A.BACK[name][fc];
      const h = back || AV.hands[`${gender}|${fc}|${f}`] || AV.hands[`boy|${fc}|${f}`], piv = AV.wpiv[name];
      const ix = fc === 'down' ? 0 : fc === 'side' ? 1 : 2;
      let ang = back ? back[2] : A.WIDLE[name][ix];
      if (name === 'bow' && inHand) {
        // bow sprite faces left (-x) with string on right (+x); +PI points the curved bow toward aim and string toward the archer
        let th = p.aim; if (flip) th = Math.PI - th;
        ang = th + Math.PI;
      } else if (act) {
        const k = 1 - (act.until - time) / (act.until - act.at);
        if (name === 'staff' || name === 'holy') {
          // ranged: point the weapon where the shot went
          let th = p.aim; if (flip) th = Math.PI - th;
          ang = th + Math.PI / 2;
        } else {
          const r = A.SWING[fc], e = name === 'hammer' ? k * k : 1 - Math.pow(1 - k, 3);
          ang = r[0] + (r[1] - r[0]) * e;
        }
      }
      const dir = flip ? -1 : 1;
      s.weapon.setFrame(piv[0]).setOrigin(piv[1] / 24, piv[2] / 24)
        .setPosition(pos.x + dir * (-16 + h[0]) * S, pos.y + 18 + bob + (-44 + h[1]) * S)
        .setScale(dir * S, S).setRotation(dir * ang)
        .setDepth((back ? fc !== 'up' : fc === 'up') ? 2.9 : 3.1).setVisible(!p.downed).setAlpha(s.body.alpha);
    }

    // One Phaser animation per sheet and action (walk, attack...).
    makeAnims() {
      for (const sh of SHEETS.values()) {
        for (const [name, a] of Object.entries(sh.anims)) {
          const key = DC.sheets.animKey(sh.key, name);
          if (this.anims.exists(key)) continue;
          this.anims.create({ key, frames: this.anims.generateFrameNumbers(sh.key + '-sheet', { start: a.start, end: a.start + a.count - 1 }), frameRate: a.fps, repeat: a.loop ? -1 : 0 });
        }
      }
    }

    // Clear what's on screen before a new run starts (Play again).
    resetView() {
      for (const s of this.sprites.values()) { s.body.destroy(); if (s.weapon) s.weapon.destroy(); if (s.label) s.label.destroy(); s.bar.destroy(); }
      this.sprites.clear();
      for (const c of this.corpses) { this.tweens.killTweensOf(c); c.destroy(); }
      this.corpses = [];
      this.gone.clear();
      this.roomKey = '';
      this.clearLoot();
      this.room = null;
      this.me = null;
      this.history = [];
      this.corr = { x: 0, y: 0 };
      this.slashes = [];
    }

    // Start a one-shot action (attack, skill, hit...) on a hero or monster.
    startAction(id, action, time) {
      const s = this.sprites.get(id);
      if (s && s.avatar) {
        const now = time === undefined ? this.time.now : time;
        s.act = { action, at: now, until: now + (action === 'attack' ? 220 : 340) };
        return;
      }
      if (!s || !s.sheet) return;
      const a = s.sheet.anims[action];
      if (!a) return;
      const now = time === undefined ? this.time.now : time;
      if (s.oneShot && s.oneShot.action === action && now - s.oneShot.at < 250) return; // already showing it
      s.oneShot = { action, at: now, until: now + (a.count / a.fps) * 1000 };
      s.body.play(DC.sheets.animKey(s.sheet.key, action));
    }

    // Keep the sprite on the right action; restarts only when the action changes.
    setAction(s, action, time) {
      if (!s.sheet) return;
      if (s.oneShot && time < s.oneShot.until && action !== 'down' && action !== 'death' && action !== 'roll') return;
      s.oneShot = null;
      if (!s.sheet.anims[action]) action = s.sheet.anims.idle ? 'idle' : Object.keys(s.sheet.anims)[0];
      const key = DC.sheets.animKey(s.sheet.key, action);
      if (s.body.anims.currentAnim?.key !== key || !s.body.anims.isPlaying && s.sheet.anims[action].loop) s.body.play(key);
    }

    // Has this sprite moved in the last moment? (walk vs stand)
    moving(s, x, y, time) {
      if (s.lastX !== undefined && Math.hypot(x - s.lastX, y - s.lastY) > 0.35) {
        s.moveUntil = time + 130;
        if (Math.abs(x - s.lastX) > 0.35) s.faceLeft = x < s.lastX;
      }
      s.lastX = x; s.lastY = y;
      return time < (s.moveUntil || 0);
    }

    create() {
      scene = this;
      this.makeAnims();
      this.corpses = [];   // monsters playing their death animation
      this.gone = new Map(); // id -> last look of a sprite that just left (for death animations)
      this.tileArt = null; // the floor's pixel tiles, stamped once per room (see drawTiles)
      this.lootSprites = new Map(); // drop id -> image (see drawLoot)
      this.lootGone = new Map();    // drops that just left the floor, fading out
      if (DC.icons) for (const k of ['coins', 'heart', 'potion', 'feather']) {
        if (!this.textures.exists('loot-' + k)) this.textures.addCanvas('loot-' + k, DC.icons.iconCanvas(k, 3));
      }
      this.tileLayer = this.add.graphics();
      this.hazardLayer = this.add.graphics(); // lava, geysers, jets and the bridge (animated)
      this.zoneLayer = this.add.graphics();
      this.fxLayer = this.add.graphics().setDepth(5);
      this.shotLayer = this.add.graphics().setDepth(6);
      this.sprites = new Map(); // id -> { body, label, bar }
      this.tileKey = '';
      this.me = null;           // my predicted position { x, y }
      this.room = null;
      this.roomKey = '';
      this.slashes = [];
      this.floaters = [];
      this.bubbles = new Map(); // player id -> quick-chat bubble { text, until }
      this.fx = new Effects(this);
      this.statusLayer = this.add.graphics().setDepth(6);
      this.darkLayer = this.add.graphics().setDepth(6.5);  // darkness covers monsters and shots
      this.glowLayer = this.add.graphics().setDepth(6.6);  // the Queen's glowing spots show through it
      this.torchHint = this.add.text(0, 0, 'Hold E to light', { fontFamily: "'Jersey 15', monospace", fontSize: '17px', color: '#F2C14E', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(8).setVisible(false);
      this.flashUntil = new Map(); // sprite id -> time the hit flash ends
      this.ghostAt = new Map();    // sprite id -> time of the last afterimage
      this.lastShot = new Map();   // projectile id -> previous position

      this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,Q,SPACE,F,E,R,ONE,TWO');
      this.input.mouse.disableContextMenu();
      this.taps = new Set();
      window.addEventListener('keydown', (e) => { if (App.screen === 'game') this.taps.add(e.code); });
      this.game.canvas.addEventListener('mousedown', (e) => { if (e.button === 2) this.taps.add('Mouse2'); });
      this.sendTimer = this.time.addEvent({ delay: 50, loop: true, callback: () => this.sendInput() });
    }

    currentInput() {
      const k = this.keys;
      const p = this.input.activePointer;
      const t = window.TouchPad && TouchPad.active ? TouchPad : null;   // phone controls (ui/touch.js)
      const stick = t ? t.keys() : {};
      const held = t ? t.held : {};
      const aim = this.aimNow();
      return {
        up: k.W.isDown || k.UP.isDown || !!stick.up,
        down: k.S.isDown || k.DOWN.isDown || !!stick.down,
        left: k.A.isDown || k.LEFT.isDown || !!stick.left,
        right: k.D.isDown || k.RIGHT.isDown || !!stick.right,
        // the same keys in town and dungeon: left click attacks, right click or Q is skill 1, Space (or F) is skill 2
        attack: (p.isDown && !p.rightButtonDown()) || !!held.attack,
        q: (t && !!t.pulse.q) || this.skillKey('q', this.hit(k.Q, 'KeyQ') || (p.isDown && p.rightButtonDown()) || this.taps.has('Mouse2') || !!held.q),
        space: (t && !!t.pulse.space) || this.skillKey('space', this.hit(k.SPACE, 'Space') || this.hit(k.F, 'KeyF') || !!held.space),
        dist: Math.round(aim.dist),
        interact: k.E.isDown || !!held.interact,
        use1: this.hit(k.ONE, 'Digit1') || this.hit(k.R, 'KeyR') || !!held.use1,
        use2: k.TWO.isDown || !!held.use2,
        aim: aim.angle
      };
    }

    // Where I'm aiming: the mouse, or on a phone the nearest monster (else the way I walk).
    aimNow() {
      const from = this.me || { x: W / 2, y: H / 2 };
      if (window.TouchPad && TouchPad.active && !TouchPad.mouse) return TouchPad.aim() || TouchPad.touchAim(this.me, latest ? latest.enemies : [], TouchPad.lastAngle);
      const p = this.input.activePointer;
      const w = this.cameras.main.getWorldPoint(p.x, p.y);   // the camera moves even when the mouse doesn't
      let angle = Math.atan2(w.y - from.y, w.x - from.x);
      // aim help: when the cursor is close to the target, the aim leans most of the way onto it
      const t = this.target;
      if (t && t.assist) angle += angleDiff(t.angle, angle) * AIM_ASSIST;
      return { angle, dist: Math.hypot(w.x - from.x, w.y - from.y) };
    }

    // The camera follows my hero (a little ahead, toward where I aim) instead of
    // showing the whole room at once. It pulls back in boss rooms so their big
    // attacks stay on screen.
    followCamera(snap, dt) {
      const cam = this.cameras.main;
      if (!this.room) return;
      const boss = snap.enemies.some((e) => (DC.data.MONSTERS[e.type] || {}).boss);
      const want = boss ? CAM_ZOOM_BOSS : CAM_ZOOM;
      this.camZoom = this.camZoom === undefined ? want : this.camZoom + (want - this.camZoom) * Math.min(1, dt * 2.5);
      cam.setZoom(this.camZoom).setBounds(0, 0, this.room.w * TILE, this.room.h * TILE);
      const meSnap = snap.players.find((q) => q.id === App.me);
      const at = this.me || meSnap;
      if (!at) return;
      const aim = meSnap ? meSnap.aim : 0;
      const tx = at.x + Math.cos(aim) * CAM_LEAD, ty = at.y + Math.sin(aim) * CAM_LEAD * 0.6;
      if (this.camRoom !== this.roomKey || this.camX === undefined) { this.camRoom = this.roomKey; this.camX = tx; this.camY = ty; }
      const k = Math.min(1, dt * CAM_EASE);
      this.camX += (tx - this.camX) * k; this.camY += (ty - this.camY) * k;
      cam.centerOn(this.camX, this.camY);
    }

    // Targeting: the enemy you're aiming at (closest to the aim line, within reach)
    // gets a ring at its feet, and the aim leans onto it a little.
    pickTarget(snap) {
      this.target = null;
      const from = this.me;
      if (!from || (window.TouchPad && TouchPad.active && !TouchPad.mouse)) return;
      const p = this.input.activePointer;
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      const raw = Math.atan2(w.y - from.y, w.x - from.x);
      let best = null;
      for (const e of snap.enemies) {
        if (e.hp <= 0 || e.sky || e.state === 'burrow' || e.type === 'bones' || e.type === 'seed') continue;
        const d = Math.hypot(e.x - from.x, e.y - from.y);
        if (d > TARGET_RANGE) continue;
        const a = Math.atan2(e.y - from.y, e.x - from.x);
        const off = Math.abs(angleDiff(a, raw));
        if (off > TARGET_CONE) continue;
        const score = off * 300 + d * 0.35;   // mostly how close to the aim line, a little how near
        if (!best || score < best.score) best = { e, a, d, off, score };
      }
      if (best) this.target = { id: best.e.id, x: best.e.x, y: best.e.y, angle: best.a, assist: best.off < ASSIST_CONE, big: !!(DC.data.MONSTERS[best.e.type] || {}).boss };
    }

    // Arrows around my hero point at nearby enemies (bosses in red), and the
    // target gets a ring.
    drawTargeting(snap, time) {
      const g = this.statusLayer, me = this.me;
      if (!me || !snap.players.find((q) => q.id === App.me && !q.downed)) return;
      const near = snap.enemies.filter((e) => e.hp > 0 && !e.sky && e.type !== 'bones' && e.type !== 'seed' && e.state !== 'burrow')
        .map((e) => ({ e, d: Math.hypot(e.x - me.x, e.y - me.y) })).filter((o) => o.d > 70 && o.d < 640)
        .sort((a, b) => a.d - b.d).slice(0, 6);
      for (const { e, d } of near) {
        const a = Math.atan2(e.y - me.y, e.x - me.x), boss = (DC.data.MONSTERS[e.type] || {}).boss;
        const r = 54, x = me.x + Math.cos(a) * r, y = me.y - 6 + Math.sin(a) * r * 0.8, s = boss ? 12 : 9;
        const tip = [x + Math.cos(a) * s, y + Math.sin(a) * s], l = [x + Math.cos(a + 2.5) * s, y + Math.sin(a + 2.5) * s], rr = [x + Math.cos(a - 2.5) * s, y + Math.sin(a - 2.5) * s];
        const alpha = Math.max(0.6, 1 - d / 900);
        g.fillStyle(0x120d0b, alpha).fillTriangle(tip[0] + Math.cos(a) * 2, tip[1] + Math.sin(a) * 2, l[0] - Math.cos(a) * 2, l[1] - Math.sin(a) * 2, rr[0] - Math.cos(a) * 2, rr[1] - Math.sin(a) * 2);
        g.fillStyle(boss ? 0xff6a4a : 0xfff0d6, alpha).fillTriangle(tip[0], tip[1], l[0], l[1], rr[0], rr[1]);
      }
      const t = this.target;
      if (t) {
        const e = snap.enemies.find((q) => q.id === t.id); if (!e) return;
        const past = interpolated(snap).get('e:' + e.id) || e;
        const k = 0.5 + 0.5 * Math.sin(time / 120), w = t.big ? 110 : 54, h = t.big ? 36 : 18;
        this.zoneLayer.lineStyle(6, 0x120d0b, 0.5).strokeEllipse(past.x, past.y + 16, w + 4 * k, h + 2 * k);
        this.zoneLayer.lineStyle(3, 0xfff0d6, 0.95).strokeEllipse(past.x, past.y + 16, w + 4 * k, h + 2 * k);
      }
    }

    // Area skills (Arrow Rain, Meteor Shower) are aimed while the key is held and
    // cast when it's let go; every other skill casts the moment you press.
    skillKey(key, down) {
      const me = latest && latest.players.find((q) => q.id === App.me);
      const s = me && DC.data.HEROES[me.heroClass][key];
      const aimed = s && s.reach !== undefined;
      this.aiming = this.aiming || {};
      this.releaseUntil = this.releaseUntil || {};
      if (!aimed) { this.aiming[key] = false; return down; }
      const now = performance.now();
      if (this.aiming[key] && !down) this.releaseUntil[key] = now + 150;
      this.aiming[key] = down;
      return now < this.releaseUntil[key];
    }

    // The aim guide: where my attack goes (dotted line for shots, an arc for
    // swings), bright when it's ready. Held area skills show where they'll land.
    drawAim(snap, time) {
      const me = snap.players.find((q) => q.id === App.me);
      if (!me || me.downed || !this.me || snap.transition) return;
      const hero = DC.data.HEROES[me.heroClass];
      const g = this.statusLayer;
      const { angle: aim, dist: aimDist } = this.aimNow();
      const ready = performance.now() >= localNext.attack;
      const alpha = ready ? 0.55 : 0.18;
      const color = parseInt((DC.data.COLORS[me.color] || '#FFFFFF').slice(1), 16);
      const a = hero.attack;
      const cx = Math.cos(aim), cy = Math.sin(aim);
      if (a.kind === 'swing') {
        const half = (a.arc * Math.PI / 180) / 2;
        g.lineStyle(2, color, alpha);
        g.beginPath();
        g.arc(this.me.x, this.me.y, a.range + 16, aim - half, aim + half);
        g.strokePath();
      } else {
        const range = a.speed * a.ttl;
        for (let d = 30; d < range; d += 18) {
          g.fillStyle(color, alpha * (1 - d / range * 0.6)).fillCircle(this.me.x + cx * d, this.me.y + cy * d, 2.2);
        }
        g.lineStyle(2, color, alpha).strokeCircle(this.me.x + cx * range, this.me.y + cy * range, 5);
      }
      // phone: a skill button being dragged shows where it will go
      const drag = window.TouchPad && TouchPad.drag;
      if (drag && drag.k !== 'attack' && drag.angle !== null && hero[drag.k]) {
        const s = hero[drag.k], ok = performance.now() >= localNext[drag.k], c = ok ? 0xffe48a : 0x8c84a3;
        if (s.reach !== undefined) {
          const x = this.me.x + cx * drag.dist, y = this.me.y + cy * drag.dist;
          g.fillStyle(c, 0.14).fillCircle(x, y, s.radius);
          g.lineStyle(3, c, 0.9).strokeCircle(x, y, s.radius);
          g.lineStyle(2, c, 0.5).lineBetween(this.me.x, this.me.y, x, y);
        } else {
          const len = Math.max(90, s.range || s.dash || 140), tx = this.me.x + cx * len, ty = this.me.y + cy * len;
          g.lineStyle(10, c, 0.22).lineBetween(this.me.x, this.me.y, tx, ty);
          g.fillStyle(c, 0.85).fillTriangle(tx + cx * 14, ty + cy * 14, tx - cy * 10, ty + cx * 10, tx + cy * 10, ty - cx * 10);
        }
      }
      for (const key of ['q', 'space']) {
        const s = hero[key];
        if (!this.aiming || !this.aiming[key] || s.reach === undefined) continue;
        const d = Math.min(s.reach, aimDist);
        const x = this.me.x + cx * d, y = this.me.y + cy * d;
        const ok = performance.now() >= localNext[key];
        const c = ok ? 0xffe48a : 0x8c84a3;
        g.fillStyle(c, 0.12 + 0.06 * Math.sin(time / 120)).fillCircle(x, y, s.radius);
        g.lineStyle(3, c, 0.9).strokeCircle(x, y, s.radius);
        g.lineStyle(1, c, 0.5).lineBetween(this.me.x, this.me.y, x, y);
      }
    }

    // Every input gets a number. We remember where we predicted we were when
    // we sent it, so the server's (delayed) position can be compared with
    // where we were back then, not where we are now.
    // Held now, or tapped since the last input went out (a quick tap can fall between two sends).
    hit(key, code) { return key.isDown || this.taps.has(code); }

    sendInput() {
      if (App.screen !== 'game') return;
      const input = this.currentInput();
      this.taps.clear();
      this.seq = (this.seq || 0) + 1;
      input.seq = this.seq;
      if (this.me) {
        this.history.push({ seq: this.seq, x: this.me.x, y: this.me.y });
        if (this.history.length > 80) this.history.shift();
      }
      Net.sendInput(input);
      if (window.TouchPad) TouchPad.clearPulses();
    }

    update(time, deltaMs) {
      if (!latest) return;
      const dt = Math.min(deltaMs / 1000, 0.1);
      const snap = latest;
      if (snap.room.key !== this.roomKey) {
        // The server picked this room's layout; build it from the rows it sent.
        this.roomKey = snap.room.key;
        this.room = parseRoom(snap.room.rows);
        this.room.cave = !!snap.room.cave;
        for (const c of this.corpses) { this.tweens.killTweensOf(c); c.destroy(); }
        this.corpses = [];
        this.gone.clear();
        this.me = null;
        this.clearLoot();
      }
      if (App.screen === 'game') localSounds(this.currentInput(), snap);
      this.drawTiles(snap);
      this.drawHazards(snap, time);
      this.predictMe(snap, dt);
      this.pickTarget(snap);
      this.drawZones(snap, time);
      this.drawLoot(snap, time);
      this.drawEntities(snap, time);
      this.drawTargeting(snap, time);
      this.followCamera(snap, dt);
      this.drawShots(snap);
      this.drawAim(snap, time);
      this.drawEffects(dt);
      this.drawTorches(snap, time);
      this.drawDarkness(snap, time);
      this.fx.update(dt);
      for (const ev of pendingEvents.splice(0)) {
        playSound(ev);
        this.onEvent(ev, snap);
      }
    }

    // ---------- my own hero ----------

    // My own hero moves the moment I press a key (prediction). The server's
    // position arrives a little late, so we check it against where we predicted
    // we were when we sent that input (by its number), and fix only the real
    // difference, smoothly. (Comparing with where we are *now* made the hero
    // step back and forth whenever the internet was slow.)
    predictMe(snap, dt) {
      const server = snap.players.find((p) => p.id === App.me);
      if (!server) return;
      this.history = this.history || [];
      this.corr = this.corr || { x: 0, y: 0 };
      // Real elapsed time (Phaser smooths its frame time, which would make us
      // walk a little more or less than the server does).
      const now = performance.now();
      dt = this.lastPredict ? Math.min(0.1, (now - this.lastPredict) / 1000) : dt;
      this.lastPredict = now;
      if (!this.me || snap.paused || snap.transition || server.downed || server.rolling || server.stunned) {
        this.resetPrediction(server);
        return;
      }
      const input = this.currentInput();
      const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      let step = 0;
      let ux = 0;
      let uy = 0;
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        ux = dx / len;
        uy = dy / len;
        step = server.speed * dt;
        const pos = moveWithCollision(this.room, this.me.x, this.me.y, (dx / len) * step, (dy / len) * step, 16, { doorOpen: snap.doorOpen });
        this.me.x = pos.x;
        this.me.y = pos.y;
      }

      // A new server answer: compare it with our guess from that moment.
      if (server.seq !== this.lastAck) {
        this.lastAck = server.seq;
        // The server moved one tick with input `seq`; we were at the next entry by then.
        const then = this.history.find((h) => h.seq === server.seq + 1) || this.me;
        const ox = server.x - then.x;
        const oy = server.y - then.y;
        if (Math.hypot(ox, oy) > 96) { this.resetPrediction(server); return; } // teleported (pit, lava, new room)
        this.corr.x += ox;
        this.corr.y += oy;
        for (const h of this.history) if (h.seq > server.seq) { h.x += ox; h.y += oy; }
        this.history = this.history.filter((h) => h.seq > server.seq);
      }
      // Ease the difference in over a few frames. While walking, a correction
      // may slow the hero down but never pull it backwards (that looks like shaking).
      const k = Math.min(1, dt * 12);
      let cx = this.corr.x * k;
      let cy = this.corr.y * k;
      if (step > 0) {
        const along = cx * ux + cy * uy;
        const floor = -0.8 * step;
        if (along < floor) { cx -= (along - floor) * ux; cy -= (along - floor) * uy; }
      }
      this.me.x += cx;
      this.me.y += cy;
      this.corr.x -= cx;
      this.corr.y -= cy;
    }

    resetPrediction(server) {
      this.me = { x: server.x, y: server.y };
      this.history = [];
      this.corr = { x: 0, y: 0 };
      this.lastAck = server.seq;
    }

    // ---------- the room ----------

    drawTiles(snap) {
      const key = [snap.floorIndex, snap.room.key, snap.doorOpen, snap.spikes, snap.broken.join(','), snap.cracking.join(',')].join('|');
      if (key === this.tileKey) return;
      this.tileKey = key;
      THEME = THEMES[snap.floorIndex] || STONE;
      const g = this.tileLayer;
      g.clear();
      const room = this.room;
      // Pixel tiles go on a texture under the trap drawings; without them we fall back to plain shapes.
      const tkey = 'terrain-' + (Math.min(snap.floorIndex, 5) + 1);
      // The pixel tiles only change with the room or when floor breaks; spikes and doors
      // (drawn on top) change often, so the tile texture is kept and only redrawn when needed.
      const artKey = [snap.floorIndex, snap.room.key, snap.broken.join(',')].join('|');
      const fresh = artKey !== this.artKey;
      const art = DC.terrain && this.textures.exists(tkey) ? this.terrainCanvas(room, fresh) : null;
      if (art) this.artKey = artKey;
      const F = DC.terrain && DC.terrain.FRAME;
      if (art && fresh) art.beginDraw();
      const stamp = (frame, tx, ty) => { if (fresh) art.batchDrawFrame(tkey, frame, tx * TILE, ty * TILE); };
      const broken = new Set(snap.broken);
      const cracking = new Set(snap.cracking);
      // What's on a tile; cracked floor that broke counts as a pit.
      const at = (tx, ty) => {
        if (ty < 0 || ty >= room.h || tx < 0 || tx >= room.w) return 'w';
        return broken.has(ty * room.w + tx) ? 'p' : room.grid[ty][tx];
      };
      // In a story cave every wall is cave wall (not a pillar); wall deep inside the rock is just dark.
      const isBorder = room.cave ? (tx, ty) => at(tx, ty) === 'w' || at(tx, ty) === 'j'
        : (tx, ty) => tx === 0 || ty === 0 || tx === room.w - 1 || ty === room.h - 1;
      const deep = (tx, ty) => {
        if (!room.cave) return false;
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (at(tx + x, ty + y) !== 'w') return false;
        return true;
      };

      // 1) floor under everything except outer walls and pits
      for (let ty = 0; ty < room.h; ty++) {
        for (let tx = 0; tx < room.w; tx++) {
          const ch = at(tx, ty);
          if (ch === 'p' || ch === 'l' || isBorder(tx, ty)) continue;
          if (!art) { drawFloor(g, tx, ty); continue; }
          const r = hash(tx, ty);
          stamp(F.floor[r < 0.55 ? 0 : r < 0.72 ? 1 : r < 0.86 ? 2 : 3], tx, ty);
          // a few things lying around on plain floor (they never sit on traps)
          const d = hash(tx + 101, ty + 37);
          if (ch === 'f' && d < 0.09) stamp(F.deco[Math.floor(d / 0.0225)], tx, ty);
        }
      }
      // 2) walls, doors and things lying on the floor
      for (let ty = 0; ty < room.h; ty++) {
        for (let tx = 0; tx < room.w; tx++) {
          const ch = at(tx, ty);
          const x = tx * TILE;
          const y = ty * TILE;
          if (ch === 'w' && deep(tx, ty)) g.fillStyle(0x0c0907, 1).fillRect(x, y, TILE, TILE);
          else if (ch === 'w' && isBorder(tx, ty)) { if (art) stamp(F.wall, tx, ty); else drawWall(g, x, y, tx, ty); }
          else if (ch === 'j') { if (art) stamp(F.wall, tx, ty); else drawWall(g, x, y, tx, ty); drawNozzle(g, x, y, tx, ty, room); }
          else if (ch === 'v') drawVent(g, x, y);
          else if (ch === 'r') drawPlatform(g, x, y, tx, ty);
          else if (ch === 'd') drawDoor(g, x, y, snap.doorOpen);
          else if (ch === 'p') drawPit(g, tx, ty, at);
          else if (ch === 'u') drawPool(g, tx, ty, at, 'u', 0x324a66, 0x6b8fb3);
          else if (ch === 'o') drawPool(g, tx, ty, at, 'o', 0x2c5636, 0x9bd17a);
          else if (ch === 'x') drawCracked(g, tx, ty, cracking.has(ty * room.w + tx));
          else if (ch === 's') drawSpikes(g, x, y, snap.spikes);
        }
      }
      // 3) pillars last, so their shadow falls on the floor below them
      for (let ty = 0; ty < room.h; ty++) {
        for (let tx = 0; tx < room.w; tx++) {
          if (at(tx, ty) !== 'w' || isBorder(tx, ty)) continue;
          if (!art) { drawPillar(g, tx * TILE, ty * TILE, at(tx, ty + 1) === 'w'); continue; }
          stamp(F.pillar, tx, ty);
          if (at(tx, ty + 1) !== 'w') g.fillStyle(0x000000, 0.35).fillRect(tx * TILE + 2, ty * TILE + TILE, TILE - 4, 8);
        }
      }
      if (art && fresh) art.endDraw();
    }

    // ---------- loot on the floor ----------
    // Drops pop out of the body, bob gently, blink in their last seconds, and fly up when taken.
    drawLoot(snap, time) {
      const list = snap.loot || [];
      const seen = new Set();
      const g = this.zoneLayer; // shadows under the drops (cleared every frame by drawZones)
      for (const l of list) {
        seen.add(l.id);
        let img = this.lootSprites.get(l.id);
        if (!img) {
          if (!this.textures.exists('loot-' + l.kind)) continue;
          img = this.add.image(l.x, l.y - 6, 'loot-' + l.kind).setDepth(2.5).setScale(0.2);
          img.born = time;
          this.tweens.add({ targets: img, scale: 1, duration: 220, ease: 'Back.Out' });
          this.lootSprites.set(l.id, img);
        }
        const hop = Math.max(0, 1 - (time - img.born) / 300);
        const bob = Math.sin(time / 260 + l.id) * 2.5;
        img.setPosition(l.x, l.y - 8 + bob - Math.sin(hop * Math.PI) * 18);
        const left = l.until - snap.t;
        img.setAlpha(left < DC.data.LOOT.blink ? (Math.floor(time / 110) % 2 ? 0.25 : 1) : 1);
        g.fillStyle(0x000000, 0.3).fillEllipse(l.x, l.y + 8, 18 - bob, 6);
      }
      // Gone from the floor: fade out, unless a pickup event (handled right after) takes it over.
      for (const [id, img] of this.lootSprites) {
        if (seen.has(id)) continue;
        this.lootSprites.delete(id);
        this.lootGone.set(id, img);
        this.tweens.add({ targets: img, alpha: 0, duration: 160, onComplete: () => { img.destroy(); this.lootGone.delete(id); } });
      }
    }

    clearLoot() {
      for (const m of [this.lootSprites, this.lootGone]) {
        for (const img of m.values()) { this.tweens.killTweensOf(img); img.destroy(); }
        m.clear();
      }
    }

    // Someone grabbed a drop: it flies up and fades; the picker sees what they got.
    pickedUp(ev, snap) {
      const img = this.lootGone.get(ev.id) || this.lootSprites.get(ev.id);
      if (img) {
        this.lootGone.delete(ev.id);
        this.lootSprites.delete(ev.id);
        this.tweens.killTweensOf(img);
        img.setAlpha(1);
        this.tweens.add({ targets: img, y: img.y - 34, alpha: 0, scale: 1.4, duration: 300, onComplete: () => img.destroy() });
      }
      const p = snap.players.find((q) => q.id === ev.playerId);
      if (!p) return;
      const text = { coins: '+' + ev.amount + ' gold', potion: '+1 potion', feather: '+1 feather' }[ev.kind];
      const color = { coins: '#F2C14E', potion: '#FF8A80', feather: '#C77DFF' }[ev.kind];
      if (text) this.floatText(p.x, p.y - 56, text, color);
      this.fx.burst(ev.x, ev.y, ev.kind === 'coins' ? 0xf2c14e : ev.kind === 'heart' ? 0xe5534b : 0xffffff, 6, 'burst');
    }

    // One texture the size of the room for the pixel tiles, kept under the trap layer.
    terrainCanvas(room, fresh = true) {
      const w = room.w * TILE, h = room.h * TILE;
      if (!this.tileArt || this.tileArt.width !== w || this.tileArt.height !== h) {
        if (this.tileArt) this.tileArt.destroy();
        this.tileArt = this.add.renderTexture(0, 0, w, h).setOrigin(0, 0);
        this.children.moveBelow(this.tileArt, this.tileLayer);
      }
      if (fresh) this.tileArt.clear();
      return this.tileArt;
    }

    // The last monster fell: banner, gold bursts on the door and the bars slide up.
    roomCleared(ev, snap) {
      const doors = [];
      this.room.grid.forEach((row, ty) => row.forEach((ch, tx) => { if (ch === 'd') doors.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 }); }));
      this.doorOpenedAt = this.time.now;
      this.doorTiles = doors;
      for (const d of doors) {
        this.fx.burst(d.x, d.y, 0xf2c14e, 18, 'burst');
        this.fx.ring(d.x, d.y, { from: 10, to: 70, life: 0.5, color: 0xf2a541, width: 5 });
      }
      if (ev.roomIndex < snap.roomCount - 1) Hud.banner('Room cleared! Door open →', 2000);
      if (window.Sound) Sound.play('roomClear');
    }

    // ---------- lava, geysers, flame jets and the bridge (moving every frame) ----------

    drawHazards(snap, time) {
      const g = this.hazardLayer;
      g.clear();
      // door bars sliding up into the wall for 0.7 s after a room is cleared
      const since = this.doorOpenedAt ? time - this.doorOpenedAt : 9999;
      if (since < 700 && this.doorTiles) {
        const k = since / 700;
        for (const d of this.doorTiles) {
          const x = d.x - TILE / 2;
          const y = d.y - TILE / 2 - k * TILE;
          g.fillStyle(0x8c84a3, 1 - k);
          for (let i = 0; i < 4; i++) g.fillRect(x + 4 + i * 11, Math.max(d.y - TILE / 2 - TILE, y), 5, TILE * (1 - k));
          g.fillStyle(0xf2a541, 0.5 * (1 - k)).fillRect(x, d.y - TILE / 2, TILE, TILE);
        }
      }
      const room = this.room;
      const melted = new Set(snap.melted || []);
      const isLava = (tx, ty) => tx >= 0 && ty >= 0 && tx < room.w && ty < room.h &&
        (room.grid[ty][tx] === 'l' || melted.has(ty * room.w + tx));
      for (let ty = 0; ty < room.h; ty++) {
        for (let tx = 0; tx < room.w; tx++) if (isLava(tx, ty)) drawLava(g, tx, ty, time, isLava);
      }
      for (const idx of snap.crumbling || []) {
        const tx = idx % room.w;
        const ty = Math.floor(idx / room.w);
        const sx = Math.sin(time / 30 + idx) * 2;
        g.fillStyle(0xe5622b, 0.25 + 0.2 * Math.abs(Math.sin(time / 90))).fillRect(tx * TILE + sx, ty * TILE, TILE, TILE);
        g.lineStyle(2, 0xf2a541, 0.9);
        g.lineBetween(tx * TILE + 8 + sx, ty * TILE + 10, tx * TILE + 26 + sx, ty * TILE + 30);
        g.lineBetween(tx * TILE + 26 + sx, ty * TILE + 30, tx * TILE + 40 + sx, ty * TILE + 22);
        if (Math.random() < 0.03) this.fx.burst(tx * TILE + 24, ty * TILE + 24, 0x7a6248, 2, 'rubble', 'fx-square');
      }
      const b = snap.bridge;
      if (b) {
        const a = b.warn ? 0.45 + 0.55 * Math.abs(Math.sin(time / 70)) : 1;
        g.fillStyle(0x000000, 0.35).fillRect(b.x + 4, b.y + 8, b.w, b.h);
        g.fillStyle(0x4a3f3a, a).fillRect(b.x, b.y, b.w, b.h);
        g.fillStyle(0x5e514a, a).fillRect(b.x, b.y, b.w, 6);
        g.lineStyle(2, 0x2a2220, a);
        for (let i = 1; i < 4; i++) g.lineBetween(b.x + 2, b.y + i * (b.h / 4), b.x + b.w - 2, b.y + i * (b.h / 4));
        g.lineStyle(3, b.warn ? 0xf2a541 : 0x1b1725, a).strokeRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3);
      }
      for (const v of snap.vents || []) {
        if (v.state === 'glow') {
          const pulse = 0.5 + 0.5 * Math.sin(time / 80);
          g.fillStyle(0xe5622b, 0.25 + 0.3 * pulse).fillCircle(v.x, v.y, 20 + 6 * pulse);
          g.fillStyle(0xf2a541, 0.8).fillCircle(v.x, v.y, 8);
        } else if (v.state === 'erupt') {
          const wob = Math.sin(time / 50) * 3;
          g.fillStyle(0xe5622b, 0.35).fillCircle(v.x, v.y, 40);
          g.fillStyle(0xe5622b).fillRect(v.x - 14 + wob, v.y - 70, 28, 70);
          g.fillStyle(0xf2a541).fillRect(v.x - 8 + wob, v.y - 76, 16, 76);
          g.fillStyle(0xfff1b8).fillRect(v.x - 3 + wob, v.y - 60, 6, 56);
          g.fillStyle(0xf2a541).fillCircle(v.x + wob, v.y - 76, 12);
          if (Math.random() < 0.5) this.fx.burst(v.x, v.y - 60, 0xf2a541, 2, 'drip');
        }
      }
      for (const j of snap.jets || []) {
        const mx = j.x + j.dx * TILE / 2;
        const my = j.y + j.dy * TILE / 2;
        if (j.state === 'hiss') {
          if (Math.random() < 0.6) this.fx.burst(mx, my, 0xf2a541, 1, 'spark');
          g.fillStyle(0xf2a541, 0.5 + 0.5 * Math.abs(Math.sin(time / 40))).fillCircle(mx, my, 6);
        } else if (j.state === 'fire') {
          const len = j.len * TILE;
          const horiz = j.dx !== 0;
          const x0 = horiz ? (j.dx > 0 ? mx : mx - len) : j.x - 15;
          const y0 = horiz ? j.y - 15 : (j.dy > 0 ? my : my - len);
          const w = horiz ? len : 30;
          const h = horiz ? 30 : len;
          g.fillStyle(0xe5622b, 0.55).fillRect(x0, y0, w, h);
          g.fillStyle(0xf2a541, 0.9).fillRect(horiz ? x0 : x0 + 7, horiz ? y0 + 7 : y0, horiz ? w : 16, horiz ? 16 : h);
          g.fillStyle(0xfff1b8, 0.9).fillRect(horiz ? x0 : x0 + 12, horiz ? y0 + 12 : y0, horiz ? w : 6, horiz ? 6 : h);
          const t = Math.random();
          if (Math.random() < 0.7) this.fx.burst(mx + j.dx * len * t, my + j.dy * len * t, 0xf2a541, 1, 'flame');
        }
      }
    }

    // ---------- skill areas and warnings ----------

    drawZones(snap, time) {
      const g = this.zoneLayer;
      g.clear();
      const pulse = 0.5 + 0.5 * Math.sin(time / 90);
      for (const z of snap.zones) {
        if (z.kind === 'flopShadow') {
          g.fillStyle(0x000000, 0.35 + 0.25 * pulse).fillEllipse(z.x, z.y, z.r * 2, z.r * 1.4);
          g.lineStyle(3, 0xe5534b, 0.9).strokeEllipse(z.x, z.y, z.r * 2, z.r * 1.4);
        } else if (z.kind === 'slime') {
          g.fillStyle(0xa94fc0, 0.35).fillCircle(z.x, z.y, z.r);
          g.fillStyle(0xe3a6ee, 0.35).fillCircle(z.x - z.r * 0.3, z.y - z.r * 0.3, z.r * 0.3);
        } else if (z.kind === 'arrowRain') {
          g.fillStyle(0x5ec8b8, 0.12).fillCircle(z.x, z.y, z.r);
          g.lineStyle(2, 0x5ec8b8, 0.8).strokeCircle(z.x, z.y, z.r);
          g.lineStyle(2, 0xcfc8de, 0.9);
          for (let i = 0; i < 6; i++) {
            const a = i * 1.7 + time / 200;
            const rx = z.x + Math.cos(a) * z.r * 0.6;
            const ry = z.y + Math.sin(a) * z.r * 0.6 + ((time / 3 + i * 20) % 30) - 15;
            g.lineBetween(rx, ry - 10, rx, ry);
          }
          if (Math.random() < 0.35) {
            const a = Math.random() * Math.PI * 2;
            const d = Math.random() * z.r;
            this.fx.burst(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, 0xcfc8de, 3, 'spark', 'fx-square');
          }
        } else if (z.kind === 'turret') {
          // a little tower with a spinning dish; faint ring = its range
          g.lineStyle(1, 0xf2c14e, 0.15).strokeCircle(z.x, z.y, z.r);
          g.fillStyle(0x000000, 0.3).fillEllipse(z.x, z.y + 14, 34, 10);
          g.fillStyle(0x4a5a7a).fillRect(z.x - 12, z.y - 4, 24, 16);
          g.fillStyle(0x6e7f9e).fillRect(z.x - 12, z.y - 4, 24, 4);
          g.fillStyle(0xcfc8de).fillCircle(z.x, z.y - 10, 8);
          const a = time / 300;
          g.lineStyle(4, 0x2a2438).lineBetween(z.x, z.y - 10, z.x + Math.cos(a) * 14, z.y - 10 + Math.sin(a) * 6);
          const left = Math.max(0, z.until - snap.t);
          g.fillStyle(left < 2 && Math.floor(time / 150) % 2 ? 0xe5534b : 0xf2c14e).fillCircle(z.x, z.y - 10, 3);
        } else if (z.kind === 'mine') {
          g.fillStyle(0x000000, 0.3).fillEllipse(z.x, z.y + 4, 26, 10);
          g.fillStyle(0x2a2438).fillCircle(z.x, z.y, 11);
          g.lineStyle(2, 0x6e7f9e).strokeCircle(z.x, z.y, 11);
          const blink = z.armed ? Math.floor(time / 250) % 2 === 0 : true;
          g.fillStyle(z.armed ? 0xe5534b : 0xf2c14e, blink ? 1 : 0.3).fillCircle(z.x, z.y - 2, 3.5);
        } else if (z.kind === 'quake') {
          g.lineStyle(4, 0x7a6248, 0.7).strokeCircle(z.x, z.y, z.r);
        } else if (z.kind === 'healCircle') {
          g.fillStyle(0x5ec8b8, 0.18 + 0.08 * pulse).fillCircle(z.x, z.y, z.r);
          g.lineStyle(2, 0x5ec8b8, 0.9).strokeCircle(z.x, z.y, z.r);
          if (Math.random() < 0.5) {
            const a = Math.random() * Math.PI * 2;
            const d = Math.random() * z.r;
            this.fx.burst(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, 0x7ee8c8, 1, 'rise', 'fx-plus');
          }
        } else if (z.kind === 'fireBlast') {
          g.fillStyle(0xf2a541, 0.55).fillCircle(z.x, z.y, z.r);
        } else if (z.kind === 'poisonCloud') {
          for (let i = 0; i < 5; i++) {
            const a = time / 700 + i * 1.3;
            g.fillStyle(0x6fa86a, 0.16).fillCircle(z.x + Math.cos(a) * z.r * 0.35, z.y + Math.sin(a) * z.r * 0.35, z.r * 0.7);
          }
          if (Math.random() < 0.4) this.fx.burst(z.x + (Math.random() - 0.5) * z.r, z.y + (Math.random() - 0.5) * z.r, 0x9bd17a, 1, 'rise');
        } else if (z.kind === 'safeCircle') {
          g.fillStyle(0x5ec8b8, 0.18 + 0.12 * pulse).fillCircle(z.x, z.y, z.r);
          g.lineStyle(4, 0xb8f0e4, 0.9).strokeCircle(z.x, z.y, z.r);
        } else if (z.kind === 'vineRing') {
          const left = Math.max(0, (z.until - snap.t) / 1);
          g.lineStyle(4, 0x4f8a6a, 0.9).strokeCircle(z.x, z.y, z.r * (0.6 + 0.4 * left));
          g.lineStyle(2, 0x9bd17a, 0.8).strokeCircle(z.x, z.y, z.r * (0.3 + 0.3 * left));
        } else if (z.kind === 'rockShadow') {
          const grown = 1 - Math.max(0, Math.min(1, (z.until - snap.t) / 1));
          g.fillStyle(0x000000, 0.25 + 0.4 * grown).fillEllipse(z.x, z.y, z.r * 2 * (0.4 + 0.6 * grown), z.r * 1.4 * (0.4 + 0.6 * grown));
          g.lineStyle(2, 0xe5534b, 0.4 + 0.5 * grown).strokeEllipse(z.x, z.y, z.r * 2, z.r * 1.4);
        } else if (z.kind === 'breathWarn') {
          const charge = 1 - Math.max(0, Math.min(1, (z.until - snap.t) / 1.5));
          g.fillStyle(0xe5622b, 0.12 + 0.3 * charge);
          g.slice(z.x, z.y, z.r, z.aim - z.spread / 2, z.aim + z.spread / 2, false).fillPath();
          g.lineStyle(3, 0xe5534b, 0.5 + 0.5 * pulse);
          g.slice(z.x, z.y, z.r, z.aim - z.spread / 2, z.aim + z.spread / 2, false).strokePath();
        } else if (z.kind === 'meteorMark') {
          const left = Math.max(0, Math.min(1, (z.until - snap.t) / 1.5));
          g.fillStyle(0xe5534b, 0.15 + 0.2 * (1 - left)).fillCircle(z.x, z.y, z.r);
          g.lineStyle(3, 0xe5534b, 0.9).strokeCircle(z.x, z.y, z.r);
          g.lineStyle(2, 0xf2a541, 0.9).strokeCircle(z.x, z.y, z.r * left);
        } else if (z.kind === 'acid') {
          // a sizzling yellow-green acid puddle
          const left = Math.max(0, Math.min(1, (z.until - snap.t) / 1));
          g.fillStyle(0x9ac83a, 0.28 * left + 0.1).fillEllipse(z.x, z.y, z.r * 2.2, z.r * 1.3);
          g.fillStyle(0xd8f050, 0.35 * left).fillEllipse(z.x - 4, z.y - 2, z.r * 1.1, z.r * 0.6);
          if (Math.random() < 0.08) this.fx.burst(z.x + (Math.random() - 0.5) * z.r, z.y, 0xd8f050, 1, 'rise');
        } else if (z.kind === 'wyrmWarn') {
          // the ground is about to burst: cracks and a pulsing ring
          const left = Math.max(0, Math.min(1, (z.until - snap.t) / 1));
          g.fillStyle(0x3a2a1e, 0.55).fillCircle(z.x, z.y, z.r * (1 - left * 0.5));
          g.lineStyle(4, 0xe5534b, 0.6 + 0.4 * pulse).strokeCircle(z.x, z.y, z.r);
          g.lineStyle(2, 0x9ac83a, 0.9).strokeCircle(z.x, z.y, z.r * left);
          if (Math.random() < 0.5) this.fx.burst(z.x + (Math.random() - 0.5) * z.r, z.y + (Math.random() - 0.5) * z.r * 0.6, 0x5a4a2e, 1, 'rise');
        } else if (z.kind === 'shockwave') {
          const k = 1 - Math.max(0, Math.min(1, (z.until - snap.t) / 0.4));
          g.lineStyle(8 * (1 - k) + 2, 0x9ad7f0, 0.9 * (1 - k)).strokeEllipse(z.x, z.y, z.r * 2 * k, z.r * 1.2 * k);
        } else if (z.kind === 'beamWarn' || z.kind === 'beam') {
          // the prism beam: a thin warning line while charging, then a blazing strip
          const cx = Math.cos(z.aim), cy = Math.sin(z.aim);
          const ex = z.x + cx * z.r, ey = z.y + cy * z.r;
          if (z.kind === 'beamWarn') {
            g.lineStyle(2, 0xe5534b, 0.5 + 0.5 * pulse).lineBetween(z.x, z.y, ex, ey);
            g.lineStyle(z.width, 0x6ce8ff, 0.08 + 0.1 * pulse).lineBetween(z.x, z.y, ex, ey);
          } else {
            // one solid beam from Prismaurus's mouth to where it hits the wall,
            // with a glowing strip on the floor showing where it hurts
            const flick = 0.85 + 0.15 * Math.sin(time / 25);
            const w = z.width || 30;
            const mx = z.x + (Math.cos(z.aim) < 0 ? -48 : 48), my = z.y - 64;
            g.fillStyle(0x6ce8ff, 0.18 * flick);
            g.fillPoints([
              { x: z.x - cy * w / 2, y: z.y + cx * w / 2 }, { x: ex - cy * w / 2, y: ey + cx * w / 2 },
              { x: ex + cy * w / 2, y: ey - cx * w / 2 }, { x: z.x + cy * w / 2, y: z.y - cx * w / 2 }
            ], true);
            g.lineStyle(w + 16, 0x4acff0, 0.3 * flick).lineBetween(mx, my, ex, ey);
            g.lineStyle(w, 0x9af0ff, 0.9 * flick).lineBetween(mx, my, ex, ey);
            g.lineStyle(w * 0.4, 0xffffff, 1).lineBetween(mx, my, ex, ey);
            g.fillStyle(0xffffff, 0.9).fillCircle(mx, my, w * 0.6);
            g.fillStyle(0x9af0ff, 0.6 * flick).fillCircle(ex, ey, w * (0.9 + 0.3 * Math.sin(time / 30)));
            g.fillStyle(0xffffff, 0.9).fillCircle(ex, ey, w * 0.45);
            // rainbow sparkles along it, and sparks where it hits
            const along = Math.random();
            const colors = [0xff8a80, 0xffe48a, 0x9af0ff, 0xb89af0];
            this.fx.burst(mx + (ex - mx) * along, my + (ey - my) * along, colors[Math.floor(Math.random() * 4)], 1, 'rise');
            if (Math.random() < 0.6) this.fx.burst(ex, ey, colors[Math.floor(Math.random() * 4)], 2, 'rise');
          }
        } else if (z.kind === 'meteorShower') {
          g.lineStyle(2, 0xf2a541, 0.35 + 0.25 * pulse).strokeCircle(z.x, z.y, z.r);
        } else if (z.kind === 'eliteBlast') {
          // a volatile elite is about to go off: a red ring that flashes faster and faster
          const left = Math.max(0, Math.min(1, (z.until - snap.t) / 0.8));
          const blink = Math.floor(time / (60 + 140 * left)) % 2;
          g.fillStyle(0xff5a3c, 0.1 + 0.25 * (1 - left) + (blink ? 0.08 : 0)).fillCircle(z.x, z.y, z.r);
          g.lineStyle(3, blink ? 0xffffff : 0xff8a3c, 0.95).strokeCircle(z.x, z.y, z.r);
        } else if (z.kind === 'meteorFall') {
          // a shadow that grows, then a fireball dropping onto it
          const left = Math.max(0, Math.min(1, (z.until - snap.t) / 0.5));
          g.fillStyle(0xe5534b, 0.12 + 0.25 * (1 - left)).fillCircle(z.x, z.y, z.r);
          g.lineStyle(2, 0xf2a541, 0.9).strokeCircle(z.x, z.y, z.r);
          const fy = z.y - 220 * left;
          g.fillStyle(0xe5622b, 0.5).fillCircle(z.x + 60 * left, fy - 6, 13);
          g.fillStyle(0xf2a541).fillCircle(z.x + 60 * left, fy, 10);
          g.fillStyle(0xfff1b8).fillCircle(z.x + 60 * left - 2, fy - 2, 4);
          if (Math.random() < 0.6) this.fx.burst(z.x + 60 * left, fy, 0xf2a541, 1, 'trail');
        } else if (z.kind === 'mendRing') {
          const k = 1 - Math.max(0, Math.min(1, (z.until - snap.t) / 0.5));
          g.lineStyle(4, 0xffe48a, 0.8 * (1 - k)).strokeCircle(z.x, z.y, z.r * (0.3 + 0.7 * k));
        } else if (z.kind === 'blessing') {
          // light links from the Cleric to every teammate in range
          g.fillStyle(0xc8e8ff, 0.05 + 0.04 * pulse).fillCircle(z.x, z.y, z.r);
          g.lineStyle(2, 0xc8e8ff, 0.25).strokeCircle(z.x, z.y, z.r);
          for (const q of snap.players) {
            if (q.downed || q.id === z.ownerId || Math.hypot(q.x - z.x, q.y - z.y) > z.r) continue;
            g.lineStyle(7, 0xffe48a, 0.25 + 0.15 * pulse).lineBetween(z.x, z.y - 10, q.x, q.y - 10);
            g.lineStyle(3, 0xffffff, 0.9).lineBetween(z.x, z.y - 10, q.x, q.y - 10);
            if (Math.random() < 0.2) this.fx.burst(q.x, q.y - 10, 0xffe48a, 1, 'rise', 'fx-plus');
          }
        } else if (z.kind === 'taunt') {
          g.lineStyle(4, 0xf2a541, 0.8).strokeCircle(z.x, z.y, z.r * 0.5);
        }
      }
    }

    // ---------- heroes and monsters ----------

    spriteFor(id, key, labelText, labelColor) {
      let s = this.sprites.get(id);
      if (s && s.key !== key && SHEETS.has(key) !== !!s.sheet) {
        // switching between a sheet and an old picture: start over
        s.body.destroy(); if (s.label) s.label.destroy(); s.bar.destroy();
        this.sprites.delete(id); s = null;
      }
      if (!s) {
        const sheet = SHEETS.get(key);
        const body = sheet
          ? this.add.sprite(0, 0, key + '-sheet', 0).setOrigin(sheet.foot[0] / sheet.size, sheet.foot[1] / sheet.size).setDepth(3)
          : this.add.image(0, 0, key).setDepth(3);
        const label = labelText ? this.add.text(0, 0, labelText, { fontFamily: "'Jersey 15', monospace", fontSize: '17px', color: labelColor || '#EDE8F5', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5, 1).setDepth(4) : null;
        const bar = this.add.graphics().setDepth(4);
        s = { body, label, bar, key, seen: 0, sheet };
        this.sprites.set(id, s);
      }
      if (s.key !== key) {
        s.key = key;
        if (s.sheet) { s.sheet = SHEETS.get(key); s.body.setTexture(key + '-sheet', 0); s.body.anims.stop(); }
        else s.body.setTexture(key);
      }
      return s;
    }

    drawEntities(snap, time) {
      this.statusLayer.clear();
      const seen = new Set();
      const past = interpolated(snap);

      for (const p of snap.players) {
        const id = 'p:' + p.id;
        seen.add(id);
        const isMe = p.id === App.me;
        const pos = isMe && this.me ? this.me : past.get(id) || p;
        const look = this.lookOf(p), avKey = this.avatarTexture(look);
        const s = avKey ? this.avatarFor(id, avKey, isMe ? p.name + ' (you)' : p.name, DC.data.COLORS[p.color])
          : this.spriteFor(id, `${p.heroClass}-${p.color}`, isMe ? p.name + ' (you)' : p.name, DC.data.COLORS[p.color]);
        const walking = this.moving(s, pos.x, pos.y, time);
        if (s.avatar) {
          s.body.setAlpha(p.downed ? 0.6 : p.rolling ? 0.85 : 1);
          this.poseAvatar(s, p, pos, walking, time, look.gender);
          if (walking && !p.downed && time - (s.dustAt || 0) > 190) { s.dustAt = time; this.fx.burst(pos.x + (Math.random() - 0.5) * 10, pos.y + 16, 0x9a8a74, 2, 'dust'); }
          if (isMe && walking && !p.downed && !p.rolling && time - (s.stepAt || 0) > 270 && window.Sound) { s.stepAt = time; Sound.play('step'); }
        } else if (s.sheet) {
          const bob = walking && !p.downed ? -Math.abs(Math.sin(time / 95)) * 3 : 0;   // a little hop in every step
          s.body.setPosition(pos.x, pos.y + oldFoot(s.key) + bob).setFlipX(Math.abs(p.aim) > Math.PI / 2).setScale(2);
          if (walking && !p.downed && time - (s.dustAt || 0) > 190) { s.dustAt = time; this.fx.burst(pos.x + (Math.random() - 0.5) * 10, pos.y + 16, 0x9a8a74, 2, 'dust'); }
          s.body.setAlpha(p.downed ? 0.6 : p.rolling ? 0.85 : 1).setAngle(0);
          const hurt = (this.flashUntil.get(id) || 0) > time;
          this.setAction(s, p.downed ? 'down' : p.rolling ? 'roll' : hurt ? 'hurt' : walking ? 'walk' : 'idle', time);
        } else {
          s.body.setPosition(pos.x, pos.y - 6).setFlipX(Math.abs(p.aim) > Math.PI / 2).setScale(1, 1);
          s.body.setAlpha(p.downed ? 0.35 : p.rolling ? 0.6 : 1).setAngle(p.downed ? 90 : 0);
        }
        if ((this.flashUntil.get(id) || 0) > time) s.body.setTintFill(0xff5a50);
        else if (p.burning) s.body.setTint(Math.floor(time / 120) % 2 ? 0xf2a541 : 0xffffff);
        else if (p.poisoned) s.body.setTint(Math.floor(time / 150) % 2 ? 0x9bd17a : 0xffffff);
        else s.body.clearTint();
        if (p.poisoned && Math.random() < 0.15) this.fx.burst(pos.x, pos.y - 10, 0x9bd17a, 1, 'rise');
        if (p.burning && Math.random() < 0.35) this.fx.burst(pos.x + (Math.random() - 0.5) * 16, pos.y - 4, 0xf2a541, 1, 'rise');
        if (p.rooted) {
          const g = this.statusLayer;
          g.lineStyle(3, 0x4f8a6a, 1);
          for (let i = 0; i < 4; i++) {
            const a = i * Math.PI / 2 + time / 400;
            g.lineBetween(pos.x + Math.cos(a) * 18, pos.y + 14, pos.x + Math.cos(a + 0.6) * 8, pos.y - 6);
          }
        }
        if (p.rolling && time - (this.ghostAt.get(id) || 0) > 35) {
          this.ghostAt.set(id, time);
          this.fx.ghost(s.body, DC.data.COLORS[p.color] ? parseInt(DC.data.COLORS[p.color].slice(1), 16) : 0xffffff);
        }
        // Where am I? A ring at my feet in my color and a bobbing arrow over my head.
        // Teammates get a faint ring.
        const color = parseInt((DC.data.COLORS[p.color] || '#FFFFFF').slice(1), 16);
        const feetY = pos.y + 18;
        if (isMe) {
          // a gold ring at my feet and a big bobbing arrow over my head: you always know which one is you
          const k = 0.5 + 0.5 * Math.sin(time / 220);
          this.zoneLayer.lineStyle(7, 0x120d0b, 0.55).strokeEllipse(pos.x, feetY, 62, 22);
          this.zoneLayer.fillStyle(0xf2b33d, 0.14 + 0.08 * k).fillEllipse(pos.x, feetY, 62, 22);
          this.zoneLayer.lineStyle(3, 0xf2b33d, 0.95).strokeEllipse(pos.x, feetY, 62, 22);
          const ay = pos.y - 92 + Math.sin(time / 170) * 5;
          this.statusLayer.fillStyle(0x120d0b, 1).fillTriangle(pos.x - 13, ay - 3, pos.x + 13, ay - 3, pos.x, ay + 14);
          this.statusLayer.fillStyle(0xf2b33d, 1).fillTriangle(pos.x - 9, ay, pos.x + 9, ay, pos.x, ay + 9);
          this.statusLayer.fillStyle(0xffe08a, 1).fillTriangle(pos.x - 9, ay, pos.x + 9, ay, pos.x, ay + 3);
        } else {
          this.zoneLayer.lineStyle(2, color, 0.45).strokeEllipse(pos.x, feetY, 44, 15);
        }
        const top = s.avatar ? 54 : 34;   // the avatar stands taller than the old heroes
        s.label.setPosition(pos.x, pos.y - top - 4);
        const bub = this.bubbles.get(p.id);
        if (bub) {
          if (time > bub.until) { bub.text.destroy(); this.bubbles.delete(p.id); }
          else bub.text.setPosition(pos.x, pos.y - (isMe ? 100 : 76)).setAlpha(Math.min(1, (bub.until - time) / 300));
        }
        s.bar.clear();
        drawBar(s.bar, pos.x, pos.y - top, p.hp / p.maxHp, 0xe5534b);
        if (p.downed) {
          s.bar.lineStyle(4, 0x5ec8b8, 1);
          s.bar.beginPath();
          s.bar.arc(pos.x, pos.y, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.revive);
          s.bar.strokePath();
        }
        if (p.swingAt && p.swingAt !== s.lastSwing) {
          s.lastSwing = p.swingAt;
          const atk = DC.data.HEROES[p.heroClass].attack;
          this.slashes.push({ x: pos.x, y: pos.y, aim: p.aim, life: 0.18, max: 0.18, r: (atk.range || 60) + 6, arc: ((atk.arc || 90) * Math.PI) / 180, mine: isMe, flip: (s.swingN = (s.swingN || 0) + 1) % 2 });
        }
      }

      for (const e of snap.enemies) {
        const id = 'e:' + e.id;
        seen.add(id);
        const pos = past.get(id) || e;
        const elite = e.elite && ELITE_LOOK[e.elite];
        const s = this.spriteFor(id, DC.sprites.enemyTexture(e.type), elite ? elite.name : undefined, elite ? elite.text : undefined);
        if (elite && s.label) s.label.setFontSize(15);
        const buried = e.type === 'wyrm' && (e.state === 'under' || e.state === 'surfacing');
        s.body.setVisible(e.state !== 'airborne' && e.state !== 'fly' && !buried);
        if (e.type === 'wyrm' && e.state === 'under') {
          // tunnelling: a moving mound of dirt
          const wob = Math.sin(time / 60) * 3;
          this.zoneLayer.fillStyle(0x3a2a1e, 0.85).fillEllipse(pos.x, pos.y + 10, 90 + wob, 34);
          this.zoneLayer.fillStyle(0x5a4a2e, 0.9).fillEllipse(pos.x - 6, pos.y + 4, 56, 18 + wob);
          if (Math.random() < 0.5) this.fx.burst(pos.x + (Math.random() - 0.5) * 70, pos.y + 6, 0x5a4a2e, 1, 'rise');
        }
        if (e.type === 'dragon') {
          // its shadow on the ground; bigger and softer while it's in the sky
          const lifted = e.sky || e.state === 'fly';
          this.zoneLayer.fillStyle(0x000000, lifted ? 0.25 : 0.35).fillEllipse(pos.x, pos.y + 40, lifted ? 130 : 100, lifted ? 40 : 30);
        }
        let sx = 1;
        let sy = 1;
        let lift = 0;
        const walking = this.moving(s, pos.x, pos.y, time);
        const posed = s.sheet && s.sheet.anims[e.state] && e.state !== 'idle' && e.state !== 'walk';
        if (!posed) {
          if (e.state === 'squish') { sx = 1.25; sy = 0.7; }
          if (e.state === 'swell') { sx = 1.3; sy = 1.3; }
          if (e.type === 'seed' && !s.sheet) { const k = 1 + 0.12 * Math.sin(time / 150); sx = k; sy = k; }
          if (e.state === 'flap') { sx = 1.2 + 0.1 * Math.sin(time / 60); }
        }
        s.body.setAlpha(e.state === 'shimmer' ? 0.25 + 0.5 * Math.abs(Math.sin(time / 60)) : 1);
        if (e.state === 'leap') lift = 18;
        if (e.sky) { lift = 28 + 4 * Math.sin(time / 200); sx *= 1.1; sy *= 1.1; }
        const faceLeft = e.facing !== undefined ? Math.abs(e.facing) > Math.PI / 2 : !!s.faceLeft;
        const pop = Math.max(0, 1 - (time - (s.hitAt || -1e9)) / 130);
        if (pop > 0 && !BIG[e.type]) { sx *= 1 + 0.16 * pop; sy *= 1 - 0.12 * pop; }
        if (s.sheet) {
          s.body.setPosition(pos.x, pos.y + oldFoot(s.key) - lift).setScale(2 * sx, 2 * sy).setFlipX(faceLeft);
          const hurt = (this.flashUntil.get(id) || 0) > time;
          this.setAction(s, posed ? e.state : hurt && s.sheet.anims.hurt ? 'hurt' : walking ? 'walk' : 'idle', time);
        } else {
          s.body.setPosition(pos.x, pos.y - lift).setScale(sx, sy);
          if (e.type === 'golem' || e.type === 'king' || e.type === 'dragon') s.body.setFlipX(Math.abs(e.facing) > Math.PI / 2);
          if (e.state === 'raise') { sx = 1.1; sy = 1.15; s.body.setScale(sx, sy); }
        }
        const tell = ['screech', 'squish', 'draw', 'swell', 'raise', 'ring', 'flap', 'tail'].includes(e.state) && Math.floor(time / 100) % 2 === 0;
        const hit = (this.flashUntil.get(id) || 0) > time;
        if (hit || tell) s.body.setTintFill(0xffffff);
        else if (e.state === 'swoop') s.body.setTint(0xf2a541);
        else if (e.state === 'storm') s.body.setTint(0x9bd17a);
        else if (e.state === 'ring') s.body.setTint(0xc77dff);
        else if (e.state === 'breathe') s.body.setTint(Math.floor(time / 80) % 2 ? 0xf2a541 : 0xffffff);
        else if (e.stunned) s.body.setTint(0xb8b0d0);
        else if (e.rage) s.body.setTint(Math.floor(time / 300) % 2 ? 0xff9a8a : 0xffffff);
        else s.body.clearTint();
        if (e.state === 'swoop' && time - (this.ghostAt.get(id) || 0) > 40) {
          this.ghostAt.set(id, time);
          this.fx.ghost(s.body, 0xf2a541);
        }
        this.drawStatus(e, pos, time);
        s.bar.clear();
        const [off, width] = BIG[e.type] || [e.type === 'golem' ? 40 : 30, 36];
        if (e.state !== 'airborne' && e.state !== 'fly' && e.type !== 'bones' && e.type !== 'seed') {
          drawBar(s.bar, pos.x, pos.y - off, e.hp / e.maxHp, elite ? elite.color : 0xc76bd9, width);
        }
        if (elite) {
          // elites glow: a pulsing ring at their feet in their color, sparks now and then, and their kind over the bar
          const k = 0.5 + 0.5 * Math.sin(time / 160 + e.id);
          this.zoneLayer.fillStyle(elite.color, 0.14 + 0.12 * k).fillEllipse(pos.x, pos.y + 16, 58 + 8 * k, 20 + 3 * k);
          this.zoneLayer.lineStyle(2, elite.color, 0.75).strokeEllipse(pos.x, pos.y + 16, 58 + 8 * k, 20 + 3 * k);
          if (Math.random() < 0.12) this.fx.burst(pos.x + (Math.random() - 0.5) * 30, pos.y - 4, elite.color, 1, 'rise');
          if (s.label) s.label.setPosition(pos.x, pos.y - off - 6).setVisible(s.body.visible);
        }
        if (e.type === 'bones' && e.rebuildAt) {
          // ring that fills up until the archer rebuilds itself
          const done = 1 - Math.max(0, Math.min(1, (e.rebuildAt - snap.t) / 5));
          s.bar.lineStyle(3, 0xe9e4d4, 0.9).beginPath();
          s.bar.arc(pos.x, pos.y, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * done).strokePath();
        }
        if (e.type === 'seed' && e.growAt) {
          const done = 1 - Math.max(0, Math.min(1, (e.growAt - snap.t) / 10));
          s.bar.lineStyle(2, 0x5ec8b8, 0.9).beginPath();
          s.bar.arc(pos.x, pos.y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * done).strokePath();
        }
      }

      for (const [id, s] of this.sprites) {
        if (seen.has(id)) continue;
        if (s.sheet) this.gone.set(id, { x: s.body.x, y: s.body.y, flip: s.body.flipX, key: s.key, at: time });
        s.body.destroy();
        if (s.weapon) s.weapon.destroy();
        if (s.label) s.label.destroy();
        s.bar.destroy();
        this.sprites.delete(id);
      }
    }

    // Torches: unlit sticks, or flickering flames once someone lights them.
    drawTorches(snap, time) {
      const g = this.glowLayer;
      g.clear();
      let hint = null;
      for (const t of snap.room.torches) {
        g.fillStyle(0x5c3b1e).fillRect(t.x - 3, t.y - 8, 6, 22);
        if (t.lit) {
          const f = 1 + 0.15 * Math.sin(time / 70 + t.x);
          g.fillStyle(0xf2a541, 0.25).fillCircle(t.x, t.y - 12, 22 * f);
          g.fillStyle(0xf2a541).fillCircle(t.x, t.y - 12, 8 * f);
          g.fillStyle(0xfff1b8).fillCircle(t.x, t.y - 13, 4 * f);
        } else {
          g.fillStyle(0x3a3350).fillCircle(t.x, t.y - 12, 6);
          if (this.me && Math.hypot(this.me.x - t.x, this.me.y - t.y) < 70) hint = t;
        }
      }
      this.torchHint.setVisible(!!hint);
      if (hint) this.torchHint.setPosition(hint.x, hint.y - 34);
      // Warnings must be readable in the dark too.
      for (const z of snap.zones) {
        if (z.kind === 'safeCircle') g.lineStyle(4, 0xb8f0e4, 0.9).strokeCircle(z.x, z.y, z.r);
        if (z.kind === 'vineRing' || z.kind === 'rockShadow') g.lineStyle(2, 0xe5534b, 0.7).strokeCircle(z.x, z.y, z.r);
      }
      // The Queen's glowing spots show even in the dark.
      for (const e of snap.enemies) {
        if (e.type !== 'queen' || e.state === 'shimmer' || !snap.allDark) continue;
        for (const [dx, dy] of [[-14, -22], [10, -26], [0, -12], [-20, -6], [18, -8]]) {
          g.fillStyle(0x5ec8b8, 0.35).fillCircle(e.x + dx, e.y + dy, 7);
          g.fillStyle(0xb8f0e4).fillCircle(e.x + dx, e.y + dy, 3);
        }
      }
    }

    // Dark zones: you only see about 3 tiles around yourself, plus lit torches.
    drawDarkness(snap) {
      const g = this.darkLayer;
      g.clear();
      if (!snap.allDark && !snap.room.dark.length) return;
      const room = this.room;
      const lights = [];
      if (this.me) lights.push({ x: this.me.x, y: this.me.y, r: 144 });
      for (const t of snap.room.torches) if (t.lit) lights.push({ x: t.x, y: t.y, r: 192 });
      const inDark = (tx, ty) => snap.allDark || snap.room.dark.some(([x0, y0, x1, y1]) => tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1);
      for (let ty = 0; ty < room.h; ty++) {
        for (let tx = 0; tx < room.w; tx++) {
          if (!inDark(tx, ty)) continue;
          const cx = tx * TILE + TILE / 2;
          const cy = ty * TILE + TILE / 2;
          let shade = 0.94;
          for (const l of lights) {
            const d = Math.hypot(cx - l.x, cy - l.y);
            shade = Math.min(shade, 0.94 * Math.max(0, Math.min(1, (d - (l.r - 72)) / 72)));
          }
          if (shade > 0.01) g.fillStyle(0x05040a, shade).fillRect(tx * TILE, ty * TILE, TILE, TILE);
        }
      }
    }

    drawShots(snap) {
      const g = this.shotLayer;
      g.clear();
      const alive = new Set();
      for (const pr of snap.projectiles) {
        alive.add(pr.id);
        const prev = this.lastShot.get(pr.id) || pr;
        // the server says which way it flies (between updates the position doesn't move)
        const ang = pr.aim !== undefined ? pr.aim : Math.atan2(pr.y - prev.y, pr.x - prev.x);
        if (pr.kind === 'shard') {
          // a spinning violet crystal shard
          const cx = Math.cos(ang), cy = Math.sin(ang);
          g.lineStyle(3, 0xb89af0, 0.35).lineBetween(pr.x - cx * 24, pr.y - cy * 24, pr.x, pr.y);
          g.fillStyle(0xf0e8ff).fillTriangle(pr.x + cx * 10, pr.y + cy * 10, pr.x - cy * 5, pr.y + cx * 5, pr.x + cy * 5, pr.y - cx * 5);
          g.fillStyle(0x7a5ac8).fillTriangle(pr.x - cx * 6, pr.y - cy * 6, pr.x - cy * 5, pr.y + cx * 5, pr.x + cy * 5, pr.y - cx * 5);
        } else if (pr.kind === 'poisonGlob') {
          // a wobbling glob of green poison, dripping as it flies
          const k = 1 + 0.15 * Math.sin(this.time.now / 40 + pr.id);
          g.fillStyle(0x3e8a2e, 0.5).fillCircle(pr.x - Math.cos(ang) * 8, pr.y - Math.sin(ang) * 8, 6);
          g.fillStyle(0x7ec850).fillCircle(pr.x, pr.y, 9 * k);
          g.fillStyle(0xd8ff8a).fillCircle(pr.x - 3, pr.y - 3, 3.5);
          if (Math.random() < 0.3) this.fx.burst(pr.x, pr.y, 0x7ec850, 1, 'fall');
        } else if (pr.kind === 'enemyArrow') {
          const cx = Math.cos(ang);
          const cy = Math.sin(ang);
          g.lineStyle(2, 0xe5534b, 0.35).lineBetween(pr.x - cx * 30, pr.y - cy * 30, pr.x, pr.y);
          g.lineStyle(3, 0xffb4a8, 1).lineBetween(pr.x - cx * 14, pr.y - cy * 14, pr.x + cx * 6, pr.y + cy * 6);
          g.fillStyle(0xe5534b).fillTriangle(pr.x + cx * 10, pr.y + cy * 10, pr.x - cy * 4, pr.y + cx * 4, pr.x + cy * 4, pr.y - cx * 4);
        } else if (pr.kind === 'arrow') {
          // a little arrow pointing where it flies, with a pale streak behind it
          const cx = Math.cos(ang);
          const cy = Math.sin(ang);
          g.lineStyle(8, 0xbff08a, 0.12).lineBetween(pr.x - cx * 56, pr.y - cy * 56, pr.x, pr.y);
          g.lineStyle(3, 0xe9ffd0, 0.45).lineBetween(pr.x - cx * 44, pr.y - cy * 44, pr.x, pr.y);
          g.lineStyle(4, 0x120d0b, 1).lineBetween(pr.x - cx * 18, pr.y - cy * 18, pr.x + cx * 8, pr.y + cy * 8);
          g.lineStyle(2, 0xe9e4d4, 1).lineBetween(pr.x - cx * 18, pr.y - cy * 18, pr.x + cx * 8, pr.y + cy * 8);
          g.fillStyle(0x8ce05a).fillTriangle(pr.x - cx * 18, pr.y - cy * 18, pr.x - cx * 24 - cy * 5, pr.y - cy * 24 + cx * 5, pr.x - cx * 24 + cy * 5, pr.y - cy * 24 - cx * 5);
          g.fillStyle(0xffffff).fillTriangle(pr.x + cx * 15, pr.y + cy * 15, pr.x + cx * 4 - cy * 6, pr.y + cy * 4 + cx * 6, pr.x + cx * 4 + cy * 6, pr.y + cy * 4 - cx * 6);
        } else if (pr.kind === 'rock') {
          const rx = Math.cos(ang), ry = Math.sin(ang);
          g.fillStyle(0x9a8a74, 0.18).fillCircle(pr.x - rx * 16, pr.y - ry * 16, 9).fillCircle(pr.x - rx * 28, pr.y - ry * 28, 6);
          g.fillStyle(0x000000, 0.3).fillEllipse(pr.x, pr.y + 12, 20, 7);
          g.fillStyle(0x120d0b).fillCircle(pr.x, pr.y, 12);
          g.fillStyle(0x7a6248).fillCircle(pr.x, pr.y, 10);
          g.fillStyle(0xa58a6a).fillCircle(pr.x - 3, pr.y - 3, 5);
          g.fillStyle(0x5ec88a).fillRect(pr.x + 2, pr.y + 1, 3, 3);
          if (Math.random() < 0.35) this.fx.burst(pr.x, pr.y + 6, 0x9a8a74, 1, 'dust');
        } else if (pr.kind === 'boulder') {
          const spin = (this.time.now / 80) % (Math.PI * 2);
          g.fillStyle(0x000000, 0.3).fillEllipse(pr.x, pr.y + 18, 40, 12);
          g.fillStyle(0x6e5a44).fillCircle(pr.x, pr.y, 20);
          g.fillStyle(0x8c7356).fillCircle(pr.x - 5, pr.y - 6, 9);
          g.lineStyle(3, 0x3e2a19).strokeCircle(pr.x, pr.y, 20);
          g.lineStyle(2, 0x3e2a19, 0.8).lineBetween(pr.x, pr.y, pr.x + Math.cos(spin) * 18, pr.y + Math.sin(spin) * 18);
          if (Math.random() < 0.6) this.fx.burst(pr.x, pr.y + 14, 0x7a6248, 1, 'rubble', 'fx-square');
        } else if (pr.kind === 'turretShot') {
          g.fillStyle(0xf2c14e, 0.4).fillCircle(pr.x, pr.y, 8);
          g.fillStyle(0xfff1b8).fillCircle(pr.x, pr.y, 3.5);
        } else if (pr.kind === 'orb') {
          // the Cleric's little orb of light
          const ox = Math.cos(ang), oy = Math.sin(ang);
          g.lineStyle(12, 0xffe48a, 0.15).lineBetween(pr.x - ox * 36, pr.y - oy * 36, pr.x, pr.y);
          g.fillStyle(0xffe48a, 0.35).fillCircle(pr.x, pr.y, 16);
          g.fillStyle(0xfff6c8).fillCircle(pr.x, pr.y, 8);
          g.fillStyle(0xffffff).fillCircle(pr.x - 2, pr.y - 2, 3.5);
          this.fx.burst(pr.x, pr.y, 0xffe48a, 2, 'trail');
        } else if (pr.kind === 'bolt') {
          // the Mage's fire bolt: a hot core with a flame tail
          const bx = Math.cos(ang), by = Math.sin(ang);
          g.lineStyle(14, 0xe5622b, 0.18).lineBetween(pr.x - bx * 40, pr.y - by * 40, pr.x, pr.y);
          g.lineStyle(7, 0xf2a541, 0.45).lineBetween(pr.x - bx * 26, pr.y - by * 26, pr.x, pr.y);
          g.fillStyle(0xe5622b, 0.45).fillCircle(pr.x, pr.y, 14);
          g.fillStyle(0xf2a541).fillCircle(pr.x, pr.y, 8);
          g.fillStyle(0xfff1b8).fillCircle(pr.x + bx * 2, pr.y + by * 2, 4);
          this.fx.burst(pr.x, pr.y, 0xf2a541, 2, 'trail');
        } else if (pr.kind === 'shadowBolt') {
          g.fillStyle(0x5b2a6e, 0.5).fillCircle(pr.x, pr.y, 13);
          g.fillStyle(0xc77dff).fillCircle(pr.x, pr.y, 7);
          g.fillStyle(0xf1dcff).fillCircle(pr.x, pr.y, 3);
          this.fx.burst(pr.x, pr.y, 0xc77dff, 1, 'trail');
        } else if (pr.kind === 'fireball') {
          g.fillStyle(0xe5622b, 0.4).fillCircle(pr.x, pr.y, 15);
          g.fillStyle(0xf2a541).fillCircle(pr.x, pr.y, 9);
          g.fillStyle(0xfff1b8).fillCircle(pr.x, pr.y, 4);
          this.fx.burst(pr.x, pr.y, 0xf2a541, 2, 'trail');
          this.fx.burst(pr.x, pr.y, 0xe5622b, 1, 'trail');
        }
        this.lastShot.set(pr.id, { x: pr.x, y: pr.y });
      }
      for (const id of this.lastShot.keys()) if (!alive.has(id)) this.lastShot.delete(id);
    }

    // Stun stars and "!" warnings above monsters.
    drawStatus(e, pos, time) {
      const g = this.statusLayer;
      const top = pos.y - (BIG[e.type] ? BIG[e.type][0] + 10 : e.type === 'golem' ? 48 : 38);
      if (e.stunned) {
        for (let i = 0; i < 3; i++) {
          const a = time / 180 + (i * Math.PI * 2) / 3;
          g.fillStyle(0xf2c14e).fillCircle(pos.x + Math.cos(a) * 14, top + Math.sin(a) * 4, 3);
        }
      }
      if (e.angry) {
        // angry (shot from far away): little red anger marks that pulse
        const k = 1 + 0.25 * Math.sin(time / 70);
        g.lineStyle(3, 0xe5534b, 1);
        g.lineBetween(pos.x + 12, top + 2, pos.x + 12 + 7 * k, top - 5 * k);
        g.lineBetween(pos.x + 16, top + 6, pos.x + 16 + 8 * k, top + 2);
        g.lineBetween(pos.x + 10, top - 4, pos.x + 12, top - 11 * k);
      }
      if (['squish', 'screech', 'draw', 'swell', 'storm', 'raise', 'ring', 'breathe', 'flap', 'tail'].includes(e.state)) {
        g.fillStyle(0xe5534b).fillRect(pos.x - 3, top - 18, 6, 12).fillRect(pos.x - 3, top - 3, 6, 5);
      }
    }

    // ---------- slashes and floating numbers ----------

    drawEffects(dt) {
      const g = this.fxLayer;
      g.clear();
      this.slashes = this.slashes.filter((s) => (s.life -= dt) > 0);
      for (const s of this.slashes) {
        // a crescent that sweeps across the swing (alternating sides, like a combo), fading as it goes
        const k = 1 - s.life / s.max, half = s.arc / 2, dir = s.flip ? -1 : 1;
        const head = s.aim + dir * (-half + s.arc * Math.min(1, k * 1.6));
        const tail = s.aim + dir * (-half + s.arc * Math.max(0, k * 1.6 - 0.75));
        const a0 = Math.min(head, tail), a1 = Math.max(head, tail), fade = Math.min(1, s.life / s.max * 1.6);
        for (const [w, c, al, dr] of [[16, 0xf2b33d, 0.22, 0], [9, 0xffe8a8, 0.7, -2], [3, 0xffffff, 1, -4]]) {
          g.lineStyle(w, c, al * fade);
          g.beginPath();
          g.arc(s.x, s.y, s.r + dr, a0, a1);
          g.strokePath();
        }
      }
      this.floaters = this.floaters.filter((f) => {
        f.life -= dt;
        f.age += dt;
        f.text.setY(f.text.y - 30 * dt).setAlpha(Math.max(0, Math.min(1, f.life / 0.35)));
        if (f.pop > 1) f.text.setScale(f.age < 0.12 ? f.pop - (f.pop - 1) * (f.age / 0.12) : 1);   // pops big, then settles
        if (f.life <= 0) { f.text.destroy(); return false; }
        return true;
      });
    }

    floatText(x, y, text, color, { size = 24, pop = 1, life = 0.8 } = {}) {
      const t = this.add.text(x, y, text, { fontFamily: "'Jersey 15', monospace", fontSize: size + 'px', color, stroke: '#000', strokeThickness: size > 30 ? 5 : 4 }).setOrigin(0.5).setDepth(8);
      if (pop > 1) t.setScale(pop);
      this.floaters.push({ text: t, life, age: 0, pop });
    }

    // How each hero skill looks when it's used.
    castEffect(ev, snap) {
      const fx = this.fx;
      const color = (() => {
        const p = snap.players.find((q) => q.id === ev.by);
        return p ? parseInt(DC.data.COLORS[p.color].slice(1), 16) : 0xffffff;
      })();
      if (ev.skill === 'bash') {
        fx.ring(ev.x, ev.y, { from: 20, to: 100, life: 0.25, color: 0xb8d0ff, width: 10, arc: { aim: ev.aim, spread: 1.05 } });
        fx.ring(ev.x, ev.y, { from: 10, to: 80, life: 0.25, color: 0xffffff, width: 5, arc: { aim: ev.aim, spread: 0.9 }, delay: 0.05 });
        fx.burst(ev.x + Math.cos(ev.aim) * 50, ev.y + Math.sin(ev.aim) * 50, 0xb8d0ff, 14, 'spark', 'fx-square');
        fx.shake(110, 0.006);
      } else if (ev.skill === 'taunt') {
        for (let i = 0; i < 3; i++) fx.ring(ev.x, ev.y, { from: 20, to: 240, life: 0.6, color: 0xf2a541, width: 6, delay: i * 0.12 });
        fx.burst(ev.x, ev.y, 0xf2a541, 16, 'burst');
        for (const e of snap.enemies) {
          if (Math.hypot(e.x - ev.x, e.y - ev.y) <= 240) this.floatText(e.x, e.y - 44, '!', '#F2A541');
        }
      } else if (ev.skill === 'arrowRain') {
        const tx = ev.x + Math.cos(ev.aim) * 360;
        const ty = ev.y + Math.sin(ev.aim) * 360;
        fx.ring(tx, ty, { from: 96, to: 20, life: 0.3, color: 0x5ec8b8, width: 4 });
        fx.burst(ev.x, ev.y, 0x5ec8b8, 8, 'rise');
      } else if (ev.skill === 'roll') {
        fx.burst(ev.x, ev.y, 0xcfc8de, 10, 'smoke');
      } else if (ev.skill === 'fireball') {
        fx.burst(ev.x + Math.cos(ev.aim) * 24, ev.y + Math.sin(ev.aim) * 24, 0xf2a541, 14, 'flame');
      } else if (ev.skill === 'boulder') {
        fx.burst(ev.x, ev.y, 0x7a6248, 10, 'rubble', 'fx-square');
        fx.shake(80, 0.004);
      } else if (ev.skill === 'quake') {
        fx.ring(ev.x, ev.y, { from: 10, to: 104, life: 0.4, color: 0xa58a6a, width: 10, fill: 0.18 });
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          fx.burst(ev.x + Math.cos(a) * 70, ev.y + Math.sin(a) * 70, 0x7a6248, 4, 'rubble', 'fx-square');
        }
        fx.burst(ev.x, ev.y, 0x5a5066, 14, 'smoke');
        fx.shake(220, 0.01);
      } else if (ev.skill === 'turret' || ev.skill === 'mine') {
        fx.burst(ev.x, ev.y, 0xf2c14e, 12, 'spark');
        fx.ring(ev.x, ev.y, { from: 6, to: 40, life: 0.3, color: 0xcfc8de, width: 3 });
      } else if (ev.skill === 'mend') {
        fx.ring(ev.x, ev.y, { from: 10, to: 170, life: 0.5, color: 0xffe48a, width: 6, fill: 0.18 });
        fx.burst(ev.x, ev.y, 0xffe48a, 22, 'rise', 'fx-plus');
      } else if (ev.skill === 'blessing') {
        fx.ring(ev.x, ev.y, { from: 20, to: 340, life: 0.8, color: 0xc8e8ff, width: 8, fill: 0.08 });
        fx.burst(ev.x, ev.y, 0xffffff, 30, 'rise', 'fx-plus');
      } else if (ev.skill === 'meteors') {
        fx.burst(ev.x, ev.y, 0xf2a541, 10, 'rise');
      }
      if (color && !['mend', 'blessing', 'taunt'].includes(ev.skill)) fx.burst(ev.x, ev.y, color, 4, 'spark');
    }

    // A monster that just died plays its death animation where it fell, then fades.
    deathBody(ev) {
      const id = 'e:' + ev.enemyId;
      const last = this.gone.get(id) || this.sprites.get(id) && { x: this.sprites.get(id).body.x, y: this.sprites.get(id).body.y, flip: this.sprites.get(id).body.flipX, key: this.sprites.get(id).key };
      const key = last ? last.key : DC.sheets.enemySheet(ev.enemyType);
      const sheet = SHEETS.get(key);
      this.gone.delete(id);
      if (!sheet || !sheet.anims.death) return;
      const x = last ? last.x : ev.x, y = last ? last.y : ev.y + oldFoot(key);
      const body = this.add.sprite(x, y, key + '-sheet', sheet.anims.death.start)
        .setOrigin(sheet.foot[0] / sheet.size, sheet.foot[1] / sheet.size).setScale(2).setDepth(2).setFlipX(!!(last && last.flip));
      body.play(DC.sheets.animKey(key, 'death'));
      this.corpses.push(body);
      const d = sheet.anims.death;
      this.tweens.add({ targets: body, alpha: 0, delay: (d.count / d.fps) * 1000 + 250, duration: 400,
        onComplete: () => { body.destroy(); this.corpses = this.corpses.filter((c) => c !== body); } });
    }

    onEvent(ev, snap) {
      const fx = this.fx;
      const now = this.time.now;
      const playerAt = (id) => snap.players.find((q) => q.id === id);
      if (ev.type === 'damage') {
        if (ev.enemyId) {
          // a crit is a big gold number that pops; your own hits are a touch bigger than a crewmate's
          const mine = ev.by === App.me, jit = (Math.random() - 0.5) * 22;
          if (ev.crit) {
            this.floatText(ev.x + jit, ev.y - 26, ev.amount + '!', '#FFD24A', { size: 36, pop: 1.9, life: 1 });
            fx.burst(ev.x, ev.y, 0xffd24a, 12, 'spark', 'fx-square');
            fx.ring(ev.x, ev.y, { from: 6, to: 46, life: 0.18, color: 0xffe68a, width: 4 });
            if (mine) fx.shake(70, 0.004);
          } else {
            this.floatText(ev.x + jit, ev.y - 20, String(ev.amount), ev.armored ? '#9A93AD' : mine ? '#FFFFFF' : '#D8D2E6', { size: mine ? 26 : 21, pop: 1.35 });
          }
          if (ev.armored) fx.burst(ev.x, ev.y, 0x8c84a3, 4, 'rubble', 'fx-square');
          this.flashUntil.set('e:' + ev.enemyId, now + (ev.crit ? 140 : 90));
          const hitSprite = this.sprites.get('e:' + ev.enemyId);
          if (hitSprite) hitSprite.hitAt = now;   // a little squash when hit
          if (mine && !ev.crit) fx.shake(40, 0.0012);
          fx.burst(ev.x, ev.y, 0xfff1b8, 6, 'spark', 'fx-square');
          if (ev.final) fx.ring(ev.x, ev.y, { from: 10, to: 64, life: 0.22, color: 0xffffff, width: 5 });
        } else {
          const p = playerAt(ev.targetId);
          if (p) {
            this.floatText(p.x, p.y - 40, '-' + ev.amount, '#FF8A80');
            this.flashUntil.set('p:' + p.id, now + 120);
            fx.burst(p.x, p.y, 0xe5534b, 8, 'spark', 'fx-square');
          }
          if (ev.targetId === App.me) {
            fx.shake(120, 0.004);
            Hud.hurt();
          }
        }
      } else if (ev.type === 'cast') {
        const skills = SKILL_SOUND[playerAt(ev.by)?.heroClass] || [];
        const action = skills[0] === ev.skill ? 'q' : skills[1] === ev.skill ? 'space' : null;
        if (action) this.startAction('p:' + ev.by, action, now);
        this.castEffect(ev, snap);
      } else if (ev.type === 'attack') {
        this.startAction('p:' + ev.by, 'attack', now);
      } else if (ev.type === 'explode') {
        fx.ring(ev.x, ev.y, { from: 10, to: ev.r + 10, life: 0.35, color: 0xf2a541, width: 8, fill: 0.35 });
        fx.burst(ev.x, ev.y, 0xf2a541, 26, 'flame');
        fx.burst(ev.x, ev.y, 0xe5622b, 14, 'flame');
        fx.burst(ev.x, ev.y, 0x5a5066, 10, 'smoke');
        fx.shake(160, 0.007);
      } else if (ev.type === 'chat') {
        const line = DC.data.QUICK_CHAT[ev.i];
        if (line) {
          const old = this.bubbles.get(ev.by); if (old) old.text.destroy();
          const t = this.add.text(0, -999, line, { fontFamily: "'Jersey 15', monospace", fontSize: '19px', color: '#1A1424', backgroundColor: '#F4F0FF', padding: { x: 8, y: 2 } }).setOrigin(0.5, 1).setDepth(9);
          this.bubbles.set(ev.by, { text: t, until: now + 2600 });
        }
      } else if (ev.type === 'pickup') {
        this.pickedUp(ev, snap);
      } else if (ev.type === 'heal') {
        const p = playerAt(ev.targetId);
        if (p) {
          this.floatText(p.x + 14, p.y - 44, '+' + ev.amount, '#7EE8C8');
          fx.burst(p.x, p.y, 0x7ee8c8, 6, 'rise', 'fx-plus');
        }
      } else if (ev.type === 'land') {
        fx.ring(ev.x, ev.y, { from: 8, to: ev.r + 30, life: 0.3, color: 0xc76bd9, width: 6, fill: 0.25 });
        fx.burst(ev.x, ev.y, 0xc76bd9, 14, 'drip');
      } else if (ev.type === 'bite') {
        fx.clawMarks(ev.x, ev.y);
      } else if (ev.type === 'screech') {
        for (let i = 0; i < 3; i++) fx.ring(ev.x, ev.y, { from: 10, to: ev.r, life: 0.45, color: 0xb9a6e8, width: 4, delay: i * 0.08 });
        fx.burst(ev.x, ev.y, 0xb9a6e8, 10, 'spark');
      } else if (ev.type === 'roombonus' || ev.type === 'stargold') {
        const meP = snap.players.find((q) => q.id === App.me);
        if (meP) this.floatText(meP.x, meP.y - 70, `+${ev.gold} gold`, '#FFD873');
      } else if (ev.type === 'meteorhit') {
        fx.ring(ev.x, ev.y, { from: 6, to: ev.r || 46, life: 0.3, color: 0xf2a541, width: 6, fill: 0.3 });
        fx.burst(ev.x, ev.y, 0xf2a541, 12, 'spark');
      } else if (ev.type === 'roar') {
        fx.ring(ev.x, ev.y, { from: 40, to: ev.r || 260, life: 0.7, color: 0x9ad7f0, width: 12, fill: 0.12 });
        fx.shake(600, 0.014);
        this.floatText(ev.x, ev.y - 160, 'PRISMAURUS ROARS!', '#9AF0FF');
      } else if (ev.type === 'stomp') {
        fx.burst(ev.x, ev.y + 40, 0xb9b2c8, 20, 'rise');
        fx.shake(350, 0.012);
      } else if (ev.type === 'beam') {
        fx.shake(1200, 0.006);
      } else if (ev.type === 'wyrmerupt') {
        fx.ring(ev.x, ev.y, { from: 20, to: ev.r || 80, life: 0.4, color: 0x9ac83a, width: 8, fill: 0.2 });
        fx.burst(ev.x, ev.y, 0x5a4a2e, 26, 'rise');
        fx.shake(300, 0.01);
      } else if (ev.type === 'wyrmburrow') {
        fx.burst(ev.x, ev.y + 20, 0x5a4a2e, 18, 'rise');
        fx.shake(200, 0.006);
      } else if (ev.type === 'wyrmrage') {
        fx.ring(ev.x, ev.y, { from: 30, to: 240, life: 0.6, color: 0x7ec850, width: 10, fill: 0.15 });
        fx.shake(500, 0.012);
        this.floatText(ev.x, ev.y - 130, 'THE WYRM GOES WILD!', '#B8F07A');
      } else if (ev.type === 'splat') {
        fx.burst(ev.x, ev.y, 0x7ec850, 8, 'fall');
      } else if (ev.type === 'grab') {
        fx.burst(ev.x, ev.y, 0x8a6a8e, 10, 'rise');
        if (ev.targetId === App.me) this.floatText(ev.x, ev.y - 40, 'Grabbed!', '#B8F07A');
      } else if (ev.type === 'rage') {
        fx.ring(ev.x, ev.y, { from: 30, to: 260, life: 0.6, color: 0xe5534b, width: 10, fill: 0.15 });
        fx.burst(ev.x, ev.y, 0xf2a541, 30, 'flame');
        fx.shake(500, 0.012);
        this.floatText(ev.x, ev.y - 110, 'ASHMAW IS ENRAGED!', '#FF8A80');
      } else if (ev.type === 'kill') {
        this.deathBody(ev);
        const color = Effects.MONSTER_COLORS[ev.enemyType] || 0xffffff;
        const big = !!BIG[ev.enemyType];
        fx.burst(ev.x, ev.y, color, big ? 40 : 16, 'drip');
        fx.burst(ev.x, ev.y, 0xffffff, big ? 16 : 6, 'spark');
        fx.burst(ev.x, ev.y, 0x5a5066, big ? 10 : 4, 'smoke');
        if (big) fx.shake(250, 0.01);
      } else if (ev.type === 'flop') {
        fx.ring(ev.x, ev.y, { from: 20, to: 110, life: 0.45, color: 0xffffff, width: 8, fill: 0.2 });
        fx.ring(ev.x, ev.y, { from: 10, to: 80, life: 0.4, color: 0xa94fc0, width: 6, delay: 0.06 });
        fx.burst(ev.x, ev.y, 0xa94fc0, 30, 'drip');
        fx.burst(ev.x, ev.y, 0x7a6248, 16, 'rubble', 'fx-square');
        fx.shake(320, 0.014);
      } else if (ev.type === 'brood') {
        const m = snap.enemies.find((e) => e.id === ev.enemyId);
        if (m) fx.burst(m.x, m.y - 20, 0xc76bd9, 18, 'drip');
      } else if (ev.type === 'spike') {
        fx.burst(ev.x, ev.y, 0xe9e4d4, 8, 'spark', 'fx-square');
      } else if (ev.type === 'rockfall') {
        fx.burst(ev.x, ev.y, 0x8c84a3, 18, 'rubble', 'fx-square');
        fx.burst(ev.x, ev.y, 0x5a5066, 8, 'smoke');
        fx.ring(ev.x, ev.y, { from: 6, to: 44, life: 0.3, color: 0xcfc8de, width: 4 });
        fx.shake(120, 0.005);
      } else if (ev.type === 'bonesBroken') {
        fx.burst(ev.x, ev.y, 0xe9e4d4, 20, 'rubble', 'fx-square');
        this.floatText(ev.x, ev.y - 30, 'Crushed!', '#E9E4D4');
      } else if (ev.type === 'rebuild') {
        fx.ring(ev.x, ev.y, { from: 30, to: 6, life: 0.4, color: 0xe9e4d4, width: 4 });
        this.floatText(ev.x, ev.y - 40, 'Rebuilt!', '#FF8A80');
      } else if (ev.type === 'torchlit') {
        fx.burst(ev.x, ev.y - 10, 0xf2a541, 18, 'flame');
        fx.ring(ev.x, ev.y, { from: 10, to: 120, life: 0.6, color: 0xf2c14e, width: 3 });
      } else if (ev.type === 'darkness') {
        Hud.banner('The lights go out!', 2200);
        fx.shake(300, 0.01);
      } else if (ev.type === 'puff') {
        fx.burst(ev.x, ev.y, 0x9bd17a, 24, 'smoke');
      } else if (ev.type === 'seed') {
        fx.burst(ev.x, ev.y, 0x5ec8b8, 8, 'spark');
      } else if (ev.type === 'sprout') {
        fx.burst(ev.x, ev.y, 0x9bd17a, 14, 'rise');
      } else if (ev.type === 'volley') {
        fx.burst(ev.x, ev.y, 0xffb4a8, 6, 'spark', 'fx-square');
      } else if (ev.type === 'teleport') {
        fx.burst(ev.x, ev.y, 0x8e4fb8, 30, 'burst');
        fx.ring(ev.x, ev.y, { from: 60, to: 10, life: 0.4, color: 0x8e4fb8, width: 6 });
      } else if (ev.type === 'stormwarn') {
        Hud.banner('Get in a glowing circle!', 1800);
      } else if (ev.type === 'storm') {
        for (const p of snap.players) fx.burst(p.x, p.y, 0x9bd17a, 12, 'smoke');
        fx.shake(250, 0.01);
      } else if (ev.type === 'rooted') {
        fx.burst(ev.x, ev.y, 0x4f8a6a, 14, 'rubble', 'fx-square');
      } else if (ev.type === 'guard') {
        fx.burst(ev.x, ev.y, 0x9bd17a, 20, 'rise');
      } else if (ev.type === 'erupt') {
        fx.burst(ev.x, ev.y - 20, 0xf2a541, 24, 'flame');
        fx.burst(ev.x, ev.y, 0xe5622b, 12, 'drip');
        fx.ring(ev.x, ev.y, { from: 10, to: 46, life: 0.3, color: 0xf2a541, width: 5 });
        fx.shake(90, 0.003);
      } else if (ev.type === 'jetfire') {
        fx.burst(ev.x + ev.dx * TILE / 2, ev.y + ev.dy * TILE / 2, 0xf2a541, 12, 'flame');
      } else if (ev.type === 'lavafall') {
        const p = playerAt(ev.targetId);
        if (p) {
          fx.burst(p.x, p.y, 0xf2a541, 20, 'flame');
          this.floatText(p.x, p.y - 40, 'Lava!', '#F2A541');
        }
      } else if (ev.type === 'slam') {
        fx.ring(ev.x, ev.y, { from: 10, to: ev.r, life: 0.35, color: 0xcfc8de, width: 8, fill: 0.2 });
        fx.burst(ev.x, ev.y, 0x8c84a3, 26, 'rubble', 'fx-square');
        fx.burst(ev.x, ev.y, 0x5a5066, 10, 'smoke');
        fx.shake(220, 0.01);
      } else if (ev.type === 'sweep') {
        fx.ring(ev.x, ev.y, { from: 30, to: 120, life: 0.3, color: 0xc77dff, width: 12, arc: { aim: ev.aim, spread: 1.25 } });
        fx.ring(ev.x, ev.y, { from: 20, to: 100, life: 0.3, color: 0xffffff, width: 5, arc: { aim: ev.aim, spread: 1.1 }, delay: 0.04 });
        fx.shake(150, 0.007);
      } else if (ev.type === 'court') {
        for (const c of ev.at || []) {
          fx.ring(c.x, c.y, { from: 40, to: 6, life: 0.4, color: 0xc77dff, width: 4 });
          fx.burst(c.x, c.y, 0xc76bd9, 14, 'drip');
        }
        Hud.banner('The King calls his court!', 1600);
      } else if (ev.type === 'crownflare') {
        fx.burst(ev.x, ev.y - 50, 0xf2c14e, 40, 'burst');
        fx.ring(ev.x, ev.y, { from: 20, to: 200, life: 0.6, color: 0xc77dff, width: 8 });
        fx.shake(350, 0.012);
        Hud.banner("The King's crown flares!", 2200);
      } else if (ev.type === 'ringwarn') {
        fx.ring(ev.x, ev.y, { from: 90, to: 30, life: 1.5, color: 0xc77dff, width: 4 });
      } else if (ev.type === 'shadowring') {
        fx.ring(ev.x, ev.y, { from: 20, to: 150, life: 0.4, color: 0xc77dff, width: 6 });
        fx.burst(ev.x, ev.y, 0xc77dff, 24, 'burst');
      } else if (ev.type === 'turretfire') {
        fx.burst(ev.x + Math.cos(ev.aim) * 14, ev.y - 10 + Math.sin(ev.aim) * 14, 0xf2c14e, 3, 'spark');
      } else if (ev.type === 'mineboom') {
        fx.ring(ev.x, ev.y, { from: 10, to: ev.r + 10, life: 0.35, color: 0xf2a541, width: 8, fill: 0.35 });
        fx.burst(ev.x, ev.y, 0xf2a541, 22, 'flame');
        fx.burst(ev.x, ev.y, 0x5a5066, 10, 'smoke');
        fx.shake(200, 0.01);
      } else if (ev.type === 'breath') {
        for (let i = 0; i < 10; i++) {
          const a = ev.aim + (Math.random() - 0.5) * 1.1;
          const d = 40 + Math.random() * (ev.r - 40);
          fx.burst(ev.x + Math.cos(a) * d, ev.y + Math.sin(a) * d, i % 2 ? 0xf2a541 : 0xe5622b, 5, 'flame');
        }
        fx.shake(250, 0.01);
      } else if (ev.type === 'flapwarn') {
        Hud.banner('Ashmaw spreads its wings!', 1000);
      } else if (ev.type === 'gust') {
        for (let i = 0; i < 3; i++) fx.ring(ev.x, ev.y, { from: 40, to: 260, life: 0.5, color: 0xe9e4d4, width: 5, delay: i * 0.08 });
        fx.burst(ev.x, ev.y, 0xcfc8de, 24, 'smoke');
        fx.shake(200, 0.008);
      } else if (ev.type === 'tail') {
        fx.ring(ev.x, ev.y, { from: 30, to: 120, life: 0.3, color: 0xe5622b, width: 10, arc: { aim: ev.aim, spread: 1.6 } });
        fx.shake(150, 0.007);
      } else if (ev.type === 'meteorwarn') {
        Hud.banner('Meteors! Get out of the red circles!', 1400);
      } else if (ev.type === 'meteor') {
        for (const m of ev.marks || []) {
          fx.ring(m.x, m.y, { from: 10, to: 60, life: 0.35, color: 0xf2a541, width: 8, fill: 0.3 });
          fx.burst(m.x, m.y, 0xf2a541, 18, 'flame');
          fx.burst(m.x, m.y, 0x5a5066, 6, 'smoke');
        }
        fx.shake(300, 0.012);
      } else if (ev.type === 'takeoff') {
        fx.burst(ev.x, ev.y, 0xcfc8de, 30, 'smoke');
        Hud.banner('Ashmaw takes to the sky! Only ranged attacks reach it.', 2400);
      } else if (ev.type === 'landed') {
        fx.ring(ev.x, ev.y, { from: 20, to: 140, life: 0.4, color: 0xe9e4d4, width: 8 });
        fx.burst(ev.x, ev.y, 0x7a6248, 24, 'rubble', 'fx-square');
        fx.shake(300, 0.012);
        Hud.banner('Ashmaw is stunned! Attack now!', 2000);
      } else if (ev.type === 'roostcrumble') {
        Hud.banner('The Roost is crumbling!', 2200);
      } else if (ev.type === 'ringfall') {
        fx.shake(300, 0.01);
      } else if (ev.type === 'outofreach') {
        if (!this.lastReach || this.time.now - this.lastReach > 600) {
          this.lastReach = this.time.now;
          this.floatText(ev.x, ev.y - 70, 'Out of reach!', '#CFC8DE');
        }
      } else if (ev.type === 'crumble') {
        fx.burst(ev.x, ev.y, 0x7a6248, 18, 'rubble', 'fx-square');
        fx.burst(ev.x, ev.y, 0x5a5066, 6, 'smoke');
      }
      if (ev.type === 'split') {
        fx.burst(ev.x, ev.y, 0xa94fc0, 50, 'drip');
        fx.ring(ev.x, ev.y, { from: 20, to: 140, life: 0.5, color: 0xe3a6ee, width: 8 });
        fx.shake(300, 0.012);
      } else if (ev.type === 'levelup') {
        const p = playerAt(ev.targetId);
        if (p) {
          fx.ring(p.x, p.y, { from: 10, to: 70, life: 0.6, color: 0xf2c14e, width: 5 });
          fx.burst(p.x, p.y, 0xf2c14e, 24, 'rise');
        }
      } else if (ev.type === 'revived') {
        const p = playerAt(ev.targetId);
        if (p) {
          fx.ring(p.x, p.y, { from: 10, to: 60, life: 0.5, color: 0x5ec8b8, width: 5 });
          fx.burst(p.x, p.y, 0x5ec8b8, 18, 'rise');
        }
      } else if (ev.type === 'fall') {
        const p = playerAt(ev.targetId);
        if (p) fx.burst(p.x, p.y, 0x5a5066, 10, 'smoke');
      } else if (ev.type === 'roomclear') this.roomCleared(ev, snap);
      else if (ev.type === 'floorresults') Results.show(ev.results);
      else if (ev.type === 'levelup' && ev.targetId === App.me) Hud.banner(`Level up! Level ${ev.level}`);
      else if (ev.type === 'split') Hud.banner('She split in two!');
      else if (ev.type === 'resumed') Hud.banner(`Resumed by ${ev.by}`, 1200);
      else if (ev.type === 'fall') {
        const p = snap.players.find((q) => q.id === ev.targetId);
        if (p) this.floatText(p.x, p.y - 40, 'Fell!', '#FF8A80');
      } else if (ev.type === 'revived') {
        const p = snap.players.find((q) => q.id === ev.targetId);
        if (p) this.floatText(p.x, p.y - 40, 'Revived!', '#5EC8B8');
      }
    }
  }

  // ---------- tile art ----------
  // Every trap is drawn on top of the same dungeon floor so it blends in.
  // `hash` gives each tile its own small variation (stable, not random each frame).
  function hash(tx, ty) {
    let h = (tx * 73856093) ^ (ty * 19349663);
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }

  // Floor and wall colors per floor (Floors 1-4 share the dungeon stone).
  const STONE = { shades: [0x2d3835, 0x2e3936, 0x2d3a36, 0x2f3b37], line: 0x27302d, speck: 0x374541, crack: 0x252e2b, wall: 0x42524d, wallTop: 0x50635d, brick: 0x384743, wallLine: 0x374541 };   // the Sunken Cellar: damp mossy slate (no purple)
  const THEMES = [STONE, STONE, STONE, STONE,
    // Floor 5: the Rot Warrens — mossy mud and earthen walls
    { shades: [0x252c1f, 0x272e20, 0x24291d, 0x29301f], line: 0x1c2216, speck: 0x3e5a2a, crack: 0x1a1f14, wall: 0x3a2e24, wallTop: 0x4a3a2a, brick: 0x30261d, wallLine: 0x2a2018, pillarTop: 0x5a4632, pillarShine: 0x6e5a40 },
    // Floor 6: the Crystal Wastes — pale blue stone, violet walls
    { shades: [0x2c3246, 0x2e3449, 0x2a3043, 0x30364b], line: 0x23283a, speck: 0x4a5878, crack: 0x20253a, wall: 0x3a3c5a, wallTop: 0x5a5c82, brick: 0x323450, wallLine: 0x2c2e48, pillarTop: 0x6a7aa8, pillarShine: 0x9ad7f0 }];
  let THEME = STONE;

  function drawFloor(g, tx, ty) {
    const x = tx * TILE;
    const y = ty * TILE;
    const r = hash(tx, ty);
    g.fillStyle(THEME.shades[Math.floor(r * THEME.shades.length)]).fillRect(x, y, TILE, TILE);
    g.lineStyle(1, THEME.line).strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    if (r < 0.18) g.fillStyle(THEME.speck).fillCircle(x + 10 + r * 120, y + 34 - r * 60, 2).fillCircle(x + 16 + r * 100, y + 38 - r * 50, 1.5);
    else if (r > 0.9) {
      g.lineStyle(1, THEME.crack);
      g.beginPath(); g.moveTo(x + 8, y + 30); g.lineTo(x + 18, y + 26); g.lineTo(x + 24, y + 32); g.strokePath();
    }
  }

  function drawWall(g, x, y, tx, ty) {
    g.fillStyle(THEME.wall).fillRect(x, y, TILE, TILE);
    g.fillStyle(THEME.wallTop).fillRect(x, y, TILE, 6);
    g.lineStyle(1, THEME.wallLine).strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    // bricks
    g.lineStyle(1, THEME.brick);
    g.lineBetween(x, y + 24, x + TILE, y + 24);
    const off = (tx + ty) % 2 ? 16 : 32;
    g.lineBetween(x + off, y + 6, x + off, y + 24);
    g.lineBetween(x + (off + 24) % TILE, y + 24, x + (off + 24) % TILE, y + TILE);
  }

  function drawDoor(g, x, y, open) {
    if (open) {
      g.fillStyle(0x2a2438).fillRect(x, y, TILE, TILE);
      g.fillStyle(0xf2a541, 0.35).fillRect(x, y, TILE, TILE);
    } else {
      g.fillStyle(0x1e1a2a).fillRect(x, y, TILE, TILE);
      g.fillStyle(0x8c84a3);
      for (let i = 0; i < 4; i++) g.fillRect(x + 4 + i * 11, y, 5, TILE);
    }
  }

  // A stone column. It fills its whole tile, the same space it blocks.
  function drawPillar(g, x, y, pillarBelow) {
    if (!pillarBelow) g.fillStyle(0x000000, 0.35).fillRect(x + 2, y + TILE, TILE - 4, 8);
    g.fillStyle(THEME.wall).fillRect(x + 2, y + 12, TILE - 4, TILE - 12);
    g.fillStyle(THEME.pillarTop || 0x5a4f78).fillRect(x + 2, y + 2, TILE - 4, 12);
    g.fillStyle(THEME.pillarShine || 0x6e618f).fillRect(x + 4, y + 3, TILE - 8, 2);
    g.lineStyle(1, THEME.brick).lineBetween(x + 2, y + 30, x + TILE - 2, y + 30);
    g.lineBetween(x + 24, y + 14, x + 24, y + 30);
    g.lineStyle(2, 0x1b1725).strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
  }

  // A hole in the floor, with a visible far wall and rims that match the floor.
  function drawPit(g, tx, ty, at) {
    const x = tx * TILE;
    const y = ty * TILE;
    const open = (dx, dy) => at(tx + dx, ty + dy) !== 'p';
    g.fillStyle(0x07060b).fillRect(x, y, TILE, TILE);
    if (open(0, -1)) {
      g.fillStyle(0x221d30).fillRect(x, y, TILE, 12);
      g.fillStyle(0x151220).fillRect(x, y + 12, TILE, 8);
      g.fillStyle(0x3a3350).fillRect(x, y, TILE, 2);
    }
    g.fillStyle(0x3a3350);
    if (open(-1, 0)) g.fillRect(x, y, 3, TILE);
    if (open(1, 0)) g.fillRect(x + TILE - 3, y, 3, TILE);
    if (open(0, 1)) g.fillRect(x, y + TILE - 3, TILE, 3);
  }

  // Puddles and poison pools: one smooth pool across neighbouring tiles.
  function drawPool(g, tx, ty, at, me, color, shine) {
    const x = tx * TILE;
    const y = ty * TILE;
    const same = (dx, dy) => at(tx + dx, ty + dy) === me;
    const inset = 5;
    const l = same(-1, 0) ? 0 : inset;
    const r = same(1, 0) ? 0 : inset;
    const t = same(0, -1) ? 0 : inset;
    const b = same(0, 1) ? 0 : inset;
    const round = (a, c) => (a && c ? 14 : 0.01);
    g.fillStyle(color).fillRoundedRect(x + l, y + t, TILE - l - r, TILE - t - b, {
      tl: round(!same(-1, 0), !same(0, -1)), tr: round(!same(1, 0), !same(0, -1)),
      bl: round(!same(-1, 0), !same(0, 1)), br: round(!same(1, 0), !same(0, 1))
    });
    const h = hash(tx, ty);
    if (me === 'u') {
      g.lineStyle(2, shine, 0.55);
      g.lineBetween(x + 10 + h * 12, y + 16 + h * 10, x + 22 + h * 12, y + 16 + h * 10);
      g.lineBetween(x + 20 - h * 8, y + 32 - h * 6, x + 28 - h * 8, y + 32 - h * 6);
    } else {
      g.fillStyle(shine, 0.7).fillCircle(x + 12 + h * 20, y + 14 + h * 14, 4).fillCircle(x + 30 - h * 10, y + 32 - h * 8, 3);
      g.fillStyle(shine, 0.4).fillCircle(x + 22, y + 24 + h * 8, 2);
    }
  }

  // Cracked floor: the same floor with cracks, so it's a warning, not a block.
  function drawCracked(g, tx, ty, cracking) {
    const x = tx * TILE;
    const y = ty * TILE;
    const h = hash(tx, ty);
    g.fillStyle(0x6b5640, 0.22).fillRect(x, y, TILE, TILE);
    if (cracking) g.fillStyle(0xf2a541, 0.22).fillRect(x, y, TILE, TILE);
    g.lineStyle(2, cracking ? 0xf2a541 : 0x16121e);
    const cx = x + 18 + h * 12;
    const cy = y + 18 + h * 12;
    g.beginPath();
    g.moveTo(cx, cy); g.lineTo(x + 4, y + 8 + h * 20);
    g.moveTo(cx, cy); g.lineTo(x + 40 - h * 10, y + 4);
    g.moveTo(cx, cy); g.lineTo(x + 30 + h * 10, y + 44);
    g.moveTo(cx + 6, cy + 8); g.lineTo(x + 44, y + 30 - h * 10);
    g.strokePath();
  }

  // A metal trap plate. Holes glow orange just before the spikes come up.
  function drawSpikes(g, x, y, state) {
    g.fillStyle(0x211c2e).fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
    g.lineStyle(2, 0x3a3350).strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
    g.fillStyle(0x4a4063);
    for (const [bx, by] of [[8, 8], [40, 8], [8, 40], [40, 40]]) g.fillCircle(x + bx, y + by, 1.5);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const cx = x + 14 + i * 10;
        const cy = y + 14 + j * 10;
        if (state === 'up') {
          g.fillStyle(0xcfc8de).fillTriangle(cx - 4, cy + 4, cx + 4, cy + 4, cx, cy - 7);
          g.fillStyle(0x8c84a3).fillTriangle(cx - 4, cy + 4, cx, cy + 4, cx, cy - 7);
        } else if (state === 'rattle') {
          g.fillStyle(0xf2a541).fillCircle(cx, cy, 3);
        } else {
          g.fillStyle(0x0d0b12).fillCircle(cx, cy, 2.5);
        }
      }
    }
  }

  // Lava: a dark red pool with slowly moving bright cracks, and a crust where
  // it meets solid ground.
  function drawLava(g, tx, ty, time, isLava) {
    const x = tx * TILE;
    const y = ty * TILE;
    const h = hash(tx, ty);
    g.fillStyle(0x5a1a12).fillRect(x, y, TILE, TILE);
    const k = 0.5 + 0.5 * Math.sin(time / 500 + h * 12);
    g.fillStyle(0xb8381e, 0.7).fillCircle(x + 12 + h * 20, y + 14 + k * 8, 10);
    g.fillStyle(0xe5622b, 0.5 + 0.4 * k).fillCircle(x + 32 - h * 10, y + 32 - k * 6, 7);
    g.fillStyle(0xf2a541, 0.35 + 0.4 * (1 - k)).fillCircle(x + 20 + h * 8, y + 30, 3);
    g.lineStyle(2, 0xe5622b, 0.5 + 0.3 * k);
    g.lineBetween(x + 4, y + 20 + h * 10, x + 22, y + 26 - k * 4);
    g.lineBetween(x + 26, y + 10 + k * 4, x + 44, y + 16 + h * 8);
    g.fillStyle(0x2a1410);
    if (!isLava(tx, ty - 1)) g.fillRect(x, y, TILE, 4);
    if (!isLava(tx, ty + 1)) g.fillRect(x, y + TILE - 4, TILE, 4);
    if (!isLava(tx - 1, ty)) g.fillRect(x, y, 4, TILE);
    if (!isLava(tx + 1, ty)) g.fillRect(x + TILE - 4, y, 4, TILE);
  }

  // A geyser vent: a scorched hole in the floor.
  function drawVent(g, x, y) {
    g.fillStyle(0x1f1812, 0.9).fillCircle(x + 24, y + 24, 17);
    g.lineStyle(3, 0x3a3350).strokeCircle(x + 24, y + 24, 17);
    g.fillStyle(0x3a120c).fillCircle(x + 24, y + 24, 10);
    g.fillStyle(0xb8381e, 0.6).fillCircle(x + 24, y + 24, 4);
  }

  // A flame-jet nozzle set into the wall, its mouth facing into the room.
  function drawNozzle(g, x, y, tx, ty, room) {
    const horiz = tx === 0 || tx === room.w - 1;
    g.fillStyle(0x5e5670).fillRect(horiz ? x + 8 : x + 10, horiz ? y + 10 : y + 8, horiz ? 32 : 28, horiz ? 28 : 32);
    g.fillStyle(0x15121e).fillRect(horiz ? x + 14 : x + 16, horiz ? y + 16 : y + 14, horiz ? 20 : 16, horiz ? 16 : 20);
    g.fillStyle(0x8c84a3);
    for (const [bx, by] of [[12, 12], [36, 12], [12, 36], [36, 36]]) g.fillCircle(x + bx, y + by, 1.5);
  }

  // A stone platform of the Roost: slabs with dark seams.
  function drawPlatform(g, x, y, tx, ty) {
    g.fillStyle(0x3a3046, 0.6).fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
    g.lineStyle(1, 0x1b1725).strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
    g.fillStyle(0x4a4063, 0.6).fillRect(x + 2, y + 2, TILE - 4, 3);
    if (hash(tx, ty) > 0.6) g.lineStyle(1, 0x1b1725).lineBetween(x + 10, y + 20, x + 22, y + 30);
  }

  // ---------- sound for each thing that happens ----------
  const ATTACK_SOUND = { knight: 'swing', archer: 'arrow', mage: 'bolt', warden: 'rock', engineer: 'wrench', cleric: 'bolt' };
  const SKILL_SOUND = { knight: ['bash', 'taunt'], archer: ['arrowRain', 'roll'], mage: ['fireball', 'meteor'], warden: ['boulder', 'quake'], engineer: ['turret', 'mine'], cleric: ['heal', 'heal'] };
  const EVENT_SOUND = {
    split: 'slimeSplit', brood: 'slimeSplit', screech: 'batScreech', bite: 'hit',
    spike: 'spike', fall: 'fall', rockfall: 'crumble', crumble: 'crumble', ringfall: 'crumble',
    erupt: 'geyser', jetfire: 'jet', lavafall: 'lava', bridgemove: 'bridge',
    slam: 'slam', land: 'slam', flop: 'slam', landed: 'slam', sweep: 'sweep', tail: 'sweep',
    breath: 'breath', gust: 'gust', meteor: 'meteor', takeoff: 'roar', roostcrumble: 'roar',
    crownflare: 'roar', rage: 'roar', court: 'shadow', shadowring: 'shadow', teleport: 'shadow', darkness: 'shadow',
    storm: 'puff', puff: 'puff', seed: 'puff', sprout: 'puff', explode: 'fireball', volley: 'arrow',
    rebuild: 'bones', bonesBroken: 'bones', outofreach: 'click', torchlit: 'fireball', shoptimeup: 'timeup',
    turretfire: 'turretShot', mineboom: 'mineBoom',
    roombonus: 'coin', stargold: 'coin', meteorhit: 'fireball',
    roar: 'roar', stomp: 'quake', charge: 'shadow', beam: 'breath', shards: 'arrow',
    spit: 'puff', splat: 'slimeSplit', grab: 'bash', hands: 'crumble', wyrmrage: 'roar', wyrmburrow: 'quake', wyrmerupt: 'slam'
  };
  function playSound(ev) {
    if (!window.Sound) return;
    const me = App.me;
    if (ev.type === 'chat') { Sound.play('pickup', { vol: 0.5 }); return; }
    let name = EVENT_SOUND[ev.type];
    // My own attacks and skills already played the instant I pressed (see localSounds).
    if ((ev.type === 'attack' || ev.type === 'cast') && ev.by === me) return;
    if (ev.type === 'attack') { Sound.play(ATTACK_SOUND[ev.kind], { vol: 0.6 }); return; }
    if (ev.type === 'cast') { Sound.play(ev.skill, { vol: 0.75 }); return; }
    else if (ev.type === 'damage') name = ev.enemyId !== undefined ? (ev.crit ? 'crit' : 'hit') : ev.targetId === me ? 'hurt' : null;
    else if (ev.type === 'kill') {
      const m = DC.data.MONSTERS[ev.enemyType];
      name = m && m.boss ? 'bossKill' : 'kill';
      if (!ev.noReward) Sound.play('coin');
    } else if (ev.type === 'levelup') name = ev.targetId === me ? 'levelup' : null;
    else if (ev.type === 'downed') name = 'downed';
    else if (ev.type === 'pickup') { Sound.play(ev.kind === 'coins' ? 'coin' : 'pickup', { vol: ev.playerId === me ? 1 : 0.5 }); return; }
    else if (ev.type === 'revived') name = 'revive';
    else if (ev.type === 'transition' && ev.kind === 'boss') name = 'roar';
    else if (ev.type === 'turretfire') {
      // several turrets firing together: one shot sound at most every 0.12 s
      const now = performance.now();
      if (now - lastTurretSound < 120) return;
      lastTurretSound = now;
    }
    if (name) Sound.play(name);
  }

  // Play my attack/skill sound the moment I press, if the server will allow it
  // (same cooldowns and mana it uses). The server's echo of it is skipped.
  let lastTurretSound = 0;
  const localNext = { attack: 0, q: 0, space: 0 };
  const lastLeft = { attack: 0, q: 0, space: 0 };
  const lastPlayed = { attack: -1e9, q: -1e9, space: -1e9 };
  function localSounds(input, snap) {
    if (!window.Sound || !snap) return;
    const me = snap.players.find((p) => p.id === App.me);
    if (!me || me.downed || snap.paused || snap.transition) return;
    const hero = DC.data.HEROES[me.heroClass];
    const now = performance.now();
    const act = (key) => { if (scene) scene.startAction('p:' + App.me, key); };
    const tryPlay = (key, skill, name) => {
      const serverLeft = me.cd ? me.cd[key] : 0;
      const prev = lastLeft[key];
      lastLeft[key] = serverLeft;
      if (serverLeft > prev + 0.2) {
        // The server just fired one. If I didn't already play it, play it now,
        // and follow the server's cooldown from here.
        if (now - lastPlayed[key] > 250) { Sound.play(name); lastPlayed[key] = now; act(key); }
        localNext[key] = now + serverLeft * 1000 - 30;
        return;
      }
      if (!input[key] || now < localNext[key]) return;
      if (skill.mana && (me.mana || 0) < skill.mana) return;
      localNext[key] = now + skill.cd * 1000;
      lastPlayed[key] = now;
      Sound.play(name);
      act(key);
    };
    tryPlay('attack', hero.attack, ATTACK_SOUND[me.heroClass]);
    tryPlay('q', hero.q, SKILL_SOUND[me.heroClass][0]);
    tryPlay('space', hero.space, SKILL_SOUND[me.heroClass][1]);
  }

  function drawBar(g, x, y, frac, color, width = 36) {
    g.fillStyle(0x0d0b12).fillRect(x - width / 2, y, width, 5);
    g.fillStyle(color).fillRect(x - width / 2, y, width * Math.max(0, Math.min(1, frac)), 5);
  }

  // Positions of everyone a moment ago, smoothed between two snapshots.
  function interpolated(snap) {
    const out = new Map();
    if (buffer.length < 2 || clockOffset === null) return out;
    const renderAt = performance.now() - clockOffset - INTERP_DELAY;
    let a = null;
    let b = null;
    for (let i = buffer.length - 1; i > 0; i--) {
      if (buffer[i - 1].at <= renderAt) { a = buffer[i - 1]; b = buffer[i]; break; }
    }
    // a late snapshot: hold the newest positions instead of jumping around
    if (!a) { a = buffer[buffer.length - 2]; b = buffer[buffer.length - 1]; }
    if (a.snap.room.key !== snap.room.key || b.snap.room.key !== snap.room.key) return out;
    const t = Math.max(0, Math.min(1, (renderAt - a.at) / Math.max(1, b.at - a.at)));
    const index = (list, prefix) => new Map(list.map((o) => [prefix + o.id, o]));
    const before = new Map([...index(a.snap.players, 'p:'), ...index(a.snap.enemies, 'e:')]);
    for (const [id, o] of [...index(b.snap.players, 'p:'), ...index(b.snap.enemies, 'e:')]) {
      const prev = before.get(id);
      if (prev) out.set(id, { x: prev.x + (o.x - prev.x) * t, y: prev.y + (o.y - prev.y) * t });
    }
    return out;
  }

  // ---------- starting the game view ----------

  function start() {
    if (game) return;
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game-canvas',
      width: W,
      height: H,
      backgroundColor: '#0D0B12',
      pixelArt: true,
      roundPixels: true, // whole pixels: pixel art doesn't shimmer as it moves
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: DungeonScene
    });
  }

  window.GameView = {
    scene: () => scene, // for headless checks
    init() {
      Net.on('game:start', ({ you }) => {
        App.me = you;
        // a new run (Play again): forget everything from the last one
        latest = null;
        buffer.length = 0;
        clockOffset = null;
        pendingEvents.length = 0;
        if (scene) scene.resetView();
        if (window.Results) Results.hide();
        App.show('game');
        start();
      });
      Net.on('game:snapshot', (snap) => {
        // Coming back from the shop into the next floor.
        if (App.screen === 'shop' && snap.phase === 'playing') App.show('game');
        latest = snap;
        // Place each snapshot on the server's own clock (snap.t), not on when it
        // happened to arrive: network hiccups then can't make things speed up and slow down.
        const now = performance.now();
        const offset = now - snap.t * 1000;
        if (clockOffset === null || buffer.length && snap.t < buffer[buffer.length - 1].snap.t) clockOffset = offset;
        // follow the fastest arrivals, drift slowly toward slower ones
        else clockOffset = offset < clockOffset ? offset : clockOffset + (offset - clockOffset) * 0.02;
        buffer.push({ at: snap.t * 1000, snap });
        if (buffer.length > 12) buffer.shift();
        Hud.update(snap, App.me);
      });
      Net.on('game:events', (events) => pendingEvents.push(...events));
    }
  };
})();
