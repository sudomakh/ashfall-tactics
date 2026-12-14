// ASHFALL COMMAND — battlefield rendering: rich terrain tiles with cover,
// height, smoke forest and lava, plus movement/attack range highlights,
// path preview, enemy intent lines and area-of-effect previews.

import { W, H, COLS, ROWS, TILE, OX, OY, COLORS, tileHash, tileCenter, key, dist } from './config.js';
import { terrainCode } from './maps.js';

export function drawBackdrop(ctx, mission, time) {
  // Flat ink paper. No scenery competing with the board.
  ctx.fillStyle = mission.palette.sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(232,220,195,0.045)';
  for (let i = 0; i < 26; i++) {
    const x = tileHash(i, 7) * W;
    const y = tileHash(i, 11) * H;
    ctx.fillRect(x, y, 22, 1.4);
  }
}

function drawGroundTile(ctx, mission, x, y, time) {
  const px = OX + x * TILE, py = OY + y * TILE;
  const code = terrainCode(mission, x, y);
  const pal = mission.palette;
  ctx.fillStyle = (x + y) % 2 === 0 ? pal.groundA : pal.groundB;
  ctx.fillRect(px, py, TILE, TILE);
  // ash speckles + cracks, deterministic per tile
  for (let i = 0; i < 4; i++) {
    const sx = px + 6 + tileHash(x, y, i) * (TILE - 12);
    const sy = py + 6 + tileHash(y, x, i + 40) * (TILE - 12);
    ctx.fillStyle = tileHash(x, y, i + 80) > 0.6 ? 'rgba(255,220,180,0.13)' : 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.arc(sx, sy, 1.4 + tileHash(x, y, i + 9) * 2, 0, Math.PI * 2); ctx.fill();
  }
  if (tileHash(x, y, 99) > 0.72 && code === '.') {
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    let cx = px + 12 + tileHash(x, y, 101) * 20, cy = py + 14;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 3; s++) { cx += 10 + tileHash(x, y, 103 + s) * 12; cy += 12 + tileHash(x, y, 107 + s) * 10; ctx.lineTo(cx, cy); }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(23,21,18,0.65)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(px + 1.2, py + 1.2, TILE - 2.4, TILE - 2.4);
  return { px, py, code };
}

function drawCrate(ctx, px, py) {
  // wooden supply crates = half cover
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(px + 38, py + 60, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
  const box = (bx, by, s) => {
    ctx.fillStyle = '#a67c44'; ctx.fillRect(bx, by, s, s);
    ctx.fillStyle = '#c49a58'; ctx.fillRect(bx, by, s, s * 0.32);
    ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 2.4; ctx.strokeRect(bx, by, s, s);
    ctx.beginPath();
    ctx.moveTo(bx, by); ctx.lineTo(bx + s, by + s);
    ctx.moveTo(bx + s, by); ctx.lineTo(bx, by + s);
    ctx.strokeStyle = 'rgba(94,61,28,0.75)'; ctx.lineWidth = 2; ctx.stroke();
  };
  box(px + 8, py + 26, 34);
  box(px + 36, py + 34, 28);
  box(px + 22, py + 8, 26);
}

function drawWall(ctx, px, py, full) {
  // ruined stone wall = full cover (tall, crenellated); solid ruin is bigger
  const hgt = full ? 52 : 62;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 66, 30, 7, 0, 0, Math.PI * 2); ctx.fill();
  const x0 = px + 6, y0 = py + TILE - 8 - hgt, w = TILE - 12;
  ctx.fillStyle = full ? '#8d877b' : '#6b655a';
  ctx.fillRect(x0, y0, w, hgt);
  ctx.fillStyle = full ? '#a39a8a' : '#7d7669';
  ctx.fillRect(x0, y0, w, 10);
  // stone courses
  ctx.strokeStyle = 'rgba(30,24,18,0.55)';
  ctx.lineWidth = 1.6;
  for (let r = 1; r < 4; r++) {
    ctx.beginPath(); ctx.moveTo(x0, y0 + r * (hgt / 4)); ctx.lineTo(x0 + w, y0 + r * (hgt / 4)); ctx.stroke();
  }
  for (let c = 0; c < 3; c++) {
    ctx.beginPath();
    ctx.moveTo(x0 + 14 + c * 18, y0 + (c % 2) * 12);
    ctx.lineTo(x0 + 14 + c * 18, y0 + hgt);
    ctx.stroke();
  }
  // broken crenellations
  ctx.fillStyle = full ? '#98907f' : '#756e60';
  ctx.fillRect(x0 + 2, y0 - 9, 13, 10);
  ctx.fillRect(x0 + 26, y0 - 6, 12, 7);
  ctx.fillRect(x0 + 46, y0 - 11, 13, 12);
  ctx.strokeStyle = '#33291f'; ctx.lineWidth = 2;
  ctx.strokeRect(x0, y0, w, hgt);
  // ember moss
  ctx.fillStyle = 'rgba(255,122,47,0.5)';
  ctx.beginPath(); ctx.arc(x0 + 12, y0 + hgt - 8, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x0 + w - 16, y0 + 16, 2.6, 0, Math.PI * 2); ctx.fill();
}

function drawHighGround(ctx, px, py) {
  // raised rocky plateau with a lit top face
  ctx.fillStyle = '#4a3520';
  ctx.beginPath();
  ctx.moveTo(px + 4, py + TILE - 6); ctx.lineTo(px + 12, py + 16);
  ctx.lineTo(px + TILE - 12, py + 16); ctx.lineTo(px + TILE - 4, py + TILE - 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c49a58';
  ctx.beginPath();
  ctx.moveTo(px + 12, py + 16); ctx.lineTo(px + 20, py + 7);
  ctx.lineTo(px + TILE - 20, py + 7); ctx.lineTo(px + TILE - 12, py + 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(px + 12, py + 14, TILE - 24, 5);
  // chevrons: "up here = advantage"
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const cy = py + 44 + i * 11;
    ctx.beginPath();
    ctx.moveTo(px + 26, cy); ctx.lineTo(px + 36, cy - 8); ctx.lineTo(px + 46, cy);
    ctx.stroke();
  }
}

function drawForest(ctx, px, py, x, y, time) {
  // Smoke, plainly: grey ash-cloud banks drifting over scorched ground.
  // No green canopy (that read as a bush) and no teal (that matched the
  // movement highlight).
  ctx.fillStyle = 'rgba(38,36,40,0.5)';
  ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
  // charred stumps under the cloud
  ctx.fillStyle = '#241d18';
  for (const [sx, sy] of [[18, 52], [52, 58], [36, 64]]) {
    ctx.fillRect(px + sx - 2.5, py + sy, 5, 9);
    ctx.beginPath();
    ctx.moveTo(px + sx - 2.5, py + sy); ctx.lineTo(px + sx + 1, py + sy - 6); ctx.lineTo(px + sx + 2.5, py + sy);
    ctx.closePath(); ctx.fill();
  }
  const drift = Math.sin(time * 0.8 + tileHash(x, y, 55) * 6) * 4;
  const puffs = [
    [24, 34, 17, 'rgba(154,163,173,0.85)'],
    [46, 27, 15, 'rgba(176,184,193,0.9)'],
    [36, 45, 19, 'rgba(138,147,158,0.88)'],
    [56, 44, 12, 'rgba(190,197,205,0.85)'],
    [18, 50, 11, 'rgba(120,129,140,0.85)'],
  ];
  for (const [cx, cy, r, fill] of puffs) {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(px + cx + drift, py + cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + cx + r * 0.55 + drift, py + cy + r * 0.28, r * 0.68, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + cx - r * 0.55 + drift, py + cy + r * 0.3, r * 0.62, 0, Math.PI * 2); ctx.fill();
  }
  // pale tops so the bank reads as lit vapour, not stone
  ctx.fillStyle = 'rgba(238,241,244,0.5)';
  ctx.beginPath(); ctx.ellipse(px + 40 + drift, py + 24, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(px + 28 + drift, py + 40, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
}

function drawLava(ctx, px, py, x, y, time) {
  // Flat rust pool with an ember core, same print language as the board.
  ctx.fillStyle = '#6e241c';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 40, 29, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#171512'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#c0533f';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 40, 21, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d95d26';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 40, 11, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 3; i++) {
    const bx = px + 20 + tileHash(x, y, i + 60) * 32;
    const by = py + 30 + tileHash(y, x, i + 70) * 20;
    ctx.fillStyle = 'rgba(232,220,195,0.75)';
    ctx.beginPath(); ctx.arc(bx, by, 1.8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBeacon(ctx, px, py, time) {
  // The objective must win the first glance: a tall warm-gold brazier
  // tower with a breathing flame, on every board palette.
  const pulse = 0.5 + Math.sin(time * 3.2) * 0.5;
  ctx.fillStyle = `rgba(217,164,65,${0.2 + pulse * 0.16})`;
  ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 3;
  ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
  ctx.strokeStyle = `rgba(255,209,102,${0.55 + pulse * 0.4})`; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(px + 36, py + 58, 24 + pulse * 5, 9 + pulse * 2.5, 0, 0, Math.PI * 2); ctx.stroke();
  // stone plinth + tapered pillar
  ctx.fillStyle = '#3a352b';
  ctx.beginPath();
  ctx.moveTo(px + 16, py + 64); ctx.lineTo(px + 56, py + 64);
  ctx.lineTo(px + 50, py + 52); ctx.lineTo(px + 22, py + 52);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#171512'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = '#57503f';
  ctx.beginPath();
  ctx.moveTo(px + 29, py + 52); ctx.lineTo(px + 43, py + 52);
  ctx.lineTo(px + 40, py + 26); ctx.lineTo(px + 32, py + 26);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // brazier bowl
  ctx.fillStyle = '#2b211a';
  ctx.beginPath();
  ctx.moveTo(px + 22, py + 20); ctx.lineTo(px + 50, py + 20);
  ctx.quadraticCurveTo(px + 48, py + 30, px + 36, py + 30);
  ctx.quadraticCurveTo(px + 24, py + 30, px + 22, py + 20);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2.4; ctx.stroke();
  // flame, breathing
  const fh = 17 + pulse * 6;
  ctx.fillStyle = '#d95d26';
  ctx.beginPath();
  ctx.moveTo(px + 36, py + 20 - fh);
  ctx.quadraticCurveTo(px + 47, py + 12, px + 43, py + 20);
  ctx.quadraticCurveTo(px + 36, py + 24, px + 29, py + 20);
  ctx.quadraticCurveTo(px + 25, py + 12, px + 36, py + 20 - fh);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(px + 36, py + 16 - fh * 0.55);
  ctx.quadraticCurveTo(px + 42, py + 14, px + 40, py + 20);
  ctx.quadraticCurveTo(px + 36, py + 23, px + 32, py + 20);
  ctx.quadraticCurveTo(px + 30, py + 14, px + 36, py + 16 - fh * 0.55);
  ctx.fill();
  // rising embers
  ctx.fillStyle = 'rgba(255,209,102,0.9)';
  for (let i = 0; i < 3; i++) {
    const ex = px + 30 + ((time * 14 + i * 23) % 13);
    const ey = py + 12 - ((time * 22 + i * 17) % 20);
    ctx.beginPath(); ctx.arc(ex, ey, 1.7, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawBoard(ctx, G) {
  const { mission, time } = G;
  // board frame + drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#171512';
  ctx.fillRect(OX - 10, OY - 10, COLS * TILE + 20, ROWS * TILE + 20);
  ctx.restore();
  ctx.strokeStyle = '#e8dcc3';
  ctx.lineWidth = 3;
  ctx.strokeRect(OX - 10, OY - 10, COLS * TILE + 20, ROWS * TILE + 20);
  ctx.strokeStyle = '#d95d26';
  ctx.lineWidth = 2;
  ctx.strokeRect(OX - 16, OY - 16, COLS * TILE + 32, ROWS * TILE + 32);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const { px, py, code } = drawGroundTile(ctx, mission, x, y, time);
      if (code === '^') drawHighGround(ctx, px, py);
      if (code === 'f') drawForest(ctx, px, py, x, y, time);
      if (code === '~') drawLava(ctx, px, py, x, y, time);
    }
  }
  drawHighlights(ctx, G);
  // tall terrain after highlights so units read as "behind" cover edges
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const code = terrainCode(mission, x, y);
      const px = OX + x * TILE, py = OY + y * TILE;
      if (code === 'o') drawBeacon(ctx, px, py, time);
      if (code === 'c') drawCrate(ctx, px, py);
      if (code === 'C') drawWall(ctx, px, py, true);
      if (code === '#') drawWall(ctx, px, py, false);
    }
  }
  drawIntentLines(ctx, G);
  drawAoePreview(ctx, G);
}

function drawHighlights(ctx, G) {
  const sel = G.units.find(u => u.id === G.selectedId);
  // attack-range wash (red) under move range so both read at once
  if (sel && sel.alive && G.phase === 'player' && G.showRanges) {
    const range = G.mode === 'ability' && sel.ability ? sel.ability.range : sel.range;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (dist(sel.x, sel.y, x, y) > range || (x === sel.x && y === sel.y)) continue;
      ctx.fillStyle = G.mode === 'move' ? 'rgba(166,58,46,0.16)' : COLORS.atkRed;
      ctx.fillRect(OX + x * TILE + 2, OY + y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(217,138,122,0.55)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(OX + x * TILE + 3, OY + y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  // movement range (blue) with cost dots
  if (sel && sel.alive && G.phase === 'player' && G.reach && G.mode === 'move') {
    for (const node of G.reach.values()) {
      if (node.cost === 0) continue;
      const px = OX + node.x * TILE, py = OY + node.y * TILE;
      ctx.fillStyle = COLORS.moveBlue;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#7fb5ad';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // path preview to hovered tile
  if (G.pathPreview && G.pathPreview.length && sel) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    const s = tileCenter(sel.x, sel.y);
    ctx.moveTo(s.px, s.py);
    for (const step of G.pathPreview) {
      const c = tileCenter(step.x, step.y);
      ctx.lineTo(c.px, c.py);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    const last = G.pathPreview[G.pathPreview.length - 1];
    const lc = tileCenter(last.x, last.y);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(lc.px, lc.py, 13, 0, Math.PI * 2); ctx.stroke();
  }
  // valid target crosshairs
  if (G.targetIds && G.targetIds.size) {
    for (const u of G.units) {
      if (!u.alive || !G.targetIds.has(u.id)) continue;
      const c = tileCenter(u.x, u.y);
      const pulse = 24 + Math.sin(G.time * 5) * 2.5;
      ctx.strokeStyle = u.side === 'player' ? COLORS.healGreen : '#ff5252';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.px, c.py - 4, pulse, 0, Math.PI * 2); ctx.stroke();
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        ctx.beginPath();
        ctx.moveTo(c.px + dx * (pulse + 2), c.py - 4 + dy * (pulse + 2));
        ctx.lineTo(c.px + dx * (pulse + 10), c.py - 4 + dy * (pulse + 10));
        ctx.stroke();
      }
    }
  }
  // hover outline
  if (G.hover && G.phase === 'player') {
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.strokeRect(OX + G.hover.x * TILE + 2, OY + G.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  // selected tile ring
  if (sel && sel.alive) {
    const c = tileCenter(sel.x, sel.y);
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(c.px, c.py + 24, 27, 10, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawIntentLines(ctx, G) {
  if (G.phase !== 'player') return;
  for (const u of G.units) {
    if (!u.alive || u.side !== 'enemy' || !u.intent || u.intent.kind !== 'attack') continue;
    const target = G.units.find(t => t.id === u.intent.targetId);
    if (!target || !target.alive) continue;
    const a = tileCenter(u.x, u.y), b = tileCenter(target.x, target.y);
    // Quiet by default; the line under the cursor (or aimed at the
    // selected hero) is the one that shouts.
    const hot = (G.hoverUnit && G.hoverUnit.id === u.id) || target.id === G.selectedId;
    ctx.strokeStyle = hot ? 'rgba(217,93,38,0.95)' : 'rgba(192,83,63,0.38)';
    ctx.lineWidth = hot ? 3.4 : 1.6;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(a.px, a.py - 18);
    ctx.lineTo(b.px, b.py - 18);
    ctx.stroke();
    ctx.setLineDash([]);
    // arrow head at the victim
    const ang = Math.atan2(b.py - a.py, b.px - a.px);
    ctx.fillStyle = hot ? 'rgba(217,93,38,0.95)' : 'rgba(192,83,63,0.45)';
    ctx.beginPath();
    ctx.moveTo(b.px - Math.cos(ang) * 22, b.py - 18 - Math.sin(ang) * 22);
    ctx.lineTo(b.px - Math.cos(ang + 2.6) * 34, b.py - 18 - Math.sin(ang + 2.6) * 34);
    ctx.lineTo(b.px - Math.cos(ang - 2.6) * 34, b.py - 18 - Math.sin(ang - 2.6) * 34);
    ctx.closePath(); ctx.fill();
  }
}

function drawAoePreview(ctx, G) {
  if (!G.aoePreview) return;
  const { x, y } = G.aoePreview;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const tx = x + dx, ty = y + dy;
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) continue;
    ctx.fillStyle = dx === 0 && dy === 0 ? 'rgba(255,122,47,0.55)' : 'rgba(255,122,47,0.34)';
    ctx.fillRect(OX + tx * TILE + 2, OY + ty * TILE + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(OX + tx * TILE + 2.5, OY + ty * TILE + 2.5, TILE - 5, TILE - 5);
  }
  const c = tileCenter(x, y);
  ctx.strokeStyle = '#fff3e0';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(c.px, c.py, 17 + Math.sin(G.time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
}

export { key };
