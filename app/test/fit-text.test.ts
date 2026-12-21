import { describe, expect, it } from 'vitest';
import { fitText, shrinkToFit, SIZE } from '../src/lib/fit-text.ts';

const measure = (s: string) => s.length * 0.55; // every letter as wide
const text = 'You will only notice one morning that the moves you dreamed about are gone';

describe('the line of the day fills its lines', () => {
  it('leaves a text on one line alone', () => expect(fitText('Try hard today', 320, measure)).toBeNull());
  it('keeps every word in order, never wider than the room, within the limits', () => {
    for (let room = 200; room <= 520; room += 7) {
      const f = fitText(text, room, measure);
      if (!f) continue;
      expect(f.lines.join(' ')).toBe(text);
      expect(f.size).toBeGreaterThanOrEqual(SIZE.min);
      expect(f.size).toBeLessThanOrEqual(SIZE.max);
      for (const l of f.lines) expect(measure(l) * f.size).toBeLessThanOrEqual(room + 0.01);
    }
  });
  it('shrinks a little rather than leave one word alone', () => {
    const room = measure(text) * SIZE.usual * 0.95; // just too long for one line
    const f = fitText(text, room, measure)!;
    expect(f.lines).toHaveLength(1);
    expect(f.size).toBeLessThan(SIZE.usual);
  });
  it('a word wider than the room is left to the browser', () => expect(fitText('Aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa b', 100, measure)).toBeNull());
});

describe('drawn wider than measured', () => {
  it('shrinks just enough for the widest line to fit, in quarter pixels', () => {
    expect(shrinkToFit(15, 252, 250)).toBe(15);
    expect(shrinkToFit(15, 252, 263)).toBe(14.25); // 15 × 252 / 263 = 14.37
    expect(shrinkToFit(15, 252, 0)).toBe(15);
  });
});
