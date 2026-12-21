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

/** "11 Dec": beside a weekday, it says which week this is. */
export const shortDay = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** The 7 days from `start`: "11–17 Dec", or "28 Dec – 3 Jan" across two months. */
export function dayRange(start: string): string {
  const a = new Date(`${start}T12:00`), b = new Date(a);
  b.setDate(b.getDate() + 6);
  return a.getMonth() === b.getMonth() ? `${a.getDate()}–${shortDay(dayOf(b))}` : `${shortDay(start)} – ${shortDay(dayOf(b))}`;
}

/** "Monday 14 December" */
export const longDay = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** When a log happened: it keeps its moment unless I choose another day. */
export function loggedAt(day: string, before: string | null | undefined, now = new Date()): string {
  if (before && dayOf(before) === day) return before;
  return (day === dayOf(now) ? now : new Date(`${day}T12:00`)).toISOString();
}

const noonOf = (day: string) => new Date(`${day}T12:00`);

/** "14 Dec", or "3 Nov 2025" in another year: never 12/14/2026, whose order differs by country (owner, 2026-12-21). */
export const dateWords = (iso: string, now = new Date()) => {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) });
};

/** How long ago, in words for the last week: counted in calendar days, so last night is "yesterday" this morning. */
export const when = (iso: string, now = new Date()) => {
  const d = new Date(iso);
  const days = Math.round((noonOf(dayOf(now)).getTime() - noonOf(dayOf(d)).getTime()) / 86_400_000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? `${days} days ago` : dateWords(iso, now);
};

/** "today", "tomorrow", else "Monday 21 December". */
export function dayWords(day: string, now = new Date()): string {
  const t = dayOf(now), next = new Date(now);
  next.setDate(next.getDate() + 1);
  return day === t ? 'today' : day === dayOf(next) ? 'tomorrow' : longDay(day);
}

const plus = (day: string, n: number) => { const d = noonOf(day); d.setDate(d.getDate() + n); return dayOf(d); };

/** "Monday" */
export const weekdayOf = (day: string) => noonOf(day).toLocaleDateString('en-GB', { weekday: 'long' });

/** The first Monday from `today`, today included: the start date a new block suggests, since every week and every
    block after it starts on the same weekday (decision 2026-12-18-start-on-a-monday). */
export const nextMonday = (today: string) => plus(today, (8 - noonOf(today).getDay()) % 7);

/** The day nearest `today` (at most 3 days before or after) on the same weekday as `day`: a block restarted after
    a break keeps the weekday its weeks started on (decision 2026-12-18-start-on-a-monday). */
export function sameWeekdayNear(day: string, today: string): string {
  const ahead = (noonOf(day).getDay() - noonOf(today).getDay() + 7) % 7; // 0 to 6 days to the next one
  return plus(today, ahead <= 3 ? ahead : ahead - 7);
}
