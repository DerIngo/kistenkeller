/**
 * Title screen with logo and main menu.
 */
(function (S) {
  'use strict';

  const C = S.Config.COLORS;

  class TitleScreen {
    constructor(app) {
      this.app = app;
      this.opaque = true;
      this.time = 0;
      const snd = app.sound;
      this.menu = new S.Menu(
        [
          { label: () => (app.levels.getSession() ? 'Fortsetzen' : 'Spielen'), action: () => this._play() },
          { label: 'Levelauswahl', action: () => app.goLevelSelect() },
          { label: 'Steuerung', action: () => app.screens.push(new S.HelpScreen(app)) },
          { label: () => `Ton: ${app.sound.muted ? 'Aus' : 'An'}`, action: () => app.toggleMute() },
          {
            label: 'Fortschritt löschen',
            enabled: () => app.levels.completedCount > 0 || !!app.levels.getSession(),
            action: () => app.screens.push(new S.ConfirmScreen(app, 'Gesamten Fortschritt löschen?', () => {
              app.store.reset();
              app.toast('Fortschritt gelöscht');
            })),
          },
        ],
        { onMove: () => snd.play('move'), onSelect: () => snd.play('select'), onDenied: () => snd.play('locked') },
      );
    }

    enter() {
      this.menu.index = 0;
    }

    _play() {
      const app = this.app;
      const session = app.levels.getSession();
      if (session) app.startLevel(session.index, session.lurd);
      else app.startLevel(app.levels.firstOpenIndex());
    }

    update(dt, input) {
      this.time += dt;
      this.app.backdrop.update(dt);
      if (input.pressed('mute')) this.app.toggleMute();
      this.menu.update(dt, input);
    }

    render(ctx) {
      const app = this.app;
      const W = S.Config.WIDTH, H = S.Config.HEIGHT;
      app.backdrop.render(ctx, 0.5);

      // Logo gently floating.
      const logo = app.images.logo;
      const ly = 28 + Math.round(Math.sin(this.time * 1.6) * 2);
      ctx.drawImage(logo, Math.round((W - logo.width) / 2), ly);
      app.font.draw(ctx, 'Ein Sokoban-Abenteuer in der Tiefe', W / 2, ly + logo.height + 6,
        { color: C.textDim, align: 'center', shadow: '#000000' });

      const pw = 200, ph = 92, px = (W - pw) / 2, py = 112;
      app.ui.panel(ctx, px, py, pw, ph);
      this.menu.render(ctx, app.ui, W / 2, py + 12, { lineHeight: 15, width: pw - 20 });

      const done = app.levels.completedCount, total = app.levels.count;
      const label = `${done} / ${total} gelöst`;
      const lw = app.font.measure(label) + 12;
      S.Assets.drawUi(ctx, app.images, 'star', Math.round(W / 2 - lw / 2), py + ph + 8);
      app.font.draw(ctx, label, W / 2 - lw / 2 + 12, py + ph + 8, { color: C.gold, shadow: '#000000' });

      const pad = app.input.usingGamepad;
      app.ui.hints(ctx, W / 2, H - 14, [
        { key: '↑↓', pad: 'A', label: pad ? 'Bestätigen' : 'Wählen' },
        ...(pad ? [] : [{ key: 'ENTER', label: 'Bestätigen' }]),
      ], pad, 'center');
      app.font.draw(ctx, `v${S.Config.VERSION}`, W - 4, H - 12, { color: C.textDark, align: 'right' });
    }
  }

  S.TitleScreen = TitleScreen;
})(window.Sokoban);
