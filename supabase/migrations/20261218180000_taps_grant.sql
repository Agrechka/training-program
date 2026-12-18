-- The live project gives new tables no rights by default (the local stack does), so taps couldn't be added from the
-- app (decision 2026-12-18-count-taps.md). Written out, as for problem_reports and messages: a signed-in person may
-- add a tap with its name only (user_id and created_at take their defaults); nothing else, for anyone.
revoke all on public.taps, public.not_counted from anon, authenticated;
grant insert (name) on public.taps to authenticated;
