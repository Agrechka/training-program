import { describe, expect, it } from 'vitest';
import { dayNumber, quoteOn } from '../src/lib/quote.ts';
import quotes from '../src/lib/quotes.json';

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
    const list = quotes as string[];
    expect(list.length).toBeGreaterThan(0);
    expect(new Set(list).size).toBe(list.length);
    for (const q of list) expect(q.length).toBeLessThanOrEqual(160);
  });
});
