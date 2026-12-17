// Checks an AI-proposed target against the hard limits (design "Staying on
// goal"), the D12 ceiling and the OV-8 rule (HANG compared against the
// post-edge-change rules baseline). Pure function.

import { LIMITS } from './limits.ts';
import type { ExType, NumberField, Suggestion, Theme, Values } from './types.ts';

export type ValidationStatus = 'ai' | 'capped' | 'rules';

export interface Validated extends Suggestion {
  status: ValidationStatus;
}

export const OUT_OF_BOUNDS = 'rules (AI suggestion out of bounds)';
export const CAPPED = 'capped for safety';

const ALLOWED: Record<'REPS' | 'HANG', NumberField[]> = {
  REPS: ['sets', 'reps', 'added_kg', 'edge_mm'],
  HANG: ['sets', 'seconds', 'added_kg', 'edge_mm', 'on_s', 'off_s', 'reps_per_set'],
};

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function validate(
  ctx: { theme: Theme; type: ExType; coachEnabled: boolean },
  ai: { target?: unknown; reason?: unknown } | null | undefined,
  baseline: Suggestion,
): Validated {
  const rules = (reason = OUT_OF_BOUNDS): Validated => ({
    target: { ...baseline.target },
    reason,
    status: 'rules',
  });

  // The AI never sets numbers for coach-off, timed or climbing-session exercises.
  if (!ctx.coachEnabled || ctx.type === 'TIMED' || ctx.type === 'SESSION') {
    return { ...baseline, target: { ...baseline.target }, status: 'rules' };
  }
  // Max sets and sets that differ: the plan stays.
  if (baseline.target.max || baseline.target.by_set?.length) return { ...baseline, target: { ...baseline.target }, status: 'rules' };
  if (!ai || typeof ai.target !== 'object' || ai.target === null) return rules();

  const raw = ai.target as Record<string, unknown>;
  const allowed = ALLOWED[ctx.type];
  for (const [k, v] of Object.entries(raw)) {
    if (!allowed.includes(k as NumberField)) return rules();
    if (v !== null && !isNum(v)) return rules();
  }

  // Start from the baseline; take the AI's values where given.
  const t: Values = { ...baseline.target };
  for (const k of allowed) if (isNum(raw[k])) t[k] = raw[k] as number;

  // HANG: only the added weight may differ from the (post-edge) baseline.
  if (ctx.type === 'HANG') {
    for (const k of allowed) {
      if (k === 'added_kg') continue;
      if ((t[k] ?? null) !== (baseline.target[k] ?? null)) return rules();
    }
  }
  // REPS: the edge is the athlete's too.
  if ((t.edge_mm ?? null) !== (baseline.target.edge_mm ?? null)) return rules();

  // Floors and integer counts.
  if (t.added_kg != null && t.added_kg < LIMITS.minAddedKg && !((baseline.target.added_kg ?? 0) < 0)) return rules();
  if (t.sets != null && (t.sets < LIMITS.minSets || !Number.isInteger(t.sets))) return rules();
  if (t.reps != null && (t.reps < 1 || !Number.isInteger(t.reps))) return rules();
  if (ctx.theme === 'strength' && ctx.type === 'REPS' && t.reps != null && t.reps > LIMITS.strengthMaxReps) {
    return rules();
  }

  // D12 ceiling: at most one step above the baseline; any decrease is allowed.
  let capped = false;
  const cap = (k: 'added_kg' | 'sets' | 'reps', step: number) => {
    const b = baseline.target[k];
    const v = t[k];
    if (v == null) return;
    const ceiling = (b ?? 0) + step;
    if (v > ceiling) {
      t[k] = ceiling;
      capped = true;
    }
  };
  cap('added_kg', LIMITS.aiCeiling.kg);
  cap('sets', LIMITS.aiCeiling.sets);
  cap('reps', LIMITS.aiCeiling.reps);

  const aiReason = typeof ai.reason === 'string' && ai.reason.trim() ? ai.reason.trim() : 'AI coach';
  if (capped) return { target: t, reason: `${aiReason} (${CAPPED})`, status: 'capped' };
  return { target: t, reason: aiReason, status: 'ai' };
}
