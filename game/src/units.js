// ASHFALL COMMAND — unit classes: 4 player heroes, 7 enemy types.
// Every class has a distinct silhouette, colour, weapon and one signature
// ability (plus the shared basic attack). Stats are tuned so a mission
// lasts roughly 4-7 rounds.

export const HEROES = [
  {
    cls: 'vanguard', name: 'KAEL', title: 'Vanguard', icon: 'shield',
    hp: 30, move: 4, range: 1, dmg: [7, 10], armor: 2,
    color: '#3ec6e0', dark: '#1668a0', trim: '#dff6ff',
    weapon: 'Arc blade',
    ability: {
      id: 'bash', name: 'Shield Bash', key: '1', range: 1, cooldown: 2,
      desc: 'Melee: 5 damage and STUN — the target loses its next turn.',
    },
    blurb: 'Armored front line. Holds ground, breaks charges.',
  },
  {
    cls: 'ranger', name: 'SABLE', title: 'Ranger', icon: 'bow',
    hp: 20, move: 4, range: 6, dmg: [6, 9], armor: 0,
    color: '#5ee08a', dark: '#1e7a46', trim: '#eafff0',
    weapon: 'Long rifle',
    ability: {
      id: 'pierce', name: 'Piercing Shot', key: '2', range: 7, cooldown: 2,
      desc: 'Ignores cover and armor. +3 damage. Cannot miss into cover.',
    },
    blurb: 'Long-range marksman. Cover means nothing to her.',
  },
  {
    cls: 'pyro', name: 'IGNIS', title: 'Pyro', icon: 'flame',
    hp: 22, move: 4, range: 4, dmg: [5, 8], armor: 0,
    color: '#ff7a2f', dark: '#a03c10', trim: '#ffe9d6',
    weapon: 'Flame lance',
    ability: {
      id: 'grenade', name: 'Ember Grenade', key: '3', range: 5, cooldown: 2, aoe: 1,
      desc: 'Lobbed 3x3 blast: 7 damage and BURN (3/turn). Always hits.',
    },
    blurb: 'Area denial. Flushes enemies out of full cover.',
  },
  {
    cls: 'medic', name: 'WREN', title: 'Medic', icon: 'cross',
    hp: 22, move: 5, range: 4, dmg: [4, 6], armor: 0,
    color: '#ffd166', dark: '#a06a10', trim: '#fff7e0',
    weapon: 'Pulse pistol',
    ability: {
      id: 'heal', name: 'Field Heal', key: '4', range: 4, cooldown: 1,
      desc: 'Restore 12 HP to an ally (or self). Keeps the squad alive.',
    },
    blurb: 'Combat medic. Fast feet, faster bandages.',
  },
];

export const ENEMIES = {
  grunt: {
    cls: 'grunt', name: 'Grunt', icon: 'skull', hp: 16, move: 3, range: 4,
    dmg: [3, 6], armor: 0, color: '#e5484d', dark: '#8c1d2f', trim: '#ffd9d9',
    weapon: 'Scrap rifle', blurb: 'Ash-cult rifleman. Seeks cover, shoots straight.',
  },
  stinger: {
    cls: 'stinger', name: 'Stinger', icon: 'claw', hp: 13, move: 6, range: 1,
    dmg: [5, 8], armor: 0, color: '#ff5fa2', dark: '#96204f', trim: '#ffe0ee',
    weapon: 'Chitin claws', blurb: 'Very fast melee hunter. Do not let it reach Wren.',
  },
  sniper: {
    cls: 'sniper', name: 'Sniper', icon: 'scope', hp: 14, move: 3, range: 7,
    dmg: [6, 9], armor: 0, color: '#b388ff', dark: '#5e35a8', trim: '#efe4ff',
    weapon: 'Rail lance', blurb: 'Extreme range, huge damage. Rush it or hide.',
  },
  brute: {
    cls: 'brute', name: 'Brute', icon: 'horn', hp: 36, move: 3, range: 1,
    dmg: [7, 11], armor: 3, color: '#c98a3d', dark: '#6e4514', trim: '#ffe8c9',
    weapon: 'Cinder maul', blurb: 'Armored wall of muscle. Burn and pierce it.',
  },
  lancer: {
    cls: 'lancer', name: 'Lancer', icon: 'sword', hp: 18, move: 5, range: 2,
    dmg: [6, 9], armor: 1, color: '#37d0c4', dark: '#14665e', trim: '#d9fffa',
    weapon: 'Ash lance', blurb: 'Fast reach fighter. Strikes from two tiles, beyond your blades.',
  },
  hexer: {
    cls: 'hexer', name: 'Hexer', icon: 'star', hp: 15, move: 3, range: 5,
    dmg: [7, 10], armor: 0, color: '#c86bff', dark: '#5e2480', trim: '#f3e2ff',
    weapon: 'Hex bolts', blurb: 'Violet curse-slinger. Fragile, but its bolts hit like a truck.',
  },
  warden: {
    cls: 'warden', name: 'THE WARDEN', icon: 'crown', hp: 72, move: 3, range: 2,
    dmg: [8, 12], armor: 2, color: '#ff3838', dark: '#5c0d12', trim: '#ffd166',
    weapon: 'Throne slam', boss: true,
    blurb: 'Boss. 3x3 slam, enrages below half HP. Spread out!',
  },
};

let nextId = 1;

// Build a live unit from a class definition. `mods` are campaign upgrades.
export function makeUnit(def, side, x, y, mods = {}) {
  const hpBonus = side === 'player' ? (mods.hp || 0) : 0;
  return {
    id: nextId++,
    cls: def.cls, name: def.name, title: def.title || def.name,
    icon: def.icon, side, x, y,
    px: x, py: y,               // fractional render position (animation)
    maxHp: def.hp + hpBonus,
    hp: def.hp + hpBonus,
    move: def.move + (side === 'player' ? (mods.move || 0) : 0),
    range: def.range + (side === 'player' && def.range > 1 ? (mods.range || 0) : 0),
    dmg: [def.dmg[0] + (side === 'player' ? (mods.dmg || 0) : 0),
          def.dmg[1] + (side === 'player' ? (mods.dmg || 0) : 0)],
    armor: def.armor + (side === 'player' ? (mods.armor || 0) : 0),
    color: def.color, dark: def.dark, trim: def.trim,
    weapon: def.weapon, blurb: def.blurb,
    ability: def.ability || null,
    boss: !!def.boss,
    ap: 2 + (side === 'player' ? (mods.ap || 0) : 0), alive: true,
    cooldown: 0, stunned: 0, burn: 0,
    flash: 0, shakeT: 0, lungeT: 0, lungeDx: 0, lungeDy: 0,
    intent: null,               // enemy telegraph {kind, tx, ty, targetId}
    acted: false,
  };
}

export const UPGRADES = [
  { id: 'hp', icon: 'heart', name: 'Reinforced Plating', desc: '+6 max HP for the whole squad, and heal 6 now.' },
  { id: 'dmg', icon: 'sword', name: 'Ember Rounds', desc: '+2 damage on every hero weapon and ability.' },
  { id: 'move', icon: 'boot', name: 'Ashrunner Boots', desc: '+1 movement for every hero, every turn.' },
  { id: 'armor', icon: 'shield', name: 'Cinderweave Armor', desc: '+1 armor for the whole squad (less damage taken).' },
  { id: 'heal', icon: 'cross', name: 'Field Hospital', desc: 'Fully heal the squad and +4 max HP.' },
  { id: 'swift', icon: 'bolt', name: 'Adrenal Surge', desc: 'Abilities cool down 1 turn faster (min 0).' },
  { id: 'range', icon: 'scope', name: 'Longshot Optics', desc: '+1 weapon range for every ranged hero, every turn.' },
  { id: 'vigor', icon: 'star', name: 'Second Wind', desc: '+1 action point for every hero, every turn.' },
];
