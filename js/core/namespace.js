/**
 * Namespace bootstrap.
 *
 * The game is shipped as classic <script> files instead of ES modules because
 * browsers block module imports from file:// URLs (CORS). Every module is an
 * IIFE that registers itself on the single global `window.Sokoban` namespace.
 * The load order is defined once in index.html.
 */
(function (global) {
  'use strict';

  const S = (global.Sokoban = global.Sokoban || {});

  /** Directions with their LURD notation character (lowercase = move, uppercase = push). */
  const UP = Object.freeze({ name: 'up', dx: 0, dy: -1, lurd: 'u' });
  const DOWN = Object.freeze({ name: 'down', dx: 0, dy: 1, lurd: 'd' });
  const LEFT = Object.freeze({ name: 'left', dx: -1, dy: 0, lurd: 'l' });
  const RIGHT = Object.freeze({ name: 'right', dx: 1, dy: 0, lurd: 'r' });
  const ALL = Object.freeze([UP, DOWN, LEFT, RIGHT]);

  S.Dir = Object.freeze({
    UP, DOWN, LEFT, RIGHT, ALL,
    /** Looks up a direction by LURD character (case-insensitive). */
    fromLurd(ch) {
      const c = ch.toLowerCase();
      return ALL.find((d) => d.lurd === c) || null;
    },
  });

  /**
   * Display state, maintained by the App: `scale` is the number of device
   * pixels per virtual pixel (always an integer >= 1 when the window allows).
   */
  S.display = { scale: 1 };

  /** Small helpers shared by several modules. */
  S.util = {
    clamp(v, min, max) {
      return v < min ? min : v > max ? max : v;
    },
    lerp(a, b, t) {
      return a + (b - a) * t;
    },
    /** Deterministic integer hash for (x, y) - used for stable tile variation. */
    hash2(x, y) {
      let h = (x * 374761393 + y * 668265263) | 0;
      h = (h ^ (h >>> 13)) * 1274126177;
      return (h ^ (h >>> 16)) >>> 0;
    },
    pad(n, width) {
      return String(n).padStart(width, '0');
    },
    easeOutQuad(t) {
      return 1 - (1 - t) * (1 - t);
    },
  };
})(window);
