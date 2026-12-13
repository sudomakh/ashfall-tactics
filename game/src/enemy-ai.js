// ASHFALL COMMAND — enemy brain. Each enemy telegraphs an intent (shown as
// an icon over its head) and then, on the enemy phase, moves toward cover
// or into range and attacks the most sensible target: finish the wounded,
// punish the medic, prefer high ground and cover, avoid lava.

import { dist } from './config.js';
import { terrainAt } from './maps.js';
import { reachable, pathTo } from './pathfinding.js';
import { shotPreview } from './combat.js';

function heroes(units) { return units.filter(u => u.alive && u.side === 'player'); }

// Score a hero as a target from a hypothetical position (x, y).
function targetScore(mission, enemy, hero, fromX, fromY) {
  const ghost = { ...enemy, x: fromX, y: fromY };
  const prev = shotPreview(mission, ghost, hero);
  if (!prev.canShoot) return -Infinity;
  let score = prev.hit + (prev.dmgMin + prev.dmgMax) * 2;
  if (hero.hp <= prev.dmgMax) score += 35;          // secure the kill
  score += (24 - hero.hp) * 0.7;                    // prefer wounded
  if (hero.cls === 'medic') score += 12;            // kill the healer
  if (hero.cls === 'ranger') score += 8;
  return score;
}

function bestTargetFrom(mission, units, enemy, fromX, fromY) {
  let best = null, bestScore = -Infinity;
  for (const hero of heroes(units)) {
    let s = targetScore(mission, enemy, hero, fromX, fromY);
    // spread fire a little: heroes already telegraphed by pack-mates are
    // slightly less attractive, so one hero rarely eats the whole volley
    const packmates = units.filter(u => u.alive && u.side === 'enemy' && u.id !== enemy.id &&
      u.intent && u.intent.targetId === hero.id).length;
    if (s > -Infinity) s -= packmates * 13;
    if (s > bestScore) { bestScore = s; best = hero; }
  }
  return { target: best, score: bestScore };
}

// Decide one enemy's whole activation: optional move, then optional attack
// (or the Warden's 3x3 slam). Returns {path, moveTo, targetId, slam}.
export function planEnemy(mission, units, enemy) {
  const hs = heroes(units);
  if (!hs.length || enemy.stunned > 0) return { path: [], moveTo: null, targetId: null, slam: null };

  // Warden slam: if 2+ heroes cluster within reach, slam the cluster.
  if (enemy.boss) {
    let bestSlam = null, bestCount = 1;
    for (const hero of hs) {
      if (dist(enemy.x, enemy.y, hero.x, hero.y) > 3) continue;
      const count = hs.filter(h => Math.abs(h.x - hero.x) <= 1 && Math.abs(h.y - hero.y) <= 1).length;
      if (count > bestCount) { bestCount = count; bestSlam = { x: hero.x, y: hero.y }; }
    }
    if (bestSlam) return { path: [], moveTo: null, targetId: null, slam: bestSlam };
  }

  const reach = reachable(mission, units, enemy, enemy.move);
  let bestTile = { x: enemy.x, y: enemy.y };
  let bestScore = -Infinity;

  for (const node of reach.values()) {
    const terr = terrainAt(mission, node.x, node.y);
    const { score: atkScore } = bestTargetFrom(mission, units, enemy, node.x, node.y);
    const nearest = Math.min(...hs.map(h => dist(node.x, node.y, h.x, h.y)));
    let score = 0;
    if (atkScore > -Infinity) score += 200 + atkScore;
    else score -= nearest * 14;                       // close the distance
    score += (terr.cover || 0) * 0.9;                 // hug cover
    if (terr.high) score += 16;
    if (terr.hazard) score -= 90;                     // never stand in lava
    if (enemy.range >= 6 && nearest < 3) score -= 40; // snipers keep distance
    if (enemy.range === 1 && nearest === 1) score += 25;
    score -= node.cost * 1.5;                         // slight laziness
    if (score > bestScore) { bestScore = score; bestTile = node; }
  }

  const path = pathTo(reach, bestTile.x, bestTile.y) || [];
  const { target } = bestTargetFrom(mission, units, enemy, bestTile.x, bestTile.y);
  return {
    path,
    moveTo: path.length ? { x: bestTile.x, y: bestTile.y } : null,
    targetId: target ? target.id : null,
    slam: null,
  };
}

// Telegraph shown during the player phase: what this enemy wants to do.
export function computeIntent(mission, units, enemy) {
  if (!enemy.alive) return null;
  if (enemy.stunned > 0) return { kind: 'stunned', label: 'STUNNED' };
  const plan = planEnemy(mission, units, enemy);
  if (plan.slam) return { kind: 'slam', label: 'SLAM!', tx: plan.slam.x, ty: plan.slam.y };
  if (plan.targetId) {
    const target = units.find(u => u.id === plan.targetId);
    return {
      kind: 'attack', label: 'ATTACK', targetId: plan.targetId,
      tx: target ? target.x : enemy.x, ty: target ? target.y : enemy.y,
    };
  }
  if (plan.moveTo) return { kind: 'move', label: 'ADVANCE', tx: plan.moveTo.x, ty: plan.moveTo.y };
  return { kind: 'wait', label: 'HOLD' };
}
