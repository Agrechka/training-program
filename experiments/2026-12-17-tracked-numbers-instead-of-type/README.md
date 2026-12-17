# Can people tick the numbers to track, instead of choosing a type?

**Question.** Every exercise has a type (sets and reps, time, hang, climbing session). What depends on it, above all swaps, and can it be replaced by ticking what to track? Also: what would negative weight need?

**Method.** `compare.mts` runs today's rules from `coach-core` next to the same rules reading only the tracked numbers and the tags:
- swaps and colour: 386 kinds of exercise someone could make (three types × every set of the 7 body parts, plus two climbing sessions) against the 59 recommended ones;
- next week's target: the 59 recommended exercises × 5 phases × 10 RPE values, with suggestions forced on;
- text: the recommended targets and the distinct ones in the local test database (made-up people; 66 rows when it ran).

```sh
node --experimental-strip-types experiments/2026-12-17-tracked-numbers-instead-of-type/compare.mts [items.json]
```

`items.json` is optional: `[{"type": "REPS", "target": {"sets": 3, "reps": 5}}, …]`, one per distinct type and target of `week_items`.

**Results**

| What | Without types |
|---|---|
| Swaps of something I made (22,774 pairs) | 0 change if climbing becomes a tag; 12 lost if nothing says it's climbing |
| Swaps between recommended ones (3,481 pairs) | 0 change |
| Colour and place in the list (386 kinds) | 0 change with the tag; climbing sessions turn gray and move down without it |
| Telling exercises apart | 0 of the 59 share a movement and grip with another type |
| Next week's target (2,950 cases) | 0 change |
| Text of a target (125) | 0 change |
| Typed minutes before the estimate (59) | always |

Found on the way:
- With only sets and reps, today's rules add a weight nobody tracks in 14 of 50 cases.
- A −10 kg target would become 0 kg the next week, 10 kg harder at once: the floor in `limits.ts` must change together with the database.
- With a floor of 0 that only applies from 0 kg up, 12,100 cases never go from 0 or more to below 0, and never move by more than 2 kg.

**Not covered:** live data was not read, so how many people have the same exercise under two types is unknown.

**Prototype.** `prototype.html` opens in any browser: make, plan and log seven examples with sets that are the same, different, or "as many as I can". It saves nothing.

**Outcome.** `docs/findings/2026-12-17-exercise-type-is-redundant.md`, `docs/decisions/2026-12-17-track-numbers-instead-of-type.md` (proposed).

## Pictures in the app's style

`mockups/all.png`: the proposal drawn inside the real screens, with made-up data. `mockups.spec.ts` makes it (copy it into `e2e/` to run); it changes the page in the browser only, nothing is built. Two versions of logging sets that differ: A shows every set, B one set at a time.
