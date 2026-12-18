---
date: 2026-12-18T17:30
status: accepted
superseded_by:
affects: [app/src/screens/Editor.svelte, app/src/screens/Week.svelte, app/src/lib/dates.ts, app/src/lib/data.svelte.ts]
---
# A new block suggests starting on Monday, and a restart keeps the block's weekday

## Context
Since `2026-12-18-weeks-of-seven-days.md`, every week is 7 days from week 1's day 1, and a next block started within 14 days keeps that rhythm. So the weekday chosen for the first block of a training program (or the first block after a break) becomes the weekday of every week and every block after it. The Editor's "Start date" was a bare date field filled with today, with nothing saying it mattered: someone starting on a Thursday would have Thursday-to-Wednesday weeks for good. The owner wants people nudged to start on Monday, or on the day they think of as the start of their week (2026-12-18).

"Restart" (inactive, past day 14) started the block again today, which could change the weekday by accident too.

## Decision (the owner chose, 2026-12-18)
- **Editor, when the start date is free** (no rhythm to keep): "Start" with three choices: "Today · Friday", "Monday · 21 December" (chosen in advance) and "Other day" (opens the date field). On a Monday, only "Today · Monday" and "Other day". Under them one line that follows the choice: "Every week and block starts on a Monday." (shortened by the owner to fit one line). A block starting on a later Monday shows at once and can be planned, as any block to come (`stateOf` = `waiting`). When the rhythm is kept, the fixed date with its "i" is unchanged.
- **Restart** starts week 1 on the block's own weekday nearest today, at most 3 days before or after (`sameWeekdayNear` in `app/src/lib/dates.ts`). Before: week 1 has fewer days left, as with a kept rhythm. After: the week waits and can be planned. The inactive card says "Start again from week 1, today." / "…from Monday." / "…on Monday."
- No database change: `create_program()` already takes any `start_date`.

## Alternatives
- **Fill the field with next Monday** and keep the field: simpler, but starting today means typing a date.
- **Only a line under the field**, today still the default: the weakest nudge.
- **Restart on the most recent day of the weekday** (the owner's first answer): on the day before it, week 1 would have one day left and be late the next day. The nearest day, at most 3 days away, was chosen instead and the owner was told.
- **Restart today, as before**: changes the weekday without anyone choosing it.

## Steps
1. `nextMonday`, `sameWeekdayNear`, `weekdayOf` in `dates.ts`, tested in `app/test/dates.test.ts`.
2. Editor and Week screen; `restartBlock` in `data.svelte.ts`.
3. `e2e/start-day.spec.ts` (a Friday and a Monday); e2e tests that start a block through the Editor and tick at once choose "Today".

## Consequences
- Most people will start their first block on a Monday and may wait up to 6 days; the block can be planned meanwhile, and "Today" is one tap.
- The weekday can still be changed deliberately: "Other day", or a next block after a break of more than 14 days.
