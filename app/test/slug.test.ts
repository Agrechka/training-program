import { describe, expect, it } from 'vitest';
import { slug } from '../src/lib/slug.ts';

describe('slug', () => {
  it('ignores case, punctuation and accents', () => {
    expect(slug(' Pull-Ups (weighted) ')).toBe('pull-ups-weighted');
    expect(slug('Développé')).toBe('developpe');
  });
  it('keeps non-Latin names apart and valid', () => {
    expect(slug('Планка')).not.toBe(slug('Подтягивания'));
    expect(slug('Планка')).toBe(slug('планка'));
    for (const s of ['Планка', 'Планка 2', '懸垂', '💪', '']) expect(slug(s)).toMatch(/^[a-z0-9-]+$/);
  });
});
