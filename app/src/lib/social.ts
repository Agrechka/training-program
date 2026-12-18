import { howTo } from './library.ts';
import { estimateMinutes, inOrder, type ExType, type Focus, type Theme, type Track, type Values } from 'coach-core';
import { me, supabase } from './data.svelte.ts';
import { readValues } from './values.ts';

export interface Profile { id: string; display_name: string | null; visibility: 'public' | 'private' }

export async function myProfile(): Promise<Profile> {
  const { data, error } = await supabase.from('profiles').select('id, display_name, visibility').eq('id', await me()).single();
  if (error) throw error;
  return data as Profile;
}

export async function updateProfile(p: Partial<Pick<Profile, 'display_name' | 'visibility'>>) {
  const { error } = await supabase.from('profiles').update(p).eq('id', await me());
  if (error) throw error;
}

/** Does someone else have this name? False if we can't tell: saving checks again. */
export async function nameTaken(name: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('name_taken', { name });
  return !error && data === true;
}

// ------------------------------------------------------------------ achievements
export interface Achievement {
  id: string; user_id: string; date: string; discipline: 'boulder' | 'route'; name: string; grade: string;
  style: 'flash' | 'onsight' | 'redpoint' | 'repeat'; note: string | null;
}

export async function addAchievement(a: Omit<Achievement, 'id' | 'user_id'>) {
  const uid = await me();
  const { data: prog } = await supabase.from('programs').select('id').eq('user_id', uid).eq('status', 'active').maybeSingle();
  const { error } = await supabase.from('achievements').insert({ ...a, note: a.note || null, program_id: prog?.id ?? null });
  if (error) throw error;
}

/** Its comments go with it. */
export async function deleteAchievement(id: string) {
  const { error } = await supabase.from('achievements').delete().eq('id', id);
  if (error) throw error;
}

export async function achievementsOf(userId: string): Promise<Achievement[]> {
  const { data, error } = await supabase.from('achievements').select('*').eq('user_id', userId)
    .order('date', { ascending: false }).limit(50);
  if (error) throw error;
  return (data ?? []) as Achievement[];
}

// ------------------------------------------------------------------ feed
export interface FeedItem {
  kind: 'log' | 'achievement'; id: string; user_id: string; display_name: string | null; at: string;
  title: string; type: ExType | null; rpe: number | null; note: string | null;
  actual: Values; target: Values; grade: string | null; style: string | null; discipline: string | null;
  /** Set for logs: the exercise of the week that comments belong to. */
  week_item_id: string | null;
  movement_key: string | null; icon: string | null; grip: string | null; focus: Focus[] | null;
}

/** What my friends did, most recent first. My own training is in My week. */
export async function feed(limit = 60): Promise<FeedItem[]> {
  const { data, error } = await supabase.rpc('activity', { n: limit });
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    ...(r as unknown as FeedItem), actual: readValues(r, 'actual_'), target: readValues(r, 'target_'),
  }));
}

// ------------------------------------------------------------------ comments
export interface Comment {
  id: string; author_id: string; author_name: string; week_item_id: string | null; achievement_id: string | null;
  body: string; created_at: string;
}
export type Target = { week_item_id: string } | { achievement_id: string };

/** By the id of what they're about. */
export async function commentsFor(itemIds: string[], achievementIds: string[]): Promise<Record<string, Comment[]>> {
  const parts: string[] = [];
  if (itemIds.length) parts.push(`week_item_id.in.(${itemIds.join(',')})`);
  if (achievementIds.length) parts.push(`achievement_id.in.(${achievementIds.join(',')})`);
  const by: Record<string, Comment[]> = Object.fromEntries([...itemIds, ...achievementIds].map((id) => [id, []]));
  if (!parts.length) return by;
  const { data, error } = await supabase.from('comments').select('*').or(parts.join(',')).order('created_at');
  if (error) throw error;
  for (const c of (data ?? []) as Comment[]) by[(c.week_item_id ?? c.achievement_id)!]?.push(c);
  return by;
}

export async function addComment(target: Target, body: string): Promise<Comment> {
  const { data, error } = await supabase.from('comments').insert({ ...target, body: body.trim() }).select().single();
  if (error) throw error;
  return data as Comment;
}

export async function deleteComment(id: string) {
  const { error } = await supabase.from('comments').delete().eq('id', id);
  if (error) throw error;
}

// ------------------------------------------------------------------ a friend's current block
export interface FriendWeek {
  program: { id: string; theme: Theme; name: string | null; weeks: number; start_date: string; week_one?: string | null; cycle: { name: string; goal: string } } | null;
  weekNo: number;
  /** Their plan, as on their home page: day (1 = Monday, null: not planned) and place in it. */
  items: { id: string; name: string; movement_key: string; discipline: string | null; grip: string | null; type: ExType; session_no: number; target: Values;
           exercise_id: string; day: number | null; day_order: number | null; minutes: number;
           library: { description: string | null; image_path: string | null; icon: string | null; focus?: Focus[] | null; tracks?: Track[] | null } | null;
           log: { id: string; done: boolean; rpe: number | null; note: string | null; actual: Values } | null }[];
}

export async function friendWeek(userId: string): Promise<FriendWeek> {
  const { data: program } = await supabase.from('programs').select('id, theme, name, weeks, start_date, week_one, cycle:cycles(name, goal)')
    .eq('user_id', userId).eq('status', 'active').maybeSingle();
  if (!program) return { program: null, weekNo: 0, items: [] };
  const { data: items } = await supabase.from('week_items').select('*, exercises!inner(name, sort_order, movement_key, discipline, grip, library:exercise_library(description, image_path, icon, focus, tracks))').eq('program_id', program.id);
  const weekNo = Math.max(0, ...(items ?? []).map((i) => i.week_no as number));
  const cur = (items ?? []).filter((i) => i.week_no === weekNo);
  const { data: logs } = await supabase.from('logs').select('*').in('week_item_id', cur.map((i) => i.id));
  return {
    program: program as unknown as FriendWeek['program'],
    weekNo,
    items: inOrder(cur.sort((a, b) => a.exercises.sort_order - b.exercises.sort_order || a.session_no - b.session_no),
      program.theme as Theme, (i) => ({ ...i.exercises, type: i.type, focus: i.exercises.library?.focus }))
      .map((i) => {
        const l = (logs ?? []).find((x) => x.week_item_id === i.id);
        return {
          id: i.id, name: i.exercises.name, type: i.type, session_no: i.session_no, target: readValues(i, 'target_'),
          exercise_id: i.exercise_id, day: i.day ?? null, day_order: i.day_order ?? null,
          minutes: estimateMinutes({ type: i.type, movement_key: i.exercises.movement_key, grip: i.exercises.grip }, readValues(i, 'target_')).minutes,
          library: i.exercises.library && { ...i.exercises.library, ...howTo({ movement_key: i.exercises.movement_key, type: i.type, grip: i.exercises.grip }, i.exercises.library) }, movement_key: i.exercises.movement_key, discipline: i.exercises.discipline, grip: i.exercises.grip,
          log: l ? { id: l.id, done: l.done, rpe: l.rpe, note: l.note, actual: readValues(l, 'actual_') } : null,
        };
      }),
  };
}
