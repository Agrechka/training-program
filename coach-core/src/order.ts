// What group an exercise belongs to, from its body-part tags. The group decides its colour in the app
// and its place in a block's lists.

import { CATALOG, type Focus } from './catalog.ts';
import type { ExType, Theme } from './types.ts';

/** In order of importance: with tags from several groups, the first one counts. */
export const GROUPS = ['climbing', 'fingers', 'body', 'mobility', 'cardio'] as const;
export type Group = (typeof GROUPS)[number];
export const GROUP_LABEL: Record<Group, string> = {
  climbing: 'Climbing', fingers: 'Fingers and pull', body: 'Core, push and legs', mobility: 'Mobility', cardio: 'Cardio',
};
/** Body parts, in the same order. The other tags are phases, which say nothing about the group. */
export const BODY_TAGS = ['fingers', 'pull', 'core', 'push', 'legs', 'mobility', 'cardio'] as const satisfies readonly Focus[];
const GROUP_OF: Record<(typeof BODY_TAGS)[number], Group> = {
  fingers: 'fingers', pull: 'fingers', core: 'body', push: 'body', legs: 'body', mobility: 'mobility', cardio: 'cardio',
};

export interface Sortable { movement_key?: string | null; type?: ExType | null; discipline?: string | null; grip?: string | null; focus?: readonly Focus[] | null }

/** Exercises from before tags existed. */
const BY_KEY: Record<string, Focus[]> = { 'weighted-pullup': ['pull', 'strength'], running: ['cardio'], stretching: ['mobility'] };
export const inCatalog = (e: Sortable) =>
  CATALOG.find((c) => c.movement_key === e.movement_key && c.type === e.type && c.grip === (e.grip ?? null));
const tagsOf = (e: Sortable): readonly Focus[] => inCatalog(e)?.focus ?? (e.focus?.length ? e.focus : BY_KEY[e.movement_key ?? ''] ?? []);

/** Climbing is a tag (bouldering or rope). Where it isn't known, the type says it. */
export const isClimbing = (e: Pick<Sortable, 'type' | 'discipline'>) => (e.discipline === undefined ? e.type === 'SESSION' : e.discipline !== null);

/** Null when nothing says what it trains. Hangs need no body part: their type says it. */
export function groupOf(e: Sortable): Group | null {
  if (isClimbing(e)) return 'climbing';
  const tags = tagsOf(e);
  const first = BODY_TAGS.find((t) => tags.includes(t));
  return first ? GROUP_OF[first] : inCatalog(e)?.group ?? (e.type === 'HANG' ? 'fingers' : null);
}

/** The tag that makes finger and pulling work key to a block. In General fitness and Performance, climbing is the key. */
const KEY_TAG: Partial<Record<Theme, Focus>> = { strength: 'strength', power: 'power', power_endurance: 'power_endurance' };

export function orderOf(e: Sortable, theme?: Theme): number {
  const tags = tagsOf(e);
  switch (groupOf(e)) {
    case 'climbing': return 0;
    case 'fingers': { const key = theme && KEY_TAG[theme]; return key && tags.includes(key) ? 1 : 2; }
    case 'body': return tags.includes('core') ? 3 : tags.includes('legs') && !tags.includes('push') ? 5 : 4;
    case null: return 6;
    case 'mobility': return 7;
    case 'cardio': return 8;
  }
}

/** Sorted, keeping the given order within each kind. */
export const inOrder = <T>(list: readonly T[], theme: Theme | undefined, of: (x: T) => Sortable): T[] =>
  [...list].sort((a, b) => orderOf(of(a), theme) - orderOf(of(b), theme));
