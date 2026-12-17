// What each RPE means, in a few words. "Left" is what you could still have done at the end.

import type { Track } from './tracks.ts';

const EASY = ['', 'Almost no effort.', 'Very easy.', 'Easy.', 'Comfortable.', 'Some effort, far from your limit.'];
const HARD = {
  reps: ['Clearly working: 4 or more reps left.', 'Fairly hard: about 3 reps left.', 'Hard: about 2 reps left.', 'Very hard: 1 rep left.', 'Everything you had: no rep left.'],
  hold: ['Clearly working, with plenty of time left.', 'Fairly hard: about 5 seconds left.', 'Hard: about 3 seconds left.', 'Very hard: about 1 second left.', 'Everything you had: you fell or were about to.'],
  other: ['Clearly working, but you could go on for long.', 'Fairly hard, still under control.', 'Hard: a little left at the end.', 'Very hard: almost nothing left.', 'Everything you had.'],
};

export function rpeText(rpe: number, tracks: readonly Track[], climbing = false): string {
  if (rpe <= 5) return EASY[rpe];
  // A hold: hangs. For a plank or a run, seconds left say little.
  const kind = climbing ? 'other' : tracks.includes('edge') && tracks.includes('time') ? 'hold' : tracks.includes('reps') && !tracks.includes('time') ? 'reps' : 'other';
  return HARD[kind][rpe - 6];
}
