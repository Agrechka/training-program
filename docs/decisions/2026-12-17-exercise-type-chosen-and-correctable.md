---
date: 2026-12-17T16:30
status: superseded
superseded_by: 2026-12-17-track-numbers-instead-of-type.md
affects: [app/src/screens/ExerciseForm.svelte, app/src/lib/library.ts, app/src/lib/data.svelte.ts, supabase/migrations/20261217110000_change_exercise_type.sql]
---
# The type of an exercise is chosen on sight, and can be corrected later without rewriting logs

Never published: replaced the same day, before its migration left this branch.

## Context

The form for an exercise someone makes had a "Type" menu that started on "Reps". Someone who didn't notice it got reps without choosing, and the type couldn't be changed once saved. The type decides which numbers are logged, next week's suggestion (`coach-core/src/suggest.ts`), swaps and colours, and it is part of what makes two exercises the same (`movement_key` + `type` + `grip`).

## Decision

Chosen by the owner on 2026-12-17.

- **The form** asks "What do you log?" with four cards, each with an example. Nothing is chosen in advance, and saving without choosing says so. The same cards appear when editing.
- **Correcting** the type, grip or discipline changes my entry and all my blocks in one step, in the database function `change_exercise_type()`.
- **Logs are never rewritten.** `week_items.type` keeps the type a session was logged with. Only this week's sessions that aren't done switch, with a starting target (`startTarget` in `app/src/lib/values.ts`). Past weeks stay as they were.
- **Clearing** a log made with the old type gives that session the new one (trigger `logs_cleared`), so it can be logged again.

## Alternatives

- **Guess the type from the name:** saves a tap, but a wrong guess is as easy to miss as the old default, and names come in any language.
- **No type, people tick the numbers they log:** the most flexible, but suggestions, hang history, swaps and the Excel export all depend on the type.
- **Allow the change only before the first log:** simpler, but people notice the mistake while logging.
- **Several requests from the app instead of a database function:** a lost connection in between would leave blocks half changed.

## Consequences

- `exercises.type` and `week_items.type` can now differ. To show a session, use the item's type; to plan one, use the exercise's type and `targetOf()` (`data.svelte.ts`).
- Suggestions only read logs of the current type, so progress starts again after a correction.
- A copy someone else made keeps its own type.
- To undo: drop the function and the trigger. Exercises already corrected stay valid.
