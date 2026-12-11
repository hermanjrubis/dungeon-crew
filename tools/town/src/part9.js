
// ---------------- Chapters 1-6: The Six Fallen and the Heart Shards. Plus Pip's daily errands, Tess's request, the Journal (J).
const CH1 = 8, SHARD_Q = 12, CH1_END = 14;
const CH2 = 14, SHARD2_Q = 18, CH2_END = 20;
const CH3 = 20, SHARD3_Q = 21, CH3_END = 23;
const CH4 = 23, SHARD4_Q = 24, CH4_END = 26;
const CH5 = 26, SHARD5_Q = 27, CH5_END = 29;
const CH6 = 29, SHARD6_Q = 31, CH6_END = 33;
const STORY_END = CH6_END;
const SHARP_COST = 40;
const FALLEN = ['Gloop Mother', 'Spore Queen', 'Hollow King', 'Ember Dragon', 'Rot Wyrm', 'Prismaurus'];
const PROLOGUE_STEPS = ['Talk to Lolo Tomas', 'Follow Lolo Tomas', 'Choose your weapon', 'Defeat 3 slimes', 'Collect 30 gold', 'Report to Guildmaster Maren', 'Find the Mossy Grotto', 'Look down the Deepwell'];
const CH1_STEPS = ['Report to Guildmaster Maren', 'Sharpen your weapon at the Forge', 'Pick 3 glowing herbs', 'Bring the herbs to Sister Lio', 'Defeat the Gloop Mother', 'Bring the Heart Shard to Maren'];
const CH2_STEPS = ['Talk to Guildmaster Maren', 'Visit Farmer Tess', 'Defeat 4 sporecaps', 'Bring the spores to Sister Lio', 'Defeat the Spore Queen', 'Bring the Heart Shard to Maren'];
const CH3_STEPS = ['Talk to Brannoc at the Forge', 'Defeat the Hollow King', 'Bring the Heart Shard to Maren'];
const CH4_STEPS = ['Talk to the Wandering Delver', 'Defeat Ashmaw', 'Bring the Heart Shard to Maren'];
const CH5_STEPS = ['Talk to Old Fisher Ben', 'Defeat the Rothand Wyrm', 'Bring the Heart Shard to Maren'];
const CH6_STEPS = ['Pick 3 blue crystals', 'Bring the crystals to Sister Lio', 'Defeat Prismaurus', 'Return the final Heart Shard to Maren'];
const CHAPTER_META = [
  { start: 0, name: 'Prologue · A New Delver', short: 'Prologue', sub: '', cardLead: '', steps: PROLOGUE_STEPS },
  { start: CH1, name: 'Chapter 1 · The Gloop Mother', short: 'Chapter 1', sub: 'The Gloop Mother', cardLead: 'Something stirs at the bottom of the Deepwell.', steps: CH1_STEPS },
  { start: CH2, name: 'Chapter 2 · The Spore Queen', short: 'Chapter 2', sub: 'The Spore Queen', cardLead: 'Spores are drifting up from below, and the farm is the first to feel it.', steps: CH2_STEPS },
  { start: CH3, name: 'Chapter 3 · The Hollow King', short: 'Chapter 3', sub: 'The Hollow King', cardLead: 'Heat and embers rise from the Molten Forge below.', steps: CH3_STEPS },
  { start: CH4, name: 'Chapter 4 · The Ember Dragon', short: 'Chapter 4', sub: 'The Ember Dragon', cardLead: 'Ash and roar drift up from the Dragon\'s Roost.', steps: CH4_STEPS },
  { start: CH5, name: 'Chapter 5 · The Rot Wyrm', short: 'Chapter 5', sub: 'The Rot Wyrm', cardLead: 'Foul poison seeps from the Rot Warrens below.', steps: CH5_STEPS },
  { start: CH6, name: 'Chapter 6 · The Crystal Wastes', short: 'Chapter 6', sub: 'The Crystal Wastes', cardLead: 'A prism beam shines in the deepest dark.', steps: CH6_STEPS },
];
const SHARD_CHAPTERS = [
  { shards: 1, bossQ: SHARD_Q, floor: 0, floorName: 'Sunken Cellar', title: 'Gloopbane',
    beam: [255, 140, 200], ring: [255, 180, 220], spark: '#FF9AD0',
    cardSub: 'One Heart Shard is home. Five Fallen still hold the rest.',
    loloLines: ['Apo... is that what I think it is? You beat the Gloop Mother!', 'That glow in your hands is a Heart Shard. Hurry, take it to Maren at the Guild Hall!'],
    marenAsk: ['Is that... a Heart Shard? After all these years.', 'Hold it over the Deepwell. The Heart remembers where it belongs.'],
    marenPlaced: ['Feel that? The water in the well is warm again. One shard home, five to go.', 'For this, the Guild names you Gloopbane. Wear it proudly. Your crewmates will see it over your head.'],
    reward: [150, 200, 0] },
  { shards: 2, bossQ: SHARD2_Q, floor: 1, floorName: 'Fungal Caverns', title: 'Sporebane',
    beam: [180, 255, 160], ring: [200, 255, 180], spark: '#A8F08A',
    cardSub: 'Two Heart Shards are home. Four Fallen still wait below.',
    loloLines: ['You are back, and awake! The Spore Queen is beaten?', 'Another Heart Shard... Go, apo, Maren is waiting!'],
    marenAsk: ['The second shard. It is cold, like it has been asleep.', 'Hold it over the Deepwell, like before.'],
    marenPlaced: ['Two shards. The air in town already smells cleaner. Tess will have her mushrooms back.', 'The Guild names you Sporebane. And this is from all of us.'],
    reward: [250, 300, 2] },
  { shards: 3, bossQ: SHARD3_Q, floor: 2, floorName: 'Molten Forge', title: 'Crownbreaker',
    beam: [255, 170, 80], ring: [255, 200, 120], spark: '#FFB050',
    cardSub: 'Three Heart Shards are home. Halfway to restoring the Heart.',
    loloLines: ['You survived the Molten Forge, apo! The Hollow King is defeated?', 'That ember-hot Heart Shard belongs in the well. Take it to Maren!'],
    marenAsk: ['This shard burns like a forge coal. The Hollow King guarded it for centuries.', 'Hold it over the Deepwell, Delver.'],
    marenPlaced: ['Three shards home! Halfway there, and the hearths in town burn steadier already.', 'The Guild names you Crownbreaker. Speak to the Wandering Delver next — Ashmaw stirs below the forge.'],
    reward: [300, 350, 1] },
  { shards: 4, bossQ: SHARD4_Q, floor: 3, floorName: "Dragon's Roost", title: 'Dragonslayer',
    beam: [255, 100, 70], ring: [255, 150, 100], spark: '#FF7048',
    cardSub: 'Four Heart Shards are home. Only two Fallen remain.',
    loloLines: ['You brought down Ashmaw?! Even the old songs did not dare that!', 'Take the fourth Heart Shard to Maren right away, apo!'],
    marenAsk: ['A dragon\'s Heart Shard... Eldmere owes you more than coin can pay.', 'Set it into the Deepwell with the others.'],
    marenPlaced: ['Four shards home! Even the smoke over the hills is clearing.', 'The Guild names you Dragonslayer. Old Fisher Ben saw something foul near the lake — go ask him.'],
    reward: [400, 450, 2] },
  { shards: 5, bossQ: SHARD5_Q, floor: 4, floorName: 'Rot Warrens', title: 'Wyrmbane',
    beam: [140, 240, 120], ring: [180, 255, 150], spark: '#9BE870',
    cardSub: 'Five Heart Shards are home. One last Fallen guards the final shard.',
    loloLines: ['You made it out of the Rot Warrens alive, apo! The Wyrm is no more!', 'Bring that fifth Heart Shard to Maren — only one left after this!'],
    marenAsk: ['The fifth shard. Even through the poison, its light is pure.', 'Hold it over the Deepwell, Delver.'],
    marenPlaced: ['Five shards home! The lake runs clear again. Only Prismaurus remains in the Crystal Wastes.', 'The Guild names you Wyrmbane. Gather three blue crystals around town for Sister Lio before the final climb down.'],
    reward: [500, 550, 2] },
  { shards: 6, bossQ: SHARD6_Q, floor: 5, floorName: 'Crystal Wastes', title: 'Heartkeeper',
    beam: [140, 220, 255], ring: [200, 240, 255], spark: '#9AD7F0',
    cardSub: 'All six Heart Shards are home!',
    loloLines: ['Prismaurus is defeated! Apo, you have all six Heart Shards!', 'Maren and the whole town are waiting. Place the last shard in the Deepwell!'],
    marenAsk: ['The sixth and final Heart Shard... After all these years, the Heart can be whole again.', 'Hold it over the Deepwell, hero. Finish what you started.'],
    marenPlaced: ['Look at the Deepwell! All six Heart Shards are home, and the Heart of Eldmere beats once more.', 'The Guild names you Heartkeeper, savior of Eldmere. Every floor below is now yours to delve anytime!'],
    reward: [750, 800, 3] },
];
const story = store.get('eldmere-story', { shards: 0, title: null, sharp: false, tess: 0, pipMet: false, cleared: [] });
if (!Array.isArray(story.cleared)) story.cleared = [];
if (story.vest) { P.max = maxHpFor(P.lv); P.hp = P.max; }
const say = (...a) => { openDialog(...a); return true; };
function saveStory() { store.set('eldmere-story', story); }
function chapterOf(i) {
  if (i >= STORY_END) return null;
  let meta = CHAPTER_META[0];
  for (const c of CHAPTER_META) if (i >= c.start) meta = c;
  return { name: meta.short, step: i - meta.start + 1, of: meta.steps.length };
}
const WELL = { x: 48.5 * T, y: 34.6 * T };

function chapterCard(label, title, sub, then) {   // a big title card, then the normal quest banner
  $('qbl').textContent = label; $('qbt').textContent = title; $('qbh').textContent = sub;
  if (toastT > 0) { toastQueue.unshift([$('toast').firstChild.textContent, $('toast').lastChild.textContent]); toastT = 0; $('toast').style.display = 'none'; }   // the card goes first
  const b = $('qbanner'); b.classList.remove('show'); b.classList.add('chapter'); void b.offsetWidth; b.classList.add('show'); qbT = 4.4; sfx.level();
  setTimeout(() => { b.classList.remove('chapter'); if (then) then(); }, 4500);
}
function nearestHerb(kind = 'herb') { let b = null, bd = 1e9; for (const h of HERBS) if (!h.gone && h.k === kind) { const d = Math.hypot(h.x - P.x, h.y - P.y); if (d < bd) { bd = d; b = h; } } return b ? { x: b.x, y: b.y - 18 } : null; }
function gift(gold, xp, pots) {
  if (gold) { P.gold += gold; store.set('eldmere-gold', P.gold); floats.push({ x: P.x, y: P.y - 60, text: `+${gold} gold`, c: '#F2C14E', life: 1.6, s: 1.5, vy: -30 }); sfx.coin(); }
  if (pots) { P.pots += pots; floats.push({ x: P.x - 14, y: P.y - 78, text: `+${pots} potion${pots > 1 ? 's' : ''}`, c: '#E58FB8', life: 1.6, s: 1.2, vy: -30 }); }
  burst(P.x, P.y - 20, '#FFE68A', 24, 140, .7); if (xp) gainXp(xp);
}

// ---------------- who has something for you (gold "!" over their head)
function npcHasNews(name) {
  if (name === 'Lolo Tomas') return Q.i === 0;
  if (name === 'Guildmaster Maren') return Q.i === 5 || Q.i === CH1 || Q.i === CH2 || SHARD_CHAPTERS.some((c) => Q.i === c.bossQ + 1);
  if (name === 'Brannoc') return (Q.i === CH1 + 1 && P.gold >= SHARP_COST) || Q.i === CH3;
  if (name === 'Sister Lio') return Q.i === CH1 + 3 || Q.i === CH2 + 3 || Q.i === CH6 + 1;
  if (name === 'Pip') return Q.i >= CH1 && (!story.pipMet || errandsReady());
  if (name === 'Farmer Tess') return Q.i === CH2 + 1 || (Q.i > CH1 && Q.i < CH2 && (story.tess === 0 || story.tess === 2));
  if (name === 'Wandering Delver') return Q.i === CH4;
  if (name === 'Old Fisher Ben') return Q.i === CH5;
  return false;
}

// ---------------- talking to people during the chapter. Returns true when it handled the talk.
function storyTalk(name) {
  const w = P.role ? ROLES[P.role].wname : 'weapon';
  if (name === 'Guildmaster Maren') {
    const turnIn = SHARD_CHAPTERS.find((c) => Q.i === c.bossQ + 1);
    if (turnIn) return say(name, turnIn.marenAsk, () => placeShardFor(turnIn));
    if (Q.i === CH1) return say(name, ['You saw something in the Deepwell? Lolo told me. Sit down, Delver, and listen.',
      'Long ago the Heart of Eldmere kept this valley warm and safe. Then it shattered into six Heart Shards, and six monsters swallowed them. We call them the Fallen.',
      'The first is the Gloop Mother. She nests at the bottom of the Sunken Cellar, and every slime in our fields is one of her children.',
      'Do not go down unready. Brannoc will sharpen your weapon, and Sister Lio knows her herbs. Then bring me that shard.'], () => advance());
    if (Q.i > CH1 && Q.i < SHARD_Q) return say(name, 'Get ready first: Brannoc at the Forge, then Sister Lio at the Moon Chapel. Then the Gloop Mother.');
    if (Q.i === SHARD_Q) return say(name, 'The Gloop Mother waits in the last room of the Sunken Cellar. Go down the Deepwell, Delver. She is bigger than she sounds.');
    if (Q.i === CH2) return say(name, ['Gloopbane. Good, you came. We have trouble, and it smells like mushrooms.',
      'Spores are drifting up the Deepwell at night. Under the Sunken Cellar lie the Fungal Caverns, and the second of the Fallen lives there: the Spore Queen.',
      'Farmer Tess saw it first. Her fields are getting sick. Go see her east of town, then we will plan.'], () => advance());
    if (Q.i > CH2 && Q.i < SHARD2_Q) return say(name, 'Help Tess and Sister Lio first. Spores in your lungs will put you to sleep down there.');
    if (Q.i === SHARD2_Q) return say(name, 'The Fungal Caverns are under the Sunken Cellar. Go down alone and the Deepwell takes you straight there. Keep that ward close.');
    if (Q.i >= CH3 && Q.i < CH3_END) return say(name, Q.i === CH3 ? 'Heat is rising from the Molten Forge. Talk to Brannoc at his forge first.' : 'The Hollow King waits at the bottom of the Molten Forge. Watch the lava and flame jets!');
    if (Q.i >= CH4 && Q.i < CH4_END) return say(name, Q.i === CH4 ? 'Ashmaw rules the Dragon\'s Roost. Ask the Wandering Delver northwest of town how to survive it.' : 'Bring down Ashmaw in the Dragon\'s Roost and claim the fourth Heart Shard.');
    if (Q.i >= CH5 && Q.i < CH5_END) return say(name, Q.i === CH5 ? 'Old Fisher Ben saw poison creeping into the lake. Talk to him south of town.' : 'The Rothand Wyrm lurks in the Rot Warrens. Watch where the ground cracks before it erupts!');
    if (Q.i >= CH6 && Q.i < CH6_END) return say(name, Q.i < SHARD6_Q ? 'Gather three blue crystals and bring them to Sister Lio before facing Prismaurus.' : 'Prismaurus guards the final Heart Shard in the Crystal Wastes. Use the pillars as cover when it charges!');
    if (Q.i >= STORY_END) return say(name, [`All six Heart Shards shine in the Deepwell again, ${story.title || 'Heartkeeper'}.`, 'Eldmere is safe, and you can choose any floor at the Deepwell whenever you want another adventure.']);
    if (Q.i >= CH1_END) return say(name, `${story.shards} shard${story.shards === 1 ? '' : 's'} home, ${6 - story.shards} to go. Rest up, ${story.title || 'Delver'}.`);
    return false;
  }
  if (name === 'Brannoc') {
    if (Q.i === CH1 + 1) {
      if (P.gold < SHARP_COST) return say(name, [`So Maren sent you. Let me see that ${w}... dull as a spoon.`, `${SHARP_COST} gold and I will put an edge on it. You have ${P.gold}. Slimes drop coins, you know.`]);
      return say(name, [`So Maren sent you. Let me see that ${w}... dull as a spoon.`, `${SHARP_COST} gold and I will put an edge on it that the Gloop Mother will remember.`], null, null,
        [{ label: `Pay ${SHARP_COST} gold`, fn: sharpen }, { label: 'Not yet', fn: null }]);
    }
    if (Q.i === CH3) return say(name, ['Can you feel that heat from the well? Under the caverns lies the Molten Forge, and the Hollow King rules it.',
      'Watch out for Rubble Golems down there — their stone shields block hits from the front. Circle behind them, and never linger on glowing vents.',
      'Go down the Deepwell alone to enter the Molten Forge. Bring back that third Heart Shard!'], () => advance());
    if (story.sharp) return say(name, `That edge still holding? Good. Bring me ore and scales from below and we will talk about real gear.`);
    return false;
  }
  if (name === 'Sister Lio') {
    if (Q.i === CH1 + 2) return say(name, `Glowing herbs, child. The green ones. Pick ${3 - Q.n} more and bring them to me.`);
    if (Q.i === CH2 + 2) return say(name, `Sporecap spores, child, ${4 - Q.n} more. Whisperwood is full of them, west of town.`);
    if (Q.i === CH6) return say(name, `Blue crystals, child. Pick ${3 - Q.n} more around Eldmere and bring them to me.`);
    if (Q.i === CH2 + 3) return say(name, ['Spores from Whisperwood... and they are the same ones in Tess\'s fields. The Spore Queen is waking.',
      '(Sister Lio mixes the spores with moonwater until they stop glowing.)',
      'A Spore Ward, and three potions with it. The Queen puts people to sleep with her clouds. Do not stand in them, and you will be fine.'], () => { gift(0, 60, 3); toast('Got a Spore Ward and 3 potions', 'Now the Spore Queen: Deepwell, Go down alone.'); advance(); });
    if (Q.i === CH1 + 3) return say(name, ['Glowcaps! Fresh ones, too. Give me a moment.', '(Sister Lio grinds the herbs and pours them into three little bottles.)',
      'Three healing potions. The Gloop Mother splits apart when she is hurt, and her little ones bite. Drink before you fall, not after.'], () => { gift(0, 40, 3); toast('Got 3 potions', 'Press R (or the Pot button) to drink one.'); advance(); });
    if (Q.i === CH6 + 1) return say(name, ['Blue crystals! Feel how they hum against each other.',
      '(Sister Lio shapes them into a Prism Charm and packs three fresh potions.)',
      'Prismaurus fires a sweeping beam of crystal light. Hide behind the stone pillars when its spines glow, then strike!'], () => { gift(0, 120, 3); toast('Got a Prism Charm and 3 potions', 'Final Fallen: Prismaurus in the Crystal Wastes.'); advance(); });
    return false;
  }
  if (name === 'Pip') { talkPip(); return true; }
  if (name === 'Farmer Tess') {
    if (Q.i <= CH1) return false;
    if (Q.i === CH2 + 1) return say(name, ['Oh, thank the Moon, a Delver! Look at my fields. Grey fuzz on everything, and it spreads every night.',
      'The spores come out of Whisperwood after dark, on those walking mushrooms. Sporecaps, Lolo calls them.',
      'Bring some of their spores to Sister Lio. If anyone can make sense of them, she can.'], () => { if (story.tess < 1) { story.tess = 1; saveStory(); } advance(); });
    if (Q.i > CH2 + 1 && Q.i <= SHARD2_Q) return say(name, 'My poor mushrooms. Please hurry, dear, the fuzz is on the beans now.');
    if (story.tess === 0) return say(name, ['Spores ate half my mushroom farm. They blow up from the Fungal Caverns, the floor under the Sunken Cellar.',
      'Clear the caverns for me? I will pay you in coin and my famous mushroom stew.'], null, null,
      [{ label: 'I will do it', fn: () => { story.tess = 1; saveStory(); toast('Side quest: Tess\'s Farm', 'Clear the Fungal Caverns (floor 2 of the Deepwell). See it in your Journal (J).'); sfx.chime(); } }, { label: 'Maybe later', fn: null }]);
    if (story.tess === 1) return say(name, 'The Fungal Caverns are under the Sunken Cellar: floor 2 of the Deepwell. Good luck, dear.');
    if (story.tess === 2) return say(name, ['You did it! The air smells like soil again instead of spores.', 'Here: 200 gold, and two bowls of stew for the road.'], () => { story.tess = 3; saveStory(); gift(200, 150, 2); });
    return say(name, 'My mushrooms are growing back! Come by any time, Delver.');
  }
  if (name === 'Wandering Delver') {
    if (Q.i === CH4) return say(name, ['I climbed out of Dragon\'s Roost with singed boots and a story. Ashmaw nests on a stone island over a sea of lava.',
      'When it takes off into the sky, swords cannot reach it — keep moving out of the red meteor marks until it crashes down stunned!',
      'The Deepwell leads straight to the Roost now. Good hunting, Delver.'], () => advance());
    if (Q.i === SHARD4_Q) return say(name, 'Watch the outer rings of the Roost when Ashmaw rages — the stone crumbles into lava!');
    return false;
  }
  if (name === 'Old Fisher Ben') {
    if (Q.i === CH5) return say(name, ['Even the fish can smell it — sour green rot drifting up from the Rot Warrens below the Roost.',
      'The Rothand Wyrm burrows under the mud before bursting up, and Rot Hands try to hold you in place. Keep dodging and stay clear of the acid trails!',
      'Head down the Deepwell alone to reach the Rot Warrens.'], () => advance());
    if (Q.i === SHARD5_Q) return say(name, 'Stay out of the green acid pools in the Rot Warrens, Delver!');
    if (story.shards > 0) return say(name, 'The lake is warmer already. I caught three fish this morning! Whatever you did down there, keep doing it.');
  }
  return false;
}
function storyLolo() {
  if (Q.i === CH1) return 'Maren wants to see you, apo. The Guild Hall, right behind me.';
  if (Q.i === CH1 + 1) return P.gold >= SHARP_COST ? 'Brannoc\'s forge is east of the plaza. Follow the orange glow.' : `Brannoc wants ${SHARP_COST} gold. Slimes south of town drop coins, apo.`;
  if (Q.i === CH1 + 2) return 'Glowing green herbs grow all around Eldmere. Walk over them to pick them.';
  if (Q.i === CH1 + 3) return 'Sister Lio is at the Moon Chapel, south-west of the plaza.';
  if (Q.i === SHARD_Q) return 'The Gloop Mother is at the very bottom of the Sunken Cellar. Go down alone, or bring friends (P) if you like, apo.';
  if (Q.i === SHARD_Q + 1) return 'That shard is warm in your hands, apo! Maren is waiting.';
  if (Q.i === CH2) return 'Maren is looking for you, apo. Something about spores.';
  if (Q.i === CH2 + 1) return 'Tess\'s farm is across the river, east of town.';
  if (Q.i === CH2 + 2) return 'Sporecaps walk in Whisperwood, west of town. More of them at night, apo.';
  if (Q.i === CH2 + 3) return 'Sister Lio is at the Moon Chapel. She will know what those spores are.';
  if (Q.i === SHARD2_Q) return 'The Spore Queen is in the Fungal Caverns. At the Deepwell, choose Go down alone and it takes you there, apo.';
  if (Q.i === CH3) return 'Brannoc knows about the Molten Forge. Talk to him at the forge east of the plaza, apo.';
  if (Q.i === SHARD3_Q) return 'The Hollow King waits in the Molten Forge. Go down alone at the Deepwell, apo.';
  if (Q.i === CH4) return 'Talk to the Wandering Delver northwest of town — he survived Dragon\'s Roost.';
  if (Q.i === SHARD4_Q) return 'Ashmaw awaits in Dragon\'s Roost. Go down alone at the Deepwell, apo.';
  if (Q.i === CH5) return 'Old Fisher Ben by the south lake noticed rot in the water. Go ask him, apo.';
  if (Q.i === SHARD5_Q) return 'The Rothand Wyrm waits in the Rot Warrens. Go down alone at the Deepwell, apo.';
  if (Q.i === CH6) return 'Blue glowing crystals grow around Eldmere. Pick three for Sister Lio, apo.';
  if (Q.i === CH6 + 1) return 'Bring those blue crystals to Sister Lio at the Moon Chapel, apo.';
  if (Q.i === SHARD6_Q) return 'Prismaurus is the last of the Fallen, in the Crystal Wastes. You can do it, apo!';
  if (SHARD_CHAPTERS.some((c) => Q.i === c.bossQ + 1)) return 'Another Heart Shard, apo! Maren is waiting at the Guild Hall.';
  if (Q.i >= STORY_END) return 'All six Heart Shards are home, apo! I never thought I would live to see the Heart whole again.';
  if (Q.i >= CH1_END) return `The well feels alive again, apo. ${6 - story.shards} more shards. I may live to see the Heart whole after all.`;
  return null;
}
let placingShard = false;
function placeShardFor(ch) {
  if (placingShard || Q.i !== ch.bossQ + 1) return;
  placingShard = true;
  fx.push({ k: 'beam', x: WELL.x, y: WELL.y, t: 0, life: 2, c: ch.beam, w: 34 });
  fx.push({ k: 'ring', x: WELL.x, y: WELL.y, r0: 6, r1: 120, t: 0, life: .9, c: ch.ring, w: 3 });
  burst(WELL.x, WELL.y - 10, ch.spark, 60, 220, 1.1); burst(WELL.x, WELL.y - 10, '#FFE68A', 30, 160, .9); shakeIt(.6, 6); sfx.gift();
  story.shards = Math.max(story.shards, ch.shards); story.title = ch.title; saveStory();
  refreshTitle();
  advance(true);
  const [gold, xp, pots] = ch.reward;
  gift(gold, xp, pots);
  setTimeout(() => {
    placingShard = false;
    openDialog('Guildmaster Maren', ch.marenPlaced, () => showChapterCard(Q.i));
  }, 1300);
}
function sharpen() {
  if (P.gold < SHARP_COST) return;
  P.gold -= SHARP_COST; store.set('eldmere-gold', P.gold); story.sharp = true; saveStory();
  for (let i = 0; i < 26; i++) parts.push({ x: P.x + rnd(-6, 6), y: P.y - 20, vx: rnd(-120, 120), vy: rnd(-160, -40), life: .7, c: pick(['#FFD45E', '#FF9A3C', '#FFF2A8']), g: 260, glow: true });
  sfx.clank(); shakeIt(.2, 3);
  toast('Weapon sharpened!', 'Your attacks hit 20% harder in Eldmere.'); advance();
}
function refreshTitle() { const R = P.role ? ROLES[P.role] : null; if (R) $('role').textContent = (story.title ? story.title + ' · ' : '') + `${R.name} · ${R.wname}`; }

// ---------------- after a run: the town hears what happened below
function afterDelve(r) {
  const names = r.names || [];
  let changed = false;
  for (const name of names) {
    const idx = FLOOR_NAMES.indexOf(name);
    if (idx >= 0 && !story.cleared.includes(idx)) { story.cleared.push(idx); changed = true; }
  }
  if (Q.i === DEEPWELL_Q && r.floors > 0) advance();
  errand('dkills', r.kills); errand('dfloors', r.floors); errand('dgold', r.gold);
  if (story.tess === 1 && names.includes('Fungal Caverns')) { story.tess = 2; changed = true; toast('Tess will be glad', 'You cleared the Fungal Caverns. Go tell Farmer Tess!'); }
  const ch = SHARD_CHAPTERS.find((c) => Q.i === c.bossQ && names.includes(c.floorName));
  if (ch) {
    if (ch.shards === 2 && story.tess === 1) { story.tess = 2; changed = true; }
    if (changed) saveStory();
    advance();
    return () => openDialog('Lolo Tomas', ch.loloLines);
  }
  if (changed) saveStory();
  return null;
}
function onHerbPicked(h) {
  errand('herbs');
  if (Q.i === CH1 + 2 && h.k === 'herb') { Q.n++; store.set('eldmere-quest2', Q); if (Q.n >= 3) advance(); }
  if (Q.i === CH6 && h.k === 'crystal') { Q.n++; store.set('eldmere-quest2', Q); if (Q.n >= 3) advance(); }
}

// ---------------- Pip's errands: three a day, the same three for everyone on the same day
const ERRANDS = {
  dkills: { need: 25, text: 'Defeat 25 monsters in the Deepwell' },
  dfloors: { need: 2, text: 'Clear 2 floors in the Deepwell' },
  dgold: { need: 150, text: 'Bring home 150 gold from the Deepwell' },
  tkills: { need: 12, text: 'Defeat 12 monsters around Eldmere' },
  herbs: { need: 5, text: 'Pick 5 herbs or crystals' },
  pots: { need: 6, text: 'Break 6 pots or crates' },
  wave: { need: 1, text: 'Wave at a crewmate in Eldmere' },
};
const ERRAND_PAY = { gold: 40, xp: 50 }, ERRAND_BONUS = { gold: 100, pots: 1 };
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function dayPick(day) {   // always one Deepwell errand, plus two others
  let h = 7; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const deep = ['dkills', 'dfloors', 'dgold'], first = deep[h % 3], rest = Object.keys(ERRANDS).filter((k) => k !== first), out = [first];
  while (out.length < 3) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; const k = rest[(h >>> 8) % rest.length]; if (!out.includes(k)) out.push(k); }
  return out;
}
let errands = store.get('eldmere-errands', null);
function errandsToday() {
  const day = today();
  if (!errands || errands.day !== day) { errands = { day, list: dayPick(day).map((id) => ({ id, n: 0, paid: false })), bonus: false }; store.set('eldmere-errands', errands); }
  return errands;
}
const errandsOpen = () => Q.i >= CH1;
const errandDone = (e) => e.n >= ERRANDS[e.id].need;
const errandsReady = () => errandsOpen() && errandsToday().list.some((e) => !e.paid && errandDone(e));
function errand(id, n = 1) {
  if (!errandsOpen() || !n) return;
  const E = errandsToday(), e = E.list.find((x) => x.id === id); if (!e || errandDone(e)) return;
  e.n = Math.min(ERRANDS[id].need, e.n + n); store.set('eldmere-errands', E);
  if (errandDone(e)) { toast('Errand done!', ERRANDS[id].text + '. Talk to Pip to get paid.'); sfx.chime(); }
}
function talkPip() {
  if (!errandsOpen()) return openDialog('Pip', 'Errands are for real Delvers. Go down the Deepwell first, then come and see me!');
  const E = errandsToday(), list = (es) => es.map((e) => `${ERRANDS[e.id].text} (${e.n}/${ERRANDS[e.id].need})`).join(', ');
  if (!story.pipMet) {
    story.pipMet = true; saveStory();
    return openDialog('Pip', ['Psst! You, the new Delver. I hand out errands: three new ones every day.', 'Do them in town or down the Deepwell, then come back and I pay you. Your Journal (J) keeps track.', `Today: ${list(E.list)}.`]);
  }
  const ready = E.list.filter((e) => !e.paid && errandDone(e));
  if (ready.length) {
    for (const e of ready) e.paid = true;
    const all = E.list.every((e) => e.paid) && !E.bonus; if (all) E.bonus = true;
    store.set('eldmere-errands', E);
    const gold = ready.length * ERRAND_PAY.gold + (all ? ERRAND_BONUS.gold : 0);
    gift(gold, ready.length * ERRAND_PAY.xp, all ? ERRAND_BONUS.pots : 0);
    const open = E.list.filter((e) => !e.paid);
    return openDialog('Pip', [`${ready.length === 1 ? 'An errand' : ready.length + ' errands'} done? Nice! Here is ${gold} gold.` + (all ? ' Plus a potion for doing all three today.' : ''),
      open.length ? `Still open: ${list(open)}.` : 'That is everything for today. New errands tomorrow!']);
  }
  const open = E.list.filter((e) => !e.paid);
  return openDialog('Pip', open.length ? `Today's errands: ${list(open)}.` : 'All done for today! New errands tomorrow.');
}

// ---------------- the Journal (J, or tap the quest box)
let journalOpen = false;
function openJournal() { journalOpen = true; renderJournal(); $('journal').style.display = 'flex'; sfx.talk(); }
function closeJournal() { journalOpen = false; $('journal').style.display = 'none'; }
$('jclose').addEventListener('click', closeJournal);
$('quest').addEventListener('click', () => { if (!busy()) openJournal(); });
function renderJournal() {
  const box = $('jbody'); box.innerHTML = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const sec = (title) => { const s = el('section'); s.append(el('h3', '', title)); box.append(s); return s; };
  // the story so far
  let meta = CHAPTER_META[0];
  for (const c of CHAPTER_META) if (Q.i >= c.start) meta = c;
  const s1 = sec(meta.name), ol = el('ol', 'jsteps');
  meta.steps.forEach((t, k) => {
    const i = meta.start + k;
    const cls = i < Q.i ? 'done' : i === Q.i ? 'now' : 'later';
    ol.append(el('li', cls, i === Q.i ? QUESTS[Q.i].text() : t));
  });
  s1.append(ol);
  if (Q.i >= STORY_END) s1.append(el('p', 'jnote', 'Story complete! All six Heart Shards are home. Choose any floor at the Deepwell.'));
  // heart shards
  const s2 = sec(`Heart Shards · ${story.shards} / 6`), row = el('div', 'jshards');
  FALLEN.forEach((f, k) => { const d = el('div', k < story.shards ? 'got' : ''); d.append(el('i', 'ico shard'), el('span', '', k < story.shards ? f : '???')); row.append(d); });
  s2.append(row);
  // side quests
  if (Q.i > CH1) {
    const s3 = sec('Side quests'), t = ['Talk to Farmer Tess on her farm, east of town.', 'Clear the Fungal Caverns (floor 2 of the Deepwell).', 'Done! Go back to Farmer Tess for your reward.', 'Done. Tess is growing mushrooms again.'][story.tess];
    const li = el('div', 'jside ' + (story.tess === 3 ? 'done' : '')); li.append(el('b', '', 'Spores on the Farm'), el('span', '', t)); s3.append(li);
  }
  // Pip's errands
  const s4 = sec("Pip's errands · today");
  if (!errandsOpen()) s4.append(el('p', 'jnote', 'Finish the prologue to get daily errands from Pip.'));
  else for (const e of errandsToday().list) {
    const need = ERRANDS[e.id].need, d = el('div', 'jerr ' + (e.paid ? 'paid' : errandDone(e) ? 'ready' : ''));
    const bar = el('i'); bar.style.width = Math.round(e.n / need * 100) + '%'; const b = el('u'); b.append(bar);
    d.append(el('b', '', ERRANDS[e.id].text), el('span', '', e.paid ? 'Paid' : errandDone(e) ? 'Done! Talk to Pip' : `${e.n} / ${need}`), b); s4.append(d);
  }
  // delve record
  const s5 = sec('Deepwell record'), g = el('div', 'jstats');
  for (const [k, v] of [['Runs finished', delves.runs], ['Floors cleared', delves.floors], ['Deepest floor', delves.best || '-'], ['Monsters defeated', delves.kills]]) { const c = el('div'); c.append(el('b', '', String(v)), el('span', '', k)); g.append(c); }
  s5.append(g);
}

// ---------------- in the world: the shard you carry, and the well once a shard is home
function drawStoryFx(now) {
  if (SHARD_CHAPTERS.some((c) => Q.i === c.bossQ + 1)) {
    const y = P.y - 64 + Math.sin(now / 300) * 3;
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,120,200,.25)'; ctx.beginPath(); ctx.arc(P.x, y, 10 + Math.sin(now / 200) * 2, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(ICONS.shard, Math.round(P.x - 8), Math.round(y - 8));
  }
  if (story.shards > 0) {
    ctx.globalCompositeOperation = 'lighter';
    const a = .18 + Math.sin(now / 700) * .06, g = ctx.createRadialGradient(WELL.x, WELL.y - 6, 4, WELL.x, WELL.y - 6, 54);
    g.addColorStop(0, `rgba(255,140,210,${a * 2})`); g.addColorStop(1, 'rgba(255,140,210,0)'); ctx.fillStyle = g; ctx.fillRect(WELL.x - 60, WELL.y - 66, 120, 120);
    ctx.globalCompositeOperation = 'source-over';
    if (Math.random() < .25) parts.push({ x: WELL.x + rnd(-14, 14), y: WELL.y - rnd(0, 10), vx: rnd(-6, 6), vy: -rnd(20, 40), life: 1.2, c: pick(['#FF9AD0', '#FFE68A']), g: 0, glow: true });
  }
}
function updateStoryHud() {
  const show = Q.i >= CH1; $('shardchip').style.display = show ? '' : 'none'; if (show) $('shards').textContent = story.shards + '/6';
}

// ---------------- music and settings: the game page plays the songs (client/js/music.js); we say which one
let songNow = null, songT = 0;
function wantedTownSong() {
  if (mobs.some((m) => m.type === 'king' && !m.dead && Math.hypot(m.x - P.x, m.y - P.y) < 420)) return 'boss';
  return night() > .5 ? 'eldmere-night' : 'eldmere';
}
function updateSong(dt) {
  if (!embedded || (songT -= dt) > 0) return; songT = 1;
  const s = wantedTownSong(); if (s !== songNow) { songNow = s; toParent({ type: 'dc:song', name: s }); }
}
window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'dc:show') songNow = null; });
$('hset').addEventListener('click', () => { $('helpcard').style.display = 'none'; embedded ? toParent({ type: 'dc:settings' }) : toast('Settings', 'Open Eldmere from the Dungeon Crew main menu to change settings.'); });

// ---------------- full screen (phones): the game page goes full screen; iPhones can't, so we say how to add it to the home screen
{
  const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
  const can = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const bX = $('bX');
  if (!touch || standalone) bX.style.display = 'none';
  const goFull = () => {
    if (!can) return toast('Full screen on iPhone', 'Tap Share, then Add to Home Screen. Open Dungeon Crew from your home screen and it fills the whole screen.');
    if (embedded) return toParent({ type: 'dc:fullscreen' });
    const d = document.documentElement, on = document.fullscreenElement || document.webkitFullscreenElement;
    if (on) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else Promise.resolve((d.requestFullscreen || d.webkitRequestFullscreen).call(d)).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
  };
  // touchend, not touchstart: browsers only allow full screen from a finished tap
  bX.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  bX.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); unlock(); goFull(); });
  bX.addEventListener('click', goFull);
  const label = (on) => { bX.textContent = on ? 'Exit' : 'Full'; };
  window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'dc:fullstate') label(!!e.data.on); });
  document.addEventListener('fullscreenchange', () => label(!!document.fullscreenElement));
}
