---
date: 2026-12-17T18:30
status: accepted
superseded_by:
affects: [app/src/screens/ExerciseForm.svelte, app/src/lib/values.ts, app/src/lib/library.ts, app/src/lib/data.svelte.ts, coach-core/src/suggest.ts, coach-core/src/limits.ts, coach-core/src/validate.ts, coach-core/src/swap.ts, coach-core/src/order.ts, supabase/migrations]
---
# An exercise is a number of sets; people tick what they track in a set, instead of choosing a type

## Context

The owner tried the four type cards (`2026-12-17-exercise-type-chosen-and-correctable.md`) and still found them confusing: some exercises need sets and reps and a time, and a climbing session isn't a useful type. They also want weight taken off with a pulley, which the rules forbade. The database already has a column for every number (`week_items`); the type mostly decides which ones show. Sets aren't always equal either: 5 max sets of pull-ups, or hangs where each has its own time, weight and edge. Study: `docs/findings/2026-12-17-exercise-type-is-redundant.md`.

## Decision

- **What to track:** any of Sets, Reps, Edge size (with the grip), Time, Weight, Distance (km or m), in two rows of three. "Weight" is the weight used, not body weight; the owner tried "Added weight" and went back (2026-12-17): a dumbbell isn't added to anything, and +10kg or −5kg makes it clear. With Sets ticked, the others describe one set. Ticking none is fine: only how hard it was, and a note.
- **Sets** is a tick like the others (the owner looked for it and didn't find it in the first prototype). How many is chosen when planning, starting at 3. Without it, the exercise is done in one go, like a run.
- **Time** is the time of a set, or of each rep when reps are tracked too (3 × 3 × 7 s). In seconds or minutes.
- **Same or different** isn't a property of the exercise. A plan and a log each start with one line for all sets; "Different for each set" opens one line per set. Equal sets are shown short (5×8), others in full (12, 10, 9, 8, 7 reps). With one number per set the lines become small boxes side by side.
- **Max set** (the owner's words, instead of "As many as I can") replaces the number of reps, or the time when there are no reps. Logging then opens set by set, empty.
- **Rest** is part of the plan and never logged: between sets in minutes, and between reps in seconds when each rep has a time. The app uses it to estimate how long the exercise takes.
- **More or fewer sets on the day** than planned can be logged.
- **One tap** on how hard it was still logs everything as planned. The card stays open (the owner, 2026-12-17) and says under the numbers what the chosen one means, for example "8 Hard: 2 reps left" (`coach-core/src/rpe.ts`). For a hang it depends on the hang's length (the owner, 2026-12-17): RPE 8 is 8/10 of the longest you could have held, so about 1 s more after 5 s, 3 s more after 10 s. A fixed "3 seconds left" was wrong for short hangs. It is a rule of thumb: no measured scale for hangs was found.
- **Last time:** the card and the block editor show in one line the last time the same exercise was done, in any block: date, numbers with weight and edge, RPE. No note and no "Last time" (the owner, 2026-12-17).
- **How long it takes** is estimated by the app. A tracked time comes first.
- **Climbing** becomes something an exercise trains, next to the body parts, with bouldering or rope. It keeps swaps, colour, order and the number of climbing days.
- **Ticking or unticking later** changes what is asked from now on. Logs show the numbers they hold, so nothing is converted.
- **Suggestions** only change tracked numbers. Edge tracked: the hang rules. Reps or weight: the sets-and-reps rules. Otherwise, or for climbing: the target stays. Equal sets planned, one of them short when logged: a missed target, as today. Sets planned different, or max sets: the plan stays, "Adaptive" (the owner's word, 2026-12-17, before: "Suggest next week's target") isn't offered, nor for time, distance or climbing (`canAdapt`); then no RPE is required, and last time's result is shown.
- **Negative weight** can be entered for any exercise. Suggestions never go below 0, unless the person's own weight was already below 0; then they move in the usual steps both ways. This replaces "No hangs with negative weight" in `CLAUDE.md`, `architecture.md` §5 and the agents' rules.

## Gaps found (against the 59 recommended exercises, and by thinking of others)

Added (the owner, 2026-12-17): **Rest**, because without it repeaters (3 s between hangs) and max hangs (3 min) look the same; **Distance**.

Left out by the owner: an **Each side** switch. 19 of the 59 are done per arm, leg, side or hand, but one side rests while the other works, so it would mislead about rest. It stays in the description.

Left to the description and the note: problems, tries and grades, circuits of several exercises, as many reps as possible in a fixed time, ranges (8–10), band or rung, left and right with different results, pyramids.

Rule for a new tick: people want to compare that number over time, and it doesn't fit an existing one.

## Alternatives

- **The type cards as they are:** built, but can't combine, and a wrong choice needs converting.
- **Cards that can be ticked together:** "Hang" and "Sets and reps" both contain sets and weight, so the overlap confuses.
- **Hold and Total time as two boxes** (this proposal's first version): not needed: without sets, the time is the whole exercise's.
- **Choosing "fixed" or "dynamic" when making the exercise:** one more thing to understand, and the same exercise can be either from week to week.
- **Pyramids** (1-2-3-4-5-4-3-2-1): tried in the prototype as nine sets, then as a kind of reps. Too niche for a choice on every exercise (the owner, 2026-12-17): they go in the description, with the total reps if someone wants to compare.
- **A table with one row per set:** more usual, but a log would be several rows, and offline logs rely on one row that can be sent twice safely.
- **No climbing tag:** climbing sessions people make lose swaps, colour and place.

## How it was built

- **The type stays as a hidden label**, set once when the exercise is made (`typeFor` in `coach-core/src/tracks.ts`), and stays part of its identity: movement, type and grip. The proposal was to drop it. Keeping it means no row of the live database is rewritten, no history can be merged by accident, and the old app keeps working. The ticks (`exercise_library.tracks`) decide everything else. An entry from before has none: they are worked out from its type and numbers (`tracksOf`).
- **Sets that differ** are a list on the same row (`target_by_set`, `actual_by_set`), checked by the database (`valid_sets`: 1 to 20 sets, known numbers only), with the privacy of the row. Equal sets use the columns there were.
- **Migration** `20261217120000_tracked_numbers.sql` only adds columns and loosens checks. `change_exercise_type()` from the first design was never published and is gone.
- **Changing the ticks** first moves this week's sessions still to do to the new numbers, then saves the entry, so a lost connection in between can be repeated. It waits for logs still on the phone. A trigger copies the grip and the kind of climbing to the owner's blocks.
- **Left out:** typing over "Takes about 12 min". A tracked time already comes before the estimate, and nobody has needed more yet.

## Consequences

- The feed, the LogBook, Excel and "Download my data" must show sets that differ.
- Comparing progress needs a rule per kind (total reps for max sets): not built, later.
- A hang with no edge ticked isn't compared edge by edge, and gets no hang rules.
- A hold with weight and no edge (a weighted plank) gets no weight suggestions: the target stays. For the `coach` to reconsider, like the words for each RPE.
- Undo: publish the previous app. It ignores the new columns, so it shows max sets and sets that differ without their numbers, but nothing is lost.
