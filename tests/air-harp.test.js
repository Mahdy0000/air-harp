import test from 'node:test';
import assert from 'node:assert/strict';
import { pointSegment, segmentsIntersect, dist } from '../src/geometry.js';
import { midiForLength, frequencyOf, noteName } from '../src/tuning.js';
import { StringWorld } from '../src/strings.js';
import { handFromLandmarks } from '../src/hands.js';

test('segments intersect only when crossing', () => {
  assert.ok(segmentsIntersect({x:0,y:0},{x:1,y:1},{x:0,y:1},{x:1,y:0}));
  assert.ok(!segmentsIntersect({x:0,y:0},{x:1,y:0},{x:0,y:1},{x:1,y:1}));
});
test('pointSegment clamps to endpoints', () => {
  const r = pointSegment({x:2,y:0},{x:0,y:0},{x:1,y:0});
  assert.equal(r.u, 1); assert.equal(r.d, 1);
});
test('shorter string gives higher pitch', () => {
  assert.ok(midiForLength(0.1) > midiForLength(0.5));
  assert.ok(midiForLength(0.5) > midiForLength(0.9));
});
test('A4 is 440 Hz and names are right', () => {
  assert.equal(frequencyOf(69), 440);
  assert.equal(noteName(60), 'C4');
  assert.equal(noteName(69), 'A4');
});
test('two pinches then release commits one string and plays it', () => {
  const w = new StringWorld();
  w.update([{id:'a',tip:{x:.2,y:.5},pinched:true},{id:'b',tip:{x:.8,y:.5},pinched:true}], 0);
  assert.ok(w.active);
  const ev = w.update([{id:'a',tip:{x:.2,y:.5},pinched:false},{id:'b',tip:{x:.8,y:.5},pinched:false}], 0.1);
  assert.equal(w.strings.length, 1);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].midi, midiForLength(0.6));
});
test('too-short string is discarded', () => {
  const w = new StringWorld();
  w.update([{id:'a',tip:{x:.5,y:.5},pinched:true},{id:'b',tip:{x:.51,y:.5},pinched:true}], 0);
  w.update([], 0.1);
  assert.equal(w.strings.length, 0);
});
test('fingertip crossing plucks, cooldown prevents repeat, ttl expires', () => {
  const w = new StringWorld({ ttl: 5 });
  w.update([{id:'a',tip:{x:.2,y:.5},pinched:true},{id:'b',tip:{x:.8,y:.5},pinched:true}], 0);
  w.update([], 0.1);
  w.update([{id:'f',tip:{x:.5,y:.3},pinched:false}], 1);
  const ev = w.update([{id:'f',tip:{x:.5,y:.7},pinched:false}], 1.05);
  assert.equal(ev.length, 1);
  const again = w.update([{id:'f',tip:{x:.5,y:.3},pinched:false}], 1.1);
  assert.equal(again.length, 0);
  w.update([], 6);
  assert.equal(w.strings.length, 0);
});
test('pinch detection with hysteresis and mirroring', () => {
  const lm = Array.from({length:21}, () => ({x:.5,y:.5}));
  lm[0] = {x:.5,y:.8}; lm[9] = {x:.5,y:.5};            // size 0.3
  lm[4] = {x:.4,y:.4}; lm[8] = {x:.4,y:.4+0.06};        // ratio 0.2 -> pinched
  const h = handFromLandmarks(lm, false);
  assert.ok(h.pinched);
  assert.ok(Math.abs(h.tip.x - 0.6) < 1e-9);
  lm[8] = {x:.4,y:.4+0.14};                             // ratio ~0.47: stays pinched if was pinched
  assert.ok(handFromLandmarks(lm, true).pinched);
  assert.ok(!handFromLandmarks(lm, false).pinched);
});

import { ksBuffer } from '../src/audio.js';
test('plucked string has the right pitch, no clicks, no clipping', () => {
  const sr = 48000;
  for (const f of [261.63, 392, 523.25, 880]) {
    const y = ksBuffer(f, sr);
    assert.ok(y.every(Number.isFinite));
    assert.ok(Math.max(...y.slice(0, 20000).map(Math.abs)) <= 0.9);
    assert.ok(Math.abs(y[0]) < 0.01 && Math.abs(y[y.length - 1]) < 0.001);
    // autocorrelation pitch over the first 0.3 s, skipping the noisy attack
    let best = 0, bestLag = 0;
    for (let lag = Math.floor(sr / 1000); lag < sr / 150; lag++) {
      let s = 0; for (let i = 4000; i < 4000 + 8000; i++) s += y[i] * y[i + lag];
      if (s > best) { best = s; bestLag = lag; }
    }
    assert.ok(Math.abs(sr / bestLag - f) / f < 0.02, `${f} Hz measured ${sr / bestLag}`);
  }
});
function fakeHand(fist) {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  lm[0] = { x: 0.5, y: 0.9 }; lm[9] = { x: 0.5, y: 0.6 };
  for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) { lm[pip] = { x: 0.5, y: 0.5 }; lm[tip] = { x: 0.5, y: fist ? 0.7 : 0.2 }; }
  lm[4] = { x: 0.5, y: fist ? 0.69 : 0.5 }; lm[8].x = 0.5;
  return lm;
}
test('a closed fist is detected and is never a pinch; an open hand is neither', () => {
  const f = handFromLandmarks(fakeHand(true)); assert.ok(f.fist); assert.ok(!f.pinched);
  const o = handFromLandmarks(fakeHand(false)); assert.ok(!o.fist);
});
test('erase removes strings near a point and keeps far ones; clear empties', () => {
  const w = new StringWorld();
  w.update([{id:'a',tip:{x:.2,y:.3},pinched:true},{id:'b',tip:{x:.8,y:.3},pinched:true}], 0);
  w.update([{id:'a',tip:{x:.2,y:.3},pinched:false},{id:'b',tip:{x:.8,y:.3},pinched:false}], 0.1);
  w.update([{id:'a',tip:{x:.2,y:.8},pinched:true},{id:'b',tip:{x:.8,y:.8},pinched:true}], 1);
  w.update([{id:'a',tip:{x:.2,y:.8},pinched:false},{id:'b',tip:{x:.8,y:.8},pinched:false}], 1.1);
  assert.equal(w.strings.length, 2);
  assert.equal(w.erase({x:.5,y:.32}, 0.12, 16/9), 1);
  assert.equal(w.strings.length, 1);
  assert.equal(w.erase({x:.5,y:.1}, 0.12, 16/9), 0);
  assert.equal(w.clear(), 1);
});
