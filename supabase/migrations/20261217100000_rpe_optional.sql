-- A problem report (2026-12-16): when "Suggest next week's target" is off, asking for an RPE only slows logging down.
-- The app now lets those be logged as done without one; the database no longer requires it for any log.
-- Next week's suggestions already keep the target when the last log has no RPE (coach-core/src/suggest.ts).
-- Only loosens: the old app always sends an RPE with a done log, so it keeps working.
alter table public.logs drop constraint logs_check; -- no "if exists": a different name must fail loudly, not pass silently
