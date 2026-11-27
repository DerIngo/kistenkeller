/**
 * Application bootstrap and main loop.
 *
 * Owns the shared services (input, sound, save data, levels, UI kit) and the
 * screen stack, and drives everything with requestAnimationFrame. Screens
 * receive the App instance and use its navigation helpers, so no screen
 * needs to know how any other screen is constructed.
 */
(function (S) {
  'use strict';

  const CFG = S.Config;

  class App {
    constructor(canvas, images) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.ctx.imageSmoothingEnabled = false;
      this.images = images;

      this.store = new S.SaveStore(CFG.STORAGE_KEY);
      this.levels = new S.LevelManager(S.LEVELS, this.store);
      this.input = new S.InputManager(canvas);
      this.sound = new S.Sound(this.store.data.settings.muted);
      this.font = new S.BitmapFont(images.font);
      this.ui = new S.UiKit(images, this.font);
      this.screens = new S.ScreenManager();
      this.backdrop = new S.Backdrop(images);
      this.vignette = this._makeVignette();

      this.playScreen = new S.PlayScreen(this);
      this.titleScreen = new S.TitleScreen(this);

      this.toastText = '';
      this.toastTime = 0;
      this.showFps = false;
      this.fps = 60;
      this.lastTime = 0;

      this.input.onNotice((msg) => this.toast(msg));
      if (!this.store.available) this.toast('Speichern nicht möglich (LocalStorage gesperrt)');

      window.addEventListener('resize', () => this._fit());
      this._fit();
      this.screens.set(this.titleScreen);
    }

    /* ------------------------------------------------------ navigation -- */

    goTitle() {
      this.screens.transition(() => this.screens.set(this.titleScreen));
    }

    goLevelSelect(index) {
      const sel = index !== undefined ? index : this.levels.firstOpenIndex();
      this.screens.transition(() => this.screens.set(new S.LevelSelectScreen(this, sel)));
    }

    /** Starts (or resumes, if `lurd` is given) a level. */
    startLevel(index, lurd = '') {
      this.screens.transition(() => {
        this.playScreen.load(index, lurd);
        this.levels.saveSession(index, this.playScreen.game.toLurd());
        this.screens.set(this.playScreen);
      });
    }

    toggleMute() {
      const muted = !this.sound.muted;
      this.sound.setMuted(muted);
      this.store.data.settings.muted = muted;
      this.store.save();
      this.toast(muted ? 'Ton aus' : 'Ton an');
    }

    toast(text) {
      this.toastText = text;
      this.toastTime = 2.4;
    }

    /* ------------------------------------------------------------ loop -- */

    start() {
      const frame = (now) => {
        const dt = this.lastTime ? Math.min(0.05, (now - this.lastTime) / 1000) : 1 / 60;
        this.lastTime = now;
        this._tick(dt);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }

    _tick(dt) {
      if (dt > 0) this.fps += (1 / dt - this.fps) * 0.05;
      this.input.update(dt);
      if (this.input.pressed('fps')) this.showFps = !this.showFps;
      this.screens.update(dt, this.input);
      if (this.toastTime > 0) this.toastTime -= dt;

      const ctx = this.ctx;
      this.screens.render(ctx);
      this._renderToast(ctx);
      if (this.showFps) {
        this.font.draw(ctx, `${Math.round(this.fps)} FPS`, CFG.WIDTH - 4, CFG.HUD_TOP + 4, { color: '#7ed36a', align: 'right', shadow: '#000000' });
      }
    }

    _renderToast(ctx) {
      if (this.toastTime <= 0) return;
      const a = Math.min(1, this.toastTime / 0.3);
      const w = this.font.measure(this.toastText) + 20, h = 18;
      const x = Math.round((CFG.WIDTH - w) / 2), y = CFG.HEIGHT - 44;
      ctx.globalAlpha = a;
      this.ui.panel(ctx, x, y, w, h, 'panelDark');
      this.font.draw(ctx, this.toastText, CFG.WIDTH / 2, y + 6, { color: CFG.COLORS.goldLight, align: 'center' });
      ctx.globalAlpha = 1;
    }

    /* ---------------------------------------------------------- helpers -- */

    /**
     * Sizes the canvas backing store in *device* pixels (an integer multiple
     * of the virtual 480x270 resolution) and maps virtual coordinates onto it
     * with a transform. UI code keeps using virtual coordinates, while the
     * level renderer may pick any zoom that is an integer in device pixels.
     */
    _fit() {
      const dpr = window.devicePixelRatio || 1;
      const availW = window.innerWidth * dpr, availH = window.innerHeight * dpr;
      const k = Math.max(1, Math.floor(Math.min(availW / CFG.WIDTH, availH / CFG.HEIGHT)));
      this.canvas.width = CFG.WIDTH * k;
      this.canvas.height = CFG.HEIGHT * k;
      // CSS size: exact device-pixel match, shrunk only if the window is tiny.
      const cssScale = Math.min(k / dpr, window.innerWidth / CFG.WIDTH, window.innerHeight / CFG.HEIGHT);
      this.canvas.style.width = `${Math.floor(CFG.WIDTH * cssScale)}px`;
      this.canvas.style.height = `${Math.floor(CFG.HEIGHT * cssScale)}px`;
      // Resizing resets the context state.
      this.ctx.setTransform(k, 0, 0, k, 0, 0);
      this.ctx.imageSmoothingEnabled = false;
      S.display.scale = k;
    }

    _makeVignette() {
      const c = document.createElement('canvas');
      c.width = CFG.WIDTH;
      c.height = CFG.HEIGHT;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(CFG.WIDTH / 2, CFG.HEIGHT / 2, CFG.HEIGHT * 0.35, CFG.WIDTH / 2, CFG.HEIGHT / 2, CFG.WIDTH * 0.62);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.6)');
      g.fillStyle = grad;
      g.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT);
      return c;
    }
  }

  async function boot() {
    const canvas = document.getElementById('game');
    const status = document.getElementById('status');
    try {
      const images = await S.Assets.loadAll();
      const app = new App(canvas, images);
      status.remove();
      canvas.hidden = false;
      canvas.focus();
      app.start();
      S.app = app; // handy for debugging in the browser console
    } catch (err) {
      console.error(err);
      status.textContent = `Fehler beim Starten: ${err.message}`;
      status.classList.add('error');
    }
  }

  S.App = App;
  window.addEventListener('DOMContentLoaded', boot);
})(window.Sokoban);
