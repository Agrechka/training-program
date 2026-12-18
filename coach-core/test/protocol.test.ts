import { describe, expect, it } from 'vitest';
import { blockLabel, buildProtocol, lastPhase, TABLE, canSwap, recommendedSwaps, CLIMBING_LABEL, isOptional, openPhases, nextPhase, PHASE_ORDER, PHASES, suggest, swapFor, type Climbing, type ExType, type Focus, type Theme } from '../src/index.ts';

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
  it('swapping goes through every exercise of the same kind and comes back', () => {
    const round = (t: Theme, id: string, others: string[] = []) => {
      const seen = [id];
      const after = (x: string) => {
        const next = swapFor(t, x, [x, ...others]);
        return next && 'exercise' in next ? next.exercise.id : null;
      };
      for (let next = after(id); next && next !== id; next = after(next)) {
        expect(seen.length).toBeLessThan(20);
        seen.push(next);
      }
      return seen;
    };
    expect(round('strength', 'pistol-squat')).toHaveLength(8);
    expect(round('strength', 'pistol-squat', ['hamstring-curl'])).not.toContain('hamstring-curl'); // never twice in a block
    expect(round('power_endurance', 'bouldering-4x4')).toEqual(['bouldering-4x4', 'intervals-30-30', 'on-the-minute']);
    for (const t of PHASE_ORDER) {
      expect(round(t, 'arnold-press').sort()).toEqual(['arnold-press', 'bench-press', 'narrow-push-up', 'push-up', 'ring-dip', 'triceps-extension']);
      expect(round(t, 'front-lever')).toHaveLength(4);
    }
    expect(round('general', 'easy-run')).toEqual(['easy-run', 'steady-run', 'bike-ride', 'swimming', 'uphill-walk']);
    expect(swapFor('power', 'half-crimp-hang', [])).toMatchObject({ target: { sets: 2 } }); // the phase's own volume
    for (const main of ['weighted-pull-up', 'limit-bouldering', 'repeaters', 'mobility']) expect(swapFor('strength', main, [main])).toBeNull();
  });
  it('exercises people make swap by body part and phase', () => {
    const own = (id: string, focus: Focus[], type: ExType = 'REPS', discipline: string | null = null) => ({ id, type, discipline, focus });
    const rolls = own('rolls', ['strength', 'fingers']);
    const names = (e: ReturnType<typeof own>, t?: Theme) => recommendedSwaps(e, t).map((c) => c.id);
    expect(names(rolls)).toEqual(expect.arrayContaining(['half-crimp-hang', 'finger-curl', 'block-pull']));
    expect(names(rolls)).not.toContain('pistol-squat');
    expect(names(rolls)).not.toContain('repeaters'); // fingers, but another phase
    expect(names(own('x', ['strength']))).toEqual([]); // a phase alone says too little
    expect(canSwap(own('a', ['legs']), own('b', ['legs', 'strength']))).toBe(true);
    // Without a phase, which the form doesn't ask for, the block decides.
    const curls = own('curls', ['fingers']);
    expect(names(curls, 'strength')).toEqual(expect.arrayContaining(['half-crimp-hang', 'finger-curl']));
    expect(names(curls, 'strength')).not.toContain('repeaters');
    expect(names(curls, 'power_endurance')).toContain('repeaters');
    expect(names(own('core', ['core']), 'power')).toContain('leg-raise');
    expect(names(own('hang', [], 'HANG'), 'strength')).toContain('half-crimp-hang'); // a hang is for fingers
    const boulders = own('boulders', [], 'SESSION', 'bouldering');
    expect(names(boulders, 'strength')).toContain('limit-bouldering');
    expect(names(boulders, 'strength')).not.toContain('volume-bouldering');
    expect(names(boulders, 'strength')).not.toContain('bouldering-4x4');
    expect(names(boulders, 'general')).toContain('volume-bouldering');
    // Easy climbing only in General fitness, and never the deload week's climbing.
    const easy = own('easy', ['endurance', 'general'], 'SESSION', 'bouldering');
    expect(names(easy, 'general')).toEqual(['volume-bouldering']);
    expect(names(easy, 'strength')).toEqual([]);

    // Offered after the recommended ones, and back again. Not offered twice, nor for main exercises.
    expect(swapFor('strength', 'pinch-lift', ['pinch-lift', 'half-crimp-hang', 'open-hand-hang', 'finger-curl', 'block-pull'], [rolls])).toEqual({ own: rolls });
    expect(swapFor('strength', 'pinch-lift', ['pinch-lift', 'half-crimp-hang', 'open-hand-hang', 'finger-curl', 'block-pull', 'rolls'], [rolls])).toBeNull();
    expect(swapFor('strength', rolls, ['rolls'], [rolls])).toMatchObject({ exercise: { id: 'half-crimp-hang' } });
    expect(swapFor('strength', 'weighted-pull-up', ['weighted-pull-up'], [own('p', ['pull', 'strength'])])).toBeNull();
    expect(swapFor('strength', 'pistol-squat', ['pistol-squat'], [rolls])).not.toHaveProperty('own');
  });
  it('more climbing and back gives the same block', () => {
    const ids = (keep: string[], sessions: number) => buildProtocol('strength', 'both', { sessions, keep }).map((e) => e.exercise.id);
    for (let i = 0; i < 20; i++) {
      const first = ids([], 3);
      expect(ids(ids(first, 1), 3)).toEqual(first);
    }
  });
  it('changing the sessions keeps what was swapped in', () => {
    const ids = (keep: string[], sessions: number) => buildProtocol('strength', 'both', { sessions, keep }).map((e) => e.exercise.id);
    // Two leg exercises with more climbing days left: the swapped one was first, so it's the one that stays.
    for (let i = 0; i < 20; i++) {
      const two = ids(['calf-raise'], 2);
      expect(two).toContain('calf-raise');
      expect(ids(two, 3)).toContain('calf-raise');
    }
    const hangs = ids(['half-crimp-hang', 'finger-curl'], 2);
    expect(hangs).toContain('finger-curl');
    expect(hangs).toContain('half-crimp-hang');
    expect(hangs).not.toContain('open-hand-hang');
    expect(buildProtocol('power_endurance', 'bouldering', { sessions: 1, keep: ['on-the-minute'] }).map((e) => e.exercise.id)).toContain('on-the-minute');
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
    expect(Object.keys(PHASES)).toHaveLength(6); // the 5 phases and custom, which isn't one
  });

  it('a custom block comes at any point and never closes a phase', () => {
    expect(lastPhase(['power', 'custom'])).toBe('power');
    expect(openPhases(lastPhase(['power', 'custom']))).toEqual(['power', 'power_endurance', 'performance']);
    expect(lastPhase(['custom'])).toBeNull();
    expect(openPhases(lastPhase(['custom']))).toHaveLength(5);
    expect(openPhases('custom')).toHaveLength(5);
    expect(TABLE.custom).toBe(TABLE.general); // general fitness's steps
    expect(blockLabel({ theme: 'custom', name: ' Spain trip ' })).toBe('Spain trip');
    expect(blockLabel({ theme: 'custom', name: null })).toBe('Custom');
    expect(blockLabel({ theme: 'power', name: 'x' })).toBe('Power');
  });
});
