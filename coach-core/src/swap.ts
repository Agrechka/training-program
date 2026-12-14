// Which exercises can stand in for each other, from what they train. The recommended exercises of a
// block have hand-picked groups (protocol.ts); the tags are for the ones people make themselves.

import { CATALOG, type CatalogExercise, type Focus } from './catalog.ts';
import type { ExType, Theme } from './types.ts';

const PHASE_TAGS: readonly Focus[] = ['strength', 'power', 'power_endurance', 'endurance', 'general'];

export interface Tagged { type: ExType; discipline: string | null; focus: Focus[] }
/** An exercise someone made. */
export interface OwnExercise extends Tagged { id: string }

const phasesOf = (e: Tagged) => e.focus.filter((f) => PHASE_TAGS.includes(f));
const bodyOf = (e: Tagged) => e.focus.filter((f) => !PHASE_TAGS.includes(f)).sort().join();

/**
 * Exercises: the same body parts, and a phase in common when both name one. A phase alone isn't enough:
 * hangs and squats are both strength. Climbing sessions: the same discipline and a phase in common.
 */
export function canSwap(a: Tagged, b: Tagged): boolean {
  const [pa, pb] = [phasesOf(a), phasesOf(b)];
  const phase = pa.some((f) => pb.includes(f));
  if (a.type === 'SESSION' || b.type === 'SESSION') return a.type === b.type && a.discipline === b.discipline && phase;
  return bodyOf(a) !== '' && bodyOf(a) === bodyOf(b) && (phase || !pa.length || !pb.length);
}

/** Recommended exercises that can stand in for one someone made. Easy climbing only in General fitness. */
export const recommendedSwaps = (e: Tagged, theme?: Theme): CatalogExercise[] =>
  CATALOG.filter((c) => c.id !== 'no-pressure-climbing' && canSwap(e, c) && (!theme || theme === 'general' || c.type !== 'SESSION' || c.rpe > 6));
