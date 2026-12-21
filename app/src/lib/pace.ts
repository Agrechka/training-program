// Where I am in the week, and whether I'm keeping up with it, counted in time.
import { formatMinutes } from 'coach-core';
import { dayOf } from './dates.ts';

export interface PaceInput {
  /** Each exercise of the week and its time in minutes. */
  items: readonly { id: string; minutes: number }[];
  logs: Readonly<Record<string, { done: boolean } | undefined>>;
  /** The week's day 1 (YYYY-MM-DD). */
  started: string;
  /** Its number, for the words when it's late. */
  weekNo?: number;
  today?: string;
  deload?: boolean;
}
export interface Pace {
  /** Day of the week, from 1. More than 7: the next week has started, and this one isn't finished. */
  day: number;
  /** Minutes done, and of how many: what the bar shows. */
  done: number;
  total: number;
  /** Where the bar should be by tonight, from 0 to 1. */
  goal: number;
  state: 'done' | 'ahead' | 'on' | 'behind' | 'late' | 'easy';
  /** The whole sentence, for a screen reader. */
  text: string;
  /** A few words beside the time: "On schedule", "1 h 05 behind". */
  short: string;
  /** Day 1's weekday, 0 = Monday: the letters under the 7 bars start there. */
  firstWeekday: number;
}

const noon = (day: string) => new Date(`${day}T12:00`);
const days = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / 86_400_000);

/** Day 1's weekday (0 = Monday) of a week whose day 1 is `started`, whatever day it is. */
export function firstWeekday(started?: string): number {
  return started ? (noon(started).getDay() + 6) % 7 : 0;
}

// Every week is 7 days, on a fixed rhythm from week 1 (owner, decision 2026-12-18-weeks-of-seven-days).
/** Day 1 of week n of a block whose week 1 starts on `weekOne`. */
export function weekStart(weekOne: string, weekNo: number): string {
  const d = noon(weekOne);
  d.setDate(d.getDate() + 7 * (weekNo - 1));
  return dayOf(d);
}
/** The calendar day (YYYY-MM-DD) of a weekday (1 = Monday) planned in the week whose day 1 is `started`: what is
    done is logged on the day it's planned for (owner, report e3bbf859). Weeks are 7 days, so it's one of them. */
export function dateOfDay(started: string | undefined, day: number | null | undefined): string | null {
  if (!started || !day) return null;
  const d = noon(started);
  d.setDate(d.getDate() + (day - 1 - (d.getDay() + 6) % 7 + 7) % 7);
  return dayOf(d);
}

/** Where today is for a week: before its day 1, in its 7 days, in the next 7 (it can still be finished), or past them. */
export function stateOf(started: string, today = dayOf(new Date())): 'waiting' | 'running' | 'late' | 'inactive' {
  const day = days(noon(started), noon(today)) + 1;
  return day < 1 ? 'waiting' : day <= 7 ? 'running' : day <= 14 ? 'late' : 'inactive';
}

/** How long ago the week whose day 1 is `started` ended (its day 7): "yesterday", "4 days ago", "3 weeks ago".
    Empty while it isn't over. */
export function endedWords(started: string, today = dayOf(new Date())): string {
  const n = days(noon(started), noon(today)) - 6;
  return n < 1 ? '' : n === 1 ? 'yesterday' : n < 7 ? `${n} days ago` : n < 14 ? '1 week ago' : `${Math.floor(n / 7)} weeks ago`;
}

export function paceOf({ items, logs, started, weekNo, today = dayOf(new Date()), deload = false }: PaceInput): Pace | null {
  if (!items.length) return null;
  const first = noon(started);
  const weekday = firstWeekday(started);
  const day = Math.max(1, days(first, noon(today)) + 1);
  // Late: the next week started on day 8; this one can be finished until day 14.
  const by = new Date(first);
  by.setDate(by.getDate() + 13);
  // With its date: the week itself began on a weekday, so "by Thursday" alone could be the day it ended.
  const byDay = day === 14 ? 'today' : `by ${by.toLocaleDateString('en-GB', { weekday: 'long' })} ${by.getDate()}`;

  const open = items.filter((i) => logs[i.id]?.done !== false); // a skipped one isn't expected any more
  const total = open.reduce((n, i) => n + i.minutes, 0);
  const done = open.filter((i) => logs[i.id]?.done).reduce((n, i) => n + i.minutes, 0);
  /** Expected by the end of a day: the week's time, an even share a day. */
  const share = (n: number) => (total * Math.min(7, n)) / 7;
  // No margin (owner, 2026-12-18): less than what was due by last night is behind, by however little;
  // more than today's share too is ahead. Today isn't over, so it isn't late yet.
  const late = Math.ceil(share(day - 1) - done - 1e-9);
  const goal = share(day);
  const all = open.every((i) => logs[i.id]?.done);
  const state = all ? 'done' : day > 7 ? 'late' : deload ? 'easy' : late > 0 ? 'behind' : done > goal + 1e-9 ? 'ahead' : 'on';
  return {
    day, done, total, goal: total ? goal / total : 1, state, firstWeekday: weekday,
    short: { done: 'All done', easy: 'Easy week', ahead: 'Ahead of schedule', on: 'On schedule', behind: `${formatMinutes(late)} behind`, late: `Finish ${byDay}` }[state],
    text: {
      done: done ? 'All done this week' : 'Nothing left this week', easy: 'An easy week: no rush', ahead: 'Ahead of schedule for this week’s objectives',
      on: 'On schedule to meet this week’s objectives', behind: `Behind schedule by ${formatMinutes(late)}: pick up the pace`,
      late: deload ? `Your next block can start. Finish your deload week ${byDay} to keep your rhythm` : weekNo ? `Week ${weekNo + 1} has started. Finish week ${weekNo} ${byDay} to keep your block going` : `The next week has started. Finish this one ${byDay} to keep your block going`,
    }[state],
  };
}
