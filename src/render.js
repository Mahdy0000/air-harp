// Look matched to the reel (frame studies of the 73 s video): mirrored camera feed, green bone lines with
// red joint dots, a ring on each pinch point, dashed white preview while stretching, committed threads drawn as a
// thin bright line with a faint envelope, ruler ticks, hollow end rings with a small cap tick, pastel tints
// (white / cyan / pink / pale yellow / green), a zigzag lightning wobble when plucked, and spark dashes.
import { BONES } from './hands.js';
const TINTS = ['#ffffff', '#aef6ff', '#ffb3e6', '#fff6b0', '#b6ffcf'];
const tint = s => TINTS[s.id % TINTS.length];

export class Sparks {
  constructor() { this.p = []; }
  burst(a, b, n = 28, strength = 1) {
    for (let i = 0; i < n; i++) {
      const u = Math.random();
      const ang = Math.random() * Math.PI * 2, sp = (0.05 + Math.random() * 0.25) * strength;
      this.p.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0.5 + Math.random() * 0.5, age: 0 });
    }
    if (this.p.length > 600) this.p.splice(0, this.p.length - 600);
  }
  step(dt) { for (const q of this.p) { q.age += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 0.05 * dt; } this.p = this.p.filter(q => q.age < q.life); }
}

export function draw(ctx, w, h, world, hands, t, flashes, sparks, video) {
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  if (video) {
    const sw = video.videoWidth || video.width, sh = video.videoHeight || video.height, k = Math.max(w / sw, h / sh);
    const dw = sw * k, dh = sh * k;   // object-fit: cover, mirrored; main.js maps landmarks with the same numbers
    ctx.save(); ctx.translate(w, 0); ctx.scale(-1, 1); ctx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh); ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, 0, w, h);
  } else { const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a1f2b'); g.addColorStop(1, '#07090e'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  ctx.lineCap = 'round';
  const P = p => [p.x * w, p.y * h];
  // threads
  for (const s of world.strings) {
    const life = world.life(s, t), col = tint(s);
    const [ax, ay] = P(s.a), [bx, by] = P(s.b);
    const len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len;
    const age = t - (flashes.get(s.id) ?? -9);
    const amp = age < 0.7 ? 14 * Math.exp(-age * 6) : 0;
    ctx.globalAlpha = Math.min(1, 0.35 + life * 1.2);
    // envelope
    ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.globalAlpha *= 0.35;
    for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2 + nx * 6 * k, (ay + by) / 2 + ny * 6 * k, bx, by); ctx.stroke(); }
    ctx.globalAlpha = Math.min(1, 0.35 + life * 1.2);
    // core with glow, zigzag when freshly plucked
    ctx.strokeStyle = age < 0.7 ? (s.id % 2 ? '#ff9ad8' : col) : col;
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = age < 0.7 ? 18 : 8; ctx.lineWidth = age < 0.7 ? 2.5 : 2;
    ctx.beginPath(); ctx.moveTo(ax, ay);
    if (amp > 0.5) { const n = 18; for (let i = 1; i < n; i++) { const u = i / n, j = (Math.sin(i * 12.9898 + Math.floor(age * 40) * 78.233) * 43758.5453 % 1) * amp * Math.sin(u * Math.PI); ctx.lineTo(ax + (bx - ax) * u + nx * j, ay + (by - ay) * u + ny * j); } }
    ctx.lineTo(bx, by); ctx.stroke(); ctx.shadowBlur = 0;
    // ruler ticks
    ctx.lineWidth = 1; ctx.globalAlpha *= 0.7; ctx.strokeStyle = col;
    const ticks = Math.max(4, Math.round(len / 38));
    for (let i = 1; i < ticks; i++) { const u = i / ticks, x = ax + (bx - ax) * u, y = ay + (by - ay) * u, l = i % 2 ? 4 : 7; ctx.beginPath(); ctx.moveTo(x - nx * l, y - ny * l); ctx.lineTo(x + nx * l, y + ny * l); ctx.stroke(); }
    // end rings + caps
    ctx.globalAlpha = Math.min(1, 0.5 + life); ctx.lineWidth = 1.5;
    for (const [x, y] of [[ax, ay], [bx, by]]) {
      ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - nx * 11, y - ny * 11); ctx.lineTo(x + nx * 11, y + ny * 11); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // dashed preview while stretching
  if (world.active) {
    const [ax, ay] = P(world.active.a), [bx, by] = P(world.active.b);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([9, 7]); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
  }
  // sparks
  ctx.lineWidth = 2; ctx.strokeStyle = '#fff';
  for (const q of sparks.p) {
    ctx.globalAlpha = 1 - q.age / q.life; const [x, y] = P(q), l = 5;
    const sp = Math.hypot(q.vx, q.vy) || 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + q.vx / sp * l * 1.5, y + q.vy / sp * l * 1.5); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // skeleton: green bones, red joints, ring on the pinch point
  for (const hd of hands) {
    if (!hd.landmarks) { ctx.fillStyle = hd.pinched ? '#ffd24a' : '#7aa2ff'; ctx.beginPath(); ctx.arc(hd.tip.x * w, hd.tip.y * h, hd.pinched ? 8 : 5, 0, 7); ctx.fill(); continue; }
    ctx.strokeStyle = '#18c418'; ctx.lineWidth = 3;
    for (const [i, j] of BONES) { const [x1, y1] = P(hd.landmarks[i]), [x2, y2] = P(hd.landmarks[j]); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
    ctx.fillStyle = '#c00000';
    for (const p of hd.landmarks) { const [x, y] = P(p); ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }
    if (hd.fist) { const [fx, fy] = P(hd.palm); ctx.strokeStyle = '#ff4d4d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(fx, fy, 0.12 * h, 0, 7); ctx.stroke(); }
    const [px, py] = P(hd.pinchPt);
    ctx.strokeStyle = hd.pinched ? '#ff9a2e' : '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 7, 0, 7); ctx.stroke();
  }
}
