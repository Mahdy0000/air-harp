export function draw(ctx, w, h, world, hands, t, flashes) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  const line = (a, b, alpha, width, color) => {
    ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = width;
    ctx.shadowColor = color; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
  };
  for (const s of world.strings) {
    const life = world.life(s, t);
    const f = flashes.get(s.id) ?? -9;
    const age = t - f;
    const wob = age < 0.8 ? Math.sin(age * 60) * 8 * Math.exp(-age * 5) : 0;
    ctx.strokeStyle = `hsl(${190 + s.len * 120}, 90%, 65%)`;
    ctx.globalAlpha = 0.25 + 0.75 * life;
    ctx.lineWidth = 2 + (age < 0.3 ? 3 : 0);
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(s.a.x * w, s.a.y * h);
    const mx = (s.a.x + s.b.x) / 2 * w, my = (s.a.y + s.b.y) / 2 * h + wob;
    ctx.quadraticCurveTo(mx, my, s.b.x * w, s.b.y * h); ctx.stroke();
  }
  if (world.active) line(world.active.a, world.active.b, 1, 3, '#ffffff');
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  for (const hd of hands) {
    ctx.fillStyle = hd.pinched ? '#ffd24a' : '#7aa2ff';
    ctx.beginPath(); ctx.arc(hd.tip.x * w, hd.tip.y * h, hd.pinched ? 9 : 6, 0, 7); ctx.fill();
  }
}
