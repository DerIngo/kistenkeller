#!/usr/bin/env node
'use strict';
/**
 * Level verification.
 *
 *  1. Loads the real browser modules (level data, parser, game rules) in a
 *     sandbox, so the shipped code is what gets tested.
 *  2. Solves every level with the push-optimal BFS solver.
 *  3. Replays the solution through SokobanGame and checks that it ends in the
 *     solved state, then undoes every move and checks the start is restored.
 *  4. Checks that every level fits on screen.
 *
 * Usage: node tools/verify-levels.js        (exit code 1 on any failure)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { solve } = require('./lib/solver');

const ROOT = path.join(__dirname, '..');
const sandbox = { window: {}, console };
vm.createContext(sandbox);
for (const f of ['js/core/namespace.js', 'js/core/config.js', 'js/levels/levelParser.js',
  'js/levels/levelData.js', 'js/game/sokobanGame.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sandbox, { filename: f });
}
const S = sandbox.window.Sokoban;
const C = S.Config;
const maxCols = Math.floor(C.WIDTH / C.TILE);
const maxRows = Math.floor((C.HEIGHT - C.HUD_TOP - C.HUD_BOTTOM) / C.TILE);

let failed = 0;
const ids = new Set();
console.log('#   id   boxes  size    pushes  moves  states  name');
S.LEVELS.forEach((def, i) => {
  const errors = [];
  let level, res;
  try {
    if (ids.has(def.id)) errors.push('duplicate id');
    ids.add(def.id);
    level = S.LevelParser.parse(def);
    if (level.width > maxCols || level.height > maxRows) errors.push(`too large (max ${maxCols}x${maxRows})`);
    res = solve(def.map.join('\n'));
    if (!res.solvable) errors.push('NOT SOLVABLE');
    else {
      const game = new S.SokobanGame(level);
      if (!game.replay(res.solution)) errors.push('solution replay failed');
      else if (!game.isSolved()) errors.push('replay did not solve the level');
      if (game.pushes !== res.pushes) errors.push('push count mismatch');
      while (game.undo());
      const back = game.boxes.every((b, k) => b.x === level.boxes[k].x && b.y === level.boxes[k].y);
      if (!back || game.player.x !== level.player.x || game.moves !== 0) errors.push('undo did not restore start');
    }
  } catch (e) {
    errors.push(e.message);
  }
  const size = level ? `${level.width}x${level.height}` : '?';
  console.log(
    `${String(i + 1).padStart(2)}  ${def.id}  ${String(level ? level.boxes.length : '?').padStart(5)}  ${size.padEnd(6)}` +
    `  ${String(res && res.pushes || '-').padStart(6)}  ${String(res && res.moves || '-').padStart(5)}` +
    `  ${String(res ? res.states : '-').padStart(6)}  ${def.name}${errors.length ? '   <-- ' + errors.join('; ') : ''}`,
  );
  if (errors.length) failed++;
});
console.log(failed ? `\n${failed} level(s) FAILED` : `\nAll ${S.LEVELS.length} levels verified.`);
process.exit(failed ? 1 : 0);
