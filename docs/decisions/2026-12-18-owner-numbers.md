---
date: 2026-12-18T22:00
status: accepted
superseded_by:
affects: [supabase/migrations/20261218170000_owner_numbers.sql, supabase/tests/owner_numbers_test.sql, app/src/lib/numbers.ts, app/src/screens/Numbers.svelte, app/src/screens/Contact.svelte, app/src/App.svelte]
---
# The owner's Numbers are a founder-only screen in the app, worked out live by the database

## Context
The owner had a dashboard of the app so far as a Claude page, a snapshot copied from the database. She wanted it live and "programmed once, then done", without depending on Claude, and without her own two accounts (2026-12-18).

## Decision (the owner chose, 2026-12-18)
- **Database** (`20261218170000_owner_numbers.sql`): `owner_numbers(tz, days)`, security definer, refuses anyone but the founder (`is_founder()`). Returns totals (invited, signed up, the funnel, logs, weeks finished, friends, fist bumps, comments, sends, messages, reports, opened today and this week), one row a day for the last `days` (opened, did something, logs, sign-ups, in the owner's time zone), and taps by name (`taps`, decision 2026-12-18-count-taps). Totals only: no name, email or id. "Opened" is a login renewed that day (`auth.refresh_tokens`, about hourly while the app is open).
- **Left out**: the founder's account and any in `not_counted (user_id)` (her other accounts), from every figure, invitations too. `not_counted` has row-level security and no policy: nobody reads or writes it through the app; a row is added with a command on the database (ids are not put in the repository).
- **App**: `#/numbers` (`Numbers.svelte`, `numbers.ts`), linked "Numbers" in Profile → Help and contact, for the founder only, next to "Reported problems".

## Alternatives
- **A Claude dashboard with live queries** (Supabase connector): depends on Claude and a connector.
- **A separate web page logging in to Supabase**: the same work plus a second login and a second place to keep up.
- **Supabase's reports or a dashboard service**: can't easily leave the owner out; another account, maybe a cost.

## Steps
1. Migration and `supabase/tests/owner_numbers_test.sql` (only the founder, her accounts left out, no email or id, `not_counted` closed).
2. Screen, link, route; `e2e/numbers.spec.ts`.
3. Publish (database first), then add the owner's second account to `not_counted` with a command.

## Consequences
- Each opening runs about twenty counts over every table: milliseconds at today's size; at public scale, sum old days up once a day.
- A new kind of number is a new migration replacing the function.
