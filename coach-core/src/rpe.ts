// What each RPE means, in a few words. "Left" is what you could still have done at the end.

import type { Track } from './tracks.ts';
import type { Values } from './types.ts';

const EASY = ['', 'Almost no effort.', 'Very easy.', 'Easy.', 'Comfortable.', 'Some effort, far from your limit.'];
const HARD = {
  reps: ['Clearly working: 4 or more reps left.', 'Fairly hard: about 3 reps left.', 'Hard: about 2 reps left.', 'Very hard: 1 rep left.', 'Everything you had: no rep left.'],
  other: ['Clearly working, but you could go on for long.', 'Fairly hard, still under control.', 'Hard: a little left at the end.', 'Very hard: almost nothing left.', 'Everything you had.'],
};

const HOLD = ['Clearly working, with plenty left.', 'Fairly hard', 'Hard', 'Very hard', 'Everything you had: you fell or were about to.'];

/**
 * What a hang had left, from its own length: RPE 8 is 8/10 of the longest you could have held.
 * 5 s at RPE 8: about 1 s more. 10 s at RPE 8: about 3 s more. A rule of thumb, not a measurement.
 */
function holdText(rpe: number, seconds: number): string {
  const word = HOLD[rpe - 6];
  if (rpe === 6 || rpe === 10) return word;
  const more = (seconds * (10 - rpe)) / rpe;
  return `${word}: you could have held ${more < 0.75 ? 'less than 1 s' : `about ${Math.round(more)} s`} more.`;
}

/** `v`: the numbers of the session, for the length of a hang. */
export function rpeText(rpe: number, tracks: readonly Track[], climbing = false, v: Values = {}): string {
  if (rpe <= 5) return EASY[rpe];
  // Only hangs: for a plank or a run, seconds left say little. Sets of different lengths have no single answer.
  const length = v.on_s ?? v.seconds;
  if (!climbing && tracks.includes('edge') && tracks.includes('time') && length && !v.max && !v.by_set) return holdText(rpe, length);
  return HARD[!climbing && tracks.includes('reps') && !tracks.includes('time') ? 'reps' : 'other'][rpe - 6];
}

/** The same, in two parts: the feeling ("Hard") and the detail ("a little left at the end"), without the full stop. */
export function rpeParts(rpe: number, tracks: readonly Track[], climbing = false, v: Values = {}): { feel: string; detail: string } {
  const text = rpeText(rpe, tracks, climbing, v).replace(/\.$/, '');
  const cut = text.search(/[:,]/);
  return cut < 0 ? { feel: text, detail: '' } : { feel: text.slice(0, cut), detail: text.slice(cut + 1).trim() };
}
