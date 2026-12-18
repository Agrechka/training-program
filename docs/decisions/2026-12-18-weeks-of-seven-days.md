---
date: 2026-12-18T16:00
status: accepted
superseded_by:
affects: [app/src/lib/data.svelte.ts, app/src/lib/pace.ts, app/src/lib/order.ts, app/src/screens/Week.svelte, app/src/screens/Review.svelte, app/src/screens/Editor.svelte, app/src/screens/Person.svelte, app/src/lib/excel.ts, supabase/migrations/]
---
# Every week is 7 days, on a fixed rhythm from the block's first day; more than a week late, the block restarts

## Context
A week's start is worked out in the app (`loadWeek` in `app/src/lib/data.svelte.ts`): week 1 starts on `programs.start_date`, every later week on the day the previous week's review was accepted (`week_reviews.accepted_at`, set by "Start week n" after "Finish week"). Day 1 is that day, or the Monday after if it was a Saturday or Sunday (`firstWeekday` in `app/src/lib/pace.ts`). So weeks have any length: a week finished on day 10 makes the next one start 10 days after the last, and the home card says "7 days over" until then.

Problem report e3bbf859 (the calendar should follow the week plan, pull request 4) needs to know which date a planned Tuesday is. With weeks of any length and a weekend exception, the three reviews of that fix found a new edge case each round (a weekend start, a week past 7 days, Auto-plan after a weekend). The owner decided (2026-12-18) to make the weeks themselves simple first.

## Decision (the owner chose, 2026-12-18)
**The rhythm.**
- A block's week 1 starts on the day chosen in the Editor ("Start date"), whatever weekday it is: no weekend exception.
- Week n starts exactly 7 × (n − 1) days later. Every week, the deload week included, is 7 days.
- A next block started while a week was still in place (its deload week started less than 14 days ago) starts exactly 7 days after that deload week started: the Editor shows that date and it can't be changed. Otherwise (the first block, or after a break) it starts on the day chosen.

**Finishing early.** Before its 7 days are over, a week can be finished only once every exercise is logged, done or skipped (owner, 2026-12-18): until then "Finish week" is greyed out, with "Log or skip every exercise to finish before Monday" (day 8) under it; `#/review` sends back home. Once finished, home shows the next week at once (the owner changed her mind after the demo, 2026-12-18: staying on the finished week left nothing to do): it can be planned (Auto-plan, moves, Edit week) but nothing ticked until its day 1. The card says "Starts Monday", the bottom "Deload week starts Monday 21 December" instead of "Finish week". A block whose start date is later looks the same. So does a deload week after "End block" in the middle of a week: it shows at once and can be planned, and is ticked from its day 1 on the rhythm (owner, 2026-12-18). "End block" doesn't ask for everything to be logged first: ending a block is a choice, not a finished week. The check is in the app: the database would still accept an early finish from an old app.

**Finishing late.** A week can be finished during the next 7 days (days 8 to 14): everything goes on, and the next week has the days it has left (its pace counts from its own day 1, so it may start behind). Not finished by the end of day 14: the person is **inactive**. Home shows one card instead of the week: "Stopped in week 2", "It’s been a while.", "Start again from week 1, today. Your logs stay in your LogBook." and one button, "Restart Strength" (words by the designer; in the deload week: "Choose your next block"). It starts the same block again at week 1, from today (a new block with the same exercises and last targets; the old one ends). What was logged stays in the LogBook.

**Where it changes, component by component.**
- Database (one migration, no new table): `programs.week_one date`, the day week 1 of the rhythm starts: `start_date` for every block, except active blocks, where it's set so their current week keeps the day it really started (from the last accepted review; without one, as in a deload started by "End block", the week starts on the day of publishing: a fresh 7 days; dates are UTC's). Without it, a block running late today would turn inactive at once when this is published. Existing row-level security on `programs` covers the column; a test in `supabase/tests/` checks it's set and seen only by the owner and who may see the block. `start_date` keeps the day the person chose and is not rewritten.
- `data.svelte.ts`: `week.started` = `week_one` + 7 × (weekNo − 1) (`weekStart`); the state comes from `stateOf` in `pace.ts`: `waiting` (before day 1), `running`, `late` (days 8–14), `inactive`. `restartBlock`, `rhythmStart`.
- `pace.ts`: no weekend exception (`firstWeekday` = the weekday of `started`); "7 days over" becomes "late" until day 14.
- Week screen: the finished-early state and the inactive card. Review screen: unchanged, except that "Start week n" no longer decides the date.
- Editor: the start date of a next block, fixed when the rhythm goes on.
- `excel.ts`: exported weeks are dated from `week_one`. (`coach-core/src/timeline.ts` isn't used by the app; unchanged.)
- Problem report e3bbf859 (pull request 4) is then simplified on top: a planned weekday is that week's day, `started` + its place; a later day can't be done yet.

**Old app during publishing.** The old app ignores `week_one` and keeps counting from `accepted_at` for the few minutes before the new one is live; nothing is written differently.

## Alternatives
- **Keep weeks of any length** and patch each edge case in the report fix: rejected by the owner; three review rounds kept finding new ones.
- **A week started at the weekend begins on Monday** (today's rule): rejected; the first week starts on the real day.
- **Rewrite `start_date` of active blocks** instead of adding `week_one`: rewrites what people chose, and the LogBook shows that date.
- **Next week starts as soon as the last is finished**: weeks would have different lengths.
- **Home stays on the finished week until the next one starts** (the owner's first choice): in the demo, nothing could be planned and "Week done" read wrong.
- **Inactive offers "go on" or "end block" too**: the owner chose one button, restart.

## Open
- The words are the designer's (2026-12-18).
- A pause for a trip or injury (`pauses`, nothing in the app creates one yet) would move the rhythm: not part of this.
