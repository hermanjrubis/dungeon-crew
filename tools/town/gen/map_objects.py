"""Place treasure chests, breakable pots and crates, and glowing herbs on free tiles (seeded, so it is the same every time)."""
import json, random
w = json.load(open('world.json')); B = w['blocked']; MW, MH = w['w'], w['h']
water = {tuple(t) for t in w['water']}
trees = {tuple(t) for t in w['forest']}
near_tree = lambda x, y: any((x + dx, y + dy) in trees for dx in range(-2, 3) for dy in range(-1, 4))
def free(x, y, r=1):
    return all(0 <= x + dx < MW and 0 <= y + dy < MH and B[y + dy][x + dx] == '0' and (x + dx, y + dy) not in water and not near_tree(x + dx, y + dy) for dx in range(-r, r + 1) for dy in range(-r, r + 1))
Z = {z['name']: z for z in w['zones']}
def inz(x, y, n): z = Z[n]; return z['x0'] <= x <= z['x1'] and z['y0'] <= y <= z['y1']
town = lambda x, y: inz(x, y, 'Hearthhold')
rng = random.Random(7)
used = []
def far(x, y, d): return all(abs(x - a) + abs(y - b) >= d for a, b in used)
chests = []
plan = [('Whisperwood', 2), ('Starfall Hill', 1), ("Tess's Farm", 1), ('Mirror Lake', 1), ("Delvers' Camp", 1), ('Old Ruins', 2), ('Eldmere Fields', 2)]
for name, n in plan:
    cands = [(x, y) for y in range(MH) for x in range(MW) if inz(x, y, name) and free(x, y) and not town(x, y) and (name == 'Eldmere Fields' or True)]
    if name == 'Eldmere Fields': cands = [(x, y) for (x, y) in cands if not any(inz(x, y, k) for k in Z if k != 'Eldmere Fields')]
    if name == 'Starfall Hill': cands = [(x, y) for (x, y) in cands if 4 <= y <= 5 and 49 <= x <= 52]
    rng.shuffle(cands); k = 0
    for (x, y) in cands:
        if far(x, y, 12): chests.append({'x': x, 'y': y, 'zone': name}); used.append((x, y)); k += 1
        if k >= n: break
pots = []
for name, n in (('Hearthhold', 10), ("Tess's Farm", 6), ("Delvers' Camp", 6), ('Old Ruins', 8), ('Mirror Lake', 4)):
    cands = [(x, y) for y in range(MH) for x in range(MW) if inz(x, y, name) and free(x, y)]
    rng.shuffle(cands); k = 0
    for (x, y) in cands:
        if far(x, y, 3):
            # pots come in little groups of two or three
            for dx, dy in ((0, 0), (1, 0), (0, 1))[: rng.choice((2, 3))]:
                if free(x + dx, y + dy, 0): pots.append({'x': x + dx, 'y': y + dy, 'k': rng.choice(('pot', 'pot', 'crate'))})
            used.append((x, y)); k += 1
        if k >= n // 2: break
herbs = []
for name, n in (('Whisperwood', 8), ('Eldmere Fields', 10), ('Mirror Lake', 4), ('Old Ruins', 4), ('Starfall Hill', 2)):
    cands = [(x, y) for y in range(MH) for x in range(MW) if inz(x, y, name) and free(x, y, 0) and not town(x, y)]
    rng.shuffle(cands); k = 0
    for (x, y) in cands:
        if far(x, y, 5): herbs.append({'x': x, 'y': y, 'k': rng.choice(('herb', 'herb', 'crystal'))}); used.append((x, y)); k += 1
        if k >= n: break
json.dump({'chests': chests, 'pots': pots, 'herbs': herbs}, open('map_objects.json', 'w'))
print(len(chests), 'chests', len(pots), 'pots', len(herbs), 'herbs'); print(chests)
