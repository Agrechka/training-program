// Download my data, and delete my account.

import { blockLabel, type ExType, type Theme } from 'coach-core';
import type { Cell, Sheet } from 'write-excel-file/browser';
import { me, outbox, supabase } from './data.svelte.ts';
import { dayOf } from './dates.ts';
import { saveFile } from './file.ts';
import { BUCKET } from './library.ts';
import { SHOTS } from './reports.ts';
import { PHOTOS } from './pictures.svelte.ts';
import { formatTarget, performed, readValues } from './values.ts';

/** All my photos in one place, also any whose exercise is gone. */
async function photos(bucket = BUCKET): Promise<string[]> {
  const uid = await me();
  const out: string[] = [];
  for (;;) {
    const { data, error } = await supabase.storage.from(bucket).list(uid, { limit: 100, offset: out.length, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw error;
    out.push(...data.map((f) => `${uid}/${f.name}`));
    if (data.length < 100) return out;
  }
}

type Row = Record<string, unknown>;
const table = (sheet: string, widths: number[], head: string[], rows: (string | number | null | undefined)[][]): Sheet<Blob> => ({
  sheet, columns: widths.map((width) => ({ width })), stickyRowsCount: 1, orientation: 'landscape',
  data: [
    head.map((value): Cell => ({ value, fontWeight: 'bold', backgroundColor: '#ebebef' })),
    ...rows.map((r) => r.map((v): Cell => (v == null || v === '' ? null : typeof v === 'number' ? { value: v, type: Number, align: 'left', alignVertical: 'top' } : { value: v, type: String, wrap: true, alignVertical: 'top' }))),
  ],
});

/** The same logs as in data.json, readable. */
function logSheets(d: Record<string, Row[]>): Sheet<Blob>[] {
  const by = (rows: Row[]) => new Map(rows.map((r) => [r.id as string, r]));
  const items = by(d.planned_sessions), blocks = by(d.blocks), programs = by(d.training_programs), exercises = by(d.block_exercises);
  return [
    table('Training log', [12, 22, 18, 7, 32, 24, 10, 24, 6, 11, 50], ['Day', 'Training program', 'Block', 'Week', 'Exercise', 'Planned', 'Done', 'Logged', 'RPE', 'Flexibility', 'Note'],
      d.logs.map((l) => {
        const w = items.get(l.week_item_id as string)!;
        const b = blocks.get(w.program_id as string)!;
        const type = w.type as ExType, target = readValues(w, 'target_');
        return [dayOf(l.logged_at as string), programs.get(b.cycle_id as string)!.name as string, blockLabel({ theme: b.theme as Theme, name: b.name as string | null }), w.week_no as number,
          exercises.get(w.exercise_id as string)!.name as string, formatTarget(type, target), l.done ? 'Yes' : 'Skipped',
          l.done ? formatTarget(type, performed(target, readValues(l, 'actual_'))) : '', l.rpe as number | null, l.flexibility as number | null, l.note as string | null];
      })),
    table('Achievements', [12, 34, 10, 12, 12, 50], ['Date', 'Name', 'Grade', 'Style', 'Kind', 'Note'],
      d.achievements.map((a) => [a.date, a.name, a.grade, a.style, a.discipline, a.note] as string[])),
  ];
}

/** One zip: the training log as Excel, my photos, screenshots and profile picture, and everything the app stores as data.json. */
export async function downloadMyData() {
  if ((await outbox.flush()) > 0) throw new Error('Some logs haven’t synced yet. Try again when you’re online.');
  const [{ zipSync, strToU8 }, { default: write }, { data, error }, paths] = await Promise.all([
    import('fflate'), import('write-excel-file/browser'), supabase.rpc('my_data'), photos(),
  ]);
  const shots = await photos(SHOTS);
  const mine = await photos(PHOTOS);
  if (error) throw error;
  const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer());
  const files: Record<string, Uint8Array> = {
    'Training log.xlsx': await bytes(await write(logSheets(data as Record<string, Row[]>)).toBlob()),
    'data.json': strToU8(JSON.stringify(data, null, 2)),
  };
  for (const path of paths) {
    const { data: photo, error: e } = await supabase.storage.from(BUCKET).download(path);
    if (e) throw e;
    files[`photos/${path.split('/')[1]}`] = await bytes(photo);
  }
  for (const path of shots) {
    const { data: shot, error: e } = await supabase.storage.from(SHOTS).download(path);
    if (e) throw e;
    files[`screenshots of reported problems/${path.split('/')[1]}`] = await bytes(shot);
  }
  for (const path of mine) {
    const { data: pic, error: e } = await supabase.storage.from(PHOTOS).download(path);
    if (e) throw e;
    files[`my profile picture.jpg`] = await bytes(pic);
  }
  saveFile(new Blob([zipSync(files, { level: 6 }) as BlobPart], { type: 'application/zip' }), `GetStrong data ${dayOf(new Date())}.zip`);
}

/** For good: photos, then everything else, then what this phone remembers. */
export async function deleteMyAccount() {
  for (const bucket of [BUCKET, SHOTS, PHOTOS]) {
    const paths = await photos(bucket);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await supabase.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) throw error;
    }
  }
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  await outbox.clear().catch(() => {});
  localStorage.clear();
  location.hash = '/';
  location.reload();
}
