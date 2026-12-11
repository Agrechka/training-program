// Weekly stats for the review screen. Pure function.

export interface StatsItem {
  exercise_id: string;
  name: string;
}
export interface StatsLog {
  exercise_id: string;
  done: boolean;
  rpe: number | null;
  note: string | null;
}

export interface WeekStats {
  planned: number;
  completed: number;
  perExercise: { exercise_id: string; name: string; sessions: number; done: number; avgRpe: number | null }[];
  notes: { exercise_id: string; name: string; note: string }[];
}

/** `items` has one entry per planned session (D10); `logs` one per logged session. */
export function weekStats(items: StatsItem[], logs: StatsLog[]): WeekStats {
  const names = new Map(items.map((i) => [i.exercise_id, i.name]));
  const order = [...new Set(items.map((i) => i.exercise_id))];
  const perExercise = order.map((id) => {
    const planned = items.filter((i) => i.exercise_id === id).length;
    const done = logs.filter((l) => l.exercise_id === id && l.done);
    const rpes = done.map((l) => l.rpe).filter((r): r is number => r != null);
    return {
      exercise_id: id,
      name: names.get(id) ?? '',
      sessions: planned,
      done: done.length,
      avgRpe: rpes.length ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 : null,
    };
  });
  return {
    planned: items.length,
    completed: logs.filter((l) => l.done).length,
    perExercise,
    notes: logs
      .filter((l) => l.note && l.note.trim())
      .map((l) => ({ exercise_id: l.exercise_id, name: names.get(l.exercise_id) ?? '', note: l.note!.trim() })),
  };
}
