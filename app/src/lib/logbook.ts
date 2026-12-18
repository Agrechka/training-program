import { inOrder, type Climbing, type ExType, type Focus, type Theme, type Track, type Values } from 'coach-core';
import { me, supabase } from './data.svelte.ts';
import type { Achievement } from './social.ts';
import { readValues } from './values.ts';

interface Shown { name: string; movement_key: string; discipline: string | null; grip: string | null; library: { description: string | null; image_path: string | null; icon: string | null; focus?: Focus[] | null; tracks?: Track[] | null } | null }

/** One planned session and what I logged for it. */
export interface Entry {
  item_id: string; exercise_id: string; week_no: number; session_no: number; type: ExType; target: Values; exercise: Shown;
  /** Planned day, 1 = Monday. */
  day: number | null;
  /** In the Excel file: in a week that hasn't started. */
  upcoming?: boolean;
  log: { done: boolean; rpe: number | null; note: string | null; flexibility: number | null; actual: Values; logged_at: string } | null;
  /** weeks: training weeks, the deload week comes after them. */
  block: { id: string; theme: Theme; name?: string | null; weeks: number; program: string };
}

const EX = 'name, movement_key, discipline, grip, sort_order, library:exercise_library(description, image_path, icon, focus, tracks)';
type Row = Record<string, unknown>;
const toEntry = (item: Row, exercise: unknown, log: Row | null, block: Entry['block']): Entry => ({
  item_id: item.id as string, exercise_id: item.exercise_id as string, week_no: item.week_no as number, session_no: item.session_no as number,
  type: item.type as ExType, target: readValues(item, 'target_'), exercise: exercise as Shown, block, day: (item.day as number) ?? null,
  log: log && {
    done: log.done as boolean, rpe: log.rpe as number | null, note: log.note as string | null,
    flexibility: log.flexibility as number | null, actual: readValues(log, 'actual_'), logged_at: log.logged_at as string,
  },
});

/** Everything I did in a month (0 = January): finished sessions, oldest first, and achievements. */
export async function month(year: number, m: number): Promise<{ entries: Entry[]; achievements: Achievement[] }> {
  const uid = await me();
  const iso = (d: Date) => d.toISOString();
  const ymd = (y: number, mm: number) => { const d = new Date(Date.UTC(y, mm, 1)); return d.toISOString().slice(0, 10); };
  const [logs, sends] = await Promise.all([
    supabase.from('logs').select(`*, exercises(${EX}), week_items!inner(*, programs!inner(id, theme, name, weeks, cycle:cycles(name)))`)
      .eq('user_id', uid).eq('done', true)
      .gte('logged_at', iso(new Date(year, m, 1))).lt('logged_at', iso(new Date(year, m + 1, 1))).order('logged_at'),
    supabase.from('achievements').select('*').eq('user_id', uid).gte('date', ymd(year, m)).lt('date', ymd(year, m + 1)).order('created_at'),
  ]);
  if (logs.error || sends.error) throw logs.error ?? sends.error;
  return {
    entries: (logs.data as Row[]).map((l) => {
      const item = l.week_items as Row;
      const p = item.programs as { id: string; theme: Theme; name: string | null; weeks: number; cycle: { name: string } };
      return toEntry(item, l.exercises, l, { id: p.id, theme: p.theme, name: p.name, weeks: p.weeks, program: p.cycle.name });
    }),
    achievements: (sends.data ?? []) as Achievement[],
  };
}

export interface PastProgram {
  id: string; name: string; goal: string; climbing: Climbing; status: string; created_at: string;
  blocks: { id: string; theme: Theme; name: string | null; weeks: number; start_date: string; week_one?: string | null; status: string }[];
}
/** My training programs with their blocks, newest first. */
export async function programs(): Promise<PastProgram[]> {
  const { data, error } = await supabase.from('cycles')
    .select('id, name, goal, climbing, status, created_at, blocks:programs(id, theme, name, weeks, start_date, week_one, status, created_at)')
    .eq('user_id', await me()).order('created_at', { ascending: false }).order('created_at', { referencedTable: 'programs' });
  if (error) throw error;
  return (data ?? []) as PastProgram[];
}

export interface PastBlock {
  id: string; theme: Theme; name: string | null; status: string; program: { name: string; goal: string };
  /** The deload week comes after the training weeks. */
  trainingWeeks: number; weeks: Entry[][]; achievements: Achievement[];
}
/** One of my blocks, with every week. */
export async function block(id: string): Promise<PastBlock | null> {
  const uid = await me();
  const [p, items, sends] = await Promise.all([
    supabase.from('programs').select('id, theme, name, status, weeks, cycle:cycles(name, goal)').eq('user_id', uid).eq('id', id).maybeSingle(),
    supabase.from('week_items').select(`*, exercises(${EX}), logs(*)`).eq('program_id', id).order('week_no').order('session_no'),
    supabase.from('achievements').select('*').eq('user_id', uid).eq('program_id', id).order('date'),
  ]);
  if (p.error || items.error || sends.error) throw p.error ?? items.error ?? sends.error;
  if (!p.data) return null;
  const b = p.data as unknown as { id: string; theme: Theme; name: string | null; status: string; weeks: number; cycle: PastBlock['program'] };
  const weeks: Entry[][] = [];
  const order = (r: Row) => (r.exercises as { sort_order: number }).sort_order;
  for (const i of (items.data as Row[]).sort((x, y) => order(x) - order(y))) {
    const log = (Array.isArray(i.logs) ? i.logs[0] : i.logs) as Row | null | undefined;
    (weeks[(i.week_no as number) - 1] ??= []).push(toEntry(i, i.exercises, log ?? null, { id: b.id, theme: b.theme, name: b.name, weeks: b.weeks, program: b.cycle.name }));
  }
  const sorted = weeks.map((w) => inOrder(w, b.theme, (e) => ({ ...e.exercise, type: e.type, focus: e.exercise.library?.focus })));
  return { id: b.id, theme: b.theme, name: b.name, status: b.status, program: b.cycle, trainingWeeks: b.weeks, weeks: sorted, achievements: (sends.data ?? []) as Achievement[] };
}
