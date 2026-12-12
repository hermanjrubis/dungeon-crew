"""Cute chibi heads + the outfit bodies, squeezed to 'a little taller' proportions (32 x 46, feet on row 44)."""
import json, base64, io, os
import avatar as A, chibi as C, art
from PIL import Image

KEYS = {'skin': '#E01020', 'hair': '#20E030', 'main': '#2040E0', 'trim': '#E0E020', 'pants': '#E020E0', 'boots': '#20E0E0', 'eye': '#F08010', 'acc': '#8010F0', 'hat': '#F01080'}
REG = {v.upper(): [k, []] for k, v in KEYS.items()}
def track(fn, name):
    def f(c, k=0.3):
        r = fn(c, k); src = REG.get(c.upper())
        if src and r.upper() not in REG: REG[r.upper()] = [src[0], src[1] + [[name, k]]]
        return r
    return f
A.OPS['dark'] = track(art.dark, 'dark'); A.OPS['light'] = track(art.light, 'light'); A.SKIN_KEY = KEYS['skin']
C.dark = track(art.dark, 'dark'); C.light = track(art.light, 'light')
K = KEYS; W, H = 32, 46
EYES = ['round', 'sparkle', 'sharp', 'happy', 'sleepy', 'fierce', 'wide']
KEEP = [18, 19, 21, 22, 24, 26, 28, 29, 31, 32, 34, 36, 37, 39, 41, 42, 44, 45, 46]          # old rows -> new rows 26..44
ROWMAP = {o: 26 + i for i, o in enumerate(KEEP)}
def remap(g, scarf=False):
    out = [[None] * W for _ in range(H)]
    rm = dict(ROWMAP)
    if scarf: rm[17] = 25
    for o, n in rm.items():
        if o < len(g): out[n] = list(g[o])
    return out
def pad(g):   # chibi 32x38 layer on the 32x46 canvas
    out = [[None] * W for _ in range(H)]
    for y in range(min(len(g), H)): out[y] = list(g[y])
    return out
def newy(y):
    best = min(KEEP, key=lambda o: abs(o - y)); return ROWMAP[best] + (y - best) * .5
# ---- hair seen from the side (facing right): its own shape per style, not the front view cut in half
LONG_BACK = {'long': 34, 'hime': 33, 'wavy': 32, 'curls': 30, 'drills': 0, 'bob': 25, 'wolf': 27, 'afro': 0, 'braid': 0, 'twintails': 0,
             'ponytail': 0, 'sidetail': 0, 'longtail': 0, 'spacebuns': 0, 'bun': 0, 'pixie': 22, 'fluffy': 23, 'curly': 22, 'messy': 22}
FRINGE = {'bob': 13, 'hime': 13, 'long': 13, 'wavy': 13, 'twintails': 13, 'ponytail': 12, 'sidetail': 13, 'braid': 13, 'pixie': 12, 'curls': 13,
          'drills': 13, 'spacebuns': 12, 'bun': 12, 'longtail': 12, 'swept': 14, 'parted': 12, 'messy': 12, 'fluffy': 12, 'wolf': 13, 'curly': 11,
          'short': 11, 'spiky': 10, 'topknot': 11, 'undercut': 13, 'afro': 11}
def side_hair(style):
    H = C.HEAD
    fb, ff = C.hair_masks(style, 'down')
    outside = {(x, y) for (x, y) in (fb | ff) if (x, y) not in H}
    if style in ('buzz',):
        front = {(x, y) for (x, y) in H if y <= 9 or (x <= 11 and y <= 17)}
        return set(), front
    if style == 'mohawk':
        crest = {(x, y) for x in range(7, 25) for y in range(0, 9) if (x, y) not in H and y >= 2 + abs(x - 15) // 4}
        return set(), crest | {(x, y) for (x, y) in H if y <= 8}
    # the cap over the top of the head, the whole back of the head, and a sideburn in front of the ear
    front = {(x, y) for (x, y) in H if y <= 10 or (y <= 12 and x <= 22) or (x <= 13 and y <= 23) or (x <= 15 and y <= 18 and style not in ('undercut',))}
    # the fringe: strands falling forward over the forehead, longest near the hairline
    fl = FRINGE.get(style, 12)
    for x in range(17, 28):
        drop = fl - max(0, x - 24)          # shorter right at the front of the face
        for y in range(9, drop + 1):
            if (x, y) in H and not (y >= 12 and x >= 23 and (x + y) % 3 == 0): front.add((x, y))
    if style in ('spiky', 'messy'):         # spikes sweep up and back
        for sx in (8, 12, 16, 20, 24):
            for k in range(4): front |= {(sx - k, 6 - k), (sx - k + 1, 6 - k)}
    if style == 'swept':                     # a long forelock swept forward
        for y in range(9, 16): front |= {(27, y), (28, y)} if y < 14 else set()
    back = set()
    lb = LONG_BACK.get(style, 22)
    if lb:   # hair hanging down behind
        for y in range(12, lb + 1):
            x1 = 15 if y < 25 else 14
            for x in range(3 if lb > 26 else 4, x1 + 1):
                if lb > 26 and y == lb and (x % 3 == 0): continue
                back.add((x, y))
    if style == 'afro':
        back |= C.ellipse_mask(14, 11, 15.5, 12.5)
        front |= {(x, y) for (x, y) in C.ellipse_mask(15, 9, 14, 9) if y <= 11}
    # tails, buns and braids hang behind the head (mirrored to the back side), volume on top stays on top
    for (x, y) in outside:
        if style in ('afro',): continue
        nx = 31 - x if x >= 16 else x
        if y < 6 and style in ('bun', 'topknot', 'spacebuns', 'fluffy', 'curly', 'wolf', 'messy', 'spiky'): nx = min(x, 31 - x) + 2
        back.add((nx, y))
    return back, front

layers, hands = {}, {}
C_ = {'main': K['main'], 'trim': K['trim'], 'pants': K['pants'], 'boots': K['boots'], 'skin': K['skin'], 'acc': K['acc']}
for gender in ('boy', 'girl'):
    for fc in ('down', 'side', 'up'):
        for f in range(4):
            g, P = A.body_layer(gender, fc, f, K['skin']); layers[f'body|{gender}|{fc}|{f}'] = remap(g)
            hx, hy = P['_hand']; hands[f'{gender}|{fc}|{f}'] = [round(hx, 1), round(newy(hy), 1)]
            for fit in (A.BOY_FITS if gender == 'boy' else A.GIRL_FITS):
                layers[f'fit|{gender}|{fit}|{fc}|{f}'] = remap(A.outfit_layer(gender, fit, fc, f, C_))
for fc in ('down', 'side', 'up'):
    for kind in ('cape', 'scarf'):
        for f in range(4):
            b, fr = A.acc_layers(kind, fc, f, C_)
            mid = kind == 'scarf' or fc == 'up'
            layers[f'accB|{kind}|{fc}|{f}'] = remap(b, kind == 'scarf')
            layers[(f'accM|{kind}|{fc}|{f}' if mid else f'accF|{kind}|{fc}|{f}')] = remap(fr, kind == 'scarf')
    # the cute head parts
    hf = 'up' if fc == 'up' else 'down'
    for hair in C.HAIR_STYLES:
        back, front = side_hair(hair) if fc == 'side' else C.hair_masks(hair, hf)
        g = C.blank()
        if back: C.shade_fill(g, back, C.dark(K['hair'], .12), hl=K['hair'], sh=C.dark(K['hair'], .3), deep=C.dark(K['hair'], .45))
        layers[f'hairB|{hair}|{fc}'] = pad(g)
        g = C.blank()
        shine = [(x, 6 + abs(x - 13) // 3) for x in range(9, 18)] if fc != 'up' else [(x, 9 + abs(x - 16) // 4) for x in range(10, 23)]
        C.shade_fill(g, front, K['hair'], hl=C.light(K['hair'], .22), sh=C.dark(K['hair'], .22), deep=C.dark(K['hair'], .4), shine=shine)
        for x in range(5, 27):
            for y in range(10, 17):
                if (x, y) in front and (x, y + 1) not in front and (x - 1, y + 1) in front and (x + 1, y + 1) in front: g[y][x] = C.dark(K['hair'], .3)
        if fc != 'up':
            for x in range(6, 26):
                for y in range(12, 20):
                    if (x, y) in C.HEAD and (x, y) not in front and (x, y - 1) in front and not (14 <= y <= 19 and 7 <= x <= 24): g[y][x] = C.dark(K['skin'], .12)
        layers[f'hairF|{hair}|{fc}'] = pad(g)
    g = C.blank(); C.shade_fill(g, C.HEAD, K['skin'], hl=C.light(K['skin'], .12), sh=C.dark(K['skin'], .14), deep=C.dark(K['skin'], .26))
    if fc == 'side': g[18][27] = g[18][28] = K['skin']; g[19][27] = C.dark(K['skin'], .14)   # a little nose, so the face reads as a profile
    layers[f'head|{fc}'] = pad(g)
    if fc != 'up':
        for es in EYES:
            g = C.blank(); C.eyes(g, es, K['eye'], K['skin'], 'down')
            if fc == 'side':   # facing right: only the near eye, moved toward the front of the face, plus one cheek and the mouth
                # the eye sits a little back from the front of the face, the cheek under it, the mouth at the front
                s2 = C.blank()
                for y in range(C.H):
                    for x in range(17, C.W):
                        if g[y][x] and y < 21 and x + 1 < C.W: s2[y][x + 1] = g[y][x]
                s2[21][19] = g[21][22]; s2[21][20] = g[21][23]; s2[22][24] = g[21][15]; s2[22][25] = g[21][16]
                g = s2
            layers[f'eyes|{es}|{fc}'] = pad(g)
        g = C.blank(); bm = C.ellipse_mask(16, 23.5, 8, 4.5) - C.rect_mask(0, 0, C.W, 19); C.shade_fill(g, bm, K['hair']); layers[f'beard|{fc}'] = pad(g)
    for hat in C.HATS[1:]:
        hm, band, extra = C.hat_mask(hat, fc)
        if hat == 'helmet' and fc != 'down': hm = {(x, y) for (x, y) in hm if not (y >= 13 and 15 <= x <= 16)}   # nose guard only from the front
        g = C.blank(); C.shade_fill(g, hm, K['hat'])
        if band: C.shade_fill(g, band, C.dark(K['hat'], .25) if hat != 'cap' else C.dark(K['hat'], .15))
        if extra: C.shade_fill(g, extra, {'crown': '#E8405A', 'flower': '#F2C14E', 'helmet': '#F4F0E8'}.get(hat, '#F4F0E8'))
        if hat == 'cat':
            for (x, y) in ((8, 4), (8, 5), (24, 4), (24, 5)): g[y][x] = '#F0A0B8'
        layers[f'hat|{hat}|{fc}'] = pad(g)
    # face extras: glasses, an eye patch, a cloth mask (fixed colors)
    if fc != 'up':
        side = fc == 'side'
        g = C.blank()
        for ex in ((20,) if side else (7, 18)):
            for x in range(ex, ex + 7):
                for y in range(13, 20):
                    if x in (ex, ex + 6) or y in (13, 19): g[y][x] = '#2A2230'
            if not side: pass
        if not side:
            for x in (14, 15, 16, 17): g[15][x] = '#2A2230'
        else:
            for x in range(13, 20): g[15][x] = '#2A2230'
        layers[f'face|glasses|{fc}'] = pad(g)
        g = C.blank()
        if not side:
            C.shade_fill(g, C.ellipse_mask(10.5, 16.5, 4, 3.4), '#2A2230')
            for i in range(0, 14): g[max(0, 12 - i // 2)][13 + i] = '#2A2230'
            for i in range(0, 4): g[13 + i // 2][6 - i // 2] = '#2A2230'
        else:
            for x in range(8, 27): g[12 - (x - 8) // 6][x] = '#2A2230'
        layers[f'face|eyepatch|{fc}'] = pad(g)
        g = C.blank()
        mask = {(x, y) for (x, y) in C.HEAD if y >= 20 and (not side or x >= 14)}
        C.shade_fill(g, mask, '#3A3446', hl='#4A4458', sh='#2A2230')
        layers[f'face|mask|{fc}'] = pad(g)
layers = {k: v for k, v in layers.items() if any(c for r in v for c in r)}
names = sorted(layers); cols = 32; rows = (len(names) + cols - 1) // cols
atlas = Image.new('RGBA', (cols * W, rows * H), (0, 0, 0, 0)); index = {}
for i, n in enumerate(names):
    atlas.alpha_composite(A.to_img(layers[n]), (i % cols * W, i // cols * H)); index[n] = i
b = io.BytesIO(); atlas.save(b, 'PNG', optimize=True)
ws = Image.new('RGBA', (24 * len(A.WEAPON_NAMES), 24), (0, 0, 0, 0)); piv = {}
for i, n in enumerate(A.WEAPON_NAMES):
    g, p = A.weapon(n); ws.alpha_composite(A.to_img(g), (i * 24, 0)); piv[n] = [i, p[0] + .5, p[1] + .5]
bw = io.BytesIO(); ws.save(bw, 'PNG')
out = {'atlas': base64.b64encode(b.getvalue()).decode(), 'cols': cols, 'w': W, 'h': H, 'index': index, 'keys': REG, 'hands': hands,
       'weapons': base64.b64encode(bw.getvalue()).decode(), 'wpiv': piv,
       'boyHair': C.BOY_HAIR, 'girlHair': C.GIRL_HAIR, 'boyFits': A.BOY_FITS, 'girlFits': A.GIRL_FITS,
       'eyes': EYES, 'hats': C.HATS, 'faces': C.FACES, 'accs': ['none', 'cape', 'scarf']}
json.dump(out, open('avatar.json', 'w'))
print(len(names), 'layers', atlas.size, os.path.getsize('avatar.json'), 'bytes json', len(REG), 'keys')
