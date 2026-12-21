// Sizes a short text so its lines fill the width evenly, changing the size as little as possible.

/** The usual size, and how far it may go. */
export const SIZE = { usual: 15, min: 13, max: 18 };
/** Lines at least this full are full enough. */
const FULL = 0.92;
/** Each px away from the usual size must fill the emptiest line by this much more. */
const PER_PX = 0.03;

export interface Fit { size: number; lines: string[] }

/** The most even way to break the words over as few lines as fit. `width` of each word and the space, and the room, in the same unit. */
function breakEvenly(widths: number[], space: number, room: number): number[][] | null {
  // best[i]: for the words from i on, the fewest lines, then the least uneven.
  const n = widths.length, best: { lines: number; cost: number; end: number }[] = Array(n + 1);
  best[n] = { lines: 0, cost: 0, end: n };
  for (let i = n - 1; i >= 0; i--) {
    let line = -space;
    for (let j = i; j < n; j++) {
      line += space + widths[j];
      if (line > room) break;
      const rest = best[j + 1];
      if (!rest) continue;
      const o = { lines: rest.lines + 1, cost: rest.cost + (room - line) ** 2, end: j + 1 };
      if (!best[i] || o.lines < best[i].lines || (o.lines === best[i].lines && o.cost < best[i].cost)) best[i] = o;
    }
  }
  if (!best[0]) return null; // a word wider than the room
  const out: number[][] = [];
  for (let i = 0; i < n; i = best[i].end) out.push(Array.from({ length: best[i].end - i }, (_, k) => i + k));
  return out;
}

/** `measure`: the width of a text at 1 px. Null: leave it to the browser, also when it fits on one line as it is. */
export function fitText(text: string, room: number, measure: (s: string) => number): Fit | null {
  const words = text.trim().split(/\s+/), widths = words.map(measure), space = measure(' ');
  const wide = (line: number[]) => line.reduce((sum, i) => sum + widths[i], 0) + space * (line.length - 1);
  if (!(room > 0) || wide(words.map((_, i) => i)) * SIZE.usual <= room) return null;
  let best: (Fit & { score: number }) | null = null;
  for (let size = SIZE.min; size <= SIZE.max; size += 0.25) {
    const lines = breakEvenly(widths, space, room / size);
    if (!lines) continue;
    const emptiest = Math.min(...lines.map((l) => (wide(l) * size) / room));
    const score = Math.max(0, FULL - emptiest) + PER_PX * Math.abs(size - SIZE.usual);
    if (!best || score < best.score) best = { size, score, lines: lines.map((l) => l.map((i) => words[i]).join(' ')) };
  }
  return best && { size: best.size, lines: best.lines };
}

/** Some browsers draw text a little wider than it measures (Chromium on Linux rounds each letter's width at small
    sizes): if the widest line drawn is wider than the room, the size that makes it fit, rounded down to 0.25 px. */
export function shrinkToFit(size: number, room: number, widest: number): number {
  return widest > room ? Math.floor(((size * room) / widest) * 4) / 4 : size;
}

/** Svelte action on the text's box: after it's drawn, and whenever the box resizes, shrinks it if a line came out
    wider than the box. `fit` changes with each new fit, so it's checked again. */
export function keepInside(node: HTMLElement, fit: Fit | null) {
  let size = fit?.size;
  const width = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; };
  const check = () => {
    if (!size) return void node.style.removeProperty('font-size');
    // Measured again after each step: the rounding doesn't scale evenly with the size, so one step can fall a little short.
    for (let now = size, tries = 0; tries < 8; tries++) {
      node.style.fontSize = `${now}px`;
      const widest = Math.max(0, ...[...node.querySelectorAll('.line')].map(width));
      const next = Math.min(shrinkToFit(now, node.clientWidth, widest), widest > node.clientWidth ? now - 0.25 : now);
      if (next === now) break;
      now = next;
    }
  };
  check();
  const watch = new ResizeObserver(check);
  watch.observe(node);
  return { update: (f: Fit | null) => { size = f?.size; check(); }, destroy: () => watch.disconnect() };
}
