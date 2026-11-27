/**
 * Retro sound effects synthesised with the Web Audio API.
 *
 * No audio files are needed - every effect is a short oscillator/noise
 * envelope, in the spirit of 8-bit sound chips. The AudioContext is created
 * lazily on the first user interaction because browsers block autoplay.
 */
(function (S) {
  'use strict';

  class Sound {
    constructor(muted) {
      this.muted = !!muted;
      this.ctx = null;
      this.master = null;
      const unlock = () => this._ensure();
      window.addEventListener('keydown', unlock, { once: false });
      window.addEventListener('pointerdown', unlock, { once: false });
    }

    _ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return this.ctx;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.18;
        this.master.connect(this.ctx.destination);
        this._noiseBuffer = this._makeNoise();
      } catch (e) {
        this.ctx = null;
      }
      return this.ctx;
    }

    _makeNoise() {
      const len = this.ctx.sampleRate * 0.3;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      return buf;
    }

    setMuted(m) {
      this.muted = m;
    }

    /** Single square/triangle blip with pitch slide. */
    _tone(freq, dur, { type = 'square', slide = 0, vol = 1, delay = 0 } = {}) {
      const ctx = this._ensure();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    _noise(dur, { vol = 0.6, freq = 800 } = {}) {
      const ctx = this._ensure();
      if (!ctx || this.muted) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter).connect(g).connect(this.master);
      src.start(t);
      src.stop(t + dur);
    }

    /** Plays a named effect. Unknown names are ignored. */
    play(name) {
      switch (name) {
        case 'step': this._tone(180, 0.04, { type: 'triangle', vol: 0.5 }); break;
        case 'push': this._noise(0.09, { vol: 0.7, freq: 500 }); this._tone(90, 0.08, { type: 'square', vol: 0.3 }); break;
        case 'goal': this._tone(660, 0.08, { vol: 0.5 }); this._tone(990, 0.12, { vol: 0.5, delay: 0.07 }); break;
        case 'bump': this._tone(70, 0.06, { type: 'square', vol: 0.25 }); break;
        case 'undo': this._tone(420, 0.06, { type: 'triangle', slide: -200, vol: 0.5 }); break;
        case 'restart': this._tone(300, 0.15, { slide: -220, vol: 0.4 }); break;
        case 'move': this._tone(520, 0.03, { vol: 0.35 }); break;
        case 'select': this._tone(700, 0.05, { vol: 0.45 }); this._tone(1050, 0.07, { vol: 0.45, delay: 0.05 }); break;
        case 'back': this._tone(500, 0.06, { slide: -250, vol: 0.4 }); break;
        case 'locked': this._tone(110, 0.12, { vol: 0.35 }); break;
        case 'win':
          [523, 659, 784, 1047].forEach((f, i) => this._tone(f, 0.16, { vol: 0.5, delay: i * 0.1 }));
          this._tone(1568, 0.35, { type: 'triangle', vol: 0.4, delay: 0.42 });
          break;
        default: break;
      }
    }
  }

  S.Sound = Sound;
})(window.Sokoban);
