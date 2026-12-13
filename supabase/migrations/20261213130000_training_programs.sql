-- A training program ("cycle" here, because the older table `programs` holds its blocks):
-- one name, one goal and one climbing style. Its blocks can repeat a phase or move on, never go back.
create table public.cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  goal text not null check (length(trim(goal)) between 1 and 500),
  climbing text not null check (climbing in ('bouldering', 'sport', 'both')),
  status text not null default 'active' check (status in ('active', 'completed')),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index cycles_one_active on public.cycles (user_id) where status = 'active';

alter table public.cycles enable row level security;
create policy cycles_read on public.cycles for select to authenticated using (public.can_view(user_id));
create policy cycles_write on public.cycles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.cycles to authenticated;
revoke all on public.cycles from anon;

-- Existing blocks: one training program per person, taken from their latest block.
insert into public.cycles (user_id, name, goal, climbing, status)
select distinct on (user_id) user_id, 'Training program', left(trim(goal), 500), coalesce(climbing, 'both'),
       case when status = 'active' then 'active' else 'completed' end
  from public.programs order by user_id, (status = 'active') desc, created_at desc;

alter table public.programs add column cycle_id uuid;
update public.programs p set cycle_id = c.id from public.cycles c where c.user_id = p.user_id;
alter table public.programs alter column cycle_id set not null,
  add foreign key (cycle_id, user_id) references public.cycles (id, user_id) on delete cascade,
  drop column name, drop column goal, drop column climbing;
create index programs_cycle on public.programs (cycle_id);

-- p: {theme, weeks, start_date?, plan_block_id?, exercises: [{name, movement_key, type, ...}]}
-- The block joins the active training program. Phases never go back.
create or replace function public.create_program(p jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  pid uuid;
  cid uuid;
  phases text[] := array['general', 'strength', 'power', 'power_endurance', 'performance'];
  e jsonb;
  eid uuid;
  i int := 0;
  s int;
  t jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into cid from public.cycles where user_id = auth.uid() and status = 'active' for update;
  if cid is null then raise exception 'Create a training program first.'; end if;
  if exists (select 1 from public.programs b where b.cycle_id = cid
             and array_position(phases, b.theme) > array_position(phases, p->>'theme')) then
    raise exception 'This training program is already past that phase.';
  end if;

  insert into public.programs (cycle_id, theme, weeks, start_date, plan_block_id)
  values (cid, p->>'theme', (p->>'weeks')::int,
          coalesce((p->>'start_date')::date, current_date), (p->>'plan_block_id')::uuid)
  returning id into pid;

  if p ? 'plan_block_id' and p->>'plan_block_id' is not null then
    update public.plan_blocks set status = 'active' where id = (p->>'plan_block_id')::uuid;
  end if;

  for e in select * from jsonb_array_elements(coalesce(p->'exercises', '[]')) loop
    t := coalesce(e->'target', '{}');
    insert into public.exercises (program_id, name, movement_key, type, discipline, grip, coach_enabled,
      sessions_per_week, sort_order, base_sets, base_reps, base_seconds, base_added_kg, base_edge_mm,
      base_minutes, base_on_s, base_off_s, base_reps_per_set)
    values (pid, e->>'name', e->>'movement_key', e->>'type', e->>'discipline', e->>'grip',
      coalesce((e->>'coach_enabled')::boolean, true), coalesce((e->>'sessions_per_week')::int, 1), i,
      (t->>'sets')::int, (t->>'reps')::int, (t->>'seconds')::int, (t->>'added_kg')::numeric,
      (t->>'edge_mm')::numeric, (t->>'minutes')::int, (t->>'on_s')::int, (t->>'off_s')::int,
      (t->>'reps_per_set')::int)
    returning id into eid;
    for s in 1 .. coalesce((e->>'sessions_per_week')::int, 1) loop
      insert into public.week_items (exercise_id, program_id, type, week_no, session_no, target_sets,
        target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s,
        target_off_s, target_reps_per_set, reason)
      values (eid, pid, '', 1, s, (t->>'sets')::int, (t->>'reps')::int, (t->>'seconds')::int,
        (t->>'added_kg')::numeric, (t->>'edge_mm')::numeric, (t->>'minutes')::int, (t->>'on_s')::int,
        (t->>'off_s')::int, (t->>'reps_per_set')::int, 'starting target');
    end loop;
    i := i + 1;
  end loop;
  return pid;
end $$;

-- Comments belong to the planned exercise instead of its log, so they work before it's done
-- and survive clearing the log.
alter table public.comments add column week_item_id uuid references public.week_items (id) on delete cascade;
update public.comments c set week_item_id = l.week_item_id from public.logs l where l.id = c.log_id;

create function public.week_item_owner(wid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select p.user_id from public.week_items w join public.programs p on p.id = w.program_id where w.id = wid
$$;
revoke execute on function public.week_item_owner(uuid) from public, anon;
grant execute on function public.week_item_owner(uuid) to authenticated;

create or replace function public.comment_target_owner(c public.comments) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(public.week_item_owner(c.week_item_id), public.achievement_owner(c.achievement_id))
$$;
alter table public.comments drop column log_id,
  add constraint comments_one_target check ((week_item_id is null) <> (achievement_id is null));
drop function public.log_owner(uuid);
create index comments_week_item on public.comments (week_item_id);

create or replace view public.feed with (security_invoker = true) as
  select 'log'::text as kind, l.id, l.user_id, pr.display_name, l.logged_at as at,
         e.name as title, w.type, l.rpe, l.note,
         l.actual_sets, l.actual_reps, l.actual_seconds, l.actual_added_kg, l.actual_edge_mm,
         l.actual_minutes, l.actual_on_s, l.actual_off_s, l.actual_reps_per_set,
         w.target_sets, w.target_reps, w.target_seconds, w.target_added_kg, w.target_edge_mm,
         w.target_minutes, w.target_on_s, w.target_off_s, w.target_reps_per_set,
         null::text as grade, null::text as style, e.discipline,
         e.movement_key, lib.icon, lib.color, l.week_item_id
    from public.logs l
    join public.week_items w on w.id = l.week_item_id
    join public.exercises e on e.id = l.exercise_id
    join public.profiles pr on pr.id = l.user_id
    left join public.exercise_library lib on lib.id = e.library_id
   where l.done
  union all
  select 'achievement', a.id, a.user_id, pr.display_name, a.created_at,
         a.name, null, null, a.note,
         null, null, null, null, null, null, null, null, null,
         null, null, null, null, null, null, null, null, null,
         a.grade, a.style, a.discipline,
         null, null, null, null
    from public.achievements a
    join public.profiles pr on pr.id = a.user_id;
