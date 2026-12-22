// audio.js — tiny WebAudio synth: engine hum, drift hiss, item jingles,
// countdown beeps and a santur-ish pluck melody. No audio files, no network.
export class GameAudio {
  constructor() { this.ctx = null; this.muted = false; this.engineOsc = null; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
      const filt = this.ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900;
      this.engineOsc.connect(filt).connect(this.engineGain).connect(this.master);
      this.engineOsc.start();
    } catch (e) { this.ctx = null; }
  }
  engine(speedRatio, drifting) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(70 + speedRatio * 210 + (drifting ? 26 : 0), t, 0.05);
    this.engineGain.gain.setTargetAtTime(0.028 + speedRatio * 0.05, t, 0.08);
  }
  tone(freq, dur = 0.16, type = 'triangle', vol = 0.22, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  beep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.16); }
  pickup() { [660, 880, 1320].forEach((f, i) => setTimeout(() => this.tone(f, 0.14), i * 70)); }
  boost() { this.tone(300, 0.42, 'sawtooth', 0.14, 700); }
  spin() { this.tone(700, 0.55, 'triangle', 0.2, -520); }
  thud() { this.tone(110, 0.2, 'sine', 0.3, -50); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.34), i * 130)); }
  pluck(step) {
    // santur-ish pentatonic plucks under the engine, quiet on purpose
    const scale = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25];
    this.tone(scale[step % scale.length], 0.5, 'triangle', 0.07);
  }
}
