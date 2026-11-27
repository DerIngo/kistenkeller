/**
 * Pure Sokoban rules - no DOM, no rendering, no timing.
 *
 * Keeping the rules free of side effects makes them trivial to test (the
 * verification tool runs this exact file in Node.js) and lets the renderer
 * and screens stay dumb consumers of the game state.
 */
(function (S) {
  'use strict';

  /**
   * @typedef {object} MoveRecord
   * @property {object}  dir      Direction (see S.Dir)
   * @property {boolean} pushed   True if a box was pushed
   * @property {number}  boxId    Id of the pushed box, -1 otherwise
   * @property {{x:number,y:number}} from  Player position before the move
   */

  class SokobanGame {
    /** @param {S.Level} level */
    constructor(level) {
      this.level = level;
      this.reset();
    }

    /** Restores the initial position of the level. */
    reset() {
      const lvl = this.level;
      this.player = { x: lvl.player.x, y: lvl.player.y };
      /** Boxes keep a stable id so the renderer can animate them individually. */
      this.boxes = lvl.boxes.map((b, id) => ({ id, x: b.x, y: b.y }));
      /** Grid lookup: box id + 1 per cell, 0 = empty. */
      this.boxGrid = new Int16Array(lvl.width * lvl.height);
      for (const b of this.boxes) this.boxGrid[lvl.index(b.x, b.y)] = b.id + 1;
      /** @type {MoveRecord[]} */
      this.history = [];
      this.moves = 0;
      this.pushes = 0;
      this.facing = S.Dir.DOWN;
    }

    /** Returns the box id at (x, y) or -1. */
    boxAt(x, y) {
      if (!this.level.inBounds(x, y)) return -1;
      return this.boxGrid[this.level.index(x, y)] - 1;
    }

    /** True if the player or a box may occupy (x, y). */
    isFree(x, y) {
      return this.level.isFloor(x, y) && this.boxAt(x, y) < 0;
    }

    /**
     * Attempts to move the player one step.
     * @param {object} dir  One of S.Dir.*
     * @returns {MoveRecord|null} The executed move, or null if blocked.
     */
    move(dir) {
      this.facing = dir;
      const { x, y } = this.player;
      const tx = x + dir.dx, ty = y + dir.dy;
      if (!this.level.isFloor(tx, ty)) return null;

      const boxId = this.boxAt(tx, ty);
      if (boxId >= 0) {
        const bx = tx + dir.dx, by = ty + dir.dy;
        if (!this.isFree(bx, by)) return null; // Boxes can be pushed, never pulled or stacked.
        this._moveBox(boxId, bx, by);
        this.pushes++;
      }
      const record = { dir, pushed: boxId >= 0, boxId, from: { x, y } };
      this.player.x = tx;
      this.player.y = ty;
      this.moves++;
      this.history.push(record);
      return record;
    }

    /**
     * Reverts the last move.
     * @returns {MoveRecord|null} The move that was undone, or null if none.
     */
    undo() {
      const rec = this.history.pop();
      if (!rec) return null;
      if (rec.pushed) {
        const box = this.boxes[rec.boxId];
        this._moveBox(rec.boxId, box.x - rec.dir.dx, box.y - rec.dir.dy);
        this.pushes--;
      }
      this.player.x = rec.from.x;
      this.player.y = rec.from.y;
      this.moves--;
      this.facing = rec.dir;
      return rec;
    }

    get canUndo() {
      return this.history.length > 0;
    }

    /** Number of boxes currently standing on goals. */
    get boxesOnGoals() {
      let n = 0;
      for (const b of this.boxes) if (this.level.isGoal(b.x, b.y)) n++;
      return n;
    }

    /** The level is solved when every box stands on a goal. */
    isSolved() {
      return this.boxesOnGoals === this.boxes.length;
    }

    /** Move history in LURD notation (lowercase walk, uppercase push). */
    toLurd() {
      return this.history.map((r) => (r.pushed ? r.dir.lurd.toUpperCase() : r.dir.lurd)).join('');
    }

    /**
     * Replays a LURD string from the current position.
     * Stops at the first illegal step.
     * @returns {boolean} True if all steps could be executed.
     */
    replay(lurd) {
      for (const ch of lurd) {
        const dir = S.Dir.fromLurd(ch);
        if (!dir || !this.move(dir)) return false;
      }
      return true;
    }

    _moveBox(id, nx, ny) {
      const lvl = this.level;
      const box = this.boxes[id];
      this.boxGrid[lvl.index(box.x, box.y)] = 0;
      box.x = nx;
      box.y = ny;
      this.boxGrid[lvl.index(nx, ny)] = id + 1;
    }
  }

  S.SokobanGame = SokobanGame;
})(window.Sokoban);
