// Numbers typed into an exercise that isn't logged yet. They aren't "done" until the circle or an RPE (owner,
// 2026-12-21), so they stay on this phone, not in the database: another device doesn't see them.
import type { Values } from 'coach-core';

export interface Draft { actual: Values; note: string; flexibility: number | null; day: string }

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function drafts(store: Store) {
  const key = (id: string) => `draft:${id}`;
  return {
    get(id: string): Draft | null {
      try { return JSON.parse(store.getItem(key(id)) ?? 'null') as Draft | null; } catch { return null; }
    },
    set(id: string, d: Draft) { store.setItem(key(id), JSON.stringify(d)); },
    clear(id: string) { store.removeItem(key(id)); },
  };
}

/** This phone's drafts. */
export const draftsHere = () => drafts(localStorage);
