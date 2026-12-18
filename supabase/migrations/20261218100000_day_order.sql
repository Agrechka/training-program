-- The place of a session within its planned day (0 first). Null: the usual order (climbing, fingers, strength, mobility, cardio).
-- Week items already have row-level security: only the owner of the block writes them, and who may see the owner reads them.
alter table public.week_items add column day_order smallint check (day_order between 0 and 999);

-- A new week starts from last week's plan: the day, and now the place in it.
create or replace function public.week_items_copy() returns trigger
language plpgsql security definer set search_path = '' as $$
declare e record;
begin
  select type, program_id into e from public.exercises where id = new.exercise_id;
  if e is null then raise exception 'exercise not found'; end if;
  new.type := e.type;
  new.program_id := e.program_id;
  if tg_op = 'INSERT' and new.day is null then
    select day, day_order into new.day, new.day_order from public.week_items
     where exercise_id = new.exercise_id and week_no = new.week_no - 1 and session_no = new.session_no;
  end if;
  return new;
end $$;
