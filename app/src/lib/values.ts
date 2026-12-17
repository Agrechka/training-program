import type { ExType, Values } from 'coach-core';

export const FIELDS = [
  'sets', 'reps', 'seconds', 'added_kg', 'edge_mm', 'minutes', 'on_s', 'off_s', 'reps_per_set',
] as const satisfies readonly (keyof Values)[];
export type Field = (typeof FIELDS)[number];

/** Reads prefixed typed columns (target_*, actual_*, base_*) into a Values object. */
export function readValues(row: Record<string, unknown>, prefix: 'target_' | 'actual_' | 'base_'): Values {
  const v: Values = {};
  for (const f of FIELDS) {
    const x = row[prefix + f];
    if (x !== null && x !== undefined) v[f] = Number(x);
  }
  return v;
}

export function writeValues(v: Values, prefix: 'target_' | 'actual_' | 'base_'): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const f of FIELDS) out[prefix + f] = v[f] ?? null;
  return out;
}

/** Fields the athlete sees and edits per type. */
export function fieldsFor(type: ExType, v?: Values): Field[] {
  switch (type) {
    case 'REPS':
      return ['sets', 'reps', 'added_kg'];
    case 'HANG':
      return v && v.on_s != null
        ? ['sets', 'on_s', 'off_s', 'reps_per_set', 'added_kg', 'edge_mm']
        : ['sets', 'seconds', 'added_kg', 'edge_mm'];
    case 'TIMED':
      return v && v.seconds != null ? ['sets', 'seconds'] : ['minutes'];
    case 'SESSION':
      return ['minutes'];
  }
}

/** Where an exercise someone made starts, until they type their own numbers. */
export function startTarget(type: ExType): Values {
  switch (type) {
    case 'REPS':
      return { sets: 3, reps: 5, added_kg: 0 };
    case 'HANG':
      return { sets: 5, seconds: 10, added_kg: 0, edge_mm: 20 };
    case 'TIMED':
      return { minutes: 20 };
    case 'SESSION':
      return {};
  }
}

export const LABEL: Record<Field, string> = {
  sets: 'sets', reps: 'reps', seconds: 'sec', added_kg: 'kg', edge_mm: 'mm',
  minutes: 'min', on_s: 'on s', off_s: 'off s', reps_per_set: 'hangs/set',
};

/** "5×10s +12kg @20mm", "3×3 +18kg", "7/3s ×6 ×3 +5kg @20mm", "20 min". */
export function formatTarget(type: ExType, v: Values): string {
  const kg = v.added_kg ? ` +${v.added_kg}kg` : '';
  switch (type) {
    case 'REPS':
      return `${v.sets ?? '?'}×${v.reps ?? '?'}${kg}`;
    case 'HANG': {
      const edge = v.edge_mm ? ` @${v.edge_mm}mm` : '';
      // Long rests: separate hangs, not repeaters.
      if (v.on_s != null && (v.off_s ?? 0) >= 20) return `${v.sets}×${v.reps_per_set}×${v.on_s}s${kg}${edge}`;
      if (v.on_s != null) return `${v.on_s}/${v.off_s}s ×${v.reps_per_set} ×${v.sets}${kg}${edge}`;
      return `${v.sets ?? '?'}×${v.seconds ?? '?'}s${kg}${edge}`;
    }
    case 'TIMED':
      return v.minutes ? `${v.minutes} min` : v.seconds ? `${v.sets ? `${v.sets}×` : ''}${v.seconds}s` : '';
    case 'SESSION':
      return v.minutes ? `${v.minutes} min` : 'session';
  }
}

/** The label of a done log: "RPE 7", or "Done" when it was logged without one (allowed when the app doesn't suggest a target). */
export function effort(rpe: number | null | undefined): string {
  return rpe != null ? `RPE ${rpe}` : 'Done';
}
