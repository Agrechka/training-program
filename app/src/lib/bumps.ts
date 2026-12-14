import { me, supabase } from './data.svelte.ts';
import type { Target } from './social.ts';

export interface Bumper { user_id: string; name: string }
/** How many, whether one is mine, and the last two others. Not all the names: there can be hundreds. */
export interface Bumps { n: number; mine: boolean; latest: Bumper[] }
const idOf = (t: Target) => ('week_item_id' in t ? t.week_item_id : t.achievement_id);

// A page shows many: those asked for at the same moment go in one request.
let waiting: { target: Target; done: (b: Bumps) => void; failed: (e: unknown) => void }[] = [];
const MOST = 200; // what the server takes at once

async function flush() {
  const all = waiting;
  waiting = [];
  for (let i = 0; i < all.length; i += MOST) {
    const some = all.slice(i, i + MOST);
    try {
      const { data, error } = await supabase.rpc('fist_bumps_on', {
        items: some.flatMap(({ target: t }) => ('week_item_id' in t ? [t.week_item_id] : [])),
        sends: some.flatMap(({ target: t }) => ('achievement_id' in t ? [t.achievement_id] : [])),
      });
      if (error) throw error;
      const list = (data ?? []) as (Bumps & { target: string })[];
      for (const w of some) w.done(list.find((b) => b.target === idOf(w.target)) ?? { n: 0, mine: false, latest: [] });
    } catch (e) {
      for (const w of some) w.failed(e);
    }
  }
}

export const bumpsOn = (target: Target) => new Promise<Bumps>((done, failed) => {
  if (!waiting.length) setTimeout(() => void flush());
  waiting.push({ target, done, failed });
});

export const PAGE = 50;
/** Who gave one, the latest first. */
export async function bumpers(target: Target, skip = 0): Promise<Bumper[]> {
  const { data, error } = await supabase.rpc('fist_bumps_by', {
    item: 'week_item_id' in target ? target.week_item_id : null, send: 'achievement_id' in target ? target.achievement_id : null, skip, n: PAGE });
  if (error) throw error;
  return (data ?? []) as Bumper[];
}

export async function giveBump(target: Target, give: boolean) {
  const { week_item_id = null, achievement_id = null }: { week_item_id?: string | null; achievement_id?: string | null } = target;
  const { error } = give
    ? await supabase.from('fist_bumps').insert({ week_item_id, achievement_id })
    : await supabase.from('fist_bumps').delete().eq('user_id', await me()).eq(week_item_id ? 'week_item_id' : 'achievement_id', idOf(target));
  if (error && error.code !== '23505') throw error; // 23505: already given, on another device
}
