---
date: 2026-12-18T09:00
status: accepted
superseded_by:
affects: [coach-core/src/autoplan.ts, coach-core/src/limits.ts, app/src/screens/Week.svelte, app/src/screens/ItemCard.svelte, supabase/migrations/20261218100000_day_order.sql]
---
# The week is planned with "Auto-plan week" on My week, and changed by dragging cards; the separate planning screen goes

## Context
"Plan your week" opened a separate screen (`Plan.svelte`) where each exercise was dragged, or tapped then tapped onto a day. The owner didn't like it (2026-12-18): she wanted the app to place the exercises itself, following the block's planning tips (`coach-core/src/guide.ts`), with a new arrangement on each tap, and then to drag any exercise to another day or another place in a day, on My week itself.

## Decision
- **The planner** is pure logic in `coach-core/src/autoplan.ts`. Each session gets a role (climbing: project, limit, pumpy, easy; campus, hang, strength, mobility, cardio) from its catalog key or its tags (`roleOf`). A plan's cost adds penalties for each tip it breaks, per block (`costOf`): hard days back to back, hangs not on a hard climbing day or closer than 3 days, strength the day before a hard day, campus the day after one, pumpy sessions less than 3 days apart, no rest before a project day, no full rest day, long days. The day gaps are in `LIMITS.plan`. `autoplan` builds 120 plans (greedy placement with chance, then moves that lower the cost), keeps those within 3 points of the best, and picks one that differs from the current plan. At most one climbing session a day. Session numbers are not used to plan: "1/2" and "2/2" are given afterwards in the week's order, from the week's day 1, then by place in the day (`app/src/lib/order.ts`, the owner's rule, 2026-12-18). In each day: campus and hangs, climbing, strength, others, mobility, cardio.
- **Mid-week**, what is logged (done or skipped) stays on its day; the rest is placed from today to the week's end (the owner's choice).
- **The place in a day** is a new column, `week_items.day_order` (0 first, null: the usual order), in migration `20261218100000_day_order.sql`. `week_items` already has row-level security (owner writes, `can_view` reads); `supabase/tests/day_order_test.sql` checks who can set and see it. The next week copies the day and the place, as before for the day (the owner's choice: copy last week's plan).
- **My week** shows the 7 days in the week's order once something is planned (empty days say "Rest"), with "Not planned" on top when some aren't. Each card has a grip on the right: dragging it shows a line where it will go, in any day or place. The page scrolls near the screen's edges. While a card moves (dragged, or its grip tapped), 7 day squares come up at the bottom: dropping or tapping one puts the card at the end of that day, without scrolling to it (the owner's choice, option A, over a "Plan by hand" mode and a strip always shown).

## Alternatives
- Keep `Plan.svelte` and add an auto-plan button there: two places to plan, which the owner didn't want.
- Order within a day only by the block's order, without a column: no database change, but a dragged order wouldn't stay.
- An exact solver: more code for a week of about 12 sessions, where 120 tries already find plans that follow every tip in the tests.

## Steps
1. Migration and database test (`npx supabase test db`): the column, its limits, who can change it, the next week keeping it.
2. `autoplan.ts` with tests for each block's tips (`coach-core/test/autoplan.test.ts`).
3. My week: the button, the days, the grip and dragging (`e2e/plan.spec.ts`).
4. Publishing: the database first; the old app ignores the new column.

## Consequences
- The tips in `guide.ts` and the rules in `costOf` must change together.
- The grip is a button: tapping it or pressing Enter shows the squares, so moving works without dragging.
- A custom climbing session without tags counts as a limit session.
