"""Concept art for the design doc: a parametric pixel avatar (boy/girl + customization),
the six Fallen (the game's own hero rigs in corrupted colors), and two composed sheets."""
import colorsys, json, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUTLINE = '#14101C'
FONT = 'jersey15.ttf'   # only used by the old poster and map makers, not by the town build


def rgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def hx(c):
    return '#%02X%02X%02X' % tuple(max(0, min(255, int(round(v)))) for v in c)


def mix(a, b, k):
    a, b = rgb(a), rgb(b); return hx([a[i] + (b[i] - a[i]) * k for i in range(3)])


def dark(c, k=0.3): return mix(c, '#0A0610', k)
def light(c, k=0.3): return mix(c, '#FFFFFF', k)


# ---------------------------------------------------------------- avatar
W, H = 24, 32

SKINS = ['#FBE3CF', '#F2C9A0', '#E3AE82', '#C98E62', '#A86F4A', '#8A5638', '#6A3F28', '#4E2D1E']
HAIR_COLORS = ['#1E1A22', '#4A2E1E', '#7A4A2A', '#B87A3A', '#E8C26A', '#F4EBD2', '#C8452E', '#E58FB8', '#7A5AC8', '#3E7AC8', '#3EA88E', '#9A9AA8']
EYE_COLORS = ['#3A2A1E', '#3E7AC8', '#3EA88E', '#7A5AC8', '#C8452E', '#B8862E']
OUTFITS = ['#3E6AB8', '#B8402E', '#3E8A4E', '#7A4EA8', '#C88A2E', '#2E8A8A', '#5A5A6A', '#E8E4DA']
HAIRS = ['short', 'spiky', 'messy', 'long', 'ponytail', 'bob', 'buns', 'hood']
EYES = ['round', 'sharp', 'sleepy', 'bright']


def avatar(gender='boy', build='slim', skin=SKINS[1], eyes='round', eye=EYE_COLORS[0], hair='short',
           hair_color=HAIR_COLORS[1], main=OUTFITS[0], trim='#E8C26A', pants='#3A3452', boots='#3A2A20',
           beard=False, extra=None, facing='front'):
    g = [[None] * W for _ in range(H)]

    def put(x, y, c):
        if 0 <= x < W and 0 <= y < H: g[y][x] = c

    def rect(x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1): put(x, y, c)

    sk, skd = skin, dark(skin, 0.22)
    if extra: extra(put, rect, 'back')
    # long hair hangs behind the body
    hc, hd, hl = hair_color, dark(hair_color, 0.3), light(hair_color, 0.3)
    if hair in ('long',):
        rect(6, 7, 17, 21, hd); rect(7, 7, 16, 20, hc)
    if hair == 'ponytail':
        rect(17, 6, 19, 15, hc); rect(19, 7, 19, 15, hd); put(18, 16, hd); put(17, 6, trim)
    # body
    wide = 1 if build == 'sturdy' else 0
    md, ml = dark(main, 0.3), light(main, 0.18)
    if gender == 'boy':
        x0, x1 = 7 - wide, 16 + wide
        rect(x0, 16, x1, 23, main); rect(x1 - 1, 16, x1, 23, md); rect(x0, 17, x0, 22, ml)
        rect(10, 16, 13, 16, trim); put(11, 17, trim); put(12, 17, trim)
        rect(x0, 22, x1, 22, '#5C3B1E'); rect(11, 22, 12, 22, '#F2C14E')
        rect(x0 - 3, 16, x0 - 1, 17, md); rect(x0 - 3, 18, x0 - 2, 21, md); put(x0 - 3, 18, ml); rect(x0 - 3, 22, x0 - 2, 23, sk)
        rect(x1 + 1, 16, x1 + 3, 17, md); rect(x1 + 2, 18, x1 + 3, 21, md); rect(x1 + 2, 22, x1 + 3, 23, skd)
        rect(12, 18, 12, 21, md)
        rect(8, 24, 10, 28, pants); rect(13, 24, 15, 28, pants); rect(11, 24, 12, 24, pants)
        rect(10, 24, 10, 28, dark(pants, 0.25)); rect(15, 24, 15, 28, dark(pants, 0.25))
        rect(7, 29, 10, 30, boots); rect(13, 29, 16, 30, boots)
    else:
        x0, x1 = 8 - wide, 15 + wide
        rect(x0, 16, x1, 21, main); rect(x1, 16, x1, 21, md); rect(x0, 17, x0, 20, ml)
        rect(10, 16, 13, 16, trim)
        rect(x0, 21, x1, 21, '#5C3B1E'); put(11, 21, '#F2C14E')
        rect(x0 - 3, 16, x0 - 1, 17, md); rect(x0 - 3, 18, x0 - 2, 21, md); put(x0 - 3, 18, ml); rect(x0 - 3, 22, x0 - 2, 22, sk)
        rect(x1 + 1, 16, x1 + 3, 17, md); rect(x1 + 2, 18, x1 + 3, 21, md); rect(x1 + 2, 22, x1 + 3, 22, skd)
        rect(12, 18, 12, 20, md)
        rect(x0, 22, x1, 22, main); rect(x0 - 1, 23, x1 + 1, 24, main); rect(x0 - 1, 25, x1 + 1, 25, trim)
        rect(x1, 22, x1 + 1, 24, md)
        rect(9, 26, 10, 28, pants); rect(13, 26, 14, 28, pants)
        rect(8, 29, 10, 30, boots); rect(13, 29, 15, 30, boots)
    if extra: extra(put, rect, 'body')
    # neck + head
    rect(11, 15, 12, 15, skd)
    rect(7, 5, 16, 14, sk)
    for x, y in ((7, 5), (16, 5), (7, 14), (16, 14)): put(x, y, None)
    rect(16, 6, 16, 13, skd); rect(8, 14, 15, 14, skd)
    put(6, 9, sk); put(6, 10, skd); put(17, 9, skd); put(17, 10, skd)
    # eyes
    K, Wt = '#1A1222', '#FFFFFF'
    if eyes in ('round', 'bright'):
        put(9, 9, Wt); put(10, 9, K); put(9, 10, eye); put(10, 10, K)
        put(13, 9, K); put(14, 9, Wt); put(13, 10, K); put(14, 10, eye)
        if eyes == 'bright' or gender == 'girl': put(8, 9, K); put(15, 9, K)
    elif eyes == 'sharp':
        rect(8, 9, 10, 9, K); rect(13, 9, 15, 9, K); put(9, 10, eye); put(10, 10, K); put(13, 10, K); put(14, 10, eye)
    else:
        rect(9, 10, 10, 10, K); rect(13, 10, 14, 10, K)
    # brows, mouth, blush
    if gender == 'boy' or eyes == 'sharp':
        rect(9, 8, 10, 8, dark(hair_color, 0.2)); rect(13, 8, 14, 8, dark(hair_color, 0.2))
    put(11, 12, dark(sk, 0.4)); put(12, 12, dark(sk, 0.4) if gender == 'boy' else '#C8606A')
    if gender == 'girl': put(11, 12, '#C8606A'); put(8, 11, mix(sk, '#F07A8A', 0.4)); put(15, 11, mix(sk, '#F07A8A', 0.4))
    if beard:
        rect(8, 11, 15, 15, hc); rect(9, 16, 14, 17, hc); rect(10, 18, 13, 18, hd); put(11, 12, hd); put(12, 12, hd)
        rect(15, 11, 15, 15, hd)
    # hair on top
    if hair == 'hood':
        sh = dark(main, 0.55)
        rect(8, 2, 15, 2, main); rect(7, 3, 16, 3, main); rect(6, 4, 17, 4, main); rect(9, 2, 12, 3, ml)
        rect(6, 5, 7, 15, main); rect(16, 5, 17, 15, md); rect(17, 4, 17, 15, md); rect(8, 15, 15, 15, md)
        rect(8, 5, 15, 6, sh); rect(8, 7, 8, 14, sh); rect(15, 7, 15, 14, sh)
    else:
        rect(8, 3, 15, 3, hc); rect(7, 4, 16, 7, hc); rect(16, 4, 16, 7, hd); put(9, 4, hl); put(10, 4, hl); put(10, 5, hl)
        if hair in ('short', 'spiky', 'messy'):
            rect(7, 8, 7, 9, hc); rect(16, 8, 16, 9, hd); rect(8, 8, 11, 8, hc); rect(14, 8, 15, 8, hc)
        if hair == 'spiky':
            for x, y in ((8, 2), (10, 1), (10, 2), (11, 2), (13, 1), (13, 2), (15, 2), (6, 4), (17, 4)): put(x, y, hc)
            put(10, 1, hl); put(13, 1, hl)
        if hair == 'messy':
            for x, y in ((6, 5), (6, 7), (17, 5), (17, 6), (9, 2), (12, 2), (14, 2)): put(x, y, hc)
        if hair in ('long', 'bob', 'buns', 'ponytail'):
            rect(8, 8, 15, 8, hc); put(8, 9, hc); put(15, 9, hd)
        if hair == 'ponytail':
            put(14, 8, sk); put(15, 8, hd)
        if hair in ('long', 'bob'):
            rect(6, 6, 7, 13 if hair == 'bob' else 19, hc); rect(16, 6, 17, 13 if hair == 'bob' else 19, hd)
            rect(6, 14 if hair == 'bob' else 20, 7, 14 if hair == 'bob' else 20, hd)
        if hair == 'buns':
            rect(5, 2, 7, 4, hc); rect(16, 2, 18, 4, hd); put(6, 2, hl); rect(6, 6, 7, 10, hc); rect(16, 6, 17, 10, hd)
    if facing == 'side':
        for x, y in ((8, 9), (9, 9), (10, 9), (9, 10), (10, 10), (9, 8), (10, 8)): put(x, y, sk)
        put(17, 10, sk); put(17, 9, sk); put(16, 11, skd); put(11, 12, sk)
        if hair != 'hood':
            rect(7, 5, 9, 11, hc); rect(7, 12, 8, 13, hd); put(8, 6, hl)
            if hair in ('long', 'bob'): rect(6, 6, 9, 13 if hair == 'bob' else 19, hc)
        rect(x0 - 3 if gender == 'boy' else x0 - 3, 16, x0 - 1, 23, None) if False else None
    if facing == 'back' and hair != 'hood':
        rect(7, 5, 16, 13, hc); rect(16, 5, 16, 13, hd); rect(8, 13, 15, 13, hd); put(9, 6, hl); put(10, 7, hl)
        if hair in ('long', 'bob'): rect(7, 13, 16, 13 if hair == 'bob' else 19, hc)
    elif facing == 'back':
        rect(8, 5, 15, 14, main); rect(15, 5, 15, 14, md)
    if extra: extra(put, rect, 'front')
    return g


def step(g, side):
    out = [r[:] for r in g]
    cols = range(6, 12) if side == 'L' else range(12, 18)
    for x in cols:
        for y in range(23, 30): out[y][x] = g[y + 1][x]
        out[30][x] = None
    return out


def outline(g, color=OUTLINE):
    h, w = len(g), len(g[0])
    G = [[None] * (w + 2) for _ in range(h + 2)]
    for y in range(h):
        for x in range(w): G[y + 1][x + 1] = g[y][x]
    O = [r[:] for r in G]
    for y in range(h + 2):
        for x in range(w + 2):
            if G[y][x] is None:
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < h + 2 and 0 <= xx < w + 2 and G[yy][xx]:
                        O[y][x] = color; break
    return O


def epx(g):
    h, w = len(g), len(g[0]); out = [[None] * (w * 2) for _ in range(h * 2)]
    get = lambda x, y: g[y][x] if 0 <= x < w and 0 <= y < h else None
    for y in range(h):
        for x in range(w):
            P = g[y][x]; A, B, C, D = get(x, y - 1), get(x + 1, y), get(x - 1, y), get(x, y + 1)
            e = [P] * 4
            if C == A and C != D and A != B: e[0] = A
            if A == B and A != C and B != D: e[1] = B
            if D == C and D != B and C != A: e[2] = C
            if B == D and B != A and D != C: e[3] = D
            out[2 * y][2 * x], out[2 * y][2 * x + 1], out[2 * y + 1][2 * x], out[2 * y + 1][2 * x + 1] = e
    return out


def to_image(g, scale, smooth=True):
    if smooth: g = epx(g); scale = max(1, scale // 2)
    h, w = len(g), len(g[0])
    im = Image.new('RGBA', (w * scale, h * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for y in range(h):
        for x in range(w):
            c = g[y][x]
            if c: d.rectangle([x * scale, y * scale, x * scale + scale - 1, y * scale + scale - 1], fill=c)
    return im


def sprite(g, scale=8, smooth=True):
    return to_image(outline(g), scale, smooth)


# ---------------------------------------------------------------- the Fallen (game rigs, corrupted)
def corrupt(grid, glow):
    gh = colorsys.rgb_to_hsv(*[v / 255 for v in rgb(glow)])
    out = []
    for row in grid:
        r = []
        for c in row:
            if not c: r.append(None); continue
            if c.upper() == OUTLINE: r.append(OUTLINE); continue
            h, s, v = colorsys.rgb_to_hsv(*[v / 255 for v in rgb(c)])
            near = s > 0.5 and min(abs(h - gh[0]), 1 - abs(h - gh[0])) < 0.08
            if near:
                r.append(light(c, 0.15))
            else:
                grey = hx([v * 255 * 0.62] * 3)
                r.append(mix(grey, '#2A1E3A', 0.35))
        out.append(r)
    return out


def aura(im, color, grow=10, blur=9, alpha=150):
    a = im.split()[3].point(lambda p: 255 if p else 0)
    pad = grow + blur * 2
    big = Image.new('L', (im.width + pad * 2, im.height + pad * 2), 0); big.paste(a, (pad, pad))
    big = big.filter(ImageFilter.MaxFilter(grow * 2 + 1)).filter(ImageFilter.GaussianBlur(blur))
    col = Image.new('RGBA', big.size, rgb(color) + (0,)); col.putalpha(big.point(lambda p: p * alpha // 255))
    col.alpha_composite(im, (pad, pad))
    return col


def shard(color, size=7):
    g = [[None] * size for _ in range(size * 2 - 1)]
    m = size // 2
    for y in range(size * 2 - 1):
        half = m - abs(y - (size - 1)) * m // (size - 1)
        for x in range(m - half, m + half + 1): g[y][x] = light(color, 0.45) if x < m else color
    return sprite(g, 4, smooth=False)
