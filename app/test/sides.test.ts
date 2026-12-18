import { expect, test } from 'vitest';
import type { SetValues } from 'coach-core';
import { formatShort, formatTarget, performed, readValues, writeValues } from '../src/lib/values.ts';

const side = (side: 'left' | 'right', ...rows: SetValues[]) => rows.map((r) => ({ side, ...r }));
const n = (reps: number, added_kg: number) => ({ reps, added_kg });
const f = (by_set: SetValues[]) => [formatTarget('REPS', { sets: 3, each_side: true, by_set }), formatShort('REPS', { sets: 3, each_side: true, by_set })].map((t) => t.replaceAll('\u00a0', ' '));

test('reading left and right back', () => {
  expect(formatTarget('REPS', { sets: 3, reps: 8, added_kg: 10, each_side: true })).toBe('3×8 per side +10kg');
  expect(formatTarget('HANG', { sets: 5, seconds: 10, edge_mm: 20, each_side: true })).toBe('5×10s per side @20mm');
  const a = 'L 3×8 +10kg · R 3×8 +7.5kg';
  expect(f([...side('left', n(8, 10), n(8, 10), n(8, 10)), ...side('right', n(8, 7.5), n(8, 7.5), n(8, 7.5))])).toEqual([a, a]);
  expect(f(side('left', n(8, 10), n(8, 10)))).toEqual(['Left only: 2×8 +10kg', 'Left only: 2×8 +10kg']);
  expect(f([...side('left', n(5, 0), n(5, 0), n(4, 0)), ...side('right', n(5, 0), n(4, 0), n(3, 0))])[0]).toBe('L 5, 5, 4 reps · R 5, 4, 3 reps');
  expect(f([...side('left', n(8, 10), n(7, 12)), ...side('right', n(8, 7), n(6, 10))])).toEqual(['L 8 reps +10kg · 7 reps +12kg · R 8 reps +7kg · 6 reps +10kg', '2 sets per side · 6–8 reps']);
  expect(f([n(8, 10), n(7, 10)])[0]).toBe('8, 7 reps per side +10kg');
});
test('an older log doesn’t become per side', () => {
  expect(performed({ sets: 3, reps: 8, each_side: true }, { sets: 3, reps: 8 }).each_side).toBe(false);
});
test('saved and read again', () => {
  const v = { sets: 1, reps: 4, each_side: true, by_set: [...side('left', n(5, 0)), ...side('right', n(4, 0))] };
  expect(readValues(writeValues(v, 'actual_'), 'actual_')).toEqual(v);
  expect(writeValues({ sets: 1 }, 'target_').target_each_side).toBe(false);
});
