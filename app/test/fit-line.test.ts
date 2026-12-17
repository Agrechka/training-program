import { describe, expect, it } from 'vitest';
import { lineSize } from '../src/lib/fit-line.ts';

describe('one line', () => {
  const wide = (chars: number) => (size: number) => chars * size * 0.55;
  it('keeps the usual size when it fits', () => expect(lineSize(300, wide(30))).toBe(13.5));
  it('shrinks as little as needed', () => {
    const size = lineSize(300, wide(45));
    expect(wide(45)(size)).toBeLessThanOrEqual(300);
    expect(wide(45)(size + 0.5)).toBeGreaterThan(300);
  });
  it('stops at the smallest size', () => expect(lineSize(100, wide(80))).toBe(10.5));
});
