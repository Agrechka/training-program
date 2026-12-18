import { expect, test } from 'vitest';
import { CATALOG, canAdapt, estimateMinutes, fit, perSide, suggest, tidy, tracksFor, type SetValues, type Track, type Values } from '../src/index.ts';

const T: Track[] = ['sets', 'reps', 'weight', 'sides'];
const both = (l: SetValues[], r: SetValues[]): SetValues[] => [...l.map((s) => ({ ...s, side: 'left' as const })), ...r.map((s) => ({ ...s, side: 'right' as const }))];
const x = (n: number, reps: number, added_kg = 10): SetValues[] => Array.from({ length: n }, () => ({ reps, added_kg }));

test('19 recommended exercises are done on each side, with sets', () => {
  const list = CATALOG.filter((c) => perSide(c.id));
  expect(list).toHaveLength(19);
  for (const c of list) expect(tracksFor(c, c.target)).toEqual(expect.arrayContaining(['sets', 'sides']));
  expect(tracksFor(CATALOG.find((c) => c.id === 'weighted-pull-up')!, {})).not.toContain('sides');
});
test('the same on both sides is one line', () => {
  expect(tidy({ sets: 3, by_set: both(x(3, 8), x(3, 8)) }, T, true)).toEqual({ sets: 3, reps: 8, added_kg: 10, each_side: true });
  expect(tidy({ sets: 2, by_set: both([...x(1, 8), ...x(1, 6)], [...x(1, 8), ...x(1, 6)]) }, T, true).by_set).toEqual([...x(1, 8), ...x(1, 6)]);
});
test('sides that differ stay apart, and the line holds the weaker side', () => {
  expect(tidy({ sets: 3, by_set: both(x(3, 5), x(3, 4)) }, T, true)).toMatchObject({ sets: 3, reps: 4, by_set: both(x(3, 5), x(3, 4)) });
  const uneven = tidy({ sets: 3, by_set: both(x(3, 5), [...x(2, 5), {}]) }, T, true);
  expect(uneven.sets).toBe(2);
  expect(uneven.by_set).toHaveLength(5);
});
test('one side only is kept as such', () => {
  expect(tidy({ sets: 3, by_set: both(x(3, 8), []) }, T, true)).toMatchObject({ sets: 3, by_set: both(x(3, 8), []) });
});
test('without sides nothing changes', () => {
  expect(tidy({ sets: 3, reps: 8 }, ['sets', 'reps'])).toEqual({ sets: 3, reps: 8 });
});
test('no longer on each side: the left sets stay', () => {
  expect(fit({ sets: 2, each_side: true, by_set: both(x(2, 5), x(2, 4)) }, ['sets', 'reps', 'weight']).by_set).toEqual(x(2, 5));
});
test('the work counts for both sides, the rest once', () => {
  const e = { movement_key: 'mine', type: 'REPS' as const }, min = (v: Values) => estimateMinutes(e, v).minutes;
  expect(min({ sets: 3, reps: 10, rest_s: 120 })).toBe(8);
  expect(min({ sets: 3, reps: 10, rest_s: 120, each_side: true })).toBe(10);
  expect(min({ sets: 3, rest_s: 120, each_side: true, by_set: both(x(3, 10), x(3, 10, 5)) })).toBe(10);
  expect(min({ sets: 3, rest_s: 120, each_side: true, by_set: both(x(3, 10), []) })).toBe(8);
});
test('next week: the weaker side decides; other weights or one side hold', () => {
  const lastTarget: Values = { sets: 3, reps: 5, added_kg: 10, each_side: true };
  const next = (by_set: SetValues[]) => suggest({ theme: 'strength', type: 'REPS', tracks: T, coachEnabled: true, lastTarget, weeksOff: 0,
    history: [{ done: true, rpe: 7, thisWeek: true, target: lastTarget, actual: tidy({ sets: 3, by_set }, T, true) }] });
  expect(canAdapt(T, false, lastTarget)).toBe(true);
  expect(next(both(x(3, 5), x(3, 4))).reason).toContain('missed target');
  expect(next(both(x(3, 5), x(3, 5, 7.5)))).toEqual({ target: lastTarget, reason: 'your sets differed: hold' });
  expect(next(both(x(3, 5), []))).toEqual({ target: lastTarget, reason: 'one side done: hold' });
  expect(next(both(x(3, 5), x(3, 5))).target.each_side).toBe(true);
});
