// Exercises offered to everyone. Only entries the athlete has approved belong here.
// Identity (movement_key + type + grip) must stay stable: it links people's history.

import type { ExType, Values } from './types.ts';

export const FOCUS = [
  'strength', 'power', 'power_endurance', 'endurance', 'fingers', 'pull', 'push', 'core', 'legs', 'mobility', 'cardio', 'general',
] as const;
export type Focus = (typeof FOCUS)[number];
export const FOCUS_LABEL: Record<Focus, string> = {
  strength: 'Strength', power: 'Power', power_endurance: 'Power endurance', endurance: 'Endurance', fingers: 'Fingers',
  pull: 'Pull', push: 'Push', core: 'Core', legs: 'Legs', mobility: 'Mobility', cardio: 'Cardio', general: 'General fitness',
};

export interface CatalogExercise {
  name: string;
  movement_key: string;
  type: ExType;
  grip: string | null;
  discipline: string | null;
  focus: Focus[];
  icon: string;
  color: 'red' | 'blue' | 'yellow' | 'green';
  /** Recommended effort. */
  rpe: number;
  target: Values;
  /** false when progress isn't added weight (e.g. a thinner band): the rules would give wrong advice. */
  coach: boolean;
  description: string;
}

const maxHang = { sets: 3, reps_per_set: 3, on_s: 7, off_s: 53, added_kg: 0, edge_mm: 20 };
const hangText = (grip: string) =>
  `RPE 8 · 3 sets of 3 hangs · 7 s each\nStop about 3 s before you would fall.\nRest 53 s between hangs, 3–5 min between sets.\n\n${grip}\n\nToo easy? Add weight or use a smaller edge.\nToo hard? Use a bigger edge.`;

export const CATALOG: CatalogExercise[] = [
  {
    name: 'Half-crimp max dead hangs', movement_key: 'max-hang', type: 'HANG', grip: 'half_crimp', discipline: null,
    focus: ['fingers', 'strength'], icon: 'half-crimp', color: 'blue', rpe: 8, target: maxHang, coach: true,
    description: hangText('Middle finger joints at about 90°, thumb off, shoulders engaged.'),
  },
  {
    name: 'Open-hand max dead hangs', movement_key: 'max-hang', type: 'HANG', grip: 'open_hand', discipline: null,
    focus: ['fingers', 'strength'], icon: 'open-hand', color: 'green', rpe: 8, target: maxHang, coach: true,
    description: hangText('Fingers open and relaxed over the edge, thumb off, shoulders engaged.'),
  },
  {
    name: 'Assisted 1-arm pull-ups', movement_key: 'assisted-one-arm-pull-up', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'strength'], icon: 'band-pull-up', color: 'yellow', rpe: 8, target: { sets: 3, reps: 3 }, coach: false,
    description:
      'RPE 8 · 3 sets of 3 reps per arm\nRest 3 min between sets.\n\nOne hand on the bar, the other holding a rubber band looped over it. Start from an engaged shoulder and lower slowly.\n\nToo easy? Hold the band lower or use a thinner one.\nToo hard? Use a thicker band.',
  },
];
