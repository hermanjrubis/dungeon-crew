// All the game's numbers in one place. Change a number here to rebalance.
// Distances are in pixels (one tile = 48 px), times in seconds.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.DC = root.DC || {}; root.DC.data = factory(); }
})(this, function () {
  const TICK_RATE = 20; // server updates per second

  const CLASSES = ['knight', 'archer', 'mage', 'warden', 'engineer', 'cleric'];

  const COLORS = {
    orange: '#F2A541',
    blue: '#6C9BF2',
    teal: '#5EC8B8',
    pink: '#E58FB8'
  };

  // Damage shown on the character select = baseDmg + starter weapon bonus.
  const HEROES = {
    knight: {
      name: 'Knight', hp: 120, baseDmg: 10, speed: 150, mana: 0,
      starter: { name: 'Wooden Sword', bonus: 4 },
      attack: { name: 'Slash', kind: 'swing', arc: 100, range: 68, cd: 0.4 },
      q: { name: 'Shield Bash', cd: 6, arc: 120, range: 72, push: 96, stun: 1, dmg: 8 },
      space: { name: 'Taunt', cd: 12, range: 240, duration: 3 }
    },
    archer: {
      name: 'Archer', hp: 80, baseDmg: 7, speed: 210, mana: 0,
      starter: { name: 'Training Bow', bonus: 3 },
      attack: { name: 'Arrow', kind: 'arrow', speed: 600, ttl: 1.2, cd: 0.32 },
      q: { name: 'Arrow Rain', cd: 10, radius: 96, reach: 360, duration: 2, dmg: 5, every: 0.25 },
      space: { name: 'Dodge Roll', cd: 4, distance: 160, duration: 0.25 }
    },
    mage: {
      name: 'Mage', hp: 70, baseDmg: 13, speed: 180, mana: 100, manaRegen: 8,
      starter: { name: 'Apprentice Staff', bonus: 5 },
      attack: { name: 'Fire Bolt', kind: 'bolt', speed: 480, ttl: 0.9, cd: 0.48, mana: 5 },
      q: { name: 'Fireball', cd: 3, mana: 20, speed: 420, ttl: 1.2, radius: 64, dmg: 24 },
      // Meteor Shower: fireballs rain down where you aim (each warns 0.5 s before it lands)
      space: { name: 'Meteor Shower', cd: 12, mana: 35, reach: 280, radius: 80, meteors: 6, every: 0.22, warn: 0.5, blast: 46, dmg: 26 }
    },
    // Tank. Passive Thick Skin: takes 30% less damage, Wing Gust pushes him half as far.
    warden: {
      name: 'Stonewarden', hp: 170, baseDmg: 11, speed: 125, mana: 0, thickSkin: 0.7,
      starter: { name: 'Cracked Sling', bonus: 4 },
      attack: { name: 'Smash', kind: 'rock', speed: 380, ttl: 0.75, cd: 0.56, r: 9 },
      q: { name: 'Boulder Toss', cd: 8, speed: 300, ttl: 2, r: 20, dmg: 22, push: 48, stun: 0.3 },
      space: { name: 'Quake Stomp', cd: 12, radius: 96, dmg: 14, stun: 1.2, bossSlow: 0.5, bossSlowTime: 2 }
    },
    // Builder. Passive Scrapper: +10% gold from every kill.
    engineer: {
      name: 'Engineer', hp: 95, baseDmg: 9, speed: 175, mana: 0, goldBonus: 0.1,
      starter: { name: 'Rusty Wrench', bonus: 3 },
      attack: { name: 'Wrench', kind: 'swing', arc: 90, range: 60, cd: 0.36 },
      q: { name: 'Turret', cd: 6, max: 3, duration: 15, range: 390, every: 0.42, dmg: 14, speed: 560, ttl: 0.9 },
      space: { name: 'Mine', cd: 2.5, armTime: 0.5, trigger: 28, radius: 72, dmg: 30, duration: 25, max: 5 }
    },
    // Support. Passive Kind Hands: revives teammates twice as fast.
    cleric: {
      name: 'Cleric', hp: 105, baseDmg: 8, speed: 175, mana: 110, manaRegen: 9, reviveMul: 2,
      starter: { name: 'Acolyte Rod', bonus: 3 },
      attack: { name: 'Light Orb', kind: 'orb', speed: 440, ttl: 0.5, cd: 0.4 },
      q: { name: 'Mending Light', cd: 6, mana: 25, radius: 170, heal: 32 },
      // Ultimate: light links to every ally nearby and keeps healing them
      space: { name: 'Moonlight Blessing', cd: 30, mana: 50, range: 340, duration: 6, every: 0.25, healPct: 0.025, healFlat: 2 }
    }
  };

  // Gold on top of what monsters drop: every room cleared, and every star a floor earns.
  // Index = floor (Floor 1 is 0). Monsters drop goldMul times their listed gold.
  // Extra drops from kills (see server/loot.js). One roll per normal kill; bosses always burst.
  const LOOT = { chance: { feather: 0.02, potion: 0.06, heart: 0.12, coins: 0.35 }, life: 12, blink: 3, heartHeal: 0.2, bossCoins: [5, 8] };

  // Quick chat: a fixed list so nobody can type anything mean. Keys 1-8 after T, or the chat button on a phone.
  const QUICK_CHAT = ['Help!', 'Follow me', 'Wait for me', 'Heal me!', 'On my way', 'Nice!', 'Thanks!', 'GG'];

  const ECONOMY = {
    goldMul: 2,
    roomBonus: [15, 25, 35, 50, 60, 70],
    starBonus: [20, 30, 45, 60, 70, 80]
  };

  const MONSTERS = {
    gloop: { name: 'Gloop', hp: 20, dmg: 5, speed: 60, r: 16, xp: 10, gold: [2, 4] },
    minigloop: { name: 'Mini Gloop', hp: 8, dmg: 3, speed: 70, r: 10, xp: 3, gold: [1, 1] },
    bat: { name: 'Skitterbat', hp: 12, dmg: 4, speed: 160, r: 14, xp: 8, gold: [3, 6], flying: true, overLava: true },
    mother: { name: 'Gloop Mother', hp: 250, dmg: 10, speed: 40, r: 40, xp: 100, gold: [40, 40], hpPerExtraPlayer: 0.5, boss: true },
    // Floor 2. The Bone Archer's reward is paid when its bones are destroyed.
    archer: { name: 'Bone Archer', hp: 30, dmg: 8, speed: 90, r: 16, xp: 0, gold: [0, 0], reward: { xp: 15, gold: [5, 8] } },
    bones: { name: 'Bones', hp: 1, dmg: 0, speed: 0, r: 14, xp: 0, gold: [0, 0], flying: true },
    sporecap: { name: 'Sporecap', hp: 40, dmg: 0, speed: 0, r: 18, xp: 12, gold: [4, 6] },
    seed: { name: 'Spore Seed', hp: 1, dmg: 0, speed: 0, r: 8, xp: 0, gold: [0, 0] },
    queen: { name: 'Spore Queen', hp: 400, dmg: 12, speed: 0, r: 36, xp: 150, gold: [70, 70], hpPerExtraPlayer: 0.5, boss: true },
    halfmother: { name: 'Half Mother', hp: 60, dmg: 8, speed: 55, r: 26, xp: 0, gold: [0, 0], boss: true },
    // Floor 3 and 4.
    golem: { name: 'Rubble Golem', hp: 120, dmg: 20, speed: 35, r: 22, xp: 25, gold: [10, 15] },
    king: { name: 'The Hollow King', hp: 600, dmg: 25, speed: 70, r: 36, xp: 200, gold: [100, 100], hpPerExtraPlayer: 0.25, boss: true },
    dragon: { name: 'Ashmaw', hp: 1200, dmg: 35, speed: 60, r: 44, xp: 0, gold: [300, 300], hpPerExtraPlayer: 0.25, boss: true, flying: true },
    // Floor 5: the Rot Warrens.
    rotgrub: { name: 'Rotgrub', hp: 40, dmg: 8, speed: 55, r: 15, xp: 28, gold: [9, 13] },
    slug: { name: 'Acid Slug', hp: 60, dmg: 7, speed: 45, r: 17, xp: 28, gold: [9, 13] },
    rothand: { name: 'Rot Hand', hp: 20, dmg: 9, speed: 0, r: 13, xp: 8, gold: [2, 4] },
    wyrm: { name: 'The Rothand Wyrm', hp: 1100, dmg: 22, speed: 150, r: 44, xp: 250, gold: [200, 200], hpPerExtraPlayer: 0.25, boss: true },
    // Floor 6: the Crystal Wastes.
    crawler: { name: 'Crystal Crawler', hp: 70, dmg: 9, speed: 60, r: 17, xp: 32, gold: [10, 15] },
    wisp: { name: 'Shard Wisp', hp: 35, dmg: 9, speed: 70, r: 14, xp: 30, gold: [10, 15], flying: true },
    prism: { name: 'Prismaurus', hp: 1400, dmg: 24, speed: 50, r: 48, xp: 0, gold: [400, 400], hpPerExtraPlayer: 0.25, boss: true }
  };

  // XP needed to reach level 1..10. Each level after 1 gives +10 max HP and +2 damage.
  const LEVELS = [0, 50, 120, 220, 350, 500, 700, 950, 1250, 1600];
  const LEVEL_HP = 10;
  const LEVEL_DMG = 2;

  const POTION_HEAL = 40;

  // Burning (Floor 3 and the dragon): damage per second, how long it lasts,
  // and how long it lasts with the full Forgewalker set.
  const BURN = { perSecond: 3, duration: 3, forgeDuration: 1 };

  // Camp shop after Floor 1. "once" items can only be bought one time.
  const SHOP_ITEMS = [
    { id: 'helm', name: 'Iron Helm', slot: 'Head', price: 40, once: true, effect: { maxHp: 10 }, text: '+10 max HP' },
    { id: 'mail', name: 'Guard Mail', slot: 'Chest', price: 60, once: true, effect: { defense: 3 }, text: '+3 defense' },
    { id: 'boots', name: 'Wader Boots', slot: 'Feet', price: 45, once: true, effect: { speedMul: 0.10 }, text: '+10% move speed' },
    { id: 'weapon', name: 'Class weapon', slot: 'Weapon', price: 70, once: true, effect: { weaponBonus: 8 }, text: '+8 damage' },
    { id: 'potion', name: 'Health Potion', slot: 'Consumable', price: 15, once: false, effect: { potions: 1 }, text: 'Heals 40 HP' },
    { id: 'feather', name: 'Revive Feather', slot: 'Consumable', price: 50, once: false, effect: { feathers: 1 }, text: 'Brings a fallen friend back up' }
  ];
  const SHOP_WEAPONS = { knight: 'Iron Sword', archer: "Hunter's Bow", mage: 'Oak Staff', warden: 'Iron Sling', engineer: 'Steel Wrench', cleric: 'Silver Rod' };
  const SET_NAME = 'Cellar Guard Set';
  const SET_BONUS = 'Poison hurts half as much. Handy in the Caverns.';

  // One shop per floor (the floor's `shop` in rooms.js picks which).
  const SHOPS = {
    cellar: {
      setName: SET_NAME, setBonus: SET_BONUS, setPieces: ['helm', 'mail', 'boots'],
      items: SHOP_ITEMS, weapons: SHOP_WEAPONS
    },
    forge: {
      setName: 'Forgewalker Set',
      setBonus: 'Lava and burning hurt less. Handy in the Forge.',
      setPieces: ['helm2', 'plate2', 'boots2'],
      items: [
        { id: 'helm2', name: 'Copper Helm', slot: 'Head', price: 80, once: true, effect: { maxHp: 20 }, text: '+20 max HP' },
        { id: 'plate2', name: 'Forge Plate', slot: 'Chest', price: 110, once: true, effect: { defense: 6 }, text: '+6 defense' },
        { id: 'boots2', name: 'Ashstep Boots', slot: 'Feet', price: 90, once: true, effect: { speedMul: 0.15 }, text: '+15% move speed' },
        { id: 'weapon2', name: 'Class weapon', slot: 'Weapon', price: 120, once: true, effect: { weaponBonus: 14 }, text: '+14 damage' },
        { id: 'potion', name: 'Health Potion', slot: 'Consumable', price: 15, once: false, effect: { potions: 1 }, text: 'Heals 40 HP' },
        { id: 'feather', name: 'Revive Feather', slot: 'Consumable', price: 50, once: false, effect: { feathers: 1 }, text: 'Brings a fallen friend back up' }
      ],
      weapons: { knight: 'Steel Sword', archer: 'Longbow', mage: 'Crystal Staff', warden: 'Granite Sling', engineer: 'Arc Wrench', cleric: 'Moonpetal Staff' }
    },
    crown: {
      setName: 'Hollow Crown Set',
      setBonus: "Dragon fire hurts 40% less, and your whole team hits 10% harder while you're standing. For the Roost.",
      setPieces: ['helm3', 'plate3', 'boots3'],
      items: [
        { id: 'helm3', name: 'Crown Helm', slot: 'Head', price: 150, once: true, effect: { maxHp: 30 }, text: '+30 max HP' },
        { id: 'plate3', name: 'Royal Plate', slot: 'Chest', price: 200, once: true, effect: { defense: 9 }, text: '+9 defense' },
        { id: 'boots3', name: 'Shadow Greaves', slot: 'Feet', price: 160, once: true, effect: { speedMul: 0.20 }, text: '+20% move speed' },
        { id: 'weapon3', name: 'Class weapon', slot: 'Weapon', price: 200, once: true, effect: { weaponBonus: 22 }, text: '+22 damage' },
        { id: 'potion', name: 'Health Potion', slot: 'Consumable', price: 15, once: false, effect: { potions: 1 }, text: 'Heals 40 HP' },
        { id: 'feather', name: 'Revive Feather', slot: 'Consumable', price: 50, once: false, effect: { feathers: 1 }, text: 'Brings a fallen friend back up' }
      ],
      weapons: { knight: 'Ember Blade', archer: 'Shadow Bow', mage: "King's Scepter", warden: 'Magma Sling', engineer: 'Forgemaster Wrench', cleric: 'Gilded Sceptre' }
    },
    roost: {
      setName: 'Rotward Set',
      setBonus: "Poison hurts 60% less, and Rot Hands can't pin you. For the Warrens.",
      setPieces: ['helm4', 'plate4', 'boots4'],
      items: [
        { id: 'helm4', name: 'Bonemask Helm', slot: 'Head', price: 240, once: true, effect: { maxHp: 40 }, text: '+40 max HP' },
        { id: 'plate4', name: 'Dragonscale Plate', slot: 'Chest', price: 300, once: true, effect: { defense: 12 }, text: '+12 defense' },
        { id: 'boots4', name: 'Bog Striders', slot: 'Feet', price: 250, once: true, effect: { speedMul: 0.25 }, text: '+25% move speed' },
        { id: 'weapon4', name: 'Class weapon', slot: 'Weapon', price: 300, once: true, effect: { weaponBonus: 32 }, text: '+32 damage' },
        { id: 'potion', name: 'Health Potion', slot: 'Consumable', price: 15, once: false, effect: { potions: 1 }, text: 'Heals 40 HP' },
        { id: 'feather', name: 'Revive Feather', slot: 'Consumable', price: 50, once: false, effect: { feathers: 1 }, text: 'Brings a fallen friend back up' }
      ],
      weapons: { knight: 'Dragonbone Sword', archer: 'Wyvern Bow', mage: 'Ashmaw Staff', warden: 'Obsidian Sling', engineer: 'Dragonforge Wrench', cleric: 'Dawnfire Rod' }
    },
    warrens: {
      setName: 'Prismguard Set',
      setBonus: "The prism beam and crystal shards hurt 40% less, and the roar can't slow you. For the Wastes.",
      setPieces: ['helm5', 'plate5', 'boots5'],
      items: [
        { id: 'helm5', name: 'Wyrmskull Helm', slot: 'Head', price: 280, once: true, effect: { maxHp: 45 }, text: '+45 max HP' },
        { id: 'plate5', name: 'Chitin Plate', slot: 'Chest', price: 340, once: true, effect: { defense: 14 }, text: '+14 defense' },
        { id: 'boots5', name: 'Mirror Greaves', slot: 'Feet', price: 280, once: true, effect: { speedMul: 0.25 }, text: '+25% move speed' },
        { id: 'weapon5', name: 'Class weapon', slot: 'Weapon', price: 340, once: true, effect: { weaponBonus: 38 }, text: '+38 damage' },
        { id: 'potion', name: 'Health Potion', slot: 'Consumable', price: 15, once: false, effect: { potions: 1 }, text: 'Heals 40 HP' },
        { id: 'feather', name: 'Revive Feather', slot: 'Consumable', price: 50, once: false, effect: { feathers: 1 }, text: 'Brings a fallen friend back up' }
      ],
      weapons: { knight: 'Rotfang Blade', archer: 'Thousand-Hand Bow', mage: 'Wyrmroot Staff', warden: 'Bog Sling', engineer: 'Acidforge Wrench', cleric: 'Purewater Staff' }
    }
  };

  return {
    TICK_RATE, CLASSES, COLORS, HEROES, MONSTERS, LEVELS, LEVEL_HP, LEVEL_DMG,
    POTION_HEAL, BURN, SHOP_ITEMS, SHOP_WEAPONS, SET_NAME, SET_BONUS, SHOPS, ECONOMY, LOOT, QUICK_CHAT
  };
});
