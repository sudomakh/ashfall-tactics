// ASHFALL COMMAND — HUD and screens: top bar with turn order and campaign
// progress, the right command panel (objective, unit card, actions, shot
// preview, legend), title / briefing / upgrade / victory / defeat screens.
// Buttons are registered into G.buttons each frame for main.js to hit-test.

import { W, H, COLORS, PANEL_X, PANEL_W, panel, text, shadowText, wrap, roundRect, clamp } from './config.js';
import { drawIcon } from './render-units.js';
import { isMuted } from './audio.js';

export function addButton(G, id, x, y, w, h, label, opts = {}) {
  G.buttons.push({ id, x, y, w, h, label, ...opts });
  const hover = G.mouse && G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  const disabled = !!opts.disabled;
  const active = !!opts.active;
  const ctx = G.ctx;
  ctx.save();
  if (hover && !disabled) { ctx.shadowColor = 'rgba(255,179,71,0.55)'; ctx.shadowBlur = 14; }
  roundRect(ctx, x, y, w, h, 9);
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (disabled) { grad.addColorStop(0, '#3a2f26'); grad.addColorStop(1, '#2c231c'); }
  else if (active) { grad.addColorStop(0, '#ffb347'); grad.addColorStop(1, '#e07a1f'); }
  else if (opts.primary) { grad.addColorStop(0, '#ff8a3d'); grad.addColorStop(1, '#d95d14'); }
  else { grad.addColorStop(0, '#4a3423'); grad.addColorStop(1, '#352416'); }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, 9);
  ctx.strokeStyle = active || hover && !disabled ? '#ffe1b0' : '#8a5a30';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, (opts.size || 16) + 2,
    disabled ? '#8a7a66' : active ? '#2a1608' : '#fff3e0', 'center', 700, true);
  if (opts.sub) text(ctx, opts.sub, x + w / 2, y + h - 11, 11, disabled ? '#77685a' : 'rgba(255,243,224,0.85)', 'center', 700);
}

export function drawTopBar(ctx, G) {
  ctx.fillStyle = 'rgba(18,11,8,0.92)';
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = COLORS.ember;
  ctx.fillRect(0, 64, W, 3);
  shadowText(ctx, 'ASHFALL', 18, 22, 25, '#ffb347', 'left', true);
  shadowText(ctx, 'COMMAND', 18, 47, 19, '#f3e2c2', 'left', true);

  // turn order chips: heroes first, then enemies, spent units dimmed
  const order = [...G.units].filter(u => u.alive)
    .sort((a, b) => (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
  text(ctx, G.phase === 'player' ? 'YOUR TURN' : 'ENEMY TURN', 196, 15, 15,
    G.phase === 'player' ? '#7fe7ff' : '#ff8a8e', 'left', 900);
  let cx = 196;
  for (const u of order.slice(0, 11)) {
    const spent = u.side === 'player' && G.phase === 'player' && u.ap <= 0;
    ctx.globalAlpha = spent ? 0.45 : 1;
    ctx.fillStyle = u.dark;
    ctx.beginPath(); ctx.arc(cx + 16, 42, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = u.id === G.selectedId ? COLORS.gold : u.side === 'player' ? COLORS.ally : COLORS.enemy;
    ctx.lineWidth = u.id === G.selectedId ? 3.4 : 2;
    ctx.stroke();
    drawIcon(ctx, u.icon, cx + 16, 42, 8, u.trim);
    // mini hp arc
    ctx.strokeStyle = u.hp / u.maxHp > 0.35 ? '#5ee08a' : '#ff5252';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx + 16, 42, 17.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(u.hp / u.maxHp, 0, 1));
    ctx.stroke();
    ctx.globalAlpha = 1;
    cx += 40;
  }

  // mission + campaign progress, right side
  const m = G.mission;
  text(ctx, `MISSION ${m.id}/8 — ${m.name.toUpperCase()}`, W - 18, 17, 17, '#f3e2c2', 'right', 700, true);
  text(ctx, `Round ${G.round}   ·   ${G.phase === 'player' ? 'Squad phase' : 'Enemy phase'}   ·   ${isMuted() ? 'Sound OFF (M)' : 'Sound on (M)'}`,
    W - 18, 39, 13.5, COLORS.dim, 'right', 700);
  for (let i = 0; i < 8; i++) {
    const px = W - 18 - (7 - i) * 26;
    ctx.beginPath(); ctx.arc(px - 8, 55, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < G.missionIdx ? '#5ee08a' : i === G.missionIdx ? COLORS.gold : '#4a3a2c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, String(i + 1), px - 8, 55.5, 10, '#1c120a', 'center', 900);
  }
}

export function drawPanel(ctx, G) {
  const x = PANEL_X, w = PANEL_W;
  const m = G.mission;
  // objective
  panel(ctx, x, 76, w, 82);
  text(ctx, 'OBJECTIVE', x + 14, 93, 14, COLORS.emberHot, 'left', 700, true);
  text(ctx, m.place, x + w - 14, 93, 13, COLORS.dim, 'right', 700);
  const lines = wrap(ctx, m.objective, w - 28, 16.5, 800);
  lines.slice(0, 2).forEach((line, i) => text(ctx, line, x + 14, 116 + i * 21, 17, '#fff3e0', 'left', 700));

  drawUnitCard(ctx, G, x, 166, w);
  drawActions(ctx, G, x, 316, w);
  drawPreviewOrIntent(ctx, G, x, 412, w);
  drawLegend(ctx, G, x, 560, w);

  // end turn, big and unmissable, under the panel
  addButton(G, 'endTurn', x, 662, w, 46,
    G.phase === 'player' ? 'END TURN  (Space)' : 'ENEMY PHASE…',
    { primary: true, size: 20, disabled: G.phase !== 'player' || G.screen !== 'battle' });
}

function drawUnitCard(ctx, G, x, y, w) {
  panel(ctx, x, y, w, 142);
  const sel = G.units.find(u => u.id === G.selectedId);
  const u = sel && sel.alive ? sel : G.hoverUnit;
  if (!u) {
    text(ctx, 'Select a hero (click or Tab).', x + 16, y + 34, 16, COLORS.parchment, 'left', 700);
    text(ctx, 'Blue tiles = move · Red wash = attack range.', x + 16, y + 60, 14.5, COLORS.dim, 'left', 600);
    text(ctx, 'Hover any tile or enemy for intel.', x + 16, y + 84, 14.5, COLORS.dim, 'left', 600);
    return;
  }
  // portrait disc
  ctx.fillStyle = u.dark;
  ctx.beginPath(); ctx.arc(x + 46, y + 48, 32, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.color; ctx.lineWidth = 3.4; ctx.stroke();
  drawIcon(ctx, u.icon, x + 46, y + 48, 17, u.trim);
  const name = u.side === 'player' ? `${u.name} — ${u.title}` : u.title;
  text(ctx, name, x + 92, y + 26, 22, '#fff3e0', 'left', 700, true);
  text(ctx, u.weapon + (u.armor ? ` · Armor ${u.armor}` : ''), x + 92, y + 49, 14, COLORS.dim, 'left', 700);
  // hp bar
  const bw = w - 92 - 16;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x + 92, y + 60, bw, 17, 5); ctx.fill();
  const frac = clamp(u.hp / u.maxHp, 0, 1);
  ctx.fillStyle = frac > 0.5 ? '#5ee08a' : frac > 0.25 ? '#ffb347' : '#ff5252';
  if (frac > 0) { roundRect(ctx, x + 92, y + 60, bw * frac, 17, 5); ctx.fill(); }
  text(ctx, `HP ${Math.max(0, u.hp)} / ${u.maxHp}`, x + 92 + bw / 2, y + 69, 13.5, '#fff', 'center', 900);
  // stat chips
  const chips = [
    [`DMG ${u.dmg[0]}–${u.dmg[1]}`, '#ffb347'],
    [`RNG ${u.range}`, '#ff8a8e'],
    [`MOVE ${u.move}`, '#7fe7ff'],
  ];
  if (u.side === 'player') chips.push([`AP ${u.ap}/2`, COLORS.gold]);
  if (u.burn > 0) chips.push(['BURNING', '#ff7a2f']);
  if (u.stunned > 0) chips.push(['STUNNED', '#ffd166']);
  let chipX = x + 16;
  for (const [label, color] of chips) {
    ctx.font = '700 14px "Barlow","Segoe UI",sans-serif';
    const cw = ctx.measureText(label).width + 18;
    roundRect(ctx, chipX, y + 88, cw, 23, 7);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, label, chipX + cw / 2, y + 100, 14, color, 'center', 700);
    chipX += cw + 8;
  }
  const blurb = u.ability ? `${u.ability.name}: ${u.ability.desc}` : u.blurb;
  wrap(ctx, blurb, w - 32, 13.5, 600).slice(0, 1)
    .forEach(line => text(ctx, line, x + 16, y + 128, 13.5, COLORS.dim, 'left', 600));
}

function drawActions(ctx, G, x, y, w) {
  const sel = G.units.find(u => u.id === G.selectedId);
  const canAct = G.phase === 'player' && sel && sel.alive && sel.ap > 0;
  const bw = (w - 16) / 3;
  addButton(G, 'modeMove', x, y, bw, 52, 'MOVE', {
    size: 17, active: G.mode === 'move', disabled: !canAct, sub: 'click blue tile',
  });
  addButton(G, 'modeAttack', x + bw + 8, y, bw, 52, 'ATTACK', {
    size: 17, active: G.mode === 'attack', disabled: !canAct, sub: sel ? sel.weapon : '',
  });
  const ab = sel && sel.ability;
  const cd = ab && sel.cooldown > 0;
  addButton(G, 'modeAbility', x + (bw + 8) * 2, y, bw, 52,
    ab ? ab.name.toUpperCase() : 'ABILITY', {
      size: ab && ab.name.length > 12 ? 13.5 : 15.5,
      active: G.mode === 'ability',
      disabled: !canAct || !ab || cd,
      sub: !ab ? '' : cd ? `ready in ${sel.cooldown} turn${sel.cooldown > 1 ? 's' : ''}` : `key ${ab.key} · 1 AP`,
    });
  text(ctx, 'Tab: next hero · 1-4: ability · Esc: cancel · M: mute',
    x + w / 2, y + 70, 13, COLORS.dim, 'center', 600);
}

function drawPreviewOrIntent(ctx, G, x, y, w) {
  panel(ctx, x, y, w, 140, '#2e1d12', '#a86a34');
  const p = G.preview;
  if (p) {
    text(ctx, p.title, x + 14, y + 20, 16, COLORS.emberHot, 'left', 700, true);
    if (p.hit !== null && p.hit !== undefined) {
      shadowText(ctx, `${p.hit}%`, x + 16, y + 66, 52, p.hit >= 70 ? '#5ee08a' : p.hit >= 45 ? '#ffd166' : '#ff8a8e', 'left', true);
      text(ctx, 'HIT CHANCE', x + 20, y + 100, 12, COLORS.dim, 'left', 900);
      text(ctx, `Damage ${p.dmg}`, x + 150, y + 48, 20, '#fff3e0', 'left', 900);
      if (p.lethal) text(ctx, 'LETHAL!', x + 150, y + 72, 17, '#ff5252', 'left', 900);
    }
    const notes = p.notes || [];
    notes.slice(0, 3).forEach((note, i) =>
      text(ctx, '• ' + note, x + 150, y + (p.lethal ? 92 : 70) + i * 17, 14, COLORS.parchment, 'left', 700));
    if (p.footer) text(ctx, p.footer, x + 14, y + 124, 13.5, COLORS.dim, 'left', 700);
    return;
  }
  // default: enemy intent list — the telegraphs, spelled out
  text(ctx, 'ENEMY INTENT', x + 14, y + 20, 16, '#ff8a8e', 'left', 700, true);
  const enemies = G.units.filter(u => u.alive && u.side === 'enemy');
  if (!enemies.length) {
    text(ctx, 'No enemies remain.', x + 14, y + 52, 15, COLORS.parchment, 'left', 700);
    return;
  }
  enemies.slice(0, 5).forEach((u, i) => {
    const rowY = y + 44 + i * 17.5;
    drawIcon(ctx, u.icon, x + 24, rowY, 7.5, u.color);
    const intent = u.intent;
    let label = '—';
    if (intent) {
      if (intent.kind === 'attack') {
        const t = G.units.find(t2 => t2.id === intent.targetId);
        label = `will ATTACK ${t ? t.name : '?'}`;
      } else if (intent.kind === 'slam') label = 'will SLAM a 3x3 area!';
      else if (intent.kind === 'move') label = 'will advance';
      else if (intent.kind === 'stunned') label = 'STUNNED — skips turn';
      else label = 'holds position';
    }
    text(ctx, `${u.title} (${u.hp} HP)`, x + 42, rowY, 14, '#fff3e0', 'left', 800);
    text(ctx, label, x + 190, rowY, 14,
      intent && (intent.kind === 'attack' || intent.kind === 'slam') ? '#ff8a8e' : COLORS.dim, 'left', 700);
  });
  if (G.hoverInfo) text(ctx, G.hoverInfo, x + 14, y + 130, 12.5, '#7fe7ff', 'left', 700);
}

function drawLegend(ctx, G, x, y, w) {
  panel(ctx, x, y, w, 92);
  text(ctx, 'TERRAIN LEGEND', x + 14, y + 17, 13.5, COLORS.emberHot, 'left', 700, true);
  const items = [
    ['#9a6a35', 'Crate: half cover −20%'],
    ['#7d7468', 'Wall: full cover −40%'],
    ['#a97c4c', 'High ground: +10%, +2 dmg'],
    ['#256354', 'Smoke: −25%, slow'],
    ['#ff7a2f', 'Lava vent: 3 dmg/turn'],
    ['#5d554c', 'Ruin: blocks movement'],
  ];
  items.forEach(([color, label], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const ix = x + 14 + col * (w / 2), iy = y + 40 + row * 20;
    ctx.fillStyle = color;
    roundRect(ctx, ix, iy - 8, 17, 17, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, label, ix + 24, iy + 1, 13.5, COLORS.parchment, 'left', 700);
  });
}

export function drawBottomBar(ctx, G) {
  panel(ctx, 18, 662, 720, 46, 'rgba(28,18,12,0.95)');
  const msg = G.message || '';
  text(ctx, msg, 34, 679, 16.5, '#fff3e0', 'left', 700);
  text(ctx, 'Click: select / move / attack · Hover: preview · Space: end turn',
    34, 698, 12.5, COLORS.dim, 'left', 600);
}

// ---- full screens ---------------------------------------------------------

function dimScreen(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(12,7,5,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

export function drawTitle(ctx, G) {
  dimScreen(ctx, 0.45);
  // burning horizon glow
  const g = ctx.createRadialGradient(W / 2, 470, 60, W / 2, 470, 620);
  g.addColorStop(0, 'rgba(255,122,47,0.5)');
  g.addColorStop(1, 'rgba(255,122,47,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  shadowText(ctx, 'ASHFALL', W / 2, 128, 92, '#ffb347', 'center', true);
  shadowText(ctx, 'COMMAND', W / 2, 208, 92, '#f3e2c2', 'center', true);
  text(ctx, 'A turn-based tactics campaign in eight missions', W / 2, 262, 21, '#ffe1b0', 'center', 800);
  text(ctx, '4 heroes · 7 enemy types + boss · cover, height, smoke and lava · telegraphed enemy intent',
    W / 2, 292, 16, COLORS.parchment, 'center', 700);
  addButton(G, 'startCampaign', W / 2 - 170, 330, 340, 62, 'START CAMPAIGN', { primary: true, size: 24 });
  addButton(G, 'howTo', W / 2 - 170, 406, 340, 50, 'HOW TO PLAY', { size: 18 });
  text(ctx, 'Mouse + keyboard · sound on (M to mute) · no downloads, plays offline',
    W / 2, 492, 14, COLORS.dim, 'center', 600);
  if (G.showHowTo) drawHowTo(ctx, G);
}

function drawHowTo(ctx, G) {
  dimScreen(ctx, 0.55);
  const x = W / 2 - 380, y = 92, w = 760, h = 536;
  panel(ctx, x, y, w, h, '#2a1c12', '#a86a34', 14);
  shadowText(ctx, 'HOW TO PLAY', W / 2, y + 42, 34, '#ffb347', 'center', true);
  const lines = [
    ['Your squad', 'Kael (Vanguard), Sable (Ranger), Ignis (Pyro), Wren (Medic). Each hero has 2 AP per turn: move, attack, or use a signature ability — in any order.'],
    ['Moving', 'Click a hero, then a blue tile. The white dotted line previews the path. Smoke forest costs 2 movement.'],
    ['Attacking', 'Click ATTACK (or an enemy in the red wash). The panel shows hit chance and damage BEFORE you commit — cover, height and range all count.'],
    ['Cover', 'Crates −20% to be hit, ruined walls −40%, smoke −25%. Melee ignores cover. High ground gives +10% hit and +2 damage.'],
    ['Abilities (keys 1-4)', 'Shield Bash stuns · Piercing Shot ignores cover/armor · Ember Grenade blasts a 3x3 and burns · Field Heal restores 12 HP.'],
    ['Enemy intent', 'Icons and red dashed lines show who each enemy will attack. Move that hero, stun the attacker, or kill it first.'],
    ['Campaign', 'Win a mission, pick 1 of 3 upgrades, push on. Five missions end at THE WARDEN — spread out for its 3x3 slam!'],
  ];
  let ly = y + 84;
  for (const [head, body] of lines) {
    text(ctx, head, x + 34, ly, 16.5, COLORS.emberHot, 'left', 900);
    const wrapped = wrap(ctx, body, w - 250, 15, 600);
    wrapped.forEach((line, i) => text(ctx, line, x + 232, ly + i * 20, 15, COLORS.parchment, 'left', 600));
    ly += Math.max(34, wrapped.length * 20 + 14);
  }
  addButton(G, 'closeHowTo', W / 2 - 110, y + h - 66, 220, 48, 'CLOSE', { primary: true, size: 18 });
}

export function drawBrief(ctx, G) {
  dimScreen(ctx, 0.58);
  const m = G.mission;
  const x = W / 2 - 360, y = 150, w = 720, h = 400;
  panel(ctx, x, y, w, h, '#2a1c12', '#a86a34', 14);
  text(ctx, `MISSION ${m.id} OF 8 · ${m.place.toUpperCase()}`, W / 2, y + 44, 15, COLORS.emberHot, 'center', 900);
  shadowText(ctx, m.name.toUpperCase(), W / 2, y + 92, 42, '#f3e2c2', 'center', true);
  wrap(ctx, m.brief, w - 110, 17.5, 600).forEach((line, i) =>
    text(ctx, line, W / 2, y + 148 + i * 25, 17.5, COLORS.parchment, 'center', 600));
  panel(ctx, x + 70, y + 238, w - 140, 58, 'rgba(0,0,0,0.35)', '#6b4a2f');
  wrap(ctx, 'Objective: ' + m.objective, w - 190, 16.5, 800).slice(0, 2).forEach((line, i) =>
    text(ctx, line, W / 2, y + 258 + i * 22, 16.5, '#ffd166', 'center', 800));
  addButton(G, 'beginMission', W / 2 - 150, y + h - 76, 300, 56, 'BEGIN MISSION', { primary: true, size: 21 });
}

export function drawUpgrade(ctx, G) {
  dimScreen(ctx, 0.66);
  shadowText(ctx, 'MISSION COMPLETE!', W / 2, 104, 52, '#5ee08a', 'center', true);
  text(ctx, `Choose ONE upgrade before Mission ${G.missionIdx + 2} — it applies to the whole squad, permanently.`,
    W / 2, 150, 18, '#ffe1b0', 'center', 800);
  const offers = G.upgradeOffers || [];
  const cw = 330, ch = 330, gap = 28;
  const totalW = offers.length * cw + (offers.length - 1) * gap;
  offers.forEach((up, i) => {
    const x = W / 2 - totalW / 2 + i * (cw + gap), y = 196;
    const hover = G.mouse && G.mouse.x >= x && G.mouse.x <= x + cw && G.mouse.y >= y && G.mouse.y <= y + ch;
    ctx.save();
    if (hover) { ctx.shadowColor = 'rgba(255,209,102,0.6)'; ctx.shadowBlur = 26; }
    panel(ctx, x, y, cw, ch, hover ? '#3a2716' : '#2a1c12', hover ? '#ffd166' : '#a86a34', 16);
    ctx.restore();
    ctx.fillStyle = '#1c120a';
    ctx.beginPath(); ctx.arc(x + cw / 2, y + 92, 52, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 3.4; ctx.stroke();
    drawIcon(ctx, up.icon, x + cw / 2, y + 92, 30, COLORS.gold);
    wrap(ctx, up.name.toUpperCase(), cw - 36, 23, 900).forEach((line, li) =>
      shadowText(ctx, line, x + cw / 2, y + 178 + li * 28, 23, '#fff3e0', 'center', true));
    wrap(ctx, up.desc, cw - 52, 16.5, 600).forEach((line, li) =>
      text(ctx, line, x + cw / 2, y + 238 + li * 23, 16.5, COLORS.parchment, 'center', 600));
    addButton(G, 'upgrade' + i, x + 42, y + ch - 62, cw - 84, 46, 'CHOOSE', { primary: true, size: 18 });
    G.buttons[G.buttons.length - 1].upgrade = up;
  });
  const mods = G.mods;
  const owned = [];
  if (mods.hp) owned.push(`+${mods.hp} HP`);
  if (mods.dmg) owned.push(`+${mods.dmg} DMG`);
  if (mods.move) owned.push(`+${mods.move} MOVE`);
  if (mods.armor) owned.push(`+${mods.armor} ARMOR`);
  if (mods.swift) owned.push('fast cooldowns');
  if (mods.range) owned.push(`+${mods.range} RANGE`);
  if (mods.ap) owned.push(`+${mods.ap} AP`);
  text(ctx, owned.length ? 'Squad upgrades so far: ' + owned.join(' · ') : 'No upgrades yet — this is your first.',
    W / 2, 572, 16, COLORS.dim, 'center', 700);
}

export function drawEndScreen(ctx, G) {
  const won = G.screen === 'victory';
  dimScreen(ctx, won ? 0.5 : 0.68);
  if (won) {
    const g = ctx.createRadialGradient(W / 2, 330, 60, W / 2, 330, 600);
    g.addColorStop(0, 'rgba(255,209,102,0.45)');
    g.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  shadowText(ctx, won ? 'ASHFALL IS FREE!' : 'SQUAD DOWN',
    W / 2, 168, 64, won ? '#ffd166' : '#ff8a8e', 'center', true);
  const lines = won
    ? ['The Warden crumbles into cinders. Five missions, one squad,',
       'and the ash finally begins to cool. Campaign complete!']
    : [`The squad falls in ${G.mission.name}.`,
       'Use cover, watch the intent lines, and try the mission again.'];
  lines.forEach((line, i) => text(ctx, line, W / 2, 232 + i * 28, 19, '#ffe1b0', 'center', 700));
  const stats = [
    ['Missions cleared', `${G.stats.missionsWon} / 5`],
    ['Enemies defeated', String(G.stats.kills)],
    ['Rounds fought', String(G.stats.rounds)],
    ['Heroes standing', `${G.units.filter(u => u.alive && u.side === 'player').length} / 4`],
  ];
  const x = W / 2 - 240, y = 310, w = 480;
  panel(ctx, x, y, w, 168, 'rgba(28,18,12,0.92)', '#a86a34', 14);
  stats.forEach(([label, value], i) => {
    text(ctx, label, x + 36, y + 36 + i * 36, 17, COLORS.parchment, 'left', 700);
    text(ctx, value, x + w - 36, y + 36 + i * 36, 19, '#ffd166', 'right', 900);
  });
  if (won) addButton(G, 'playAgain', W / 2 - 160, 516, 320, 58, 'PLAY AGAIN', { primary: true, size: 21 });
  else {
    addButton(G, 'retryMission', W / 2 - 320, 516, 300, 58, 'RETRY MISSION', { primary: true, size: 20 });
    addButton(G, 'restartCampaign', W / 2 + 20, 516, 300, 58, 'RESTART CAMPAIGN', { size: 19 });
  }
}
