import { fit, groupOf, isClimbing, setsOf, SIDES, onlySide, tracksFor, withSides, type ExType, type Focus, type NumberField, type SetField, type SetValues, type Sortable, type Track, type Values } from 'coach-core';

export const FIELDS = [
  'sets', 'reps', 'seconds', 'added_kg', 'edge_mm', 'minutes', 'on_s', 'off_s', 'reps_per_set', 'distance_m', 'rest_s',
] as const satisfies readonly NumberField[];
type Prefix = 'target_' | 'actual_' | 'base_';

/** Reads prefixed typed columns (target_*, actual_*, base_*) into a Values object. */
export function readValues(row: Record<string, unknown>, prefix: Prefix): Values {
  const v: Values = {};
  for (const f of FIELDS) {
    const x = row[prefix + f];
    if (x !== null && x !== undefined) v[f] = Number(x);
  }
  if (row[`${prefix}max`]) v.max = true;
  if (row[`${prefix}each_side`]) v.each_side = true;
  if (row[`${prefix}by_set`]) v.by_set = row[`${prefix}by_set`] as SetValues[];
  return v;
}

export type Columns = Record<string, number | boolean | SetValues[] | null>;
export function writeValues(v: Values, prefix: Prefix): Columns {
  const out: Columns = {};
  // Rest and "max" are only planned: logs have no column for them.
  for (const f of FIELDS) if (f !== 'rest_s' || prefix !== 'actual_') out[prefix + f] = v[f] ?? null;
  if (prefix !== 'actual_') out[`${prefix}max`] = !!v.max;
  out[`${prefix}each_side`] = !!v.each_side;
  out[`${prefix}by_set`] = v.by_set?.length ? v.by_set : null;
  return out;
}

export const LABEL: Record<SetField, string> = {
  reps: 'reps', reps_per_set: 'reps', seconds: 'sec', on_s: 'sec each', minutes: 'min', distance_m: 'm', added_kg: 'kg', edge_mm: 'mm',
};

/** What was done: the log's numbers, and the target's for what it leaves out (old one-tap logs are empty). */
export function performed(target: Values, actual: Values | null | undefined): Values {
  if (!actual || !Object.keys(actual).length) return target;
  const counted = actual.reps ?? actual.reps_per_set ?? actual.seconds ?? actual.minutes;
  return { ...target, ...actual, by_set: actual.by_set ?? null, each_side: !!actual.each_side, max: target.max && counted == null };
}

/** An exercise's numbers as it tracks them now: its ticks may have changed since they were planned. */
export const asTracked = (e: Sortable & { type: ExType; tracks?: Track[] | null }, v: Values): Values =>
  withSides(e.tracks ? fit(v, sidesToo(tracksFor(e, v), v)) : v, tracksFor(e, v));
/** A plan with left and right split stays split, though its exercise usually isn't. */
export const sidesToo = (tracks: Track[], v: Values): Track[] => (v.each_side && !tracks.includes('sides') ? [...tracks, 'sides'] : tracks);

const signed = (kg: number) => `${kg < 0 ? '−' : '+'}${Math.abs(kg)}`;
const metres = (m: number) => (m >= 1000 ? `${Math.round(m / 10) / 100} km` : `${m} m`);

/** One set, or every set when they're equal: "5 +10kg", "10s +5kg @20mm", "5 km in 30 min". */
function one(v: Values, prefix = '', word = ''): string {
  const reps = v.reps ?? v.reps_per_set;
  const time = v.minutes ? `${v.minutes} min` : v.seconds != null ? `${v.seconds}s` : '';
  const far = v.distance_m ? metres(v.distance_m) : '';
  const count = v.on_s != null ? `${reps ? `${reps}×` : ''}${v.on_s}s` : v.max ? 'max' : reps != null ? `${reps}${far ? '' : word}` : time;
  const main = !far ? count : !count ? far : count === time ? `${far} in ${time}` : `${count}×${far}`;
  return `${main ? prefix + main : ''}${main && v.each_side ? ' per side' : ''}${v.added_kg ? ` ${signed(v.added_kg)}kg` : ''}${v.edge_mm ? ` @${v.edge_mm}mm` : ''}`.trim();
}

const UNIT: Partial<Record<SetField, string>> = { reps: ' reps', reps_per_set: ' reps', seconds: 's', minutes: ' min' };
const COUNTED = ['reps', 'reps_per_set', 'seconds', 'minutes'] as const;
/** When only one number differs: "12, 10, 9 reps +5kg". Otherwise every set. */
function each(v: Values): string {
  const rows = v.by_set!.map(({ side: _, ...r }) => r), side = v.each_side ? ' per side' : '', fields = [...new Set(rows.flatMap((r) => Object.keys(r) as SetField[]))];
  const differ = fields.filter((f) => rows.some((r) => (r[f] ?? null) !== (rows[0][f] ?? null)));
  const f = COUNTED.find((x) => x === differ[0]);
  if (differ.length === 1 && f && rows[0].on_s == null && !rows[0].distance_m) return `${rows.map((r) => r[f] ?? '–').join(', ')}${UNIT[f]}${side} ${one({ added_kg: rows[0].added_kg, edge_mm: rows[0].edge_mm })}`.trim();
  return `${side ? 'Per side: ' : ''}${rows.map((r) => one({ ...r, max: v.max }, '', ' reps')).join(' · ')}`;
}

/** Left and right apart (the letter never ends a line): "L 3×8 +10kg · R 3×8 +7.5kg", "Left only: 3×8 +10kg". */
function bySide(type: ExType, v: Values): string {
  const only = onlySide(v);
  return SIDES.flatMap((side) => {
    const sets = setsOf(v, side)!.map(({ side: _, ...r }) => r);
    if (!sets.length) return [];
    const same = sets.every((s) => JSON.stringify(Object.entries(s).sort()) === JSON.stringify(Object.entries(sets[0]).sort()));
    const text = formatTarget(type, { ...v, each_side: false, ...(same ? { ...sets[0], by_set: null } : { by_set: sets }), sets: sets.length });
    return [only ? `${side === 'left' ? 'Left' : 'Right'} only: ${text}` : `${side === 'left' ? 'L' : 'R'}\u00a0${text}`];
  }).join(' · ');
}

/** "5×10s +12kg @20mm", "3×3 −10kg", "7/3s ×6 ×3 +5kg @20mm", "20 min", "12, 10, 9 reps". */
export function formatTarget(type: ExType, v: Values): string {
  if (v.by_set?.some((s) => s.side)) return bySide(type, v);
  if (v.by_set?.length) return each(v);
  // Repeaters: short rests between reps.
  if (v.on_s != null && v.off_s != null && v.off_s < 20) return `${v.on_s}/${v.off_s}s ×${v.reps_per_set}${v.sets ? ` ×${v.sets}` : ''}${v.each_side ? ' per side' : ''} ${one({ added_kg: v.added_kg, edge_mm: v.edge_mm })}`.trim();
  const unnamed = v.sets && !one({ ...v, added_kg: null, edge_mm: null });
  if (unnamed) return `${type === 'REPS' || type === 'HANG' ? `${v.sets}×?` : `${v.sets} set${v.sets === 1 ? '' : 's'}`} ${one(v)}`.trim();
  return one(v, v.sets ? `${v.sets}×` : '', v.sets ? '' : ' reps') || (type === 'SESSION' ? 'session' : '');
}

/** For a closed card: "5 sets · 5–10s" instead of every set. */
export function formatShort(type: ExType, v: Values): string {
  const full = formatTarget(type, v);
  // Left and right that each fit in "3×8 +10kg" are shown whole.
  const apart = SIDES.map((s) => setsOf(v, s)), only = onlySide(v);
  if (!v.by_set?.length || !full.includes(' · ') || (apart[0] && full.split(' · ').length <= 2)) return full;
  const f = COUNTED.find((x) => v.by_set!.some((r) => r[x] != null));
  const all = f ? v.by_set.map((r) => r[f]).filter((x) => x != null) : [];
  const [lo, hi] = [Math.min(...all), Math.max(...all)];
  const count = apart[0] ? Math.max(...apart.map((l) => l!.length)) : v.by_set.length;
  return `${only ? (only === 'left' ? 'Left only: ' : 'Right only: ') : ''}${count} sets${v.each_side && !only ? ' per side' : ''}${f ? ` · ${lo === hi ? lo : `${lo}–${hi}`}${UNIT[f]}` : ''}`;
}

const span = (s: number) => (s < 60 || s % 30 ? `${s} s` : `${s / 60} min`);
/** "3 min between sets, 3 s between reps". Empty when the plan says nothing. */
export const restText = (v: Values) => [
  v.sets && v.rest_s ? `${span(v.rest_s)} between sets` : '', v.on_s != null && v.off_s ? `${span(v.off_s)} between reps` : '',
].filter(Boolean).join(', ');

/** The label of a done log: "RPE 7", or "Done" when it was logged without one (allowed when the app doesn't suggest a target). */
export function effort(rpe: number | null | undefined): string {
  return rpe != null ? `RPE ${rpe}` : 'Done';
}

/** Why a target changed, for the week's card: "RPE 8: +1 kg" → "+1 kg since last week (RPE 8)". Other reasons stay as they are. */
export function reasonText(reason: string): string {
  const m = /^(.+?): (hold|[+−]\d+(?:\.\d+)? \S+)(.*)$/.exec(reason);
  if (!m) return reason;
  const more = m[3].trim().replace(/^\((.*)\)$/, '$1'); // "(or try a harder variant)"
  return `${m[2] === 'hold' ? 'Same as last week' : `${m[2]} since last week`} (${m[1]}${more ? `, ${more}` : ''})`;
}

/** The 1–5 flexibility rating fits timed mobility work in minutes. Not climbing, and not cardio: a run isn't
    stretching (report aead61da). Timed exercises without tags keep it. An exercise someone made has its tags on its
    library row. */
export const asksFlexibility = (e: Sortable & { library?: { focus?: Focus[] | null } | null }, type: ExType, tracks: readonly Track[], target: Values) =>
  type === 'TIMED' && !isClimbing(e) && groupOf({ ...e, focus: e.focus?.length ? e.focus : e.library?.focus }) !== 'cardio'
  && tracks.every((t) => t === 'time') && target.seconds == null;
