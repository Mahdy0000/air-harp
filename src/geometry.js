// Small 2D helpers. All coordinates are normalized (0..1) unless a caller
// passes pixels; nothing here assumes a unit.

export function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Closest point on segment ab to p, returned as {x, y, u, d} where u is the
// position along the segment (0 at a, 1 at b) and d the distance in units.
export function pointSegment(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  if (len2 === 0) return { x: a.x, y: a.y, u: 0, d: dist(p, a) };
  let u = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
  u = clamp(u, 0, 1);
  const x = a.x + abx * u;
  const y = a.y + aby * u;
  return { x, y, u, d: Math.hypot(p.x - x, p.y - y) };
}

function orient(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

// True when segment p1->p2 crosses segment a->b.
export function segmentsIntersect(p1, p2, a, b) {
  const d1 = orient(a, b, p1);
  const d2 = orient(a, b, p2);
  const d3 = orient(p1, p2, a);
  const d4 = orient(p1, p2, b);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
         ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
