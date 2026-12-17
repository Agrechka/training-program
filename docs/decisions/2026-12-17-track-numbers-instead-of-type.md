---
date: 2026-12-17T18:30
status: proposed
superseded_by:
affects: [app/src/screens/ExerciseForm.svelte, app/src/lib/values.ts, app/src/lib/library.ts, app/src/lib/data.svelte.ts, coach-core/src/suggest.ts, coach-core/src/limits.ts, coach-core/src/validate.ts, coach-core/src/swap.ts, coach-core/src/order.ts, supabase/migrations]
---
# People tick the numbers they track, instead of choosing a type; weight can be negative when they enter it

## Context

The owner tried the four type cards (`2026-12-17-exercise-type-chosen-and-correctable.md`) and still found them confusing: some exercises need sets and reps and a time, and a climbing session isn't a useful type. They also want weight taken off with a pulley, which the rules forbade. The database already has a column for every number (`week_items`); the type mostly decides which ones show. Study: `docs/findings/2026-12-17-exercise-type-is-redundant.md`.

## Decision

- **What to track:** any of Sets, Reps, Weight, Hold (seconds each), Edge (mm, with the grip), Total time (minutes). Ticking none is fine: only how hard it was, and a note.
- **Total time** comes before the app's estimate in the week's total. It already does when minutes are filled in (`duration.ts`).
- **Climbing** becomes something an exercise trains, next to the body parts, with bouldering or rope. It keeps swaps, colour, order and the number of climbing days.
- **Ticking or unticking later** changes what is asked from now on. Logs show the numbers they hold, so nothing is converted.
- **Suggestions** only change tracked numbers. Edge tracked: the hang rules. Reps or weight: the sets-and-reps rules. Otherwise, or for climbing: the target stays.
- **Negative weight** can be entered for any exercise. Suggestions never go below 0, unless the person's own weight was already below 0; then they move in the usual steps both ways. This replaces "No hangs with negative weight" in `CLAUDE.md`, `architecture.md` §5 and the agents' rules.
- **Identity** of an exercise: movement and grip, without the type.

## Alternatives

- **The type cards as they are:** built, but can't combine, and a wrong choice needs converting.
- **Cards that can be ticked together:** "Hang" and "Sets and reps" both contain sets and weight, so the overlap confuses.
- **One "Time" box:** 3 × 45 s and 20 min are different numbers, and only the second is the length of the exercise.
- **No climbing tag:** climbing sessions people make lose swaps, colour and place.

## Steps

1. Before: back up the live data; count entries with the same person, movement and grip but another type. Give the second a new key, so nobody's history is merged by accident.
2. Migration: `tracks` on `exercise_library` and `exercises`, filled from the type and the numbers used; drop the checks that tie numbers, grip and discipline to the type, and the two `added_kg >= 0` checks; keep filling `type` for the old app. Tests of who can see and change it.
3. `coach-core`: rules by tracked numbers, the new floor, `validate.ts` and the AI limits text. The script's comparisons become tests.
4. App: the form, the fields shown, the text of a target (−10kg), the Excel columns. iPhone's number keyboard has no minus key: the weight field needs its own +/− button.
5. `change_exercise_type()` and the trigger `logs_cleared` are never published: remove them from the branch and the local database.
6. A later migration drops `type`, once no old app is open.

## Consequences

- A hang with no edge ticked isn't compared edge by edge, and gets no hang rules.
- Open, for the `coach`: should a hold with weight and no edge (a weighted plank) get weight suggestions? Proposed: no, the target stays.
- Undo: while `type` is still filled, the old app works with everything except negative weight and new combinations.
