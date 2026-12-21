import { describe, expect, it } from 'vitest';
import { CATALOG, type Focus } from 'coach-core';
import { asksFlexibility, formatShort, formatTarget, performed, readValues, reasonText, restText, writeValues } from '../src/lib/values.ts';

describe('numbers in words', () => {
  it('as before the ticks', () => {
    expect(formatTarget('HANG', { sets: 5, seconds: 10, added_kg: 12, edge_mm: 20 })).toBe('5×10s +12kg @20mm');
    expect(formatTarget('REPS', { sets: 3, reps: 3, added_kg: 18 })).toBe('3×3 +18kg');
    expect(formatTarget('REPS', { sets: 3, reps: 3, added_kg: 0 })).toBe('3×3');
    expect(formatTarget('HANG', { on_s: 7, off_s: 3, reps_per_set: 6, sets: 3, added_kg: 5, edge_mm: 20 })).toBe('7/3s ×6 ×3 +5kg @20mm');
    expect(formatTarget('HANG', { on_s: 7, off_s: 180, reps_per_set: 3, sets: 3, added_kg: 0, edge_mm: 20 })).toBe('3×3×7s @20mm');
    expect(formatTarget('TIMED', { minutes: 20 })).toBe('20 min');
    expect(formatTarget('TIMED', { sets: 4, seconds: 8 })).toBe('4×8s');
    expect(formatTarget('SESSION', {})).toBe('session');
    expect(formatTarget('SESSION', { minutes: 90 })).toBe('90 min');
    for (const e of CATALOG) expect(formatTarget(e.type, e.target), e.id).not.toMatch(/\?|undefined|null|NaN/);
  });
  it('new combinations', () => {
    expect(formatTarget('REPS', { sets: 5, max: true, added_kg: -10 })).toBe('5×max −10kg');
    expect(formatTarget('TIMED', { distance_m: 5200, minutes: 30 })).toBe('5.2 km in 30 min');
    expect(formatTarget('TIMED', { sets: 10, distance_m: 50 })).toBe('10×50 m');
    expect(formatTarget('REPS', { reps: 25 })).toBe('25 reps');
    expect(formatTarget('REPS', { reps: 25, added_kg: 5 })).toBe('25 reps +5kg');
    expect(formatTarget('TIMED', {})).toBe('');
    expect(formatTarget('TIMED', { sets: 3 })).toBe('3 sets');
    expect(formatTarget('TIMED', { sets: 3, added_kg: 20 })).toBe('3 sets +20kg');
    expect(formatTarget('TIMED', { added_kg: 20 })).toBe('+20kg');
  });
  it('sets that differ', () => {
    const reps = { sets: 3, reps: 9, by_set: [{ reps: 12 }, { reps: 10 }, { reps: 9 }] };
    expect(formatTarget('REPS', reps)).toBe('12, 10, 9 reps');
    expect(formatShort('REPS', reps)).toBe('12, 10, 9 reps');
    expect(formatTarget('REPS', { by_set: [{ reps: 12, added_kg: 5 }, { reps: 10, added_kg: 5 }] })).toBe('12, 10 reps +5kg');
    expect(formatTarget('REPS', { by_set: [{ reps: 5, added_kg: 10 }, { reps: 3, added_kg: 15 }] })).toBe('5 reps +10kg · 3 reps +15kg');
    const hangs = { sets: 2, by_set: [{ seconds: 10, added_kg: 5, edge_mm: 10 }, { seconds: 7, added_kg: -5, edge_mm: 20 }] };
    expect(formatTarget('HANG', hangs)).toBe('10s +5kg @10mm · 7s −5kg @20mm');
    expect(formatShort('HANG', hangs)).toBe('2 sets · 7–10s');
    expect(formatTarget('TIMED', { by_set: [{ distance_m: 50 }, { distance_m: 1000 }] })).toBe('50 m · 1 km');
    expect(formatTarget('REPS', { max: true, by_set: [{ added_kg: 5 }, { added_kg: 10 }] })).toBe('max +5kg · max +10kg');
  });
  it('what was done: the log, not the plan', () => {
    const plan = { sets: 2, by_set: [{ reps: 5 }, { reps: 3 }], reps: 3, rest_s: 60 };
    expect(formatTarget('REPS', performed(plan, { sets: 2, reps: 4 }))).toBe('2×4');
    expect(performed(plan, {})).toEqual(plan);
    expect(formatTarget('REPS', performed({ sets: 5, max: true }, { sets: 4, reps: 8 }))).toBe('4×8');
    expect(formatTarget('REPS', performed({ sets: 5, max: true }, { sets: 5 }))).toBe('5×max'); // only the RPE
  });
  it('rest', () => {
    expect(restText({ sets: 3, rest_s: 180, on_s: 7, off_s: 3 })).toBe('3 min between sets, 3 s between reps');
    expect(restText({ sets: 3, rest_s: 45 })).toBe('45 s between sets');
    expect(restText({ rest_s: 45 })).toBe('');
  });
  it('to the database and back', () => {
    const v = { sets: 2, reps: 3, added_kg: -5, distance_m: 50, rest_s: 90, max: true, by_set: [{ reps: 5 }, { reps: 3 }] };
    expect(readValues(writeValues(v, 'target_'), 'target_')).toEqual(v);
    const log = writeValues(v, 'actual_');
    expect(Object.keys(log)).not.toContain('actual_rest_s');
    expect(Object.keys(log)).not.toContain('actual_max');
  });
});

describe('why a target changed', () => {
  it('says the change since last week, then why', () => {
    expect(reasonText('RPE 8: +1 kg')).toBe('+1 kg since last week (RPE 8)');
    expect(reasonText('missed target: −2 kg')).toBe('−2 kg since last week (missed target)');
    expect(reasonText('RPE 9: hold')).toBe('Same as last week (RPE 9)');
    expect(reasonText('RPE 5: +2.5 kg (or try a harder variant)')).toBe('+2.5 kg since last week (RPE 5, or try a harder variant)');
    expect(reasonText('skipped last week')).toBe('skipped last week');
  });
});

describe('flexibility rating', () => {
  const ex = (key: string) => CATALOG.find((c) => c.movement_key === key)!;
  it('is asked after timed mobility work, not after cardio', () => {
    expect(asksFlexibility(ex('stretching'), 'TIMED', ['time'], { minutes: 20 })).toBe(true);
    expect(asksFlexibility(ex('running'), 'TIMED', ['time'], { minutes: 30 })).toBe(false);
    expect(asksFlexibility(ex('steady-run'), 'TIMED', ['time'], { minutes: 40 })).toBe(false);
    for (const c of CATALOG.filter((c) => c.focus.includes('cardio'))) expect(asksFlexibility(c, c.type, ['time'], c.target)).toBe(false);
  });
  it('reads the tags of an exercise people made, which sit on its library row', () => {
    const own = (focus: Focus[] | null) => ({ movement_key: 'rowing-x', type: 'TIMED' as const, discipline: null, grip: null, library: { focus } });
    expect(asksFlexibility(own(['cardio']), 'TIMED', ['time'], { minutes: 20 })).toBe(false);
    expect(asksFlexibility(own(['mobility']), 'TIMED', ['time'], { minutes: 20 })).toBe(true);
    expect(asksFlexibility(own(null), 'TIMED', ['time'], { minutes: 20 })).toBe(true);
  });
  it('stays on timed exercises people made without tags', () => {
    expect(asksFlexibility({ movement_key: 'custom-x', type: 'TIMED', discipline: null, focus: [] }, 'TIMED', ['time'], { minutes: 10 })).toBe(true);
  });
  it('as before otherwise: not with seconds, other numbers, or climbing', () => {
    expect(asksFlexibility(ex('stretching'), 'TIMED', ['time'], { seconds: 30 })).toBe(false);
    expect(asksFlexibility(ex('stretching'), 'TIMED', ['time', 'distance'], { minutes: 20 })).toBe(false);
    expect(asksFlexibility({ type: 'SESSION', discipline: 'boulder' }, 'TIMED', ['time'], { minutes: 60 })).toBe(false);
  });
});
