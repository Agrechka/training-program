import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/lib/data.svelte.ts', () => ({ supabase: {} }));
const { screenOf } = await import('../src/lib/taps.ts');

describe('screens opened', () => {
  it('keeps only the screen’s name, never an id', () => {
    expect(screenOf('/')).toBe('screen:week');
    expect(screenOf('/person/1a2b3c')).toBe('screen:person');
    expect(screenOf('/logbook/block/9f/2')).toBe('screen:logbook');
    expect(screenOf('/friends/find')).toBe('screen:friends');
    expect(screenOf('/editor/power')).toBe('screen:editor');
  });
  it('always fits the database’s rule: lowercase letters, at most 20', () => {
    for (const r of ['/x-y_z9', '/' + 'a'.repeat(40), '/9', '/Profile']) expect(screenOf(r)).toMatch(/^screen:[a-z]{1,20}$/);
  });
});
