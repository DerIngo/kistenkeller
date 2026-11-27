/**
 * Screen stack with fade transitions.
 *
 * Screens are simple objects implementing:
 *   enter()            called when the screen becomes part of the stack
 *   exit()             called when removed
 *   update(dt, input)  only the TOP screen receives updates/input
 *   render(ctx)        screens are drawn bottom-up, starting at the topmost
 *                      screen whose `opaque` flag is true
 * Overlays (pause, victory, help) are pushed on top of the play screen, so
 * the level stays visible behind them without any special casing.
 */
(function (S) {
  'use strict';

  const FADE = 0.18;

  class ScreenManager {
    constructor() {
      this.stack = [];
      this.fade = 0;          // 0 = fully visible, 1 = black
      this.fadeDir = 0;       // -1 fading in, +1 fading out
      this.pendingSwitch = null;
    }

    get top() {
      return this.stack[this.stack.length - 1] || null;
    }

    push(screen) {
      this.stack.push(screen);
      screen.enter && screen.enter();
    }

    pop() {
      const s = this.stack.pop();
      if (s && s.exit) s.exit();
      return s;
    }

    /** Replaces the whole stack immediately. */
    set(screen) {
      while (this.stack.length) this.pop();
      this.push(screen);
    }

    /** Fades to black, runs `fn` (which usually calls set/push), fades back in. */
    transition(fn) {
      if (this.fadeDir === 1) return;
      this.pendingSwitch = fn;
      this.fadeDir = 1;
    }

    get busy() {
      return this.fadeDir !== 0;
    }

    update(dt, input) {
      if (this.fadeDir !== 0) {
        this.fade += (this.fadeDir * dt) / FADE;
        if (this.fadeDir === 1 && this.fade >= 1) {
          this.fade = 1;
          const fn = this.pendingSwitch;
          this.pendingSwitch = null;
          if (fn) fn();
          this.fadeDir = -1;
        } else if (this.fadeDir === -1 && this.fade <= 0) {
          this.fade = 0;
          this.fadeDir = 0;
        }
        input.consume(); // no input while fading
      }
      const top = this.top;
      if (top) top.update(dt, input);
    }

    render(ctx) {
      let start = 0;
      for (let i = this.stack.length - 1; i >= 0; i--) {
        if (this.stack[i].opaque) { start = i; break; }
      }
      for (let i = start; i < this.stack.length; i++) this.stack[i].render(ctx, i === this.stack.length - 1);
      if (this.fade > 0) {
        ctx.fillStyle = `rgba(0,0,0,${S.util.clamp(this.fade, 0, 1)})`;
        ctx.fillRect(0, 0, S.Config.WIDTH, S.Config.HEIGHT);
      }
    }
  }

  S.ScreenManager = ScreenManager;
})(window.Sokoban);
