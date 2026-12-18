// Which exercises can stand in for each other, from what they train. The recommended exercises of a
// block have hand-picked groups (protocol.ts); the tags are for the ones people make themselves.

import { CATALOG, type CatalogExercise, type Focus } from './catalog.ts';
import { isClimbing } from './order.ts';
import type { ExType, Theme } from './types.ts';

const PHASE_TAGS: readonly Focus[] = ['strength', 'power', 'power_endurance', 'endurance', 'general'];

export interface Tagged { type: ExType; discipline: string | null; focus: Focus[] }
/** An exercise someone made. */
export interface OwnExercise extends Tagged { id: string }

const phasesOf = (e: Tagged) => e.focus.filter((f) => PHASE_TAGS.includes(f));
const bodyOf = (e: Tagged) => e.focus.filter((f) => !PHASE_TAGS.includes(f)).sort().join() || (e.type === 'HANG' ? 'fingers' : '');

/**
 * Exercises: the same body parts. Climbing: the same discipline. And a phase in common when
 * both name one: the form doesn't ask for it, so what people make usually has none.
 */
export function canSwap(a: Tagged, b: Tagged): boolean {
  const [pa, pb] = [phasesOf(a), phasesOf(b)];
  if (pa.length && pb.length && !pa.some((f) => pb.includes(f))) return false;
  if (isClimbing(a) || isClimbing(b)) return a.discipline === b.discipline;
  return bodyOf(a) !== '' && bodyOf(a) === bodyOf(b);
}

/** For an exercise without a phase, the block decides: strength and general work fit any block, power or endurance work only its own. */
function fits(c: CatalogExercise, given?: Theme): boolean {
  const theme = given === 'custom' ? 'general' : given;
  const phases = phasesOf(c);
  const own = !!theme && phases.includes(theme as Focus);
  if (c.type === 'SESSION') return own || theme === 'performance' || (theme === 'general' && phases.includes('endurance'));
  return own || !phases.length || phases.includes('strength') || phases.includes('general');
}

/** Recommended exercises that can stand in for one someone made. Easy climbing only in General fitness. */
export const recommendedSwaps = (e: Tagged, given?: Theme): CatalogExercise[] => ((theme) =>
  CATALOG.filter((c) => c.id !== 'no-pressure-climbing' && canSwap(e, c) && (phasesOf(e).length > 0 || fits(c, theme))
    && (!theme || theme === 'general' || c.type !== 'SESSION' || (c.rpe ?? 0) > 6)))(given === 'custom' ? 'general' : given);
