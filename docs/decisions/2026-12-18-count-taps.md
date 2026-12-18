---
date: 2026-12-18T21:30
status: accepted
superseded_by:
affects: [supabase/migrations/20261218160000_taps.sql, supabase/tests/taps_test.sql, app/src/lib/taps.ts, app/src/App.svelte, app/src/screens/Contact.svelte, app/src/screens/Week.svelte, app/src/screens/BlockGuide.svelte, app/src/screens/Editor.svelte, app/src/screens/Account.svelte]
---
# Taps on chosen buttons, and screens opened, are counted in one table nobody reads through the app

## Context
The owner made a dashboard of the app so far (her own two accounts left out) and wanted to know how many people tap "Support GetStrong" (it opens her Ko-fi page). The app recorded nothing. She then asked for the same for the other buttons (2026-12-18). Many actions already leave a row (a log, "Finish week", a new block, fist bumps, comments, friend requests, messages, reports); some don't: Support, Auto-plan week, Undo, moving a card, Download my data, the "i" explanations, and which screens are opened.

## Decision (the owner chose, 2026-12-18)
- **Database** (`20261218160000_taps.sql`): `taps (id, user_id → profiles on delete cascade, name, created_at)`, one row per tap. `name` is checked by the database: `support`, `auto_plan`, `undo`, `move_card`, `download_data`, `info_block`, `info_start_date`, or `screen:<name>` (lowercase letters only, never an id from the address). Row-level security: a signed-in person inserts only their own taps; no select, update or delete through the app; signed-out visitors nothing. In "Download my data" (`my_data()` gains `taps`); deleted with the account.
- **App**: `tap(name)` in `app/src/lib/taps.ts` saves in the background; the button works at once either way; offline, a tap isn't counted (taps don't go through the outbox). `App.svelte` counts each screen opened while signed in (`screenOf(route)`: "#/person/1a2b" is `screen:person`).
- **Counting**: read-only queries on the live database for the owner's dashboard, without her accounts. Nothing in the app shows them.
- **Adding a button**: a name in the migration's list (a new migration once live) and in `TapName`, a `tap()` in the button, and a line in `taps_test.sql` if it's a new kind.

## Alternatives
- **A table per button** (the first version, never published): one migration and test each time.
- **Every tap, automatically**: more rows, mostly noise, and recording everything people tap needs a privacy notice before opening to the public.
- **An outside analytics service**: ready-made charts, but a new service, a cost as the app grows, the data leaving the database, and privacy wording.
- **Ko-fi's own statistics** for Support: can't tell taps in the app from other visits.

## Steps
1. Migration, `supabase/tests/taps_test.sql`; `account_test.sql` checks taps are in the download.
2. `taps.ts` (`app/test/taps.test.ts`), the buttons, `App.svelte`; `e2e/account.spec.ts` (Support, screens) and `e2e/plan.spec.ts` (Auto-plan, moves, Undo).
3. Publish: database first; the old app ignores the table; the new app before the migration just fails to count.

## Consequences
- Rows: a few dozen a person a day (mostly screens), about 100 bytes each: no concern on Supabase's free plan at today's scale; at public scale, count less or sum up old rows by day.
- Someone could tap many times: the dashboard can count people as well as taps.
- Nothing before publishing was recorded, nor until `20261218180000_taps_grant.sql`: the first migration relied on default rights, which the live project doesn't give (`findings/2026-12-18-live-tables-get-no-rights.md`).
