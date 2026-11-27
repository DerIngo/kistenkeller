/**
 * Level management: access to the level list, unlock rules, best scores and
 * the resumable session. Screens talk to this module instead of touching the
 * save data directly.
 */
(function (S) {
  'use strict';

  class LevelManager {
    /**
     * @param {object[]} definitions  Raw level definitions (S.LEVELS)
     * @param {S.SaveStore} store
     */
    constructor(definitions, store) {
      this.definitions = definitions;
      this.store = store;
      this._cache = new Map();
    }

    get count() {
      return this.definitions.length;
    }

    /** Parsed level by index (parsed lazily and cached). */
    get(index) {
      const def = this.definitions[index];
      if (!def) throw new Error(`No level with index ${index}`);
      if (!this._cache.has(def.id)) this._cache.set(def.id, S.LevelParser.parse(def));
      return this._cache.get(def.id);
    }

    indexOfId(id) {
      return this.definitions.findIndex((d) => d.id === id);
    }

    best(index) {
      return this.store.data.completed[this.definitions[index].id] || null;
    }

    isCompleted(index) {
      return !!this.best(index);
    }

    get completedCount() {
      return this.definitions.reduce((n, d) => n + (this.store.data.completed[d.id] ? 1 : 0), 0);
    }

    /** A level is playable if solved already or within the unlock window. */
    isUnlocked(index) {
      return this.isCompleted(index) || index < this.completedCount + S.Config.UNLOCK_AHEAD;
    }

    /** First unsolved, unlocked level - the natural "continue" target. */
    firstOpenIndex() {
      for (let i = 0; i < this.count; i++) if (!this.isCompleted(i) && this.isUnlocked(i)) return i;
      return 0;
    }

    /**
     * Stores a solve result, keeping the best one (fewest moves, then pushes).
     * @returns {{newBest:boolean, best:{moves:number,pushes:number}, firstTime:boolean}}
     */
    recordCompletion(index, moves, pushes) {
      const id = this.definitions[index].id;
      const prev = this.store.data.completed[id];
      const better = !prev || moves < prev.moves || (moves === prev.moves && pushes < prev.pushes);
      if (better) this.store.data.completed[id] = { moves, pushes };
      if (this.store.data.session && this.store.data.session.levelId === id) this.store.data.session = null;
      this.store.save();
      return { newBest: better && !!prev, firstTime: !prev, best: this.store.data.completed[id] };
    }

    /** Remembers the current level (and its moves) so it can be resumed after reloading. */
    saveSession(index, lurd) {
      this.store.data.session = { levelId: this.definitions[index].id, lurd: lurd || '' };
      this.store.save();
    }

    clearSession() {
      this.store.data.session = null;
      this.store.save();
    }

    /** @returns {{index:number, lurd:string}|null} */
    getSession() {
      const s = this.store.data.session;
      if (!s) return null;
      const index = this.indexOfId(s.levelId);
      return index >= 0 ? { index, lurd: s.lurd } : null;
    }
  }

  S.LevelManager = LevelManager;
})(window.Sokoban);
