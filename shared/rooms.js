// The floors and their rooms.
//   w wall   f floor   s spikes   x cracked floor   p pit   u puddle   o poison pool
//   d door (exit, opens when the room is clear)   e where players enter
//   l lava   v geyser vent   j flame-jet nozzle (in a wall)   r crumbling platform
//   g Gloop   b Skitterbat   a Bone Archer   c Sporecap   M Gloop Mother   Q Spore Queen
//   G Rubble Golem   K Hollow King   D Ashmaw
//   R Rotgrub   S Acid Slug   H Rot Hand   W Rothand Wyrm
//   C Crystal Crawler   I Shard Wisp   Z Prismaurus
// Every row must be exactly 24 letters and every room 13 rows.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.DC = root.DC || {}; root.DC.rooms = factory(); }
})(this, function () {
  // The fixed shape every normal room starts from: walls around, the entrance
  // on the left (e) and a 3-tile exit door on the right (d).
  const PLAIN = [
    'wwwwwwwwwwwwwwwwwwwwwwww',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffd',
    'wefffffffffffffffffffffd',
    'wffffffffffffffffffffffd',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wwwwwwwwwwwwwwwwwwwwwwww'
  ];

  // Varied architectural room structures for multiplayer floors (same 24x13 footprint & same floor/wall assets).
  const ALCOVES = [
    'wwwwwwwwwwwwwwwwwwwwwwww',
    'wwwwffffffffffffffffwwww',
    'wwwwffffffffffffffffwwww',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffd',
    'wefffffffffffffffffffffd',
    'wffffffffffffffffffffffd',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wwwwffffffffffffffffwwww',
    'wwwwffffffffffffffffwwww',
    'wwwwwwwwwwwwwwwwwwwwwwww'
  ];

  const TWIN_HALLS = [
    'wwwwwwwwwwwwwwwwwwwwwwww',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffd',
    'weffffffwwwwwwwwfffffffd',
    'wffffffffffffffffffffffd',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wwwwwwwwwwwwwwwwwwwwwwww'
  ];

  const CHAMBERS = [
    'wwwwwwwwwwwwwwwwwwwwwwww',
    'wfffffffwffffffffffffffw',
    'wfffffffwffffffffffffffw',
    'wfffffffwffffffffffffffw',
    'wfffffffwffffffffffffffw',
    'wffffffffffffffffffffffd',
    'wefffffffffffffffffffffd',
    'wffffffffffffffffffffffd',
    'wffffffffffffffwfffffffw',
    'wffffffffffffffwfffffffw',
    'wffffffffffffffwfffffffw',
    'wffffffffffffffwfffffffw',
    'wwwwwwwwwwwwwwwwwwwwwwww'
  ];

  const ISLAND = [
    'wwwwwwwwwwwwwwwwwwwwwwww',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wfffffffffwwwwfffffffffd',
    'weffffffffwwwwfffffffffd',
    'wfffffffffwwwwfffffffffd',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wwwwwwwwwwwwwwwwwwwwwwww'
  ];

  const PINCH = [
    'wwwwwwwwwwwwwwwwwwwwwwww',
    'wffffffffffwwffffffffffw',
    'wffffffffffwwffffffffffw',
    'wffffffffffwwffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffd',
    'wefffffffffffffffffffffd',
    'wffffffffffffffffffffffd',
    'wffffffffffffffffffffffw',
    'wffffffffffwwffffffffffw',
    'wffffffffffwwffffffffffw',
    'wffffffffffwwffffffffffw',
    'wwwwwwwwwwwwwwwwwwwwwwww'
  ];

  const COURTYARD = [
    'wwwwwwwwwwwwwwwwwwwwwwww',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wfffffwwffffffffwwfffffw',
    'wfffffwwffffffffwwfffffw',
    'wffffffffffffffffffffffd',
    'wefffffffffffffffffffffd',
    'wffffffffffffffffffffffd',
    'wfffffwwffffffffwwfffffw',
    'wfffffwwffffffffwwfffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wwwwwwwwwwwwwwwwwwwwwwww'
  ];

  const SANCTUM = [
    'wwwwwwwwwwwwwwwwwwwwwwww',
    'wwwwwwffffffffffffwwwwww',
    'wwwwffffffffffffffffwwww',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffd',
    'wefffffffffffffffffffffd',
    'wffffffffffffffffffffffd',
    'wffffffffffffffffffffffw',
    'wffffffffffffffffffffffw',
    'wwwwffffffffffffffffwwww',
    'wwwwwwffffffffffffwwwwww',
    'wwwwwwwwwwwwwwwwwwwwwwww'
  ];

  const ROOM_SHAPES = [ALCOVES, TWIN_HALLS, CHAMBERS, ISLAND, PINCH, COURTYARD, SANCTUM];
  const RIVER_SHAPES = [PLAIN, ALCOVES, COURTYARD, SANCTUM];

  // ---------- Floor 1: the Sunken Cellar ----------

  const FLOOR1_NAME = 'Sunken Cellar';
  const FLOOR1_ROOM_NAMES = ['The Damp Entrance', 'The Sinkhole', 'Hall of Traps', "Gloop Mother's Lair"];

  // Hand-made versions of Floor 1. Room 4 is always this lair; rooms 1-3 use
  // these only if the random builder ever fails.
  const FLOOR1 = [
    [
      'wwwwwwwwwwwwwwwwwwwwwwww',
      'wffffffffffffffffffffffw',
      'wffffffffffffffffffffffw',
      'wffffssffffffffffgfffffw',
      'wffffssffffffffffffffffw',
      'wfffffffffgffffffffffffd',
      'weffffffffffffssfffffffd',
      'wfffffffffffffssfgfffffd',
      'wffffffffffffffffffffffw',
      'wffffssffffffffffffffffw',
      'wffffssfffffffffffgffffw',
      'wffffffffffffffffffffffw',
      'wwwwwwwwwwwwwwwwwwwwwwww'
    ],
    [
      'wwwwwwwwwwwwwwwwwwwwwwww',
      'wffffffffffffffffffffffw',
      'wfffffffbfffffffffffbffw',
      'wffffffxxxxxxfffffffgffw',
      'wffffffxppppxffffffffffw',
      'wffffffxppppxffffffffffd',
      'wefffffxxxxxxffffgfffffd',
      'wffffffffffffffffffffffd',
      'wffffuufffffffffffffgffw',
      'wffffuuffffffffffffffffw',
      'wffffffffffffffffffffffw',
      'wffffffffffffffffffffffw',
      'wwwwwwwwwwwwwwwwwwwwwwww'
    ],
    [
      'wwwwwwwwwwwwwwwwwwwwwwww',
      'wffffffffffffffffffffffw',
      'wffbffffffffffffbfffffbw',
      'wffffssffffxxxffffffgffw',
      'wffffssffffxppxffffffffw',
      'wfffffffgffxppxffssffffd',
      'wefffffffffxxxxffssffffd',
      'wffffuufffffffffffffgffd',
      'wffffuufffssfffffffffffw',
      'wfffffffffssffffgffffffw',
      'wffffffffffffffffffffffw',
      'wffffffffffffffffffffffw',
      'wwwwwwwwwwwwwwwwwwwwwwww'
    ],
    [
      'wwwwwwwwwwwwwwwwwwwwwwww',
      'wffffffffffffffffffffffw',
      'wffuufffffffffffffffuufw',
      'wffuuffffffffffffffuuffw',
      'wffffffffffffffffffffffw',
      'wffffffffffffffffffffffd',
      'weffffffffffffMffffffffd',
      'wffffffffffffffffffffffd',
      'wffffffffffffffffffffffw',
      'wffuuffffffffffffffuuffw',
      'wffuufffffffffffffffuufw',
      'wffffffffffffffffffffffw',
      'wwwwwwwwwwwwwwwwwwwwwwww'
    ]
  ];

  // Copy a room shape and put letters on some tiles: paint(PLAIN, [[x, y, 'a'], ...]).
  function paint(shape, marks) {
    const grid = shape.map((r) => [...r]);
    for (const [x, y, ch] of marks) grid[y][x] = ch;
    return grid.map((r) => r.join(''));
  }

  // ---------- Floor 2: the Fungal Caverns ----------

  const FLOOR2_NAME = 'Fungal Caverns';
  const FLOOR2_ROOM_NAMES = ['Glowing Tunnels', 'Mushroom Grove', 'The Dark Hollow', "Spore Queen's Lair"];
  const SPORE_LAIR = paint(PLAIN, [
    [3, 2, 'o'], [4, 2, 'o'], [3, 3, 'o'], [4, 3, 'o'],
    [19, 9, 'o'], [20, 9, 'o'], [19, 10, 'o'], [20, 10, 'o'],
    [7, 3, 'w'], [16, 3, 'w'], [7, 9, 'w'], [16, 9, 'w'],
    [14, 6, 'Q']
  ]);

  // ---------- Floor 3: the Molten Forge ----------

  const FLOOR3_NAME = 'Molten Forge';
  const FLOOR3_ROOM_NAMES = ['Ember Gate', 'Lava Run', 'Furnace Hall', "Hollow King's Hall"];

  // A lava river 2 tiles wide down columns x and x+1.
  function river(shape, x) {
    const marks = [];
    for (let y = 1; y < shape.length - 1; y++) marks.push([x, y, 'l'], [x + 1, y, 'l']);
    return paint(shape, marks);
  }
  const RIVER_STOPS = [2, 3, 4, 5, 6, 7, 8, 9];

  const KINGS_HALL = paint(PLAIN, [
    [6, 3, 'v'], [17, 3, 'v'], [6, 9, 'v'], [17, 9, 'v'],
    [9, 2, 'w'], [14, 2, 'w'], [9, 10, 'w'], [14, 10, 'w'],
    [11, 0, 'j'], [18, 12, 'j'],
    [14, 6, 'K']
  ]);

  // ---------- Floor 4: the Dragon's Roost ----------

  const FLOOR4_NAME = "Dragon's Roost";
  const FLOOR4_ROOM_NAMES = ['Ashen Stair', "Dragon's Roost"];

  // A stone island in a sea of lava. The core (columns 8-15, rows 4-8) never
  // falls; the rings of platforms (r) around it crumble in the dragon's last phase.
  const ROOST_CORE = [8, 4, 15, 8];
  const ROOST = (() => {
    const rows = [];
    for (let y = 0; y < 13; y++) {
      let row = '';
      for (let x = 0; x < 24; x++) {
        if (y === 0 || y === 12 || x === 0 || x === 23) row += 'w';
        else if (x <= 4 || x >= 19) row += 'l';
        else if (x >= 8 && x <= 15 && y >= 4 && y <= 8) row += 'f';
        else row += 'r';
      }
      rows.push(row);
    }
    return paint(rows, [[6, 6, 'e'], [12, 6, 'D']]);
  })();

  // ---------- Floor 5: the Rot Warrens ----------

  const FLOOR5_NAME = 'Rot Warrens';
  const FLOOR5_ROOM_NAMES = ['Sludge Gate', 'Grub Nest', 'Drowned Tunnels', "Wyrm's Pit"];

  // The Wyrm's Pit: an open arena with poison pools in the corners.
  const WYRM_PIT = paint(PLAIN, [
    [2, 1, 'o'], [3, 1, 'o'], [2, 2, 'o'], [3, 2, 'o'],
    [20, 10, 'o'], [21, 10, 'o'], [20, 11, 'o'], [21, 11, 'o'],
    [20, 1, 'o'], [21, 1, 'o'], [2, 11, 'o'], [3, 11, 'o'],
    [8, 3, 'w'], [8, 9, 'w'], [17, 3, 'w'], [17, 9, 'w'],
    [15, 6, 'W']
  ]);

  // ---------- Floor 6: the Crystal Wastes ----------

  const FLOOR6_NAME = 'Crystal Wastes';
  const FLOOR6_ROOM_NAMES = ['Shard Fields', 'Glimmer Hollow', 'The Prism Gate', "Prismaurus' Crater"];

  // The crater: wide open, a few crystal pillars to hide behind from the beam.
  const CRATER = paint(PLAIN, [
    [6, 3, 'w'], [6, 9, 'w'], [11, 2, 'w'], [11, 10, 'w'], [19, 3, 'w'], [19, 9, 'w'],
    [16, 6, 'Z']
  ]);

  // A floor = a name, room names, the shop after it, and its rooms.
  // A room is either { recipe } (traps placed at random every game) or
  // { layout } (hand-made, always the same; used for boss rooms).
  // Recipe "scatter" kinds: spikes, pit (gets a ring of cracked floor), puddle,
  // poison, pillar. count is a number or [min, max]; size is [width, height] in tiles.
  const FLOORS = [
    {
      name: FLOOR1_NAME,
      power: { hp: 1.5, dmg: 1.3 }, // monsters' HP and damage multipliers on this floor
      bossPower: { hp: 1.2, dmg: 1.15 }, // the boss gets this on top of power
      targetTime: 240, // seconds for the 'fast' star
      roomNames: FLOOR1_ROOM_NAMES,
      shop: 'cellar',
      stalactites: false,
      rooms: [
        { recipe: { shape: PLAIN, shapes: [ALCOVES, TWIN_HALLS, COURTYARD, SANCTUM], fallback: FLOOR1[0],
          scatter: [{ kind: 'spikes', count: 3, size: [2, 2] }, { kind: 'pillar', count: [1, 3], size: [1, 1] }],
          monsters: { gloop: 4 } } },
        { recipe: { shape: PLAIN, shapes: [CHAMBERS, PINCH, ALCOVES, SANCTUM], fallback: FLOOR1[1],
          scatter: [{ kind: 'pit', count: 1, size: [3, 2] }, { kind: 'puddle', count: 1, size: [2, 2] }, { kind: 'pillar', count: [1, 3], size: [1, 1] }],
          monsters: { gloop: 3, bat: 2 } } },
        { recipe: { shape: PLAIN, shapes: [ISLAND, TWIN_HALLS, COURTYARD, PINCH], fallback: FLOOR1[2],
          scatter: [{ kind: 'spikes', count: 3, size: [2, 2] }, { kind: 'pit', count: 1, size: [2, 2] }, { kind: 'puddle', count: 1, size: [2, 2] }, { kind: 'pillar', count: [2, 4], size: [1, 1] }],
          monsters: { gloop: 4, bat: 3 } } },
        { layout: FLOOR1[3] }
      ]
    },
    {
      name: FLOOR2_NAME,
      power: { hp: 1.75, dmg: 1.45 }, // monsters' HP and damage multipliers on this floor
      bossPower: { hp: 1.3, dmg: 1.25 }, // the boss gets this on top of power
      targetTime: 300, // seconds for the 'fast' star
      roomNames: FLOOR2_ROOM_NAMES,
      shop: 'forge',
      stalactites: true,
      rooms: [
        { recipe: { shape: PLAIN, shapes: [CHAMBERS, ALCOVES, PINCH, SANCTUM],
          fallback: paint(PLAIN, [[12, 2, 'b'], [16, 9, 'b'], [19, 4, 'b'], [18, 3, 'a'], [18, 9, 'a']]),
          scatter: [{ kind: 'poison', count: 2, size: [2, 2] }, { kind: 'pillar', count: [3, 5], size: [1, 1] }],
          monsters: { bat: 3, archer: 2 } } },
        { recipe: { shape: PLAIN, shapes: [ISLAND, COURTYARD, TWIN_HALLS, ALCOVES],
          fallback: paint(PLAIN, [[17, 2, 'a'], [19, 6, 'a'], [17, 10, 'a'], [10, 3, 'c'], [12, 9, 'c'], [15, 6, 'c']]),
          scatter: [{ kind: 'poison', count: 1, size: [2, 2] }, { kind: 'puddle', count: 2, size: [2, 1] }, { kind: 'pillar', count: [2, 4], size: [1, 1] }],
          monsters: { archer: 3, sporecap: 3 } } },
        { recipe: { shape: PLAIN, shapes: [PINCH, CHAMBERS, SANCTUM, TWIN_HALLS], dark: [12, 1, 22, 11], torches: 3, fallbackTorches: [{ tx: 13, ty: 2 }, { tx: 18, ty: 6 }, { tx: 13, ty: 10 }],
          fallback: paint(PLAIN, [[10, 2, 'b'], [10, 10, 'b'], [17, 3, 'a'], [17, 9, 'a'], [15, 6, 'c'], [20, 2, 'c']]),
          scatter: [{ kind: 'poison', count: 1, size: [2, 2] }, { kind: 'pillar', count: [2, 4], size: [1, 1] }],
          monsters: { bat: 2, archer: 2, sporecap: 2 } } },
        { layout: SPORE_LAIR, torches: [{ tx: 2, ty: 1 }, { tx: 21, ty: 1 }, { tx: 2, ty: 11 }, { tx: 21, ty: 11 }] }
      ]
    },
    {
      name: FLOOR3_NAME,
      power: { hp: 2, dmg: 1.6 }, // monsters' HP and damage multipliers on this floor
      bossPower: { hp: 1.4, dmg: 1.3 }, // the boss gets this on top of power
      crowd: 1.35, // this many times the normal monsters in each room
      targetTime: 360, // seconds for the 'fast' star
      roomNames: FLOOR3_ROOM_NAMES,
      shop: 'crown',
      stalactites: false,
      rooms: [
        { recipe: { shape: PLAIN, shapes: [COURTYARD, ALCOVES, ISLAND, PINCH],
          fallback: paint(PLAIN, [[8, 3, 'v'], [8, 9, 'v'], [15, 6, 'v'], [14, 3, 'g'], [14, 9, 'g'], [18, 6, 'g'], [12, 6, 'G'], [19, 3, 'G']]),
          scatter: [{ kind: 'vent', count: [3, 4], size: [1, 1] }, { kind: 'pit', count: 1, size: [2, 2] }, { kind: 'pillar', count: [2, 4], size: [1, 1] }],
          monsters: { gloop: 3, golem: 2 } } },
        { recipe: { shape: PLAIN, shapes: RIVER_SHAPES, river: { x: 11 },
          fallback: paint(river(PLAIN, 11), [[7, 3, 'v'], [16, 2, 'b'], [16, 10, 'b'], [8, 9, 'b'], [19, 4, 'a'], [19, 8, 'a'], [17, 6, 'G']]),
          fallbackBridge: { tx: 11, stops: RIVER_STOPS },
          scatter: [{ kind: 'vent', count: [1, 2], size: [1, 1] }, { kind: 'pillar', count: [2, 3], size: [1, 1] }],
          monsters: { bat: 3, archer: 2, golem: 1 } } },
        { recipe: { shape: PLAIN, shapes: [TWIN_HALLS, ISLAND, COURTYARD, ALCOVES], jets: 4,
          fallback: paint(PLAIN, [[6, 0, 'j'], [10, 12, 'j'], [14, 0, 'j'], [18, 12, 'j'], [8, 4, 'v'], [16, 8, 'v'],
            [13, 3, 'G'], [13, 9, 'G'], [19, 4, 'a'], [19, 8, 'a'], [11, 6, 'b'], [17, 6, 'b']]),
          scatter: [{ kind: 'vent', count: 2, size: [1, 1] }, { kind: 'pillar', count: [2, 3], size: [1, 1] }],
          monsters: { golem: 2, archer: 2, bat: 2 } } },
        { layout: KINGS_HALL }
      ]
    },
    {
      name: FLOOR4_NAME,
      power: { hp: 2.25, dmg: 1.75 }, // monsters' HP and damage multipliers on this floor
      bossPower: { hp: 1.5, dmg: 1.4 }, // the boss gets this on top of power
      crowd: 1.5, // this many times the normal monsters in each room
      targetTime: 300, // seconds for the 'fast' star
      roomNames: FLOOR4_ROOM_NAMES,
      shop: 'roost',
      stalactites: false,
      rooms: [
        { recipe: { shape: PLAIN, shapes: [SANCTUM, COURTYARD, ISLAND, TWIN_HALLS], jets: 2,
          fallback: paint(PLAIN, [[8, 0, 'j'], [15, 12, 'j'], [10, 4, 'v'], [14, 8, 'v'], [17, 3, 'G'], [17, 9, 'G'], [20, 4, 'a'], [20, 8, 'a'], [12, 2, 'b'], [12, 10, 'b']]),
          scatter: [{ kind: 'vent', count: [2, 3], size: [1, 1] }, { kind: 'pillar', count: [2, 3], size: [1, 1] }],
          monsters: { golem: 2, archer: 2, bat: 2 } } },
        { layout: ROOST, core: ROOST_CORE }
      ]
    },
    {
      name: FLOOR5_NAME,
      power: { hp: 2.5, dmg: 1.9 },
      bossPower: { hp: 1.6, dmg: 1.45 }, // the boss gets this on top of power
      crowd: 1.65, // this many times the normal monsters in each room
      targetTime: 330, // seconds for the 'fast' star
      roomNames: FLOOR5_ROOM_NAMES,
      shop: 'warrens',
      stalactites: false,
      rooms: [
        { recipe: { shape: PLAIN, shapes: [CHAMBERS, ALCOVES, TWIN_HALLS, PINCH],
          fallback: paint(PLAIN, [[16, 3, 'R'], [16, 9, 'R'], [19, 6, 'R'], [12, 4, 'S'], [12, 8, 'S'], [6, 2, 'o'], [7, 2, 'o'], [6, 10, 'o'], [7, 10, 'o']]),
          scatter: [{ kind: 'poison', count: 2, size: [2, 2] }, { kind: 'pillar', count: [2, 4], size: [1, 1] }],
          monsters: { rotgrub: 3, slug: 2 } } },
        { recipe: { shape: PLAIN, shapes: [ISLAND, COURTYARD, SANCTUM, CHAMBERS],
          fallback: paint(PLAIN, [[17, 3, 'R'], [17, 9, 'R'], [14, 6, 'S'], [19, 6, 'S'], [10, 3, 'H'], [10, 9, 'H'], [13, 2, 'H']]),
          scatter: [{ kind: 'poison', count: 2, size: [2, 2] }, { kind: 'puddle', count: 1, size: [2, 2] }, { kind: 'pillar', count: [2, 3], size: [1, 1] }],
          monsters: { rotgrub: 2, slug: 2, rothand: 3 } } },
        { recipe: { shape: PLAIN, shapes: [PINCH, TWIN_HALLS, ALCOVES, SANCTUM], dark: [12, 1, 22, 11], torches: 3, fallbackTorches: [{ tx: 13, ty: 2 }, { tx: 18, ty: 6 }, { tx: 13, ty: 10 }],
          fallback: paint(PLAIN, [[16, 3, 'S'], [16, 9, 'S'], [20, 6, 'S'], [11, 4, 'H'], [11, 8, 'H'], [18, 2, 'H'], [14, 6, 'b'], [19, 10, 'b']]),
          scatter: [{ kind: 'poison', count: 2, size: [2, 2] }, { kind: 'pillar', count: [2, 3], size: [1, 1] }],
          monsters: { slug: 3, rothand: 3, bat: 2 } } },
        { layout: WYRM_PIT }
      ]
    },
    {
      name: FLOOR6_NAME,
      power: { hp: 2.75, dmg: 2.05 },
      bossPower: { hp: 1.7, dmg: 1.5 }, // the boss gets this on top of power
      crowd: 1.8, // this many times the normal monsters in each room
      targetTime: 360, // seconds for the 'fast' star
      roomNames: FLOOR6_ROOM_NAMES,
      shop: null, // the last floor: beating Prismaurus ends the run
      stalactites: false,
      rooms: [
        { recipe: { shape: PLAIN, shapes: [SANCTUM, COURTYARD, ISLAND, CHAMBERS],
          fallback: paint(PLAIN, [[15, 3, 'C'], [15, 9, 'C'], [19, 6, 'C'], [12, 2, 'I'], [12, 10, 'I'], [8, 4, 'w'], [8, 8, 'w']]),
          scatter: [{ kind: 'pillar', count: [3, 5], size: [1, 1] }, { kind: 'spikes', count: 1, size: [2, 2] }],
          monsters: { crawler: 3, wisp: 2 } } },
        { recipe: { shape: PLAIN, shapes: [TWIN_HALLS, PINCH, ALCOVES, COURTYARD],
          fallback: paint(PLAIN, [[16, 3, 'C'], [16, 9, 'C'], [12, 6, 'C'], [19, 2, 'I'], [19, 10, 'I'], [20, 6, 'I']]),
          scatter: [{ kind: 'pillar', count: [3, 5], size: [1, 1] }, { kind: 'puddle', count: 1, size: [2, 2] }],
          monsters: { crawler: 3, wisp: 3 } } },
        { recipe: { shape: PLAIN, shapes: [ISLAND, SANCTUM, CHAMBERS, PINCH], dark: [12, 1, 22, 11], torches: 3, fallbackTorches: [{ tx: 13, ty: 2 }, { tx: 18, ty: 6 }, { tx: 13, ty: 10 }],
          fallback: paint(PLAIN, [[16, 3, 'C'], [16, 9, 'C'], [19, 6, 'G'], [13, 2, 'I'], [13, 10, 'I'], [20, 2, 'I']]),
          scatter: [{ kind: 'pillar', count: [2, 4], size: [1, 1] }],
          monsters: { crawler: 2, wisp: 3, golem: 1 } } },
        { layout: CRATER }
      ]
    }
  ];

  return { FLOORS, CRATER, WYRM_PIT, FLOOR5_NAME, FLOOR5_ROOM_NAMES, ROOST, ROOST_CORE, FLOOR4_NAME, FLOOR4_ROOM_NAMES, FLOOR3_NAME, FLOOR3_ROOM_NAMES, RIVER_STOPS, FLOOR1, FLOOR1_NAME, FLOOR1_ROOM_NAMES, FLOOR2_NAME, FLOOR2_ROOM_NAMES, PLAIN, ROOM_SHAPES };
});
