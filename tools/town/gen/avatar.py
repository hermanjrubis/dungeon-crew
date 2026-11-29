"""Eldmere avatar: detailed, normal-proportion pixel characters (about 3.3 heads tall).
32 x 48 grid, feet on row 46. Drawn as layers so the game can stack and recolor them:
cape(back) -> hair back -> body (skin) -> outfit -> face -> hair front -> accessory.
Light comes from the upper left; every limb gets round (cylinder) shading."""
import art

W, H = 32, 48
OPS = {'dark': art.dark, 'light': art.light}
def D(c, k): return OPS['dark'](c, k)
def L(c, k): return OPS['light'](c, k)


# ---------------------------------------------------------------- shapes
def R(x0, y0, x1, y1): return {(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)}
def E(cx, cy, rx, ry): return {(x, y) for y in range(H) for x in range(-4, W + 4) if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1}
def spans(y0, sp): return {(x, y0 + i) for i, (a, b) in enumerate(sp) for x in range(a, b + 1)}
def line(p, q, w=1):
    (x0, y0), (x1, y1) = p, q; n = max(abs(x1 - x0), abs(y1 - y0), 1); s = set()
    for i in range(n + 1):
        x, y = round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n)
        for dx in range(w):
            for dy in range(w): s.add((x + dx, y + dy))
    return s
def poly(pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]; out = set()
    for y in range(int(min(ys)) - 1, int(max(ys)) + 2):
        for x in range(int(min(xs)) - 1, int(max(xs)) + 2):
            px, py, inside = x + .5, y + .5, False
            for i in range(len(pts)):
                (ax, ay), (bx, by) = pts[i], pts[i - 1]
                if (ay > py) != (by > py) and px < (bx - ax) * (py - ay) / (by - ay) + ax: inside = not inside
            if inside: out.add((x, y))
    return out
def mirror(m): return {(31 - x, y) for (x, y) in m}
def shift(m, dx, dy): return {(x + dx, y + dy) for (x, y) in m}
def clip(m): return {(x, y) for (x, y) in m if 0 <= x < W and 0 <= y < H}


def blank(): return [[None] * W for _ in range(H)]


def put(g, x, y, c):
    if 0 <= x < W and 0 <= y < H: g[y][x] = c


def vol(g, mask, base, edge=True, k=1.0, top=True):
    """Round shading: lit left third, shaded right side, darker bottom edge."""
    rows = {}
    for (x, y) in mask: rows.setdefault(y, []).append(x)
    ys = sorted(rows)
    for y in ys:
        xs = sorted(rows[y]); a, b = xs[0], xs[-1]; w = b - a + 1
        for x in xs:
            t = (x - a + .5) / w
            c = base
            if w >= 3 and t < .3: c = L(base, .16 * k)
            if t > .72: c = D(base, .16 * k)
            if w >= 4 and t > .88: c = D(base, .3 * k)
            if w == 2 and x == b: c = D(base, .16 * k)
            if top and (x, y - 1) not in mask and c == base: c = L(base, .1 * k)
            if edge and (x, y + 1) not in mask: c = D(base, .3 * k)
            put(g, x, y, c)


def seam(g, mask, other, base, k=.34):
    """Darken the pixels of `mask` that touch `other`: gives limbs a clean edge over the body."""
    for (x, y) in mask:
        if any((x + dx, y + dy) in other and (x + dx, y + dy) not in mask for dx, dy in ((1, 0), (-1, 0), (0, 1))): put(g, x, y, D(base, k))


# ---------------------------------------------------------------- rig
HEAD_HW = [3, 4.5, 5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5, 5, 4.5, 3.5, 2.5]
def head_front():
    m = set()
    for i, hw in enumerate(HEAD_HW):
        for x in range(W):
            if 16 - hw <= x + .5 <= 16 + hw: m.add((x, 4 + i))
    return m
HEAD_SIDE = spans(4, [(13, 18), (12, 19), (11, 20), (11, 20), (11, 21), (11, 21), (11, 21), (11, 22), (11, 21), (12, 21), (12, 21), (13, 20), (14, 19)])


def rig(gender, facing, f):
    """Named body-part masks for one pose. f: 0 idle, 1 step A, 2 step B, 3 attack."""
    g = gender == 'girl'; P = {}
    if facing in ('down', 'up'):
        P['head'] = head_front(); P['ears'] = {(9, 10), (9, 11), (22, 10), (22, 11)}
        P['neck'] = R(14, 17, 17, 18)
        if g:
            P['chest'] = R(11, 18, 20, 23) - {(11, 18), (20, 18)}; P['belly'] = R(12, 24, 19, 26); P['pelvis'] = R(11, 27, 20, 29)
            ax = (9, 10); bx = (21, 22); legy = 30
        else:
            P['chest'] = R(10, 18, 21, 23) - {(10, 18), (21, 18)}; P['belly'] = R(11, 24, 20, 28); P['pelvis'] = R(12, 29, 19, 31)
            ax = (8, 9); bx = (22, 23); legy = 32
        lift = {1: (-1, 0), 2: (0, -1)}.get(f, (0, 0))       # (left, right) foot lift
        armd = {1: (-1, 1), 2: (1, -1)}.get(f, (0, 0))       # forearm swing
        for side, (x0, x1), dl, ad in (('L', ax, lift[0], armd[0]), ('R', bx, lift[1], armd[1])):
            P['upper' + side] = R(x0, 19, x1, 24)
            P['fore' + side] = R(x0, 25, x1, 28 + ad)
            P['hand' + side] = R(x0, 29 + ad, x1, 30 + ad)
        lx = (12, 14); rx = (17, 19)
        if f == 3: lx = (11, 13); rx = (18, 20)
        for side, (x0, x1), dl in (('L', lx, lift[0]), ('R', rx, lift[1])):
            P['thigh' + side] = R(x0, legy, x1, 36)
            P['shin' + side] = R(x0, 37, x1, 41 + dl)
            P['foot' + side] = R(x0 - 1, 42 + dl, x1 + (1 if side == 'R' else 0), 46 + dl) - {(x0 - 1, 42 + dl)} if side == 'L' else R(x0, 42 + dl, x1 + 1, 46 + dl) - {(x1 + 1, 42 + dl)}
        P['crotch'] = R(15, legy, 16, legy + 1) if g else R(15, legy, 16, legy + 2)
        wk = 'R' if facing == 'down' else 'L'
        if f == 3:      # weapon arm thrust out sideways at shoulder height
            sx = 1 if wk == 'R' else -1; base = bx if wk == 'R' else ax
            edge = base[1] if wk == 'R' else base[0]
            P['upper' + wk] = {(edge + sx * i, y) for i in range(0, 4) for y in (19, 20)} | R(base[0], 19, base[1], 21)
            P['fore' + wk] = {(edge + sx * i, y) for i in range(4, 6) for y in (19, 20)}
            P['hand' + wk] = {(edge + sx * i, y) for i in range(6, 8) for y in (19, 21)} | {(edge + sx * i, 20) for i in range(6, 8)}
        hw = P['hand' + wk]; hx = sum(p[0] for p in hw) / len(hw) + .5; hy = sum(p[1] for p in hw) / len(hw) + .5
        P['_hand'] = (hx, hy); P['_arms'] = ['L', 'R']; P['_legs'] = ['L', 'R']
        return P
    # side view, facing right. "N" is the near limb (toward the viewer), "F" the far one.
    P['head'] = set(HEAD_SIDE); P['ears'] = {(15, 10), (15, 11), (16, 11)}
    P['neck'] = R(14, 17, 17, 18)
    if g:
        P['chest'] = R(13, 18, 19, 23) | {(20, 21), (20, 22)}; P['belly'] = R(14, 24, 18, 26); P['pelvis'] = R(13, 27, 19, 29); legy = 30
    else:
        P['chest'] = R(13, 18, 20, 23) - {(20, 18)}; P['belly'] = R(13, 24, 19, 28); P['pelvis'] = R(13, 29, 19, 31); legy = 32
    # arms
    if f == 3:
        P['upperN'] = R(16, 19, 19, 21); P['foreN'] = R(20, 19, 22, 20); P['handN'] = R(23, 19, 24, 21)
        P['upperF'] = R(13, 19, 14, 24); P['foreF'] = R(12, 25, 13, 27); P['handF'] = R(12, 28, 13, 29)
    else:
        arm = {0: ((16, 19, 17, 24), (16, 25, 17, 28), (16, 29, 17, 30)),
               1: ((16, 19, 17, 23), (18, 24, 19, 27), (19, 27, 20, 28)),
               2: ((15, 19, 16, 23), (13, 24, 14, 27), (12, 27, 13, 28))}
        a = arm[f]; b = arm[{0: 0, 1: 2, 2: 1}[f]]
        P['upperN'], P['foreN'], P['handN'] = R(*a[0]), R(*a[1]), R(*a[2])
        P['upperF'], P['foreF'], P['handF'] = shift(R(*b[0]), -2, 0), shift(R(*b[1]), -2, 0), shift(R(*b[2]), -2, 0)
    # legs
    stand = (((15, legy, 17, 36), (15, 37, 17, 41), (15, 42, 19, 46)), ((14, legy, 16, 36), (14, 37, 16, 41), (13, 42, 17, 46)))
    fwd = ((16, legy, 18, 35), (18, 36, 20, 41), (18, 42, 22, 46))
    back = ((13, legy, 15, 35), (11, 36, 13, 41), (9, 42, 13, 45))
    legs = {0: stand, 1: (fwd, back), 2: (back, fwd), 3: (fwd, back)}[f]
    for side, spec in (('N', legs[0]), ('F', legs[1])):
        P['thigh' + side], P['shin' + side], P['foot' + side] = R(*spec[0]), R(*spec[1]), R(*spec[2]) - {(spec[2][0], spec[2][1])}
    P['crotch'] = set()
    hw = P['handN']; P['_hand'] = (sum(p[0] for p in hw) / len(hw) + .5, sum(p[1] for p in hw) / len(hw) + .5)
    P['_arms'] = ['F', 'N']; P['_legs'] = ['F', 'N']
    return P


def arm(P, s): return P['upper' + s] | P['fore' + s]
def leg(P, s): return P['thigh' + s] | P['shin' + s]
def torso(P): return P['chest'] | P['belly'] | P['pelvis']


# ---------------------------------------------------------------- body (skin) layer
def body_layer(gender, facing, f, skin):
    P = rig(gender, facing, f); g = blank()
    sk = skin
    for s in P['_legs']:
        vol(g, leg(P, s), sk if not (facing == 'side' and s == 'F') else D(sk, .15))
        vol(g, P['foot' + s], sk)
    vol(g, torso(P) | P['crotch'], sk)
    vol(g, P['neck'], D(sk, .12), edge=False)
    for s in P['_arms']:
        base = D(sk, .15) if (facing == 'side' and s == 'F') else sk
        vol(g, arm(P, s), base); vol(g, P['hand' + s], base)
        seam(g, arm(P, s) | P['hand' + s], torso(P), base, .25)
    head = P['head']
    for (x, y) in P['ears']: put(g, x, y, D(sk, .1))
    # head: soft round shading, darker under the jaw
    rows = {}
    for (x, y) in head: rows.setdefault(y, []).append(x)
    for y, xs in rows.items():
        a, b = min(xs), max(xs); w = b - a + 1
        for x in xs:
            t = (x - a + .5) / w; c = sk
            if facing != 'side':
                if t < .18: c = L(sk, .08)
                if t > .82: c = D(sk, .12)
            else:
                if x <= 12: c = D(sk, .1)
            if (x, y + 1) not in head: c = D(sk, .2)
            put(g, x, y, c)
    if facing == 'side':
        for (x, y) in P['ears']: put(g, x, y, D(sk, .16))
        put(g, 15, 10, D(sk, .26))
    return g, P


# ---------------------------------------------------------------- face layer (eyes, brows, mouth)
EYES = ['bright', 'calm', 'sharp', 'gentle', 'fierce']


def face_layer(gender, style, facing, skin, iris):
    """Bigger, shinier eyes (3x4), determined brows for boys, a smirk or a smile."""
    g = blank()
    if facing == 'up': return g
    K = '#1E1626'; Wt = '#FFFFFF'; Id = D(iris, .5); Il = L(iris, .45)
    girl = gender == 'girl'
    pats = {   # left eye on screen, 3 wide x 4 tall, rows y9..12; the shine stays on the left in both eyes
        'bright': ['KKK', 'WDD', 'IDI', '.lI'],
        'calm':   ['...', 'KKK', 'WDI', '.lI'],
        'sharp':  ['.KK', 'KWD', '.DI', '..l'],
        'gentle': ['.KK', 'KWD', 'IDI', '.l.'],
        'fierce': ['K..', 'KKK', 'WDI', '.Dl'],
    }
    pal = {'K': K, 'W': Wt, 'D': Id, 'I': iris, 'l': Il}
    p = pats[style]
    bro = D(skin, .62) if not girl else D(skin, .42)
    if facing == 'down':
        for ex, mir in ((12, False), (17, True)):
            for j, row in enumerate(p):
                r = row[::-1] if mir else row
                if mir: r = r.replace('W', 'D')
                for i, ch in enumerate(r):
                    if ch != '.': put(g, ex + i, 9 + j, pal[ch])
                if mir:
                    for i, ch in enumerate(row):
                        if ch == 'W': put(g, ex + i, 9 + j, Wt)
            ox = ex - 1 if not mir else ex + 3          # outer corner
            put(g, ox, 9 + (style == 'calm'), K)
            if girl: put(g, ox, 8 + (style == 'calm'), K)
        # brows: boys get a determined dip at the inner end
        det = not girl and style not in ('gentle', 'calm')
        for x in (12, 13, 14): put(g, x, 7 + (det and x == 14), bro)
        for x in (17, 18, 19): put(g, x, 7 + (det and x == 17), bro)
        blush = art.mix(skin, '#FF6A80', .32 if girl else .18)
        for x in (11, 12, 19, 20): put(g, x, 13, blush)
        if girl:
            put(g, 15, 14, '#C8606E'); put(g, 16, 14, '#C8606E'); put(g, 15, 15, art.mix(skin, '#C8606E', .3))
        else:
            m = D(skin, .45); put(g, 15, 14, m); put(g, 16, 14, m); put(g, 17, 13, m)    # smirk
        put(g, 16, 12, D(skin, .12))    # tiny nose shadow
    else:
        for j, row in enumerate(p):
            for i, ch in enumerate(row[1:]):
                if ch != '.': put(g, 19 + i, 9 + j, pal[ch])
        put(g, 18, 9 + (style == 'calm'), K)
        if girl: put(g, 18, 8, K)
        det = not girl and style not in ('gentle', 'calm')
        put(g, 19, 7, bro); put(g, 20, 7 + det, bro); put(g, 18, 7, bro)
        put(g, 22, 11, skin); put(g, 21, 12, D(skin, .2))
        put(g, 18, 13, art.mix(skin, '#FF6A80', .32 if girl else .18))
        put(g, 20, 14, D(skin, .45) if not girl else '#C8606E')
        if not girl: put(g, 21, 13, D(skin, .45))
    return g


def beard_layer(facing, hc):
    g = blank()
    if facing == 'down':
        m = (poly([(10, 11), (22, 11), (21, 16), (18, 19), (14, 19), (11, 16)]) - R(14, 13, 17, 14)) | R(13, 12, 18, 12)
        hair_shade(g, m, hc, 'down', ring_y=-9)
        put(g, 15, 14, D(hc, .5)); put(g, 16, 14, D(hc, .5))
    elif facing == 'side':
        m = poly([(14, 11), (22, 11.5), (21.5, 16), (19, 19), (15, 18)]) - {(20, 14), (21, 14)}
        hair_shade(g, m, hc, 'side', ring_y=-9)
    return g


# ---------------------------------------------------------------- hair
BOY_HAIR = ['short', 'spiky', 'messy', 'sidepart', 'swept', 'wolf', 'lowtail', 'buzz']
GIRL_HAIR = ['long', 'bob', 'ponytail', 'twintails', 'bun', 'braid', 'pixie', 'wavy']
HAIR_SPEC = {   # fringe, length, extra
    'short': ('parted', 'ear', None), 'spiky': ('spiky', 'ear', 'spikes'), 'messy': ('messy', 'neck', None), 'sidepart': ('side', 'ear', None),
    'swept': ('none', 'ear', 'slick'), 'wolf': ('messy', 'nape', None), 'lowtail': ('parted', 'ear', 'lowtail'), 'buzz': ('buzz', 'none', None),
    'long': ('parted', 'waist', None), 'bob': ('straight', 'chin', None), 'ponytail': ('side', 'ear', 'ponytail'), 'twintails': ('straight', 'ear', 'twintails'),
    'bun': ('parted', 'ear', 'bun'), 'braid': ('side', 'ear', 'braid'), 'pixie': ('side', 'neck', None), 'wavy': ('straight', 'back', 'wave'),
}
LEN_Y = {'none': 9, 'ear': 12, 'neck': 15, 'nape': 19, 'chin': 16, 'shoulder': 19, 'back': 28, 'waist': 34}


def hair_masks(style, facing):
    fringe, length, extra = HAIR_SPEC[style]
    back, front = set(), set()
    ly = LEN_Y[length]
    if facing == 'down':
        cap = {(x, y) for (x, y) in E(16, 9.4, 6.7, 6.6) if y <= 7}
        if fringe == 'buzz': cap = {(x, y) for (x, y) in E(16, 9.6, 6.2, 6.2) if y <= 6}
        front |= cap
        if fringe != 'buzz':
            front |= R(10, 7, 10, 11) | R(21, 7, 21, 11)                      # temples
        if fringe == 'parted':
            front |= poly([(10, 6), (15.6, 6), (14, 7.6), (12.2, 9), (10.2, 11)]) | poly([(16.4, 6), (22, 6), (21.8, 11), (19.8, 9), (18, 7.6)])
        elif fringe == 'straight':
            front |= R(10, 6, 21, 7) | {(x, 8) for x in range(10, 22) if x % 3 != 1 and x not in (13, 18)} | R(10, 8, 10, 11) | R(21, 8, 21, 11)
        elif fringe == 'side':
            front |= poly([(10, 6), (22, 6), (21, 7.6), (17, 8.4), (13.6, 9), (11.4, 11), (10, 12)])
        elif fringe == 'spiky':
            for cx, ln in ((10.6, 4.4), (13, 1.6), (15.5, 3.6), (18.5, 1.6), (21.2, 4.4)):
                front |= poly([(cx - 1.6, 6.5), (cx + 1.6, 6.5), (cx + .2, 7 + ln)])
            front |= R(10, 6, 21, 7)
        elif fringe == 'messy':
            front |= R(10, 6, 21, 7) | poly([(10, 7.5), (13, 7.5), (10.4, 10.8)]) | poly([(13, 7.5), (16.5, 7.5), (15.4, 9.6)]) | poly([(15.5, 7.5), (19, 7.5), (16.6, 8.6)]) | poly([(18.5, 7.5), (22, 7.5), (21.6, 10.8)])
        elif fringe == 'none':
            front |= {(x, 6) for x in range(11, 21)}
        if length in ('ear', 'neck', 'nape', 'chin'):
            front |= R(9, 8, 10, ly) | R(21, 8, 22, ly)
            if length in ('neck', 'nape', 'chin'): back |= R(9, 9, 22, ly)
        elif length in ('back', 'waist', 'shoulder'):
            front |= R(9, 8, 10, 18) | R(21, 8, 22, 18)
            back |= poly([(9, 8), (23, 8), (24, ly), (8, ly)])
            for x in range(8, 24):
                if (x * 7) % 5 < 2: back.add((x, ly + 1))
        if extra == 'spikes':
            for sx, top in ((10, 2), (13, 0), (16, -1), (19, 0), (22, 2)):
                front |= poly([(sx - 2, 6), (sx + 2, 6), (sx + .5, top)])
        if extra == 'ponytail':
            back |= E(17.5, 4, 3, 2.4) | poly([(19, 3), (21.5, 3.5), (24, 10), (24.5, 17), (22.5, 21), (22, 14), (20, 6)])
        if extra == 'twintails':
            for side in (-1, 1):
                cx = 16 + side * 8.2
                back |= E(cx, 12, 2.3, 5) | E(cx + side * .6, 18.5, 2.1, 5) | E(cx + side * .2, 23.5, 1.5, 3)
            front |= {(9, 7), (22, 7), (9, 8), (22, 8)}
        if extra == 'bun':
            front |= E(16, 2.2, 3.2, 2.7)
        if extra == 'braid':
            for i, y in enumerate(range(11, 29, 3)):
                front |= E(21.5 + (i % 2) * .3, y + 1.5, 1.8, 1.9)
        if extra == 'wave':
            back |= {(8, y) for y in range(16, ly, 4)} | {(23, y) for y in range(18, ly, 4)}
    elif facing == 'up':
        front |= E(16, 9.6, 6.7, 6.8)
        if fringe == 'buzz': front = E(16, 9.8, 6.3, 6.5)
        lowy = 15 if length in ('none', 'ear') else ly
        front |= poly([(9.2, 9), (22.8, 9), (22, lowy), (10, lowy)]) if length not in ('none',) else set()
        if length in ('back', 'waist'):
            front |= poly([(9, 8), (23, 8), (24, ly), (8, ly)])
            for x in range(8, 24):
                if (x * 7) % 5 < 2: front.add((x, ly + 1))
        if extra == 'spikes':
            for sx, top in ((10, 2), (13, 0), (16, -1), (19, 0), (22, 2)): front |= poly([(sx - 2, 6), (sx + 2, 6), (sx + .5, top)])
        if extra == 'ponytail': front |= E(16, 3.5, 2.6, 2.2) | poly([(14.6, 5), (17.4, 5), (18.4, 14), (17.6, 22), (16, 25), (14.4, 22), (13.6, 14)])
        if extra == 'lowtail': front |= poly([(15, 14), (17, 14), (17.5, 24), (16, 26), (14.5, 24)])
        if extra == 'twintails':
            for side in (-1, 1):
                cx = 16 + side * 8.2; front |= E(cx, 13, 2.6, 6) | E(cx + side * .6, 20, 2.3, 5.5) | E(cx + side * .2, 25, 1.6, 3.4)
        if extra == 'bun': front |= E(16, 3.5, 3.4, 3)
        if extra == 'braid': front |= {(x, y) for y in range(14, 29) for x in (15, 16, 17) if (x + y) % 3 != 0 or x == 16}
        if extra == 'wave': front |= {(8, y) for y in range(16, ly, 4)} | {(23, y) for y in range(18, ly, 4)}
    else:   # side, facing right
        cap = {(x, y) for (x, y) in E(15.6, 9.4, 6.6, 6.6) if y <= 7 or x <= 14}
        cap = {(x, y) for (x, y) in cap if y <= 13 or x <= 12}
        if fringe == 'buzz': cap = {(x, y) for (x, y) in E(15.6, 9.6, 6.1, 6.2) if (y <= 6 or x <= 13) and y <= 12}
        front |= cap
        if fringe != 'buzz': front |= R(16, 7, 17, 10) - {(17, 10)}                          # sideburn in front of the ear
        if fringe in ('parted', 'straight', 'side', 'messy'):
            front |= poly([(17, 5.5), (22.2, 6.5), (21.8, 9 if fringe != 'side' else 10), (19, 8)])
        if fringe == 'spiky': front |= poly([(17, 5), (23.5, 6.5), (20, 8)]) | poly([(19, 7), (22.5, 9.5), (19, 9)])
        if fringe == 'none': front |= {(x, 6) for x in range(16, 21)}
        if length in ('neck', 'nape', 'chin'): front |= poly([(10, 9), (14.5, 9), (14.5, ly), (11, ly)])
        if length in ('back', 'waist'): back |= poly([(9.5, 8), (15, 8), (15.5, ly), (10, ly + 1)])
        if length == 'ear': front |= R(11, 12, 13, 13)
        if extra == 'spikes':
            for sx, sy in ((13, 0), (16, -1), (19, 1)): front |= poly([(sx - 2.5, 6), (sx + 2, 5), (sx - 2, sy)])
            front |= poly([(10, 6), (13, 8), (8, 4)])
        if extra == 'ponytail': back |= E(13, 3, 2.6, 2.3) | poly([(10.5, 3), (13, 3), (11, 14), (9, 20), (8, 18)])
        if extra == 'lowtail': back |= poly([(11, 13), (13.5, 13), (12, 24), (10, 26), (10, 20)])
        if extra == 'twintails': back |= E(12, 12, 2.4, 5.4) | E(11.3, 19, 2.2, 5) | E(11, 24, 1.6, 3)
        if extra == 'bun': front |= E(12.5, 4, 3.2, 2.8)
        if extra == 'braid': back |= {(x, y) for y in range(13, 28) for x in (11, 12, 13) if (x + y) % 3 != 0 or x == 12}
        if extra == 'wave': back |= {(9, y) for y in range(15, ly, 4)}
    return clip(back), clip(front)


def hair_shade(g, mask, base, facing, ring_y=6, behind=False):
    rows = {}
    for (x, y) in mask: rows.setdefault(y, []).append(x)
    clump_y = 7 if facing != 'up' else 10
    for y, xs in rows.items():
        a, b = min(xs), max(xs); w = b - a + 1
        for x in xs:
            t = (x - a + .5) / w; c = D(base, .14) if behind else base
            if y >= clump_y and w > 2:        # locks of hair: each 4-pixel clump is lit on the left, shaded on the right
                k = (x + (y // 6)) % 4
                c = L(c, .1) if k == 0 else D(c, .2) if k == 3 else c
            if t > .8 and w > 3: c = D(base, .26 if not behind else .36)
            if t < .16 and w > 4: c = L(base, .08)
            if (x, y + 1) not in mask: c = D(base, .36)
            elif (x, y - 1) not in mask and not behind: c = L(base, .16)
            put(g, x, y, c)
    if not behind:   # the shiny ring across the crown
        for (x, y) in mask:
            if y == ring_y and 11 <= x <= 16 and (x, y + 1) in mask: put(g, x, y, L(base, .4))
            if y == ring_y and 17 <= x <= 19 and (x, y + 1) in mask: put(g, x, y, L(base, .22))
            if y == ring_y + 1 and 12 <= x <= 14 and (x, y + 1) in mask: put(g, x, y, L(base, .2))


def hair_layers(style, facing, hc):
    back, front = hair_masks(style, facing)
    gb, gf = blank(), blank()
    if back: hair_shade(gb, back, hc, facing, behind=True)
    ring = 4 if facing != 'up' else 6
    hair_shade(gf, front, hc, facing, ring_y=ring)
    tie = D(hc, .55)
    for (x, y) in ({'down': {'ponytail': [(19, 4), (20, 4), (20, 5)], 'twintails': [(8, 8), (9, 9), (23, 8), (22, 9)]}, 'up': {'ponytail': [(15, 5), (16, 5), (17, 5)], 'lowtail': [(15, 14), (16, 14), (17, 14)], 'twintails': [(8, 8), (23, 8)]},
                    'side': {'ponytail': [(11, 4), (12, 4)], 'lowtail': [(12, 13), (13, 13)], 'twintails': [(12, 7), (13, 7)]}}[facing].get(HAIR_SPEC[style][2], [])):
        put(gf if (x, y) in front else gb, x, y, '#C8402A' if HAIR_SPEC[style][2] != 'lowtail' else tie)
    if facing == 'down':   # shadow the fringe throws on the forehead and cheeks
        for (x, y) in head_front():
            if (x, y) not in front and (x, y - 1) in front: put(gf, x, y, D(SKIN_KEY, .14))
    if facing == 'side':
        for (x, y) in HEAD_SIDE:
            if (x, y) not in front and (x, y - 1) in front and x >= 15: put(gf, x, y, D(SKIN_KEY, .14))
    return gb, gf


SKIN_KEY = '#E01020'   # replaced by the real skin when previewing


# ---------------------------------------------------------------- outfits
BOY_FITS = ['tunic', 'armor', 'robe', 'coat', 'hoodie', 'ranger', 'vest', 'noble', 'ninja', 'jacket', 'overalls', 'kimono']
GIRL_FITS = ['dress', 'armor', 'robe', 'coat', 'hoodie', 'ranger', 'tunic', 'battle', 'sailor', 'kimono', 'overalls', 'ninja']


def outfit_layer(gender, fit, facing, f, C):
    """C: role -> color (main, trim, pants, boots, skin)."""
    P = rig(gender, facing, f); g = blank()
    main, trim, pants, boots, skin = C['main'], C['trim'], C['pants'], C['boots'], C['skin']
    girl = gender == 'girl'; side = facing == 'side'
    arms, legs = P['_arms'], P['_legs']
    T = torso(P)
    far = lambda s, c: D(c, .16) if side and s == 'F' else c
    sleeves = {'tunic': 'long', 'armor': 'long', 'robe': 'wide', 'coat': 'long', 'hoodie': 'long', 'ranger': 'short', 'vest': 'long', 'noble': 'long', 'dress': 'puff', 'battle': 'short', 'ninja': 'long', 'jacket': 'long', 'overalls': 'short', 'kimono': 'wide', 'sailor': 'long'}[fit]
    bottom = {'tunic': 'pants', 'armor': 'pants', 'robe': 'robe', 'coat': 'pants', 'hoodie': 'pants', 'ranger': 'pants', 'vest': 'pants', 'noble': 'pants', 'dress': 'dress', 'battle': 'skirt', 'ninja': 'pants', 'jacket': 'pants', 'overalls': 'pants', 'kimono': 'robe' if girl else 'pants', 'sailor': 'skirt'}[fit]
    if girl and fit == 'tunic': bottom = 'shorts'
    if girl and fit == 'hoodie': bottom = 'skirt'
    tall = fit in ('ranger', 'coat', 'battle', 'armor', 'ninja') or (girl and fit == 'tunic')
    sleeve_c = {'vest': trim, 'overalls': trim}.get(fit, main)
    legc = main if fit == 'overalls' else pants
    # ---- legs and boots first (they sit behind the torso)
    for s in legs:
        lg = leg(P, s) | (P['crotch'] if s == legs[-1] else set())
        if bottom in ('pants', 'robe', 'dress', 'skirt'):
            vol(g, lg, far(s, legc))
        elif bottom == 'shorts':
            th = P['thigh' + s]; ty = min(y for _, y in th)
            vol(g, {(x, y) for (x, y) in th if y <= ty + 2} | (P['crotch'] if s == legs[-1] else set()), far(s, pants))
        if fit == 'armor':
            kn = {(x, y) for (x, y) in P['shin' + s] if y in (37, 38)}
            vol(g, kn, far(s, L(main, .1)))
        bt = P['foot' + s] | ({(x, y) for (x, y) in P['shin' + s] if y >= (37 if tall else 40)})
        vol(g, bt, far(s, boots))
        top = min(y for _, y in bt)
        for (x, y) in bt:
            if y == top and tall: put(g, x, y, far(s, L(boots, .22)))
            if (x, y + 1) not in bt: put(g, x, y, D(boots, .45))
        if fit == 'armor':
            for (x, y) in P['foot' + s]:
                if y == min(yy for _, yy in P['foot' + s]): put(g, x, y, L(main, .15))
    # ---- far arm (side view) behind the body
    def draw_arm(s):
        a = arm(P, s); base = far(s, sleeve_c)
        if sleeves in ('long', 'wide'):
            vol(g, a, base)
            if sleeves == 'wide':
                cuff = {(x, y) for (x, y) in P['fore' + s] if (x, y + 1) not in P['fore' + s] or (x, y + 2) not in P['fore' + s]}
                wide = cuff | {(x + d, y) for (x, y) in cuff for d in (-1, 1) if (x + d, y) not in T}
                vol(g, wide, base);
                for (x, y) in wide:
                    if (x, y + 1) not in wide: put(g, x, y, far(s, trim))
            else:
                cuff = {(x, y) for (x, y) in P['fore' + s] if (x, y + 1) not in P['fore' + s]}
                for (x, y) in cuff: put(g, x, y, far(s, D(trim, .05)))
        elif sleeves == 'short':
            vol(g, P['upper' + s] - {(x, y) for (x, y) in P['upper' + s] if y > min(yy for _, yy in P['upper' + s]) + 3}, base)
        elif sleeves == 'puff':
            u = P['upper' + s]; y0 = min(y for _, y in u)
            pf = {(x, y) for (x, y) in u if y <= y0 + 2} | {(x + d, y0 + 1) for (x, y) in u for d in (-1, 1) if y == y0 + 1}
            vol(g, pf - T, base)
        if fit == 'armor':   # pauldron
            u = P['upper' + s]; y0 = min(y for _, y in u)
            pd = {(x + d, y) for (x, y) in u if y <= y0 + 2 for d in (-1, 0, 1)} - (T if not side else set())
            if side and s == 'F': pd = set()
            vol(g, pd, far(s, trim), k=1.3)
        if fit == 'noble':
            u = P['upper' + s]; y0 = min(y for _, y in u)
            for (x, y) in u:
                if y == y0: put(g, x, y, far(s, trim))
        seam(g, a, T, base, .3)
    if side: draw_arm('F')
    # ---- torso
    if bottom == 'robe':
        skirt = poly([(12.5 if not side else 13, 24), (19.5 if not side else 19.5, 24), (22 if not side else 21, 44), (10 if not side else 11, 44)])
        vol(g, skirt, main);
        for (x, y) in skirt:
            if (x, y + 1) not in skirt or (x, y + 2) not in skirt: put(g, x, y, trim)
            elif not side and x in (15, 16) and y > 29: put(g, x, y, D(main, .2))
    if bottom == 'dress':
        skirt = poly([(12, 25), (20, 25), (23.5, 37), (8.5, 37)]) if not side else poly([(13, 25), (19, 25), (22, 37), (10, 37)])
        vol(g, skirt, main)
        for (x, y) in skirt:
            if (x, y + 1) not in skirt: put(g, x, y, trim)
            elif (x + y) % 4 == 0 and y > 29: put(g, x, y, D(main, .22))
    if bottom == 'skirt':
        skirt = poly([(11.5, 27), (20.5, 27), (22.5, 34), (9.5, 34)]) if not side else poly([(12.5, 27), (19.5, 27), (21, 34), (11, 34)])
        vol(g, skirt, pants if fit in ('hoodie', 'sailor') else main)
        for (x, y) in skirt:
            if (x, y + 1) not in skirt: put(g, x, y, D(pants if fit in ('hoodie', 'sailor') else main, .3))
            elif fit == 'sailor' and x % 2 == 0: put(g, x, y, D(pants, .2))
            elif fit == 'battle' and (x % 3 == 0): put(g, x, y, D(main, .25))
    top_mask = T if bottom not in ('pants', 'shorts') else T - P['pelvis'] | {(x, y) for (x, y) in P['pelvis'] if y == min(yy for _, yy in P['pelvis'])}
    if fit in ('tunic', 'ranger', 'hoodie', 'vest', 'noble', 'armor', 'ninja', 'jacket', 'overalls') and bottom in ('pants', 'shorts'):
        top_mask = T - {(x, y) for (x, y) in P['pelvis'] if y > min(yy for _, yy in P['pelvis']) + (1 if fit in ('tunic', 'ranger') else 0)}
        if fit in ('tunic', 'ranger') and not side: top_mask |= {(x + d, y) for (x, y) in P['pelvis'] for d in (-1, 1) if y <= min(yy for _, yy in P['pelvis']) + 1 and (x + d, y) not in T}
    if fit == 'coat':
        coat = T | (poly([(11, 26), (21, 26), (22, 39), (10, 39)]) if not side else poly([(12.5, 26), (19.5, 26), (21, 39), (11.5, 39)]))
        vol(g, coat, main)
        for (x, y) in coat:
            if (x, y + 1) not in coat: put(g, x, y, D(main, .36))
        if not side:   # open front: shirt and lapels
            for y in range(18, 40):
                for x in (15, 16):
                    if (x, y) in coat: put(g, x, y, trim if y < 28 else D(pants, .1))
                for x in (14, 17):
                    if (x, y) in coat and y < 26: put(g, x, y, D(main, .3))
            if facing == 'up':
                for y in range(18, 40):
                    for x in (15, 16): put(g, x, y, D(main, .2) if y > 27 else main)
        else:
            for y in range(18, 26): put(g, 20 if y < 24 else 19, y, trim)
    elif bottom not in ('robe',) or True:
        vol(g, top_mask, trim if fit in ('vest', 'overalls', 'jacket') else main)
    # ---- torso details
    xs = [x for x, _ in T]; cx0, cx1 = min(xs), max(xs)
    belt_y = {False: 28, True: 26}[girl] if bottom in ('pants', 'shorts', 'skirt') else (25 if girl else 26)
    if fit == 'vest':
        vest = {(x, y) for (x, y) in T if y <= 28 and (side or not (15 <= x <= 16) or y > 27)}
        vol(g, vest, main)
        if not side and facing == 'down':
            for y in range(19, 28): put(g, 14, y, L(main, .18)); put(g, 17, y, D(main, .25))
    if fit == 'armor':
        plate = {(x, y) for (x, y) in T if y <= belt_y - 1}
        vol(g, plate, main, k=1.4)
        if facing == 'down':
            for x in range(cx0 + 2, cx1 - 1): put(g, x, 20, L(main, .4))
            for y in range(21, belt_y - 1): put(g, 15, y, D(main, .2)); put(g, 16, y, L(main, .18))
            put(g, 13, 22, L(main, .5))
        if side:
            for y in range(19, belt_y - 1): put(g, 19, y, L(main, .3))
    if fit == 'robe':
        if facing == 'down':
            for y in range(18, 22): put(g, 13 + (y - 18) * 2 // 3, y, trim); put(g, 18 - (y - 18) * 2 // 3, y, trim)
            for y in range(19, 22):
                for x in range(14 + (y - 19) * 2 // 3, 18 - (y - 19) * 2 // 3): put(g, x, y, D(main, .3))
            for x in range(cx0 + 1, cx1): put(g, x, 24, trim); put(g, x, 25, D(trim, .2))
        elif side:
            for x in range(13, 20): put(g, x, 24, trim)
    if fit == 'hoodie':
        if facing == 'down':
            put(g, 14, 19, trim); put(g, 14, 20, trim); put(g, 17, 19, trim); put(g, 17, 20, trim); put(g, 14, 21, L(trim, .3)); put(g, 17, 21, L(trim, .3))
            for x in range(13, 19): put(g, x, 25, D(main, .25))
            for x in range(13, 19): put(g, x, 26, D(main, .12))
        if facing == 'up':
            for x in range(12, 20): put(g, x, 18, D(main, .2))
    if fit == 'ranger':
        strap = line((cx0 + 1, 18), (cx1 - 1, belt_y - 1)) if facing == 'down' else line((cx1 - 1, 18), (cx0 + 1, belt_y - 1)) if facing == 'up' else line((14, 18), (19, belt_y - 1))
        for (x, y) in strap:
            if (x, y) in T: put(g, x, y, trim)
        for (x, y) in T:
            if y == 18 and facing != 'side': put(g, x, y, D(main, .18))
    if fit == 'noble':
        if facing == 'down':
            for y in range(18, belt_y): put(g, 15, y, trim if y % 3 != 2 else L(trim, .4)); put(g, 16, y, D(main, .25))
            for x in range(14, 18): put(g, x, 18, L(trim, .2))
        if side:
            for y in range(19, belt_y): put(g, 19, y, trim)
    if fit == 'dress':
        for x in range(cx0, cx1 + 1):
            if (x, 25) in T or (x, 24) in T: put(g, x, 24, trim)
        if facing == 'down':
            for x in range(13, 19): put(g, x, 18, L(trim, .15))
            put(g, 15, 25, trim); put(g, 16, 25, trim)
    if fit == 'battle':
        if facing == 'down':
            for y in range(18, 23): put(g, 15, y, trim); put(g, 16, y, D(trim, .2))
            for x in range(cx0 + 1, cx1): put(g, x, 19, D(main, .2))
    if fit == 'tunic':
        if facing == 'down':
            put(g, 15, 18, D(main, .35)); put(g, 16, 18, D(main, .35)); put(g, 15, 19, D(main, .25))
            for (x, y) in top_mask:
                if (x, y + 1) not in top_mask: put(g, x, y, trim)
    vcol = lambda: [put(g, 13 + (y - 18) * 2 // 3, y, trim) or put(g, 18 - (y - 18) * 2 // 3, y, trim) for y in range(18, 22)]
    if fit == 'ninja':
        if facing == 'down': vcol()
        for (x, y) in T:
            if y in (belt_y, belt_y - 2) or (girl and y == belt_y - 1): put(g, x, y, trim if y == belt_y else D(trim, .2))
        if facing == 'down': put(g, 19 if not girl else 18, belt_y + 1, trim); put(g, 19 if not girl else 18, belt_y + 2, D(trim, .2))
        for s_ in arms:
            for (x, y) in P['fore' + s_]:
                if y % 2 == 0: put(g, x, y, far(s_, L(main, .25)))
    if fit == 'jacket':
        jk = {(x, y) for (x, y) in T if y <= belt_y and (facing != 'down' or not (14 <= x <= 17) or y <= 18)}
        vol(g, jk, main)
        if facing == 'down':
            for y in (18, 19): put(g, 13, y, L(main, .3)); put(g, 18, y, L(main, .3))
            for y in range(19, belt_y): put(g, 14, y, D(main, .3)); put(g, 17, y, D(main, .3))
        if side:
            for y in range(19, belt_y): put(g, 19, y, trim)
    if fit == 'overalls':
        bib = {(x, y) for (x, y) in T if (y >= 22 and 13 <= x <= 18) or y >= belt_y - 1}
        if side: bib = {(x, y) for (x, y) in T if y >= 22}
        vol(g, bib, main)
        if facing in ('down', 'up'):
            for y in range(18, 22): put(g, 13, y, main); put(g, 18, y, main)
            if facing == 'down': put(g, 13, 22, '#E8C26A'); put(g, 18, 22, '#E8C26A')
            if facing == 'down':
                for x in (14, 15, 16): put(g, x, 24, D(main, .25))
    if fit == 'kimono':
        if facing == 'down': vcol()
        for (x, y) in T:
            if belt_y - 2 <= y <= belt_y: put(g, x, y, trim if y != belt_y - 1 else L(trim, .2))
        if facing == 'up':
            vol(g, {(x, y) for (x, y) in T if belt_y - 3 <= y <= belt_y and 13 <= x <= 18}, D(trim, .05))
        if not girl:   # wide hakama trousers
            hk = set()
            for s_ in legs: hk |= {(x + d, y) for (x, y) in leg(P, s_) if y <= 40 for d in (-1, 0, 1)}
            hk |= {(x, y) for (x, y) in P['pelvis']} | P['crotch']
            vol(g, hk, pants)
            for (x, y) in hk:
                if facing == 'down' and x in (13, 18) and y > 32: put(g, x, y, D(pants, .25))
    if fit == 'sailor':
        if facing in ('down', 'up'):
            for (x, y) in T:
                if y in (18, 19): put(g, x, y, trim)
            if facing == 'down':
                for y, xs in ((19, (14, 15, 16, 17)), (21, (15, 16))): 
                    for x in xs: put(g, x, y, D(main, .1))
                for (x, y) in ((14, 21), (17, 21), (15, 22), (16, 22), (14, 22), (17, 22)): put(g, x, y, '#C8302A')
                put(g, 15, 22, '#E85A4A')
        else:
            for y in (18, 19): put(g, 14, y, trim); put(g, 15, y, trim)
            put(g, 19, 21, '#C8302A'); put(g, 19, 22, '#C8302A')
    # belt
    if fit in ('tunic', 'ranger', 'vest', 'noble', 'armor', 'coat', 'battle', 'jacket'):
        for (x, y) in T:
            if y == belt_y: put(g, x, y, D(boots, .08) if fit != 'noble' else trim)
        if facing == 'down': put(g, 15, belt_y, '#E8C26A'); put(g, 16, belt_y, '#F6E7A6')
        if side: put(g, 19, belt_y, '#E8C26A')
    if facing == 'up' and fit in ('coat', 'robe', 'armor'):   # back seam
        for y in range(19, 30): put(g, 16, y, D(main, .14))
    # ---- arms over the body
    for s in arms:
        if side and s == 'F': continue
        draw_arm(s)
    # hands stay skin (drawn by the body layer); gloves for armor
    if fit == 'armor':
        for s in arms:
            vol(g, P['hand' + s], far(s, D(main, .1)))
    return g


# ---------------------------------------------------------------- accessories
ACCS = ['none', 'cape', 'scarf', 'headband', 'hood']


def acc_layers(kind, facing, f, C):
    """Returns (behind, front) grids for an accessory."""
    gb, gf = blank(), blank()
    c = C['acc']
    if kind == 'cape':
        sway = {0: 0, 1: 1, 2: -1, 3: 2}[f]
        if facing == 'down':
            m = poly([(10, 18), (22, 18), (24 + sway, 40), (8 + sway, 40)])
            vol(gb, m, D(c, .25))
            for (x, y) in m:
                if (x, y + 1) not in m: put(gb, x, y, D(c, .5))
            vol(gf, R(11, 18, 13, 19) | R(18, 18, 20, 19), c)            # clasp straps on the shoulders
            put(gf, 12, 19, '#E8C26A'); put(gf, 19, 19, '#E8C26A')
        elif facing == 'up':
            m = poly([(10, 17), (22, 17), (24 + sway, 41), (8 + sway, 41)])
            vol(gf, m, c)
            for (x, y) in m:
                if (x, y + 1) not in m: put(gf, x, y, D(c, .4))
                elif (x - 16 + y // 6) % 5 == 0 and y > 22: put(gf, x, y, D(c, .18))
        else:
            m = poly([(13, 18), (16, 18), (12 - sway, 40), (5 - sway * 2, 38)])
            vol(gb, m, D(c, .1))
            for (x, y) in m:
                if (x, y + 1) not in m: put(gb, x, y, D(c, .45))
    if kind == 'scarf':
        sway = {0: 0, 1: 1, 2: -1, 3: 2}[f]
        if facing in ('down', 'up'):
            m = R(12, 16, 19, 18) | {(13, 15), (18, 15)}
            vol(gf, m, c)
            tail = R(18, 19, 19, 24 + sway) if facing == 'down' else R(17, 19, 18, 25)
            vol(gf, tail, D(c, .1))
        else:
            vol(gf, R(13, 16, 19, 18), c)
            vol(gb, poly([(13, 17), (14, 18), (8 - sway, 24), (6 - sway, 23)]), D(c, .1))
    if kind == 'headband':
        if facing == 'down':
            for x in range(10, 22): put(gf, x, 6, c if x % 4 else L(c, .3))
        elif facing == 'up':
            for x in range(9, 23): put(gf, x, 7, c)
            vol(gf, poly([(15, 7), (17, 7), (19, 15), (17.5, 15)]) | poly([(15, 7), (16.5, 7), (14, 14), (12.5, 13)]), D(c, .1))
        else:
            for x in range(11, 21): put(gf, x, 6 + (x < 14), c)
            vol(gf, poly([(11, 6), (12.5, 7), (8, 13), (7, 12)]), D(c, .1))
    if kind == 'hood':
        if facing == 'down':
            m = (E(16, 9.5, 8, 8.2) - E(16, 11, 6.2, 7.2)) | R(9, 13, 10, 18) | R(21, 13, 22, 18)
            vol(gf, {p for p in m if p[1] <= 18}, c)
            vol(gb, E(16, 9.5, 8, 8.2), D(c, .45))
        elif facing == 'up':
            vol(gf, E(16, 9.5, 8, 8.4) | R(10, 14, 21, 19), c)
            for y in range(5, 19): put(gf, 16, y, D(c, .15))
        else:
            m = E(15.2, 9.5, 7.8, 8.2) - poly([(17, 5), (24, 5), (24, 17), (17, 17)])
            vol(gf, m | R(11, 14, 16, 18), c)
            for y in range(4, 17): put(gf, 17, y, D(c, .3))
    return gb, gf


# ---------------------------------------------------------------- weapons (full color, grip at the pivot, pointing up)
WEAPONS = {}


def weapon(name):
    g = [[None] * 24 for _ in range(24)]
    def p(x, y, c):
        if 0 <= x < 24 and 0 <= y < 24: g[y][x] = c
    O = '#1A1424'
    if name == 'sword':        # Knight: steel blade, gold guard
        for y in range(2, 16):
            p(11, y, '#F4F6FF'); p(12, y, '#B8C4DC'); p(13, y, '#7A84A0')
        p(12, 1, '#F4F6FF'); p(11, 2, '#FFFFFF')
        for x in range(8, 17): p(x, 16, '#E8C26A' if x % 4 else '#FFF2A8'); p(x, 17, '#A87A2E')
        for y in range(18, 21): p(11, y, '#6A4428'); p(12, y, '#8A5A34')
        p(11, 21, '#E8C26A'); p(12, 21, '#E8C26A'); p(12, 22, '#A87A2E')
        piv = (12, 19)
    elif name == 'bow':        # Archer: recurve bow with string
        pts = [(15, 1), (14, 2), (13, 3), (12, 5), (11, 7), (11, 9), (11, 11), (11, 13), (11, 15), (12, 17), (13, 19), (14, 21), (15, 22)]
        for i, (x, y) in enumerate(pts):
            p(x, y, '#C88A4A'); p(x + 1, y, '#8A5A2E'); p(x - 1, y, '#E8B070' if 3 < i < 10 else '#C88A4A')
        for (x, y) in ((16, 0), (16, 23)): p(x, y, '#E8C26A')
        for y in range(1, 23): p(16, y, '#F4F0E0')
        for y in range(10, 14): p(10, y, '#5A3A22'); p(11, y, '#7A4A2A')
        piv = (11, 12)
    elif name == 'staff':      # Mage: wooden staff with an ember crystal
        for y in range(7, 24): p(11, y, '#8A5A34'); p(12, y, '#5A3A22')
        for (x, y) in ((9, 6), (10, 5), (13, 5), (14, 6), (9, 7), (14, 7)): p(x, y, '#8A5A34')
        for (x, y, c) in ((11, 1, '#FFE6A0'), (12, 1, '#FFB84A'), (10, 2, '#FFB84A'), (11, 2, '#FFF6D0'), (12, 2, '#FF8A2A'), (13, 2, '#E0581E'),
                          (10, 3, '#FF8A2A'), (11, 3, '#FFB84A'), (12, 3, '#E0581E'), (13, 3, '#B83A14'), (11, 4, '#E0581E'), (12, 4, '#B83A14'), (11, 5, '#8A2A10'), (12, 5, '#8A2A10')):
            p(x, y, c)
        p(11, 12, '#E8C26A'); p(12, 12, '#A87A2E'); p(11, 13, '#E8C26A'); p(12, 13, '#A87A2E')
        piv = (12, 17)
    elif name == 'hammer':     # Warden: stone war hammer
        for y in range(8, 24): p(11, y, '#7A4A2A'); p(12, y, '#5A3A22')
        for y in range(2, 9):
            for x in range(6, 18):
                c = '#9A94A8' if 2 < y < 8 else '#C8C2D4' if y == 2 else '#5E586C'
                if x in (6, 17): c = '#6E687C'
                if x == 7 and y < 8: c = '#C8C2D4'
                p(x, y, c)
        for x in range(9, 15): p(x, 5, '#5EC88A' if x % 2 else '#3E9A6A')
        for y in (14, 15): p(11, y, '#E8C26A'); p(12, y, '#A87A2E')
        piv = (12, 19)
    elif name == 'wrench':     # Engineer: big brass wrench
        for y in range(8, 23): p(11, y, '#C8A04A'); p(12, y, '#8A6A2A')
        jaw = [(8, 2), (9, 2), (8, 3), (9, 3), (8, 4), (9, 4), (8, 5), (9, 5), (10, 5), (10, 6), (11, 6), (12, 6), (13, 6), (13, 5), (14, 5), (14, 4), (15, 4), (14, 3), (15, 3), (15, 2), (14, 2), (11, 7), (12, 7)]
        for (x, y) in jaw: p(x, y, '#E8C878')
        for (x, y) in ((9, 5), (13, 6), (12, 7), (15, 4)): p(x, y, '#A8883A')
        for y in range(16, 22): p(11, y, '#B8402E' if y % 2 else '#8A2E22'); p(12, y, '#8A2E22')
        piv = (12, 19)
    elif name == 'holy':       # Cleric: silver staff with a crescent moon
        for y in range(7, 24): p(11, y, '#E8E4F0'); p(12, y, '#A8A4C0')
        moon = E(11.5, 3.5, 4, 4) - E(13.2, 2.6, 3, 3.2)
        for (x, y) in moon:
            if 0 <= x < 24 and 0 <= y < 24: p(x, y, '#F6E7A6' if x < 10 else '#E8C26A')
        p(12, 4, '#BDE6FF'); p(13, 4, '#7AC8F0'); p(12, 5, '#7AC8F0')
        for y in (13, 14): p(11, y, '#7AC8F0'); p(12, y, '#3E8AC0')
        piv = (12, 18)
    # outline
    out = [r[:] for r in g]
    for y in range(24):
        for x in range(24):
            if g[y][x] is None and any(0 <= x + dx < 24 and 0 <= y + dy < 24 and g[y + dy][x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): out[y][x] = O
    return out, piv


WEAPON_NAMES = ['sword', 'bow', 'staff', 'hammer', 'wrench', 'holy']


# ---------------------------------------------------------------- full composite (for previews)
def compose(look, facing='down', f=0):
    global SKIN_KEY
    SKIN_KEY = look['skin']
    C = {'main': look['main'], 'trim': look['trim'], 'pants': look['pants'], 'boots': look['boots'], 'skin': look['skin'], 'acc': look.get('acc_c', '#B8402E')}
    out = blank()
    def lay(top):
        for y in range(H):
            for x in range(W):
                if top[y][x]: out[y][x] = top[y][x]
    ab, af = acc_layers(look.get('acc', 'none'), facing, f, C)
    hb, hf = hair_layers(look['hair'], facing, look['hair_c'])
    bod, P = body_layer(look['gender'], facing, f, look['skin'])
    lay(ab); lay(hb); lay(bod)
    lay(outfit_layer(look['gender'], look['fit'], facing, f, C))
    lay(face_layer(look['gender'], look['eyes'], facing, look['skin'], look['eye']))
    if look.get('acc') != 'hood': lay(hf)
    lay(af)
    return out, P


def outline(g, color='#1A1424'):
    h, w = len(g), len(g[0]); o = [r[:] for r in g]
    for y in range(h):
        for x in range(w):
            if g[y][x] is None and any(0 <= x + dx < w and 0 <= y + dy < h and g[y + dy][x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): o[y][x] = color
    return o


def to_img(g, scale=1):
    from PIL import Image
    im = Image.new('RGBA', (len(g[0]), len(g)), (0, 0, 0, 0)); px = im.load()
    for y, row in enumerate(g):
        for x, c in enumerate(row):
            if c: px[x, y] = tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    return im.resize((im.width * scale, im.height * scale), 0) if scale > 1 else im
