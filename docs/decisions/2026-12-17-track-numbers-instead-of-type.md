---
date: 2026-12-17T18:30
status: proposed
superseded_by:
affects: [app/src/screens/ExerciseForm.svelte, app/src/lib/values.ts, app/src/lib/library.ts, app/src/lib/data.svelte.ts, coach-core/src/suggest.ts, coach-core/src/limits.ts, coach-core/src/validate.ts, coach-core/src/swap.ts, coach-core/src/order.ts, supabase/migrations]
---
# An exercise is a number of sets; people tick what they track in a set, instead of choosing a type

## Context

The owner tried the four type cards (`2026-12-17-exercise-type-chosen-and-correctable.md`) and still found them confusing: some exercises need sets and reps and a time, and a climbing session isn't a useful type. They also want weight taken off with a pulley, which the rules forbade. The database already has a column for every number (`week_items`); the type mostly decides which ones show. Sets aren't always equal either: 5 max sets of pull-ups, or hangs where each has its own time, weight and edge. Study: `docs/findings/2026-12-17-exercise-type-is-redundant.md`.

## Decision

- **What to track:** any of Sets, Reps, Time, Distance (km or m), Weight, Edge (with the grip). With Sets ticked, the others describe one set. Ticking none is fine: only how hard it was, and a note.
- **Sets** is a tick like the others (the owner looked for it and didn't find it in the first prototype). How many is chosen when planning, starting at 3. Without it, the exercise is done in one go, like a run.
- **Time** is the time of a set, or of each rep when reps are tracked too (3 × 3 × 7 s). In seconds or minutes.
- **Same or different** isn't a property of the exercise. A plan and a log each start with one line for all sets; "Different for each set" opens one line per set. Equal sets are shown short (5×8), others in full (12, 10, 9, 8, 7 reps). With one number per set the lines become small boxes side by side.
- **A pyramid is one thing, not nine sets** (the owner, 2026-12-17). The reps can be a number, as many as I can, or a pyramid with its top: "pyramid to 5" is 1-2-3-4-5-4-3-2-1, 25 reps. Sets count whole pyramids: 3×pyramid to 5. The log says how high it went.
- **As many as I can** replaces the number of reps, or the time when there are no reps. Logging then opens set by set, empty.
- **Rest** is part of the plan and never logged: between sets in minutes, and between reps in seconds when each rep has a time. The app uses it to estimate how long the exercise takes.
- **One tap** on how hard it was still logs everything as planned.
- **How long it takes** is separate from what is tracked: the app estimates it, and "Takes about 12 min" can be typed over in the block. What is typed comes first.
- **Climbing** becomes something an exercise trains, next to the body parts, with bouldering or rope. It keeps swaps, colour, order and the number of climbing days.
- **Ticking or unticking later** changes what is asked from now on. Logs show the numbers they hold, so nothing is converted.
- **Suggestions** only change tracked numbers. Edge tracked: the hang rules. Reps or weight: the sets-and-reps rules. Otherwise, or for climbing: the target stays. Equal sets planned, one of them short when logged: a missed target, as today. Sets planned different, or "as many as I can": the plan stays, and last time's result is shown.
- **Negative weight** can be entered for any exercise. Suggestions never go below 0, unless the person's own weight was already below 0; then they move in the usual steps both ways. This replaces "No hangs with negative weight" in `CLAUDE.md`, `architecture.md` §5 and the agents' rules.
- **Identity** of an exercise: movement and grip, without the type.

## Gaps found (against the 59 recommended exercises, and by thinking of others)

Added (the owner, 2026-12-17): **Rest**, because without it repeaters (3 s between hangs) and max hangs (3 min) look the same; **Distance**.

Left out by the owner: an **Each side** switch. 19 of the 59 are done per arm, leg, side or hand, but one side rests while the other works, so it would mislead about rest. It stays in the description.

Waiting for the owner: **more or fewer sets while logging**, when the day goes differently from the plan (5 planned, 4 or 6 done).

Left to the description and the note: problems, tries and grades, circuits of several exercises, as many reps as possible in a fixed time, ranges (8–10), band or rung, left and right with different results, pyramids that don't go 1, 2, 3.

Rule for a new tick: people want to compare that number over time, and it doesn't fit an existing one.

## Alternatives

- **The type cards as they are:** built, but can't combine, and a wrong choice needs converting.
- **Cards that can be ticked together:** "Hang" and "Sets and reps" both contain sets and weight, so the overlap confuses.
- **Hold and Total time as two boxes** (this proposal's first version): not needed: without sets, the time is the whole exercise's.
- **Choosing "fixed" or "dynamic" when making the exercise:** one more thing to understand, and the same exercise can be either from week to week.
- **A pyramid as nine different sets,** with a button that adds the way back down: tried in the prototype, and it isn't how climbers count it.
- **A table with one row per set:** more usual, but a log would be several rows, and offline logs rely on one row that can be sent twice safely.
- **No climbing tag:** climbing sessions people make lose swaps, colour and place.

## Steps

1. Before: back up the live data; count entries with the same person, movement and grip but another type. Give the second a new key, so nobody's history is merged by accident.
2. Migration: the sets of a plan or a log, when they differ, as a list on the same row (`week_items.target_by_set`, `logs.actual_by_set`, checked by the database: at most 20 sets, known numbers only), with the same privacy as the row. Equal sets keep using today's columns, so existing data stays as it is. What the reps are (a number, as many as I can, a pyramid) and the typed duration get a column each. Also `tracks` on `exercise_library` and `exercises`, filled from the type and the numbers used; drop the checks that tie numbers, grip and discipline to the type, and the two `added_kg >= 0` checks; keep filling `type` for the old app. Tests of who can see and change it.
3. `coach-core`: rules by tracked numbers, the new floor, `validate.ts` and the AI limits text. The script's comparisons become tests.
4. App: the form, the fields shown, the text of a target (−10kg), the Excel columns. iPhone's number keyboard has no minus key: the weight field needs its own +/− button.
5. `change_exercise_type()` and the trigger `logs_cleared` are never published: remove them from the branch and the local database.
6. A later migration drops `type`, once no old app is open.

## Consequences

- The feed, the LogBook, Excel and "Download my data" must show sets that differ.
- Comparing progress needs a rule per kind (total reps for max sets): not built, later.
- A hang with no edge ticked isn't compared edge by edge, and gets no hang rules.
- Open, for the `coach`: should a hold with weight and no edge (a weighted plank) get weight suggestions? Proposed: no, the target stays.
- Undo: while `type` is still filled, the old app works with everything except negative weight and new combinations.
