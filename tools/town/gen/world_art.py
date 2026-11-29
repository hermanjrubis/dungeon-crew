"""Detailed pixel art for the Eldmere overworld: trees, houses, props and ground decoration.
Everything is drawn straight into the ground (under the player) or the overlay (above the player)."""
import math, random as _r
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from art import rgb, mix, dark, light

OUT = '#14101C'


def box(d, x0, y0, x1, y1, c): d.rectangle([x0, y0, x1, y1], fill=c)
def px(d, x, y, c): d.point((x, y), fill=c)


def soft_shadow(img, x0, y0, x1, y1, a=90, blur=4):
    w, h = x1 - x0 + blur * 4, y1 - y0 + blur * 4
    sh = Image.new('RGBA', (w, h), (0, 0, 0, 0)); ImageDraw.Draw(sh).rectangle([blur * 2, blur * 2, w - blur * 2, h - blur * 2], fill=(10, 6, 16, a))
    sh = sh.filter(ImageFilter.GaussianBlur(blur)); img.alpha_composite(sh, (max(0, x0 - blur * 2), max(0, y0 - blur * 2)))


# ---------------------------------------------------------------- trees (sprites made once, stamped many times)
OAK = ['#13241A', '#1C4227', '#285A31', '#36703C', '#4E8C48', '#76B45C']
PINE = ['#0F1E18', '#173A2C', '#1F4C36', '#2A6242', '#3E7E52', '#5E9E64']


def oak_sprite(seed, big):
    rng = _r.Random(seed); W, H = (52, 46) if big else (44, 40)
    cx, cy = W / 2, H / 2 + 2; R = 17 if big else 14
    blobs = [(cx, cy + 2, R), (cx - R * .62, cy + 3, R * .66), (cx + R * .62, cy + 3, R * .66), (cx, cy - R * .55, R * .72), (cx - R * .45, cy - R * .4, R * .55), (cx + R * .45, cy - R * .38, R * .55)]
    blobs = [(x + rng.uniform(-1.5, 1.5), y + rng.uniform(-1.5, 1.5), r * rng.uniform(.9, 1.08)) for x, y, r in blobs]
    yy, xx = np.mgrid[0:H, 0:W] + .5
    inside = np.zeros((H, W), bool); lit = np.full((H, W), 9.0)
    for bx, by, r in blobs:
        d = ((xx - bx) ** 2 + (yy - by) ** 2) / r ** 2; m = d <= 1; inside |= m
        v = ((xx - bx) * .55 + (yy - by) * .85) / r        # each leaf clump is lit from the upper left
        lit = np.where(m, np.minimum(lit, v + (d > .75) * .15), lit)
    g = ((xx - cx) * .4 + (yy - cy) * .9) / R            # the whole crown darkens toward the bottom right
    tone = lit * .7 + g * .5 + np.array([[rng.uniform(-.12, .12) for _ in range(W)] for _ in range(H)])
    im = np.zeros((H, W, 4), np.uint8)
    cols = [rgb(c) for c in OAK]
    idx = np.select([tone > .75, tone > .3, tone > -.15, tone > -.55, True], [1, 2, 3, 4, 5])
    for k in range(1, 6): im[(idx == k) & inside] = cols[k] + (255,)
    # outline
    edge = np.zeros_like(inside)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): edge |= np.roll(np.roll(inside, dy, 0), dx, 1)
    im[edge & ~inside] = cols[0] + (255,)
    # a few berries or blossoms on some trees
    if rng.random() < .3:
        c = rng.choice([(229, 83, 75), (244, 230, 160), (229, 143, 184)])
        for _ in range(7):
            y, x = rng.randrange(H), rng.randrange(W)
            if inside[y, x] and idx[y, x] in (2, 3, 4): im[y, x] = c + (255,)
    return Image.fromarray(im, 'RGBA')


def pine_sprite(seed, big):
    rng = _r.Random(seed); W, H = (40, 56) if big else (34, 48)
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); p = im.load(); cx = W / 2
    tiers = 4; inside = set(); shade = {}
    for t in range(tiers):
        top = 2 + t * (H - 8) / tiers * .78; bot = top + (H - 8) / tiers * 1.25; half = (W / 2 - 2) * (.45 + .55 * (t + 1) / tiers)
        for y in range(int(top), int(bot)):
            k = (y - top) / (bot - top); hw = half * k
            for x in range(W):
                dx = x + .5 - cx
                if abs(dx) <= hw - (1 if (x + y + t) % 4 == 0 and k > .85 else 0):
                    inside.add((x, y)); shade[(x, y)] = dx / max(1, hw) * .8 + k * .5 + rng.uniform(-.15, .15)
    cols = [rgb(c) + (255,) for c in PINE]
    for (x, y) in inside:
        v = shade[(x, y)]
        p[x, y] = cols[1] if v > .9 else cols[2] if v > .45 else cols[3] if v > 0 else cols[4] if v > -.5 else cols[5]
        if (x, y + 1) not in inside: p[x, y] = cols[1]
    for y in range(H):
        for x in range(W):
            if (x, y) not in inside and any((x + a, y + b) in inside for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))): p[x, y] = cols[0]
    return im


OAKS = [oak_sprite(i, False) for i in range(6)] + [oak_sprite(i + 50, True) for i in range(3)]
PINES = [pine_sprite(i, False) for i in range(4)] + [pine_sprite(i + 50, True) for i in range(2)]


def draw_trees(ground, overlay, trees):
    G = ImageDraw.Draw(ground)
    shadow = Image.new('RGBA', ground.size, (0, 0, 0, 0)); S = ImageDraw.Draw(shadow)
    for px_, py_, big, kind in trees: S.ellipse([px_ - 16, py_ - 4, px_ + 18, py_ + 7], fill=(10, 6, 16, 100))
    ground.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(1.5)))
    for i, (px_, py_, big, kind) in enumerate(sorted(trees, key=lambda t: t[1])):
        # trunk with roots and bark
        box(G, px_ - 4, py_ - 16, px_ + 3, py_ + 1, OUT); box(G, px_ - 3, py_ - 16, px_ + 2, py_, '#6A4426'); box(G, px_ - 3, py_ - 16, px_ - 2, py_, '#8A5E36'); box(G, px_ + 1, py_ - 16, px_ + 2, py_, '#4A2E1A')
        for y in range(py_ - 13, py_, 4): px(G, px_, y, '#4A2E1A')
        box(G, px_ - 6, py_ - 1, px_ - 4, py_ + 1, '#5A3A20'); box(G, px_ + 3, py_ - 1, px_ + 5, py_ + 1, '#4A2E1A')
        h = (px_ * 7 + py_ * 13) % 97
        if kind == 'pine':
            sp = PINES[(4 + h % 2) if big else h % 4]; overlay.alpha_composite(sp, (px_ - sp.width // 2, py_ - sp.height - 6))
        else:
            sp = OAKS[(6 + h % 3) if big else h % 6]; overlay.alpha_composite(sp, (px_ - sp.width // 2, py_ - sp.height - 8))


# ---------------------------------------------------------------- houses
def building(ground, overlay, G, O, x0, y0, x1, y1, roof, wall, banners, chimney, moon, style, kind, WINDOWS, CHIMNEYS, LAMPS):
    T = 24; front = y1 - T * 2 + 1; cx = (x0 + x1) // 2
    soft_shadow(ground, x0 + 8, front + 6, x1 + 10, y1 + 6, 95, 4)
    # ---- walls
    if style == 'stone':
        for y in range(front, y1 + 1):
            row = (y - front) // 6; off = 6 if row % 2 else 0
            for x in range(x0, x1 + 1):
                sx, sy = (x - x0 + off) % 12, (y - front) % 6
                n = ((x - x0 + off) // 12 * 7 + row * 13) % 5
                c = wall if n < 2 else light(wall, .07) if n < 4 else dark(wall, .08)
                if sx == 11 or sy == 5: c = dark(wall, .45)
                elif sy == 0: c = light(c, .15)
                px(G, x, y, c)
    else:
        box(G, x0, front, x1, y1, wall)
        if style == 'wood':
            for y in range(front, y1 + 1):
                if (y - front) % 4 == 3: G.line([(x0, y), (x1, y)], fill=dark(wall, .22))
            for x in range(x0 + 7, x1, 17):
                for y in range(front + (x % 3) * 4, y1, 12): px(G, x, y, dark(wall, .3))
            box(G, x0, front, x0 + 3, y1, '#5A3A22'); box(G, x1 - 3, front, x1, y1, '#5A3A22'); box(G, x0, front, x0, y1, '#7A5232')
        else:   # plaster with a timber frame
            for y in range(front, y1, 2):
                for x in range(x0 + (y // 2) % 3, x1, 5): px(G, x, y, light(wall, .06))
            beam = '#5A3A22'
            box(G, x0, front, x1, front + 3, beam); box(G, x0, y1 - 10, x1, y1 - 8, beam)
            xs = list(range(x0, x1 - 2, 26)) + [x1 - 3]
            for i, bx in enumerate(xs):
                box(G, bx, front, bx + 3, y1, beam)
                if i < len(xs) - 1 and i % 2 == 0 and xs[i + 1] - bx > 16:
                    G.line([(bx + 3, y1 - 10), (xs[i + 1], front + 4)], fill=beam, width=3)
    # stone foundation
    for x in range(x0, x1 + 1):
        for y in range(y1 - 5, y1 + 1):
            c = '#6E6878' if ((x - x0 + (3 if y > y1 - 3 else 0)) % 8) else '#4A4552'
            if y == y1 - 5: c = '#8E889A'
            if y == y1 - 2: c = '#4A4552'
            px(G, x, y, c)
    # ---- windows: glowing glass, a cross frame, shutters and a flower box
    nwin = max(1, (x1 - x0) // 52)
    slots = [x0 + (x1 - x0) * (i + .5) / (nwin * 2) for i in range(nwin * 2)]
    slots = [s for s in slots if abs(s - cx) > 20] or [x0 + 14]
    wy = front + 9
    for sx in slots:
        wx = int(sx) - 6
        if kind == 'chapel' and abs(sx - cx) < 60: continue
        box(G, wx - 4, wy - 1, wx - 1, wy + 13, dark(roof, .1)); box(G, wx + 13, wy - 1, wx + 16, wy + 13, dark(roof, .1))   # shutters
        for y in range(wy + 1, wy + 13, 3): G.line([(wx - 4, y), (wx - 1, y)], fill=dark(roof, .35)); G.line([(wx + 13, y), (wx + 16, y)], fill=dark(roof, .35))
        box(G, wx - 1, wy - 2, wx + 13, wy + 14, '#2A1A10'); box(G, wx, wy - 1, wx + 12, wy + 13, '#6A4024')
        glass = 'forge' if kind == 'forge' else 'warm'
        for y in range(wy, wy + 13):
            t = (y - wy) / 12
            c = ('#FFF0B0' if t < .2 else '#F6C860' if t < .65 else '#E8A040') if glass == 'warm' else ('#FFD45E' if t < .3 else '#F28A2A' if t < .7 else '#C8402A')
            G.line([(wx + 1, y), (wx + 11, y)], fill=c)
        G.line([(wx + 6, wy), (wx + 6, wy + 12)], fill='#4A2E1A'); G.line([(wx + 1, wy + 6), (wx + 11, wy + 6)], fill='#4A2E1A')
        px(G, wx + 2, wy + 1, '#FFFFFF'); px(G, wx + 3, wy + 1, '#FFFFFF'); px(G, wx + 2, wy + 2, '#FFFFFF')
        box(G, wx - 2, wy + 14, wx + 14, wy + 15, '#B8B2C4')        # sill
        box(G, wx - 1, wy + 16, wx + 13, wy + 19, '#6A4024'); G.line([(wx - 1, wy + 19), (wx + 13, wy + 19)], fill='#3A2418')
        for i, x in enumerate(range(wx, wx + 13, 2)):
            px(G, x, wy + 15, ['#E5534B', '#F4E6A0', '#E58FB8'][i % 3]); px(G, x + 1, wy + 15, '#4E8A3E')
        WINDOWS.append({'x': wx + 6, 'y': wy + 6, 'r': 30, 'c': [255, 190, 90] if glass == 'warm' else [255, 130, 50], 'k': 'window'})
    # ---- door: framed, rounded top, planks, a step and a lantern
    dw, dh = 16, 24; dx0, dy0 = cx - dw // 2, y1 - 4 - dh
    box(G, dx0 - 3, dy0 - 3, dx0 + dw + 2, y1 - 4, '#8E889A'); box(G, dx0 - 3, dy0 - 3, dx0 + dw + 2, dy0 - 2, '#B8B2C4')
    box(G, dx0 - 1, dy0 - 1, dx0 + dw, y1 - 4, '#2A1A10')
    door = '#7A4A28' if kind != 'chapel' else '#5A4A8A'
    for y in range(dy0, y1 - 4):
        for x in range(dx0, dx0 + dw):
            r = (dx0 + dw / 2 - x - .5) ** 2 / (dw / 2) ** 2 + (max(0, dy0 + 6 - y)) ** 2 / 36
            if y < dy0 + 6 and r > 1: continue
            c = door if (x - dx0) % 4 else dark(door, .3)
            if x == dx0: c = light(door, .2)
            px(G, x, y, c)
    G.line([(dx0, dy0 + 9), (dx0 + dw - 1, dy0 + 9)], fill=dark(door, .4)); G.line([(dx0, y1 - 10), (dx0 + dw - 1, y1 - 10)], fill=dark(door, .4))
    box(G, dx0 + dw - 5, dy0 + 13, dx0 + dw - 4, dy0 + 14, '#F2C14E')
    box(G, dx0 - 5, y1 - 3, dx0 + dw + 4, y1 + 3, '#8E889A'); G.line([(dx0 - 5, y1 - 3), (dx0 + dw + 4, y1 - 3)], fill='#C8C2D4'); G.line([(dx0 - 5, y1 + 3), (dx0 + dw + 4, y1 + 3)], fill='#4A4552')
    lx, ly = dx0 + dw + 6, dy0 + 2
    box(G, lx - 1, ly - 3, lx + 3, ly - 3, '#2A2430'); box(G, lx - 2, ly - 2, lx + 4, ly + 6, '#2A2430'); box(G, lx - 1, ly - 1, lx + 3, ly + 5, '#FFD45E'); px(G, lx, ly, '#FFF6D0')
    LAMPS.append({'x': lx + 1, 'y': ly + 2, 'r': 34, 'c': [255, 200, 110], 'k': 'window'})
    # ---- special touches
    if banners:
        for s in (-36, 36):
            bx = cx + s
            box(G, bx - 6, front + 4, bx + 6, front + 32, OUT); box(G, bx - 5, front + 5, bx + 5, front + 28, '#B8402E'); box(G, bx - 5, front + 5, bx - 4, front + 28, '#D85A48')
            G.polygon([(bx - 5, front + 28), (bx + 5, front + 28), (bx, front + 33)], fill='#B8402E')
            box(G, bx - 2, front + 11, bx + 2, front + 18, '#F2C14E'); px(G, bx, front + 19, '#F2C14E')
            box(G, bx - 7, front + 3, bx + 7, front + 4, '#F2C14E')
    if kind in ('forge', 'library'):   # hanging sign on a bracket
        sx = x0 + 10; sy = front + 2
        box(G, sx, sy, sx + 12, sy + 1, '#2A2430'); box(G, sx + 2, sy + 2, sx + 2, sy + 4, '#2A2430'); box(G, sx + 10, sy + 2, sx + 10, sy + 4, '#2A2430')
        box(G, sx - 1, sy + 5, sx + 13, sy + 15, OUT); box(G, sx, sy + 6, sx + 12, sy + 14, '#C8A86A')
        if kind == 'forge':
            box(G, sx + 2, sy + 8, sx + 10, sy + 9, '#4A4552'); box(G, sx + 4, sy + 10, sx + 8, sy + 12, '#4A4552'); box(G, sx + 1, sy + 8, sx + 2, sy + 8, '#4A4552')
        else:
            box(G, sx + 2, sy + 8, sx + 5, sy + 12, '#3E5A9A'); box(G, sx + 7, sy + 8, sx + 10, sy + 12, '#B8402E'); G.line([(sx + 6, sy + 8), (sx + 6, sy + 13)], fill='#F4F0E8')
    if kind == 'chapel':   # round stained-glass window
        for y in range(front + 6, front + 30):
            for x in range(cx - 13, cx + 14):
                d = ((x - cx) ** 2 + (y - front - 17) ** 2) ** .5
                if d <= 12: px(G, x, y, OUT if d > 11 else ['#7A5AC8', '#3E7AC8', '#E58FB8', '#F2C14E'][int((math.atan2(y - front - 17, x - cx) + 3.15) / 1.58) % 4] if d > 4 else '#FFF2A8')
        WINDOWS.append({'x': cx, 'y': front + 17, 'r': 44, 'c': [190, 160, 255], 'k': 'window'})
    # ---- roof on the overlay: shingles getting darker downward, light ridge, side planes, deep eave
    rx0, rx1, ry0, ry1 = x0 - 5, x1 + 5, y0 - 9, front + 2
    rows = ry1 - ry0
    for y in range(ry0, ry1 + 1):
        k = (y - ry0) / max(1, rows); base = dark(roof, .22 * k) if k > .25 else light(roof, .08 * (1 - k * 4))
        r = (y - ry0 - 4) // 5; off = 4 if r % 2 else 0; sy = (y - ry0 - 4) % 5
        for x in range(rx0, rx1 + 1):
            c = base
            if y >= ry0 + 4:
                sx = (x - rx0 + off) % 8
                if sy == 4: c = dark(base, .35)
                elif sx == 7: c = dark(base, .2)
                elif sx == 0 and sy == 0: c = light(base, .25)
                elif sy == 3 and sx in (2, 3, 4, 5): c = dark(base, .1)
            if x < rx0 + 6: c = light(c, .12)
            if x > rx1 - 6: c = dark(c, .18)
            px(O, x, y, c)
    box(O, rx0, ry0, rx1, ry0 + 2, light(roof, .32)); O.line([(rx0, ry0 + 3), (rx1, ry0 + 3)], fill=dark(roof, .25))
    for x in range(rx0 + 2, rx1 - 1, 10): box(O, x, ry0, x + 1, ry0 + 1, light(roof, .5))
    box(O, rx0, ry1 - 2, rx1, ry1, dark(roof, .5)); O.line([(rx0, ry1 - 3), (rx1, ry1 - 3)], fill=light(roof, .12))
    O.rectangle([rx0, ry0, rx1, ry1], outline=OUT)
    eave = Image.new('RGBA', (rx1 - rx0 + 1, 5), (10, 6, 16, 70)); ground.alpha_composite(eave, (rx0, ry1 + 1))
    if kind == 'guild':   # a dormer with a lit window and a gold crest
        dx = cx - 14; dy = ry0 + 6
        box(O, dx - 2, dy, dx + 30, dy + 22, OUT); box(O, dx - 1, dy + 1, dx + 29, dy + 21, '#D8CCB4'); G2 = O
        O.polygon([(dx - 4, dy + 2), (dx + 14, dy - 8), (dx + 32, dy + 2)], fill=dark(roof, .1), outline=OUT)
        box(O, dx + 8, dy + 6, dx + 20, dy + 18, '#2A1A10'); box(O, dx + 9, dy + 7, dx + 19, dy + 17, '#F6C860'); O.line([(dx + 14, dy + 7), (dx + 14, dy + 17)], fill='#4A2E1A')
        WINDOWS.append({'x': dx + 14, 'y': dy + 12, 'r': 30, 'c': [255, 190, 90], 'k': 'window'})
    if moon:
        O.ellipse([cx - 10, ry0 + 8, cx + 10, ry0 + 28], fill='#FFD45E', outline=OUT); O.ellipse([cx - 3, ry0 + 6, cx + 15, ry0 + 25], fill=dark(roof, .05))
    if chimney:
        chx = x1 - 30
        for y in range(ry0 - 16, ry0 + 12):
            for x in range(chx, chx + 13):
                row = (y - ry0) // 4; c = '#8A5A4A' if ((x - chx + (3 if row % 2 else 0)) % 7) and (y - ry0) % 4 else '#5A3A30'
                if x == chx: c = light(c, .2)
                px(O, x, y, c)
        box(O, chx - 2, ry0 - 19, chx + 14, ry0 - 16, '#6E6878'); O.rectangle([chx - 2, ry0 - 19, chx + 14, ry0 + 12], outline=OUT)
        CHIMNEYS.append({'x': chx + 6, 'y': ry0 - 22})


# ---------------------------------------------------------------- props
def stall(G, O, x0, y0, a):
    T = 24; x1 = x0 + 3 * T - 1
    box(G, x0 + 3, y0 + 21, x1 - 3, y0 + 2 * T - 1, OUT); box(G, x0 + 4, y0 + 22, x1 - 4, y0 + 2 * T - 2, '#8A5A34'); box(G, x0 + 4, y0 + 22, x1 - 4, y0 + 24, '#B87A44')
    for x in range(x0 + 8, x1 - 4, 12): G.line([(x, y0 + 26), (x, y0 + 2 * T - 2)], fill='#6A4024')
    goods = [('#E5534B', '#FF8A7A'), ('#F2C14E', '#FFE68A'), ('#6EB84A', '#A8E07A'), ('#9AD7F0', '#E0F4FF'), ('#E58FB8', '#FFC8E0')]
    for i, (c, h) in enumerate(goods):
        gx = x0 + 9 + i * 12
        for (dx, dy) in ((0, 0), (4, 0), (2, -3)):
            G.ellipse([gx + dx - 2, y0 + 19 + dy, gx + dx + 2, y0 + 23 + dy], fill=c, outline=dark(c, .5)); px(G, gx + dx - 1, y0 + 20 + dy, h)
    for xx in (x0 + 2, x1 - 3): box(O, xx, y0 + 2, xx + 1, y0 + 22, '#5A3A22')
    for i, x in enumerate(range(x0, x1 + 1, 8)):
        c = a if i % 2 == 0 else '#F4F0E8'
        box(O, x, y0, x + 7, y0 + 14, c); box(O, x, y0, x + 7, y0 + 1, light(c, .25))
        O.ellipse([x, y0 + 11, x + 7, y0 + 18], fill=c); px(O, x + 3, y0 + 17, dark(c, .3))
    O.line([(x0, y0), (x1 + 8, y0)], fill=OUT)


def deepwell(ground, G, cx, cy):
    gl = Image.new('RGBA', (120, 100), (0, 0, 0, 0)); ImageDraw.Draw(gl).ellipse([10, 10, 110, 90], fill=(120, 180, 255, 70)); ground.alpha_composite(gl.filter(ImageFilter.GaussianBlur(10)), (cx - 60, cy - 48))
    for r in range(36, 22, -1):
        pass
    for y in range(cy - 30, cy + 34):
        for x in range(cx - 38, cx + 39):
            d = ((x - cx) / 36) ** 2 + ((y - cy - 2) / 30) ** 2; di = ((x - cx) / 24) ** 2 + ((y - cy - 2) / 19) ** 2
            if d > 1 or di <= 1: continue
            ang = math.atan2(y - cy - 2, x - cx); seg = int((ang + math.pi) / (math.pi / 8))
            c = '#7A7484' if seg % 2 else '#6E6878'
            if (ang * 8 / math.pi) % 1 < .12: c = '#3A3640'
            if y < cy - 4 and d > .82: c = light(c, .2)
            if y > cy + 12: c = dark(c, .2)
            px(G, x, y, c)
    G.ellipse([cx - 38, cy - 28, cx + 38, cy + 32], outline=OUT)
    for y in range(cy - 17, cy + 22):
        for x in range(cx - 24, cx + 25):
            di = ((x - cx) / 24) ** 2 + ((y - cy - 2) / 19) ** 2
            if di > 1: continue
            px(G, x, y, mix('#0A0812', '#2A2448', max(0, 1 - di) * .6))
    for i in range(5):   # stairs spiraling down into the dark
        a0 = -2.4 + i * .55
        G.line([(cx + math.cos(a0) * 20, cy + 2 + math.sin(a0) * 15), (cx + math.cos(a0) * 11, cy + 2 + math.sin(a0) * 8)], fill='#4A4560' if i < 3 else '#2A2438', width=3)
    for a in range(8):   # faint runes on the rim
        ang = a * math.pi / 4; rx_, ry_ = cx + math.cos(ang) * 30, cy + 2 + math.sin(ang) * 24
        box(G, rx_ - 1, ry_ - 1, rx_ + 1, ry_ + 1, '#9AD7F0')


def lamp(G, O, px_, py_):
    box(G, px_ - 3, py_ - 1, px_ + 3, py_ + 2, '#2A2430'); box(G, px_ - 2, py_ - 2, px_ + 2, py_ - 1, '#4A4552')
    box(G, px_ - 1, py_ - 20, px_ + 1, py_ - 2, '#2A2430'); px(G, px_ - 1, py_ - 18, '#5A5468')
    box(O, px_ - 5, py_ - 30, px_ + 5, py_ - 20, OUT); box(O, px_ - 4, py_ - 29, px_ + 4, py_ - 21, '#3A3446')
    box(O, px_ - 3, py_ - 28, px_ + 3, py_ - 22, '#FFD45E'); box(O, px_ - 2, py_ - 27, px_, py_ - 25, '#FFF6D0'); O.line([(px_, py_ - 28), (px_, py_ - 22)], fill='#3A3446')
    box(O, px_ - 6, py_ - 32, px_ + 6, py_ - 30, '#2A2430'); px(O, px_, py_ - 33, '#2A2430')


def grotto(ground, G, O, gx, gy):
    rocks = [(gx - 40, gy - 16, 26, 22), (gx + 38, gy - 14, 24, 20), (gx, gy - 30, 40, 24), (gx - 22, gy - 38, 22, 16), (gx + 22, gy - 38, 22, 16)]
    for bx, by, rx, ry in rocks:
        for y in range(int(by - ry), int(by + ry) + 1):
            for x in range(int(bx - rx), int(bx + rx) + 1):
                d = ((x - bx) / rx) ** 2 + ((y - by) / ry) ** 2
                if d > 1: continue
                v = ((x - bx) * .5 + (y - by) * .9) / rx
                c = '#9A94A8' if v < -.45 else '#7A7488' if v < .2 else '#5E586C' if v < .7 else '#4A4458'
                if ((x * 3 + y * 7) % 23 == 0): c = dark(c, .15)
                px(G, x, y, c)
        G.ellipse([bx - rx, by - ry, bx + rx, by + ry], outline=OUT)
        for i in range(7):   # moss on top
            mx, my = bx - rx * .6 + i * rx * .2, by - ry * .85 + (i % 2) * 2
            G.ellipse([mx - 4, my - 2, mx + 4, my + 3], fill='#4E7A3A' if i % 2 else '#6A9A4A')
    for y in range(gy - 12, gy + 27):   # the cave mouth, darker inside
        for x in range(gx - 21, gx + 22):
            d = ((x - gx) / 21) ** 2 + ((y - gy - 4) / 17) ** 2
            if y < gy + 4 and d > 1: continue
            px(G, x, y, mix('#0A0812', '#2A2438', max(0, (y - gy) / 30)))
    G.arc([gx - 22, gy - 13, gx + 22, gy + 21], 180, 360, fill=OUT, width=2)
    for vx in (gx - 14, gx - 4, gx + 8, gx + 16):   # vines hanging over the entrance
        for y in range(gy - 12, gy - 12 + 6 + (vx % 7)): px(G, vx, y, '#4E8A3E'); px(G, vx + (y % 2), y, '#6AA858') if y % 3 == 0 else None


def tent(G, O, x0, y0, x1, y1):
    cx = (x0 + x1) / 2
    G.polygon([(x0 - 2, y1 + 1), (cx, y0 - 2), (x1 + 2, y1 + 1)], fill=OUT)
    G.polygon([(x0, y1), (cx, y0), (x1, y1)], fill='#C89A3E')
    for i in range(1, 5):
        k = i / 5; G.line([(cx, y0), (x0 + (x1 - x0) * k, y1)], fill='#B8862E' if i % 2 else '#E8C26A')
    G.polygon([(cx - 6, y1), (cx, y0 + 18), (cx + 6, y1)], fill='#2A1A10'); G.line([(cx, y0 + 18), (cx - 8, y1)], fill='#E8C26A')
    G.line([(x0, y1), (x0 - 8, y1 + 4)], fill='#C8C0B0'); G.line([(x1, y1), (x1 + 8, y1 + 4)], fill='#C8C0B0')
    box(G, cx - 1, y0 - 6, cx + 1, y0, '#5A3A22'); G.polygon([(cx + 1, y0 - 6), (cx + 9, y0 - 4), (cx + 1, y0 - 2)], fill='#B8402E')


def campfire(G, fx, fy):
    for a in range(8):
        ang = a * math.pi / 4; sx, sy = fx + math.cos(ang) * 11, fy + 5 + math.sin(ang) * 5
        G.ellipse([sx - 3, sy - 2, sx + 3, sy + 2], fill='#7A7484', outline=OUT)
    for a in (.4, 2.1, 3.6, 5.2): G.line([(fx - math.cos(a) * 8, fy + 5 - math.sin(a) * 3), (fx + math.cos(a) * 8, fy + 5 + math.sin(a) * 3)], fill='#5C3B1E', width=3)
    G.polygon([(fx - 7, fy + 4), (fx - 3, fy - 8), (fx, fy - 2), (fx + 3, fy - 13), (fx + 7, fy + 4)], fill='#E0581E')
    G.polygon([(fx - 4, fy + 4), (fx - 1, fy - 4), (fx + 2, fy - 8), (fx + 4, fy + 4)], fill='#FF8A2A'); G.polygon([(fx - 2, fy + 4), (fx + 1, fy - 3), (fx + 2, fy + 4)], fill='#FFE68A')


def pillar(G, O, x0, y1, hgt):
    box(G, x0 + 2, y1 - 9, x0 + 22, y1, OUT); box(G, x0 + 3, y1 - 8, x0 + 21, y1 - 1, '#8E9AB8'); box(G, x0 + 3, y1 - 8, x0 + 21, y1 - 7, '#B8C4DC')
    top = y1 - 9 - hgt * 12
    box(O, x0 + 5, top, x0 + 19, y1 - 8, OUT); box(O, x0 + 6, top + 1, x0 + 18, y1 - 9, '#AAB6D0')
    for x in (x0 + 8, x0 + 12, x0 + 16): O.line([(x, top + 2), (x, y1 - 10)], fill='#8E9AB8')
    box(O, x0 + 6, top + 1, x0 + 7, y1 - 9, '#D0DAEE')
    O.polygon([(x0 + 6, top + 1), (x0 + 11, top + 4), (x0 + 14, top), (x0 + 18, top + 3), (x0 + 18, top + 1)], fill=OUT)
    O.line([(x0 + 13, top + 6), (x0 + 11, top + 12), (x0 + 14, top + 17)], fill='#6E7A98')
    for y in range(top + 3, y1 - 8, 2): px(O, x0 + 6 + (y % 3), y, '#4E8A3E')
    if hgt > 1:
        for y in range(top + 2, top + 10): px(O, x0 + 18 - (y % 2), y, '#6AA858')
    for dx in (-6, 26): G.ellipse([x0 + dx, y1 - 3, x0 + dx + 7, y1 + 2], fill='#8E9AB8', outline=OUT)


def ruin_floor(G, x0, y0, x1, y1):
    for y in range(int(y0), int(y1), 8):
        for x in range(int(x0), int(x1), 12):
            if ((x // 12) * 5 + (y // 8) * 3) % 7 == 0: continue
            G.rectangle([x, y, x + 11, y + 7], fill='#8E9AB8' if (x + y) % 3 else '#7A86A4', outline='#5E6A88')


def fence(G, O, x, y, orient):
    if orient == 'h':
        for rail in (8, 14): box(G, x, y + rail, x + 23, y + rail + 1, '#8A5A34'); G.line([(x, y + rail), (x + 23, y + rail)], fill='#B87A44')
        box(G, x + 1, y + 4, x + 4, y + 20, OUT); box(G, x + 2, y + 5, x + 3, y + 19, '#9A6A3E')
    else:
        box(G, x + 10, y, x + 13, y + 23, '#8A5A34'); G.line([(x + 10, y), (x + 10, y + 23)], fill='#B87A44')
        box(G, x + 9, y + 2, x + 14, y + 6, OUT); box(G, x + 10, y + 3, x + 13, y + 5, '#9A6A3E')


def prop(G, O, px_, py_, kind):
    if kind in ('barrels', 'barrel'):
        for i, (dx, dy) in enumerate(((-6, 0), (5, -2))):
            bx, by = px_ + dx, py_ + dy
            box(G, bx - 6, by - 15, bx + 6, by, OUT); box(G, bx - 5, by - 14, bx + 5, by - 1, '#8A5A34'); box(G, bx - 5, by - 14, bx - 3, by - 1, '#B87A44')
            for hy in (by - 12, by - 4): G.line([(bx - 5, hy), (bx + 5, hy)], fill='#4A4552')
            G.ellipse([bx - 5, by - 16, bx + 5, by - 12], fill='#6A4024', outline=OUT)
    elif kind in ('crate', 'crates'):
        for dx, dy in (((0, 0),) if kind == 'crate' else ((-6, 0), (6, 0), (0, -11))):
            bx, by = px_ + dx, py_ + dy
            box(G, bx - 7, by - 13, bx + 6, by, OUT); box(G, bx - 6, by - 12, bx + 5, by - 1, '#A86E3C'); box(G, bx - 6, by - 12, bx + 5, by - 11, '#C88E54')
            G.line([(bx - 6, by - 12), (bx + 5, by - 1)], fill='#7A4A28'); G.line([(bx - 6, by - 1), (bx + 5, by - 12)], fill='#7A4A28')
    elif kind == 'hay':
        G.ellipse([px_ - 11, py_ - 12, px_ + 11, py_ + 2], fill=OUT); G.ellipse([px_ - 10, py_ - 11, px_ + 10, py_ + 1], fill='#E0B84A')
        for x in range(px_ - 8, px_ + 9, 3): G.line([(x, py_ - 9), (x + 1, py_ - 1)], fill='#B8902E')
        G.ellipse([px_ - 7, py_ - 10, px_ + 1, py_ - 6], fill='#F4D870')
    elif kind == 'anvil':
        box(G, px_ - 5, py_ - 6, px_ + 5, py_, '#6A4024'); box(G, px_ - 9, py_ - 12, px_ + 9, py_ - 7, OUT); box(G, px_ - 8, py_ - 11, px_ + 8, py_ - 8, '#5A5868'); box(G, px_ - 8, py_ - 11, px_ + 8, py_ - 11, '#9A98A8')
        G.polygon([(px_ + 8, py_ - 11), (px_ + 13, py_ - 10), (px_ + 8, py_ - 9)], fill='#5A5868')


def bench(G, px_, py_):
    box(G, px_ - 11, py_ - 8, px_ + 11, py_ - 4, OUT); box(G, px_ - 10, py_ - 7, px_ + 10, py_ - 5, '#9A6A3E'); G.line([(px_ - 10, py_ - 7), (px_ + 10, py_ - 7)], fill='#C88E54')
    for lx in (px_ - 8, px_ + 7): box(G, lx, py_ - 4, lx + 1, py_, '#4A2E1A')
    box(G, px_ - 11, py_ - 14, px_ + 11, py_ - 11, OUT); box(G, px_ - 10, py_ - 13, px_ + 10, py_ - 12, '#8A5A34')


def planter(G, O, px_, py_):
    box(G, px_ - 9, py_ - 8, px_ + 9, py_, OUT); box(G, px_ - 8, py_ - 7, px_ + 8, py_ - 1, '#8E889A'); box(G, px_ - 8, py_ - 7, px_ + 8, py_ - 7, '#B8B2C4')
    O.ellipse([px_ - 10, py_ - 20, px_ + 10, py_ - 6], fill=OUT); O.ellipse([px_ - 9, py_ - 19, px_ + 9, py_ - 7], fill='#3A7040'); O.ellipse([px_ - 7, py_ - 18, px_ + 3, py_ - 11], fill='#5A9A50')
    for i, (dx, dy) in enumerate(((-5, -15), (2, -17), (5, -12), (-2, -11), (-6, -10))):
        c = ['#E5534B', '#F4E6A0', '#E58FB8', '#9AD7F0', '#F4F0FF'][i]
        box(O, px_ + dx - 1, py_ + dy - 1, px_ + dx + 1, py_ + dy + 1, c); px(O, px_ + dx, py_ + dy, '#F2C14E')


def scarecrow(G, O, px_, py_):
    box(G, px_ - 1, py_ - 20, px_ + 1, py_, '#5C3B1E')
    box(O, px_ - 12, py_ - 22, px_ + 12, py_ - 20, '#6A4024')
    box(O, px_ - 6, py_ - 24, px_ + 6, py_ - 10, OUT); box(O, px_ - 5, py_ - 23, px_ + 5, py_ - 11, '#B8402E'); box(O, px_ - 1, py_ - 23, px_ + 1, py_ - 11, '#3E6AB8')
    O.ellipse([px_ - 5, py_ - 33, px_ + 5, py_ - 23], fill='#E0C890', outline=OUT); px(O, px_ - 2, py_ - 29, OUT); px(O, px_ + 2, py_ - 29, OUT)
    O.polygon([(px_ - 9, py_ - 32), (px_ + 9, py_ - 32), (px_ + 3, py_ - 40), (px_ - 4, py_ - 38)], fill='#8A6A3A', outline=OUT)
    for dx in (-13, -12, 12, 13): px(O, px_ + dx, py_ - 19, '#E0B84A')


def signpost(G, px_, py_):
    box(G, px_ - 2, py_ - 18, px_ + 1, py_ + 2, OUT); box(G, px_ - 1, py_ - 17, px_, py_ + 1, '#7A4A28')
    G.polygon([(px_ - 12, py_ - 20), (px_ + 8, py_ - 20), (px_ + 13, py_ - 16), (px_ + 8, py_ - 12), (px_ - 12, py_ - 12)], fill='#C89A5E', outline=OUT)
    G.polygon([(px_ + 11, py_ - 11), (px_ - 9, py_ - 11), (px_ - 14, py_ - 7), (px_ - 9, py_ - 3), (px_ + 11, py_ - 3)], fill='#B8864E', outline=OUT)
    for y, x0, x1 in ((py_ - 17, px_ - 9, px_ + 6), (py_ - 15, px_ - 9, px_ + 3), (py_ - 8, px_ - 6, px_ + 8), (py_ - 6, px_ - 6, px_ + 4)): G.line([(x0, y), (x1, y)], fill='#6A4024')


def bridge_rails(G, O, x0, y0, x1, y1):
    for x in range(x0, x1 + 1, 12):
        box(G, x, y0 - 3, x + 2, y0 + 2, OUT); box(G, x, y1 - 2, x + 2, y1 + 3, OUT)
    G.line([(x0, y0 - 2), (x1, y0 - 2)], fill='#7A4A28', width=2); G.line([(x0, y1 + 1), (x1, y1 + 1)], fill='#7A4A28', width=2)


# ---------------------------------------------------------------- water life and paths
def water_life(G, water, deep, PW, PH, rnd):
    w = np.array(water) > 0; dp = np.array(deep) > 0
    ys, xs = np.nonzero(dp)
    for _ in range(70):   # lily pads in the lake (not the river)
        i = rnd.randrange(len(xs)); x, y = int(xs[i]), int(ys[i])
        if not (24 * 28 < x < 24 * 50 and y > 24 * 47): continue
        G.ellipse([x - 5, y - 3, x + 5, y + 3], fill='#3E7A3A', outline='#1E3A22'); G.line([(x, y), (x + 4, y - 2)], fill='#2E5A2E')
        if rnd.random() < .3: box(G, x - 2, y - 3, x, y - 2, '#F0A0C0'); px(G, x - 1, y - 3, '#FFE6F0')
    sh = np.array(water.filter(ImageFilter.MaxFilter(9))) > 0
    ring = sh & ~w; ys, xs = np.nonzero(ring)
    for _ in range(170):   # reeds on the shore
        i = rnd.randrange(len(xs)); x, y = int(xs[i]), int(ys[i])
        for k in range(rnd.randint(2, 4)):
            rx = x + rnd.randint(-3, 3); h = rnd.randint(5, 9)
            G.line([(rx, y), (rx, y - h)], fill='#4E7A3A'); box(G, rx, y - h - 3, rx + 1, y - h, '#7A4A28')


def path_details(G, paths, rnd):
    p = np.array(paths) > 0; ys, xs = np.nonzero(p)
    for _ in range(1800):
        i = rnd.randrange(len(xs)); x, y = int(xs[i]), int(ys[i])
        c = rnd.choice(['#B8A07A', '#7A6248', '#A89070', '#C8B48A'])
        px(G, x, y, c); px(G, x + 1, y, dark(c, .2))


def decorate(ground, G, blocked, FOREST, paths, plaza, water, MW, MH, T, rnd):
    pa, pl, wa = np.array(paths) > 0, np.array(plaza) > 0, np.array(water) > 0
    def open_at(x, y):
        tx_, ty_ = x // T, y // T
        return 0 <= tx_ < MW and 0 <= ty_ < MH and not blocked[ty_][tx_] and not pa[y, x] and not pl[y, x] and not wa[y, x]
    PW, PH = MW * T, MH * T
    # soft light and dark patches across the grass so it does not look tiled
    small = np.array(Image.fromarray((np.random.RandomState(4).rand(MH // 2, MW // 2) * 255).astype(np.uint8)).resize((PW, PH), Image.BICUBIC)).astype(np.float32) / 255
    arr = np.array(ground).astype(np.float32)
    grassy = (~pa) & (~pl) & (~wa) & (arr[..., 1] > arr[..., 0]) & (arr[..., 1] > arr[..., 2])
    k = (.94 + np.round(small * 2) / 2 * .12)[..., None]   # three flat shades: pixel-art friendly and compresses well
    arr[..., :3] = np.where(grassy[..., None], np.clip(arr[..., :3] * k, 0, 255), arr[..., :3])
    ground.paste(Image.fromarray(arr.astype(np.uint8), 'RGBA'))
    G = ImageDraw.Draw(ground)
    # grass tufts
    for _ in range(9000):
        x, y = rnd.randrange(4, PW - 4), rnd.randrange(4, PH - 4)
        if not open_at(x, y): continue
        wood = FOREST[y // T][x // T]
        lo, hi = ('#1E3A22', '#3E6A3A') if wood else ('#2E5A2E', '#6AA858')
        G.line([(x, y), (x - 1, y - 3)], fill=hi); G.line([(x + 1, y), (x + 1, y - 4)], fill=hi); G.line([(x + 2, y), (x + 3, y - 3)], fill=hi); px(G, x + 1, y, lo)
    # flower patches
    for _ in range(170):
        x, y = rnd.randrange(30, PW - 30), rnd.randrange(30, PH - 30)
        if not open_at(x, y) or FOREST[y // T][x // T]: continue
        c = rnd.choice(['#F4E6A0', '#E58FB8', '#9AD7F0', '#F4F0FF', '#E5534B', '#C8A0F0'])
        for _ in range(rnd.randint(4, 9)):
            fx, fy = x + rnd.randint(-12, 12), y + rnd.randint(-8, 8)
            if not open_at(fx, fy): continue
            px(G, fx, fy - 2, '#4E8A3E'); px(G, fx, fy - 1, '#4E8A3E')
            for dx, dy in ((0, -1), (-1, 0), (1, 0), (0, 1)): px(G, fx + dx, fy - 4 + dy, c)
            px(G, fx, fy - 4, '#F2C14E')
    # bushes with berries
    for _ in range(110):
        x, y = rnd.randrange(30, PW - 30), rnd.randrange(30, PH - 30)
        if not (open_at(x, y) and open_at(x - 8, y) and open_at(x + 8, y)): continue
        G.ellipse([x - 9, y - 9, x + 9, y + 2], fill=OUT); G.ellipse([x - 8, y - 8, x + 8, y + 1], fill='#2E5A32'); G.ellipse([x - 7, y - 8, x + 3, y - 2], fill='#4A8044'); G.ellipse([x - 5, y - 7, x - 1, y - 4], fill='#6AA858')
        if rnd.random() < .5:
            for dx, dy in ((-3, -3), (2, -5), (4, -1), (-1, 0)): px(G, x + dx, y + dy, '#E5534B')
    # rocks with moss
    for _ in range(90):
        x, y = rnd.randrange(20, PW - 20), rnd.randrange(20, PH - 20)
        if not open_at(x, y): continue
        r = rnd.randint(3, 6)
        G.ellipse([x - r - 1, y - r, x + r + 1, y + r // 2 + 1], fill=OUT); G.ellipse([x - r, y - r + 1, x + r, y + r // 2], fill='#7A7488'); G.ellipse([x - r + 1, y - r + 1, x, y - 1], fill='#A8A2B8')
        if rnd.random() < .5: G.line([(x - r + 1, y - r + 1), (x + 1, y - r + 1)], fill='#5A9A4A')
    # the forest floor: mushrooms, stumps and fallen logs
    for _ in range(260):
        x, y = rnd.randrange(20, PW - 20), rnd.randrange(20, PH - 20)
        if not open_at(x, y) or not FOREST[y // T][x // T]: continue
        roll = rnd.random()
        if roll < .55:
            for dx in (0, 4):
                box(G, x + dx, y - 3, x + dx + 1, y, '#E8E4DA'); G.ellipse([x + dx - 2, y - 6, x + dx + 3, y - 2], fill='#C8402A', outline=OUT); px(G, x + dx, y - 5, '#FFFFFF')
        elif roll < .8:
            G.ellipse([x - 6, y - 4, x + 6, y + 3], fill=OUT); G.ellipse([x - 5, y - 3, x + 5, y + 2], fill='#7A4A28'); G.ellipse([x - 4, y - 3, x + 4, y], fill='#C8A06A'); G.ellipse([x - 2, y - 2, x + 2, y - 1], fill='#A07A4A')
        else:
            box(G, x - 12, y - 5, x + 12, y + 1, OUT); box(G, x - 11, y - 4, x + 11, y, '#7A4A28'); box(G, x - 11, y - 4, x + 11, y - 3, '#9A6A3E')
            G.ellipse([x + 8, y - 5, x + 13, y + 1], fill='#C8A06A', outline=OUT)
            for mx in (x - 6, x + 1): px(G, mx, y - 5, '#5A9A4A'); px(G, mx + 1, y - 5, '#5A9A4A')
