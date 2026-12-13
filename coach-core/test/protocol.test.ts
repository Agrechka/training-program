import { describe, expect, it } from 'vitest';
import { buildProtocol, CLIMBING_LABEL, nextPhase, PHASE_ORDER, PHASES, suggest, type Climbing, type Theme } from '../src/index.ts';

const styles = Object.keys(CLIMBING_LABEL) as Climbing[];
const cases = PHASE_ORDER.flatMap((t) => styles.map((c) => [t, c] as const));
// Walks every option of every slot: the same fraction for all slots, over enough steps for the largest pool.
const draws = (t: Theme, c: Climbing) => Array.from({ length: 12 }, (_, i) => buildProtocol(t, c, [], () => i / 12));

describe('protocols', () => {
  it.each(cases)('%s / %s is a sane week for an advanced climber', (t, c) => {
    for (const week of draws(t, c)) {
      const count = (f: (e: (typeof week)[number]) => boolean) =>
        week.filter(f).reduce((n, e) => n + e.sessions_per_week, 0);
      const ids = week.map((e) => e.exercise.id);
      expect(new Set(ids).size).toBe(ids.length);
      // Finger load: at most 2 fingerboard/campus sessions, 2 max-hang, 3 hard climbing sessions, 2 limit.
      expect(count((e) => e.exercise.type === 'HANG' || e.exercise.id.startsWith('campus'))).toBeLessThanOrEqual(2);
      expect(count((e) => e.exercise.type === 'SESSION' && e.exercise.rpe >= 8)).toBeLessThanOrEqual(3);
      expect(count((e) => e.exercise.id === 'limit-bouldering')).toBeLessThanOrEqual(2);
      // Climbing is at least 2 sessions, and the whole week stays doable.
      expect(count((e) => e.exercise.type === 'SESSION')).toBeGreaterThanOrEqual(2);
      expect(count(() => true)).toBeLessThanOrEqual(13);
    }
  });

  it.each(cases)('%s / %s: one week later the trainer changes only load or volume by one step', (t, c) => {
    for (const { exercise: e, target } of draws(t, c).flat()) {
      const next = suggest({ theme: t, type: e.type, coachEnabled: e.coach, lastTarget: target, weeksOff: 0,
        history: [{ done: true, rpe: 8, actual: {}, target, thisWeek: true }] }).target;
      const changed = (Object.keys({ ...target, ...next }) as (keyof typeof next)[]).filter((k) => next[k] !== target[k]);
      expect(changed.length, `${t} ${e.id} ${changed}`).toBeLessThanOrEqual(1);
      for (const k of changed) expect(Math.abs((next[k] ?? 0) - (target[k] ?? 0))).toBe(1);
    }
  });

  it('bouldering has no rope sessions', () => {
    for (const t of PHASE_ORDER) for (const e of draws(t, 'bouldering').flat()) expect(e.exercise.discipline).not.toBe('rope');
  });
  it('sport and both have at least one rope session in every phase', () => {
    for (const t of PHASE_ORDER) for (const c of ['sport', 'both'] as const)
      expect(buildProtocol(t, c).some((e) => e.exercise.discipline === 'rope')).toBe(true);
  });
  it('avoids what the last block had, when there is a choice', () => {
    const last = ['pistol-squat', 'leg-raise', 'lock-off', 'weighted-pull-up'];
    for (let i = 0; i < 20; i++) {
      const ids = buildProtocol('strength', 'both', last, () => i / 20).map((e) => e.exercise.id);
      expect(ids).not.toContain('pistol-squat');
      expect(ids).not.toContain('leg-raise');
      expect(ids).toContain('weighted-pull-up'); // main exercises stay
    }
  });
  it('runs through the phases and starts over', () => {
    expect(nextPhase('general')).toBe('strength');
    expect(nextPhase('performance')).toBe('general');
    expect(Object.keys(PHASES)).toHaveLength(5);
  });
});
