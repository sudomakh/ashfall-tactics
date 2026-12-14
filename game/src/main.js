// ASHFALL COMMAND — game state, turn flow, input and the render loop.
// An eight-mission turn-based tactics campaign: 4 heroes with signature
// abilities vs 7 enemy types (incl. the Warden boss), on grids with cover,
// high ground, smoke forest and lava. Enemy intent is telegraphed, every
// shot shows a hit/damage preview before it is confirmed, and upgrades
// between missions permanently strengthen the squad.

import { W, H, TILE, OX, OY, COLORS, makeRng, tileAt, tileCenter, dist, clamp, key } from './config.js';
import { MISSIONS, terrainAt, terrainCode } from './maps.js';
import { HEROES, ENEMIES, UPGRADES, makeUnit } from './units.js';
import { reachable, pathTo, unitAt, hasLineOfSight } from './pathfinding.js';
import { shotPreview, rollAttack, flatDamage, coverLabel, coverBonus } from './combat.js';
import { planEnemy, computeIntent } from './enemy-ai.js';
import { drawBackdrop, drawBoard } from './render-board.js';
import { drawUnits, drawFx } from './render-units.js';
import { drawTopBar, drawPanel, drawBottomBar, drawTitle, drawBrief, drawUpgrade, drawEndScreen } from './ui.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || (shot ? 20261213 : (Date.now() % 2147483647));

const G = {
  ctx, canvas,
  screen: 'title',           // title | brief | battle | upgrade | victory | defeat
  showHowTo: false,
  missionIdx: 0,
  mission: MISSIONS[0],
  units: [],
  round: 1,
  phase: 'player',           // player | enemy
  selectedId: null,
  mode: 'move',              // move | attack | ability
  reach: null,
  pathPreview: null,
  targetIds: new Set(),
  aoePreview: null,
  preview: null,
  hover: null,
  hoverUnit: null,
  hoverInfo: '',
  mouse: { x: -99, y: -99 },
  buttons: [],
  message: 'Welcome, Commander.',
  mods: { hp: 0, dmg: 0, move: 0, armor: 0, swift: 0 },
  upgradeOffers: [],
  stats: { missionsWon: 0, kills: 0, rounds: 0 },
  rng: makeRng(seed),
  time: 0,
  shake: 0,
  particles: [],
  floaters: [],
  projectiles: [],
  queue: [],                 // sequenced animation/action tasks
  taskDelay: 0,
  moveAnim: null,
  showRanges: true,
  enraged: false,
  ended: false,
};
window.__game = G;

// ---------------------------------------------------------------- setup ---

function setupMission(idx) {
  G.missionIdx = idx;
  G.mission = MISSIONS[idx];
  G.units = [];
  G.mission.squad.forEach(([x, y], i) => {
    G.units.push(makeUnit(HEROES[i], 'player', x, y, G.mods));
  });
  for (const [cls, x, y] of G.mission.enemies) {
    G.units.push(makeUnit(ENEMIES[cls], 'enemy', x, y));
  }
  G.round = 1;
  G.phase = 'player';
  G.mode = 'move';
  G.ended = false;
  G.enraged = false;
  G.queue = [];
  G.projectiles = [];
  G.particles = [];
  G.floaters = [];
  G.moveAnim = null;
  G.aoePreview = null;
  G.preview = null;
  const first = idx === 0
    ? G.units.find(u => u.cls === 'ranger')
    : G.units.find(u => u.side === 'player');
  selectUnit(first ? first.id : null);
  refreshIntents();
  G.message = idx === 0
    ? 'SABLE is ready: click the patrol grunt in range to shoot — red lines show who enemies will hit.'
    : `${G.mission.name}: ${G.mission.objective}`;
}

function startCampaign() {
  G.mods = { hp: 0, dmg: 0, move: 0, armor: 0, swift: 0, range: 0, ap: 0 };
  G.stats = { missionsWon: 0, kills: 0, rounds: 0 };
  G.rng = makeRng(seed);
  setupMission(0);
  G.screen = 'brief';
  sfx.turn();
}

function selected() { return G.units.find(u => u.id === G.selectedId) || null; }
function heroes() { return G.units.filter(u => u.alive && u.side === 'player'); }
function enemies() { return G.units.filter(u => u.alive && u.side === 'enemy'); }
function busy() { return G.queue.length > 0 || !!G.moveAnim || G.projectiles.length > 0; }

function selectUnit(id) {
  G.selectedId = id;
  G.mode = 'move';
  refreshSelection();
}

function refreshSelection() {
  const sel = selected();
  G.pathPreview = null;
  G.aoePreview = null;
  G.targetIds = new Set();
  if (!sel || !sel.alive || G.phase !== 'player') { G.reach = null; return; }
  G.reach = sel.ap > 0 ? reachable(G.mission, G.units, sel, sel.move) : null;
  if (G.mode === 'attack') {
    for (const e of enemies()) {
      if (shotPreview(G.mission, sel, e).canShoot) G.targetIds.add(e.id);
    }
  } else if (G.mode === 'ability' && sel.ability) {
    const ab = sel.ability;
    if (ab.id === 'heal') {
      for (const h of heroes()) if (dist(sel.x, sel.y, h.x, h.y) <= ab.range) G.targetIds.add(h.id);
    } else if (ab.id !== 'grenade') {
      const opts = ab.id === 'pierce' ? { range: ab.range, ignoreCover: true, ignoreArmor: true, dmgBonus: 3 } : { range: ab.range };
      for (const e of enemies()) {
        if (shotPreview(G.mission, sel, e, opts).canShoot) G.targetIds.add(e.id);
      }
    }
  }
  updatePreview();
}

function refreshIntents() {
  for (const e of G.units) {
    if (e.side === 'enemy') e.intent = e.alive ? computeIntent(G.mission, G.units, e) : null;
  }
}

function setMode(mode) {
  const sel = selected();
  if (!sel || sel.ap <= 0 || G.phase !== 'player') { sfx.deny(); return; }
  if (mode === 'ability' && (!sel.ability || sel.cooldown > 0)) { sfx.deny(); return; }
  G.mode = mode;
  sfx.select();
  refreshSelection();
  if (mode === 'attack') G.message = `${sel.name}: choose a target in the red wash.`;
  if (mode === 'ability') G.message = `${sel.name}: ${sel.ability.name} — ${sel.ability.desc}`;
  if (mode === 'move') G.message = `${sel.name}: click a blue tile to move (${sel.move} movement, 1 AP).`;
}

// -------------------------------------------------------------- preview ---

function updatePreview() {
  G.preview = null;
  G.hoverInfo = '';
  const sel = selected();
  if (G.hover) {
    const terr = terrainAt(G.mission, G.hover.x, G.hover.y);
    const u = unitAt(G.units, G.hover.x, G.hover.y);
    G.hoverInfo = `Tile ${G.hover.x + 1},${G.hover.y + 1}: ${terr.name}` +
      (u ? ` · ${u.side === 'player' ? u.name : u.title} ${u.hp}/${u.maxHp} HP` : '');
  }
  if (!sel || G.phase !== 'player' || G.screen !== 'battle' || !G.hover) return;
  const hoverUnit = unitAt(G.units, G.hover.x, G.hover.y);

  if (G.mode === 'ability' && sel.ability && sel.ability.id === 'grenade') {
    const d = dist(sel.x, sel.y, G.hover.x, G.hover.y);
    if (d <= sel.ability.range && d > 0) {
      G.aoePreview = { x: G.hover.x, y: G.hover.y };
      const caught = G.units.filter(u => u.alive &&
        Math.abs(u.x - G.hover.x) <= 1 && Math.abs(u.y - G.hover.y) <= 1);
      G.preview = {
        title: `EMBER GRENADE → ${caught.length} unit${caught.length === 1 ? '' : 's'} in blast`,
        hit: 100, dmg: `${flatDamage(7 + G.mods.dmg, { armor: 0 })} + burn`,
        notes: caught.map(u => `${u.side === 'player' ? u.name : u.title}: ${u.hp} HP${u.side === 'player' ? ' (friendly!)' : ''}`),
        footer: 'Click the tile to throw. Always hits. Burns for 2 turns.',
      };
    } else G.aoePreview = null;
    return;
  }
  G.aoePreview = null;
  if (!hoverUnit) return;

  if (G.mode === 'ability' && sel.ability && sel.ability.id === 'heal' && hoverUnit.side === 'player') {
    G.preview = {
      title: `FIELD HEAL → ${hoverUnit.name}`,
      hit: null, dmg: '+12 HP',
      notes: [`${hoverUnit.name}: ${hoverUnit.hp}/${hoverUnit.maxHp} HP`, 'Costs 1 AP'],
      footer: 'Click to heal.',
    };
    return;
  }
  if (hoverUnit.side !== 'enemy') return;
  if (G.mode !== 'attack' && G.mode !== 'ability') {
    // hovering an enemy in move mode still shows the shot intel
    const prev = shotPreview(G.mission, sel, hoverUnit);
    if (prev.canShoot && sel.ap > 0) {
      G.preview = previewFrom(sel, hoverUnit, prev, `${sel.weapon} → ${hoverUnit.title}`);
    }
    return;
  }
  const ab = sel.ability;
  let opts = {};
  let title = `${sel.weapon} → ${hoverUnit.title}`;
  if (G.mode === 'ability' && ab) {
    title = `${ab.name} → ${hoverUnit.title}`;
    if (ab.id === 'pierce') opts = { range: ab.range, ignoreCover: true, ignoreArmor: true, dmgBonus: 3 };
    if (ab.id === 'bash') opts = { range: ab.range };
  }
  const prev = shotPreview(G.mission, sel, hoverUnit, opts);
  if (!prev.canShoot) {
    G.preview = { title, hit: null, dmg: '—', notes: [prev.reason], footer: 'Move closer or break cover first.' };
    return;
  }
  G.preview = previewFrom(sel, hoverUnit, prev, title);
  if (G.mode === 'ability' && ab && ab.id === 'bash') {
    G.preview.notes = ['STUN: loses its next turn', ...G.preview.notes].slice(0, 3);
  }
}

function previewFrom(attacker, defender, prev, title) {
  const notes = [...prev.notes];
  if (prev.cover > 0) notes.unshift(`Target in ${coverLabel(prev.cover)}`);
  else if (dist(attacker.x, attacker.y, defender.x, defender.y) > 1) notes.unshift('Target in the open');
  return {
    title,
    hit: prev.hit,
    dmg: prev.dmgMin === prev.dmgMax ? `${prev.dmgMin}` : `${prev.dmgMin}–${prev.dmgMax}`,
    lethal: prev.lethal,
    notes: notes.slice(0, 3),
    footer: `Click ${defender.title} to fire · Esc to cancel`,
  };
}

// ------------------------------------------------------------------ fx ----

function burst(px, py, color, count = 14, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = G.rng() * Math.PI * 2;
    const v = speed * (0.35 + G.rng() * 0.85);
    G.particles.push({
      x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      r: 2 + G.rng() * 3.4, color, life: 0.55 + G.rng() * 0.4, maxLife: 0.9,
    });
  }
}

function floater(px, py, text, color, size = 24) {
  G.floaters.push({ x: px, y: py, text, color, size, life: 1.6, maxLife: 1.6 });
}

function enqueue(fn, after = 0.28) { G.queue.push({ fn, after }); }
function enqueueFront(fns) {
  const tasks = fns.map(f => (typeof f === 'function' ? { fn: f, after: 0.28 } : f));
  G.queue = [...tasks, ...G.queue];
}

// --------------------------------------------------------------- combat ---

function applyDamage(target, damage, sourceLabel) {
  if (!target.alive || damage <= 0) return;
  target.hp -= damage;
  target.flash = 0.55;
  const c = tileCenter(target.x, target.y);
  floater(c.px, c.py - 52, `-${damage}`, target.side === 'player' ? '#d98a7a' : '#d9a441', damage >= 10 ? 40 : 32);
  burst(c.px, c.py - 12, target.side === 'player' ? '#d98a7a' : '#ffb347', 20, 165);
  sfx.hit();
  if (target.boss && !G.enraged && target.hp > 0 && target.hp <= target.maxHp / 2) {
    G.enraged = true;
    target.dmg = [target.dmg[0] + 3, target.dmg[1] + 3];
    floater(c.px, c.py - 92, 'THE WARDEN ENRAGES!', '#ff3838', 26);
    G.message = 'The Warden enrages: +3 damage. Finish it now!';
    G.shake = Math.max(G.shake, 7);
    sfx.boom();
  }
  if (target.hp <= 0) killUnit(target, sourceLabel);
}

function killUnit(unit, sourceLabel) {
  unit.hp = 0;
  unit.alive = false;
  unit.deathT = 0.001;
  unit.intent = null;
  const c = tileCenter(unit.x, unit.y);
  burst(c.px, c.py - 14, unit.color, 26, 170);
  floater(c.px, c.py - 66, unit.side === 'player' ? `${unit.name} DOWN!` : `${unit.title} DOWN!`,
    unit.side === 'player' ? '#c0533f' : '#7da05c', 24);
  sfx.death();
  if (unit.side === 'enemy') G.stats.kills++;
  G.message = `${unit.side === 'player' ? unit.name : unit.title} is down${sourceLabel ? ' — ' + sourceLabel : ''}.`;
  checkEnd();
}

function checkEnd() {
  if (G.ended || G.screen !== 'battle') return;
  if (enemies().length === 0) {
    G.ended = true;
    enqueue(() => winMission(), 0.2);
    G.taskDelay = Math.max(G.taskDelay, 0.85);
  } else if (heroes().length === 0) {
    G.ended = true;
    enqueue(() => { G.screen = 'defeat'; sfx.lose(); }, 0.2);
    G.taskDelay = Math.max(G.taskDelay, 0.85);
  }
}

function winMission() {
  G.stats.missionsWon = Math.max(G.stats.missionsWon, G.missionIdx + 1);
  sfx.win();
  if (G.missionIdx >= MISSIONS.length - 1) {
    G.screen = 'victory';
    return;
  }
  const pool = [...UPGRADES];
  G.upgradeOffers = [];
  for (let i = 0; i < 3 && pool.length; i++) {
    const idx = Math.floor(G.rng() * pool.length);
    G.upgradeOffers.push(pool.splice(idx, 1)[0]);
  }
  G.screen = 'upgrade';
}

function applyUpgrade(up) {
  if (up.id === 'hp') G.mods.hp += 6;
  else if (up.id === 'dmg') G.mods.dmg += 2;
  else if (up.id === 'move') G.mods.move += 1;
  else if (up.id === 'armor') G.mods.armor += 1;
  else if (up.id === 'heal') G.mods.hp += 4;
  else if (up.id === 'swift') G.mods.swift += 1;
  else if (up.id === 'range') G.mods.range += 1;
  else if (up.id === 'vigor') G.mods.ap += 1;
  sfx.upgrade();
  setupMission(G.missionIdx + 1);
  G.screen = 'brief';
  G.message = `Upgrade installed: ${up.name}.`;
}

// One basic/ability shot with projectile or lunge animation.
function doShot(attacker, defender, opts = {}) {
  const prev = shotPreview(G.mission, attacker, defender, opts);
  if (!prev.canShoot) { G.message = prev.reason + '.'; sfx.deny(); return false; }
  const melee = dist(attacker.x, attacker.y, defender.x, defender.y) <= 1;
  const a = tileCenter(attacker.x, attacker.y);
  const b = tileCenter(defender.x, defender.y);
  const resolve = () => {
    if (!defender.alive) return;
    const result = rollAttack(G.rng, prev);
    if (!result.hit) {
      const why = prev.cover >= 40 ? 'MISS — full cover!'
        : prev.cover > 0 ? `MISS — ${coverLabel(prev.cover)}!` : 'MISS!';
      floater(b.px, b.py - 56, why, '#cfd8dc', 23);
      burst(b.px + (G.rng() * 30 - 15), b.py - 6, '#d8c8b0', 7, 80);
      G.message = `${attacker.side === 'player' ? attacker.name : attacker.title} misses ${defender.side === 'player' ? defender.name : defender.title} (${prev.hit}% shot).`;
      sfx.miss();
      return;
    }
    if (result.crit) floater(b.px, b.py - 84, 'CRITICAL!', '#d9a441', 26);
    applyDamage(defender, result.damage);
    if (opts.stun && defender.alive) {
      defender.stunned = Math.max(defender.stunned, 1);
      floater(b.px, b.py - 84, 'STUNNED!', '#d9a441', 24);
      sfx.stun();
    }
    G.shake = Math.max(G.shake, melee ? 5.5 : 3.5);
  };
  if (melee) {
    attacker.lungeT = 0.28;
    attacker.lungeDx = Math.sign(defender.x - attacker.x);
    attacker.lungeDy = Math.sign(defender.y - attacker.y);
    sfx.melee();
    enqueue(resolve, 0.3);
    G.taskDelay = Math.max(G.taskDelay, 0.16);
  } else {
    sfx.shoot();
    G.projectiles.push({
      x0: a.px, y0: a.py - 16, x1: b.px, y1: b.py - 16,
      t: 0, dur: 0.34, arc: 14,
      color: attacker.side === 'player' ? '#7fe7ff' : '#d98a7a',
      onHit: resolve,
    });
  }
  return true;
}

function doGrenade(attacker, tx, ty) {
  const a = tileCenter(attacker.x, attacker.y);
  const b = tileCenter(tx, ty);
  sfx.shoot();
  G.projectiles.push({
    x0: a.px, y0: a.py - 20, x1: b.px, y1: b.py - 8,
    t: 0, dur: 0.5, arc: 90, color: '#ffb347',
    onHit: () => {
      sfx.boom();
      G.shake = Math.max(G.shake, 8);
      burst(b.px, b.py - 10, '#ff7a2f', 34, 220);
      burst(b.px, b.py - 10, '#d9a441', 20, 150);
      const caught = G.units.filter(u => u.alive &&
        Math.abs(u.x - tx) <= 1 && Math.abs(u.y - ty) <= 1);
      for (const u of caught) {
        applyDamage(u, flatDamage(7 + G.mods.dmg, u));
        if (u.alive) u.burn = Math.max(u.burn, 2);
      }
      G.message = `Ember Grenade hits ${caught.length} unit${caught.length === 1 ? '' : 's'} and sets them burning.`;
      refreshIntents();
    },
  });
}

function doHeal(medic, target) {
  const amount = Math.min(12, target.maxHp - target.hp);
  target.hp += amount;
  const c = tileCenter(target.x, target.y);
  floater(c.px, c.py - 56, `+${amount} HP`, '#7da05c', 27);
  burst(c.px, c.py - 16, '#7da05c', 16, 90);
  sfx.heal();
  G.message = `Wren heals ${target.name} for ${amount} HP.`;
}

function doSlam(warden, tx, ty) {
  G.aoePreview = { x: tx, y: ty };
  enqueue(() => {
    G.aoePreview = null;
    sfx.boom();
    G.shake = Math.max(G.shake, 11);
    const c = tileCenter(tx, ty);
    burst(c.px, c.py - 8, '#c0533f', 40, 240);
    burst(c.px, c.py - 8, '#ffb347', 26, 180);
    floater(c.px, c.py - 70, 'WARDEN SLAM!', '#ff3838', 30);
    const caught = heroes().filter(u => Math.abs(u.x - tx) <= 1 && Math.abs(u.y - ty) <= 1);
    for (const u of caught) applyDamage(u, flatDamage(10, u));
    G.message = caught.length
      ? `The Warden slams ${caught.map(u => u.name).join(', ')}!`
      : 'The Warden slams empty ground — good spacing!';
  }, 0.45);
  G.taskDelay = Math.max(G.taskDelay, 0.55);
}

function startMoveAnim(unit, path) {
  if (!path || !path.length) return;
  G.moveAnim = { unit, steps: path, seg: 0, t: 0, fromX: unit.x, fromY: unit.y };
  sfx.move();
}

function spendAp(unit) {
  unit.ap = Math.max(0, unit.ap - 1);
  refreshIntents();
  if (unit.side !== 'player') return;
  if (unit.ap > 0) {
    G.mode = 'move';
    refreshSelection();
    return;
  }
  const next = heroes().find(h => h.ap > 0);
  if (next) {
    enqueue(() => {
      selectUnit(next.id);
      G.message = `${next.name} (${next.title}) — ${next.ap} AP. Blue = move, red = attack range.`;
    }, 0.1);
  } else {
    G.message = 'Squad spent. Ending turn…';
    enqueue(() => endPlayerTurn(), 0.2);
    G.taskDelay = Math.max(G.taskDelay, 0.55);
  }
}

// ------------------------------------------------------------ turn flow ---

function tickStatus(units, phaseLabel) {
  for (const u of units) {
    if (!u.alive) continue;
    if (u.burn > 0) {
      u.burn--;
      const c = tileCenter(u.x, u.y);
      floater(c.px, c.py - 58, 'BURN -3', '#ff7a2f', 21);
      u.hp -= 3;
      u.flash = 0.3;
      if (u.hp <= 0) killUnit(u, 'burned');
    }
  }
  void phaseLabel;
}

function tickHazards(units) {
  for (const u of units) {
    if (!u.alive) continue;
    const terr = terrainAt(G.mission, u.x, u.y);
    if (terr.hazard) {
      const c = tileCenter(u.x, u.y);
      floater(c.px, c.py - 58, `LAVA -${terr.hazard}`, '#ff7a2f', 21);
      u.hp -= terr.hazard;
      u.flash = 0.3;
      burst(c.px, c.py + 8, '#ff7a2f', 12, 110);
      if (u.hp <= 0) killUnit(u, 'lava');
    }
  }
}

function endPlayerTurn() {
  if (G.phase !== 'player' || G.screen !== 'battle' || G.ended) return;
  // beacon objective: a hero ending the turn on the beacon wins
  if (G.mission.beacon) {
    const holder = heroes().find(h => terrainCode(G.mission, h.x, h.y) === 'o');
    if (holder) {
      G.ended = true;
      G.message = `${holder.name} lights the beacon!`;
      enqueue(() => winMission(), 0.2);
      G.taskDelay = Math.max(G.taskDelay, 0.7);
      return;
    }
  }
  tickHazards(heroes());
  if (G.ended) return;
  G.phase = 'enemy';
  G.preview = null;
  G.targetIds = new Set();
  G.reach = null;
  G.pathPreview = null;
  G.message = 'Enemy phase — watch the telegraphs come true.';
  sfx.turn();
  tickStatus(enemies());
  for (const e of enemies()) {
    enqueue(() => enemyActivation(e), 0.32);
  }
  enqueue(() => startPlayerTurn(), 0.2);
}

function enemyActivation(enemy) {
  if (!enemy.alive || G.ended) return;
  if (enemy.stunned > 0) {
    enemy.stunned--;
    const c = tileCenter(enemy.x, enemy.y);
    floater(c.px, c.py - 58, 'STUNNED — SKIPS', '#d9a441', 21);
    G.message = `${enemy.title} is stunned and loses its turn.`;
    return;
  }
  const plan = planEnemy(G.mission, G.units, enemy);
  const steps = [];
  if (plan.path && plan.path.length) {
    steps.push(() => {
      startMoveAnim(enemy, plan.path);
      enemy.x = plan.moveTo.x;
      enemy.y = plan.moveTo.y;
    });
  }
  if (plan.slam) {
    steps.push(() => doSlam(enemy, plan.slam.x, plan.slam.y));
  } else if (plan.targetId) {
    steps.push(() => {
      if (!enemy.alive || G.ended) return;
      let target = G.units.find(u => u.id === plan.targetId && u.alive);
      if (!target || !shotPreview(G.mission, enemy, target).canShoot) {
        target = heroes()
          .filter(h => shotPreview(G.mission, enemy, h).canShoot)
          .sort((a, b) => a.hp - b.hp)[0] || null;
      }
      if (target) doShot(enemy, target);
      else G.message = `${enemy.title} advances, looking for a shot.`;
    });
  } else if (!plan.path || !plan.path.length) {
    steps.push(() => { G.message = `${enemy.title} holds position.`; });
  }
  enqueueFront(steps);
}

function startPlayerTurn() {
  if (G.ended || G.screen !== 'battle') return;
  tickHazards(enemies());
  if (G.ended) return;
  G.round++;
  G.stats.rounds++;
  G.phase = 'player';
  for (const h of heroes()) {
    h.ap = 2 + (G.mods.ap || 0);
    if (h.cooldown > 0) h.cooldown--;
  }
  tickStatus(heroes());
  if (G.ended) return;
  refreshIntents();
  const first = heroes()[0];
  if (first) selectUnit(first.id);
  G.message = `Round ${G.round} — your move, Commander. Red lines show enemy intent.`;
  sfx.turn();
}

// ---------------------------------------------------------------- input ---

function canvasPoint(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (W / rect.width),
    y: (ev.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener('mousemove', ev => {
  G.mouse = canvasPoint(ev);
  const tile = tileAt(G.mouse.x, G.mouse.y);
  const changed = JSON.stringify(tile) !== JSON.stringify(G.hover);
  G.hover = tile;
  G.hoverUnit = tile ? unitAt(G.units, tile.x, tile.y) : null;
  if (changed && G.screen === 'battle') {
    const sel = selected();
    G.pathPreview = null;
    if (sel && G.mode === 'move' && G.reach && tile) {
      const node = G.reach.get(key(tile.x, tile.y));
      if (node && node.cost > 0) G.pathPreview = pathTo(G.reach, tile.x, tile.y);
    }
    updatePreview();
  }
});

canvas.addEventListener('click', ev => {
  const p = canvasPoint(ev);
  G.mouse = p;
  // buttons first (topmost last drawn)
  for (let i = G.buttons.length - 1; i >= 0; i--) {
    const b = G.buttons[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      if (!b.disabled) handleButton(b);
      return;
    }
  }
  if (G.screen !== 'battle' || G.phase !== 'player' || busy() || G.ended) return;
  const tile = tileAt(p.x, p.y);
  if (!tile) return;
  G.hover = tile;
  handleTileClick(tile);
});

function handleButton(b) {
  sfx.select();
  if (b.id === 'startCampaign') startCampaign();
  else if (b.id === 'howTo') G.showHowTo = true;
  else if (b.id === 'closeHowTo') G.showHowTo = false;
  else if (b.id === 'beginMission') { G.screen = 'battle'; if (!(G.missionIdx === 0 && G.round === 1)) G.message = `${G.mission.name} — ${G.mission.objective}`; }
  else if (b.id === 'endTurn') { if (!busy()) endPlayerTurn(); }
  else if (b.id === 'modeMove') setMode('move');
  else if (b.id === 'modeAttack') setMode('attack');
  else if (b.id === 'modeAbility') setMode('ability');
  else if (b.id.startsWith('upgrade') && b.upgrade) applyUpgrade(b.upgrade);
  else if (b.id === 'retryMission') { setupMission(G.missionIdx); G.screen = 'battle'; }
  else if (b.id === 'restartCampaign' || b.id === 'playAgain') startCampaign();
}

function handleTileClick(tile) {
  const sel = selected();
  const clicked = unitAt(G.units, tile.x, tile.y);

  // grenade: click any tile in range
  if (sel && G.mode === 'ability' && sel.ability && sel.ability.id === 'grenade' && sel.ap > 0) {
    const d = dist(sel.x, sel.y, tile.x, tile.y);
    if (d > 0 && d <= sel.ability.range) {
      sel.cooldown = Math.max(0, sel.ability.cooldown - G.mods.swift);
      doGrenade(sel, tile.x, tile.y);
      spendAp(sel);
      return;
    }
    G.message = 'Grenade target out of range.';
    sfx.deny();
    return;
  }

  if (clicked && clicked.side === 'player') {
    // heal targeting takes priority over reselecting
    if (sel && G.mode === 'ability' && sel.ability && sel.ability.id === 'heal' && sel.ap > 0 &&
        dist(sel.x, sel.y, clicked.x, clicked.y) <= sel.ability.range) {
      sel.cooldown = Math.max(0, sel.ability.cooldown - G.mods.swift);
      doHeal(sel, clicked);
      spendAp(sel);
      return;
    }
    if (clicked.ap > 0 || clicked.id !== G.selectedId) {
      selectUnit(clicked.id);
      G.message = `${clicked.name} (${clicked.title}) — ${clicked.ap} AP. ${clicked.blurb}`;
      sfx.select();
    }
    return;
  }

  if (clicked && clicked.side === 'enemy') {
    if (!sel || sel.ap <= 0) { G.message = 'Select a hero with AP first (Tab).'; sfx.deny(); return; }
    if (G.mode === 'ability' && sel.ability) {
      const ab = sel.ability;
      if (ab.id === 'bash' && dist(sel.x, sel.y, clicked.x, clicked.y) <= 1) {
        sel.cooldown = Math.max(0, ab.cooldown - G.mods.swift);
        // bash: fixed-feeling heavy hit, then stun (uses shot roll at 90%)
        const prev = shotPreview(G.mission, sel, clicked, { range: 1 });
        prev.hit = 90;
        prev.dmgMin = prev.dmgMax = flatDamage(5 + G.mods.dmg, clicked);
        sel.lungeT = 0.28;
        sel.lungeDx = Math.sign(clicked.x - sel.x);
        sel.lungeDy = Math.sign(clicked.y - sel.y);
        sfx.melee();
        enqueue(() => {
          const result = rollAttack(G.rng, prev);
          if (result.hit) {
            applyDamage(clicked, result.damage);
            if (clicked.alive) {
              clicked.stunned = Math.max(clicked.stunned, 1);
              const c = tileCenter(clicked.x, clicked.y);
              floater(c.px, c.py - 84, 'STUNNED!', '#d9a441', 24);
              sfx.stun();
            }
            refreshIntents();
          } else {
            const c = tileCenter(clicked.x, clicked.y);
            floater(c.px, c.py - 56, 'MISS!', '#cfd8dc', 23);
            sfx.miss();
          }
        }, 0.3);
        G.taskDelay = Math.max(G.taskDelay, 0.16);
        spendAp(sel);
        return;
      }
      if (ab.id === 'pierce') {
        const ok = doShot(sel, clicked, { range: ab.range, ignoreCover: true, ignoreArmor: true, dmgBonus: 3 });
        if (ok) {
          sel.cooldown = Math.max(0, ab.cooldown - G.mods.swift);
          spendAp(sel);
        }
        return;
      }
      G.message = `${ab.name} cannot target that.`;
      sfx.deny();
      return;
    }
    // basic attack (also directly from move mode — one click, one shot)
    const ok = doShot(sel, clicked);
    if (ok) spendAp(sel);
    return;
  }

  // empty tile: move
  if (sel && sel.ap > 0 && G.reach) {
    const node = G.reach.get(key(tile.x, tile.y));
    if (node && node.cost > 0) {
      const path = pathTo(G.reach, tile.x, tile.y);
      sel.x = tile.x;
      sel.y = tile.y;
      startMoveAnim(sel, path);
      const terr = terrainAt(G.mission, tile.x, tile.y);
      G.message = `${sel.name} moves to ${terr.name.toLowerCase()}${terr.cover ? ` (−${terr.cover}% to be hit)` : ''}.`;
      spendAp(sel);
      return;
    }
  }
  if (sel && sel.ap > 0) {
    G.message = 'Cannot move there — blue tiles only. Walls and units block the way.';
    sfx.deny();
  }
}

window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { toggleMute(); return; }
  if (G.screen === 'title' && (k === 'enter' || k === ' ')) { ev.preventDefault(); startCampaign(); return; }
  if (G.screen === 'brief' && (k === 'enter' || k === ' ')) { ev.preventDefault(); G.screen = 'battle'; return; }
  if (G.screen !== 'battle') return;
  if (k === ' ' || k === 'enter') {
    ev.preventDefault();
    if (G.phase === 'player' && !busy()) endPlayerTurn();
  } else if (k === 'tab') {
    ev.preventDefault();
    const pool = heroes().filter(h => h.ap > 0);
    if (!pool.length) return;
    const idx = pool.findIndex(h => h.id === G.selectedId);
    const next = pool[(idx + 1) % pool.length];
    selectUnit(next.id);
    G.message = `${next.name} (${next.title}) — ${next.ap} AP.`;
    sfx.select();
  } else if (k === 'escape') {
    G.mode = 'move';
    refreshSelection();
    G.message = 'Cancelled. Click a blue tile to move, or an enemy to attack.';
  } else if (['1', '2', '3', '4'].includes(k)) {
    const hero = G.units.filter(u => u.side === 'player')[Number(k) - 1];
    if (hero && !hero.alive) return;
    if (!hero) return;
    if (hero.id !== G.selectedId) selectUnit(hero.id);
    setMode('ability');
  } else if (k === 'a') setMode('attack');
  else if (k === 'v') setMode('move');
});

// --------------------------------------------------------------- update ---

let lastTs = performance.now();
function frame(ts) {
  const dt = clamp((ts - lastTs) / 1000, 0, 0.05);
  lastTs = ts;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

function update(dt) {
  G.time += dt;
  G.shake = Math.max(0, G.shake - dt * 26);

  // movement animation along path steps
  if (G.moveAnim) {
    const anim = G.moveAnim;
    anim.t += dt * 5.2;
    while (anim.t >= 1 && anim.seg < anim.steps.length) {
      anim.t -= 1;
      anim.fromX = anim.steps[anim.seg].x;
      anim.fromY = anim.steps[anim.seg].y;
      anim.seg++;
    }
    if (anim.seg >= anim.steps.length) {
      anim.unit.px = anim.unit.x;
      anim.unit.py = anim.unit.y;
      G.moveAnim = null;
      refreshIntents();
      refreshSelection();
    } else {
      const step = anim.steps[anim.seg];
      anim.unit.px = anim.fromX + (step.x - anim.fromX) * anim.t;
      anim.unit.py = anim.fromY + (step.y - anim.fromY) * anim.t;
    }
  }

  // projectiles
  for (const p of G.projectiles) p.t += dt;
  const landed = G.projectiles.filter(p => p.t >= p.dur);
  G.projectiles = G.projectiles.filter(p => p.t < p.dur);
  for (const p of landed) if (p.onHit) p.onHit();

  // sequenced tasks (enemy activations, delayed resolutions)
  if (!G.moveAnim && G.projectiles.length === 0) {
    G.taskDelay -= dt;
    if (G.taskDelay <= 0 && G.queue.length) {
      const task = G.queue.shift();
      task.fn();
      G.taskDelay = Math.max(G.taskDelay, task.after);
    }
  }

  for (const u of G.units) {
    u.flash = Math.max(0, u.flash - dt);
    u.lungeT = Math.max(0, u.lungeT - dt);
    if (!u.alive && u.deathT) u.deathT += dt;
    if (u.alive && !G.moveAnim) { u.px = u.x; u.py = u.y; }
  }
  for (const pt of G.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 260 * dt;
  }
  G.particles = G.particles.filter(p => p.life > 0);
  for (const f of G.floaters) { f.life -= dt; f.y -= dt * 34; }
  G.floaters = G.floaters.filter(f => f.life > 0);
}

// --------------------------------------------------------------- render ---

function render() {
  G.buttons = [];
  ctx.save();
  if (G.shake > 0) {
    ctx.translate((G.rng() - 0.5) * G.shake, (G.rng() - 0.5) * G.shake);
  }
  drawBackdrop(ctx, G.mission, G.time);
  drawBoard(ctx, G);
  drawUnits(ctx, G);
  drawFx(ctx, G);
  ctx.restore();

  if (G.screen === 'title') {
    drawTitle(ctx, G);
    return;
  }
  drawTopBar(ctx, G);
  drawPanel(ctx, G);
  drawBottomBar(ctx, G);
  if (G.screen === 'brief') drawBrief(ctx, G);
  else if (G.screen === 'upgrade') drawUpgrade(ctx, G);
  else if (G.screen === 'victory' || G.screen === 'defeat') drawEndScreen(ctx, G);
}

// --------------------------------------------------------- shot staging ---
// Deterministic poster scenes for screenshots (?shot=cover|ability|upgrade|boss).
// Each stages a rich mid-game state instantly: ranges, intents, HP/AP,
// objective and turn order all visible, no title in the way.

function place(cls, x, y, hp) {
  const u = G.units.find(u2 => u2.cls === cls && u2.alive);
  if (!u) return null;
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

function stageShot(name) {
  if (name === 'cover') {
    setupMission(5);
    G.mods = { hp: 6, dmg: 2, move: 0, armor: 1, swift: 0, range: 1, ap: 0 };
    for (const h of heroes()) {
      h.maxHp += 6; h.hp = h.maxHp - 4;
      h.dmg = [h.dmg[0] + 2, h.dmg[1] + 2];
      h.armor += 1;
      if (h.range > 1) h.range += 1;
    }
    place('vanguard', 4, 3, 26);   // standing on the lit beacon
    place('ranger', 2, 5, 22);
    place('pyro', 3, 6, 19);
    place('medic', 1, 4, 24);
    place('sniper', 9, 0, 14);
    place('lancer', 6, 4, 15);
    place('stinger', 6, 1, 9);
    place('grunt', 8, 6, 11);
    G.units.filter(u => u.cls === 'hexer').forEach((u, i) => {
      if (i === 0) { u.x = 7; u.y = 2; u.hp = 15; }
      else { u.x = 8; u.y = 5; u.hp = 12; }
      u.px = u.x; u.py = u.y;
    });
    G.round = 3;
    G.stats.rounds = 2;
    G.stats.missionsWon = 5;
    G.screen = 'battle';
    const kael = G.units.find(u => u.cls === 'vanguard');
    selectUnit(kael.id);
    G.hover = { x: 4, y: 4 };
    G.pathPreview = pathTo(G.reach, 4, 4);
    G.message = 'Every enemy move is telegraphed. Turn the terrain against them.';
    const struck = G.units.find(u => u.cls === 'lancer');
    if (struck) {
      const c = tileCenter(struck.x, struck.y);
      const k = tileCenter(kael.x, kael.y);
      struck.flash = 1.4;
      floater(c.px + 56, c.py - 66, '-11', '#ffe9a8', 46);
      floater(c.px + 56, c.py - 106, 'CRITICAL!', '#ffd166', 28);
      burst(c.px, c.py - 14, '#ffb347', 22, 175);
      G.projectiles.push({ x0: k.px, y0: k.py - 16, x1: c.px, y1: c.py - 16, t: 0.18, dur: 9, arc: 14, color: '#7fe7ff', onHit: null });
    }
    refreshIntents();
    updatePreview();
  } else if (name === 'ability') {
    setupMission(2);
    place('vanguard', 3, 3, 27);
    place('ranger', 2, 4, 20);
    place('pyro', 5, 4, 22);
    place('medic', 3, 5, 19);
    place('brute', 8, 3, 29);
    place('sniper', 9, 4, 14);
    place('stinger', 7, 4, 13);
    G.units.filter(u => u.cls === 'grunt').forEach((u, i) => {
      if (i === 0) { u.x = 7; u.y = 1; u.hp = 16; }
      else { u.x = 7; u.y = 6; u.hp = 12; }
      u.px = u.x; u.py = u.y;
    });
    G.round = 4;
    G.screen = 'battle';
    const ignis = G.units.find(u => u.cls === 'pyro');
    selectUnit(ignis.id);
    setModeSilent('ability');
    G.hover = { x: 8, y: 3 };
    refreshIntents();
    updatePreview();
    G.message = 'Ignis lobs an Ember Grenade — 3x3 blast, always hits, sets them burning.';
  } else if (name === 'upgrade') {
    setupMission(1);
    place('vanguard', 4, 3, 19);
    place('ranger', 3, 5, 14);
    place('pyro', 4, 6, 22);
    place('medic', 2, 4, 22);
    G.mods = { hp: 6, dmg: 0, move: 0, armor: 0, swift: 0 };
    G.stats.missionsWon = 1;
    G.upgradeOffers = [UPGRADES[6], UPGRADES[7], UPGRADES[1]];
    G.screen = 'upgrade';
    refreshIntents();
  } else if (name === 'boss') {
    setupMission(7);
    G.mods = { hp: 6, dmg: 2, move: 1, armor: 1, swift: 0, range: 1, ap: 1 };
    // re-apply upgraded stats to heroes for honest numbers
    for (const h of heroes()) {
      h.maxHp += 6; h.hp = h.maxHp - 5;
      h.dmg = [h.dmg[0] + 2, h.dmg[1] + 2];
      h.move += 1; h.armor += 1;
    }
    place('vanguard', 5, 3);
    place('ranger', 4, 3);
    place('pyro', 4, 6);
    place('medic', 2, 5);
    place('warden', 8, 3, 48);
    place('sniper', 9, 6, 14);
    place('stinger', 6, 5, 13);
    G.units.filter(u => u.cls === 'grunt').forEach((u, i) => {
      if (i === 0) { u.x = 7; u.y = 1; u.hp = 16; }
      else { u.x = 9; u.y = 1; u.hp = 10; }
      u.px = u.x; u.py = u.y;
    });
    G.round = 4;
    G.stats.missionsWon = 7;
    G.screen = 'battle';
    const sable = G.units.find(u => u.cls === 'ranger');
    selectUnit(sable.id);
    G.hover = { x: 6, y: 3 };
    G.pathPreview = G.reach ? pathTo(G.reach, 6, 3) : null;
    G.message = 'THE WARDEN (48 HP) — spread out for its 3x3 slam. Sable selected: move + range shown.';
    refreshIntents();
    updatePreview();
  }
}

function setModeSilent(mode) {
  G.mode = mode;
  refreshSelection();
}

// ----------------------------------------------------------------- boot ---

setupMission(0);
// pose the squad for the title backdrop
place('vanguard', 3, 3);
place('ranger', 2, 5);
place('pyro', 4, 5);
place('medic', 2, 3);
refreshIntents();
if (shot) stageShot(shot);
requestAnimationFrame(frame);

// hooks for automated testing
window.__ashfall = {
  G, startCampaign, endPlayerTurn, setupMission, selectUnit, setMode,
  handleTileClick, busy, heroes, enemies,
};
