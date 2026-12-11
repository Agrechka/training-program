-- Newer hosted Supabase projects don't grant table privileges to API roles by default.
-- Grant signed-in users access to the app tables; row-level security still decides which rows.
-- allowed_emails stays inaccessible to clients. anon gets nothing.
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles, public.plan_blocks, public.pauses, public.programs, public.exercises,
  public.week_items, public.logs, public.achievements, public.week_reviews
  to authenticated;
revoke all on public.allowed_emails from anon, authenticated;
revoke all on
  public.profiles, public.plan_blocks, public.pauses, public.programs, public.exercises,
  public.week_items, public.logs, public.achievements, public.week_reviews
  from anon;
