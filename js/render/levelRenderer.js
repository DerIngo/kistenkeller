/**
 * Level renderer.
 *
 * Static parts (floor, walls, shadows) are pre-rendered once per level into
 * an offscreen canvas, so each frame only draws: 1 static blit + animated
 * goals + boxes + player + torches + lights. This keeps frame times far
 * below the 16.6 ms budget for a stable 60 FPS.
 */
(function (S) {
  'use strict';

  const T = S.Assets.TILE;
  const A = S.Assets;
  const Tile = S.Tile;

  class LevelRenderer {
    constructor(images) {
      this.images = images;
      this.level = null;
      this.staticLayer = null;
      this.scale = 1;
      this.offsetX = 0;
      this.offsetY = 0;
      this.torches = [];
    }

    /**
     * Prepares rendering for a level inside the given screen area.
     * @param {S.Level} level
     * @param {{x:number,y:number,w:number,h:number}} area  Virtual pixels
     * @param {{fixedScale?:number}} [opts]  Force a zoom (used by the backdrop)
     */
    setLevel(level, area, opts = {}) {
      this.level = level;
      this.area = area;
      this.fixedScale = opts.fixedScale || 0;
      this._buildStatic();
      this._layout();
    }

    /**
     * Chooses the zoom so that one sprite pixel covers a whole number of
     * *device* pixels (crisp pixel art), then centres the level in its area.
     */
    _layout() {
      const k = S.display.scale;
      const lvl = this.level, area = this.area;
      const pw = lvl.width * T, ph = lvl.height * T;
      if (this.fixedScale) {
        this.scale = this.fixedScale;
      } else {
        const fit = Math.min(area.w / pw, area.h / ph);
        const device = Math.floor(fit * k);
        this.scale = device >= 1 ? Math.min(S.Config.MAX_LEVEL_SCALE * k, device) / k : fit;
      }
      this.offsetX = this.snap(area.x + (area.w - pw * this.scale) / 2);
      this.offsetY = this.snap(area.y + (area.h - ph * this.scale) / 2);
      this.layoutK = k;
    }

    /** Rounds a virtual coordinate to the nearest device pixel. */
    snap(v) {
      const k = S.display.scale;
      return Math.round(v * k) / k;
    }

    _buildStatic() {
      const lvl = this.level;
      const c = document.createElement('canvas');
      c.width = lvl.width * T;
      c.height = lvl.height * T;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      const img = this.images;
      const h = S.util.hash2;
      this.torches = [];
      let lastTorchX = -10, lastTorchY = -1;

      for (let y = 0; y < lvl.height; y++) {
        for (let x = 0; x < lvl.width; x++) {
          const t = lvl.tileAt(x, y);
          const px = x * T, py = y * T;
          const r = h(x, y);
          if (t === Tile.FLOOR) {
            const v = r % 10 === 0 ? 1 : r % 10 === 1 ? 2 : 0;
            A.drawTile(g, img, A.TILES.floor[v], px, py);
            if (lvl.isWall(x, y - 1)) A.drawTile(g, img, A.TILES.shadowTop, px, py);
            if (lvl.isWall(x - 1, y)) A.drawTile(g, img, A.TILES.shadowLeft, px, py);
          } else if (t === Tile.WALL) {
            if (lvl.isWall(x, y + 1)) {
              A.drawTile(g, img, A.TILES.wallTop, px, py);
            } else {
              const v = r % 7 === 0 ? 1 : r % 9 === 0 ? 2 : 0;
              A.drawTile(g, img, A.TILES.wallFront[v], px, py);
              // Torches on some walls facing the room (never two side by side).
              const facesRoom = lvl.isFloor(x, y + 1);
              const spaced = y !== lastTorchY || x - lastTorchX > 3;
              if (facesRoom && spaced && r % 5 === 0 && v === 0) {
                this.torches.push({ x, y, phase: (r >>> 8) % 100 / 100 });
                lastTorchX = x;
                lastTorchY = y;
              }
            }
          }
        }
      }
      this.staticLayer = c;
    }

    /** Converts tile coordinates to screen pixels. */
    toScreen(tx, ty) {
      return { x: this.offsetX + tx * T * this.scale, y: this.offsetY + ty * T * this.scale };
    }

    /**
     * Draws the level.
     * @param {CanvasRenderingContext2D} ctx
     * @param {S.SokobanGame} game
     * @param {object} view  Visual (interpolated) state from the play screen:
     *   { player:{x,y}, boxes: Map<id,{x,y}>, facing, frame, time, hidePlayer }
     */
    draw(ctx, game, view) {
      if (this.layoutK !== S.display.scale) this._layout(); // window was resized
      const s = this.scale, ts = T * s;
      const lvl = this.level;
      const snap = (v) => this.snap(v);
      const img = this.images;
      const time = view.time;
      const ox = this.offsetX, oy = this.offsetY;

      ctx.drawImage(this.staticLayer, ox, oy, this.staticLayer.width * s, this.staticLayer.height * s);

      // Goals (animated runes) - only where no box is resting.
      const frame = Math.floor(time * 5) % 4;
      for (let y = 0; y < lvl.height; y++) {
        for (let x = 0; x < lvl.width; x++) {
          if (lvl.isGoal(x, y) && game.boxAt(x, y) < 0) {
            A.drawTile(ctx, img, A.TILES.target[frame], ox + x * ts, oy + y * ts, s);
          }
        }
      }

      // Sort dynamic sprites by y for correct overlap while moving.
      const sprites = [];
      for (const b of game.boxes) {
        const p = view.boxes.get(b.id) || b;
        const onGoal = lvl.isGoal(b.x, b.y) && p.x === b.x && p.y === b.y;
        sprites.push({ y: p.y, draw: () => A.drawTile(ctx, img, onGoal ? A.TILES.boxOnGoal : A.TILES.box, snap(ox + p.x * ts), snap(oy + p.y * ts), s) });
      }
      if (!view.hidePlayer) {
        const pp = view.player;
        sprites.push({
          y: pp.y + 0.01,
          draw: () => {
            const dx = snap(ox + pp.x * ts), dy = snap(oy + pp.y * ts);
            A.drawTile(ctx, img, A.TILES.playerShadow, dx, dy, s);
            const row = A.PLAYER_ROWS[view.facing.name];
            ctx.drawImage(img.player, view.frame * T, row * T, T, T, dx, dy - s, ts, ts);
          },
        });
      }
      sprites.sort((a, b) => a.y - b.y);
      for (const sp of sprites) sp.draw();

      // Torches and their flickering light.
      for (const t of this.torches) {
        const tf = Math.floor(time * 8 + t.phase * 4) % 4;
        A.drawTile(ctx, img, A.TILES.torch[tf], ox + t.x * ts, oy + t.y * ts, s);
      }
      this._drawLights(ctx, view, time);
    }

    /**
     * Torch and player light. Lights are accumulated in an offscreen buffer
     * (level resolution), masked with the static layer so they never bleed
     * into the void around the level, then added onto the scene.
     */
    _drawLights(ctx, view, time) {
      const lc = this._lightCanvas(), g = lc.getContext('2d');
      const img = this.images, light = img.light;
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, lc.width, lc.height);
      g.globalCompositeOperation = 'lighter';
      for (const t of this.torches) {
        const flicker = 1 + Math.sin(time * 9 + t.phase * 20) * 0.05 + Math.sin(time * 23 + t.phase * 7) * 0.03;
        const size = 48 * 1.6 * flicker;
        g.drawImage(light, Math.round((t.x + 0.5) * T - size / 2), Math.round((t.y + 0.5) * T - size / 2), size, size);
      }
      if (!view.hidePlayer) {
        const size = 48 * 1.3;
        g.globalAlpha = 0.55;
        g.drawImage(light, Math.round((view.player.x + 0.5) * T - size / 2), Math.round((view.player.y + 0.5) * T - size / 2), size, size);
        g.globalAlpha = 1;
      }
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(this.staticLayer, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(lc, this.offsetX, this.offsetY, lc.width * this.scale, lc.height * this.scale);
      ctx.restore();
    }

    _lightCanvas() {
      const w = this.staticLayer.width, h = this.staticLayer.height;
      if (!this._light || this._light.width !== w || this._light.height !== h) {
        this._light = document.createElement('canvas');
        this._light.width = w;
        this._light.height = h;
      }
      return this._light;
    }
  }

  S.LevelRenderer = LevelRenderer;
})(window.Sokoban);
