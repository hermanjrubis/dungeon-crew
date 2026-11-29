"""New maps (Hearthhold town, Skyfall Isles) and a terrain sheet for all 8 areas, as pixel art."""
import json, math
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from art import rgb, hx, mix, dark, light

FONT = 'jersey15.ttf'   # only used by the old poster and map makers, not by the town build
T = 24
M32 = 0xFFFFFFFF


def h32(x, y, seed=0):
    h = (x * 374761393 + y * 668265263 + seed * 2246822519) & M32
    h = ((h ^ (h >> 13)) * 1274126177) & M32
    return ((h ^ (h >> 16)) & M32) / 4294967295


def tile(fn, *a):
    im = Image.new('RGBA', (T, T)); px = im.load()
    for y in range(T):
        for x in range(T):
            c = fn(x, y, *a)
            if c: px[x, y] = rgb(c) + (255,)
    return im


# ---------------- town tiles
def grass(x, y, v):
    n = h32(x // 2 + v * 17, y // 2 + v * 5, 3)
    c = '#3C6838' if n < 0.3 else '#42703C' if n < 0.85 else '#4C7C44'
    if h32(x, y, 50 + v) < 0.03: c = '#6AA858'
    if v == 3 and h32(x // 2, y // 2, 9) < 0.05: c = '#F4E6A0' if h32(x, y, 2) < 0.5 else '#E58FB8'
    return c


def cobble(x, y, v, base='#8A8494'):
    row = y // 6; off = 4 if row % 2 else 0
    sx = (x + off) % 8; sy = y % 6
    if sx == 7 or sy == 5: return '#3A3640'
    n = h32((x + off) // 8 + v * 3, row, 7)
    c = base if n < 0.4 else light(base, 0.08) if n < 0.75 else dark(base, 0.1)
    if sx == 0 or sy == 0: c = light(c, 0.15)
    if sx == 6 or sy == 4: c = dark(c, 0.15)
    return c


def town_wall(x, y):
    row = y // 6; off = 6 if row % 2 else 0
    if y < 3: return '#C0BAC8' if y == 0 else '#9A94A4'
    if y % 6 == 5 or (x + off) % 12 == 11: return '#4A4552'
    return '#7A7484' if h32((x + off) // 12, row, 4) < 0.5 else '#706A7A'


def water(x, y, v):
    c = '#2E5A8A'
    if (x + y * 2 + v * 5) % 11 == 0 and h32(x, y, 8) < 0.6: c = '#5A8AC0'
    return c


# ---------------- sky tiles
def cloudstone(x, y, v):
    n = h32(x // 2 + v * 11, y // 2, 21)
    c = '#B8C4DC' if n < 0.35 else '#C4D0E6' if n < 0.85 else '#D4DEF0'
    if x == T - 1 or y == T - 1: c = '#8E9AB8'
    if v == 1 and 6 <= y <= 16 and abs(x - 12 - (y - 11) // 2) < 1: c = '#8E9AB8'
    return c


def skygrass(x, y, v):
    n = h32(x // 2 + v * 7, y // 2, 33)
    c = '#5EA86A' if n < 0.3 else '#66B272' if n < 0.85 else '#76C080'
    if h32(x, y, 60 + v) < 0.04: c = '#A8E0A0'
    if v == 1 and h32(x // 3, y // 3, 5) < 0.06: c = '#F0F4FF'
    return c


def marble_wall(x, y):
    row = y // 6; off = 6 if row % 2 else 0
    if y < 3: return '#F0F4FF' if y == 0 else '#D4DEF0'
    if y % 6 == 5 or (x + off) % 12 == 11: return '#7A86A8'
    return '#B8C4DC' if h32((x + off) // 12, row, 6) < 0.5 else '#AAB6D0'


def big(im, k=2):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


def label(d, x, y, text, size=30, fill='#F2C14E', sub=None):
    f = ImageFont.truetype(FONT, size)
    w = d.textlength(text, font=f)
    sw = 0
    if sub:
        fs = ImageFont.truetype(FONT, int(size * 0.7)); sw = d.textlength(sub, font=fs)
    bw = max(w, sw) + 24; bh = size + 10 + (int(size * 0.75) if sub else 0)
    x0, y0 = x - bw / 2, y - bh / 2
    n = 6
    d.polygon([(x0 + n, y0), (x0 + bw - n, y0), (x0 + bw, y0 + n), (x0 + bw, y0 + bh - n), (x0 + bw - n, y0 + bh), (x0 + n, y0 + bh), (x0, y0 + bh - n), (x0, y0 + n)],
              fill=(22, 18, 30, 225), outline='#5A4E78', width=3)
    d.text((x - w / 2, y0 + 3), text, font=f, fill=fill)
    if sub: d.text((x - sw / 2, y0 + size + 4), sub, font=fs, fill='#C8C0DA')
