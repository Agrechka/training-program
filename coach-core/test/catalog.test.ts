import { describe, expect, it } from 'vitest';
import { CATALOG } from '../src/index.ts';

describe('catalog', () => {
  it('max hangs get full rest, so they are not repeaters', () => {
    const hangs = CATALOG.filter((e) => e.movement_key === 'max-hang');
    expect(hangs).toHaveLength(2);
    for (const e of hangs) expect(e.target.off_s).toBeGreaterThanOrEqual(180);
  });
  it('has one entry per exercise identity', () => {
    const ids = CATALOG.map((e) => [e.movement_key, e.type, e.grip].join('|'));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(CATALOG.map((e) => e.id)).size).toBe(CATALOG.length);
  });
  it.each(CATALOG)('$name is complete and its text matches its target', (e) => {
    expect(e.movement_key).toMatch(/^[a-z0-9-]+$/);
    expect(e.grip !== null).toBe(e.type === 'HANG');
    expect(e.discipline !== null).toBe(e.type === 'SESSION');
    expect(e.short.length).toBeGreaterThan(10);
    expect(e.short.length).toBeLessThanOrEqual(60);
    expect(e.focus.length).toBeGreaterThan(0);
    expect(e.description.length).toBeLessThanOrEqual(2000);
    if (e.rpe == null) expect(e.description).not.toContain('RPE'); // the block says it (AIM)
    else expect(e.description).toContain(`RPE ${e.rpe}`);
    if (e.target.sets && e.target.seconds) expect(e.description).toContain(`${e.target.sets} sets of ${e.target.seconds} s`);
    else if (e.target.sets) expect(e.description).toContain(`${e.target.sets} set${e.target.sets > 1 ? 's' : ''} of ${e.target.reps_per_set ?? e.target.reps}`);
    if (e.target.on_s) expect(e.description).toContain(`${e.target.on_s} s each`);
    if (e.target.off_s) expect(e.description).toContain(`Rest ${e.target.off_s >= 60 ? `${e.target.off_s / 60} min` : `${e.target.off_s} s`}`);
  });
});
