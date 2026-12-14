import { describe, expect, it } from 'vitest';
import { buildProtocol, catalogById, CATALOG, DELOAD, groupOf, inOrder, orderOf, PHASE_ORDER, type Focus, type Theme } from '../src/index.ts';

const ids = (list: string[], theme: Theme) => inOrder(list.map(catalogById), theme, (e) => e).map((e) => e.id);

describe('order of exercises', () => {
  it('climbing, key exercises, core and antagonists, mobility, cardio', () => {
    expect(ids(['easy-run', 'mobility', 'pistol-squat', 'reverse-wrist-curl', 'ring-dip', 'leg-raise', 'half-crimp-hang', 'limit-bouldering'], 'strength'))
      .toEqual(['limit-bouldering', 'half-crimp-hang', 'leg-raise', 'reverse-wrist-curl', 'ring-dip', 'pistol-squat', 'mobility', 'easy-run']);
  });
  it('the key exercises depend on the block', () => {
    const list = ['weighted-pull-up', 'repeaters', 'campus-ladder'];
    expect(ids(list, 'strength')[0]).toBe('weighted-pull-up');
    expect(ids(list, 'power_endurance')[0]).toBe('repeaters');
    expect(ids(list, 'power')[0]).toBe('campus-ladder');
  });
  it('uses the tags of exercises people make', () => {
    const own = (focus: Focus[]) => orderOf({ movement_key: 'own-x', type: 'REPS', focus }, 'strength');
    expect(own(['fingers', 'strength'])).toBe(1);
    expect(own(['legs', 'strength'])).toBeGreaterThan(own(['core']));
    expect(own([])).toBeGreaterThan(own(['legs'])); // no tags: after what we know
    expect(own([])).toBeLessThan(own(['mobility']));
  });
  it.each(PHASE_ORDER.map((t) => [t]))('every %s block starts with climbing and ends with mobility or cardio', (t) => {
    const week = inOrder(buildProtocol(t, 'both', { sessions: 2 }), t, (p) => p.exercise).map((p) => p.exercise);
    expect(week[0].type).toBe('SESSION');
    expect(week.at(-1)!.focus.some((f) => f === 'mobility' || f === 'cardio')).toBe(true);
    const last = week.findLastIndex((e) => e.type === 'SESSION');
    expect(week.slice(0, last + 1).every((e) => e.type === 'SESSION')).toBe(true);
  });
  it('the first group counts when tags overlap; phases alone say nothing', () => {
    const own = (...focus: Focus[]) => groupOf({ movement_key: 'own-x', type: 'REPS', focus });
    expect(own('core', 'pull')).toBe('fingers');
    expect(own('cardio', 'legs')).toBe('body');
    expect(own('cardio', 'mobility')).toBe('mobility');
    expect(own('cardio', 'general')).toBe('cardio');
    expect(own('strength')).toBe(null);
    expect(own()).toBe(null);
    expect(groupOf({ movement_key: 'own-y', type: 'SESSION', focus: ['cardio'] })).toBe('climbing');
    expect(groupOf({ movement_key: 'own-z', type: 'HANG', focus: [] })).toBe('fingers');
  });
  it('every recommended exercise has a group', () => {
    for (const e of CATALOG) expect(groupOf(e), e.id).not.toBe(null);
  });
  it('the deload week is already in order', () => {
    expect(inOrder(DELOAD, 'strength', (p) => p.exercise)).toEqual([...DELOAD]);
  });
});
