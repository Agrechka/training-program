import { CATALOG, fit, FOCUS_LABEL, isClimbing, isDeload, startTarget, TRACK_LABEL, TRACKS, tracksFor, typeFor, type CatalogExercise, type ExType, type Focus, type ProtocolExercise, type Track, type Values } from 'coach-core';
import { me, outbox, supabase, syncState, type NewExercise } from './data.svelte.ts';
import { slug } from './slug.ts';
import { asTracked, readValues, sidesToo, writeValues } from './values.ts';

export const BUCKET = 'exercise-images';

export interface LibraryExercise {
  id: string; name: string; movement_key: string; type: ExType; discipline: string | null; grip: string | null;
  description: string | null; image_path: string | null; icon: string | null; focus: Focus[];
  /** Null for recommended exercises and those from before the ticks: see tracksFor(). */
  tracks: Track[] | null;
  /** A recommended exercise I added to my exercises. */
  saved: boolean;
}
export interface FoundExercise extends Omit<LibraryExercise, 'saved'> {
  user_id: string; owner_name: string; climbers: number; mine: boolean;
}

export const GRIP_LABEL: Record<string, string> = {
  half_crimp: 'Half crimp', open_hand: 'Open hand', full_crimp: 'Full crimp', pinch: 'Pinch', other: 'Other',
};
type Kind = Pick<LibraryExercise, 'movement_key' | 'type' | 'grip' | 'discipline'> & { tracks?: Track[] | null };
/** "Climbing", or what it tracks: "Sets, edge size, time, weight · half crimp" */
export function kindOf(e: Kind, v: Values = {}): string {
  const tracks = tracksFor(e, v);
  const what = isClimbing(e) ? 'Climbing' : TRACKS.filter((t) => tracks.includes(t)).map((t, i) => (i ? TRACK_LABEL[t].toLowerCase() : TRACK_LABEL[t])).join(', ');
  return [what, e.grip && GRIP_LABEL[e.grip]?.toLowerCase()].filter(Boolean).join(' · ');
}
/** What it trains, or else what kind of exercise it is. */
export const subtitle = (e: Kind & Pick<LibraryExercise, 'focus'>) =>
  e.focus.length ? e.focus.map((f) => FOCUS_LABEL[f]).join(' · ') : kindOf(e);

/** One line for lists: the first line of my own description, or the recommended exercise's summary. */
export function shortOf(e: Identity & { description?: string | null }): string {
  const c = CATALOG.find((x) => isSame(x, e));
  if (c) return c.short; // entries keep the text they were made with, which may be an older one
  const line = (e.description ?? '').trim().split('\n')[0];
  return line.length > 80 ? `${line.slice(0, 79).trimEnd()}…` : line;
}

const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** Every word appears in the name, what it trains, or the description. */
export function matches(q: string, e: { name: string; focus: Focus[]; description?: string | null }): boolean {
  const text = bare([e.name, ...e.focus.map((f) => FOCUS_LABEL[f]), e.description ?? ''].join(' '));
  return q.split(/\s+/).every((w) => text.includes(bare(w)));
}
export const searchCatalog = (q: string) => CATALOG.filter((e) => matches(q, e));

type Identity = Pick<LibraryExercise, 'movement_key' | 'type' | 'grip'>;
export const isSame = (a: Identity, b: Identity) =>
  a.movement_key === b.movement_key && a.type === b.type && a.grip === b.grip;

export const recommendedOf = (e: Identity) => CATALOG.find((c) => isSame(c, e));
/** Recommended exercises are the same for everyone and can't be edited. */
export const isRecommended = (e: { movement_key: string; type: ExType; grip?: string | null }) => !!recommendedOf({ ...e, grip: e.grip ?? null });
/** How to do a block's exercise: always the original text for a recommended one. */
export function howTo(e: { movement_key: string; type: ExType; grip?: string | null }, own?: { description: string | null; image_path: string | null } | null) {
  const c = recommendedOf({ ...e, grip: e.grip ?? null });
  return c ? { description: c.description, image_path: null } : { description: own?.description ?? null, image_path: own?.image_path ?? null };
}
/** My exercises: what I made or copied, and the recommended ones I chose to keep. Blocks add entries too; those don't count. */
export const inMyList = (e: LibraryExercise) => e.saved || !isRecommended(e);

const COLS = 'id, name, movement_key, type, discipline, grip, description, image_path, icon, focus, tracks, saved';

/** All my entries, also those only my blocks use. See inMyList. */
export async function myExercises(): Promise<LibraryExercise[]> {
  const { data, error } = await supabase.from('exercise_library').select(COLS).eq('user_id', await me()).order('name');
  if (error) throw error;
  return (data ?? []) as LibraryExercise[];
}

export async function myExercise(id: string): Promise<LibraryExercise | null> {
  const { data, error } = await supabase.from('exercise_library').select(COLS).eq('user_id', await me()).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as LibraryExercise | null;
}

const SKIP = CATALOG.map((c) => [c.movement_key, c.type, c.grip ?? ''].join('|'));
/** Exercises other climbers made; an empty query lists the most recent. */
export async function searchExercises(q: string): Promise<FoundExercise[]> {
  const { data, error } = await supabase.rpc('search_exercises', { q, skip: SKIP });
  if (error) throw error;
  return (data ?? []) as FoundExercise[];
}

export type Draft = Pick<LibraryExercise, 'name' | 'discipline' | 'grip' | 'description' | 'icon' | 'focus'> & { tracks: Track[] };

const sameTicks = (a: readonly Track[], b: readonly Track[]) => a.length === b.length && a.every((t) => b.includes(t));

/** What an entry of mine tracks, also one from before the ticks: then from the numbers it was last planned with. */
export const tracksNow = async (e: LibraryExercise): Promise<Track[]> =>
  e.tracks ?? tracksFor(e, (await lastSettings([e.id])).get(e.id)?.target ?? {});

/** Sessions still to do this week ask for the new numbers. What was logged, and past weeks, stay as they were. */
async function refit(entry: LibraryExercise, tracks: Track[], before: Track[]) {
  const { data, error } = await supabase.from('exercises')
    .select('id, programs!inner(status, user_id), week_items(*, logs(done))').eq('library_id', entry.id).eq('programs.status', 'active').eq('programs.user_id', await me());
  if (error) throw error;
  for (const ex of (data ?? []) as unknown as { week_items: (Record<string, unknown> & { week_no: number; logs: { done: boolean } | { done: boolean }[] | null })[] }[]) {
    const week = Math.max(...ex.week_items.map((i) => i.week_no));
    for (const i of ex.week_items) {
      if (i.week_no !== week || [i.logs ?? []].flat().some((l) => l.done)) continue;
      const target = readValues(i, 'target_');
      const { error } = await supabase.from('week_items').update(writeValues(fit(target, before.includes('sides') ? tracks : sidesToo(tracks, target)), 'target_')).eq('id', i.id as string);
      if (error) throw error;
    }
  }
}

/** Creates (id null) or updates an entry. image: a new photo, null to remove it, undefined to keep it. */
export async function saveExercise(old: LibraryExercise | null, d: Draft, image?: Blob | null): Promise<LibraryExercise> {
  // Recommended exercises stay as they are: mine needs its own name.
  if (CATALOG.some((c) => slug(c.name) === slug(d.name))) throw new Error(`“${d.name.trim()}” is already a GetStrong exercise. Give yours another name.`);
  const before = old ? await tracksNow(old) : [], ticks = old ? !sameTicks(before, d.tracks) : false;
  if (old && (ticks || old.grip !== d.grip)) {
    if (isRecommended({ ...old, grip: d.grip })) throw new Error('That is already a GetStrong exercise: use that one instead.');
    // A log still on the phone must arrive before its session changes.
    await outbox.flush();
    if (syncState.pending > 0) throw new Error('Some logs haven’t synced yet. Try again when you’re online.');
  }
  // First, and safe to repeat: if saving the entry fails, the sessions still show what they hold.
  if (old && ticks) await refit(old, d.tracks, before);
  const image_path = image ? await upload(image) : image;
  const fields = { tracks: d.tracks, discipline: d.discipline, grip: d.grip, name: d.name.trim(), description: d.description?.trim() || null, icon: d.icon, focus: d.focus, ...(image_path !== undefined && { image_path }) };
  const { data, error } = old
    ? await supabase.from('exercise_library').update(fields).eq('id', old.id).select(COLS).single()
    : await supabase.from('exercise_library').insert({
        ...fields, type: typeFor(d.tracks, d.discipline), movement_key: slug(d.name),
      }).select(COLS).single();
  if (error) {
    if (image_path) await removeImage(image_path);
    throw error.code === '23505' ? new Error('You already have this exercise in My exercises.') : error;
  }
  if (old?.image_path && image !== undefined) await removeImage(old.image_path);
  return data as LibraryExercise;
}

export async function deleteExercise(e: LibraryExercise) {
  const { error } = await supabase.from('exercise_library').delete().eq('id', e.id);
  if (error) throw error;
  if (e.image_path) await removeImage(e.image_path);
}

/** Copies someone's exercise into mine, keeping its identity (movement_key). The photo is copied too. */
export async function copyExercise(e: FoundExercise): Promise<LibraryExercise> {
  let image_path: string | null = null;
  if (e.image_path) {
    image_path = `${await me()}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from(BUCKET).copy(e.image_path, image_path);
    if (error) throw error;
  }
  const { data, error } = await supabase.from('exercise_library').insert({
    name: e.name, movement_key: e.movement_key, type: e.type, discipline: e.discipline, grip: e.grip,
    description: e.description, image_path, icon: e.icon, focus: e.focus, tracks: e.tracks,
  }).select(COLS).single();
  if (error) {
    if (image_path) await removeImage(image_path);
    throw error;
  }
  return data as LibraryExercise;
}

/** My entry for an exercise of mine in a block, so it can be edited. Created when there is none yet. */
export async function entryFor(ex: NewExercise, mine: LibraryExercise[]): Promise<LibraryExercise> {
  const e = { ...ex, grip: ex.grip ?? null };
  const own = mine.find((m) => isSame(m, e));
  if (own) return own;
  const { data, error } = await supabase.from('exercise_library').insert({
    name: e.name, movement_key: e.movement_key, type: e.type, discipline: e.discipline ?? null, grip: e.grip,
  }).select(COLS).single();
  if (error) throw error;
  return data as LibraryExercise;
}

/** Adds a recommended exercise to my exercises, or takes it out. Blocks that use it don't change. */
export async function keepRecommended(e: CatalogExercise, saved: boolean) {
  const { id } = await addFromCatalog(e);
  const { error } = await supabase.from('exercise_library').update({ saved }).eq('id', id);
  if (error) throw error;
}

/** My entry for a recommended exercise, for a block: creates it, or fills in what is empty. */
export async function addFromCatalog(e: CatalogExercise, mine?: LibraryExercise[]): Promise<LibraryExercise> {
  const old = (mine ?? await myExercises()).find((m) => isSame(m, e));
  const { data, error } = old
    ? await supabase.from('exercise_library').update({
        description: old.description ?? e.description,
        icon: old.icon ?? e.icon,
        focus: old.focus.length ? old.focus : e.focus,
      }).eq('id', old.id).select(COLS).single()
    : await supabase.from('exercise_library').insert({
        name: e.name, movement_key: e.movement_key, type: e.type, grip: e.grip, discipline: e.discipline,
        description: e.description, icon: e.icon, focus: e.focus,
      }).select(COLS).single();
  if (error) throw error;
  return data as LibraryExercise;
}

/** The last block settings I had for each of these library entries, by entry id. */
export async function lastSettings(ids: string[]): Promise<Map<string, { coach_enabled: boolean; sessions_per_week: number; target: Values }>> {
  const out = new Map<string, { coach_enabled: boolean; sessions_per_week: number; target: Values }>();
  if (!ids.length) return out;
  const { data, error } = await supabase.from('exercises')
    .select('library_id, coach_enabled, sessions_per_week, programs!inner(created_at, weeks), week_items(*)').in('library_id', ids);
  if (error) throw error;
  const rows = (data ?? []) as unknown as {
    library_id: string; coach_enabled: boolean; sessions_per_week: number;
    programs: { created_at: string; weeks: number }; week_items: Record<string, unknown>[];
  }[];
  for (const r of rows.sort((a, b) => b.programs.created_at.localeCompare(a.programs.created_at))) {
    const item = r.week_items.filter((i) => !isDeload(i.week_no as number, r.programs.weeks)).sort((a, b) => (b.week_no as number) - (a.week_no as number))[0];
    if (item && !out.has(r.library_id)) out.set(r.library_id, { ...r, target: readValues(item, 'target_') });
  }
  return out;
}

/** My library entry as a block exercise, starting from the last target I had for it. */
export async function asBlockExercise(e: LibraryExercise): Promise<NewExercise> {
  const preset = CATALOG.find((c) => isSame(c, e));
  const last = (await lastSettings([e.id])).get(e.id);
  return {
    name: e.name, movement_key: e.movement_key, type: e.type, discipline: e.discipline, grip: e.grip,
    coach_enabled: last?.coach_enabled ?? preset?.coach ?? true, sessions_per_week: last?.sessions_per_week ?? 1,
    target: last ? asTracked(e, last.target) : { ...(preset?.target ?? startTarget(tracksFor(e, {}))) },
  };
}

/** A ready-made block: the protocol's sets and reps, with my own last weight and edge, and my own names. */
export async function protocolExercises(p: ProtocolExercise[], mine: LibraryExercise[]): Promise<NewExercise[]> {
  const own = p.map(({ exercise }) => mine.find((m) => isSame(m, exercise)));
  const last = await lastSettings(own.flatMap((m) => (m ? [m.id] : [])));
  return p.map(({ exercise: e, sessions_per_week, target }, i) => {
    const before = last.get(own[i]?.id ?? '')?.target;
    const t: Values = { ...target };
    if (t.added_kg != null && before?.added_kg != null) t.added_kg = before.added_kg;
    if (t.edge_mm != null && before?.edge_mm != null) t.edge_mm = before.edge_mm;
    return {
      name: own[i]?.name ?? e.name, movement_key: e.movement_key, type: e.type, discipline: e.discipline, grip: e.grip,
      coach_enabled: e.coach, sessions_per_week, target: t,
    };
  });
}

// ------------------------------------------------------------------ images
/** Shrinks a photo to a JPEG of at most 1400 px. Re-encoding also drops location data. */
export async function shrink(file: Blob): Promise<Blob> {
  let bmp: ImageBitmap;
  try {
    // Some browsers never answer for a damaged file: give up after a while.
    bmp = await Promise.race([createImageBitmap(file), new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), 8000))]);
  } catch {
    throw new Error('This image can’t be read. Try a JPEG or PNG.');
  }
  const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bmp.width * k));
  canvas.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; // transparent PNGs
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error('This image can’t be read. Try a JPEG or PNG.'))), 'image/jpeg', 0.82));
}

async function upload(image: Blob): Promise<string> {
  const path = `${await me()}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, image, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}

/** Best effort: a leftover file is harmless. */
async function removeImage(path: string) {
  await supabase.storage.from(BUCKET).remove([path]);
}

export async function imageUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
