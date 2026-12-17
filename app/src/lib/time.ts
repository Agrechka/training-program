import { estimateMinutes, formatMinutes } from 'coach-core';
import type { Item, NewExercise, Week } from './data.svelte.ts';

const timeOf = (week: Week, i: Item) => estimateMinutes(week.exercises.find((e) => e.id === i.exercise_id)!, i.target);
/** One exercise of the week, in minutes. */
export const itemMinutes = (week: Week, i: Item) => timeOf(week, i).minutes;
export const minutesOf = (week: Week, items: Item[]) => items.reduce((sum, i) => sum + timeOf(week, i).minutes, 0);
/** How many different exercises have no known time, and count as the placeholder. */
export const unknownTimes = (week: Week) => new Set(week.items.filter((i) => !timeOf(week, i).known).map((i) => i.exercise_id)).size;

const plural = (n: number) => `${n} exercise${n === 1 ? '' : 's'}`;
/** "11 exercises · about 2 h 30" */
export const weekTotal = (week: Week) => `${plural(week.items.length)} · about ${formatMinutes(minutesOf(week, week.items))}`;

/** To the nearest 5 minutes, like every time in the app: "2:30", "0:45". */
const clock = (minutes: number) => {
  const m = Math.round(minutes / 5) * 5;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
};
/** "Week total: 2:30 (20 min a day)": the whole week, and that spread over its 7 days. */
export const weekTime = (week: Week) => {
  const m = minutesOf(week, week.items), day = Math.max(5, Math.round(m / 7 / 5) * 5);
  return { total: `Week total: ${clock(m)}`, perDay: `(${day < 60 ? `${day} min` : clock(day)} a day)` };
};

/** One session of an exercise while making a block: "15 min", or "15 min each" when it's done more than once a week. */
export const sessionTime = (e: NewExercise) =>
  `${formatMinutes(estimateMinutes(e, e.target).minutes)}${e.sessions_per_week > 1 ? ' each' : ''}`;
/** "12 a week · about 7 h 10", while making or editing a block. */
export const blockWeekTotal = (list: NewExercise[]) =>
  `${list.reduce((n, e) => n + (e.sessions_per_week || 0), 0)} a week · about ${formatMinutes(list.reduce((n, e) => n + (e.sessions_per_week || 0) * estimateMinutes(e, e.target).minutes, 0))}`;
