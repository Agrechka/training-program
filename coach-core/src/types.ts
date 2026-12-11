// Shared types for the coach. Dependency-free so the app and the
// Supabase Edge Function (Deno) can both import this module.

export type Theme = 'general' | 'strength' | 'power' | 'power_endurance' | 'performance';

export const THEME_LABEL: Record<Theme, string> = {
  general: 'General fitness',
  strength: 'Strength',
  power: 'Power',
  power_endurance: 'Power endurance',
  performance: 'Performance',
};
export type ExType = 'TIMED' | 'REPS' | 'HANG' | 'SESSION';
export type Grip = 'half_crimp' | 'open_hand' | 'full_crimp' | 'pinch' | 'other';

/** Target or actual values. Which fields apply depends on the exercise type. */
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
}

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
  type: ExType;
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
