import { describe, expect, it } from 'vitest';
import { drafts } from '../src/lib/drafts.ts';

const memory = (): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};

// Owner, 2026-12-21: numbers typed in aren't "done" until the circle or an RPE. Until then they stay on this phone.
describe('drafts', () => {
  it('keeps what was typed for an exercise until it is logged or skipped', () => {
    const d = drafts(memory());
    expect(d.get('a')).toBeNull();
    d.set('a', { actual: { sets: 3, reps: 12 }, note: 'felt good', flexibility: null, day: '2026-12-21' });
    expect(d.get('a')?.actual).toEqual({ sets: 3, reps: 12 });
    expect(d.get('b')).toBeNull();
    d.clear('a');
    expect(d.get('a')).toBeNull();
  });
  it('a broken entry reads as none', () => {
    const s = memory();
    s.setItem('draft:a', '{oops');
    expect(drafts(s).get('a')).toBeNull();
  });
});
