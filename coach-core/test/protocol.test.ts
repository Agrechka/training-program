import { describe, expect, it } from 'vitest';
import { buildProtocol, CLIMBING_LABEL, isOptional, openPhases, nextPhase, PHASE_ORDER, PHASES, suggest, type Climbing, type Theme } from '../src/index.ts';

const styles = Object.keys(CLIMBING_LABEL) as Climbing[];
const cases = PHASE_ORDER.flatMap((t) => styles.flatMap((c) => [1, 2, 3, 4, 5].map((n) => [t, c, n] as const)));
// Walks every option of every slot: the same fraction for all slots, over enough steps for the largest pool.
const draws = (t: Theme, c: Climbing, sessions = 3) =>
  Array.from({ length: 12 }, (_, i) => buildProtocol(t, c, { sessions, random: () => i / 12 }));

describe('protocols', () => {
  it.each(cases)('%s / %s / %i climbs is a sane week for an advanced climber', (t, c, n) => {
    for (const week of draws(t, c, n)) {
      const count = (f: (e: (typeof week)[number]) => boolean) =>
        week.filter(f).reduce((n, e) => n + e.sessions_per_week, 0);
      const ids = week.map((e) => e.exercise.id);
      expect(new Set(ids).size).toBe(ids.length);
      // Finger load: at most 2 fingerboard/campus sessions.
      expect(count((e) => e.exercise.type === 'HANG' || e.exercise.id.startsWith('campus'))).toBeLessThanOrEqual(2);
      // Hard climbing and finger work together: at most 5, often on the same day.
      expect(count((e) => e.exercise.type === 'HANG' || e.exercise.id.startsWith('campus') || (e.exercise.type === 'SESSION' && e.exercise.rpe >= 8))).toBeLessThanOrEqual(5);
      // Exactly the climbing asked for, and the whole week stays doable.
      expect(count((e) => e.exercise.type === 'SESSION')).toBe(n);
      expect(count(() => true)).toBeLessThanOrEqual(14);
    }
  });

  it.each(cases)('%s / %s / %i climbs: one week later the trainer changes only load or volume by one step', (t, c, n) => {
    for (const { exercise: e, target } of draws(t, c, n).flat()) {
      const next = suggest({ theme: t, type: e.type, coachEnabled: e.coach, lastTarget: target, weeksOff: 0,
        history: [{ done: true, rpe: 8, actual: {}, target, thisWeek: true }] }).target;
      const changed = (Object.keys({ ...target, ...next }) as (keyof typeof next)[]).filter((k) => next[k] !== target[k]);
      expect(changed.length, `${t} ${e.id} ${changed}`).toBeLessThanOrEqual(1);
      for (const k of changed) expect(Math.abs((next[k] ?? 0) - (target[k] ?? 0))).toBe(1);
    }
  });

  it('easy climbing is only in general fitness; strength and power are limit climbing', () => {
    for (const t of PHASE_ORDER) for (const c of styles) for (const { exercise: e } of buildProtocol(t, c, { sessions: 5 })) {
      if (e.type !== 'SESSION') continue;
      if (t === 'general') expect(e.rpe).toBeLessThan(8);
      else expect(e.rpe).toBeGreaterThanOrEqual(8);
      if (t === 'strength' || t === 'power') expect(['limit-bouldering', 'limit-routes']).toContain(e.id);
    }
  });
  it('bouldering has no rope sessions', () => {
    for (const t of PHASE_ORDER) for (const e of draws(t, 'bouldering', 5).flat()) expect(e.exercise.discipline).not.toBe('rope');
  });
  it('sport and both have at least one rope session in every phase', () => {
    for (const t of PHASE_ORDER) for (const c of ['sport', 'both'] as const)
      expect(buildProtocol(t, c).some((e) => e.exercise.discipline === 'rope')).toBe(true);
  });
  it('bouldering skips power endurance unless chosen', () => {
    expect(nextPhase('power', 'bouldering')).toBe('performance');
    expect(nextPhase('power', 'sport')).toBe('power_endurance');
    expect(nextPhase('power', 'both')).toBe('power_endurance');
    expect(isOptional('power_endurance', 'both')).toBe(false);
  });
  it('more climbing means fewer exercises', () => {
    for (const t of PHASE_ORDER) for (const c of styles) {
      const other = [1, 2, 3, 4, 5].map((n) => buildProtocol(t, c, { sessions: n }).filter((e) => e.exercise.type !== 'SESSION').length);
      for (let i = 1; i < 5; i++) expect(other[i]).toBeLessThanOrEqual(other[i - 1]);
      expect(other[4]).toBeLessThan(other[0]);
    }
  });
  it('changing the sessions keeps the extras already drawn', () => {
    const ids = (w: ReturnType<typeof buildProtocol>) => w.filter((e) => e.extra).map((e) => e.exercise.id);
    for (let i = 0; i < 30; i++) {
      const before = ids(buildProtocol('strength', 'both', { sessions: 3 }));
      expect(ids(buildProtocol('strength', 'both', { sessions: 2, keep: before }))).toEqual(expect.arrayContaining(before));
      for (const id of ids(buildProtocol('strength', 'both', { sessions: 4, keep: before }))) expect(before).toContain(id);
    }
  });
  it('avoids what the last block had, when there is a choice', () => {
    const last = ['pistol-squat', 'leg-raise', 'lock-off', 'weighted-pull-up'];
    for (let i = 0; i < 20; i++) {
      const ids = buildProtocol('strength', 'both', { avoid: last, random: () => i / 20 }).map((e) => e.exercise.id);
      expect(ids).not.toContain('pistol-squat');
      expect(ids).not.toContain('leg-raise');
      expect(ids).toContain('weighted-pull-up'); // main exercises stay
    }
  });
  it('phases can repeat or go forward, never back', () => {
    expect(nextPhase(null)).toBe('general');
    expect(nextPhase('general')).toBe('strength');
    expect(nextPhase('performance')).toBeNull();
    expect(openPhases(null)).toHaveLength(5);
    expect(openPhases('strength')).toEqual(['strength', 'power', 'power_endurance', 'performance']);
    expect(openPhases('performance')).toEqual(['performance']);
    expect(Object.keys(PHASES)).toHaveLength(5);
  });
});
