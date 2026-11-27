/**
 * The in-game screen: connects input, game rules, animation and rendering.
 *
 * Rules are applied instantly in SokobanGame; this screen only animates the
 * visual positions towards the logical ones. A single direction may be
 * queued while an animation is running, which makes held keys and quick
 * taps feel responsive without ever skipping or losing a step.
 */
(function (S) {
  'use strict';

  const C = S.Config.COLORS;
  const CFG = S.Config;
  const T = S.Assets.TILE;

  class PlayScreen {
    constructor(app) {
      this.app = app;
      this.opaque = true;
      this.renderer = new S.LevelRenderer(app.images);
      this.time = 0;
      this.levelIndex = 0;
      this.game = null;
      this.particles = [];
    }

    /** Loads a level and optionally replays a saved LURD history. */
    load(index, lurd = '') {
      const app = this.app;
      this.levelIndex = index;
      this.level = app.levels.get(index);
      this.game = new S.SokobanGame(this.level);
      if (lurd && !this.game.replay(lurd)) this.game.reset();
      if (this.game.isSolved()) this.game.reset();
      this.renderer.setLevel(this.level, {
        x: 4, y: CFG.HUD_TOP + 2, w: CFG.WIDTH - 8, h: CFG.HEIGHT - CFG.HUD_TOP - CFG.HUD_BOTTOM - 4,
      });
      this.anim = null;
      this.queuedDir = null;
      this.victoryTimer = -1;
      this.stepParity = false;
      this.particles = [];
      this.bannerTime = 0;
    }

    update(dt, input) {
      const app = this.app;
      this.time += dt;
      this.bannerTime += dt;
      this._updateParticles(dt);

      if (this.victoryTimer >= 0) {
        this._advanceAnim(dt);
        this.victoryTimer += dt;
        if (this.victoryTimer >= CFG.VICTORY_DELAY && app.screens.top === this) {
          app.screens.push(new S.VictoryScreen(app, this.victoryInfo));
        }
        return;
      }

      if (input.pressed('pause')) {
        app.sound.play('select');
        app.screens.push(new S.PauseScreen(app, this));
        return;
      }
      if (input.pressed('mute')) app.toggleMute();
      if (input.pressed('restart')) { this.restart(); return; }
      if (input.pressed('undo')) { this.undo(); return; }

      const dir = input.direction();
      if (dir) {
        if (this.anim) this.queuedDir = dir;
        else this._step(dir);
      }
      this._advanceAnim(dt);
    }

    _advanceAnim(dt) {
      if (!this.anim) return;
      this.anim.t += dt / this.anim.duration;
      if (this.anim.t >= 1) {
        this.anim = null;
        if (this.queuedDir && this.victoryTimer < 0) {
          const d = this.queuedDir;
          this.queuedDir = null;
          this._step(d);
        }
      }
    }

    _step(dir) {
      const app = this.app, game = this.game;
      const rec = game.move(dir);
      if (!rec) {
        app.sound.play('bump');
        return;
      }
      this.stepParity = !this.stepParity;
      if (this.bannerTime < 1.6) this.bannerTime = 1.6; // fade the level banner once the player moves
      const p = game.player;
      this.anim = {
        t: 0,
        duration: CFG.STEP_DURATION,
        player: { fx: rec.from.x, fy: rec.from.y, tx: p.x, ty: p.y },
        box: null,
      };
      if (rec.pushed) {
        const b = game.boxes[rec.boxId];
        this.anim.box = { id: b.id, fx: b.x - dir.dx, fy: b.y - dir.dy, tx: b.x, ty: b.y };
        if (this.level.isGoal(b.x, b.y)) {
          app.sound.play('goal');
          this._burst(b.x, b.y, [C.cyan, C.goldLight, '#ffffff'], 14);
        } else {
          app.sound.play('push');
        }
      } else {
        app.sound.play('step');
      }

      if (game.isSolved()) {
        this.victoryTimer = 0;
        this.queuedDir = null;
        const result = app.levels.recordCompletion(this.levelIndex, game.moves, game.pushes);
        this.victoryInfo = { index: this.levelIndex, moves: game.moves, pushes: game.pushes, ...result };
        app.sound.play('win');
        for (const b of game.boxes) this._burst(b.x, b.y, [C.gold, C.goldLight, C.cyan], 10);
      } else {
        app.levels.saveSession(this.levelIndex, game.toLurd());
      }
    }

    undo() {
      const app = this.app, game = this.game;
      if (this.victoryTimer >= 0) return;
      this.queuedDir = null;
      const before = { x: game.player.x, y: game.player.y };
      const rec = game.undo();
      if (!rec) return;
      app.sound.play('undo');
      this.anim = {
        t: 0,
        duration: CFG.STEP_DURATION * 0.8,
        player: { fx: before.x, fy: before.y, tx: game.player.x, ty: game.player.y },
        box: null,
      };
      if (rec.pushed) {
        const b = game.boxes[rec.boxId];
        this.anim.box = { id: b.id, fx: b.x + rec.dir.dx, fy: b.y + rec.dir.dy, tx: b.x, ty: b.y };
      }
      app.levels.saveSession(this.levelIndex, game.toLurd());
    }

    restart() {
      if (this.game.moves === 0 && this.victoryTimer < 0) return;
      this.app.sound.play('restart');
      this.load(this.levelIndex);
      this.bannerTime = 10; // don't show the level banner again
      this.app.levels.saveSession(this.levelIndex, '');
    }

    /* ------------------------------------------------------------ effects */

    _burst(tx, ty, colors, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, sp = 20 + Math.random() * 40;
        this.particles.push({
          x: (tx + 0.5) * T, y: (ty + 0.5) * T,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20,
          life: 0.5 + Math.random() * 0.5, age: 0,
          color: colors[i % colors.length],
        });
      }
    }

    _updateParticles(dt) {
      for (const p of this.particles) {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 60 * dt;
      }
      this.particles = this.particles.filter((p) => p.age < p.life);
    }

    /* ------------------------------------------------------------ render */

    _view() {
      const game = this.game;
      const boxes = new Map();
      let player = game.player;
      let frame = 0;
      if (this.anim) {
        const e = S.util.easeOutQuad(Math.min(1, this.anim.t));
        const a = this.anim.player;
        player = { x: S.util.lerp(a.fx, a.tx, e), y: S.util.lerp(a.fy, a.ty, e) };
        if (this.anim.box) {
          const b = this.anim.box;
          boxes.set(b.id, { x: S.util.lerp(b.fx, b.tx, e), y: S.util.lerp(b.fy, b.ty, e) });
        }
        frame = this.stepParity ? 1 : 2;
      }
      return { player, boxes, facing: game.facing, frame, time: this.time, hidePlayer: false };
    }

    render(ctx) {
      const app = this.app;
      ctx.fillStyle = C.background;
      ctx.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT);
      this.renderer.draw(ctx, this.game, this._view());
      this._renderParticles(ctx);
      ctx.drawImage(app.vignette, 0, 0);
      this._renderHud(ctx);
      this._renderBanner(ctx);
    }

    _renderParticles(ctx) {
      const r = this.renderer, s = r.scale;
      for (const p of this.particles) {
        ctx.globalAlpha = 1 - p.age / p.life;
        ctx.fillStyle = p.color;
        ctx.fillRect(r.snap(r.offsetX + Math.floor(p.x) * s), r.snap(r.offsetY + Math.floor(p.y) * s), s, s);
      }
      ctx.globalAlpha = 1;
    }

    _renderHud(ctx) {
      const app = this.app, f = app.font, g = this.game;
      const W = CFG.WIDTH, H = CFG.HEIGHT;
      ctx.fillStyle = C.hudBar;
      ctx.fillRect(0, 0, W, CFG.HUD_TOP);
      ctx.fillRect(0, H - CFG.HUD_BOTTOM, W, CFG.HUD_BOTTOM);
      ctx.fillStyle = '#3a3150';
      ctx.fillRect(0, CFG.HUD_TOP, W, 1);
      ctx.fillRect(0, H - CFG.HUD_BOTTOM - 1, W, 1);

      f.draw(ctx, `Level ${S.util.pad(this.levelIndex + 1, 2)}`, 6, 5, { color: C.gold });
      f.draw(ctx, this.level.name, 62, 5, { color: C.text });

      const stats = `Züge ${S.util.pad(g.moves, 4)}   Pushes ${S.util.pad(g.pushes, 4)}`;
      const right = W - 6;
      const boxes = `${g.boxesOnGoals}/${g.boxes.length}`;
      const bw = f.measure(boxes);
      f.draw(ctx, boxes, right, 5, { color: g.isSolved() ? C.green : C.cyan, align: 'right' });
      S.Assets.drawTile(ctx, app.images, S.Assets.TILES.boxOnGoal, right - bw - 18, 1);
      f.draw(ctx, stats, right - bw - 24, 5, { color: C.text, align: 'right' });

      const pad = app.input.usingGamepad;
      app.ui.hints(ctx, W / 2, H - 11, [
        { key: pad ? '' : 'WASD', pad: '', label: pad ? '' : 'Bewegen' },
        { key: 'Z', pad: 'B', label: 'Rückgängig' },
        { key: 'R', pad: 'Y', label: 'Neustart' },
        { key: 'ESC', pad: 'START', label: 'Pause' },
      ].filter((h) => (pad ? h.pad : h.key)), pad, 'center');
    }

    /** Level name banner that fades out after the level starts. */
    _renderBanner(ctx) {
      const t = this.bannerTime;
      if (t > 2.2) return;
      const a = t < 1.6 ? 1 : 1 - (t - 1.6) / 0.6;
      const app = this.app, W = CFG.WIDTH;
      ctx.globalAlpha = a;
      const w = 240, h = 34, x = (W - w) / 2, y = 40;
      app.ui.panel(ctx, x, y, w, h, 'panelDark');
      app.font.draw(ctx, `Level ${this.levelIndex + 1}`, W / 2, y + 7, { color: C.gold, align: 'center' });
      app.font.draw(ctx, this.level.name, W / 2, y + 19, { color: C.text, align: 'center' });
      ctx.globalAlpha = 1;
    }
  }

  S.PlayScreen = PlayScreen;
})(window.Sokoban);
