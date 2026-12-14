// ASHFALL COMMAND — shared constants, palette and tiny helpers.
// The whole game is drawn on one 1280x720 logical canvas that letterboxes
// to the window, so screenshots and play look identical at any size.

export const W = 1280;
export const H = 720;
export const COLS = 10;
export const ROWS = 8;
export const TILE = 72;
export const OX = 18;          // board origin x
export const OY = 76;          // board origin y
export const PANEL_X = 756;    // right-hand command panel
export const PANEL_W = W - PANEL_X - 16;

// One restrained field-manual palette for board, units and UI alike:
// ink, bone paper, ash, one ember accent, teal squad vs rust cult.
export const COLORS = {
  ink: '#171512',
  panel: '#2c261e',
  panel2: '#383026',
  panelEdge: '#7a6f55',
  parchment: '#e8dcc3',
  dim: '#c4b797',
  ember: '#d95d26',
  emberHot: '#e07b39',
  gold: '#d9a441',
  ally: '#2e6f6a',
  allyDark: '#1e4a46',
  enemy: '#a63a2e',
  enemyDark: '#6e241c',
  moveBlue: 'rgba(38,120,112,0.52)',
  moveEdge: '#7fb5ad',
  atkRed: 'rgba(190,62,46,0.46)',
  atkEdge: '#d98a7a',
  healGreen: '#7da05c',
  purple: '#8a7a9e',
};

// Embedded OFL type (see game/fonts/): Barlow for UI/body, Barlow
// Condensed for display headings, buttons and big numbers. Condensed
// glyphs run small for their nominal size, so display text is scaled up.
export const FONT = '"Barlow","Segoe UI",Verdana,sans-serif';
export const FONT_DISPLAY = '"Barlow Condensed","Barlow","Segoe UI",sans-serif';

export function font(size, weight = 700, display = false) {
  const px = display ? Math.round(size * 1.22 * 10) / 10 : size;
  const w = display ? Math.min(weight, 700) : Math.min(weight, 800);
  return `${w} ${px}px ${display ? FONT_DISPLAY : FONT}`;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); }
export function key(x, y) { return x + ',' + y; }
export function inBounds(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }

// Pixel centre of a board tile.
export function tileCenter(x, y) {
  return { px: OX + x * TILE + TILE / 2, py: OY + y * TILE + TILE / 2 };
}
export function tileRect(x, y) {
  return { px: OX + x * TILE, py: OY + y * TILE, w: TILE, h: TILE };
}
// Board tile under a canvas point, or null.
export function tileAt(px, py) {
  const x = Math.floor((px - OX) / TILE);
  const y = Math.floor((py - OY) / TILE);
  return inBounds(x, y) ? { x, y } : null;
}

// Deterministic RNG (mulberry32) so ?shot= scenes and replays are stable.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Small deterministic hash for per-tile decoration (stable between frames).
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = COLORS.panel, edge = COLORS.panelEdge, r = 4) {
  // Flat printed-card look: one ink border, no gradient, no fake elevation.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function text(ctx, str, x, y, size, color = COLORS.parchment, align = 'left', weight = 700, display = false) {
  ctx.font = font(size, weight, display);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function shadowText(ctx, str, x, y, size, color, align = 'left', display = false) {
  ctx.font = font(size, 900, display);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillText(str, x + 2, y + 3);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// Wrap a string to a pixel width; returns array of lines.
export function wrap(ctx, str, maxWidth, size, weight = 600) {
  ctx.font = font(size, weight);
  const words = String(str).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
