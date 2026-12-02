# Story Mode: "The Heart of the Well" (design)

Date: 2026-12-02 · Deadline: around Dec 20 (school project) · Owner: Drei

## Why

The game today is one long crew run through six floors, plus the town of Eldmere with a prologue and Chapter 1. Drei wants it to feel like the big RPGs: a solo **Story mode** with a real story, tasks, challenges, rewards and big boss fights, where you **travel to different places**, not just one town. Multiplayer stays. We build Story mode out of what already exists: 6 floors, 14 monsters, 6 bosses, the Eldmere town engine and its avatar.

## Goals

- From the main menu: **Story (solo)** and **Play with friends** (today's crew run, unchanged).
- A complete story from start to ending: 6 chapters, one per region, each ending in a boss.
- Six walkable places joined by a **world map**; roads open as you beat bosses; things happen on the road.
- In every place: people to talk to, main quests, side quests, a shop, an inn (save + rest) and a dungeon entrance.
- Optional **trials** (challenges) per chapter, and **rewards**: gold, gear, titles, and a Shard Blessing per boss.
- Works on a sideways phone as well as a laptop. Progress is saved.

## Non-goals (for this deadline)

- Co-op story (story is solo; crews play "Play with friends").
- New monster or boss art. New places reuse our tiles with a new color theme; new people reuse the avatar maker.
- Voice acting, cutscene animation, accounts or cloud saves.

## Anti-goals (a failure even if it "works")

- A story without an ending on demo day.
- Bosses tuned for four players that one player can't beat.
- Long walls of text. Dialog is short lines, one at a time, like today's.
- Breaking today's multiplayer.

## Approach (picked: rough first, then polish)

1. **Rough first, then polish (picked).** By about **Dec 9**, the whole story is playable start to end in short form: world map, six small villages, each floor as a story chapter, solo-tuned bosses and the ending. Dec 10-17: richer scenes, side quests, trials, road events, rewards. Dec 18 on: testing and fixes only.
2. One region at a time, fully finished. Rejected: risks no ending by the deadline.
3. Menu villages, no walking. Rejected: loses the "travel around" feel.

## The world

| # | Place | Look | Dungeon (existing floor) | Boss | Shard Blessing (reward) |
|---|---|---|---|---|---|
| 1 | **Eldmere**, home village | today's town | Sunken Cellar | Gloop Mother | Gloop Heart: +15% max HP |
| 2 | **Mossbrook**, forest village of giant-mushroom houses | green and purple, glowing caps | Fungal Caverns | Spore Queen | Spore Shard: potions heal 50% more |
| 3 | **Cindervale**, smoky mining town of smiths | dark stone, orange light | Molten Forge | Hollow King | Ember Shard: +10% damage |
| 4 | **Ashpeak Camp**, tents on a mountain trail | snow and gray rock | Dragon's Roost | Ashmaw | Sky Shard: dash and move 10% faster |
| 5 | **Bogwater**, swamp fishing village on stilts | murky green water, boardwalks | Rot Warrens | Rothand Wyrm | Root Shard: heal a little on every kill |
| 6 | **Glasswind**, desert town under crystal cliffs | sand and blue crystal | Crystal Wastes | Prismaurus | (the ending) |

Eldmere stays the biggest place. The new villages are smaller: a plaza and a few streets, about a third of Eldmere.

## The story

Long ago a star fell on Starfall Hill and shattered into six **Heart Shards** that sank through the Deepwell into the deep places of the land. Monsters that swallowed a shard grew into the bosses. The shards are waking, and the land is getting sick. Lolo Tomas, Maren and the Guild send you to bring them back.

1. **Eldmere: The Well Wakes.** Prologue and Chapter 1 as they are today (choose your weapon, slimes, the Guild, Sister Lio's herbs), ending with the Gloop Mother and the first shard. Maren sends you east.
2. **Mossbrook: Spores on the Wind.** Mossbrook's people are falling asleep from spores. Help the herbalist make a cure from cavern ingredients, then end it at the source: the Spore Queen.
3. **Cindervale: The Hollow Crown.** The smiths' forges are going cold. Old carvings and a smith's story reveal that the Hollow King was Eldmere's lost ruler, kept alive by a shard. Free him.
4. **Ashpeak: The Dragon's Hoard.** Ashmaw guards its shard like an egg. The camp elder asks you to talk first. The fight still happens, but your choice (fight at once, or hear it out) changes its last words and the camp's thanks.
5. **Bogwater: Rot Below.** The rot is coming up through the water and reaching the farms, even Farmer Tess's back home. Fix the fish traps and the boardwalks, find the Wyrm's nest and burn it out.
6. **Glasswind: The Last Light.** Prismaurus is made of crystal that grew from the shards, and it wants the other five. Final battle, then back to Starfall Hill to relight the star over Eldmere. Ending scene and credits. Afterwards you can keep playing: side quests, trials, and boss rematches on Hard.

## How a chapter plays

1. **Arrive** in the village (first time: a short welcome scene).
2. **Main quest** steps in town: talk to people, fetch things, small errands. The Journal (J) and the quest box show the step and an arrow, like today.
3. **Dungeon:** enter that place's floor. It is the existing floor's rooms ending in its boss, played solo, with story lines when entering rooms and a scene before the boss.
4. **Boss fight:** the boss gets an intro line, a line when it gets angry at low health, and a defeat line. Win, and you get the shard (Shard Blessing) plus loot.
5. **Back in the village:** the people react, the chapter's ending scene plays, and the road to the next place opens on the world map.
6. **Side quests and trials** stay open to finish any time.

If you fall in the dungeon, you go back to the village inn and keep your progress and gold (no game over).

## Story dungeons are adventures, not square rooms (Drei, Dec 2)

Story dungeons are **one big explorable map per floor**, not a row of same-size square rooms:
- **Areas of different sizes and shapes:** a small entrance, a long low gallery, a huge cavern, a tall side grotto, dead ends. Walls follow the rock, they are not straight boxes.
- **Winding paths** between areas: narrow ledges, tunnels, a bridge over a chasm, pools to walk around.
- **The camera follows the hero.** A **minimap** shows what you have explored, with fog over what you haven't.
- **Things to find:** chests in side areas, quest items (like Glowcaps), shortcuts, an optional elite.
- Each area gets a name as you enter it ("The Great Cavern"), and some get a story line.
- Monsters stand in groups in each area. Some areas close behind you until the group is beaten.
- The **boss lair** is still its own arena, so the existing boss fights keep working.
- Built from each floor's existing tiles, monsters and traps. Maps are hand-made as text grids (like today's rooms, just bigger and any shape), one per floor.
- Crew runs keep today's rooms.

Mock: canvas boards S1-S7 ("Story mode mock"), including S4 for this.

## Travel and the road

- **World map:** a painted map with the six places and the roads between them. Tap a place you have opened, and your hero walks the road there (a few seconds).
- **Road events:** on some trips something happens on the way:
  - **Ambush:** a short fight in one room of a nearby floor, with the region's monsters.
  - **Traveling merchant:** a few rare items.
  - **Lost traveler:** help them for a reward.
  - **Treasure chest.**
- You can go back to any place you have visited. Old places get new side quests as the story moves on.

## Trials (challenges), 3 per chapter

Examples, set per boss: beat the boss without potions; clear the floor in under N minutes; beat an elite on the floor; take less than N damage from the boss. Each trial gives a reward once (gold, a title, or a look for your hero). The Journal lists them with checkmarks.

## Rewards

- **Shard Blessings:** one per boss (table above). They last for the whole story and are shown in the Journal.
- **Gear:** each region's shop sells the next weapon tier for your class, and bosses drop gear.
- **Gold and potions:** as today.
- **Titles:** shown over your name in town ("Gloopbane" already exists), for example "Queen's Bane" and "Dragon Friend".
- **Hero looks:** a few unlockable looks from the avatar maker.

## Solo balance

Story runs are one player, so monsters and bosses in story runs have less health and hit a bit softer. Starting numbers: room monsters 60% health, bosses 50% health, 85% damage. We tune these by playing. Elites, crits and everything else stay.

## Saving

Story progress is saved on the device: current place, chapter, quest steps, flags and choices, Shard Blessings, trials, titles, gold and level. The inn saves; dying sends you back to the inn. One save slot, plus a "Start over" in Settings.

## Multiplayer

**Play with friends** stays exactly as today: rooms with codes, the six-floor crew run, Eldmere as a shared hub with parties. Story progress doesn't change crew runs, except that your hero's look carries over.

## How it's built (decided)

- **Server:** a "story run" option for the existing dungeon game: one floor only (or one room for an ambush), solo balance, story lines sent as events, and the result (won, trials met, loot) sent back. The same server and the same rooms as crew runs.
- **Town engine:** learns to load a **place** (map data and images per place) instead of only Eldmere. The new villages are drawn by new generator scripts that reuse Eldmere's tiles and helpers, each with a color theme.
- **World map:** a new screen inside the town page.
- **Story content** (quests, people, lines, trials) lives in data files per chapter, so lines are easy to edit.
- Tests for the server parts (story run, balance, results), and a browser check of each place and boss on a sideways phone.

## Left to the builder

The exact village layouts, people's names and lines (within the story above), ambush room picks, trial targets, prices, and balance numbers after playtesting.

## Schedule

- **Dec 3-9:** menu modes, story save, story runs on the server, place loading, world map, the 5 new villages in simple form, the main story steps and the ending, solo balance. Playable start to end.
- **Dec 10-17:** dialog and scenes, boss lines, side quests, trials, road events, Shard Blessings, titles, shops per region.
- **Dec 18 to the deadline:** playtesting, balance, fixes, phone checks. No new features.
