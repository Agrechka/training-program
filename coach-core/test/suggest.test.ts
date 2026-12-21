import { describe, expect, it } from 'vitest';
import { suggest, type HistoryLog, type SuggestInput, type Theme, type Values } from '../src/index.ts';

const log = (rpe: number | null, opts: Partial<HistoryLog> & { actual?: Values; target?: Values } = {}): HistoryLog => ({
  done: true,
  rpe,
  actual: {},
  target: {},
  thisWeek: true,
  ...opts,
});

const hang: Values = { sets: 5, seconds: 10, added_kg: 10, edge_mm: 20 };
const pullups: Values = { sets: 3, reps: 3, added_kg: 18 };
const volume: Values = { sets: 3, reps: 8, added_kg: 0 };

function input(over: Partial<SuggestInput>): SuggestInput {
  return { theme: 'strength', type: 'HANG', coachEnabled: true, lastTarget: hang, history: [], weeksOff: 0, ...over };
}

describe('suggest: rule order', () => {
  it('coach off: nothing done this week copies the target', () => {
    expect(suggest(input({ coachEnabled: false }))).toEqual({ target: hang, reason: 'same as last week' });
    const skipped = suggest(input({ coachEnabled: false, history: [log(null, { done: false, target: hang })] }));
    expect(skipped).toEqual({ target: hang, reason: 'same as last week' });
    const lastWeek = suggest(input({ coachEnabled: false, history: [log(5, { thisWeek: false, actual: { added_kg: 30 }, target: hang })] }));
    expect(lastWeek).toEqual({ target: hang, reason: 'same as last week' });
  });

  // Owner, 2026-12-21: next week starts from what was done.
  it('coach off: next week starts from the latest session done this week, with or without an RPE', () => {
    const latest = log(null, { actual: { sets: 4, added_kg: 12 }, target: hang }); // newest first
    const older = log(7, { actual: { sets: 6, added_kg: 8 }, target: hang });
    const r = suggest(input({ coachEnabled: false, history: [latest, older] }));
    expect(r).toEqual({ target: { ...hang, sets: 4, added_kg: 12 }, reason: 'as done last week' });
  });

  it('coach off: done as planned (a tap on the circle) stays the same', () => {
    const r = suggest(input({ coachEnabled: false, history: [log(null, { actual: { ...hang }, target: hang })] }));
    expect(r).toEqual({ target: hang, reason: 'same as last week' });
  });

  it('coach off: what was done set by set, and time', () => {
    const bySet: Values = { sets: 3, reps: 8, by_set: [{ reps: 8, added_kg: 0 }, { reps: 7, added_kg: 0 }, { reps: 6, added_kg: 0 }] };
    const r = suggest(input({ coachEnabled: false, type: 'REPS', lastTarget: volume, history: [log(null, { actual: bySet, target: volume })] }));
    expect(r.target).toEqual({ ...volume, ...bySet });
    const run = suggest(input({ coachEnabled: false, type: 'TIMED', lastTarget: { minutes: 30 }, history: [log(null, { actual: { minutes: 40 }, target: { minutes: 30 } })] }));
    expect(run).toEqual({ target: { minutes: 40 }, reason: 'as done last week' });
  });

  // Owner, 2026-12-21: a climbing session planned without minutes, done in 90, starts next week at 90.
  it('not adaptive: a number the exercise tracks is copied even when the plan had none', () => {
    const r = suggest(input({ type: 'SESSION', tracks: ['time'], lastTarget: {}, history: [log(6, { actual: { minutes: 90 }, target: {} })] }));
    expect(r).toEqual({ target: { minutes: 90 }, reason: 'as done last week' });
    const run = suggest(input({ coachEnabled: false, type: 'TIMED', tracks: ['time', 'distance'], lastTarget: { minutes: 30 }, history: [log(null, { actual: { minutes: 30, distance_m: 5000 }, target: { minutes: 30 } })] }));
    expect(run.target).toEqual({ minutes: 30, distance_m: 5000 });
  });

  it('coach off: a session done on one side only keeps the plan', () => {
    const oneSide: Values = { sets: 2, reps: 5, each_side: true, by_set: [{ side: 'left', reps: 5 }, { side: 'left', reps: 5 }] };
    const both: Values = { sets: 3, reps: 5, each_side: true };
    const r = suggest(input({ coachEnabled: false, type: 'REPS', lastTarget: both, history: [log(null, { actual: oneSide, target: both })] }));
    expect(r).toEqual({ target: both, reason: 'same as last week' });
  });

  it('coach off: a pulley used once is not planned (invariant 9), unless the plan already was one', () => {
    const r = suggest(input({ coachEnabled: false, history: [log(null, { actual: { added_kg: -5 }, target: hang })] }));
    expect(r.target.added_kg).toBe(0);
    const pulley = { ...hang, added_kg: -10 };
    const p = suggest(input({ coachEnabled: false, lastTarget: pulley, history: [log(null, { actual: { added_kg: -5 }, target: pulley })] }));
    expect(p.target.added_kg).toBe(-5);
  });

  it("coach off: max sets stay a test; numbers the plan doesn't have are not copied", () => {
    const max: Values = { sets: 3, max: true, added_kg: 0 };
    const r = suggest(input({ coachEnabled: false, type: 'REPS', tracks: ['sets', 'reps', 'weight'], lastTarget: max, history: [log(null, { actual: { reps: 12, added_kg: 5 }, target: max })] }));
    expect(r).toEqual({ target: { ...max, added_kg: 5 }, reason: 'as done last week' });
    const plain = suggest(input({ coachEnabled: false, type: 'REPS', lastTarget: { sets: 3, reps: 8 }, history: [log(null, { actual: { reps: 8, edge_mm: 20 }, target: { sets: 3, reps: 8 } })] }));
    expect(plain).toEqual({ target: { sets: 3, reps: 8 }, reason: 'same as last week' });
  });

  // As the card saves them (tidy(…, done)): even sets have no by_set; max sets keep what each set reached.
  it('coach off: a plan of uneven sets done evenly becomes even', () => {
    const uneven: Values = { sets: 3, reps: 6, added_kg: 0, by_set: [{ reps: 8, added_kg: 0 }, { reps: 7, added_kg: 0 }, { reps: 6, added_kg: 0 }] };
    const r = suggest(input({ coachEnabled: false, type: 'REPS', lastTarget: uneven, history: [log(null, { actual: { sets: 3, reps: 8, added_kg: 0 }, target: uneven })] }));
    expect(r).toEqual({ target: { sets: 3, reps: 8, added_kg: 0 }, reason: 'as done last week' });
  });

  it('coach off: max sets done as planned stay the same plan', () => {
    const max: Values = { sets: 3, max: true, added_kg: 0 };
    const did: Values = { sets: 3, reps: 9, added_kg: 0, by_set: [{ reps: 12, added_kg: 0 }, { reps: 10, added_kg: 0 }, { reps: 9, added_kg: 0 }] };
    const r = suggest(input({ coachEnabled: false, type: 'REPS', tracks: ['sets', 'reps', 'weight'], lastTarget: max, history: [log(null, { actual: did, target: max })] }));
    expect(r).toEqual({ target: max, reason: 'same as last week' });
  });

  it('coach off: max sets in time, or reps and time, carry over only the weight; an empty log is done as planned', () => {
    const timed: Values = { sets: 3, max: true, edge_mm: 20 };
    const t = suggest(input({ coachEnabled: false, tracks: ['sets', 'time', 'edge'], lastTarget: timed,
      history: [log(null, { actual: { sets: 3, seconds: 30, edge_mm: 20, by_set: [{ seconds: 40, edge_mm: 20 }, { seconds: 35, edge_mm: 20 }, { seconds: 30, edge_mm: 20 }] }, target: timed })] }));
    expect(t).toEqual({ target: timed, reason: 'same as last week' });
    const repeaters: Values = { sets: 2, max: true, on_s: 10, off_s: 20, added_kg: 0 };
    const r = suggest(input({ coachEnabled: false, tracks: ['sets', 'reps', 'time', 'weight'], lastTarget: repeaters,
      history: [log(null, { actual: { sets: 2, reps_per_set: 4, on_s: 10, added_kg: 5, by_set: [{ reps_per_set: 6, on_s: 10, added_kg: 5 }, { reps_per_set: 4, on_s: 10, added_kg: 5 }] }, target: repeaters })] }));
    expect(r).toEqual({ target: { ...repeaters, added_kg: 5 }, reason: 'as done last week' });
    const uneven: Values = { sets: 2, reps: 6, by_set: [{ reps: 8 }, { reps: 6 }] };
    expect(suggest(input({ coachEnabled: false, type: 'REPS', lastTarget: uneven, history: [log(null, { actual: {}, target: uneven })] })))
      .toEqual({ target: uneven, reason: 'same as last week' });
  });

  it('coach off: a max test with a set missed keeps its sets', () => {
    const max: Values = { sets: 5, max: true };
    const did: Values = { sets: 4, reps: 7, by_set: [{ reps: 9 }, { reps: 8 }, { reps: 8 }, { reps: 7 }] };
    expect(suggest(input({ coachEnabled: false, type: 'REPS', tracks: ['sets', 'reps'], lastTarget: max, history: [log(null, { actual: did, target: max })] })))
      .toEqual({ target: max, reason: 'same as last week' });
  });

  it("TIMED and SESSION can't adapt: as done, even with the switch on", () => {
    for (const type of ['TIMED', 'SESSION'] as const) {
      const t = { minutes: 20 };
      expect(suggest(input({ type, lastTarget: t, history: [log(4, { target: t })] }))).toEqual({ target: t, reason: 'same as last week' });
      expect(suggest(input({ type, lastTarget: { minutes: 15 }, history: [log(null, { actual: { minutes: 25 }, target: { minutes: 15 } })] })))
        .toEqual({ target: { minutes: 25 }, reason: 'as done last week' });
    }
  });

  it('no log → no data last week', () => {
    expect(suggest(input({})).reason).toBe('no data last week');
  });

  it('skipped → skipped last week', () => {
    const r = suggest(input({ history: [log(null, { done: false, target: hang })] }));
    expect(r).toEqual({ target: hang, reason: 'skipped last week' });
  });

  it('done without RPE → no data', () => {
    expect(suggest(input({ history: [log(null, { target: hang })] })).reason).toBe('no data last week');
  });
});

describe('suggest: re-entry after a pause (1b)', () => {
  it('2 weeks off → −2 kg', () => {
    const r = suggest(input({ weeksOff: 2 }));
    expect(r.target).toEqual({ ...hang, added_kg: 8 });
    expect(r.reason).toBe('re-entry after 2 weeks off');
  });
  it('4 weeks off → −2 kg and −1 set', () => {
    expect(suggest(input({ weeksOff: 4 })).target).toEqual({ ...hang, added_kg: 8, sets: 4 });
  });
  it('floors at 0 kg and 1 set', () => {
    const r = suggest(input({ weeksOff: 5, lastTarget: { sets: 1, seconds: 10, added_kg: 1, edge_mm: 20 } }));
    expect(r.target).toMatchObject({ sets: 1, added_kg: 0 });
  });
  it('1 week off is not re-entry', () => {
    expect(suggest(input({ weeksOff: 1 })).reason).not.toMatch(/re-entry/);
  });
  it('TIMED is not affected', () => {
    const t = { minutes: 20 };
    expect(suggest(input({ type: 'TIMED', lastTarget: t, weeksOff: 3 })).reason).toBe('same as last week');
  });
});

type Case = [Theme, 'REPS' | 'HANG', number, Values];
// [theme, type, rpe, expected change vs base]
const table: Case[] = [
  ['strength', 'REPS', 6, { added_kg: 20 }],
  ['strength', 'REPS', 7, { added_kg: 19 }],
  ['strength', 'REPS', 8, { added_kg: 19 }],
  ['strength', 'REPS', 9, { added_kg: 18 }],
  ['strength', 'REPS', 10, { added_kg: 18 }],
  ['strength', 'HANG', 5, { added_kg: 12 }],
  ['strength', 'HANG', 7, { added_kg: 11 }],
  ['strength', 'HANG', 9, { added_kg: 10 }],
  ['power', 'HANG', 6, { added_kg: 11 }],
  ['power', 'HANG', 8, { added_kg: 10 }],
  ['power', 'HANG', 9, { added_kg: 9 }],
  ['power', 'HANG', 10, { added_kg: 8 }],
  ['power', 'REPS', 9, { added_kg: 17 }],
  ['power_endurance', 'HANG', 6, { added_kg: 11 }],
  ['power_endurance', 'HANG', 8, { added_kg: 10 }],
  ['power_endurance', 'HANG', 9, { added_kg: 10 }],
  ['power_endurance', 'HANG', 10, { added_kg: 9 }],
  ['general', 'HANG', 10, { added_kg: 9 }],
  ['performance', 'HANG', 5, {}],
  ['performance', 'HANG', 8, {}],
  ['performance', 'HANG', 9, {}],
  ['performance', 'HANG', 10, { added_kg: 9 }],
  ['performance', 'REPS', 6, {}],
  ['performance', 'REPS', 10, { added_kg: 17 }],
];

describe('suggest: rules table', () => {
  it.each(table)('%s %s RPE %i', (theme, type, rpe, expected) => {
    const t = type === 'HANG' ? hang : pullups;
    const r = suggest(input({ theme, type, lastTarget: t, history: [log(rpe, { target: t })] }));
    expect(r.target).toEqual({ ...t, ...expected });
  });

  it.each([
    ['power_endurance', 6, { sets: 4 }],
    ['power_endurance', 7, { reps: 9 }],
    ['general', 9, {}],
    ['general', 10, {}],
  ] as const)('%s REPS RPE %i progresses volume', (theme, rpe, expected) => {
    const r = suggest(input({ theme, type: 'REPS', lastTarget: volume, history: [log(rpe, { target: volume })] }));
    expect(r.target).toEqual({ ...volume, ...expected });
  });

  it('power easy adds the harder-variant hint', () => {
    const r = suggest(input({ theme: 'power', history: [log(5, { target: hang })] }));
    expect(r.reason).toBe('RPE 5: +1 kg (or try a harder variant)');
  });

  it('reason names RPE and step', () => {
    expect(suggest(input({ history: [log(7, { target: hang })] })).reason).toBe('RPE 7: +1 kg');
  });
});

describe('suggest: performance', () => {
  it('never adds volume to REPS, even when easy', () => {
    const r = suggest(input({ theme: 'performance', type: 'REPS', lastTarget: volume, history: [log(4, { target: volume })] }));
    expect(r.target).toEqual(volume);
    expect(r.reason).toBe('RPE 4: hold');
  });
  it('missed target backs off', () => {
    const r = suggest(input({ theme: 'performance', history: [log(8, { target: hang, actual: { seconds: 6 } })] }));
    expect(r.target.added_kg).toBe(8);
  });
});

describe('suggest: backoff', () => {
  it('missed REPS target (reps) → −2 kg in strength', () => {
    const r = suggest(input({ type: 'REPS', lastTarget: pullups, history: [log(8, { target: pullups, actual: { reps: 2 } })] }));
    expect(r.target.added_kg).toBe(16);
    expect(r.reason).toBe('no set reached the target: −2 kg');
  });
  it('missed HANG target (seconds) → −2 kg', () => {
    const r = suggest(input({ history: [log(8, { target: hang, actual: { seconds: 7 } })] }));
    expect(r.target.added_kg).toBe(8);
  });
  it('missed repeater reps_per_set is a miss', () => {
    const rep: Values = { sets: 3, on_s: 7, off_s: 3, reps_per_set: 6, added_kg: 5, edge_mm: 20 };
    const r = suggest(input({ theme: 'power_endurance', lastTarget: rep, history: [log(8, { target: rep, actual: { reps_per_set: 4 } })] }));
    expect(r.target.added_kg).toBe(3);
  });
  it('extra volume is not a miss', () => {
    const r = suggest(input({ type: 'REPS', lastTarget: pullups, history: [log(7, { target: pullups, actual: { reps: 5 } })] }));
    expect(r.target.added_kg).toBe(19);
  });
  it('RPE 10 two sessions running → backoff', () => {
    const r = suggest(input({ history: [log(10, { target: hang }), log(10, { target: hang, thisWeek: false })] }));
    expect(r.reason).toBe('RPE 10 two sessions running: −2 kg');
  });
  it('RPE 10 twice within one week (two sessions, D10) → backoff', () => {
    const r = suggest(input({ history: [log(10, { target: hang }), log(10, { target: hang })] }));
    expect(r.target.added_kg).toBe(8);
  });
  it('power endurance REPS backoff → −1 set, min 1', () => {
    const one = { ...volume, sets: 1 };
    const r = suggest(input({ theme: 'general', type: 'REPS', lastTarget: one, history: [log(8, { target: one, actual: { sets: 0 } })] }));
    expect(r.target.sets).toBe(1);
  });
});

describe('suggest: limits', () => {
  it('strength REPS capped at 5 reps', () => {
    const t = { sets: 3, reps: 7, added_kg: 10 };
    expect(suggest(input({ type: 'REPS', lastTarget: t, history: [log(6, { target: t })] })).target.reps).toBe(5);
  });
  it('kg never below 0', () => {
    const t = { ...hang, added_kg: 1 };
    expect(suggest(input({ history: [log(8, { target: t, actual: { seconds: 2 } })] , lastTarget: t})).target.added_kg).toBe(0);
  });
  it('actual weight above target is the new base', () => {
    const r = suggest(input({ history: [log(7, { target: hang, actual: { added_kg: 14 } })] }));
    expect(r.target.added_kg).toBe(15);
  });
  it('never changes edge, sets or seconds on HANG', () => {
    const r = suggest(input({ history: [log(5, { target: hang })] }));
    expect(r.target).toMatchObject({ sets: 5, seconds: 10, edge_mm: 20 });
  });
});

describe('suggest: edge changes', () => {
  const at = (edge: number, rpe: number, thisWeek: boolean, kg = 10): HistoryLog =>
    log(rpe, { target: hang, actual: { edge_mm: edge, added_kg: kg }, thisWeek });

  it('first ever week progresses normally', () => {
    expect(suggest(input({ history: [at(20, 6, true)] })).target.added_kg).toBe(12);
  });
  it('new edge with no history there → hold the weight used, keep the new edge', () => {
    const r = suggest(input({ history: [at(18, 6, true, 4), at(20, 6, false)] }));
    expect(r.target).toMatchObject({ edge_mm: 18, added_kg: 4 });
    expect(r.reason).toBe('new edge 18 mm: hold to build a baseline');
  });
  it('edge changed in the editor (one-tap at new edge) → hold', () => {
    const t18 = { ...hang, edge_mm: 18, added_kg: 5 };
    const r = suggest(input({ lastTarget: t18, history: [log(6, { target: t18 }), at(20, 6, false)] }));
    expect(r.reason).toMatch(/new edge 18/);
  });
  it('history at the same edge is used, other edges ignored', () => {
    // Back on 18 mm with an older 18 mm RPE 10: two RPE 10s at 18 mm → backoff.
    const r = suggest(input({ history: [at(18, 10, true, 4), at(20, 6, false), at(18, 10, false, 4)] }));
    expect(r.target).toMatchObject({ edge_mm: 18, added_kg: 2 });
  });
  it('RPE 10 at another edge does not count as "twice"', () => {
    const r = suggest(input({ history: [at(20, 10, true), at(18, 10, false), at(20, 7, false)] }));
    expect(r.target.added_kg).toBe(10); // strength RPE 10 = hold
  });
});
