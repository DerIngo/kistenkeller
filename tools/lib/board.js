'use strict';
/**
 * Shared helpers for the offline level tools (solver, forge).
 * Works on standard XSB notation:
 *   #  wall        @  player        $  box        .  goal
 *   *  box on goal +  player on goal (space) floor
 */

const DIRS = [
  { dx: 0, dy: -1, ch: 'u' },
  { dx: 0, dy: 1, ch: 'd' },
  { dx: -1, dy: 0, ch: 'l' },
  { dx: 1, dy: 0, ch: 'r' },
];

function parse(xsb, opts = {}) {
  const rows = xsb.replace(/\r/g, '').split('\n').filter((r) => r.length > 0);
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const n = w * h;
  const wall = new Uint8Array(n);
  const goal = new Uint8Array(n);
  const boxes = [];
  let player = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = rows[y][x] || ' ';
      const i = y * w + x;
      if (c === '#') wall[i] = 1;
      if (c === '.' || c === '*' || c === '+') goal[i] = 1;
      if (c === '$' || c === '*') boxes.push(i);
      if (c === '@' || c === '+') player = i;
    }
  }
  if (player < 0) throw new Error('Level has no player');
  // Floor = everything reachable from the player without crossing walls.
  const floor = new Uint8Array(n);
  const stack = [player];
  floor[player] = 1;
  while (stack.length) {
    const i = stack.pop();
    const x = i % w, y = (i / w) | 0;
    for (const d of DIRS) {
      const nx = x + d.dx, ny = y + d.dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) throw new Error('Level is not closed by walls');
      const j = ny * w + nx;
      if (!wall[j] && !floor[j]) { floor[j] = 1; stack.push(j); }
    }
  }
  const goals = [];
  for (let i = 0; i < n; i++) if (goal[i] && floor[i]) goals.push(i);
  for (const b of boxes) if (!floor[b]) throw new Error('Box outside of playable area');
  if (!opts.layoutOnly && goals.length !== boxes.length) {
    throw new Error(`Box/goal mismatch: ${boxes.length} boxes, ${goals.length} goals`);
  }
  const offs = DIRS.map((d) => d.dy * w + d.dx);
  return { w, h, n, wall, floor, goal, goals, boxes: boxes.sort((a, b) => a - b), player, offs, rows };
}

/** Serialise a board back to XSB. */
function toXsb(b, boxes, player) {
  const boxSet = new Set(boxes);
  const out = [];
  for (let y = 0; y < b.h; y++) {
    let line = '';
    for (let x = 0; x < b.w; x++) {
      const i = y * b.w + x;
      let c = ' ';
      if (b.wall[i]) c = '#';
      else if (b.floor[i]) {
        const g = b.goal[i], bx = boxSet.has(i), p = i === player;
        c = bx ? (g ? '*' : '$') : p ? (g ? '+' : '@') : g ? '.' : ' ';
      }
      line += c;
    }
    out.push(line.replace(/\s+$/, ''));
  }
  return out.join('\n');
}

/** Flood fill of player reachability; returns Int32Array of visited marks and min cell. */
function reach(b, boxSet, start, mark, stamp) {
  const stack = [start];
  mark[start] = stamp;
  let min = start;
  while (stack.length) {
    const i = stack.pop();
    if (i < min) min = i;
    for (const o of b.offs) {
      const j = i + o;
      if (b.floor[j] && mark[j] !== stamp && !boxSet[j]) { mark[j] = stamp; stack.push(j); }
    }
  }
  return min;
}

module.exports = { DIRS, parse, toXsb, reach };
