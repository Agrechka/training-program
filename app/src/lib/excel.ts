// A training program as an Excel file: one sheet per week, and one that explains the exercises.
// It holds the plan and whether each session was done, never the logged results.

import { blockLabel, DELOAD, isDeload } from 'coach-core';
import type { Cell, Row, Sheet } from 'write-excel-file/browser';
import { DAYS, outbox } from './data.svelte.ts';
import { dayOf } from './dates.ts';
import { saveFile } from './file.ts';
import { howTo, kindOf } from './library.ts';
import { formatTarget } from './values.ts';
import { sessionPlace } from './order.ts';
import { block, type Entry, type PastBlock, type PastProgram } from './logbook.ts';

const bold = (value: string): Cell => ({ value, fontWeight: 'bold' });
const head = (value: string): Cell => ({ value, fontWeight: 'bold', backgroundColor: '#ebebef', wrap: true, alignVertical: 'top' });
const cell = (value: string | number | null | undefined): Cell =>
  value == null || value === '' ? null : typeof value === 'number' ? { value, type: Number, alignVertical: 'top', align: 'left' } : { value, type: String, wrap: true, alignVertical: 'top' };

const COLUMNS: { title: string; width: number; always?: boolean; of: (e: Entry, week: Entry[]) => string | number | null | undefined }[] = [
  { title: 'Day', width: 12, always: true, of: (e) => (e.day ? DAYS[e.day - 1] : '') },
  { title: 'Exercise', width: 32, always: true, of: (e) => e.exercise.name },
  { title: 'Session', width: 9, of: (e, week) => { const n = week.filter((x) => x.exercise_id === e.exercise_id).length; return n > 1 ? `${sessionPlace(e, week)} of ${n}` : ''; } },
  { title: 'Sets, if different', width: 30, of: (e) => (e.target.by_set?.length ? formatTarget(e.type, e.target) : '') },
  { title: 'Tracks', width: 26, always: true, of: (e) => kind(e) },
  { title: 'Sets', width: 7, of: (e) => e.target.sets },
  { title: 'Reps', width: 7, of: (e) => (e.target.max ? 'Max' : e.target.reps) },
  { title: 'Hangs per set', width: 10, of: (e) => e.target.reps_per_set },
  { title: 'Time per rep (s)', width: 11, of: (e) => e.target.seconds ?? e.target.on_s },
  { title: 'Distance (m)', width: 10, of: (e) => e.target.distance_m },
  { title: 'Rest between sets (s)', width: 12, of: (e) => e.target.rest_s },
  { title: 'Rest between hangs (s)', width: 14, of: (e) => e.target.off_s },
  { title: 'Weight (kg)', width: 13, of: (e) => e.target.added_kg },
  { title: 'Edge (mm)', width: 9, of: (e) => e.target.edge_mm },
  { title: 'Duration (min)', width: 11, of: (e) => e.target.minutes },
  { title: 'Done', width: 10, always: true, of: (e) => (e.upcoming ? '' : e.log ? (e.log.done ? 'Yes' : 'Skipped') : 'No') },
];
const identity = (e: Entry) => ({ movement_key: e.exercise.movement_key, type: e.type, grip: e.exercise.grip });
const kind = (e: Entry) => kindOf({ ...identity(e), discipline: e.exercise.discipline, tracks: e.exercise.library?.tracks }, e.target);
const longDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** The deload week before it starts: always the same. */
const deload = (b: PastBlock, week_no: number): Entry[] => DELOAD.flatMap(({ exercise: e, sessions_per_week, target }) =>
  Array.from({ length: sessions_per_week }, (_, i): Entry => ({
    item_id: '', exercise_id: e.id, week_no, session_no: i + 1, type: e.type, target, day: null, log: null, upcoming: true,
    exercise: { name: e.name, movement_key: e.movement_key, discipline: e.discipline, grip: e.grip, library: null },
    block: { id: b.id, theme: b.theme, name: b.name, weeks: b.trainingWeeks, program: b.program.name },
  })));

/** Weeks that haven't started yet repeat the latest one: that's what the app does, before the weekly review. */
function allWeeks(b: PastBlock, planned: number): Entry[][] {
  const last = b.weeks.at(-1);
  if (b.status !== 'active' || !last) return b.weeks;
  const more = Math.max(0, planned - b.weeks.length);
  const training = [...b.weeks, ...Array.from({ length: more }, () => last.map((e) => ({ ...e, log: null, upcoming: true })))];
  return isDeload(b.weeks.length, planned) ? training : [...training, deload(b, planned + 1)];
}

export function programSheets(p: PastProgram, blocks: PastBlock[]): Sheet<Blob>[] {
  const weeks = blocks.flatMap((b) => {
    const info = p.blocks.find((x) => x.id === b.id)!;
    const list = allWeeks(b, info.weeks);
    return list.map((entries, i) => {
      const date = new Date(`${info.week_one ?? info.start_date}T12:00`); // weeks of 7 days from week 1
      date.setDate(date.getDate() + 7 * i);
      return { entries, date, no: i + 1, of: info.weeks, theme: blockLabel(b), from: b.weeks.length };
    });
  });
  const everything = weeks.flatMap((w) => w.entries);
  const columns = COLUMNS.filter((c) => c.always || weeks.some((w) => w.entries.some((e) => (c.of(e, w.entries) ?? '') !== '')));

  const sheets = weeks.map((w, i): Sheet<Blob> => {
    const rows = [...w.entries].sort((a, b) => (a.day ?? 8) - (b.day ?? 8)); // keeps the block's order within a day
    const data: Row[] = [
      [bold(`Week ${i + 1} · ${longDate(w.date)}`)],
      [`${p.name} · Goal: ${p.goal}`],
      [isDeload(w.no, w.of) ? `${w.theme} block, deload week${w.no > w.from ? '. Not started.' : ''}` : `${w.theme} block, week ${w.no} of ${w.of}${w.no > w.from ? `. Not started: same as week ${w.from} for now, and targets may change after each weekly review.` : ''}`],
      [],
      columns.map((c) => head(c.title)),
      ...rows.map((e) => columns.map((c) => cell(c.of(e, w.entries)))),
    ];
    return { sheet: `Week ${i + 1} - ${shortDate(w.date)}`, data, columns: columns.map((c) => ({ width: c.width })), stickyRowsCount: 5, orientation: 'landscape' };
  });

  const seen = new Map<string, Entry>();
  for (const e of everything) {
    const key = Object.values(identity(e)).join('|');
    if (!seen.has(key)) seen.set(key, e);
  }
  const about = (e: Entry) => howTo(identity(e), e.exercise.library).description;
  sheets.push({
    sheet: 'Exercises', columns: [{ width: 32 }, { width: 24 }, { width: 90 }], stickyRowsCount: 1, orientation: 'landscape',
    data: [
      ['Exercise', 'Tracks', 'How to do it'].map(head),
      ...[...seen.values()].sort((a, b) => a.exercise.name.localeCompare(b.exercise.name)).map((e) => [cell(e.exercise.name), cell(kind(e)), cell(about(e))]),
    ],
  });
  return sheets;
}

/** Downloads the program as an Excel file. */
export async function exportProgram(p: PastProgram) {
  await outbox.flush(); // so "Done" is up to date
  const [{ default: write }, ...blocks] = await Promise.all([import('write-excel-file/browser'), ...p.blocks.map((b) => block(b.id))]);
  const file = await write(programSheets(p, blocks.filter((b) => b !== null))).toBlob();
  saveFile(file, `${p.name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Training program'} ${dayOf(new Date())}.xlsx`);
}
