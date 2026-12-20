// The line under "Welcome back": one a day, the same for everyone, until all have been shown once.
// On 24, 25 and 31 December, 1 January and Easter Sunday, the day's own line in holiday-quotes.json takes its place.
// The lines live in quotes.json, written and judged by the agents in .claude/agents.

/** Days since 1 January 1970 in the phone's own time zone, so the line changes at local midnight. */
export const dayNumber = (d = new Date()): number =>
  Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** Steps through the list in a shuffled-looking order that shows every line once before repeating. */
export const quoteOn = (lines: readonly string[], day: number): string | null => {
  const n = lines.length;
  if (!n) return null;
  let step = 263; // jumps far, so lines written on the same theme don't follow each other
  while (n > 1 && gcd(step, n) !== 1) step++;
  return lines[(((day * step) % n) + n) % n];
};

export type Holiday = 'christmasEve' | 'christmas' | 'newYearsEve' | 'newYear' | 'easter';
export type HolidayLines = Partial<Record<Holiday, string>>;

/** Easter Sunday (Western calendar) as [month 1-12, day]: the anonymous Gregorian method. */
export const easterOf = (year: number): [number, number] => {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return [Math.floor(n / 31), (n % 31) + 1];
};

/** The holiday on this day, in the phone's own time zone. */
export const holidayOn = (d: Date): Holiday | null => {
  const month = d.getMonth() + 1, day = d.getDate();
  if (month === 12 && day === 24) return 'christmasEve';
  if (month === 12 && day === 25) return 'christmas';
  if (month === 12 && day === 31) return 'newYearsEve';
  if (month === 1 && day === 1) return 'newYear';
  const [em, ed] = easterOf(d.getFullYear());
  return month === em && day === ed ? 'easter' : null;
};

/** The line for a date: the holiday's own, the same every year, or else the list's. */
export const lineFor = (lines: readonly string[], holidays: HolidayLines, d = new Date()): string | null => {
  const h = holidayOn(d);
  return (h && holidays[h]) || quoteOn(lines, dayNumber(d));
};

/** Today's line. The lists load on their own, so they don't slow down the first screen. */
export const todaysQuote = async (): Promise<string | null> => {
  const [lines, holidays] = await Promise.all([import('./quotes.json'), import('./holiday-quotes.json')]);
  return lineFor(lines.default as string[], holidays.default as HolidayLines);
};
