// MediaPipe hand landmarks -> hand objects. 0 wrist, 4 thumb tip, 8 index tip, 9 middle knuckle.
// Coordinates are mirrored so the screen acts like a mirror (same as the reel).
import { dist } from './geometry.js';

export const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

export function handFromLandmarks(lm, prevPinched = false, mirror = true) {
  const size = dist(lm[0], lm[9]) || 1e-6;
  const ratio = dist(lm[4], lm[8]) / size;
  // fist: at least 3 of the 4 fingertips are closer to the wrist than their middle joint
  let curled = 0;
  for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) if (dist(lm[tip], lm[0]) < dist(lm[pip], lm[0])) curled++;
  const fist = curled >= 3;
  const pinched = !fist && (prevPinched ? ratio < 0.55 : ratio < 0.38);   // hysteresis
  const mx = p => ({ x: mirror ? 1 - p.x : p.x, y: p.y });
  const tip = mx(lm[8]);
  const pinchPt = { x: (mx(lm[4]).x + tip.x) / 2, y: (lm[4].y + lm[8].y) / 2 };
  return { tip, pinchPt, pinched, fist, palm: mx(lm[9]), ratio, landmarks: lm.map(mx) };
}
