-- Optional day plan: which day of the week each session is planned for (1 = Monday).
alter table public.week_items add column day int check (day between 1 and 7);

-- A new week starts from last week's plan.
create or replace function public.week_items_copy() returns trigger
language plpgsql security definer set search_path = '' as $$
declare e record;
begin
  select type, program_id into e from public.exercises where id = new.exercise_id;
  if e is null then raise exception 'exercise not found'; end if;
  new.type := e.type;
  new.program_id := e.program_id;
  if tg_op = 'INSERT' and new.day is null then
    select day into new.day from public.week_items
     where exercise_id = new.exercise_id and week_no = new.week_no - 1 and session_no = new.session_no;
  end if;
  return new;
end $$;

-- "Easy continuous climbing" became "Sport climbing session". Own names and descriptions are kept.
-- The name trigger renames the block exercises; moving their key relinks them.
update public.exercise_library l
   set movement_key = 'sport-climbing-session',
       name = case when name = 'Easy continuous climbing' then 'Sport climbing session' else name end,
       description = case when description like 'RPE 5 · 2–3 rounds of 20–30 min without stopping%'
         then E'RPE 6 · 5–8 routes\nRest 10 min between routes.\n\n1–2 grades below your onsight level, in different styles. Climb each one well, and rest on the route before you get pumped.'
         else description end
 where movement_key = 'easy-continuous-climbing' and type = 'SESSION'
   and not exists (select 1 from public.exercise_library o
     where o.user_id = l.user_id and o.movement_key = 'sport-climbing-session' and o.type = 'SESSION');
update public.exercises
   set movement_key = 'sport-climbing-session',
       name = case when name = 'Easy continuous climbing' then 'Sport climbing session' else name end
 where movement_key = 'easy-continuous-climbing' and type = 'SESSION';
