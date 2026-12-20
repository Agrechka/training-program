import { describe, expect, it } from 'vitest';
import { dayNumber, easterOf, holidayOn, lineFor, quoteOn } from '../src/lib/quote.ts';
import quotes from '../src/lib/quotes.json';
import holidays from '../src/lib/holiday-quotes.json';

describe('line of the day', () => {
  it('shows every line once before any comes back', () => {
    for (const n of [1, 7, 263, 500, 526]) {
      const lines = Array.from({ length: n }, (_, i) => `line ${i}`);
      const seen = new Set(Array.from({ length: n }, (_, d) => quoteOn(lines, 20_000 + d)));
      expect(seen.size).toBe(n);
    }
  });

  it('changes at local midnight, not before', () => {
    expect(dayNumber(new Date(2026, 11, 16, 0, 1))).toBe(dayNumber(new Date(2026, 11, 16, 23, 59)));
    expect(dayNumber(new Date(2026, 11, 17, 0, 0))).toBe(dayNumber(new Date(2026, 11, 16, 0, 0)) + 1);
  });

  it('is empty when there are no lines', () => {
    expect(quoteOn([], 5)).toBeNull();
  });

  it('has lines that fit under "Welcome back", with no repeats', () => {
    const list = [...(quotes as string[]), ...Object.values(holidays)];
    expect(list.length).toBeGreaterThan(0);
    expect(new Set(list).size).toBe(list.length);
    for (const q of list) expect(q.length).toBeLessThanOrEqual(160);
  });

  it('finds Easter Sunday', () => {
    const known: Record<number, [number, number]> = { 2008: [3, 23], 2024: [3, 31], 2025: [4, 20], 2026: [4, 5], 2027: [3, 28], 2028: [4, 16], 2029: [4, 1], 2030: [4, 21], 2038: [4, 25] };
    for (const [year, date] of Object.entries(known)) expect(easterOf(Number(year))).toEqual(date);
  });

  it('shows the holiday line on its day only, until midnight', () => {
    const on = (...d: [number, number, number, number?, number?]) => lineFor(['ordinary'], holidays, new Date(...d));
    expect(on(2026, 11, 23, 23, 59)).toBe('ordinary');
    expect(on(2026, 11, 24)).toBe(holidays.christmasEve);
    expect(on(2026, 11, 25, 23, 59)).toBe(holidays.christmas);
    expect(on(2026, 11, 26)).toBe('ordinary');
    expect(on(2026, 11, 31)).toBe(holidays.newYearsEve);
    expect(on(2027, 0, 1)).toBe(holidays.newYear);
    expect(on(2027, 0, 2)).toBe('ordinary');
    expect(on(2027, 2, 28)).toBe(holidays.easter);
    expect(on(2027, 2, 29)).toBe('ordinary');
  });

  it('falls back to the list when a holiday has no line', () => {
    expect(holidayOn(new Date(2026, 11, 25))).toBe('christmas');
    expect(lineFor(['ordinary'], {}, new Date(2026, 11, 25))).toBe('ordinary');
  });
});
