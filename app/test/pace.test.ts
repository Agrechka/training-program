import { describe, expect, it } from 'vitest';
import { paceOf } from '../src/lib/pace.ts';

// 14 December 2026 is a Monday. Seven exercises of 20 min: 140 min, 20 min a day.
const items = (minutes: number[]) => minutes.map((m, i) => ({ id: String(i), minutes: m }));
const logs = (done: number[], skipped: string[] = []) =>
  ({ ...Object.fromEntries(done.map((i) => [String(i), { done: true }])), ...Object.fromEntries(skipped.map((i) => [i, { done: false }])) });
const seven = Array<number>(7).fill(20);
const at = (today: number, minutes: number[], done: number[], over = {}) =>
  paceOf({ items: items(minutes), logs: logs(done), started: '2026-12-14', today: `2026-12-${today}`, ...over })!;
const first = (n: number) => Array.from({ length: n }, (_, i) => i);

describe('the pace of a week, in time', () => {
  it('an even share of the week’s time a day, and today isn’t late', () => {
    expect(at(14, seven, [])).toMatchObject({ day: 1, state: 'on', total: 140, done: 0, goal: 1 / 7 });
    expect(at(17, seven, first(3))).toMatchObject({ day: 4, state: 'on', done: 60, goal: 4 / 7 });
    expect(at(17, seven, first(4)).state).toBe('on');
    expect(at(17, seven, first(5)).state).toBe('ahead');
    expect(at(17, seven, [0])).toMatchObject({ state: 'behind', text: 'Behind schedule by 40 min: pick up the pace' });
  });
  it('no margin: a little behind is behind, a little ahead is ahead', () => {
    const fourteen = Array<number>(14).fill(10); // 140 min: 20 a day; day 2, 20 due by last night, 40 by tonight
    expect(at(15, fourteen, first(1))).toMatchObject({ state: 'behind', short: '10 min behind' });
    expect(at(15, fourteen, first(2))).toMatchObject({ state: 'on', text: 'On schedule to meet this week’s objectives' });
    expect(at(15, fourteen, first(4)).state).toBe('on');
    expect(at(15, fourteen, first(5))).toMatchObject({ state: 'ahead', text: 'Ahead of schedule for this week’s objectives' });
    expect(at(17, [59, 81], [0]).short).toBe('1 min behind'); // 140 min: 60 due by last night, 59 done
    expect(at(17, [60, 80], [0]).state).toBe('on');
  });
  it('a long exercise counts for more than a short one', () => {
    const week = [90, 10, 10, 10]; // 120 min: 3 days gone is about 51 min
    expect(at(17, week, [0]).state).toBe('ahead');
    expect(at(17, week, [1, 2, 3])).toMatchObject({ state: 'behind', text: 'Behind schedule by 20 min: pick up the pace' }); // 21.4, shown to 5 min like every time
    expect(at(20, [300, 10], [1]).text).toBe('Behind schedule by 4 h 15: pick up the pace');
  });
  it('a skipped one isn’t expected, and all done is all done', () => {
    expect(paceOf({ items: items([20, 120]), logs: logs([0], ['1']), started: '2026-12-14', today: '2026-12-19' })!.state).toBe('done');
    expect(paceOf({ items: items([20, 20, 20, 120]), logs: logs([0, 1], ['3']), started: '2026-12-14', today: '2026-12-16' })!).toMatchObject({ total: 60, state: 'ahead' });
    expect(at(15, seven, first(7)).state).toBe('done');
  });
  it('a week started midweek has 7 days too', () => {
    expect(at(16, seven, [], { started: '2026-12-16' })).toMatchObject({ day: 1, state: 'on' });
    expect(at(18, seven, first(2), { started: '2026-12-16' })).toMatchObject({ day: 3, state: 'on' });
  });
  it('a few words beside the time, and the letters start on day 1', () => {
    expect(at(17, seven, [0])).toMatchObject({ short: '40 min behind', firstWeekday: 0 });
    expect(at(17, seven, first(4)).short).toBe('On schedule');
    expect(at(17, seven, [], { started: '2026-12-16' })).toMatchObject({ short: '20 min behind', firstWeekday: 2 });
    expect(at(23, seven, []).short).toBe('7 days over');
  });
  it('started at the weekend: day 1 is Monday', () => {
    expect(at(13, seven, [], { started: '2026-12-13' })).toMatchObject({ day: 1, state: 'on', firstWeekday: 0 });
    expect(at(14, seven, [], { started: '2026-12-13' })).toMatchObject({ day: 1, state: 'on' });
  });
  it('after 7 days it says so, and a deload never hurries', () => {
    expect(at(23, seven, first(3))).toMatchObject({ day: 10, state: 'over', goal: 1 });
    expect(at(19, seven, [], { deload: true }).state).toBe('easy');
  });
  it('across the change of the clock', () => {
    expect(paceOf({ items: items(seven), logs: {}, started: '2026-10-19', today: '2026-10-26' })!.day).toBe(8);
    expect(paceOf({ items: items(seven), logs: {}, started: '2026-03-23', today: '2026-03-30' })!.day).toBe(8);
  });
});
