// ASHFALL COMMAND — battlefield rendering: rich terrain tiles with cover,
// height, smoke forest and lava, plus movement/attack range highlights,
// path preview, enemy intent lines and area-of-effect previews.

import { W, H, COLS, ROWS, TILE, OX, OY, COLORS, tileHash, tileCenter, key, dist } from './config.js';
import { terrainCode } from './maps.js';

export function drawBackdrop(ctx, mission, time) {
  const pal = mission.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, pal.sky);
  grad.addColorStop(0.55, '#2a1a12');
  grad.addColorStop(1, '#170f0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // drifting embers
  for (let i = 0; i < 46; i++) {
    const ex = (tileHash(i, 7) * W + time * (6 + tileHash(i, 3) * 14)) % W;
    const ey = H - ((tileHash(i, 11) * H + time * (10 + tileHash(i, 5) * 22)) % H);
    const r = 1 + tileHash(i, 13) * 2.2;
    ctx.fillStyle = `rgba(255,${140 + Math.floor(tileHash(i, 17) * 80)},60,${0.25 + tileHash(i, 19) * 0.5})`;
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
  }
  // distant ruined skyline silhouette behind the board
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 14; i++) {
    const bw = 46 + tileHash(i, 23) * 70;
    const bh = 40 + tileHash(i, 29) * 90;
    const bx = i * 96 - 20;
    ctx.fillRect(bx, OY - bh + 26, bw, bh);
    if (tileHash(i, 31) > 0.5) ctx.fillRect(bx + bw * 0.3, OY - bh + 6, 8, 24);
  }
}

function drawGroundTile(ctx, mission, x, y, time) {
  const px = OX + x * TILE, py = OY + y * TILE;
  const code = terrainCode(mission, x, y);
  const pal = mission.palette;
  ctx.fillStyle = (x + y) % 2 === 0 ? pal.groundA : pal.groundB;
  ctx.fillRect(px, py, TILE, TILE);
  // ash speckles + cracks, deterministic per tile
  for (let i = 0; i < 7; i++) {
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
  ctx.strokeStyle = 'rgba(20,12,8,0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 0.75, py + 0.75, TILE - 1.5, TILE - 1.5);
  ctx.strokeStyle = 'rgba(255,230,200,0.07)';
  ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
  return { px, py, code };
}

function drawCrate(ctx, px, py) {
  // wooden supply crates = half cover
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(px + 38, py + 60, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
  const box = (bx, by, s) => {
    ctx.fillStyle = '#9a6a35'; ctx.fillRect(bx, by, s, s);
    ctx.fillStyle = '#b57f42'; ctx.fillRect(bx, by, s, s * 0.32);
    ctx.strokeStyle = '#5e3d1c'; ctx.lineWidth = 2.4; ctx.strokeRect(bx, by, s, s);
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
  ctx.fillStyle = full ? '#7d7468' : '#5d554c';
  ctx.fillRect(x0, y0, w, hgt);
  ctx.fillStyle = full ? '#9a9082' : '#776d61';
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
  ctx.fillStyle = full ? '#8d8375' : '#6b6156';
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
  ctx.fillStyle = '#4a3423';
  ctx.beginPath();
  ctx.moveTo(px + 4, py + TILE - 6); ctx.lineTo(px + 12, py + 16);
  ctx.lineTo(px + TILE - 12, py + 16); ctx.lineTo(px + TILE - 4, py + TILE - 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a97c4c';
  ctx.beginPath();
  ctx.moveTo(px + 12, py + 16); ctx.lineTo(px + 20, py + 7);
  ctx.lineTo(px + TILE - 20, py + 7); ctx.lineTo(px + TILE - 12, py + 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c0935c';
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
  // smoke forest: dark teal canopies with drifting smoke puffs
  ctx.fillStyle = 'rgba(16,40,38,0.55)';
  ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
  const trees = [[22, 30, 19], [48, 24, 16], [36, 50, 20], [56, 52, 14]];
  for (const [tx, ty, r] of trees) {
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(px + tx - 2.5, py + ty + r * 0.4, 5, 14);
    const g = ctx.createRadialGradient(px + tx - 5, py + ty - 6, 3, px + tx, py + ty, r);
    g.addColorStop(0, '#3f8f7a');
    g.addColorStop(0.65, '#256354');
    g.addColorStop(1, '#173f36');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px + tx, py + ty, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,255,230,0.35)';
    ctx.beginPath(); ctx.arc(px + tx - 6, py + ty - 7, r * 0.32, 0, Math.PI * 2); ctx.fill();
  }
  const drift = Math.sin(time * 0.9 + tileHash(x, y, 55) * 6) * 4;
  ctx.fillStyle = 'rgba(220,225,235,0.20)';
  ctx.beginPath(); ctx.ellipse(px + 36 + drift, py + 20, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(px + 30 - drift, py + 58, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
}

function drawLava(ctx, px, py, x, y, time) {
  const g = ctx.createRadialGradient(px + 36, py + 38, 4, px + 36, py + 38, 36);
  g.addColorStop(0, '#ffd166');
  g.addColorStop(0.45, '#ff7a2f');
  g.addColorStop(1, '#a81f10');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(px + 36, py + 40, 30, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#571207'; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const bx = px + 16 + tileHash(x, y, i + 60) * 40;
    const by = py + 26 + tileHash(y, x, i + 70) * 28;
    const pulse = 2.4 + Math.sin(time * 3 + i * 1.7 + tileHash(x, y, i) * 6) * 1.3;
    ctx.fillStyle = 'rgba(255,240,190,0.85)';
    ctx.beginPath(); ctx.arc(bx, by, Math.max(1, pulse), 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,122,47,0.20)';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 40, 35, 29, 0, 0, Math.PI * 2); ctx.fill();
}

function drawBeacon(ctx, px, py, time) {
  const pulse = 0.5 + Math.sin(time * 3.2) * 0.5;
  ctx.fillStyle = `rgba(179,136,255,${0.16 + pulse * 0.14})`;
  ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
  ctx.strokeStyle = '#b388ff'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(px + 36, py + 54, 22 + pulse * 4, 9 + pulse * 2, 0, 0, Math.PI * 2); ctx.stroke();
  const g = ctx.createLinearGradient(0, py + 4, 0, py + 56);
  g.addColorStop(0, 'rgba(220,195,255,0)');
  g.addColorStop(1, 'rgba(179,136,255,0.75)');
  ctx.fillStyle = g;
  ctx.fillRect(px + 31, py + 4, 10, 52);
  ctx.fillStyle = '#e9dcff';
  ctx.beginPath(); ctx.arc(px + 36, py + 14 + Math.sin(time * 2.4) * 3, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7c4dff';
  ctx.beginPath(); ctx.arc(px + 36, py + 14 + Math.sin(time * 2.4) * 3, 3.2, 0, Math.PI * 2); ctx.fill();
}

export function drawBoard(ctx, G) {
  const { mission, time } = G;
  // board frame + drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#241610';
  ctx.fillRect(OX - 7, OY - 7, COLS * TILE + 14, ROWS * TILE + 14);
  ctx.restore();
  ctx.strokeStyle = '#8a5a30';
  ctx.lineWidth = 3;
  ctx.strokeRect(OX - 7, OY - 7, COLS * TILE + 14, ROWS * TILE + 14);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const { px, py, code } = drawGroundTile(ctx, mission, x, y, time);
      if (code === '^') drawHighGround(ctx, px, py);
      if (code === 'f') drawForest(ctx, px, py, x, y, time);
      if (code === '~') drawLava(ctx, px, py, x, y, time);
      if (code === 'o') drawBeacon(ctx, px, py, time);
    }
  }
  drawHighlights(ctx, G);
  // tall terrain after highlights so units read as "behind" cover edges
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const code = terrainCode(mission, x, y);
      const px = OX + x * TILE, py = OY + y * TILE;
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
      ctx.fillStyle = G.mode === 'move' ? 'rgba(229,72,77,0.13)' : COLORS.atkRed;
      ctx.fillRect(OX + x * TILE + 2, OY + y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  // movement range (blue) with cost dots
  if (sel && sel.alive && G.phase === 'player' && G.reach && G.mode === 'move') {
    for (const node of G.reach.values()) {
      if (node.cost === 0) continue;
      const px = OX + node.x * TILE, py = OY + node.y * TILE;
      ctx.fillStyle = COLORS.moveBlue;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(127,231,255,0.65)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
      ctx.fillStyle = 'rgba(230,250,255,0.9)';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3.4, 0, Math.PI * 2); ctx.fill();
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
    ctx.strokeStyle = 'rgba(255,82,82,0.38)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    ctx.moveTo(a.px, a.py - 18);
    ctx.lineTo(b.px, b.py - 18);
    ctx.stroke();
    ctx.setLineDash([]);
    // arrow head at the victim
    const ang = Math.atan2(b.py - a.py, b.px - a.px);
    ctx.fillStyle = 'rgba(255,82,82,0.75)';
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
