-- Weeks are 7 days on a fixed rhythm (decision 2026-12-18-weeks-of-seven-days.md): week n starts
-- 7 × (n − 1) days after week 1. week_one is that day when it isn't start_date; null: start_date.
-- Seen and changed like the rest of the block (programs' row-level security, can_view()).
alter table public.programs add column week_one date;

-- Running blocks keep the day their current week really started, so publishing this turns nobody late.
-- Until now, week n (n > 1) started the day week n − 1's review was accepted, and a week started at the
-- weekend began on the Monday after. The old app keeps counting that way and ignores week_one.
with cur as (
  select p.id, p.start_date, max(w.week_no) as n
    from public.programs p join public.week_items w on w.program_id = p.id
   where p.status = 'active' group by p.id, p.start_date
), began as (
  select c.id, c.n,
         case when c.n = 1 then c.start_date
              else coalesce((select (r.accepted_at at time zone 'UTC')::date from public.week_reviews r
                              where r.program_id = c.id and r.week_no = c.n - 1 and r.accepted_at is not null), current_date) end as d
    from cur c
), monday as (
  select id, n, d + case extract(isodow from d) when 6 then 2 when 7 then 1 else 0 end as d from began
)
update public.programs p set week_one = m.d - 7 * (m.n - 1)
  from monday m where m.id = p.id and m.d - 7 * (m.n - 1) <> p.start_date;
-- Without an accepted review for week n − 1 (a deload started by "End block"), its week starts on the day this is
-- published: a fresh 7 days, never late. Dates are UTC's: the database doesn't know where people are, so a review
-- accepted just after local midnight may count a day early.
