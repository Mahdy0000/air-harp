// String world: pinch with both hands to stretch a thread between index tips.
// Release to commit it (it plays at a pitch set by its length). Committed threads
// are plucked when a fingertip crosses them, then fade after `ttl` seconds.
import { dist, pointSegment, segmentsIntersect } from './geometry.js';
import { midiForLength } from './tuning.js';

export class StringWorld {
  constructor(opts = {}) {
    this.minLen = opts.minLen ?? 0.06;
    this.ttl = opts.ttl ?? 40;
    this.cooldown = opts.cooldown ?? 0.18;
    this.maxStrings = opts.maxStrings ?? 12;
    this.strings = [];
    this.active = null;
    this.prevTips = new Map();
    this.nextId = 1;
  }

  // hands: [{id, tip:{x,y}, pinched}], t in seconds. Returns events.
  update(hands, t) {
    const events = [];
    const pinchers = hands.filter(h => h.pinched);
    if (pinchers.length >= 2) {
      const [a, b] = pinchers;
      const pa = a.pinchPt ?? a.tip, pb = b.pinchPt ?? b.tip;
      this.active = { a: { ...pa }, b: { ...pb } };
    } else if (this.active) {
      const len = dist(this.active.a, this.active.b);
      if (len >= this.minLen) {
        const s = { id: this.nextId++, hue: (this.nextId * 47) % 360, a: this.active.a, b: this.active.b, born: t, lastPluck: -1e9, len };
        this.strings.push(s);
        if (this.strings.length > this.maxStrings) this.strings.shift();
        events.push({ type: 'pluck', string: s, midi: midiForLength(len), vel: 0.9, committed: true });
        s.lastPluck = t;
      }
      this.active = null;
    }
    // plucking by fingertips that are not pinching
    for (const h of hands) {
      const prev = this.prevTips.get(h.id);
      if (prev && !h.pinched) {
        for (const s of this.strings) {
          if (t - s.lastPluck < this.cooldown) continue;
          if (segmentsIntersect(prev, h.tip, s.a, s.b)) {
            const speed = Math.min(1, dist(prev, h.tip) * 12);
            s.lastPluck = t;
            events.push({ type: 'pluck', string: s, midi: midiForLength(s.len), vel: 0.35 + 0.65 * speed });
          }
        }
      }
      this.prevTips.set(h.id, { ...h.tip });
    }
    // expire
    this.strings = this.strings.filter(s => t - s.born < this.ttl);
    return events;
  }

  // 0..1 life left, for fading
  life(s, t) { return Math.max(0, 1 - (t - s.born) / this.ttl); }
}

export { pointSegment };
