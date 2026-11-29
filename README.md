# Dungeon Crew

A co-op dungeon crawler for 2–4 players that runs in the browser. Friends join a
room with a 4-letter code, pick a hero (Knight, Archer, Mage, Stonewarden or Engineer), and fight
through four floors:

- **Floor 1 · Sunken Cellar** — Gloops, Skitterbats, spike traps, crumbling floors, puddles, and the **Gloop Mother**.
- **Floor 2 · Fungal Caverns** — Bone Archers, Sporecaps, poison pools, falling stalactites, dark rooms lit with torches, and the **Spore Queen**.
- **Floor 3 · Molten Forge** — Rubble Golems (hit them from behind), lava geysers, a lava river crossed on a moving bridge, flame jets, burning, and **the Hollow King**.
- **Floor 4 · Dragon's Roost** — one last room of mixed monsters, then **Ashmaw, the Ember Dragon** on an island in a lava sea. Beat it to win.

After each floor a results screen shows your team's stars (clear it, nobody downed,
under the target time), everyone's stats and badges (MVP, Lifesaver, Untouchable).
Then the camp shop opens for **45 seconds**; when the time runs out (or everyone is
ready) the next floor starts. Your level, gold and gear carry over.

Heroes: **Knight** (Shield Bash, Taunt), **Archer** (Arrow Rain, Dodge Roll), **Mage**
(Fireball, Heal Circle), **Stonewarden** (tank: Rock Throw, Boulder Toss, Quake Stomp;
passive Thick Skin, 30% less damage) and **Engineer** (Wrench, Turret, Mine; passive
Scrapper, +10% gold).

The game has sound effects and background music (both made in code with Web Audio,
no sound files: `client/js/audio.js`, `client/js/music.js`). Change the
music and effects volume, or mute, on the menu or the pause screen; it's saved on your device.
**The traps move:** every new game places the spikes, pits, puddles, poison pools,
pillars and monsters differently (the room walls and the boss rooms stay the same).

Lava costs 50 HP and sends you back to the start of the room. Every attack and
hazard warns you first: watch for glowing vents, hissing nozzles, a flickering
bridge, raised fists and swords, and red circles on the floor.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm start
```

Open <http://localhost:3000>, type a name and press **Create room**.

### Play with friends on the same Wi-Fi

1. Run `npm start` on one laptop.
2. Find that laptop's IP address (Windows: `ipconfig`, Mac: System Settings → Wi-Fi → Details). It looks like `192.168.1.23`.
3. Friends open `http://192.168.1.23:3000` and type your room code, or you press **Copy invite link** in the lobby and send it to them.

If friends can't connect, allow Node.js through the laptop's firewall. Some school
networks block devices from talking to each other; then use the online option below.

### Put it online (Vercel + Cloudflare, free)

The game page is hosted on **Vercel**; the multiplayer server runs on
**Cloudflare** (a Worker with one Durable Object, `cloud/worker.js`). Neither sleeps.

1. **Cloudflare (the game server):** make a free account at
   [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create** →
   **Import a repository** → pick this repo. Keep the deploy command `npx wrangler deploy`.
   When it's done you get an address like `https://dungeon-crew.<you>.workers.dev`
   (open it: it should say "Dungeon Crew server is running").
   *(Or from your laptop: `npx wrangler login` then `npm run cloud:deploy`.)*
2. **Vercel (the page):** [vercel.com](https://vercel.com) → **Add New → Project** → import
   this repo. Under **Environment Variables** add `GAME_SERVER` = your Cloudflare address
   from step 1. Deploy. Share the `https://….vercel.app` link.

`vercel.json` tells Vercel to run `npm run build:web`, which copies the page into `dist/`
and points it at `GAME_SERVER`. To try the online setup on your own computer:
`npm run cloud:dev` (server on port 8787), then `GAME_SERVER=http://localhost:8787 npm run build:web`
and open `dist/` with any static file server.

## Controls

| Key | What it does |
|---|---|
| W A S D | Move |
| Mouse click | Attack toward the mouse |
| Q | Main skill (Shield Bash / Arrow Rain / Fireball) |
| Space | Second skill (Taunt / Dodge Roll / Heal Circle) |
| E (hold) | Revive a downed teammate next to you (3 seconds), or light a torch |
| 1 | Drink a Health Potion |
| 2 | Use a Revive Feather on the nearest downed teammate |
| Esc or the ⏸ button | Pause for the whole team (anyone can resume) |

If everyone goes down, the room starts over.

**On a phone or tablet** (`client/js/ui/touch.js`): hold the phone sideways (portrait shows a "turn sideways" screen
with a Fullscreen button). Drag anywhere on the left to move; the right side has Attack, both skills, Use (hold:
revive or light a torch), Potion and Feather, with cooldowns and counts. Attacks and skills aim at the nearest monster
(or the way you're walking). The buttons make the same input as the keyboard, so the server doesn't know the
difference. On a touchscreen laptop, moving the mouse hides the buttons and the mouse aims again.

## How the code is organized

```
server/          runs on the computer that hosts the game
  index.js       local web server + WebSocket, 20 updates per second
  hub.js         rooms, lobby and game messages (shared by the local and online servers)
  lobby.js       room codes, players, hero and color picks, host, start
  game.js        one game: rooms, doors, gold, XP, levels, reviving, room reset
  heroes.js      hero movement, attacks and skills
  enemies.js     Gloop and Skitterbat behaviour
  boss.js        Gloop Mother
  ai.js          helpers every monster uses (targeting, moving, touch damage)
  hazards.js     spikes, cracked floor, pits, puddles, poison, stalactites, torches
  forge.js       Floor 3-4 hazards: lava, the moving bridge, geysers, flame jets, crumbling platforms
  layout.js      builds random rooms from recipes (and checks they can be finished)
  archer.js, sporecap.js, queen.js     Floor 2 monsters
  golem.js, king.js, dragon.js         Floor 3-4 monsters
  shop.js        the camp shop
cloud/worker.js  the online server on Cloudflare (uses server/hub.js)
tools/           build-web.js (the Vercel page), make-sprites.js, town/ (Eldmere source and art generators)
shared/          used by BOTH the server and the browser
  data.js        every number: HP, damage, speeds, cooldowns, prices
  rooms.js       the room layouts, drawn with letters
  tiles.js       walls and collision
  sprites.js     the placeholder pixel art
client/          what the players' browsers load
  index.html     all the screens
  css/style.css  the look
  js/            menu, lobby, HUD, shop, results screen, sound (audio.js), and the Phaser dungeon scene
  assets/        sprite PNGs
  town/          Eldmere, the walk-around town (built by tools/town/build.py; open it from the menu)
test/            automated tests (npm test)
```

**The server is the referee.** Browsers only send which keys are pressed; the
server moves everyone, decides every hit and hands out gold. That keeps all
players' screens the same and makes cheating hard.

## Changing the game

- **Balance:** edit the numbers in `shared/data.js` (hero HP, damage, cooldowns, monster stats, shop prices).
- **Rooms:** `shared/rooms.js` holds the floors. Normal rooms are *recipes*: a fixed shape plus what to
  scatter at random (`spikes`, `pit`, `puddle`, `poison`, `pillar`) and which monsters to place. Boss rooms are
  hand-drawn letter grids (24 letters × 13 rows): `w` wall, `f` floor, `s` spikes, `x` cracked floor, `p` pit,
  `u` puddle, `o` poison pool, `d` door, `e` entry, `g` Gloop, `b` Skitterbat, `a` Bone Archer, `c` Sporecap,
  `M` Gloop Mother, `Q` Spore Queen. The random builder (`server/layout.js`) always keeps a safe path to the door.
- **Art:** replace any PNG in `client/assets/` with your own drawing of the same file name and size
  (heroes 48×48, Gloop and bat 48×48, Mini Gloop 32×32, Gloop Mother 96×96, Half Mother 64×64).
  `npm run sprites` rebuilds the placeholder art from `shared/sprites.js` (it overwrites the PNGs).

## Eldmere (the town)

**Explore Eldmere** on the main menu opens the walk-around town in its own page (`client/town/`, shown in an
iframe so its HUD and styles never clash with the dungeon's). Lolo Tomas walks you to the Circle of Callings to pick
a role (Knight, Archer, Mage, Warden, Engineer, Cleric). With a weapon, press E at the **Deepwell** and choose
*Go down*: you land back on the menu, and once you create or join a room the lobby picks that hero for you, in the
hero color closest to your outfit. The town sends `{ type: 'dc:dungeon', heroClass, color }` with `postMessage`;
`client/js/main.js` listens for it.

**Progress goes both ways.** After every cleared floor, `client/js/eldmere.js` saves what you earned (your gold,
plus XP for the floor, your kills and the stars) in `localStorage`; finishing the whole dungeon adds a bonus. The
next time Eldmere is open it collects it: Lolo welcomes you back, your town gold and level go up, and the quest
"Go down the Deepwell" is done. **Back to Eldmere** on the end screen takes you straight there.

**Chapter 1: The Gloop Mother.** After the prologue, Guildmaster Maren tells the story of the six Heart Shards
and the six Fallen who swallowed them. Get ready (Brannoc sharpens your weapon for 40 gold, and you pick glowing herbs
for Sister Lio's potions), then beat the Gloop Mother at the bottom of the Sunken Cellar in the real dungeon. The
results screen tells you when you found the shard; bring it to Maren to set it in the Deepwell, which glows from then
on, and earn the title **Gloopbane** (crewmates see it over your head). Things to come back for:

- **Pip's errands:** three a day (the same three for everyone on the same day), in town or down the Deepwell. Pip pays
  40 gold each, plus a bonus for all three.
- **Farmer Tess** asks you to clear the Fungal Caverns (floor 2).
- **Journal (J, or tap the quest box):** your chapter steps, Heart Shards, side quests, today's errands and your
  Deepwell record.

The chapter lives in `tools/town/src/part9.js`; the quest steps are in `part2.js`.

**Walk around with your crew.** Press **P** (or the *Party* button) in Eldmere to create a party and share its
4-letter code, or type a friend's code to join. A party is a normal room still in the lobby, so everyone in it sees
each other walking around town with name tags, levels and weapons, and on both maps. **G** waves. When anyone goes
down the Deepwell, the whole party moves to the lobby together, each with their own hero already picked. The town
only talks to the game page (`dc:here`, `dc:wave`, `dc:party-create` / `-join` / `-leave`); `client/js/main.js`
relays to the server, and `server/town.js` checks and forwards `town:here`, `town:wave` and `town:descend` to the
party only.

- **Edit the town:** change `tools/town/src/` (page markup in `head.html`, code in `part1-9.js`), then run
  `python3 tools/town/build.py`. Don't edit `client/town/town.js` by hand: the build overwrites it.
- **Redraw the map or the characters:** `python3 tools/town/build.py --art` (needs Python with Pillow and numpy).
  `gen/world2.py` draws the map, houses and props, `gen/map_objects.py` places chests, pots and herbs, and
  `gen/avatar2_export.py` packs the hair, faces, outfits and weapons into `client/town/data/avatar.json`.

## Music, title screen and settings

- **Music** is chiptune played by code (`client/js/music.js`, no audio files): the menu, the shop, one song per floor,
  bosses, victory, and Eldmere's own day and night songs. Inside Eldmere the town tells the game page which one fits
  (`dc:song`: day, night, or the boss song when King Gloop is near).
- **Title screen:** `client/js/titlebg.js` draws torchlight, embers and a crew of heroes marching across the floor
  with a slime after them, from the real sprite sheets. It sleeps when the menu is hidden and holds still when the
  system asks for less motion.
- **Settings** (main menu, or the *Settings* button in Eldmere's help card): music and effects volume, mute, screen
  shake on/off, fullscreen, and *Restart Eldmere* (two taps; clears only `eldmere-*` saves, keeps your name and sound).
  Game settings live in `client/js/prefs.js` as `dc-pref-*`; the town reads the same localStorage, so mute, effects
  volume and screen shake apply there too.

## When someone drops mid-run

If a player refreshes or loses their connection during a run, the server keeps their hero standing for 60 seconds
(`REJOIN_MS` in `server/hub.js`). Each player gets a secret pass in `game:start`; the browser keeps it in that tab
(`sessionStorage`, `dc-run`) and, after a refresh or a dropped connection, rejoins with `room:rejoin` as the same
hero, with their gold and gear. Leaving on purpose (Leave, Back to menu, Back to Eldmere) forgets the pass. Joining a
run that already started is still not allowed.

## Tests

```bash
npm test
```

The tests check the game rules (combat, monsters, hazards, the boss, the shop, the lobby)
and start a real server with two fake players to check the multiplayer connection.

Testing shortcuts (set before `npm start`):

- `DEBUG_SKIP_TO_SHOP=1` — jump straight to the shop with 150 gold.
- `DEBUG_FLOOR=2` — start on Floor 2 with 300 gold (`3` gives 500 gold, `4` gives 900).
- `DEBUG_ROOM=3` — start in room 4 of that floor (counting from 0), e.g. the boss.

On Windows PowerShell: `$env:DEBUG_FLOOR=2; npm start`.
