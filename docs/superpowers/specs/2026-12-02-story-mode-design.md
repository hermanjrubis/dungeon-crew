# Dungeon Crew: Story mode and new look (design)

Date: 2026-12-02, updated 2026-12-03 · Deadline: around Dec 20 (school project) · Owner: Drei

## Why

The game today is a crew dungeon run plus the town of Eldmere. Drei wants two things:
1. A solo **Story mode** that feels like the big RPGs: a real story, tasks, challenges, rewards and boss fights, while **traveling to different places**. Multiplayer stays.
2. It must **not look like every other pixel dungeon game**. Next to Rift Expedition (CrazyGames) ours looked the same: dark purple panels with gold borders, a stock pixel font, small hero sprites, synthesized beeps. It read as "AI generated." It needs its own identity and must be user friendly.

Decisions:
- **Look: "Iron & Fire"** (Dec 2, replacing Banig, which Drei turned down): pixel-art iron frames with gold rivets, forge-orange main buttons, Tiny5 titles, Jersey 15 text, warm night colors, no purple, no eyebrow tags. Centered main menu and a new logo. Done and live.
- **Story world: undecided.** Drei is not sure yet between the Filipino retelling below ("Ang Huling Buwan") and keeping today's world (Eldmere, Hearthhold). We build with today's world and keep every name and line in a data file, so switching later is an edit, not a rebuild.
- We reuse the existing monsters, bosses and floors. Their art stays.

## Goals

- From the main menu: **Story (solo)** and **Play with friends** (today's crew run).
- A complete story from start to ending: 6 chapters, 6 places, 6 bosses, joined by a world map.
- A new look everywhere (menus, lobby, HUD, shop, town, dialogs): Iron & Fire, readable on a sideways phone. (Done.)
- **Detailed heroes:** the town's avatar (the one you design yourself) is your hero in the dungeon too, drawn bigger. (Done.)
- **Real sound effects:** recorded samples, not synthesized beeps. (Done: Kenney's CC0 packs.)
- Story dungeons are explorable maps, not square rooms (see below).
- Progress saved on the device.

## Non-goals (for this deadline)

- Co-op story. Friends play "Play with friends".
- New monster or boss art. Monsters and bosses keep their sprites under their new names.
- Voice acting, accounts, cloud saves.

## Anti-goals

- Anything that still reads as the purple-and-gold "generic pixel RPG" look, or uses eyebrow tags.
- A story without an ending on demo day.
- Bosses tuned for four players that one player can't beat.
- Walls of text. Dialog is short lines, one at a time.
- Breaking today's multiplayer.

## The look: Iron & Fire (done)

- **Frames:** 9-slice pixel iron frames (client/assets/ui/panel.png) with gold rivets; iron buttons, forge-orange main buttons.
- **Colors:** night #140E0B, iron #4A3D34, cream text #FFF0D6, gold #F2B33D, ember #F28A1E; red, teal and leaf for health, energy and good news. No purple.
- **Fonts:** Tiny5 for titles, Jersey 15 for everything else.
- **User friendly:** every button has a word on it; one main action per screen; no eyebrow tags; a quick guide the first time you play.
- **Controls (done):** the same keys in town and dungeon: left click attack, right click or Q first skill, Space second skill, R potion, E interact. One action bar with skill pictures. Phones: twin sticks, drag-to-aim skills.

## Heroes: your avatar is your hero

- The town's layered avatar (hair, eyes, skin, outfit, weapon) is drawn in the dungeon too, at 2× (about 1.7 tiles tall), with walk, attack and hurt poses. That is far more detail than today's 27px class sprites.
- Your class still decides your weapon and skills. The look is yours.
- Crew runs use the same avatars, so friends see each other's real look.

## Sound

- Replace the synthesized sound effects with **real samples**: CC0 packs (for example Kenney's RPG, impact and UI packs), trimmed and mixed, with a few variations per sound so repeats don't sound robotic.
- Every action gets a fitting sound: footsteps per floor type, sword, arrow, spell, hits on slime, bone and stone, pickups, UI clicks, doors, boss roars, and a fanfare for chapter complete.
- Music stays, retuned to the new places.

## The story, Filipino version (one of two options): Ang Huling Buwan (The Last Moon)

If Drei keeps today's world instead, the same six-chapter shape is used with Eldmere's places and names; only the data file changes.

Long ago Bathala made seven moons for the sky. The **Bakunawa**, the great sea serpent, rose and swallowed six of them. The people banged pots and drums until it spat them out, but the moons broke into six **Mutya** (moon pearls) that fell across the islands. Creatures that swallowed a Mutya grew huge and cruel.

Now the last moon is fading. The Bakunawa is waking to finish its meal. **Lolo Tomas** in Sta. Luna knows the old story. If someone gathers the six Mutya and returns them to the sky, the moons will shine again and the Bakunawa will sleep for another thousand years. That someone is you.

| # | Place | What it's like | Dungeon (floor) | Boss (new name · sprite) | Mutya and blessing |
|---|---|---|---|---|---|
| 1 | **Sta. Luna** (today's Eldmere town) | Old pueblo: cobblestone plaza, simbahan, the Deepwell | Sunken Cellar | **Inang Burak** · Gloop Mother | Mutya ng Lupa: +15% max HP |
| 2 | **Barrio Kabute** | Forest village of giant-mushroom houses (mock S3) | Fungal Caverns | **Diwata ng Kabute** · Spore Queen | Mutya ng Gubat: potions heal 50% more |
| 3 | **Baryo Minahan** | Smoky mining town, blacksmiths | Molten Forge | **Datu Kalansay** · Hollow King | Mutya ng Apoy: +10% damage |
| 4 | **Kampo Banahaw** | Mountain camp, cold mist, crystal caves | Crystal Wastes | **Buwayang Kristal** · Prismaurus | Mutya ng Bundok: dash and move 10% faster |
| 5 | **Baryo Latian** | Stilt houses over a swamp, bangka boats | Rot Warrens | **Dakilang Ulupong** · Rothand Wyrm | Mutya ng Tubig: heal a little on every kill |
| 6 | **Baybay Buhangin** | Fishing coast with sand dunes | Dragon's Roost | **Bakunawa** · Ashmaw | The sixth Mutya, and the ending |

Chapters:
1. **Sta. Luna: Ang Paggising (The Waking).** Today's prologue and Chapter 1, retold: Lolo Tomas, Guildmaster Maren, Sister Lio, the Deepwell. Inang Burak swallowed the first Mutya.
2. **Barrio Kabute: Ang Diwatang Natutulog (The Sleeping Diwata).** The village is falling asleep from spores. The Diwata of the forest swallowed a Mutya and it poisoned her. You beat her, and she wakes up herself again and thanks you. She isn't evil, she was sick.
3. **Baryo Minahan: Ang Datung Walang Laman (The Hollow Datu).** The forges go cold. The skeleton king is Datu Kalansay, Sta. Luna's lost chief, kept alive by a Mutya. Freeing him lets him rest. You learn the Bakunawa is stirring.
4. **Kampo Banahaw: Kristal sa Ulap (Crystal in the Clouds).** Climbers vanish in the crystal caves. Buwayang Kristal, a crocodile turned to crystal, guards the Mutya.
5. **Baryo Latian: Lason sa Tubig (Poison in the Water).** The rot comes up through the swamp and reaches the farms, even Sta. Luna's. The Ulupong is the Bakunawa's servant.
6. **Baybay Buhangin: Ang Huling Buwan (The Last Moon).** The Bakunawa rises from the sea for the last moon. In the final fight the townsfolk bang pots and drums from the shore, like in the legend, which stuns it now and then. After the fight the seven moons return, and a **Pista ng Buwan** (moon festival) back in Sta. Luna is the ending and credits. Afterwards you can keep playing: side quests, trials, Hard rematches.

New monster names (sprites unchanged): Gloop → **Burak**, Mini Gloop → **Burak-burak**, Skitterbat → **Paniki**, Bone Archer → **Kalansay na Mamamana**, Sporecap → **Kabuteng Gala**, Rubble Golem → **Batong Higante**, Rotgrub → **Uod**, Acid Slug → **Linta**, Rot Hand → **Kamay ng Latian**, Crystal Crawler → **Alimangong Kristal**, Shard Wisp → **Santelmo**. Bosses as in the table. Crew runs use the new names too.

Language: English for menus and instructions, so anyone can play. Townsfolk talk in light Taglish ("Ay, salamat, iho!"), and places and creatures keep their Filipino names.

## How a chapter plays

1. **Arrive** in the place (first time: a short welcome scene).
2. **Main quest** steps in town: talk, fetch, small errands. The Journal and the quest box show the step and point the way.
3. **Dungeon:** explore that place's floor (an adventure map, below). Story lines play as you enter areas, and a scene plays before the boss.
4. **Boss fight:** an intro scene, a line when it gets angry at low health, a defeat line. Win to get the Mutya (blessing) and loot.
5. **Back in town:** people react, the chapter-end scene plays, and the next road opens.
6. **Side quests and trials** stay open.

If you fall, you go back to the inn and keep your progress and gold.

## Story dungeons are adventures, not square rooms

- **One big explorable map per floor:** areas of different sizes and shapes (a small entrance, a long gallery, a huge cavern, a tall side grotto, dead ends), joined by winding tunnels, ledges and a bridge over a chasm.
- **The camera follows the hero.** A minimap shows what you've explored, with fog over what you haven't.
- **Things to find:** chests in side areas, quest items, shortcuts, an optional elite.
- Areas get a name as you enter ("The Great Cavern"). Monsters stand in groups. Some areas close behind you until the group is beaten.
- The boss lair stays its own arena, so the existing boss fights keep working.
- Made from each floor's existing tiles, monsters and traps, hand-drawn as text grids (any size and shape).
- Crew runs keep today's rooms.

## Travel and the road

- **World map:** the island with the six places. Tap an opened place and your hero walks there.
- **Road events:** an ambush (one fight with the region's monsters), a traveling merchant, a lost traveler, a treasure chest.
- You can go back to visited places. They get new side quests as the story moves on.

## Trials, rewards, solo balance, saving

- **3 trials per boss** (for example no potions, under a time, no sleep). Each gives a reward once: gold, a title or a look.
- **Rewards:** a Mutya blessing per boss, gear (each place's shop sells the next weapon tier), gold, titles (for example "Gloopbane" becomes "Burak-slayer"), and new looks for your avatar.
- **Solo balance:** story runs scale monsters to one player: room monsters 60% health, bosses 50% health, 85% damage, then tuned by playing.
- **Saving:** on the device: place, chapter, quest steps, choices, blessings, trials, titles, gold, level. The inn saves. One slot plus "Start over".

## Multiplayer

"Play with friends" keeps today's rooms and crew run, with the new look, the avatars as heroes, the new names and the new sounds.

## How it's built (decided)

- **UI:** client/css/iron.css for the game page and the same rules in the town page. (Done.)
- **Avatars in the dungeon:** the town's avatar renderer is moved into a shared file. The game draws each hero's frames from it into Phaser textures at load. Server hitboxes don't change.
- **Sound:** recorded samples (client/assets/sfx, made by tools/sfx/build.py) with the code-made sounds as a fallback and for magic and music cues. (Done.)
- **Story runs on the server:** one floor (or one ambush room), solo balance, story lines as events, and results sent back.
- **Adventure maps:** rooms get any width and height; the client gets a following camera, a minimap and area names.
- **Places:** the town engine loads a place (map data and images) instead of only Eldmere. New places are drawn by generator scripts that reuse Eldmere's tiles and helpers, with their own themes.
- **Content** (quests, lines, trials, names) lives in data files, so text is easy to edit.
- Tests for the server parts, and browser checks of each screen on a laptop and a sideways phone.

## Schedule (honest)

- **Dec 2-3: The new look and feel (done).** Iron & Fire UI, avatar heroes in the dungeon, camera and targeting, one control layout, phone twin sticks, weapon feel, real sound effects.
- **Dec 4-8:** story data file (names and lines, either world), main menu modes, story save, story runs with solo balance, Chapter 1.
- **Dec 9-15: Story mode core.** Main menu modes, story save, story runs, solo balance, world map, adventure maps for floors 1-3, Barrio Kabute and Baryo Minahan, Chapters 2-3, and the ending scene.
- **Dec 16-18: Chapters 4-6** in a shorter form: smaller places, shorter quest chains, adventure maps for floors 4-6 (smaller ones if needed). Trials and road events.
- **Dec 19 to the deadline:** playtesting, balance, phone checks. No new features.

If time runs short, Chapters 4-6 get simpler places and shorter quests, never cut. The story always reaches its ending.

## Left to the builder

Exact layouts, NPC names and lines within the story above, ambush picks, trial targets, prices, balance numbers after playtesting, and which CC0 sounds fit best.
