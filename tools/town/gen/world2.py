"""Eldmere overworld: an organic, explorable map around Hearthhold.
Outputs ground.png, overlay.png (drawn above the player: tree tops, roofs) and world.json
(collision grid, NPCs, signs, entrances, zones) for the walk-around prototype."""
import json, math, random, base64, io
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from maps import T, h32, tile, grass, cobble, rgb, dark, light, mix
from art import avatar, sprite, step, SKINS, HAIR_COLORS, OUTFITS
import numpy as np
import world_art as WA

random.seed(11)
MW, MH = 96, 64
PW, PH = MW * T, MH * T
ground = Image.new('RGBA', (PW, PH))
overlay = Image.new('RGBA', (PW, PH), (0, 0, 0, 0))
blocked = [[False] * MW for _ in range(MH)]
low = [[False] * MW for _ in range(MH)]   # blocked but low (water, stalls, benches...): shots fly over
G = ImageDraw.Draw(ground)
O = ImageDraw.Draw(overlay)

def tx(v): return int(v * T)
def block(x0, y0, x1, y1):
    for y in range(max(0, y0), min(MH, y1 + 1)):
        for x in range(max(0, x0), min(MW, x1 + 1)): blocked[y][x] = True

# ---------------------------------------------------------------- base grass (+ darker forest floor)
def noise(x, y, s=1.0):
    v = 0
    for o, w in ((8, .5), (4, .3), (2, .2)):
        x0, y0 = int(x / o), int(y / o); fx, fy = x / o - x0, y / o - y0
        a, b = h32(x0, y0, o), h32(x0 + 1, y0, o); c, d = h32(x0, y0 + 1, o), h32(x0 + 1, y0 + 1, o)
        v += w * ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy)
    return v

def forest_floor(x, y, v):
    n = h32(x // 2 + v * 13, y // 2, 41)
    c = '#2E5230' if n < 0.35 else '#335834' if n < 0.85 else '#3A6038'
    if h32(x, y, 70 + v) < 0.03: c = '#4E7A44'
    return c

GR = [tile(grass, v) for v in range(4)]
FF = [tile(forest_floor, v) for v in range(3)]
FOREST = [[False] * MW for _ in range(MH)]
for y in range(MH):
    for x in range(MW):
        edge = min(x, y, MW - 1 - x, MH - 1 - y)
        wood = (4 <= x <= 26 and 4 <= y <= 30 and noise(x, y) > 0.38) or edge < 3 + int(noise(x * 2, y * 2) * 3)
        FOREST[y][x] = wood
        n = h32(x, y, 5)
        ground.paste(FF[int(n * 3)] if wood else GR[0 if n < .5 else 1 if n < .75 else 2 if n < .93 else 3], (x * T, y * T))

# ---------------------------------------------------------------- masks drawn in pixels (organic shapes)
def mask(): return Image.new('L', (PW, PH), 0)

def apply(mk, texture_fn, rim=None, rim_grow=0):
    if rim:
        r = mk.filter(ImageFilter.MaxFilter(rim_grow * 2 + 1))
        ground.paste(Image.new('RGBA', (PW, PH), rgb(rim) + (255,)), (0, 0), ImageChops.subtract(r, mk))
    tex = Image.new('RGBA', (PW, PH))
    for y in range(0, PH, T):
        for x in range(0, PW, T): tex.paste(texture_fn(x // T, y // T), (x, y))
    ground.paste(tex, (0, 0), mk)

def poly_line(d, pts, w):
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = int(math.hypot(x1 - x0, y1 - y0) / 4) + 1
        for i in range(n + 1):
            x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
            d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=255)

# water: river + Mirror Lake
water = mask(); W = ImageDraw.Draw(water)
river = [(tx(66 + 3 * math.sin(i / 6.5)), tx(i)) for i in range(-2, MH + 3)]
poly_line(W, river, tx(2.6))
W.ellipse([tx(31), tx(47), tx(49), tx(60)], fill=255); W.ellipse([tx(28), tx(51), tx(38), tx(59)], fill=255)
SAND = tile(lambda x, y: '#D8C48A' if h32(x, y, 3) < 0.8 else '#C8B47A')
sand = water.filter(ImageFilter.MaxFilter(tx(0.6) * 2 + 1))
ground.paste(SAND, (0, 0)) if False else None
sandtex = Image.new('RGBA', (PW, PH))
for y in range(0, PH, T):
    for x in range(0, PW, T): sandtex.paste(SAND, (x, y))
ground.paste(sandtex, (0, 0), sand)
deep = water.filter(ImageFilter.MinFilter(tx(0.8) * 2 + 1))
wt = Image.new('RGBA', (PW, PH)); wd = ImageDraw.Draw(wt)
wd.rectangle([0, 0, PW, PH], fill='#3A78B0')
for i in range(2600):
    x, y = random.randrange(PW), random.randrange(PH); wd.line([(x, y), (x + random.randint(3, 7), y)], fill='#5E9ACC')
ground.paste(wt, (0, 0), water)
ground.paste(Image.new('RGBA', (PW, PH), rgb('#2E6498') + (255,)), (0, 0), deep)
foam = ImageChops.subtract(water, water.filter(ImageFilter.MinFilter(5)))
shallow = ImageChops.subtract(water, water.filter(ImageFilter.MinFilter(13)))
ground.paste(Image.new('RGBA', (PW, PH), rgb('#4E8EC4') + (255,)), (0, 0), shallow)
ground.paste(Image.new('RGBA', (PW, PH), rgb('#CDE6F6') + (255,)), (0, 0), foam)
WA.water_life(G, water, deep, PW, PH, random)

# paths (dirt) and the town plaza (cobble)
paths = mask(); P = ImageDraw.Draw(paths)
roads = [
    [(36, 35), (30, 35), (25, 32), (20, 26), (15, 20), (12, 14)],          # west: into Whisperwood, to Mossy Grotto
    [(48, 24), (48, 19), (49, 15)],                                          # north: up to Starfall Hill stairs
    [(60, 35), (64, 35), (70, 34), (76, 33)],                                # east: over the river to the farm
    [(76, 33), (77, 35), (85, 35), (89, 34), (96, 34)],                                # the East Road out of town (closed by a rockslide)
    [(48, 45), (47, 48), (45, 51)],                                          # south: to the lake dock
    [(30, 35), (26, 40), (21, 45)],                                          # to the Delvers' camp
    [(52, 45), (58, 50), (66, 52), (76, 53), (82, 52)],                      # south-east: to the old ruins
]
for r in roads: poly_line(P, [(tx(x + .5), tx(y + .5)) for x, y in r], tx(1.7))
paths = ImageChops.subtract(paths, sand)   # no dirt under the bridges: roads stop at the river bank
DIRT = tile(lambda x, y: '#9A7A52' if h32(x // 2, y // 2, 9) < 0.6 else '#8A6C48' if h32(x, y, 2) < .9 else '#B08C60')
dirt_edge = paths.filter(ImageFilter.MaxFilter(5))
ground.paste(Image.new('RGBA', (PW, PH), rgb('#6E5638') + (255,)), (0, 0), ImageChops.subtract(dirt_edge, paths))
dt = Image.new('RGBA', (PW, PH))
for y in range(0, PH, T):
    for x in range(0, PW, T): dt.paste(DIRT, (x, y))
ground.paste(dt, (0, 0), paths)
WA.path_details(G, paths, random)

plaza = mask(); ImageDraw.Draw(plaza).rounded_rectangle([tx(38), tx(31), tx(59), tx(39)], radius=tx(2), fill=255)
ImageDraw.Draw(plaza).rectangle([tx(46.5), tx(24), tx(50.5), tx(45)], fill=255)
CB = [tile(cobble, v) for v in range(3)]
ct = Image.new('RGBA', (PW, PH))
for y in range(MH):
    for x in range(MW): ct.paste(CB[int(h32(x, y, 2) * 3)], (x * T, y * T))
ground.paste(Image.new('RGBA', (PW, PH), rgb('#4A4552') + (255,)), (0, 0), ImageChops.subtract(plaza.filter(ImageFilter.MaxFilter(5)), plaza))
ground.paste(ct, (0, 0), plaza)

# farm soil with crops
for fx0, fy0, fx1, fy1 in ((74, 26, 82, 31), (74, 36, 84, 41)):
    G.rectangle([tx(fx0), tx(fy0), tx(fx1 + 1) - 1, tx(fy1 + 1) - 1], fill='#6A4A2E', outline='#3A2418')
    for y in range(tx(fy0) + 6, tx(fy1 + 1) - 4, 12):
        G.line([(tx(fx0) + 3, y), (tx(fx1 + 1) - 4, y)], fill='#4E341E', width=3)
        for x in range(tx(fx0) + 8, tx(fx1 + 1) - 6, 12):
            c = ['#6EB84A', '#8CD05A', '#E5C24A'][int(h32(x, y, 4) * 3)]
            G.rectangle([x - 2, y - 7, x + 2, y - 3], fill=c); G.point((x, y - 8), fill=light(c, .4))

# ---------------------------------------------------------------- Starfall Hill (raised plateau with cliffs)
hx_, hy_, hrx, hry = tx(48.5), tx(8.5), tx(8), tx(5)
cliff = mask(); C = ImageDraw.Draw(cliff)
C.ellipse([hx_ - hrx, hy_ - hry + 26, hx_ + hrx, hy_ + hry + 26], fill=255)
top = mask(); ImageDraw.Draw(top).ellipse([hx_ - hrx, hy_ - hry, hx_ + hrx, hy_ + hry], fill=255)
rock = Image.new('RGBA', (PW, PH)); RK = ImageDraw.Draw(rock); RK.rectangle([0, 0, PW, PH], fill='#7A6A5A')
for y in range(0, PH, 6): RK.line([(0, y), (PW, y)], fill='#6A5A4C')
for i in range(1500):
    x, y = random.randrange(PW), random.randrange(PH); RK.point((x, y), fill='#8E7E6C')
ground.paste(rock, (0, 0), cliff)
gtop = Image.new('RGBA', (PW, PH))
for y in range(MH):
    for x in range(MW): gtop.paste(GR[int(h32(x, y, 8) * 3)], (x * T, y * T))
ground.paste(gtop, (0, 0), top)
rim = ImageChops.subtract(top, top.filter(ImageFilter.MinFilter(5)))
ground.paste(Image.new('RGBA', (PW, PH), rgb('#8ED08A') + (255,)), (0, 0), rim)
# stairs cut into the south cliff
for i in range(5):
    G.rectangle([tx(47.4), hy_ + hry - 6 + i * 7, tx(49.6), hy_ + hry + i * 7], fill='#A49484' if i % 2 == 0 else '#8E7E6C', outline='#4A3A2E')
for y in range(MH):
    for x in range(MW):
        px, py = x * T + T / 2, y * T + T / 2
        inside = ((px - hx_) / hrx) ** 2 + ((py - hy_) / hry) ** 2
        face = ((px - hx_) / hrx) ** 2 + ((py - hy_ - 26) / hry) ** 2
        ring = 0.78 < inside < 1.25 or (inside >= 1.0 and face <= 1.0)
        if ring and not (47 <= x <= 49 and py > hy_): blocked[y][x] = True

# ---------------------------------------------------------------- water collision + bridges
for y in range(MH):
    for x in range(MW):
        if water.getpixel((x * T + T // 2, y * T + T // 2)) > 0: blocked[y][x] = True; low[y][x] = True
def bridge(y0, xmin, xmax, rows=2):
    """A plank bridge over the river on rows y0..y0+rows-1, just wider than the water there."""
    xs = [x for y in range(y0, y0 + rows) for x in range(xmin, xmax + 1) if water.getpixel((x * T + 12, y * T + 12)) > 0]
    x0, x1 = min(xs) - 1, max(xs) + 1
    L, R, top, bot = tx(x0) + 6, tx(x1 + 1) - 7, tx(y0) + 2, tx(y0 + rows) - 2
    sh = Image.new('RGBA', (PW, PH), (0, 0, 0, 0)); ImageDraw.Draw(sh).rectangle([L + 4, bot, R - 4, bot + 7], fill=(10, 30, 50, 110)); ground.alpha_composite(sh)
    G.rectangle([L, top, R, bot], fill='#9A7A52', outline=WA.OUT)
    for k, x in enumerate(range(L + 1, R, 5)):                      # planks across the walkway
        G.rectangle([x, top + 1, x + 4, bot - 1], fill=['#A8865A', '#9A7A52', '#8E7048'][k % 3]); G.line([(x + 4, top + 1), (x + 4, bot - 1)], fill='#6E5638')
        if k % 4 == 1: G.point((x + 2, top + 5), fill='#5A4430'); G.point((x + 2, bot - 5), fill='#5A4430')
    for yb in (top + 1, bot - 3): G.rectangle([L + 1, yb, R - 1, yb + 2], fill='#6E5638')   # side beams
    for x in range(L, R + 1, 18):                                    # posts and rails: the far rail on the ground, the near rail over the player
        WA.box(G, x, top - 9, x + 3, top + 2, WA.OUT); WA.box(G, x + 1, top - 8, x + 2, top + 1, '#7A4A28')
        WA.box(O, x, bot - 8, x + 3, bot + 3, WA.OUT); WA.box(O, x + 1, bot - 7, x + 2, bot + 2, '#7A4A28')
    G.line([(L, top - 7), (R + 3, top - 7)], fill=WA.OUT, width=3); G.line([(L, top - 7), (R + 3, top - 7)], fill='#9A6A3A', width=1)
    O.line([(L, bot - 6), (R + 3, bot - 6)], fill=WA.OUT, width=3); O.line([(L, bot - 6), (R + 3, bot - 6)], fill='#9A6A3A', width=1)
    for y in range(y0, y0 + rows):
        for x in range(x0, x1 + 1): blocked[y][x] = False; low[y][x] = False
bridge(34, 56, 75)
bridge(52, 56, 75)
# seamless L-shaped wooden dock on the lake connected to the east sandy shore
G.rectangle([tx(44.6), tx(50.0), tx(46.4), tx(54.0)], fill='#9A7A52', outline='#3A2418')
G.rectangle([tx(46.4), tx(50.0), tx(48.85), tx(51.65)], fill='#9A7A52', outline='#3A2418')
G.rectangle([tx(46.3), tx(50.05), tx(46.5), tx(51.6)], fill='#9A7A52')
for y in range(tx(50), tx(54), 6): G.line([(tx(44.6), y), (tx(46.4), y)], fill='#6E5638')
for x in range(tx(46.6), tx(48.85), 6): G.line([(x, tx(50.0)), (x, tx(51.65))], fill='#6E5638')
for y in range(50, 54):
    for x in (45,): blocked[y][x] = False
for (bx, by) in [(46, 50), (47, 50), (46, 51), (47, 51), (48, 51)]:
    blocked[by][bx] = False; low[by][bx] = False

# ---------------------------------------------------------------- objects
def shadow_ellipse(x0, y0, x1, y1, a=90):
    sh = Image.new('RGBA', (PW, PH), (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse([x0, y0, x1, y1], fill=(10, 6, 16, a)); ground.alpha_composite(sh)

trees = []
def tree(x, y, big=False, kind='oak'):
    if blocked[y][x]: return
    px, py = x * T + 12, y * T + 18
    trees.append((px, py, big, kind))
    blocked[y][x] = True

def draw_trees():
    WA.draw_trees(ground, overlay, trees)

# forests: dense in Whisperwood and along the edges; a few lone trees elsewhere
for y in range(1, MH - 1):
    for x in range(1, MW - 1):
        n = h32(x, y, 31)
        if FOREST[y][x] and paths.getpixel((x * T + 12, y * T + 12)) == 0 and n < 0.42:
            tree(x, y, big=n < .12, kind='pine' if h32(x, y, 3) < .45 else 'oak')
        elif not FOREST[y][x] and n < 0.018 and paths.getpixel((x * T + 12, y * T + 12)) == 0 and plaza.getpixel((x * T + 12, y * T + 12)) == 0:
            tree(x, y)

def keep_clear(x0, y0, x1, y1):
    global trees
    trees = [t for t in trees if not (x0 * T <= t[0] <= (x1 + 1) * T and y0 * T <= t[1] <= (y1 + 1) * T)]
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if 0 <= x < MW and 0 <= y < MH and water.getpixel((x * T + 12, y * T + 12)) == 0: blocked[y][x] = False

keep_clear(35, 22, 61, 46)        # town
keep_clear(72, 24, 86, 43)        # farm
keep_clear(84, 31, 95, 37)        # the East Road and the rockslide
keep_clear(17, 42, 25, 48)        # camp
keep_clear(78, 48, 87, 56)        # ruins
keep_clear(9, 9, 15, 15)          # grotto clearing
keep_clear(41, 4, 56, 12)         # hilltop (ring re-blocked below)
for y in range(MH):
    for x in range(MW):
        px, py = x * T + T / 2, y * T + T / 2
        inside = ((px - hx_) / hrx) ** 2 + ((py - hy_) / hry) ** 2
        face = ((px - hx_) / hrx) ** 2 + ((py - hy_ - 26) / hry) ** 2
        if (0.78 < inside < 1.25 or (inside >= 1.0 and face <= 1.0)) and not (47 <= x <= 49 and py > hy_): blocked[y][x] = True

def building(bx, by, bw, bh, roof, wall='#8A6A4A', banners=False, chimney=False, moon=False, style='wood', kind=None):
    door = WA.building(ground, overlay, G, O, tx(bx), tx(by), tx(bx + bw) - 1, tx(by + bh) - 1, roof, wall, banners, chimney, moon, style, kind, WINDOWS, CHIMNEYS, LAMPS_EXTRA)
    block(bx, by, bx + bw - 1, by + bh - 1)
    return (bx + bw // 2, by + bh)   # the tile just below the door

LAMPS_EXTRA = []
DOORS = []
WINDOWS, CHIMNEYS = [], []
DOORS.append(('Guild Hall', 'Guildmaster Maren is inside. Main quests start here.', building(43, 25, 11, 5, '#3E5A9A', '#D8CCB4', banners=True, style='plaster', kind='guild')))
DOORS.append(('Library', 'Teodor\'s library: monster notes and the Hollow King\'s diary.', building(37, 26, 5, 4, '#5A4A8A', '#C8B89A', style='plaster', kind='library')))
DOORS.append(('Moon Chapel', 'Sister Lio sells potions and feathers here.', building(37, 40, 6, 4, '#8A86A8', '#C8C4D8', moon=True, style='stone', kind='chapel')))
DOORS.append(('Forge', 'Brannoc\'s forge: gear, upgrades and crafting.', building(54, 25, 6, 4, '#5A4A4A', '#7A7484', chimney=True, style='stone', kind='forge')))
building(55, 40, 4, 3, '#B8402E', '#A07A52', chimney=True); building(52, 46, 4, 3, '#4E7A3A', '#B89A72', style='plaster')
DOORS.append(('Farmhouse', 'Farmer Tess lives here. Her fields feed Hearthhold.', building(78, 32, 5, 3, '#C8702E', '#A07A52', chimney=True, kind='farm')))

# market stalls (only the solid wooden counter row sy+1 blocks; overhead awning sy is walkable underneath)
def stall(sx, sy, a):
    WA.stall(G, O, tx(sx), tx(sy), a)
    block(sx, sy + 1, sx + 2, sy + 1)
    for x in range(sx, sx + 3): low[sy + 1][x] = True
stall(50, 36, '#C8402A'); stall(54, 36, '#3E6AB8')

# the Deepwell
cx, cy = tx(48.5), tx(34.5)
WA.deepwell(ground, G, cx, cy)
block(47, 33, 49, 35)
for y in range(33, 36):
    for x in range(47, 50): low[y][x] = True

# lamps
LIGHTS = []
def lamp(x, y):
    px, py = x * T + 12, y * T + 18
    LIGHTS.append({'x': px, 'y': py - 24, 'r': 64, 'c': [255, 200, 110], 'k': 'lamp'})
    WA.lamp(G, O, px, py)
    blocked[y][x] = True; low[y][x] = True
for l in ((45, 31), (52, 31), (45, 38), (52, 38), (46, 26), (50, 26), (36, 34), (60, 34)): lamp(*l)

# Rift Gate on Starfall Hill
rx, ry = tx(48.5), tx(7.5)
gl = Image.new('RGBA', (PW, PH), (0, 0, 0, 0)); ImageDraw.Draw(gl).ellipse([rx - 44, ry - 44, rx + 44, ry + 44], fill=(120, 200, 255, 90)); ground.alpha_composite(gl.filter(ImageFilter.GaussianBlur(9)))
G.ellipse([rx - 26, ry - 26, rx + 26, ry + 26], fill='#2A2450', outline='#9AD7F0', width=3); G.ellipse([rx - 15, ry - 15, rx + 15, ry + 15], fill='#5A4AB8'); G.ellipse([rx - 6, ry - 6, rx + 6, ry + 6], fill='#C8E8FF')
for i in range(6):
    a = i * math.pi / 3; sx, sy = rx + math.cos(a) * 40, ry + math.sin(a) * 40
    G.polygon([(sx, sy - 12), (sx + 6, sy), (sx, sy + 8), (sx - 6, sy)], fill='#9AD7F0', outline='#14101C')
block(47, 6, 49, 8)

# Mossy Grotto: a rock mound with a cave mouth
gx, gy = tx(12.5), tx(11)
WA.grotto(ground, G, O, gx, gy)
block(10, 9, 15, 11); blocked[11][12] = False; blocked[11][13] = False

# Delvers' camp: tent, crates and a campfire
WA.tent(G, O, tx(19), tx(42.5), tx(23), tx(45))
block(19, 43, 22, 44)
fx_, fy_ = tx(22.5), tx(46.5)
gl = Image.new('RGBA', (PW, PH), (0, 0, 0, 0)); ImageDraw.Draw(gl).ellipse([fx_ - 30, fy_ - 30, fx_ + 30, fy_ + 30], fill=(255, 140, 40, 90)); ground.alpha_composite(gl.filter(ImageFilter.GaussianBlur(8)))
WA.campfire(G, fx_, fy_)
blocked[46][22] = True

# old ruins: broken pillars with vines, rubble and a fallen arch
for px_, py_, hgt in ((80, 50, 3), (83, 50, 2), (86, 50, 3), (80, 54, 1), (86, 54, 2)):
    WA.pillar(G, O, tx(px_), tx(py_ + 1), hgt)
    blocked[py_][px_] = True
WA.ruin_floor(G, tx(81), tx(51.5), tx(86), tx(54))

# props: fences, barrels, benches, planters, hay; then flowers, tufts, rocks
def free_tile(x, y):
    return 0 <= x < MW and 0 <= y < MH and not blocked[y][x] and water.getpixel((x * T + 12, y * T + 12)) == 0
for (x, y) in [(x, 25) for x in range(73, 84)] + [(73, y) for y in range(26, 32)] + [(83, y) for y in range(26, 32)]:
    if free_tile(x, y) and paths.getpixel((x * T + 12, y * T + 12)) == 0: WA.fence(G, O, x * T, y * T, 'h' if y == 25 else 'v'); blocked[y][x] = True; low[y][x] = True
for (x, y, k) in ((60, 27, 'barrels'), (61, 28, 'crate'), (53, 29, 'barrels'), (42, 30, 'crate'), (57, 36, 'crates'), (49, 37, 'barrels'), (24, 43, 'crates'), (18, 46, 'barrels'), (84, 33, 'hay'), (85, 35, 'hay'), (72, 37, 'hay'), (55, 29, 'anvil')):
    if free_tile(x, y): WA.prop(G, O, x * T + 12, y * T + 20, k); blocked[y][x] = True; low[y][x] = True
for (x, y) in ((41, 32), (56, 32), (41, 38), (56, 38)):
    if free_tile(x, y): WA.bench(G, x * T + 12, y * T + 18); blocked[y][x] = True; low[y][x] = True
for (x, y) in ((39, 32), (58, 32), (39, 38), (58, 38)):
    if free_tile(x, y): WA.planter(G, O, x * T + 12, y * T + 20); blocked[y][x] = True; low[y][x] = True
WA.scarecrow(G, O, tx(79.5), tx(29.8)); blocked[29][79] = True; low[29][79] = True
WA.decorate(ground, G, blocked, FOREST, paths, plaza, water, MW, MH, T, random)

SIGNS = []
def sign(x, y, text):
    px, py = x * T + 12, y * T + 20
    WA.signpost(G, px, py)
    blocked[y][x] = True; low[y][x] = True; SIGNS.append({'x': x, 'y': y, 'text': text})
sign(34, 33, 'West: Whisperwood and the Mossy Grotto  ·  South-west: Delvers\' Camp')
sign(59, 37, 'East: Tess\'s Farm  ·  South-east: Old Ruins')
sign(46, 22, 'North: Starfall Hill and the Rift Gate (sealed until Chapter 7)')
sign(46, 47, 'South: Mirror Lake')
sign(86, 33, 'The East Road to Barrio Kabute is closed: a rockslide came down in the storm. The road crew says it will be cleared soon.')
# the rockslide: a pile of boulders across the road (the far half on the ground, the near half over the player)
rr = random.Random(7)
pile = [(89.4 + i * .85 + rr.uniform(-.25, .25), 31.0 + j * .8 + rr.uniform(-.2, .2), rr.randint(12, 17)) for j in range(8) for i in range(7)
        if abs((89.4 + i * .85) - 92.2) / 3.4 + abs((31.0 + j * .8) - 34.0) / 3.6 < 1.25]
for (bx, by, r) in sorted(pile, key=lambda b: b[1]):
    cx_, cy_ = tx(bx), tx(by)
    for d, lay in ((G, 'g'), (O, 'o')):
        if (lay == 'o') != (by > 35): continue
        d.ellipse([cx_ - r, cy_ - r * .8, cx_ + r, cy_ + r * .8], fill=rr.choice(['#7A6A5A', '#6E5E50', '#84725F']), outline=WA.OUT)
        d.ellipse([cx_ - r * .6, cy_ - r * .7, cx_ + r * .3, cy_ - r * .1], fill='#9A8A78')
        d.line([(cx_ - r * .2, cy_), (cx_ + r * .4, cy_ + r * .4)], fill='#4A3E34')
for (x, y) in ((88, 36), (89, 31), (90, 37)):
    WA.box(G, tx(x) + 6, tx(y) + 10, tx(x) + 12, tx(y) + 15, '#7A6A5A')
block(89, 31, 95, 37)

draw_trees()

# ---------------------------------------------------------------- characters
def png64(im):
    b = io.BytesIO(); im.save(b, 'PNG'); return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()

def frames(**p):
    f = avatar(**p); b = avatar(facing='back', **p)
    return {'down': [png64(sprite(g, 1, smooth=False)) for g in (f, step(f, 'L'), step(f, 'R'))],
            'up': [png64(sprite(g, 1, smooth=False)) for g in (b, step(b, 'L'), step(b, 'R'))]}

HEROES = {
    'boy': frames(gender='boy', hair='spiky', skin=SKINS[2], hair_color=HAIR_COLORS[1], main=OUTFITS[0], eyes='round'),
    'girl': frames(gender='girl', hair='ponytail', skin=SKINS[2], hair_color=HAIR_COLORS[0], main=OUTFITS[5], eyes='bright', eye='#3EA88E'),
}

def tomas_extra(put, rect, layer):
    if layer == 'body': rect(6, 23, 17, 26, '#7A5232'); rect(16, 23, 17, 26, '#573A22')
NPCS = []
def npc(name, x, y, line, **p):
    NPCS.append({'name': name, 'x': x, 'y': y, 'line': line, 'img': png64(sprite(avatar(**p), 1, smooth=False))})
    if name != 'Lolo Tomas': blocked[y][x] = True
npc('Lolo Tomas', 47, 37, 'Ah, a new Delver! The Deepwell behind me goes down to the Sunken Cellar. Step down when you are ready, apo.', gender='boy', hair='short', skin='#E3AE82', hair_color='#E8E4DA', main='#7A5232', trim='#C9A86A', eyes='sleepy', beard=True, extra=tomas_extra)
npc('Guildmaster Maren', 48, 30, 'Six Heart Shards. Six Fallen guard them. Bring them back and we can save Eldmere.', gender='girl', build='sturdy', hair='bob', skin=SKINS[3], hair_color='#9A9AA8', main='#3E5A9A', trim='#F2C14E', eyes='sharp')
npc('Brannoc', 57, 30, 'Bring me ore and scales and I will make you gear worth dying less in.', gender='boy', build='sturdy', hair='short', skin=SKINS[4], hair_color='#C8452E', main='#5A5A6A', trim='#C8452E', beard=True, eyes='sharp')
npc('Sister Lio', 41, 45, 'Potions are 30 gold. Drink one before you fall.', gender='girl', hair='long', skin=SKINS[0], hair_color='#F4EBD2', main='#E8E4DA', trim='#7A5AC8')
npc('Vessa', 55, 38, 'Welcome to the market stalls! Fresh supplies, charms, and gear right here.', gender='girl', hair='buns', skin=SKINS[2], hair_color='#7A5AC8', main='#7A4EA8', trim='#F2C14E')
npc('Pip', 33, 36, 'Errands today: beat 40 monsters, revive a friend, pick up 300 gold. Easy, right?', gender='boy', hair='messy', skin=SKINS[1], hair_color='#B87A3A', main='#C88A2E', trim='#3E6AB8')
npc('Farmer Tess', 80, 36, 'Spores ate half my mushroom farm. If you clear the caverns, I will pay you in crops and coin.', gender='girl', hair='ponytail', skin=SKINS[3], hair_color='#7A4A2A', main='#3E8A4E', trim='#E8C26A')
npc('Old Fisher Ben', 45, 53, 'The lake was warm all winter, back when the Heart was whole. Now look at it.', gender='boy', hair='hood', skin=SKINS[5], main='#2E8A8A', eyes='sleepy')
npc('Wandering Delver', 21, 47, 'I camp out here between runs. The Grotto in the woods drops good materials.', gender='girl', hair='short', skin=SKINS[6], hair_color='#1E1A22', main='#B8402E', trim='#E8E4DA', eyes='sharp')

LIGHTS += WINDOWS + LAMPS_EXTRA
LIGHTS.append({'x': int(fx_), 'y': int(fy_) - 4, 'r': 110, 'c': [255, 150, 60], 'k': 'fire'})
LIGHTS.append({'x': int(rx), 'y': int(ry), 'r': 120, 'c': [140, 200, 255], 'k': 'portal'})
LIGHTS.append({'x': tx(55.2), 'y': tx(28.6), 'r': 50, 'c': [255, 140, 60], 'k': 'forge'})
WATER = [[x, y] for y in range(MH) for x in range(MW) if water.getpixel((x * T + 12, y * T + 12)) > 0 and (x * 7 + y * 3) % 5 == 0]
def walkable_in(x0, y0, x1, y1):
    return [[x, y] for y in range(y0, y1 + 1) for x in range(x0, x1 + 1) if not blocked[y][x] and plaza.getpixel((x * T + 12, y * T + 12)) == 0]
SPAWNS = {'sporecap': walkable_in(4, 4, 28, 30), 'gloop': walkable_in(24, 44, 34, 61) + walkable_in(52, 46, 62, 61) + walkable_in(70, 44, 92, 60) + walkable_in(60, 2, 92, 20), 'bat': walkable_in(40, 14, 92, 60)}
FORESTT = [[x, y] for y in range(MH) for x in range(MW) if FOREST[y][x] and (x + y) % 3 == 0]
ENTRANCES = [
    {'x': 48.5, 'y': 34.6, 'r': 2.4, 'title': 'The Deepwell', 'text': 'Stairs down to the Sunken Cellar. Dungeon runs start here (Chapter 1).'},
    {'x': 12.5, 'y': 12, 'r': 1.6, 'title': 'Mossy Grotto', 'text': 'A side cave: a short optional dungeon with crafting materials.'},
    {'x': 48.5, 'y': 9.2, 'r': 1.8, 'title': 'Rift Gate', 'text': 'Sealed. It opens after the ending and leads to the Skyfall Isles (Chapter 7).'},
] + [{'x': d[2][0], 'y': d[2][1], 'r': 1.1, 'title': d[0], 'text': d[1]} for d in DOORS]

ZONES = [
    {'name': 'Hearthhold', 'x0': 34, 'y0': 22, 'x1': 62, 'y1': 49},
    {'name': 'Starfall Hill', 'x0': 39, 'y0': 0, 'x1': 58, 'y1': 15},
    {'name': 'Whisperwood', 'x0': 0, 'y0': 0, 'x1': 30, 'y1': 31},
    {'name': "Tess's Farm", 'x0': 71, 'y0': 22, 'x1': 90, 'y1': 44},
    {'name': 'Mirror Lake', 'x0': 26, 'y0': 46, 'x1': 52, 'y1': 63},
    {'name': "Delvers' Camp", 'x0': 14, 'y0': 38, 'x1': 26, 'y1': 50},
    {'name': 'Old Ruins', 'x0': 76, 'y0': 46, 'x1': 92, 'y1': 60},
    {'name': 'Eldmere Fields', 'x0': 0, 'y0': 0, 'x1': 95, 'y1': 63},
]
SPAWN = {'x': 48.5, 'y': 40}

ground.convert('RGB').save('ground.png', optimize=True)
overlay.save('overlay.png', optimize=True)
small = ground.convert('RGB').resize((MW * 3, MH * 3), Image.BILINEAR)
small.save('minimap.png')
json.dump({'w': MW, 'h': MH, 'tile': T, 'blocked': [''.join('1' if b else '0' for b in row) for row in blocked],
           'low': [''.join('1' if (b and l) else '0' for b, l in zip(brow, lrow)) for brow, lrow in zip(blocked, low)],
           'npcs': NPCS, 'signs': SIGNS, 'lights': LIGHTS, 'water': WATER, 'spawns': SPAWNS, 'forest': FORESTT, 'chimneys': CHIMNEYS, 'entrances': ENTRANCES, 'zones': ZONES, 'spawn': SPAWN, 'heroes': HEROES}, open('world.json', 'w'))
print('done', ground.size)
