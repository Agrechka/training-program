---
date: 2026-12-18T13:00
status: accepted
superseded_by:
affects: [supabase/migrations/20261218140000_times_a_week.sql, coach-core/src/limits.ts, app/src/screens/Editor.svelte]
---
# One exercise can be done up to 35 times a week (5 a day), not 7

## Context
"Times a week" in the block editor stopped at 7, and the database refused more (`exercises.sessions_per_week between 1 and 7`, first migration). The owner wants the same exercise several times on a day (2026-12-18), for example short mobility or finger rehab sessions, and asked for at least 5 a day. Everything else already handles more: each time is its own `week_items` row (`session_no` from 1, unique per exercise and week), the week shows one card each, and Auto-plan already allows two of the same exercise on a day (it costs more, so it spreads them).

## Decision (the owner chose, 2026-12-18)
- Up to 35 a week: `LIMITS.maxTimesAWeek` in `coach-core/src/limits.ts`, used by the editor's field and its check.
- The database check becomes `between 1 and 35` (migration `20261218140000_times_a_week.sql`). It only loosens the check, so the old app (stopping at 7) keeps working during publishing.

## Alternatives
- 14 (twice a day): the first proposal; the owner wanted at least 5 a day.
- No upper limit: a typo (350) would make 350 cards in a week; a limit that matches what is useful is safer.

## Steps
1. `supabase/tests/times_a_week_test.sql`: 35 makes 35 sessions; 36 and 0 are refused.
2. `e2e/edit-week.spec.ts`: Mobility set to 10 a week gives 10 cards, this week and the next.

## Consequences
- Auto-plan with many of the same: 10 a week gives 1 or 2 a day, 35 gives 5 every day (tried by hand).
- Coaching rules (rest between hang sessions, etc.) still apply through Auto-plan's costs; nothing stops a person from planning 5 hang sessions in a day by hand.
