import { describe, expect, it } from 'vitest';
import { aimNote, aimText, catalogById, isAimed, suggest, tidy, tracksFor, type HistoryLog, type SetValues, type Theme, type Values } from '../src/index.ts';

const hang = catalogById('half-crimp-hang'), pull = catalogById('weighted-pull-up');

describe('the aim depends on the block', () => {
  it('for hangs and weighted pull-ups', () => {
    const aims = (['general', 'strength', 'power', 'power_endurance', 'performance', 'custom'] as Theme[]).map((t) => aimText(hang, t));
    expect(aims).toEqual(['RPE 7', 'RPE 9–10', 'RPE 8', 'RPE 8', 'RPE 8', 'RPE 7']);
    for (const id of ['open-hand-hang', 'repeaters', 'weighted-pull-up']) expect(aimText(catalogById(id), 'strength'), id).toBe('RPE 9–10');
    for (const id of ['lock-off', 'finger-curl', 'arnold-press', 'limit-bouldering']) expect(isAimed(catalogById(id)), id).toBe(false);
    expect(isAimed({ movement_key: 'mine', type: 'REPS', discipline: null, grip: 'half_crimp', tracks: ['sets', 'edge', 'time'] })).toBe(true);
    expect([aimNote(hang, 'strength'), aimNote(hang, 'power'), aimNote(pull, 'strength')]).toEqual(['New to hanging? Stay at 7–8 and keep the weight.', null, null]);
  });
});

const plan: Values = { sets: 4, reps: 3, added_kg: 20 };
const next = (rpe: number, kg: number[], reps: number[] = [3, 3, 3, 3], over: { theme?: Theme; target?: Values; before?: number } = {}) => {
  const target = over.target ?? plan;
  const by_set: SetValues[] = kg.map((added_kg, i) => ({ reps: reps[i], added_kg }));
  const history: HistoryLog[] = [{ done: true, rpe, thisWeek: true, target, actual: tidy({ sets: kg.length, by_set }, ['sets', 'reps', 'weight'], true) }];
  if (over.before) history.push({ done: true, rpe: over.before, thisWeek: false, target, actual: target });
  const r = suggest({ theme: over.theme ?? 'strength', type: 'REPS', aimed: true, tracks: tracksFor(pull, target), coachEnabled: true, lastTarget: target, weeksOff: 0, history });
  return [r.target.added_kg, r.reason];
};

describe('next week, from every set (owner, 2026-12-19)', () => {
  const all = [20, 20, 20, 20];
  it('every set as planned: the RPE decides, and 9 still adds weight in strength', () => {
    expect([6, 7, 8, 9, 10].map((r) => next(r, all)[0])).toEqual([22, 22, 21, 21, 20]);
    expect(next(10, all, undefined, { before: 10 })).toEqual([20, 'RPE 10: hold']); // within the aim
    expect(next(10, all, undefined, { theme: 'general', before: 10 })[1]).toContain('two sessions running');
  });
  it('some sets: the heaviest weight that worked, whatever the RPE', () => {
    expect(next(9, [20, 18, 16, 16], [2, 2, 3, 3])).toEqual([16, 'some sets missed: −4 kg']); // the owner's day: reps only at 16
    expect(next(9, [20, 18, 18, 16], [2, 3, 3, 3])[0]).toBe(18);
    expect(next(9, [20, 20, 18, 16])).toEqual([20, 'some sets missed: hold']); // all reps at 20
    expect(next(6, [20, 18, 18, 16])[0]).toBe(20);
    expect(next(9, [18, 18, 16, 16])[0]).toBe(18); // never at 20
    expect(next(9, all, [3, 3, 3, 2])[0]).toBe(20);
    expect(next(9, [20, 20, 20])[0]).toBe(20); // one set left out
    expect(next(9, [24, 20, 20, 20], [3, 3, 2, 2])[0]).toBe(20); // missed sets never raise it
  });
  it('no set: 2 kg below the lightest', () => {
    expect(next(10, [20, 20, 18, 16], [2, 2, 2, 2])).toEqual([14, 'no set reached the target: −6 kg']);
    expect(next(10, [1, 1, 1, 1], [2, 2, 2, 2], { target: { ...plan, added_kg: 1 } })[0]).toBe(0);
  });
  it('heavier than planned in every set: goes on from the lightest', () => expect(next(8, [24, 22, 22, 22])[0]).toBe(23));
  it('a shorter 7 s hang is a miss', () => {
    const t = hang.target, log = (on_s: number): HistoryLog => ({ done: true, rpe: 8, thisWeek: true, target: { ...t, added_kg: 10 }, actual: { ...t, added_kg: 10, on_s } });
    const go = (on_s: number) => suggest({ theme: 'strength', type: 'HANG', aimed: true, coachEnabled: true, lastTarget: { ...t, added_kg: 10 }, weeksOff: 0, history: [log(on_s)] }).target.added_kg;
    expect([go(7), go(5)]).toEqual([11, 8]);
  });
});
