/**
 * Unified input: keyboard, gamepad (Gamepad API) and pointer.
 *
 * Physical inputs are translated into abstract *actions*. Screens only ask
 * `input.pressed('confirm')` etc. and never deal with key codes or button
 * indices, so adding a new binding or device only touches this file.
 *
 * Actions: up, down, left, right, confirm, cancel, undo, restart, pause, mute, fps
 * Directions and undo auto-repeat while held (with delay).
 */
(function (S) {
  'use strict';

  const ACTIONS = ['up', 'down', 'left', 'right', 'confirm', 'cancel', 'undo', 'restart', 'pause', 'mute', 'fps'];
  const REPEATABLE = new Set(['up', 'down', 'left', 'right', 'undo']);

  /** Keyboard bindings by physical key (KeyboardEvent.code) - layout independent WASD. */
  const CODE_BINDINGS = {
    ArrowUp: ['up'], KeyW: ['up'],
    ArrowDown: ['down'], KeyS: ['down'],
    ArrowLeft: ['left'], KeyA: ['left'],
    ArrowRight: ['right'], KeyD: ['right'],
    Enter: ['confirm'], NumpadEnter: ['confirm'], Space: ['confirm'],
    Escape: ['pause', 'cancel'],
    Backspace: ['cancel', 'undo'],
    F2: ['fps'],
  };

  /** Bindings by produced character (KeyboardEvent.key) - mnemonic letters. */
  const KEY_BINDINGS = {
    z: ['undo'], u: ['undo'],
    r: ['restart'],
    p: ['pause'],
    m: ['mute'],
  };

  /** Standard gamepad mapping (https://w3c.github.io/gamepad/#remapping). */
  const PAD_BUTTONS = {
    0: ['confirm'],          // A
    1: ['cancel', 'undo'],   // B
    3: ['restart'],          // Y
    9: ['pause'],            // Start
    12: ['up'], 13: ['down'], 14: ['left'], 15: ['right'],
  };

  class InputManager {
    /**
     * @param {HTMLCanvasElement} canvas  Used to map pointer coordinates.
     */
    constructor(canvas) {
      this.canvas = canvas;
      this.cfg = S.Config.INPUT;
      this.kbHeld = Object.create(null);     // action -> number of held keys
      this.codeActions = new Map();          // code -> actions it pressed
      this.pendingPress = new Set();         // actions pressed since last frame
      this.padHeld = new Set();
      this.prevPadHeld = new Set();
      this.holdTime = Object.create(null);
      this.nextRepeat = Object.create(null);
      this.triggered = new Set();
      this.lastDevice = 'keyboard';
      this.padConnected = false;
      this.listeners = [];
      this.pointer = { x: -1, y: -1, moved: false, clicked: false, inside: false };
      this._pendingClick = false;
      this._pendingMove = false;
      for (const a of ACTIONS) { this.kbHeld[a] = 0; this.holdTime[a] = 0; }
      this._bind();
    }

    /** Registers a callback for device notifications (e.g. gamepad connected). */
    onNotice(fn) {
      this.listeners.push(fn);
    }

    _notice(msg) {
      for (const fn of this.listeners) fn(msg);
    }

    _bind() {
      window.addEventListener('keydown', (e) => this._onKeyDown(e));
      window.addEventListener('keyup', (e) => this._onKeyUp(e));
      window.addEventListener('blur', () => this._releaseAll());
      window.addEventListener('gamepadconnected', (e) => {
        this.padConnected = true;
        this.lastDevice = 'gamepad';
        this._notice('Gamepad verbunden');
        console.info('Gamepad connected:', e.gamepad.id);
      });
      window.addEventListener('gamepaddisconnected', () => {
        this.padConnected = this._pads().length > 0;
        if (!this.padConnected) this.lastDevice = 'keyboard';
        this._notice('Gamepad getrennt');
      });
      const c = this.canvas;
      c.addEventListener('pointermove', (e) => this._onPointer(e, false));
      c.addEventListener('pointerdown', (e) => this._onPointer(e, true));
      c.addEventListener('pointerleave', () => { this.pointer.inside = false; });
      c.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    _actionsForKey(e) {
      const list = [];
      if (CODE_BINDINGS[e.code]) list.push(...CODE_BINDINGS[e.code]);
      const k = e.key && e.key.length === 1 ? e.key.toLowerCase() : '';
      if (KEY_BINDINGS[k] && !(e.altKey || e.metaKey)) {
        for (const a of KEY_BINDINGS[k]) if (!list.includes(a)) list.push(a);
      }
      return list;
    }

    _onKeyDown(e) {
      const actions = this._actionsForKey(e);
      if (!actions.length) return;
      e.preventDefault();          // no page scrolling / browser back navigation
      if (e.repeat || this.codeActions.has(e.code)) return; // we implement our own repeat
      this.lastDevice = 'keyboard';
      this.codeActions.set(e.code, actions);
      for (const a of actions) {
        this.kbHeld[a]++;
        this.pendingPress.add(a);
      }
    }

    _onKeyUp(e) {
      const actions = this.codeActions.get(e.code);
      if (!actions) return;
      this.codeActions.delete(e.code);
      for (const a of actions) this.kbHeld[a] = Math.max(0, this.kbHeld[a] - 1);
    }

    _releaseAll() {
      this.codeActions.clear();
      for (const a of ACTIONS) this.kbHeld[a] = 0;
    }

    _onPointer(e, down) {
      const r = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - r.left) / r.width) * S.Config.WIDTH;
      this.pointer.y = ((e.clientY - r.top) / r.height) * S.Config.HEIGHT;
      this.pointer.inside = true;
      this._pendingMove = true;
      if (down && e.button === 0) {
        this._pendingClick = true;
        this.lastDevice = 'mouse';
      }
    }

    _pads() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      return Array.from(pads || []).filter((p) => p && p.connected);
    }

    /** Reads every connected gamepad and merges their state. */
    _pollGamepads() {
      this.prevPadHeld = this.padHeld;
      const held = new Set();
      const dz = this.cfg.STICK_DEADZONE;
      for (const pad of this._pads()) {
        if (!this.padConnected) {
          // Some browsers expose pads only after the first button press
          // without firing 'gamepadconnected' - detect them here as well.
          this.padConnected = true;
          this._notice('Gamepad verbunden');
        }
        pad.buttons.forEach((b, i) => {
          const pressed = typeof b === 'object' ? b.pressed || b.value > 0.5 : b > 0.5;
          if (pressed && PAD_BUTTONS[i]) for (const a of PAD_BUTTONS[i]) held.add(a);
        });
        // Left stick: use the dominant axis so diagonals don't jitter.
        const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
        if (Math.max(Math.abs(ax), Math.abs(ay)) > dz) {
          if (Math.abs(ax) > Math.abs(ay)) held.add(ax > 0 ? 'right' : 'left');
          else held.add(ay > 0 ? 'down' : 'up');
        }
        // Non-standard mappings (some pads in Firefox/Linux) report the d-pad as axes 6/7.
        if (pad.mapping !== 'standard' && pad.axes.length >= 8) {
          const hx = pad.axes[6], hy = pad.axes[7];
          if (hx < -dz) held.add('left'); else if (hx > dz) held.add('right');
          if (hy < -dz) held.add('up'); else if (hy > dz) held.add('down');
        }
      }
      if (held.size) this.lastDevice = 'gamepad';
      this.padHeld = held;
    }

    /** Call once per frame before the screens update. */
    update(dt) {
      this._pollGamepads();
      this.triggered.clear();
      for (const a of ACTIONS) {
        const held = this.kbHeld[a] > 0 || this.padHeld.has(a);
        const fresh = this.pendingPress.has(a) || (this.padHeld.has(a) && !this.prevPadHeld.has(a));
        if (fresh) {
          this.triggered.add(a);
          this.holdTime[a] = 0;
          this.nextRepeat[a] = this.cfg.REPEAT_DELAY;
        } else if (held && REPEATABLE.has(a)) {
          this.holdTime[a] += dt;
          if (this.holdTime[a] >= this.nextRepeat[a]) {
            this.triggered.add(a);
            this.nextRepeat[a] += this.cfg.REPEAT_RATE;
          }
        } else if (!held) {
          this.holdTime[a] = 0;
        }
      }
      this.pendingPress.clear();
      this.pointer.clicked = this._pendingClick;
      this.pointer.moved = this._pendingMove;
      this._pendingClick = false;
      this._pendingMove = false;
    }

    /** True if the action fired this frame (press or auto-repeat). */
    pressed(action) {
      return this.triggered.has(action);
    }

    /** True while the action's key/button is physically held. */
    held(action) {
      return this.kbHeld[action] > 0 || this.padHeld.has(action);
    }

    /** First direction that fired this frame, or null. */
    direction() {
      if (this.pressed('up')) return S.Dir.UP;
      if (this.pressed('down')) return S.Dir.DOWN;
      if (this.pressed('left')) return S.Dir.LEFT;
      if (this.pressed('right')) return S.Dir.RIGHT;
      return null;
    }

    /** Swallows everything that fired this frame (used on screen transitions). */
    consume() {
      this.triggered.clear();
      this.pointer.clicked = false;
    }

    /** True if the last used device was a gamepad (for button hints). */
    get usingGamepad() {
      return this.lastDevice === 'gamepad';
    }
  }

  S.InputManager = InputManager;
})(window.Sokoban);
