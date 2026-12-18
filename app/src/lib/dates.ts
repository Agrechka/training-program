const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar day, as YYYY-MM-DD. */
export const dayOf = (d: Date | string) => {
  const x = typeof d === 'string' ? new Date(d) : d;
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

/** The cells of a month from Monday to Sunday; null pads the first week. */
export function monthDays(year: number, month: number): (string | null)[] {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const n = new Date(year, month + 1, 0).getDate();
  return [...Array<null>(lead).fill(null), ...Array.from({ length: n }, (_, i) => dayOf(new Date(year, month, i + 1)))];
}

/** "Monday 14 December" */
export const longDay = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** When a log happened: it keeps its moment unless I choose another day. */
export function loggedAt(day: string, before: string | null | undefined, now = new Date()): string {
  if (before && dayOf(before) === day) return before;
  return (day === dayOf(now) ? now : new Date(`${day}T12:00`)).toISOString();
}

/** How long ago, in words for the last week. */
export const when = (iso: string) => {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  return days === 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? `${days} days ago` : d.toLocaleDateString();
};

/** "today", "tomorrow", else "Monday 21 December". */
export function dayWords(day: string, now = new Date()): string {
  const t = dayOf(now), next = new Date(now);
  next.setDate(next.getDate() + 1);
  return day === t ? 'today' : day === dayOf(next) ? 'tomorrow' : longDay(day);
}
