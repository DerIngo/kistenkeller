/**
 * Persistent save data in localStorage.
 *
 * Schema (versioned so it can be migrated later):
 * {
 *   version: 1,
 *   completed: { [levelId]: { moves, pushes } },   // best results
 *   session:   { levelId, lurd } | null,            // unfinished level
 *   settings:  { muted: boolean }
 * }
 * All access is wrapped in try/catch: private browsing modes or disabled
 * storage must never crash the game - it simply runs without saving.
 */
(function (S) {
  'use strict';

  const VERSION = 1;

  function defaults() {
    return { version: VERSION, completed: {}, session: null, settings: { muted: false } };
  }

  class SaveStore {
    constructor(key) {
      this.key = key;
      this.available = SaveStore._probe();
      this.data = this._load();
    }

    static _probe() {
      try {
        const k = '__kk_probe__';
        window.localStorage.setItem(k, '1');
        window.localStorage.removeItem(k);
        return true;
      } catch (e) {
        return false;
      }
    }

    _load() {
      const base = defaults();
      if (!this.available) return base;
      try {
        const raw = window.localStorage.getItem(this.key);
        if (!raw) return base;
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.version !== VERSION) return base;
        return {
          version: VERSION,
          completed: parsed.completed && typeof parsed.completed === 'object' ? parsed.completed : {},
          session: parsed.session && typeof parsed.session.levelId === 'string' ? parsed.session : null,
          settings: Object.assign(base.settings, parsed.settings),
        };
      } catch (e) {
        console.warn('Save data could not be read, starting fresh.', e);
        return base;
      }
    }

    save() {
      if (!this.available) return;
      try {
        window.localStorage.setItem(this.key, JSON.stringify(this.data));
      } catch (e) {
        console.warn('Save data could not be written.', e);
      }
    }

    /** Deletes all progress. */
    reset() {
      this.data = defaults();
      this.save();
    }
  }

  S.SaveStore = SaveStore;
})(window.Sokoban);
