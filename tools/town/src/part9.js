
// ---------------- Chapter 1: The Gloop Mother. Plus things to come back for: Pip's daily errands, Tess's request, the Journal (J).
const CH1 = 8, SHARD_Q = 12, CH1_END = 14;   // quest steps: prologue 0-7, Chapter 1 is 8-13
const CH2 = 14, SHARD2_Q = 18, CH2_END = 20;  // Chapter 2 is 14-19, step 20 waits for Chapter 3
const SHARP_COST = 40;
const FALLEN = ['Gloop Mother', 'Spore Queen', 'Hollow King', 'Ember Dragon', 'Rot Wyrm', 'Prismaurus'];
const PROLOGUE_STEPS = ['Talk to Lolo Tomas', 'Follow Lolo Tomas', 'Choose your weapon', 'Defeat 3 slimes', 'Collect 30 gold', 'Report to Guildmaster Maren', 'Find the Mossy Grotto', 'Go down the Deepwell'];
const CH1_STEPS = ['Report to Guildmaster Maren', 'Sharpen your weapon at the Forge', 'Pick 3 glowing herbs', 'Bring the herbs to Sister Lio', 'Defeat the Gloop Mother', 'Bring the Heart Shard to Maren'];
const CH2_STEPS = ['Talk to Guildmaster Maren', 'Visit Farmer Tess', 'Defeat 4 sporecaps', 'Bring the spores to Sister Lio', 'Defeat the Spore Queen', 'Bring the Heart Shard to Maren'];
const story = store.get('eldmere-story', { shards: 0, title: null, sharp: false, tess: 0, pipMet: false });
const say = (...a) => { openDialog(...a); return true; };
function saveStory() { store.set('eldmere-story', story); }
function chapterOf(i) { return i < CH1 ? { name: 'Prologue', step: i + 1, of: CH1 } : i < CH1_END ? { name: 'Chapter 1', step: i - CH1 + 1, of: CH1_END - CH1 } : i < CH2_END ? { name: 'Chapter 2', step: i - CH2 + 1, of: CH2_END - CH2 } : null; }
const WELL = { x: 48.5 * T, y: 34.6 * T };

function chapterCard(label, title, sub, then) {   // a big title card, then the normal quest banner
  $('qbl').textContent = label; $('qbt').textContent = title; $('qbh').textContent = sub;
  if (toastT > 0) { toastQueue.unshift([$('toast').firstChild.textContent, $('toast').lastChild.textContent]); toastT = 0; $('toast').style.display = 'none'; }   // the card goes first
  const b = $('qbanner'); b.classList.remove('show'); b.classList.add('chapter'); void b.offsetWidth; b.classList.add('show'); qbT = 4.4; sfx.level();
  setTimeout(() => { b.classList.remove('chapter'); if (then) then(); }, 4500);
}
function nearestHerb() { let b = null, bd = 1e9; for (const h of HERBS) if (!h.gone && h.k === 'herb') { const d = Math.hypot(h.x - P.x, h.y - P.y); if (d < bd) { bd = d; b = h; } } return b ? { x: b.x, y: b.y - 18 } : null; }
function gift(gold, xp, pots) {
  if (gold) { P.gold += gold; store.set('eldmere-gold', P.gold); floats.push({ x: P.x, y: P.y - 60, text: `+${gold} gold`, c: '#F2C14E', life: 1.6, s: 1.5, vy: -30 }); sfx.coin(); }
  if (pots) { P.pots += pots; floats.push({ x: P.x - 14, y: P.y - 78, text: `+${pots} potion${pots > 1 ? 's' : ''}`, c: '#E58FB8', life: 1.6, s: 1.2, vy: -30 }); }
  burst(P.x, P.y - 20, '#FFE68A', 24, 140, .7); if (xp) gainXp(xp);
}

// ---------------- who has something for you (gold "!" over their head)
function npcHasNews(name) {
  if (name === 'Lolo Tomas') return Q.i === 0;
  if (name === 'Guildmaster Maren') return Q.i === 5 || Q.i === CH1 || Q.i === SHARD_Q + 1 || Q.i === CH2 || Q.i === SHARD2_Q + 1;
  if (name === 'Brannoc') return Q.i === CH1 + 1 && P.gold >= SHARP_COST;
  if (name === 'Sister Lio') return Q.i === CH1 + 3 || Q.i === CH2 + 3;
  if (name === 'Pip') return Q.i >= CH1 && (!story.pipMet || errandsReady());
  if (name === 'Farmer Tess') return Q.i === CH2 + 1 || (Q.i > CH1 && Q.i < CH2 && (story.tess === 0 || story.tess === 2));
  return false;
}

// ---------------- talking to people during the chapter. Returns true when it handled the talk.
function storyTalk(name) {
  const w = P.role ? ROLES[P.role].wname : 'weapon';
  if (name === 'Guildmaster Maren') {
    if (Q.i === CH1) return say(name, ['You came back from the Deepwell in one piece. Good. Sit down, Delver, and listen.',
      'Long ago the Heart of Eldmere kept this valley warm and safe. Then it shattered into six Heart Shards, and six monsters swallowed them. We call them the Fallen.',
      'The first is the Gloop Mother. She nests at the bottom of the Sunken Cellar, and every slime in our fields is one of her children.',
      'Do not go down unready. Brannoc will sharpen your weapon, and Sister Lio knows her herbs. Then bring me that shard.'], () => advance());
    if (Q.i > CH1 && Q.i < SHARD_Q) return say(name, 'Get ready first: Brannoc at the Forge, then Sister Lio at the Moon Chapel. Then the Gloop Mother.');
    if (Q.i === SHARD_Q) return say(name, 'The Gloop Mother waits in the last room of the Sunken Cellar. Go down the Deepwell, Delver. She is bigger than she sounds.');
    if (Q.i === SHARD_Q + 1) return say(name, ['Is that... a Heart Shard? After all these years.', 'Hold it over the Deepwell. The Heart remembers where it belongs.'], placeShard);
    if (Q.i === CH2) return say(name, ['Gloopbane. Good, you came. We have trouble, and it smells like mushrooms.',
      'Spores are drifting up the Deepwell at night. Under the Sunken Cellar lie the Fungal Caverns, and the second of the Fallen lives there: the Spore Queen.',
      'Farmer Tess saw it first. Her fields are getting sick. Go see her east of town, then we will plan.'], () => advance());
    if (Q.i > CH2 && Q.i < SHARD2_Q) return say(name, 'Help Tess and Sister Lio first. Spores in your lungs will put you to sleep down there.');
    if (Q.i === SHARD2_Q) return say(name, 'The Fungal Caverns are under the Sunken Cellar. Go down alone and the Deepwell takes you straight there. Keep that ward close.');
    if (Q.i === SHARD2_Q + 1) return say(name, ['The second shard. It is cold, like it has been asleep.', 'Hold it over the Deepwell, like before.'], placeShard2);
    if (Q.i >= CH2_END) return say(name, ['Two shards home, four to go. The next Fallen waits past the East Road, and the rockslide is still in the way.', `The road crew is digging day and night. Rest up, ${story.title || 'Delver'}.`]);
    if (Q.i >= CH1_END) return say(name, `${story.shards} shard home, ${6 - story.shards} to go. Rest up, ${story.title || 'Delver'}.`);
    return false;
  }
  if (name === 'Brannoc') {
    if (Q.i === CH1 + 1) {
      if (P.gold < SHARP_COST) return say(name, [`So Maren sent you. Let me see that ${w}... dull as a spoon.`, `${SHARP_COST} gold and I will put an edge on it. You have ${P.gold}. Slimes drop coins, you know.`]);
      return say(name, [`So Maren sent you. Let me see that ${w}... dull as a spoon.`, `${SHARP_COST} gold and I will put an edge on it that the Gloop Mother will remember.`], null, null,
        [{ label: `Pay ${SHARP_COST} gold`, fn: sharpen }, { label: 'Not yet', fn: null }]);
    }
    if (story.sharp) return say(name, `That edge still holding? Good. Bring me ore and scales from below and we will talk about real gear.`);
    return false;
  }
  if (name === 'Sister Lio') {
    if (Q.i === CH1 + 2) return say(name, `Glowing herbs, child. The green ones. Pick ${3 - Q.n} more and bring them to me.`);
    if (Q.i === CH2 + 2) return say(name, `Sporecap spores, child, ${4 - Q.n} more. Whisperwood is full of them, west of town.`);
    if (Q.i === CH2 + 3) return say(name, ['Spores from Whisperwood... and they are the same ones in Tess\'s fields. The Spore Queen is waking.',
      '(Sister Lio mixes the spores with moonwater until they stop glowing.)',
      'A Spore Ward, and three potions with it. The Queen puts people to sleep with her clouds. Do not stand in them, and you will be fine.'], () => { gift(0, 60, 3); toast('Got a Spore Ward and 3 potions', 'Now the Spore Queen: Deepwell, Go down alone.'); advance(); });
    if (Q.i === CH1 + 3) return say(name, ['Glowcaps! Fresh ones, too. Give me a moment.', '(Sister Lio grinds the herbs and pours them into three little bottles.)',
      'Three healing potions. The Gloop Mother splits apart when she is hurt, and her little ones bite. Drink before you fall, not after.'], () => { gift(0, 40, 3); toast('Got 3 potions', 'Press R (or the Pot button) to drink one.'); advance(); });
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
  if (name === 'Old Fisher Ben' && story.shards > 0) return say(name, 'The lake is warmer already. I caught three fish this morning! Whatever you did down there, keep doing it.');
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
  if (Q.i === SHARD2_Q + 1) return 'Two shards, apo! Maren is waiting.';
  if (Q.i >= CH2_END) return 'Two shards home. Past the rockslide on the East Road is the next one. Patience, apo.';
  if (Q.i >= CH1_END) return 'The well feels alive again, apo. Five more shards. I may live to see the Heart whole after all.';
  return null;
}
function sharpen() {
  if (P.gold < SHARP_COST) return;
  P.gold -= SHARP_COST; store.set('eldmere-gold', P.gold); story.sharp = true; saveStory();
  for (let i = 0; i < 26; i++) parts.push({ x: P.x + rnd(-6, 6), y: P.y - 20, vx: rnd(-120, 120), vy: rnd(-160, -40), life: .7, c: pick(['#FFD45E', '#FF9A3C', '#FFF2A8']), g: 260, glow: true });
  sfx.clank(); shakeIt(.2, 3);
  toast('Weapon sharpened!', 'Your attacks hit 20% harder in Eldmere.'); advance();
}
function placeShard() {
  fx.push({ k: 'beam', x: WELL.x, y: WELL.y, t: 0, life: 2, c: [255, 140, 200], w: 34 });
  fx.push({ k: 'ring', x: WELL.x, y: WELL.y, r0: 6, r1: 120, t: 0, life: .9, c: [255, 180, 220], w: 3 });
  burst(WELL.x, WELL.y - 10, '#FF9AD0', 60, 220, 1.1); burst(WELL.x, WELL.y - 10, '#FFE68A', 30, 160, .9); shakeIt(.6, 6); sfx.gift();
  story.shards = Math.max(story.shards, 1); story.title = 'Gloopbane'; saveStory();
  setTimeout(() => openDialog('Guildmaster Maren', ['Feel that? The water in the well is warm again. One shard home, five to go.',
    'For this, the Guild names you Gloopbane. Wear it proudly. Your crewmates will see it over your head.'], () => { refreshTitle(); advance(); gift(150, 200, 0); }), 1300);
}
function placeShard2() {
  fx.push({ k: 'beam', x: WELL.x, y: WELL.y, t: 0, life: 2, c: [180, 255, 160], w: 34 });
  fx.push({ k: 'ring', x: WELL.x, y: WELL.y, r0: 6, r1: 120, t: 0, life: .9, c: [200, 255, 180], w: 3 });
  burst(WELL.x, WELL.y - 10, '#A8F08A', 60, 220, 1.1); burst(WELL.x, WELL.y - 10, '#FFE68A', 30, 160, .9); shakeIt(.6, 6); sfx.gift();
  story.shards = Math.max(story.shards, 2); story.title = 'Sporebane'; saveStory();
  setTimeout(() => openDialog('Guildmaster Maren', ['Two shards. The air in town already smells cleaner. Tess will have her mushrooms back.',
    'The Guild names you Sporebane. And this is from all of us.'], () => { refreshTitle(); advance(); gift(250, 300, 2); }), 1300);
}
function refreshTitle() { const R = P.role ? ROLES[P.role] : null; if (R) $('role').textContent = (story.title ? story.title + ' · ' : '') + `${R.name} · ${R.wname}`; }

// ---------------- after a run: the town hears what happened below
function afterDelve(r) {
  const names = r.names || [];
  if (Q.i === DEEPWELL_Q && r.floors > 0) advance();
  errand('dkills', r.kills); errand('dfloors', r.floors); errand('dgold', r.gold);
  if (story.tess === 1 && names.includes('Fungal Caverns')) { story.tess = 2; saveStory(); toast('Tess will be glad', 'You cleared the Fungal Caverns. Go tell Farmer Tess!'); }
  if (Q.i === SHARD_Q && names.includes('Sunken Cellar'))
    openDialog('Lolo Tomas', ['Apo... is that what I think it is? You beat the Gloop Mother!', 'That glow in your hands is a Heart Shard. Hurry, take it to Maren at the Guild Hall!'], () => advance());
  if (Q.i === SHARD2_Q && names.includes('Fungal Caverns'))
    openDialog('Lolo Tomas', ['You are back, and awake! The Spore Queen is beaten?', 'Another Heart Shard... Go, apo, Maren is waiting!'], () => { if (story.tess === 1) { story.tess = 2; saveStory(); } advance(); });
}
function onHerbPicked(h) {
  errand('herbs');
  if (Q.i === CH1 + 2 && h.k === 'herb') { Q.n++; store.set('eldmere-quest2', Q); if (Q.n >= 3) advance(); }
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
  const ch = Q.i >= CH2 ? 2 : Q.i >= CH1 ? 1 : 0;
  const steps = [PROLOGUE_STEPS, CH1_STEPS, CH2_STEPS][ch], base = [0, CH1, CH2][ch];
  const s1 = sec(['Prologue · A New Delver', 'Chapter 1 · The Gloop Mother', 'Chapter 2 · The Spore Queen'][ch]), ol = el('ol', 'jsteps');
  steps.forEach((t, k) => { const i = base + k, li = el('li', i < Q.i ? 'done' : i === Q.i ? 'now' : 'later', i === Q.i ? QUESTS[Q.i].text() : t); ol.append(li); });
  s1.append(ol);
  if (Q.i >= CH2_END) s1.append(el('p', 'jnote', 'Chapter 2 complete! Chapter 3 opens when the East Road is cleared.'));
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
  if (Q.i === SHARD_Q + 1) {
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
