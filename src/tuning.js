// Length -> pitch. Shorter string, higher note (a real string behaves the
// other way round, but in the air the short string is the tight one and that
// is what the reel's instrument does: length sets the pitch).
import { clamp } from './geometry.js';

// Major pentatonic, two octaves: C D E G A C D E G A.
export const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const TUNING_DEFAULTS = {
  minLen: 0.06,   // normalized screen units: shortest playable string
  maxLen: 0.95,   // longest playable string
  baseMidi: 60,   // C4 at the longest string
  steps: PENTATONIC.length,
};

export function scaleIndexForLength(len, cfg = TUNING_DEFAULTS) {
  const c = { ...TUNING_DEFAULTS, ...cfg };
  const t = clamp((len - c.minLen) / (c.maxLen - c.minLen), 0, 1);
  return Math.round((1 - t) * (c.steps - 1));
}

export function midiForLength(len, cfg = TUNING_DEFAULTS) {
  const c = { ...TUNING_DEFAULTS, ...cfg };
  return c.baseMidi + PENTATONIC[scaleIndexForLength(len, c)];
}

export function frequencyOf(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function noteName(midi) {
  const m = Math.round(midi);
  return `${NOTE_NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
}
