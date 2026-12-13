// ASHFALL COMMAND — combat maths: hit chance from cover / height / range,
// damage rolls through armor, and the preview data the UI shows before a
// shot is confirmed. Pure functions; main.js applies the results.

import { dist, clamp } from './config.js';
import { terrainAt } from './maps.js';
import { hasLineOfSight } from './pathfinding.js';

// Cover only helps against ranged attacks, and only when the defender is
// standing in/on the cover terrain. Melee ignores cover entirely.
export function coverBonus(mission, attacker, defender) {
  if (dist(attacker.x, attacker.y, defender.x, defender.y) <= 1) return 0;
  return terrainAt(mission, defender.x, defender.y).cover || 0;
}

export function coverLabel(bonus) {
  if (bonus >= 40) return 'full cover';
  if (bonus >= 25) return 'smoke cover';
  if (bonus > 0) return 'half cover';
  return 'no cover';
}

// Full shot preview: {hit, dmgMin, dmgMax, cover, notes[], canShoot, reason}
export function shotPreview(mission, attacker, defender, opts = {}) {
  const d = dist(attacker.x, attacker.y, defender.x, defender.y);
  const range = opts.range ?? attacker.range;
  const notes = [];
  if (d > range) return { canShoot: false, reason: 'Out of range', hit: 0, dist: d, notes };
  if (d > 1 && !hasLineOfSight(mission, attacker.x, attacker.y, defender.x, defender.y)) {
    return { canShoot: false, reason: 'No line of sight', hit: 0, dist: d, notes };
  }
  let hit = 78;
  const cover = opts.ignoreCover ? 0 : coverBonus(mission, attacker, defender);
  if (cover > 0) { hit -= cover; notes.push(`-${cover}% ${coverLabel(cover)}`); }
  if (opts.ignoreCover && coverBonus(mission, attacker, defender) > 0) notes.push('pierces cover');
  const atkHigh = terrainAt(mission, attacker.x, attacker.y).high;
  const defHigh = terrainAt(mission, defender.x, defender.y).high;
  let dmgBonus = opts.dmgBonus || 0;
  if (atkHigh && !defHigh) { hit += 10; dmgBonus += 2; notes.push('+10% high ground, +2 dmg'); }
  if (defHigh && !atkHigh) { hit -= 10; notes.push('-10% shooting uphill'); }
  if (d >= 6) { hit -= 10; notes.push('-10% long range'); }
  if (defender.burn > 0) notes.push('target burning');
  const armor = opts.ignoreArmor ? 0 : defender.armor;
  if (armor > 0) notes.push(`armor blocks ${armor}`);
  const dmgMin = Math.max(1, attacker.dmg[0] + dmgBonus - armor);
  const dmgMax = Math.max(1, attacker.dmg[1] + dmgBonus - armor);
  return {
    canShoot: true, hit: clamp(hit, 5, 100), dmgMin, dmgMax,
    cover, dist: d, notes, lethal: dmgMin >= defender.hp,
  };
}

// Roll one attack. Returns {hit, damage, crit}.
export function rollAttack(rng, preview) {
  const roll = rng() * 100;
  if (roll >= preview.hit) return { hit: false, damage: 0, crit: false };
  const crit = rng() < 0.12;
  let damage = preview.dmgMin + Math.floor(rng() * (preview.dmgMax - preview.dmgMin + 1));
  if (crit) damage = Math.round(damage * 1.6);
  return { hit: true, damage, crit };
}

// Flat ability damage (grenade, bash, slam) through armor.
export function flatDamage(base, defender, ignoreArmor = false) {
  return Math.max(1, base - (ignoreArmor ? 0 : defender.armor));
}
