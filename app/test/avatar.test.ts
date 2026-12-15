import { describe, expect, it } from 'vitest';
import { CHARACTERS, defaultLook, nameOf, preset, readLook, SKIN, svg } from '../src/lib/avatar.ts';

describe('profile pictures', () => {
  it('has 15 characters, each drawn as a woman and a man in every skin tone', () => {
    expect(CHARACTERS).toHaveLength(15);
    for (const t of CHARACTERS) for (const who of ['w', 'm'] as const) for (let s = 0; s < SKIN.length; s++) {
      const out = svg(preset(t, who, s));
      expect(out).toMatch(/^<svg[\s\S]*<\/svg>$/);
      expect(out).not.toContain('undefined');
      expect(nameOf(t, who)).toMatch(/^The /);
    }
  });

  it('gives everyone the same default character every time', () => {
    const id = 'c9ccf39c-8ba5-45c0-b610-863b42a03f7b';
    expect(defaultLook(id)).toEqual(defaultLook(id));
    const many = new Set(Array.from({ length: 200 }, (_, i) => defaultLook(`${i}-${i * 7919}`).theme));
    expect(many.size).toBe(15);
  });

  it('reads a stored look, and refuses what it can’t draw', () => {
    const l = { theme: 'elite', who: 'm', skin: 2, hairc: 'gray', hair: 'short', beard: 'full' };
    expect(readLook(l)).toEqual(l);
    expect(readLook({ ...l, hair: 'bald' })!.hair).toBe('bald');
    expect(readLook({ ...l, hair: 'braids' })!.hair).toBe('short');
    expect(readLook(null)).toBeNull();
    expect(readLook({ theme: 'astronaut', who: 'w' })).toBeNull();
    expect(readLook({ theme: 'van', who: 'x' })).toBeNull();
    // Odd values fall back to the character's own, so nothing unknown reaches the drawing.
    const odd = readLook({ theme: 'van', who: 'w', skin: 9, hairc: '"><script>', hair: 'mohawk', beard: 'huge' })!;
    expect(odd).toEqual(preset('van', 'w', 0));
    expect(readLook({ theme: 'van', who: 'm', hair: 'braids' })!.hair).toBe(preset('van', 'm').hair);
  });
});
