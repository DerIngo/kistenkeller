'use strict';
/**
 * Level forge: given a hand-designed layout (walls, goals and a player
 * marker), search backwards from the solved position by *pulling* boxes.
 * The BFS depth of a reached position equals the minimal number of pushes
 * needed to solve it. This lets the designer pick a start position with a
 * precisely controlled difficulty for a deliberately designed room.
 *
 * Usage: node tools/forge.js <layout-file> [--depth N] [--top K] [--max-on-goal M]
 */
const fs = require('fs');
const { parse, toXsb, reach } = require('./lib/board');
const { solve } = require('./lib/solver');

function forge(layout, { depth = null, maxOnGoal = 0, maxStates = 6_000_000 } = {}) {
  // Boxes in the layout are ignored; boxes start on every goal.
  const b = parse(layout.replace(/[$]/g, ' ').replace(/\*/g, '.'), { layoutOnly: true });
  const boxSet = new Uint8Array(b.n);
  const mark = new Int32Array(b.n);
  let stamp = 0;
  const seen = new Map();
  const states = [];
  const depths = [];
  const key = (boxes, p) => boxes.join(',') + '|' + p;

  const start = b.goals.slice().sort((x, y) => x - y);
  for (const g of start) boxSet[g] = 1;
  const regionDone = new Uint8Array(b.n);
  for (let i = 0; i < b.n; i++) {
    if (!b.floor[i] || boxSet[i] || regionDone[i]) continue;
    const s = ++stamp;
    const pn = reach(b, boxSet, i, mark, s);
    for (let j = 0; j < b.n; j++) if (mark[j] === s) regionDone[j] = 1;
    seen.set(key(start, pn), states.length);
    states.push({ boxes: start, player: pn });
    depths.push(0);
  }
  for (const g of start) boxSet[g] = 0;

  for (let qi = 0; qi < states.length; qi++) {
    if (states.length > maxStates) throw new Error('state limit reached');
    const s = states[qi];
    for (const x of s.boxes) boxSet[x] = 1;
    const st = ++stamp;
    reach(b, boxSet, s.player, mark, st);
    for (let bi = 0; bi < s.boxes.length; bi++) {
      const box = s.boxes[bi];
      for (const o of b.offs) {
        const to = box + o, pl = box + 2 * o;
        if (mark[to] !== st || !b.floor[pl] || boxSet[pl]) continue;
        boxSet[box] = 0; boxSet[to] = 1;
        const nb = s.boxes.slice(); nb[bi] = to; nb.sort((x, y) => x - y);
        const m2 = new Int32Array(b.n);
        const pn = reach(b, boxSet, pl, m2, 1);
        boxSet[to] = 0; boxSet[box] = 1;
        const k = key(nb, pn);
        if (seen.has(k)) continue;
        seen.set(k, states.length);
        states.push({ boxes: nb, player: pn });
        depths.push(depths[qi] + 1);
      }
    }
    for (const x of s.boxes) boxSet[x] = 0;
  }

  // Pick the deepest position that has at most `maxOnGoal` boxes already on
  // goals (boxes resting on goals at the start make a level feel trivial).
  const maxDepth = depths[depths.length - 1];
  let target = -1;
  for (let i = 0; i < states.length; i++) {
    const onGoal = states[i].boxes.filter((x) => b.goal[x]).length;
    if (onGoal <= maxOnGoal && (depth === null || depths[i] <= depth)) target = Math.max(target, depths[i]);
  }
  const candidates = [];
  for (let i = 0; i < states.length; i++) {
    if (depths[i] !== target) continue;
    const onGoal = states[i].boxes.filter((x) => b.goal[x]).length;
    if (onGoal > maxOnGoal) continue;
    // Tie-breaker: prefer spread-out boxes (fewer orthogonally touching pairs).
    const set = new Set(states[i].boxes);
    let touching = 0;
    for (const x of states[i].boxes) if (set.has(x + 1) || set.has(x + b.w)) touching++;
    candidates.push({ i, onGoal, touching });
  }
  candidates.sort((a, c) => a.onGoal - c.onGoal || a.touching - c.touching);

  const render = (s) => {
    // Place the player on the layout's '@' if it lies in the right region.
    for (const x of s.boxes) boxSet[x] = 1;
    const st = ++stamp;
    reach(b, boxSet, s.player, mark, st);
    for (const x of s.boxes) boxSet[x] = 0;
    const p = mark[b.player] === st ? b.player : s.player;
    return toXsb(b, s.boxes, p);
  };
  return { maxDepth, target, total: states.length, candidates: candidates.map((c) => ({ onGoal: c.onGoal, xsb: render(states[c.i]) })) };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const file = args[0];
  const di = args.indexOf('--depth');
  const ti = args.indexOf('--top');
  const depth = di >= 0 ? Number(args[di + 1]) : null;
  const top = ti >= 0 ? Number(args[ti + 1]) : 3;
  const gi = args.indexOf('--max-on-goal');
  const maxOnGoal = gi >= 0 ? Number(args[gi + 1]) : 0;
  const res = forge(fs.readFileSync(file, 'utf8'), { depth, maxOnGoal });
  console.log(`states=${res.total} maxDepth=${res.maxDepth} picked=${res.target}`);
  for (const c of res.candidates.slice(0, top)) {
    const v = solve(c.xsb);
    console.log(`--- boxesOnGoal=${c.onGoal} verify: pushes=${v.pushes} moves=${v.moves} states=${v.states}`);
    console.log(c.xsb);
  }
}

module.exports = { forge };
