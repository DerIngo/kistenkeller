/**
 * Overlay screens: pause menu, victory screen, controls help and a generic
 * yes/no confirmation. All are drawn on top of the screen below them.
 */
(function (S) {
  'use strict';

  const C = S.Config.COLORS;
  const W = S.Config.WIDTH, H = S.Config.HEIGHT;

  function dim(ctx) {
    ctx.fillStyle = C.overlay;
    ctx.fillRect(0, 0, W, H);
  }

  function menuSounds(app) {
    return {
      onMove: () => app.sound.play('move'),
      onSelect: () => app.sound.play('select'),
      onDenied: () => app.sound.play('locked'),
    };
  }

  /* ------------------------------------------------------------ pause -- */
  class PauseScreen {
    constructor(app, play) {
      this.app = app;
      this.play = play;
      this.opaque = false;
      this.menu = new S.Menu([
        { label: 'Weiter', action: () => this._resume() },
        { label: 'Neustart', action: () => { app.screens.pop(); play.restart(); } },
        { label: 'Levelauswahl', action: () => app.goLevelSelect(play.levelIndex) },
        { label: 'Steuerung', action: () => app.screens.push(new S.HelpScreen(app)) },
        { label: () => `Ton: ${app.sound.muted ? 'Aus' : 'An'}`, action: () => app.toggleMute() },
        { label: 'Titelbildschirm', action: () => app.goTitle() },
      ], menuSounds(app));
    }

    _resume() {
      this.app.screens.pop();
    }

    update(dt, input) {
      if (input.pressed('pause') || input.pressed('cancel')) {
        this.app.sound.play('back');
        this._resume();
        return;
      }
      if (input.pressed('mute')) this.app.toggleMute();
      this.menu.update(dt, input);
    }

    render(ctx) {
      const app = this.app;
      dim(ctx);
      const pw = 190, ph = 124, px = (W - pw) / 2, py = (H - ph) / 2;
      app.ui.panel(ctx, px, py, pw, ph);
      app.font.draw(ctx, 'Pause', W / 2, py + 10, { color: C.gold, scale: 2, align: 'center', shadow: '#000000' });
      this.menu.render(ctx, app.ui, W / 2, py + 34, { lineHeight: 14, width: pw - 20 });
      const pad = app.input.usingGamepad;
      app.ui.hints(ctx, W / 2, py + ph + 8, [
        { key: 'ESC', pad: 'B', label: 'Weiterspielen' },
      ], pad, 'center');
    }
  }

  /* ---------------------------------------------------------- victory -- */
  class VictoryScreen {
    /** @param {{index:number,moves:number,pushes:number,newBest:boolean,firstTime:boolean,best:object}} info */
    constructor(app, info) {
      this.app = app;
      this.info = info;
      this.opaque = false;
      this.time = 0;
      const hasNext = info.index + 1 < app.levels.count;
      this.allDone = app.levels.completedCount === app.levels.count;
      const items = [];
      if (hasNext) items.push({ label: 'Nächstes Level', action: () => app.startLevel(info.index + 1) });
      items.push({ label: 'Nochmal spielen', action: () => app.startLevel(info.index) });
      items.push({ label: 'Levelauswahl', action: () => app.goLevelSelect(Math.min(info.index + 1, app.levels.count - 1)) });
      this.menu = new S.Menu(items, menuSounds(app));
    }

    update(dt, input) {
      this.time += dt;
      this.menu.update(dt, input);
    }

    render(ctx) {
      const app = this.app, f = app.font, info = this.info;
      dim(ctx);
      const pw = 250, ph = 150, px = (W - pw) / 2, py = (H - ph) / 2 - 4;
      // Panel drops in from above.
      const k = S.util.easeOutQuad(Math.min(1, this.time / 0.35));
      const y = Math.round(py - (1 - k) * 60);
      ctx.globalAlpha = k;
      app.ui.panel(ctx, px, y, pw, ph, 'panelHi');
      const title = this.allDone && info.index === app.levels.count - 1 ? 'Meisterhaft!' : 'Geschafft!';
      f.draw(ctx, title, W / 2, y + 10, { color: C.goldLight, scale: 2, align: 'center', shadow: '#7a2a12' });
      f.draw(ctx, `Level ${info.index + 1} - ${app.levels.definitions[info.index].name}`, W / 2, y + 30, { color: C.text, align: 'center' });

      f.draw(ctx, 'Züge', W / 2 - 60, y + 46, { color: C.textDim, align: 'center' });
      f.draw(ctx, 'Pushes', W / 2 + 60, y + 46, { color: C.textDim, align: 'center' });
      f.draw(ctx, String(info.moves), W / 2 - 60, y + 56, { color: C.text, scale: 2, align: 'center', shadow: '#000000' });
      f.draw(ctx, String(info.pushes), W / 2 + 60, y + 56, { color: C.text, scale: 2, align: 'center', shadow: '#000000' });

      let note = `Bestwert: ${info.best.moves} / ${info.best.pushes}`;
      let color = C.textDim;
      if (info.newBest) { note = 'Neuer Bestwert!'; color = C.green; }
      else if (info.firstTime) { note = 'Level zum ersten Mal gelöst'; color = C.green; }
      if (this.allDone && info.index === app.levels.count - 1) { note = 'Alle Level gelöst - du bist Kellermeister!'; color = C.gold; }
      const blink = info.newBest ? Math.floor(this.time * 3) % 2 === 0 : true;
      if (blink) f.draw(ctx, note, W / 2, y + 78, { color, align: 'center' });

      this.menu.render(ctx, app.ui, W / 2, y + 96, { lineHeight: 14, width: pw - 30 });
      ctx.globalAlpha = 1;
    }
  }

  /* ------------------------------------------------------------- help -- */
  class HelpScreen {
    constructor(app) {
      this.app = app;
      this.opaque = false;
    }

    update(dt, input) {
      if (input.pressed('cancel') || input.pressed('confirm') || input.pressed('pause') || input.pointer.clicked) {
        this.app.sound.play('back');
        this.app.screens.pop();
      }
    }

    render(ctx) {
      const app = this.app, f = app.font, ui = app.ui;
      dim(ctx);
      const pw = 400, ph = 196, px = (W - pw) / 2, py = (H - ph) / 2;
      ui.panel(ctx, px, py, pw, ph);
      f.draw(ctx, 'Steuerung', W / 2, py + 10, { color: C.gold, scale: 2, align: 'center', shadow: '#000000' });

      const colK = px + 16, colP = px + pw / 2 + 8;
      f.draw(ctx, 'Tastatur', colK, py + 34, { color: C.cyan });
      f.draw(ctx, 'Gamepad', colP, py + 34, { color: C.cyan });
      const rows = [
        ['←↑→↓', 'Bewegen (auch WASD)', null, 'Stick / D-Pad: Bewegen'],
        ['Z', 'Rückgängig (auch U)', 'B', 'Rückgängig'],
        ['R', 'Level neu starten', 'Y', 'Level neu starten'],
        ['ESC', 'Pause-Menü (auch P)', 'START', 'Pause-Menü'],
        ['ENTER', 'Bestätigen (auch Leer)', 'A', 'Bestätigen'],
        ['M', 'Ton an/aus', null, ''],
      ];
      rows.forEach((r, i) => {
        const y = py + 50 + i * 14;
        ui.hint(ctx, colK, y, r[0], r[1], false, C.text);
        if (r[2]) ui.hint(ctx, colP, y, r[2], r[3], true, C.text);
        else if (r[3]) f.draw(ctx, r[3], colP, y, { color: C.text });
      });
      const rules = 'Schiebe alle Kisten auf die leuchtenden Runen. Kisten können nur geschoben werden - niemals gezogen.';
      f.wrap(rules, pw - 32).forEach((line, i) => {
        f.draw(ctx, line, W / 2, py + 142 + i * 10, { color: C.textDim, align: 'center' });
      });
      ui.hints(ctx, W / 2, py + ph - 16, [{ key: 'ESC', pad: 'B', label: 'Schließen' }], app.input.usingGamepad, 'center');
    }
  }

  /* ---------------------------------------------------------- confirm -- */
  class ConfirmScreen {
    constructor(app, question, onYes) {
      this.app = app;
      this.question = question;
      this.opaque = false;
      this.menu = new S.Menu([
        { label: 'Nein', action: () => app.screens.pop() },
        { label: 'Ja', action: () => { app.screens.pop(); onYes(); } },
      ], menuSounds(app));
    }

    update(dt, input) {
      if (input.pressed('cancel') || input.pressed('pause')) {
        this.app.sound.play('back');
        this.app.screens.pop();
        return;
      }
      this.menu.update(dt, input);
    }

    render(ctx) {
      const app = this.app;
      dim(ctx);
      const pw = 240, ph = 70, px = (W - pw) / 2, py = (H - ph) / 2;
      app.ui.panel(ctx, px, py, pw, ph, 'panelHi');
      app.font.draw(ctx, this.question, W / 2, py + 12, { color: C.text, align: 'center' });
      this.menu.render(ctx, app.ui, W / 2, py + 32, { lineHeight: 14, width: pw - 40 });
    }
  }

  S.PauseScreen = PauseScreen;
  S.VictoryScreen = VictoryScreen;
  S.HelpScreen = HelpScreen;
  S.ConfirmScreen = ConfirmScreen;
})(window.Sokoban);
