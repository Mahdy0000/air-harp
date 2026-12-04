// MediaPipe hand landmarks -> simple hand objects. Landmarks: 0 wrist, 4 thumb tip,
// 8 index tip, 9 middle knuckle. Coordinates are mirrored so the screen acts like a mirror.
import { dist } from './geometry.js';

export function handFromLandmarks(lm, prevPinched = false, mirror = true) {
  const size = dist(lm[0], lm[9]) || 1e-6;
  const ratio = dist(lm[4], lm[8]) / size;
  // hysteresis: close below 0.38, open above 0.55
  const pinched = prevPinched ? ratio < 0.55 : ratio < 0.38;
  const tip = { x: mirror ? 1 - lm[8].x : lm[8].x, y: lm[8].y };
  return { tip, pinched, ratio };
}
