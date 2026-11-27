/**
 * Reusable UI building blocks drawn on the canvas: 9-slice panels, button
 * hints (keyboard or gamepad glyphs) and a navigable menu widget.
 */
(function (S) {
  'use strict';

  const C = S.Config.COLORS;
  const EDGE = 6; // corner size of the 9-slice panels

  class UiKit {
    constructor(images, font) {
      this.images = images;
      this.font = font;
    }

    /** Draws a 9-slice panel. variant: 'panel' | 'panelHi' | 'panelDark' */
    panel(ctx, x, y, w, h, variant = 'panel') {
      const [sx, sy, sw, sh] = S.Assets.UI[variant];
      const img = this.images.ui;
      const e = EDGE, mw = sw - 2 * e, mh = sh - 2 * e;
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      const iw = w - 2 * e, ih = h - 2 * e;
      // corners
      ctx.drawImage(img, sx, sy, e, e, x, y, e, e);
      ctx.drawImage(img, sx + sw - e, sy, e, e, x + w - e, y, e, e);
      ctx.drawImage(img, sx, sy + sh - e, e, e, x, y + h - e, e, e);
      ctx.drawImage(img, sx + sw - e, sy + sh - e, e, e, x + w - e, y + h - e, e, e);
      // edges
      ctx.drawImage(img, sx + e, sy, mw, e, x + e, y, iw, e);
      ctx.drawImage(img, sx + e, sy + sh - e, mw, e, x + e, y + h - e, iw, e);
      ctx.drawImage(img, sx, sy + e, e, mh, x, y + e, e, ih);
      ctx.drawImage(img, sx + sw - e, sy + e, e, mh, x + w - e, y + e, e, ih);
      // centre
      ctx.drawImage(img, sx + e, sy + e, mw, mh, x + e, y + e, iw, ih);
    }

    /**
     * Draws a control hint like "[B] Rückgängig" and returns its width.
     * @param {string} glyph  'A' | 'B' | 'Y' | 'X' | 'START' or a keyboard label
     * @param {boolean} usePad  Draw gamepad button glyphs instead of key caps
     */
    hint(ctx, x, y, glyph, label, usePad = false, color = C.textDim) {
      const f = this.font;
      let w = 0;
      const pad = { A: 'btnA', B: 'btnB', Y: 'btnY', X: 'btnX', START: 'btnStart' }[glyph];
      if (pad && usePad) {
        S.Assets.drawUi(ctx, this.images, pad, x, y - 1);
        w = S.Assets.UI[pad][2];
      } else {
        const tw = f.measure(glyph);
        const kw = Math.max(9, tw + 4);
        this.keyCap(ctx, x, y - 1, kw);
        f.draw(ctx, glyph, x + kw / 2 + 0.5, y, { color: C.text, align: 'center' });
        w = kw;
      }
      w += 3;
      w += f.draw(ctx, label, x + w, y, { color });
      return w;
    }

    /** Scalable keyboard key cap. */
    keyCap(ctx, x, y, w) {
      const [sx, sy] = S.Assets.UI.keyCap;
      const img = this.images.ui;
      ctx.drawImage(img, sx, sy, 3, 9, x, y, 3, 9);
      ctx.drawImage(img, sx + 3, sy, 3, 9, x + 3, y, w - 6, 9);
      ctx.drawImage(img, sx + 6, sy, 3, 9, x + w - 3, y, 3, 9);
    }

    /**
     * Draws a row of hints. `items` = [{key, pad, label}]; picks keyboard or
     * gamepad glyphs based on the last used device.
     * @returns {number} total width
     */
    hints(ctx, x, y, items, usingPad, align = 'left') {
      const gap = 10;
      // measure first for alignment
      const widths = items.map((it) => this._hintWidth(usingPad ? it.pad : it.key, it.label, usingPad));
      const total = widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
      let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
      items.forEach((it, i) => {
        this.hint(ctx, Math.round(cx), y, usingPad ? it.pad : it.key, it.label, usingPad);
        cx += widths[i] + gap;
      });
      return total;
    }

    _hintWidth(glyph, label, usePad) {
      const pad = { A: 9, B: 9, Y: 9, X: 9, START: 15 }[glyph];
      const gw = usePad && pad ? pad : Math.max(9, this.font.measure(glyph) + 4);
      return gw + 3 + this.font.measure(label);
    }
  }

  /**
   * Vertical menu with keyboard/gamepad/mouse navigation.
   * Items: { label: string | () => string, action: () => void, enabled?: () => boolean }
   */
  class Menu {
    constructor(items, { onMove, onSelect, onDenied } = {}) {
      this.items = items;
      this.index = 0;
      this.rects = [];
      this.onMove = onMove;
      this.onSelect = onSelect;
      this.onDenied = onDenied;
      this.time = 0;
    }

    label(item) {
      return typeof item.label === 'function' ? item.label() : item.label;
    }

    isEnabled(item) {
      return !item.enabled || item.enabled();
    }

    /** Processes input; returns true if an item was activated. */
    update(dt, input) {
      this.time += dt;
      const n = this.items.length;
      if (input.pressed('up')) { this.index = (this.index - 1 + n) % n; this.onMove && this.onMove(); }
      if (input.pressed('down')) { this.index = (this.index + 1) % n; this.onMove && this.onMove(); }
      const p = input.pointer;
      let clicked = false;
      if (p.inside && (p.moved || p.clicked)) {
        const hit = this.rects.findIndex((r) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h);
        if (hit >= 0) {
          if (hit !== this.index) { this.index = hit; this.onMove && this.onMove(); }
          clicked = p.clicked;
        }
      }
      if (input.pressed('confirm') || clicked) {
        const item = this.items[this.index];
        if (this.isEnabled(item)) {
          this.onSelect && this.onSelect();
          item.action();
          return true;
        }
        this.onDenied && this.onDenied();
      }
      return false;
    }

    /** Renders the items centred on cx starting at y. */
    render(ctx, ui, cx, y, { lineHeight = 14, width = 160 } = {}) {
      const f = ui.font;
      this.rects = [];
      this.items.forEach((item, i) => {
        const selected = i === this.index;
        const enabled = this.isEnabled(item);
        const iy = y + i * lineHeight;
        const color = !enabled ? C.textDark : selected ? C.goldLight : C.text;
        f.draw(ctx, this.label(item), cx, iy, { color, align: 'center', shadow: '#000000' });
        if (selected) {
          const tw = f.measure(this.label(item));
          const bob = Math.round(Math.sin(this.time * 8) * 1.5);
          S.Assets.drawUi(ctx, ui.images, 'cursor', Math.round(cx - tw / 2 - 12 + bob), iy);
          ctx.save();
          ctx.translate(Math.round(cx + tw / 2 + 12 - bob), iy);
          ctx.scale(-1, 1);
          S.Assets.drawUi(ctx, ui.images, 'cursor', 0, 0);
          ctx.restore();
        }
        this.rects.push({ x: cx - width / 2, y: iy - 3, w: width, h: lineHeight });
      });
    }
  }

  S.UiKit = UiKit;
  S.Menu = Menu;
})(window.Sokoban);
