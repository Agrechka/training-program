import { expect, test } from 'vitest';
import { sessionPlace } from '../src/lib/order.ts';

const s = (exercise_id: string, session_no: number, day: number | null = null, day_order: number | null = null) => ({ exercise_id, session_no, day, day_order });
const places = (week: ReturnType<typeof s>[]) => week.map((x) => sessionPlace(x, week));

test('sessions are numbered by day, not by when they were made', () => {
  expect(places([s('hang', 1), s('hang', 2)])).toEqual([1, 2]); // nothing planned
  expect(places([s('hang', 1, 4), s('hang', 2, 1)])).toEqual([2, 1]); // the second was moved before the first
  expect(places([s('hang', 1), s('hang', 2, 5), s('hang', 3, 2)])).toEqual([3, 2, 1]); // unplanned last
  expect(places([s('hang', 1, 3), s('hang', 2, 3)])).toEqual([1, 2]); // same day
  expect(places([s('hang', 1, 4), s('run', 1, 1), s('hang', 2, 6)])).toEqual([1, 1, 2]); // other exercises don't count
});

test('in the week\'s order: from its day 1, then by place in the day', () => {
  const week = [s('climb', 1, 3, 1), s('climb', 2, 3, 0)]; // the second was put first on Wednesday
  expect(week.map((x) => sessionPlace(x, week))).toEqual([2, 1]);
  const midweek = [s('climb', 1, 1), s('climb', 2, 4)]; // a week from Wednesday: Thursday comes before Monday
  expect(midweek.map((x) => sessionPlace(x, midweek, 2))).toEqual([2, 1]);
});
