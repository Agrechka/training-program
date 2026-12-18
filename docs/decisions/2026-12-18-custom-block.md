---
date: 2026-12-18T15:00
status: accepted
superseded_by:
affects: [supabase/migrations/20261218120000_custom_block.sql, coach-core/src/types.ts, coach-core/src/protocol.ts, coach-core/src/limits.ts, coach-core/src/guide.ts, app/src/screens/Editor.svelte, app/src/screens/CycleCard.svelte]
---
# A "Custom" block: empty at the start, named by the person, at any point of a training program

## Context
The owner wants a block for complete flexibility (2026-12-18): a trip, a season, anything the five phases don't fit. It starts with no exercises, the person adds them all and names the block. It can come at any point, but the phases still never go back: after power then custom, power is still open and strength isn't.

## Decision
- **Database** (`20261218120000_custom_block.sql`): `programs.theme` also allows `'custom'`; new column `programs.name` (1 to 40 letters, only for custom blocks, null: "Custom"). It is read with the block, under the existing row-level security (`programs_read`: whoever `can_view()` the owner). `create_program()` stores the name. Its order check already ignores custom blocks: `array_position()` of `'custom'` in the phases is null, so the comparison is never true. Tested in `supabase/tests/custom_block_test.sql`.
- **Coaching**: `'custom'` is a `Theme`, so every per-block table must say what it does. It follows general fitness: the same next-week steps (`TABLE.custom = TABLE.general`), swaps from general fitness's lists, the general rules in auto-plan. `PHASES.custom` has no protocol. `GUIDE.custom` says it is complete flexibility. `lastPhase()` skips custom blocks, so `openPhases()` and `nextPhase()` work from the last real phase. `blockLabel()` gives a block's name everywhere.
- **Screens**: on the program card, "Custom" under the phases, always open, with the names of the custom blocks done. In New block, a "Custom" pill; it empties the list and shows "Name of the block" (and "Copy my last block" while empty). In Edit week of a custom block, the name can be changed. It ends with a deload week like the others.

## Alternatives
- Store a custom block as general fitness with a flag: no database change to the themes, but the order of phases would treat it as general and close every later phase's way back to... it would look like going back to general.
- A name for every block: not asked for; phase names are enough.

## Steps
1. Migration and database test. 2. `coach-core` and its tests. 3. Screens and `e2e/protocol.spec.ts`. 4. Publishing: the database first. The old app doesn't know `'custom'`: during the few minutes before the new app is live, a custom block can't be created there, and no one has one yet.

## Consequences
- A new phase table in `coach-core` must also say what custom does (the type checker asks).
- Stokes (`stokes()`) don't return the name: a custom block shows as "Custom" there.
