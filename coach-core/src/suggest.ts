// Rules engine: next week's target for one exercise. Pure function.
// Order of rules follows the design doc ("Rules engine"), with the
// review decisions: sessions per week (D10), grip-keyed history (D11),
// limits from limits.ts (D4).

import { AIM, LIMITS, stepFor, TABLE, type Step } from './limits.ts';
import { onlySide, setFields, type Track } from './tracks.ts';
import type { HistoryLog, SuggestInput, Suggestion, NumberField, SetValues, Values } from './types.ts';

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

const COUNT = { REPS: ['reps'], HANG: ['seconds', 'on_s', 'reps_per_set'] } as const;

/**
 * Rule 4: what the sets say, against the plan (owner, 2026-12-19). Numbers left as planned count as done.
 * 'all': every set reached the plan, and `kg` is the lightest used. 'some': `kg` is the heaviest whose reps or time
 * were reached, never above the plan. 'none': no set reached them, and `kg` is the lightest used.
 */
export function reached(type: 'REPS' | 'HANG', log: HistoryLog): { sets: 'all' | 'some' | 'none'; kg: number | null } {
  const { actual, target } = log, line = actual.by_set?.length ? actual.by_set : [actual];
  const kgOf = (s: SetValues) => s.added_kg ?? target.added_kg ?? null;
  const done = line.filter((s) => COUNT[type].every((k) => target[k] == null || s[k] == null || s[k]! >= target[k]!));
  // On another edge, the planned weight says nothing.
  const sameEdge = (edgeOf(log) ?? null) === (target.edge_mm ?? null), plan = sameEdge ? target.added_kg ?? null : null;
  const lightest = (l: SetValues[]) => (l.some((s) => kgOf(s) != null) ? Math.min(...l.map((s) => n(kgOf(s)))) : null);
  if (!done.length) return { sets: 'none', kg: lightest(line) };
  const enough = target.sets == null || actual.sets == null || actual.sets >= target.sets;
  if (enough && done.length === line.length && (plan == null || done.every((s) => n(kgOf(s)) >= plan))) return { sets: 'all', kg: lightest(line) };
  const heaviest = done.some((s) => kgOf(s) != null) ? Math.max(...done.map((s) => n(kgOf(s)))) : null;
  return { sets: 'some', kg: heaviest != null && plan != null ? Math.min(heaviest, plan) : heaviest };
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

/** Sets done on different edges: there's no single one to go on from. */
const mixed = (log: HistoryLog) => !!log.actual.by_set?.some((s, _, [first]) => (s.edge_mm ?? null) !== (first.edge_mm ?? null));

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

/** The weight against last week's, for the reason. */
function change(t: Values, last: Values): string {
  const delta = round1(n(t.added_kg) - n(last.added_kg));
  return describe(delta ? { kind: 'kg', delta } : { kind: 'hold' });
}

/** The same numbers, whatever the order of the fields (in each set too); empty fields don't count. */
const sameValues = (a: Values, b: Values): boolean => {
  const norm = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(norm)
    : v && typeof v === 'object' ? Object.entries(v).filter(([, x]) => x != null).sort(([x], [y]) => x.localeCompare(y)).map(([k, x]) => [k, norm(x)])
    : v;
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
};

export function suggest(input: SuggestInput): Suggestion {
  const { type, lastTarget, history, weeksOff } = input;
  const tracks = (t: Track) => !input.tracks || input.tracks.includes(t);

  // 1. Re-entry after a pause (REPS/HANG, the switch on).
  if (input.coachEnabled && (type === 'REPS' || type === 'HANG') && weeksOff >= LIMITS.reentry.weeksForKgDrop) {
    const less = (kg: number | null | undefined) => floorKg(n(kg) - LIMITS.reentry.kgDrop, kg);
    const t: Values = { ...lastTarget };
    if (tracks('weight')) t.added_kg = less(lastTarget.added_kg);
    if (lastTarget.by_set && tracks('weight')) t.by_set = lastTarget.by_set.map((s) => ({ ...s, added_kg: less(s.added_kg) }));
    if (weeksOff >= LIMITS.reentry.weeksForSetDrop && lastTarget.sets != null && !lastTarget.by_set) {
      t.sets = lastTarget.sets - LIMITS.reentry.setDrop;
    }
    return { target: clampTarget(t, input), reason: `re-entry after ${weeksOff} weeks off` };
  }

  // 2. Not adaptive → next week starts from what was done: the latest session done this week, field by field
  //    (a field not typed in was done as targeted). Nothing done: the same target (owner, 2026-12-21).
  //    Not copied (coach's review): a session done on one side only (the plan keeps both); numbers the plan doesn't
  //    have; the counted number of max sets (a test, not a plan); a weight below zero unless the plan had one (invariant 9).
  //    "Not adaptive" as the card shows it: the switch off, or an exercise that can't adapt (time, climbing, max sets,
  //    sets that differ: `canAdapt`), whatever its switch says (review, 2026-12-21).
  const adaptive = input.coachEnabled && (type === 'HANG' || type === 'REPS') && !lastTarget.max && !lastTarget.by_set?.length;
  // After a pause, an exercise with the switch on goes through re-entry above first.
  if (!adaptive) {
    const done = history.find((h) => h.thisWeek && h.done);
    if (!done || onlySide(done.actual)) return { target: { ...lastTarget }, reason: 'same as last week' };
    // A max plan: what each set reached is the test's result. Only the weight, the edge and the sides carry over.
    const counted = lastTarget.max ? ['sets', 'reps', 'reps_per_set', 'seconds', 'minutes', 'on_s', 'by_set'] : [];
    const kg = (v: number | null | undefined) => (v == null ? v : floorKg(v, lastTarget.added_kg));
    // What the exercise tracks, also when the plan had no number for it: a session planned without minutes, done in 90
    // (owner, 2026-12-21). Without the ticks, only what the plan has.
    const tracked = new Set<string>(input.tracks ? [...setFields(input.tracks, done.actual), ...(input.tracks.includes('sets') ? ['sets'] : [])] : []);
    const t: Values = { ...lastTarget };
    // Done evenly (the card saves no rows then): the plan's uneven rows go too.
    if (!lastTarget.max && !done.actual.by_set?.length && Object.values(done.actual).some((v) => v != null)) delete t.by_set;
    for (const [k, v] of Object.entries(done.actual)) {
      if (v == null || counted.includes(k)) continue;
      if (k === 'by_set') t.by_set = (v as SetValues[]).map((x) => (x.added_kg == null ? { ...x } : { ...x, added_kg: kg(x.added_kg) }));
      else if (k === 'each_side') t.each_side = v as boolean;
      else if ((lastTarget as Record<string, unknown>)[k] != null || tracked.has(k)) (t as Record<string, unknown>)[k] = k === 'added_kg' ? kg(v as number) : v;
    }
    return { target: t, reason: sameValues(t, lastTarget) ? 'same as last week' : 'as done last week' };
  }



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
  if (mixed(lastLog)) return { target: { ...lastTarget }, reason: 'different edges: hold' };

  // Base for progression: the athlete's targets, but what they actually lifted,
  // on the edge they actually used.
  const base: Values = { ...lastTarget };
  const did = reached(type, lastLog);
  if (tracks('weight')) base.added_kg = did.kg ?? lastTarget.added_kg ?? 0;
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

  // 4. Some sets missed: the weight that worked, whatever the RPE.
  if (did.sets === 'some') {
    const target = clampTarget(base, { ...input, lastTarget: base });
    return { target, reason: `some sets missed: ${change(target, lastTarget)}` };
  }

  // 5. Table by theme, type and RPE.
  const prevLog = doneAtEdge[1], rpe = lastLog.rpe, aimed = !!input.aimed;
  const twice = rpe === 10 && prevLog?.rpe === 10 && !(aimed && AIM[input.theme].to === 10); // within the aim, 10 isn't too much
  const none = did.sets === 'none';
  let step: Step = none || twice ? TABLE[input.theme][type].backoff : stepFor(input.theme, type, rpe, aimed);
  const why = none ? 'no set reached the target' : twice ? 'RPE 10 two sessions running' : `RPE ${rpe}`;

  const field = TRACKED[step.kind];
  if (field && !tracks(field)) step = { kind: 'hold' };
  // Their own weight is what they used: below 0 also counts when the target wasn't.
  const target = clampTarget(applyStep(base, step), { ...input, lastTarget: base });
  let reason = `${why}: ${none && step.kind === 'kg' ? change(target, lastTarget) : describe(step)}`;
  if (input.theme === 'power' && step.kind === 'kg' && step.delta > 0) {
    reason += ' (or try a harder variant)';
  }
  return { target, reason };
}
