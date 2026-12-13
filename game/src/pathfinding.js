// ASHFALL COMMAND — grid movement: Dijkstra flood fill with terrain costs,
// path reconstruction for the preview line, and line-of-sight checks.

import { COLS, ROWS, inBounds, key } from './config.js';
import { terrainAt, terrainCode } from './maps.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function unitAt(units, x, y, ignoreId = -1) {
  return units.find(u => u.alive && u.id !== ignoreId && u.x === x && u.y === y) || null;
}

// All tiles a unit can reach with `budget` movement points.
// Returns Map key -> {x, y, cost, prev} including the start tile (cost 0).
export function reachable(mission, units, unit, budget) {
  const out = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  out.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    // tiny grid: simple array as priority queue is plenty
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const terr = terrainAt(mission, nx, ny);
      if (!terr.passable) continue;
      if (unitAt(units, nx, ny, unit.id)) continue;   // cannot path through units
      const cost = cur.cost + terr.moveCost;
      if (cost > budget) continue;
      const k = key(nx, ny);
      const seen = out.get(k);
      if (seen && seen.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, prev: cur };
      out.set(k, node);
      frontier.push(node);
    }
  }
  return out;
}

// Reconstruct the step list (excluding start, including destination).
export function pathTo(reach, x, y) {
  let node = reach.get(key(x, y));
  if (!node) return null;
  const steps = [];
  while (node && node.prev) { steps.unshift({ x: node.x, y: node.y }); node = node.prev; }
  return steps;
}

// Tiles within Manhattan range of (x,y), clipped to the board.
export function tilesInRange(x, y, range) {
  const tiles = [];
  for (let ty = Math.max(0, y - range); ty <= Math.min(ROWS - 1, y + range); ty++) {
    for (let tx = Math.max(0, x - range); tx <= Math.min(COLS - 1, x + range); tx++) {
      if (Math.abs(tx - x) + Math.abs(ty - y) <= range) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

// Bresenham line of sight: solid ruins (#) block shots. Cover tiles do not
// block — they reduce hit chance instead (see combat.js).
export function hasLineOfSight(mission, ax, ay, bx, by) {
  let x = ax, y = ay;
  const dx = Math.abs(bx - ax), dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx - dy;
  let guard = 0;
  while (guard++ < 64) {
    if (x === bx && y === by) return true;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === bx && y === by) return true;
    if (terrainCode(mission, x, y) === '#') return false;
  }
  return true;
}
