/**
 * Decorative dungeon backdrop for the menu screens: a large hall rendered
 * with the regular level renderer, darkened, with floating dust motes.
 */
(function (S) {
  'use strict';

  const W = 30, H = 17;

  /** Builds the decorative hall as XSB rows (satisfies the level parser rules). */
  function buildHallMap() {
    const rows = [];
    for (let y = 0; y < H; y++) {
      let r = '';
      for (let x = 0; x < W; x++) {
        const border = x === 0 || y === 0 || x === W - 1 || y === H - 1;
        const pillar = (x % 7 === 3) && (y % 5 === 2 || y % 5 === 3) && y < H - 2;
        r += border || pillar ? '#' : ' ';
      }
      rows.push(r.split(''));
    }
    // Crates resting on runes, a few loose crates and matching runes.
    const put = (x, y, ch) => { rows[y][x] = ch; };
    [[5, 5], [12, 11], [20, 4], [26, 12], [8, 13]].forEach(([x, y]) => put(x, y, '*'));
    [[15, 7], [22, 9], [6, 10]].forEach(([x, y]) => put(x, y, '$'));
    [[18, 13], [2, 4], [27, 3]].forEach(([x, y]) => put(x, y, '.'));
    put(14, 14, '@');
    return rows.map((r) => r.join(''));
  }

  class Backdrop {
    constructor(images) {
      const level = S.LevelParser.parse({ id: '_hall', name: 'hall', map: buildHallMap() });
      this.game = new S.SokobanGame(level);
      this.renderer = new S.LevelRenderer(images);
      this.renderer.setLevel(level, { x: 0, y: 0, w: S.Config.WIDTH, h: S.Config.HEIGHT }, { fixedScale: 1 });
      this.motes = [];
      for (let i = 0; i < 40; i++) this.motes.push(this._mote(true));
      this.time = 0;
    }

    _mote(randomY) {
      return {
        x: Math.random() * S.Config.WIDTH,
        y: randomY ? Math.random() * S.Config.HEIGHT : S.Config.HEIGHT + 4,
        vy: -(3 + Math.random() * 8),
        vx: (Math.random() - 0.5) * 4,
        a: 0.2 + Math.random() * 0.5,
      };
    }

    update(dt) {
      this.time += dt;
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        m.x += (m.vx + Math.sin(this.time + i) * 2) * dt;
        m.y += m.vy * dt;
        if (m.y < -4) this.motes[i] = this._mote(false);
      }
    }

    render(ctx, darkness = 0.55) {
      ctx.fillStyle = S.Config.COLORS.background;
      ctx.fillRect(0, 0, S.Config.WIDTH, S.Config.HEIGHT);
      this.renderer.draw(ctx, this.game, {
        player: this.game.player, boxes: new Map(), facing: S.Dir.DOWN, frame: 0, time: this.time, hidePlayer: true,
      });
      ctx.fillStyle = `rgba(8, 6, 14, ${darkness})`;
      ctx.fillRect(0, 0, S.Config.WIDTH, S.Config.HEIGHT);
      drawMotes(ctx, this.motes);
    }
  }

  function drawMotes(ctx, motes) {
    for (const m of motes) {
      ctx.fillStyle = `rgba(255, 214, 150, ${m.a})`;
      ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
    }
  }

  S.Backdrop = Backdrop;
})(window.Sokoban);
