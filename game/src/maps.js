// ASHFALL COMMAND — terrain definitions and the five campaign missions.
// Terrain codes in the ASCII maps:
//   .  ash plain          c  crate / rubble   (half cover)
//   C  ruined wall        (full cover)        ^  high ground (+hit, +damage)
//   f  smoke forest       (concealment)       #  solid block (impassable)
//   ~  lava vent          (hazard damage)     o  objective beacon tile

export const TERRAIN = {
  '.': { name: 'Ash plain', cover: 0, moveCost: 1, passable: true },
  c: { name: 'Crate — half cover', cover: 20, moveCost: 1, passable: true },
  C: { name: 'Ruined wall — full cover', cover: 40, moveCost: 1, passable: true },
  '^': { name: 'High ground', cover: 0, moveCost: 1, passable: true, high: true },
  f: { name: 'Smoke forest', cover: 25, moveCost: 2, passable: true },
  '#': { name: 'Solid ruin', cover: 0, moveCost: 99, passable: false },
  '~': { name: 'Lava vent — hazard', cover: 0, moveCost: 1, passable: true, hazard: 3 },
  o: { name: 'Beacon', cover: 0, moveCost: 1, passable: true },
};

export const MISSIONS = [
  {
    id: 1,
    name: 'Ember Landing',
    place: 'The Ashen Shore',
    objective: 'Rout the shore patrol — defeat every enemy.',
    brief: 'Your squad drops onto a burning shore. Learn the ground: crates are half cover, ruined walls are full cover, and high ground makes shots land.',
    palette: { groundA: '#8a5a34', groundB: '#7c4f2c', accent: '#ffb347', sky: '#3a1f14' },
    map: [
      '..........',
      '.c....c...',
      '...##.....',
      '.f....C...',
      '....^^....',
      '..c....f..',
      '.....##...',
      '.c......c.',
    ],
    squad: [[0, 2], [0, 3], [0, 4], [0, 5]],
    enemies: [
      ['grunt', 7, 2], ['grunt', 8, 4], ['stinger', 7, 5], ['grunt', 9, 3],
    ],
  },
  {
    id: 2,
    name: 'Smoke over Kestrel Yard',
    place: 'Kestrel Rail Yard',
    objective: 'Clear the yard — defeat every enemy. Beware the sniper on the roof.',
    brief: 'A sniper owns the high roof and stingers hunt through the smoke. Break line of sight, flank through the forest, and do not stand in the open.',
    palette: { groundA: '#6e5a44', groundB: '#60503c', accent: '#ffd166', sky: '#241c2e' },
    map: [
      '....##..^^',
      '.f......c.',
      '.f..cc....',
      '....##..f.',
      '..C....f..',
      '....cc....',
      '.f....##..',
      '...c......',
    ],
    squad: [[0, 2], [0, 3], [0, 4], [0, 5]],
    enemies: [
      ['grunt', 6, 2], ['sniper', 9, 0], ['stinger', 6, 5],
      ['grunt', 8, 6], ['stinger', 8, 3],
    ],
  },
  {
    id: 3,
    name: 'The Lava Causeway',
    place: 'Causeway of Vents',
    objective: 'Cross the causeway and defeat the Brute and its escort.',
    brief: 'Lava vents burn anyone who ends a turn on them. An armored Brute holds the bridge — burn it, stun it, pierce it, but do not trade blows fairly.',
    palette: { groundA: '#5c3a30', groundB: '#50322a', accent: '#ff7a2f', sky: '#2e120c' },
    map: [
      '..~~..c...',
      '.c..~~..C.',
      '....~~....',
      '.^^.~~.^^.',
      '.^^....^^.',
      '....~~....',
      '.C..~~..c.',
      '...c..~~..',
    ],
    squad: [[0, 2], [0, 3], [0, 4], [0, 5]],
    enemies: [
      ['brute', 8, 3], ['grunt', 7, 1], ['grunt', 7, 6],
      ['sniper', 9, 4], ['stinger', 6, 4],
    ],
  },
  {
    id: 4,
    name: 'Beacon of the Hollow',
    place: 'The Hollow Shrine',
    objective: 'Hold the beacon: end a turn with a unit on the beacon, or rout the guard.',
    brief: 'Light the shrine beacon in the centre — or simply destroy its guard. Smoke, walls and crossfire make the middle a killing ground.',
    palette: { groundA: '#4c4a5e', groundB: '#424052', accent: '#b388ff', sky: '#161426' },
    map: [
      '.f..##..f.',
      '...c..c...',
      '.C..ff..C.',
      '....oo....',
      '....oo....',
      '.C..ff..C.',
      '...c..c...',
      '.f..##..f.',
    ],
    squad: [[0, 2], [0, 3], [0, 4], [0, 5]],
    enemies: [
      ['brute', 8, 2], ['sniper', 9, 0], ['grunt', 7, 4],
      ['stinger', 7, 6], ['grunt', 9, 6], ['stinger', 6, 1],
    ],
    beacon: true,
  },
  {
    id: 5,
    name: 'The Warden of Ashfall',
    place: 'Throne of Cinders',
    objective: 'Destroy THE WARDEN. Its slam scorches a 3x3 area — spread out!',
    brief: 'The Warden waits on its throne of cinders, armored and furious. Below half health it enrages. Keep the squad spread, use every ability, and finish the campaign.',
    palette: { groundA: '#63352b', groundB: '#562e25', accent: '#ff5252', sky: '#200a08' },
    map: [
      '.C..^^..C.',
      '....^^....',
      '.f..~~..f.',
      '..c....c..',
      '....##....',
      '.f..~~..f.',
      '..c....c..',
      '.C......C.',
    ],
    squad: [[0, 2], [0, 3], [0, 4], [0, 5]],
    enemies: [
      ['warden', 8, 3], ['grunt', 7, 1], ['sniper', 9, 6],
      ['stinger', 6, 5], ['grunt', 9, 1],
    ],
    boss: true,
  },
];

export function terrainAt(mission, x, y) {
  const row = mission.map[y];
  if (!row) return TERRAIN['#'];
  return TERRAIN[row[x]] || TERRAIN['.'];
}
export function terrainCode(mission, x, y) {
  const row = mission.map[y];
  return row ? row[x] : '#';
}
