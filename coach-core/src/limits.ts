// The ONLY home for coaching numbers (decision D4). The rules engine, the
// AI validator and the AI prompt's limits block all read from here.
// Tune the numbers here, nowhere else.

import type { Theme } from './types.ts';

export type Step =
  | { kind: 'kg'; delta: number }
  | { kind: 'sets'; delta: number }
  | { kind: 'reps'; delta: number }
  | { kind: 'hold' };

export interface Row {
  /** RPE <= 6 */
  easy: Step;
  /** RPE 7–8 */
  moderate: Step;
  /** RPE 9 */
  hard: Step;
  /** RPE 10 */
  max: Step;
  /** Missed target, or RPE 10 two sessions running. */
  backoff: Step;
}

const kg = (delta: number): Step => ({ kind: 'kg', delta });
const sets = (delta: number): Step => ({ kind: 'sets', delta });
const reps = (delta: number): Step => ({ kind: 'reps', delta });
const hold: Step = { kind: 'hold' };

const BASE_TABLE: Record<Exclude<Theme, 'custom'>, { REPS: Row; HANG: Row }> = {
  strength: {
    REPS: { easy: kg(2), moderate: kg(1), hard: hold, max: hold, backoff: kg(-2) },
    HANG: { easy: kg(2), moderate: kg(1), hard: hold, max: hold, backoff: kg(-2) },
  },
  power: {
    REPS: { easy: kg(1), moderate: hold, hard: kg(-1), max: kg(-2), backoff: kg(-2) },
    HANG: { easy: kg(1), moderate: hold, hard: kg(-1), max: kg(-2), backoff: kg(-2) },
  },
  power_endurance: {
    REPS: { easy: sets(1), moderate: reps(1), hard: hold, max: hold, backoff: sets(-1) },
    HANG: { easy: kg(1), moderate: hold, hard: hold, max: kg(-1), backoff: kg(-2) },
  },
  // Performance: keep intensity, never add load or volume; back off when it's too hard.
  performance: {
    REPS: { easy: hold, moderate: hold, hard: hold, max: kg(-1), backoff: kg(-2) },
    HANG: { easy: hold, moderate: hold, hard: hold, max: kg(-1), backoff: kg(-2) },
  },
  general: {
    REPS: { easy: sets(1), moderate: reps(1), hard: hold, max: hold, backoff: sets(-1) },
    HANG: { easy: kg(1), moderate: hold, hard: hold, max: kg(-1), backoff: kg(-2) },
  },
};

/** A custom block follows general fitness's steps. */
export const TABLE: Record<Theme, { REPS: Row; HANG: Row }> = { ...BASE_TABLE, custom: BASE_TABLE.general };

export const LIMITS = {
  /** Strength blocks: REPS targets are capped at this many reps. */
  strengthMaxReps: 5,
  /** Suggestions never take weight off, unless the athlete already does (an added weight below 0). */
  minAddedKg: 0,
  minSets: 1,
  /** Re-entry after a pause (rule 1b). */
  reentry: { weeksForKgDrop: 2, kgDrop: 2, weeksForSetDrop: 4, setDrop: 1 },
  /** D12: how far an AI target may rise above the rules baseline. Decreases are always allowed. */
  aiCeiling: { kg: 1, sets: 1, reps: 1 },
  /** RPE bands. */
  rpe: { easyMax: 6, moderateMax: 8, hardMax: 9 },
  /** Auto-plan (autoplan.ts), from the blocks' planning tips in guide.ts: the fewest days from one to the next
      (2 = a day between them). */
  plan: { hardDays: 2, hangs: 3, pumpy: 3, projects: 2 },
  /** How often one exercise can be done in a week: up to 5 times a day. The database has the same check. */
  maxTimesAWeek: 35,
} as const;

/** Plain-text limits block for the AI prompt; overrides any number in the principles (D4). */
export function limitsBlock(): string {
  const fmt = (s: Step) =>
    s.kind === 'hold' ? 'hold' : `${s.delta > 0 ? '+' : ''}${s.delta} ${s.kind}`;
  const lines: string[] = [
    'LIMITS AND RULES BASELINE (these numbers override any number in the coaching principles):',
    `- Added weight never below ${LIMITS.minAddedKg} kg, unless the athlete's own is already below 0; sets never below ${LIMITS.minSets}.`,
    `- Strength blocks: REPS targets at most ${LIMITS.strengthMaxReps} reps.`,
    '- HANG: only the added weight may change; sets, seconds, repeaters and edge are the athlete\'s.',
    `- Your target may be at most +${LIMITS.aiCeiling.kg} kg, +${LIMITS.aiCeiling.sets} set, +${LIMITS.aiCeiling.reps} rep above the rules baseline. Lower is always allowed.`,
    `- Re-entry after ${LIMITS.reentry.weeksForKgDrop}+ weeks off: −${LIMITS.reentry.kgDrop} kg; after ${LIMITS.reentry.weeksForSetDrop}+ weeks also −${LIMITS.reentry.setDrop} set.`,
    '- Rules table (RPE ≤6 | 7–8 | 9 | 10 | missed or RPE 10 twice):',
  ];
  for (const theme of Object.keys(TABLE) as Theme[]) {
    for (const type of ['REPS', 'HANG'] as const) {
      const r = TABLE[theme][type];
      lines.push(
        `  ${theme} ${type}: ${[r.easy, r.moderate, r.hard, r.max, r.backoff].map(fmt).join(' | ')}`,
      );
    }
  }
  return lines.join('\n');
}
