// The line under "Welcome back": one a day, the same for everyone, until all have been shown once.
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

/** Today's line. The list loads on its own, so it doesn't slow down the first screen. */
export const todaysQuote = async (): Promise<string | null> =>
  quoteOn((await import('./quotes.json')).default as string[], dayNumber());
