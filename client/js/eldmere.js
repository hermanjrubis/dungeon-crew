// Rewards you carry home from the dungeon to Eldmere.
// After every cleared floor the game saves what you earned in localStorage ('eldmere-rewards');
// the town (client/town) collects it the next time it is open and adds it to your gold and level.
// Plain functions so the tests can check the numbers (test/eldmere.test.js).
(function (root) {
  const KEY = 'eldmere-rewards';
  const XP_PER_FLOOR = 25;   // x the floor number: deeper floors give more
  const XP_PER_KILL = 2;
  const XP_PER_STAR = 10;
  const RUN_BONUS_XP = 100;  // for clearing the whole dungeon

  // What one cleared floor is worth to me. `r` is the server's floorresults payload.
  function floorReward(r, myId) {
    const me = r && r.players && r.players.find((p) => p.id === myId);
    if (!me) return null;
    const kills = me.kills || 0;
    return {
      gold: Math.max(0, Math.round(me.gold || 0)),
      xp: XP_PER_FLOOR * (r.floorIndex + 1) + XP_PER_KILL * kills + XP_PER_STAR * (r.stars || 1),
      kills,
      floors: 1,
      best: r.floorIndex + 1,
      names: [r.floorName]
    };
  }

  // Add a reward to what is already waiting to be collected.
  function merge(pending, add) {
    const p = pending || { gold: 0, xp: 0, kills: 0, floors: 0, best: 0, names: [], runs: 0 };
    return {
      gold: p.gold + (add.gold || 0),
      xp: p.xp + (add.xp || 0),
      kills: p.kills + (add.kills || 0),
      floors: p.floors + (add.floors || 0),
      best: Math.max(p.best, add.best || 0),
      names: p.names.concat(add.names || []).filter((n, i, a) => n && a.indexOf(n) === i),
      runs: p.runs + (add.runs || 0)
    };
  }

  // A line for the results screen when this floor finishes a story step in Eldmere.
  // `questJson` is the town's saved quest ('eldmere-quest2'); each chapter's boss step maps to its floor.
  const SHARD_STEP = 12;
  const SHARD_STEPS = {
    12: 'Sunken Cellar',
    18: 'Fungal Caverns',
    21: 'Molten Forge',
    24: "Dragon's Roost",
    27: 'Rot Warrens',
    31: 'Crystal Wastes'
  };
  function storyNote(floorName, questJson) {
    let q = null;
    try { q = JSON.parse(questJson); } catch (e) { return null; }
    if (!q || SHARD_STEPS[q.i] !== floorName) return null;
    return 'You found a Heart Shard! Take it to Guildmaster Maren in Eldmere.';
  }

  const api = { KEY, storyNote, XP_PER_FLOOR, XP_PER_KILL, XP_PER_STAR, RUN_BONUS_XP, floorReward, merge };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EldmereRewards = api;
})(this);
