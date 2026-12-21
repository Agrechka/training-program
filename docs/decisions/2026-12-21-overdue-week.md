---
date: 2026-12-21T18:00
status: accepted
superseded_by:
affects: [app/src/screens/Week.svelte, app/src/screens/Person.svelte, app/src/lib/pace.ts, app/src/lib/dates.ts, app/src/lib/icons.ts]
---
# A week whose 7 days are over says so, on my home page and on a friend's, and every day shows its date

## Context
Since `2026-12-18-weeks-of-seven-days.md`, a week not finished by its day 7 is "late" until day 14, then "inactive". While late, the home card looked like a running week: "Trained this week", the time, and only a small pink "Finish by Thursday" on the right. "Auto-plan week" was still offered, "Finish week" sat at the very bottom, and a "Today" tag landed on one of the old week's days (the weekday of today), which read as "this is now". A friend's page showed an old week exactly like a current one. Days had no dates, so nothing told the two apart. The owner asked for it to be clear that a week is over and should be ended, on both screens, and for dates beside the weekdays (2026-12-21). Mockups by the `designer` agent; the owner chose after four rounds.

## Decision (the owner chose, 2026-12-21)
- **My week, late (days 8–14)** — `Week.svelte`:
  - The card keeps its progress (time trained, the 7 bars, the day letters), so logging a forgotten exercise visibly fills it. "Week 1 is over." (or "Deload week is over.") replaces "Trained this week" as the card's headline. On the right, "Finish by Thursday 24" (`pace.ts`: the date too, since the week itself began on a weekday). Under the bars, "4 not logged" or "Every exercise logged".
  - Under the card, "Finish week 1", then a thin line "Past week · 11–17 Dec", then the days. No "Auto-plan week" and no trophy: a week that is over is finished, not planned, and an achievement can be added in the new week with any date (owner, 2026-12-21; this replaces, for a week that is over, the 2026-12-18 rule that Auto-plan works in a late week). "Edit week" and moving cards stay, so a forgotten exercise can still be added or logged on its day. Nothing at the bottom.
  - "Finish week 1" with something not logged asks in the page: "4 exercises aren’t logged. Finish week 1 and count them as skipped?" [Yes, finish] [Not yet]. Yes saves a skip for each (on its planned day, else the week's last), waits for them to reach the server, then opens the review as before. Skipped and not logged get the same next-week target ("hold"); only the reason shown differs ("skipped last week").
  - The deload week asks its usual question there instead.
- **A friend's page** — `Person.svelte`: when their week is late or inactive, a band above the days: a clock, "Week 1 ended 4 days ago" (then "1 week ago", "3 weeks ago": `endedWords` in `pace.ts`) and "11–17 Dec", in a pale tint of `--warn` (`rgb(185 58 36 / 0.08)`, text `--warn`), `role="note"`. It says the week ended, never that it wasn't finished. The week's day 1 comes from `week_one` (or the block's start for old blocks).
- **Dates beside the weekdays**, everywhere a week is listed by day (my week, a friend's): "Friday 11 Dec", the date short and muted (`shortDay` in `dates.ts`). "Today" only in a running week.
- A clock icon (Tabler, MIT) in `icons.ts`.

## Alternatives
- **My week:** a pale red band under "Finish week 1" (too much on the owner's own screen); everything in the card with a white button (lost the progress); a dot beside the numbers (too quiet); the days greyed (hard to read). A dark band like the home card, on both pages: on a friend's page it looked like a button.
- **A friend's page:** a grey band or a muted line (too quiet), pale yellow (means "new" in Stokes), the dark band (above).
- **Unlogged exercises left as they were** when finishing late: the review showed them as "not done" anyway; the owner preferred to say so and count them as skipped.

## Steps
1. `npm test` (`dates.test.ts`, `pace.test.ts`), `e2e/overdue-week.spec.ts` (the card, the question, the skips in the database, a friend's band, dates, a running week without either), `e2e/week-rhythm.spec.ts`.

## Consequences
- `--warn` now also marks "a week that is over" on a friend's page, besides errors and what can't be undone.
- The "Move to" day squares still show only letters: dates would crowd them.
