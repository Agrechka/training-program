import { EXERCISE_ICONS } from './icons.ts';

export const COLORS = ['red', 'blue', 'yellow', 'green'] as const;
export type Color = (typeof COLORS)[number];
export interface Look {
  icon?: string | null; color?: string | null; type?: string | null; movement_key?: string | null; discipline?: string | null;
}

const BY_KEY: Record<string, [string, Color]> = {
  'weighted-pullup': ['weighted-pull-up', 'yellow'],
  running: ['run', 'red'],
  stretching: ['stretching', 'green'],
};
const BY_TYPE: Record<string, [string, Color]> = {
  HANG: ['hang', 'blue'], REPS: ['barbell', 'yellow'], TIMED: ['stopwatch', 'green'], SESSION: ['bouldering', 'red'],
};

/** The chosen icon and colour, or a sensible default for the exercise. Always a known icon. */
export function lookOf(e: Look): { icon: string; color: Color } {
  const [icon, color] = BY_KEY[e.movement_key ?? '']
    ?? (e.discipline === 'rope' ? ['rope-climbing', 'blue'] as const : BY_TYPE[e.type ?? ''] ?? BY_TYPE.REPS);
  return {
    icon: e.icon && Object.hasOwn(EXERCISE_ICONS, e.icon) ? e.icon : icon,
    color: COLORS.includes(e.color as Color) ? (e.color as Color) : color,
  };
}
