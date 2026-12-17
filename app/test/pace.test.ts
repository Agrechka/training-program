import { describe, expect, it } from 'vitest';
import { paceOf } from '../src/lib/pace.ts';

// 14 December 2026 is a Monday.
const items = (days: (number | null)[]) => days.map((day, i) => ({ id: String(i), day }));
const logs = (done: number, skipped: string[] = []) =>
  ({ ...Object.fromEntries(Array.from({ length: done }, (_, i) => [String(i), { done: true }])), ...Object.fromEntries(skipped.map((i) => [i, { done: false }])) });
const at = (today: number, days: (number | null)[], done: number, over = {}) =>
  paceOf({ items: items(days), logs: logs(done), started: '2026-12-14', today: `2026-12-${today}`, ...over })!;
const none = Array<null>(7).fill(null);

describe('the pace of a week', () => {
  it('without a plan: an even share per day, and today isn’t late', () => {
    expect(at(14, none, 0)).toMatchObject({ day: 1, state: 'on' });
    expect(at(17, none, 3)).toMatchObject({ day: 4, state: 'on', goal: 4 / 7 });
    expect(at(17, none, 4).state).toBe('on');
    expect(at(17, none, 5).state).toBe('ahead');
    expect(at(17, none, 1)).toMatchObject({ state: 'behind', text: 'Hurry up, you’re 2 exercises behind' });
  });
  it('with a plan: rest days don’t make me late', () => {
    const plan = [1, 1, 5, 5, 6, 6];
    expect(at(17, plan, 2)).toMatchObject({ state: 'on', goal: 2 / 6 });
    expect(at(17, plan, 1).state).toBe('behind');
    expect(at(18, plan, 2)).toMatchObject({ state: 'on', goal: 4 / 6 });
    expect(at(17, plan, 3).state).toBe('ahead'); // Friday's, on Thursday
  });
  it('a skipped one isn’t expected, and all done is all done', () => {
    expect(paceOf({ items: items([1, 1, 5]), logs: logs(1, ['1']), started: '2026-12-14', today: '2026-12-16' })!.state).toBe('on');
    expect(paceOf({ items: items([1, 1]), logs: logs(1, ['1']), started: '2026-12-14', today: '2026-12-16' })!.state).toBe('done');
    expect(at(15, none, 7).state).toBe('done');
  });
  it('a week started midweek has 7 days too, and days already gone come at its end', () => {
    const o = { started: '2026-12-16' }; // Wednesday
    expect(at(16, [1, 3, 4], 0, o)).toMatchObject({ day: 1, state: 'on', goal: 1 / 3 });
    expect(at(18, [1, 3, 4], 2, o)).toMatchObject({ day: 3, state: 'on' }); // Monday's isn't late
    expect(at(22, [1, 3, 4], 2, o)).toMatchObject({ day: 7, state: 'behind' }); // the next Tuesday it is
  });
  it('started at the weekend: day 1 is Monday', () => {
    expect(at(13, none, 0, { started: '2026-12-13' })).toMatchObject({ day: 1, state: 'on' });
    expect(at(14, none, 0, { started: '2026-12-13' })).toMatchObject({ day: 1, state: 'on' });
  });
  it('after 7 days it says so, and a deload never hurries', () => {
    expect(at(23, none, 3)).toMatchObject({ day: 10, state: 'over', goal: 1 });
    expect(at(19, none, 0, { deload: true }).state).toBe('easy');
  });
  it('across the change of the clock', () => {
    expect(paceOf({ items: items(none), logs: {}, started: '2026-10-19', today: '2026-10-26' })!.day).toBe(8);
    expect(paceOf({ items: items(none), logs: {}, started: '2026-03-23', today: '2026-03-30' })!.day).toBe(8);
  });
});
