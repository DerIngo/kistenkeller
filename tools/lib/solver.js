'use strict';
/**
 * Push-optimal breadth-first Sokoban solver used to verify that every
 * shipped level is solvable and to measure its difficulty.
 *
 * Pruning: static dead squares (cells from which a box can never reach a
 * goal) and simple 2x2 freeze deadlocks.
 */
const { DIRS, parse, reach } = require('./board');

function computeLiveSquares(b) {
  // A cell is "live" if a box standing there could be pulled there from a goal.
  const live = new Uint8Array(b.n);
  const stack = [];
  for (const g of b.goals) { live[g] = 1; stack.push(g); }
  while (stack.length) {
    const i = stack.pop();
    for (const o of b.offs) {
      const to = i + o, pl = i + 2 * o;
      if (b.floor[to] && b.floor[pl] && !live[to]) { live[to] = 1; stack.push(to); }
    }
  }
  return live;
}

function isFrozenSquare(b, boxSet, t) {
  // Check the four 2x2 blocks that contain t.
  const w = b.w;
  const blocks = [[0, 1, w, w + 1], [-1, 0, w - 1, w], [-w, -w + 1, 0, 1], [-w - 1, -w, -1, 0]];
  for (const blk of blocks) {
    let solid = true, offGoal = false;
    for (const o of blk) {
      const c = t + o;
      if (b.wall[c] || !b.floor[c]) continue;
      if (boxSet[c]) { if (!b.goal[c]) offGoal = true; continue; }
      solid = false; break;
    }
    if (solid && offGoal) return true;
  }
  return false;
}

function pathTo(b, boxSet, from, to) {
  if (from === to) return '';
  const prev = new Int32Array(b.n).fill(-1);
  const prevDir = new Int8Array(b.n);
  const q = [from];
  prev[from] = from;
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi];
    for (let d = 0; d < 4; d++) {
      const j = i + b.offs[d];
      if (b.floor[j] && !boxSet[j] && prev[j] < 0) {
        prev[j] = i; prevDir[j] = d; q.push(j);
        if (j === to) {
          let s = '', c = to;
          while (c !== from) { s = DIRS[prevDir[c]].ch + s; c = prev[c]; }
          return s;
        }
      }
    }
  }
  return null;
}

function solve(xsb, opts = {}) {
  const maxStates = opts.maxStates || 3_000_000;
  const b = parse(xsb);
  const live = computeLiveSquares(b);
  const mark = new Int32Array(b.n);
  let stamp = 0;
  const boxSet = new Uint8Array(b.n);
  const goalCount = b.goals.length;

  const keyOf = (boxes, p) => boxes.join(',') + '|' + p;
  const states = [];     // { boxes, player (actual), parent, box, dir }
  const seen = new Map();

  const setBoxes = (boxes, on) => { for (const x of boxes) boxSet[x] = on; };

  setBoxes(b.boxes, 1);
  const p0 = reach(b, boxSet, b.player, mark, ++stamp);
  setBoxes(b.boxes, 0);
  states.push({ boxes: b.boxes, player: b.player, parent: -1, box: -1, dir: -1 });
  seen.set(keyOf(b.boxes, p0), 0);

  const solved = (boxes) => boxes.every((x) => b.goal[x]);
  let found = solved(b.boxes) ? 0 : -1;

  for (let qi = 0; qi < states.length && found < 0; qi++) {
    if (states.length > maxStates) return { solvable: null, states: states.length, reason: 'limit' };
    const s = states[qi];
    setBoxes(s.boxes, 1);
    reach(b, boxSet, s.player, mark, ++stamp);
    for (let bi = 0; bi < s.boxes.length && found < 0; bi++) {
      const box = s.boxes[bi];
      for (let d = 0; d < 4; d++) {
        const o = b.offs[d];
        const behind = box - o, t = box + o;
        if (mark[behind] !== stamp || !b.floor[t] || boxSet[t] || !live[t]) continue;
        boxSet[box] = 0; boxSet[t] = 1;
        let ok = !isFrozenSquare(b, boxSet, t);
        let key = null, nb = null;
        if (ok) {
          nb = s.boxes.slice(); nb[bi] = t; nb.sort((x, y) => x - y);
          // Normalised player position after the push.
          const pn = reach(b, boxSet, box, markScratch(b), 1);
          key = keyOf(nb, pn);
        }
        boxSet[t] = 0; boxSet[box] = 1;
        if (!ok || seen.has(key)) continue;
        seen.set(key, states.length);
        states.push({ boxes: nb, player: box, parent: qi, box, dir: d });
        if (solved(nb)) { found = states.length - 1; break; }
      }
    }
    setBoxes(s.boxes, 0);
  }
  if (found < 0) return { solvable: false, states: states.length };

  // Reconstruct push sequence, then fill in walking moves (LURD notation).
  const chain = [];
  for (let i = found; i > 0; i = states[i].parent) chain.push(states[i]);
  chain.reverse();
  let boxes = b.boxes.slice();
  let player = b.player;
  let lurd = '';
  for (const st of chain) {
    const o = b.offs[st.dir];
    const from = st.box - o;
    boxSet.fill(0); setBoxes(boxes, 1);
    const walk = pathTo(b, boxSet, player, from);
    if (walk === null) throw new Error('Reconstruction failed');
    lurd += walk + DIRS[st.dir].ch.toUpperCase();
    boxes = boxes.map((x) => (x === st.box ? st.box + o : x));
    player = st.box;
  }
  return {
    solvable: true,
    pushes: chain.length,
    moves: lurd.length,
    solution: lurd,
    states: states.length,
    boxes: goalCount,
  };
}

// Scratch buffer for the normalisation flood fill (separate from the main mark).
let scratch = null;
function markScratch(b) {
  if (!scratch || scratch.length !== b.n) scratch = new Int32Array(b.n);
  else scratch.fill(0);
  return scratch;
}

module.exports = { solve, computeLiveSquares };
