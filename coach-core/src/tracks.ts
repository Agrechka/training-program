// What people track in an exercise: any of six ticks, and whether it's always done one side at a time. They decide which numbers are asked, shown and
// suggested. `type` is only a fixed label from when the exercise was made: part of its identity.

import { canBeOneSided, perSide } from './duration.ts';
import { inCatalog, isClimbing, type Sortable } from './order.ts';
import type { ExType, SetValues, Side, Values } from './types.ts';

export const TRACKS = ['sets', 'reps', 'edge', 'time', 'weight', 'distance', 'sides'] as const;
export type Track = (typeof TRACKS)[number];
export const TRACK_LABEL: Record<Track, string> = {
  sets: 'Sets', reps: 'Reps', edge: 'Edge size', time: 'Time', weight: 'Weight', distance: 'Distance', sides: 'Each side',
};
export const SIDES = ['left', 'right'] as const satisfies readonly Side[];
export const MAX_SETS = 20;
/** The numbers that can differ from set to set. */
export const SET_FIELDS = ['reps', 'reps_per_set', 'seconds', 'on_s', 'minutes', 'distance_m', 'added_kg', 'edge_mm'] as const satisfies readonly (keyof SetValues)[];
export type SetField = (typeof SET_FIELDS)[number];

/** For recommended exercises and entries from before the ticks: from the type and the numbers in use. */
export function tracksOf(type: ExType, v: Values = {}): Track[] {
  const t: Track[] =
    type === 'REPS' ? ['sets', 'reps', 'weight']
      : type === 'HANG' ? ['sets', ...(v.on_s != null ? ['reps' as const] : []), 'edge', 'time', 'weight']
        : v.seconds != null ? ['sets', 'time'] : ['time'];
  return v.distance_m != null ? [...t, 'distance'] : t;
}

/** Recommended exercises done with the body's weight only: no kg box (owner, 2026-12-21). */
export const BODYWEIGHT: readonly string[] = ['push-up', 'narrow-push-up'];

/** What a block's exercise tracks. Recommended ones can't be changed, so they ignore the entry. */
export function tracksFor(e: Sortable & { type: ExType; tracks?: Track[] | null }, v: Values): Track[] {
  const c = inCatalog(e);
  if (!c) return e.tracks || tracksOf(e.type, v);
  const t = BODYWEIGHT.includes(c.id) ? tracksOf(e.type, v).filter((x) => x !== 'weight') : tracksOf(e.type, v);
  return perSide(c.id) ? [...t, 'sides'] : t;
}

/** Whether left and right can be told apart: what someone made, and the recommended ones where it makes sense. */
export function canSplit(e: Sortable & { type: ExType }, tracks: readonly Track[]): boolean {
  const c = inCatalog(e);
  return tracks.includes('sets') && !isClimbing(e) && (tracks.includes('sides') || !c || canBeOneSided(c.id));
}

/** An exercise always done on each side says so, also in a plan from before it was marked. Others only where left and right were split. */
export function withSides(v: Values, tracks: readonly Track[]): Values {
  const { each_side, ...rest } = v;
  return each_side || tracks.includes('sides') ? { ...rest, each_side: true } : rest;
}
/** The sets of one side, or null when the sets don't say their side. */
export const setsOf = (v: Values, side: Side): SetValues[] | null =>
  (v.by_set?.some((s) => s.side) ? v.by_set.filter((s) => s.side === side) : null);
/** The only side there is, when the other was left out. */
export const onlySide = (v: Values): Side | null =>
  SIDES.find((s) => { const sets = setsOf(v, s); return !!sets && sets.length === v.by_set!.length; }) ?? null;

/** The fixed label of a new exercise, from its first ticks. */
export const typeFor = (tracks: readonly Track[], discipline?: string | null): ExType =>
  discipline ? 'SESSION' : tracks.includes('edge') ? 'HANG' : tracks.includes('reps') ? 'REPS' : 'TIMED';

/** Which suggestion rules fit: the hang rules need an edge, the others reps. Climbing, and the rest, hold. */
export const rulesFor = (tracks: readonly Track[], climbing: boolean): ExType =>
  climbing ? 'SESSION' : tracks.includes('edge') ? 'HANG' : tracks.includes('reps') && !tracks.includes('time') ? 'REPS' : 'TIMED';

/** Whether next week's target can follow the RPE. Time, distance, climbing, max sets and sets that differ keep their plan. */
export const canAdapt = (tracks: readonly Track[], climbing: boolean, v: Values): boolean =>
  ['HANG', 'REPS'].includes(rulesFor(tracks, climbing)) && !v.max && !v.by_set?.length;

/** What a max set leaves open. Null: there's nothing to do as much as possible of. */
export const maxOf = (tracks: readonly Track[]): 'reps' | 'time' | null =>
  tracks.includes('reps') ? 'reps' : tracks.includes('time') ? 'time' : null;

/** The columns behind the ticks, in the order they're shown. With reps and a time, the time is each rep's. */
export function setFields(tracks: readonly Track[], v: Values): SetField[] {
  const has = (t: Track) => tracks.includes(t), both = has('reps') && has('time');
  const minutes = v.minutes != null || v.by_set?.some((s) => s.minutes != null) || (v.seconds == null && !v.by_set?.some((s) => s.seconds != null) && !has('sets') && !has('edge'));
  return [
    ...(has('reps') ? [both ? 'reps_per_set' : 'reps'] as const : []),
    ...(has('time') ? [both ? 'on_s' : minutes ? 'minutes' : 'seconds'] as const : []),
    ...(has('distance') ? ['distance_m'] as const : []),
    ...(has('weight') ? ['added_kg'] as const : []),
    ...(has('edge') ? ['edge_mm'] as const : []),
  ];
}

/** Where an exercise someone made starts, until they type their own numbers. */
export function startTarget(tracks: readonly Track[]): Values {
  const has = (t: Track) => tracks.includes(t);
  const v: Values = {};
  if (has('sets')) Object.assign(v, { sets: 3, rest_s: has('edge') ? 180 : 120 });
  if (has('reps')) v[has('time') ? 'reps_per_set' : 'reps'] = 5;
  if (has('time')) {
    if (has('reps')) v.on_s = has('edge') ? 7 : 10;
    else if (has('sets') || has('edge')) v.seconds = has('edge') ? 10 : 30;
    else v.minutes = 20;
  }
  if (has('distance')) v.distance_m = has('sets') || has('reps') ? 50 : 5000;
  if (has('weight')) v.added_kg = 0;
  if (has('edge')) v.edge_mm = 20;
  if (has('sides')) v.each_side = true;
  return v;
}

/** The same numbers under other ticks: keeps what still applies, starts what is new, drops the rest. */
export function fit(v: Values, tracks: readonly Track[]): Values {
  const start = startTarget(tracks), both = tracks.includes('reps') && tracks.includes('time');
  const one = (s: Values, max = false): Values => {
    const out: Values = {}, reps = s.reps ?? s.reps_per_set;
    const limit = max ? maxOf(tracks) : null;
    if (tracks.includes('reps') && limit !== 'reps') out[both ? 'reps_per_set' : 'reps'] = reps ?? start.reps ?? start.reps_per_set;
    if (tracks.includes('time') && limit !== 'time') {
      const seconds = s.seconds ?? s.on_s;
      if (both) out.on_s = seconds ?? (s.minutes ? s.minutes * 60 : start.on_s);
      else if (s.minutes != null) out.minutes = s.minutes;
      else if (seconds != null) out.seconds = seconds;
      else if (start.minutes != null) out.minutes = start.minutes;
      else out.seconds = start.seconds;
    }
    for (const [t, f] of [['distance', 'distance_m'], ['weight', 'added_kg'], ['edge', 'edge_mm']] as const) if (tracks.includes(t)) out[f] = s[f] ?? start[f];
    return out;
  };
  const max = !!v.max && maxOf(tracks) != null;
  const sides = tracks.includes('sides');
  const out: Values = { ...one(v, max), ...(max && { max }), ...(sides && { each_side: true }) };
  if (!tracks.includes('sets')) return out;
  out.sets = v.sets ?? start.sets;
  if (v.rest_s != null || v.sets == null) out.rest_s = v.rest_s ?? start.rest_s;
  if (both && v.off_s != null) out.off_s = v.off_s;
  // No longer on each side: the left sets stay, or the only ones there are.
  const kept = sides ? v.by_set : SIDES.map((s) => setsOf(v, s)).find((l) => l?.length) ?? v.by_set;
  if (kept?.length) out.by_set = kept.map((s) => ({ ...one(s, max), ...(sides && s.side && { side: s.side }) }) as SetValues);
  return out;
}

const main = (tracks: readonly Track[], s: SetValues) => {
  const m = maxOf(tracks);
  return m === 'reps' ? s.reps ?? s.reps_per_set : m === 'time' ? s.seconds ?? s.minutes ?? s.on_s : s.distance_m ?? s.added_kg ?? s.edge_mm;
};

/**
 * Ready to save. Sets that turn out equal are kept as one line; for sets that differ, the line holds how many,
 * the lowest reps or time (a short set is a missed target) and the first set's weight and edge.
 * In a log (done), sets left empty weren't done. Left and right are only kept apart when they differ, or when one was
 * left out; the line then counts the sets of the side with fewer, so the weaker side is what next week goes on from.
 */
export function tidy(v: Values, tracks: readonly Track[], done = false): Values {
  const { by_set, ...rest } = withSides(v, tracks);
  if (!by_set?.length) return rest;
  let rows = by_set.map((s) => Object.fromEntries(Object.entries(s).filter(([, x]) => x != null)) as SetValues);
  const filled = rows.filter((s) => main(tracks, s) != null);
  if ((done || rows.some((s) => s.side)) && filled.length) rows = filled;
  const [left, right] = SIDES.map((side) => rows.filter((s) => s.side === side).map(({ side: _, ...s }) => s as SetValues));
  const equal = (a: SetValues, b: SetValues) => SET_FIELDS.every((f) => (a[f] ?? null) === (b[f] ?? null));
  if (left.length && left.length === right.length && left.every((s, i) => equal(s, right[i]))) rows = left;
  const sided = rows.some((s) => s.side);
  const line: Values = { ...rest, sets: !sided ? rows.length : Math.min(...[left.length, right.length].filter(Boolean)) };
  for (const f of SET_FIELDS) {
    const all = rows.map((s) => s[f]).filter((x) => x != null);
    if (!all.length) delete line[f];
    else line[f] = f === 'added_kg' || f === 'edge_mm' ? rows[0][f] ?? all[0] : Math.min(...all);
  }
  if (done && filled.length) delete line.max;
  const same = !sided && rows.every((s) => equal(s, rows[0]));
  return same ? line : { ...line, by_set: rows };
}
