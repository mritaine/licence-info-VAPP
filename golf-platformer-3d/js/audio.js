// Synthétiseur audio procédural (Web Audio API) — zéro dépendance externe
(function () {
  window.GolfGame = window.GolfGame || {};

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.masterGain = null;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }

    setEnabled(val) {
      this.enabled = val;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(val ? 0.28 : 0.0001, this.ctx.currentTime, 0.02);
      }
    }

    _playTone(freqStart, freqEnd, duration, type = 'sine', volume = 0.4, delay = 0) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    }

    _playNoise(duration, filterFreq = 1200, filterType = 'bandpass', volume = 0.25, delay = 0) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;

      const t = this.ctx.currentTime + delay;
      const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, t);
      filter.Q.value = 1.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(t);
      noise.stop(t + duration + 0.02);
    }

    playJump(terrain) {
      const pitch = terrain === 'sand' ? 190 : terrain === 'green' ? 320 : 260;
      this._playTone(pitch, pitch * 1.9, 0.13, 'triangle', 0.35);
      this._playNoise(0.06, 1800, 'highpass', 0.08);
    }

    playLand(terrain, impactSpeed) {
      const vol = Math.min(0.45, Math.max(0.06, impactSpeed * 0.025));
      if (terrain === 'sand') {
        this._playNoise(0.16, 700, 'bandpass', vol * 1.1);
        this._playTone(120, 65, 0.1, 'sine', vol * 0.5);
      } else if (terrain === 'rough') {
        this._playNoise(0.11, 900, 'lowpass', vol * 0.8);
        this._playTone(150, 80, 0.08, 'sine', vol * 0.6);
      } else if (terrain === 'green') {
        this._playTone(340, 170, 0.07, 'sine', vol * 0.7);
      } else {
        this._playTone(230, 110, 0.08, 'sine', vol * 0.65);
      }
    }

    playClub(clubId, extra = {}) {
      switch (clubId) {
        case 'hydro':
          // Crisp hydro-iron metallic ping + water swoosh
          this._playNoise(0.14, 2400, 'bandpass', 0.22);
          this._playTone(520, 980, 0.14, 'triangle', 0.35);
          this._playTone(880, 1320, 0.1, 'sine', 0.2, 0.04);
          break;
        case 'sand':
          // Heavy sand scoop + golden blast
          this._playNoise(0.28, 950, 'bandpass', extra.inSand ? 0.5 : 0.25);
          this._playTone(extra.inSand ? 180 : 220, extra.inSand ? 560 : 410, 0.2, 'sawtooth', 0.22);
          this._playTone(330, 660, 0.18, 'triangle', 0.28, 0.04);
          break;
        case 'lob':
          // Light airy loft double jump
          this._playTone(380, 760, 0.14, 'sine', 0.35);
          this._playTone(570, 1080, 0.12, 'triangle', 0.22, 0.03);
          this._playNoise(0.08, 3200, 'highpass', 0.12);
          break;
        case 'driver':
          // Iconic golf driver titanium "PING-WHOOSH!"
          this._playTone(460, 1400, 0.08, 'triangle', 0.45);
          this._playTone(1100, 320, 0.22, 'sawtooth', 0.2, 0.02);
          this._playNoise(0.25, 1600, 'bandpass', 0.32, 0.01);
          break;
        case 'rodeo':
          // Stall wind-up chime
          this._playTone(620, 260, 0.15, 'square', 0.18);
          this._playTone(310, 140, 0.16, 'triangle', 0.26, 0.08);
          break;
      }
    }

    playRodeoImpact() {
      this._playTone(150, 38, 0.32, 'sawtooth', 0.42);
      this._playTone(100, 32, 0.38, 'sine', 0.55);
      this._playNoise(0.24, 520, 'lowpass', 0.45);
    }

    playSuperBounce() {
      this._playTone(300, 920, 0.22, 'triangle', 0.4);
      this._playTone(540, 1280, 0.2, 'sine', 0.3, 0.05);
    }

    playWaterSkip(skipCount) {
      const base = 420 + Math.min(skipCount, 6) * 110;
      this._playTone(base, base * 1.45, 0.12, 'sine', 0.38);
      this._playNoise(0.14, 2200, 'bandpass', 0.28);
    }

    playWaterSplash() {
      this._playNoise(0.45, 900, 'lowpass', 0.48);
      this._playTone(220, 75, 0.25, 'sine', 0.35);
    }

    playChime() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        this._playTone(f, f * 1.01, 0.22, 'triangle', 0.28, idx * 0.07);
      });
    }

    playCheckpoint() {
      this._playTone(440, 554.37, 0.14, 'triangle', 0.3, 0);
      this._playTone(659.25, 880, 0.22, 'sine', 0.32, 0.09);
    }

    playGliderOpen(skinId) {
      if (skinId === 'jetpack' || skinId === 'thruster') {
        this._playNoise(0.24, 1400, 'bandpass', 0.28);
        this._playTone(180, 420, 0.2, 'sawtooth', 0.16);
      } else if (skinId === 'leaf') {
        this._playNoise(0.2, 2200, 'highpass', 0.2);
        this._playTone(520, 740, 0.16, 'sine', 0.22);
      } else {
        // Deltaplane / Parachute : déploiement de toile dans le vent
        this._playNoise(0.26, 950, 'bandpass', 0.3);
        this._playTone(260, 440, 0.16, 'triangle', 0.22);
      }
    }

    playWoodBreak() {
      // Craquement sec + éclats de bois
      this._playNoise(0.22, 650, 'bandpass', 0.55);
      this._playNoise(0.14, 1900, 'highpass', 0.28, 0.03);
      this._playTone(190, 68, 0.16, 'sawtooth', 0.36);
      this._playTone(320, 110, 0.1, 'square', 0.2, 0.02);
    }

    playTeeCollect(streak = 0) {
      // Petit tintement métallique clair qui monte légèrement en série
      const pitch = 740 + Math.min(streak, 8) * 75;
      this._playTone(pitch, pitch * 1.35, 0.11, 'sine', 0.32);
      this._playTone(pitch * 1.5, pitch * 2.0, 0.14, 'triangle', 0.18, 0.04);
    }

    playGoldTeeCollect() {
      // Fanfare dorée riche
      const notes = [587.33, 739.99, 880, 1174.66];
      notes.forEach((f, idx) => {
        this._playTone(f, f * 1.02, 0.24, 'triangle', 0.3, idx * 0.065);
      });
    }

    playRescue(hasSkin = false) {
      // Petit jingle joyeux de sauvetage de balle PNJ
      const notes = hasSkin ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99];
      notes.forEach((f, idx) => {
        this._playTone(f, f * 1.04, 0.18, 'sine', 0.32, idx * 0.06);
      });
    }

    playPurchase() {
      this._playTone(660, 880, 0.12, 'triangle', 0.32, 0);
      this._playTone(990, 1320, 0.2, 'sine', 0.34, 0.08);
    }

    playShopGreet() {
      this._playTone(520, 680, 0.1, 'sine', 0.24, 0);
      this._playTone(760, 920, 0.13, 'triangle', 0.24, 0.07);
    }

    playBilliardClack(power = 1.0) {
      const vol = Math.min(0.55, 0.22 + power * 0.28);
      this._playTone(1450, 520, 0.055, 'triangle', vol);
      this._playNoise(0.04, 3400, 'highpass', vol * 0.6);
    }

    playCurlingShatter() {
      this._playTone(180, 52, 0.26, 'sawtooth', 0.42);
      this._playNoise(0.28, 820, 'bandpass', 0.5);
      this._playTone(440, 880, 0.16, 'triangle', 0.26, 0.06);
    }

    playEnemyKO() {
      const notes = [440, 587.33, 880];
      notes.forEach((f, idx) => {
        this._playTone(f, f * 1.04, 0.16, 'triangle', 0.28, idx * 0.055);
      });
    }
  }

  window.GolfGame.sound = new SoundEngine();
})();
