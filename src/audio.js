// Plucked-string voice: Karplus-Strong via a short noise burst through a delay-feedback loop.
export class Harp {
  constructor() { this.ctx = null; }
  start() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }
  pluck(freq, vel = 0.8) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const burst = ctx.createBufferSource();
    const n = Math.floor(ctx.sampleRate * 0.02);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1);
    burst.buffer = buf;
    const delay = ctx.createDelay(0.1);
    delay.delayTime.value = 1 / freq;
    const fb = ctx.createGain(); fb.gain.value = 0.985;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, freq * 6);
    const out = ctx.createGain();
    out.gain.setValueAtTime(vel * 0.7, now);
    out.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    burst.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay);
    lp.connect(out); out.connect(this.master);
    burst.start(now);
    burst.stop(now + 0.02);
    setTimeout(() => { try { out.disconnect(); delay.disconnect(); } catch {} }, 2500);
  }
}
