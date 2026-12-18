interface Session { exercise_id: string; session_no: number; day?: number | null; day_order?: number | null }

/** Which session of its exercise this is, in the week's order: by day from the week's day 1, then by place in the day.
    Monday's is 1 even if it was made as the second. Sessions without a day come last. session_no only settles ties.
    `first`: day 1's weekday, 0 = Monday (`firstWeekday` in pace.ts). */
export function sessionPlace(s: Session, week: readonly Session[], first = 0): number {
  const at = (a: Session) => [a.day ? (a.day - 1 - first + 7) % 7 : 7, a.day_order ?? 999, a.session_no];
  const before = (a: Session) => { const x = at(a), y = at(s); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
  return 1 + week.filter((a) => a.exercise_id === s.exercise_id && before(a) < 0).length;
}
