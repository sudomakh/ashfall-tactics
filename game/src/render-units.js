// ASHFALL COMMAND — unit rendering. Big readable chibi soldiers (~58px in a
// 72px tile) with distinct silhouettes per class, HP bars, AP pips, name
// plates, status icons and enemy intent telegraphs. Plus projectiles,
// particles and floating combat text.

import { TILE, OX, OY, COLORS, font, clamp } from './config.js';

function unitPixel(u) {
  return { px: OX + u.px * TILE + TILE / 2, py: OY + u.py * TILE + TILE / 2 };
}

export function drawUnits(ctx, G) {
  const sorted = [...G.units].filter(u => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, G, u);
  // corpses fade as ash piles
  for (const u of G.units) {
    if (u.alive || !u.deathT) continue;
    const { px, py } = unitPixel(u);
    const a = clamp(1 - u.deathT / 1.4, 0, 1);
    ctx.fillStyle = `rgba(40,32,28,${0.55 * a})`;
    ctx.beginPath(); ctx.ellipse(px, py + 24, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,150,80,${0.7 * a})`;
    ctx.beginPath(); ctx.arc(px - 8, py + 22, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + 9, py + 25, 2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawUnit(ctx, G, u) {
  const { px, py } = unitPixel(u);
  const bob = Math.sin(G.time * 3 + u.id * 1.7) * 1.6;
  const lunge = u.lungeT > 0 ? Math.sin((1 - u.lungeT / 0.28) * Math.PI) * 14 : 0;
  const cx = px + u.lungeDx * lunge;
  const cy = py + bob + u.lungeDy * lunge;
  const scale = u.boss ? 1.58 : u.cls === 'brute' ? 1.4 : 1.24;
  const spent = u.side === 'player' && G.phase === 'player' && u.ap <= 0;

  // flat ground shadow + one side-coloured ring
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(px, py + 30, 31 * scale, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = u.side === 'player' ? 'rgba(46,111,106,0.5)' : 'rgba(166,58,46,0.5)';
  ctx.beginPath(); ctx.ellipse(px, py + 29, 30 * scale, 9.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#7fb5ad' : '#d98a7a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(px, py + 29, 30 * scale, 9.5, 0, 0, Math.PI * 2); ctx.stroke();

  // Cheap silhouette language: hunters lean small, snipers/hexers stand
  // tall and narrow, lancers stretch, heavies stay broad.
  const stretch = { stinger: [0.92, 1.02], sniper: [0.9, 1.14], hexer: [0.94, 1.12], lancer: [0.96, 1.1] }[u.cls] || [1, 1];
  ctx.save();
  ctx.translate(cx, cy - 4);
  ctx.scale(scale * stretch[0], scale * stretch[1]);
  if (spent) ctx.globalAlpha = 0.62;
  drawBody(ctx, u, G.time);
  if (u.flash > 0) {
    ctx.globalAlpha = clamp(u.flash * 2.4, 0, 0.85);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, -4, 24, 32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  const plateY = Math.max(py - 62 * scale, 108);
  drawPlate(ctx, G, u, px, plateY);
  if (u.side === 'enemy' && G.phase === 'player') drawIntent(ctx, G, u, px, Math.max(plateY - 30, 82));
  if (u.burn > 0) drawStatus(ctx, px + 22, py - 26, 'flame', '#ff7a2f');
  if (u.stunned > 0) drawStatus(ctx, px - 22, py - 26, 'star', '#ffd166');
}

function drawBody(ctx, u, time) {
  // One uniform colour per side; silhouette + glyph carry the class.
  const c = u.side === 'player' ? '#2e6f6a' : '#a63a2e';
  const d = u.side === 'player' ? '#1e4a46' : '#6e241c';
  const trim = '#e8dcc3';
  const v = { ...u, color: c, dark: d, trim };
  const wide = u.cls === 'brute' || u.cls === 'warden' || u.cls === 'vanguard';
  const bw = wide ? 21 : 16;              // body half-width
  // legs / boots
  ctx.fillStyle = '#2b211a';
  ctx.fillRect(-bw * 0.62, 14, 10, 13);
  ctx.fillRect(bw * 0.62 - 10, 14, 10, 13);
  ctx.fillStyle = '#17110d';
  ctx.fillRect(-bw * 0.62 - 1, 24, 12, 5);
  ctx.fillRect(bw * 0.62 - 11, 24, 12, 5);
  // torso armor with gradient + belt
  const g = ctx.createLinearGradient(0, -16, 0, 18);
  g.addColorStop(0, c);
  g.addColorStop(1, d);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-bw, 16);
  ctx.lineTo(-bw - 2, -8);
  ctx.quadraticCurveTo(-bw, -18, -bw * 0.45, -19);
  ctx.lineTo(bw * 0.45, -19);
  ctx.quadraticCurveTo(bw, -18, bw + 2, -8);
  ctx.lineTo(bw, 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,10,8,0.8)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(-bw + 3, -16, 6, 30);
  ctx.fillStyle = '#241812';
  ctx.fillRect(-bw, 9, bw * 2, 6);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(-4, 10, 8, 4.4);
  // shoulder pads
  for (const s of [-1, 1]) {
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.arc(s * (bw + 1), -13, wide ? 9.5 : 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(15,10,8,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = trim;
    ctx.beginPath(); ctx.arc(s * (bw + 1) - 2, -16, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  drawClassGear(ctx, v, bw, time);
  // head
  const skin = u.side === 'player' ? '#f2c49b' : '#c9b8a6';
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, -28, 11.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(15,10,8,0.75)'; ctx.lineWidth = 2; ctx.stroke();
  drawHeadgear(ctx, v);
  // eyes (determined squint toward facing)
  const face = u.side === 'player' ? 1 : -1;
  ctx.fillStyle = '#1c1410';
  ctx.beginPath(); ctx.arc(face * 4 - 3.4, -27, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(face * 4 + 3.4, -27, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(face * 4 - 3, -21.5); ctx.lineTo(face * 4 + 3, -21.5); ctx.stroke();
}

function drawHeadgear(ctx, u) {
  const c = u.color, d = u.dark;
  if (u.cls === 'vanguard') {
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.arc(0, -30, 12.4, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-12.4, -31, 24.8, 4);
    ctx.fillStyle = '#ff5252';                       // plume
    ctx.beginPath(); ctx.ellipse(-2, -44, 4.5, 8, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath(); ctx.arc(0, -35, 3, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'ranger') {
    ctx.fillStyle = d;                               // hood
    ctx.beginPath(); ctx.arc(0, -29, 13.4, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-13, -29); ctx.lineTo(-16, -12); ctx.lineTo(-7, -14); ctx.lineTo(-8, -29);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, -29, 12.6, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  } else if (u.cls === 'pyro') {
    ctx.fillStyle = '#333';                          // gas mask + goggles
    ctx.beginPath(); ctx.arc(0, -30, 12.2, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(-4.4, -28, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4.4, -28, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(-4.4, -28, 3.6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(4.4, -28, 3.6, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#555';
    ctx.beginPath(); ctx.arc(0, -20, 4.6, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'medic') {
    ctx.fillStyle = '#f7f2e7';                       // white cap, red cross
    ctx.beginPath(); ctx.arc(0, -30, 12.2, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-12.2, -31, 24.4, 3.6);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(-1.8, -41, 3.6, 9);
    ctx.fillRect(-4.5, -38.4, 9, 3.6);
  } else if (u.cls === 'stinger') {
    ctx.strokeStyle = d; ctx.lineWidth = 3;          // antennae
    ctx.beginPath(); ctx.moveTo(-5, -38); ctx.quadraticCurveTo(-13, -48, -18, -44); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5, -38); ctx.quadraticCurveTo(13, -48, 18, -44); ctx.stroke();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(-18, -44, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(18, -44, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.arc(0, -31, 12, Math.PI, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'sniper') {
    ctx.fillStyle = d;                               // hood + scope eye
    ctx.beginPath(); ctx.arc(0, -29, 13.2, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = '#ff5252';
    ctx.beginPath(); ctx.arc(-4, -27, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'hexer') {
    ctx.fillStyle = d;                               // tall pointed hex hat
    ctx.beginPath();
    ctx.moveTo(-13, -34); ctx.lineTo(2, -58); ctx.lineTo(13, -34);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(15,10,8,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(-13, -36, 26, 4);
    ctx.beginPath(); ctx.arc(2, -58, 3.4, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'lancer') {
    ctx.fillStyle = d;                               // crested helm, front-to-back fin
    ctx.beginPath(); ctx.arc(0, -30, 12.4, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-13, -31, 26, 4);
    ctx.fillStyle = '#d95d26';
    ctx.beginPath();
    ctx.moveTo(-3, -41); ctx.quadraticCurveTo(4, -52, 14, -44);
    ctx.quadraticCurveTo(4, -43, -3, -38);
    ctx.closePath(); ctx.fill();
  } else if (u.cls === 'brute' || u.cls === 'warden') {
    ctx.strokeStyle = '#e8dcc4'; ctx.lineWidth = 4.4; // horns
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-9, -36); ctx.quadraticCurveTo(-20, -42, -21, -30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -36); ctx.quadraticCurveTo(20, -42, 21, -30); ctx.stroke();
    if (u.cls === 'warden') {                        // burning crown
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath();
      ctx.moveTo(-11, -38); ctx.lineTo(-11, -48); ctx.lineTo(-5, -42);
      ctx.lineTo(0, -51); ctx.lineTo(5, -42); ctx.lineTo(11, -48); ctx.lineTo(11, -38);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#ff3838';
      ctx.beginPath(); ctx.arc(0, -42, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else {                                           // grunt helmet
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.arc(0, -30, 12.4, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-13, -31, 26, 4);
    ctx.fillStyle = c;
    ctx.fillRect(-13, -33.4, 26, 2.6);
  }
}

function drawClassGear(ctx, u, bw, time) {
  const face = u.side === 'player' ? 1 : -1;
  if (u.cls === 'vanguard') {
    // tower shield on the front arm, arc blade behind
    ctx.fillStyle = u.dark;
    ctx.beginPath();
    ctx.moveTo(face * (bw + 2), -16); ctx.lineTo(face * (bw + 15), -13);
    ctx.lineTo(face * (bw + 15), 12); ctx.quadraticCurveTo(face * (bw + 8), 20, face * (bw + 2), 12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath(); ctx.arc(face * (bw + 8.5), -2, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#bfefff'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-face * (bw + 2), -4); ctx.lineTo(-face * (bw + 13), -24);
    ctx.stroke();
  } else if (u.cls === 'ranger' || u.cls === 'sniper' || u.cls === 'grunt') {
    const len = u.cls === 'grunt' ? 30 : 40;
    ctx.save();
    ctx.translate(face * 8, -4);
    ctx.rotate(face * -0.1);
    ctx.fillStyle = '#2b211a';
    ctx.fillRect(face > 0 ? 0 : -len, -2.6, len, 5.2);
    ctx.fillStyle = '#4a3826';
    ctx.fillRect(face > 0 ? -4 : -2, -2, 7, 9);
    ctx.fillStyle = u.color;
    ctx.fillRect(face > 0 ? len - 5 : -len, -3.4, 5, 6.8);
    if (u.cls !== 'grunt') {                          // scope
      ctx.fillStyle = '#17110d';
      ctx.fillRect(face > 0 ? 9 : -17, -8, 9, 4.4);
      ctx.fillStyle = '#ff8a8e';
      ctx.beginPath(); ctx.arc(face > 0 ? 17 : -17, -5.8, 1.9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (u.cls === 'pyro') {
    // fuel tanks + flame nozzle with pilot light
    ctx.fillStyle = '#8c4a1d';
    ctx.beginPath(); ctx.ellipse(-bw - 4, -2, 6.4, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(-bw - 6.4, -12, 4.8, 5);
    ctx.fillStyle = '#2b211a';
    ctx.fillRect(6, -3, 24, 5.6);
    ctx.fillStyle = '#6e4514';
    ctx.fillRect(26, -5, 7, 9.6);
    const flick = 3 + Math.sin(time * 11 + u.id) * 1.4;
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath(); ctx.ellipse(37, -0.2, flick + 2.4, flick, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.ellipse(37, -0.2, flick * 0.55, flick * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'medic') {
    // white med-pack with red cross + pulse pistol
    ctx.fillStyle = '#f7f2e7';
    ctx.fillRect(-bw - 9, -13, 13, 19);
    ctx.strokeStyle = '#b8ab90'; ctx.lineWidth = 2; ctx.strokeRect(-bw - 9, -13, 13, 19);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(-bw - 4.6, -10, 4, 13);
    ctx.fillRect(-bw - 8, -6.4, 11, 4);
    ctx.fillStyle = '#2b211a';
    ctx.fillRect(8, -3, 17, 5);
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(21, -4, 5, 7);
  } else if (u.cls === 'stinger') {
    // chitin claws
    ctx.strokeStyle = '#f3e2c2'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(s * (bw + 2), -2 + i * 4);
        ctx.quadraticCurveTo(s * (bw + 14), 2 + i * 5, s * (bw + 17), 12 + i * 4);
        ctx.stroke();
      }
    }
  } else if (u.cls === 'hexer') {
    // curse staff, taller than the hexer, ember orb on top
    ctx.strokeStyle = '#2b211a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-bw - 8, 18); ctx.lineTo(-bw - 13, -40); ctx.stroke();
    ctx.fillStyle = '#d95d26';
    ctx.beginPath(); ctx.arc(-bw - 13, -44, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.arc(-bw - 13, -44, 2.8, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'lancer') {
    // long ash lance reaching past the next tile — range 2 made visible
    ctx.strokeStyle = '#e8dcc3'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(34, -22); ctx.stroke();
    ctx.fillStyle = '#d95d26';
    ctx.beginPath();
    ctx.moveTo(34, -22); ctx.lineTo(24, -21); ctx.lineTo(29, -14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b211a';
    ctx.beginPath(); ctx.arc(6, -4, 4.4, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'brute' || u.cls === 'warden') {
    // cinder maul / throne slam hammer
    ctx.save();
    ctx.translate(bw + 4, 2);
    ctx.rotate(0.5);
    ctx.fillStyle = '#4a3826';
    ctx.fillRect(-2.4, -30, 4.8, 36);
    ctx.fillStyle = u.dark;
    ctx.fillRect(-11, -42, 22, 15);
    ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 2.2; ctx.strokeRect(-11, -42, 22, 15);
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath(); ctx.arc(0, -34.5, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -34.5, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (u.cls === 'warden') {                        // tattered cape
      ctx.fillStyle = 'rgba(92,13,18,0.9)';
      ctx.beginPath();
      ctx.moveTo(-bw - 3, -16); ctx.lineTo(-bw - 13, 22); ctx.lineTo(-bw + 2, 16);
      ctx.closePath(); ctx.fill();
    }
  }
  // chest emblem: class icon in a disc
  ctx.fillStyle = 'rgba(20,14,10,0.85)';
  ctx.beginPath(); ctx.arc(0, -6, 7.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.trim; ctx.lineWidth = 1.8; ctx.stroke();
  drawIcon(ctx, u.icon, 0, -6, 5.4, u.trim);
}

export function drawIcon(ctx, icon, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.8, s * 0.36);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (icon === 'shield') {
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.lineTo(s * 0.85, -s * 0.55); ctx.lineTo(s * 0.85, s * 0.25);
    ctx.quadraticCurveTo(s * 0.85, s * 0.85, 0, s);
    ctx.quadraticCurveTo(-s * 0.85, s * 0.85, -s * 0.85, s * 0.25);
    ctx.lineTo(-s * 0.85, -s * 0.55); ctx.closePath(); ctx.fill();
  } else if (icon === 'bow' || icon === 'scope') {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.lineTo(0, -s * 0.35);
    ctx.moveTo(0, s); ctx.lineTo(0, s * 0.35);
    ctx.moveTo(-s, 0); ctx.lineTo(-s * 0.35, 0);
    ctx.moveTo(s, 0); ctx.lineTo(s * 0.35, 0);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'flame') {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.95, -s * 0.1, s * 0.62, s * 0.55);
    ctx.quadraticCurveTo(s * 0.35, s, 0, s);
    ctx.quadraticCurveTo(-s * 0.7, s, -s * 0.62, s * 0.3);
    ctx.quadraticCurveTo(-s * 0.55, -s * 0.25, 0, -s);
    ctx.fill();
  } else if (icon === 'cross' || icon === 'heart') {
    if (icon === 'cross') {
      ctx.fillRect(-s * 0.32, -s, s * 0.64, s * 2);
      ctx.fillRect(-s, -s * 0.32, s * 2, s * 0.64);
    } else {
      ctx.beginPath();
      ctx.moveTo(0, s * 0.9);
      ctx.bezierCurveTo(-s * 1.3, -s * 0.1, -s * 0.55, -s, 0, -s * 0.35);
      ctx.bezierCurveTo(s * 0.55, -s, s * 1.3, -s * 0.1, 0, s * 0.9);
      ctx.fill();
    }
  } else if (icon === 'claw') {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * s * 0.55, -s);
      ctx.quadraticCurveTo(i * s * 0.75, 0, i * s * 0.4, s);
      ctx.stroke();
    }
  } else if (icon === 'skull') {
    ctx.beginPath(); ctx.arc(0, -s * 0.18, s * 0.78, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-s * 0.42, s * 0.35, s * 0.84, s * 0.55);
    ctx.fillStyle = 'rgba(20,14,10,0.9)';
    ctx.beginPath(); ctx.arc(-s * 0.3, -s * 0.18, s * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.3, -s * 0.18, s * 0.2, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'horn' || icon === 'crown') {
    if (icon === 'crown') {
      ctx.beginPath();
      ctx.moveTo(-s, s * 0.7); ctx.lineTo(-s, -s * 0.5); ctx.lineTo(-s * 0.4, 0);
      ctx.lineTo(0, -s); ctx.lineTo(s * 0.4, 0); ctx.lineTo(s, -s * 0.5); ctx.lineTo(s, s * 0.7);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.4);
      ctx.quadraticCurveTo(-s * 1.1, -s * 0.7, -s, s * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 0.2, -s * 0.4);
      ctx.quadraticCurveTo(s * 1.1, -s * 0.7, s, s * 0.5); ctx.stroke();
    }
  } else if (icon === 'sword') {
    ctx.beginPath(); ctx.moveTo(-s * 0.7, s * 0.7); ctx.lineTo(s * 0.75, -s * 0.75); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.3, -s); ctx.lineTo(s, -s * 0.3); ctx.lineTo(s * 0.45, -s * 0.45); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s * 0.95, s * 0.35); ctx.lineTo(-s * 0.35, s * 0.95); ctx.stroke();
  } else if (icon === 'boot') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s); ctx.lineTo(s * 0.25, -s); ctx.lineTo(s * 0.25, s * 0.25);
    ctx.lineTo(s, s * 0.55); ctx.lineTo(s, s); ctx.lineTo(-s * 0.5, s);
    ctx.closePath(); ctx.fill();
  } else if (icon === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(s * 0.25, -s); ctx.lineTo(-s * 0.6, s * 0.15); ctx.lineTo(-s * 0.02, s * 0.15);
    ctx.lineTo(-s * 0.25, s); ctx.lineTo(s * 0.6, -s * 0.15); ctx.lineTo(s * 0.02, -s * 0.15);
    ctx.closePath(); ctx.fill();
  } else if (icon === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s : s * 0.45;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const vx = Math.cos(a) * r, vy = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawPlate(ctx, G, u, px, topY) {
  const w = u.boss ? 112 : 76;
  const x = px - w / 2, y = topY;
  // name
  ctx.font = font(u.boss ? 18 : 16, 700, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = u.side === 'player' ? u.name : u.title.toUpperCase();
  ctx.fillStyle = 'rgba(23,21,18,0.92)';
  const tw = ctx.measureText(label).width + 16;
  ctx.beginPath();
  ctx.roundRect(px - tw / 2, y - 11, tw, 21, 7);
  ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#7fb5ad' : '#d98a7a';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#e8dcc3';
  ctx.fillText(label, px, y);
  // HP bar
  const bw = w, bh = u.boss ? 14 : 11;
  const by = y + 13;
  ctx.fillStyle = 'rgba(10,8,6,0.85)';
  ctx.beginPath(); ctx.roundRect(x - 1.5, by - 1.5, bw + 3, bh + 3, 4); ctx.fill();
  const frac = clamp(u.hp / u.maxHp, 0, 1);
  ctx.fillStyle = frac > 0.25 ? (u.side === 'player' ? '#7fb5ad' : '#d98a7a') : '#d95d26';
  if (frac > 0) {
    ctx.beginPath(); ctx.roundRect(x, by, bw * frac, bh, 3); ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = font(u.boss ? 11.5 : 10.5, 900);
  ctx.fillText(`${Math.max(0, u.hp)}/${u.maxHp}`, px, by + bh / 2 + 0.5);
  // AP pips for heroes
  if (u.side === 'player' && G.phase === 'player') {
    for (let i = 0; i < 2; i++) {
      const ax = px - 9 + i * 18, ay = by + bh + 9;
      ctx.beginPath(); ctx.arc(ax, ay, 5.4, 0, Math.PI * 2);
      ctx.fillStyle = i < u.ap ? COLORS.gold : 'rgba(60,48,38,0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
    }
  }
}

function drawIntent(ctx, G, u, px, y) {
  const intent = u.intent;
  if (!intent) return;
  // Icon-only telegraph: the panel spells out who gets hit, so repeating
  // "ATTACK" over every enemy only crowded the board. The word returns
  // while that enemy is hovered.
  const hovered = G.hoverUnit && G.hoverUnit.id === u.id;
  const bounce = Math.sin(G.time * 4 + u.id) * 1.6;
  const colors = { attack: '#c0533f', slam: '#c0533f', move: '#d9a441', stunned: '#d9a441', wait: '#a89c84' };
  const col = colors[intent.kind] || '#ffb347';
  const icon = intent.kind === 'attack' || intent.kind === 'slam' ? 'sword'
    : intent.kind === 'move' ? 'boot' : intent.kind === 'stunned' ? 'star' : 'shield';
  if (hovered) {
    ctx.fillStyle = 'rgba(23,21,18,0.95)';
    ctx.beginPath(); ctx.roundRect(px - 42, y + bounce - 13, 84, 25, 8); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();
    drawIcon(ctx, icon, px - 28, y + bounce, 8.5, col);
    ctx.font = font(15, 700, true);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(intent.label, px - 16, y + bounce + 0.5);
    return;
  }
  ctx.fillStyle = 'rgba(23,21,18,0.92)';
  ctx.beginPath(); ctx.arc(px, y + bounce, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.stroke();
  drawIcon(ctx, icon, px, y + bounce, 7.5, col);
}

function drawStatus(ctx, x, y, icon, color) {
  ctx.fillStyle = 'rgba(16,10,8,0.88)';
  ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  drawIcon(ctx, icon, x, y, 6, color);
}

// ---- FX: projectiles, particles, floating text ---------------------------

export function drawFx(ctx, G) {
  for (const p of G.projectiles) {
    const t = clamp(p.t / p.dur, 0, 1);
    const x = p.x0 + (p.x1 - p.x0) * t;
    const y = p.y0 + (p.y1 - p.y0) * t - Math.sin(t * Math.PI) * (p.arc || 0);
    // tracer trail
    const back = clamp(t - 0.16, 0, 1);
    const bx = p.x0 + (p.x1 - p.x0) * back;
    const by = p.y0 + (p.y1 - p.y0) * back - Math.sin(back * Math.PI) * (p.arc || 0);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = '#fff6e0';
    ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
  }
  for (const pt of G.particles) {
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (0.5 + a * 0.5), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    const a = clamp(f.life / f.maxLife, 0, 1);
    ctx.globalAlpha = Math.min(1, a * 2);
    ctx.font = font(f.size, 900, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10,6,4,0.9)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
