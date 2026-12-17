import { describe, expect, it } from 'vitest';
import { canAdapt, canSwap, CATALOG, fit, groupOf, maxOf, rpeParts, rpeText, rulesFor, setFields, startTarget, suggest, tidy, TRACKS, tracksFor, tracksOf, typeFor, validate, type HistoryLog, type SuggestInput, type Track, type Values } from '../src/index.ts';

/** All 64 combinations of ticks. */
const ALL = Array.from({ length: 64 }, (_, i) => TRACKS.filter((_, b) => i & (1 << b)));

describe('what an exercise tracks', () => {
  it('recommended and older exercises: from their type and numbers', () => {
    expect(tracksOf('REPS', { sets: 3, reps: 5 })).toEqual(['sets', 'reps', 'weight']);
    expect(tracksOf('HANG', { sets: 5, seconds: 10 })).toEqual(['sets', 'edge', 'time', 'weight']);
    expect(tracksOf('HANG', { sets: 3, on_s: 7, reps_per_set: 6 })).toContain('reps');
    expect(tracksOf('TIMED', { minutes: 20 })).toEqual(['time']);
    expect(tracksOf('TIMED', { sets: 4, seconds: 8 })).toEqual(['sets', 'time']);
  });
  it.each(CATALOG)('$name: every number of its plan is asked for, and the rules stay the same', (e) => {
    const tracks = tracksFor({ ...e, tracks: ['distance'] }, e.target); // an entry can't change a recommended one
    const asked = ['sets', 'off_s', ...setFields(tracks, e.target)];
    expect(Object.keys(e.target).every((k) => asked.includes(k))).toBe(true);
    const before = e.type;
    expect(rulesFor(tracks, e.discipline != null)).toBe(before);
    expect(fit(e.target, tracks)).toMatchObject(e.type === 'SESSION' ? {} : e.target);
  });
  it('ticks decide the label, the rules and what a max set leaves open', () => {
    expect([typeFor(['sets', 'reps']), typeFor(['edge', 'reps']), typeFor(['time']), typeFor([]), typeFor(['reps'], 'rope')]).toEqual(['REPS', 'HANG', 'TIMED', 'TIMED', 'SESSION']);
    expect(rulesFor(['sets', 'time', 'weight'], false)).toBe('TIMED'); // a weighted plank: the target stays
    expect(rulesFor(['sets', 'reps', 'weight'], true)).toBe('SESSION');
    expect([maxOf(['reps', 'time']), maxOf(['time']), maxOf(['weight'])]).toEqual(['reps', 'time', null]);
  });
  it('any ticks: the start has every number asked for, and fits itself', () => {
    for (const t of ALL) {
      const v = startTarget(t);
      for (const f of setFields(t, v)) expect(v[f], `${t} ${f}`).not.toBe(undefined);
      expect(fit(v, t), t.join()).toEqual(v);
    }
  });
  it('from any ticks to any others: nothing left over, nothing missing, and safe to repeat', () => {
    for (const a of ALL) for (const b of ALL) {
      const v = fit(startTarget(a), b);
      const asked: string[] = setFields(b, v);
      for (const k of asked) expect(v[k as 'reps'], `${a} → ${b}: ${k}`).not.toBe(undefined);
      expect(Object.keys(v).filter((k) => !['sets', 'rest_s', 'off_s'].includes(k)).every((k) => asked.includes(k)), `${a} → ${b}`).toBe(true);
      expect(v.sets != null).toBe(b.includes('sets'));
      expect(fit(v, b)).toEqual(v);
    }
  });
  it('keeps what still applies', () => {
    expect(fit({ sets: 5, seconds: 10, added_kg: 5, edge_mm: 15 }, ['sets', 'reps', 'time', 'edge'])).toEqual({ sets: 5, reps_per_set: 5, on_s: 10, edge_mm: 15 });
    expect(fit({ sets: 5, max: true, added_kg: 5 }, ['sets', 'reps'])).toEqual({ sets: 5, max: true });
    expect(fit({ sets: 2, reps: 3, by_set: [{ reps: 3, added_kg: 5 }, { reps: 2, added_kg: 9 }] }, ['sets', 'reps'])).toEqual({ sets: 2, reps: 3, by_set: [{ reps: 3 }, { reps: 2 }] });
  });
});

describe('sets that differ', () => {
  const t: Track[] = ['sets', 'reps', 'weight'];
  it('equal sets become one line', () => expect(tidy({ sets: 2, by_set: [{ reps: 5, added_kg: 2 }, { reps: 5, added_kg: 2 }] }, t)).toEqual({ sets: 2, reps: 5, added_kg: 2 }));
  it('the line sums them up: how many, the lowest reps, the first weight', () =>
    expect(tidy({ sets: 9, by_set: [{ reps: 5, added_kg: 10 }, { reps: 3, added_kg: 15 }] }, t)).toEqual({ sets: 2, reps: 3, added_kg: 10, by_set: [{ reps: 5, added_kg: 10 }, { reps: 3, added_kg: 15 }] }));
  it('max sets: what was left empty wasn’t done', () => {
    const v = { sets: 5, max: true, by_set: [{ reps: 12 }, { reps: 10 }, { reps: 9 }, {}, { reps: null }] };
    expect(tidy(v, ['sets', 'reps'], true)).toEqual({ sets: 3, reps: 9, by_set: [{ reps: 12 }, { reps: 10 }, { reps: 9 }] });
    expect(tidy({ ...v, by_set: [{}, {}] }, ['sets', 'reps'], true)).toEqual({ sets: 2, max: true }); // only the RPE
  });
});

describe('suggestions follow the ticks', () => {
  const log = (rpe: number, target: Values, actual: Values = {}): HistoryLog => ({ done: true, rpe, target, actual, thisWeek: true });
  const of = (lastTarget: Values, rpe: number, over: Partial<SuggestInput> = {}, actual: Values = {}) =>
    suggest({ theme: 'strength', type: 'REPS', coachEnabled: true, lastTarget, history: [log(rpe, lastTarget, actual)], weeksOff: 0, ...over });
  it('a weight that isn’t tracked is never added', () => {
    const t = { sets: 3, reps: 5 };
    expect(of(t, 5, { tracks: ['sets', 'reps'] })).toEqual({ target: t, reason: 'RPE 5: hold' });
    expect(of(t, 5, { tracks: ['sets', 'reps', 'weight'] }).target.added_kg).toBe(2);
    expect(of(t, 5, { tracks: ['sets', 'reps'], weeksOff: 3 }).target).toEqual(t);
  });
  it('weight goes below 0 only when the athlete’s own already was', () => {
    const at = (kg: number, rpe: number, actual: Values = {}) => of({ sets: 3, reps: 5, added_kg: kg }, rpe, { theme: 'power' }, actual).target.added_kg;
    expect(at(1, 10)).toBe(0);
    expect(at(0, 10)).toBe(0);
    expect(at(-10, 10)).toBe(-12);
    expect(at(-10, 5)).toBe(-9);
    expect(at(0, 10, { added_kg: -5 })).toBe(-7); // what they used counts
    expect(of({ sets: 3, reps: 5, added_kg: -10 }, 7, { weeksOff: 3 }).target.added_kg).toBe(-12);
    const base = { target: { sets: 3, reps: 5, added_kg: -10 }, reason: '' };
    expect(validate({ theme: 'strength', type: 'REPS', coachEnabled: true }, { target: { added_kg: -12 } }, base).status).toBe('ai');
    expect(validate({ theme: 'strength', type: 'REPS', coachEnabled: true }, { target: { added_kg: -1 } }, { ...base, target: { ...base.target, added_kg: 0 } }).status).toBe('rules');
  });
  it('max sets and planned differences stay as they are', () => {
    const max = { sets: 5, max: true, added_kg: 5 };
    expect(of(max, 10)).toEqual({ target: max, reason: 'max sets: same plan' });
    const steps = { sets: 2, reps: 3, added_kg: 5, by_set: [{ reps: 5, added_kg: 5 }, { reps: 3, added_kg: 10 }] };
    expect(of(steps, 5).target).toEqual(steps);
    expect(of(steps, 5, { weeksOff: 2 }).target.by_set?.map((s) => s.added_kg)).toEqual([3, 8]);
    expect(validate({ theme: 'strength', type: 'REPS', coachEnabled: true }, { target: { reps: 4 } }, { target: max, reason: '' }).target).toEqual(max);
  });
  it('one short set is a missed target; different weights hold', () => {
    const t = { sets: 3, reps: 5, added_kg: 10 };
    expect(of(t, 8, {}, tidy({ ...t, by_set: [{ reps: 5, added_kg: 10 }, { reps: 5, added_kg: 10 }, { reps: 3, added_kg: 10 }] }, ['sets', 'reps', 'weight'], true)).reason).toBe('missed target: −2 kg');
    expect(of(t, 8, {}, { ...t, by_set: [{ reps: 5, added_kg: 10 }, { reps: 5, added_kg: 12 }] })).toEqual({ target: t, reason: 'your sets differed: hold' });
  });
});

it('climbing is a tag: it decides the group and the swaps', () => {
  const own = (discipline: string | null) => ({ type: 'TIMED' as const, discipline, focus: ['core' as const] });
  expect(groupOf(own('rope'))).toBe('climbing');
  expect(groupOf({ ...own(null), type: 'SESSION' })).toBe('body');
  expect(canSwap(own('rope'), { type: 'SESSION', discipline: 'rope', focus: [] })).toBe(true);
  expect(canSwap(own('rope'), own(null))).toBe(false);
});

it('only sets and reps, and hangs, can be adaptive', () => {
  expect(canAdapt(['sets', 'reps'], false, { sets: 3, reps: 5 })).toBe(true);
  expect(canAdapt(['sets', 'edge', 'time'], false, { sets: 3, seconds: 7 })).toBe(true);
  for (const [tracks, climbing, v] of [[['sets', 'time'], false, {}], [['distance'], false, {}], [[], false, {}], [['sets', 'reps'], true, {}],
    [['sets', 'reps'], false, { max: true }], [['sets', 'reps'], false, { by_set: [{ reps: 5 }] }]] as [Track[], boolean, Values][])
    expect(canAdapt(tracks, climbing, v)).toBe(false);
});

it('every RPE has a meaning that fits the exercise', () => {
  for (const t of ALL) for (let r = 1; r <= 10; r++) expect(rpeText(r, t).length).toBeGreaterThan(4);
  expect(rpeText(8, ['sets', 'reps'])).toBe('Hard: about 2 reps left.');
  // A hang: from its own length.
  const hang = (rpe: number, v: Values) => rpeText(rpe, ['sets', 'edge', 'time'], false, v);
  expect([9, 8, 7].map((r) => hang(r, { seconds: 5 }).match(/held (.*) more/)![1])).toEqual(['less than 1 s', 'about 1 s', 'about 2 s']);
  expect([9, 8, 7].map((r) => hang(r, { seconds: 10 }).match(/held (.*) more/)![1])).toEqual(['about 1 s', 'about 3 s', 'about 4 s']);
  expect(hang(8, { on_s: 7, reps_per_set: 3 })).toBe('Hard: you could have held about 2 s more.');
  expect(hang(8, { max: true })).toBe('Hard: a little left at the end.');
  expect(hang(8, { by_set: [{ seconds: 5 }, { seconds: 10 }] })).toBe('Hard: a little left at the end.');
  expect(rpeText(8, ['reps'], true)).toBe('Hard: a little left at the end.');
});

describe('the RPE in two parts', () => {
  it('the feeling, then the detail, without the full stop', () => {
    expect(rpeParts(8, ['reps'])).toEqual({ feel: 'Hard', detail: 'about 2 reps left' });
    expect(rpeParts(6, ['time'])).toEqual({ feel: 'Clearly working', detail: 'but you could go on for long' });
    expect(rpeParts(2, ['reps'])).toEqual({ feel: 'Very easy', detail: '' });
    expect(rpeParts(8, ['edge', 'time'], false, { seconds: 5 })).toEqual({ feel: 'Hard', detail: 'you could have held about 1 s more' });
  });
});
