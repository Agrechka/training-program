// Global plan timeline (decision D8: dates slide with reality).
// Dates are ISO yyyy-mm-dd strings, computed in UTC days. Never stored.

import type { Theme } from './types.ts';

export interface PlanBlockIn {
  id: string;
  theme: Theme;
  planned_weeks: number;
  rest_weeks_after: number;
  status: 'planned' | 'active' | 'done' | 'skipped';
  /** For active and done blocks. */
  program?: {
    start_date: string;
    weeks: number;
    completed_at?: string | null;
  } | null;
}

export interface CurrentWeek {
  week_no: number;
  /** When this week started (previous review's accepted_at, or the program start). */
  started_at: string;
}

export interface PauseIn {
  start_date: string;
  end_date: string | null;
  /** Expected return date for an open pause. */
  expected_end?: string | null;
}

export interface TimelineEntry {
  kind: 'block' | 'rest';
  blockId: string;
  theme: Theme;
  start: string;
  end: string;
  state: 'past' | 'current' | 'future';
}

const DAY = 86_400_000;
export const toDay = (iso: string) => Math.floor(Date.parse(iso.slice(0, 10) + 'T00:00:00Z') / DAY);
export const fromDay = (d: number) => new Date(d * DAY).toISOString().slice(0, 10);

/**
 * Builds the plan timeline.
 * - Done blocks show their real dates.
 * - The active block ends at max(today, current week start + 7 days) + remaining weeks.
 *   If paused, the current week restarts on the expected return date (or today).
 * - Rest weeks and planned blocks follow; skipped blocks are left out.
 */
export function timeline(input: {
  today: string;
  blocks: PlanBlockIn[];
  currentWeek?: CurrentWeek | null;
  openPause?: PauseIn | null;
}): TimelineEntry[] {
  const today = toDay(input.today);
  const out: TimelineEntry[] = [];
  const resumeDay = input.openPause
    ? Math.max(today, input.openPause.expected_end ? toDay(input.openPause.expected_end) : today)
    : null;
  let cursor: number | null = null; // day the next thing starts

  for (const b of input.blocks) {
    if (b.status === 'skipped') continue;
    let start: number;
    let end: number;
    let state: TimelineEntry['state'];

    if (b.status === 'done' && b.program) {
      start = toDay(b.program.start_date);
      end = b.program.completed_at
        ? toDay(b.program.completed_at)
        : start + b.program.weeks * 7;
      state = 'past';
    } else if (b.status === 'active' && b.program) {
      start = toDay(b.program.start_date);
      const wk = input.currentWeek ?? { week_no: 1, started_at: b.program.start_date };
      const remaining = Math.max(0, b.program.weeks - wk.week_no);
      if (resumeDay != null) {
        end = resumeDay + (remaining + 1) * 7;
      } else {
        end = Math.max(today, toDay(wk.started_at) + 7) + remaining * 7;
      }
      state = 'current';
    } else {
      start = cursor ?? (resumeDay ?? today);
      if (resumeDay != null) start = Math.max(start, resumeDay);
      start = Math.max(start, today);
      end = start + b.planned_weeks * 7;
      state = 'future';
    }

    out.push({ kind: 'block', blockId: b.id, theme: b.theme, start: fromDay(start), end: fromDay(end), state });

    if (b.rest_weeks_after > 0) {
      let restStart = end;
      let restEnd = end + b.rest_weeks_after * 7;
      let restState: TimelineEntry['state'] = state === 'current' ? 'future' : state;
      if (state === 'past') {
        // Rest after a finished block: it may be happening now; it can't end before today.
        if (restEnd > today) {
          restState = restStart <= today ? 'current' : 'future';
          if (resumeDay != null) restEnd = Math.max(restEnd, resumeDay);
        }
      }
      out.push({ kind: 'rest', blockId: b.id, theme: b.theme, start: fromDay(restStart), end: fromDay(restEnd), state: restState });
      cursor = restEnd;
    } else {
      cursor = end;
    }
    if (state === 'past' && cursor < today) cursor = null; // history: next block anchors on today
  }
  return out;
}
