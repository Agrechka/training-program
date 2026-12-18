// What each block is for and how to plan its weeks, for the athlete. The progression lines come
// from the rules table, so they always say what the app really suggests.

import { LIMITS, TABLE, type Step, stepFor } from './limits.ts';
import type { Theme } from './types.ts';

export interface Guide {
  /** What the block is for. */
  aim: string;
  /** How to arrange the days. */
  plan: string[];
  /** One way to do it, with three climbing days. */
  example: [day: string, what: string][];
  /** How it should feel, and when to stop. */
  feel: string;
  avoid: string;
  /** When to move on. */
  next: string;
}

export const GUIDE: Record<Theme, Guide> = {
  custom: {
    aim: 'Complete flexibility: a block you build yourself, for a trip, a season, or anything the other blocks don’t fit. It starts empty and you choose every exercise, how often and how hard. It ends with a deload week like the others, and doesn’t change which phases you can choose next.',
    plan: [
      'Place your hardest sessions first, with a rest or easy day between them.',
      'Hang at the start of a climbing day, after a full warm-up.',
      'Keep at least one full rest day.',
    ],
    example: [],
    feel: 'Whatever you planned it for. If you are still tired the next day, do less.',
    avoid: 'Doing a little of everything at full effort. Pick what the block is for.',
    next: 'Move on when you’ve done what you built it for.',
  },
  general: {
    aim: 'The base for everything after it: lots of easy climbing, all-round strength, and fingers, elbows and shoulders that are used to regular work.',
    plan: [
      'Spread your climbing over the week. Two climbing days in a row are fine, because the climbing is easy.',
      'Hang at the start of a climbing day, after a full warm-up.',
      'Do strength exercises after climbing, or on a day without climbing.',
      'Keep at least one full rest day.',
    ],
    example: [['Monday', 'Hangs, easy climbing, pull-ups'], ['Wednesday', 'Easy climbing, core'], ['Friday', 'Push and leg exercises, mobility'], ['Saturday', 'Easy climbing, mobility']],
    feel: 'Comfortable. Finish each session feeling you could do more. If you are still tired the next day, do less.',
    avoid: 'Turning easy days into hard ones. Save your limit for the next blocks.',
    next: 'Move on when the weeks feel easy and nothing hurts.',
  },
  strength: {
    aim: 'Raises your maximum: stronger fingers, stronger pulling, and harder single moves. Power and endurance build on this.',
    plan: [
      'Place your hard climbing days first, with a rest or easy day between them.',
      'Hang right before hard climbing on the same day. That keeps the other days free for your fingers to recover.',
      'If you have two hang sessions, leave at least two days between them.',
      'Do pull-ups and other strength work after climbing on a hard day, not on the day before one.',
      'Mobility fits any day.',
    ],
    example: [['Monday', 'Half-crimp hangs, limit climbing, pull-ups'], ['Tuesday', 'Mobility'], ['Wednesday', 'Limit climbing, core'], ['Saturday', 'Open-hand hangs, limit climbing, push'], ['Sunday', 'Mobility']],
    feel: 'Hard but never pumped. Rest until you feel fresh before every try, often 3 minutes or more. Stop when you can no longer do moves you did earlier.',
    avoid: 'Many tries with short rests. That trains endurance and tires your fingers without making you stronger.',
    next: 'Move on when your weights stop going up for two weeks, or repeat the block if strength is what holds you back.',
  },
  power: {
    aim: 'Turns your strength into speed: explosive moves, catching holds quickly, and coordination on steep ground.',
    plan: [
      'Be rested before every power day. Put it after a rest day.',
      'Do campus or explosive exercises first, before climbing.',
      'Never campus the day after hard climbing.',
      'Keep hangs on a different day from campus work.',
      'Keep strength exercises short. They only maintain what you have.',
    ],
    example: [['Monday', 'Campus, limit climbing'], ['Wednesday', 'Limit climbing, explosive pull-ups, push'], ['Saturday', 'Hangs, limit climbing, core'], ['Sunday', 'Mobility']],
    feel: 'Fast and sharp. Few tries, long rests. The moment you get slower, the session is over, even if you feel you could go on.',
    avoid: 'Campusing when tired or with sore fingers or elbows. Leave it out that week.',
    next: 'Move on after 3 or 4 weeks. Power rises quickly, and the fatigue does too.',
  },
  power_endurance: {
    aim: 'Lets you do many hard moves in a row and recover on poor rests. It matters for routes, and for long boulders or competitions.',
    plan: [
      'Place the pumpy sessions first (4×4s or back-to-back routes), with at least two days between them.',
      'Put your limit session on a day when you are rested. It keeps your strength and power.',
      'Do hangs before a limit session or on their own, never after a pumpy one.',
      'Take a rest or mobility day after each pumpy session.',
    ],
    example: [['Monday', 'Pumpy session, core'], ['Wednesday', 'Hangs, limit climbing, pull-ups'], ['Friday', 'Pumpy session'], ['Saturday', 'Mobility'], ['Sunday', 'Rest']],
    feel: 'Pumped, but still climbing well. Choose climbs you can finish with good technique. If you fall in the first rounds, make them easier.',
    avoid: 'Adding more pumpy sessions. Two a week is enough, and more will cost you strength.',
    next: 'Move on after 3 or 4 weeks, close to your trip, competition or project season.',
  },
  performance: {
    aim: 'This is when you go for your goal. Training only keeps you sharp, so that you arrive fresh on your project.',
    plan: [
      'Place your project days first, on the best days for conditions and partners.',
      'Take one or two rest days before each important project day.',
      'Put the short strength work at least two days before a project day, or right after one.',
      'If you are tired, drop the extra exercises first, never the rest days.',
    ],
    example: [['Tuesday', 'Short hangs, limit climbing, pull-ups'], ['Wednesday', 'Mobility'], ['Thursday', 'Rest'], ['Friday', 'Project day'], ['Sunday', 'Project day']],
    feel: 'Fresh and a little restless. A few very good tries are worth more than many tired ones.',
    avoid: 'Trying to get stronger now. New training makes you tired before it makes you better.',
    next: 'Stay here while you are climbing well. When you reach your goal or feel flat, end the training program and start a new one.',
  },
};

const say = (s: Step) =>
  s.kind === 'hold' ? 'same again' : `${s.delta > 0 ? '+' : '−'}${Math.abs(s.delta)} ${s.kind === 'kg' ? 'kg' : Math.abs(s.delta) === 1 ? s.kind.slice(0, -1) : s.kind}`;

/** What the app suggests for next week, by how hard this week was. RPEs with the same steps share a row. */
export function progression(theme: Theme): { when: string; lifts: string; hangs: string }[] {
  const { easyMax } = LIMITS.rpe, rows: { from: number; to: number; lifts: string; hangs: string }[] = [];
  for (let rpe = easyMax; rpe <= 10; rpe++) {
    const lifts = say(stepFor(theme, 'REPS', rpe, false)), hangs = say(stepFor(theme, 'HANG', rpe, true)), last = rows.at(-1);
    if (last?.lifts === lifts && last.hangs === hangs) last.to = rpe;
    else rows.push({ from: rpe, to: rpe, lifts, hangs });
  }
  const { REPS, HANG } = TABLE[theme];
  return [
    ...rows.map(({ from, to, ...r }) => ({ when: from === easyMax ? `RPE ${to} or less` : `RPE ${from === to ? from : `${from}–${to}`}`, ...r })),
    { when: 'Some sets missed', lifts: 'weight that worked', hangs: 'weight that worked' },
    { when: 'All sets missed', lifts: say(REPS.backoff), hangs: say(HANG.backoff) },
  ];
}
