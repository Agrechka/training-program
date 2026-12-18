---
date: 2026-12-18T23:30
status: accepted
superseded_by:
affects: [app/src/screens/ExerciseForm.svelte, app/src/screens/SetFields.svelte, app/src/screens/ItemCard.svelte, app/src/lib/values.ts, coach-core/src/tracks.ts, coach-core/src/duration.ts, coach-core/src/suggest.ts, supabase/migrations/20261218190000_each_side.sql]
---
# No difference between left and right until someone taps "Different for each side", wherever one side at a time makes sense

## Context

The owner wants to track one-arm and one-leg exercises, because one side often does better than the other (2026-12-18). `2026-12-17-track-numbers-instead-of-type.md` had left out an "Each side" switch: one side rests while the other works, so it would mislead about rest. Left and right went in the note, where they can't be compared. This replaces that part of it; the rest of that decision stands.

## Decision

- **No difference by default (the owner, after trying the demo):** one line of numbers. "Different for each side" is under it, when planning and when logging, for every exercise that can be done on one side: everything people make that has sets and isn't climbing, and the recommended ones in `canBeOneSided` (`duration.ts`): hangs, repeaters, finger curls, lock-offs, scapular pull-ups, inverted rows, hamstring curls, Arnold press, bench press, triceps extensions. "Same on both sides" goes back. Split in a plan, it stays so the next weeks; split in a log, only there.
- **Always one side at a time:** a checkbox under the six ticks, "Each side: always one arm or leg at a time", says "per side" without splitting. Only with Sets, and not for climbing. The 19 recommended exercises done per arm, leg or side have it on their own (`perSide`, from their timing in `duration.ts`), from the next plan or log on, also in a running block.
- **Numbers:** one line for both sides, as before; one tap on the RPE still logs the plan. "Different for each side" opens a Left and a Right row, with "Same on both sides" and "Different for each set". A set left empty on one side wasn't done.
- **No "Only left" or "Only right"** (the owner, after seeing it built): an exercise is never trained on one side only. The rare case is an exercise of its own, without "Each side". If someone empties a whole side anyway, the log says `Left only`, rather than claiming both were done.
- **Read back:** `3×8 per side +10kg`, `L 3×8 +10kg · R 3×8 +7.5kg` and, on a closed card with many numbers `3 sets per side · 3–5 reps`.
- **Rest and time (the owner):** one side rests while the other works. The estimate counts the work of both sides and the rest once. The app says nothing new about rest.
- **One RPE** for both sides (the owner).
- **Next week:** one target for both sides. Fewer reps or sets on one side: the weaker side decides. Different weights or edges, or a side left empty: the target stays. Planned with both arms and done with one (or the other way round): the target stays too. A plan with different sides stays as it is, like sets that differ.

## How it is kept

- `sides` in `exercise_library.tracks` means always; `each_side` with every plan and log (`base_`, `target_`, `actual_`). Kept with the log, so ticking it later doesn't change what older logs say.
- Left and right are the list of sets there was, each set saying its `side`, the left ones first; only when they differ or one was left empty (`tidy`). The line next to it counts the sets of the side with fewer, and the lowest reps or time.
- `valid_sets` allows 20 sets on each side, and refuses a list where only some sets say their side.
- Same tables and rows, so the same privacy (`can_view()`) and one offline log that can be sent twice. No existing row is rewritten.

## Alternatives

- **Only the checkbox and the 19** (built first): one-arm hangs and lock-offs had no way to tell left from right.
- **A link "One side at a time" first, then "Different for each side"** (proposed): one more step to understand.
Mockups of three options were compared, with the `designer`.

- **Left and right columns, with nothing on the exercise:** with three numbers per set the weights are cut off at 390 px, and pull-ups would offer left and right too.
- **A Both / Left / Right switch:** one side is always hidden, and "Left" could mean "show the left" or "I only did the left".
- **Two logs, or two exercises:** breaks "one log per session", and doubles the sessions counted.
- **Columns for the right side:** eight more on each of three tables.

## Consequences

- The database goes first. Until the new app is live, the old one ignores sides and shows those sets as sets that differ.
- Undo: publish the previous app; the new columns can stay.
- An older log of an exercise marked since becomes "per side" if its numbers or note are changed.
- One-arm and two-arm work of the same exercise share their history: the last log says "per side" when it was one arm, and the person sets the weight when they switch.
- Not built: comparing left and right over time.
- For the `coach` to confirm: the rules for next week.
