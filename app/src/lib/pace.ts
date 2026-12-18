// Where I am in the week, and whether I'm keeping up with it, counted in time.
import { formatMinutes } from 'coach-core';
import { dayOf } from './dates.ts';

export interface PaceInput {
  /** Each exercise of the week and its time in minutes. */
  items: readonly { id: string; minutes: number }[];
  logs: Readonly<Record<string, { done: boolean } | undefined>>;
  /** The day the week was started (YYYY-MM-DD). */
  started: string;
  today?: string;
  deload?: boolean;
}
export interface Pace {
  /** Day of the week, from 1. More than 7: the week wasn't finished yet. */
  day: number;
  /** Minutes done, and of how many: what the bar shows. */
  done: number;
  total: number;
  /** Where the bar should be by tonight, from 0 to 1. */
  goal: number;
  state: 'done' | 'ahead' | 'on' | 'behind' | 'over' | 'easy';
  /** The whole sentence, for a screen reader. */
  text: string;
  /** A few words beside the time: "On schedule", "1 h 05 behind". */
  short: string;
  /** Day 1's weekday, 0 = Monday: the letters under the 7 bars start there. */
  firstWeekday: number;
}

const noon = (day: string) => new Date(`${day}T12:00`);
const days = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / 86_400_000);

/** Day 1's weekday (0 = Monday) of a week started on `started`: a week started at the weekend begins on Monday. */
export function firstWeekday(started?: string): number {
  if (!started) return 0;
  const weekday = (noon(started).getDay() + 6) % 7;
  return weekday > 4 ? 0 : weekday;
}

export function paceOf({ items, logs, started, today = dayOf(new Date()), deload = false }: PaceInput): Pace | null {
  if (!items.length) return null;
  const first = noon(started);
  let weekday = (first.getDay() + 6) % 7; // 0 = Monday
  // Started at the weekend, usually right after finishing the last one: day 1 is Monday.
  if (weekday > 4) { first.setDate(first.getDate() + 7 - weekday); weekday = 0; }
  const day = Math.max(1, days(first, noon(today)) + 1);

  const open = items.filter((i) => logs[i.id]?.done !== false); // a skipped one isn't expected any more
  const total = open.reduce((n, i) => n + i.minutes, 0);
  const done = open.filter((i) => logs[i.id]?.done).reduce((n, i) => n + i.minutes, 0);
  /** Expected by the end of a day: the week's time, an even share a day. */
  const by = (n: number) => (total * Math.min(7, n)) / 7;
  // No margin (owner, 2026-12-18): less than what was due by last night is behind, by however little;
  // more than today's share too is ahead. Today isn't over, so it isn't late yet.
  const late = Math.ceil(by(day - 1) - done - 1e-9);
  const goal = by(day);
  const all = open.every((i) => logs[i.id]?.done);
  const state = all ? 'done' : deload ? 'easy' : day > 7 ? 'over' : late > 0 ? 'behind' : done > goal + 1e-9 ? 'ahead' : 'on';
  return {
    day, done, total, goal: total ? goal / total : 1, state, firstWeekday: weekday,
    short: { done: 'All done', easy: 'Easy week', ahead: 'Ahead of schedule', on: 'On schedule', behind: `${formatMinutes(late)} behind`, over: '7 days over' }[state],
    text: {
      done: done ? 'All done this week' : 'Nothing left this week', easy: 'An easy week: no rush', ahead: 'Ahead of schedule for this week’s objectives',
      on: 'On schedule to meet this week’s objectives', behind: `Behind schedule by ${formatMinutes(late)}: pick up the pace`,
      over: 'The 7 days are over: finish the week when you’re ready',
    }[state],
  };
}
