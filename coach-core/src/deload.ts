// Every block ends with the same light week, to recover before the next one. Its start isn't
// configurable (the owner's decision); in that week, Edit week can change it (2026-12-18). programs.weeks counts training weeks; the deload is the week after them.

import { catalogById } from './catalog.ts';
import type { ProtocolExercise } from './protocol.ts';

const week = (id: string, sessions_per_week: number): ProtocolExercise => {
  const exercise = catalogById(id);
  return { exercise, sessions_per_week, target: { ...exercise.target } };
};
export const DELOAD: readonly ProtocolExercise[] = [week('no-pressure-climbing', 2), week('mobility', 3), week('easy-run', 2)];
export const DELOAD_TEXT = 'Light and fun, with no expectations, so you start the next block fresh.';

export const isDeload = (weekNo: number, trainingWeeks: number) => weekNo > trainingWeeks;
/** "Week 3", or "Deload week" after the training weeks. */
export const weekName = (weekNo: number, trainingWeeks: number) => (isDeload(weekNo, trainingWeeks) ? 'Deload week' : `Week ${weekNo}`);
