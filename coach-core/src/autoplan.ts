// Plans a week: which day each session goes on, and its place in the day, following the block's
// planning tips (guide.ts). Each call can give another good week: it tries many, keeps the best ones,
// and picks one of them that differs from the current plan.

import { LIMITS } from './limits.ts';
import { groupOf, type Sortable } from './order.ts';
import type { Theme } from './types.ts';

/** What a session is, for planning. */
export type Role = 'campus' | 'hang' | 'project' | 'limit' | 'pumpy' | 'easy' | 'strength' | 'other' | 'mobility' | 'cardio';

const PROJECT = ['boulder-project', 'route-project'];
const PUMPY = ['bouldering-4x4', 'back-to-back-routes', 'climbing-intervals-30-30', 'boulders-on-the-minute'];
const EASY = ['volume-bouldering', 'sport-climbing-session', 'no-pressure-climbing'];

export function roleOf(e: Sortable): Role {
  const key = e.movement_key ?? '';
  const tags = e.focus ?? [];
  switch (groupOf(e)) {
    case 'climbing':
      if (PROJECT.includes(key)) return 'project';
      if (PUMPY.includes(key)) return 'pumpy';
      if (EASY.includes(key)) return 'easy';
      if (tags.length && !tags.some((t) => t === 'power' || t === 'strength')) return tags.includes('power_endurance') ? 'pumpy' : 'easy';
      return 'limit';
    case 'fingers':
      if (e.type === 'HANG') return 'hang';
      if (key.startsWith('campus') || (tags.includes('power') && tags.includes('fingers'))) return 'campus';
      return tags.includes('fingers') && !tags.includes('pull') ? 'hang' : 'strength';
    case 'body': return 'strength';
    case 'mobility': return 'mobility';
    case 'cardio': return 'cardio';
    default: return 'other';
  }
}

/** Their order in a day: campus and hangs warm-up-fresh before climbing, strength after it, mobility and cardio last. */
const IN_DAY: Record<Role, number> = { campus: 0, hang: 1, project: 2, limit: 2, pumpy: 3, easy: 4, strength: 5, other: 6, mobility: 7, cardio: 8 };
/** Who is placed first: the days are built around the climbing. */
const FIRST: Record<Role, number> = { project: 0, limit: 1, pumpy: 1, campus: 2, hang: 3, strength: 4, easy: 5, other: 6, cardio: 7, mobility: 8 };
const HARD: Role[] = ['project', 'limit', 'pumpy'];
const CLIMB: Role[] = ['project', 'limit', 'pumpy', 'easy'];

export interface PlanItem {
  id: string;
  exercise_id: string;
  minutes: number;
  role: Role;
  /** Its usual place, for a stable order between sessions of the same kind. */
  rank: number;
  /** Done: it stays where it is (0 to 6 in the week's order). */
  fixed?: number;
}
export interface PlanInput {
  theme: Theme | 'deload';
  items: PlanItem[];
  /** The days still to plan, 0 to 6 in the week's order (day 1 is 0). */
  open: number[];
  /** The current plan, by id: to give another one. */
  current?: Record<string, number | null>;
  random?: () => number;
}

type Days = Map<string, number>;

/** How far a plan is from the block's tips: 0 is perfect. */
export function costOf(theme: PlanInput['theme'], items: PlanItem[], days: Days): number {
  const on = (d: number) => items.filter((i) => days.get(i.id) === d);
  const has = (d: number, roles: Role[]) => on(d).some((i) => roles.includes(i.role));
  const hard = (d: number) => has(d, HARD);
  const climb = (d: number) => has(d, CLIMB);
  const daysOf = (role: Role) => items.filter((i) => i.role === role && days.has(i.id)).map((i) => days.get(i.id)!).sort((a, b) => a - b);
  /** Days closer than `gap` to the one before. */
  const closer = (list: number[], gap: number) => list.slice(1).filter((d, k) => d - list[k] < gap).length;
  /** The same, for days with any of these: two of them on one day count once. */
  const apart = (roles: Role[], gap: number) => closer([...new Set(roles.flatMap(daysOf))].sort((a, b) => a - b), gap);
  let cost = 0;

  for (let d = 0; d < 7; d++) {
    const here = on(d);
    // The same exercise twice in a day.
    cost += 50 * (here.length - new Set(here.map((i) => i.exercise_id)).size);
    // Long days: spread the time.
    cost += (here.reduce((n, i) => n + i.minutes, 0) / 60) ** 2;
    if (hard(d) && has(d, ['cardio'])) cost += 3;
    // One climbing session a day.
    cost += 15 * Math.max(0, here.filter((i) => CLIMB.includes(i.role)).length - 1);
  }
  // The same exercise on two days in a row, for what tires.
  for (const i of items) for (const j of items) {
    if (i.id < j.id && i.exercise_id === j.exercise_id && !['mobility', 'cardio', 'easy'].includes(i.role) && Math.abs(days.get(i.id)! - days.get(j.id)!) === 1) cost += 5;
  }
  // At least one full rest day.
  const rest = [0, 1, 2, 3, 4, 5, 6].filter((d) => !on(d).length).length;
  if (!rest) cost += theme === 'general' || theme === 'custom' ? 15 : 8;
  // Two hang sessions at least two days apart.
  cost += 12 * closer(daysOf('hang'), LIMITS.plan.hangs);

  const each = (role: Role, f: (d: number) => number) => { for (const d of daysOf(role)) cost += f(d); };
  switch (theme) {
    case 'general':
    case 'custom':
    case 'deload':
      each('hang', (d) => (climb(d) ? 0 : 6));
      break;
    case 'strength':
      cost += 20 * apart(['limit', 'project', 'pumpy'], LIMITS.plan.hardDays);
      each('hang', (d) => (hard(d) ? 0 : 15));
      each('strength', (d) => (hard(d + 1) && !hard(d) ? 12 : hard(d) ? 0 : 4));
      break;
    case 'power':
      cost += 20 * apart(['limit', 'project', 'campus'], LIMITS.plan.hardDays);
      each('limit', (d) => (d > 0 && on(d - 1).some((i) => i.role !== 'mobility') ? 8 : 0));
      each('campus', (d) => (climb(d) ? 0 : 6) + (hard(d - 1) ? 20 : 0) + (has(d, ['hang']) ? 15 : 0));
      break;
    case 'power_endurance':
      cost += 20 * closer(daysOf('pumpy'), LIMITS.plan.pumpy);
      each('limit', (d) => (has(d - 1, ['pumpy']) ? 12 : 0) + (has(d, ['pumpy']) ? 15 : 0));
      each('hang', (d) => (has(d, ['pumpy']) ? 20 : 0));
      each('pumpy', (d) => 10 * on(d + 1).filter((i) => !['mobility', 'cardio'].includes(i.role)).length);
      break;
    case 'performance':
      cost += 10 * closer(daysOf('project'), LIMITS.plan.projects);
      each('project', (d) => 15 * on(d - 1).filter((i) => i.role !== 'mobility').length);
      each('strength', (d) => (has(d + 2, ['project']) ? 6 : 0));
      break;
  }
  return cost;
}

const keyOf = (items: PlanItem[], days: Days) => items.map((i) => days.get(i.id)).join(',');

/** A new plan: the day (0 to 6 in the week's order) and the place in the day of every session. */
export function autoplan({ theme, items, open, current = {}, random = Math.random }: PlanInput): Record<string, { day: number; order: number }> {
  const free = items.filter((i) => i.fixed == null);
  const tries = new Map<string, { days: Days; cost: number }>();
  if (open.length) for (let t = 0; t < 120; t++) {
    const days: Days = new Map(items.filter((i) => i.fixed != null).map((i) => [i.id, i.fixed!]));
    const order = free.map((i) => ({ i, r: random() })).sort((a, b) => FIRST[a.i.role] - FIRST[b.i.role] || a.r - b.r).map((x) => x.i);
    for (const i of order) {
      // Each day's cost with what is placed so far; one of the cheapest, by chance.
      const placed = items.filter((x) => days.has(x.id) || x === i);
      const costs = open.map((d) => { days.set(i.id, d); return costOf(theme, placed, days); });
      const best = Math.min(...costs);
      const good = open.filter((_, k) => costs[k] <= best + 2);
      days.set(i.id, good[Math.floor(random() * good.length)]);
    }
    // Then better, one move at a time.
    for (let pass = 0; pass < 2; pass++) for (const i of order) {
      let cost = costOf(theme, items, days);
      for (const d of open) {
        const was = days.get(i.id)!;
        days.set(i.id, d);
        const c = costOf(theme, items, days);
        if (c < cost - 1e-9) cost = c; else days.set(i.id, was);
      }
    }
    tries.set(keyOf(items, days), { days, cost: costOf(theme, items, days) });
  }
  const all = [...tries.values()];
  const best = Math.min(...all.map((x) => x.cost));
  const now = items.map((i) => current[i.id] ?? null).join(',');
  const good = all.filter((x) => x.cost <= best + 3);
  const other = good.filter((x) => keyOf(items, x.days) !== now);
  const pick = (other.length ? other : good)[Math.floor(random() * (other.length ? other : good).length)];
  const days: Days = pick?.days ?? new Map(items.filter((i) => i.fixed != null).map((i) => [i.id, i.fixed!]));

  const out: Record<string, { day: number; order: number }> = {};
  for (let d = 0; d < 7; d++) {
    items.filter((i) => days.get(i.id) === d)
      .sort((a, b) => IN_DAY[a.role] - IN_DAY[b.role] || a.rank - b.rank)
      .forEach((i, order) => (out[i.id] = { day: d, order }));
  }
  return out;
}

