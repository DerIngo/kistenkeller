/**
 * Asset loading and sprite atlas definitions.
 *
 * The atlas mirrors the layout produced by tools/generate_sprites.py.
 * If you add sprites there, register their cell coordinates here.
 */
(function (S) {
  'use strict';

  const T = 16;

  /** Tile sheet cells: [column, row] in 16x16 units. */
  const TILES = {
    floor: [[0, 0], [1, 0], [2, 0]],
    wallTop: [3, 0],
    wallFront: [[4, 0], [5, 0], [4, 2]], // plain, moss, crack
    shadowTop: [6, 0],
    shadowLeft: [7, 0],
    target: [[0, 1], [1, 1], [2, 1], [3, 1]],
    box: [4, 1],
    boxOnGoal: [5, 1],
    playerShadow: [6, 1],
    void: [7, 1],
    torch: [[0, 2], [1, 2], [2, 2], [3, 2]],
  };

  /** Player sheet: rows per facing direction, columns = stand, walk A, walk B. */
  const PLAYER_ROWS = { down: 0, up: 1, left: 2, right: 3 };

  /** UI sheet rectangles: [x, y, w, h] in pixels. */
  const UI = {
    panel: [0, 0, 24, 24],
    panelHi: [24, 0, 24, 24],
    panelDark: [48, 0, 24, 24],
    cursor: [72, 0, 8, 8],
    lock: [80, 0, 8, 8],
    star: [88, 0, 8, 8],
    starEmpty: [96, 0, 8, 8],
    btnA: [0, 24, 9, 9],
    btnB: [10, 24, 9, 9],
    btnY: [20, 24, 9, 9],
    btnX: [30, 24, 9, 9],
    btnStart: [40, 24, 15, 9],
    keyCap: [56, 24, 9, 9],
  };

  const FILES = {
    tiles: 'assets/sprites/tiles.png',
    player: 'assets/sprites/player.png',
    font: 'assets/sprites/font.png',
    ui: 'assets/sprites/ui.png',
    light: 'assets/sprites/light.png',
    logo: 'assets/sprites/logo.png',
  };

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Grafik konnte nicht geladen werden: ${src}`));
      img.src = src;
    });
  }

  /**
   * Loads every image. Resolves to an object with the same keys as FILES.
   * @returns {Promise<Record<string, HTMLImageElement>>}
   */
  async function loadAll() {
    const entries = await Promise.all(
      Object.entries(FILES).map(async ([key, src]) => [key, await loadImage(src)]),
    );
    return Object.fromEntries(entries);
  }

  /** Draws a 16x16 cell of the tile sheet. */
  function drawTile(ctx, images, cell, dx, dy, scale = 1) {
    ctx.drawImage(images.tiles, cell[0] * T, cell[1] * T, T, T, dx, dy, T * scale, T * scale);
  }

  /** Draws a UI sprite by name. */
  function drawUi(ctx, images, name, dx, dy, scale = 1) {
    const r = UI[name];
    ctx.drawImage(images.ui, r[0], r[1], r[2], r[3], dx, dy, r[2] * scale, r[3] * scale);
  }

  S.Assets = { TILES, PLAYER_ROWS, UI, FILES, loadAll, drawTile, drawUi, TILE: T };
})(window.Sokoban);
