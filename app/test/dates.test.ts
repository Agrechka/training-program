import { describe, expect, it } from 'vitest';
import { dayOf, dayRange, loggedAt, monthDays, nextMonday, sameWeekdayNear, shortDay, weekdayOf } from '../src/lib/dates.ts';

describe('dates', () => {
  it('a short date beside a weekday, and a week as a range', () => {
    expect(shortDay('2026-12-11')).toBe('11 Dec');
    expect(shortDay('2027-01-04')).toBe('4 Jan');
    expect(dayRange('2026-12-11')).toBe('11–17 Dec');
    expect(dayRange('2026-12-28')).toBe('28 Dec – 3 Jan');
  });
  it('lays out a month from Monday', () => {
    const d = monthDays(2026, 11); // 1 December 2026 is a Tuesday
    expect(d.slice(0, 3)).toEqual([null, '2026-12-01', '2026-12-02']);
    expect(d.at(-1)).toBe('2026-12-31');
    expect(monthDays(2027, 1)).toHaveLength(28); // starts on a Monday
    expect(monthDays(2026, 10).filter((x) => !x)).toHaveLength(6); // starts on a Sunday
  });
  it('an edited log keeps its moment; another day moves it', () => {
    const now = new Date(2026, 11, 13, 18);
    const before = new Date(2026, 11, 10, 9, 30).toISOString();
    expect(loggedAt('2026-12-10', before, now)).toBe(before);
    expect(loggedAt('2026-12-13', null, now)).toBe(now.toISOString());
    expect(dayOf(loggedAt('2026-12-12', before, now))).toBe('2026-12-12');
    expect(dayOf(new Date(2026, 11, 13, 0, 5))).toBe('2026-12-13');
  });
  it('suggests the first Monday from today', () => {
    expect(nextMonday('2026-12-21')).toBe('2026-12-21'); // a Monday: today
    expect(nextMonday('2026-12-18')).toBe('2026-12-21'); // a Friday
    expect(nextMonday('2026-12-20')).toBe('2026-12-21'); // a Sunday: tomorrow
    expect(nextMonday('2026-12-29')).toBe('2027-01-04'); // across the year
    expect(weekdayOf('2026-12-21')).toBe('Monday');
  });
  it('a restart keeps the weekday: the nearest one, at most 3 days away', () => {
    const monday = '2026-11-16';
    expect(sameWeekdayNear(monday, '2026-12-21')).toBe('2026-12-21'); // Monday: today
    expect(sameWeekdayNear(monday, '2026-12-24')).toBe('2026-12-21'); // Thursday: back 3
    expect(sameWeekdayNear(monday, '2026-12-25')).toBe('2026-12-28'); // Friday: on 3
    expect(sameWeekdayNear(monday, '2026-12-27')).toBe('2026-12-28'); // Sunday: tomorrow
    expect(sameWeekdayNear('2026-12-18', '2026-12-16')).toBe('2026-12-18'); // a Friday rhythm, on Wednesday
  });
});
