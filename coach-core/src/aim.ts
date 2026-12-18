// The RPE to aim for, for the exercises whose effort depends on the block: hangs and weighted pull-ups.

import { AIM } from './limits.ts';
import { inCatalog, isClimbing, type Sortable } from './order.ts';
import { rulesFor, tracksFor, type Track } from './tracks.ts';
import type { ExType, Theme } from './types.ts';

type Exercise = Sortable & { type: ExType; tracks?: Track[] | null };

/** Recommended ones have no RPE of their own in the catalog; a hang someone made counts too. */
export const isAimed = (e: Exercise): boolean => {
  const c = inCatalog(e);
  return c ? c.rpe == null : rulesFor(tracksFor(e, {}), isClimbing(e)) === 'HANG';
};

/** "RPE 9–10", or null when the exercise says its own effort. */
export function aimText(e: Exercise, theme: Theme): string | null {
  if (!isAimed(e)) return null;
  const { from, to } = AIM[theme];
  return `RPE ${from === to ? from : `${from}–${to}`}`;
}
/** Where the aim is near the limit, a word for fingers that aren't used to it. */
export const aimNote = (e: Exercise, theme: Theme): string | null =>
  isAimed(e) && e.type === 'HANG' && AIM[theme].from >= 9 ? 'New to hanging? Stay at 7–8 and keep the weight.' : null;
