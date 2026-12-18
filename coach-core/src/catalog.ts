// Exercises offered to everyone. Only entries the athlete has approved belong here.
// Identity (movement_key + type + grip) must stay stable: it links people's history.

import type { Group } from './order.ts';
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
  /** Used by the protocols. */
  id: string;
  /** One line for lists. */
  short: string;
  name: string;
  movement_key: string;
  type: ExType;
  grip: string | null;
  discipline: string | null;
  focus: Focus[];
  icon: string;
  /** Only when the tags don't name a body part. */
  group?: Group;
  /** Recommended effort. */
  /** Null: it depends on the block (AIM in limits.ts). */
  rpe: number | null;
  target: Values;
  /** false when progress isn't added weight (e.g. a thinner band): the rules would give wrong advice. */
  coach: boolean;
  description: string;
}

// Full rest between single hangs: with short rests these would be repeaters.
const maxHang = { sets: 3, reps_per_set: 3, on_s: 7, off_s: 180, added_kg: 0, edge_mm: 20 };
const hangText = (grip: string) =>
  `3 sets of 3 hangs · 7 s each\nRest 3 min after every hang.\n\n${grip}\n\nToo easy? Add weight or use a smaller edge.\nToo hard? Use a bigger edge.`;

export const CATALOG: CatalogExercise[] = [
  {
    id: 'half-crimp-hang', short: 'Heavy single hangs, fingers bent at 90°, full rest.',
    name: 'Half-crimp max dead hangs', movement_key: 'max-hang', type: 'HANG', grip: 'half_crimp', discipline: null,
    focus: ['fingers', 'strength'], icon: 'half-crimp', rpe: null, target: maxHang, coach: true,
    description: hangText('Middle finger joints at about 90°, thumb off, shoulders engaged.'),
  },
  {
    id: 'open-hand-hang', short: 'Heavy single hangs, open fingers, full rest.',
    name: 'Open-hand max dead hangs', movement_key: 'max-hang', type: 'HANG', grip: 'open_hand', discipline: null,
    focus: ['fingers', 'strength'], icon: 'open-hand', rpe: null, target: maxHang, coach: true,
    description: hangText('Fingers open and relaxed over the edge, thumb off, shoulders engaged.'),
  },
  {
    id: 'assisted-one-arm', short: 'One-arm pull-ups with a rubber band helping.',
    name: 'Assisted 1-arm pull-ups', movement_key: 'assisted-one-arm-pull-up', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'strength'], icon: 'band-pull-up', rpe: 8, target: { sets: 3, reps: 3 }, coach: false,
    description:
      'RPE 8 · 3 sets of 3 reps per arm\nRest 3 min between sets.\n\nOne hand on the bar, the other holding a rubber band looped over it. Start from an engaged shoulder and lower slowly.\n\nToo easy? Hold the band lower or use a thinner one.\nToo hard? Use a thicker band.',
  },
  {
    id: 'weighted-pull-up', short: 'Strict pull-ups with extra weight.',
    name: 'Weighted pull-ups', movement_key: 'weighted-pullup', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'strength'], icon: 'weighted-pull-up', rpe: null, target: { sets: 4, reps: 3, added_kg: 0 }, coach: true,
    description:
      '4 sets of 3 reps\nRest 3 min between sets.\n\nFull hang to chin over the bar, without swinging. Add weight until the third rep is hard but clean.',
  },
  {
    id: 'offset-pull-up', short: 'One hand high, one low: the high arm works most.',
    name: 'Offset pull-ups', movement_key: 'offset-pull-up', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'strength'], icon: 'one-arm-pull-up', rpe: 8, target: { sets: 3, reps: 4 }, coach: false,
    description:
      'RPE 8 · 3 sets of 4 reps per side\nRest 2 min between sides.\n\nOne hand on the bar, the other lower on a towel or strap. The high arm does the work.\n\nToo easy? Put the low hand lower.',
  },
  {
    id: 'one-arm-negative', short: 'Lower slowly on one arm, with some help.',
    name: 'Assisted 1-arm negatives', movement_key: 'assisted-one-arm-negative', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'strength'], icon: 'one-arm-pull-up', rpe: 8, target: { sets: 2, reps: 2 }, coach: false,
    description:
      'RPE 8 · 2 sets of 2 reps per arm\nRest 3 min between sets.\n\nStart at the top and lower slowly on one arm, with a band or pulley helping. Keep the shoulder engaged all the way down. Stop if an elbow hurts.\n\nToo easy? Use less help.',
  },
  {
    id: 'lock-off', short: 'Hold still with the elbow at 90°.',
    name: 'Lock-offs at 90°', movement_key: 'lock-off-90', type: 'TIMED', grip: null, discipline: null,
    focus: ['pull', 'strength'], icon: 'one-arm-pull-up', rpe: 8, target: { sets: 4, seconds: 10 }, coach: false,
    description:
      'RPE 8 · 4 sets of 10 s\nRest 3 min between sets.\n\nHold with the elbow at 90°, chest close to the bar. Two arms with weight, or one arm with a band: 10 s per arm.\n\nToo easy? More weight or less help.',
  },
  {
    id: 'explosive-pull-up', short: 'Pull as fast and high as you can.',
    name: 'Explosive pull-ups', movement_key: 'explosive-pull-up', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'power'], icon: 'pull-up', rpe: 7, target: { sets: 3, reps: 3 }, coach: false,
    description:
      'RPE 7 · 3 sets of 3 reps\nRest 3 min between sets.\n\nPull as fast and as high as you can. Stop the set as soon as you slow down.',
  },
  {
    id: 'campus-ladder', short: 'Climb the rungs hand over hand, no feet.',
    name: 'Campus ladders', movement_key: 'campus-ladder', type: 'REPS', grip: null, discipline: null,
    focus: ['power', 'fingers'], icon: 'campus', rpe: 8, target: { sets: 4, reps: 1 }, coach: false,
    description:
      'RPE 8 · 4 sets of 1 ladder\nRest 3–5 min between sets.\n\nClimb the rungs hand over hand without feet, fast and controlled. Alternate the leading hand. Land with bent elbows and engaged shoulders.\n\nOnly when fresh, with healthy fingers and elbows. Stop when you slow down.\nToo easy? Skip rungs.',
  },
  {
    id: 'repeaters', short: 'Hang 7 s, rest 3 s, six times in a row.',
    name: '7/3 repeaters', movement_key: 'repeaters', type: 'HANG', grip: 'half_crimp', discipline: null,
    focus: ['fingers', 'power_endurance'], icon: 'fingerboard', rpe: null, target: { sets: 3, on_s: 7, off_s: 3, reps_per_set: 6, added_kg: 0, edge_mm: 20 }, coach: true,
    description:
      '3 sets of 6 hangs · 7 s each\nRest 3 s between hangs, 3 min between sets.\n\nHalf crimp. Choose a load you can hold with good form to the last hang.\n\nToo easy? Add weight. Too hard? Use a bigger edge.',
  },
  {
    id: 'limit-bouldering', short: 'A few very hard problems, with long rests.',
    name: 'Limit bouldering', movement_key: 'limit-bouldering', type: 'SESSION', grip: null, discipline: 'bouldering',
    focus: ['power', 'strength'], icon: 'bouldering', rpe: 9, target: {}, coach: false,
    description:
      'RPE 9 · 3–4 problems, 4–6 tries each\nRest 3–5 min between tries.\n\nVery hard moves at your limit, on different angles and holds. Stop as soon as your power drops.',
  },
  {
    id: 'limit-routes', short: 'Hard tries on overhanging routes, long rests.',
    name: 'Limit sport climbing', movement_key: 'limit-sport-climbing', type: 'SESSION', grip: null, discipline: 'rope',
    focus: ['power', 'strength', 'power_endurance'], icon: 'rope-climbing', rpe: 9, target: {}, coach: false,
    description:
      'RPE 9 · 4–5 hard tries in total, on various routes\nRest at least 20 min between tries.\n\nOverhanging routes at your redpoint level or just above, with hard moves. Fall off? Rest on the rope and work the move. Stop when your tries get worse.',
  },
  {
    id: 'volume-bouldering', short: 'Many easier problems, climbed cleanly.',
    name: 'Volume bouldering', movement_key: 'volume-bouldering', type: 'SESSION', grip: null, discipline: 'bouldering',
    focus: ['general', 'endurance'], icon: 'bouldering', rpe: 6, target: {}, coach: false,
    description:
      'RPE 6 · 15–20 problems\nRest 1–2 min between problems.\n\n3–4 grades below your max, all styles. Climb each one well: quiet feet, no readjusting.',
  },
  {
    id: 'bouldering-4x4', short: 'Four problems in a row, four times.',
    name: 'Bouldering 4×4s', movement_key: 'bouldering-4x4', type: 'SESSION', grip: null, discipline: 'bouldering',
    focus: ['power_endurance'], icon: 'bouldering', rpe: 8, target: {}, coach: false,
    description:
      'RPE 8 · 4 sets of 4 problems\nClimb 4 problems back to back, then rest 4 min.\n\nSteep problems 2–4 grades below your max, that you won\'t fall off when fresh.\n\nFalling in set 3? Choose easier ones.',
  },
  {
    id: 'boulder-project', short: 'Real attempts on your hardest boulder.',
    name: 'Boulder project', movement_key: 'boulder-project', type: 'SESSION', grip: null, discipline: 'bouldering',
    focus: ['power'], icon: 'mountain', rpe: 9, target: {}, coach: false,
    description:
      'RPE 9 · 1–2 projects, real attempts only\nRest at least 5 min between tries.\n\nWarm up well and arrive fresh. Stop when you stop improving.',
  },
  {
    id: 'sport-session', short: 'Several routes below your limit, climbed well.',
    name: 'Sport climbing session', movement_key: 'sport-climbing-session', type: 'SESSION', grip: null, discipline: 'rope',
    focus: ['endurance'], icon: 'rope-climbing', rpe: 6, target: {}, coach: false,
    description:
      'RPE 6 · 5–8 routes\nRest 10 min between routes.\n\n1–2 grades below your onsight level, in different styles. Climb each one well, and rest on the route before you get pumped.',
  },
  {
    id: 'back-to-back-routes', short: 'Two routes in a row, then a long rest.',
    name: 'Back-to-back routes', movement_key: 'back-to-back-routes', type: 'SESSION', grip: null, discipline: 'rope',
    focus: ['power_endurance', 'endurance'], icon: 'rope-climbing', rpe: 8, target: {}, coach: false,
    description:
      'RPE 8 · 4 rounds of 2 routes\nClimb 2 routes back to back, then rest 10 min.\n\n2–3 grades below your redpoint level. The second route should be a fight, without falling.',
  },
  {
    id: 'route-project', short: 'Real attempts on your hardest route.',
    name: 'Redpoint session', movement_key: 'route-project', type: 'SESSION', grip: null, discipline: 'rope',
    focus: ['power_endurance'], icon: 'mountain', rpe: 9, target: {}, coach: false,
    description:
      'RPE 9 · 3–4 real attempts\nRest at least 20 min between attempts.\n\nWork the moves first, then go from the ground. Stop when your attempts get worse.',
  },
  {
    id: 'leg-raise', short: 'Hang from a bar and lift your legs slowly.',
    name: 'Hanging leg raises', movement_key: 'hanging-leg-raise', type: 'REPS', grip: null, discipline: null,
    focus: ['core'], icon: 'leg-raise', rpe: 8, target: { sets: 3, reps: 10 }, coach: false,
    description:
      'RPE 8 · 3 sets of 10 reps\nRest 2 min between sets.\n\nLift without swinging, lower slowly.\n\nToo easy? Straight legs, then toes to the bar. Too hard? Bend the knees.',
  },
  {
    id: 'front-lever', short: 'Hang from a bar and hold your body flat.',
    name: 'Front lever holds', movement_key: 'front-lever', type: 'TIMED', grip: null, discipline: null,
    focus: ['core', 'pull'], icon: 'front-lever', rpe: 8, target: { sets: 4, seconds: 8 }, coach: false,
    description:
      'RPE 8 · 4 sets of 8 s\nRest 2–3 min between sets.\n\nUse the hardest shape you can hold flat: tuck, one leg, straddle, full. Arms straight.',
  },
  {
    id: 'pistol-squat', short: 'One-leg squats, for high steps.',
    name: 'Pistol squats', movement_key: 'pistol-squat', type: 'REPS', grip: null, discipline: null,
    focus: ['legs', 'strength'], icon: 'pistol-squat', rpe: 8, target: { sets: 3, reps: 5, added_kg: 0 }, coach: true,
    description:
      'RPE 8 · 3 sets of 5 reps per leg\nRest 3 min between sets.\n\nFor high steps and rock-overs. Heel down, knee in line with the foot.\n\nToo hard? Hold a support or squat to a box.',
  },
  {
    id: 'single-leg-deadlift', short: 'Bend forward on one leg, holding a weight.',
    name: 'Single-leg deadlifts', movement_key: 'single-leg-deadlift', type: 'REPS', grip: null, discipline: null,
    focus: ['legs', 'strength'], icon: 'barbell', rpe: 8, target: { sets: 3, reps: 5, added_kg: 0 }, coach: true,
    description:
      'RPE 8 · 3 sets of 5 reps per leg\nRest 2 min between sets.\n\nHinge at the hip, back flat, knee slightly bent. Hold a weight on the side of the lifted leg.',
  },
  {
    id: 'hamstring-curl', short: 'Pull your heels in on a ball, for heel hooks.',
    name: 'Hamstring curls', movement_key: 'hamstring-curl', type: 'REPS', grip: null, discipline: null,
    focus: ['legs'], icon: 'exercise-ball', rpe: 8, target: { sets: 3, reps: 8 }, coach: false,
    description:
      'RPE 8 · 3 sets of 8 reps\nRest 2 min between sets.\n\nFor heel hooks. On your back, hips up, heels on a Swiss ball or sliders: pull the heels in, then straighten slowly.\n\nToo easy? One leg at a time.',
  },
  {
    id: 'ring-dip', short: 'Lower and push up between rings, to balance the pulling.',
    name: 'Ring dips', movement_key: 'ring-dip', type: 'REPS', grip: null, discipline: null,
    focus: ['push', 'strength'], icon: 'dip', rpe: 8, target: { sets: 3, reps: 5, added_kg: 0 }, coach: true,
    description:
      'RPE 8 · 3 sets of 5 reps\nRest 2 min between sets.\n\nBalances all the pulling. Shoulders down, rings close to the body.\n\nToo hard? Use parallel bars or a band.',
  },
  {
    id: 'mobility', short: 'Stretch hips and hamstrings in climbing positions.',
    name: 'Mobility', movement_key: 'stretching', type: 'TIMED', grip: null, discipline: null,
    focus: ['mobility'], icon: 'stretching', rpe: 3, target: { minutes: 15 }, coach: false,
    description:
      'RPE 3 · 15 min\n\nHips and hamstrings in climbing positions: high steps, frog, splits. Finish each one with a few active lifts at the end of your range.',
  },
  {
    id: 'easy-run', short: 'An easy run where you can still talk.',
    name: 'Easy run', movement_key: 'running', type: 'TIMED', grip: null, discipline: null,
    focus: ['cardio', 'general'], icon: 'run', rpe: 4, target: { minutes: 30 }, coach: false,
    description:
      'RPE 4 · 30 min\n\nEasy enough to talk. Cycling or a fast uphill walk works too.',
  },
  {
    id: 'steady-run', short: 'A medium run: you can talk, but not sing.',
    name: 'Steady run', movement_key: 'steady-run', type: 'TIMED', grip: null, discipline: null,
    focus: ['cardio', 'general'], icon: 'run-sprint', rpe: 6, target: { minutes: 40 }, coach: false,
    description:
      'RPE 6 · 40 min\nStart with 10 easy minutes.\n\nOne even pace, harder than an easy run. You can say a sentence, but not sing.\n\nBest on a day without climbing.',
  },
  {
    id: 'bike-ride', short: 'A relaxed ride, outside or on a trainer.',
    name: 'Bike ride', movement_key: 'bike-ride', type: 'TIMED', grip: null, discipline: null,
    focus: ['cardio', 'general'], icon: 'bike', rpe: 5, target: { minutes: 45 }, coach: false,
    description:
      'RPE 5 · 45 min\n\nMostly flat, in a light gear, at a pace where you can talk. Outside or on an indoor bike.\n\nEasy on the fingers: good on a day without climbing.',
  },
  {
    id: 'swimming', short: 'Short lengths with short rests.',
    name: 'Swimming', movement_key: 'swimming', type: 'TIMED', grip: null, discipline: null,
    focus: ['cardio', 'general'], icon: 'swimming', rpe: 5, target: { minutes: 30 }, coach: false,
    description:
      'RPE 5 · 30 min\nSwim 50 m, rest 20–30 s, and repeat.\n\nStart and finish with a few easy lengths. Keep a comfortable pace and breathe calmly. Any stroke.\n\nShoulders tired from climbing? Choose the bike instead.',
  },
  {
    id: 'uphill-walk', short: 'A brisk walk uphill or a hike.',
    name: 'Uphill walk', movement_key: 'uphill-walk', type: 'TIMED', grip: null, discipline: null,
    focus: ['cardio', 'general'], icon: 'trekking', rpe: 5, target: { minutes: 45 }, coach: false,
    description:
      'RPE 5 · 45 min\n\nA hike, or a treadmill on a slope. Walk fast enough to breathe harder, but still talk.\n\nNo hills? Walk briskly on the flat for longer.',
  },
  {
    id: 'body-saw', short: 'A moving plank with your feet in straps.',
    name: 'TRX body saw', movement_key: 'trx-body-saw', type: 'REPS', grip: null, discipline: null,
    focus: ['core', 'strength'], icon: 'plank', rpe: 8, target: { sets: 3, reps: 8 }, coach: false,
    description:
      'RPE 8 · 3 sets of 8 reps\nRest 2 min between sets.\n\nPlank with your feet in the straps. Slide your body back, then pull forward again. Keep a hollow body: if your lower back dips, you went too far.\n\nStart on your elbows. Too easy? Move your arms further forward, then go onto your hands.',
  },
  {
    id: 'block-pull', short: 'Lift a heavy weight with your fingertips.',
    name: 'Block pulls', movement_key: 'block-pull', type: 'REPS', grip: null, discipline: null,
    focus: ['fingers', 'strength'], icon: 'weight', rpe: 8, target: { sets: 3, reps: 5, added_kg: 0 }, coach: true,
    description:
      'RPE 8 · 3 sets of 5 reps per hand\nRest 3–5 min between sets.\n\nLift a weight from the floor by a small edge, in half crimp. Back straight, legs do the lifting. Easier on shoulders and elbows than hanging.\n\nThe kg is the weight you lift with one hand.',
  },
  {
    id: 'pinch-lift', short: 'Lift a heavy weight with a pinch grip.',
    name: 'Pinch block lifts', movement_key: 'pinch-block-lift', type: 'REPS', grip: null, discipline: null,
    focus: ['fingers', 'strength'], icon: 'hand-grab', rpe: 8, target: { sets: 3, reps: 5, added_kg: 0 }, coach: true,
    description:
      'RPE 8 · 3 sets of 5 reps per hand\nRest 3–5 min between sets.\n\nLift a weight from the floor by a pinch block, thumb against fingers. Wrist straight, hold each rep for a second at the top.\n\nThe kg is the weight you lift with one hand.',
  },
  {
    id: 'campus-touch', short: 'Reach high, touch the rung, drop back.',
    name: 'Campus touches', movement_key: 'campus-touch', type: 'REPS', grip: null, discipline: null,
    focus: ['power', 'fingers'], icon: 'campus', rpe: 8, target: { sets: 3, reps: 4 }, coach: false,
    description:
      'RPE 8 · 3 sets of 4 reps per arm\nRest 3 min between sets.\n\nBoth hands on a low rung, no feet. Pull up fast, touch a high rung with one hand without holding it, and drop back under control.\n\nOnly when fresh, with healthy fingers and elbows.\nToo easy? Touch a higher rung.',
  },
  {
    id: 'scapular-pull-up', short: 'Small pull with straight arms, for shoulders.',
    name: 'Scapular pull-ups', movement_key: 'scapular-pull-up', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'general'], icon: 'hang', rpe: 6, target: { sets: 3, reps: 8 }, coach: false,
    description:
      'RPE 6 · 3 sets of 8 reps\nRest 1–2 min between sets.\n\nFrom a relaxed hang, pull your shoulder blades down and together with straight arms. Hold 1 s at the top.\n\nToo easy? Add weight or use one arm.',
  },
  {
    id: 'inverted-row', short: 'Pull your chest to a low bar, body straight.',
    name: 'Inverted rows', movement_key: 'inverted-row', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'core'], icon: 'front-lever', rpe: 8, target: { sets: 3, reps: 6 }, coach: false,
    description:
      'RPE 8 · 3 sets of 6 reps\nRest 2 min between sets.\n\nHang under a bar or rings, body straight from heels to shoulders. Pull your chest to the bar and hold 1–2 s.\n\nToo easy? Raise your feet, then take them off: front lever rows.',
  },
  {
    id: 'lower-and-hold', short: 'Lower on one arm and stop halfway for 5 s.',
    name: 'One-arm lower and hold', movement_key: 'one-arm-lower-hold', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'strength'], icon: 'one-arm-pull-up', rpe: 8, target: { sets: 6, reps: 1 }, coach: false,
    description:
      'RPE 8 · 6 sets of 1 rep per arm\nRest 2–3 min between sets.\n\nStart at the top on one arm, lower to 90° and hold for 5 s, then lower slowly to the bottom. Use a band if you need it. Stop if an elbow hurts.',
  },
  {
    id: 'typewriter', short: 'Pull up, then slide from side to side.',
    name: 'Typewriter pull-ups', movement_key: 'typewriter-pull-up', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'strength'], icon: 'pull-up', rpe: 8, target: { sets: 3, reps: 3 }, coach: false,
    description:
      'RPE 8 · 3 sets of 3 reps per side\nRest 3 min between sets.\n\nWide grip. Pull up towards one hand, then slide across to the other with your chin above the bar.\n\nToo easy? Straighten the free arm completely.',
  },
  {
    id: 'board-session', short: 'Hard, short problems on a steep board.',
    name: 'Board session', movement_key: 'board-session', type: 'SESSION', grip: null, discipline: 'bouldering',
    focus: ['power', 'strength', 'fingers'], icon: 'bouldering', rpe: 8, target: {}, coach: false,
    description:
      'RPE 8 · 8–10 problems, up to 3 tries each\nRest 3 min between tries.\n\nMoonBoard, Kilter, Tension or a spray wall. Keep your feet on and hips close. Choose problems you can do in a few tries, not projects.',
  },
  {
    id: 'arnold-press', short: 'Turning dumbbell press, for healthy shoulders.',
    name: 'Arnold press', movement_key: 'arnold-press', type: 'REPS', grip: null, discipline: null,
    focus: ['push', 'strength'], icon: 'barbell', rpe: 8, target: { sets: 3, reps: 5, added_kg: 0 }, coach: true,
    description:
      'RPE 8 · 3 sets of 5 reps\nRest 2 min between sets.\n\nStart with the dumbbells in front of your face, palms towards you. Press up while turning your palms forward.\n\nThe kg is the weight of one dumbbell.',
  },
  {
    id: 'finger-curl', short: 'Roll a heavy weight up with your fingers.',
    name: 'Finger curls on an edge', movement_key: 'finger-curl', type: 'REPS', grip: null, discipline: null,
    focus: ['fingers', 'strength'], icon: 'fingerboard', rpe: 8, target: { sets: 4, reps: 5, added_kg: 0 }, coach: true,
    description:
      'RPE 8 · 4 sets of 5 reps\nRest 3 min between sets.\n\nHang a weight from a 20 mm edge and hold it with both hands, arms and back straight. Let the fingers open slowly, then curl them back to a half crimp. Only the fingers move.\n\nOnly with healthy fingers, not the day after hard hangs.\nThe kg is the weight you lift.',
  },
  {
    id: 'intervals-30-30', short: 'Climb hard for 30 s, rest 30 s, six times.',
    name: '30/30 intervals', movement_key: 'climbing-intervals-30-30', type: 'SESSION', grip: null, discipline: 'bouldering',
    focus: ['power_endurance'], icon: 'stopwatch', rpe: 9, target: {}, coach: false,
    description:
      'RPE 9 · 2 sets of 6 intervals\nClimb hard for 30 s, rest 30 s. Rest 5–10 min between sets.\n\nOn a steep wall or board, with moves you can keep up until the last interval. Change holds as you tire, not your technique.\n\nToo easy? Add a set, up to 4.',
  },
  {
    id: 'on-the-minute', short: 'A new problem every minute, for 10 min.',
    name: 'Boulders on the minute', movement_key: 'boulders-on-the-minute', type: 'SESSION', grip: null, discipline: 'bouldering',
    focus: ['power_endurance'], icon: 'stopwatch', rpe: 8, target: {}, coach: false,
    description:
      'RPE 8 · 10 problems in 10 min\nStart a new problem every minute. Rest only until the next minute starts.\n\nShort problems, 2–4 grades below your max. Falling? Choose an easier one and keep going.',
  },
  {
    id: 'campus-sprint', short: 'Race up the rungs, again and again.',
    name: 'Campus sprints', movement_key: 'campus-sprint', type: 'REPS', grip: null, discipline: null,
    focus: ['power_endurance', 'power'], group: 'fingers', icon: 'campus', rpe: 8, target: { sets: 5, reps: 1 }, coach: false,
    description:
      'RPE 8 · 5 sets of 1 sprint\nRest 30 s between sets.\n\nHand over hand to the top without feet, in 3–8 s. Shoulders engaged all the way.\n\nOnly when fresh, with healthy fingers and elbows. Stop when you don\'t reach the top or your shoulders shrug up.\nToo easy? Add a sprint, up to 10.',
  },
  {
    id: 'archer-pull-up', short: 'Pull to one hand while the other arm stays straight.',
    name: 'Archer pull-ups', movement_key: 'archer-pull-up', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'strength'], icon: 'one-arm-pull-up', rpe: 8, target: { sets: 3, reps: 3 }, coach: false,
    description:
      'RPE 8 · 3 sets of 3 reps per side\nRest 3 min between sets.\n\nWide grip, on a bar or rings. Pull up to one hand while the other arm stays straight and helps as little as possible. Lower slowly.',
  },
  {
    id: 'one-arm-shrug', short: 'Small pull on one straight arm, for shoulders.',
    name: 'One-arm scapular shrugs', movement_key: 'one-arm-scapular-shrug', type: 'REPS', grip: null, discipline: null,
    focus: ['pull', 'strength'], icon: 'hang', rpe: 7, target: { sets: 3, reps: 5 }, coach: false,
    description:
      'RPE 7 · 3 sets of 5 reps per arm\nRest 2 min between sets.\n\nHang from a bar on one straight arm. Pull the shoulder blade down and back, hold for 1 s, then lower with control.\n\nToo hard? Use a band, or keep a foot on a chair.',
  },
  {
    id: 'external-rotation', short: 'Light turning lift for healthy shoulders.',
    name: 'Shoulder external rotations', movement_key: 'shoulder-external-rotation', type: 'REPS', grip: null, discipline: null,
    focus: ['push', 'general'], icon: 'weight', rpe: 6, target: { sets: 1, reps: 20 }, coach: false,
    description:
      'RPE 6 · 1 set of 20 reps per side\n\nLie on your side, elbow bent at 90° and resting on your ribs. Slowly turn the forearm up with a light dumbbell, 1–2 kg. Lower slowly.\n\nKeep it light: never more than about 4 kg.',
  },
  {
    id: 'reverse-wrist-curl', short: 'Lift the back of your hand, for healthy elbows.',
    name: 'Reverse wrist curls', movement_key: 'reverse-wrist-curl', type: 'REPS', grip: null, discipline: null,
    focus: ['general'], group: 'body', icon: 'hand-grab', rpe: 6, target: { sets: 3, reps: 20 }, coach: false,
    description:
      'RPE 6 · 3 sets of 20 reps per arm\nRest 1 min between sets.\n\nForearm on your knee or a bench, palm down. Lift the back of your hand with a light dumbbell, from straight to fully up. Lower slowly.\n\nOne set can be part of your warm-up.',
  },
  {
    id: 'push-up', short: 'Classic push-ups, to balance the pulling.',
    name: 'Push-ups', movement_key: 'push-up', type: 'REPS', grip: null, discipline: null,
    focus: ['push', 'general'], icon: 'push-up', rpe: 7, target: { sets: 2, reps: 20 }, coach: false,
    description:
      'RPE 7 · 2 sets of 20 reps\nRest 2 min between sets.\n\nBody straight from heels to shoulders, elbows close to the body.\n\nToo easy? Hands closer together, or on rings.',
  },
  {
    id: 'bench-press', short: 'Press two dumbbells up, lying on a bench.',
    name: 'Dumbbell bench press', movement_key: 'dumbbell-bench-press', type: 'REPS', grip: null, discipline: null,
    focus: ['push', 'strength'], icon: 'barbell', rpe: 8, target: { sets: 3, reps: 5, added_kg: 0 }, coach: true,
    description:
      'RPE 8 · 3 sets of 5 reps\nRest 2 min between sets.\n\nLie on a bench, feet flat on the floor. Pull your shoulder blades back and down. Lower the dumbbells slowly to the middle of your chest, elbows near your sides, then press up. Keep your back from arching.\n\nThe kg is the weight of one dumbbell. Going heavy? Ask someone to spot you.',
  },
  {
    id: 'narrow-push-up', short: 'Push-ups with elbows close, for the triceps.',
    name: 'Narrow push-ups', movement_key: 'narrow-push-up', type: 'REPS', grip: null, discipline: null,
    focus: ['push', 'strength'], icon: 'push-up', rpe: 7, target: { sets: 3, reps: 8 }, coach: false,
    description:
      'RPE 7 · 3 sets of 8 reps\nRest 2 min between sets.\n\nHands no wider than your shoulders. Keep your elbows close to your body all the way down and up.\n\nToo easy? Put your feet on a box.\nToo hard? Knees on the floor, or hands on a wall.',
  },
  {
    id: 'triceps-extension', short: 'Bend and straighten your elbows, lying down.',
    name: 'Lying triceps extensions', movement_key: 'lying-triceps-extension', type: 'REPS', grip: null, discipline: null,
    focus: ['push', 'strength'], icon: 'weight', rpe: 7, target: { sets: 3, reps: 10 }, coach: false,
    description:
      'RPE 7 · 3 sets of 10 reps\nRest 2 min between sets.\n\nLie on a bench with two light dumbbells above your chest. Only your elbows move: lower the dumbbells slowly beside your ears, then straighten your arms.\n\nStart light. Stop if your elbows hurt.',
  },
  {
    id: 'hamstring-bridge', short: 'Lift your hips on one heel, for heel hooks.',
    name: 'Single-leg hamstring bridges', movement_key: 'single-leg-hamstring-bridge', type: 'REPS', grip: null, discipline: null,
    focus: ['legs', 'strength'], icon: 'exercise-ball', rpe: 8, target: { sets: 3, reps: 8 }, coach: false,
    description:
      'RPE 8 · 3 sets of 8 reps per leg\nRest 2 min between sets.\n\nOn your back, one heel on a box or chair, the leg almost straight. Push the heel down, lift your hips, then lower slowly.\n\nToo easy? Put your heel on a slider or hold a weight on your hips.',
  },
  {
    id: 'split-squat', short: 'One-leg squats with your back foot on a bench.',
    name: 'Bulgarian split squats', movement_key: 'bulgarian-split-squat', type: 'REPS', grip: null, discipline: null,
    focus: ['legs', 'strength'], icon: 'pistol-squat', rpe: 8, target: { sets: 3, reps: 8, added_kg: 0 }, coach: true,
    description:
      'RPE 8 · 3 sets of 8 reps per leg\nRest 2 min between sets.\n\nBack foot on a bench at knee height or lower, front foot well forward. Go down until your front thigh is about level, then push up through the front foot. The back leg only helps you balance.\n\nThe kg is the total weight you hold.',
  },
  {
    id: 'step-up', short: 'Step onto a box on one leg, for high feet.',
    name: 'Step-ups', movement_key: 'step-up', type: 'REPS', grip: null, discipline: null,
    focus: ['legs', 'strength'], icon: 'stairs-up', rpe: 8, target: { sets: 3, reps: 8, added_kg: 0 }, coach: true,
    description:
      'RPE 8 · 3 sets of 8 reps per leg\nRest 2 min between sets.\n\nOne foot on a solid box, a little below knee height. Stand up on that leg and balance for a moment, then step down slowly. Don\'t push off with the foot on the floor, and keep your knee in line with your toes.\n\nThe kg is the total weight you hold.',
  },
  {
    id: 'cossack-squat', short: 'Deep side-to-side squats, for strong open hips.',
    name: 'Cossack squats', movement_key: 'cossack-squat', type: 'REPS', grip: null, discipline: null,
    focus: ['legs', 'general'], icon: 'stretching-2', rpe: 6, target: { sets: 2, reps: 10 }, coach: false,
    description:
      'RPE 6 · 2 sets of 10 reps per leg\nRest 1 min between sets.\n\nStand with your feet wide. Sit down over one leg while the other stays straight, then change sides. Keep both heels on the ground.\n\nToo hard? Hold on to something, or go less deep.',
  },
  {
    id: 'calf-raise', short: 'Rise on one foot, for standing on small holds.',
    name: 'Single-leg calf raises', movement_key: 'single-leg-calf-raise', type: 'REPS', grip: null, discipline: null,
    focus: ['legs', 'strength'], icon: 'weight', rpe: 7, target: { sets: 3, reps: 10 }, coach: false,
    description:
      'RPE 7 · 3 sets of 10 reps per leg\nRest 1 min between sets.\n\nFront of one foot on a step. Let your heel drop, rise as high as you can and hold for 1 s. Lower slowly.\n\nToo easy? Hold a dumbbell.',
  },
  {
    id: 'hollow-hold', short: 'Hold your body tight and slightly curved.',
    name: 'Hollow body holds', movement_key: 'hollow-body-hold', type: 'TIMED', grip: null, discipline: null,
    focus: ['core', 'general'], icon: 'plank', rpe: 7, target: { sets: 3, seconds: 30 }, coach: false,
    description:
      'RPE 7 · 3 sets of 30 s\nRest 1 min between sets.\n\nOn your back, arms overhead, shoulders and legs just off the floor. Press your lower back into the floor the whole time.\n\nToo hard? Bend your knees or lift your legs higher.',
  },
  {
    id: 'no-pressure-climbing', short: 'Climb for fun, well below your limit.',
    name: 'No pressure climbing', movement_key: 'no-pressure-climbing', type: 'SESSION', grip: null, discipline: 'bouldering',
    focus: ['general'], icon: 'mountain', rpe: 4, target: {}, coach: false,
    description:
      'RPE 4 · about 1 hour\n\nJust have fun. Climb whatever you feel like, boulders or routes, without trying too hard. No goals, no projects, nothing to prove.\n\nStop while you still want more.',
  },
];

export const catalogById = (id: string): CatalogExercise => {
  const e = CATALOG.find((x) => x.id === id);
  if (!e) throw new Error(`unknown exercise ${id}`);
  return e;
};
