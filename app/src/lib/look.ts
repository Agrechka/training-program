import { groupOf, inCatalog, type Focus, type Group, type Sortable } from 'coach-core';
import { EXERCISE_ICONS } from './icons.ts';

export type Color = 'red' | 'blue' | 'yellow' | 'green' | 'purple' | 'gray';
/** Each group has its colour, so nobody picks one. Gray: no body part chosen yet. */
export const GROUP_COLOR: Record<Group, Color> = { climbing: 'red', fingers: 'blue', body: 'yellow', mobility: 'green', cardio: 'purple' };
export const colorOf = (g: Group | null): Color => (g ? GROUP_COLOR[g] : 'gray');

export interface Look {
  icon?: string | null; type?: string | null; movement_key?: string | null; discipline?: string | null; grip?: string | null; focus?: Focus[] | null;
}

const BY_KEY: Record<string, string> = { 'weighted-pullup': 'weighted-pull-up', running: 'run', stretching: 'stretching' };
const BY_TYPE: Record<string, string> = { HANG: 'hang', REPS: 'barbell', TIMED: 'stopwatch', SESSION: 'bouldering' };

/** The chosen icon, or a sensible one for the exercise (always a known icon), and the colour of its group. */
export function lookOf(e: Look): { icon: string; color: Color } {
  const it = e as Sortable;
  const icon = [e.icon, inCatalog(it)?.icon].find((i) => i && Object.hasOwn(EXERCISE_ICONS, i))
    ?? BY_KEY[e.movement_key ?? ''] ?? (e.discipline === 'rope' ? 'rope-climbing' : BY_TYPE[e.type ?? ''] ?? BY_TYPE.REPS);
  return { icon, color: colorOf(groupOf(it)) };
}
