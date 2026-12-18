import { createClient } from '@supabase/supabase-js';
import { inOrder, isClimbing, PHASE_ORDER, isAimed, rulesFor, suggest, tracksFor, weekStats, type Climbing, type ExType, type Focus, type HistoryLog, type Suggestion, type Theme, type Track, type Values } from 'coach-core';
import { dayOf, sameWeekdayNear } from './dates.ts';
import { stateOf, weekStart } from './pace.ts';
import { Outbox, idbStore, type PendingLog } from './outbox.ts';
import { asTracked, performed, readValues, writeValues } from './values.ts';

const url = import.meta.env.VITE_SUPABASE_URL as string;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
export const supabase = createClient(url, key, { auth: { persistSession: true, detectSessionInUrl: false } });

// ------------------------------------------------------------------ types
/** A training program: one goal, reached through blocks (table `programs`) that go forward through the phases. */
export interface CycleFields { name: string; goal: string; climbing: Climbing }
export interface Cycle extends CycleFields {
  id: string;
  /** In order. */
  /** Oldest first. */
  blocks: { id: string; theme: Theme; name: string | null; status: string; created_at: string }[];
}
/** A block. */
export interface Program {
  id: string; theme: Theme; name?: string | null; weeks: number; start_date: string; status: string; cycle: CycleFields & { id: string };
  /** Day 1 of week 1 of the rhythm, when it isn't start_date (blocks running when weeks became 7 days). */
  week_one?: string | null;
}
export interface Exercise {
  id: string; name: string; movement_key: string; type: ExType; discipline: string | null;
  grip: string | null; coach_enabled: boolean; sessions_per_week: number; sort_order: number;
  library_id?: string | null; library?: { description: string | null; image_path: string | null; icon: string | null; focus?: Focus[] | null; tracks?: Track[] | null } | null;
}
export interface Item {
  id: string; exercise_id: string; week_no: number; session_no: number; type: ExType;
  target: Values; reason: string | null;
  /** Planned day, 1 = Monday. */
  day?: number | null;
  /** Place in that day, 0 first. Null: the usual order. */
  day_order?: number | null;
}
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export interface Log {
  week_item_id: string; done: boolean; rpe: number | null; actual: Values;
  note: string | null; flexibility: number | null; logged_at: string; pending?: boolean;
}
/** One time I did an exercise, in any block. */
export interface Past { logged_at: string; rpe: number | null; type: ExType; values: Values }
export interface Week {
  program: Program;
  exercises: Exercise[];
  weekNo: number;
  items: Item[];
  logs: Record<string, Log>;
  /** This week's day 1 (YYYY-MM-DD): 7 days after the last one's (decision 2026-12-18-weeks-of-seven-days). Missing in an older offline copy. */
  started?: string;
  /** The last time I did each exercise before this week, by exercise. Missing in an older offline copy. */
  last?: Record<string, Past>;
  /** Why I skipped it last week, by exercise. */
  lastNotes: Record<string, string>;
  fromCache?: boolean;
}

const CACHE_KEY = 'week-cache-v2';

/** The signed-in user's id. Friends' rows are visible too (public profiles), so own-data queries filter on it. */
export async function me(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('not signed in');
  return id;
}

// ------------------------------------------------------------------ outbox
export const syncState = $state({ pending: 0, offline: false });

export const outbox = new Outbox(
  idbStore(),
  async (p: PendingLog) => {
    if (p.clear) {
      const { error } = await supabase.from('logs').delete().eq('week_item_id', p.week_item_id);
      if (error) throw error;
      return;
    }
    const { error } = await supabase.from('logs').upsert(
      {
        week_item_id: p.week_item_id,
        done: p.done,
        rpe: p.rpe,
        note: p.note,
        flexibility: p.flexibility,
        ...p.actual,
        logged_at: p.logged_at ?? new Date(p.queued_at).toISOString(),
      },
      { onConflict: 'week_item_id' },
    );
    // Its block was deleted, maybe on another device: nothing left to save it to.
    if (error && !error.message.includes('week item not found')) throw error;
  },
  (n) => { syncState.pending = n; },
);

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { syncState.offline = false; void outbox.flush(); });
  window.addEventListener('offline', () => { syncState.offline = true; });
  setInterval(() => void outbox.flush(), 30_000);
}

// ------------------------------------------------------------------ reads
function toItem(r: Record<string, unknown>): Item {
  return {
    id: r.id as string, exercise_id: r.exercise_id as string, week_no: r.week_no as number,
    session_no: r.session_no as number, type: r.type as ExType, target: readValues(r, 'target_'),
    reason: (r.reason as string) ?? null, day: (r.day as number) ?? null, day_order: (r.day_order as number) ?? null,
  };
}
function toLog(r: Record<string, unknown>): Log {
  return {
    week_item_id: r.week_item_id as string, done: r.done as boolean, rpe: (r.rpe as number) ?? null,
    actual: readValues(r, 'actual_'), note: (r.note as string) ?? null,
    flexibility: (r.flexibility as number) ?? null, logged_at: r.logged_at as string,
  };
}

/** Loads the active program's current week. Falls back to the cached copy when offline. */
export async function loadWeek(): Promise<Week | null> {
  try {
    const uid = await me();
    const { data: program, error } = await supabase.from('programs').select('*, cycle:cycles(id, name, goal, climbing)').eq('user_id', uid).eq('status', 'active').maybeSingle();
    if (error) throw error;
    if (!program) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    const [{ data: exercises, error: e1 }, { data: allItems, error: e2 }] = await Promise.all([
      supabase.from('exercises').select('*, library:exercise_library(description, image_path, icon, focus, tracks)').eq('program_id', program.id).order('sort_order'),
      supabase.from('week_items').select('*').eq('program_id', program.id),
    ]);
    if (e1 || e2) throw e1 ?? e2;
    // The last week, also before its day 1 (finished early): it can be planned, not ticked (owner, 2026-12-18).
    const weekOne = (program.week_one ?? program.start_date) as string;
    const weekNo = Math.max(...(allItems ?? []).map((i) => i.week_no as number));
    const items = (allItems ?? []).filter((i) => i.week_no === weekNo).map(toItem);
    const lastIds = (allItems ?? []).filter((i) => i.week_no === weekNo - 1).map((i) => i.id as string);
    const { data: logs, error: e3 } = await supabase
      .from('logs').select('*').in('week_item_id', [...items.map((i) => i.id), ...lastIds]);
    if (e3) throw e3;
    const logMap: Record<string, Log> = {};
    const lastNotes: Record<string, string> = {};
    for (const l of logs ?? []) {
      if (lastIds.includes(l.week_item_id)) {
        if (l.note && !l.done) lastNotes[l.exercise_id] = l.note;
      } else logMap[l.week_item_id] = toLog(l);
    }
    // An exercise removed from this week keeps its past weeks, but is no longer part of the block.
    const current = inOrder(((exercises ?? []) as Exercise[]).filter((e) => items.some((i) => i.exercise_id === e.id)), program.theme as Theme, (e) => ({ ...e, focus: e.library?.focus }));
    // Extra: the week works without it.
    const last = await lastTimes(current, items.map((i) => i.id)).catch(() => ({}));
    const started = weekStart(weekOne, weekNo);
    const week: Week = { program, exercises: current, weekNo, started, items, logs: logMap, last, lastNotes };
    localStorage.setItem(CACHE_KEY, JSON.stringify(week));
    syncState.offline = false;
    return await overlayPending(week);
  } catch (err) {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) throw err;
    syncState.offline = true;
    return overlayPending({ ...(JSON.parse(cached) as Week), fromCache: true });
  }
}

type Identity = { movement_key: string; type: ExType; grip?: string | null };
/** The last time I did each of these with an RPE, in any block, by id. Leaves out the given sessions. */
export async function lastTimes(list: (Identity & { id: string })[], except: string[] = []): Promise<Record<string, Past>> {
  if (!list.length) return {};
  let q = supabase.from('exercises').select('movement_key, type, grip, programs!inner(user_id), logs!inner(*, week_items(*))')
    .eq('programs.user_id', await me()).in('movement_key', [...new Set(list.map((e) => e.movement_key))]).eq('logs.done', true).filter('logs.rpe', 'not.is', null);
  if (except.length) q = q.not('logs.week_item_id', 'in', `(${except.join(',')})`);
  const { data, error } = await q.order('logged_at', { referencedTable: 'logs', ascending: false }).limit(1, { referencedTable: 'logs' });
  if (error) throw error;
  const rows = (data ?? []) as unknown as (Identity & { logs: Record<string, unknown>[] })[];
  return Object.fromEntries(list.flatMap((e) => {
    const l = rows.filter((r) => r.movement_key === e.movement_key && r.type === e.type && r.grip === (e.grip ?? null))
      .flatMap((r) => r.logs).sort((a, b) => Date.parse(b.logged_at as string) - Date.parse(a.logged_at as string))[0];
    return l ? [[e.id, {
      logged_at: l.logged_at as string, rpe: l.rpe as number | null, type: e.type,
      values: performed(readValues(l.week_items as Record<string, unknown>, 'target_'), readValues(l, 'actual_')),
    }]] : [];
  }));
}

/** The last time I did this session's exercise before it, with an RPE: earlier this week, or before. */
export function lastTime(week: Week, item: Item): Past | null {
  const own = week.logs[item.id];
  const before = own?.done ? Date.parse(own.logged_at) : Infinity;
  const thisWeek = week.items.flatMap((i): Past[] => {
    const l = week.logs[i.id];
    return i.exercise_id === item.exercise_id && i.id !== item.id && l?.done && l.rpe != null && Date.parse(l.logged_at) < before
      ? [{ logged_at: l.logged_at, rpe: l.rpe, type: i.type, values: performed(i.target, l.actual) }] : [];
  });
  return [...thisWeek, ...[week.last?.[item.exercise_id] ?? []].flat()].sort((a, b) => Date.parse(b.logged_at) - Date.parse(a.logged_at))[0] ?? null;
}

/** Shows queued (unsynced) logs on top of server data. */
async function overlayPending(week: Week): Promise<Week> {
  const pending = await outbox.pending();
  syncState.pending = pending.length;
  for (const p of pending) {
    if (!week.items.some((i) => i.id === p.week_item_id)) continue;
    if (p.clear) delete week.logs[p.week_item_id];
    else week.logs[p.week_item_id] = {
      week_item_id: p.week_item_id, done: p.done, rpe: p.rpe, note: p.note, flexibility: p.flexibility,
      actual: readValues(p.actual, 'actual_'), logged_at: p.logged_at ?? new Date(p.queued_at).toISOString(), pending: true,
    };
  }
  return week;
}

// ------------------------------------------------------------------ writes
export async function saveLog(week: Week, log: Log) {
  week.logs[log.week_item_id] = { ...log, pending: true };
  localStorage.setItem(CACHE_KEY, JSON.stringify(week));
  await outbox.enqueue({
    week_item_id: log.week_item_id, done: log.done, rpe: log.rpe, note: log.note,
    flexibility: log.flexibility, logged_at: log.logged_at, actual: writeValues(log.actual, 'actual_'),
  });
}

export async function clearLog(week: Week, weekItemId: string) {
  delete week.logs[weekItemId];
  localStorage.setItem(CACHE_KEY, JSON.stringify(week));
  await outbox.enqueue({ week_item_id: weekItemId, done: false, rpe: null, note: null, flexibility: null, actual: {}, clear: true });
}

let planning: Promise<unknown> = Promise.resolve();
/** Plans sessions: their day (null: none) and place in it. Saved in order, so the last move wins. */
export function savePlan(week: Week, changes: { id: string; day: number | null; day_order: number | null }[]): Promise<void> {
  const save = planning.then(async () => {
    const results = await Promise.all(changes.map((c) => supabase.from('week_items').update({ day: c.day, day_order: c.day_order }).eq('id', c.id)));
    const failed = results.find((r) => r.error);
    if (failed) throw failed.error;
    localStorage.setItem(CACHE_KEY, JSON.stringify(week));
  });
  planning = save.catch(() => {});
  return save;
}


/** An exercise of the week with what it tracks. */
const tracked = (ex: Exercise) => ({ ...ex, tracks: ex.library?.tracks });
/** This week's target of an exercise, with the numbers it tracks now. */
export const targetOf = (week: Week, ex: Exercise): Values =>
  asTracked(tracked(ex), (week.items.find((i) => i.exercise_id === ex.id && i.session_no === 1) ?? week.items.find((i) => i.exercise_id === ex.id))?.target ?? {});
export const tracksOfItem = (ex: Exercise, v: Values): Track[] => tracksFor(tracked(ex), v);

export async function updateTarget(itemIds: string[], target: Values) {
  // Changed by hand: the reason for the old target no longer holds.
  const { error } = await supabase.from('week_items').update({ ...writeValues(target, 'target_'), reason: null }).in('id', itemIds);
  if (error) throw error;
}

// ------------------------------------------------------------------ review
export interface ProposalRow {
  exercise_id: string;
  name: string;
  type: ExType;
  current: Values;
  target: Values;
  reason: string;
  baseline: Suggestion;
}

/** History of a movement (same type and grip) across blocks, newest first, for suggest(). */
async function history(week: Week, ex: Exercise): Promise<HistoryLog[]> {
  let q = supabase
    .from('logs')
    .select('*, week_items!inner(program_id, week_no, target_sets, target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s, target_off_s, target_reps_per_set, target_by_set), exercises!inner(movement_key, type, grip)')
    .eq('user_id', await me())
    .eq('exercises.movement_key', ex.movement_key)
    .eq('exercises.type', ex.type)
    .order('logged_at', { ascending: false })
    .limit(30);
  q = ex.grip ? q.eq('exercises.grip', ex.grip) : q.is('exercises.grip', null);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((r) => {
    const wi = r.week_items as Record<string, unknown>;
    return {
      done: r.done, rpe: r.rpe, actual: readValues(r, 'actual_'), target: readValues(wi, 'target_'),
      thisWeek: wi.program_id === week.program.id && wi.week_no === week.weekNo,
    };
  });
}

export async function weeksOffJustEnded(): Promise<number> {
  const { data } = await supabase.from('pauses').select('start_date, end_date')
    .eq('user_id', await me()).not('end_date', 'is', null).order('end_date', { ascending: false }).limit(1);
  const p = data?.[0];
  if (!p) return 0;
  const days = (Date.parse(p.end_date) - Date.parse(p.start_date)) / 86_400_000;
  const sinceEnd = (Date.now() - Date.parse(p.end_date)) / 86_400_000;
  return sinceEnd <= 7 ? Math.floor(days / 7) : 0;
}

/** Opens (or reopens) this week's review: stats + rules proposal, saved as a draft. */
export async function openReview(week: Week) {
  const { data: existing } = await supabase.from('week_reviews').select('*')
    .eq('program_id', week.program.id).eq('week_no', week.weekNo).maybeSingle();

  const weeksOff = await weeksOffJustEnded();
  const rows: ProposalRow[] = [];
  for (const ex of week.exercises) {
    const current = targetOf(week, ex), tracks = tracksOfItem(ex, current);
    const baseline = suggest({
      aimed: isAimed(tracked(ex)), theme: week.program.theme, type: rulesFor(tracks, isClimbing(ex)), tracks, coachEnabled: ex.coach_enabled, lastTarget: current,
      history: await history(week, ex), weeksOff,
    });
    rows.push({ exercise_id: ex.id, name: ex.name, type: ex.type, current, target: baseline.target, reason: baseline.reason, baseline });
  }

  const stats = weekStats(
    week.items.map((i) => ({ exercise_id: i.exercise_id, name: week.exercises.find((e) => e.id === i.exercise_id)?.name ?? '' })),
    Object.values(week.logs).map((l) => ({
      exercise_id: week.items.find((i) => i.id === l.week_item_id)!.exercise_id, done: l.done, rpe: l.rpe, note: l.note,
    })),
  );

  let review = existing;
  if (!review) {
    const { data, error } = await supabase.from('week_reviews')
      .insert({ program_id: week.program.id, week_no: week.weekNo, stats, proposal: rows })
      .select().single();
    if (error) throw error;
    review = data;
  } else if (review.status === 'draft') {
    // Keep the athlete's edits (OV-10); refresh the rules proposal and stats.
    await supabase.from('week_reviews').update({ stats, proposal: rows }).eq('id', review.id);
  }
  const edited = (review.edited ?? null) as ProposalRow[] | null;
  // Exercises may have been added or removed, or track other numbers, since the draft was edited.
  const draft = (r: ProposalRow) => {
    const e = edited?.find((x) => x.exercise_id === r.exercise_id), ex = week.exercises.find((x) => x.id === r.exercise_id)!;
    return e ? { ...e, target: asTracked(tracked(ex), e.target) } : r;
  };
  return { review, stats, rows: rows.map(draft), isLast: week.weekNo >= week.program.weeks };
}

export async function saveDraftEdits(reviewId: string, rows: ProposalRow[]) {
  await supabase.from('week_reviews').update({ edited: rows }).eq('id', reviewId);
}

export async function startNextWeek(reviewId: string, rows: ProposalRow[]) {
  const { data, error } = await supabase.rpc('start_next_week', {
    review_id: reviewId,
    rows: rows.map((r) => ({ exercise_id: r.exercise_id, target: r.target, reason: r.reason })),
  });
  if (error) throw error;
  return data as number;
}

export async function finishBlock(programId: string) {
  const { error } = await supabase.rpc('finish_block', { program: programId });
  if (error) throw error;
  localStorage.removeItem(CACHE_KEY);
}

/** Inactive (a week not finished by day 14): the same block again from week 1, on its weekday nearest today, with this week's
    exercises and targets. The old block ends; its logs stay (decision 2026-12-18-weeks-of-seven-days). */
export async function restartBlock(week: Week) {
  const p = week.program;
  // It keeps its weekday: the nearest one, at most 3 days away (owner, decision 2026-12-18-start-on-a-monday).
  const weekOne = (p.week_one ?? p.start_date) as string;
  const exercises: NewExercise[] = week.exercises.map((e) => ({
    name: e.name, movement_key: e.movement_key, type: e.type, discipline: e.discipline, grip: e.grip,
    coach_enabled: e.coach_enabled, sessions_per_week: e.sessions_per_week, target: targetOf(week, e),
  }));
  await finishBlock(p.id);
  await createProgram({ theme: p.theme, ...(p.theme === 'custom' && p.name ? { name: p.name } : {}), weeks: p.weeks, start_date: sameWeekdayNear(weekOne, dayOf(new Date())), exercises });
}

/** Deletes the block with its weeks, logs and comments. My exercises stay. */
export async function deleteBlock(programId: string) {
  const { error } = await supabase.from('programs').delete().eq('id', programId);
  if (error) throw error;
}

/** Forgets the offline copy of a block that ended or was deleted, and the logs queued for it. */
export function deletedCache() {
  localStorage.removeItem(CACHE_KEY);
  void outbox.flush();
}

// ------------------------------------------------------------------ training program
export async function currentCycle(): Promise<Cycle | null> {
  const { data, error } = await supabase.from('cycles').select('id, name, goal, climbing, blocks:programs(id, theme, name, status, created_at)')
    .eq('user_id', await me()).eq('status', 'active').maybeSingle();
  if (error) throw error;
  const c = data as Cycle | null;
  c?.blocks.sort((a, b) => a.created_at.localeCompare(b.created_at));
  return c;
}

export async function saveCycle(id: string | null, c: CycleFields) {
  const { error } = id
    ? await supabase.from('cycles').update(c).eq('id', id)
    : await supabase.from('cycles').insert(c);
  if (error) throw error;
}

export async function finishCycle(c: Cycle) {
  const running = c.blocks.find((b) => b.status === 'active');
  if (running) await finishBlock(running.id);
  const { error } = await supabase.from('cycles').update({ status: 'completed' }).eq('id', c.id);
  if (error) throw error;
}

export async function deleteCycle(id: string) {
  const { error } = await supabase.from('cycles').delete().eq('id', id);
  if (error) throw error;
}

// ------------------------------------------------------------------ editor
export interface NewExercise {
  /** Set when it is already in the running block. */
  id?: string;
  name: string; movement_key: string; type: ExType; discipline?: string | null; grip?: string | null;
  coach_enabled: boolean; sessions_per_week: number; target: Values;
  /** In a running week: the exercise it was swapped for. Its sessions keep their days. */
  replaces?: string;
}
/** Adds a block to the active training program. */
export async function createProgram(p: { theme: Theme; name?: string; weeks: number; start_date: string; exercises: NewExercise[] }) {
  const { data, error } = await supabase.rpc('create_program', { p });
  if (error) throw error;
  return data as string;
}

/** A custom block's own name; empty: "Custom". */
export async function renameBlock(id: string, name: string) {
  const { error } = await supabase.from('programs').update({ name: name.trim() || null }).eq('id', id);
  if (error) throw error;
}

/**
 * Applies an edited exercise list to the running week; later weeks copy from it. Past weeks never change.
 * Safe to retry: exercises created by an earlier attempt carry their id.
 */
export async function saveWeekExercises(week: Week, list: NewExercise[]) {
  await outbox.flush();
  if (syncState.pending > 0) throw new Error('Some logs haven’t synced yet. Try again when you’re online.');
  const check = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r; };
  const items = (e: NewExercise, from: number, to: number) =>
    Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => ({
      exercise_id: e.id, program_id: week.program.id, type: e.type, week_no: week.weekNo, session_no: from + i,
      ...writeValues(e.target, 'target_'), reason: 'added by you',
      ...(({ day = null, day_order = null }: Partial<Item>) => ({ day, day_order }))(week.items.find((x) => x.exercise_id === (e.replaces ?? e.id) && x.session_no === from + i) ?? {}),
    }));

  // Removed or swapped away, then back again: the same exercise, not a second one.
  for (const e of list) if (!e.id)
    e.id = week.exercises.find((x) => x.movement_key === e.movement_key && x.type === e.type && x.grip === (e.grip ?? null) && !list.some((o) => o.id === x.id))?.id;
  let order = Math.max(-1, ...week.exercises.map((e) => e.sort_order));
  for (const e of list) {
    const old = week.exercises.find((x) => x.id === e.id);
    if (!old) {
      if (!e.id) {
        const { data } = check(await supabase.from('exercises').insert({
          program_id: week.program.id, name: e.name.trim(), movement_key: e.movement_key, type: e.type,
          discipline: e.discipline ?? null, grip: e.grip ?? null, coach_enabled: e.coach_enabled,
          sessions_per_week: e.sessions_per_week, sort_order: ++order, ...writeValues(e.target, 'base_'),
        }).select('id').single());
        e.id = data!.id as string;
      }
      check(await supabase.from('week_items').upsert(items(e, 1, e.sessions_per_week), { onConflict: 'exercise_id,week_no,session_no' }));
      continue;
    }
    const mine = week.items.filter((i) => i.exercise_id === e.id);
    if (JSON.stringify(targetOf(week, old)) !== JSON.stringify(e.target)) await updateTarget(mine.map((i) => i.id), e.target);
    const n = e.sessions_per_week;
    if (n > old.sessions_per_week)
      check(await supabase.from('week_items').upsert(items(e, old.sessions_per_week + 1, n), { onConflict: 'exercise_id,week_no,session_no' }));
    if (n < old.sessions_per_week)
      check(await supabase.from('week_items').delete().eq('exercise_id', e.id!).eq('week_no', week.weekNo).gt('session_no', n));
    if (n !== old.sessions_per_week || e.coach_enabled !== old.coach_enabled)
      check(await supabase.from('exercises').update({ sessions_per_week: n, coach_enabled: e.coach_enabled }).eq('id', e.id!));
  }
  const gone = week.exercises.filter((x) => !list.some((e) => e.id === x.id)).map((x) => x.id);
  if (gone.length) check(await supabase.from('week_items').delete().in('exercise_id', gone).eq('week_no', week.weekNo));
}

/** A new block keeps the rhythm when the last week of the block before it, in this training program, started less
    than 14 days ago: it starts 7 days after that week did, and can't be moved. Else null: any day (decision 2026-12-18-weeks-of-seven-days). */
export async function rhythmStart(cycleId: string): Promise<string | null> {
  const { data: prog } = await supabase.from('programs').select('id, start_date, week_one').eq('cycle_id', cycleId).eq('status', 'completed')
    .order('completed_at', { ascending: false }).limit(1).maybeSingle();
  if (!prog) return null;
  const { data: last } = await supabase.from('week_items').select('week_no').eq('program_id', prog.id).order('week_no', { ascending: false }).limit(1).maybeSingle();
  if (!last) return null;
  const weekOne = (prog.week_one ?? prog.start_date) as string;
  return stateOf(weekStart(weekOne, last.week_no as number)) === 'inactive' ? null : weekStart(weekOne, (last.week_no as number) + 1);
}

/** Last block's exercises and their latest targets, to prefill the next block. */
export async function previousExercises(): Promise<NewExercise[]> {
  const { data: prog } = await supabase.from('programs').select('id, weeks').eq('user_id', await me()).eq('status', 'completed')
    .order('completed_at', { ascending: false }).limit(1).maybeSingle();
  if (!prog) return [];
  const { data: ex } = await supabase.from('exercises').select('*').eq('program_id', prog.id).order('sort_order');
  const { data: items } = await supabase.from('week_items').select('*').eq('program_id', prog.id).eq('session_no', 1).lte('week_no', prog.weeks)
    .order('week_no', { ascending: false });
  // Only what was still in the block at the end, without the deload week.
  const last = items?.[0]?.week_no;
  return (ex ?? []).filter((e) => (items ?? []).some((i) => i.exercise_id === e.id && i.week_no === last)).map((e) => ({
    name: e.name, movement_key: e.movement_key, type: e.type, discipline: e.discipline, grip: e.grip,
    coach_enabled: e.coach_enabled, sessions_per_week: e.sessions_per_week,
    target: readValues((items ?? []).find((i) => i.exercise_id === e.id) ?? e, items?.length ? 'target_' : 'base_'),
  }));
}
