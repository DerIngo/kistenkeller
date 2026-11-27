/**
 * Level parsing and validation.
 *
 * Converts an XSB definition into an immutable `Level` description that the
 * game logic and renderer consume. Validation errors throw with a readable
 * message so broken level data is noticed immediately during development.
 */
(function (S) {
  'use strict';

  /** Tile type constants for the static level grid. */
  const Tile = Object.freeze({ VOID: 0, FLOOR: 1, WALL: 2 });

  class Level {
    /**
     * @param {object} p
     * @param {string} p.id
     * @param {string} p.name
     * @param {string} p.concept
     * @param {number} p.width
     * @param {number} p.height
     * @param {Uint8Array} p.tiles  Tile type per cell (VOID / FLOOR / WALL)
     * @param {Uint8Array} p.goals  1 where a goal is located
     * @param {{x:number,y:number}[]} p.boxes  Initial box positions
     * @param {{x:number,y:number}} p.player  Initial player position
     */
    constructor(p) {
      this.id = p.id;
      this.name = p.name;
      this.concept = p.concept || '';
      this.width = p.width;
      this.height = p.height;
      this.tiles = p.tiles;
      this.goals = p.goals;
      this.boxes = Object.freeze(p.boxes.map((b) => Object.freeze({ x: b.x, y: b.y })));
      this.player = Object.freeze({ x: p.player.x, y: p.player.y });
      this.goalCount = p.goals.reduce((n, g) => n + g, 0);
      Object.freeze(this);
    }

    index(x, y) {
      return y * this.width + x;
    }

    inBounds(x, y) {
      return x >= 0 && y >= 0 && x < this.width && y < this.height;
    }

    tileAt(x, y) {
      return this.inBounds(x, y) ? this.tiles[this.index(x, y)] : Tile.VOID;
    }

    isWall(x, y) {
      return this.tileAt(x, y) === Tile.WALL;
    }

    isFloor(x, y) {
      return this.tileAt(x, y) === Tile.FLOOR;
    }

    isGoal(x, y) {
      return this.inBounds(x, y) && this.goals[this.index(x, y)] === 1;
    }
  }

  /**
   * Parses an XSB level definition.
   * @param {{id:string,name:string,concept?:string,map:string[]}} def
   * @returns {Level}
   */
  function parse(def) {
    const rows = def.map;
    const height = rows.length;
    const width = Math.max(...rows.map((r) => r.length));
    const n = width * height;
    const tiles = new Uint8Array(n);
    const goals = new Uint8Array(n);
    const boxes = [];
    let player = null;
    const fail = (msg) => {
      throw new Error(`Level "${def.id}": ${msg}`);
    };

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const ch = rows[y][x] || ' ';
        const i = y * width + x;
        switch (ch) {
          case '#': tiles[i] = Tile.WALL; break;
          case ' ': case '-': case '_': break;
          case '.': goals[i] = 1; break;
          case '$': boxes.push({ x, y }); break;
          case '*': goals[i] = 1; boxes.push({ x, y }); break;
          case '@': if (player) fail('multiple players'); player = { x, y }; break;
          case '+': if (player) fail('multiple players'); player = { x, y }; goals[i] = 1; break;
          default: fail(`unknown character "${ch}" at ${x},${y}`);
        }
      }
    }
    if (!player) fail('no player');

    // Flood fill from the player: reachable non-wall cells are floor, the rest
    // is void (outside of the building). Leaking out of the grid = open level.
    const stack = [player];
    tiles[player.y * width + player.x] = Tile.FLOOR;
    while (stack.length) {
      const { x, y } = stack.pop();
      for (const d of S.Dir.ALL) {
        const nx = x + d.dx, ny = y + d.dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) fail('level is not enclosed by walls');
        const j = ny * width + nx;
        if (tiles[j] === Tile.VOID) {
          tiles[j] = Tile.FLOOR;
          stack.push({ x: nx, y: ny });
        }
      }
    }
    // Remove goals that are outside the playable area (defensive).
    for (let i = 0; i < n; i++) if (tiles[i] !== Tile.FLOOR) goals[i] = 0;
    for (const b of boxes) if (tiles[b.y * width + b.x] !== Tile.FLOOR) fail('box outside the playable area');

    const goalCount = goals.reduce((a, g) => a + g, 0);
    if (boxes.length === 0) fail('no boxes');
    if (boxes.length !== goalCount) fail(`${boxes.length} boxes but ${goalCount} goals`);

    return new Level({ id: def.id, name: def.name, concept: def.concept, width, height, tiles, goals, boxes, player });
  }

  S.Tile = Tile;
  S.Level = Level;
  S.LevelParser = { parse };
})(window.Sokoban);
