"""Chibi pixel characters: big round head, large shiny eyes, layered hair with shine,
hats, tiny body. 32 x 38 grid, drawn as layers, shaded by light from the top-left."""
from art import dark, light, mix, rgb, hx

W, H = 32, 38
OUT = '#1A1424'


def ellipse_mask(cx, cy, rx, ry):
    return {(x, y) for y in range(H) for x in range(W) if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1}


def rect_mask(x0, y0, x1, y1):
    return {(x, y) for y in range(max(0, y0), min(H, y1 + 1)) for x in range(max(0, x0), min(W, x1 + 1))}


def shade_fill(g, mask, base, hl=None, sh=None, deep=None, shine=None):
    """Paint a mask with soft volume: lit top-left edge, shaded bottom-right edge."""
    hl = hl or light(base, .25); sh = sh or dark(base, .22); deep = deep or dark(base, .42)
    for (x, y) in mask:
        c = base
        r, b, l, t = (x + 1, y) in mask, (x, y + 1) in mask, (x - 1, y) in mask, (x, y - 1) in mask
        if not r or not b: c = sh
        if (not r and not b) or ((x + 1, y + 1) not in mask and not b): c = deep
        if not t or not l: c = hl if c == base else c
        g[y][x] = c
    if shine:
        for p in shine:
            if p in mask: g[p[1]][p[0]] = light(base, .55)


def blank(): return [[None] * W for _ in range(H)]


def layer(g, top):
    for y in range(H):
        for x in range(W):
            if top[y][x]: g[y][x] = top[y][x]


HEAD = ellipse_mask(16, 15.5, 11.2, 10.2)


def eyes(g, style, iris, skin, facing):
    K = '#241A2E'; W_ = '#FFFFFF'; I = iris; L = light(iris, .45); D = dark(iris, .5)
    pats = {
        'round': ['.KKKK.', 'KKKKKK', 'KWDDIK', 'KWDDIK', 'KIDDLK', '.KLLK.'],
        'happy': ['......', '......', '.KKKK.', 'K....K', '......', '......'],
        'sharp': ['......', 'KKKKKK', 'KWDDIK', '.IDDL.', '..LL..', '......'],
        'sleepy': ['......', '......', '......', 'KKKKKK', '.IDDI.', '......'],
        'sparkle': ['.KKKK.', 'KKKKKK', 'KWWDIK', 'KWDDIK', 'KILWLK', '.KLLK.'],
        'fierce': ['KK....', '.KKKKK', '.WDDIK', '.IDDL.', '..LL..', '......'],
        'wide': ['.KKKK.', 'KWWKKK', 'KWDDIK', 'KDDDIK', 'KIDDLK', '.KKKK.'],
    }
    pal = {'K': K, 'W': W_, 'I': I, 'L': L, 'D': D}
    p = pats[style]
    shift = 1 if facing == 'right' else -1 if facing == 'left' else 0
    for ex, mirror in ((8 + shift, False), (18 + shift, True)):
        if facing == 'right' and not mirror: ex += 1
        for j, row in enumerate(p):
            r = row[::-1] if mirror else row
            for i, ch in enumerate(r):
                if ch != '.': g[14 + j][ex + i] = pal[ch]
        # lash wing on the outer corner
        if style in ('round', 'sparkle', 'sharp'):
            wx = ex - 1 if not mirror else ex + 6
            if 0 <= wx < W and style != 'sharp': g[15][wx] = K
    blush = mix(skin, '#FF7A8A', .45)
    for bx in (8 + shift, 9 + shift, 22 + shift, 23 + shift): g[21][bx] = blush
    g[21][15 + shift] = dark(skin, .45); g[21][16 + shift] = dark(skin, .45)


HAIR_STYLES = ['spiky', 'fluffy', 'long', 'bob', 'twintails', 'sidetail', 'short', 'messy', 'swept', 'wolf', 'ponytail', 'bun', 'braid', 'pixie']
BOY_HAIR = ['spiky', 'short', 'messy', 'swept', 'fluffy', 'wolf', 'curly', 'mohawk', 'parted', 'topknot']
GIRL_HAIR = ['long', 'bob', 'twintails', 'ponytail', 'sidetail', 'bun', 'braid', 'pixie', 'wavy', 'hime', 'spacebuns', 'curls']
HAIR_STYLES = HAIR_STYLES + ['curly', 'mohawk', 'parted', 'topknot', 'wavy', 'hime', 'spacebuns', 'curls']
# more choices (Dec 3)
HAIR_STYLES = HAIR_STYLES + ['afro', 'buzz', 'undercut', 'longtail', 'drills']
BOY_HAIR = BOY_HAIR + ['afro', 'buzz', 'undercut', 'longtail']
GIRL_HAIR = GIRL_HAIR + ['afro', 'drills', 'longtail', 'undercut']
HATS = ['none', 'beanie', 'bandana', 'hood', 'cap', 'cat', 'crown', 'witch', 'helmet', 'headband', 'flower']
FACES = ['none', 'glasses', 'eyepatch', 'mask']


def hair_masks(style, facing):
    """Returns (back mask drawn behind the head, front mask drawn over it)."""
    back, front = set(), set()
    cap = ellipse_mask(16, 13.2, 12.3, 10.4)
    top = {(x, y) for (x, y) in cap if y <= 13}
    front |= top
    # bangs: pointed clumps of hair over the forehead
    clumps = {'spiky': [(6, 5, 3), (9, 6, 3), (12, 4, 3), (15, 7, 3), (19, 5, 3), (22, 6, 3), (25, 4, 3)],
              'fluffy': [(7, 5, 4), (11, 4, 3), (15, 6, 4), (20, 4, 3), (24, 5, 4)],
              'long': [(6, 7, 3), (9, 5, 3), (13, 6, 4), (18, 5, 4), (22, 6, 3), (25, 7, 3)],
              'bob': [(6, 7, 3), (10, 6, 4), (14, 5, 3), (17, 6, 3), (21, 6, 4), (25, 7, 3)],
              'twintails': [(7, 6, 3), (11, 5, 3), (15, 6, 3), (19, 4, 3), (23, 6, 3), (26, 6, 2)],
              'sidetail': [(6, 6, 3), (10, 7, 4), (15, 5, 3), (19, 6, 3), (23, 5, 3), (26, 6, 2)],
              'short': [(6, 5, 3), (10, 5, 3), (14, 4, 3), (18, 4, 3), (22, 5, 3), (26, 5, 2)],
              'messy': [(6, 7, 3), (9, 4, 3), (13, 6, 3), (16, 3, 3), (20, 6, 3), (23, 4, 3), (26, 7, 2)],
              'swept': [(6, 8, 3), (9, 7, 3), (12, 6, 3), (15, 5, 3), (19, 3, 3), (23, 2, 3), (26, 3, 2)],
              'wolf': [(6, 7, 3), (10, 5, 3), (14, 6, 3), (17, 4, 3), (21, 6, 3), (25, 5, 3)],
              'ponytail': [(6, 6, 3), (10, 5, 4), (15, 6, 3), (19, 5, 3), (23, 6, 3), (26, 6, 2)],
              'bun': [(7, 5, 4), (11, 4, 3), (15, 5, 4), (20, 4, 3), (24, 5, 4)],
              'braid': [(6, 7, 3), (10, 6, 4), (14, 5, 3), (18, 6, 3), (22, 5, 3), (26, 6, 2)],
              'pixie': [(6, 4, 3), (9, 6, 3), (13, 4, 3), (17, 6, 3), (21, 4, 3), (25, 6, 3)],
              'curly': [(7, 4, 4), (11, 3, 3), (15, 4, 4), (20, 3, 3), (24, 4, 4)],
              'mohawk': [(8, 2, 3), (13, 3, 3), (18, 3, 3), (23, 2, 3)],
              'parted': [(7, 7, 4), (11, 5, 4), (14, 3, 2), (18, 3, 2), (21, 5, 4), (25, 7, 4)],
              'topknot': [(6, 5, 3), (10, 4, 3), (14, 5, 3), (18, 4, 3), (22, 5, 3), (26, 5, 2)],
              'wavy': [(6, 7, 3), (10, 5, 4), (14, 6, 3), (18, 5, 3), (22, 6, 4), (26, 7, 2)],
              'hime': [(7, 6, 3), (11, 6, 3), (15, 6, 3), (19, 6, 3), (23, 6, 3), (26, 6, 2)],
              'spacebuns': [(7, 6, 3), (11, 5, 3), (15, 6, 3), (19, 4, 3), (23, 6, 3), (26, 6, 2)],
              'curls': [(6, 6, 4), (10, 4, 3), (14, 5, 4), (19, 4, 3), (23, 5, 4), (26, 6, 2)],
              'afro': [(7, 3, 3), (11, 2, 3), (16, 3, 3), (21, 2, 3), (25, 3, 3)],
              'buzz': [],
              'undercut': [(9, 3, 3), (13, 5, 4), (17, 7, 4), (21, 8, 4), (25, 6, 3)],
              'longtail': [(7, 7, 4), (11, 5, 4), (14, 3, 2), (18, 3, 2), (21, 5, 4), (25, 7, 4)],
              'drills': [(7, 6, 3), (11, 5, 3), (15, 6, 3), (19, 5, 3), (23, 6, 3), (26, 6, 2)]}[style]
    gaps = set()
    for cx, ln, w in clumps:
        for k in range(ln + 1):
            hw = w * (1 - k / (ln + 1))
            for x in range(int(cx - hw), int(cx + hw) + 1): front.add((x, 9 + k))
        gaps.add((int(cx + w * .6), 11))
    # temples / side locks
    for x in (4, 5, 6, 25, 26, 27):
        for y in range(10, 21 if style != 'spiky' else 19): front.add((x, y))
    if style == 'spiky':
        for sx, sy, h in ((7, 4, 3), (11, 2, 4), (15, 1, 4), (19, 2, 4), (23, 4, 3), (26, 7, 3), (4, 8, 2)):
            for k in range(h):
                for dx in range(-1, 2 - (k > 1)):
                    front.add((sx + dx + (k > 1), sy + k))
    if style == 'fluffy':
        for cx, cy, r in ((6, 8, 4), (26, 8, 4), (10, 4, 4.5), (22, 4, 4.5), (16, 3, 5), (4, 14, 3.5), (28, 14, 3.5), (5, 19, 3), (27, 19, 3)):
            front |= ellipse_mask(cx, cy, r, r)
    if style == 'long':
        back |= rect_mask(4, 10, 27, 31) | rect_mask(3, 18, 28, 31)
        for x in range(3, 29):
            for y in range(32, 35 - (x % 3 != 1) - (x % 6 == 4)): back.add((x, y))
    if style == 'bob':
        back |= rect_mask(4, 10, 27, 24) | ellipse_mask(16, 24, 12.5, 3)
    if style == 'twintails':
        back |= ellipse_mask(3, 20, 3.4, 8) | ellipse_mask(29, 20, 3.4, 8) | rect_mask(5, 10, 26, 20)
    if style == 'sidetail':
        back |= rect_mask(5, 10, 26, 19) | ellipse_mask(28, 18, 3.6, 8.5)
    if style == 'messy':
        for sx, sy, h in ((9, 3, 3), (14, 2, 3), (20, 3, 3), (25, 6, 2)):
            for k in range(h):
                for dx in range(-1, 1): front.add((sx + dx + (k > 1), sy + k))
    if style == 'wolf':
        back |= rect_mask(4, 10, 27, 24) | {(x, 25) for x in range(5, 27) if x % 3}
        for sx, sy, h in ((10, 3, 3), (16, 2, 3), (22, 3, 3)):
            for k in range(h):
                for dx in range(-1, 2 - (k > 1)): front.add((sx + dx + (k > 1), sy + k))
    if style == 'ponytail':
        back |= ellipse_mask(25, 5, 3.4, 3) | ellipse_mask(28.5, 13, 3.2, 7.5) | ellipse_mask(28, 21, 2.4, 4)
    if style == 'bun':
        front |= ellipse_mask(16, 2.4, 5, 3.4)
    if style == 'braid':
        back |= rect_mask(5, 10, 26, 18)
        for i, y in enumerate(range(18, 33, 3)): front |= ellipse_mask(26.5 + (i % 2) * .4, y + 1.5, 2.2, 2)
    if style == 'pixie':
        back |= rect_mask(5, 10, 26, 18)
    if style == 'curly':
        for cx, cy in ((7, 7), (11, 3.6), (16, 2.6), (21, 3.6), (25, 7), (4.5, 12), (27.5, 12)): front |= ellipse_mask(cx, cy, 3.2, 3)
    if style == 'mohawk':
        front |= ellipse_mask(16, 3.5, 3.2, 5) | {(x, y) for y in range(-2, 4) for x in range(15, 18) if y > (abs(x - 16) * 2) - 2}
    if style == 'topknot':
        front |= ellipse_mask(16, 1.6, 3, 2.2)
    if style == 'wavy':
        back |= rect_mask(4, 10, 27, 31)
        for y in (15, 21, 27): back |= ellipse_mask(3.6, y, 2, 2.6) | ellipse_mask(28.4, y + 2, 2, 2.6)
        for x in range(4, 28):
            if x % 4 != 1: back.add((x, 32))
    if style == 'hime':
        back |= rect_mask(4, 10, 27, 33)
        front |= rect_mask(4, 10, 6, 26) | rect_mask(25, 10, 27, 26)
    if style == 'spacebuns':
        front |= ellipse_mask(7.5, 4.5, 3.4, 3.2) | ellipse_mask(24.5, 4.5, 3.4, 3.2)
        back |= rect_mask(5, 10, 26, 20)
    if style == 'curls':
        back |= rect_mask(5, 10, 26, 28)
        for y in (13, 18, 23, 28): back |= ellipse_mask(4, y, 2.6, 2.8) | ellipse_mask(28, y + 1, 2.6, 2.8)
        back |= ellipse_mask(9, 30, 3, 2.4) | ellipse_mask(16, 31, 3, 2.4) | ellipse_mask(23, 30, 3, 2.4)
    if style == 'afro':
        back |= ellipse_mask(16, 11, 15.5, 12.5)
        front |= {(x, y) for (x, y) in ellipse_mask(16, 9, 14.5, 9.5) if y <= 11}
    if style == 'buzz':   # very short: the top of the head only, no bangs
        front = {(x, y) for (x, y) in cap if y <= 9} | {(x, y) for x in (5, 6, 25, 26) for y in range(9, 13)}
    if style in ('mohawk', 'undercut'):   # shaved sides
        keep = (11, 21) if style == 'mohawk' else (6, 27)
        front = {(x, y) for (x, y) in front if keep[0] <= x <= keep[1] and y <= 13}
        if style == 'mohawk': front |= {(x, y) for x in range(13, 20) for y in range(0, 6) if abs(x - 16) <= 1 + y // 2}
        front |= {(x, y) for x in (5, 26) for y in range(10, 14)}
    if style == 'longtail':
        back |= rect_mask(5, 10, 26, 19) | ellipse_mask(27, 17, 2.6, 4)
        for i, y in enumerate(range(21, 37, 2)): back |= ellipse_mask(27.5 - i * .15, y, 2.2 - i * .1, 1.6)
    if style == 'drills':
        back |= rect_mask(5, 10, 26, 18)
        for i, y in enumerate(range(15, 33, 4)):
            r = 3 - i * .25
            back |= ellipse_mask(3.5, y, r, 2.2) | ellipse_mask(28.5, y, r, 2.2)
    if facing == 'up':
        front |= {(x, y) for (x, y) in HEAD}
    else:
        front = {(x, y) for (x, y) in front if not (14 <= y <= 19 and 7 <= x <= 24)}
    front = {(x, y) for (x, y) in front if y >= 0}
    return back, front


def hat_mask(kind, facing='down'):
    if kind == 'beanie':
        return ellipse_mask(16, 10, 12.6, 9.5) - rect_mask(0, 13, W, H) | rect_mask(4, 11, 27, 13), rect_mask(4, 11, 27, 13), ellipse_mask(16, 1.5, 2.6, 2.2)
    if kind == 'bandana':
        return rect_mask(5, 9, 26, 11) | ellipse_mask(26, 11, 2.2, 2) | rect_mask(26, 12, 28, 16), set(), set()
    if kind == 'hood':
        if facing == 'up':
            # Solid back of hood covering entire head + smoothly draped V-cowl over shoulders
            dome = ellipse_mask(16, 13.8, 13.6, 11.8)
            crown = ellipse_mask(16, 6.2, 11.4, 5.2)
            neck = rect_mask(8, 22, 23, 26)
            cowl = (ellipse_mask(16, 26.2, 8.2, 3.6) - rect_mask(0, 0, W, 24)) | rect_mask(12, 28, 19, 29)
            body = {p for p in (dome | crown) if p[1] <= 25} | neck | cowl
            # Soft cloth drape creases near nape and lower sides
            folds = {(x, 24) for x in range(8, 24)} | {(x, 25) for x in range(10, 22)}
            folds |= {(11, 18), (11, 19), (12, 20), (12, 21), (13, 22), (20, 18), (20, 19), (19, 20), (19, 21), (18, 22)}
            return body, folds & body, set()
        if facing == 'side':
            # Facing RIGHT: sleek ranger hood covering crown + back + pointed back drape,
            # with a clean visor over the forehead and snug collar under the jaw.
            dome = ellipse_mask(15.4, 13.8, 13.0, 11.6)
            crown = ellipse_mask(15.2, 6.2, 11.2, 5.0)
            # Smooth pointed ranger hood drape at the back-left, curving cleanly down the nape
            tail = ellipse_mask(5.2, 12.2, 4.2, 4.8) | ellipse_mask(7.5, 18.5, 4.4, 5.2) | {(1, 13), (2, 12), (2, 13), (2, 14), (3, 15)}
            brow = rect_mask(18, 6, 26, 10) | {(27, 8), (27, 9)}
            face_cut = rect_mask(15, 11, W, 24) | ellipse_mask(22.2, 17.6, 7.2, 6.5)
            face_cut -= rect_mask(0, 0, 17, 12) | rect_mask(0, 0, 21, 10)
            main_part = {p for p in (dome | crown | tail | brow) if p[1] <= 25} - face_cut
            # Snug cowl hugging neck & draping gently down the back shoulder (no horizontal fins)
            cowl = rect_mask(8, 24, 21, 26) | rect_mask(7, 25, 16, 27) | rect_mask(9, 27, 14, 28)
            body = main_part | cowl
            rim = {(x, y) for (x, y) in main_part if (x + 1, y) in face_cut or (x, y + 1) in face_cut}
            folds = rim | {(x, 25) for x in range(8, 21)} | {(7, 16), (8, 17), (8, 18), (9, 19), (10, 20), (10, 21)}
            return body, folds & body, set()
        # Front ('down'): smooth rounded hood framing the face + snug draped cowl over chest
        dome = ellipse_mask(16, 13.8, 13.6, 11.8)
        crown = ellipse_mask(16, 6.2, 11.4, 5.2)
        opening = ellipse_mask(16, 16.6, 9.8, 8.2)
        main_part = {p for p in (dome | crown) if p[1] <= 25} - opening
        # Snug V-drape cowl connected smoothly under the chin (matches torso width)
        cowl = rect_mask(8, 24, 23, 26) | rect_mask(10, 26, 21, 27) | rect_mask(13, 27, 18, 28)
        body = main_part | cowl
        rim = {(x, y) for (x, y) in main_part if any((x + dx, y + dy) in opening for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
        folds = rim | {(x, 25) for x in range(9, 23)} | {(x, 26) for x in range(12, 20)}
        return body, folds & body, set()
    if kind == 'cap':
        return ellipse_mask(16, 10, 12, 7.5) - rect_mask(0, 12, W, H) | rect_mask(5, 11, 31, 12), rect_mask(16, 11, 31, 12), set()
    if kind == 'crown':
        body = rect_mask(9, 4, 23, 8)
        for sx in (10, 16, 22):
            for k in range(4): body |= {(sx + d, 4 - k) for d in range(-(2 - k // 2), 3 - k // 2) if 0 <= 4 - k}
        return body, rect_mask(9, 7, 23, 8), {(12, 6), (16, 6), (20, 6)}
    if kind == 'witch':
        cone = set()
        for y in range(0, 9):
            hw = 1 + y * 1.1; cx = 18 - y * .25
            cone |= {(x, y) for x in range(int(cx - hw), int(cx + hw) + 1)}
        brim = ellipse_mask(16, 9.5, 15.5, 2.4)
        return cone | brim, {(x, y) for (x, y) in cone if y in (6, 7)}, set()
    if kind == 'helmet':
        dome = (ellipse_mask(16, 11, 12.8, 10) - rect_mask(0, 14, W, H)) | rect_mask(4, 11, 27, 13) | rect_mask(15, 13, 16, 18)
        return dome, rect_mask(4, 11, 27, 12), {(8, 9), (24, 9), (16, 4)}
    if kind == 'headband':
        return rect_mask(4, 9, 27, 10) | ellipse_mask(4, 11, 1.6, 2), set(), rect_mask(13, 8, 19, 11)
    if kind == 'flower':
        petals = set()
        for cx, cy in ((24, 5), (27, 8), (24, 11), (21, 8)): petals |= ellipse_mask(cx, cy, 1.9, 1.9)
        return petals, set(), ellipse_mask(24, 8, 1.3, 1.3)
    if kind == 'cat':
        ears = set()
        for i in range(5):
            for dx in range(-(4 - i), 5 - i):
                ears.add((8 + dx, 1 + i + 1)); ears.add((24 + dx, 1 + i + 1))
        return ears, set(), set()
    return set(), set(), set()


def chibi(gender='boy', skin='#F2C9A0', hair='spiky', hair_c='#4A2E1E', eyes_s='round', eye='#3E7AC8', main='#3E6AB8', trim='#E8C26A',
          hat='none', hat_c='#C8402A', pants='#3A3452', boots='#3A2A20', facing='down', stepf=0, beard=False, prop=None):
    g = blank()
    hc = hair_c
    back, front = hair_masks(hair, 'up' if facing == 'up' else 'down')
    # 1. hair behind everything
    if back: shade_fill(g, back, dark(hc, .12), hl=hc, sh=dark(hc, .3), deep=dark(hc, .45))
    # 2. tiny body
    body = blank()
    torso = rect_mask(11, 26, 20, 31) | rect_mask(12, 25, 19, 25)
    if gender == 'girl': torso |= rect_mask(10, 30, 21, 32) | rect_mask(9, 32, 22, 32)
    shade_fill(body, torso, main)
    for x in range(13, 19): body[25][x] = trim
    if gender == 'boy':
        for x in range(11, 21): body[30][x] = '#5C3B1E'
        body[30][15] = body[30][16] = '#F2C14E'
    else:
        for x in range(9, 23): body[32][x] = trim
    arm_l, arm_r = rect_mask(9, 26, 10, 29), rect_mask(21, 26, 22, 29)
    swing = {0: 0, 1: 1, 2: -1}[stepf]
    shade_fill(body, arm_l, dark(main, .1)); shade_fill(body, arm_r, dark(main, .1))
    for (x, y) in ((9, 30 - swing), (10, 30 - swing), (21, 30 + swing), (22, 30 + swing)):
        if 0 <= y < H: body[y][x] = skin
    ly, ry = (33, 33)
    if stepf == 1: ly -= 1
    if stepf == 2: ry -= 1
    legs = rect_mask(12, 32 if gender == 'boy' else 33, 14, ly + 1) | rect_mask(17, 32 if gender == 'boy' else 33, 19, ry + 1)
    shade_fill(body, legs, pants)
    shoes = rect_mask(11, ly + 2, 14, ly + 3) | rect_mask(17, ry + 2, 20, ry + 3)
    shade_fill(body, shoes, boots)
    layer(g, body)
    # 3. head
    hd = blank()
    shade_fill(hd, HEAD, skin, hl=light(skin, .12), sh=dark(skin, .14), deep=dark(skin, .26))
    layer(g, hd)
    if facing != 'up':
        eyes(g, eyes_s, eye, skin, 'right' if facing in ('right', 'left') else 'down')
        if beard:
            bm = ellipse_mask(16, 23.5, 8, 4.5) - rect_mask(0, 0, W, 19)
            shade_fill(g, bm, hc)
    # 4. hair over the head
    fr = blank()
    shine = [(x, 6 + abs(x - 13) // 3) for x in range(9, 18)] if facing != 'up' else [(x, 9 + abs(x - 16) // 4) for x in range(10, 23)]
    shade_fill(fr, front, hc, hl=light(hc, .22), sh=dark(hc, .22), deep=dark(hc, .4), shine=shine)
    # strand lines: a darker pixel where two clumps meet
    for x in range(5, 27):
        for y in range(10, 17):
            if (x, y) in front and (x, y + 1) not in front and (x - 1, y + 1) in front and (x + 1, y + 1) in front: fr[y][x] = dark(hc, .3)
    layer(g, fr)
    # shadow the fringe casts on the forehead
    if facing != 'up':
        for x in range(6, 26):
            for y in range(12, 20):
                if (x, y) in HEAD and (x, y) not in front and (x, y - 1) in front and g[y][x] in (skin, light(skin, .12)):
                    g[y][x] = dark(skin, .12)
    # 5. hat
    if hat != 'none':
        hm, band, extra = hat_mask(hat, 'up' if facing == 'up' else 'side' if facing in ('right', 'left') else 'down')
        hl_ = blank()
        shade_fill(hl_, hm, hat_c)
        if band: shade_fill(hl_, band, dark(hat_c, .25) if hat != 'cap' else dark(hat_c, .15))
        if extra: shade_fill(hl_, extra, '#F4F0E8')
        if hat == 'cat':
            for (x, y) in ((8, 4), (8, 5), (24, 4), (24, 5)): hl_[y][x] = '#F0A0B8'
        layer(g, hl_)
    if prop: prop(g)
    return g


def outlined(g, color=OUT):
    h, w = len(g), len(g[0])
    O = [[None] * (w + 2) for _ in range(h + 2)]
    for y in range(h):
        for x in range(w): O[y + 1][x + 1] = g[y][x]
    R = [r[:] for r in O]
    for y in range(h + 2):
        for x in range(w + 2):
            if O[y][x] is None:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < w + 2 and 0 <= yy < h + 2 and O[yy][xx]:
                        R[y][x] = color; break
    return R


def to_img(g, scale=1):
    from PIL import Image, ImageDraw
    g = outlined(g)
    im = Image.new('RGBA', (len(g[0]) * scale, len(g) * scale), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for y, row in enumerate(g):
        for x, c in enumerate(row):
            if c: d.rectangle([x * scale, y * scale, x * scale + scale - 1, y * scale + scale - 1], fill=c)
    return im
