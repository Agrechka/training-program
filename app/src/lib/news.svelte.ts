import type { ExType, Focus, Theme } from 'coach-core';
import { supabase } from './data.svelte.ts';

/** Something of mine that got fist bumps or comments: an exercise of a week, or an achievement. */
export interface Stoke {
  week_item_id: string | null; achievement_id: string | null;
  /** Of the latest one. */
  at: string;
  /** How many I haven't seen. */
  new: number;
  title: string; type: ExType | null; movement_key: string | null; grip: string | null; discipline: string | null;
  icon: string | null; focus: Focus[] | null;
  program_id: string | null; theme: Theme | null; weeks: number | null; week_no: number | null;
}
export const targetOf = (s: Stoke) => (s.week_item_id ?? s.achievement_id)!;

/** New fist bumps and comments on my training, shown on the Friends icon like friend requests. */
export const news = $state({ stokes: 0 });

let run = 0;
export async function refreshNews() {
  const n = ++run;
  const { data, error } = await supabase.rpc('new_stokes');
  if (error) throw error;
  if (n === run) news.stokes = data ?? 0; // not after they were opened
}

export const PAGE = 20;
/** Those with new ones first. */
export async function stokes(skip = 0): Promise<Stoke[]> {
  const { data, error } = await supabase.rpc('stokes', { skip, n: PAGE });
  if (error) throw error;
  return (data ?? []) as Stoke[];
}

/** Everything up to this one is seen. */
export async function markSeen(upto: string) {
  const { error } = await supabase.rpc('mark_stokes_seen', { upto });
  if (error) throw error;
  run++;
  news.stokes = 0;
}
