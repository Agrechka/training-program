import { describe, expect, it } from 'vitest';
import { dayOf, loggedAt, monthDays } from '../src/lib/dates.ts';

describe('dates', () => {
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
});
