/**
 * Bitmap font renderer for the pixel font in assets/sprites/font.png.
 *
 * Glyphs are white; coloured variants are created once per colour on an
 * offscreen canvas (composite "source-in") and cached.
 */
(function (S) {
  'use strict';

  /** Must match CHARSET in tools/generate_sprites.py. */
  const CHARSET = ' !"#%\'()*+,-./0123456789:;<=>?ABCDEFGHIJKLMNOPQRSTUVWXYZ[]_ÄÖÜ←↑→↓';
  const CELL_W = 6, CELL_H = 8, COLS = 16;

  class BitmapFont {
    /** @param {HTMLImageElement} image */
    constructor(image) {
      this.image = image;
      this.tinted = new Map();
      this.index = new Map();
      [...CHARSET].forEach((ch, i) => this.index.set(ch, i));
      this.lineHeight = CELL_H + 2;
    }

    _sheet(color) {
      let c = this.tinted.get(color);
      if (!c) {
        c = document.createElement('canvas');
        c.width = this.image.width;
        c.height = this.image.height;
        const g = c.getContext('2d');
        g.drawImage(this.image, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = color;
        g.fillRect(0, 0, c.width, c.height);
        this.tinted.set(color, c);
      }
      return c;
    }

    /** Normalises text to the glyphs available in the font. */
    normalize(text) {
      return String(text).replace(/ß/g, 'SS').toUpperCase();
    }

    /** Width of a string in pixels at the given scale. */
    measure(text, scale = 1) {
      const n = [...this.normalize(text)].length;
      return n ? (n * CELL_W - 1) * scale : 0;
    }

    /**
     * Draws text.
     * @param {CanvasRenderingContext2D} ctx
     * @param {string} text
     * @param {number} x
     * @param {number} y  Top edge
     * @param {{color?:string, scale?:number, align?:'left'|'center'|'right', shadow?:string|null}} [o]
     * @returns {number} Width in pixels
     */
    draw(ctx, text, x, y, o = {}) {
      const scale = o.scale || 1;
      const str = [...this.normalize(text)];
      const w = this.measure(text, scale);
      let cx = Math.round(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x);
      const cy = Math.round(y);
      if (o.shadow) this._run(ctx, str, cx + scale, cy + scale, scale, o.shadow);
      this._run(ctx, str, cx, cy, scale, o.color || S.Config.COLORS.text);
      return w;
    }

    _run(ctx, chars, x, y, scale, color) {
      const sheet = this._sheet(color);
      for (const ch of chars) {
        const i = this.index.has(ch) ? this.index.get(ch) : this.index.get('?');
        if (ch !== ' ') {
          const sx = (i % COLS) * CELL_W, sy = Math.floor(i / COLS) * CELL_H;
          ctx.drawImage(sheet, sx, sy, CELL_W, CELL_H, x, y, CELL_W * scale, CELL_H * scale);
        }
        x += CELL_W * scale;
      }
    }

    /** Splits text into lines that fit into maxWidth pixels. */
    wrap(text, maxWidth, scale = 1) {
      const words = String(text).split(/\s+/);
      const lines = [];
      let line = '';
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (this.measure(test, scale) > maxWidth && line) {
          lines.push(line);
          line = w;
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);
      return lines;
    }
  }

  S.BitmapFont = BitmapFont;
})(window.Sokoban);
