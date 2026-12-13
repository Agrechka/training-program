// Ready-made blocks for advanced and elite climbers: one per phase and climbing style.
// Main exercises are fixed so they can progress week to week; the slots with several options are
// drawn at random when the block is created, preferring what the last block didn't have.
// Within a block the exercises never change.

import { catalogById, type CatalogExercise } from './catalog.ts';
import type { Theme, Values } from './types.ts';

export type Climbing = 'bouldering' | 'sport' | 'both';
export const CLIMBING_LABEL: Record<Climbing, string> = { bouldering: 'Bouldering', sport: 'Sport climbing', both: 'Both' };

interface Slot {
  /** Catalog ids; one is drawn. */
  of: string[];
  /** Sessions per week. */
  x: number;
  /** Changes to the recommended target for this phase. */
  target?: Values;
}
const slot = (of: string | string[], x = 1, target?: Values): Slot => ({ of: [of].flat(), x, target });

const HANGS = ['half-crimp-hang', 'open-hand-hang'];
const CORE = ['body-saw', 'leg-raise', 'front-lever'];
const PUSH = ['ring-dip', 'arnold-press'];
const CAMPUS = ['campus-ladder', 'campus-touch'];
const LEGS = ['pistol-squat', 'single-leg-deadlift', 'hamstring-curl'];
const ONE_ARM = ['assisted-one-arm', 'one-arm-negative', 'offset-pull-up', 'lock-off', 'lower-and-hold', 'typewriter'];

interface Phase {
  weeks: number;
  /** How to arrange the week. */
  how: string;
  climbing: Record<Climbing, Slot[]>;
  before: Slot[];
  after: Slot[];
}

/** `before` (fingers and power, when fresh), then the climbing, then `after`. */
export const PHASES: Record<Theme, Phase> = {
  general: {
    weeks: 4,
    how: 'Lots of easy, clean climbing. Finish sessions feeling you could do more.',
    before: [slot('repeaters', 1, { sets: 2 })],
    climbing: {
      bouldering: [slot('volume-bouldering', 3)],
      sport: [slot('easy-mileage', 2), slot('volume-bouldering')],
      both: [slot('volume-bouldering', 2), slot('easy-mileage')],
    },
    after: [slot('weighted-pull-up', 1, { sets: 3, reps: 5 }), slot(PUSH), slot(LEGS), slot(CORE, 2), slot('easy-run'), slot('mobility', 2)],
  },
  strength: {
    weeks: 4,
    how: 'Hangs first, when fresh. Two days between finger sessions. Rest fully between sets.',
    before: [slot('half-crimp-hang'), slot('open-hand-hang')],
    climbing: {
      bouldering: [slot('limit-bouldering'), slot('volume-bouldering')],
      sport: [slot('limit-bouldering'), slot('easy-mileage')],
      both: [slot('limit-bouldering'), slot('easy-mileage')],
    },
    after: [slot('weighted-pull-up'), slot(ONE_ARM), slot(PUSH), slot(LEGS), slot(CORE), slot('mobility', 2)],
  },
  power: {
    weeks: 4,
    how: 'Fast and fresh: stop when you slow down. Never campus the day after hard climbing.',
    before: [slot(CAMPUS), slot(HANGS, 1, { sets: 2 })],
    climbing: {
      bouldering: [slot('limit-bouldering', 2), slot('volume-bouldering')],
      sport: [slot('limit-bouldering'), slot('route-project'), slot('easy-mileage')],
      both: [slot('limit-bouldering', 2), slot('easy-mileage')],
    },
    after: [slot('explosive-pull-up'), slot(PUSH), slot(CORE), slot('mobility', 2)],
  },
  power_endurance: {
    weeks: 4,
    how: 'At least two days between the pumpy sessions. One hard session keeps your power.',
    before: [slot('repeaters')],
    climbing: {
      bouldering: [slot('bouldering-4x4', 2), slot('limit-bouldering')],
      sport: [slot('back-to-back-routes', 2), slot('limit-bouldering')],
      both: [slot('bouldering-4x4'), slot('back-to-back-routes'), slot('limit-bouldering')],
    },
    after: [slot('weighted-pull-up', 1, { sets: 2 }), slot(CORE), slot('mobility', 2)],
  },
  performance: {
    weeks: 3,
    how: 'Your projects come first. Everything else is short, and dropped if you feel tired.',
    before: [slot(HANGS, 1, { sets: 1 })],
    climbing: {
      bouldering: [slot('boulder-project', 2)],
      sport: [slot('route-project', 2)],
      both: [slot('boulder-project'), slot('route-project')],
    },
    after: [slot(['weighted-pull-up', 'explosive-pull-up'], 1, { sets: 2 }), slot('mobility', 2)],
  },
};

const ORDER: Theme[] = ['general', 'strength', 'power', 'power_endurance', 'performance'];
export const PHASE_ORDER: readonly Theme[] = ORDER;
export const nextPhase = (t: Theme): Theme => ORDER[(ORDER.indexOf(t) + 1) % ORDER.length];

export interface ProtocolExercise {
  exercise: CatalogExercise;
  sessions_per_week: number;
  target: Values;
}

/** avoid: catalog ids to leave out when a slot has something else to offer. */
export function buildProtocol(
  theme: Theme, climbing: Climbing, avoid: Iterable<string> = [], random: () => number = Math.random,
): ProtocolExercise[] {
  const phase = PHASES[theme];
  const skip = new Set(avoid);
  return [...phase.before, ...phase.climbing[climbing], ...phase.after].map(({ of, x, target }) => {
    const fresh = of.filter((id) => !skip.has(id));
    const pool = fresh.length ? fresh : of;
    const exercise = catalogById(pool[Math.floor(random() * pool.length)]);
    return { exercise, sessions_per_week: x, target: { ...exercise.target, ...target } };
  });
}
