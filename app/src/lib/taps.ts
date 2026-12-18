// Counts taps on chosen buttons and the screens opened (decision 2026-12-18-count-taps): who, which and when, in
// `taps`, which nobody reads through the app. The names must match the list in the migration 20261218160000_taps.sql.
import { supabase } from './data.svelte.ts';

export type TapName = 'support' | 'auto_plan' | 'undo' | 'move_card' | 'download_data' | 'info_block' | 'info_start_date' | `screen:${string}`;

/** Saves the tap in the background; whatever it was for goes on at once. Offline or signed out, it isn't counted. */
export function tap(name: TapName) {
  void Promise.resolve(supabase.from('taps').insert({ name })).catch(() => {});
}

/** The screen's name from its address, never an id: "#/person/1a2b" is "screen:person", "#/" is "screen:week". */
export const screenOf = (route: string): TapName => `screen:${(route.split('/')[1] || 'week').replace(/[^a-z]/g, '').slice(0, 20) || 'week'}`;
