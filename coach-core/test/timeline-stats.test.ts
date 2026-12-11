import { describe, expect, it } from 'vitest';
import { timeline, weekStats, type PlanBlockIn } from '../src/index.ts';

const blocks = (active: Partial<PlanBlockIn['program']> = {}): PlanBlockIn[] => [
  { id: 'g', theme: 'general', planned_weeks: 4, rest_weeks_after: 1, status: 'done', program: { start_date: '2026-11-02', weeks: 4, completed_at: '2026-11-30' } },
  { id: 's', theme: 'strength', planned_weeks: 5, rest_weeks_after: 1, status: 'active', program: { start_date: '2026-12-07', weeks: 5, ...active } },
  { id: 'x', theme: 'power', planned_weeks: 4, rest_weeks_after: 1, status: 'skipped' },
  { id: 'p', theme: 'power', planned_weeks: 4, rest_weeks_after: 1, status: 'planned' },
];

const pick = (t: ReturnType<typeof timeline>) => t.map((e) => `${e.kind}:${e.blockId}:${e.start}..${e.end}:${e.state}`);

describe('timeline (D8)', () => {
  it('on time: dates follow the plan', () => {
    const t = timeline({ today: '2026-12-08', blocks: blocks(), currentWeek: { week_no: 1, started_at: '2026-12-07' } });
    expect(pick(t)).toEqual([
      'block:g:2026-11-02..2026-11-30:past',
      'rest:g:2026-11-30..2026-12-07:past',
      'block:s:2026-12-07..2027-01-11:current',
      'rest:s:2027-01-11..2027-01-18:future',
      'block:p:2027-01-18..2027-02-15:future',
      'rest:p:2027-02-15..2027-02-22:future',
    ]);
  });

  it('late week: the current week runs to today, later dates slide', () => {
    // week 1 started Dec 7, still not finished on Dec 17 → block ends Dec 17 + 4 weeks
    const t = timeline({ today: '2026-12-17', blocks: blocks(), currentWeek: { week_no: 1, started_at: '2026-12-07' } });
    expect(t.find((e) => e.blockId === 's' && e.kind === 'block')!.end).toBe('2027-01-14');
    expect(t.find((e) => e.blockId === 'p' && e.kind === 'block')!.start).toBe('2027-01-21');
  });

  it('paused: the current week restarts on the expected return date', () => {
    const t = timeline({
      today: '2026-12-20',
      blocks: blocks(),
      currentWeek: { week_no: 3, started_at: '2026-12-19' },
      openPause: { start_date: '2026-12-20', end_date: null, expected_end: '2027-01-10' },
    });
    // remaining 2 weeks + restart of week 3 = 3 weeks from Jan 10
    expect(t.find((e) => e.blockId === 's' && e.kind === 'block')!.end).toBe('2027-01-31');
  });

  it('rest week now: current rest, next block after it', () => {
    const b: PlanBlockIn[] = [
      { id: 's', theme: 'strength', planned_weeks: 5, rest_weeks_after: 2, status: 'done', program: { start_date: '2026-11-02', weeks: 5, completed_at: '2026-12-07' } },
      { id: 'p', theme: 'power', planned_weeks: 4, rest_weeks_after: 1, status: 'planned' },
    ];
    const t = timeline({ today: '2026-12-10', blocks: b });
    expect(pick(t)).toEqual([
      'block:s:2026-11-02..2026-12-07:past',
      'rest:s:2026-12-07..2026-12-21:current',
      'block:p:2026-12-21..2027-01-18:future',
      'rest:p:2027-01-18..2027-01-25:future',
    ]);
  });

  it('nothing planned in the past: next block starts today at the earliest', () => {
    const b: PlanBlockIn[] = [
      { id: 's', theme: 'strength', planned_weeks: 5, rest_weeks_after: 1, status: 'done', program: { start_date: '2026-09-01', weeks: 5, completed_at: '2026-10-06' } },
      { id: 'p', theme: 'power', planned_weeks: 4, rest_weeks_after: 0, status: 'planned' },
    ];
    expect(timeline({ today: '2026-12-10', blocks: b }).at(-1)!.start).toBe('2026-12-10');
  });
});

describe('weekStats', () => {
  it('counts sessions and averages RPE per exercise (D10)', () => {
    const items = [
      { exercise_id: 'h', name: 'Max hangs' },
      { exercise_id: 'h', name: 'Max hangs' },
      { exercise_id: 'b', name: 'Bouldering' },
    ];
    const logs = [
      { exercise_id: 'h', done: true, rpe: 7, note: null },
      { exercise_id: 'h', done: true, rpe: 8, note: 'left elbow a bit cranky ' },
      { exercise_id: 'b', done: false, rpe: null, note: null },
    ];
    const s = weekStats(items, logs);
    expect(s.planned).toBe(3);
    expect(s.completed).toBe(2);
    expect(s.perExercise[0]).toMatchObject({ sessions: 2, done: 2, avgRpe: 7.5 });
    expect(s.perExercise[1]).toMatchObject({ sessions: 1, done: 0, avgRpe: null });
    expect(s.notes).toEqual([{ exercise_id: 'h', name: 'Max hangs', note: 'left elbow a bit cranky' }]);
  });
});
