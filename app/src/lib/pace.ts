// Where I am in the week, and whether I'm keeping up with it.
import { dayOf } from './dates.ts';

export interface PaceInput {
  items: readonly { id: string; day?: number | null }[];
  logs: Readonly<Record<string, { done: boolean } | undefined>>;
  /** The day the week was started (YYYY-MM-DD). */
  started: string;
  today?: string;
  deload?: boolean;
}
export interface Pace {
  /** Day of the week, from 1. More than 7: the week wasn't finished yet. */
  day: number;
  /** Where the bar should be by tonight, from 0 to 1. */
  goal: number;
  state: 'done' | 'ahead' | 'on' | 'behind' | 'over' | 'easy';
  text: string;
}

const noon = (day: string) => new Date(`${day}T12:00`);
const days = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / 86_400_000);

export function paceOf({ items, logs, started, today = dayOf(new Date()), deload = false }: PaceInput): Pace | null {
  if (!items.length) return null;
  const first = noon(started);
  let weekday = (first.getDay() + 6) % 7; // 0 = Monday
  // Started at the weekend, usually right after finishing the last one: day 1 is Monday.
  if (weekday > 4) { first.setDate(first.getDate() + 7 - weekday); weekday = 0; }
  const day = Math.max(1, days(first, noon(today)) + 1);

  const open = items.filter((i) => logs[i.id]?.done !== false); // a skipped one isn't expected any more
  const done = open.filter((i) => logs[i.id]?.done).length;
  /** Expected by the end of a day: what was planned up to then, and an even share of what has no day. */
  const by = (n: number) => {
    const planned = open.filter((i) => i.day && (i.day - 1 - weekday + 7) % 7 < n).length;
    return planned + (open.filter((i) => !i.day).length * Math.min(7, n)) / 7;
  };
  const late = Math.floor(by(day - 1) + 1e-9) - done; // before today: today isn't over
  const goal = by(day);
  const state = done === open.length ? 'done' : deload ? 'easy' : day > 7 ? 'over' : late > 0 ? 'behind' : done > goal ? 'ahead' : 'on';
  return {
    day, goal: goal / items.length, state,
    text: {
      done: done ? 'All done this week' : 'Nothing left this week', easy: 'An easy week: no rush', ahead: 'You’re ahead of this week’s targets',
      on: 'You’re on track to meet your targets', behind: `Hurry up, you’re ${late} exercise${late === 1 ? '' : 's'} behind`,
      over: 'The 7 days are over: finish the week when you’re ready',
    }[state],
  };
}
