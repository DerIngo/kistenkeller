/**
 * Level selection grid with lock/solved state and best scores.
 */
(function (S) {
  'use strict';

  const C = S.Config.COLORS;
  const COLS = 5;
  const TW = 64, TH = 28, GAP_X = 8, GAP_Y = 5;

  class LevelSelectScreen {
    constructor(app, selected = 0) {
      this.app = app;
      this.opaque = true;
      this.index = selected;
      this.time = 0;
      this.rects = [];
    }

    enter() {
      this.index = S.util.clamp(this.index, 0, this.app.levels.count - 1);
    }

    update(dt, input) {
      const app = this.app;
      this.time += dt;
      app.backdrop.update(dt);
      const n = app.levels.count;
      const before = this.index;
      const dir = input.direction();
      if (dir) {
        let i = this.index;
        if (dir === S.Dir.LEFT) i -= 1;
        if (dir === S.Dir.RIGHT) i += 1;
        if (dir === S.Dir.UP) i -= COLS;
        if (dir === S.Dir.DOWN) i += COLS;
        if (i >= 0 && i < n) this.index = i;
      }
      let clicked = false;
      const p = input.pointer;
      if (p.inside && (p.moved || p.clicked)) {
        const hit = this.rects.findIndex((r) => p.x >= r.x && p.x < r.x + TW && p.y >= r.y && p.y < r.y + TH);
        if (hit >= 0) { this.index = hit; clicked = p.clicked; }
      }
      if (this.index !== before) app.sound.play('move');

      if (input.pressed('confirm') || clicked) {
        if (app.levels.isUnlocked(this.index)) {
          app.sound.play('select');
          app.startLevel(this.index);
        } else {
          app.sound.play('locked');
          app.toast('Noch gesperrt - löse weitere Level');
        }
      } else if (input.pressed('cancel') || input.pressed('pause')) {
        app.sound.play('back');
        app.goTitle();
      }
    }

    render(ctx) {
      const app = this.app, f = app.font, lv = app.levels;
      const W = S.Config.WIDTH, H = S.Config.HEIGHT;
      app.backdrop.render(ctx, 0.7);

      f.draw(ctx, 'Levelauswahl', W / 2, 8, { color: C.gold, scale: 2, align: 'center', shadow: '#000000' });

      const gridW = COLS * TW + (COLS - 1) * GAP_X;
      const x0 = Math.round((W - gridW) / 2), y0 = 30;
      this.rects = [];
      for (let i = 0; i < lv.count; i++) {
        const x = x0 + (i % COLS) * (TW + GAP_X);
        const y = y0 + Math.floor(i / COLS) * (TH + GAP_Y);
        this.rects.push({ x, y });
        const unlocked = lv.isUnlocked(i), done = lv.isCompleted(i), sel = i === this.index;
        app.ui.panel(ctx, x, y, TW, TH, sel ? 'panelHi' : unlocked ? 'panel' : 'panelDark');
        const num = S.util.pad(i + 1, 2);
        if (unlocked) {
          f.draw(ctx, num, x + TW / 2, y + 7, { scale: 2, align: 'center', color: sel ? C.goldLight : C.text, shadow: '#000000' });
          S.Assets.drawUi(ctx, app.images, done ? 'star' : 'starEmpty', x + TW - 14, y + 6);
        } else {
          f.draw(ctx, num, x + TW / 2 + 5, y + 7, { scale: 2, align: 'center', color: C.textDark });
          S.Assets.drawUi(ctx, app.images, 'lock', x + 7, y + 10);
        }
      }

      // Info panel for the selected level.
      const iy = y0 + 5 * (TH + GAP_Y) + 2, ih = H - iy - 20;
      app.ui.panel(ctx, x0, iy, gridW, ih, 'panelDark');
      const i = this.index, def = lv.definitions[i];
      if (lv.isUnlocked(i)) {
        f.draw(ctx, `Level ${i + 1}: ${def.name}`, x0 + 10, iy + 8, { color: C.gold });
        f.wrap(def.concept, gridW - 20).slice(0, 2).forEach((line, k) => {
          f.draw(ctx, line, x0 + 10, iy + 19 + k * 9, { color: C.textDim });
        });
        const best = lv.best(i);
        const bestText = best ? `Bestwert: ${best.moves} Züge / ${best.pushes} Pushes` : 'Noch nicht gelöst';
        f.draw(ctx, bestText, x0 + 10, iy + 39, { color: best ? C.green : C.textDark });
      } else {
        f.draw(ctx, `Level ${i + 1}: gesperrt`, x0 + 10, iy + 8, { color: C.textDark });
        f.draw(ctx, 'Löse weitere Level, um es freizuschalten.', x0 + 10, iy + 20, { color: C.textDark });
      }

      const pad = app.input.usingGamepad;
      app.ui.hints(ctx, W / 2, H - 13, [
        { key: '←↑→↓', pad: 'A', label: pad ? 'Spielen' : 'Wählen' },
        ...(pad ? [] : [{ key: 'ENTER', label: 'Spielen' }]),
        { key: 'ESC', pad: 'B', label: 'Zurück' },
      ], pad, 'center');
    }
  }

  S.LevelSelectScreen = LevelSelectScreen;
})(window.Sokoban);
