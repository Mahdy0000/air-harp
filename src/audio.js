// Plucked string: Karplus-Strong rendered offline into a buffer.
// (The old version looped a DelayNode, but a Web Audio feedback loop has a minimum delay of one
// 128-sample block, so every note above about 345 Hz came out flat and buzzy.)
export function ksBuffer(freq, sr, seconds) {
  const T60 = Math.min(3, Math.max(0.9, 3.4 - freq / 350));
  seconds = seconds || Math.min(3.2, T60 + 0.4);
  const n = Math.floor(sr * seconds);
  const y = new Float32Array(n);
  const D = sr / freq - 0.5;                      // loop delay, minus the half sample the averaging filter adds
  const P = Math.ceil(D);
  const decay = Math.pow(10, -3 * (D + 0.5) / (sr * T60));
  // excitation: smoothed noise, plucked 1/5 of the way along the string (comb), deterministic seed
  let seed = (Math.round(freq * 100) ^ 0x9e3779b9) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  const e = new Float32Array(P); let lp = 0;
  for (let i = 0; i < P; i++) { lp += 0.6 * (rnd() - lp); e[i] = lp; }
  const k = Math.max(1, Math.round(P * 0.2));
  for (let i = 0; i < P; i++) y[i] = e[i] - (i >= k ? e[i - k] : 0) * 0.7;
  const at = x => { if (x < 0) return 0; const i = Math.floor(x), f = x - i; return y[i] * (1 - f) + (y[i + 1] || 0) * f; };
  for (let i = P; i < n; i++) {
    const x = i - D;
    y[i] = decay * 0.5 * (at(x) + at(x - 1));
  }
  // normalise, 2 ms fade in, 120 ms fade out so there are no clicks
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(y[i]));
  const g = pk ? 0.85 / pk : 1;
  const fi = Math.floor(sr * 0.002), fo = Math.floor(sr * 0.12);
  for (let i = 0; i < n; i++) {
    let a = g; if (i < fi) a *= i / fi; if (i > n - fo) a *= (n - i) / fo; y[i] *= a;
  }
  return y;
}

export class Harp {
  constructor() { this.ctx = null; this.cache = new Map(); }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = ctx.createGain(); this.master.gain.value = 0.7;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
    this.bus = ctx.createGain();
    this.bus.connect(this.master);
    // small room: noise impulse with exponential decay, mixed in quietly
    const irLen = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 3.5); }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.22;
    this.bus.connect(conv); conv.connect(wet); wet.connect(this.master);
    this.master.connect(comp); comp.connect(ctx.destination);
  }
  buffer(freq) {
    const key = Math.round(freq * 10);
    let b = this.cache.get(key);
    if (!b) {
      const data = ksBuffer(freq, this.ctx.sampleRate);
      b = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate); b.copyToChannel(data, 0);
      this.cache.set(key, b);
    }
    return b;
  }
  pluck(freq, vel = 0.8) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.buffer(freq);
    const g = ctx.createGain(); g.gain.value = 0.25 + 0.6 * Math.min(1, Math.max(0, vel));
    src.connect(g); g.connect(this.bus); src.start();
    src.onended = () => { try { g.disconnect(); } catch {} };
  }
}
