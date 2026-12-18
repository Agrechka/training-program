---
date: 2026-12-18
status: current
superseded_by:
evidence: supabase/tests/taps_test.sql
---
# The live project gives a new table no rights; the local stack gives it all of them

## Question
Why were taps refused on the live database (no row from the app) when every local test, including the click-through tests, saved them?

## Method
A signed-in friend's insert into `taps`, run on the live database in a transaction rolled back afterwards; then the rights on `public` tables for `authenticated`, live and local, from `information_schema.role_table_grants` and `column_privileges`.

## Result
- Live: `taps` had only `REFERENCES, TRIGGER` for `authenticated` ("permission denied for table taps"); `not_counted` nothing. Local: `taps` had `INSERT, SELECT, …`.
- Older tables were fine: those made before had full default rights, and the newer ones (`problem_reports`, `messages`, `fist_bumps`, `friendships`) already wrote theirs out (`revoke all`, then `grant insert (columns)`).

## Meaning
The live project no longer grants default rights on new tables; the local stack (Supabase CLI) still does, so local tests can't catch a missing grant. Rule (`architecture.md` §5): every new table writes its rights out in its migration, and its database test checks them with `has_table_privilege` / `has_column_privilege`. Fixed for `taps` by `20261218180000_taps_grant.sql` (insert of `name` only).
