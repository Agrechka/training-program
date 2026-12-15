// "Report a problem": the person's answers, what the app adds by itself, and the founder's answers.
import { me, supabase } from './data.svelte.ts';
import { shrink } from './library.ts';

export const SHOTS = 'report-screenshots';
export const VERSION = ((import.meta.env.VITE_VERSION as string | undefined) ?? 'local').slice(0, 7);

export const PLACES = { week: 'My week', plan: 'Planning', log: 'Logging', exercises: 'Exercises', friends: 'Friends', profile: 'Profile', other: 'Somewhere else' } as const;
export const OFTEN = { always: 'Every time', sometimes: 'Sometimes', once: 'Only once', untried: 'Didn’t try again' } as const;
export const STATUS = { new: 'Sent', looking: 'Being looked at', fixed: 'Fixed', not_a_bug: 'Closed' } as const;
export type Place = keyof typeof PLACES;
export type Often = keyof typeof OFTEN;
export type Status = keyof typeof STATUS;

export interface Report {
  id: string; created_at: string; what: string; place: Place | null; expected: string | null; how_often: Often | null;
  screenshots: string[]; app_version: string | null; device: string | null; screen: string | null; errors: string[];
  status: Status; reply: string | null; replied_at: string | null;
  /** Only in the founder's list. */ user_id?: string; name?: string;
}

// The last error messages the app ran into, sent with a report. Kept in memory only.
const errors: string[] = [];
function note(m: unknown) {
  const s = String(m instanceof Error ? m.message : m ?? '').slice(0, 300);
  if (!s) return;
  errors.push(`${new Date().toISOString().slice(11, 19)} ${s}`);
  if (errors.length > 10) errors.shift();
}
export function watchErrors() {
  addEventListener('error', (e) => note(e.error ?? e.message));
  addEventListener('unhandledrejection', (e) => note(e.reason));
}

export async function sendReport(a: { what: string; place: Place | null; expected: string; how_often: Often | null }, photos: Blob[]) {
  const uid = await me();
  const screenshots: string[] = [];
  try {
    for (const p of photos.slice(0, 3)) {
      const path = `${uid}/${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage.from(SHOTS).upload(path, await shrink(p), { contentType: 'image/jpeg' });
      if (error) throw error;
      screenshots.push(path);
    }
    const { error } = await supabase.from('problem_reports').insert({
      what: a.what.trim(), place: a.place, expected: a.expected.trim() || null, how_often: a.how_often, screenshots,
      app_version: VERSION, device: navigator.userAgent.slice(0, 400), screen: `${innerWidth}×${innerHeight}`, errors: [...errors],
    });
    if (error) throw error;
  } catch (e) {
    if (screenshots.length) await supabase.storage.from(SHOTS).remove(screenshots);
    throw e;
  }
}

export async function myReports(): Promise<Report[]> {
  const { data, error } = await supabase.from('problem_reports').select('*').eq('user_id', await me()).order('created_at', { ascending: false }).limit(20);
  if (error) throw error;
  return data as Report[];
}

// ---------------------------------------------------------------- the founder
export async function isFounder(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_founder');
  if (error) throw error;
  return !!data;
}
export async function newReports(): Promise<number> {
  const { data, error } = await supabase.rpc('new_problem_reports');
  if (error) throw error;
  return data ?? 0;
}
export const PAGE = 30;
/** New ones first, then the latest. */
export async function allReports(skip = 0): Promise<Report[]> {
  const { data, error } = await supabase.rpc('problem_reports_all', { skip, n: PAGE });
  if (error) throw error;
  return data as Report[];
}
export async function answer(id: string, status: Status, reply: string) {
  const { error } = await supabase.from('problem_reports')
    .update({ status, reply: reply.trim() || null, replied_at: reply.trim() ? new Date().toISOString() : null }).eq('id', id);
  if (error) throw error;
}
/** Links that work for an hour. */
export async function shotUrls(paths: string[]): Promise<string[]> {
  if (!paths.length) return [];
  const { data, error } = await supabase.storage.from(SHOTS).createSignedUrls(paths, 3600);
  if (error) throw error;
  return data.map((d) => d.signedUrl ?? '');
}

// ---------------------------------------------------------------- "Share your thoughts"
export const TOPICS = { idea: 'An idea', question: 'A question', liked: 'Something I liked', other: 'Something else' } as const;
export type Topic = keyof typeof TOPICS;

/** Stored and emailed to the owner by the server function send-message. */
export async function sendMessage(topic: Topic | null, body: string) {
  const { error } = await supabase.functions.invoke('send-message', {
    body: { topic, body: body.trim(), app_version: VERSION, device: navigator.userAgent.slice(0, 400) },
  });
  if (!error) return;
  // The function says what went wrong in plain words; without an answer, we're probably offline.
  const said = await (error as { context?: Response }).context?.json?.().catch(() => null);
  throw new Error(said?.error ?? 'It wasn’t sent. Are you online? Your message is still here.');
}
