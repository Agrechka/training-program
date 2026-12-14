interface Session { exercise_id: string; session_no: number; day?: number | null }

/** Which session of its exercise this is, by day: Monday's is 1 even if it was made as the second.
    Sessions without a day come last. session_no never changes: it only settles ties. */
export function sessionPlace(s: Session, week: readonly Session[]): number {
  const before = (a: Session) => (a.day ?? 8) - (s.day ?? 8) || a.session_no - s.session_no;
  return 1 + week.filter((a) => a.exercise_id === s.exercise_id && before(a) < 0).length;
}
