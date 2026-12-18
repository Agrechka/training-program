-- An exercise can be done up to 35 times a week (5 a day), not 7: the same exercise can be done
-- several times on a day (decision 2026-12-18-same-exercise-several-times-a-day). Only loosens a check:
-- the old app, which stops at 7, keeps working.
alter table public.exercises drop constraint exercises_sessions_per_week_check;
alter table public.exercises add constraint exercises_sessions_per_week_check check (sessions_per_week between 1 and 35);
