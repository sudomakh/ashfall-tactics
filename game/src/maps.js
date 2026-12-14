// ASHFALL COMMAND — terrain definitions and the eight campaign missions.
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
    brief: 'Your squad drops onto a burning shore — SABLE already has the patrol in range. Click her, then click the grunt to shoot. Crates are half cover, ruined walls full cover, high ground makes shots land.',
    palette: { groundA: '#c09a6b', groundB: '#9d784e', accent: '#d95d26', sky: '#332416' },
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
      ['grunt', 5, 3], ['grunt', 8, 4], ['stinger', 7, 5], ['grunt', 9, 3],
    ],
  },
  {
    id: 2,
    name: 'Smoke over Kestrel Yard',
    place: 'Kestrel Rail Yard',
    objective: 'Clear the yard — defeat every enemy. Beware the sniper on the roof.',
    brief: 'A sniper owns the high roof and stingers hunt through the smoke. Break line of sight, flank through the forest, and do not stand in the open.',
    palette: { groundA: '#ab9a78', groundB: '#86755a', accent: '#d9a441', sky: '#2a251d' },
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
    palette: { groundA: '#ad7859', groundB: '#87563f', accent: '#d95d26', sky: '#2e1b13' },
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
    palette: { groundA: '#94919f', groundB: '#6f6c7c', accent: '#8a7a9e', sky: '#23222b' },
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
    name: 'The Sunken Causeway',
    place: 'Drowned Toll Bridge',
    objective: 'Cross the bridge — defeat every enemy. Lancers strike from two tiles away.',
    brief: 'The toll bridge sank into teal floodwater and the cult holds the far bank. Lancers outreach your blades, hexers curse from the toll towers — use the smoke and keep moving.',
    palette: { groundA: '#7fa699', groundB: '#5d8377', accent: '#7fb5ad', sky: '#1b2a26' },
    map: [
      '.f..##..^^',
      '...c....c.',
      '.C..ff....',
      '....cc..f.',
      '..f....C..',
      '....##....',
      '.c..ff..c.',
      '^^......f.',
    ],
    squad: [[0, 2], [0, 3], [0, 4], [0, 5]],
    enemies: [
      ['lancer', 7, 2], ['lancer', 8, 5], ['hexer', 9, 1],
      ['grunt', 7, 6], ['stinger', 6, 4], ['grunt', 9, 6],
    ],
  },
  {
    id: 6,
    name: 'Gardens of the Hex',
    place: 'Violet Hex Gardens',
    objective: 'Light the garden beacon, or rout its hexer guard.',
    brief: 'Violet smoke curls through the hex gardens where the cult brews its curses. Two hexers guard the beacon — pierce their cover, burn the hedges, take the centre.',
    palette: { groundA: '#a08ab5', groundB: '#7a658d', accent: '#a58bb5', sky: '#261d30' },
    map: [
      '.f..c...f.',
      '...##..C..',
      '.C..ff....',
      '....oo..^^',
      '^^..oo....',
      '....ff..C.',
      '..C..##...',
      '.f...c..f.',
    ],
    squad: [[0, 2], [0, 3], [0, 4], [0, 5]],
    enemies: [
      ['hexer', 8, 2], ['hexer', 9, 5], ['lancer', 7, 4],
      ['stinger', 6, 1], ['grunt', 8, 6], ['sniper', 9, 0],
    ],
    beacon: true,
  },
  {
    id: 7,
    name: 'The Twin Gates',
    place: 'Gatehouse of Embers',
    objective: 'Break the gatehouse — defeat both Brutes and their escort.',
    brief: 'Two armored Brutes hold the twin gates below the Warden\'s throne, lancers at their flanks and lava in the moat. This is the last door. Spend every upgrade you earned.',
    palette: { groundA: '#bc8856', groundB: '#98683c', accent: '#d95d26', sky: '#301c0e' },
    map: [
      '..C..~~.C.',
      '.^^.....^^',
      '....##....',
      '.c......c.',
      '.f..cc..f.',
      '....##....',
      '..~~..~~..',
      '.C......C.',
    ],
    squad: [[0, 3], [0, 4], [1, 3], [1, 4]],
    enemies: [
      ['brute', 8, 2], ['brute', 8, 5], ['lancer', 7, 3],
      ['lancer', 7, 4], ['hexer', 9, 0], ['sniper', 9, 7],
    ],
  },
  {
    id: 8,
    name: 'The Warden of Ashfall',
    place: 'Throne of Cinders',
    objective: 'Destroy THE WARDEN. Its slam scorches a 3x3 area — spread out!',
    brief: 'The Warden waits on its throne of cinders, armored and furious. Below half health it enrages. Keep the squad spread, use every ability, and finish the campaign.',
    palette: { groundA: '#ad725e', groundB: '#875244', accent: '#c0533f', sky: '#2a1712' },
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
