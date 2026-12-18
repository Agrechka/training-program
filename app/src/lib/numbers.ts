// The owner's Numbers (decision 2026-12-18-owner-numbers): worked out by the database each time, for the founder
// alone, without her own accounts. Totals only.
import { supabase } from './data.svelte.ts';

export interface Numbers {
  tz: string;
  left_out: number;
  totals: Record<'invited' | 'signed_up' | 'with_program' | 'with_block' | 'loggers' | 'logs_done' | 'logs_skipped' | 'weeks_finished'
    | 'friends_with_you' | 'friendships' | 'fist_bumps' | 'comments' | 'achievements' | 'messages' | 'reports' | 'active_today' | 'active_7d', number>;
  days: { day: string; opened: number; acted: number; logs: number; signups: number }[];
  taps: { name: string; taps: number; people: number; taps_7d: number }[];
}

export async function ownerNumbers(days = 30): Promise<Numbers> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { data, error } = await supabase.rpc('owner_numbers', { tz, days });
  if (error) throw error;
  return data as Numbers;
}

/** What each tap is, in the app's words. */
export const TAP_LABEL: Record<string, string> = {
  support: 'Support GetStrong', auto_plan: 'Auto-plan week', undo: 'Undo', move_card: 'Moving a card',
  download_data: 'Download my data', info_block: '“i” of a block', info_start_date: '“i” of the start date',
};
/** Each screen, by the first word of its address. */
export const SCREEN_LABEL: Record<string, string> = {
  week: 'My week', review: 'Finish week', editor: 'New block, Edit week', program: 'Training program', logbook: 'LogBook',
  friends: 'Friends', person: 'A friend’s page', profile: 'Profile', exercises: 'Exercises', exercise: 'An exercise',
  achievement: 'New send', report: 'Report a problem', message: 'Share your thoughts', picture: 'Picture', reports: 'Reported problems', numbers: 'Numbers',
};
export const tapLabel = (name: string) =>
  name.startsWith('screen:') ? SCREEN_LABEL[name.slice(7)] ?? name.slice(7) : TAP_LABEL[name] ?? name;
