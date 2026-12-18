import { me, supabase } from './data.svelte.ts';

/** How someone relates to me. asked: I asked them; asks_me: they asked me. */
export type Relation = 'me' | 'friend' | 'asked' | 'asks_me' | 'blocked' | 'none';
export interface Person { id: string; name: string; relation: Relation }

/** Friend requests waiting for my answer, shown on the Friends icon. */
export const requests = $state({ count: 0 });

export async function refreshRequests() {
  const { count, error } = await supabase.from('friendships').select('*', { count: 'exact', head: true })
    .eq('addressee_id', await me()).eq('accepted', false);
  if (!error) requests.count = count ?? 0;
}

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const searchPeople = (q: string) => call<Person[]>('search_people', { q });
/** Find climbers: empty, public ones A–Z; letters, names starting with them; a whole email address. `PAGE` at a time. */
export const PAGE = 20;
export const findPeople = (q: string, skip: number) => call<(Person & { public: boolean })[]>('find_people', { q, skip, n: PAGE });
/** Friends, requests both ways, and the people I blocked. */
export async function myPeople(): Promise<Person[]> {
  const list = await call<Person[]>('my_people');
  requests.count = list.filter((p) => p.relation === 'asks_me').length;
  return list;
}
/** Who made the app: they ask every new person. Null once answered. */
export const founderRequest = async () => (await call<Person[]>('suggested_friend'))[0] ?? null;
/** Null when they don't exist, or blocked me. */
export const person = async (uid: string) => (await call<(Person & { visible: boolean })[]>('person', { uid }))[0] ?? null;

const ACTIONS = { ask: 'ask_friend', accept: 'accept_friend', remove: 'remove_friend', block: 'block_person', unblock: 'unblock_person' } as const;
export type Action = keyof typeof ACTIONS;
/** Returns the new relation. */
export const act = (a: Action, other: string) => call<Relation>(ACTIONS[a], { other });
