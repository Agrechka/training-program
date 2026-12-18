// Rules engine: next week's target for one exercise. Pure function.
// Order of rules follows the design doc ("Rules engine"), with the
// review decisions: sessions per week (D10), grip-keyed history (D11),
// limits from limits.ts (D4).

import { LIMITS, TABLE, type Step } from './limits.ts';
import { onlySide, type Track } from './tracks.ts';
import type { HistoryLog, SuggestInput, Suggestion, NumberField, Values } from './types.ts';

const n = (v: number | null | undefined, fallback = 0) => (v == null ? fallback : v);

/** Actual value for a field, falling back to the target (one-tap logs). */
function actualOf(log: HistoryLog, key: NumberField): number | null {
  const a = log.actual[key];
  if (a != null) return a;
  const t = log.target[key];
  return t == null ? null : t;
}

function edgeOf(log: HistoryLog): number | null {
  return actualOf(log, 'edge_mm');
}

/** Rule 4: did the athlete fall short of the target's volume? Extra load or volume is not a miss. */
export function missedTarget(type: 'REPS' | 'HANG', log: HistoryLog): boolean {
  const keys: (NumberField)[] =
    type === 'REPS' ? ['sets', 'reps'] : ['sets', 'seconds', 'reps_per_set'];
  return keys.some((k) => {
    const target = log.target[k];
    const actual = log.actual[k];
    return target != null && actual != null && actual < target;
  });
}

function clampTarget(t: Values, input: SuggestInput): Values {
  const out = { ...t };
  if (out.added_kg != null) out.added_kg = floorKg(out.added_kg, input.lastTarget.added_kg);
  if (out.sets != null) out.sets = Math.max(LIMITS.minSets, out.sets);
  if (input.theme === 'strength' && input.type === 'REPS' && out.reps != null) {
    out.reps = Math.min(LIMITS.strengthMaxReps, out.reps);
  }
  return out;
}

/** The weight in `own` is the athlete's: below 0, they already take weight off, so suggestions may too. */
const floorKg = (kg: number, own: number | null | undefined) => (n(own) < 0 ? round1(kg) : Math.max(LIMITS.minAddedKg, round1(kg)));

/** A step on a number that isn't tracked would change something nobody sees. */
const TRACKED = { kg: 'weight', sets: 'sets', reps: 'reps', hold: null } as const;

/** Sets done with different weights or edges: there's no single number to go on from. */
const mixed = (log: HistoryLog) => !!log.actual.by_set?.some((s, _, [first]) => (s.added_kg ?? null) !== (first.added_kg ?? null) || (s.edge_mm ?? null) !== (first.edge_mm ?? null));

const round1 = (x: number) => Math.round(x * 10) / 10;

function applyStep(base: Values, step: Step): Values {
  const t = { ...base };
  switch (step.kind) {
    case 'kg':
      t.added_kg = n(t.added_kg) + step.delta;
      break;
    case 'sets':
      t.sets = n(t.sets, 1) + step.delta;
      break;
    case 'reps':
      t.reps = n(t.reps) + step.delta;
      break;
    case 'hold':
      break;
  }
  return t;
}

function describe(step: Step): string {
  if (step.kind === 'hold') return 'hold';
  const unit = step.kind === 'kg' ? 'kg' : step.kind === 'sets' ? (Math.abs(step.delta) === 1 ? 'set' : 'sets') : Math.abs(step.delta) === 1 ? 'rep' : 'reps';
  return `${step.delta > 0 ? '+' : '−'}${Math.abs(step.delta)} ${unit}`;
}

export function suggest(input: SuggestInput): Suggestion {
  const { type, lastTarget, history, weeksOff } = input;
  const tracks = (t: Track) => !input.tracks || input.tracks.includes(t);

  // 1. Coach off → copy.
  if (!input.coachEnabled) return { target: { ...lastTarget }, reason: 'coach off' };

  // 1b. Re-entry after a pause (REPS/HANG).
  if ((type === 'REPS' || type === 'HANG') && weeksOff >= LIMITS.reentry.weeksForKgDrop) {
    const less = (kg: number | null | undefined) => floorKg(n(kg) - LIMITS.reentry.kgDrop, kg);
    const t: Values = { ...lastTarget };
    if (tracks('weight')) t.added_kg = less(lastTarget.added_kg);
    if (lastTarget.by_set && tracks('weight')) t.by_set = lastTarget.by_set.map((s) => ({ ...s, added_kg: less(s.added_kg) }));
    if (weeksOff >= LIMITS.reentry.weeksForSetDrop && lastTarget.sets != null && !lastTarget.by_set) {
      t.sets = lastTarget.sets - LIMITS.reentry.setDrop;
    }
    return { target: clampTarget(t, input), reason: `re-entry after ${weeksOff} weeks off` };
  }

  // 2. Time and climbing sessions are never changed by the rules.
  if (type === 'TIMED' || type === 'SESSION') return { target: { ...lastTarget }, reason: 'hold' };

  // 2b. Max sets and sets that differ: the plan stays, the card shows last time.
  if (lastTarget.max || lastTarget.by_set?.length) return { target: { ...lastTarget }, reason: lastTarget.max ? 'max sets: same plan' : 'different sets: same plan' };

  // Which edge are we on? The latest completed session this week decides; else the target.
  const doneThisWeek = history.filter((h) => h.thisWeek && h.done);
  const edge =
    type === 'HANG' ? (doneThisWeek.length ? edgeOf(doneThisWeek[0]) : (lastTarget.edge_mm ?? null)) : null;
  const atEdge = (h: HistoryLog) => type !== 'HANG' || edge == null || edgeOf(h) === edge;

  // 3. No usable data this week.
  const lastLog = doneThisWeek.find(atEdge);
  if (!lastLog || lastLog.rpe == null) {
    const skipped = history.some((h) => h.thisWeek && !h.done);
    return {
      target: { ...lastTarget },
      reason: skipped && doneThisWeek.length === 0 ? 'skipped last week' : 'no data last week',
    };
  }

  if (onlySide(lastLog.actual)) return { target: { ...lastTarget }, reason: 'one side done: hold' };
  // One arm says nothing about two. An exercise always done on each side can't be mistaken.
  if (input.tracks && !tracks('sides') && !!lastLog.actual.each_side !== !!lastTarget.each_side) return { target: { ...lastTarget }, reason: 'not done the same way: hold' };
  if (mixed(lastLog)) return { target: { ...lastTarget }, reason: 'your sets differed: hold' };

  // Base for progression: the athlete's targets, but what they actually lifted,
  // on the edge they actually used.
  const base: Values = { ...lastTarget };
  if (tracks('weight')) base.added_kg = actualOf(lastLog, 'added_kg') ?? lastTarget.added_kg ?? 0;
  if (type === 'HANG' && edge != null) base.edge_mm = edge;

  const doneAtEdge = history.filter((h) => h.done && atEdge(h));

  // New edge: no earlier history at this edge, but history elsewhere → hold to build a baseline.
  if (type === 'HANG' && edge != null) {
    const priorAtEdge = doneAtEdge.filter((h) => !h.thisWeek);
    const priorAnywhere = history.some((h) => h.done && !h.thisWeek);
    if (priorAtEdge.length === 0 && priorAnywhere) {
      return { target: clampTarget(base, input), reason: `new edge ${edge} mm: hold to build a baseline` };
    }
  }

  // 4 + 5. Table by theme, type and RPE.
  const row = TABLE[input.theme][type];
  const prevLog = doneAtEdge[1];
  const rpe = lastLog.rpe;
  let step: Step;
  let why: string;
  if (missedTarget(type, lastLog)) {
    step = row.backoff;
    why = 'missed target';
  } else if (rpe === 10 && prevLog?.rpe === 10) {
    step = row.backoff;
    why = 'RPE 10 two sessions running';
  } else if (rpe <= LIMITS.rpe.easyMax) {
    step = row.easy;
    why = `RPE ${rpe}`;
  } else if (rpe <= LIMITS.rpe.moderateMax) {
    step = row.moderate;
    why = `RPE ${rpe}`;
  } else if (rpe <= LIMITS.rpe.hardMax) {
    step = row.hard;
    why = `RPE ${rpe}`;
  } else {
    step = row.max;
    why = `RPE ${rpe}`;
  }

  const field = TRACKED[step.kind];
  if (field && !tracks(field)) step = { kind: 'hold' };
  // Their own weight is what they used: below 0 also counts when the target wasn't.
  const target = clampTarget(applyStep(base, step), { ...input, lastTarget: base });
  let reason = `${why}: ${describe(step)}`;
  if (input.theme === 'power' && step === row.easy && step.kind === 'kg') {
    reason += ' (or try a harder variant)';
  }
  return { target, reason };
}
