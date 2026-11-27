/**
 * Central configuration. Tweak gameplay feel, layout and timings here
 * instead of hunting for magic numbers across the modules.
 */
(function (S) {
  'use strict';

  S.Config = Object.freeze({
    TITLE: 'Kistenkeller',
    VERSION: '1.0.0',

    /** Internal (virtual) resolution. The canvas is scaled up with crisp pixels. */
    WIDTH: 480,
    HEIGHT: 270,
    /** Size of one tile in the sprite sheets (pixels). */
    TILE: 16,
    /** Heights of the HUD bars at the top and bottom of the play screen. */
    HUD_TOP: 18,
    HUD_BOTTOM: 16,
    /** Maximum zoom factor for tiny levels. */
    MAX_LEVEL_SCALE: 3,

    /** Seconds one step (walk or push) takes to animate. */
    STEP_DURATION: 0.11,
    /** Delay after solving before the victory screen appears. */
    VICTORY_DELAY: 0.7,

    INPUT: Object.freeze({
      /** Seconds before a held direction starts repeating. */
      REPEAT_DELAY: 0.2,
      /** Seconds between repeated steps while holding a direction. */
      REPEAT_RATE: 0.11,
      /** Analog stick dead zone (0..1). */
      STICK_DEADZONE: 0.5,
    }),

    /** How many unsolved levels may be skipped (level n is open if n < solved + UNLOCK_AHEAD). */
    UNLOCK_AHEAD: 3,

    STORAGE_KEY: 'kistenkeller.save.v1',

    COLORS: Object.freeze({
      background: '#0b0a12',
      text: '#e8e0f8',
      textDim: '#8f80b8',
      textDark: '#5a4d78',
      gold: '#f2c14e',
      goldLight: '#fff0a0',
      cyan: '#7ff0e6',
      red: '#e8563e',
      green: '#7ed36a',
      hudBar: 'rgba(11, 10, 18, 0.85)',
      overlay: 'rgba(8, 6, 14, 0.72)',
    }),
  });
})(window.Sokoban);
