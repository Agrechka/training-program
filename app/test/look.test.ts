import { describe, expect, it } from 'vitest';
import { CATALOG, type Focus } from 'coach-core';
import { EXERCISE_ICONS } from '../src/lib/icons.ts';
import { lookOf } from '../src/lib/look.ts';
import { formatTarget } from '../src/lib/values.ts';

describe('exercise look', () => {
  it('offers 40 icons, with keys the database accepts', () => {
    expect(Object.keys(EXERCISE_ICONS)).toHaveLength(40);
    for (const k of Object.keys(EXERCISE_ICONS)) expect(k).toMatch(/^[a-z0-9-]{1,40}$/);
  });
  it('uses the choice, and falls back for missing or unknown values', () => {
    expect(lookOf({ icon: 'run', type: 'HANG' })).toEqual({ icon: 'run', color: 'blue' });
    expect(lookOf({ type: 'SESSION', discipline: 'rope' }).icon).toBe('rope-climbing');
    expect(lookOf({ icon: 'constructor', type: 'HANG' })).toEqual({ icon: 'hang', color: 'blue' });
    for (const type of ['HANG', 'REPS', 'TIMED', 'SESSION', null]) expect(EXERCISE_ICONS).toHaveProperty(lookOf({ type }).icon);
  });
  it('takes its colour from what it trains, gray until that is known', () => {
    const own = (focus: Focus[]) => lookOf({ type: 'REPS', movement_key: 'own-x', focus }).color;
    expect(own([])).toBe('gray');
    expect(own(['strength'])).toBe('gray');
    expect(own(['legs', 'strength'])).toBe('yellow');
    expect(own(['cardio'])).toBe('purple');
    expect(own(['cardio', 'fingers'])).toBe('blue');
    for (const e of CATALOG) expect(lookOf(e).color).not.toBe('gray');
  });
  it('knows every catalog icon', () => {
    for (const e of CATALOG) expect(EXERCISE_ICONS).toHaveProperty(e.icon);
  });
  it('writes sets of separate hangs plainly', () => {
    expect(formatTarget('HANG', { sets: 3, reps_per_set: 3, on_s: 7, off_s: 53, edge_mm: 20 })).toBe('3×3×7s @20mm');
    expect(formatTarget('HANG', { sets: 4, reps_per_set: 6, on_s: 7, off_s: 3, edge_mm: 20 })).toBe('7/3s ×6 ×4 @20mm');
  });
});
