import { describe, expect, it } from 'vitest';
import { CATALOG, catalogById, estimateMinutes, formatMinutes, TIMING, type Values } from '../src/index.ts';

const of = (id: string, target = {}) => {
  const e = catalogById(id);
  return estimateMinutes(e, { ...e.target, ...target }).minutes;
};

describe('duration', () => {
  it('every recommended exercise has a timing, and nothing else does', () => {
    expect(Object.keys(TIMING).sort()).toEqual(CATALOG.map((e) => e.id).sort());
  });
  it.each(CATALOG)('$name: the rest is the one in its text, and the total is sane', (e) => {
    const t = TIMING[e.id];
    const m = /Rest (?:at least )?([\d]+)(?:–(\d+))? (min|s)\b(?! between hangs)/.exec(e.description.replace(/Rest 3 s between hangs, 3 min/, 'Rest 3 min'));
    if ('rest' in t && t.rest) {
      const [, a, b, unit] = m ?? /then rest (\d+)(?:–(\d+))? (min)/.exec(e.description)!;
      expect(t.rest).toBe((Number(a) + Number(b ?? a)) / 2 / (unit === 's' ? 60 : 1));
    }
    expect(of(e.id)).toBeGreaterThanOrEqual(2);
    expect(of(e.id)).toBeLessThanOrEqual(120);
  });
  it('adds up work and rest', () => {
    expect(of('weighted-pull-up')).toBeCloseTo(4 * (12 / 60 + 3));
    expect(of('weighted-pull-up', { sets: 2 })).toBeCloseTo(of('weighted-pull-up') / 2);
    expect(of('half-crimp-hang')).toBeCloseTo(9 * 187 / 60); // rest after every hang, not again after the set
    expect(of('repeaters')).toBeCloseTo(3 * (1 + 3));
    expect(of('limit-routes')).toBeCloseTo(4.5 * 8 + 3.5 * 20);
    expect(of('bouldering-4x4')).toBeCloseTo(16 * 1.5 + 12);
    expect(estimateMinutes(catalogById('half-crimp-hang'), { sets: 5, seconds: 10 }).minutes).toBeCloseTo(5 * (10 / 60 + 3));
  });
  it('uses typed minutes, and a placeholder for an unknown exercise', () => {
    expect(of('easy-run', { minutes: 50 })).toBe(50);
    expect(estimateMinutes({ movement_key: 'x', type: 'SESSION' }, {})).toEqual({ minutes: 1, known: false });
    expect(estimateMinutes({ movement_key: 'x', type: 'TIMED' }, { distance_m: 5000 }).known).toBe(false);
    expect(estimateMinutes({ movement_key: 'x', type: 'REPS' }, { sets: 3, reps: 5 })).toEqual({ minutes: 7, known: true }); // 4 s a rep, 2 min rest
    expect(estimateMinutes({ movement_key: 'x', type: 'SESSION' }, { minutes: 90 })).toEqual({ minutes: 90, known: true });
  });
  it('estimates an exercise someone made from its numbers; a tracked time comes first', () => {
    const m = (v: Values) => estimateMinutes({ movement_key: 'x', type: 'REPS' }, v).minutes;
    expect(m({ sets: 5, seconds: 60, rest_s: 60 })).toBe(10);
    expect(m({ sets: 5, minutes: 1, rest_s: 60 })).toBe(10); // a time is each set's
    expect(m({ sets: 3, reps_per_set: 6, on_s: 7, off_s: 3, rest_s: 180 })).toBeCloseTo(3 * (57 / 60 + 3));
    expect(m({ sets: 5, max: true, rest_s: 120 })).toBe(12.5);
    expect(m({ sets: 2, seconds: 5, rest_s: 60, by_set: [{ seconds: 5 }, { seconds: 55 }] })).toBe(3);
    expect(m({ distance_m: 5000, minutes: 30 })).toBe(30);
  });
  it('writes durations', () => {
    expect([1, 12, 58, 60, 78, 125].map((m) => formatMinutes(m))).toEqual(['1 min', '10 min', '1 h', '1 h', '1 h 20', '2 h 05']);
    expect([12, 120, 78].map((m) => formatMinutes(m, true))).toEqual(['10m', '2h', '1h20']);
  });
});
