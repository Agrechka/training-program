// How long an exercise takes, from its sets and rests. Warm-up isn't included.

import { CATALOG } from './catalog.ts';
import type { ExType, Values } from './types.ts';

/** Minutes on the wall for one go: the owner's estimates. */
export const CLIMB_MINUTES = { rope: 8, bouldering: 1.5 } as const;
/** An exercise someone made that tracks nothing we can count. */
export const UNKNOWN_MINUTES = 1;
/** For an exercise someone made: seconds a rep takes, seconds a max set takes, and the rest between sets when they chose none. */
const LONG_S = 60, REP_S = 4, MAX_SET_S = 30, REST_S = 120;

/** Minutes for an exercise someone made, from its sets, reps, times and rest. Null when there's nothing to count. */
function fromNumbers(v: Values): number | null {
  const sets = v.by_set?.length ? v.by_set : Array.from({ length: v.sets ?? 1 }, () => v);
  // One side rests while the other works: the work counts for both sides, the rest once (owner, 2026-12-18).
  // A long rest between reps is shared too: the other side works in it.
  const sided = sets.some((s) => 'side' in s && s.side), twice = v.each_side && !sided ? 2 : 1, shared = (v.off_s ?? 0) >= LONG_S;
  const left = sets.filter((s) => 'side' in s && s.side === 'left').length;
  const rests = sided ? Math.max(left, sets.length - left) : sets.length;
  let seconds = 0;
  for (const s of sets) {
    const reps = s.reps_per_set ?? s.reps;
    const off = reps ? (reps - 1) * (v.off_s ?? 0) : 0, right = 'side' in s && s.side === 'right' && left > 0;
    if (s.on_s != null && reps && shared && !right) seconds += off;
    const work = s.on_s != null && reps ? reps * s.on_s + (shared ? 0 : off)
      : s.minutes ? s.minutes * 60 : s.seconds ?? (reps ? reps * REP_S : v.max ? MAX_SET_S : null);
    if (work == null) return null;
    seconds += work * twice;
  }
  if (v.sets) seconds += rests * (v.rest_s ?? (rests > 1 ? REST_S : 0));
  return seconds / 60;
}

/** Rests in minutes, `rep` in seconds. Rest counts after every set: the last one is for changing exercise. */
type Timing =
  | { rep: number; rest: number; /** Each arm or leg in turn. */ sides?: 2; /** Full rest after each side. */ restEachSide?: true }
  | { hold: true; rest: number }
  | { climbs: number; rests: number; rest: number }
  | { minutes: number };

/** By catalog id, following each description. Ranges ("3–5 min") count as their middle. */
export const TIMING: Record<string, Timing> = {
  'half-crimp-hang': { hold: true, rest: 3 }, 'open-hand-hang': { hold: true, rest: 3 }, repeaters: { hold: true, rest: 3 },
  'lock-off': { hold: true, rest: 3 }, 'front-lever': { hold: true, rest: 2.5 }, 'hollow-hold': { hold: true, rest: 1 },

  'assisted-one-arm': { rep: 5, rest: 3, sides: 2 }, 'weighted-pull-up': { rep: 4, rest: 3 },
  'offset-pull-up': { rep: 4, rest: 2, sides: 2, restEachSide: true }, 'one-arm-negative': { rep: 8, rest: 3, sides: 2 },
  'explosive-pull-up': { rep: 2, rest: 3 }, 'lower-and-hold': { rep: 15, rest: 2.5, sides: 2 },
  typewriter: { rep: 5, rest: 3, sides: 2 }, 'archer-pull-up': { rep: 5, rest: 3, sides: 2 },
  'one-arm-shrug': { rep: 3, rest: 2, sides: 2 }, 'scapular-pull-up': { rep: 3, rest: 1.5 }, 'inverted-row': { rep: 4, rest: 2 },

  'campus-ladder': { rep: 10, rest: 4 }, 'campus-touch': { rep: 3, rest: 3, sides: 2 }, 'campus-sprint': { rep: 6, rest: 0.5 },
  'block-pull': { rep: 4, rest: 4, sides: 2 }, 'pinch-lift': { rep: 4, rest: 4, sides: 2 }, 'finger-curl': { rep: 5, rest: 3 },

  'leg-raise': { rep: 4, rest: 2 }, 'body-saw': { rep: 4, rest: 2 },
  'pistol-squat': { rep: 4, rest: 3, sides: 2 }, 'single-leg-deadlift': { rep: 4, rest: 2, sides: 2 },
  'split-squat': { rep: 4, rest: 2, sides: 2 }, 'step-up': { rep: 4, rest: 2, sides: 2 },
  'cossack-squat': { rep: 4, rest: 1, sides: 2 }, 'calf-raise': { rep: 4, rest: 1, sides: 2 },
  'hamstring-curl': { rep: 4, rest: 2 }, 'hamstring-bridge': { rep: 4, rest: 2, sides: 2 },
  'ring-dip': { rep: 4, rest: 2 }, 'arnold-press': { rep: 4, rest: 2 }, 'push-up': { rep: 3, rest: 2 },
  'bench-press': { rep: 4, rest: 2 }, 'narrow-push-up': { rep: 3, rest: 2 }, 'triceps-extension': { rep: 4, rest: 2 },
  'external-rotation': { rep: 3, rest: 0, sides: 2 }, 'reverse-wrist-curl': { rep: 2, rest: 1, sides: 2 },

  mobility: { minutes: 15 }, 'easy-run': { minutes: 30 },
  'steady-run': { minutes: 40 }, 'bike-ride': { minutes: 45 }, swimming: { minutes: 30 }, 'uphill-walk': { minutes: 45 },

  'limit-bouldering': { climbs: 18, rests: 17, rest: 4 }, // 3–4 problems, 4–6 tries each
  'board-session': { climbs: 18, rests: 17, rest: 3 }, // 8–10 problems, about 2 tries each
  'boulder-project': { climbs: 12, rests: 11, rest: 5 }, // the number of tries is a guess
  'volume-bouldering': { climbs: 18, rests: 17, rest: 1.5 },
  'bouldering-4x4': { climbs: 16, rests: 3, rest: 4 },
  'no-pressure-climbing': { minutes: 60 },
  'intervals-30-30': { minutes: 20 }, 'on-the-minute': { minutes: 10 },
  'limit-routes': { climbs: 4.5, rests: 3.5, rest: 20 }, 'route-project': { climbs: 3.5, rests: 2.5, rest: 20 },
  'sport-session': { climbs: 6.5, rests: 5.5, rest: 10 }, 'back-to-back-routes': { climbs: 8, rests: 3, rest: 10 },
};

/** Recommended exercises usually done with both sides together, that can also be done with one at a time. */
const ONE_SIDED = ['half-crimp-hang', 'open-hand-hang', 'repeaters', 'finger-curl', 'lock-off', 'scapular-pull-up', 'inverted-row', 'hamstring-curl', 'arnold-press', 'bench-press', 'triceps-extension'];
export const canBeOneSided = (id: string): boolean => perSide(id) || ONE_SIDED.includes(id);
/** A recommended exercise always done one arm or leg at a time. */
export const perSide = (id: string): boolean => { const t = TIMING[id]; return !!t && 'sides' in t && t.sides === 2; };

interface Timed { movement_key: string; type: ExType; grip?: string | null }

/** Minutes for one session. `known` is false for an exercise we can't estimate. */
export function estimateMinutes(e: Timed, target: Values): { minutes: number; known: boolean } {
  const c = CATALOG.find((x) => x.movement_key === e.movement_key && x.type === e.type && x.grip === (e.grip ?? null));
  if (!c) {
    const minutes = fromNumbers(target);
    return { minutes: minutes ?? UNKNOWN_MINUTES, known: minutes != null };
  }
  if (target.minutes) return { minutes: target.minutes, known: true };
  const t = TIMING[c.id];
  const v: Values = { ...c.target, ...Object.fromEntries(Object.entries(target).filter(([, x]) => x != null)) };
  // One hang per set instead of several: the recommended ones don't apply.
  if (target.seconds != null && target.on_s == null) v.on_s = null;
  let minutes: number;
  if ('minutes' in t) minutes = t.minutes;
  else if ('climbs' in t) minutes = t.climbs * CLIMB_MINUTES[c.discipline === 'rope' ? 'rope' : 'bouldering'] + t.rests * t.rest;
  else if ('hold' in t) {
    const sets = v.sets ?? 1;
    const twice = target.each_side ? 2 : 1, off = v.off_s ?? 0;
    const work = v.on_s != null ? (v.reps_per_set ?? 1) * (off >= LONG_S ? twice * v.on_s + off : twice * (v.on_s + off)) : twice * (v.seconds ?? 0);
    // Long rests after every hang already include the one between sets.
    minutes = sets * (work / 60 + (v.on_s != null && (v.off_s ?? 0) >= 60 ? 0 : t.rest));
  } else {
    const sides = t.sides ?? (target.each_side ? 2 : 1);
    minutes = (v.sets ?? 1) * ((v.reps ?? 1) * t.rep * sides / 60 + t.rest * (t.restEachSide ? sides : 1));
  }
  return { minutes, known: true };
}

/** "45 min", "1 h 20"; short: "45m", "1h20". To the nearest 5 minutes, as it's an estimate. */
export function formatMinutes(minutes: number, short = false): string {
  const m = minutes < 5 ? Math.max(1, Math.round(minutes)) : Math.round(minutes / 5) * 5;
  const h = Math.floor(m / 60), rest = m % 60;
  if (!h) return short ? `${m}m` : `${m} min`;
  if (!rest) return short ? `${h}h` : `${h} h`;
  return short ? `${h}h${String(rest).padStart(2, '0')}` : `${h} h ${String(rest).padStart(2, '0')}`;
}
