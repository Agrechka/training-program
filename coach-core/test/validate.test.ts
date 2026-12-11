import { describe, expect, it } from 'vitest';
import { CAPPED, OUT_OF_BOUNDS, limitsBlock, validate, type Suggestion } from '../src/index.ts';

const hangBase: Suggestion = { target: { sets: 5, seconds: 10, added_kg: 11, edge_mm: 18 }, reason: 'RPE 7: +1 kg' };
const repsBase: Suggestion = { target: { sets: 3, reps: 4, added_kg: 19 }, reason: 'RPE 7: +1 kg' };
const strengthHang = { theme: 'strength' as const, type: 'HANG' as const, coachEnabled: true };
const strengthReps = { theme: 'strength' as const, type: 'REPS' as const, coachEnabled: true };

describe('validate', () => {
  it('accepts an in-bounds AI target with its reason', () => {
    const r = validate(strengthHang, { target: { added_kg: 12 }, reason: 'on track for the goal' }, hangBase);
    expect(r).toEqual({ target: { ...hangBase.target, added_kg: 12 }, reason: 'on track for the goal', status: 'ai' });
  });

  it('allows any decrease', () => {
    expect(validate(strengthHang, { target: { added_kg: 2 } }, hangBase).status).toBe('ai');
  });

  it('D12: clamps +12 kg to one step over the baseline', () => {
    const r = validate(strengthHang, { target: { added_kg: 23 }, reason: 'go big' }, hangBase);
    expect(r.target.added_kg).toBe(12);
    expect(r.status).toBe('capped');
    expect(r.reason).toContain(CAPPED);
  });

  it('D12: clamps sets and reps', () => {
    const ctx = { theme: 'power_endurance' as const, type: 'REPS' as const, coachEnabled: true };
    const base = { target: { sets: 3, reps: 9, added_kg: 0 }, reason: '' };
    const r = validate(ctx, { target: { sets: 6, reps: 12 } }, base);
    expect(r.target).toMatchObject({ sets: 4, reps: 10 });
  });

  it('HANG: changing seconds, sets or edge → rules baseline', () => {
    for (const change of [{ seconds: 7 }, { sets: 4 }, { edge_mm: 20 }, { on_s: 7 }]) {
      const r = validate(strengthHang, { target: { added_kg: 11, ...change } }, hangBase);
      expect(r).toEqual({ ...hangBase, reason: OUT_OF_BOUNDS, status: 'rules' });
    }
  });

  it('OV-8: after an edge change, HANG is checked against the new-edge baseline', () => {
    // baseline already carries edge 18 (athlete moved from 20 to 18)
    expect(validate(strengthHang, { target: { added_kg: 11, edge_mm: 18 } }, hangBase).status).toBe('ai');
  });

  it('rejects negative kg, zero sets, fractional sets, unknown fields, non-numbers', () => {
    for (const target of [{ added_kg: -1 }, { sets: 0 }, { sets: 2.5 }, { minutes: 5 }, { added_kg: '12' }]) {
      expect(validate(strengthReps, { target }, repsBase).status).toBe('rules');
    }
  });

  it('strength REPS above 5 reps → rules', () => {
    expect(validate(strengthReps, { target: { reps: 5 } }, repsBase).status).toBe('ai');
    expect(validate(strengthReps, { target: { reps: 6 } }, { ...repsBase, target: { ...repsBase.target, reps: 5 } }).status).toBe('rules');
  });

  it('missing or malformed AI output → rules', () => {
    expect(validate(strengthHang, null, hangBase).status).toBe('rules');
    expect(validate(strengthHang, { target: 'x' }, hangBase).status).toBe('rules');
  });

  it('coach off, TIMED and SESSION always use the baseline', () => {
    const t = { target: { minutes: 20 }, reason: 'hold' };
    expect(validate({ ...strengthHang, coachEnabled: false }, { target: { added_kg: 11 } }, hangBase).target).toEqual(hangBase.target);
    expect(validate({ theme: 'general', type: 'TIMED', coachEnabled: true }, { target: { minutes: 40 } }, t)).toEqual({ ...t, status: 'rules' });
  });
});

describe('limitsBlock (D4)', () => {
  it('states the ceiling and that it overrides the principles', () => {
    const b = limitsBlock();
    expect(b).toContain('override any number in the coaching principles');
    expect(b).toContain('+1 kg');
    expect(b).toContain('strength HANG: +2 kg | +1 kg | hold | hold | -2 kg');
  });
});
