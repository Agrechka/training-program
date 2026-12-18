// Shared types for the coach. Dependency-free so the app and the
// Supabase Edge Function (Deno) can both import this module.

import type { Track } from './tracks.ts';

/** 'custom': a block the person fills and names themselves; it follows general fitness's rules and isn't a phase. */
export type Theme = 'general' | 'strength' | 'power' | 'power_endurance' | 'performance' | 'custom';

export const THEME_LABEL: Record<Theme, string> = {
  general: 'General fitness',
  strength: 'Strength',
  power: 'Power',
  power_endurance: 'Power endurance',
  performance: 'Performance',
  custom: 'Custom',
};
/** What a block is called: its phase, or a custom block's own name. */
export const blockLabel = (b: { theme: Theme; name?: string | null }) => (b.theme === 'custom' && b.name?.trim()) || THEME_LABEL[b.theme];
export type ExType = 'TIMED' | 'REPS' | 'HANG' | 'SESSION';
export type Grip = 'half_crimp' | 'open_hand' | 'full_crimp' | 'pinch' | 'other';

export type Side = 'left' | 'right';

/** What can differ from set to set. */
export interface SetValues {
  /** Only when left and right differ, or one side was left out: then every set says its side, the left ones first. */
  side?: Side | null;
  reps?: number | null;
  seconds?: number | null;
  minutes?: number | null;
  on_s?: number | null;
  reps_per_set?: number | null;
  distance_m?: number | null;
  /** Below 0: weight taken off. */
  added_kg?: number | null;
  edge_mm?: number | null;
}

/** Target or actual values. Which fields apply depends on what the exercise tracks (tracks.ts). */
export interface Values {
  sets?: number | null;
  reps?: number | null;
  seconds?: number | null;
  added_kg?: number | null;
  edge_mm?: number | null;
  minutes?: number | null;
  /** Repeaters: seconds on / off and hangs per set. */
  on_s?: number | null;
  off_s?: number | null;
  reps_per_set?: number | null;
  distance_m?: number | null;
  /** Rest between sets. Only planned, never logged. */
  rest_s?: number | null;
  /** Max sets: as many reps, or as long, as possible. */
  max?: boolean | null;
  /** Done one arm or leg at a time: the numbers are for each side, and a set is both. Always, or only in this plan or log. */
  each_side?: boolean | null;
  /** Only when the sets differ. The fields above then hold a summary (tidy() in tracks.ts). */
  by_set?: SetValues[] | null;
}

/** The fields that hold one number. */
export type NumberField = Exclude<keyof Values, 'max' | 'each_side' | 'by_set'>;

/** One logged session of an exercise, at any week or block. */
export interface HistoryLog {
  done: boolean;
  rpe: number | null;
  /** Actual values; missing fields mean "as targeted". */
  actual: Values;
  /** The target this log was against. */
  target: Values;
  /** True when the log belongs to the week being reviewed. */
  thisWeek: boolean;
}

export interface SuggestInput {
  theme: Theme;
  /** Which rules apply: rulesFor() in tracks.ts. */
  type: ExType;
  /** Only these numbers are changed. Missing: all of them. */
  tracks?: readonly Track[];
  /** A hang or weighted pull-ups: the steps follow the block's aim (isAimed). */
  aimed?: boolean;
  coachEnabled: boolean;
  /** The target of the week being reviewed (latest session's target). */
  lastTarget: Values;
  /** Logs of this movement (same grip), newest first, across weeks and blocks. */
  history: HistoryLog[];
  /** Length of a pause that just ended, in whole weeks (0 if none). */
  weeksOff: number;
}

export interface Suggestion {
  target: Values;
  reason: string;
}
