// The order of a block's exercises in lists, from what they train (their tags): climbing, what the
// block is for, other finger and pulling work, core and antagonists, mobility, cardio.

import { CATALOG, type Focus } from './catalog.ts';
import type { ExType, Theme } from './types.ts';

export interface Sortable { movement_key: string; type: ExType; grip?: string | null; focus?: readonly Focus[] | null }

/** The tag that makes an exercise a key one. General fitness and performance have none: there, climbing is the key. */
const KEY_TAG: Partial<Record<Theme, Focus>> = { strength: 'strength', power: 'power', power_endurance: 'power_endurance' };
/** Older exercises without tags. */
const BY_KEY: Record<string, Focus[]> = { 'weighted-pullup': ['pull', 'strength'], running: ['cardio'], stretching: ['mobility'] };

export function orderOf(e: Sortable, theme: Theme): number {
  if (e.type === 'SESSION') return 0;
  const same = CATALOG.find((c) => c.movement_key === e.movement_key && c.type === e.type && c.grip === (e.grip ?? null));
  const focus = same?.focus ?? (e.focus?.length ? e.focus : BY_KEY[e.movement_key] ?? []);
  const has = (...f: Focus[]) => f.some((x) => focus.includes(x));
  if (has('cardio')) return 8;
  if (has('mobility')) return 7;
  // Squats and dips build strength too, but they support the climbing: never key.
  if (has('core')) return 3;
  if (has('push')) return 4;
  if (has('legs')) return 6;
  if (has('general')) return 5; // shoulders and elbows
  if (KEY_TAG[theme] && has(KEY_TAG[theme])) return 1;
  if (focus.length || e.type === 'HANG') return 2;
  return 6.5; // no tags: we can't tell
}

/** Sorted, keeping the given order within each kind. */
export const inOrder = <T>(list: readonly T[], theme: Theme, of: (x: T) => Sortable): T[] =>
  [...list].sort((a, b) => orderOf(of(a), theme) - orderOf(of(b), theme));
