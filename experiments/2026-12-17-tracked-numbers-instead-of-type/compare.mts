// Compares today's rules, which read an exercise's type, with the same rules reading only what is
// tracked and the tags. Changes nothing in the app. Run from the repository's root:
//   node --experimental-strip-types experiments/2026-12-17-tracked-numbers-instead-of-type/compare.mts [items.json]
// items.json (optional): distinct targets from the local test database, see README.md.
import { readFileSync } from 'node:fs';
import { BODY_TAGS, CATALOG, canSwap, estimateMinutes, groupOf, LIMITS, recommendedSwaps, suggest, TABLE, type CatalogExercise, type ExType, type Focus, type Theme, type Values } from '../../coach-core/src/index.ts';
import { formatTarget } from '../../app/src/lib/values.ts';

const THEMES = Object.keys(TABLE) as Theme[];
const say = (title: string) => console.log(`\n== ${title}`);

// ---------------------------------------------------------------- 1. what the types contain
say('1. Numbers used by the recommended exercises, by type');
const kinds: Record<string, number> = {};
for (const c of CATALOG) { const k = `${c.type}: ${Object.keys(c.target).join(', ') || '(none)'}`; kinds[k] = (kinds[k] ?? 0) + 1; }
console.table(kinds);

// ---------------------------------------------------------------- 2. identity
say('2. Is the type needed to tell exercises apart?');
const same = CATALOG.filter((a) => CATALOG.some((b) => a !== b && a.movement_key === b.movement_key && a.grip === b.grip));
console.log(`${CATALOG.length} recommended exercises; same movement and grip but another type: ${same.length}`);

// ---------------------------------------------------------------- 3 and 4. swaps, colour and order
interface Made { type: ExType; discipline: string | null; grip: string | null; focus: Focus[] }
const subsets: Focus[][] = [[]];
for (const t of BODY_TAGS) for (const s of [...subsets]) subsets.push([...s, t]);
const made: Made[] = subsets.flatMap((focus) => [
  { type: 'REPS', discipline: null, grip: null, focus }, { type: 'TIMED', discipline: null, grip: null, focus }, { type: 'HANG', discipline: null, grip: 'half_crimp', focus },
] as Made[]);
made.push({ type: 'SESSION', discipline: 'bouldering', grip: null, focus: [] }, { type: 'SESSION', discipline: 'rope', grip: null, focus: [] });

const PHASES: Focus[] = ['strength', 'power', 'power_endurance', 'endurance', 'general'];
const isPhase = (f: Focus) => PHASES.includes(f);
type Plain = { climbs: string | null; edge: boolean; focus: Focus[] };
/** `tag`: climbing is one of the things an exercise can train. `gone`: nothing says it's climbing. */
const plain = (e: Made | CatalogExercise, climbing: 'tag' | 'gone', own: boolean): Plain =>
  ({ climbs: climbing === 'gone' && own ? null : e.discipline, edge: !!e.grip, focus: e.focus });
const body = (e: Plain) => e.focus.filter((f) => !isPhase(f)).sort().join() || (e.edge ? 'fingers' : '');
function canSwap2(a: Plain, b: Plain) {
  const [pa, pb] = [a.focus.filter(isPhase), b.focus.filter(isPhase)];
  if (pa.length && pb.length && !pa.some((f) => pb.includes(f))) return false;
  if (a.climbs || b.climbs) return a.climbs === b.climbs;
  return body(a) !== '' && body(a) === body(b);
}
const group2 = (e: Plain) => (e.climbs ? 'climbing' : groupOf({ focus: e.focus }) ?? (e.edge ? 'fingers' : null));

for (const climbing of ['tag', 'gone'] as const) {
  say(`3. Swaps and colour of something I made, without types (climbing: ${climbing})`);
  let pairs = 0, swapDiff = 0, colourDiff = 0;
  const lost = new Set<string>();
  for (const m of made) {
    const p = plain(m, climbing, true);
    if (groupOf(m) !== group2(p)) { colourDiff++; lost.add(`${m.type} ${m.discipline ?? ''} colour ${groupOf(m)} -> ${group2(p)}`); }
    for (const c of CATALOG) {
      pairs++;
      if (canSwap(m, c) !== canSwap2(p, plain(c, climbing, false))) { swapDiff++; lost.add(`${m.type} ${m.discipline ?? ''} <-> ${c.id}`); }
    }
  }
  console.log({ kinds: made.length, pairs, swapDiff, colourDiff });
  if (lost.size) console.log([...lost].join('\n'));
}
let catalogPairs = 0, catalogDiff = 0;
for (const a of CATALOG) for (const b of CATALOG) { catalogPairs++; if (canSwap(a, b) !== canSwap2(plain(a, 'tag', false), plain(b, 'tag', false))) catalogDiff++; }
console.log('recommended with recommended:', { catalogPairs, catalogDiff });
say('3b. Swaps offered today for something I made (strength block)');
for (const [name, m] of Object.entries({
  'legs, sets and reps': { type: 'REPS', discipline: null, focus: ['legs'] }, 'legs, time': { type: 'TIMED', discipline: null, focus: ['legs'] },
  'core, sets and reps': { type: 'REPS', discipline: null, focus: ['core'] }, 'core, time': { type: 'TIMED', discipline: null, focus: ['core'] },
  'cardio, time': { type: 'TIMED', discipline: null, focus: ['cardio'] }, 'no body part, sets and reps': { type: 'REPS', discipline: null, focus: [] },
  'no body part, hang': { type: 'HANG', discipline: null, focus: [] }, 'bouldering session': { type: 'SESSION', discipline: 'bouldering', focus: [] },
} as Record<string, { type: ExType; discipline: string | null; focus: Focus[] }>))
  console.log(`${name}: ${recommendedSwaps(m, 'strength').map((c) => c.id).join(', ') || '(none)'}`);

// ---------------------------------------------------------------- 5. showing numbers without a type
const kgText = (v: Values) => (v.added_kg ? ` ${v.added_kg > 0 ? '+' : '−'}${Math.abs(v.added_kg)}kg` : '');
function show(v: Values): string {
  const edge = v.edge_mm ? ` @${v.edge_mm}mm` : '', kg = kgText(v);
  let main = '';
  if (v.on_s != null) main = (v.off_s ?? 0) >= 20 ? `${v.sets}×${v.reps_per_set}×${v.on_s}s` : `${v.on_s}/${v.off_s}s ×${v.reps_per_set} ×${v.sets}`;
  else main = [v.sets, v.reps, v.seconds && `${v.seconds}s`].filter(Boolean).join('×');
  return [`${main}${kg}${edge}`.trim(), v.minutes ? `${v.minutes} min` : ''].filter(Boolean).join(' · ');
}
say('5. The same text without the type?');
const items: { type: ExType; target: Values }[] = [...CATALOG, ...(process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : [])];
const differ = items.filter((i) => formatTarget(i.type, i.target) !== (show(i.target) || (i.type === 'SESSION' ? 'session' : '')));
console.log({ targets: items.length, differ: differ.length });
for (const d of differ.slice(0, 5)) console.log(d, formatTarget(d.type, d.target), '|', show(d.target));
console.log('new combinations:', show({ sets: 3, seconds: 45 }), '|', show({ sets: 3, reps: 8, minutes: 12 }), '|', show({ sets: 3, reps: 5, seconds: 10, added_kg: 4 }), '|', show({ sets: 5, seconds: 10, added_kg: -8, edge_mm: 20 }));

// ---------------------------------------------------------------- 6. next week's target
say('6. Next week’s target: is the type needed to choose the rule?');
/** Edge tracked: the hang rules. Otherwise reps or weight: the reps rules. Otherwise: hold. */
const ruleOf = (v: Values): ExType => (v.edge_mm != null ? 'HANG' : v.reps != null || v.added_kg != null ? 'REPS' : v.seconds != null || v.minutes != null ? 'TIMED' : 'SESSION');
const coached = CATALOG.filter((c) => c.coach);
const log = (target: Values, rpe: number) => [{ done: true, rpe, actual: {}, target, thisWeek: true }];
let cases = 0, changed = 0;
for (const c of CATALOG) for (const theme of THEMES) for (let rpe = 1; rpe <= 10; rpe++) {
  const of = (type: ExType) => JSON.stringify(suggest({ theme, type, coachEnabled: true, lastTarget: c.target, history: log(c.target, rpe), weeksOff: 0 }));
  cases++; if (of(c.type) !== of(ruleOf(c.target))) changed++;
}
console.log({ cases, changed, coached: coached.length });
let invented = 0, total = 0;
for (const theme of THEMES) for (let rpe = 1; rpe <= 10; rpe++) {
  const t = suggest({ theme, type: 'REPS', coachEnabled: true, lastTarget: { sets: 3, reps: 5 }, history: log({ sets: 3, reps: 5 }, rpe), weeksOff: 0 }).target;
  total++; if (t.added_kg) invented++;
}
console.log(`tracking only sets and reps: the rules add a weight nobody tracks in ${invented} of ${total} cases`);

// ---------------------------------------------------------------- 7. negative weight
say('7. Negative weight (a pulley takes some off)');
console.log('today, −10 kg in a strength block:');
for (const rpe of [6, 8, 9]) {
  const t: Values = { sets: 5, seconds: 10, added_kg: -10, edge_mm: 20 };
  console.log(`  RPE ${rpe}:`, suggest({ theme: 'strength', type: 'HANG', coachEnabled: true, lastTarget: t, history: log(t, rpe), weeksOff: 0 }).target.added_kg, 'kg');
}
/** The proposed floor: 0, unless the person's own weight was already below it. */
const stepOf = (theme: Theme, type: 'REPS' | 'HANG', rpe: number) => {
  const r = TABLE[theme][type]; return rpe <= LIMITS.rpe.easyMax ? r.easy : rpe <= LIMITS.rpe.moderateMax ? r.moderate : rpe <= LIMITS.rpe.hardMax ? r.hard : r.max;
};
let checked = 0, wrong = 0, biggest = 0;
for (const theme of THEMES) for (const type of ['REPS', 'HANG'] as const) for (let kg = -30; kg <= 30; kg += 0.5) for (let rpe = 1; rpe <= 10; rpe++) {
  const s = stepOf(theme, type, rpe), raw = kg + (s.kind === 'kg' ? s.delta : 0), next = kg < 0 ? raw : Math.max(0, raw);
  checked++; if (kg >= 0 && next < 0) wrong++; biggest = Math.max(biggest, Math.abs(next - kg));
}
console.log('proposed floor:', { checked, negativeFromZeroOrMore: wrong, biggestStepKg: biggest });

// ---------------------------------------------------------------- 8. time
say('8. A time someone typed comes before the estimate');
const typed = CATALOG.filter((c) => estimateMinutes(c, { ...c.target, minutes: 33 }).minutes !== 33).length;
console.log({ exercises: CATALOG.length, ignoresTypedMinutes: typed, madeByMe: estimateMinutes({ movement_key: 'mine', type: 'REPS' }, { sets: 3, reps: 8, minutes: 12 }), madeByMeNoTime: estimateMinutes({ movement_key: 'mine', type: 'REPS' }, { sets: 3, reps: 8 }) });
