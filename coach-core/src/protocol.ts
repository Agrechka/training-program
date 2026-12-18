// Ready-made blocks for advanced and elite climbers, by phase, climbing style and how many times a
// week you climb: the more climbing, the fewer exercises.
// Main exercises are fixed so they can progress week to week. Extras (slots with several options)
// are drawn at random when the block is created, preferring what the last block didn't have, and can
// be swapped one by one.
// Within a block the exercises never change.

import { catalogById, type CatalogExercise } from './catalog.ts';
import { canSwap, recommendedSwaps, type OwnExercise } from './swap.ts';
import type { Theme, Values } from './types.ts';

export type Climbing = 'bouldering' | 'sport' | 'both';
export const CLIMBING_LABEL: Record<Climbing, string> = { bouldering: 'Bouldering', sport: 'Sport climbing', both: 'Mix' };

/** Climbing sessions a week. */
export const CLIMB_MIN = 1;
export const CLIMB_MAX = 5;
export const CLIMB_DEFAULT = 3;

interface Slot {
  /** Catalog ids; one is drawn. */
  of: string[];
  /** Left out when climbing more often than this. */
  upTo: number;
  /** Sessions per week. */
  x: number;
  /** Changes to the recommended target for this phase. */
  target?: Values;
}
const slot = (upTo: number, of: string | string[], x = 1, target?: Values): Slot => ({ of: [of].flat(), upTo, x, target });

const HANGS = ['half-crimp-hang', 'open-hand-hang'];
const CORE = ['body-saw', 'leg-raise', 'front-lever'];
const PUSH = ['ring-dip', 'arnold-press'];
const CAMPUS = ['campus-ladder', 'campus-touch'];
const LEGS = ['pistol-squat', 'single-leg-deadlift', 'hamstring-curl', 'hamstring-bridge'];
const ONE_ARM = ['assisted-one-arm', 'one-arm-negative', 'offset-pull-up', 'lock-off', 'lower-and-hold', 'typewriter', 'archer-pull-up'];

/** Small exercises that keep shoulders and elbows healthy. */
const SHOULDERS = ['inverted-row', 'scapular-pull-up', 'one-arm-shrug', 'external-rotation', 'reverse-wrist-curl'];

const V = 'volume-bouldering', L = 'limit-bouldering', H = 'limit-routes', X4 = 'bouldering-4x4', P = 'boulder-project';
/** What someone can swap one for another. Only those in a phase's slots are drawn by the app. */
const SWAPS = [
  ['half-crimp-hang', 'open-hand-hang', 'finger-curl', 'block-pull', 'pinch-lift'],
  [X4, 'intervals-30-30', 'on-the-minute'],
  [...PUSH, 'push-up', 'bench-press', 'narrow-push-up', 'triceps-extension'],
  [...LEGS, 'split-squat', 'step-up', 'cossack-squat', 'calf-raise'],
  [...CORE, 'hollow-hold'],
  ['easy-run', 'steady-run', 'bike-ride', 'swimming', 'uphill-walk'],
];
const E = 'sport-session', B2B = 'back-to-back-routes', R = 'route-project';

interface Phase {
  weeks: number;
  /** How to arrange the week. */
  how: string;
  /**
   * Most important first: climbing n times a week takes the first n. Easy climbing is only for General
   * fitness; every other session is hard, so finger work drops out from 4 times a week (see `upTo`).
   */
  climbing: Record<Climbing, [string, string, string, string, string]>;
  before: Slot[];
  after: Slot[];
}

/** `before` (fingers and power, when fresh), then the climbing, then `after`. */
const BASE: Record<Exclude<Theme, 'custom'>, Phase> = {
  general: {
    weeks: 4,
    how: 'Lots of easy, clean climbing. Finish sessions feeling you could do more.',
    before: [slot(4, 'repeaters', 1, { sets: 2 })],
    climbing: { bouldering: [V, V, V, V, V], sport: [E, V, E, V, E], both: [V, E, V, E, V] },
    after: [
      slot(5, 'weighted-pull-up', 1, { sets: 3, reps: 5 }), slot(4, [...PUSH, 'push-up']), slot(3, LEGS), slot(5, [...CORE, 'hollow-hold']), slot(3, CORE),
      slot(2, SHOULDERS), slot(2, LEGS), slot(3, 'easy-run'), slot(5, 'mobility', 2),
    ],
  },
  strength: {
    weeks: 4,
    how: 'Hangs first, when fresh, on a climbing day. Keep full rest days between hard days. Stop when your power drops.',
    before: [slot(4, 'half-crimp-hang'), slot(3, 'open-hand-hang')],
    climbing: { bouldering: [L, L, L, L, L], sport: [H, L, H, L, H], both: [L, H, L, H, L] },
    after: [
      slot(5, 'weighted-pull-up'), slot(3, ONE_ARM), slot(4, PUSH), slot(3, LEGS), slot(4, CORE),
      slot(2, SHOULDERS), slot(2, LEGS), slot(2, CORE), slot(5, 'mobility', 2),
    ],
  },
  power: {
    weeks: 4,
    how: 'Fast and fresh: stop when you slow down. Never campus the day after hard climbing.',
    before: [slot(4, CAMPUS), slot(3, HANGS, 1, { sets: 2 })],
    climbing: { bouldering: [L, L, L, L, L], sport: [H, L, H, L, H], both: [L, H, L, H, L] },
    after: [
      slot(5, 'explosive-pull-up'), slot(4, PUSH), slot(4, CORE), slot(2, 'weighted-pull-up', 1, { sets: 3 }),
      slot(2, LEGS), slot(5, 'mobility', 2),
    ],
  },
  power_endurance: {
    weeks: 4,
    how: 'At least two days between the pumpy sessions. One hard session keeps your power.',
    before: [slot(4, 'repeaters')],
    climbing: { bouldering: [X4, L, X4, L, L], sport: [B2B, H, B2B, H, H], both: [X4, B2B, L, H, L] },
    after: [
      slot(5, 'weighted-pull-up', 1, { sets: 2 }), slot(4, CORE), slot(3, PUSH), slot(2, LEGS), slot(2, SHOULDERS),
      slot(5, 'mobility', 2),
    ],
  },
  performance: {
    weeks: 3,
    how: 'Your projects come first. Everything else is short, and dropped if you feel tired.',
    before: [slot(4, HANGS, 1, { sets: 1 })],
    climbing: { bouldering: [P, P, L, P, L], sport: [R, R, H, R, H], both: [P, R, L, H, P] },
    after: [slot(4, ['weighted-pull-up', 'explosive-pull-up'], 1, { sets: 2 }), slot(2, CORE), slot(2, PUSH), slot(5, 'mobility', 2)],
  },
};

/** A custom block starts empty; its swaps come from general fitness's lists. */
export const PHASES: Record<Theme, Phase> = {
  ...BASE,
  custom: { ...BASE.general, how: 'Add every exercise yourself: what, how often and how hard.', before: [], after: [],
    climbing: { bouldering: [V, V, V, V, V], sport: [E, V, E, V, E], both: [V, E, V, E, V] } },
};
/** Swaps for a custom block: general fitness's. */
const swapPhase = (t: Theme) => PHASES[t === 'custom' ? 'general' : t];

const ORDER: Theme[] = ['general', 'strength', 'power', 'power_endurance', 'performance'];
export const PHASE_ORDER: readonly Theme[] = ORDER;
/** Most boulders are too short to need it: only for long ones (10+ hard moves) or competitions. */
export const isOptional = (t: Theme, climbing?: string | null) => t === 'power_endurance' && climbing === 'bouldering';
/** Phases a training program can still add a block for: the same again or a later one. `last` is its latest block. */
export const openPhases = (last: Theme | null): Theme[] => ORDER.slice(last && last !== 'custom' ? ORDER.indexOf(last) : 0);
/** The latest phase of a program's blocks, oldest first: custom blocks don't count, so they never close a phase. */
export const lastPhase = (themes: readonly Theme[]): Theme | null => themes.filter((t) => t !== 'custom').at(-1) ?? null;
/** The suggested next phase (any open one may be chosen), or null after the last. */
export const nextPhase = (last: Theme | null, climbing?: string | null): Theme | null =>
  openPhases(last).find((t) => t !== last && !isOptional(t, climbing)) ?? null;

export interface ProtocolExercise {
  exercise: CatalogExercise;
  sessions_per_week: number;
  target: Values;
  /** Drawn at random from several options. */
  extra?: boolean;
}

export interface ProtocolOptions {
  /** Climbing sessions a week, 1 to 5. */
  sessions?: number;
  /** Catalog ids to prefer where they fit (when only the number of sessions changes), in the order they were planned. */
  keep?: Iterable<string>;
  /** Catalog ids to leave out when a slot has something else to offer. */
  avoid?: Iterable<string>;
  random?: () => number;
}

const swapsOf = (id: string) => SWAPS.find((g) => g.includes(id)) ?? [];

export type Swap<T> = { exercise: CatalogExercise; target: Values } | { own: T };

/**
 * What to put in place of an exercise when someone taps swap: the next of its kind that isn't in the
 * block yet, round and round. Recommended ones first, then those someone made (`mine`) with the same tags.
 * Null for the main exercises, which stay so they can progress.
 * `current`: a catalog id, or an exercise someone made. `inBlock`: catalog ids and ids of `mine`.
 */
export function swapFor<T extends OwnExercise>(theme: Theme, current: string | T, inBlock: Iterable<string>, mine: T[] = []): Swap<T> | null {
  const phase = swapPhase(theme);
  const used = new Set(inBlock);
  const slots = [...phase.before, ...phase.after];
  let all: string[];
  if (typeof current === 'string') {
    const its = slots.find((s) => s.of.includes(current) || s.of.some((o) => swapsOf(o).includes(current)));
    all = [...new Set([...(its?.of.includes(current) ? its.of : []), ...swapsOf(current)])];
    if (all.length < 2) return null;
    all.push(...mine.filter((m) => canSwap(catalogById(current), m)).map((m) => m.id));
  } else {
    const others = mine.filter((m) => m.id === current.id || canSwap(current, m)).map((m) => m.id);
    all = [...recommendedSwaps(current, theme).map((c) => c.id), ...others];
  }
  const i = all.indexOf(typeof current === 'string' ? current : current.id);
  const next = [...all.slice(i + 1), ...all.slice(0, Math.max(i, 0))].find((o) => !used.has(o));
  if (i < 0 || !next) return null;
  const own = mine.find((m) => m.id === next);
  if (own) return { own };
  const exercise = catalogById(next);
  const its = slots.find((s) => s.of.includes(next) || s.of.some((o) => swapsOf(o).includes(next)));
  return { exercise, target: { ...exercise.target, ...its?.target } };
}

export function buildProtocol(theme: Theme, climbing: Climbing, o: ProtocolOptions = {}): ProtocolExercise[] {
  const n = Math.min(CLIMB_MAX, Math.max(CLIMB_MIN, Math.round(o.sessions ?? CLIMB_DEFAULT)));
  const keep = new Set(o.keep);
  const avoid = new Set(o.avoid);
  const random = o.random ?? Math.random;
  const phase = PHASES[theme];

  const sessions = phase.climbing[climbing].slice(0, n);
  const climbs = [...new Set(sessions)].map((id) => slot(CLIMB_MAX, id, sessions.filter((s) => s === id).length));

  const used = new Set<string>();
  const slots = [...phase.before, ...climbs, ...phase.after].filter((s) => n <= s.upTo);
  const planned = new Set(slots.flatMap((s) => s.of));
  return slots.map(({ of, x, target }) => {
    const free = of.filter((id) => !used.has(id));
    const swapped = of.flatMap(swapsOf).filter((id) => !planned.has(id) && !used.has(id));
    // What was there first stays, swapped in or not: more climbing and back gives the same block.
    const kept = [...keep].find((id) => free.includes(id) || swapped.includes(id));
    const pool = [kept ? [kept] : [], free.filter((id) => !avoid.has(id)), free].find((p) => p.length)!;
    const exercise = catalogById(pool[Math.floor(random() * pool.length)]);
    used.add(exercise.id);
    return { exercise, sessions_per_week: x, target: { ...exercise.target, ...target }, extra: of.length > 1 };
  });
}
