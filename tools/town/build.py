"""Build the Eldmere town page into client/town/.

    python3 tools/town/build.py           # repackage src/ and the generated data
    python3 tools/town/build.py --art     # redraw the map and the avatar layers first (needs Pillow + numpy)

src/          the page: head.html (styles + markup) and part1-7.js (game code, joined in ORDER below)
gen/          Python generators: world2.py draws the map, map_objects.py places chests, pots and herbs,
              avatar2_export.py packs the avatar layers
client/town/  output: index.html, town.js and data/ (served as /town/ by npm start)
"""
import json, os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
GEN, SRC, OUT = os.path.join(HERE, 'gen'), os.path.join(HERE, 'src'), os.path.join(ROOT, 'client', 'town')
ORDER = (1, 2, 3, 4, 5, 7, 8, 9, 6)   # part7 and part8 define things that part6 draws

if '--art' in sys.argv:
    for script in ('world2.py', 'map_objects.py', 'avatar2_export.py'):
        print('running', script)
        subprocess.run([sys.executable, script], cwd=GEN, check=True)

os.makedirs(os.path.join(OUT, 'data'), exist_ok=True)

# ---- data files (only when the generators have been run; otherwise the committed client/town/data stays)
if os.path.exists(os.path.join(GEN, 'world.json')):
    from PIL import Image
    w = json.load(open(os.path.join(GEN, 'world.json')))
    w.pop('heroes', None)
    for n in w['npcs']: n.pop('img', None)
    w.update(json.load(open(os.path.join(GEN, 'map_objects.json'))))
    json.dump(w, open(os.path.join(OUT, 'data', 'world.json'), 'w'), separators=(',', ':'))
    shutil.copy(os.path.join(GEN, 'avatar.json'), os.path.join(OUT, 'data', 'avatar.json'))
    Image.open(os.path.join(GEN, 'ground.png')).convert('RGB').quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB').save(os.path.join(OUT, 'data', 'ground.webp'), 'WEBP', lossless=True, method=6)   # 256 colors: half the size, looks the same
    Image.open(os.path.join(GEN, 'overlay.png')).save(os.path.join(OUT, 'data', 'overlay.webp'), 'WEBP', lossless=True, method=6)
    shutil.copy(os.path.join(GEN, 'minimap.png'), os.path.join(OUT, 'data', 'minimap.png'))

# ---- the page: markup + one script that loads the data files first
OPEN = "<script>\n{\nconst WORLD = __WORLD__;\nconst AV = __AVATAR__;\n"
CLOSE = "}\n</script>\n</body>\n</html>"
SRC_OLD = "const SRC = { ground: '__GROUND__', overlay: '__OVERLAY__', mini: '__MINI__', gloop: '__GLOOP__', sporecap: '__SPORECAP__', bat: '__BAT__' };"
SRC_NEW = ("const SRC = { ground: 'data/ground.webp', overlay: 'data/overlay.webp', mini: 'data/minimap.png', "
           "gloop: '../assets/gloop-sheet.png', sporecap: '../assets/sporecap-sheet.png', bat: '../assets/bat-sheet.png' };")
head = open(os.path.join(SRC, 'head.html')).read().replace('__FONT__', '../fonts/jersey-15-latin-400-normal.woff2')
js = ''.join(open(os.path.join(SRC, f'part{i}.js')).read() for i in ORDER)
assert js.startswith(OPEN) and js.rstrip().endswith(CLOSE) and SRC_OLD in js
js = ("// Eldmere: the walk-around town and fields. Built by tools/town/build.py from tools/town/src; edit those, not this file.\n"
      "(async () => {\nconst [WORLD, AV] = await Promise.all(['data/world.json', 'data/avatar.json'].map((u) => fetch(u).then((r) => r.json())));\n"
      + js[len(OPEN):].rstrip()[: -len(CLOSE)].replace(SRC_OLD, SRC_NEW) + '})();\n')
assert '__WORLD__' not in js and '__GROUND__' not in js
open(os.path.join(OUT, 'town.js'), 'w').write(js)
open(os.path.join(OUT, 'index.html'), 'w').write(head + '<script src="../shared/avatar.js"></script>\n<script src="../shared/skillicons.js"></script>\n<script src="town.js"></script>\n</body>\n</html>\n')
print('built client/town:', {f: os.path.getsize(os.path.join(OUT, 'data', f)) for f in sorted(os.listdir(os.path.join(OUT, 'data')))})
